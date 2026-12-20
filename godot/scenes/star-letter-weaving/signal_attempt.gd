extends RefCounted

const HintSolver := preload("res://scenes/star-letter-weaving/signal_hint_solver.gd")

# Only a verified first clear or its signature advances the Home journey.
signal verified_play_saved

## Native signal rules. Coordinates describe an unbounded sheet, not the viewport.

const HISTORY_LIMIT := 100
const GESTURE_VERSION := 3
const MAX_COORD := 2147483000
const SECTION := "signal"
const HINT_SAVE_RETRY := "暂时记不住这一步，稍后再试"
const FREE_HINT_LIMIT := 3
const HINTS_EXHAUSTED := "本局提示已用完"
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
var attempt_id := ""
var gesture: Dictionary = {}
# Only the order started during this visit consumes its share. A restored
# waiting/earned order belongs to the previous visit, even if settled now.
var _entry_share_id := ""
var share_hints_enabled := false
var video_hints_enabled := false
var gesture_write_count := 0
var _path: String
var _signature := ""
var _read_only := false
var _revision := 0
var _victory: Dictionary = {}
var _receipt: Dictionary = {}
var _disk_file: ConfigFile
var _disk_bytes := PackedByteArray()
var _disk_exists := false
var _confirmed_previous: Dictionary
var _rules_only := false
var gesture_preflight_count := 0


static func _catalog() -> Array:
	return (load("res://assets/signal-play/levels.tres") as JSON).data.levels


static func levels() -> Array:
	return _catalog().duplicate(true)


static func level_count() -> int:
	return _catalog().size()


static func save_path(base_path: String, level_number: int) -> String:
	return "" if base_path.is_empty() else base_path + ".s%02d.cfg" % level_number


static func open(base_path: String = "user://signal-weaving", level_number: int = 1):
	var catalog := _catalog()
	assert(level_number >= 1 and level_number <= catalog.size())
	var path := save_path(base_path, level_number)
	return load("res://scenes/star-letter-weaving/signal_attempt.gd").new(path, catalog[level_number - 1])


func _init(path: String, catalog: Dictionary) -> void:
	level = catalog.duplicate(true)
	assert(str(level.id).begins_with("signal:") and level.deck.size() == 9, "Invalid signal catalog")
	_signature = JSON.stringify([level.id, level.levelVersion, level.rulesVersion, level.deck, level.initialPoses, level.get("initialTurns", {})]).sha256_text()
	_path = path
	state = _initial()
	_new_attempt_id()
	gesture = _new_gesture_ledger()
	if path.is_empty():
		return
	var file := ConfigFile.new()
	var source := FileAccess.open(path, FileAccess.READ)
	if source == null and FileAccess.get_open_error() == ERR_FILE_NOT_FOUND:
		_remember_confirmed(file, PackedByteArray(), false)
		return
	var bytes := source.get_buffer(source.get_length()) if source != null else PackedByteArray()
	_read_only = source == null or source.get_error() not in [OK, ERR_FILE_EOF] or file.parse(bytes.get_string_from_utf8()) != OK
	if not _read_only:
		_read_only = not file.has_section_key(SECTION, "attempt") or not _restore(file.get_value(SECTION, "attempt"), _saved_gesture(file), file.get_value(SECTION, "attempt_id", ""))
	if not _read_only:
		_remember_confirmed(file, bytes, true)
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


func _valid_pose(pose: Dictionary) -> bool:
	if pose.size() != 3:
		return false
	for key in ["x", "y", "r"]:
		if not _integer(pose.get(key)):
			return false
	return pose.r >= 0 and pose.r <= 3


# Each caller owns a fresh board. Stop at the first overlap, including in
# historical positions that do not carry a seam report.
func _occupy(occupied: Dictionary, projected: Array) -> bool:
	for cell in projected:
		var point := Vector2i(cell.x, cell.y)
		if occupied.has(point):
			return false
		occupied[point] = true
	return true


func fits(id: String, pose: Dictionary, layout: Dictionary = state) -> bool:
	if not level.deck.has(id) or not _valid_pose(pose):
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
	var projected := {}
	var geometry := true
	var occupied := {}
	for id in level.deck:
		if layout.poses.has(id):
			ids.append(id)
			projected[id] = cells(id, layout)
			geometry = geometry and _valid_pose(layout.poses[id]) and _occupy(occupied, projected[id])
	var edges: Array = []
	var bad: Array = []
	for i in ids.size():
		for j in range(i + 1, ids.size()):
			var contacts: Array = []
			for a in projected[ids[i]]:
				for b in projected[ids[j]]:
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
	if record and not _rules_only:
		history.append(state.duplicate(true))
		if history.size() > HISTORY_LIMIT:
			history.pop_front()
	state = next
	started = true
	last_message = ""
	if not _rules_only:
		_gesture_update_completion()
	return true


func undo() -> bool:
	if letter_pending or (cleared and not receipt_consumed) or history.is_empty():
		return false
	var camera: Dictionary = state.camera.duplicate()
	state = history.pop_back()
	state.camera = camera
	state.report = null
	_gesture_update_completion()
	return true


func read(timings: Dictionary = {}) -> Dictionary:
	var judging := Time.get_ticks_usec()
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
	var saving := Time.get_ticks_usec()
	if state.report.ok:
		_save(false, timings)
	timings.judgeMs = (saving - judging) / 1000.0
	timings.saveMs = (Time.get_ticks_usec() - saving) / 1000.0 if state.report.ok else 0.0
	result.firstClear = result.firstClear and persisted_clear
	result.saved = state.report.ok and save_ok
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


func _new_attempt_id() -> void:
	attempt_id = "%s:%d:%d" % [str(level.id), Time.get_ticks_usec(), randi()]


func begin_hint_entry() -> void:
	_entry_share_id = ""


func discard_session() -> bool:
	if not _reset_session():
		return false
	begin_hint_entry()
	return true


func _reset_session() -> bool:
	# Even a first clear that has not reached disk owns its original result and ID.
	# Closing the letter is only the first half of signing for that result.
	if letter_pending or (cleared and not receipt_consumed):
		return false
	state = _initial()
	history.clear()
	last_message = ""
	started = _disk_exists or cleared
	_new_attempt_id()
	gesture = _session_ledger()
	return true


func restart() -> bool:
	if not _reset_session():
		return false
	assistance = "independent"
	started = true
	return true


func set_tutorial_step(step: int) -> void:
	if step > tutorial_step and step <= 3:
		tutorial_step = step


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


func merged_actions(actions: Array, offset := {"x": 0, "y": 0}) -> Array:
	var result: Array = []
	for raw in actions:
		var action := _translated_action(raw, offset)
		if action.type == "rotate" and not result.is_empty():
			var previous: Dictionary = result.back()
			if previous.type == "rotate" and previous.id == action.id:
				previous.turns += 1
				result[result.size() - 1] = previous
				continue
		if action.type == "rotate":
			action.turns = 1
		result.append(action)
	return result


func _gesture_clone():
	var clone = get_script().new("", level)
	clone._rules_only = true
	clone.state = state.duplicate(true)
	return clone


func _gesture_set_geometry(layout: Dictionary) -> void:
	assert(_rules_only, "Only a detached rule probe may install geometry")
	state = layout.duplicate(true)


func _apply_gesture_action(action: Dictionary) -> bool:
	match str(action.get("type", "")):
		"rotate":
			var id := str(action.get("id", ""))
			for turn in int(action.get("turns", 1)):
				if not act({"type": "rotate", "id": id}):
					return false
			return not action.has("target_turn") or int(state.turns[id]) == int(action.target_turn)
		"place", "return":
			return act(_native_action(action))
		"opening_pair":
			for placement in action.get("placements", []):
				var id := str(placement.get("id", ""))
				var target := {"x": int(placement.x), "y": int(placement.y), "r": int(placement.r)}
				if state.poses.get(id, {}) == target:
					continue
				for turn in int(placement.get("turns", 0)):
					if not act({"type": "rotate", "id": id}):
						return false
				if state.poses.get(id, {}) != target and not act({"type": "place", "id": id, "x": target.x, "y": target.y}):
					return false
			return _opening_pair_valid(action)
	return false


func _opening_pair_valid(action: Dictionary) -> bool:
	var placements: Array = action.get("placements", [])
	if placements.size() != 2:
		return false
	var first := str(placements[0].id)
	var second := str(placements[1].id)
	if not state.poses.has(first) or not state.poses.has(second):
		return false
	var report := inspect()
	if report.bad.any(func(edge: Dictionary): return edge.a in [first, second] or edge.b in [first, second]):
		return false
	return report.edges.any(func(edge: Dictionary): return edge.ok and ((edge.a == first and edge.b == second) or (edge.a == second and edge.b == first)))


func _gesture_solver() -> RefCounted:
	return HintSolver.new(self)


func gesture_preflight(preferred: Dictionary = {}) -> Dictionary:
	gesture_preflight_count += 1
	return _gesture_finish_gate(_gesture_route(preferred))


func _gesture_route(preferred: Dictionary = {}) -> Dictionary:
	var report := inspect()
	if letter_pending or report.ok:
		return {"ok": false, "reason": "finish", "remaining": 0, "conflicts": [], "suspects": []}
	var solved: Dictionary = _gesture_solver().solve(preferred)
	var total := merged_actions(level.get("hintActions", [])).size()
	if solved.path.is_empty():
		var budget_hit: bool = solved.get("budget_hit", false)
		return {"ok": false, "reason": "budget" if budget_hit else "off_route",
			"conflicts": [] if budget_hit else report.bad.duplicate(true),
			"suspects": [] if budget_hit else _outer_cards(report), "budget_hit": budget_hit}
	return {"ok": true, "action": solved.path[0].duplicate(true), "remaining": solved.path.size(),
		"total": total, "stage": solved.stage, "conflicts": [], "suspects": []}


func _gesture_finish_gate(ready: Dictionary) -> Dictionary:
	if not ready.get("ok", false) or three_free_hints():
		return ready
	if int(ready.get("remaining", 0)) <= 1:
		var report := inspect()
		return {"ok": false, "reason": "finish", "remaining": ready.remaining,
			"conflicts": report.bad.duplicate(true), "suspects": []}
	return ready


func _gesture_pending_preflight(pending: Dictionary) -> Dictionary:
	gesture_preflight_count += 1
	return _gesture_finish_gate(_gesture_route(pending.get("action", {})))


func _outer_cards(report: Dictionary) -> Array[String]:
	var degree: Dictionary = {}
	for id in report.get("groups", []).reduce(func(all, group): return all + group, []):
		degree[id] = 0
	for edge in report.get("edges", []):
		if edge.ok:
			degree[edge.a] = int(degree.get(edge.a, 0)) + 1
			degree[edge.b] = int(degree.get(edge.b, 0)) + 1
	var result: Array[String] = []
	for id in degree:
		if int(degree[id]) <= 1:
			result.append(str(id))
	result.sort()
	return result


func gesture_enabled() -> bool:
	for candidate in _catalog():
		if candidate.get("id") == level.get("id"):
			return level == candidate
	return false


# Keep the old limit as metadata for legacy validation and the video simulator.
# New share orders and claims have no lifetime cap.
func _new_gesture_ledger() -> Dictionary:
	var total := merged_actions(level.get("hintActions", [])).size()
	var cap := mini(3, maxi(0, total - 2)) if total >= 4 else mini(1, maxi(0, total - 1))
	return {"version": GESTURE_VERSION, "level_id": str(level.id), "steps": total, "limit": cap,
		"free_used": 0, "share_used": 0, "video_used": 0, "total_used": 0, "serial": 0,
		"pending": {}, "authorization": {}, "grants": {}, "playtest_reveals": {}, "legacy_reveals": 0,
		"compensations": 0, "commercial_paused": false}


func _valid_gesture(value: Variant) -> bool:
	if not value is Dictionary or not value.get("version") is int or value.version not in [1, 2, GESTURE_VERSION] or value.get("level_id") != str(level.id):
		return false
	for key in ["steps", "limit", "free_used", "share_used", "video_used", "total_used", "serial", "legacy_reveals", "compensations"]:
		if not value.get(key) is int or value[key] < 0:
			return false
	var total := merged_actions(level.get("hintActions", [])).size()
	var cap := mini(3, maxi(0, total - 2)) if total >= 4 else mini(1, maxi(0, total - 1))
	if value.version < 3 and (value.total_used > cap or value.share_used > mini(1, maxi(0, cap - 1))):
		return false
	if (value.steps != total or value.limit != cap
			or value.total_used != value.free_used + value.share_used + value.video_used
			or value.free_used > mini(1, cap)
			or value.video_used > maxi(0, cap - 2) or value.serial < value.total_used
			or value.legacy_reveals > FREE_HINT_LIMIT or value.compensations > 1
			or not value.get("commercial_paused") is bool):
		return false
	if (value.share_used > 0 or value.video_used > 0) and value.free_used != 1:
		return false
	var reveals: Variant = value.get("playtest_reveals", {})
	if not reveals is Dictionary or reveals.size() > FREE_HINT_LIMIT:
		return false
	for key in reveals:
		if not key is String or key.length() != 64 or not key.is_valid_hex_number(false) or not reveals[key] is bool:
			return false
	var extra: int = reveals.values().count(true)
	if not reveals.is_empty() and (value.free_used != 1 or reveals.size() - extra > 1 or extra > 2 or value.serial < value.total_used + extra):
		return false
	var grants: Variant = value.get("grants", {})
	if not grants is Dictionary or grants.size() > value.total_used + extra:
		return false
	var ids := {}
	var remaining := {"free": value.free_used + extra, "share": value.share_used, "video": value.video_used}
	for key in grants:
		var grant: Variant = grants[key]
		if (not key is String or key.length() != 64 or not key.is_valid_hex_number(false)
				or not grant is Dictionary or grant.size() != 2 or not grant.get("id") is String
				or not grant.id.begins_with("signal-gesture:%s:" % str(level.id)) or ids.has(grant.id)
				or not grant.get("channel") in remaining or remaining[grant.channel] <= 0):
			return false
		ids[grant.id] = true
		remaining[grant.channel] -= 1
	for key in ["pending", "authorization"]:
		if not value.get(key) is Dictionary:
			return false
		var record: Dictionary = value[key]
		if record.is_empty():
			continue
		if (not record.get("id") is String or not record.id.begins_with("signal-gesture:%s:" % str(level.id))
				or not record.get("channel") in ["free", "share", "video"]):
			return false
		# v1 stored the original play position. Validate it before discarding it.
		if value.version >= 2:
			if key != "pending":
				return false
			if record.has("preview_key"):
				if (record.size() != 5 or record.channel != "free" or record.get("counted") != true
						or not reveals.has(record.preview_key) or grants.has(record.preview_key)):
					return false
			elif record.size() != 4:
				return false
		elif not _valid_gesture_action(record.get("action")) or not _valid_state(record.get("before")):
			return false
		if key == "pending":
			if ids.has(record.id) or not record.get("phase") in ["waiting", "earned"] or not record.get("counted") is bool:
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
		else:
			if value[record.channel + "_used"] == 0 or not record.get("attempt_id") is String or not record.attempt_id.begins_with(str(level.id) + ":"):
				return false
			if not record.get("completed") is bool or not record.get("presented") is bool or not _valid_state(record.get("after")):
				return false
			var probe = _gesture_clone()
			probe._gesture_set_geometry(record.before)
			if not probe._apply_gesture_action(record.action) or not _same_board(probe.state, record.after):
				return false
	return true


func _valid_gesture_action(action: Variant) -> bool:
	if not action is Dictionary or not action.get("type") is String:
		return false
	if action.type == "opening_pair":
		var placements: Variant = action.get("placements")
		if not placements is Array or placements.size() != 2:
			return false
		var ids: Dictionary = {}
		for placement in placements:
			if (not placement is Dictionary or not level.deck.has(placement.get("id", ""))
					or not _integer(placement.get("x")) or not _integer(placement.get("y"))
					or not placement.get("r") is int or placement.r < 0 or placement.r > 3
					or not placement.get("turns") is int or placement.turns < 0 or placement.turns > 3):
				return false
			ids[placement.id] = true
		return ids.size() == 2
	if not level.deck.has(action.get("id", "")):
		return false
	match str(action.type):
		"rotate":
			return (action.get("turns") is int and action.turns >= 1 and action.turns <= 3
				and action.get("target_turn") is int and action.target_turn >= 0 and action.target_turn <= 3)
		"place":
			return _integer(action.get("x")) and _integer(action.get("y"))
		"return":
			return true
	return false


func _gesture_geometry() -> Dictionary:
	return state.duplicate(true)


func _gesture_block(reason: String, detail: Dictionary = {}) -> Dictionary:
	var result := {"state": "blocked", "reason": reason}
	if detail.has("remaining"):
		result.remaining = detail.remaining
	if detail.has("conflicts"):
		result.conflicts = detail.conflicts
		result.suspects = detail.get("suspects", [])
	return result


func _playtest_spent() -> int:
	var extra: int = gesture.get("playtest_reveals", {}).values().count(true)
	return mini(FREE_HINT_LIMIT, int(gesture.get("legacy_reveals", 0)) + gesture.total_used + extra)


func _playtest_key(before: Dictionary, action: Dictionary) -> String:
	return JSON.stringify([before.poses, before.turns, action]).sha256_text()


func _review_known(action: Dictionary, layout_ready: Variant) -> Dictionary:
	# The same verified step may precede an earned order on a fresh board.
	# Replay that step under its original grant and leave the other order intact.
	var key := _playtest_key(state, action)
	var reveals: Dictionary = gesture.get("playtest_reveals", {})
	if reveals.get(key, false) and not three_free_hints():
		return {}
	var grant: Dictionary = gesture.grants.get(key, {})
	if grant.is_empty():
		# Older preview ledgers only retained hashes. A charged, unshown free
		# grant also has a hash, so let the original order authorize it first.
		if not reveals.has(key) or (gesture.pending.get("channel") == "free" and gesture.pending.get("counted", false)
				and gesture.pending.get("preview_key", key) == key):
			return {}
		grant = {"id": "", "channel": "free"}
	if not _gesture_layout_ready(layout_ready, action):
		return _gesture_block("layout")
	var probe = _gesture_clone()
	if not probe._apply_gesture_action(action):
		return _gesture_block("off_route")
	if assistance != "assisted" and not mark_assisted():
		return _gesture_block("save_failed")
	if not gesture.authorization.is_empty() and not gesture.authorization.presented:
		gesture = _session_ledger()
	gesture.authorization = {"id": grant.id, "channel": grant.channel, "attempt_id": attempt_id,
		"action": action.duplicate(true), "before": _gesture_geometry(), "after": probe.state.duplicate(true),
		"presented": true, "completed": false}
	return {"state": "authorized", "action": action.duplicate(true), "request_id": grant.id, "channel": grant.channel}


func gesture_status() -> Dictionary:
	var result := {"state": "unavailable", "enabled": gesture_enabled(), "limit": gesture.limit, "total_used": gesture.total_used,
		"free_remaining": maxi(0, 1 - int(gesture.free_used)), "request_id": "", "channel": "", "phase": ""}
	var playtest := _three_free_hints()
	if playtest:
		result.limit = FREE_HINT_LIMIT
		result.total_used = _playtest_spent()
		result.free_remaining = maxi(0, FREE_HINT_LIMIT - result.total_used)
	if not result.enabled:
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


func _geometry_matches_after(action: Dictionary, after: Dictionary) -> bool:
	var id := str(action.get("id", ""))
	if action.type == "return":
		return not state.poses.has(id)
	return state.poses.get(id, {}) == after.poses.get(id, {})


func _gesture_action_done(auth: Dictionary) -> bool:
	var action: Dictionary = auth.action
	if action.type == "opening_pair":
		return _opening_pair_valid(action)
	var id := str(action.get("id", ""))
	if not level.deck.has(id):
		return false
	if action.type == "rotate":
		return int(state.turns[id]) == int(action.target_turn)
	return _geometry_matches_after(action, auth.after)


func _gesture_update_completion() -> void:
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.attempt_id != attempt_id:
		return
	if auth.completed and _same_board(state, auth.before):
		gesture.authorization.completed = false
		auth = gesture.authorization
	if not auth.completed and _gesture_action_done(auth):
		gesture.authorization.completed = true
		if not auth.presented and gesture.pending.is_empty():
			gesture = _session_ledger()


func _session_ledger(source: Dictionary = gesture) -> Dictionary:
	# The hand may replay against live geometry only. Before its first frame the
	# same order is still claimable, even if the app closes after authorization.
	var ledger := source.duplicate()
	ledger.version = GESTURE_VERSION
	ledger.pending = {}
	ledger.authorization = {}
	ledger.playtest_reveals = source.get("playtest_reveals", {}).duplicate()
	ledger.grants = source.get("grants", {}).duplicate(true)
	var auth: Dictionary = source.authorization
	var pending: Dictionary = source.pending
	if not pending.is_empty():
		ledger.pending = {"id": pending.id, "channel": pending.channel, "phase": pending.phase, "counted": pending.counted}
	elif not auth.is_empty() and not auth.presented:
		ledger.pending = {"id": auth.id, "channel": auth.channel, "phase": "earned", "counted": true}
	if ledger.pending.get("channel") == "free" and ledger.pending.counted:
		var order: Dictionary = auth if pending.is_empty() else pending
		var preview_key: String = order.get("preview_key", "")
		if order.has("before"):
			preview_key = _playtest_key(order.before, order.action)
		elif preview_key.is_empty():
			# Older compact orders can be linked only when one charge is unshown.
			var unmatched: Array = ledger.playtest_reveals.keys().filter(func(key): return not ledger.grants.has(key))
			if unmatched.size() == 1:
				preview_key = unmatched[0]
		if ledger.playtest_reveals.has(preview_key) and not ledger.grants.has(preview_key):
			ledger.pending.preview_key = preview_key
	if auth.get("presented", false) and not auth.id.is_empty():
		var key := _playtest_key(auth.before, auth.action)
		ledger.grants[key] = {"id": auth.id, "channel": auth.channel}
		if auth.channel == "free" and ledger.playtest_reveals.is_empty():
			ledger.playtest_reveals[key] = false
	return ledger


func _gesture_owner_ok() -> bool:
	if _read_only or _path.is_empty():
		return false
	var source := FileAccess.open(_path, FileAccess.READ)
	var error := FileAccess.get_open_error()
	if source == null:
		return error == ERR_FILE_NOT_FOUND and not _disk_exists
	if not _disk_exists:
		return false
	var bytes := source.get_buffer(source.get_length())
	error = source.get_error()
	return error in [OK, ERR_FILE_EOF] and bytes == _disk_bytes


func _gesture_write(phase := "ledger") -> bool:
	gesture_write_count += 1
	var started_at := Time.get_ticks_usec()
	var saved := _save(true)
	WechatPlatform.report("signal_hint_checkpoint", {"phase": phase, "level": str(level.id),
		"durationMs": (Time.get_ticks_usec() - started_at) / 1000.0, "ok": saved})
	return saved


func _gesture_layout_ready(gate: Variant, action: Dictionary) -> bool:
	return bool(gate.call(action.duplicate(true))) if gate is Callable else gate == true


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
	gesture.grants[_playtest_key(auth.before, auth.action)] = {"id": auth.id, "channel": auth.channel}
	return true


func _gesture_replay(layout_ready: Variant) -> Dictionary:
	var auth: Dictionary = gesture.authorization
	if auth.is_empty() or auth.attempt_id != attempt_id:
		return _gesture_block("attempt")
	var action: Dictionary = auth.action.duplicate(true)
	if not _same_board(_gesture_geometry(), auth.before):
		var ready: Dictionary
		if auth.action.get("type") == "opening_pair":
			ready = _opening_pair_route(auth)
		else:
			ready = _gesture_finish_gate(_gesture_route(auth.action))
		if not ready.ok:
			return _gesture_block(ready.reason, ready)
		if ready.action != auth.action:
			if auth.presented and not _replay_variant(auth.action, ready.action):
				return _gesture_block("off_route")
			if not auth.presented:
				var known := _review_known(ready.action, layout_ready)
				if not known.is_empty():
					return known
				if not _gesture_layout_ready(layout_ready, ready.action):
					return _gesture_block("layout")
				return _gesture_authorize(ready.action, auth.channel, _session_ledger().pending)
			action = ready.action.duplicate(true)
	if not _gesture_layout_ready(layout_ready, action):
		return _gesture_block("layout")
	return {"state": "replay", "action": action, "request_id": auth.id,
		"channel": auth.channel, "awaiting_first_frame": not auth.presented}


func _opening_pair_route(auth: Dictionary) -> Dictionary:
	var action: Dictionary = auth.action.duplicate(true)
	var placements: Array = action.placements
	var first: Dictionary = placements[0]
	if state.poses.has(first.id):
		var actual: Dictionary = state.poses[first.id]
		if int(actual.r) != int(first.r):
			return _gesture_block("off_route")
		var delta := Vector2i(int(actual.x) - int(first.x), int(actual.y) - int(first.y))
		for placement in placements:
			placement.x += delta.x
			placement.y += delta.y
	for placement in placements:
		placement.turns = 0 if state.poses.get(placement.id, {}) == {"x": int(placement.x), "y": int(placement.y), "r": int(placement.r)} else posmod(int(placement.r) - int(state.turns[placement.id]), 4)
	var probe = _gesture_clone()
	if not probe._apply_gesture_action(action):
		return _gesture_block("off_route")
	var continuation: Dictionary = probe._gesture_solver().solve()
	if continuation.path.is_empty():
		return _gesture_block("off_route")
	return _gesture_finish_gate({"ok": true, "action": action, "remaining": continuation.path.size() + 1,
		"stage": 0, "conflicts": [], "suspects": []})


func _replay_variant(original: Dictionary, candidate: Dictionary) -> bool:
	if original == candidate:
		return true
	if original.get("type") == "opening_pair" and candidate.get("type") == "opening_pair":
		return true
	if original.get("type") == "rotate" and candidate.get("type") == "rotate" and original.get("id") == candidate.get("id"):
		return (original.get("target_turn") == candidate.get("target_turn")
			and int(candidate.get("turns", 0)) >= 1 and int(candidate.get("turns", 0)) < int(original.get("turns", 1)))
	return false


func request_gesture(layout_ready: Variant = true) -> Dictionary:
	var status := gesture_status()
	if not status.enabled:
		return _gesture_block("disabled")
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	if status.state == "replay":
		return _gesture_replay(layout_ready)
	if status.state == "pending":
		return claim_gesture(layout_ready) if status.phase == "earned" else status
	var ready := gesture_preflight()
	if ready.ok:
		var known := _review_known(ready.action, layout_ready)
		if not known.is_empty():
			return known
	if status.state == "exhausted" and not _three_free_hints():
		return _gesture_block("off_route" if ready.get("reason", "") == "off_route" else "exhausted", ready)
	if status.state == "unavailable":
		return _gesture_block("unavailable")
	if not ready.ok:
		return _gesture_block(ready.reason, ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if status.state in ["free", "exhausted"]:
		return _gesture_authorize(ready.action, "free")
	if not _gesture_write():
		return _gesture_block("save_failed")
	return {"state": "confirm", "channel": status.state}


func confirm_gesture(channel: String, layout_ready: Variant = true, channel_available := true) -> Dictionary:
	var status := gesture_status()
	if not status.enabled or not _gesture_owner_ok():
		return _gesture_block("ownership")
	if status.state == "pending":
		return status
	if channel not in ["share", "video"] or status.state != channel:
		return _gesture_block("channel")
	var ready := gesture_preflight()
	if not ready.ok:
		return _gesture_block(ready.reason, ready)
	var known := _review_known(ready.action, layout_ready)
	if not known.is_empty():
		return known
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if not channel_available:
		return _gesture_block("unavailable")
	var prior := gesture.duplicate(true)
	gesture.serial += 1
	var id := "signal-gesture:%s:%d:%s" % [str(level.id), gesture.serial, attempt_id]
	gesture.pending = {"id": id, "channel": channel, "phase": "waiting", "counted": false,
		"action": ready.action.duplicate(true)}
	if not _gesture_write():
		gesture = prior
		return _gesture_block("save_failed")
	if channel == "share":
		_entry_share_id = id
	return {"state": "waiting", "request_id": id, "channel": channel, "phase": "waiting"}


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
	elif outcome not in ["cancel", "failure", "failed", "incomplete"] and not accepted:
		return _gesture_block("evidence")
	if accepted:
		gesture.pending.phase = "earned"
	elif outcome != "uncertain":
		gesture.pending = {}
	if not _gesture_write():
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
	var known := _review_known(ready.action, layout_ready)
	if not known.is_empty():
		return known
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	return _gesture_authorize(ready.action, pending.channel, pending)


func _gesture_authorize(action: Dictionary, channel: String, pending: Dictionary = {}) -> Dictionary:
	var prior := gesture.duplicate(true)
	var prior_help := [assistance, assisted]
	var counted: bool = pending.get("counted", false)
	var playtest := _three_free_hints() and channel == "free" and not counted
	if playtest:
		var reveals: Dictionary = gesture.get("playtest_reveals", {}).duplicate()
		var auth: Dictionary = gesture.authorization
		if reveals.is_empty() and auth.get("channel") == "free":
			reveals[_playtest_key(auth.before, auth.action)] = false
		var key := _playtest_key(_gesture_geometry(), action)
		if not reveals.has(key):
			if _playtest_spent() >= FREE_HINT_LIMIT:
				return _gesture_block("exhausted")
			reveals[key] = gesture.free_used > 0
			counted = reveals[key]
		else:
			counted = true
		gesture.playtest_reveals = reveals
	var id: String = pending.get("id", "")
	if id.is_empty():
		gesture.serial += 1
		id = "signal-gesture:%s:%d:%s" % [str(level.id), gesture.serial, attempt_id]
	var probe = _gesture_clone()
	if not probe._apply_gesture_action(action):
		gesture = prior
		return _gesture_block("off_route")
	if pending.has("preview_key"):
		# Move the charge with the order. The old step was never shown.
		var extra: bool = gesture.playtest_reveals[pending.preview_key]
		gesture.playtest_reveals.erase(pending.preview_key)
		gesture.playtest_reveals[_playtest_key(state, action)] = extra
	if not counted:
		gesture.total_used += 1
		gesture[channel + "_used"] += 1
	gesture.authorization = {"id": id, "channel": channel, "attempt_id": attempt_id,
		"action": action.duplicate(true), "before": _gesture_geometry(), "after": probe.state.duplicate(true),
		"presented": false, "completed": false}
	gesture.pending = {}
	assistance = "assisted"
	assisted = true
	if not _gesture_write("authorize"):
		gesture = prior
		assistance = prior_help[0]
		assisted = prior_help[1]
		return _gesture_block("save_failed")
	return {"state": "authorized", "action": action.duplicate(true), "request_id": id, "channel": channel}


func _three_free_hints() -> bool:
	return three_free_hints()


func three_free_hints() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func hints_remaining() -> int:
	var status := gesture_status()
	return int(status.free_remaining) if status.enabled else FREE_HINT_LIMIT - free_hint_steps.size()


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
	var occupied := {}
	for id in value.poses:
		var pose = value.poses[id]
		if not level.deck.has(id) or not pose is Dictionary or not _valid_pose(pose):
			return false
		if pose.r != value.turns[id]:
			return false
		if value.report == null and not _occupy(occupied, cells(id, value)):
			return false
	if value.report == null:
		return true
	if not value.report is Dictionary:
		return false
	# Only an exact match can be used by the receipt and recovery checks.
	var verified := inspect(value)
	return verified.geometry and value.report == verified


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


func _saved_gesture(file: ConfigFile) -> Variant:
	return file.get_value(SECTION, "gesture") if file.has_section_key(SECTION, "gesture") else null


func _restore(value: Variant, saved_gesture: Variant = null, saved_attempt_id: Variant = "") -> bool:
	if not saved_attempt_id is String:
		return false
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
		if not _valid_state(value.victory) or value.victory.report == null or not value.victory.report.ok or not value.completion_id.begins_with(str(level.id) + ":") or value.completion_id.length() != str(level.id).length() + 33:
			return false
		if value.receipt != {"station": "signal", "levelId": level.id, "firstClear": true, "completionId": value.completion_id}:
			return false
	elif value.letter_pending or value.receipt_consumed or not value.completion_id.is_empty() or not value.victory.is_empty() or not value.receipt.is_empty():
		return false
	if value.state.report != null and value.state.report.ok and not value.cleared:
		return false
	if value.letter_pending and (value.state.report == null or not value.state.report.ok):
		return false
	if saved_attempt_id != "" and not saved_attempt_id.begins_with(str(level.id) + ":"):
		return false
	if saved_gesture != null and not _valid_gesture(saved_gesture):
		return false
	cleared = value.cleared
	persisted_clear = cleared
	letter_pending = value.letter_pending
	receipt_consumed = value.receipt_consumed
	completion_id = value.completion_id
	_victory = value.victory.duplicate(true)
	_receipt = value.receipt.duplicate(true)
	_revision = value.revision
	tutorial_step = value.tutorial_step
	assisted = value.assisted
	# Answers are gated on durable writes; retain known provenance across resume.
	# Records from before provenance was stored remain explicitly unknown.
	assistance = value.get("assistance", "unknown")
	first_clear_assistance = value.get("first_clear_assistance", "unknown")
	free_hint_steps = saved_hint_steps.duplicate()
	if saved_gesture == null:
		gesture = _new_gesture_ledger()
		gesture.legacy_reveals = free_hint_steps.size()
	else:
		gesture = _session_ledger(saved_gesture)
	started = true
	# The constructor already owns a fresh board and attempt ID. Only an open
	# letter or unsigned receipt needs the validated result, never an undo stack.
	if letter_pending or (cleared and not receipt_consumed):
		# Older builds allowed a replay before signing the original victory.
		state = value.state.duplicate(true) if value.state.report != null and value.state.report.ok else _victory.duplicate(true)
	return true


func _matches_checkpoint(readback: ConfigFile, with_gesture: bool) -> bool:
	if not readback.has_section_key(SECTION, "attempt") or readback.get_value(SECTION, "attempt") != _disk_file.get_value(SECTION, "attempt"):
		return false
	return not with_gesture or (_saved_gesture(readback) == _saved_gesture(_disk_file)
		and readback.get_value(SECTION, "attempt_id", "") == _disk_file.get_value(SECTION, "attempt_id", ""))


func _remember_confirmed(file: ConfigFile, bytes: PackedByteArray, exists: bool) -> void:
	_disk_exists = exists
	_disk_file = file
	_disk_bytes = bytes
	# Only receipt flags participate in the next checkpoint.
	_confirmed_previous = {
		"cleared": cleared, "letter_pending": letter_pending,
		"receipt_consumed": receipt_consumed, "_revision": _revision,
	}


func _save(checkpoint := false, timings: Variant = null) -> bool:
	# Only successful reading requests a breakdown.
	var started := Time.get_ticks_usec() if timings != null else 0
	if _read_only:
		save_ok = false
		return false
	if _path.is_empty():
		save_ok = true
		persisted_clear = cleared
		return true
	# Only this exact snapshot belongs to the current attempt, even at revision zero.
	if not _gesture_owner_ok():
		_read_only = true
		save_ok = false
		push_warning("Signal save changed outside this attempt; existing progress preserved.")
		return false
	var previous := _confirmed_previous
	var file := _disk_file
	# v2 permits an independently verifiable result with a truncated history.
	# All other checkpoints use the authored opening, including replay hints.
	var keep_result := letter_pending or (cleared and not receipt_consumed)
	file.set_value(SECTION, "attempt", {
		"version": 2, "signature": _signature, "level_version": int(level.levelVersion),
		"rules_version": int(level.rulesVersion), "revision": _revision + 1,
		"state": state if keep_result else _initial(), "history": [], "truncated": keep_result, "cleared": cleared,
		"letter_pending": letter_pending, "completion_id": completion_id, "receipt_consumed": receipt_consumed,
		"victory": _victory, "receipt": _receipt, "tutorial_step": tutorial_step, "assisted": assisted,
		"assistance": assistance, "first_clear_assistance": first_clear_assistance})
	var with_gesture := gesture_enabled()
	if with_gesture:
		file.set_value(SECTION, "gesture", _session_ledger())
		file.set_value(SECTION, "attempt_id", attempt_id)
	if not free_hint_steps.is_empty():
		var record: Dictionary = file.get_value(SECTION, "attempt")
		record.free_hint_steps = free_hint_steps.duplicate()
		file.set_value(SECTION, "attempt", record)
	var meaningful: bool = (not previous.cleared and cleared) or (previous.cleared and receipt_consumed and not previous.receipt_consumed)
	var temp := _path + ".tmp"
	var serializing := Time.get_ticks_usec() if timings != null else 0
	save_ok = file.save(temp) == OK
	var committing := Time.get_ticks_usec() if timings != null else 0
	var verifying := committing
	if save_ok:
		var durable: bool = checkpoint or letter_pending != previous.letter_pending or cleared != previous.cleared or receipt_consumed != previous.receipt_consumed
		save_ok = WechatPlatform.rename(temp, _path, durable) == OK
		if timings != null:
			verifying = Time.get_ticks_usec()
	var finishing := verifying
	var bytes := PackedByteArray()
	if save_ok:
		bytes = FileAccess.get_file_as_bytes(_path)
		var readback := ConfigFile.new()
		save_ok = not bytes.is_empty() and readback.parse(bytes.get_string_from_utf8()) == OK and _matches_checkpoint(readback, with_gesture)
		if save_ok:
			file.set_value(SECTION, "attempt", readback.get_value(SECTION, "attempt"))
		else:
			push_warning("Signal progress write could not be confirmed; Home journey was not advanced.")
		if timings != null:
			finishing = Time.get_ticks_usec()
	if save_ok:
		_revision += 1
		persisted_clear = cleared
		_remember_confirmed(file, bytes, true)
	else:
		# Failed writes must not leave staged fields in the reusable confirmed file.
		file.clear()
		if _disk_exists:
			file.parse(_disk_bytes.get_string_from_utf8())
		push_warning("Signal save failed; progress was not confirmed.")
		if FileAccess.file_exists(temp):
			DirAccess.remove_absolute(temp)
	if save_ok and meaningful:
		verified_play_saved.emit()
	if timings != null:
		var finished := Time.get_ticks_usec()
		timings.savePrepareMs = (serializing - started) / 1000.0
		timings.saveSerializeMs = (committing - serializing) / 1000.0
		timings.saveCommitMs = (verifying - committing) / 1000.0
		timings.saveVerifyMs = (finishing - verifying) / 1000.0
		timings.saveFinishMs = (finished - finishing) / 1000.0
	return save_ok
