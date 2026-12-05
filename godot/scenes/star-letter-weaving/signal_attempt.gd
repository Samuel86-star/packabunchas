extends RefCounted

# Emitted only for durable mainline geometry edits or a first-clear receipt.
signal verified_play_saved

## Native signal rules. Coordinates describe an unbounded sheet, not the viewport.

const HISTORY_LIMIT := 100
const MAX_COORD := 2147483000
const SECTION := "signal"
const HINT_SAVE_RETRY := "暂时记不住这一步，稍后再试"
const FREE_HINT_LIMIT := 3
const HINTS_EXHAUSTED := "本关提示已用完"
var level: Dictionary
var state: Dictionary
var history: Array = []
var cleared := false
var persisted_clear := false
var solved: bool:
	get:
		return inspect().ok
var started := false
var letter_pending := false
var completion_id := ""
var receipt_consumed := false
var last_message := ""
var save_ok := true
var tutorial_step := 0
# assisted is the retained, cumulative fact; current/first-clear provenance is separate.
var assisted := false
var assistance := "independent"
var first_clear_assistance := "unknown"
# Authored step identities survive undo/restart; reviewing a known step is free.
var free_hint_steps: Array = []
var _path: String
var _signature := ""
var _read_only := false
var _revision := 0
var _truncated := false
var _victory: Dictionary = {}
var _receipt: Dictionary = {}
var _disk_file: ConfigFile
var _disk_bytes := PackedByteArray()
var _confirmed_previous: RefCounted


static func levels() -> Array:
	return (load("res://assets/signal-play/levels.tres") as JSON).data.levels.duplicate(true)


static func open(base_path: String = "user://signal-weaving", level_number: int = 1):
	var catalog := levels()
	assert(level_number >= 1 and level_number <= catalog.size())
	var path := "" if base_path.is_empty() else base_path + ".s%02d.cfg" % level_number
	return load("res://scenes/star-letter-weaving/signal_attempt.gd").new(path, catalog[level_number - 1])


func _init(path: String, catalog: Dictionary) -> void:
	level = catalog.duplicate(true)
	assert(str(level.id).begins_with("signal:") and level.deck.size() == 9, "Invalid signal catalog")
	_signature = JSON.stringify([level.id, level.levelVersion, level.rulesVersion, level.deck, level.initialPoses, level.get("initialTurns", {})]).sha256_text()
	_path = path
	state = _initial()
	if path.is_empty():
		return
	var file := ConfigFile.new()
	var error := file.load(path)
	if error == ERR_FILE_NOT_FOUND:
		_remember_confirmed(file, PackedByteArray())
		return
	_read_only = error != OK
	if not _read_only:
		_read_only = not file.has_section_key(SECTION, "attempt") or not _restore(file.get_value(SECTION, "attempt", null))
	if not _read_only:
		_remember_confirmed(file, FileAccess.get_file_as_bytes(path))
	else:
		save_ok = false
		push_warning("Invalid signal save preserved; playing without overwriting it.")


func _initial() -> Dictionary:
	var result := {"poses": {}, "turns": {}, "camera": {"x": 0, "y": 0}, "report": null}
	for id in level.deck:
		result.turns[id] = int(level.get("initialTurns", {}).get(id, 0))
	for id in level.initialPoses:
		var p: Dictionary = level.initialPoses[id]
		result.poses[id] = {"x": int(p.x), "y": int(p.y), "r": int(p.r)}
		result.turns[id] = int(p.r)
		result.camera.y = mini(int(result.camera.y), int(p.y))
	return result


func shape(id: String, rotation: int = 0) -> Array:
	var result: Array = []
	if not level.deck.has(id):
		return result
	for i in 6:
		result.append({"x": i % 2, "y": i / 2, "v": int(level.deck[id][i])})
	for step in posmod(rotation, 4):
		var minimum := Vector2i(MAX_COORD, MAX_COORD)
		for cell in result:
			var point := Vector2i(-cell.y, cell.x)
			cell.x = point.x
			cell.y = point.y
			minimum = minimum.min(point)
		for cell in result:
			cell.x -= minimum.x
			cell.y -= minimum.y
	return result


func cells(id: String, layout: Dictionary = state) -> Array:
	if not layout.poses.has(id):
		return []
	var pose: Dictionary = layout.poses[id]
	var result := shape(id, pose.r)
	for cell in result:
		cell.x += pose.x
		cell.y += pose.y
	return result


func _integer(value: Variant) -> bool:
	return value is int and absi(value) <= MAX_COORD


func fits(id: String, pose: Dictionary, layout: Dictionary = state) -> bool:
	if not level.deck.has(id) or pose.size() != 3:
		return false
	for key in ["x", "y", "r"]:
		if not _integer(pose.get(key)):
			return false
	if pose.r < 0 or pose.r > 3:
		return false
	var occupied: Dictionary = {}
	for other in level.deck:
		if other != id:
			for cell in cells(other, layout):
				occupied[Vector2i(cell.x, cell.y)] = true
	for cell in shape(id, pose.r):
		if occupied.has(Vector2i(cell.x + pose.x, cell.y + pose.y)):
			return false
	return true


func inspect(layout: Dictionary = state) -> Dictionary:
	var ids: Array = []
	for id in level.deck:
		if layout.poses.has(id):
			ids.append(id)
	var edges: Array = []
	var bad: Array = []
	for i in ids.size():
		for j in range(i + 1, ids.size()):
			var contacts: Array = []
			for a in cells(ids[i], layout):
				for b in cells(ids[j], layout):
					if absi(a.x - b.x) + absi(a.y - b.y) == 1:
						contacts.append({"a": a, "b": b, "match": a.v == b.v})
			if not contacts.is_empty():
				var valid: bool = contacts.size() == 2 and contacts.all(func(c): return c.match)
				var edge := {"a": ids[i], "b": ids[j], "contacts": contacts, "ok": valid}
				edges.append(edge)
				if not valid:
					bad.append(edge)
	var groups: Array = []
	var remaining := ids.duplicate()
	remaining.sort()
	while not remaining.is_empty():
		var group: Array = [remaining.pop_front()]
		var cursor := 0
		while cursor < group.size():
			for edge in edges:
				if not edge.ok:
					continue
				var other: String = edge.b if edge.a == group[cursor] else edge.a if edge.b == group[cursor] else ""
				if other in remaining:
					remaining.erase(other)
					group.append(other)
			cursor += 1
		group.sort()
		groups.append(group)
	groups.sort_custom(func(a, b): return a.size() > b.size() if a.size() != b.size() else a[0] < b[0])
	var geometry := true
	for id in ids:
		geometry = geometry and fits(id, layout.poses[id], layout)
	var connected := groups.size() == 1
	return {"count": ids.size(), "edges": edges, "bad": bad, "groups": groups, "connected": connected, "geometry": geometry, "ok": ids.size() == 7 and connected and bad.is_empty() and geometry}


func feedback(report: Dictionary) -> Dictionary:
	var result := {"kind": "count", "message": "", "contacts": [], "report": report}
	if report.count != 7:
		result.message = "还差 %d 张" % (7 - report.count) if report.count < 7 else "收回 %d 张" % (report.count - 7)
		return result
	for edge in report.bad:
		if edge.contacts.size() != 2:
			result.kind = "length"
			result.message = seam_message(edge)
			result.contacts = edge.contacts
			return result
	if not report.bad.is_empty():
		result.kind = "symbols"
		result.message = seam_message(report.bad[0])
		result.contacts = report.bad[0].contacts.filter(func(c): return not c.match)
	elif report.ok:
		result.kind = "success"
		result.message = "七张已经连成一组"
	else:
		result.kind = "groups"
		result.message = "还有 %d 组没接通" % report.groups.size()
	return result


func seam_message(edge: Dictionary) -> String:
	if edge.contacts.size() == 1:
		return "才贴上一格，再贴齐一格吧"
	if edge.contacts.size() != 2:
		return "贴得太多啦，留两格相接就好"
	return "这里的图案不同，再比比看"


func act(action: Dictionary) -> bool:
	if letter_pending or (cleared and not receipt_consumed):
		return false
	var kind: String = action.get("type", "")
	var next := state.duplicate(true)
	var record := true
	if kind == "pan":
		if not _integer(action.get("dx")) or not _integer(action.get("dy")):
			return false
		next.camera.x += action.dx
		next.camera.y += action.dy
		if not _integer(next.camera.x) or not _integer(next.camera.y) or next.camera == state.camera:
			return false
		record = false
	elif kind == "focus":
		if not _integer(action.get("cols", 11)) or not _integer(action.get("rows", 12)) or action.get("cols", 11) < 1 or action.get("rows", 12) < 1:
			return false
		var points: Array = []
		for id in level.deck:
			points.append_array(cells(id))
		var low := Vector2i(MAX_COORD, MAX_COORD)
		var high := -low
		for cell in points:
			low = low.min(Vector2i(cell.x, cell.y))
			high = high.max(Vector2i(cell.x, cell.y))
		var cols := int(action.get("cols", 11))
		var rows := int(action.get("rows", 12))
		next.camera = {"x": floori(float(low.x + high.x + 1 - cols) / 2), "y": floori(float(low.y + high.y + 1 - rows) / 2)} if not points.is_empty() else {"x": 0, "y": 0}
		record = false
	else:
		var id: String = action.get("id", "")
		if not level.deck.has(id):
			return false
		match kind:
			"return":
				if not next.poses.has(id):
					return false
				next.poses.erase(id)
			"rotate":
				next.turns[id] = (next.turns[id] + 1) % 4
				if next.poses.has(id):
					next.poses[id].r = next.turns[id]
					if not fits(id, next.poses[id]):
						last_message = "转向会重叠，先移开再转向"
						return false
			"place":
				var pose := {"x": action.get("x"), "y": action.get("y"), "r": next.turns[id]}
				if not fits(id, pose):
					last_message = "纸卡不能重叠，松手后保持原位。"
					return false
				if next.poses.get(id) == pose:
					return false
				next.poses[id] = pose
			_:
				return false
		next.report = null
	if record:
		history.append(state.duplicate(true))
		if history.size() > HISTORY_LIMIT:
			history.pop_front()
			_truncated = true
	state = next
	started = true
	last_message = ""
	_save()
	return true


func undo() -> bool:
	if letter_pending or (cleared and not receipt_consumed) or history.is_empty():
		return false
	var camera: Dictionary = state.camera.duplicate()
	state = history.pop_back()
	state.camera = camera
	state.report = null
	_save()
	return true


func read() -> Dictionary:
	state.report = inspect()
	var result := feedback(state.report)
	result.firstClear = false
	if state.report.ok:
		if not cleared:
			cleared = true
			completion_id = str(level.id) + ":" + Crypto.new().generate_random_bytes(16).hex_encode()
			first_clear_assistance = assistance
			_victory = state.duplicate(true)
			_receipt = {"station": "signal", "levelId": level.id, "firstClear": true, "completionId": completion_id}
			result.firstClear = true
		letter_pending = true
	started = true
	_save()
	result.firstClear = result.firstClear and persisted_clear
	result.saved = save_ok
	return result


func close_letter() -> Dictionary:
	if not cleared or _receipt.is_empty():
		return {}
	if not letter_pending and persisted_clear:
		return return_receipt()
	var was_pending := letter_pending
	letter_pending = false
	if not _save() or not persisted_clear:
		letter_pending = was_pending
		return {}
	return return_receipt()


func return_receipt() -> Dictionary:
	if not persisted_clear or letter_pending or _receipt.is_empty() or state.report == null or not state.report.ok:
		return {}
	var result := _receipt.duplicate(true)
	result.firstClear = not receipt_consumed
	return result


func consume_receipt(id: String) -> bool:
	if not persisted_clear or id != completion_id or completion_id.is_empty() or receipt_consumed or letter_pending:
		return false
	receipt_consumed = true
	if not _save():
		receipt_consumed = false
		return false
	return true


func restart() -> bool:
	# Even a first clear that has not reached disk owns its original result and ID.
	# Closing the letter is only the first half of signing for that result.
	if cleared and not receipt_consumed:
		return false
	state = _initial()
	assistance = "independent"
	history.clear()
	_truncated = false
	letter_pending = false
	started = true
	_save()
	return true


func set_tutorial_step(step: int) -> void:
	if step > tutorial_step and step <= 3:
		tutorial_step = step
		_save()


func mark_assisted() -> bool:
	# Commit the assistance fact before revealing any answer, including teaching.
	# A rejected write must not turn an unseen answer into an in-memory fact.
	var was_assisted := assisted
	var previous_assistance := assistance
	assisted = true
	assistance = "assisted"
	if not _save(true):
		assisted = was_assisted
		assistance = previous_assistance
		last_message = HINT_SAVE_RETRY
		return false
	last_message = ""
	return true


func verified_hint() -> Dictionary:
	last_message = ""
	if letter_pending or inspect().ok:
		return {}
	# Only authored prefixes, up to a whole-sheet translation. Unplaced turns
	# are compared by replaying the suffix from the real current state.
	var actions: Array = level.get("hintActions", [])
	var probe = get_script().new("", level)
	var matches: Array = []
	for index in range(actions.size() + 1):
		var offset := _prefix_translation(probe.state, state)
		if not offset.is_empty() and index < actions.size():
			matches.append({"index": index, "offset": offset})
		if index < actions.size() and not probe.act(_native_action(actions[index])):
			return {}
	if not probe.inspect().ok:
		return {}
	matches.reverse()
	for match_info in matches:
		var continuation = get_script().new("", level)
		continuation.state = state.duplicate(true)
		var valid := true
		for index in range(match_info.index, actions.size()):
			if not continuation.act(_translated_action(actions[index], match_info.offset)):
				valid = false
				break
		if valid and continuation.inspect().ok:
			if not _record_hint_step(int(match_info.index)):
				return {}
			return _translated_action(actions[match_info.index], match_info.offset)
	return {}


func three_free_hints() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func hints_remaining() -> int:
	return FREE_HINT_LIMIT - free_hint_steps.size()


func _record_hint_step(index: int) -> bool:
	if not three_free_hints() or index in free_hint_steps:
		return mark_assisted()
	if hints_remaining() <= 0:
		last_message = HINTS_EXHAUSTED
		return false
	free_hint_steps.append(index)
	if not mark_assisted():
		free_hint_steps.erase(index)
		return false
	return true


func _prefix_translation(authored: Dictionary, current: Dictionary) -> Dictionary:
	if authored.poses.size() != current.poses.size():
		return {}
	var offset := {"x": 0, "y": 0}
	var first := true
	for id in authored.poses:
		if not current.poses.has(id):
			return {}
		var a: Dictionary = authored.poses[id]
		var b: Dictionary = current.poses[id]
		if a.r != b.r:
			return {}
		var delta := {"x": int(b.x) - int(a.x), "y": int(b.y) - int(a.y)}
		if not first and delta != offset:
			return {}
		offset = delta
		first = false
	return offset


func _translated_action(action: Dictionary, offset: Dictionary) -> Dictionary:
	var result := _native_action(action)
	if result.type == "place":
		result.x += offset.x
		result.y += offset.y
	return result


func _native_action(action: Dictionary) -> Dictionary:
	var result := action.duplicate(true)
	for key in ["x", "y", "dx", "dy", "cols", "rows"]:
		if result.has(key):
			result[key] = int(result[key])
	return result


func _valid_state(value: Variant) -> bool:
	if not value is Dictionary or value.size() != 4 or not value.get("poses") is Dictionary or not value.get("turns") is Dictionary or not value.get("camera") is Dictionary or not value.has("report"):
		return false
	if value.turns.size() != 9 or value.camera.size() != 2 or not _integer(value.camera.get("x")) or not _integer(value.camera.get("y")):
		return false
	for id in level.deck:
		var turn = value.turns.get(id)
		if not turn is int or turn < 0 or turn > 3:
			return false
	for id in value.poses:
		var pose = value.poses[id]
		if not level.deck.has(id) or not pose is Dictionary or pose.size() != 3:
			return false
		for key in ["x", "y", "r"]:
			if not _integer(pose.get(key)):
				return false
		if pose.r != value.turns[id]:
			return false
	for id in value.poses:
		if not fits(id, value.poses[id], value):
			return false
	return value.report == null or value.report == inspect(value)


func _same_board(a: Dictionary, b: Dictionary) -> bool:
	return a.poses == b.poses and a.turns == b.turns


func _transition(a: Dictionary, b: Dictionary) -> bool:
	var changed := ""
	for id in level.deck:
		if a.poses.get(id) != b.poses.get(id) or a.turns[id] != b.turns[id]:
			if not changed.is_empty():
				return false
			changed = id
	if changed.is_empty():
		return false
	if a.turns[changed] == b.turns[changed]:
		return true # place / move / return, geometry checked separately
	if b.turns[changed] != (a.turns[changed] + 1) % 4 or a.poses.has(changed) != b.poses.has(changed):
		return false
	return not a.poses.has(changed) or (a.poses[changed].x == b.poses[changed].x and a.poses[changed].y == b.poses[changed].y)


func _restore(value: Variant) -> bool:
	if not value is Dictionary or value.get("version") != 2 or value.get("signature") != _signature or value.get("level_version") != int(level.levelVersion) or value.get("rules_version") != int(level.rulesVersion):
		return false
	var saved_hint_steps: Variant = value.get("free_hint_steps", [])
	if not saved_hint_steps is Array or saved_hint_steps.size() > FREE_HINT_LIMIT:
		return false
	var unique_hint_steps: Dictionary = {}
	for step in saved_hint_steps:
		if not step is int or step < 0 or step >= level.get("hintActions", []).size() or unique_hint_steps.has(step):
			return false
		unique_hint_steps[step] = true
	for key in ["assistance", "first_clear_assistance"]:
		if value.has(key) and value[key] not in ["independent", "assisted", "unknown"]:
			return false
	if value.get("assistance", "unknown") == "assisted" and value.get("assisted") != true:
		return false
	if value.get("first_clear_assistance", "unknown") != "unknown" and value.get("cleared") != true:
		return false
	for key in ["cleared", "letter_pending", "receipt_consumed", "truncated", "assisted"]:
		if not value.get(key) is bool:
			return false
	if not value.get("tutorial_step") is int or value.tutorial_step < 0 or value.tutorial_step > 3:
		return false
	if not value.get("revision") is int or value.revision < 1 or not value.get("completion_id") is String or not value.get("victory") is Dictionary or not value.get("receipt") is Dictionary:
		return false
	if not _valid_state(value.get("state")) or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	var previous: Dictionary = {}
	for entry in value.history:
		if not _valid_state(entry) or (not previous.is_empty() and not _transition(previous, entry)):
			return false
		previous = entry
	if not previous.is_empty() and not _transition(previous, value.state):
		return false
	var earliest: Dictionary = value.history[0] if not value.history.is_empty() else value.state
	if not value.truncated and not _same_board(earliest, _initial()):
		return false
	if value.cleared:
		if not _valid_state(value.victory) or value.victory.report == null or not inspect(value.victory).ok or not value.completion_id.begins_with(str(level.id) + ":") or value.completion_id.length() != str(level.id).length() + 33:
			return false
		if value.receipt != {"station": "signal", "levelId": level.id, "firstClear": true, "completionId": value.completion_id}:
			return false
	elif value.letter_pending or value.receipt_consumed or not value.completion_id.is_empty() or not value.victory.is_empty() or not value.receipt.is_empty():
		return false
	if value.state.report != null and value.state.report.ok and not value.cleared:
		return false
	if value.letter_pending and (not inspect(value.state).ok or value.state.report == null):
		return false
	state = value.state.duplicate(true)
	history = value.history.duplicate(true)
	cleared = value.cleared
	persisted_clear = cleared
	letter_pending = value.letter_pending
	receipt_consumed = value.receipt_consumed
	completion_id = value.completion_id
	_victory = value.victory.duplicate(true)
	_receipt = value.receipt.duplicate(true)
	_truncated = value.truncated
	_revision = value.revision
	tutorial_step = value.tutorial_step
	assisted = value.assisted
	# Answers are gated on durable writes; retain known provenance across resume.
	# Records from before provenance was stored remain explicitly unknown.
	assistance = value.get("assistance", "unknown")
	first_clear_assistance = value.get("first_clear_assistance", "unknown")
	free_hint_steps = saved_hint_steps.duplicate()
	started = true
	# Older builds allowed replay before signing. Recover the proven result so
	# the original receipt remains signable even if that replay was unfinished.
	if cleared and not receipt_consumed and (state.report == null or not inspect(state).ok):
		state = _victory.duplicate(true)
		history.clear()
		_truncated = true
	return true


func _remember_confirmed(file: ConfigFile, bytes: PackedByteArray) -> void:
	_disk_file = file
	_disk_bytes = bytes
	var previous: RefCounted = get_script().new("", level)
	previous.state = state.duplicate(true)
	previous.cleared = cleared
	previous.receipt_consumed = receipt_consumed
	previous._revision = _revision
	_confirmed_previous = previous


func _save(checkpoint := false) -> bool:
	if _read_only:
		save_ok = false
		return false
	if _path.is_empty():
		save_ok = true
		persisted_clear = cleared
		return true
	var source := FileAccess.open(_path, FileAccess.READ)
	var error := FileAccess.get_open_error()
	var bytes := PackedByteArray()
	if source != null:
		bytes = source.get_buffer(source.get_length())
		error = source.get_error()
	if error != OK and error != ERR_FILE_EOF and error != ERR_FILE_NOT_FOUND:
		_read_only = true
		save_ok = false
		return false
	var file: ConfigFile = _disk_file
	var reused := file != null and bytes == _disk_bytes
	if not reused:
		file = ConfigFile.new()
		if error != ERR_FILE_NOT_FOUND:
			error = file.parse(bytes.get_string_from_utf8())
	if error != OK and error != ERR_FILE_NOT_FOUND and error != ERR_FILE_EOF:
		_read_only = true
		save_ok = false
		return false
	var previous: RefCounted = _confirmed_previous if reused and _confirmed_previous != null else get_script().new("", level)
	# Byte comparison happens on every write. Parsing and historical replay are
	# reused only for the exact file already confirmed by this process.
	if file.has_section(SECTION):
		if (not reused and not previous._restore(file.get_value(SECTION, "attempt", null))) or previous._revision != _revision:
			_read_only = true
			save_ok = false
			push_warning("Signal save changed outside this attempt; existing progress preserved.")
			return false
	elif _revision != 0:
		_read_only = true
		save_ok = false
		return false
	file.set_value(SECTION, "attempt", {"version": 2, "signature": _signature, "level_version": int(level.levelVersion), "rules_version": int(level.rulesVersion), "revision": _revision + 1, "state": state.duplicate(true), "history": history.duplicate(true), "truncated": _truncated, "cleared": cleared, "letter_pending": letter_pending, "completion_id": completion_id, "receipt_consumed": receipt_consumed, "victory": _victory.duplicate(true), "receipt": _receipt.duplicate(true), "tutorial_step": tutorial_step, "assisted": assisted, "assistance": assistance, "first_clear_assistance": first_clear_assistance})
	if not free_hint_steps.is_empty():
		var record: Dictionary = file.get_value(SECTION, "attempt")
		record.free_hint_steps = free_hint_steps.duplicate()
		file.set_value(SECTION, "attempt", record)
	var meaningful: bool = (not previous.cleared and cleared) or (not previous.cleared and not _same_board(previous.state, state)) or (previous.cleared and receipt_consumed and not previous.receipt_consumed)
	var temp := _path + ".tmp"
	save_ok = file.save(temp) == OK and WechatPlatform.rename(temp, _path, checkpoint or letter_pending != previous.letter_pending or cleared != previous.cleared or receipt_consumed != previous.receipt_consumed) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == file.get_value(SECTION, "attempt")
		if not save_ok:
			push_warning("Signal progress write could not be confirmed; Home journey was not advanced.")
			return false
	if save_ok:
		_revision += 1
		persisted_clear = cleared
		_remember_confirmed(file, FileAccess.get_file_as_bytes(_path))
	else:
		push_warning("Signal save failed; previous progress preserved.")
		if FileAccess.file_exists(temp):
			DirAccess.remove_absolute(temp)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok
