extends RefCounted

# Emitted only for durable non-replay geometry edits or a first-clear receipt.
signal verified_play_saved
## Native S01 rules. Coordinates describe an unbounded sheet, not the viewport.

const HISTORY_LIMIT := 100
const MAX_COORD := 2147483000
const SECTION := "signal_s01"
var level: Dictionary
var state: Dictionary
var history: Array = []
var cleared := false
var started := false
var letter_pending := false
var completion_id := ""
var receipt_consumed := false
var last_message := ""
var save_ok := true
var tutorial_step := 0
var assisted := false
var _hint_layout := ""
var _path: String
var _read_only := false
var _revision := 0
var _truncated := false
var _victory: Dictionary = {}
var _receipt: Dictionary = {}


func _init(path: String, catalog: Dictionary) -> void:
	level = catalog.duplicate(true)
	assert(level.id == "signal:01" and level.deck.size() == 9, "Only authored S01 is supported")
	_path = path
	state = _initial()
	if path.is_empty():
		return
	var file := ConfigFile.new()
	var error := file.load(path)
	if error == ERR_FILE_NOT_FOUND:
		return
	_read_only = error != OK
	if not _read_only and file.has_section(SECTION):
		_read_only = not _restore(file.get_value(SECTION, "attempt", null))
	if _read_only:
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
			result.message = "这里贴了 %d 格，只能贴 2 格" % edge.contacts.size()
			result.contacts = edge.contacts
			return result
	if not report.bad.is_empty():
		result.kind = "symbols"
		result.message = "这一格图案不同"
		result.contacts = report.bad[0].contacts.filter(func(c): return not c.match)
	elif report.ok:
		result.kind = "success"
		result.message = "七张已经连成一组"
	else:
		result.kind = "groups"
		result.message = "还有 %d 组没接通" % report.groups.size()
	return result


func act(action: Dictionary) -> bool:
	if letter_pending:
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
	if letter_pending or history.is_empty():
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
			completion_id = "signal:01:" + Crypto.new().generate_random_bytes(16).hex_encode()
			_victory = state.duplicate(true)
			_receipt = {"station": "signal", "levelId": "signal:01", "firstClear": true, "completionId": completion_id}
			result.firstClear = true
		letter_pending = true
	started = true
	_save()
	result.saved = save_ok
	return result


func close_letter() -> Dictionary:
	if not cleared or _receipt.is_empty():
		return {}
	letter_pending = false
	_save()
	var result := _receipt.duplicate(true)
	result.firstClear = not receipt_consumed
	return result


func consume_receipt(id: String) -> bool:
	if id != completion_id or completion_id.is_empty() or receipt_consumed or letter_pending:
		return false
	receipt_consumed = true
	if not _save():
		receipt_consumed = false
		return false
	return true


func restart() -> void:
	state = _initial()
	history.clear()
	_truncated = false
	letter_pending = false
	started = true
	_save()


func set_tutorial_step(step: int) -> void:
	if step > tutorial_step and step <= 3:
		tutorial_step = step
		_save()


func mark_assisted() -> void:
	assisted = true
	_save()


func verified_hint() -> Dictionary:
	if cleared or letter_pending:
		return {}
	var key := _layout_key(state)
	if not _hint_layout.is_empty() and _hint_layout != key:
		return {}
	var report := inspect()
	var prior_layouts := {}
	var initial := _layout_key(_initial())
	for entry in history + [state]:
		var layout := _layout_key(entry)
		if layout != initial:
			prior_layouts[layout] = true
	if prior_layouts.size() < 2 and not (report.count == 6 and report.groups.size() == 1 and report.bad.is_empty()):
		return {}
	if report.ok:
		return {}
	# Check the authored continuation against the actual current poses. It
	# preserves every existing pose and only yields a step after a valid read.
	var probe = get_script().new("", level)
	probe.state = state.duplicate(true)
	var first := {}
	for action in level.witness:
		if action.type != "place":
			continue
		var id: String = action.id
		if probe.state.poses.has(id):
			continue
		var step := {"type": "place", "id": id, "x": int(action.x), "y": int(action.y)}
		if not probe.act(step):
			return {}
		if first.is_empty():
			first = step
	if first.is_empty() or not probe.inspect().ok:
		return {}
	if _hint_layout.is_empty():
		_hint_layout = key
		mark_assisted()
	return first


func _layout_key(layout: Dictionary) -> String:
	var ids: Array = layout.poses.keys()
	ids.sort()
	var parts := PackedStringArray()
	for id in ids:
		var pose: Dictionary = layout.poses[id]
		parts.append("%s:%d:%d:%d" % [id, pose.x, pose.y, pose.r])
	for id in level.deck:
		parts.append("%s:%d" % [id, layout.turns[id]])
	return "|".join(parts)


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
	if not value is Dictionary or value.get("version") != 1 or value.get("level_version") != int(level.levelVersion) or value.get("rules_version") != int(level.rulesVersion):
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
		if not _valid_state(value.victory) or value.victory.report == null or not inspect(value.victory).ok or not value.completion_id.begins_with("signal:01:") or value.completion_id.length() != 42:
			return false
		if value.receipt != {"station": "signal", "levelId": "signal:01", "firstClear": true, "completionId": value.completion_id}:
			return false
	elif value.letter_pending or value.receipt_consumed or not value.completion_id.is_empty() or not value.victory.is_empty() or not value.receipt.is_empty():
		return false
	if value.state.report != null and value.state.report.ok and not value.cleared:
		return false
	if value.letter_pending and (not inspect(value.state).ok or value.state.report == null):
		return false
	if not value.get("hint_layout", "") is String or value.get("hint_layout", "").length() > 384:
		return false
	_hint_layout = value.get("hint_layout", "")
	state = value.state.duplicate(true)
	history = value.history.duplicate(true)
	cleared = value.cleared
	letter_pending = value.letter_pending
	receipt_consumed = value.receipt_consumed
	completion_id = value.completion_id
	_victory = value.victory.duplicate(true)
	_receipt = value.receipt.duplicate(true)
	_truncated = value.truncated
	_revision = value.revision
	tutorial_step = value.tutorial_step
	assisted = value.assisted
	started = true
	return true


func _save() -> bool:
	if _read_only:
		save_ok = false
		return false
	if _path.is_empty():
		return true
	var file := ConfigFile.new()
	var error := file.load(_path)
	if error != OK and error != ERR_FILE_NOT_FOUND:
		_read_only = true
		save_ok = false
		return false
	var previous = get_script().new("", level)
	# Optimistic revision checking prevents a stale scene from erasing a newer
	# clear, consumed receipt, or resumed layout. Invalid stores remain untouched.
	if file.has_section(SECTION):
		if not previous._restore(file.get_value(SECTION, "attempt", null)) or previous._revision != _revision:
			_read_only = true
			save_ok = false
			push_warning("Signal save changed outside this attempt; existing progress preserved.")
			return false
	elif _revision != 0:
		_read_only = true
		save_ok = false
		return false
	file.set_value(SECTION, "attempt", {"version": 1, "level_version": int(level.levelVersion), "rules_version": int(level.rulesVersion), "revision": _revision + 1, "state": state, "history": history, "truncated": _truncated, "cleared": cleared, "letter_pending": letter_pending, "completion_id": completion_id, "receipt_consumed": receipt_consumed, "victory": _victory, "receipt": _receipt, "tutorial_step": tutorial_step, "assisted": assisted, "hint_layout": _hint_layout})
	var meaningful: bool = (not previous.cleared and (cleared or not _same_board(previous.state, state))) or (previous.cleared and receipt_consumed and not previous.receipt_consumed)
	var temp := _path + ".tmp"
	save_ok = file.save(temp) == OK and DirAccess.rename_absolute(temp, _path) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == file.get_value(SECTION, "attempt")
		if not save_ok:
			push_warning("Signal progress write could not be confirmed; Home journey was not advanced.")
			return false
	if save_ok:
		_revision += 1
	else:
		push_warning("Signal save failed; previous progress preserved.")
		if FileAccess.file_exists(temp):
			DirAccess.remove_absolute(temp)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok
