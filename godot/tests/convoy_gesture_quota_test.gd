extends SceneTree

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Solver := preload("res://scenes/starport-convoy/convoy_hint_solver.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
var failures: Array[String] = []
var fixture := "/tmp/convoy-gesture-quota-%d" % OS.get_process_id()


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var probe = Attempt.open("", 1)
	check(probe.has_method("gesture_preflight"), "Attempt exposes read-only gesture_preflight")
	if failures.is_empty():
		_quotas_and_atomic_actions()
	for method in ["gesture_status", "request_gesture", "confirm_gesture", "resolve_gesture_request", "claim_gesture", "gesture_mark_presented"]:
		check(probe.has_method(method), "Attempt exposes " + method)
	if failures.is_empty():
		_ladder_and_replay()
		_entry_shares()
		_legacy_two_free()
		_partial_and_c22()
		_invalid_rebind()
		_unseen_rebind()
		_playtest_rebind_cold()
		_session_ledger()
		_legacy_ledger()
		_damaged_formal_recovery()
		_disconnected_erase_replay()
		_finish_ready_and_refusal()
		_playtest_and_migration()
	_finish()


func fresh(number: int, label: String):
	var a = Attempt.open(fixture.path_join(label), number)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	return a


func authorize(a, channel: String) -> Dictionary:
	var result: Dictionary = a.request_gesture()
	if channel != "free":
		check(result.get("state") == "confirm" and result.get("channel") == channel, "Offer expected voluntary " + channel)
		result = a.confirm_gesture(channel)
		check(result.get("state") == "waiting", "Persist request before channel " + channel)
		var id := str(result.get("request_id", ""))
		a.resolve_gesture_request(id, "share_return" if channel == "share" else "video_complete")
		result = a.claim_gesture()
	check(result.get("state") == "authorized", "Authorize " + channel)
	if result.get("state") == "authorized":
		check(str(result.get("request_id", "")).begins_with("convoy-gesture:%d:" % a.level.id), "Stable convoy request prefix")
		check(a.gesture_mark_presented(str(result.request_id)), "Confirm durable first frame")
	return result


func perform(a, action: Dictionary) -> void:
	check(a.apply_stroke(action.get("cells", []), action.get("erase", false)).get("changed", false), "Player performs demonstrated action")


func _ladder_and_replay() -> void:
	var a = fresh(5, "ladder")
	var ids: Array[String] = []
	for index in 3:
		var channel: String = ["free", "share", "video"][index]
		var before: Dictionary = a.tracks.duplicate()
		var history: Array = a.history.duplicate(true)
		var grant := authorize(a, channel)
		check(a.tracks == before and a.history == history, "Authorization never edits real tracks")
		check(a.gesture.total_used == index + 1 and a.assisted and a.hint_seen == 3, "One charged assisted action")
		check(a.gesture_status().state == "replay", "Replay takes priority after grant")
		var writes: int = a.gesture_write_count
		var bytes := FileAccess.get_file_as_bytes(a._path)
		ids.append(str(grant.get("request_id", "")))
		for click in 3:
			var replay: Dictionary = a.request_gesture()
			check(replay.get("state") == "replay" and replay.get("request_id") == ids.back(), "Same-step replay")
			check(a.gesture_mark_presented(ids.back()), "First-frame guard is idempotent")
		check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes, "Presented replay has zero writes")
		perform(a, grant.get("action", {}))
	check(a.gesture_status().state == "exhausted" and a.gesture.free_used == 1 and a.gesture.share_used == 1 and a.gesture.video_used == 1, "C05 reaches end of the local simulator ladder")
	check(a.restart() and a.gesture.total_used == 3 and a.gesture_status().state != "replay", "Restart retains quota and retires old attempt replay")
	var again: Dictionary = a.request_gesture()
	check(again.get("state") == "authorized" and a.gesture.total_used == 3 and again.get("request_id") == ids[0], "Known opening is never sold twice after restart")
	var cold = fresh(5, "ladder")
	check(cold.gesture.total_used == 3 and cold.gesture.free_used == 1 and cold.gesture.pending.is_empty(),
		"Interrupting a known replay cannot turn an already-shown action into a new credit")
	check(fresh(6, "other-level").gesture.total_used == 0, "Other level has independent quota")


func _entry_shares() -> void:
	var a = fresh(44, "entries")
	a.video_hints_enabled = false
	var opening: Array = [authorize(a, "free").action]
	perform(a, opening[0])
	for index in 6:
		check(a.gesture_status().state == "share" and a.gesture_status().free_remaining == 0, "New visit offers one share")
		var order: Dictionary = a.confirm_gesture("share")
		check(order.state == "waiting" and a.confirm_gesture("share").state == "pending", "One order owns the visit")
		a.resolve_gesture_request(order.request_id, "share_return")
		if index == 1:
			var invalid: Dictionary = a.gesture.duplicate(true)
			check(a._valid_gesture(invalid), "Original pending order is well formed")
			for grant in invalid.grants.values():
				invalid.pending.id = grant.id
				check(not a._valid_gesture(invalid), "An uncharged order cannot reuse any grant ID")
			invalid = a.gesture.duplicate(true)
			invalid.share_used -= 1
			invalid.total_used -= 1
			check(not a._valid_gesture(invalid), "Share grants cannot exceed debits")
			invalid = a.gesture.duplicate(true)
			invalid.pending.counted = true
			check(not a._valid_gesture(invalid), "A counted order needs the matching action and grant")
		if index == 0:
			DirAccess.make_dir_absolute(a._path + ".tmp")
			check(a.claim_gesture().get("reason") == "save_failed" and a.gesture.pending.id == order.request_id
				and a.gesture.share_used == 0, "Failed authorization preserves the original earned order")
			DirAccess.remove_absolute(a._path + ".tmp")
		var step: Dictionary = a.request_gesture()
		check(step.request_id == order.request_id and a.gesture_mark_presented(step.request_id), "A durable claim uses the original order")
		perform(a, step.action)
		opening.append(step.action)
		check(a.gesture_status().state == "exhausted" and a.confirm_gesture("share").state == "blocked", "No second share in this entry")
		check(a.restart() and a.gesture_status().state == "exhausted" and a.undo() and a.gesture_status().state == "exhausted",
			"Restart and undo do not replenish share")
		a.discard_session()
		if index % 2 == 1:
			a = fresh(44, "entries")
			a.video_hints_enabled = false
		check(not a.recovered and a.gesture.free_used == 1 and a.gesture.share_used == index + 1
			and a.assisted and a.ever_assisted, "Warm and cold entries retain assistance and charges beyond the old cap")
		for action in opening:
			perform(a, action)
	var short = fresh(1, "share-two-left")
	var path := Solver.repair(short.level, short.tracks)
	var first: Dictionary = short._gesture_authorize(path.actions[0], "free")
	short.gesture_mark_presented(first.request_id)
	perform(short, first.action)
	check(short.gesture_preflight().remaining == 2 and short.request_gesture().get("channel") == "share",
		"C01 permits sharing with two repairs despite its old cap of one")
	perform(short, path.actions[1])
	check(short.confirm_gesture("share").get("reason") == "finish" and short.gesture.pending.is_empty(), "Last repair cannot launch share")


func _legacy_two_free() -> void:
	var a = fresh(5, "two-free")
	var first := authorize(a, "free")
	perform(a, first.action)
	var order: Dictionary = a.confirm_gesture("share")
	a.resolve_gesture_request(order.request_id, "share_return")
	var second: Dictionary = a.claim_gesture()
	var file := ConfigFile.new()
	var old: Dictionary = a._record()
	old.version = 2
	old.gesture.version = 2
	old.gesture.free_used = 2
	old.gesture.share_used = 0
	old.gesture.pending.channel = "free"
	old.gesture.grants[old.gesture.pending.key].channel = "free"
	file.set_value(Attempt.SECTION, "attempt", old)
	check(file.save(a._path) == OK, "Seed v2 with its unseen second free action")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var cold = fresh(5, "two-free")
	check(not cold.recovered and cold.gesture.free_used == 2 and cold.gesture_status().free_remaining == 0
		and cold.gesture.pending.counted and FileAccess.get_file_as_bytes(a._path) == bytes, "Both old free debits survive migration without eager writes")
	perform(cold, first.action)
	var step: Dictionary = cold.request_gesture()
	check(step.request_id == second.request_id and cold.gesture_mark_presented(step.request_id), "Old unpresented second step retains its identity")
	perform(cold, step.action)
	check(cold.gesture_status().state == "share" and cold.gesture.total_used == 2 and cold.assisted, "Old entitlement does not block the new share")
	old.gesture.share_used = 2
	old.gesture.total_used = 4
	old.gesture.serial = 4
	file.set_value(Attempt.SECTION, "attempt", old)
	file.save(a._path)
	bytes = FileAccess.get_file_as_bytes(a._path)
	DirAccess.remove_absolute(a._path + ".confirmed")
	var broken = fresh(5, "two-free")
	check(broken.recovered and broken.gesture_status().state == "exhausted" and broken.save()
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Impossible v2 share count is quarantined without overwriting the original")


func _partial_and_c22() -> void:
	var a = fresh(44, "partial")
	var grant := authorize(a, "free")
	check(grant.get("action", {}).get("cells", []).size() == 3, "C44 grants two connected edges")
	perform(a, {"cells": grant.action.cells.slice(0, 2), "erase": false})
	var writes: int = a.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var replay: Dictionary = a.request_gesture()
	check(replay.get("state") == "replay" and replay.get("action", {}).get("cells", []) == grant.action.cells.slice(1), "Partially completed draw replays only its remaining edge")
	check(replay.get("request_id") == grant.request_id and a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes, "Partial replay is free and zero-write")
	perform(a, replay.action)
	check(a.gesture_status().state == "share" and a.gesture_status().free_remaining == 0, "Completing both edges advances the lamp")

	var reverse = fresh(44, "partial-second-edge")
	var reverse_grant := authorize(reverse, "free")
	perform(reverse, {"cells": reverse_grant.action.cells.slice(1), "erase": false})
	var reverse_writes: int = reverse.gesture_write_count
	var reverse_replay: Dictionary = reverse.request_gesture()
	check(reverse_replay.get("state") == "replay" and reverse_replay.get("action", {}).get("cells", []) == reverse_grant.action.cells.slice(0, 2), "Completing the second edge first replays only the remaining first edge")
	check(reverse.gesture_write_count == reverse_writes and reverse_replay.get("request_id") == reverse_grant.request_id, "Reverse partial completion remains zero-write and uncharged")

	var neighbor = fresh(22, "c22-neighbor")
	var seeded: Dictionary = neighbor._gesture_authorize({"cells": [[0, 0]], "erase": true}, "free")
	check(seeded.get("state") == "authorized", "Seed verified C22 erase authorization")
	neighbor.gesture_mark_presented(seeded.request_id)
	perform(neighbor, {"cells": [[1, 0]], "erase": true})
	writes = neighbor.gesture_write_count
	bytes = FileAccess.get_file_as_bytes(neighbor._path)
	replay = neighbor.request_gesture()
	check(replay.get("state") == "replay" and replay.get("action", {}).get("cells") == [[0, 0]] and replay.get("request_id") == seeded.request_id, "C22 adjacent erase preserves still-valid original action")
	check(neighbor.gesture_write_count == writes and FileAccess.get_file_as_bytes(neighbor._path) == bytes, "C22 replay neither charges nor writes")
	perform(neighbor, replay.action)
	var tail := Solver.repair(neighbor.level, neighbor.tracks)
	check(tail.get("ok", false), "C22 original action retains a verified successful suffix")

	var cascade = fresh(22, "c22-cascade")
	perform(cascade, {"cells": [[0, 1]], "erase": true})
	seeded = cascade._gesture_authorize({"cells": [[0, 0]], "erase": true}, "free")
	check(seeded.get("state") == "authorized", "Seed second verified C22 erase")
	cascade.gesture_mark_presented(seeded.request_id)
	perform(cascade, {"cells": [[1, 0]], "erase": true})
	check(cascade.gesture_status().state != "replay", "C22 cascade-clearing the target completes its authorized action")


func _invalid_rebind() -> void:
	var a = fresh(44, "invalid-rebind")
	var grant := authorize(a, "free")
	check(a.apply_stroke([[2, 2], [1, 2]]).changed and a.apply_stroke([[2, 2], [2, 1]]).changed, "Player creates a legal divergence")
	var before := Model.apply_stroke(a.level, a.tracks, grant.action.cells, false)
	check(not before.ok, "The old authorized draw is now illegal")
	var writes: int = a.gesture_write_count
	var replay: Dictionary = a.request_gesture()
	check(replay.get("state") == "authorized" and replay.get("request_id") == grant.request_id and a.gesture.total_used == 1, "Invalid old action rebinds the same paid request")
	check(replay.get("channel") == grant.channel and a.gesture_write_count == writes + 1, "Rebind preserves channel and writes only the replacement")
	check(a.preview_stroke(replay.action.cells, replay.action.erase).get("changed", false), "Replacement is legal on the current board")
	check(a._gesture_known(grant.action).get("id") == grant.request_id, "Rebinding keeps the original presented grant")
	var unseen = fresh(44, "invalid-unseen")
	var first: Dictionary = unseen.request_gesture()
	perform(unseen, {"cells": [[2, 2], [1, 2]]})
	perform(unseen, {"cells": [[2, 2], [2, 1]]})
	var changed: Dictionary = unseen.request_gesture()
	check(changed.get("request_id") == first.request_id and unseen._gesture_known(first.action).is_empty()
		and unseen.gesture.grants.size() == 1, "A live rebind also retires an unseen original")


func _unseen_rebind() -> void:
	for playtest in [false, true]:
		ProjectSettings.set_setting("playtest/three_free_hints", playtest)
		var label := "unseen-rebind-%s" % playtest
		var a = fresh(5, label)
		var opening := {"cells": [[1, 0], [2, 0], [3, 0]], "erase": false}
		perform(a, opening)
		var original: Dictionary = a.request_gesture()
		check(original.get("state") == "authorized", "C05 charges step two before its first frame")
		var id: String = original.request_id
		var original_key: String = a._gesture_key(original.action)
		for index in 3:
			a = fresh(5, label)
			if index == 1:
				perform(a, opening)
			var prior: Dictionary = a._record()
			DirAccess.make_dir_absolute(a._path + ".tmp")
			check(a.request_gesture().get("reason") == "save_failed" and a._record() == prior,
				"A refused rebind leaves the prior grant and playtest debit together")
			DirAccess.remove_absolute(a._path + ".tmp")
			var replacement: Dictionary = a.request_gesture()
			var expected: Dictionary = original.action if index == 1 else opening
			var expected_key: String = a._gesture_key(expected)
			check(replacement.get("request_id") == id and replacement.get("action") == expected
				and a.gesture.grants.keys() == [expected_key] and a.gesture_status().total_used == 1,
				"A repeated pre-frame interruption moves the one grant to the current C05 step")
			if playtest:
				check(a.playtest_hint_reveals == [expected_key], "Playtest tracks the rebound key once")
		check(a.gesture_mark_presented(id) and not a.gesture.grants.has(original_key),
			"Presenting step one leaves no free replay of unseen step two")
		perform(a, opening)
		var second := authorize(a, "free" if playtest else "share")
		check(second.request_id != id and second.action == original.action and a.gesture_status().total_used == 2,
			"Step two requires its own debit when first shown")
		perform(a, second.action)
		if playtest:
			var third := authorize(a, "free")
			perform(a, third.action)
			check(a.playtest_hints_remaining() == 0 and a.request_gesture().get("reason") == "exhausted",
				"Playtest still caps at three distinct reveals")
		else:
			check(a.request_gesture().get("channel") == "video" and a.gesture.free_used == 1 and a.gesture.share_used == 1,
				"Formal C05 spends one share after a rebind")
	var mixed = fresh(5, "unseen-flag-switch")
	var shown := authorize(mixed, "free")
	perform(mixed, shown.action)
	var pending: Dictionary = mixed.request_gesture()
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	mixed = fresh(5, "unseen-flag-switch")
	var replay: Dictionary = mixed.request_gesture()
	check(replay.get("request_id") == shown.request_id and mixed.gesture.pending.get("id") == pending.request_id
		and mixed._valid_record(mixed._record()) and not fresh(5, "unseen-flag-switch").recovered,
		"A pending playtest order cannot duplicate an old debit when the build flag changes")


func _playtest_rebind_cold() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	for pending_form in [false, true]:
		var a = fresh(44, "playtest-rebind-%s" % pending_form)
		var grant := authorize(a, "free")
		check(a.apply_stroke([[2, 2], [1, 2]]).changed and a.apply_stroke([[2, 2], [2, 1]]).changed, "Playtest divergence setup")
		var replacement: Dictionary = a.request_gesture()
		check(replacement.get("state") == "authorized" and replacement.get("request_id") == grant.request_id, "Playtest rebind uses original request")
		if pending_form:
			check(a.restart() and a.gesture.pending.get("phase", "") == "earned", "Unshown replacement becomes an original-order pending credit")
		var cold = fresh(44, "playtest-rebind-%s" % pending_form)
		check(not cold.recovered and cold.save_ok and cold.playtest_hint_reveals.size() == 1, "Cold %s replacement remains a valid single-credit save" % ("pending" if pending_form else "authorization"))
		check(cold.gesture.authorization.is_empty() and cold.gesture.pending.get("id") == replacement.request_id
			and cold.gesture.pending.get("key") == cold._gesture_key(replacement.action) and cold.gesture.pending.get("counted"),
			"Cold entry retains the unpresented order and key without the old action or board")
		var claim: Dictionary = cold.claim_gesture()
		check(claim.get("request_id") == replacement.request_id and claim.get("action") == grant.action
			and cold.playtest_hint_reveals.size() == 1, "Claim rechecks the initial layout and keeps the original charge")
		check(cold._gesture_known(replacement.action).is_empty() and cold._gesture_known(grant.action).get("id") == grant.request_id
			and fresh(44, "playtest-rebind-%s" % pending_form).gesture.pending.is_empty(),
			"Returning to an already shown action keeps its replay and retires the unshown replacement")
	ProjectSettings.set_setting("playtest/three_free_hints", false)


func _session_ledger() -> void:
	var a = fresh(5, "session")
	var first := authorize(a, "free")
	perform(a, first.action)
	var order: Dictionary = a.confirm_gesture("share")
	a.resolve_gesture_request(order.request_id, "share_return")
	var second: Dictionary = a.request_gesture()
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var file := ConfigFile.new()
	check(file.load(a._path) == OK, "Read the authorization checkpoint directly")
	var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	check(record.tracks == a.level.initial and record.history.is_empty() and record.gesture.authorization.is_empty()
		and record.gesture.pending.get("id") == second.request_id and record.gesture.pending.get("counted")
		and not record.gesture.pending.has("before") and not record.gesture.pending.has("action"),
		"Authorization checkpoints contain no unfinished track, history or per-action layout")
	var forged := record.duplicate(true)
	forged.gesture.pending.key = "wrong"
	check(not a._valid_record(forged), "An invalid entitlement key cannot be claimed")
	a.discard_session()
	check(a.tracks == a.level.initial and a.history.is_empty() and not a.undo() and a.assisted and a.ever_assisted
		and a.gesture.pending.id == second.request_id and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Map exit retires an unseen authorization without saving or losing the original charge")
	var cold = fresh(5, "session")
	check(cold.gesture == a.gesture and cold.gesture.total_used == 2 and cold.assisted, "Cold and warm exits retain the same ledger")
	perform(cold, first.action)
	var claim: Dictionary = cold.request_gesture()
	check(claim.get("request_id") == second.request_id and cold.gesture.total_used == 2
		and cold.gesture_mark_presented(claim.request_id), "An unseen step is paid exactly once")
	var shown = fresh(5, "session")
	check(shown.gesture.pending.is_empty() and shown.gesture.authorization.is_empty()
		and shown.gesture.total_used == 2, "A presented action does not create a replacement order")
	check(shown.confirm_gesture("share").get("request_id") == first.request_id
		and shown.gesture.pending.is_empty(), "A known opening never starts a commercial order")


func _legacy_ledger() -> void:
	for phase: String in ["waiting", "earned", "unseen", "shown"]:
		var label := "legacy-order-" + phase
		var a = fresh(5, label)
		var first := authorize(a, "free")
		perform(a, first.action)
		var order: Dictionary = a.confirm_gesture("share")
		if phase != "waiting":
			a.resolve_gesture_request(order.request_id, "share_return")
		if phase in ["unseen", "shown"]:
			a.claim_gesture()
			if phase == "shown":
				a.gesture_mark_presented(order.request_id)
		var legacy: Dictionary = a._record()
		legacy.version = 1
		legacy.gesture = a.gesture.duplicate(true)
		legacy.gesture.version = 1
		legacy.tracks = a.tracks.duplicate()
		legacy.history = a.history.duplicate(true)
		legacy.attempt_id = a.attempt_id
		if not legacy.gesture.pending.is_empty():
			legacy.gesture.pending.erase("key")
			legacy.gesture.pending.action = a.gesture_preflight().action
			legacy.gesture.pending.before = a.tracks.duplicate()
		# Earlier clients kept the most recent grant live until the next authorization.
		var auth: Dictionary = legacy.gesture.authorization
		auth.before = a.tracks.duplicate() if phase in ["unseen", "shown"] else a.history.back().tracks.duplicate()
		check(a._valid_record(legacy), "Legacy order and action chain validate before migration: " + phase)
		var file := ConfigFile.new()
		file.set_value(Attempt.SECTION, "attempt", legacy)
		check(file.save(a._path) == OK, "Write isolated old-format order")
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var cold = fresh(5, label)
		check(not cold.recovered and cold.tracks == cold.level.initial and cold.history.is_empty()
			and not cold.undo() and cold.gesture.authorization.is_empty() and cold.assisted and cold.ever_assisted
			and cold.attempt_id != a.attempt_id and FileAccess.get_file_as_bytes(a._path) == bytes,
			"Old layouts validate but stay off the new board: " + phase)
		if phase == "shown":
			check(cold.gesture.pending.is_empty() and cold.gesture.total_used == 2, "Shown legacy grant remains spent")
			continue
		check(cold.gesture.pending.get("id") == order.request_id
			and cold.gesture.pending.get("phase") == ("waiting" if phase == "waiting" else "earned"),
			"Legacy waiting and earned credits retain their request identity: " + phase)
		if phase == "waiting":
			cold.resolve_gesture_request(order.request_id, "share_return")
		perform(cold, first.action)
		if phase == "unseen":
			perform(cold, auth.action)
		var claimed: Dictionary = cold.claim_gesture()
		check(claimed.get("request_id") == order.request_id and cold.gesture.total_used == 2 and cold.gesture.share_used == 1,
			"Legacy pending/replacement charge is applied exactly once: " + phase)
		if phase == "unseen":
			check(claimed.action != auth.action and cold._gesture_known(auth.action).is_empty()
				and cold.gesture.grants.size() == 2, "A migrated share order only owns the new unseen action")


func _damaged_formal_recovery() -> void:
	for stale_backup in [false, true]:
		var label := "damaged-formal-%s" % stale_backup
		var a = fresh(5, label)
		var grant := authorize(a, "free")
		var known_id: String = grant.request_id
		perform(a, grant.action)
		if stale_backup:
			DirAccess.make_dir_absolute(a._path + ".confirmed.tmp")
			grant = authorize(a, "share")
			DirAccess.remove_absolute(a._path + ".confirmed.tmp")
		else:
			DirAccess.remove_absolute(a._path + ".confirmed")
		var damaged := FileAccess.open(a._path, FileAccess.WRITE)
		damaged.store_string("preserve damaged formal original")
		damaged.close()
		var cold = fresh(5, label)
		check(cold.recovered and cold.gesture.get("commercial_paused", false), "Damaged main pauses new commercial requests")
		check(cold.gesture_status().free_remaining == 0, "Recovery cannot restore a smaller free allowance")
		if stale_backup:
			var known: Dictionary = cold.request_gesture()
			check(known.get("request_id") == known_id and cold.gesture.total_used == 1
				and cold.gesture_mark_presented(known_id), "Recovery only repeats the opening already proven by the backup")
			perform(cold, known.action)
		var before: Dictionary = cold._record()
		var result: Dictionary = cold.request_gesture()
		check(result.get("state") not in ["authorized", "confirm", "waiting"] and cold._record() == before, "Recovered formal ledger grants no replacement allowance")
		check(FileAccess.get_file_as_string(a._path) == "preserve damaged formal original", "Damaged formal source bytes remain untouched")
		check(cold.save(), "Recovered formal ledger remains writable on its recovery branch")
		var reread = fresh(5, label)
		check(reread.save_ok and reread._path == cold._path and reread.gesture.get("commercial_paused", false) and reread._valid_gesture(reread.gesture), "Saved recovery branch survives cold load without re-enabling commerce")


func _disconnected_erase_replay() -> void:
	var a = fresh(15, "disconnected-erase")
	var grant := authorize(a, "free")
	perform(a, {"cells": [[3, 4]], "erase": true})
	check(a.apply_stroke([[3, 4], [4, 4]]).changed, "Redraw creates two disconnected authorized targets")
	check(a.tracks.has("3,4") and a.tracks.has("3,3") and not a._gesture_edge_done(a.tracks, [3, 4], [3, 3]), "Current targets lack facing connection ports")
	var result: Dictionary = a.request_gesture()
	check(result.get("state") == "authorized" and result.get("request_id") == grant.request_id and a.gesture.total_used == 1, "Disconnected erase rebinds instead of teaching an invalid drag")
	check(not result.get("action", {}).get("erase", true) or result.get("action", {}).get("cells", []).size() == 1 or a._gesture_edge_done(a.tracks, result.action.cells[0], result.action.cells[1]), "Replacement erase is a tap or a genuinely connected drag")


func _finish_ready_and_refusal() -> void:
	var ending = fresh(1, "finish")
	var repair := Solver.repair(ending.level, ending.tracks)
	for index in 2:
		perform(ending, repair.actions[index])
	var before: Dictionary = ending._record()
	var blocked: Dictionary = ending.request_gesture()
	check(blocked.get("reason") == "finish" and blocked.get("remaining") == 1 and ending._record() == before, "Formal new reveal stops at R=1 with zero accounting")
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	check(ending.request_gesture().get("state") == "authorized", "Playtest may reveal its final atomic edit")
	ProjectSettings.set_setting("playtest/three_free_hints", false)

	var replay = fresh(1, "authorized-final")
	repair = Solver.repair(replay.level, replay.tracks)
	perform(replay, repair.actions[0])
	var grant: Dictionary = replay._gesture_authorize(repair.actions[1], "free")
	check(grant.get("state") == "authorized", "Authorize a step while R=2")
	replay.gesture_mark_presented(grant.request_id)
	perform(replay, repair.actions[2])
	before = replay._record()
	var last: Dictionary = replay.request_gesture()
	check(last.get("state") == "replay" and last.get("request_id") == grant.request_id and replay._record() == before, "Authorized final-step replay bypasses new-reveal finish gate")

	var ready = fresh(3, "ready")
	ready.tracks = ready.level.hintTracks.duplicate()
	before = ready._record()
	check(ready.request_gesture().get("reason") == "ready" and ready._record() == before, "Already-solved board invites trial without charging")

	var refused = fresh(5, "refusal")
	DirAccess.make_dir_absolute(refused._path + ".tmp")
	before = refused._record()
	var failure: Dictionary = refused.request_gesture()
	check(failure.get("reason") == "save_failed" and failure.get("action", {}).is_empty() and refused._record() == before, "Refused write reveals no action and rolls back all accounting")
	DirAccess.remove_absolute(refused._path + ".tmp")
	check(refused.request_gesture().get("state") == "authorized", "Explicit retry authorizes after storage recovers")

	var diverged = fresh(22, "diverged")
	var fallback: Dictionary = diverged.gesture_preflight()
	check(fallback.get("ok", false) and not fallback.get("action", {}).get("erase", true), "Large divergence first offers a legal no-erase draw")
	perform(diverged, fallback.action)
	before = diverged._record()
	var fused: Dictionary = diverged.request_gesture()
	check(fused.get("reason") == "diverged" and fused.get("action", {}).is_empty() and diverged._record() == before and diverged.gesture.pending.is_empty(), "No-draw large divergence is a free bulldozer fuse")

	var stale = fresh(3, "stale")
	check(stale.save(), "Ownership baseline")
	var current = fresh(3, "stale")
	perform(current, Solver.repair(current.level, current.tracks).actions[0])
	check(current.request_gesture().get("state") == "authorized", "Competing writer commits an entitlement")
	var bytes := FileAccess.get_file_as_bytes(current._path)
	check(stale.request_gesture().get("reason") == "ownership" and FileAccess.get_file_as_bytes(current._path) == bytes, "Stale instance preserves newer bytes")


func _playtest_and_migration() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var a = fresh(5, "playtest")
	check(a.gesture_status().free_remaining == 3, "Playtest starts with three")
	for index in 3:
		var grant := authorize(a, "free")
		perform(a, grant.action)
	check(a.playtest_hints_remaining() == 0 and a.gesture.total_used == 0 and a.playtest_hint_reveals.size() == 3, "Three playtest reveals use the legacy-compatible ledger")
	var before: Dictionary = a._record()
	check(a.request_gesture().get("reason") == "exhausted" and a._record() == before, "Fourth distinct playtest reveal is free-blocked")
	check(a.restart() and a.playtest_hints_remaining() == 0, "Playtest restart retains exhausted allowance")
	var known: Dictionary = a.request_gesture()
	check(known.get("state") == "authorized" and a.playtest_hint_reveals.size() == 3, "Known playtest action does not refresh allowance")
	var cold = fresh(5, "playtest")
	check(cold.playtest_hints_remaining() == 0, "Playtest allowance survives cold load")
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	check(cold.gesture_status().limit == 4 and cold.gesture.total_used == 0, "Flag-off preserves the formal quota independently")

	var legacy = fresh(3, "legacy-playtest")
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	check(legacy.hint(3).get("layer") == 3 and legacy.playtest_hint_reveals.size() == 1, "Create real old-format playtest evidence")
	var record: Dictionary = legacy._record()
	record.version = 1
	record.erase("gesture")
	record.erase("attempt_id")
	var file := ConfigFile.new()
	file.set_value(Attempt.SECTION, "attempt", record)
	check(file.save(legacy._path) == OK, "Write isolated legacy record")
	var bytes := FileAccess.get_file_as_bytes(legacy._path)
	var migrated = fresh(3, "legacy-playtest")
	check(migrated.playtest_hints_remaining() == 2 and migrated.assisted and FileAccess.get_file_as_bytes(migrated._path) == bytes, "Missing gesture fields migrate without rewriting or resetting old evidence")
	ProjectSettings.set_setting("playtest/three_free_hints", false)


func _quotas_and_atomic_actions() -> void:
	var totals: Array[int] = []
	var distribution := [0, 0, 0, 0, 0, 0]
	for number in range(1, 61):
		var a = Attempt.open("", number)
		var before: Dictionary = a._record()
		var ready: Dictionary = a.gesture_preflight()
		var total := int(ready.get("total", 0))
		var cap := mini(5, floori(total * 0.4))
		totals.append(total)
		distribution[cap] += 1
		check(a.gesture_status().free_remaining == 1, "C%02d opens with one lifetime free reveal" % number)
		check(2 * cap <= total - 1, "C%02d keeps a final atomic edit" % number)
		check(ready.get("ok", false) and ready.get("remaining") == total, "C%02d opens with its complete atomic repair" % number)
		check(a._record() == before, "C%02d preflight changes no play or accounting" % number)
		var action: Dictionary = ready.get("action", {})
		var expected_cells := 2 if action.get("erase", false) else 3
		check(action.get("cells", []).size() >= (1 if action.get("erase", false) else 2) and action.get("cells", []).size() <= expected_cells, "C%02d uses one/two-cell erase or one/two-edge draw" % number)
		if not action.is_empty():
			var change: Dictionary = a.preview_stroke(action.cells, action.get("erase", false))
			check(change.get("ok", false) and change.get("changed", false), "C%02d gesture is legal on the real model" % number)
	totals.sort()
	var sum := 0
	for total in totals:
		sum += total
	check(sum == 930, "All sixty levels contain T=930 atomic repairs")
	check(totals[0] == 3 and totals[-1] == 22 and (totals[29] + totals[30]) / 2 == 17, "T range is 3–22 with median 17")
	var late := totals.slice(30)
	check((late[14] + late[15]) / 2 == 20, "C31–C60 median T is 20")
	check(late.filter(func(total): return total >= 8).size() == 30 and late.filter(func(total): return total >= 10).size() == 30, "C31–C60 each have at least ten initial repairs")
	check(distribution.slice(1) == [1, 5, 3, 9, 42], "Legacy limit distribution is 1/5/3/9/42")
	for number in [15, 44]:
		var a = Attempt.open("", number)
		var action: Dictionary = {}
		for step in 4:
			action = a.gesture_preflight().get("action", {})
			if action.is_empty() or not action.get("erase", true):
				break
			check(a.apply_stroke(action.cells, true).get("changed", false), "C%02d reaches its first draw through required authored erasures" % number)
		check(not action.get("erase", true) and action.get("cells", []).size() == 3, "C%02d demonstrates a two-edge continuous draw" % number)


func _finish() -> void:
	if failures.is_empty():
		print("PASS: convoy T=930 quotas, two-edge partials, C22, rebind, finish, fuse, refusal, playtest and persistence")
	quit(0 if failures.is_empty() else 1)
