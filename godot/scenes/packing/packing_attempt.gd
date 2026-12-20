extends RefCounted

# Only confirmed first clears advance the journey.
signal verified_play_saved

const HintSolver := preload("res://scenes/packing/packing_hint_solver.gd")
const CATALOG: JSON = preload("res://assets/packing-route/catalog.tres")
const PLAYTEST_FREE_LIMIT := 3
const HISTORY_LIMIT := 100
const GESTURE_VERSION := 3
const PROGRESS_SECTION := "packing"
const P05_LEGACY_SIGNATURE := "fe9c5b54411039293c0ae08005357f4350fd95b51ad21fcfb873a4d6a4d10b6c"
const P05_ALT1_SIGNATURE := "7b22df09e1ac9840a6931c76a703cc8983b7f8447662071cbd66b8a200011f08"
# These facts never enter geometry history or the puzzle signature.
const HELP_UNKNOWN := -1
const HELP_INDEPENDENT := 0
const HELP_ASSISTED := 1
var assistance := HELP_INDEPENDENT
var first_clear_assistance := HELP_UNKNOWN
var hint_seen := 0
var ever_assisted := false
var attempt_id := ""

var level: Dictionary
var poses: Array[Vector3i] = []
var history: Array[Array] = []
var cabins: Array[Rect2i] = []
var held_cabin := -1
var cleared := false
# Only confirmed disk state may unlock a route or advance Home.
var persisted_clear := false
var completion_id := ""
var started := false
var save_ok := true
var _cells: Array[Vector2i] = []
var _cell_set: Dictionary = {}
var _shape_cache: Dictionary = {}
var _cabin_turns: Array[int] = []
var _history_cabins: Array[Dictionary] = []
var _path: String
var _read_only := false
var _history_truncated := false
var _section_snapshot := ""
# Re-read the file on every check. Only the current level needs its restored
# state for merge/conflict handling; neighbors only need a validation digest.
var _validated_sections: Dictionary[String, String] = {}
var _validated_current: RefCounted
var _disk_file: ConfigFile
var _disk_bytes := PackedByteArray()
var _disk_error := OK
var _validated_file: ConfigFile
var _rules_only := false
# Kept in this level's existing atomic save section, outside geometry/history.
var gesture: Dictionary = {}
# Only the order started during this visit consumes its share. A restored
# waiting/earned order belongs to the previous visit, even if settled now.
var _entry_share_id := ""
# Distribution capabilities apply to new offers only. They are not part of the saved ledger.
var share_hints_enabled := false
var video_hints_enabled := false
var gesture_preflight_count := 0
var gesture_write_count := 0


func _init(path: String, level_id: int = 1, rules_from: RefCounted = null, previous: RefCounted = null) -> void:
	if rules_from != null:
		_rules_only = true
		level = rules_from.level
		cabins.assign(rules_from.cabins)
		_cells.assign(rules_from._cells)
		_cell_set = rules_from._cell_set
		_reset()
		return
	var boards: Array = CATALOG.data.get("boards", [CATALOG.data.p01])
	assert(level_id >= 1 and level_id <= boards.size(), "Unknown packing level")
	level = boards[level_id - 1].duplicate(true)
	_path = path
	for cell in level.board:
		var point := Vector2i(cell[0], cell[1])
		_cells.append(point)
		_cell_set[point] = true
	for raw in level.get("cabins", [level.cabin] if level.has("cabin") else []):
		cabins.append(Rect2i(raw.x, raw.y, raw.size, raw.size))
	_reset()
	_new_assistance_attempt()
	gesture = _new_gesture_ledger()
	if path.is_empty():
		return
	var file := _read_save()
	var result := _disk_error
	if result == ERR_FILE_NOT_FOUND:
		return
	_read_only = result != OK
	if _read_only:
		save_ok = false
		return
	# A direct handoff can reuse previously restored neighbours only after
	# rereading the exact same file. Never share mutable attempts or ConfigFile.
	# Validate both the newly written departure and the destination afresh.
	if previous != null and previous._path == path and previous.save_ok and not previous._read_only \
			and previous._validated_file != null and previous._validated_file == previous._disk_file \
			and previous._disk_bytes == _disk_bytes:
		_validated_sections = previous._validated_sections.duplicate()
		_validated_sections.erase(_section(int(previous.level.id)))
		_validated_sections.erase(_section(level_id))
	if not _valid_file(file):
		_read_only = true
		save_ok = false
	_section_snapshot = _snapshot(file, _section(level_id))
	if file.has_section(_section(level_id)) and not _restore(file):
		_reset()



static func _section(id: int) -> String:
	return "p%02d" % save_id(id)


static func save_id(display_id: int) -> int:
	var boards: Array = CATALOG.data.boards
	if display_id < 1 or display_id > boards.size():
		return display_id
	return int(boards[display_id - 1].get("saveId", display_id))


static func read_progress(path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "resume_id": 0}
	var file := ConfigFile.new()
	if file.load(path) != OK:
		return result
	var boards: Array = CATALOG.data.get("boards", [CATALOG.data.p01])
	var valid: Array[int] = []
	var script = load("res://scenes/packing/packing_attempt.gd")
	for id in range(1, boards.size() + 1):
		if not file.has_section(_section(id)):
			continue
		var attempt = script.new("", id)
		if attempt._restore(file):
			valid.append(id)
			if attempt.persisted_clear:
				result.cleared.append(id)
	# Only a pre-reorder unlock can add a second playable level. A hint
	# ledger or a legacy partial board cannot create a resume badge.
	var legacy = file.get_value(PROGRESS_SECTION, "resume_id", 0)
	for id in valid:
		if legacy is int and legacy == save_id(id) and id not in result.cleared \
				and id > 1 and id - 1 not in result.cleared and resume_reachable(id, result.cleared):
			result.resume_id = id
			break
	return result


static func resume_reachable(id: int, cleared_ids: PackedInt32Array) -> bool:
	# Preserve accessibility under either the old source order or today's route.
	# A valid late board alone is not evidence that its prerequisites were cleared.
	if id < 1 or id > CATALOG.data.boards.size():
		return false
	var current_order := true
	var original_order := true
	var identity := save_id(id)
	for board in CATALOG.data.boards:
		var other := int(board.id)
		if other not in cleared_ids:
			current_order = current_order and other >= id
			original_order = original_order and int(board.get("saveId", other)) >= identity
	return current_order or original_order


func restart() -> void:
	cleared = persisted_clear
	if not persisted_clear:
		completion_id = ""
		first_clear_assistance = HELP_UNKNOWN
	_reset()
	_new_assistance_attempt()
	started = true
	_gesture_restart()


func discard_session() -> void:
	# A new session cannot undo into the old board or replay its authorizations.
	# Keep evidence of help on an unfinished first clear and any unshown credit.
	_entry_share_id = ""
	var prior_help := assistance
	var prior_depth := hint_seen
	restart()
	if not persisted_clear:
		assistance = prior_help
		hint_seen = prior_depth
	started = persisted_clear


func _new_assistance_attempt() -> void:
	attempt_id = "packing:%d:%d:%d" % [int(level.get("saveId", level.id)), Time.get_ticks_usec(), randi()]
	assistance = HELP_INDEPENDENT
	hint_seen = 0


func record_hint(depth: int) -> bool:
	if depth < 1 or depth > 3 or is_full():
		return false
	var prior_help := [assistance, hint_seen, ever_assisted]
	hint_seen = maxi(hint_seen, depth)
	if depth == 3:
		assistance = HELP_ASSISTED
		ever_assisted = true
	var saved := _save(true)
	if depth == 3 and not saved:
		# No answer was displayed: roll back only this request, not older facts.
		assistance = prior_help[0]
		hint_seen = prior_help[1]
		ever_assisted = prior_help[2]
		return false
	return true


func undo_reaches_opening() -> bool:
	return not _history_truncated


func verified_hint() -> Dictionary:
	var actions: Array = level.get("hintActions", [])
	if actions.is_empty() or is_full():
		return {}
	var probe = _gesture_clone()
	for prefix in actions.size():
		if probe.poses == poses and probe._cabin_turns == _cabin_turns and probe.held_cabin == held_cabin:
			for suffix in range(prefix, actions.size()):
				if not probe._apply_hint_action(actions[suffix]):
					return {}
			return actions[prefix].duplicate(true) if probe.is_full() else {}
		if not probe._apply_hint_action(actions[prefix]):
			return {}
	return {}


func _apply_hint_action(step: Dictionary) -> bool:
	var index := -1
	for i in level.pieces.size():
		if level.pieces[i].id == step.get("id", ""):
			index = i
	match str(step.get("type", "")):
		"turnCabin", "turn": return turn_cabin(int(step.get("index", -1)))
		"holdCabin", "hold": return hold_cabin(int(step.get("index", -1)))
	if index < 0:
		return false
	var pose := poses[index]
	match str(step.type):
		"place": return move(index, Vector3i(int(step.x), int(step.y), pose.z))
		"rotate": return move(index, Vector3i(pose.x, pose.y, (pose.z + 1) % 4))
		"return": return move(index, Vector3i(-1, -1, pose.z))
	return false


func _valid_help(value: Variant) -> bool:
	if not value is Dictionary:
		return false
	var owner_prefix := "packing:%d:" % int(level.get("saveId", level.id))
	return (value.get("version") == 1 and value.get("attempt_id") is String and value.attempt_id.begins_with(owner_prefix)
		and value.get("current") is int and value.current in [HELP_UNKNOWN, HELP_INDEPENDENT, HELP_ASSISTED]
		and value.get("first_clear") is int and value.first_clear in [HELP_UNKNOWN, HELP_INDEPENDENT, HELP_ASSISTED]
		and value.get("hint_seen") is int and value.hint_seen >= 0 and value.hint_seen <= 3
		and value.get("ever_assisted") is bool
		and (value.current != HELP_ASSISTED or (value.hint_seen == 3 and value.ever_assisted))
		and (value.hint_seen != 3 or value.current == HELP_ASSISTED)
		and (value.first_clear != HELP_ASSISTED or value.ever_assisted))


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


static func _snapshot(file: ConfigFile, section: String) -> String:
	if not file.has_section(section):
		return ""
	var keys := file.get_section_keys(section)
	keys.sort()
	var values := PackedStringArray()
	for key in keys:
		values.append(key + "=" + var_to_str(file.get_value(section, key)))
	return "\n".join(values).sha256_text()


func _read_save() -> ConfigFile:
	# Always read the current bytes: another instance may have changed this file.
	# Only parsing and validation are reusable when those bytes are identical.
	var source := FileAccess.open(_path, FileAccess.READ)
	_disk_error = FileAccess.get_open_error()
	if source == null:
		return null
	var bytes := source.get_buffer(source.get_length())
	_disk_error = source.get_error()
	if _disk_error != OK and _disk_error != ERR_FILE_EOF:
		return null
	if _disk_file != null and bytes == _disk_bytes:
		_disk_error = OK
		return _disk_file
	var file := ConfigFile.new()
	_disk_error = file.parse(bytes.get_string_from_utf8())
	if _disk_error != OK:
		return null
	_disk_file = file
	_disk_bytes = bytes
	return file


func _valid_file(file: ConfigFile) -> bool:
	if file == _validated_file:
		return true
	# Validate neighboring attempts before any read-modify-write.
	var found := false
	for id in range(1, CATALOG.data.boards.size() + 1):
		var section := _section(id)
		if file.has_section(section):
			found = true
			var snapshot := _snapshot(file, section)
			if _validated_sections.get(section, "") == snapshot:
				continue
			var probe = get_script().new("", id)
			if not probe._restore(file):
				return false
			_validated_sections[section] = snapshot
			if id == int(level.id):
				_validated_current = probe
	if found:
		_validated_file = file
	return found


func _signature() -> String:
	var contract := {}
	for key in ["version", "width", "height", "board", "pieces", "cabin", "cabins", "gears", "clutch", "initialHeldCabin", "initialPlacements"]:
		contract[key] = level.get(key)
	# Colors and copy do not change the puzzle's save identity.
	var pieces: Array = []
	for piece in level.pieces:
		var rule := {}
		for key in ["id", "cells", "initialRotation", "locked", "heavy", "cabinIndex"]:
			rule[key] = piece.get(key)
		pieces.append(rule)
	contract.pieces = pieces
	return JSON.stringify(contract).sha256_text()


func retry_save() -> bool:
	if not is_full():
		return false
	_save()
	return save_ok and persisted_clear


func _restore(file: ConfigFile) -> bool:
	var section := _section(int(level.id))
	if file.get_value(section, "version", 0) != level.version:
		return false
	var signature = file.get_value(section, "signature", "")
	var expected := _signature()
	var rules = self
	if signature != expected:
		if section != "p05" or signature != P05_LEGACY_SIGNATURE or expected != P05_ALT1_SIGNATURE \
				or not gesture_enabled() or level.hintActions.size() != 6:
			return false
		rules = _legacy_p05_rules()
		if rules._signature() != signature:
			return false
	var help = file.get_value(section, "help", {})
	if file.has_section_key(section, "help") and not rules._valid_help(help):
		return false
	var saved_gesture = file.get_value(section, "gesture", {})
	if file.has_section_key(section, "gesture") and not rules._valid_gesture(saved_gesture):
		return false
	var saved_clear = file.get_value(section, "cleared", null)
	var receipt = file.get_value(section, "completion_id", "")
	if not saved_clear is bool or not receipt is String or (saved_clear and receipt.is_empty()):
		return false
	if not saved_clear and help.get("first_clear", HELP_UNKNOWN) != HELP_UNKNOWN:
		return false
	if not rules._valid_saved_board(file, section, saved_clear):
		return false
	# Keep the original section and its conflict snapshot until a real checkpoint.
	# Convert v1 demonstrations to credits only after validating their old actions.
	if rules != self and not saved_gesture.is_empty():
		rules.gesture = saved_gesture
		saved_gesture = rules._session_ledger()
		# A v1 restart could already have moved an unshown preview into
		# pending. Link that exact charge before discarding its old geometry.
		var order: Dictionary = rules.gesture.pending
		if rules.gesture.version == 1 and order.get("channel") == "free" and order.counted:
			var key := _playtest_key(order.before, order.action)
			if saved_gesture.get("playtest_reveals", {}).has(key):
				saved_gesture.pending.preview_key = key
		saved_gesture.steps = level.hintActions.size()
		if not _valid_gesture(saved_gesture):
			return false
	cleared = saved_clear
	persisted_clear = saved_clear
	completion_id = receipt
	assistance = help.get("current", HELP_UNKNOWN)
	first_clear_assistance = help.get("first_clear", HELP_UNKNOWN)
	hint_seen = help.get("hint_seen", 0)
	ever_assisted = help.get("ever_assisted", false)
	gesture = saved_gesture.duplicate(true) if not saved_gesture.is_empty() else _new_gesture_ledger()
	discard_session()
	return true


func _legacy_p05_rules() -> RefCounted:
	# Alt1 kept the hull and every piece shape. Reverse just the changed rules
	# on a detached copy, then verify the full original signature before use.
	var old = get_script().new("", int(level.id))
	old.level.cabin.x = 1
	old.cabins[0] = Rect2i(1, 0, 3, 3)
	old.level.pieces[0].initialRotation = 0
	old.level.pieces[1].initialRotation = 3
	old.level.initialPlacements.A = {"x": 1, "y": 0, "r": 0}
	old.level.hintActions = [
		{"type": "place", "id": "H", "x": 1, "y": 1}, {"type": "turnCabin", "index": 0},
		{"type": "rotate", "id": "C"}, {"type": "place", "id": "C", "x": 0, "y": 0},
		{"type": "rotate", "id": "D"}, {"type": "rotate", "id": "D"}, {"type": "place", "id": "D", "x": 3, "y": 0}]
	old._reset()
	return old


func _valid_saved_board(file: ConfigFile, section: String, saved_clear: bool) -> bool:
	var saved = file.get_value(section, "poses", [])
	var saved_history = file.get_value(section, "history", [])
	if not saved_history is Array:
		return false
	var turns = file.get_value(section, "cabin_turns", [])
	var held = file.get_value(section, "held_cabin", -1)
	var prior = file.get_value(section, "history_cabins", [])
	var truncated = file.get_value(section, "history_truncated", false)
	if not truncated is bool:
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
	return true


func shape(index: int, rotation: int) -> Array[Vector2i]:
	var key := index * 4 + posmod(rotation, 4)
	if _shape_cache.has(key):
		return _shape_cache[key]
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
	_shape_cache[key] = result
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
			if not _cell_set.has(point) or occupied.has(point):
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
	var occupied: Dictionary = {}
	for other in poses.size():
		if other == index or poses[other].x < 0:
			continue
		for cell in shape(other, poses[other].z):
			occupied[cell + Vector2i(poses[other].x, poses[other].y)] = true
	var blocked: Array[Vector2i] = []
	for cell in shape(index, pose.z):
		var point := cell + Vector2i(pose.x, pose.y)
		if not _cell_set.has(point) or occupied.has(point):
			blocked.append(point)
	return blocked


func _remember() -> void:
	if _rules_only:
		return
	history.append(poses.duplicate())
	_history_cabins.append({"turns": _cabin_turns.duplicate(), "held": held_cabin})
	while history.size() > HISTORY_LIMIT:
		_history_truncated = true
		history.pop_front()
		_history_cabins.pop_front()


func _changed() -> void:
	if _rules_only:
		return
	_gesture_update_completion()
	started = true
	if not is_full():
		return
	cleared = true
	if completion_id.is_empty():
		first_clear_assistance = assistance
		completion_id = "packing:%02d:%s:%d" % [int(level.get("saveId", level.id)), _signature().left(12), Time.get_unix_time_from_system() * 1000000]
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
	_gesture_update_completion()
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


func _save(checkpoint := false) -> bool:
	if _read_only or _path.is_empty():
		save_ok = not _read_only and not checkpoint
		return save_ok
	var file := _read_save()
	var result := _disk_error
	if result != OK and result != ERR_FILE_NOT_FOUND:
		_read_only = true
		save_ok = false
		push_warning("Packing progress could not be read; the existing file was preserved.")
		return false
	if result == ERR_FILE_NOT_FOUND:
		file = ConfigFile.new()
	if result == OK and not _valid_file(file):
		_read_only = true
		save_ok = false
		push_warning("Packing progress structure is invalid; the existing file was preserved.")
		return false
	var section := _section(int(level.id))
	var previous
	if file.has_section(section):
		# _valid_file just verified this exact section, including its complete
		# history and gesture ledger. Reuse that witness without restoring twice.
		previous = _validated_current
		cleared = cleared or previous.persisted_clear
		if previous.persisted_clear:
			completion_id = previous.completion_id
			persisted_clear = true
			first_clear_assistance = previous.first_clear_assistance
	else:
		previous = get_script().new("", int(level.id))
	# Compare only this level. Other levels may safely share the same file;
	# a delayed instance may not replace a newer valid attempt in this section.
	if _snapshot(file, section) != _section_snapshot:
		save_ok = false
		push_warning("Packing level changed in another instance; newer progress was preserved.")
		return false
	# Mutating this object invalidates its cached disk identity until readback.
	_disk_file = null
	_validated_file = null
	file.set_value(section, "help", {"version": 1, "attempt_id": attempt_id, "current": assistance,
		"first_clear": first_clear_assistance, "hint_seen": hint_seen, "ever_assisted": ever_assisted})
	if gesture_enabled():
		file.set_value(section, "gesture", _session_ledger())
	file.set_value(section, "version", int(level.version))
	file.set_value(section, "signature", _signature())
	file.set_value(section, "completion_id", completion_id)
	# The existing format accepts a receipt with its original starting layout.
	# Never serialize the live board or the undo stack, even on a hint request.
	file.set_value(section, "poses", previous.poses)
	file.set_value(section, "history", [])
	file.set_value(section, "cleared", cleared)
	file.set_value(section, "cabin_turns", previous._cabin_turns)
	file.set_value(section, "held_cabin", previous.held_cabin)
	file.set_value(section, "history_cabins", [])
	file.set_value(section, "history_truncated", false)
	var meaningful: bool = not previous.cleared and cleared
	var temp := _path + ".tmp"
	save_ok = file.save(temp) == OK and WechatPlatform.rename(temp, _path, checkpoint or is_full()) == OK
	if save_ok:
		var expected := file.encode_to_text().to_utf8_buffer()
		var readback := FileAccess.open(_path, FileAccess.READ)
		var readback_bytes := PackedByteArray()
		if readback != null:
			readback_bytes = readback.get_buffer(readback.get_length())
		save_ok = readback != null and readback_bytes == expected
		if save_ok:
			save_ok = readback.get_error() in [OK, ERR_FILE_EOF]
		if save_ok:
			persisted_clear = cleared
			_section_snapshot = _snapshot(file, section)
			_disk_file = file
			_disk_bytes = readback_bytes
			_validated_file = file
			_validated_sections[section] = _section_snapshot
			previous.cleared = cleared
			previous.persisted_clear = persisted_clear
			previous.completion_id = completion_id
			previous.first_clear_assistance = first_clear_assistance
			_validated_current = previous
			if meaningful:
				verified_play_saved.emit()
			return true
		push_warning("Packing progress write could not be confirmed; Home journey was not advanced.")
		return false
	push_warning("Packing progress could not be saved; the previous file was preserved.")
	if FileAccess.file_exists(temp):
		DirAccess.remove_absolute(temp)
	return false


# Only the current formal catalog may expose quota-backed hints. Old mechanic
# fixtures can reuse display/save IDs, so identity alone is not sufficient.
func gesture_enabled() -> bool:
	var id := int(level.id)
	return id >= 1 and id <= CATALOG.data.boards.size() and level == CATALOG.data.boards[id - 1]


# Keep the old limit as metadata for legacy validation and the video simulator.
# New share orders and claims have no lifetime cap.
func _new_gesture_ledger() -> Dictionary:
	var total: int = level.get("hintActions", []).size()
	var cap := mini(3, maxi(0, total - 2)) if total >= 4 else mini(1, maxi(0, total - 1))
	return {"version": GESTURE_VERSION, "save_id": int(level.get("saveId", level.id)), "steps": total,
		"limit": cap, "free_used": 0, "share_used": 0, "video_used": 0, "total_used": 0,
		"serial": 0, "pending": {}, "authorization": {}, "grants": {}, "compensations": 0, "commercial_paused": false}


func _valid_gesture(value: Variant) -> bool:
	if not value is Dictionary:
		return false
	if not value.get("version") is int or value.version not in [1, 2, GESTURE_VERSION] \
			or not value.get("save_id") is int or value.save_id != int(level.get("saveId", level.id)):
		return false
	for key in ["steps", "limit", "free_used", "share_used", "video_used", "total_used", "serial", "compensations"]:
		if not value.get(key) is int or value[key] < 0:
			return false
	var cap := mini(3, maxi(0, value.steps - 2)) if value.steps >= 4 else mini(1, maxi(0, value.steps - 1))
	if value.steps != level.get("hintActions", []).size() or value.limit != cap or value.total_used != value.free_used + value.share_used + value.video_used:
		return false
	if value.free_used > mini(1, cap) or value.video_used > maxi(0, cap - 2):
		return false
	if value.version < 3 and (value.total_used > cap or value.share_used > mini(1, maxi(0, cap - 1))):
		return false
	if (value.share_used > 0 or value.video_used > 0) and value.free_used != 1:
		return false
	# Optional preview receipts leave the production counters readable by the previous build.
	var reveals = value.get("playtest_reveals", {})
	if not reveals is Dictionary or reveals.size() > PLAYTEST_FREE_LIMIT:
		return false
	for key in reveals:
		if not key is String or key.length() != 64 or not key.is_valid_hex_number(false) or not reveals[key] is bool:
			return false
	var extra: int = reveals.values().count(true)
	if not reveals.is_empty() and (value.free_used != 1 or reveals.size() - extra > 1 or extra > 2 or value.serial < value.total_used + extra):
		return false
	if value.serial < value.total_used or value.compensations > 1 or not value.get("commercial_paused") is bool:
		return false
	var grants = value.get("grants", {})
	if not grants is Dictionary or grants.size() > value.total_used + extra:
		return false
	var issued := {}
	var remaining := {"free": value.free_used + extra, "share": value.share_used, "video": value.video_used}
	for digest in grants:
		var grant = grants[digest]
		if not digest is String or digest.length() != 64 or not digest.is_valid_hex_number(false):
			return false
		if not grant is Dictionary or grant.size() != 2 or not grant.get("id") is String or not grant.id.begins_with("packing-gesture:%d:" % value.save_id):
			return false
		if grant.get("channel") not in remaining or remaining[grant.channel] <= 0 or issued.has(grant.id):
			return false
		issued[grant.id] = true
		remaining[grant.channel] -= 1
	for key in ["pending", "authorization"]:
		if not value.get(key) is Dictionary:
			return false
		var record: Dictionary = value[key]
		if record.is_empty():
			continue
		if not record.get("id") is String or not record.id.begins_with("packing-gesture:%d:" % value.save_id) or not record.get("channel") in ["free", "share", "video"]:
			return false
		# Old ledgers carried the full hand demonstration. Validate them before
		# dropping it. New ledgers carry only one outstanding entitlement.
		if value.version >= 2:
			if key != "pending" or value.serial == 0 or issued.has(record.id):
				return false
			if record.has("preview_key"):
				if record.size() != 5 or record.channel != "free" or not reveals.has(record.preview_key) or grants.has(record.preview_key) or record.get("counted") != true:
					return false
			elif record.size() != 4:
				return false
		elif not _valid_gesture_action(record.get("action")):
			return false
		if key == "pending":
			if value.version == 1:
				if not record.get("action") is Dictionary or record.action.is_empty() or not record.get("before") is Dictionary:
					return false
				if not _valid_state(record.before.get("poses"), record.before.get("turns"), record.before.get("held")):
					return false
			if not record.get("phase") in ["waiting", "earned"] or not record.get("counted") is bool:
				return false
			if record.phase == "waiting" and (record.channel == "free" or record.counted):
				return false
			if record.counted:
				if remaining[record.channel] <= 0:
					return false
			else:
				if value.serial <= value.total_used + extra or (record.channel != "free" and value.free_used != 1):
					return false
				if value.version < 3 and (value.total_used >= cap or (record.channel == "share" and cap < 2)):
					return false
				if (value.version < 3 or record.channel != "share") and value[record.channel + "_used"] != 0:
					return false
				if record.channel == "video" and cap < 3:
					return false
			if value.version >= 2:
				continue
		else:
			if value[record.channel + "_used"] == 0:
				return false
			if not record.get("attempt_id") is String or not record.attempt_id.begins_with("packing:%d:" % value.save_id):
				return false
			if not record.get("completed") is bool or not record.get("presented") is bool or not record.get("action") is Dictionary or record.action.is_empty():
				return false
			for state_key in ["before", "after"]:
				var state = record.get(state_key)
				if not state is Dictionary or not _valid_state(state.get("poses"), state.get("turns"), state.get("held")):
					return false
			if not _valid_transition(record.before.poses, record.before.turns, record.before.held, record.after.poses, record.after.turns, record.after.held):
				return false
		var probe = _gesture_clone()
		probe.poses.assign(record.before.poses)
		probe._cabin_turns.assign(record.before.turns)
		probe.held_cabin = record.before.held
		if not probe._apply_hint_action(record.action):
			return false
		if key == "authorization" and probe._gesture_geometry() != record.after:
			return false
	return true


func _valid_gesture_action(action: Variant) -> bool:
	if not action is Dictionary or not action.get("type") is String:
		return false
	var kind: String = action.get("type", "")
	if kind in ["turnCabin", "turn", "holdCabin", "hold"]:
		var index = action.get("index")
		return (index is int or index is float) and int(index) == index and index >= 0 and index < cabins.size()
	if kind not in ["place", "return", "rotate"] or not action.get("id") is String:
		return false
	var found := false
	for piece in level.pieces:
		found = found or piece.id == action.id
	if kind == "place":
		for key in ["x", "y"]:
			var coordinate = action.get(key)
			if not (coordinate is int or coordinate is float) or int(coordinate) != coordinate:
				return false
	return found


func _gesture_geometry() -> Dictionary:
	return {"poses": poses.duplicate(), "turns": _cabin_turns.duplicate(), "held": held_cabin}


func _gesture_clone():
	return get_script().new("", int(level.id), self)


func _gesture_set_geometry(state: Dictionary) -> void:
	assert(_rules_only, "Only a detached rule probe may install geometry")
	poses.assign(state.poses)
	_cabin_turns.assign(state.turns)
	held_cabin = state.held


# Pure route probe: only a player-requested entry calls this on the live model.
# The isolated witness executes normal actions without a file or event listeners.
func gesture_preflight() -> Dictionary:
	gesture_preflight_count += 1
	return _gesture_finish_gate(_gesture_route())


func _gesture_finish_gate(ready: Dictionary) -> Dictionary:
	if ready.ok and not _three_free_hints() and ready.remaining <= 1:
		return {"ok": false, "reason": "finish", "remaining": ready.remaining}
	return ready


func _gesture_solver() -> RefCounted:
	return HintSolver.new(self)


func _gesture_route(preferred: Dictionary = {}) -> Dictionary:
	var solved: Dictionary = _gesture_solver().solve(preferred)
	if solved.path.is_empty():
		return {"ok": false, "reason": "finish", "remaining": 0} if is_full() else {"ok": false, "reason": "off_route"}
	return {"ok": true, "action": solved.path[0].duplicate(true), "remaining": solved.path.size()}


func _gesture_pending_preflight(pending: Dictionary) -> Dictionary:
	gesture_preflight_count += 1
	return _gesture_finish_gate(_gesture_route(pending.get("action", {})))


# Local completion, never a route/suffix test. Unrelated edits retain the lamp.
func _gesture_action_done(auth: Dictionary) -> bool:
	var step: Dictionary = auth.action
	var after: Dictionary = auth.after
	match str(step.get("type", "")):
		"turnCabin", "turn":
			return _cabin_turns == after.turns
		"holdCabin", "hold":
			return held_cabin == after.held
	var index := -1
	for i in level.pieces.size():
		if level.pieces[i].id == step.get("id", ""):
			index = i
	if index < 0:
		return false
	if step.type == "return":
		return poses[index].x < 0
	if step.type == "rotate":
		return poses[index].z == after.poses[index].z
	if step.type == "place":
		# A different identical partner placed in the demonstrated cells counts.
		var expected: Array[Vector2i] = []
		var target: Vector3i = after.poses[index]
		for cell in shape(index, target.z):
			expected.append(cell + Vector2i(target.x, target.y))
		for other in poses.size():
			if poses[other].x < 0 or shape(other, poses[other].z).size() != expected.size():
				continue
			var matches := true
			for cell in shape(other, poses[other].z):
				matches = matches and cell + Vector2i(poses[other].x, poses[other].y) in expected
			if matches:
				return true
	return false


func _three_free_hints() -> bool:
	return ProjectSettings.get_setting("playtest/three_free_hints", false)


func _playtest_spent() -> int:
	return gesture.total_used + gesture.get("playtest_reveals", {}).values().count(true)


func _playtest_key(before: Dictionary, action: Dictionary) -> String:
	return JSON.stringify([before, action]).sha256_text()


func _known_grant(action: Dictionary) -> Dictionary:
	var key := _playtest_key(_gesture_geometry(), action)
	if not _three_free_hints() and gesture.get("playtest_reveals", {}).get(key, false):
		return {}
	return gesture.get("grants", {}).get(key, {})


func gesture_status() -> Dictionary:
	var result := {"state": "unavailable", "limit": gesture.limit, "total_used": gesture.total_used,
		"free_remaining": maxi(0, 1 - int(gesture.free_used)), "request_id": "", "channel": "", "phase": ""}
	var playtest := _three_free_hints()
	if playtest:
		result.limit = PLAYTEST_FREE_LIMIT
		result.total_used = _playtest_spent()
		result.free_remaining = maxi(0, PLAYTEST_FREE_LIMIT - result.total_used)
	if not gesture_enabled():
		return result
	var auth: Dictionary = gesture.authorization
	if not auth.is_empty() and auth.attempt_id == attempt_id and not auth.completed and not _gesture_action_done(auth):
		result.merge({"state": "replay", "request_id": auth.id, "channel": auth.channel}, true)
		return result
	var pending: Dictionary = gesture.pending
	if not pending.is_empty():
		result.merge({"state": "pending", "request_id": pending.id, "channel": pending.channel, "phase": pending.phase}, true)
	elif playtest:
		result.state = "free" if result.free_remaining > 0 else "exhausted"
	elif gesture.free_used == 0:
		result.state = "free"
	elif share_hints_enabled and _entry_share_id.is_empty():
		result.state = "unavailable" if gesture.commercial_paused else "share"
	elif video_hints_enabled and gesture.limit >= 3 and gesture.video_used == 0:
		result.state = "unavailable" if gesture.commercial_paused else "video"
	else:
		result.state = "exhausted"
	return result


func _gesture_owner_ok() -> bool:
	if _read_only or _path.is_empty():
		return false
	var file := _read_save()
	var error := _disk_error
	if error == ERR_FILE_NOT_FOUND:
		return _section_snapshot.is_empty()
	return error == OK and _valid_file(file) and _snapshot(file, _section(int(level.id))) == _section_snapshot


func _gesture_block(reason: String, detail: Dictionary = {}) -> Dictionary:
	var result := {"state": "blocked", "reason": reason}
	if detail.has("remaining"):
		result.remaining = detail.remaining
	return result


func _gesture_write(phase := "ledger") -> bool:
	gesture_write_count += 1
	var started_at := Time.get_ticks_usec()
	var saved := _save(true)
	WechatPlatform.report("packing_hint_checkpoint", {"phase": phase, "level": int(level.id),
		"durationMs": (Time.get_ticks_usec() - started_at) / 1000.0, "ok": saved})
	return saved


func _gesture_replay(layout_ready: Variant) -> Dictionary:
	var auth: Dictionary = gesture.authorization
	if auth.is_empty() or auth.attempt_id != attempt_id:
		return _gesture_block("attempt")
	if _gesture_geometry() != auth.before:
		var ready := _gesture_finish_gate(_gesture_route(auth.action))
		if not ready.ok:
			return _gesture_block(ready.reason, ready)
		if ready.action != auth.action:
			if auth.presented:
				return _gesture_block("off_route")
			if not _gesture_layout_ready(layout_ready, ready.action):
				return _gesture_block("layout")
			# Bind an unshown credit to its verified replacement in one write.
			# A timeout above leaves the original durable receipt untouched.
			return _gesture_authorize(ready.action, auth.channel, {"id": auth.id, "counted": true})
	if not _gesture_layout_ready(layout_ready, auth.action):
		return _gesture_block("layout")
	return {"state": "replay", "action": auth.action.duplicate(true), "request_id": auth.id,
		"channel": auth.channel, "awaiting_first_frame": not auth.presented}


func request_gesture(layout_ready: Variant = true) -> Dictionary:
	if not gesture_enabled():
		return _gesture_block("disabled")
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var state := gesture_status()
	if state.state == "replay":
		return _gesture_replay(layout_ready)
	if state.state == "pending":
		return claim_gesture(layout_ready) if state.phase == "earned" else state
	var ready := gesture_preflight()
	var limited: bool = state.state == "unavailable" or (state.state == "exhausted" and not _three_free_hints())
	if limited and (not ready.ok or _known_grant(ready.action).is_empty()):
		return _gesture_block("off_route" if ready.get("reason") == "off_route" else state.state)
	if not ready.ok:
		return _gesture_block(ready.reason, ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if not _known_grant(ready.action).is_empty():
		return _gesture_authorize(ready.action, state.state)
	if state.state in ["free", "exhausted"]:
		return _gesture_authorize(ready.action, "free")
	# Persist legacy migration and prove storage before showing a commercial card.
	if not _gesture_write():
		return _gesture_block("save_failed")
	return {"state": "confirm", "channel": state.state}


func confirm_gesture(channel: String, layout_ready: Variant = true, channel_available := true) -> Dictionary:
	if not gesture_enabled() or not _gesture_owner_ok():
		return _gesture_block("ownership")
	var state := gesture_status()
	if state.state == "pending":
		return state
	if channel not in ["share", "video"] or state.state != channel:
		return _gesture_block("channel")
	var ready := gesture_preflight()
	if not ready.ok:
		return _gesture_block(ready.reason, ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if not _known_grant(ready.action).is_empty():
		return _gesture_authorize(ready.action, channel)
	if not channel_available:
		return _gesture_block("unavailable")
	var prior := gesture.duplicate(true)
	gesture.serial += 1
	var id := "packing-gesture:%d:%d:%s" % [gesture.save_id, gesture.serial, attempt_id]
	gesture.pending = {"id": id, "channel": channel, "phase": "waiting", "counted": false,
		"action": ready.action.duplicate(true), "before": _gesture_geometry()}
	if not _gesture_write():
		gesture = prior
		return _gesture_block("save_failed")
	if channel == "share":
		_entry_share_id = id
	return {"state": "waiting", "request_id": id, "channel": channel, "phase": "waiting"}


# A WeChat receipt can be read again until the host receives a durable acknowledgement.
func resolve_gesture_request(request_id: String, outcome: String, host_has_receipt := false) -> Dictionary:
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var pending: Dictionary = gesture.pending
	if pending.is_empty() or pending.id != request_id:
		return _gesture_block("old_request")
	if pending.phase == "earned":
		return {"state": "pending", "request_id": pending.id, "channel": pending.channel, "phase": "earned"}
	var accepted: bool = (pending.channel == "share" and outcome == "share_return") or (pending.channel == "video" and outcome == "video_complete")
	var prior := gesture.duplicate(true)
	if outcome == "uncertain":
		if gesture.compensations == 0:
			gesture.compensations = 1
			accepted = true
		else:
			gesture.commercial_paused = true
	elif outcome not in ["cancel", "failure", "incomplete"] and not accepted:
		return _gesture_block("evidence")
	if accepted:
		gesture.pending.phase = "earned"
	elif outcome != "uncertain":
		gesture.pending = {}
	if not _gesture_write():
		# Keep an earned result in memory if there is no receipt to retry.
		# WeChat retains its keyed receipt until the local write succeeds.
		if not accepted or host_has_receipt:
			gesture = prior
		return {"state": "pending", "request_id": request_id, "channel": pending.channel,
			"phase": gesture.pending.phase, "reason": "save_failed"}
	if gesture.pending.is_empty() and request_id == _entry_share_id:
		_entry_share_id = ""
	return gesture_status()


func claim_gesture(layout_ready: Variant = true) -> Dictionary:
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var pending: Dictionary = gesture.pending
	if pending.is_empty() or pending.phase != "earned":
		return _gesture_block("not_earned")
	var ready := _gesture_pending_preflight(pending)
	if not ready.ok:
		return _gesture_block(ready.reason, ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	return _gesture_authorize(ready.action, pending.channel, pending)


func _gesture_authorize(action: Dictionary, channel: String, pending: Dictionary = {}) -> Dictionary:
	var prior := gesture.duplicate(true)
	var prior_help := [assistance, hint_seen, ever_assisted]
	var known := _known_grant(action)
	var replay := not known.is_empty()
	if replay:
		channel = known.channel
		# Keep a different order available for a genuinely new step, including
		# a first-frame interruption being rebound mid-session.
		if pending.get("counted", false) and gesture.pending.is_empty():
			gesture = _session_ledger()
		pending = known
	var counted: bool = replay or pending.get("counted", false)
	if pending.has("preview_key"):
		var old_key: String = pending.preview_key
		var extra: bool = gesture.playtest_reveals[old_key]
		gesture.playtest_reveals.erase(old_key)
		gesture.playtest_reveals[_playtest_key(_gesture_geometry(), action)] = extra
	var playtest := _three_free_hints() and channel == "free" and not counted
	if playtest:
		var reveals: Dictionary = gesture.get("playtest_reveals", {}).duplicate()
		var auth: Dictionary = gesture.authorization
		# Import the last free grant from an existing phone save before replacing it.
		if reveals.is_empty() and auth.get("channel") == "free":
			reveals[_playtest_key(auth.before, auth.action)] = false
		var key := _playtest_key(_gesture_geometry(), action)
		if not reveals.has(key):
			if _playtest_spent() >= PLAYTEST_FREE_LIMIT:
				return _gesture_block("exhausted")
			# Only the first grant spends the normal free slot. Extra grants belong to this test.
			reveals[key] = gesture.free_used > 0
			counted = reveals[key]
		else:
			# Legacy preview ledgers may only have a hash, not an original ID.
			counted = true
			replay = true
		gesture.playtest_reveals = reveals
	var id: String = pending.get("id", "")
	if id.is_empty():
		gesture.serial += 1
		id = "packing-gesture:%d:%d:%s" % [gesture.save_id, gesture.serial, attempt_id]
	var probe = _gesture_clone()
	probe.poses.assign(poses)
	probe._cabin_turns.assign(_cabin_turns)
	probe.held_cabin = held_cabin
	if not probe._apply_hint_action(action):
		gesture = prior
		return _gesture_block("off_route")
	if not counted:
		gesture.total_used += 1
		gesture[channel + "_used"] += 1
	gesture.authorization = {"id": id, "channel": channel, "attempt_id": attempt_id,
		"action": action.duplicate(true), "before": _gesture_geometry(), "after": probe._gesture_geometry(), "presented": replay, "completed": false}
	if not replay:
		gesture.pending = {}
	assistance = HELP_ASSISTED
	hint_seen = 3
	ever_assisted = true
	if replay and prior_help[0] == HELP_ASSISTED:
		return _gesture_replay(true)
	if not _gesture_write("authorize"):
		gesture = prior
		assistance = prior_help[0]
		hint_seen = prior_help[1]
		ever_assisted = prior_help[2]
		return _gesture_block("save_failed")
	return {"state": "replay" if replay else "authorized", "action": action.duplicate(true), "request_id": id, "channel": channel}


func gesture_mark_presented(request_id: String) -> bool:
	if not _gesture_owner_ok():
		return false
	var auth: Dictionary = gesture.authorization
	if auth.is_empty() or auth.id != request_id or auth.attempt_id != attempt_id:
		return false
	if auth.presented:
		return true
	gesture.authorization.presented = true
	if not _gesture_write("present"):
		gesture.authorization.presented = false
		return false
	_remember_grant(gesture, auth)
	return true


func _remember_grant(ledger: Dictionary, auth: Dictionary) -> void:
	var key := _playtest_key(auth.before, auth.action)
	ledger.grants[key] = {"id": auth.id, "channel": auth.channel}


func _session_ledger() -> Dictionary:
	var ledger := gesture.duplicate(true)
	ledger.version = GESTURE_VERSION
	if not ledger.has("grants"):
		ledger.grants = {}
	var auth: Dictionary = ledger.authorization
	if auth.get("presented", false):
		_remember_grant(ledger, auth)
	if auth.get("channel") == "free" and ledger.get("playtest_reveals", {}).is_empty():
		ledger.playtest_reveals = {_playtest_key(auth.before, auth.action): false}
	if not auth.is_empty() and not auth.presented and ledger.pending.is_empty():
		ledger.pending = {"id": auth.id, "channel": auth.channel, "phase": "earned", "counted": true}
		if auth.channel == "free" and ledger.get("playtest_reveals", {}).has(_playtest_key(auth.before, auth.action)):
			ledger.pending.preview_key = _playtest_key(auth.before, auth.action)
	ledger.authorization = {}
	ledger.pending.erase("action")
	ledger.pending.erase("before")
	return ledger


func _gesture_restart() -> void:
	gesture = _session_ledger()


func _gesture_layout_ready(gate: Variant, action: Dictionary) -> bool:
	return bool(gate.call(action.duplicate(true))) if gate is Callable else gate == true


func _gesture_update_completion() -> void:
	var auth: Dictionary = gesture.get("authorization", {})
	# Undoing back to the granted input may replay that exact step for free.
	if not auth.is_empty() and auth.attempt_id == attempt_id and auth.completed and _gesture_geometry() == auth.before:
		gesture.authorization.completed = false
	if not auth.is_empty() and auth.attempt_id == attempt_id and not auth.completed and _gesture_action_done(auth):
		gesture.authorization.completed = true
		if not auth.presented and gesture.pending.is_empty():
			_gesture_restart()
