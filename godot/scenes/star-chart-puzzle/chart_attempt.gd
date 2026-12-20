extends RefCounted

# Emitted only for a verified first clear or its acknowledgment.
signal verified_play_saved

## Deterministic chart session. Screen owns gestures/overlays; this model owns
## committed placements, complete undo snapshots and isolated local persistence.

const SECTION := "chart"
const HISTORY_LIMIT := 100
const GESTURE_VERSION := 3
# Frozen rule projections of the five shipped pictures map to their exact v1
# signatures. Text-only clue edits retain these identities; new geometry or an
# explicit image/cut identity never inherits a legacy coordinate record.
const LEGACY_SIGNATURES := {
	"J01": {
		"rules": "f95bdc8c706f6b82b8b02fc9afbcfd61d65ab58d02e2cbf9f6572597180acf6e",
		"signature": "0c53f124e058bb3a2e052b59a0ebc12efb3609ae4a5f85e08f3b992ecc663668",
	},
	"J03": {
		"rules": "4ebcbc8cdc6f4eaac30510d78da5f764bceeece42e7613de8c080bade47ae6d5",
		"signature": "664c85d5c258bd8ac65a4e7c7b8622dfe842c356bbbb541723a1219249929dac",
	},
	"J04": {
		"rules": "0d6ae317ad13208195d59564e5b0dc5238f171a8d0f5a231f8d1f07c5007d475",
		"signature": "abe0483f3d83e74a8c10fe75cb191ecbb5b345102e5a45bb93bc154669e321b0",
	},
	"J07": {
		"rules": "0d1c5254e4d0049a4ac84f9b4a9a8a505d82f7272c4a7beaeebca2d45ca8e085",
		"signature": "36975b6447afb87239ff338c3154fe357dde8de3884cd61a48382a4825498db4",
	},
	"J21": {
		"rules": "5706916b622177360aa45497851eb2864daddc71cba829ea9d439ed4dab38ab2",
		"signature": "3506a8206b587bc81b10b5b0612deba76a6e51316ea6ae794d41064bd3f9ae77",
	},
}
var puzzle: Dictionary = {}
var level_id := ""
var placed: Array[String] = []
var turns: Dictionary = {}
var page := 1
var selected := ""
var hint: Dictionary = {}
var history: Array = []
var completed := false
var cleared := false
var persisted_clear: bool:
	get:
		return confirmed.get("cleared", false)
var first_clear := false
var assisted := false
var hint_reveal_count := 0
var attempt_id := ""
var gesture: Dictionary = {}
# A map entry outlives undo/restart and may reuse the same cached Attempt.
# Never persist this gate or infer it from lifetime charges or inherited orders.
var _entry_share_id := ""
var share_hints_enabled := false
var video_hints_enabled := false
var gesture_write_count := 0
var gesture_preflight_count := 0
var receipt_consumed := false
var completion_id := ""
var save_ok := true
var recovered := false
var started := false
var drag_active := false
var obscured := false
var confirmed: Dictionary = {}
var _path := ""
var _signature := ""
var _disk_exists := false
var _disk_bytes := PackedByteArray()
var _revision := 0
var _revealed_keys: Array = []
var _candidates_cache: Array[String] = []
var _candidates_valid := false
var _page_cache: Dictionary = {}


func _init(path: String = "", catalog: Dictionary = {}, id: String = "") -> void:
	if not catalog.is_empty():
		configure(catalog, id if not id.is_empty() else str(catalog.id), path)


func configure(catalog: Dictionary, id: String, save_path: String = "") -> void:
	puzzle = catalog.duplicate(true)
	level_id = id
	_path = save_path
	_disk_exists = false
	_disk_bytes = PackedByteArray()
	assert(puzzle.get("pageSize", 3) == 3, "Chart requires three tray slots")
	_signature = rules_signature(puzzle)
	cleared = false
	first_clear = false
	assisted = false
	hint_reveal_count = 0
	attempt_id = "%s:%d:%d" % [level_id, Time.get_ticks_usec(), randi()]
	gesture = _new_gesture_ledger()
	_entry_share_id = ""
	share_hints_enabled = false
	video_hints_enabled = false
	gesture_write_count = 0
	gesture_preflight_count = 0
	receipt_consumed = false
	completion_id = ""
	save_ok = true
	recovered = false
	started = false
	_revision = 0
	_revealed_keys.clear()
	history.clear()
	confirmed.clear()
	_reset_board()
	if _path.is_empty():
		return
	if not FileAccess.file_exists(_path):
		return
	if _load_path(_path):
		_disk_exists = true
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	# Never overwrite the damaged bytes. Resume a valid independent branch,
	# otherwise recover the last confirmed snapshot and start a new branch.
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
			var restored := _load_path(original + ".confirmed")
			# A completion backup may predate later grants. Preserve evidence, not an
			# unproven balance. A known pre-gesture painting has a separate identity.
			if gesture_enabled() and (restored or index > 0 or not _legacy_painting(original)):
				gesture.commercial_paused = true
				gesture.recovery_limited = true
			_path = recovery
			return
	_path = ""
	save_ok = false


func _legacy_painting(path: String) -> bool:
	var file := ConfigFile.new()
	if file.load(path) != OK or file.has_section_key(SECTION, "gesture"):
		return false
	var old: Variant = file.get_value(SECTION, "attempt", {})
	var legacy: Dictionary = LEGACY_SIGNATURES.get(puzzle.id, {})
	return not legacy.is_empty() and old is Dictionary and old.get("version") == 1 and old.get("levelId") == level_id \
		and old.get("signature") == legacy.signature and legacy.signature != _signature


static func rules_signature(definition: Dictionary) -> String:
	var pieces: Array = []
	for value: Dictionary in definition.pieces:
		pieces.append([value.id, value.row, value.col, value.initialTurn, value.edges, value.get("sourceCell", {})])
	var rules := [definition.get("version", ""), definition.id, definition.rows, definition.cols,
		definition.get("pageSize", 3), definition.preset, definition.trayOrder, pieces]
	if definition.has("imageSha256") or definition.has("cutSha256"):
		rules.append([definition.get("imageSha256", ""), definition.get("cutSha256", "")])
		return var_to_str(rules).sha256_text()
	var signature := var_to_str(rules).sha256_text()
	var legacy: Dictionary = LEGACY_SIGNATURES.get(definition.id, {})
	return legacy.signature if legacy.get("rules") == signature else signature


func _initial_board() -> Dictionary:
	var initial_turns := {}
	for value in puzzle.pieces:
		initial_turns[value.id] = 0 if value.id in puzzle.preset else posmod(int(value.initialTurn), 4)
	return {"placed": puzzle.preset.duplicate(), "turns": initial_turns, "page": 1, "selected": ""}


func _reset_board() -> void:
	_apply_board(_initial_board())
	drag_active = false
	obscured = false


func piece(id: String) -> Dictionary:
	for value in puzzle.pieces:
		if value.id == id:
			return value
	return {}


func _invalidate_piece_cache() -> void:
	_candidates_valid = false
	_page_cache.clear()


func candidates() -> Array[String]:
	if not _candidates_valid:
		_candidates_cache.clear()
		for id in puzzle.trayOrder:
			if id not in placed:
				_candidates_cache.append(id)
		_candidates_valid = true
	return _candidates_cache


func page_count() -> int:
	return maxi(1, ceili(candidates().size() / 3.0))


func page_pieces(page_number: int = 0) -> Array[String]:
	var actual := page if page_number == 0 else page_number
	if actual < 1 or actual > page_count():
		return []
	if not _page_cache.has(actual):
		_page_cache[actual] = candidates().slice((actual - 1) * 3, actual * 3)
	return _page_cache[actual]


func _editable() -> bool:
	return not completed and not drag_active and not obscured


func enter_for_first_time() -> bool:
	if started or completed or recovered or not confirmed.is_empty() or placed != puzzle.preset:
		return false
	started = true
	return true


func select(id: String) -> bool:
	if not _editable() or id not in page_pieces():
		return false
	if hint.get("target", "") != id:
		hint.clear()
	elif not hint.get("revealed", false):
		hint.mode = "region"
		if not hint.has("region"):
			hint.region = _free_region(id)
	selected = id
	return true


func begin_drag() -> void:
	drag_active = true


func end_tray_gesture() -> void:
	drag_active = false


func clear_selection() -> void:
	if not _editable():
		return
	selected = ""
	hint.clear()


func rotate() -> bool:
	if not _editable() or selected not in page_pieces():
		return false
	var keep: bool = hint.get("target", "") == selected
	turns[selected] = (int(turns[selected]) + 1) % 4
	if not keep:
		hint.clear()
	elif hint.get("revealed", false) and _hint_key() not in _revealed_keys:
		_revealed_keys.append(_hint_key())
	_gesture_update_completion()
	return true


func change_page(page_number: int) -> bool:
	if not _editable() or page_number == page or page_number < 1 or page_number > page_count():
		return false
	page = page_number
	selected = ""
	return true


func release_piece(id: String, row: int = -1, col: int = -1) -> Dictionary:
	var result := {"ok": false, "reason": "unavailable", "firstClear": false, "completionId": completion_id}
	if completed or obscured or id not in page_pieces():
		return result
	# The screen may release its active drag. No other action can mutate while held.
	drag_active = false
	if hint.get("target", "") != id:
		hint.clear()
	elif not hint.get("revealed", false):
		hint.mode = "region"
		if not hint.has("region"):
			hint.region = _free_region(id)
	selected = id
	if row < 0 or col < 0 or row >= int(puzzle.rows) or col >= int(puzzle.cols):
		result.reason = "outside"
		return result
	for fixed in placed:
		var occupant := piece(fixed)
		if int(occupant.row) == row and int(occupant.col) == col:
			result.reason = "occupied"
			return result
	var target := piece(id)
	if int(target.row) != row or int(target.col) != col:
		result.reason = "wrong-slot"
		return result
	if turns[id] != 0:
		result.reason = "wrong-turn"
		return result
	_push_history("place")
	placed.append(id)
	_invalidate_piece_cache()
	selected = ""
	hint.clear()
	page = mini(page, page_count())
	completed = placed.size() == puzzle.pieces.size()
	started = true
	if completed:
		first_clear = not cleared
		cleared = true
		completion_id = level_id + ":" + Crypto.new().generate_random_bytes(16).hex_encode()
		receipt_consumed = false
		result.firstClear = first_clear
		result.completionId = completion_id
	_gesture_update_completion()
	if completed:
		save()
	result.ok = true
	result.reason = "valid"
	return result


func _board() -> Dictionary:
	return {"placed": placed.duplicate(), "turns": turns.duplicate(), "page": page, "selected": selected}


func _apply_board(board: Dictionary) -> void:
	_invalidate_piece_cache()
	placed.assign(board.placed)
	turns = board.turns.duplicate()
	page = board.page
	selected = board.selected
	completed = placed.size() == puzzle.pieces.size()
	hint.clear()


func _push_history(kind: String) -> void:
	var entry := {"kind": kind, "board": _board()}
	if kind == "restart":
		entry["completion"] = {"id": completion_id, "consumed": receipt_consumed, "first_clear": first_clear}
	history.append(entry)
	if history.size() > HISTORY_LIMIT:
		history.pop_front()


func undo() -> bool:
	if not _editable() or history.is_empty():
		return false
	var entry: Dictionary = history.pop_back()
	_apply_board(entry.board)
	first_clear = false
	if entry.kind == "restart":
		completion_id = entry.completion.id
		receipt_consumed = entry.completion.consumed
		first_clear = entry.completion.first_clear
	_gesture_update_completion()
	return true


func can_restart() -> bool:
	return not completed or (persisted_clear and receipt_consumed and confirmed.get("receipt_consumed", false)
		and confirmed.get("completion_id", "") == completion_id)


func restart() -> bool:
	if drag_active or obscured or not can_restart():
		return false
	_push_history("restart")
	_start_new_board()
	return true


func begin_replay() -> bool:
	if not completed or not can_restart():
		return false
	history.clear()
	_start_new_board()
	return true


func discard_session() -> void:
	# Preserve an unacknowledged result and any credit still awaiting a write.
	if completed:
		return
	_entry_share_id = ""
	history.clear()
	_start_new_board()


func _start_new_board() -> void:
	_reset_board()
	_gesture_restart()
	first_clear = false
	started = true


func advance_hint() -> Dictionary:
	if not _editable():
		return hint.duplicate(true)
	var mode := "region" if not selected.is_empty() else "recommend"
	if hint.is_empty() or hint_page() != page or (not hint.get("revealed", false) and hint.get("mode", "") != mode):
		var target := selected
		if target.is_empty():
			target = _recommended_piece()
		if target.is_empty():
			return {}
		var target_page := floori(candidates().find(target) / 3.0) + 1
		if target_page != page:
			change_page(target_page)
		hint = {"target": target, "expanded": true, "revealed": false, "mode": mode}
		if mode == "region":
			hint.region = _free_region(target)
	# Reopening the paper never escalates to an answer. Only reveal_hint may do so.
	hint.expanded = true
	return hint.duplicate(true)


func _recommended_piece(skip_known := false) -> String:
	var loose := candidates()
	var fallback := ""
	for id: String in puzzle.hintOrder:
		if id not in loose or (skip_known and not _gesture_known(id).is_empty()):
			continue
		if fallback.is_empty():
			fallback = id
		var target := piece(id)
		for anchor_id: String in placed:
			var anchor := piece(anchor_id)
			if absi(int(target.row) - int(anchor.row)) + absi(int(target.col) - int(anchor.col)) == 1:
				return id
	return fallback


func _new_gesture_ledger() -> Dictionary:
	var total: int = puzzle.get("trayOrder", []).size()
	var cap := mini(5, floori(total * 0.4))
	return {"version": GESTURE_VERSION, "level_id": level_id, "steps": total, "limit": cap,
		"free_used": 0, "share_used": 0, "video_used": 0, "total_used": 0, "serial": 0,
		"legacy_reveals": 0, "pending": {}, "authorization": {}, "grants": {},
		"commercial_paused": false}


func gesture_enabled() -> bool:
	var catalog: Dictionary = load("res://assets/chart-play/catalog.tres").data.puzzles
	for candidate in catalog.values():
		if candidate.get("key") == level_id:
			return puzzle == candidate
	return false


func _gesture_video_cap() -> int:
	# Keep the legacy video slots for simulator tests. They never cap shares.
	return maxi(0, int(gesture.limit) - 3)


func _playtest_spent() -> int:
	var spent := int(gesture.get("legacy_reveals", 0))
	for grant in gesture.get("grants", {}).values():
		if grant.get("charged", true):
			spent += 1
	return mini(3, spent)


func gesture_status() -> Dictionary:
	var result := {"state": "unavailable", "limit": gesture.get("limit", 0),
		"total_used": gesture.get("total_used", 0), "free_remaining": maxi(0, 1 - int(gesture.free_used)),
		"request_id": "", "channel": "", "phase": ""}
	if not gesture_enabled():
		return result
	if three_free_hints():
		result.limit = 3
		result.total_used = _playtest_spent()
		result.free_remaining = maxi(0, 3 - result.total_used)
	if gesture.get("recovery_limited", false):
		result.free_remaining = 0
	var auth: Dictionary = gesture.get("authorization", {})
	if not auth.is_empty() and auth.get("attempt_id", "") == attempt_id and not auth.get("completed", false):
		result.merge({"state": "replay", "request_id": auth.get("id", ""), "channel": auth.get("channel", "")}, true)
		return result
	var pending: Dictionary = gesture.get("pending", {})
	if not pending.is_empty():
		result.merge({"state": "pending", "request_id": pending.get("id", ""),
			"channel": pending.get("channel", ""), "phase": pending.get("phase", "")}, true)
	elif not selected.is_empty() and not _gesture_known(selected).is_empty():
		# A known piece can be revisited even if the next new step needs a channel.
		result.state = "replay"
	elif gesture.get("recovery_limited", false):
		result.state = "exhausted"
	elif three_free_hints():
		result.state = "free" if result.free_remaining > 0 else "exhausted"
	elif result.free_remaining > 0:
		result.state = "free"
	elif share_hints_enabled and _entry_share_id.is_empty():
		result.state = "unavailable" if gesture.commercial_paused else "share"
	elif video_hints_enabled and int(gesture.video_used) < _gesture_video_cap():
		result.state = "unavailable" if gesture.get("commercial_paused", false) else "video"
	else:
		result.state = "exhausted"
	return result


func gesture_preflight(preferred_id: String = "") -> Dictionary:
	gesture_preflight_count += 1
	var ready := _gesture_route(preferred_id)
	if ready.get("ok", false) and not three_free_hints() and candidates().size() <= 1:
		return {"ok": false, "reason": "finish", "remaining": 1, "total": int(gesture.steps)}
	return ready


func _gesture_route(preferred_id: String = "") -> Dictionary:
	var id := preferred_id if preferred_id in candidates() else ""
	if id.is_empty():
		id = selected if selected in candidates() else _recommended_piece(true)
	if id.is_empty():
		id = _recommended_piece()
	if id.is_empty():
		return {"ok": false, "reason": "finish", "remaining": 0, "total": int(gesture.steps)}
	var target := piece(id)
	var action := {"type": "place_piece", "id": id, "row": int(target.row), "col": int(target.col),
		"turns": posmod(-int(turns[id]), 4), "target_turn": 0}
	return {"ok": true, "action": action, "remaining": candidates().size(), "total": int(gesture.steps), "reason": ""}


func _gesture_key_for(id: String) -> String:
	return var_to_str(["three-free-hints", _signature, id]).sha256_text()


func _valid_gesture_action(action: Variant) -> bool:
	if not action is Dictionary or action.get("type", "") != "place_piece" or not action.get("id") is String:
		return false
	var id: String = action.id
	if id not in puzzle.get("trayOrder", []):
		return false
	var target := piece(id)
	return (action.get("row") == int(target.row) and action.get("col") == int(target.col)
		and action.get("turns") is int and action.turns >= 0 and action.turns <= 3
		and action.get("target_turn") == 0)


func _valid_gesture(value: Variant) -> bool:
	if not value is Dictionary or not value.get("version") is int or value.version not in [1, 2, GESTURE_VERSION] or value.get("level_id") != level_id:
		return false
	for key in ["steps", "limit", "free_used", "share_used", "video_used", "total_used", "serial", "legacy_reveals"]:
		if not value.get(key) is int or value[key] < 0:
			return false
	var total: int = puzzle.get("trayOrder", []).size()
	# v1/v2 must still satisfy every original tier and cap before migration.
	var cap := mini(5, floori(total * 0.4))
	if (value.steps != total or value.limit != cap or value.free_used > mini(2, cap)
			or value.video_used > maxi(0, cap - 3) or value.serial < value.total_used
			or value.total_used != value.free_used + value.share_used + value.video_used
			or not value.get("commercial_paused") is bool
			or value.legacy_reveals > 3 or not value.get("recovery_limited", false) is bool):
		return false
	if value.version < GESTURE_VERSION and (value.total_used > cap or value.share_used > mini(1, maxi(0, cap - 2))):
		return false
	var grants: Variant = value.get("grants")
	if not grants is Dictionary or grants.size() > total:
		return false
	if (value.share_used > 0 or value.video_used > 0) and value.free_used == 0:
		return false
	var issued := {}
	var share_orders := {}
	for key in grants:
		var grant: Variant = grants[key]
		if (not key is String or key.length() != 64 or not key.is_valid_hex_number(false) or not grant is Dictionary
				or not grant.get("piece") is String or grant.piece not in puzzle.trayOrder
				or key != _gesture_key_for(grant.piece) or not grant.get("id") is String
				or not grant.id.begins_with("chart-gesture:%s:" % level_id)
				or not grant.get("channel") in ["free", "share", "video"]
				or (grant.has("charged") and not grant.get("charged") is bool)):
			return false
		issued[grant.id] = true
		if grant.channel == "share":
			share_orders[grant.id] = true
	# Old recovery branches can include a spent slot without a known replay.
	if value.version == GESTURE_VERSION and (share_orders.size() > value.share_used
			or (value.share_used > share_orders.size() and not value.commercial_paused)):
		return false
	for key in ["pending", "authorization"]:
		if not value.get(key) is Dictionary:
			return false
		var record: Dictionary = value[key]
		if record.is_empty():
			continue
		if (not record.get("id") is String or not record.id.begins_with("chart-gesture:%s:" % level_id)
				or not record.get("channel") in ["free", "share", "video"]
				or not _valid_gesture_action(record.get("action"))):
			return false
		if value.version == 1 and not _valid_board(record.get("before")):
			return false
		if value.version >= 2 and (record.has("before") or record.has("after")):
			return false
		if key == "pending":
			if not record.get("phase") in ["waiting", "earned"] or not record.get("counted") is bool:
				return false
			if record.counted:
				if record.phase != "earned":
					return false
			else:
				if issued.has(record.id) or record.channel == "free" or value.serial <= value.total_used or value.free_used == 0:
					return false
				if record.channel == "video" and value.video_used >= maxi(0, cap - 3):
					return false
				if value.version < GESTURE_VERSION and (value.total_used >= cap
						or (record.channel == "share" and (value.share_used > 0 or cap < 3))):
					return false
		else:
			if (not record.get("attempt_id") is String or not record.attempt_id.begins_with(level_id + ":")
					or not record.get("presented") is bool or not record.get("completed") is bool):
				return false
			if value.version == 1:
				var id: String = record.action.id
				if not _valid_board(record.get("after")) or id not in record.after.placed or int(record.after.turns[id]) != 0:
					return false
		if value.version >= 2 and (key == "authorization" or record.counted):
			var grant: Dictionary = grants.get(_gesture_key_for(record.action.id), {})
			if grant.get("id") != record.id or grant.get("channel") != record.channel:
				return false
	return true


func hint_region() -> Rect2i:
	if not hint_available() or not hint.expanded or hint.get("revealed", false) or hint.get("mode", "") != "region" or selected != hint.target:
		return Rect2i()
	return hint.get("region", Rect2i())


func _free_region(id: String) -> Rect2i:
	var target := piece(id)
	var cell := Vector2i(target.col, target.row)
	var bounds := Rect2i(0, 0, puzzle.cols, puzzle.rows)
	var size := Vector2i(2, 2)
	if bounds.size.x < size.x or bounds.size.y < size.y:
		return Rect2i()
	var usual := Rect2i((cell - cell % 2).min(bounds.size - size), size)
	var windows: Array[Rect2i] = [usual]
	for y in range(cell.y - 1, cell.y + 1):
		for x in range(cell.x - 1, cell.x + 1):
			var other := Rect2i(Vector2i(x, y), size)
			if other != usual and bounds.encloses(other):
				windows.append(other)
	for window in windows:
		for loose: Dictionary in puzzle.pieces:
			if loose.id != id and loose.id not in placed and window.has_point(Vector2i(loose.col, loose.row)):
				return window
	return Rect2i()


func hint_recommended() -> String:
	if not hint_available() or not hint.expanded or hint.get("revealed", false):
		return ""
	if hint.mode == "recommend" and selected.is_empty():
		return hint.target
	if hint.mode == "region" and selected == hint.target and not hint_region().has_area():
		return selected
	return ""


func hint_available() -> bool:
	return not hint.is_empty() and hint_page() == page and _editable()


func hint_clue() -> String:
	if not hint_available():
		return ""
	var clues: Array = piece(hint.target).get("clues", [])
	return str(clues[1]) if clues.size() >= 2 else ""


func collapse_hint() -> void:
	if not hint.is_empty():
		hint.expanded = false


func hint_page() -> int:
	var index := candidates().find(hint.get("target", ""))
	return 0 if index < 0 else floori(index / 3.0) + 1


func reveal_hint() -> bool:
	if not hint_available() or not hint.expanded:
		return false
	var playtest := three_free_hints()
	var known := _hint_key() in _revealed_keys or (playtest and _playtest_hint_key() in _revealed_keys)
	if not known and (gesture.get("recovery_limited", false) or (playtest and free_hints_remaining() == 0)):
		return false
	var previous_assisted := assisted
	var previous_keys := _revealed_keys.duplicate()
	var previous_count := hint_reveal_count
	var previous_selection := selected
	var was_revealed: bool = hint.get("revealed", false)
	assisted = true
	if not known:
		_revealed_keys.append(_hint_key())
		hint_reveal_count += 1
	# The concrete answer is the same piece/slot/orientation after a restart,
	# undo or another placement. Preserve a stable alias in the existing v1 list.
	if playtest and _playtest_hint_key() not in _revealed_keys:
		_revealed_keys.append(_playtest_hint_key())
	# Facts must be durable before answer marks become readable. A failed save
	# never auto-reveals on recovery; the player explicitly requests it again.
	var needs_save := not playtest or not save_ok or previous_keys != _revealed_keys
	if needs_save and not save(true):
		assisted = previous_assisted
		_revealed_keys = previous_keys
		hint_reveal_count = previous_count
		hint.revealed = false
		selected = "" if was_revealed else previous_selection
		return false
	hint.revealed = true
	hint.expanded = true
	selected = hint.target
	return true


func _gesture_block(reason: String, detail: Dictionary = {}) -> Dictionary:
	var result := {"state": "blocked", "reason": reason}
	if detail.has("remaining"):
		result.remaining = detail.remaining
	return result


func _gesture_owner_ok() -> bool:
	if _path.is_empty():
		return false
	if FileAccess.file_exists(_path) != _disk_exists:
		return false
	return not _disk_exists or (not _disk_bytes.is_empty() and FileAccess.get_file_as_bytes(_path) == _disk_bytes)


func _gesture_write(phase := "ledger") -> bool:
	gesture_write_count += 1
	var started_at := Time.get_ticks_usec()
	var saved := save(true)
	WechatPlatform.report("chart_hint_checkpoint", {"phase": phase, "level": level_id,
		"durationMs": (Time.get_ticks_usec() - started_at) / 1000.0, "ok": saved})
	return saved


func _gesture_layout_ready(gate: Variant, action: Dictionary) -> bool:
	return bool(gate.call(action.duplicate(true))) if gate is Callable else gate == true


func _gesture_known(id: String) -> Dictionary:
	if gesture.grants.is_empty() and _revealed_keys.is_empty():
		return {}
	var key := _gesture_key_for(id)
	if gesture.grants.has(key):
		return gesture.grants[key]
	if key in _revealed_keys:
		return {"id": "", "channel": "free", "piece": id}
	return {}


func _gesture_authorize(action: Dictionary, channel: String, pending: Dictionary = {}) -> Dictionary:
	var id := str(action.get("id", ""))
	if id not in candidates():
		return _gesture_block("off_route")
	var prior := gesture.duplicate(true)
	var prior_assisted := assisted
	var prior_keys := _revealed_keys.duplicate()
	var prior_count := hint_reveal_count
	var key := _gesture_key_for(id)
	var known := _gesture_known(id)
	var counted: bool = pending.get("counted", false) or not known.is_empty()
	var charged: bool = known.get("charged", not counted)
	if not known.is_empty():
		channel = str(known.channel)
	if not counted:
		if three_free_hints() and channel == "free":
			if _playtest_spent() >= 3:
				return _gesture_block("exhausted")
		else:
			if channel == "free":
				if gesture.free_used >= 1:
					return _gesture_block("exhausted")
			elif channel not in ["share", "video"] or pending.is_empty() or pending != gesture.pending or pending.get("phase") != "earned":
				return _gesture_block("channel")
	var request_id := str(pending.get("id", known.get("id", "")))
	if request_id.is_empty():
		gesture.serial += 1
		request_id = "chart-gesture:%s:%d:%s" % [level_id, gesture.serial, attempt_id]
	if not counted:
		if not three_free_hints() or channel != "free":
			gesture.total_used += 1
			gesture[channel + "_used"] += 1
		hint_reveal_count += 1
		if key not in _revealed_keys:
			_revealed_keys.append(key)
	elif pending.get("counted", false) and pending.action.id != id:
		# The player placed the unseen target. Transfer its credit only once.
		var prior_key := _gesture_key_for(pending.action.id)
		charged = gesture.grants.get(prior_key, {}).get("charged", true)
		gesture.grants.erase(prior_key)
		_revealed_keys.erase(prior_key)
		_revealed_keys.append(key)
	gesture.grants[key] = {"id": request_id, "channel": channel, "piece": id, "charged": charged}
	gesture.authorization = {"id": request_id, "channel": channel, "attempt_id": attempt_id,
		"action": action.duplicate(true),
		"presented": not known.is_empty() and pending.is_empty(), "completed": false}
	gesture.pending = {}
	assisted = true
	if not _gesture_write("authorize"):
		gesture = prior
		assisted = prior_assisted
		_revealed_keys = prior_keys
		hint_reveal_count = prior_count
		return _gesture_block("save_failed")
	return {"state": "authorized", "action": action.duplicate(true), "request_id": request_id, "channel": channel}


func gesture_mark_presented(request_id: String) -> bool:
	if not _gesture_owner_ok():
		return false
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.get("id", "") != request_id or auth.get("attempt_id", "") != attempt_id:
		return false
	if auth.get("presented", false):
		return true
	gesture.authorization.presented = true
	if not _gesture_write("present"):
		gesture.authorization.presented = false
		return false
	return true


func _gesture_replay(layout_ready: Variant) -> Dictionary:
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.get("attempt_id", "") != attempt_id:
		return _gesture_block("attempt")
	var id := str(auth.action.get("id", ""))
	if id not in candidates():
		return _gesture_block("off_route")
	var action: Dictionary = auth.action.duplicate(true)
	action.turns = posmod(-int(turns[id]), 4)
	if not _gesture_layout_ready(layout_ready, action):
		return _gesture_block("layout")
	return {"state": "replay", "action": action, "request_id": auth.id,
		"channel": auth.channel, "awaiting_first_frame": not auth.get("presented", false)}


func request_gesture(layout_ready: Variant = true) -> Dictionary:
	if not gesture_enabled():
		return _gesture_block("disabled")
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var status := gesture_status()
	if status.state == "replay" and not status.request_id.is_empty():
		return _gesture_replay(layout_ready)
	if status.state == "pending":
		return claim_gesture(layout_ready) if status.phase == "earned" else status
	var route := _gesture_route()
	if route.get("ok", false):
		var known := _gesture_known(route.action.id)
		if not known.is_empty():
			if not _gesture_layout_ready(layout_ready, route.action):
				return _gesture_block("layout")
			if not known.id.is_empty() and assisted:
				# Never turn a replay interrupted before drawing into another earned step.
				gesture.authorization = {"id": known.id, "channel": known.channel, "attempt_id": attempt_id,
					"action": route.action.duplicate(true), "presented": true, "completed": false}
				return {"state": "replay", "action": route.action, "request_id": known.id, "channel": known.channel}
			return _gesture_authorize(route.action, str(known.channel))
	if status.state == "exhausted":
		var ending := gesture_preflight()
		return _gesture_block("finish" if ending.get("reason", "") == "finish" else "exhausted", ending)
	if status.state == "unavailable":
		return _gesture_block("unavailable")
	var ready := gesture_preflight()
	if not ready.get("ok", false):
		return _gesture_block(str(ready.get("reason", "off_route")), ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if status.state == "free":
		return _gesture_authorize(ready.action, "free")
	if status.state in ["share", "video"]:
		return {"state": "confirm", "channel": status.state}
	return _gesture_block("exhausted")


func confirm_gesture(channel: String, layout_ready: Variant = true, channel_available := true) -> Dictionary:
	if not gesture_enabled() or not _gesture_owner_ok():
		return _gesture_block("ownership")
	var status := gesture_status()
	if status.state == "pending":
		return status
	if channel not in ["share", "video"] or status.state != channel:
		return _gesture_block("channel")
	var ready := gesture_preflight()
	if not ready.get("ok", false):
		return _gesture_block(str(ready.get("reason", "off_route")), ready)
	if not _gesture_known(ready.action.id).is_empty():
		return request_gesture(layout_ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	if not channel_available:
		return _gesture_block("unavailable")
	var prior := gesture.duplicate(true)
	gesture.serial += 1
	var id := "chart-gesture:%s:%d:%s" % [level_id, gesture.serial, attempt_id]
	gesture.pending = {"id": id, "channel": channel, "phase": "waiting", "counted": false,
		"action": ready.action.duplicate(true)}
	if not _gesture_write("request"):
		gesture = prior
		return _gesture_block("save_failed")
	if channel == "share":
		_entry_share_id = id
	return {"state": "waiting", "request_id": id, "channel": channel, "phase": "waiting"}


func resolve_gesture_request(request_id: String, outcome: String, host_has_receipt := false) -> Dictionary:
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var pending: Dictionary = gesture.get("pending", {})
	if pending.is_empty() or pending.get("id", "") != request_id:
		return _gesture_block("old_request")
	if pending.get("phase", "") == "earned":
		return {"state": "pending", "request_id": pending.id, "channel": pending.channel, "phase": "earned"}
	var accepted: bool = (pending.channel == "share" and outcome == "share_return") or (pending.channel == "video" and outcome == "video_complete")
	if outcome not in ["cancel", "failure", "failed", "incomplete"] and not accepted:
		return _gesture_block("evidence")
	var prior := gesture.duplicate(true)
	if accepted:
		gesture.pending.phase = "earned"
	else:
		gesture.pending = {}
	if not _gesture_write("receipt"):
		if not accepted or host_has_receipt:
			gesture = prior
		return {"state": "pending", "request_id": request_id, "channel": pending.channel,
			"phase": gesture.get("pending", {}).get("phase", ""), "reason": "save_failed"}
	if not accepted and request_id == _entry_share_id:
		_entry_share_id = ""
	return gesture_status()


func claim_gesture(layout_ready: Variant = true) -> Dictionary:
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var pending: Dictionary = gesture.get("pending", {})
	if pending.is_empty() or pending.get("phase", "") != "earned":
		return _gesture_block("not_earned")
	var ready := gesture_preflight(str(pending.action.get("id", "")))
	if ready.get("ok", false):
		var known := _gesture_known(ready.action.id)
		if not known.is_empty() and known.id != pending.id:
			# A prior grant cannot spend a different order, even after the target moves.
			var fresh := _recommended_piece(true)
			if fresh.is_empty():
				return _gesture_block("finish")
			ready = gesture_preflight(fresh)
	if not ready.get("ok", false):
		return _gesture_block(str(ready.get("reason", "off_route")), ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	return _gesture_authorize(ready.action, str(pending.channel), pending)


func _gesture_update_completion() -> void:
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.get("attempt_id", "") != attempt_id:
		return
	var id := str(auth.action.get("id", ""))
	gesture.authorization.completed = id in placed and int(turns.get(id, -1)) == 0
	if gesture.authorization.completed and not auth.get("presented", false) and gesture.get("pending", {}).is_empty():
		_gesture_bank_unpresented()


func _gesture_bank_unpresented() -> void:
	var auth: Dictionary = gesture.get("authorization", {})
	if not auth.is_empty() and not auth.get("presented", false) and gesture.get("pending", {}).is_empty():
		gesture.pending = {"id": auth.id, "channel": auth.channel, "phase": "earned", "counted": true,
			"action": auth.action.duplicate(true)}
	gesture.authorization = {}


func _gesture_restart() -> void:
	_gesture_bank_unpresented()
	attempt_id = "%s:%d:%d" % [level_id, Time.get_ticks_usec(), randi()]


func three_free_hints() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func free_hints_remaining() -> int:
	return 0 if gesture.get("recovery_limited", false) else maxi(0, 3 - hint_reveal_count)


func hint_quota_exhausted() -> bool:
	return three_free_hints() and free_hints_remaining() == 0 and not hint.is_empty() \
		and _hint_key() not in _revealed_keys and _playtest_hint_key() not in _revealed_keys


func _playtest_hint_key() -> String:
	return var_to_str(["three-free-hints", _signature, hint.get("target", "")]).sha256_text()


func hint_visible() -> bool:
	return hint_available() and hint.get("revealed", false) and save_ok


func hint_answer() -> Dictionary:
	if not hint_visible():
		return {}
	var target := piece(hint.target)
	return {"id": target.id, "row": int(target.row), "col": int(target.col), "turn": 0, "remainingTurns": posmod(-int(turns[target.id]), 4)}


func _hint_key() -> String:
	var ids := turns.keys()
	ids.sort()
	var orientations: Array = []
	for id in ids:
		orientations.append([id, turns[id]])
	var fixed := placed.duplicate()
	fixed.sort()
	return var_to_str([_signature, fixed, orientations, hint.get("target", "")]).sha256_text()


func completion_receipt() -> Dictionary:
	if not completed or not persisted_clear or confirmed.get("completion_id", "") != completion_id:
		return {}
	return {"station": "chart", "levelId": level_id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if id.is_empty() or id != completion_id or receipt_consumed or completion_receipt().is_empty():
		return false
	receipt_consumed = true
	if not save():
		receipt_consumed = false
		return false
	# Boot caches the signed result for the album, but no longer needs its moves.
	history.clear()
	# Boot signs the result only when leaving for the map or another level.
	_entry_share_id = ""
	return true


func _valid_board(value: Variant) -> bool:
	if not value is Dictionary or value.size() != 4 or not value.get("placed") is Array or not value.get("turns") is Dictionary or not value.get("page") is int or not value.get("selected") is String:
		return false
	var seen := {}
	for id in value.placed:
		if not id is String or piece(id).is_empty() or seen.has(id):
			return false
		seen[id] = true
	for id in puzzle.preset:
		if id not in value.placed:
			return false
	if value.turns.size() != puzzle.pieces.size():
		return false
	for target in puzzle.pieces:
		var turn = value.turns.get(target.id)
		if not turn is int or turn < 0 or turn > 3 or (target.id in value.placed and turn != 0):
			return false
	var available: Array = puzzle.trayOrder.filter(func(id): return id not in value.placed)
	if value.page < 1 or value.page > maxi(1, ceili(available.size() / 3.0)):
		return false
	return value.selected.is_empty() or value.selected in available.slice((value.page - 1) * 3, value.page * 3)


func _record() -> Dictionary:
	# The v1 envelope still validates a board. Only a result needs the solved one.
	return {"version": 1, "signature": _signature, "levelId": level_id, "revision": _revision + 1,
		"board": _board() if completed else _initial_board(), "history": [],
		"cleared": cleared, "first_clear": first_clear, "assisted": assisted, "completion_id": completion_id,
		"receipt_consumed": receipt_consumed, "revealed_keys": _revealed_keys, "hint_reveal_count": hint_reveal_count}


func _restore(value: Variant, saved_gesture: Variant = null, saved_attempt_id: Variant = "") -> bool:
	if not saved_attempt_id is String:
		return false
	if not value is Dictionary or value.get("version") != 1 or value.get("signature") != _signature or value.get("levelId") != level_id or not _valid_board(value.get("board")):
		return false
	if not value.get("revision") is int or value.revision < 1 or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	for key in ["cleared", "first_clear", "assisted", "receipt_consumed"]:
		if not value.get(key) is bool:
			return false
	if not value.get("completion_id") is String or not value.get("revealed_keys") is Array or not value.get("hint_reveal_count") is int or value.hint_reveal_count < 0 or value.hint_reveal_count > value.revealed_keys.size():
		return false
	if value.cleared:
		if not value.completion_id.begins_with(level_id + ":") or value.completion_id.length() != level_id.length() + 33:
			return false
		if not value.receipt_consumed and value.board.placed.size() != puzzle.pieces.size():
			return false
	elif value.receipt_consumed or value.first_clear or not value.completion_id.is_empty() or value.board.placed.size() == puzzle.pieces.size():
		return false
	for key in value.revealed_keys:
		if not key is String or key.length() != 64:
			return false
	for index in value.history.size():
		var entry = value.history[index]
		if not entry is Dictionary or entry.get("kind") not in ["place", "restart"] or not _valid_board(entry.get("board")):
			return false
		var after: Dictionary = value.history[index + 1].get("board", {}) if index + 1 < value.history.size() and value.history[index + 1] is Dictionary else value.board
		if not _valid_board(after):
			return false
		if entry.kind == "place":
			if after.placed.size() != entry.board.placed.size() + 1:
				return false
			for id in entry.board.placed:
				if id not in after.placed:
					return false
			for id in after.placed:
				if id not in entry.board.placed and entry.board.turns[id] != 0:
					return false
		else:
			if after.placed != puzzle.preset or not entry.get("completion") is Dictionary:
				return false
			var prior: Dictionary = entry.completion
			if not prior.get("id") is String or not prior.get("consumed") is bool or not prior.get("first_clear") is bool:
				return false
			if not prior.id.is_empty() and (not prior.id.begins_with(level_id + ":") or prior.id.length() != level_id.length() + 33):
				return false
			if prior.id.is_empty() and (prior.consumed or prior.first_clear or entry.board.placed.size() == puzzle.pieces.size()):
				return false
	if saved_attempt_id != "" and not saved_attempt_id.begins_with(level_id + ":"):
		return false
	if saved_gesture != null and not _valid_gesture(saved_gesture):
		return false
	cleared = value.cleared
	first_clear = value.first_clear
	assisted = value.assisted
	completion_id = value.completion_id
	receipt_consumed = value.receipt_consumed
	_revealed_keys = value.revealed_keys.duplicate()
	hint_reveal_count = value.hint_reveal_count
	if saved_gesture == null:
		gesture = _new_gesture_ledger()
		gesture.legacy_reveals = mini(3, hint_reveal_count)
	else:
		gesture = saved_gesture.duplicate(true)
		# Validate legacy snapshots above, then keep just the request and action.
		if gesture.version == 1:
			for key in ["pending", "authorization"]:
				gesture[key].erase("before")
				gesture[key].erase("after")
		gesture.version = GESTURE_VERSION
	history.clear()
	if value.board.placed.size() == puzzle.pieces.size():
		_apply_board(value.board)
		if not saved_attempt_id.is_empty():
			attempt_id = saved_attempt_id
	else:
		_start_new_board()
	_revision = value.revision
	# Don't retain a second copy of discarded legacy moves in the route cache.
	confirmed = value.duplicate()
	confirmed.history = []
	confirmed.board = _board()
	confirmed.revealed_keys = _revealed_keys.duplicate()
	started = true
	return true


func _load_path(path: String) -> bool:
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section_key(SECTION, "attempt"):
		return false
	return _restore(file.get_value(SECTION, "attempt"), file.get_value(SECTION, "gesture") if file.has_section_key(SECTION, "gesture") else null,
		file.get_value(SECTION, "attempt_id", ""))


func save(checkpoint := false) -> bool:
	if _path.is_empty():
		if save_ok:
			confirmed = _record().duplicate(true)
		return save_ok
	# Preserve newer edits and corrupted external writes instead of overwriting.
	if not _gesture_owner_ok():
		save_ok = false
		if hint.get("revealed", false):
			hint.revealed = false
			selected = ""
		return false
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var persist_gesture := gesture_enabled()
	if persist_gesture:
		file.set_value(SECTION, "gesture", gesture.duplicate(true))
		file.set_value(SECTION, "attempt_id", attempt_id)
	var temporary := _path + ".tmp"
	var immediate: bool = checkpoint or completed or receipt_consumed != confirmed.get("receipt_consumed", false)
	save_ok = file.save(temporary) == OK and WechatPlatform.rename(temporary, _path, immediate) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
		if save_ok and persist_gesture:
			save_ok = (readback.get_value(SECTION, "gesture", null) == gesture
				and readback.get_value(SECTION, "attempt_id", "") == attempt_id)
	if save_ok:
		_revision += 1
		_disk_exists = true
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		# Only completion/receipt checkpoints refresh the independent recovery copy.
		var backup := _path + ".confirmed"
		if completed:
			if file.save(backup + ".tmp") == OK:
				WechatPlatform.rename(backup + ".tmp", backup, true)
	else:
		if FileAccess.file_exists(temporary):
			DirAccess.remove_absolute(temporary)
		if hint.get("revealed", false):
			hint.revealed = false
			selected = ""
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.first_clear and record.receipt_consumed and not confirmed.receipt_consumed
	return record.cleared
