extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const SETTING := "playtest/three_free_hints"
var failures: Array[String] = []
var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
var fixture := "/tmp/chart-gesture-quota-%d" % OS.get_process_id()


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func make(id: String, path := ""):
	return Attempt.new(path, catalog[id], catalog[id].key)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var probe = make("J07")
	check(probe.has_method("gesture_preflight"), "Attempt exposes gesture_preflight")
	check(probe.has_method("gesture_status"), "Attempt exposes gesture_status")
	check(probe.get("gesture") is Dictionary, "Attempt exposes a gesture ledger")
	if not failures.is_empty():
		_finish()
		return
	_quotas()
	_entry_shares()
	_legacy_two_free()
	_preflight_is_read_only()
	_legacy_migration()
	_legacy_alias_dedup()
	for method in ["request_gesture", "confirm_gesture", "resolve_gesture_request", "claim_gesture", "gesture_mark_presented"]:
		check(probe.has_method(method), "Attempt exposes " + method)
	if not failures.is_empty():
		_finish()
		return
	_authorization_and_partial_replay()
	_prior_gesture_sessions()
	_unpresented_completion_banks_credit()
	_authorized_final_piece_replay()
	_new_final_piece_guard_and_playtest()
	_refusal_retry_and_persistence()
	_damaged_recovery()
	_finish()


func _finish() -> void:
	if failures.is_empty():
		print("PASS: chart T=328 quotas, read-only preflight and legacy migration")
	quit(0 if failures.is_empty() else 1)


func _quotas() -> void:
	var totals: Array[int] = []
	var distribution := [0, 0, 0, 0, 0, 0]
	for id in catalog:
		var a = make(id)
		var total: int = a.candidates().size()
		var expected := mini(5, floori(total * 0.4))
		totals.append(total)
		distribution[expected] += 1
		check(a.gesture.get("steps") == total and a.gesture.get("limit") == expected, id + " legacy ledger identity")
		check(a.gesture_status().get("free_remaining") == 1, id + " free allowance")
	totals.sort()
	var sum := 0
	for total in totals:
		sum += total
	check(sum == 328, "All thirty levels contain 328 non-preset pieces")
	check(totals[0] == 3 and totals[-1] == 20 and totals[15] == 11, "T range is 3–20 with median 11")
	check(distribution.slice(1) == [2, 3, 7, 9, 9], "Legacy limit distribution is 2/3/7/9/9")


func _entry_shares() -> void:
	var a = fresh("J21", "entries")
	a.video_hints_enabled = false
	place(a, authorize_free(a).action.id)
	for index in 6:
		check(a.gesture_status().state == "share" and a.gesture_status().free_remaining == 0, "Each entry can share after the lifetime free step")
		var order: Dictionary = a.confirm_gesture("share")
		check(order.state == "waiting" and a.confirm_gesture("share").state == "pending", "One order owns the entry")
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
				and a.gesture.share_used == 0, "Refused share claim retains the earned order")
			DirAccess.remove_absolute(a._path + ".tmp")
		var claim: Dictionary = a.request_gesture()
		check(claim.request_id == order.request_id and a.gesture_mark_presented(claim.request_id), "Claim the same order once")
		place(a, claim.action.id)
		check(a.gesture_status().state == "exhausted" and a.confirm_gesture("share").state == "blocked", "No second share on this visit")
		check(a.restart() and a.gesture_status().state == "exhausted" and a.undo() and a.gesture_status().state == "exhausted",
			"Restart and undo keep the visit spent")
		a.discard_session()
		if index % 2 == 1:
			a = make("J21", a._path)
			a.share_hints_enabled = true
		check(not a.recovered and a.gesture.free_used == 1 and a.gesture.share_used == index + 1
			and a.hint_reveal_count == index + 2 and a.assisted, "Warm and cold entries preserve distinct assisted reveals beyond the old limit")
	var short = fresh("J01", "two-left")
	place(short, authorize_free(short).action.id)
	place(short, short.candidates()[0])
	check(short.gesture_preflight().remaining == 2 and short.request_gesture().get("channel") == "share", "J01 permits share with two pieces left")
	place(short, short.candidates()[0])
	check(short.confirm_gesture("share").get("reason") == "finish" and short.gesture.pending.is_empty(), "Final-piece guard precedes share")


func _legacy_two_free() -> void:
	var a = fresh("J21", "two-free")
	place(a, authorize_free(a).action.id)
	var order: Dictionary = a.confirm_gesture("share")
	a.resolve_gesture_request(order.request_id, "share_return")
	var second: Dictionary = a.claim_gesture()
	var file := ConfigFile.new()
	file.load(a._path)
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
	# Recreate a released v2 checkpoint before the second free first frame.
	ledger.version = 2
	ledger.free_used = 2
	ledger.share_used = 0
	ledger.authorization.channel = "free"
	ledger.grants[a._gesture_key_for(second.action.id)].channel = "free"
	file.set_value(Attempt.SECTION, "gesture", ledger)
	check(file.save(a._path) == OK, "Write isolated old two-free checkpoint")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var cold = make("J21", a._path)
	cold.share_hints_enabled = true
	check(not cold.recovered and cold.gesture.free_used == 2 and cold.gesture_status().free_remaining == 0
		and cold.gesture.pending.counted and FileAccess.get_file_as_bytes(a._path) == bytes, "Migration never refunds or rewrites old free debits")
	var step: Dictionary = cold.request_gesture()
	check(step.request_id == second.request_id and cold.gesture_mark_presented(step.request_id), "The unseen second free step keeps its identity")
	place(cold, step.action.id)
	check(cold.gesture_status().state == "share" and cold.hint_reveal_count == 2 and cold.gesture.total_used == 2,
		"An old paid claim neither consumes this entry's share nor charges twice")
	ledger.share_used = 2
	ledger.total_used = 4
	ledger.serial = 4
	file.set_value(Attempt.SECTION, "gesture", ledger)
	file.save(a._path)
	bytes = FileAccess.get_file_as_bytes(a._path)
	var broken = make("J21", a._path)
	check(broken.recovered and broken.gesture_status().state == "exhausted" and broken.save()
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Impossible v2 share count fails closed and leaves original bytes untouched")


func _preflight_is_read_only() -> void:
	var a = make("J07")
	var target := "J07-r1c2"
	a.change_page(floori(a.candidates().find(target) / 3.0) + 1)
	a.select(target)
	var board_before: Dictionary = a._board()
	var gesture_before: Dictionary = a.gesture.duplicate(true)
	var keys_before: Array = a._revealed_keys.duplicate()
	var ready: Dictionary = a.gesture_preflight()
	check(ready.get("ok") and ready.action.get("id") == target and ready.action.get("turns") == 2,
		"Selected half-turn piece yields two turns and one landing in a single action")
	check(ready.action.get("row") == int(a.piece(target).row) and ready.action.get("col") == int(a.piece(target).col),
		"Preflight addresses the unique authored slot")
	check(ready.get("remaining") == a.candidates().size() and ready.get("total") == a.gesture.steps,
		"Preflight reports real remaining pieces")
	check(a._board() == board_before and a.gesture == gesture_before and a._revealed_keys == keys_before
		and not a.assisted and a.hint_reveal_count == 0 and a.history.is_empty(), "Preflight changes no play or accounting")

	while a.candidates().size() > 1:
		var id: String = a.page_pieces()[0]
		a.select(id)
		while a.turns[id] != 0:
			a.rotate()
		var p: Dictionary = a.piece(id)
		a.release_piece(id, int(p.row), int(p.col))
	var final_before: Dictionary = a.gesture.duplicate(true)
	var final_ready: Dictionary = a.gesture_preflight()
	check(not final_ready.get("ok") and final_ready.get("reason") == "finish" and final_ready.get("remaining") == 1,
		"Formal preflight protects only a new final-piece reveal")
	check(a.gesture == final_before, "Finish preflight does not consume or create a request")
	var previous = ProjectSettings.get_setting(SETTING, false)
	ProjectSettings.set_setting(SETTING, true)
	var playtest_ready: Dictionary = a.gesture_preflight()
	check(playtest_ready.get("ok") and playtest_ready.get("remaining") == 1, "Playtest permits its free hint on the final piece")
	ProjectSettings.set_setting(SETTING, previous)


func _legacy_migration() -> void:
	var previous = ProjectSettings.get_setting(SETTING, false)
	ProjectSettings.set_setting(SETTING, false)
	var path := fixture.path_join("legacy.cfg")
	var a = make("J04", path)
	for index in 2:
		var id: String = a.candidates()[index]
		a.change_page(floori(a.candidates().find(id) / 3.0) + 1)
		a.select(id)
		a.advance_hint()
		check(a.reveal_hint(), "Create a real legacy reveal")
	var file := ConfigFile.new()
	check(file.load(path) == OK, "Legacy fixture loads")
	file.erase_section_key(Attempt.SECTION, "gesture")
	file.erase_section_key(Attempt.SECTION, "attempt_id")
	check(file.save(path) == OK, "Remove new ledger to simulate released bytes")
	var bytes := FileAccess.get_file_as_bytes(path)
	ProjectSettings.set_setting(SETTING, true)
	var migrated = make("J04", path)
	check(migrated.assisted and migrated.hint_reveal_count == 2, "Migration preserves historical assistance and reveal count")
	check(migrated.gesture_status().get("free_remaining") == 1, "Two legacy reveals consume two playtest allowances")
	check(FileAccess.get_file_as_bytes(path) == bytes, "Legacy load never eagerly rewrites the save")
	ProjectSettings.set_setting(SETTING, previous)


func _legacy_alias_dedup() -> void:
	var previous = ProjectSettings.get_setting(SETTING, false)
	ProjectSettings.set_setting(SETTING, false)
	var path := fixture.path_join("legacy-alias.cfg")
	var a = make("J04", path)
	var ids: Array = a.candidates().duplicate()
	for index in 2:
		choose(a, ids[index])
		a.advance_hint()
		check(a.reveal_hint(), "Create legacy alias reveal")
	ProjectSettings.set_setting(SETTING, true)
	choose(a, ids[1])
	a.advance_hint()
	check(a.reveal_hint() and a.hint_reveal_count == 2, "Existing reveal gains its stable alias without another charge")
	var file := ConfigFile.new()
	file.load(path)
	file.erase_section_key(Attempt.SECTION, "gesture")
	file.erase_section_key(Attempt.SECTION, "attempt_id")
	file.save(path)
	var migrated = make("J04", path)
	choose(migrated, ids[1])
	var replay: Dictionary = migrated.request_gesture()
	check(replay.get("state") == "authorized", "Known legacy alias remains re playable")
	check(migrated.gesture_status().free_remaining == 1 and migrated.hint_reveal_count == 2,
		"Legacy alias and grant are deduplicated instead of consuming the last free hint")
	ProjectSettings.set_setting(SETTING, previous)


func fresh(id: String, label: String):
	var path := fixture.path_join("%s-%s.cfg" % [id, label])
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(path)
	if FileAccess.file_exists(path + ".tmp"):
		DirAccess.remove_absolute(path + ".tmp")
	var a = make(id, path)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	return a


func choose(a, id: String) -> void:
	a.change_page(floori(a.candidates().find(id) / 3.0) + 1)
	check(a.select(id), "Select " + id)


func place(a, id: String) -> void:
	choose(a, id)
	while a.turns[id] != 0:
		check(a.rotate(), "Rotate " + id)
	var target: Dictionary = a.piece(id)
	check(a.release_piece(id, int(target.row), int(target.col)).ok, "Place " + id)


func authorize_free(a) -> Dictionary:
	var result: Dictionary = a.request_gesture()
	check(result.get("state") == "authorized", "Free preflight authorizes one complete piece")
	if result.get("state") == "authorized":
		check(a.gesture_mark_presented(str(result.request_id)), "First frame is durably marked")
	return result


func _authorization_and_partial_replay() -> void:
	var a = fresh("J07", "partial")
	choose(a, "J07-r1c2")
	var grant := authorize_free(a)
	check(grant.get("action", {}).get("id") == "J07-r1c2" and grant.action.get("turns") == 2,
		"J07-r1c2 combines two turns and landing in one authorization")
	check(a.gesture.total_used == 1 and a.hint_reveal_count == 1 and a.assisted, "First grant records one assisted reveal")
	var presented_writes: int = a.gesture_write_count
	check(a.gesture_mark_presented(str(grant.request_id)) and a.gesture_write_count == presented_writes,
		"Repeated first-frame confirmation is idempotent")
	check(a.rotate(), "Player performs the first real turn")
	var other := ""
	for id in a.page_pieces():
		if id != "J07-r1c2":
			other = id
			break
	check(not other.is_empty() and a.select(other), "Player browses another piece")
	check(a.change_page(1 if a.page != 1 else 2), "Player browses another page")
	var writes: int = a.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var reveals: int = a.hint_reveal_count
	var before: Dictionary = a._board()
	var replay: Dictionary = a.request_gesture()
	check(replay.get("state") == "replay" and replay.action.get("turns") == 1
		and replay.action.get("id") == "J07-r1c2" and replay.get("request_id") == grant.request_id,
		"Replay restores the original piece and dynamically leaves one turn")
	check(a.gesture_write_count == writes and a.hint_reveal_count == reveals and a._board() == before
		and FileAccess.get_file_as_bytes(a._path) == bytes, "Cross-piece cross-page replay is zero-write and read-only")
	choose(a, "J07-r1c2")
	check(a.rotate() and a.turns["J07-r1c2"] == 0, "Player reaches upright orientation without landing")
	writes = a.gesture_write_count
	bytes = FileAccess.get_file_as_bytes(a._path)
	replay = a.request_gesture()
	check(replay.get("state") == "replay" and replay.action.get("turns") == 0,
		"Upright replay skips directly to the landing beat")
	check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Upright replay remains zero-write")
	place(a, "J07-r1c2")
	check(a.gesture.authorization.get("completed") == true and a.gesture_status().state != "replay",
		"Only actual correct placement completes the authorized piece")


func _prior_gesture_sessions() -> void:
	for presented in [true, false]:
		var a = fresh("J07", "prior-%s" % presented)
		var opening: Dictionary = a._board()
		place(a, "J07-r0c1")
		var target := "J07-r1c2"
		choose(a, target)
		check(a.rotate(), "Old session performs half the required rotation")
		var step: Dictionary = a.request_gesture()
		check(step.state == "authorized" and step.action.turns == 1, "Grant uses the live partial rotation")
		if presented:
			check(a.gesture_mark_presented(step.request_id), "The old hand reached its first frame")
		var file := ConfigFile.new()
		check(file.load(a._path) == OK, "Read the real hint checkpoint")
		var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
		var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
		check(record.board == opening and record.history.is_empty() and ledger.version == Attempt.GESTURE_VERSION
			and not ledger.authorization.has("before") and not ledger.authorization.has("after"),
			"Neither the attempt nor its authorization serializes a live board or undo history")
		var missing_grant := ledger.duplicate(true)
		missing_grant.grants.clear()
		check(not make("J07")._restore(record, missing_grant, a.attempt_id),
			"An authorization in the compact format must match a recorded grant")
		# Build the released gesture-v1 envelope, including its two full snapshots.
		record.board = a._board()
		record.history = a.history.duplicate(true)
		ledger.version = 1
		ledger.authorization.before = a._board()
		var after: Dictionary = a._board()
		after.placed.append(target)
		after.turns[target] = 0
		after.selected = ""
		after.page = 1
		ledger.authorization.after = after
		for key in ["before", "after"]:
			var bad := ledger.duplicate(true)
			bad.authorization[key].page = 0
			check(not make("J07")._restore(record, bad, a.attempt_id), "Legacy validation rejects malformed " + key)
		file.set_value(Attempt.SECTION, "attempt", record)
		file.set_value(Attempt.SECTION, "gesture", ledger)
		check(file.save(a._path) == OK, "Seed isolated legacy gesture record")
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var cold = make("J07", a._path)
		check(not cold.recovered and cold._board() == opening and cold.history.is_empty() and cold.attempt_id != a.attempt_id
			and cold.assisted and cold.gesture.total_used == 1 and FileAccess.get_file_as_bytes(a._path) == bytes,
			"Cold entry validates old snapshots, keeps assistance and discards old moves without an eager write")
		if presented:
			check(cold.gesture.pending.is_empty(), "An already presented hint never becomes a new credit")
			choose(cold, target)
		else:
			check(cold.gesture.pending.get("phase") == "earned" and cold.gesture.pending.get("counted") == true,
				"Interrupted authorization becomes one already-paid claim")
		var again: Dictionary = cold.request_gesture()
		check(again.state == ("replay" if presented else "authorized") and again.get("request_id") == step.request_id
			and again.get("action", {}).get("turns") == 2 and cold.gesture.total_used == 1,
			"Original entitlement recomputes both turns against the fresh board")
		if presented:
			cold.discard_session()
			check(cold.gesture.pending.is_empty() and FileAccess.get_file_as_bytes(a._path) == bytes,
				"An interrupted replay cannot generate a second credit or write")
		else:
			check(cold.gesture_mark_presented(step.request_id) and file.load(a._path) == OK, "Reclaimed first frame commits")
			ledger = file.get_value(Attempt.SECTION, "gesture")
			check(ledger.version == Attempt.GESTURE_VERSION and not ledger.authorization.has("before") and not ledger.authorization.has("after")
				and file.get_value(Attempt.SECTION, "attempt").history.is_empty(), "Next checkpoint drops legacy move evidence")


func _unpresented_completion_banks_credit() -> void:
	var a = fresh("J07", "unpresented-complete")
	choose(a, "J07-r1c2")
	var granted: Dictionary = a.request_gesture()
	check(granted.get("state") == "authorized", "Authorize without drawing the first frame")
	place(a, "J07-r1c2")
	check(a.gesture.pending.get("phase") == "earned" and a.gesture.pending.get("counted") == true
		and a.gesture.authorization.is_empty(), "Unpresented completed grant becomes an earned credit")
	var next: Dictionary = a.request_gesture()
	check(next.get("state") == "authorized" and a.gesture.total_used == 1 and a.hint_reveal_count == 1,
		"Credit pays for the next action instead of charging a second reveal")
	check(a.gesture.grants.size() == 1 and a.gesture.grants.values()[0].piece == next.action.id
		and a._gesture_known("J07-r1c2").is_empty() and a._playtest_spent() == 1,
		"The unseen target cannot be replayed as a second free grant after a transfer")


func _authorized_final_piece_replay() -> void:
	var a = fresh("J04", "authorized-final")
	var target: String = a.candidates()[0]
	choose(a, target)
	var grant := authorize_free(a)
	for id in a.candidates().duplicate():
		if id != target:
			place(a, id)
	check(a.candidates() == [target], "Authorized target is now the final piece")
	var writes: int = a.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var replay: Dictionary = a.request_gesture()
	check(replay.get("state") == "replay" and replay.get("request_id") == grant.request_id,
		"Finish protection never blocks an already authorized replay")
	check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Authorized final-piece replay is zero-write")


func _new_final_piece_guard_and_playtest() -> void:
	var a = fresh("J04", "new-final")
	while a.candidates().size() > 1:
		place(a, a.candidates()[0])
	check(not FileAccess.file_exists(a._path), "All non-final placements stay in memory")
	var blocked: Dictionary = a.request_gesture()
	check(blocked.get("state") == "blocked" and blocked.get("reason") == "finish" and blocked.get("remaining") == 1,
		"A new formal reveal stops at the final piece")
	check(a.gesture.total_used == 0 and not a.assisted and a.hint_reveal_count == 0
		and not FileAccess.file_exists(a._path), "Finish guard has zero accounting and zero writes")
	var previous = ProjectSettings.get_setting(SETTING, false)
	ProjectSettings.set_setting(SETTING, true)
	var allowed: Dictionary = a.request_gesture()
	check(allowed.get("state") == "authorized" and a.gesture_status().free_remaining == 2,
		"Playtest can spend its first free hint on the final piece")
	ProjectSettings.set_setting(SETTING, previous)


func _damaged_recovery() -> void:
	var previous = ProjectSettings.get_setting(SETTING, false)
	for mode in ["missing", "stale", "replay", "earned", "valid-branch"]:
		ProjectSettings.set_setting(SETTING, false)
		var a = fresh("J07", "recovery-" + mode)
		var path: String = a._path
		var request := ""
		if mode == "replay":
			request = authorize_free(a).request_id
		elif mode == "earned":
			place(a, authorize_free(a).action.id)
			request = a.confirm_gesture("share").request_id
			a.resolve_gesture_request(request, "share_return", true)
		else:
			a.save()
		if mode != "missing":
			var suffix := ".recovery" if mode == "valid-branch" else ".confirmed"
			check(DirAccess.copy_absolute(path, path + suffix) == OK, "Create isolated " + mode)
		if mode == "stale":
			authorize_free(a)
		var damaged := FileAccess.open(path, FileAccess.WRITE)
		damaged.store_string("preserve original " + mode)
		damaged.close()
		var restored = make("J07", path)
		restored.share_hints_enabled = true
		restored.video_hints_enabled = true
		if mode == "valid-branch":
			check(restored.gesture_status().state == "free", "Verified branch retains its own quota")
			continue
		check(restored.gesture.commercial_paused and restored.gesture_status().free_remaining == 0,
			"Unknown remaining balance cannot grant new hints: " + mode)
		if not request.is_empty():
			if mode == "replay":
				choose(restored, a.gesture.authorization.action.id)
			var step: Dictionary = restored.request_gesture()
			check(step.get("request_id") == request and step.get("state") == ("replay" if mode == "replay" else "authorized"),
				"Recovery preserves original " + mode)
			if step.has("action"):
				restored.gesture_mark_presented(request)
				place(restored, step.action.id)
		check(restored.gesture_status().state == "exhausted" and restored.request_gesture().get("state") == "blocked",
			"No new grants after damage: " + mode)
		check(restored.restart() and restored.save_ok, "Recovery remains playable")
		ProjectSettings.set_setting(SETTING, true)
		var cold = make("J07", path)
		check(cold.gesture_status().free_remaining == 0 and cold.free_hints_remaining() == 0,
			"Playtest cannot refill damaged allowance on reopen")
		if request.is_empty():
			check(cold.request_gesture().get("state") == "blocked", "Playtest refuses new credit")
		place(cold, cold.candidates()[0])
		check(cold.save_ok and FileAccess.get_file_as_string(path) == "preserve original " + mode,
			"Real placements leave the damaged original untouched")
	ProjectSettings.set_setting(SETTING, previous)


func _refusal_retry_and_persistence() -> void:
	var a = fresh("J07", "retry")
	choose(a, "J07-r1c2")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var refused: Dictionary = a.request_gesture()
	check(refused.get("state") == "blocked" and refused.get("reason") == "save_failed" and refused.get("action", {}).is_empty(),
		"Refused write reveals no action")
	check(a.gesture.total_used == 0 and not a.assisted and a.hint_reveal_count == 0, "Refusal rolls back all accounting")
	DirAccess.remove_absolute(a._path + ".tmp")
	var granted := authorize_free(a)
	check(granted.get("state") == "authorized", "Explicit retry authorizes after storage recovers")
	var cold = make("J07", a._path)
	check(cold.gesture.total_used == 1 and cold.hint_reveal_count == 1 and cold.assisted
		and cold.attempt_id != a.attempt_id and cold.gesture.authorization.is_empty(),
		"Cold entry retains quota and assistance, but creates a new attempt")
	var fresh_id: String = cold.attempt_id
	check(cold.restart() and cold.gesture.total_used == 1 and cold.attempt_id != fresh_id,
		"Restart retains quota but starts a new replay attempt")
	choose(cold, "J07-r1c2")
	var again: Dictionary = cold.request_gesture()
	check(again.get("state") == "replay" and cold.gesture.total_used == 1 and cold.hint_reveal_count == 1,
		"Stable piece identity prevents a restart from selling the same piece twice")
