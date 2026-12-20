extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const BudgetAttempt := preload("res://tests/packing_budget_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
# Reviewed formal route counts; do not derive expected quotas from model code.
const STEPS := [3, 4, 2, 5, 6, 6, 4, 5, 11, 3, 5, 6, 3, 5, 4, 2, 6, 5, 3, 4, 4, 2, 11, 7, 4, 7, 7, 3, 13, 5]
const CAPS := [1, 2, 1, 3, 3, 3, 2, 3, 3, 1, 3, 3, 1, 3, 2, 1, 3, 3, 1, 2, 2, 1, 3, 3, 2, 3, 3, 1, 3, 3]
var failures: Array[String] = []
var paths: Array[String] = []
var root_path := "/tmp/packing-gesture-quota-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		print("FAIL: ", message)


func with_channels(path: String, id: int) -> Attempt:
	var state := BudgetAttempt.new(path, id)
	state.share_hints_enabled = true
	state.video_hints_enabled = true
	return state


func fresh(id: int, label: String):
	var path := root_path + "-" + label + ".cfg"
	paths.append(path)
	DirAccess.remove_absolute(path)
	return with_channels(path, id)


func step(state, index: int) -> void:
	check(state._apply_hint_action(state.level.hintActions[index]), "Execute authored action %d for P%02d" % [index, state.level.id])


func authorize(state, channel: String) -> Dictionary:
	var result: Dictionary = state.request_gesture()
	if channel != "free":
		check(result.get("state") == "confirm" and result.get("channel") == channel, "Correct voluntary confirmation for " + channel)
		result = state.confirm_gesture(channel)
		check(result.get("state") == "waiting", "Persist request before simulated channel " + channel)
		var id: String = result.get("request_id", "")
		check(state.assistance == Attempt.HELP_ASSISTED and state.gesture.total_used > 0, "Earlier free authorization remains attributed")
		state.resolve_gesture_request(id, "share_return" if channel == "share" else "video_complete")
		result = state.claim_gesture()
	check(result.get("state") == "authorized", "Durable authorization " + channel)
	if result.get("state") == "authorized":
		check(state.gesture_mark_presented(result.request_id), "First frame has confirmed grant " + channel)
	return result


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 3 and args[0] == "--cold":
		var state := with_channels(args[1], int(args[2]))
		check(state.gesture_status().state == "pending" and state.gesture_status().phase == "waiting", "Cold process keeps original unconfirmed request")
		var id: String = state.gesture.pending.id
		check(state.resolve_gesture_request(id, "share_return").phase == "earned", "Cold process resolves original ID")
		var replay := state.request_gesture()
		check(replay.state == "replay" and replay.action == state.level.hintActions[0] and state.gesture.pending.id == id and state.gesture.total_used == 1, "Cold replay must not spend the earned order on the first action")
		step(state, 0)
		var second := state.request_gesture()
		check(second.state == "authorized" and second.request_id == id and second.action == state.level.hintActions[1] and state.gesture.total_used == 2, "Cold process claims exactly one new action")
		_finish()
		return
	_ladders()
	_entry_shares()
	_legacy_short_ending()
	_every_prefix()
	_all_level_migration()
	_formal_identity()
	_preflight_and_browse()
	_pending_and_recovery()
	_refusal_and_ownership()
	_legacy_and_corruption()
	_uncertain_and_unshown()
	_playtest_allowance()
	for path in paths:
		DirAccess.remove_absolute(path)
		DirAccess.remove_absolute(path + ".tmp")
	_finish()


func _finish() -> void:
	if failures.is_empty():
		print("PASS: all 30 formal quota ladders and 155 prefixes, pure replay, finish gating, stable save IDs, migration, recovery, refusal, ownership and corruption")
	quit(0 if failures.is_empty() else 1)


func _playtest_allowance() -> void:
	var prior_setting = ProjectSettings.get_setting("playtest/three_free_hints", null)
	var existing = fresh(8, "preview-existing")
	authorize(existing, "free")
	step(existing, 0)
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	for id in range(1, 31):
		check(with_channels("", id).gesture_status().free_remaining == 3, "P%02d opens with three preview credits" % id)
	var state = with_channels(existing._path, 8)
	check(state.gesture_status().free_remaining == 2, "Existing normal free grant counts toward the three")
	step(state, 0)
	for i in [1, 2]:
		var before: Dictionary = state._gesture_geometry()
		var grant := authorize(state, "free")
		if grant.state != "authorized":
			break
		check(state._gesture_geometry() == before, "Preview only demonstrates the action")
		var cold := with_channels(existing._path, 8)
		check(cold.history.is_empty() and cold.gesture_status().free_remaining == 2 - i, "Cold replay retains only the spent free grants")
		step(state, i)
	check(state.gesture_status().free_remaining == 0 and state.request_gesture().get("reason") == "exhausted", "A fourth distinct hint is blocked even with host channels enabled")
	state.restart()
	check(state.gesture_status().free_remaining == 0, "Restart retains the spent preview allowance")
	check(state.request_gesture().state == "replay" and state.gesture_status().total_used == 3, "A previously seen opening can be shown again at zero")
	state = with_channels(existing._path, 8)
	check(state.gesture.pending.is_empty(), "A replay interrupted before its first frame cannot generate credit")
	for i in 3:
		step(state, i)
	check(state.request_gesture().get("reason") == "exhausted", "Repeating a known step does not buy a fourth distinct step")
	var short = fresh(3, "preview-final")
	step(short, 0)
	var final_step := authorize(short, "free")
	check(not short.is_full() and final_step.get("action") == short.level.hintActions[1], "P03 can show the final placement while the player still has to make it")
	step(short, 1)
	check(short.persisted_clear and short.first_clear_assistance == Attempt.HELP_ASSISTED, "Finishing by hand keeps the honest assisted clear")
	ProjectSettings.set_setting("playtest/three_free_hints", prior_setting)
	state = with_channels(existing._path, 8)
	check(not state._read_only and state.gesture.total_used == 1 and state.gesture_status().limit == CAPS[7], "Turning preview off preserves progress and restores the normal ladder")


func _ladders() -> void:
	for id in range(1, 31):
		var state = fresh(id, "ladder-%d" % id)
		var cap: int = CAPS[id - 1]
		check(state.gesture_enabled() and state.gesture_status().limit == cap, "P%02d quota" % id)
		check(state.gesture.steps == STEPS[id - 1], "P%02d verified route length" % id)
		var signature: String = state._signature()
		for i in cap:
			var geometry: Dictionary = state._gesture_geometry()
			var history: Array = state.history.duplicate(true)
			var grant := authorize(state, ["free", "share", "video"][i])
			check(state._gesture_geometry() == geometry and state.history == history, "Grant never executes geometry")
			check(state.assistance == Attempt.HELP_ASSISTED and state.gesture.total_used == i + 1, "Count once and mark assisted")
			check(state.gesture_status().state == "replay", "Replay has priority over next channel and cap")
			var writes: int = state.gesture_write_count
			var probes: int = state.gesture_preflight_count
			var bytes := FileAccess.get_file_as_bytes(state._path)
			for click in 3:
				check(state.request_gesture().state == "replay", "Repeated click replays same grant")
				check(state.gesture_mark_presented(grant.get("request_id", "")), "Repeated first-frame guard is read-only")
			check(state.gesture_write_count == writes and state.gesture_preflight_count == probes and FileAccess.get_file_as_bytes(state._path) == bytes, "Unchanged replay has zero writes, charges and new-step probes")
			step(state, i)
		var next_offer := "share" if cap == 1 else "exhausted"
		check(state.gesture_status().state == next_offer, "P%02d share is independent of historical cap" % id)
		for i in range(cap, state.level.hintActions.size()):
			step(state, i)
		check(state.persisted_clear and state.first_clear_assistance == Attempt.HELP_ASSISTED, "Normal clear remains available")
		state.restart()
		check(state.gesture.total_used == cap and state.gesture.free_used == 1 and state.gesture_status().state == next_offer, "Restart does not refresh quota or old replay permit")
		check(with_channels(state._path, id).gesture.total_used == cap, "Cold reload retains cap")
		check(signature == state._signature(), "Ledger does not change puzzle signature")
		if id == 8:
			check(state.move(1, Vector3i(-1, -1, (state.poses[1].z + 1) % 4)), "An exhausted player can still change the board")
			var saved := FileAccess.get_file_as_bytes(state._path)
			state.force_timeout = true
			check(state.request_gesture().reason == "off_route" and state.gesture_status().state == "exhausted", "Exhausted lamp can explain a free way back after tapping")
			check(FileAccess.get_file_as_bytes(state._path) == saved, "Exhausted retreat changes no record")


func _every_prefix() -> void:
	var checked := 0
	for id in range(1, 31):
		for prefix in STEPS[id - 1]:
			var state = fresh(id, "prefix-%d-%d" % [id, prefix])
			for prior in prefix:
				step(state, prior)
			var before: Dictionary = state._gesture_geometry()
			var history: Array = state.history.duplicate(true)
			var remaining: int = STEPS[id - 1] - prefix
			var gate := 1
			var ready: Dictionary = state.gesture_preflight()
			check(ready.get("remaining") == remaining, "P%02d prefix %d reports real remaining actions" % [id, prefix])
			if remaining <= gate:
				check(not FileAccess.file_exists(state._path), "Ordinary actions never create a save")
				var refusal: Dictionary = state.request_gesture()
				check(refusal.get("reason") == "finish" and refusal.get("remaining") == remaining, "Every formal ending rejects new reveal")
				check(state.gesture.total_used == 0 and state.assistance == Attempt.HELP_INDEPENDENT and not FileAccess.file_exists(state._path), "Ending rejection preserves quota, assistance and bytes")
			else:
				check(ready.ok and ready.action == state.level.hintActions[prefix], "Every eligible prefix gives its real authored action")
				var grant := authorize(state, "free")
				check(state._gesture_geometry() == before and state.history == history, "Every action grant leaves actual play unchanged")
				var cold := with_channels(state._path, id)
				check(cold.history.is_empty() and cold._gesture_geometry() == with_channels("", id)._gesture_geometry() and cold.gesture.total_used == 1, "Every grant keeps the quota but discards the played prefix")
				check(state.request_gesture().get("request_id") == grant.get("request_id") and state.gesture.total_used == 1, "Live session retains its original authorization")
				var auth: Dictionary = state.gesture.authorization.duplicate(true)
				if auth.action.type == "turnCabin":
					var status: Dictionary = state.cabin_turn_status(int(auth.action.index))
					for group in status.groups:
						var expected_turns := 1 if group.index == int(auth.action.index) else 3
						check(group.turns == expected_turns and auth.after.turns[group.index] == posmod(auth.before.turns[group.index] + expected_turns, 4), "Geared authorization keeps driver clockwise and follower counterclockwise")
				elif auth.action.type == "holdCabin":
					var target := -1 if auth.before.held == int(auth.action.index) else int(auth.action.index)
					check(auth.after.held == target, "Lock authorization binds actual toggle or side switch")
				step(state, prefix)
				check(state.gesture.authorization.completed and state.gesture_status().state != "replay", "Executing exact authorized action completes replay")
				check(state.undo() and state.gesture_status().state == "replay", "Undo restores the same action permit")
				var writes: int = state.gesture_write_count
				var bytes := FileAccess.get_file_as_bytes(state._path)
				check(state.request_gesture().get("request_id") == grant.get("request_id") and state.gesture.total_used == 1, "Undo replays original ID without charge")
				check(state.gesture_write_count == writes and FileAccess.get_file_as_bytes(state._path) == bytes, "Replaying all action types is read-only")
			checked += 1
	check(checked == 155, "All 155 formal prefixes checked, including every protected ending")


func _all_level_migration() -> void:
	var common = fresh(1, "all-legacy")
	for id in range(1, 31):
		var state := with_channels(common._path, id)
		check(state.record_hint(3), "Prepare prior assisted record for P%02d" % id)
		var file := ConfigFile.new()
		file.load(common._path)
		var section := Attempt._section(id)
		var signature: String = file.get_value(section, "signature")
		file.erase_section_key(section, "gesture")
		if id % 2 == 0:
			file.erase_section_key(section, "help")
		file.save(common._path)
		var bytes := FileAccess.get_file_as_bytes(common._path)
		state = with_channels(common._path, id)
		check(state.assistance == (Attempt.HELP_ASSISTED if id % 2 else Attempt.HELP_UNKNOWN), "Migration preserves prior assisted or unknown attribution")
		check(state.gesture.total_used == 0 and FileAccess.get_file_as_bytes(common._path) == bytes, "Loading legacy board initializes quota without writing")
		var grant := authorize(state, "free")
		var stable_id := 4 if id == 3 else (3 if id == 4 else id)
		file.load(common._path)
		check(section == "p%02d" % stable_id and state.gesture.save_id == stable_id and grant.request_id.begins_with("packing-gesture:%d:" % stable_id), "P%02d quota follows stable save identity" % id)
		check(file.get_value(section, "signature") == signature, "Migration never changes old geometry signature")
	for id in range(1, 31):
		var restored := with_channels(common._path, id)
		check(restored.gesture.total_used == 1 and restored.gesture.free_used == 1 and restored.gesture.authorization.is_empty() and restored.gesture.pending.is_empty(), "All thirty ledgers coexist and reload without resetting one another")


func _formal_identity() -> void:
	for raw in JSON.parse_string(FileAccess.get_file_as_string("res://tests/packing_legacy_mechanics.json")).levels:
		var old = Support.from_level(raw)
		check(not old.gesture_enabled() and old.request_gesture().reason == "disabled", "Legacy mechanics fixture never gains commercial hints")
	var modified := with_channels("", 25)
	modified.level.hintActions[0].index = 0
	check(not modified.gesture_enabled(), "Reusing a formal display/save ID with a different witness is not formal provenance")
	check(with_channels("", 25).gesture_enabled(), "Editing one attempt cannot change the catalog or another attempt")


func _preflight_and_browse() -> void:
	var state = fresh(8, "browse")
	authorize(state, "free")
	step(state, 0)
	check(state.gesture_status().state == "share", "P08 next tier share")
	var probes: int = state.gesture_preflight_count
	# Rotate a pocket partner away from the authored prefix.
	check(state.move(1, Vector3i(-1, -1, (state.poses[1].z + 1) % 4)), "Legal off-prefix edit")
	for i in 4:
		check(state.gesture_status().state == "share", "Off-route browse exposes only entitlement")
	check(state.gesture_preflight_count == probes, "Editing and browsing perform zero route probes")
	var bytes := FileAccess.get_file_as_bytes(state._path)
	var used: int = state.gesture.total_used
	state.force_timeout = true
	check(state.request_gesture().reason == "off_route", "Off-route request is a free exit note")
	check(state.confirm_gesture("share").reason == "off_route", "Stale commercial confirm rechecks route")
	check(state.gesture.pending.is_empty() and state.gesture.total_used == used and FileAccess.get_file_as_bytes(state._path) == bytes, "Off-route blocks confirmation, request, charge and writes")
	state.force_timeout = false
	check(state.request_gesture().state == "confirm", "A verified off-prefix repair can unlock the commercial offer")
	check(state.undo(), "Undo returns to known route")
	check(state.request_gesture().state == "confirm", "Same lamp becomes actionable only on click")
	bytes = FileAccess.get_file_as_bytes(state._path)
	check(state.gesture.pending.is_empty() and FileAccess.get_file_as_bytes(state._path) == bytes, "Dismissing confirmation needs no model action or channel")
	step(state, 1)
	step(state, 2)
	check(state.request_gesture().get("state") == "confirm", "Two remaining steps still allow sharing")
	step(state, 3)
	check(state.gesture_status().state == "share" and state.request_gesture().reason == "finish", "Finish gate leaves share lamp unchanged")
	var short = fresh(3, "p03")
	step(short, 0)
	check(short.gesture_preflight().reason == "finish" and short.gesture.total_used == 0 and short.assistance == Attempt.HELP_INDEPENDENT, "P03 final placement remains independent")
	var finish: Dictionary = short.request_gesture()
	check(finish.reason == "finish" and finish.remaining == 1 and short.gesture_status().state == "free", "P03 final-step note retains the free lamp")
	check(short.gesture.total_used == 0 and short.assistance == Attempt.HELP_INDEPENDENT and not FileAccess.file_exists(short._path), "P03 final-step request never writes or charges")
	var replay = fresh(2, "unrelated")
	authorize(replay, "free")
	check(replay.move(0, Vector3i(-1, -1, (replay.poses[0].z + 1) % 4)), "Unrelated legal geometry edit")
	check(replay.gesture_status().state == "replay", "Unrelated edit retains replay lamp without solving")


func _pending_and_recovery() -> void:
	var state = fresh(8, "pending")
	authorize(state, "free")
	step(state, 0)
	var order: Dictionary = state.confirm_gesture("share")
	var id: String = order.get("request_id", "")
	var serial: int = state.gesture.serial
	check(state.confirm_gesture("share").request_id == id and state.gesture.serial == serial, "Double confirm retains original ID")
	check(state.resolve_gesture_request(id, "video_complete").reason == "evidence", "Wrong channel evidence earns nothing")
	var output: Array = []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--log-file", root_path + "-cold.log", "--script", "res://tests/packing_gesture_quota_test.gd", "--", "--cold", state._path, "8"], output, true)
	check(code == 0, "Independent cold process resumes original waiting request: %s" % output)
	state = with_channels(state._path, 8)
	check(state.history.is_empty() and state.gesture.pending.counted, "Interrupted claim retains credit without geometry")
	check(state.request_gesture().state == "replay" and state.gesture.pending.id == id, "Free replay cannot steal a counted share grant")
	step(state, 0)
	check(state.claim_gesture().request_id == id, "Cold claim rebinds the original credit")
	check(state.gesture_mark_presented(id), "Cold claimed grant can begin its first frame")
	check(state.gesture.total_used == 2 and state.resolve_gesture_request(id, "share_return").reason == "old_request", "Late duplicate cannot reissue spent entitlement")
	step(state, 1)
	check(state.gesture_status().state == "share", "Old credit does not use this entry’s share")
	state.share_hints_enabled = false
	order = state.confirm_gesture("video")
	id = order.get("request_id", "")
	state.resolve_gesture_request(id, "incomplete")
	check(state.gesture_status().state == "video" and state.gesture.total_used == 2, "Incomplete video charges zero")
	order = state.confirm_gesture("video")
	id = order.get("request_id", "")
	state.resolve_gesture_request(id, "video_complete")
	var earned: Dictionary = state.gesture.duplicate(true)
	check(state.resolve_gesture_request(id, "video_complete").phase == "earned" and state.gesture == earned, "Earned callback is idempotent")
	step(state, 2)
	step(state, 3)
	check(state.claim_gesture().reason == "finish" and state.gesture.pending.id == id, "Earned credit survives reaching ending")
	state.restart()
	for i in 2:
		check(state.claim_gesture().state == "replay" and state.gesture.pending.id == id and state.gesture.total_used == 2, "Seen prefix preserves video credit")
		step(state, i)
	check(state.gesture_status().state == "pending" and state.claim_gesture().state == "authorized" and state.gesture.total_used == 3, "Restart can claim earned credit without fresh channel or quota")
	check(state.gesture_mark_presented(id), "Rebound request keeps original ID")

	var before_frame = fresh(1, "before-frame")
	var grant: Dictionary = before_frame.request_gesture()
	check(grant.state == "authorized", "Persist before first frame")
	before_frame = with_channels(before_frame._path, 1)
	before_frame.restart()
	check(before_frame.gesture_status().state == "pending", "Unshown committed grant survives restart as original credit")
	check(before_frame.claim_gesture().request_id == grant.request_id and before_frame.gesture.total_used == 1, "Rebind unshown grant with no second charge")
	DirAccess.remove_absolute(root_path + "-cold.log")


func _refusal_and_ownership() -> void:
	var state = fresh(8, "refusal")
	DirAccess.make_dir_absolute(state._path + ".tmp")
	check(state.request_gesture().reason == "save_failed" and state.gesture.total_used == 0 and state.assistance == Attempt.HELP_INDEPENDENT, "Refused free grant is neither shown nor attributed")
	DirAccess.remove_absolute(state._path + ".tmp")
	authorize(state, "free")
	step(state, 0)
	DirAccess.make_dir_absolute(state._path + ".tmp")
	check(state.request_gesture().reason == "save_failed" and state.gesture.pending.is_empty(), "Refused storage does not show commercial confirmation")
	check(state.confirm_gesture("share").reason == "save_failed" and state.gesture.pending.is_empty(), "Refused request never starts channel")
	DirAccess.remove_absolute(state._path + ".tmp")
	var order: Dictionary = state.confirm_gesture("share")
	DirAccess.make_dir_absolute(state._path + ".tmp")
	check(state.resolve_gesture_request(order.request_id, "share_return").phase == "earned", "Failed callback persistence retains in-memory entitlement")
	check(state.claim_gesture().reason == "save_failed" and state.gesture.total_used == 1 and state.gesture.pending.phase == "earned", "Failed grant keeps original earned request")
	var cold := with_channels(state._path, 8)
	check(cold.gesture_status().phase == "waiting" and cold.gesture.pending.id == order.request_id, "Disk retains original waiting ID after refused callback")
	DirAccess.remove_absolute(state._path + ".tmp")
	check(state.claim_gesture().state == "authorized" and state.gesture.total_used == 2, "Retry delivers original request once")
	var stale := with_channels(state._path, 8)
	state.restart()
	check(state.record_hint(3), "Commit a later durable fact")
	var bytes := FileAccess.get_file_as_bytes(state._path)
	check(stale.request_gesture().reason == "ownership" and not stale.gesture_mark_presented(order.request_id), "Stale instance cannot replay or present")
	check(FileAccess.get_file_as_bytes(state._path) == bytes, "Stale attempt preserves newer bytes")
	check(with_channels("", 1).request_gesture().reason == "ownership", "Memory-only instance cannot sell durable eligibility")


func _legacy_and_corruption() -> void:
	var state = fresh(1, "legacy")
	state.record_hint(1)
	var file := ConfigFile.new()
	file.load(state._path)
	file.erase_section_key("p01", "help")
	file.erase_section_key("p01", "gesture")
	file.save(state._path)
	state = with_channels(state._path, 1)
	check(state.assistance == Attempt.HELP_UNKNOWN and state.gesture.total_used == 0, "Legacy migration preserves unknown attribution")
	check(state.request_gesture().state == "authorized", "First grant persists migration")
	check(with_channels(state._path, 1).gesture.total_used == 1, "Migrated quota cannot initialize twice")
	file.load(state._path)
	var corrupt: Dictionary = file.get_value("p01", "gesture")
	corrupt.total_used = -1
	file.set_value("p01", "gesture", corrupt)
	file.save(state._path)
	var bytes := FileAccess.get_file_as_bytes(state._path)
	check(with_channels(state._path, 1).request_gesture().reason == "ownership", "Corrupt quota refuses revealing")
	var neighbor := with_channels(state._path, 2)
	neighbor.restart()
	check(not neighbor.save_ok and FileAccess.get_file_as_bytes(state._path) == bytes, "Neighbor cannot erase corrupt quota")
	# Reject malformed records before interpretation, preserving every raw byte.
	for damage in ["steps", "action", "before", "after", "pending", "credit"]:
		var subject = fresh(8, "corrupt-" + damage)
		authorize(subject, "free")
		if damage == "pending":
			step(subject, 0)
			subject.confirm_gesture("share")
		file.load(subject._path)
		var ledger: Dictionary = file.get_value(Attempt._section(8), "gesture")
		check(ledger.version == 3 and ledger.authorization.is_empty() and not ledger.pending.has("before"), "New hint saves contain no demonstration board")
		if damage in ["action", "before", "after", "pending"]:
			# Keep testing malformed pre-upgrade ledgers with live geometry.
			ledger = subject.gesture.duplicate(true)
			ledger.version = 1
		match damage:
			"credit": ledger.pending = {"id": "packing-gesture:8:1:x", "phase": "waiting", "channel": "free", "counted": true}
			"steps": ledger.steps = 9
			"action": ledger.authorization.action.type = 3
			"before": ledger.authorization.before = {"poses": [], "turns": [], "held": -1}
			"after": ledger.authorization.after.poses = ledger.authorization.before.poses
			"pending": ledger.pending.before.poses = "broken"
		file.set_value(Attempt._section(8), "gesture", ledger)
		file.save(subject._path)
		bytes = FileAccess.get_file_as_bytes(subject._path)
		check(with_channels(subject._path, 8).request_gesture().reason == "ownership", "Malformed ledger is blocked: " + damage)
		var blocked_neighbor := with_channels(subject._path, 2)
		blocked_neighbor.restart()
		check(not blocked_neighbor.save_ok and FileAccess.get_file_as_bytes(subject._path) == bytes, "Malformed ledger protects neighboring write: " + damage)
	var common = fresh(1, "shared-path")
	authorize(common, "free")
	var other := with_channels(common._path, 2)
	authorize(other, "free")
	check(with_channels(common._path, 1).gesture.total_used == 1 and with_channels(common._path, 2).gesture.total_used == 1, "Shared file keeps distinct stable level quotas")
	var untouched := with_channels(common._path, 3)
	step(untouched, 0)
	check(untouched.record_hint(1), "Commit stable P03 identity at the hint boundary")
	file.load(common._path)
	check(file.has_section_key(Attempt._section(3), "gesture") and file.get_value(Attempt._section(3), "gesture").save_id == 4, "Newly enabled P03 persists under original save identity p04")


func _uncertain_and_unshown() -> void:
	var state = fresh(8, "uncertain")
	authorize(state, "free")
	step(state, 0)
	var order: Dictionary = state.confirm_gesture("share")
	state.resolve_gesture_request(order.request_id, "uncertain")
	check(state.gesture.compensations == 1 and state.gesture.pending.phase == "earned", "First uncertain callback grants a single original-order compensation")
	check(state.resolve_gesture_request(order.request_id, "uncertain").phase == "earned" and state.gesture.compensations == 1, "Same uncertain callback cannot compensate twice")
	var grant: Dictionary = state.claim_gesture()
	state.gesture_mark_presented(grant.request_id)
	step(state, 1)
	check(state.gesture_status().state == "video", "This visit's compensated share cannot be used again")
	order = state.confirm_gesture("video")
	state.resolve_gesture_request(order.request_id, "uncertain")
	check(state.gesture.commercial_paused and state.gesture.pending.phase == "waiting" and state.gesture.total_used == 2, "Second unknown outcome pauses commercial requests and retains order")
	state = with_channels(state._path, 8)
	check(state.gesture.commercial_paused and state.request_gesture().request_id == order.request_id, "Paused recovery cannot create another commercial order")
	state.resolve_gesture_request(order.request_id, "video_complete")
	step(state, 0)
	step(state, 1)
	check(state.claim_gesture().state == "authorized" and state.gesture.total_used == 3, "Actual receipt still settles paused original order")

	state = fresh(8, "unshown-edit")
	grant = state.request_gesture()
	step(state, 0)
	check(state.gesture_status().state == "pending" and state.gesture.pending.counted, "Player completing unshown action preserves paid credit")
	var replacement: Dictionary = state.claim_gesture()
	check(replacement.state == "authorized" and replacement.request_id == grant.request_id and replacement.action.type == "turnCabin" and state.gesture.total_used == 1, "New action uses same counted credit after first-frame interruption")
	state.gesture_mark_presented(replacement.request_id)
	var calls: Array = []
	var writes: int = state.gesture_write_count
	var probes: int = state.gesture_preflight_count
	check(state.request_gesture(func(action): calls.append(action); return true).state == "replay", "Callable layout gate receives original action")
	check(calls.size() == 1 and calls[0] == replacement.action and state.gesture_write_count == writes and state.gesture_preflight_count == probes, "Replay gate preserves zero-write zero-new-preflight contract")
	var blocked = fresh(1, "layout")
	check(blocked.request_gesture(func(_action): return false).reason == "layout" and blocked.gesture.total_used == 0 and not FileAccess.file_exists(blocked._path), "Failed layout gate cannot authorize or write")

	state = fresh(2, "undo-replay")
	grant = authorize(state, "free")
	step(state, 0)
	check(state.gesture_status().state == "share" and state.undo(), "Undo free demonstrated rotation")
	check(state.gesture_status().state == "replay" and state.request_gesture().request_id == grant.request_id and state.gesture.total_used == 1, "Undo replays the exact old step without selling it again")


func _entry_shares() -> void:
	var a = fresh(9, "entry")
	a.video_hints_enabled = false
	var grants := [authorize(a, "free")]
	var ids := {}
	for visit in 4:
		for known in grants:
			var prior: int = a.gesture.total_used
			var replay: Dictionary = a.request_gesture()
			check(replay.get("request_id") == known.request_id and a.gesture.total_used == prior,
				"Revisit existing grants without spending the current entry's share")
			check(a._apply_hint_action(known.action), "Play the known step manually")
		var order: Dictionary = a.confirm_gesture("share")
		if order.get("state") != "waiting":
			check(false, "Visit %d may share once despite historical charges: %s" % [visit, order])
			return
		var id: String = order.request_id
		check(not ids.has(id) and a.confirm_gesture("share").request_id == id, "One unique request per visit even on repeated taps")
		ids[id] = true
		var waiting = with_channels(a._path, 9)
		check(waiting.save_ok and waiting.gesture.pending.get("id") == id, "An uncharged order survives above the old cap")
		check(a.resolve_gesture_request(id, "share_return").phase == "earned", "One receipt banks an order")
		if visit == 1:
			a.restart()
			for known in grants:
				check(a._apply_hint_action(known.action), "Reach the prior claim position after restart")
		var grant: Dictionary = a.claim_gesture()
		check(grant.get("state") == "authorized" and grant.get("request_id") == id, "Spend exactly the banked order")
		if not grant.has("action"):
			return
		check(a.gesture_mark_presented(id) and a._apply_hint_action(grant.action), "Present before the player takes the next action")
		grants.append(grant)
		check(a.gesture_status().state == "exhausted" and a.gesture.share_used == visit + 1 and a.gesture.free_used == 1,
			"One share only during this entry and one free hint for the entire level")
		a.restart()
		check(a.gesture_status().state == "exhausted" and a.confirm_gesture("share").get("reason") == "channel",
			"Restart and replay cannot reopen a share")
		if visit == 0:
			a.discard_session()
		else:
			a = with_channels(a._path, 9)
			a.share_hints_enabled = true
			a.video_hints_enabled = false
		check(a.save_ok and a.gesture_status().state == "share" and a.gesture_status().free_remaining == 0,
			"Leaving and returning unlocks one new share with no free refill")
	var file := ConfigFile.new()
	file.load(a._path)
	var ledger: Dictionary = file.get_value(Attempt._section(9), "gesture")
	check(ledger.version == 3 and ledger.total_used == 5 and ledger.grants.size() == 5, "All five receipts survive the old three-step cap")
	for damage in ["legacy", "serial", "channel", "duplicate"]:
		var bad := ledger.duplicate(true)
		match damage:
			"legacy": bad.version = 2
			"serial": bad.serial -= 1
			"channel":
				for grant in bad.grants.values():
					grant.channel = "free"
			"duplicate": bad.pending = {"id": grants.back().request_id, "phase": "earned", "channel": "share", "counted": true}
		file.set_value(Attempt._section(9), "gesture", bad)
		file.save(a._path)
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var broken = with_channels(a._path, 9)
		check(not broken.save_ok and broken.request_gesture().get("reason") == "ownership"
			and FileAccess.get_file_as_bytes(a._path) == bytes, "Preserve invalid ledger bytes: " + damage)


func _legacy_short_ending() -> void:
	var a = fresh(1, "legacy-ending")
	var first := authorize(a, "free")
	var file := ConfigFile.new()
	file.load(a._path)
	var ledger: Dictionary = file.get_value(Attempt._section(1), "gesture")
	ledger.version = 2
	check(ledger.total_used == ledger.limit and file.save(a._path) == OK, "Seed a valid exhausted v2 ledger")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	a = with_channels(a._path, 1)
	a.share_hints_enabled = true
	check(a.save_ok and a.gesture_status().free_remaining == 0 and a._apply_hint_action(first.action)
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Read v2 without rewriting or refilling the free hint")
	var ready: Dictionary = a.gesture_preflight()
	check(ready.ok and ready.remaining == 2, "Penultimate step is eligible even on a short route")
	var share := authorize(a, "share")
	check(share.get("action") == ready.action and a.gesture.share_used == 1 and a.gesture.total_used == 2,
		"Share authorizes the penultimate step beyond the v2 cap")
	a = with_channels(a._path, 1)
	a.share_hints_enabled = true
	check(a.save_ok and a._apply_hint_action(first.action) and a._apply_hint_action(ready.action), "Reopen the new ledger and play to the last step")
	bytes = FileAccess.get_file_as_bytes(a._path)
	check(a.confirm_gesture("share").get("reason") == "finish" and a.gesture.pending.is_empty()
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Last step never launches a new share or writes an order")
