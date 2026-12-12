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
		_partial_and_c22()
		_invalid_rebind()
		_playtest_rebind_cold()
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
	for index in 4:
		var channel: String = ["free", "free", "share", "video"][index]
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
	check(a.gesture_status().state == "exhausted" and a.gesture.free_used == 2 and a.gesture.share_used == 1 and a.gesture.video_used == 1, "C05 reaches exact free/share/IAA cap")
	check(a.restart() and a.gesture.total_used == 4 and a.gesture_status().state != "replay", "Restart retains quota and retires old attempt replay")
	var again: Dictionary = a.request_gesture()
	check(again.get("state") == "authorized" and a.gesture.total_used == 4 and again.get("request_id") == ids[0], "Known opening is never sold twice after restart")
	var cold = fresh(5, "ladder")
	check(cold.gesture.total_used == 4 and cold.gesture.free_used == 2, "Cold load retains per-level ledger")
	check(fresh(6, "other-level").gesture.total_used == 0, "Other level has independent quota")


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
	check(a.gesture_status().state == "free" and a.gesture_status().free_remaining == 1, "Completing both edges advances the lamp")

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
		if pending_form:
			check(cold.gesture.pending.get("action", {}) == replacement.action, "Cold pending form retains replacement action")
		else:
			check(cold.gesture.authorization.get("action", {}) == replacement.action, "Cold authorization retains replacement action")
	ProjectSettings.set_setting("playtest/three_free_hints", false)


func _damaged_formal_recovery() -> void:
	for stale_backup in [false, true]:
		var label := "damaged-formal-%s" % stale_backup
		var a = fresh(5, label)
		var grant := authorize(a, "free")
		perform(a, grant.action)
		if stale_backup:
			DirAccess.make_dir_absolute(a._path + ".confirmed.tmp")
			grant = authorize(a, "free")
			DirAccess.remove_absolute(a._path + ".confirmed.tmp")
		else:
			DirAccess.remove_absolute(a._path + ".confirmed")
		var damaged := FileAccess.open(a._path, FileAccess.WRITE)
		damaged.store_string("preserve damaged formal original")
		damaged.close()
		var cold = fresh(5, label)
		check(cold.recovered and cold.gesture.get("commercial_paused", false), "Damaged main pauses new commercial requests")
		check(cold.gesture.free_used == mini(2, cold.gesture.limit), "Recovery cannot restore a smaller free allowance")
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
	var share_reachable := 0
	var video_reachable := 0
	for number in range(1, 61):
		var a = Attempt.open("", number)
		var before: Dictionary = a._record()
		var ready: Dictionary = a.gesture_preflight()
		var total := int(ready.get("total", 0))
		var cap := mini(5, floori(total * 0.4))
		totals.append(total)
		distribution[cap] += 1
		share_reachable += int(cap >= 3)
		video_reachable += int(cap >= 4)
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
	check(late.filter(func(total): return total >= 8).size() == 30 and late.filter(func(total): return total >= 10).size() == 30, "C31–C60 all reach share and IAA")
	check(distribution.slice(1) == [1, 5, 3, 9, 42], "N=1..5 distribution is 1/5/3/9/42")
	check(share_reachable == 54 and video_reachable == 51, "Share reaches 54 levels and IAA reaches 51")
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
