extends RefCounted

# Emitted only for durable non-replay geometry edits or a first-clear receipt.
signal verified_play_saved
## bridge-voxel-1. Only committed rigid geometry belongs here; camera and
## gestures belong to the board. Saves are isolated per authored level.

const HISTORY_LIMIT := 200
const SECTION := "bridge_voxel_1"
var level: Dictionary = {}
var poses: Dictionary = {}
var turns: Dictionary = {}
var orientations: Dictionary = {}
var history: Array = []
var report: Variant = null
var completed := false
var cleared := false
var started := false
var first_clear := false
var assisted := false
var receipt_consumed := false
var completion_id := ""
var save_ok := true
var recovered := false
var confirmed: Dictionary = {}
var last_reason := ""
var _path := ""
var _signature := ""
var _disk_bytes := PackedByteArray()
var _revision := 0
var _truncated := false
var _victory: Dictionary = {}


static func levels() -> Array:
	return load("res://assets/bridge-play/levels.tres").data.levels.duplicate(true)


static func open(base_path: String, level_number: int = 1):
	return load("res://scenes/bridge-workshop/bridge_attempt.gd").new(base_path, level_number)


static func read_progress(base_path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "resume_id": 0, "available": PackedInt32Array([1])}
	for number in range(1, levels().size() + 1):
		var attempt = open(base_path, number)
		if attempt.cleared:
			result.cleared.append(number)
			if number < levels().size():
				result.available.append(number + 1)
		elif attempt.started and result.resume_id == 0:
			result.resume_id = number
	return result


func _init(base_path: String = "", level_number: int = 1) -> void:
	var catalog := levels()
	assert(level_number >= 1 and level_number <= catalog.size(), "Unknown bridge level")
	level = catalog[level_number - 1]
	assert(level.rulesVersion == "bridge-voxel-1" and level.bounds == [3, 3, 2])
	_signature = var_to_str(level).sha256_text()
	for id in level.pieces:
		var base: Array[Vector3i] = []
		for raw in level.pieces[id]:
			base.append(Vector3i(raw[0], raw[1], raw[2]))
		var variants: Array = [_normalize(base)]
		var cursor := 0
		while cursor < variants.size():
			for axis in ["X", "Y", "Z"]:
				var next := _turn(variants[cursor], axis)
				if next not in variants:
					variants.append(next)
			cursor += 1
		orientations[id] = variants
	_apply_board(_initial())
	if base_path.is_empty():
		return
	_path = base_path + ".b%02d.cfg" % level_number
	if not FileAccess.file_exists(_path):
		return
	if _load_path(_path):
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	recovered = true
	var original := _path
	for index in 16:
		var recovery := original + ".recovery" + (".%d" % index if index else "")
		if FileAccess.file_exists(recovery):
			if _load_path(recovery):
				_path = recovery
				_disk_bytes = FileAccess.get_file_as_bytes(_path)
				return
		else:
			_load_path(original + ".confirmed")
			_path = recovery
			return
	_path = ""
	save_ok = false


static func _normalize(body: Array) -> Array[Vector3i]:
	var minimum := Vector3i(100, 100, 100)
	for cell in body:
		minimum = minimum.min(cell)
	var result: Array[Vector3i] = []
	for cell in body:
		result.append(cell - minimum)
	result.sort_custom(func(a: Vector3i, b: Vector3i): return a.x < b.x if a.x != b.x else a.y < b.y if a.y != b.y else a.z < b.z)
	return result


static func _turn(body: Array, axis: String) -> Array[Vector3i]:
	var result: Array[Vector3i] = []
	for cell in body:
		match axis:
			"X": result.append(Vector3i(cell.x, -cell.z, cell.y))
			"Y": result.append(Vector3i(cell.z, cell.y, -cell.x))
			"Z": result.append(Vector3i(-cell.y, cell.x, cell.z))
	return _normalize(result)


func _initial() -> Dictionary:
	var result := {"poses": {}, "turns": level.initial.turns.duplicate(), "report": null}
	for id in level.initial.poses:
		var p: Dictionary = level.initial.poses[id]
		result.poses[id] = Vector3i(p.x, p.y, p.z)
	return result


func rotated_cells(id: String, rotation: int = -1) -> Array[Vector3i]:
	if not orientations.has(id):
		return []
	var index := int(turns[id]) if rotation == -1 else rotation
	if index < 0 or index >= orientations[id].size():
		return []
	var result: Array[Vector3i] = []
	result.assign(orientations[id][index])
	return result


func rotated_turn(id: String, axis: String, direction: int = 1, rotation: int = -1) -> int:
	if not orientations.has(id) or axis not in ["X", "Y", "Z"] or direction not in [-1, 1]:
		return -1
	var index := int(turns[id]) if rotation == -1 else rotation
	if index < 0 or index >= orientations[id].size():
		return -1
	for step in (1 if direction == 1 else 3):
		index = orientations[id].find(_turn(orientations[id][index], axis))
	return index


func cells(id: String, board: Dictionary = {}) -> Array[Vector3i]:
	var layout := _board() if board.is_empty() else board
	var result: Array[Vector3i] = []
	if not layout.poses.has(id):
		return result
	for cell in rotated_cells(id, layout.turns[id]):
		result.append(cell + layout.poses[id])
	return result


func candidate(id: String, pose: Vector3i, rotation: int = -1, board: Dictionary = {}) -> Dictionary:
	var result := {"ok": false, "reason": "piece", "conflicts": [], "with": ""}
	var layout := _board() if board.is_empty() else board
	if not orientations.has(id):
		return result
	var index := int(layout.turns[id]) if rotation == -1 else rotation
	var body := rotated_cells(id, index)
	if body.is_empty():
		result.reason = "orientation"
		return result
	var height := 0
	for cell in body:
		height = maxi(height, cell.z + 1)
	if height > 2:
		result.reason = "thick"
		return result
	if pose.z < 0 or pose.z + height > 2:
		result.reason = "layer"
		return result
	for cell in body:
		var p: Vector3i = cell + pose
		if p.x < 0 or p.x >= 3 or p.y < 0 or p.y >= 3:
			result.conflicts.append(p)
	if not result.conflicts.is_empty():
		result.reason = "bounds"
		return result
	for other in level.pieces:
		if other == id:
			continue
		var occupied := cells(other, layout)
		for cell in body:
			if cell + pose in occupied:
				result.conflicts.append(cell + pose)
				if result.with.is_empty():
					result.with = other
	if not result.conflicts.is_empty():
		result.reason = "overlap"
		return result
	result.ok = true
	result.reason = "valid"
	return result


func _route(used: Dictionary, definition: Dictionary) -> Dictionary:
	var start := Vector2i(definition.start[0], definition.start[1])
	var end := Vector2i(definition.end[0], definition.end[1])
	var queue: Array[Vector2i] = []
	var parents := {}
	if used.has(Vector3i(start.x, start.y, definition.z)) == definition.solid:
		queue.append(start)
		parents[start] = null
	var cursor := 0
	while cursor < queue.size():
		var p := queue[cursor]
		if p == end:
			var route: Array[Vector2i] = []
			var current: Variant = p
			while current != null:
				route.push_front(current)
				current = parents[current]
			return {"ok": true, "route": route, "visited": queue}
		for delta in [Vector2i(0, 1), Vector2i(1, 0), Vector2i(0, -1), Vector2i(-1, 0)]:
			var q: Vector2i = p + delta
			if q.x < 0 or q.x >= 3 or q.y < 0 or q.y >= 3 or parents.has(q):
				continue
			if used.has(Vector3i(q.x, q.y, definition.z)) == definition.solid:
				parents[q] = p
				queue.append(q)
		cursor += 1
	return {"ok": false, "route": [], "visited": queue}


func diagnose(board: Dictionary = {}) -> Dictionary:
	var layout := _board() if board.is_empty() else board
	var used := {}
	var geometry := true
	for id in layout.poses:
		for cell in cells(id, layout):
			used[cell] = id
		geometry = geometry and candidate(id, layout.poses[id], layout.turns[id], layout).ok
	var result := {"count": layout.poses.size(), "volume": used.size(), "geometry": geometry, "blocked": []}
	for definition in level.routes:
		result[definition.key] = _route(used, definition)
		if not result[definition.key].ok:
			for x in 3:
				for y in 3:
					var point := Vector3i(x, y, definition.z)
					if used.has(point) != definition.solid:
						result.blocked.append(point)
	result.ok = geometry and result.count == level.pieces.size() and result.upper.ok and result.lower.ok
	result.complete = result.ok
	return result


func _board() -> Dictionary:
	return {"poses": poses.duplicate(), "turns": turns.duplicate(), "report": report.duplicate(true) if report is Dictionary else null}


func _apply_board(board: Dictionary) -> void:
	poses = board.poses.duplicate()
	turns = board.turns.duplicate()
	report = board.report.duplicate(true) if board.report is Dictionary else null
	completed = report != null and report.ok


func _reduced(board: Dictionary, action: Dictionary) -> Dictionary:
	var next := board.duplicate(true)
	if not action.get("type") is String:
		return {}
	var kind: String = action.type
	if kind == "restart":
		return _initial()
	if kind == "trial":
		next.report = diagnose(board)
		return next
	if not action.get("id") is String:
		return {}
	var id: String = action.id
	if not orientations.has(id):
		return {}
	match kind:
		"place":
			var rotation = action.get("turn", -1)
			if not rotation is int:
				return {}
			if rotation == -1:
				rotation = board.turns[id]
			if not action.get("pose") is Vector3i or not candidate(id, action.pose, rotation, board).ok:
				return {}
			next.poses[id] = action.pose
			next.turns[id] = rotation
		"return":
			if not next.poses.has(id):
				return {}
			next.poses.erase(id)
		"rotate", "straighten":
			var rotation := 0
			if kind == "rotate":
				if action.get("axis") not in ["X", "Y", "Z"] or action.get("direction") not in [-1, 1]:
					return {}
				rotation = rotated_turn(id, action.axis, action.direction, board.turns[id])
			if next.poses.has(id) and not candidate(id, next.poses[id], rotation, board).ok:
				return {}
			next.turns[id] = rotation
		_:
			return {}
	next.report = null
	return next


func _commit(action: Dictionary) -> bool:
	if completed and action.type != "restart":
		return false
	var before := _board()
	var next := _reduced(before, action)
	if next.is_empty() or next == before:
		return false
	history.append({"board": before, "action": action.duplicate(true), "completion": _completion()})
	if history.size() > HISTORY_LIMIT:
		history.pop_front()
		_truncated = true
	_apply_board(next)
	if completed:
		first_clear = not cleared
		cleared = true
		completion_id = str(level.id) + ":" + Crypto.new().generate_random_bytes(16).hex_encode()
		receipt_consumed = false
		_victory = _board()
	elif action.type == "restart":
		first_clear = false
	started = true
	save()
	return true


func place(id: String, pose: Vector3i, turn: int = -1) -> bool:
	last_reason = candidate(id, pose, turn).reason
	return _commit({"type": "place", "id": id, "pose": pose, "turn": turn})


func rotate(id: String, axis: String = "Z", direction: int = 1) -> bool:
	return _commit({"type": "rotate", "id": id, "axis": axis, "direction": direction})


func straighten(id: String) -> bool:
	return _commit({"type": "straighten", "id": id})


func return_piece(id: String) -> bool:
	return _commit({"type": "return", "id": id})


func restart() -> bool:
	return _commit({"type": "restart"})


func undo() -> bool:
	if completed or history.is_empty():
		return false
	var entry: Dictionary = history.pop_back()
	_apply_board(entry.board)
	completion_id = entry.completion.id
	receipt_consumed = entry.completion.consumed
	first_clear = entry.completion.first_clear
	save()
	return true


func trial() -> Dictionary:
	_commit({"type": "trial"})
	var result := diagnose()
	result.firstClear = first_clear and completed and not receipt_consumed
	result.completionId = completion_id
	return result


func mark_assisted() -> bool:
	assisted = true
	return save()


func _completion() -> Dictionary:
	return {"id": completion_id, "consumed": receipt_consumed, "first_clear": first_clear}


func completion_receipt() -> Dictionary:
	if not completed or not cleared:
		return {}
	return {"station": "bridge", "levelId": level.id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if id.is_empty() or id != completion_id or receipt_consumed or not completed:
		return false
	receipt_consumed = true
	if not save():
		receipt_consumed = false
		return false
	return true


func _valid_board(value: Variant) -> bool:
	if not value is Dictionary or value.size() != 3 or not value.get("poses") is Dictionary or not value.get("turns") is Dictionary or not value.has("report"):
		return false
	if value.turns.size() != level.pieces.size():
		return false
	for id in level.pieces:
		var rotation = value.turns.get(id)
		if not rotation is int or rotation < 0 or rotation >= orientations[id].size():
			return false
	for id in value.poses:
		if not level.pieces.has(id) or not value.poses[id] is Vector3i or not candidate(id, value.poses[id], value.turns[id], value).ok:
			return false
	return value.report == null or value.report == diagnose(value)


func _valid_completion(value: Variant, board: Dictionary) -> bool:
	if not value is Dictionary or value.size() != 3 or not value.get("id") is String or not value.get("consumed") is bool or not value.get("first_clear") is bool:
		return false
	if value.id.is_empty():
		return not value.consumed and not value.first_clear and not (board.report != null and board.report.ok)
	return value.id.begins_with(str(level.id) + ":") and value.id.length() == str(level.id).length() + 33 and value.id.substr(str(level.id).length() + 1).is_valid_hex_number(false)


func _record() -> Dictionary:
	return {"version": 1, "signature": _signature, "level_revision": level.revision, "rules_version": level.rulesVersion, "revision": _revision + 1, "board": _board(), "history": history.duplicate(true), "truncated": _truncated, "cleared": cleared, "assisted": assisted, "completion": _completion(), "victory": _victory.duplicate(true)}


func _restore(value: Variant) -> bool:
	if not value is Dictionary or value.get("version") != 1 or value.get("signature") != _signature or value.get("level_revision") != level.revision or value.get("rules_version") != level.rulesVersion or not _valid_board(value.get("board")):
		return false
	if not value.get("revision") is int or value.revision < 1 or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	for key in ["cleared", "assisted", "truncated"]:
		if not value.get(key) is bool:
			return false
	if not _valid_completion(value.get("completion"), value.board) or not value.get("victory") is Dictionary:
		return false
	if value.cleared:
		if value.completion.id.is_empty() or not _valid_board(value.victory) or value.victory.report == null or not value.victory.report.ok:
			return false
	elif not value.completion.id.is_empty() or not value.victory.is_empty():
		return false
	for index in value.history.size():
		var entry = value.history[index]
		if not entry is Dictionary or not _valid_board(entry.get("board")) or not entry.get("action") is Dictionary or not _valid_completion(entry.get("completion"), entry.board):
			return false
		var after = value.history[index + 1].get("board") if index + 1 < value.history.size() and value.history[index + 1] is Dictionary else value.board
		if not _valid_board(after) or _reduced(entry.board, entry.action) != after:
			return false
		if entry.board.report != null and entry.board.report.ok and entry.action.get("type") != "restart":
			return false
	var earliest: Dictionary = value.history[0].board if not value.history.is_empty() else value.board
	if not value.truncated and earliest != _initial():
		return false
	_apply_board(value.board)
	history = value.history.duplicate(true)
	cleared = value.cleared
	assisted = value.assisted
	_truncated = value.truncated
	completion_id = value.completion.id
	receipt_consumed = value.completion.consumed
	first_clear = value.completion.first_clear
	_victory = value.victory.duplicate(true)
	_revision = value.revision
	confirmed = value.duplicate(true)
	started = true
	return true


func _load_path(path: String) -> bool:
	var file := ConfigFile.new()
	return file.load(path) == OK and file.has_section_key(SECTION, "attempt") and _restore(file.get_value(SECTION, "attempt"))


func save() -> bool:
	if _path.is_empty():
		return save_ok
	var current := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
	if current != _disk_bytes:
		save_ok = false
		return false
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var temporary := _path + ".tmp"
	save_ok = file.save(temporary) == OK and DirAccess.rename_absolute(temporary, _path) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		var backup := _path + ".confirmed"
		if file.save(backup + ".tmp") == OK:
			DirAccess.rename_absolute(backup + ".tmp", backup)
	elif FileAccess.file_exists(temporary):
		DirAccess.remove_absolute(temporary)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.completion.first_clear and record.completion.consumed and not confirmed.completion.consumed
	if record.cleared:
		return true
	var before: Dictionary = confirmed.get("board", _initial())
	return before.poses != record.board.poses or before.turns != record.board.turns
