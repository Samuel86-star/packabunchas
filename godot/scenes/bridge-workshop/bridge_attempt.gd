extends RefCounted

# Emitted only for durable mainline geometry edits or a first-clear receipt.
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
var persisted_clear: bool:
	get:
		return confirmed.get("cleared", false)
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
var _disk_exists := false
var _disk_bytes := PackedByteArray()
var _revision := 0
var _truncated := false
var _victory: Dictionary = {}
var _board_version := 0
var _diagnose_version := -1
var _diagnose_cache: Dictionary = {}


static func _catalog() -> Array:
	return (load("res://assets/bridge-play/levels.tres") as JSON).data.levels


static func levels() -> Array:
	return _catalog().duplicate(true)


static func open(base_path: String, level_number: int = 1):
	return load("res://scenes/bridge-workshop/bridge_attempt.gd").new(base_path, level_number)


static func read_progress(base_path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "resume_id": 0, "available": PackedInt32Array([1])}
	for number in range(1, levels().size() + 1):
		var attempt = open(base_path, number)
		if attempt.persisted_clear:
			result.cleared.append(number)
			if number < levels().size():
				result.available.append(number + 1)
		elif attempt.started and result.resume_id == 0:
			result.resume_id = number
	return result


static func open_fixture(definition: Dictionary, base_path: String = ""):
	return load("res://scenes/bridge-workshop/bridge_attempt.gd").new(base_path, int(definition.get("number", definition.id if definition.id is int else str(definition.id).get_slice(":", 1).to_int())), definition)


func _init(base_path: String = "", level_number: int = 1, definition: Dictionary = {}) -> void:
	var catalog := _catalog()
	assert(not definition.is_empty() or (level_number >= 1 and level_number <= catalog.size()), "Unknown bridge level")
	level = (catalog[level_number - 1] if definition.is_empty() else definition).duplicate(true)
	assert(level.rulesVersion == "bridge-voxel-1" and level.bounds == [3, 3, 2])
	_signature = var_to_str([level.id, level.rulesVersion, level.revision, level.bounds, level.routes, level.pieces, level.initial]).sha256_text()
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
		_disk_exists = true
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	recovered = true
	var original := _path
	for index in 16:
		var recovery := original + ".recovery" + (".%d" % index if index else "")
		if FileAccess.file_exists(recovery):
			if _load_path(recovery):
				_path = recovery
				_disk_exists = true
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
	if board.is_empty() and _diagnose_version == _board_version:
		return _diagnose_cache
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
	if board.is_empty():
		_diagnose_version = _board_version
		_diagnose_cache = result
	return result


func _board() -> Dictionary:
	return {"poses": poses.duplicate(), "turns": turns.duplicate(), "report": report.duplicate(true) if report is Dictionary else null}


func _apply_board(board: Dictionary) -> void:
	_board_version += 1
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
			var rotation := int(level.initial.turns[id])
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
	if action.type == "restart" and not can_restart():
		last_reason = "completion-pending"
		return false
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


func can_restart() -> bool:
	# Preserve the first completion until its route receipt is durably consumed.
	return not completed or receipt_consumed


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
	if completed and not save_ok:
		save()
	_commit({"type": "trial"})
	var result: Dictionary = diagnose().duplicate(true)
	result.firstClear = not completion_receipt().is_empty() and first_clear and not receipt_consumed
	result.completionId = completion_id
	return result


## Read-only search of this board. One shared budget covers completion and all
## single-piece repair probes; exhaustion is uncertainty, never a deadlock proof.
func live_hint(max_nodes: int = 2500) -> Dictionary:
	var began := Time.get_ticks_usec()
	var state := {"nodes": 0, "limit": clampi(max_nodes, 0, 2500), "exhausted": false}
	var result := {"kind": "unknown"}
	var diagnosis := diagnose()
	if diagnosis.ok:
		result.kind = "ready_trial"
	elif state.limit == 0:
		state.exhausted = true
	elif diagnosis.geometry:
		var choices := _hint_choices()
		var fixed := {}
		for id: String in poses:
			fixed[id] = _hint_mask(cells(id))
		var solution := _hint_complete(fixed, choices, state)
		if not solution.is_empty():
			for id: String in level.pieces:
				if not poses.has(id):
					result = solution[id].duplicate()
					result.erase("mask")
					result.kind = "place"
					break
		elif not state.exhausted:
			# Prefer the owner of a diagnosed lower-route conflict, but prove
			# that removing it restores a complete solution before naming it.
			var suspects: Array[String] = []
			for cell: Vector3i in diagnosis.blocked:
				for id: String in poses:
					if cell in cells(id) and id not in suspects:
						suspects.append(id)
			for id: String in poses:
				if id not in suspects:
					suspects.append(id)
			for id: String in suspects:
				var reduced := fixed.duplicate()
				reduced.erase(id)
				var repaired := _hint_complete(reduced, choices, state)
				if not repaired.is_empty():
					var blocked: Array[Vector3i] = []
					for cell: Vector3i in cells(id):
						if cell in diagnosis.blocked:
							blocked.append(cell)
					result = {"kind": "adjust", "id": id,
						"reason": "blocked_lower" if not blocked.is_empty() else "no_completion",
						"blocked_cells": blocked if not blocked.is_empty() else cells(id),
						"layer": blocked[0].z if not blocked.is_empty() else poses[id].z}
					break
				if state.exhausted:
					break
	result.nodes = state.nodes
	result.exhausted = state.exhausted
	result.elapsed_usec = Time.get_ticks_usec() - began
	return result


func _hint_mask(body: Array) -> int:
	var mask := 0
	for cell: Vector3i in body:
		mask |= 1 << (cell.x + 3 * cell.y + 9 * cell.z)
	return mask


func _hint_route(mask: int, definition: Dictionary) -> bool:
	var passable := (mask >> (9 * int(definition.z))) & 511
	if not definition.solid:
		passable ^= 511
	var seen := (1 << (int(definition.start[0]) + 3 * int(definition.start[1]))) & passable
	var target := 1 << (int(definition.end[0]) + 3 * int(definition.end[1]))
	while seen != 0:
		if seen & target:
			return true
		# 219 excludes the right column; 438 excludes the left column.
		var next := (seen | ((seen & 219) << 1) | ((seen & 438) >> 1) | (seen << 3) | (seen >> 3)) & passable
		if next == seen:
			break
		seen = next
	return false


func _hint_choices() -> Dictionary:
	var result := {}
	for id: String in level.pieces:
		var options: Array = []
		for turn in orientations[id].size():
			var body: Array = orientations[id][turn]
			var extent := Vector3i.ZERO
			for cell: Vector3i in body:
				extent = extent.max(cell)
			for z in range(2 - extent.z):
				for y in range(3 - extent.y):
					for x in range(3 - extent.x):
						var pose := Vector3i(x, y, z)
						var mask := 0
						for cell: Vector3i in body:
							mask |= 1 << (cell.x + x + 3 * (cell.y + y) + 9 * (cell.z + z))
						var usable := true
						for route: Dictionary in level.routes:
							if not route.solid and not _hint_route(mask, route):
								usable = false
						if usable:
							options.append({"id": id, "pose": pose, "turn": turn, "layer": z, "mask": mask})
		result[id] = options
	return result


func _hint_complete(fixed: Dictionary, choices: Dictionary, state: Dictionary) -> Dictionary:
	var occupied := 0
	var remaining := {}
	for id: String in level.pieces:
		if fixed.has(id):
			occupied |= int(fixed[id])
		else:
			remaining[id] = choices[id]
	return _hint_search(occupied, remaining, state)


func _hint_search(occupied: int, remaining: Dictionary, state: Dictionary) -> Dictionary:
	if state.nodes >= state.limit:
		state.exhausted = true
		return {}
	state.nodes += 1
	for route: Dictionary in level.routes:
		if not route.solid and not _hint_route(occupied, route):
			return {}
	if remaining.is_empty():
		for route: Dictionary in level.routes:
			if not _hint_route(occupied, route):
				return {}
		return {"solved": true}
	var compatible := {}
	var potential := occupied
	var chosen := ""
	var smallest := 10000
	for id: String in remaining:
		var options: Array = []
		for option: Dictionary in remaining[id]:
			if not (occupied & int(option.mask)):
				options.append(option)
				potential |= int(option.mask)
		if options.is_empty():
			return {}
		compatible[id] = options
		if options.size() < smallest:
			chosen = id
			smallest = options.size()
	# Even the union of all remaining placements must be able to bridge the
	# solid route. This only prunes impossible branches; it is not a witness.
	for route: Dictionary in level.routes:
		if route.solid and not _hint_route(potential, route):
			return {}
	var candidates: Array = compatible[chosen]
	compatible.erase(chosen)
	for option: Dictionary in candidates:
		var solution := _hint_search(occupied | int(option.mask), compatible, state)
		if not solution.is_empty():
			solution[chosen] = option
			return solution
		if state.exhausted:
			break
	return {}


func mark_assisted() -> bool:
	assisted = true
	return save()


func _completion() -> Dictionary:
	return {"id": completion_id, "consumed": receipt_consumed, "first_clear": first_clear}


func completion_receipt() -> Dictionary:
	if not completed or not persisted_clear or confirmed.get("completion", {}).get("id", "") != completion_id:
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
		if save_ok:
			confirmed = _record()
		return save_ok
	if FileAccess.file_exists(_path) != _disk_exists \
			or (_disk_exists and (_disk_bytes.is_empty() or FileAccess.get_file_as_bytes(_path) != _disk_bytes)):
		save_ok = false
		return false
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var temporary := _path + ".tmp"
	save_ok = file.save(temporary) == OK and WechatPlatform.rename(temporary, _path, completed or receipt_consumed) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_exists = true
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		var backup := _path + ".confirmed"
		if completed:
			if file.save(backup + ".tmp") == OK:
				WechatPlatform.rename(backup + ".tmp", backup, true)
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
