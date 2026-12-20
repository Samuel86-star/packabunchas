extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var failures: Array[String] = []
var root_path := "/tmp/signal-gesture-quota-%d" % OS.get_process_id()
var paths: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func fresh(id: int, label: String):
	var path := "%s-%s-s%02d.cfg" % [root_path, label, id]
	paths.append(path)
	DirAccess.remove_absolute(path)
	var a = Attempt.open(path.left(path.length() - 8), id)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	return a


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(root_path)
	var probe = Attempt.open("", 1)
	for method in ["request_gesture", "confirm_gesture", "resolve_gesture_request", "claim_gesture", "gesture_status", "gesture_mark_presented"]:
		check(probe.has_method(method), "Attempt exposes " + method)
	if not failures.is_empty():
		_finish()
		return
	_ladders()
	_entry_shares()
	_legacy_short_ending()
	_replay_is_read_only()
	_session_credits()
	_known_without_order()
	_legacy_known_steps()
	_preview_rebind()
	_unconfirmed_credit()
	_legacy_authorization()
	_partial_rotation_replay()
	_opening_pairs()
	_refusal_retry_and_ownership()
	_legacy_and_corruption()
	_finish()


func _finish() -> void:
	for path in paths:
		DirAccess.remove_absolute(path)
		DirAccess.remove_absolute(path + ".tmp")
	DirAccess.remove_absolute(root_path)
	if failures.is_empty():
		print("PASS: signal quota ladders, durable authorization, read-only replay, partial turns, refusal, migration and ownership")
	quit(0 if failures.is_empty() else 1)


func _authorize(a, channel: String) -> Dictionary:
	var result: Dictionary = a.request_gesture()
	if channel != "free":
		check(result.get("state") == "confirm" and result.get("channel") == channel, "Commercial preflight returns " + channel)
		result = a.confirm_gesture(channel)
		check(result.get("state") == "waiting", "Request persists before channel " + channel)
		var id := str(result.get("request_id", ""))
		a.resolve_gesture_request(id, "share_return" if channel == "share" else "video_complete", true)
		result = a.claim_gesture()
	check(result.get("state") == "authorized", "Authorize " + channel)
	if result.get("state") == "authorized":
		check(a.gesture_mark_presented(result.request_id), "Confirm first frame " + channel)
	return result


func _ladders() -> void:
	for id in range(1, 31):
		var a = fresh(id, "ladder")
		var total: int = a.merged_actions(a.level.hintActions).size()
		var cap := mini(3, total - 2) if total >= 4 else 1
		check(a.gesture.steps == total and a.gesture.limit == cap, "S%02d persisted quota formula" % id)
		var channels := ["free", "share", "video"]
		for index in cap:
			var geometry: Dictionary = a.state.duplicate(true)
			var history: Array = a.history.duplicate(true)
			var grant := _authorize(a, channels[index])
			check(a.state == geometry and a.history == history, "S%02d grant never edits play" % id)
			check(a.gesture.total_used == index + 1 and a.assistance == "assisted", "S%02d counts one assisted grant" % id)
			check(a.gesture_status().state == "replay", "S%02d replay takes priority" % id)
			check(a._apply_gesture_action(grant.get("action", {})), "S%02d player executes granted merged action" % id)
		check(a.gesture_status().state == ("share" if cap == 1 else "exhausted"), "S%02d share ignores the old cap" % id)
		var remaining_steps := 0
		while not a.inspect().ok and remaining_steps < 20:
			var continuation: Dictionary = a._gesture_solver().solve()
			check(not continuation.path.is_empty(), "S%02d retains a verified independent suffix" % id)
			if continuation.path.is_empty():
				break
			check(a._apply_gesture_action(continuation.path[0]), "S%02d finishes independently" % id)
			remaining_steps += 1
		check(remaining_steps < 20, "S%02d independent suffix stays bounded" % id)
		check(a.inspect().ok, "S%02d still has a legal ending" % id)
		check(a.restart() and a.gesture.total_used == cap, "S%02d restart retains quota" % id)
		var cold = Attempt.new(a._path, a.level)
		check(cold.gesture.total_used == cap and cold.gesture.free_used == 1, "S%02d cold quota" % id)
		if cap >= 2:
			check(cold.gesture.share_used == 1, "S%02d share slot" % id)
		if cap >= 3:
			check(cold.gesture.video_used == 1, "S%02d video slot" % id)


func _replay_is_read_only() -> void:
	var a = fresh(2, "replay")
	var grant := _authorize(a, "free")
	var writes: int = a.gesture_write_count
	var probes: int = a.gesture_preflight_count
	var bytes := FileAccess.get_file_as_bytes(a._path)
	for index in 3:
		var replay: Dictionary = a.request_gesture()
		check(replay.get("state") == "replay" and replay.request_id == grant.request_id, "Unchanged replay uses original request")
		check(a.gesture_mark_presented(grant.request_id), "Presented guard is idempotent")
	check(a.gesture_write_count == writes and a.gesture_preflight_count == probes, "Unchanged replay performs no write or new route probe")
	check(FileAccess.get_file_as_bytes(a._path) == bytes, "Unchanged replay preserves bytes")


func _partial_rotation_replay() -> void:
	var a = fresh(30, "partial-turns")
	var grant := _authorize(a, "free")
	check(grant.action.get("turns") == 3, "S30 initially authorizes three turns")
	for remaining in [2, 1]:
		check(a.act({"type": "rotate", "id": "G"}), "Player makes one real turn")
		var writes: int = a.gesture_write_count
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var replay: Dictionary = a.request_gesture()
		check(replay.get("state") == "replay" and replay.action.get("turns") == remaining, "Replay dynamically shows remaining turns")
		check(replay.action.get("target_turn") == 3 and replay.request_id == grant.request_id, "Replay retains target and request")
		check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes, "Partial replay is zero-write")
	check(a.act({"type": "rotate", "id": "G"}), "Player reaches target orientation")
	check(a.gesture_status().state == "share", "Target orientation completes the authorized step")


func _session_credits() -> void:
	var a = fresh(2, "session-credit")
	var first := _authorize(a, "free")
	check(a._apply_gesture_action(first.action) and a.act({"type": "pan", "dx": 4, "dy": -3}),
		"Claim fixture has a real play position and non-default camera")
	var order: Dictionary = a.confirm_gesture("share")
	var id: String = order.request_id
	var stored: Dictionary = a._disk_file.get_value(Attempt.SECTION, "attempt")
	var ledger: Dictionary = a._disk_file.get_value(Attempt.SECTION, "gesture")
	check(stored.state == a._initial() and stored.history.is_empty() and ledger.authorization.is_empty()
		and not ledger.pending.has("before") and ledger.pending.id == id,
		"Waiting requests preserve the order without a board or authorization geometry")
	var waiting = Attempt.new(a._path, a.level)
	check(waiting.save_ok and waiting.gesture_status().phase == "waiting" and waiting.state == waiting._initial()
		and waiting.history.is_empty(), "A pending share survives cold entry without the old play position")
	check(waiting.resolve_gesture_request(id, "share_return", true).phase == "earned",
		"The original receipt can still be earned")
	_revisit_first(waiting, first, id, 1)
	var claim: Dictionary = waiting.claim_gesture()
	check(claim.get("request_id") == id and waiting.gesture.total_used == 2 and claim.get("action", {}).get("type") == "place"
		and claim.action.id == "F" and waiting.gesture.pending.is_empty(), "Claim original share once for placing F")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var cold = Attempt.new(a._path, a.level)
	check(cold.gesture_status().phase == "earned" and cold.gesture_status().request_id == id
		and cold.gesture.pending.counted and cold.assisted, "Interrupted first frame restores a paid credit, not a replay")
	check(cold.claim_gesture(false).get("reason") == "layout" and FileAccess.get_file_as_bytes(a._path) == bytes,
		"An unavailable layout cannot retire the credit")
	_revisit_first(cold, first, id, 2)
	var retry: Dictionary = cold.claim_gesture()
	check(retry.get("request_id") == id and retry.get("action") == claim.get("action") and cold.gesture.total_used == 2
		and cold.gesture_mark_presented(id), "Rechecking a paid credit never charges twice")
	var shown = Attempt.new(a._path, a.level)
	check(shown.gesture.total_used == 2 and shown.gesture.share_used == 1 and shown.gesture.pending.is_empty()
		and shown.gesture.authorization.is_empty(), "No live authorization survives a session")
	shown.video_hints_enabled = true
	var free: Dictionary = shown.request_gesture()
	check(free.get("request_id") == first.request_id and shown._apply_gesture_action(free.get("action", {})), "Revisit first step")
	var prior_share: Dictionary = shown.confirm_gesture("video")
	check(prior_share.get("request_id") == id and prior_share.get("action") == claim.get("action")
		and shown.gesture.total_used == 2 and shown.gesture.pending.is_empty(), "Previously presented share avoids launching video")


func _revisit_first(a, first: Dictionary, id: String, used: int) -> void:
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var step: Dictionary = a.request_gesture()
	check(step.get("request_id") == first.request_id and step.get("action") == first.action
		and first.action.type == "rotate" and first.action.id == "F" and a.gesture_status().total_used == used
		and a.gesture.pending.get("id") == id and a.gesture.pending.get("phase") == "earned"
		and a.gesture.authorization.get("presented") == true and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Revisiting rotation F never spends or retires a different order")
	check(a._apply_gesture_action(step.get("action", {})), "The player performs the already known rotation")


func _known_without_order() -> void:
	var a = fresh(2, "known-no-order")
	var first := _authorize(a, "free")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	for direct in [false, true]:
		var cold = Attempt.new(a._path, a.level)
		cold.share_hints_enabled = true
		var revisit: Dictionary = cold.confirm_gesture("share") if direct else cold.request_gesture()
		check(revisit.get("action") == first.action and revisit.get("request_id") == first.request_id
			and cold.gesture.pending.is_empty() and cold.gesture.total_used == 1 and cold.gesture.authorization.get("presented") == true
			and FileAccess.get_file_as_bytes(a._path) == bytes, "Reopen known rotation without a second share or new order")
	var ledger: Dictionary = a._disk_file.get_value(Attempt.SECTION, "gesture")
	ledger.grants[ledger.grants.keys()[0]].channel = "video"
	a._disk_file.set_value(Attempt.SECTION, "gesture", ledger)
	a._disk_file.save(a._path)
	bytes = FileAccess.get_file_as_bytes(a._path)
	var invalid = Attempt.new(a._path, a.level)
	check(not invalid.save_ok and not invalid.mark_assisted() and FileAccess.get_file_as_bytes(a._path) == bytes,
		"An uncharged video cannot be forged into an already presented grant")


func _legacy_known_steps() -> void:
	for version in [1, 2]:
		var a = fresh(2, "legacy-known-%d" % version)
		var first := _authorize(a, "free")
		check(a._apply_gesture_action(first.action), "Legacy S02 rotates F")
		var id: String = a.confirm_gesture("share").request_id
		check(a.resolve_gesture_request(id, "share_return", true).phase == "earned", "Legacy share is earned")
		var ledger: Dictionary = a._disk_file.get_value(Attempt.SECTION, "gesture")
		ledger.version = version
		if version == 1:
			ledger = a.gesture.duplicate(true)
			ledger.version = 1
			ledger.pending.before = a.state
			var record: Dictionary = a._disk_file.get_value(Attempt.SECTION, "attempt")
			record.state = a.state
			record.history = a.history
			a._disk_file.set_value(Attempt.SECTION, "attempt", record)
		ledger.erase("grants")
		a._disk_file.set_value(Attempt.SECTION, "gesture", ledger)
		a._disk_file.save(a._path)
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var cold = Attempt.new(a._path, a.level)
		var known: Dictionary = cold.request_gesture()
		check(cold.save_ok and cold.gesture.total_used == 1 and known.get("action") == first.action
			and (version == 2 or known.get("request_id") == first.request_id) and cold.gesture.pending.get("id") == id
			and FileAccess.get_file_as_bytes(a._path) == bytes, "v%d evidence protects the separate share credit" % version)
		check(cold._apply_gesture_action(first.action), "Player repeats the old free step")
		var claim: Dictionary = cold.request_gesture()
		check(claim.get("request_id") == id and claim.get("action", {}).get("type") == "place"
			and claim.action.id == "F" and cold.gesture.total_used == 2, "v%d spends the original credit on placing F" % version)


func _preview_rebind() -> void:
	var prior = ProjectSettings.get_setting("playtest/three_free_hints", false)
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	for mode in ["cold", "live", "old"]:
		var a = fresh(2, "preview-rebind-" + mode)
		var turn: Dictionary = a.gesture_preflight().action
		check(turn.type == "rotate" and turn.id == "F" and a._apply_gesture_action(turn), mode + " manually rotates F")
		var grant: Dictionary = a.request_gesture()
		check(grant.action.type == "place" and grant.action.id == "F" and not a.gesture.authorization.presented,
			mode + " interrupts the placement before the first frame")
		if mode == "live":
			check(a.undo(), "Undo the manual turn while the grant is still live")
		else:
			if mode == "old":
				var ledger: Dictionary = a._disk_file.get_value(Attempt.SECTION, "gesture")
				ledger.pending.erase("preview_key")
				a._disk_file.set_value(Attempt.SECTION, "gesture", ledger)
				a._disk_file.save(a._path)
			a = Attempt.new(a._path, a.level)
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var before: Dictionary = a.gesture.duplicate(true)
		DirAccess.make_dir_absolute(a._path + ".tmp")
		check(a.request_gesture().get("reason") == "save_failed" and a.gesture == before
			and FileAccess.get_file_as_bytes(a._path) == bytes, mode + " failed rebind restores the original charge")
		DirAccess.remove_absolute(a._path + ".tmp")
		var rotated: Dictionary = a.request_gesture()
		check(rotated.get("request_id") == grant.request_id and rotated.get("action") == turn
			and a.gesture_status().total_used == 1 and a.gesture_mark_presented(grant.request_id)
			and a._apply_gesture_action(turn), mode + " reuses the charged order for the opening rotation")
		var place: Dictionary = a.request_gesture()
		check(place.get("action") == grant.action and not str(place.get("request_id", "")).is_empty()
			and place.request_id != grant.request_id and a.gesture_status().total_used == 2,
			mode + " the unseen placement is a new second gesture")
		check(a.gesture_mark_presented(place.request_id) and a._apply_gesture_action(place.action), mode + " execute F placement")
		var third: Dictionary = a.request_gesture()
		check(third.action.type == "place" and third.action.id == "G" and a.gesture_mark_presented(third.request_id)
			and a._apply_gesture_action(third.action) and a.gesture_status().total_used == 3
			and a.request_gesture().get("reason") == "exhausted", mode + " permits placing G but blocks a fourth reveal")
		var cold = Attempt.new(a._path, a.level)
		check(cold.save_ok and cold.gesture_status().total_used == 3, mode + " the three-step cap survives another cold opening")
	var extra = fresh(2, "preview-extra")
	var first := _authorize(extra, "free")
	check(extra._apply_gesture_action(first.action) and extra._apply_gesture_action(extra.gesture_preflight().action),
		"Player handles F placement independently before requesting G")
	var second: Dictionary = extra.request_gesture()
	var resumed = Attempt.new(extra._path, extra.level)
	_revisit_first(resumed, first, second.request_id, 2)
	var replacement: Dictionary = resumed.request_gesture()
	check(second.action.id == "G" and replacement.action.id == "F" and replacement.request_id == second.request_id
		and resumed.gesture_status().total_used == 2 and resumed.gesture_mark_presented(second.request_id)
		and resumed._apply_gesture_action(replacement.action), "An extra slot stays charged when rebound past the known opening")
	var last: Dictionary = resumed.request_gesture()
	check(last.action == second.action and last.request_id != second.request_id and resumed.gesture_status().total_used == 3,
		"The never-shown G placement now costs the third slot")
	ProjectSettings.set_setting("playtest/three_free_hints", prior)


func _unconfirmed_credit() -> void:
	var a = fresh(2, "unconfirmed-credit")
	var first := _authorize(a, "free")
	check(a._apply_gesture_action(first.action), "Advance to sharing before a failed receipt write")
	var id: String = a.confirm_gesture("share").request_id
	var bytes := FileAccess.get_file_as_bytes(a._path)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var failed: Dictionary = a.resolve_gesture_request(id, "share_return")
	check(failed.get("reason") == "save_failed" and a.discard_session() and a.state == a._initial()
		and a.gesture_status().phase == "earned" and a.gesture_status().request_id == id
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Leaving keeps an in-memory earned order when no host receipt is available")
	DirAccess.remove_absolute(a._path + ".tmp")
	_revisit_first(a, first, id, 1)
	check(a.claim_gesture().get("request_id") == id and a.gesture.total_used == 2,
		"Retry claims the unconfirmed order once on the fresh opening")


func _legacy_authorization() -> void:
	var a = fresh(2, "legacy-auth")
	check(a.act(a._native_action(a.level.hintActions[0])), "Advance before the legacy hint")
	var grant: Dictionary = a.request_gesture()
	var file := ConfigFile.new()
	file.load(a._path)
	var saved: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	saved.state = a.state
	saved.history = a.history
	file.set_value(Attempt.SECTION, "attempt", saved)
	var ledger: Dictionary = a.gesture.duplicate(true)
	ledger.version = 1
	file.set_value(Attempt.SECTION, "gesture", ledger)
	file.save(a._path)
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var restored = Attempt.new(a._path, a.level)
	check(restored.save_ok and restored.state == restored._initial() and restored.history.is_empty()
		and restored.gesture_status().request_id == grant.request_id and restored.gesture_status().phase == "earned"
		and restored.gesture.pending.counted and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Validate an unshown v1 authorization and keep its paid order without resuming or rewriting")
	var claim: Dictionary = restored.claim_gesture()
	check(claim.get("request_id") == grant.request_id and claim.get("action") == restored.gesture_preflight().action
		and restored.gesture.total_used == 1, "A legacy grant gets the new opening step on its original charge")
	ledger.authorization.after.camera.x = "broken"
	file.set_value(Attempt.SECTION, "gesture", ledger)
	file.save(a._path)
	bytes = FileAccess.get_file_as_bytes(a._path)
	var damaged = Attempt.new(a._path, a.level)
	check(not damaged.save_ok and not damaged.mark_assisted() and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Invalid v1 authorization evidence remains protected even though its geometry would be discarded")


func _opening_pairs() -> void:
	for id in [6, 18, 23]:
		var a = fresh(id, "opening-pair")
		var ready: Dictionary = a.gesture_preflight()
		if not check_opening(ready, id):
			continue
		var expected_remaining := 9 if id == 23 else 10
		check(ready.get("remaining") == expected_remaining, "S%02d opening pair counts as one real remaining step" % id)
		var grant := _authorize(a, "free")
		check(grant.get("action", {}).get("type") == "opening_pair", "S%02d authorizes one opening pair" % id)
		check(a.gesture.total_used == 1, "S%02d opening pair charges only once" % id)
	var translated = fresh(23, "opening-translated")
	var grant := _authorize(translated, "free")
	if not check_opening(grant, 23):
		return
	check(grant.action.placements[0].id == "D" and grant.action.placements[0].turns == 1, "S23 first anchor includes its real rotation")
	check(grant.action.placements[1].id == "B" and grant.action.placements[1].turns == 1, "S23 second anchor includes its real rotation")
	check(translated.act({"type": "rotate", "id": "D"}), "Rotate first anchor")
	check(translated.act({"type": "place", "id": "D", "x": 37, "y": -19}), "Place first anchor at a free coordinate")
	var writes: int = translated.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(translated._path)
	var replay: Dictionary = translated.request_gesture()
	if not check_opening(replay, 23):
		return
	var second: Dictionary = replay.action.placements[1]
	check(second.x == 34 and second.y == -19, "Second anchor follows actual first-card translation")
	check(second.r == 1 and second.turns == 1, "Translated replay preserves required orientation")
	check(translated.gesture_write_count == writes and FileAccess.get_file_as_bytes(translated._path) == bytes, "Translated replay is zero-write")
	check(translated.act({"type": "rotate", "id": "B"}), "Rotate second anchor")
	check(translated.act({"type": "place", "id": "B", "x": 34, "y": -19}), "Complete legal pair away from the author origin")
	check(translated.gesture_status().state == "share", "Any legally joined pair completes the authorized step")


func check_opening(result: Dictionary, id: int) -> bool:
	var ok: bool = result.get("action", {}).get("type") == "opening_pair" and result.get("action", {}).get("placements", []).size() == 2
	check(ok, "S%02d exposes two opening placements" % id)
	return ok


func _refusal_retry_and_ownership() -> void:
	var a = fresh(2, "refusal")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var refused: Dictionary = a.request_gesture()
	check(refused.get("reason") == "save_failed" and refused.get("action", {}).is_empty(), "Refusal reveals no action")
	check(a.gesture.total_used == 0 and not a.assisted and a.assistance == "independent", "Refusal rolls back quota and assistance")
	DirAccess.remove_absolute(a._path + ".tmp")
	check(_authorize(a, "free").get("state") == "authorized", "Explicit retry succeeds")
	var stale = Attempt.new(a._path, a.level)
	check(a.act({"type": "pan", "dx": 1, "dy": 0}) and a.mark_assisted(), "Advance current instance with a confirmed write")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	check(stale.request_gesture().get("reason") == "ownership", "Stale instance cannot reveal or launch")
	check(FileAccess.get_file_as_bytes(a._path) == bytes, "Stale instance preserves newer bytes")


func _legacy_and_corruption() -> void:
	var a = fresh(3, "legacy")
	a.act({"type": "pan", "dx": 1, "dy": 0})
	check(a.mark_assisted(), "Seed the legacy assistance envelope")
	var file := ConfigFile.new()
	file.load(a._path)
	var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	record.assisted = true
	record.assistance = "assisted"
	record.free_hint_steps = [0, 1, 2]
	file.set_value(Attempt.SECTION, "attempt", record)
	file.erase_section_key(Attempt.SECTION, "gesture")
	file.erase_section_key(Attempt.SECTION, "attempt_id")
	file.save(a._path)
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var migrated = Attempt.new(a._path, a.level)
	check(migrated.assisted and migrated.assistance == "assisted", "Migration preserves historical assistance")
	check(migrated.gesture.total_used == 0 and FileAccess.get_file_as_bytes(a._path) == bytes, "Legacy load does not eagerly rewrite")
	var prior = ProjectSettings.get_setting("playtest/three_free_hints", false)
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	check(migrated.gesture_status().free_remaining == 0, "Legacy preview reveals migrate into the three-free allowance")
	ProjectSettings.set_setting("playtest/three_free_hints", prior)
	var corrupt = fresh(2, "corrupt")
	check(corrupt.mark_assisted(), "Seed the quota envelope before corrupting it")
	file.load(corrupt._path)
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
	ledger.total_used = -1
	file.set_value(Attempt.SECTION, "gesture", ledger)
	file.save(corrupt._path)
	bytes = FileAccess.get_file_as_bytes(corrupt._path)
	check(Attempt.new(corrupt._path, corrupt.level).request_gesture().get("reason") == "ownership", "Corrupt quota blocks reveal")
	check(FileAccess.get_file_as_bytes(corrupt._path) == bytes, "Corrupt quota preserves original bytes")


func _entry_shares() -> void:
	var a = fresh(2, "entry")
	a.video_hints_enabled = false
	var grants := [_authorize(a, "free")]
	var ids := {}
	for visit in 4:
		for known in grants:
			var prior: int = a.gesture.total_used
			var replay: Dictionary = a.request_gesture()
			check(replay.get("request_id") == known.request_id and a.gesture.total_used == prior,
				"Revisit existing grants without spending the current entry's share")
			check(a._apply_gesture_action(known.action), "Play the known step manually")
		var order: Dictionary = a.confirm_gesture("share")
		if order.get("state") != "waiting":
			check(false, "Visit %d may share once despite historical charges: %s" % [visit, order])
			return
		var id: String = order.request_id
		check(not ids.has(id) and a.confirm_gesture("share").request_id == id, "One unique request per visit even on repeated taps")
		ids[id] = true
		var waiting = Attempt.new(a._path, a.level)
		check(waiting.save_ok and waiting.gesture.pending.get("id") == id, "An uncharged order survives above the old cap")
		check(a.resolve_gesture_request(id, "share_return").phase == "earned", "One receipt banks an order")
		if visit == 1:
			a.restart()
			for known in grants:
				check(a._apply_gesture_action(known.action), "Reach the prior claim position after restart")
		var grant: Dictionary = a.claim_gesture()
		check(grant.get("state") == "authorized" and grant.get("request_id") == id, "Spend exactly the banked order")
		if not grant.has("action"):
			return
		check(a.gesture_mark_presented(id) and a._apply_gesture_action(grant.action), "Present before the player takes the next action")
		grants.append(grant)
		check(a.gesture_status().state == "exhausted" and a.gesture.share_used == visit + 1 and a.gesture.free_used == 1,
			"One share only during this entry and one free hint for the entire level")
		a.restart()
		check(a.gesture_status().state == "exhausted" and a.confirm_gesture("share").get("reason") == "channel",
			"Restart and replay cannot reopen a share")
		if visit == 0:
			a.discard_session()
		else:
			a = Attempt.new(a._path, a.level)
			a.share_hints_enabled = true
			a.video_hints_enabled = false
		check(a.save_ok and a.gesture_status().state == "share" and a.gesture_status().free_remaining == 0,
			"Leaving and returning unlocks one new share with no free refill")
	var file := ConfigFile.new()
	file.load(a._path)
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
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
		file.set_value(Attempt.SECTION, "gesture", bad)
		file.save(a._path)
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var broken = Attempt.new(a._path, a.level)
		check(not broken.save_ok and broken.request_gesture().get("reason") == "ownership"
			and FileAccess.get_file_as_bytes(a._path) == bytes, "Preserve invalid ledger bytes: " + damage)


func _legacy_short_ending() -> void:
	var a = fresh(1, "legacy-ending")
	var first := _authorize(a, "free")
	var file := ConfigFile.new()
	file.load(a._path)
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
	ledger.version = 2
	check(ledger.total_used == ledger.limit and file.save(a._path) == OK, "Seed a valid exhausted v2 ledger")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	a = Attempt.new(a._path, a.level)
	a.share_hints_enabled = true
	check(a.save_ok and a.gesture_status().free_remaining == 0 and a._apply_gesture_action(first.action)
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Read v2 without rewriting or refilling the free hint")
	var ready: Dictionary = a.gesture_preflight()
	check(ready.ok and ready.remaining == 2, "Penultimate step is eligible even on a short route")
	var share := _authorize(a, "share")
	check(share.get("action") == ready.action and a.gesture.share_used == 1 and a.gesture.total_used == 2,
		"Share authorizes the penultimate step beyond the v2 cap")
	a = Attempt.new(a._path, a.level)
	a.share_hints_enabled = true
	check(a.save_ok and a._apply_gesture_action(first.action) and a._apply_gesture_action(ready.action), "Reopen the new ledger and play to the last step")
	bytes = FileAccess.get_file_as_bytes(a._path)
	check(a.confirm_gesture("share").get("reason") == "finish" and a.gesture.pending.is_empty()
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Last step never launches a new share or writes an order")
