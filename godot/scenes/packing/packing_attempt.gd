extends RefCounted

# Emitted only for durable non-replay geometry edits or a first-clear receipt.
signal verified_play_saved

const HISTORY_LIMIT := 100
const PROGRESS_SECTION := "packing"

var level: Dictionary
var poses: Array[Vector3i] = []
var history: Array[Array] = []
var cabins: Array[Rect2i] = []
var held_cabin := -1
var cleared := false
var started := false
var save_ok := true
var _cells: Array[Vector2i] = []
var _cabin_turns: Array[int] = []
var _history_cabins: Array[Dictionary] = []
var _path: String
var _read_only := false
var _history_truncated := false


func _init(path: String, level_id: int = 1) -> void:
	var catalog := load("res://assets/packing-route/catalog.tres") as JSON
	var boards: Array = catalog.data.get("boards", [catalog.data.p01])
	assert(level_id >= 1 and level_id <= boards.size(), "Unknown packing level")
	level = boards[level_id - 1]
	_path = path
	for cell in level.board:
		_cells.append(Vector2i(cell[0], cell[1]))
	for raw in level.get("cabins", [level.cabin] if level.has("cabin") else []):
		cabins.append(Rect2i(raw.x, raw.y, raw.size, raw.size))
	_reset()
	if path.is_empty():
		return
	var file := ConfigFile.new()
	var result := file.load(path)
	if result == ERR_FILE_NOT_FOUND:
		return
	_read_only = result != OK
	if _read_only:
		return
	# Validate every existing attempt before allowing a read-modify-write. A broken
	# neighbouring level must not be silently replaced by playing this one.
	for id in range(1, boards.size() + 1):
		if file.has_section(_section(id)):
			var probe = get_script().new("", id)
			if not probe._restore(file):
				_read_only = true
	if file.has_section(_section(level_id)):
		if not _restore(file):
			_reset()


static func _section(id: int) -> String:
	return "p%02d" % id


static func read_progress(path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "resume_id": 0}
	var file := ConfigFile.new()
	if file.load(path) != OK:
		return result
	var catalog := load("res://assets/packing-route/catalog.tres") as JSON
	var boards: Array = catalog.data.get("boards", [catalog.data.p01])
	var valid: Array[int] = []
	var script = load("res://scenes/packing/packing_attempt.gd")
	for id in range(1, boards.size() + 1):
		if not file.has_section(_section(id)):
			continue
		var attempt = script.new("", id)
		if attempt._restore(file):
			valid.append(id)
			if attempt.cleared:
				result.cleared.append(id)
	var latest = file.get_value(PROGRESS_SECTION, "resume_id", 0)
	if latest is int and latest in valid and latest not in result.cleared:
		result.resume_id = latest
	else:
		for id in range(1, boards.size() + 1):
			if id not in result.cleared:
				result.resume_id = id if id in valid else 0
				break
	return result


func restart() -> void:
	_reset()
	started = true
	_save()


func _reset() -> void:
	_history_truncated = false
	history.clear()
	_history_cabins.clear()
	poses.clear()
	_cabin_turns.clear()
	var initial_held = level.get("initialHeldCabin", null)
	held_cabin = -1 if initial_held == null else int(initial_held)
	for cabin in cabins:
		_cabin_turns.append(0)
	for piece in level.pieces:
		var initial: Dictionary = level.get("initialPlacements", {}).get(piece.id, {})
		poses.append(Vector3i(initial.get("x", -1), initial.get("y", -1), initial.get("r", piece.initialRotation)))


func _restore(file: ConfigFile) -> bool:
	var section := _section(int(level.id))
	if file.get_value(section, "version", 0) != level.version:
		return false
	var saved = file.get_value(section, "poses", [])
	var saved_history = file.get_value(section, "history", [])
	var saved_clear = file.get_value(section, "cleared", null)
	var turns = file.get_value(section, "cabin_turns", [])
	var held = file.get_value(section, "held_cabin", -1)
	var prior = file.get_value(section, "history_cabins", [])
	var truncated = file.get_value(section, "history_truncated", false)
	if not saved_clear is bool or not saved_history is Array or not truncated is bool:
		return false
	if not _valid_state(saved, turns, held) or (not saved_clear and _full(saved)):
		return false
	if not prior is Array or (not cabins.is_empty() and prior.size() != saved_history.size()):
		return false
	# An uncapped history must begin at the real initial state. This also rejects
	# a corrupted heavy orientation with no action that could have produced it.
	if not truncated:
		var earliest = saved_history[0] if not saved_history.is_empty() else saved
		var earliest_turns = prior[0].get("turns") if not cabins.is_empty() and not prior.is_empty() and prior[0] is Dictionary else turns
		var earliest_held = prior[0].get("held") if not cabins.is_empty() and not prior.is_empty() and prior[0] is Dictionary else held
		if earliest != poses or earliest_turns != _cabin_turns or earliest_held != held_cabin:
			return false
	var previous: Array = []
	var previous_turns: Array = []
	var previous_held := -1
	for i in saved_history.size():
		var state = prior[i] if not cabins.is_empty() else {"turns": [], "held": -1}
		if not state is Dictionary:
			return false
		var entry = saved_history[i]
		var entry_turns = state.get("turns", null)
		var entry_held = state.get("held", null)
		if not _valid_state(entry, entry_turns, entry_held) or _full(entry):
			return false
		if i > 0 and not _valid_transition(previous, previous_turns, previous_held, entry, entry_turns, entry_held):
			return false
		previous = entry
		previous_turns = entry_turns
		previous_held = entry_held
	if not previous.is_empty() and not _valid_transition(previous, previous_turns, previous_held, saved, turns, held):
		return false
	poses.assign(saved)
	history.assign(saved_history)
	_cabin_turns.assign(turns)
	held_cabin = held
	_history_cabins.clear()
	for i in history.size():
		_history_cabins.append(prior[i] if not cabins.is_empty() else {"turns": [], "held": -1})
	_history_truncated = truncated
	cleared = saved_clear
	started = true
	return true


func shape(index: int, rotation: int) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	var minimum := Vector2i(2147483647, 2147483647)
	for cell in level.pieces[index].cells:
		var point := Vector2i(cell[0], cell[1])
		for step in posmod(rotation, 4):
			point = Vector2i(-point.y, point.x)
		minimum = minimum.min(point)
		result.append(point)
	for i in result.size():
		result[i] -= minimum
	return result


func _valid_layout(layout: Variant) -> bool:
	if not layout is Array or layout.size() != level.pieces.size():
		return false
	var occupied: Dictionary = {}
	for i in layout.size():
		var pose = layout[i]
		if not pose is Vector3i or pose.z < 0 or pose.z > 3:
			return false
		if pose.x == -1 and pose.y == -1:
			continue
		for cell in shape(i, pose.z):
			var point := cell + Vector2i(pose.x, pose.y)
			if point not in _cells or occupied.has(point):
				return false
			occupied[point] = true
	return true


func _valid_state(layout: Variant, turns: Variant, held: Variant) -> bool:
	if not _valid_layout(layout) or not turns is Array or turns.size() != cabins.size() or not held is int:
		return false
	if held != -1 and (not level.get("clutch", false) or held < 0 or held >= cabins.size()):
		return false
	for rotation in turns:
		if not rotation is int or rotation < 0 or rotation > 3:
			return false
	for i in level.pieces.size():
		var piece: Dictionary = level.pieces[i]
		if piece.get("locked", false):
			var raw: Dictionary = level.get("initialPlacements", {}).get(piece.id, {})
			if raw.is_empty():
				return false
			var expected := Vector3i(raw.x, raw.y, raw.r)
			if not cabins.is_empty():
				var cabin_index := int(piece.get("cabinIndex", 0))
				expected = _cabin_pose(i, expected, cabin_index, turns[cabin_index])
			if layout[i] != expected:
				return false
	return true


func _full(layout: Array) -> bool:
	return layout.all(func(pose: Vector3i): return pose.x >= 0)


func placed_count() -> int:
	return poses.filter(func(pose: Vector3i): return pose.x >= 0).size()


func is_full() -> bool:
	return _full(poses)


func can_move(index: int, pose: Vector3i) -> bool:
	if index < 0 or index >= poses.size() or level.pieces[index].get("locked", false):
		return false
	if level.pieces[index].get("heavy", false) and pose.z != poses[index].z:
		return false
	var next := poses.duplicate()
	next[index] = pose
	return _valid_state(next, _cabin_turns, held_cabin)


func blocked_cells(index: int, pose: Vector3i) -> Array[Vector2i]:
	var occupied: Array[Vector2i] = []
	for other in poses.size():
		if other == index or poses[other].x < 0:
			continue
		for cell in shape(other, poses[other].z):
			occupied.append(cell + Vector2i(poses[other].x, poses[other].y))
	var blocked: Array[Vector2i] = []
	for cell in shape(index, pose.z):
		var point := cell + Vector2i(pose.x, pose.y)
		if point not in _cells or point in occupied:
			blocked.append(point)
	return blocked


func _remember() -> void:
	history.append(poses.duplicate())
	_history_cabins.append({"turns": _cabin_turns.duplicate(), "held": held_cabin})
	while history.size() > HISTORY_LIMIT:
		_history_truncated = true
		history.pop_front()
		_history_cabins.pop_front()


func _changed() -> void:
	started = true
	cleared = cleared or is_full()
	_save()


func move(index: int, pose: Vector3i) -> bool:
	if is_full() or not can_move(index, pose) or poses[index] == pose:
		return false
	_remember()
	poses[index] = pose
	_changed()
	return true


func _cabin_pose(index: int, pose: Vector3i, cabin_index: int, turns: int) -> Vector3i:
	var cabin := cabins[cabin_index]
	for step in turns:
		var minimum := Vector2i(2147483647, 2147483647)
		for cell in shape(index, pose.z):
			var local := cell + Vector2i(pose.x, pose.y) - cabin.position
			minimum = minimum.min(cabin.position + Vector2i(cabin.size.x - 1 - local.y, local.x))
		pose = Vector3i(minimum.x, minimum.y, (pose.z + 1) % 4)
	return pose


func _turn_status(layout: Array, turns: Array, held: int, index: int) -> Dictionary:
	var result := {"allowed": false, "groups": [], "blocked": [], "target": layout.duplicate()}
	if index < 0 or index >= cabins.size() or held == index or not _valid_state(layout, turns, held):
		return result
	for c in cabins.size():
		if c != index and (not level.get("gears", false) or held == c):
			continue
		var carried: Array[int] = []
		for p in layout.size():
			var pose: Vector3i = layout[p]
			if pose.x < 0:
				continue
			var cells := shape(p, pose.z)
			var inside := 0
			for cell in cells:
				if cabins[c].has_point(cell + Vector2i(pose.x, pose.y)):
					inside += 1
			if inside == cells.size():
				carried.append(p)
			elif inside > 0 and p not in result.blocked:
				result.blocked.append(p)
		result.groups.append({"index": c, "turns": 1 if c == index else 3, "carried": carried})
	if not result.blocked.is_empty():
		return result
	for group in result.groups:
		for p in group.carried:
			result.target[p] = _cabin_pose(p, result.target[p], group.index, group.turns)
	result.allowed = _valid_layout(result.target)
	return result


func cabin_turn_status(index: int) -> Dictionary:
	var result := _turn_status(poses, _cabin_turns, held_cabin, index)
	result.allowed = result.allowed and not is_full()
	return result


func turn_cabin(index: int) -> bool:
	var status := cabin_turn_status(index)
	if not status.allowed:
		return false
	_remember()
	poses.assign(status.target)
	for group in status.groups:
		_cabin_turns[group.index] = (_cabin_turns[group.index] + group.turns) % 4
	_changed()
	return true


func hold_cabin(index: int) -> bool:
	if is_full() or not level.get("clutch", false) or index < 0 or index >= cabins.size():
		return false
	_remember()
	held_cabin = -1 if held_cabin == index else index
	_changed()
	return true


func undo() -> bool:
	if history.is_empty() or is_full():
		return false
	poses.assign(history.pop_back())
	var state: Dictionary = _history_cabins.pop_back()
	_cabin_turns.assign(state.turns)
	held_cabin = state.held
	_save()
	return true


func _valid_transition(before: Array, turns: Array, held: int, after: Array, next_turns: Array, next_held: int) -> bool:
	if turns == next_turns:
		if before == after:
			return level.get("clutch", false) and held != next_held
		if held == next_held:
			var changed := 0
			for i in before.size():
				if before[i] == after[i]:
					continue
				changed += 1
				if level.pieces[i].get("locked", false) or (level.pieces[i].get("heavy", false) and before[i].z != after[i].z):
					return false
			if changed == 1:
				return true
	if held != next_held:
		return false
	for i in cabins.size():
		var status := _turn_status(before, turns, held, i)
		if not status.allowed or status.target != after:
			continue
		var projected := turns.duplicate()
		for group in status.groups:
			projected[group.index] = (projected[group.index] + group.turns) % 4
		if projected == next_turns:
			return true
	return false


func _save() -> void:
	if _read_only or _path.is_empty():
		save_ok = not _read_only
		return
	var file := ConfigFile.new()
	var result := file.load(_path)
	if result != OK and result != ERR_FILE_NOT_FOUND:
		_read_only = true
		save_ok = false
		push_warning("Packing progress could not be read; the existing file was preserved.")
		return
	var section := _section(int(level.id))
	var previous = get_script().new("", int(level.id))
	if file.has_section(section):
		if not previous._restore(file):
			_read_only = true
			save_ok = false
			push_warning("Packing progress changed to an invalid state; the existing file was preserved.")
			return
		cleared = cleared or previous.cleared
	file.set_value(section, "version", int(level.version))
	file.set_value(section, "poses", poses)
	file.set_value(section, "history", history)
	file.set_value(section, "cleared", cleared)
	file.set_value(section, "cabin_turns", _cabin_turns)
	file.set_value(section, "held_cabin", held_cabin)
	file.set_value(section, "history_cabins", _history_cabins)
	file.set_value(section, "history_truncated", _history_truncated)
	# Replays use their own level section and leave the mainline resume target alone.
	if not cleared:
		file.set_value(PROGRESS_SECTION, "resume_id", int(level.id))
	var meaningful: bool = not previous.cleared and (cleared or previous.poses != poses or previous._cabin_turns != _cabin_turns or previous.held_cabin != held_cabin)
	var temp := _path + ".tmp"
	save_ok = file.save(temp) == OK and DirAccess.rename_absolute(temp, _path) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.encode_to_text() == file.encode_to_text()
		if save_ok:
			if meaningful:
				verified_play_saved.emit()
			return
		push_warning("Packing progress write could not be confirmed; Home journey was not advanced.")
		return
	push_warning("Packing progress could not be saved; the previous file was preserved.")
	if FileAccess.file_exists(temp):
		DirAccess.remove_absolute(temp)
