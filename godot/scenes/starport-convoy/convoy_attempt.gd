extends RefCounted

# Only verified first clears and their receipts update the Home journey.
signal verified_play_saved

## Offline attempt. Only accepted edits enter history. A trial freezes the layout,
## and its last legal frame is acknowledged separately by playback.
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const HintSolver := preload("res://scenes/starport-convoy/convoy_hint_solver.gd")
const HISTORY_LIMIT := 200
const PLAYTEST_HINT_LIMIT := 3
const GESTURE_VERSION := 3
# Earlier records tracked concrete help only. Silence about the first two layers is not zero.
const LEGACY_HINT_UNKNOWN := -1
const SECTION := "convoy_track_1"
# Retain the old rules solely to validate earned route progress. The edited tracks
# and receipt of this retired puzzle never become state of the replacement board.
const C33_REVISION_TWO := {
	"id": 33, "number": 33, "levelVersion": 1, "rulesVersion": "godot/source/starport-convoy/model.js@d7a53219",
	"revision": 2, "w": 7, "h": 6, "budget": 18,
	"ships": [{"id":"a","x":2,"y":2},{"id":"b","x":0,"y":1},{"id":"c","x":5,"y":1}],
	"order": ["b","a","c"], "blocks": [], "fixed": {"2,4":3}, "initial": {},
	"junctions": {"3,1":{"inputs":["N","W"],"output":"S"}, "3,4":{"inputs":["N","W"],"output":"E"}},
	"exit": {"x":6,"y":4},
}
var level: Dictionary
var tracks: Dictionary
var history: Array = []
var assisted := false
var hint_seen := 0
# Persisted coverage survives a normal cold resume; missing legacy coverage is unknown.
var hint_trusted := true
var ever_assisted := false
# Per-level playtest credits never belong to undo/restart history.
var playtest_hint_reveals: Array = []
var playtest_hint_blocked := false
var gesture: Dictionary = {}
var attempt_id := ""
# A map entry outlives undo/restart and may reuse the same cached Attempt.
# Never persist this gate or infer it from lifetime charges or inherited orders.
var _entry_share_id := ""
var share_hints_enabled := false
var video_hints_enabled := false
var gesture_write_count := 0
var gesture_preflight_count := 0
var completed := false
var cleared := false
var persisted_clear: bool:
	get:
		return confirmed.get("cleared", false)
var route_cleared: bool:
	get:
		return persisted_clear or _previous_clear
var save_damaged: bool:
	get:
		return recovered and not _verified_revision_change
var _previous_clear := false
var _verified_revision_change := false
var started := false
var first_clear := false
var first_outcome := {}
var receipt_consumed := false
var completion_id := ""
var last_trial := {}
var trial_tracks := {}
var save_ok := true
var recovered := false
var confirmed := {}
var _path := ""
var _signature := ""
var _disk_exists := false
var _disk_bytes := PackedByteArray()
var _victory := {}
var _revision := 0
var _ownership_lost := false
var _simulation_ready := false
var _simulation_source: Dictionary = {}
var _simulation_cache: Dictionary = {}
var _initial_hint_steps: int


func _new_attempt_id() -> String:
	return Crypto.new().generate_random_bytes(16).hex_encode()


func _new_gesture_ledger() -> Dictionary:
	var total := _initial_hint_steps
	var cap := mini(5, floori(total * 0.4))
	return {"version": GESTURE_VERSION, "level_id": int(level.get("id", 0)), "steps": total, "limit": cap,
		"free_used": 0, "share_used": 0, "video_used": 0, "total_used": 0, "serial": 0,
		"pending": {}, "authorization": {}, "grants": {}, "commercial_paused": false}


func _gesture_video_cap() -> int:
	# Keep the legacy video slots for simulator tests. They never cap shares.
	return maxi(0, int(gesture.limit) - 3)


func gesture_enabled() -> bool:
	var id := int(level.get("id", 0))
	var catalog: Array = preload("res://assets/convoy-play/levels.tres").data.levels
	return id >= 1 and id <= catalog.size() and level == catalog[id - 1]


static func level_count() -> int:
	return preload("res://assets/convoy-play/levels.tres").data.levels.size()


static func levels() -> Array:
	return preload("res://assets/convoy-play/levels.tres").data.levels.duplicate(true)


static func open(base_path: String, level_number: int = 1):
	return load("res://scenes/starport-convoy/convoy_attempt.gd").new(base_path, level_number)


static func read_progress(base_path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "available": PackedInt32Array([1]), "resume_id": 0}
	var count := level_count()
	for number in range(1, count + 1):
		var a = open(base_path, number)
		if a.route_cleared:
			result.cleared.append(number)
			if number < count:
				result.available.append(number + 1)
		elif a.started and result.resume_id == 0:
			result.resume_id = number
	return result


static func open_fixture(definition: Dictionary, base_path: String = ""):
	return load("res://scenes/starport-convoy/convoy_attempt.gd").new(base_path, int(definition.get("number", definition.id if definition.id is int else str(definition.id).get_slice(":", 1).to_int())), definition)


func _init(base_path: String = "", level_number: int = 1, definition: Dictionary = {}) -> void:
	var catalog: Array = preload("res://assets/convoy-play/levels.tres").data.levels
	assert(not definition.is_empty() or (level_number >= 1 and level_number <= catalog.size()))
	level = (catalog[level_number - 1] if definition.is_empty() else definition).duplicate(true)
	tracks = level.initial.duplicate()
	var signature_fields := [level.get("levelVersion", 1), level.rulesVersion, level.revision, level.id, level.w, level.h, level.ships, level.order, level.blocks, level.fixed, level.junctions, level.exit, level.initial, level.budget]
	if not level.get("stops", {}).is_empty():
		signature_fields.append(level.stops)
	_signature = var_to_str(signature_fields).sha256_text()
	attempt_id = _new_attempt_id()
	# The initial layout belongs to this level definition. Never derive the
	# allowance from restored data or solve it again for each recovery file.
	_initial_hint_steps = HintSolver.total(level)
	gesture = _new_gesture_ledger()
	if base_path.is_empty():
		return
	_path = base_path + ".c%02d.cfg" % level_number
	if not FileAccess.file_exists(_path):
		return
	if _load_path(_path):
		_disk_exists = true
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	recovered = true
	var original := _path
	if level.get("key") == "convoy:33" and level.revision == 3:
		var prior = open_fixture(C33_REVISION_TWO)
		_verified_revision_change = prior._load_path(original)
		if _verified_revision_change:
			_previous_clear = prior.persisted_clear
	for index in 16:
		var recovery := original + ".recovery" + (".%d" % index if index else "")
		if FileAccess.file_exists(recovery):
			if _load_path(recovery):
				_path = recovery
				_disk_exists = true
				_disk_bytes = FileAccess.get_file_as_bytes(_path)
				return
			_verified_revision_change = false # A malformed recovery file is separate damage.
		else:
			var restored := _load_path(original + ".confirmed")
			if not _verified_revision_change:
				# A stale backup proves grants, never a remaining balance.
				gesture.commercial_paused = true
			# A backup may predate a paid reveal. Never mint credits from lost evidence.
			playtest_hint_blocked = true
			# A backup write can fail independently after the main save succeeded.
			# An unfinished fallback cannot prove what the damaged newer file knew.
			if not completed and not _verified_revision_change:
				hint_trusted = false
				if not restored:
					hint_seen = LEGACY_HINT_UNKNOWN
			_path = recovery
			return
	_path = ""
	save_ok = false
	_ownership_lost = true


func preview_stroke(cells: Array, erase: bool = false) -> Dictionary:
	if completed:
		return Model._reject(tracks, "complete", "伙伴们已经出发啦。")
	return Model.apply_stroke(level, tracks, cells, erase)


func _remember(action: Dictionary) -> void:
	history.append({"tracks": tracks.duplicate(), "action": action, "completed": completed, "assisted": assisted, "hint_seen": hint_seen, "hint_trusted": hint_trusted, "attempt_id": attempt_id})
	if history.size() > HISTORY_LIMIT:
		history.pop_front()


func apply_stroke(cells: Array, erase: bool = false) -> Dictionary:
	var change := preview_stroke(cells, erase)
	if change.ok and change.changed:
		_remember({"cells": cells.duplicate(true), "erase": erase})
		tracks = change.tracks.duplicate()
		started = true
		_gesture_update_completion()
	return change


func undo() -> bool:
	if completed or history.is_empty():
		return false
	var entry: Dictionary = history.pop_back()
	tracks = entry.tracks.duplicate()
	attempt_id = str(entry.get("attempt_id", attempt_id))
	if entry.action.has("restart"):
		assisted = entry.assisted
		hint_seen = int(entry.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
		hint_trusted = bool(entry.get("hint_trusted", false))
		completed = entry.completed
	if completed:
		trial()
	_gesture_update_completion()
	return true


func restart() -> bool:
	if not restart_available():
		return false
	_remember({"restart": true})
	assisted = false
	hint_seen = 0
	hint_trusted = true
	completed = false
	_reset_board()
	started = true
	return true


func _reset_board() -> void:
	tracks = level.initial.duplicate()
	last_trial = {}
	trial_tracks = {}
	_simulation_ready = false
	_simulation_source = {}
	_simulation_cache = {}
	_retire_authorization(gesture)
	attempt_id = _new_attempt_id()


func begin_replay() -> void:
	# Entering from the map cannot create an undo step into a previous victory.
	if completed and receipt_consumed and restart():
		history.clear()


func discard_session() -> void:
	if completed:
		return
	_entry_share_id = ""
	history.clear()
	_reset_board()
	started = not confirmed.is_empty()
	# An unsaved restart must not erase confirmed help facts on a warm re-entry.
	if not confirmed.is_empty() and not confirmed.completed and save_ok and not recovered:
		assisted = confirmed.assisted
		hint_seen = confirmed.hint_seen
		hint_trusted = confirmed.hint_trusted


func restart_available() -> bool:
	return can_restart() and (completed or tracks != level.initial or assisted or hint_seen != 0 or not hint_trusted or not last_trial.is_empty())


func can_restart() -> bool:
	# Keep every completed route intact until its receipt is durably consumed.
	return not completed or receipt_consumed


func _simulate_current() -> Dictionary:
	if not _simulation_ready or _simulation_source != tracks:
		_simulation_source = tracks.duplicate()
		_simulation_cache = Model.simulate(level, tracks)
		_simulation_ready = true
	return _simulation_cache


func trial() -> Dictionary:
	trial_tracks = tracks.duplicate()
	last_trial = _simulate_current().duplicate(true)
	return last_trial.duplicate(true)


func finish_trial() -> bool:
	if completed:
		if not save_ok:
			save()
		return true
	if last_trial.get("status") != "success" or trial_tracks != tracks:
		return false
	completed = true
	first_clear = not cleared
	cleared = true
	started = true
	completion_id = "convoy:%02d:%s" % [level.id, Crypto.new().generate_random_bytes(16).hex_encode()]
	receipt_consumed = false
	_victory = tracks.duplicate()
	if first_clear:
		first_outcome = {"completionId": completion_id, "tracks": tracks.duplicate(), "assisted": assisted, "hint_seen": hint_seen, "hint_trusted": hint_trusted}
	save()
	return true


func completion_receipt() -> Dictionary:
	if not completed or not persisted_clear or confirmed.get("id", "") != completion_id:
		return {}
	return {"station": "convoy", "levelId": "convoy:%02d" % level.id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if receipt_consumed or id != completion_id or completion_receipt().is_empty():
		return false
	receipt_consumed = true
	if not save():
		receipt_consumed = false
		return false
	# Boot signs the result only when leaving for the map or another level.
	_entry_share_id = ""
	return true


# Build a constructive repair from the current board to a known valid witness.
# Share only its first local edit, and only after the resulting route has been
# verified all the way to an actual legal finish.
func _witness_step() -> Dictionary:
	var path := HintSolver.repair(level, tracks)
	var actions: Array = path.get("actions", [])
	return actions[0].duplicate(true) if path.get("ok", false) and not actions.is_empty() else {}


# Pure route probe. It never calls the legacy, accounting-bearing hint(3).
func gesture_preflight() -> Dictionary:
	gesture_preflight_count += 1
	var total := _initial_hint_steps
	if _simulate_current().status == "success":
		return {"ok": false, "reason": "ready", "remaining": 0, "total": total}
	var path := HintSolver.repair(level, tracks)
	var remaining: int = path.get("actions", []).size()
	if path.get("ok", false) and int(path.get("erase_count", 0)) > 4:
		var draw := HintSolver.draw_without_erase(level, tracks)
		if draw.get("ok", false):
			draw.merge({"remaining": remaining, "total": total}, true)
			return draw
		return {"ok": false, "reason": "diverged", "erase_count": path.erase_count, "remaining": remaining, "total": total}
	if not path.get("ok", false) or remaining == 0:
		return {"ok": false, "reason": "off_route", "remaining": remaining, "total": total}
	if not playtest_hints_enabled() and remaining <= 1:
		return {"ok": false, "reason": "finish", "remaining": remaining, "total": total}
	var ready := HintSolver.action(level, tracks, path)
	ready.merge({"remaining": remaining, "total": total}, true)
	return ready


func _gesture_block(reason: String, detail: Dictionary = {}) -> Dictionary:
	var result := {"state": "blocked", "reason": reason}
	for key in ["remaining", "erase_count", "total"]:
		if detail.has(key):
			result[key] = detail[key]
	return result


func _gesture_owner_ok() -> bool:
	return not _path.is_empty() and _has_save_ownership()


func _gesture_write(phase := "ledger") -> bool:
	gesture_write_count += 1
	var started_at := Time.get_ticks_usec()
	var saved := save(true)
	WechatPlatform.report("convoy_hint_checkpoint", {"phase": phase, "level": int(level.id),
		"durationMs": (Time.get_ticks_usec() - started_at) / 1000.0, "ok": saved})
	return saved


func _gesture_layout_ready(gate: Variant, action: Dictionary) -> bool:
	return bool(gate.call(action.duplicate(true))) if gate is Callable else gate == true


func _gesture_key(action: Dictionary) -> String:
	return var_to_str([action.get("cells", []), action.get("erase", false)]).sha256_text()


func _gesture_known(action: Dictionary, playtest_order := false) -> Dictionary:
	var key := _gesture_key(action)
	var grants: Dictionary = gesture.get("grants", {})
	var playtest := playtest_order or playtest_hints_enabled()
	if grants.has(key):
		var known: Dictionary = grants[key]
		if playtest or known.get("formal", false):
			return known.duplicate(true)
	if playtest and playtest_hint_reveals.has(key):
		return {"id": "", "channel": "free", "formal": false}
	return {}


func _track_key(value: Variant) -> String:
	return Model._key(value) if value is Vector2i else "%d,%d" % [int(value[0]), int(value[1])]


func _gesture_action_done(auth: Dictionary) -> bool:
	var action: Dictionary = auth.get("action", {})
	if action.is_empty():
		return false
	if action.get("erase", false):
		for value in action.get("cells", []):
			if tracks.has(_track_key(value)):
				return false
		return true
	# Extending a finished edge changes the endpoint mask, not the paid move.
	# Treat only missing edges as unfinished or a completed hint can rebind.
	for index in range(1, action.cells.size()):
		if not _gesture_edge_done(tracks, action.cells[index - 1], action.cells[index]):
			return false
	return true


func gesture_status() -> Dictionary:
	var result := {"state": "unavailable", "limit": int(gesture.get("limit", 0)),
		"total_used": int(gesture.get("total_used", 0)),
		"free_remaining": maxi(0, 1 - int(gesture.free_used)),
		"request_id": "", "channel": "", "phase": ""}
	if not gesture_enabled():
		return result
	var playtest := playtest_hints_enabled()
	if playtest:
		result.limit = PLAYTEST_HINT_LIMIT
		result.total_used = playtest_hint_reveals.size()
		result.free_remaining = playtest_hints_remaining()
	var auth: Dictionary = gesture.get("authorization", {})
	if (not auth.is_empty() and auth.get("attempt_id", "") == attempt_id
			and not auth.get("completed", false) and not _gesture_action_done(auth)):
		result.merge({"state": "replay", "request_id": auth.get("id", ""), "channel": auth.get("channel", "")}, true)
		return result
	var pending: Dictionary = gesture.get("pending", {})
	if not pending.is_empty():
		result.merge({"state": "pending", "request_id": pending.get("id", ""),
			"channel": pending.get("channel", ""), "phase": pending.get("phase", "")}, true)
	elif playtest:
		result.state = "free" if result.free_remaining > 0 else "exhausted"
	elif gesture.commercial_paused:
		result.free_remaining = 0
		result.state = "exhausted"
	elif result.free_remaining > 0:
		result.state = "free"
	elif share_hints_enabled and _entry_share_id.is_empty():
		result.state = "share"
	elif video_hints_enabled and int(gesture.get("video_used", 0)) < _gesture_video_cap():
		result.state = "video"
	else:
		result.state = "exhausted"
	return result


func _gesture_edge_done(board: Dictionary, first: Variant, second: Variant) -> bool:
	var a := cell_to_vector(first)
	var b := cell_to_vector(second)
	var direction := Model.STEPS.find(b - a)
	if direction < 0:
		return false
	return (Model._mask(level, board, a) & (1 << direction)) != 0 and (Model._mask(level, board, b) & (1 << ((direction + 2) % 4))) != 0


func cell_to_vector(value: Variant) -> Vector2i:
	return value if value is Vector2i else Vector2i(int(value[0]), int(value[1]))


func _gesture_replay_action(auth: Dictionary) -> Dictionary:
	if _gesture_action_done(auth):
		return {"ok": false, "reason": "completed"}
	var original: Dictionary = auth.action
	var cells: Array = []
	if original.get("erase", false):
		for value in original.cells:
			if tracks.has(_track_key(value)):
				cells.append(value)
	else:
		var full: Array = original.cells.duplicate(true)
		cells = full
		if full.size() == 3:
			var first_done := _gesture_edge_done(tracks, full[0], full[1])
			var second_done := _gesture_edge_done(tracks, full[1], full[2])
			if first_done and not second_done:
				cells = full.slice(1)
			elif second_done and not first_done:
				cells = full.slice(0, 2)
			elif first_done and second_done:
				cells = []
	if cells.is_empty():
		return {"ok": false, "reason": "completed"}
	if original.get("erase", false) and cells.size() == 2 and not _gesture_edge_done(tracks, cells[0], cells[1]):
		return {"ok": false, "reason": "off_route"}
	var change := Model.apply_stroke(level, tracks, cells, original.get("erase", false))
	if not change.ok or not change.changed:
		return {"ok": false, "reason": "off_route"}
	if Model.simulate(level, change.tracks).status != "success" and not HintSolver.repair(level, change.tracks).ok:
		return {"ok": false, "reason": "off_route"}
	return {"ok": true, "action": {"cells": cells, "erase": original.get("erase", false), "after": change.tracks}}


func _gesture_replay(layout_ready: Variant) -> Dictionary:
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.get("attempt_id", "") != attempt_id:
		return _gesture_block("attempt")
	var current := _gesture_replay_action(auth)
	if current.get("ok", false):
		if not _gesture_layout_ready(layout_ready, current.action):
			return _gesture_block("layout")
		return {"state": "replay", "action": current.action.duplicate(true), "request_id": auth.id,
			"channel": auth.channel, "awaiting_first_frame": not auth.get("presented", false)}
	if current.get("reason") == "completed":
		return _gesture_block("completed")
	# A changed board can invalidate an old demonstration. Rebind its already-paid
	# request to a newly verified action; never sell the same request twice.
	var ready := gesture_preflight()
	if not ready.get("ok", false):
		return _gesture_block(str(ready.get("reason", "off_route")), ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	var key := _gesture_key(auth.action)
	return _gesture_authorize(ready.action, str(auth.channel), {"id": auth.id, "counted": true,
		"key": "" if auth.presented else key, "formal": gesture.grants.get(key, {}).get("formal", true)})


func request_gesture(layout_ready: Variant = true) -> Dictionary:
	if not gesture_enabled():
		return _gesture_block("disabled")
	if not _gesture_owner_ok():
		return _gesture_block("ownership")
	var status := gesture_status()
	if status.state == "replay":
		return _gesture_replay(layout_ready)
	if status.state == "pending":
		return claim_gesture(layout_ready) if status.phase == "earned" else status
	var ready := gesture_preflight()
	var known := _gesture_known(ready.get("action", {})) if ready.get("ok", false) else {}
	if not known.is_empty():
		if not _gesture_layout_ready(layout_ready, ready.action):
			return _gesture_block("layout")
		return _gesture_authorize(ready.action, str(known.get("channel", "free")),
			{"id": known.get("id", ""), "counted": true, "formal": known.get("formal", false)})
	if status.state == "exhausted":
		return _gesture_block(str(ready.get("reason", "exhausted")) if ready.get("reason", "") in ["ready", "finish", "off_route", "diverged"] else "exhausted", ready)
	if status.state == "unavailable":
		return _gesture_block("unavailable")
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
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	var known := _gesture_known(ready.action)
	if not known.is_empty():
		return _gesture_authorize(ready.action, str(known.channel), known)
	if not channel_available:
		return _gesture_block("unavailable")
	var prior := gesture.duplicate(true)
	gesture.serial += 1
	var id := "convoy-gesture:%d:%d:%s" % [int(level.id), int(gesture.serial), attempt_id]
	gesture.pending = {"id": id, "channel": channel, "phase": "waiting", "counted": false,
		"key": _gesture_key(ready.action), "formal": true}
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
	var ready := gesture_preflight()
	if not ready.get("ok", false):
		return _gesture_block(str(ready.get("reason", "off_route")), ready)
	if not _gesture_layout_ready(layout_ready, ready.action):
		return _gesture_block("layout")
	return _gesture_authorize(ready.action, str(pending.channel), pending)


func _gesture_authorize(action: Dictionary, channel: String, pending: Dictionary = {}) -> Dictionary:
	if channel not in ["free", "share", "video"] or action.get("cells", []).is_empty():
		return _gesture_block("channel")
	var change := Model.apply_stroke(level, tracks, action.cells, action.get("erase", false))
	if not change.ok or not change.changed:
		return _gesture_block("off_route")
	if Model.simulate(level, change.tracks).status != "success" and not HintSolver.repair(level, change.tracks).ok:
		return _gesture_block("off_route")
	var key := _gesture_key(action)
	# A banked playtest order still belongs to its original ledger after an upgrade.
	var known := _gesture_known(action, not pending.get("formal", true))
	var counted: bool = pending.get("counted", false) or not known.is_empty()
	var playtest := playtest_hints_enabled() and channel == "free" and not counted
	if not counted:
		if playtest:
			if playtest_hint_blocked or playtest_hint_reveals.size() >= PLAYTEST_HINT_LIMIT:
				return _gesture_block("exhausted")
		else:
			if channel == "free":
				if gesture.free_used >= 1:
					return _gesture_block("exhausted")
			elif channel not in ["share", "video"] or pending.is_empty() or pending != gesture.pending or pending.get("phase") != "earned":
				return _gesture_block("channel")
	if not known.is_empty():
		channel = str(known.get("channel", channel))
		# A fresh board can start with a previously granted move. Keep a different
		# earned order banked until preflight finds an action it can actually buy.
		if pending.get("id") != known.get("id"):
			pending = known
	var request_id := str(pending.get("id", known.get("id", "")))
	var prior := gesture.duplicate(true)
	var prior_reveals := playtest_hint_reveals.duplicate()
	var prior_help := [assisted, hint_seen, ever_assisted, started]
	if not known.is_empty() and gesture.authorization.get("id") != request_id:
		_retire_authorization(gesture)
	if request_id.is_empty():
		gesture.serial += 1
		request_id = "convoy-gesture:%d:%d:%s" % [int(level.id), int(gesture.serial), attempt_id]
	if not counted:
		if playtest:
			playtest_hint_reveals.append(key)
		else:
			gesture.total_used += 1
			gesture[channel + "_used"] += 1
	var grants: Dictionary = gesture.get("grants", {}).duplicate(true)
	var formal: bool = pending.get("formal", known.get("formal", not playtest_hints_enabled()))
	# Until its first frame a paid order owns one provisional action. Move
	# that grant with the order. Actions already shown remain replayable.
	var unseen_key := str(pending.get("key", "")) if pending.get("counted", false) else ""
	if not unseen_key.is_empty() and unseen_key != key and grants.get(unseen_key, {}).get("id") == request_id:
		grants.erase(unseen_key)
		var debit := playtest_hint_reveals.find(unseen_key)
		if not formal and debit >= 0:
			playtest_hint_reveals[debit] = key
	grants[key] = {"id": request_id, "channel": channel, "formal": formal}
	gesture.grants = grants
	gesture.authorization = {"id": request_id, "channel": channel, "attempt_id": attempt_id,
		"action": {"cells": action.cells.duplicate(true), "erase": action.get("erase", false)},
		"after": change.tracks.duplicate(), "completed": false,
		"presented": not known.is_empty() and unseen_key != key}
	if gesture.pending.get("id") == request_id:
		gesture.pending = {}
	assisted = true
	hint_seen = 3
	ever_assisted = true
	started = true
	if not _gesture_write("authorize"):
		gesture = prior
		assisted = prior_help[0]
		hint_seen = prior_help[1]
		ever_assisted = prior_help[2]
		started = prior_help[3]
		playtest_hint_reveals = prior_reveals
		return _gesture_block("save_failed")
	return {"state": "authorized", "action": gesture.authorization.action.duplicate(true), "request_id": request_id, "channel": channel}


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


func _retire_authorization(ledger: Dictionary) -> void:
	# Only the live attempt may replay geometry. An unseen paid step carries
	# forward by order ID and grant key, then claim_gesture solves the new board.
	var auth: Dictionary = ledger.authorization
	if not auth.is_empty() and not auth.presented and ledger.pending.is_empty():
		var key := _gesture_key(auth.action)
		ledger.pending = {"id": auth.id, "channel": auth.channel, "phase": "earned",
			"counted": true, "key": key, "formal": ledger.grants.get(key, {}).get("formal", true)}
	ledger.authorization = {}


func _gesture_update_completion() -> void:
	var auth: Dictionary = gesture.get("authorization", {})
	if auth.is_empty() or auth.get("attempt_id", "") != attempt_id:
		return
	gesture.authorization.completed = _gesture_action_done(auth)
	if gesture.authorization.completed and not auth.get("presented", false):
		_retire_authorization(gesture)


func hint(layer: int) -> Dictionary:
	if not _has_save_ownership():
		return _hint_ownership_refusal()
	var facts := [hint_seen, assisted, ever_assisted, started]
	var info := _hint_info(layer)
	var shown := int(info.get("layer", 0))
	var charged := false
	if shown == 3 and playtest_hints_enabled():
		var key := var_to_str([info.cells, info.erase]).sha256_text()
		if not playtest_hint_reveals.has(key):
			if playtest_hints_remaining() == 0:
				return {"layer": 0, "cells": [], "erase": false, "text": "提示记录待确认，请先自己试试。" if playtest_hint_blocked else "本关免费提示已用完，接着试试吧。"}
			playtest_hint_reveals.append(key)
			charged = true
	var changed := shown > hint_seen or (shown == 3 and not assisted)
	hint_seen = maxi(hint_seen, shown)
	if shown == 3:
		assisted = true
		ever_assisted = true
	# Every concrete reveal needs a fresh successful save, even at the same depth.
	# Light clues stay usable through ordinary I/O refusal; their pending facts
	# remain in memory and are included in the next successful save.
	if changed or not save_ok or shown == 3:
		started = true
		if not save(true):
			var owned := _has_save_ownership()
			if shown == 3 or not owned:
				if charged:
					playtest_hint_reveals.pop_back()
				hint_seen = facts[0]
				assisted = facts[1]
				ever_assisted = facts[2]
				started = facts[3]
				if not owned:
					return _hint_ownership_refusal()
				return {"layer": 0, "cells": [], "erase": false, "retry_layer": 3, "text": "这一步还没存好。\n点「重试」，也可以继续铺轨。"}
	return info


func playtest_hints_enabled() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func playtest_hints_remaining() -> int:
	return 0 if playtest_hint_blocked else maxi(0, PLAYTEST_HINT_LIMIT - playtest_hint_reveals.size())


func _hint_ownership_refusal() -> Dictionary:
	return {"layer": 0, "cells": [], "erase": false, "text": "这趟记录已变化，返回航线再进来查看提示。"}


func _has_save_ownership() -> bool:
	if _ownership_lost:
		save_ok = false
		return false
	if not _path.is_empty():
		if FileAccess.file_exists(_path) != _disk_exists \
				or (_disk_exists and (_disk_bytes.is_empty() or FileAccess.get_file_as_bytes(_path) != _disk_bytes)):
			_ownership_lost = true
			save_ok = false
			return false
	return true


func _hint_info(layer: int) -> Dictionary:
	layer = clampi(layer, 1, 3)
	var sim := _simulate_current()
	if sim.status == "success":
		return {"layer": mini(layer, 2), "cells": [[level.exit.x, level.exit.y]], "erase": false, "text": "路线已经排好啦，点「试运行」看看吧。"}
	var opening: Array = level.get("hints", []) if tracks == level.initial and last_trial.is_empty() else []
	if opening.size() == 3 and layer < 3:
		return {"layer": layer, "cells": [], "erase": false, "text": opening[layer - 1]}
	var error: Dictionary = sim.error
	var issue: Array = error.cells.duplicate(true)
	if layer == 3:
		var step := _witness_step()
		if not step.is_empty():
			step.layer = 3
			step.text = "把标出的这格轨道拆掉试试。" if step.erase else "把标出的这两格连起来试试。"
			return step
		layer = 2
	var ids: Array = error.get("boats", [])
	var first := _boat_number(str(ids[0])) if not ids.is_empty() else "小车"
	var second := _boat_number(str(ids[1])) if ids.size() > 1 else "伙伴"
	var detail := "看看轨道在哪里断了。" if layer == 1 else "从断开的地方接着铺。"
	match error.kind:
		"collision":
			if error.get("attempts", []).any(func(step): return step.get("wait", false) and step.id in ids):
				detail = "前车停一拍，后车追上啦。" if layer == 1 else "让后车晚一拍到这里试试。"
				return {"layer": layer, "text": detail, "cells": issue, "erase": false}
			detail = "%s和%s都想走这格。" % [first, second] if layer == 1 else "让其中一辆多绕个弯试试。"
		"swap":
			detail = "%s和%s在这段路上面对面。" % [first, second] if layer == 1 else "给其中一辆换条路，别对着走。"
		"order":
			detail = "该%s进站，%s先到了。" % [first, second] if layer == 1 else "比较谁该提前，或让抢先的小车多绕一段。"
		"reverse":
			detail = "小车从箭头指着的那边进来了。" if layer == 1 else "这边只能出，换个入口接上。"
		"cycle":
			detail = "小车又绕回这里啦。" if layer == 1 else "拆开一处，把路拐向出口。"
	return {"layer": layer, "text": detail, "cells": issue, "erase": false}


static func _boat_number(id: String) -> String:
	var index := "abc".find(id)
	return ["①", "②", "③"][index] if index >= 0 else id


func _record() -> Dictionary:
	var ledger := gesture.duplicate(true)
	_retire_authorization(ledger)
	return {"version": GESTURE_VERSION, "signature": _signature, "revision": _revision + 1,
		"tracks": (_victory if completed else level.initial).duplicate(), "history": [], "truncated": false,
		"completed": completed, "cleared": cleared, "assisted": assisted, "hint_seen": hint_seen,
		"hint_trusted": hint_trusted, "ever_assisted": ever_assisted,
		"playtest_hint_reveals": playtest_hint_reveals.duplicate(), "playtest_hint_blocked": playtest_hint_blocked,
		"gesture": ledger, "first_clear": first_clear, "first_outcome": first_outcome.duplicate(true),
		"id": completion_id, "consumed": receipt_consumed, "victory": _victory.duplicate()}


func _valid_tracks(value: Variant) -> bool:
	return value is Dictionary and Model.validate_tracks(level, value).ok


func _valid_id(id: Variant) -> bool:
	var prefix := "convoy:%02d:" % level.id
	return id is String and id.begins_with(prefix) and id.length() == prefix.length() + 32 and id.substr(prefix.length()).is_valid_hex_number(false)


func _valid_attempt_id(value: Variant) -> bool:
	return value is String and value.length() == 32 and value.is_valid_hex_number(false)


func _valid_gesture_action(action: Variant) -> bool:
	if not action is Dictionary or not action.get("erase") is bool or not action.get("cells") is Array:
		return false
	var cells: Array = action.cells
	if cells.size() < 1 or cells.size() > (2 if action.erase else 3):
		return false
	var previous := Vector2i(-100, -100)
	for index in cells.size():
		var value: Variant = cells[index]
		if not value is Array or value.size() != 2 or not value[0] is int or not value[1] is int:
			return false
		var point := Vector2i(value[0], value[1])
		if not Rect2i(0, 0, int(level.w), int(level.h)).has_point(point) or (index > 0 and Model.STEPS.find(point - previous) < 0):
			return false
		previous = point
	return true


func _valid_gesture(value: Variant, reveals: Array = []) -> bool:
	if not value is Dictionary or not value.get("version") is int or value.version not in [1, 2, GESTURE_VERSION]:
		return false
	if not value.get("level_id") is int or value.level_id != int(level.id):
		return false
	for key in ["steps", "limit", "free_used", "share_used", "video_used", "total_used", "serial"]:
		if not value.get(key) is int or value[key] < 0:
			return false
	var total := _initial_hint_steps
	# v1/v2 must still satisfy every original tier and cap before migration.
	var cap := mini(5, floori(total * 0.4))
	if (value.steps != total or value.limit != cap or value.free_used > mini(2, cap)
			or value.video_used > maxi(0, cap - 3) or value.serial < value.total_used
			or value.total_used != value.free_used + value.share_used + value.video_used
			or not value.get("commercial_paused") is bool):
		return false
	if value.version < GESTURE_VERSION and (value.total_used > cap or value.share_used > mini(1, maxi(0, cap - 2))):
		return false
	var grants: Variant = value.get("grants")
	# A repair can visit more actions than the initial witness. Each start
	# cell has at most 1+4 erase paths and 4+16 draw paths.
	var max_grants := total if value.version < GESTURE_VERSION else int(level.w) * int(level.h) * 25
	if not grants is Dictionary or grants.size() > max_grants:
		return false
	if (value.share_used > 0 or value.video_used > 0) and value.free_used == 0:
		return false
	var issued := {}
	var share_orders := {}
	for key in grants:
		var grant: Variant = grants[key]
		if (not key is String or key.length() != 64 or not key.is_valid_hex_number(false)
				or not grant is Dictionary or not grant.get("id") is String
				or not grant.id.begins_with("convoy-gesture:%d:" % int(level.id))
				or not grant.get("channel") in ["free", "share", "video"] or not grant.get("formal") is bool):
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
		if (not record.get("id") is String or not record.id.begins_with("convoy-gesture:%d:" % int(level.id))
				or not record.get("channel") in ["free", "share", "video"]):
			return false
		var change := {}
		var action_key: String
		if value.version == 1:
			if not _valid_gesture_action(record.get("action")) or not _valid_tracks(record.get("before")):
				return false
			change = Model.apply_stroke(level, record.before, record.action.cells, record.action.erase)
			if not change.ok or not change.changed:
				return false
			action_key = _gesture_key(record.action)
		else:
			if (key != "pending" or record.size() != 6 or not record.get("key") is String
					or record.key.length() != 64 or not record.key.is_valid_hex_number(false)):
				return false
			action_key = record.key
		var linked: Dictionary = grants.get(action_key, {})
		var known: bool = linked.get("id", "") == record.id and linked.get("channel", "") == record.channel
		if value.version == 1:
			known = known or value[record.channel + "_used"] > 0 or reveals.has(action_key)
		if key == "pending":
			if not record.get("phase") in ["waiting", "earned"] or not record.get("counted") is bool or not record.get("formal") is bool:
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
			# Uncounted commercial waiting/earned orders predate grants by design.
			# Only an already-counted replacement needs linked durable evidence.
			if record.counted and not known:
				return false
		else:
			if not known:
				return false
			if (not _valid_attempt_id(record.get("attempt_id")) or not record.get("presented") is bool
					or not record.get("completed") is bool or not _valid_tracks(record.get("after"))
					or record.after != change.tracks):
				return false
	return true


func _valid_record(value: Variant, verified_trial: Dictionary = {}) -> bool:
	if not value is Dictionary or not value.get("version") is int or value.version not in [1, 2, GESTURE_VERSION]:
		return false
	if value.get("signature") != _signature or not value.get("revision") is int or value.revision < 1:
		return false
	var reveals: Variant = value.get("playtest_hint_reveals", [])
	if not reveals is Array or reveals.size() > PLAYTEST_HINT_LIMIT or not value.get("playtest_hint_blocked", false) is bool:
		return false
	var seen := {}
	for key in reveals:
		if not key is String or key.length() != 64 or not key.is_valid_hex_number(false) or seen.has(key):
			return false
		seen[key] = true
	if value.version >= 2 and not value.has("gesture"):
		return false
	if value.has("gesture") and (not _valid_gesture(value.gesture, reveals) or value.gesture.version != value.version):
		return false
	if value.has("attempt_id") and not _valid_attempt_id(value.attempt_id):
		return false
	if value.has("hint_trusted") and not value.hint_trusted is bool:
		return false
	if value.has("hint_seen") and (not value.hint_seen is int or value.hint_seen < LEGACY_HINT_UNKNOWN or value.hint_seen > 3):
		return false
	for field in ["truncated", "completed", "cleared", "assisted", "ever_assisted", "first_clear", "consumed"]:
		if not value.get(field) is bool:
			return false
	if not _valid_tracks(value.get("tracks")) or not value.get("id") is String or not value.get("first_outcome") is Dictionary or not value.get("victory") is Dictionary or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	var victory_trial := {}
	if value.cleared:
		var first: Dictionary = value.first_outcome
		if first.has("hint_trusted") and not first.hint_trusted is bool:
			return false
		if first.has("hint_seen") and (not first.hint_seen is int or first.hint_seen < LEGACY_HINT_UNKNOWN or first.hint_seen > 3):
			return false
		if not _valid_id(value.id) or not _valid_id(first.get("completionId")) or not first.get("assisted") is bool or not _valid_tracks(first.get("tracks")):
			return false
		# simulate() validates the tracks before playing the first tick.
		victory_trial = Model.simulate(level, value.victory)
		if victory_trial.status != "success":
			return false
		if (first.assisted and not value.ever_assisted) or (value.first_clear != (first.completionId == value.id)):
			return false
		if value.completed and value.first_clear and first.assisted != value.assisted:
			return false
		if first.tracks != value.victory and (value.first_clear or Model.simulate(level, first.tracks).status != "success"):
			return false
	elif value.completed or value.first_clear or value.consumed or not value.id.is_empty() or not value.victory.is_empty() or not value.first_outcome.is_empty():
		return false
	if (value.completed and value.tracks != value.victory) or (value.assisted and not value.ever_assisted):
		return false
	if value.version >= 2:
		if value.truncated or not value.history.is_empty() or (not value.completed and value.tracks != level.initial):
			return false
		verified_trial.merge(victory_trial)
		return true
	# An older file can prove an entitlement only after its full edit chain
	# validates. Its geometry and undo stack never enter a new session.
	var previous: Dictionary = level.initial
	for i in value.history.size():
		var entry: Variant = value.history[i]
		if not entry is Dictionary or not entry.get("tracks") is Dictionary or not entry.get("completed") is bool or not entry.get("assisted") is bool or not entry.get("action") is Dictionary:
			return false
		if entry.has("attempt_id") and not _valid_attempt_id(entry.attempt_id):
			return false
		if (entry.assisted and not value.ever_assisted) or ((i > 0 or not value.truncated) and entry.tracks != previous):
			return false
		if entry.has("hint_trusted") and not entry.hint_trusted is bool:
			return false
		if entry.has("hint_seen") and (not entry.hint_seen is int or entry.hint_seen < LEGACY_HINT_UNKNOWN or entry.hint_seen > 3):
			return false
		var action: Dictionary = entry.action
		if action == {"restart": true}:
			if entry.completed:
				if not value.cleared or Model.simulate(level, entry.tracks).status != "success":
					return false
			elif not _valid_tracks(entry.tracks):
				return false
			previous = level.initial
		else:
			if entry.completed or not action.get("cells") is Array or not action.get("erase") is bool:
				return false
			# apply_stroke validates every source track before replaying the action.
			var change := Model.apply_stroke(level, entry.tracks, action.cells, action.erase)
			if not change.ok or not change.changed:
				return false
			previous = change.tracks
	if value.tracks != previous and not (value.truncated and value.history.is_empty()):
		return false
	# Publish only after the entire history has replayed. Each recovery path
	# owns its own result, including when the main file was rejected.
	verified_trial.merge(victory_trial)
	return true


func _load_path(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section_key(SECTION, "attempt"):
		return false
	var value: Variant = file.get_value(SECTION, "attempt")
	var verified_trial := {}
	if not _valid_record(value, verified_trial):
		return false
	completed = value.completed
	cleared = value.cleared
	assisted = value.assisted
	hint_seen = int(value.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
	# Old clients without complete coverage cannot certify an independent win.
	hint_trusted = bool(value.get("hint_trusted", false))
	ever_assisted = value.ever_assisted
	playtest_hint_reveals = value.get("playtest_hint_reveals", []).duplicate()
	playtest_hint_blocked = value.get("playtest_hint_blocked", false)
	gesture = value.gesture.duplicate(true) if value.has("gesture") else _new_gesture_ledger()
	if gesture.version == 1:
		var order: Dictionary = gesture.pending
		if not order.is_empty():
			gesture.pending = {"id": order.id, "channel": order.channel, "phase": order.phase,
				"counted": order.counted, "formal": order.formal, "key": _gesture_key(order.action)}
		_retire_authorization(gesture)
	gesture.version = GESTURE_VERSION
	first_clear = value.first_clear
	first_outcome = value.first_outcome
	completion_id = value.id
	receipt_consumed = value.consumed
	_victory = value.victory
	_revision = value.revision
	started = true
	if cleared and first_clear and not receipt_consumed and not completed:
		# Earlier clients allowed restart before signing the first receipt.
		assisted = first_outcome.assisted
		hint_seen = int(first_outcome.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
		hint_trusted = bool(first_outcome.get("hint_trusted", false))
		completed = true
	if completed:
		# Completed and restored unsigned attempts both have the verified
		# victory tracks here. Keep the mutable playback separate from the cache.
		tracks = _victory.duplicate()
		_simulation_source = tracks.duplicate()
		_simulation_cache = verified_trial
		_simulation_ready = true
		trial_tracks = tracks.duplicate()
		last_trial = verified_trial.duplicate(true)
	confirmed = _record()
	confirmed.revision = _revision
	return true


func save(checkpoint := false) -> bool:
	if not _has_save_ownership():
		return false
	if _path.is_empty():
		if save_ok:
			confirmed = _record()
		return save_ok
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var temporary := _path + ".tmp"
	var content := PackedByteArray()
	var encoded := ""
	save_ok = file.save(temporary) == OK
	if save_ok:
		content = FileAccess.get_file_as_bytes(temporary)
		if WechatPlatform.is_wechat():
			encoded = Marshalls.raw_to_base64(content)
		save_ok = WechatPlatform.rename_encoded(temporary, _path, checkpoint or completed or receipt_consumed, encoded) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_exists = true
		_disk_bytes = content
		confirmed = record.duplicate(true)
		var backup := _path + ".confirmed"
		var output := FileAccess.open(backup + ".tmp", FileAccess.WRITE)
		var backup_ok := false
		if output != null:
			output.store_buffer(content)
			output.flush()
			backup_ok = output.get_error() == OK
			output.close()
		if backup_ok:
			WechatPlatform.rename_encoded(backup + ".tmp", backup, checkpoint or completed or receipt_consumed, encoded)
	elif FileAccess.file_exists(temporary):
		DirAccess.remove_absolute(temporary)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.first_clear and record.consumed and not confirmed.consumed
	return record.cleared


func can_release() -> bool:
	# A read-only ownership check: failed writes, recovery branches and transient
	# trials still belong to the live attempt, as do all outstanding receipts.
	if not save_ok or recovered or _ownership_lost or not _disk_exists or _path.is_empty():
		return false
	if (completed and not receipt_consumed) or last_trial.get("status") == "failure":
		return false
	if not completed and (not history.is_empty() or tracks != level.initial):
		return false
	if not gesture.get("pending", {}).is_empty() or not gesture.get("authorization", {}).is_empty():
		return false
	if _disk_bytes.is_empty() or FileAccess.get_file_as_bytes(_path) != _disk_bytes:
		return false
	var current := _record()
	current.revision = _revision
	if not completed and confirmed.completed and confirmed.consumed:
		# Starting a signed replay changes only the in-memory attempt.
		var replay := confirmed.duplicate()
		replay.merge({"tracks": level.initial, "completed": false, "assisted": false, "hint_seen": 0, "hint_trusted": true}, true)
		return current == replay
	return current == confirmed
