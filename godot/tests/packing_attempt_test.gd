extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
var failures: Array[String] = []
var fixture := "/tmp/packing-attempt-%d.cfg" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _run() -> void:
	var cases := Support.cases()
	check(cases.size() == 30, "The catalog opens exactly thirty packing levels")
	for record in cases:
		var id := int(record.id)
		var attempt := Attempt.new(fixture, id)
		check(attempt._valid_state(attempt.poses, attempt._cabin_turns, attempt.held_cabin), "P%02d initial state" % id)
		var initial := attempt.poses.duplicate()
		var before := FileAccess.get_file_as_bytes(fixture) if FileAccess.file_exists(fixture) else PackedByteArray()
		for step in record.witness:
			check(Support.apply(attempt, step), "P%02d witness action %s" % [id, step])
			var restored := Attempt.new(fixture, id)
			check(restored.poses == initial and restored.history.is_empty() and restored.persisted_clear == attempt.is_full(), "P%02d restores only durable facts" % id)
			if not attempt.is_full():
				check((FileAccess.get_file_as_bytes(fixture) == before) if not before.is_empty() else not FileAccess.file_exists(fixture), "P%02d ordinary edits never write" % id)
		check(attempt.is_full() and attempt.cleared and attempt.persisted_clear, "P%02d witness durably clears" % id)
		check(not attempt.undo(), "Solved board cannot edit")
		var receipt := attempt.completion_id
		check(attempt.retry_save() and receipt == attempt.completion_id, "Confirmed retry keeps one completion ID")
		attempt.restart()
		check(attempt.persisted_clear and attempt.cleared and not attempt.is_full() and attempt.completion_id == receipt, "Replay preserves first clear receipt")
	check(Attempt.read_progress(fixture).cleared == PackedInt32Array(range(1, 31)), "All and only the open levels are confirmed")
	_counterexamples(cases)
	_handoff()
	_damage()
	_p05_upgrade()
	_p05_credits()
	_p05_preview_order()
	_p05_corruption()
	_failed_first_clear(cases[0])
	_stale_writer(cases[0])
	_section_concurrency(cases)
	_repeated_hint_ownership(cases)
	_unknown_structure()
	_clutch()
	_chapter_mechanics()
	DirAccess.remove_absolute(fixture)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: P01–P30 native witnesses, P05 migration and credits, durable clear/retry/replay, corruption protection and isolated heavy/geared/clutch rules")
	quit(0 if failures.is_empty() else 1)


# Pre-Alt1 fixture. The old cabin starts at x=1 and H starts at rotation 3.
# Keep the input independent of the current catalog and migration code.
func _old_p05(presented: bool, cleared: bool = false) -> ConfigFile:
	var opening := [Vector3i(1, 0, 0), Vector3i(-1, -1, 3), Vector3i(-1, -1, 0), Vector3i(-1, -1, 0)]
	var placed := opening.duplicate()
	placed[1] = Vector3i(1, 1, 3)
	var auth := {"id": "packing-gesture:5:1:old", "channel": "free", "attempt_id": "packing:5:old",
		"action": {"type": "place", "id": "H", "x": 1, "y": 1}, "presented": presented, "completed": presented,
		"before": {"poses": opening, "turns": [0], "held": -1}, "after": {"poses": placed, "turns": [0], "held": -1}}
	var file := ConfigFile.new()
	var data := {"version": 2, "signature": "fe9c5b54411039293c0ae08005357f4350fd95b51ad21fcfb873a4d6a4d10b6c",
		"cleared": cleared, "completion_id": "packing:05:fe9c5b544110:1" if cleared else "",
		"poses": placed, "history": [opening], "cabin_turns": [0], "held_cabin": -1,
		"history_cabins": [{"turns": [0], "held": -1}], "history_truncated": false,
		"help": {"version": 1, "attempt_id": auth.attempt_id, "current": 1, "first_clear": 1 if cleared else -1,
			"hint_seen": 3, "ever_assisted": true},
		"gesture": {"version": 1, "save_id": 5, "steps": 7, "limit": 3, "free_used": 1, "share_used": 0,
			"video_used": 0, "total_used": 1, "serial": 1, "pending": {}, "authorization": auth,
			"compensations": 0, "commercial_paused": false}}
	for key in data:
		file.set_value("p05", key, data[key])
	return file


func _p05_upgrade() -> void:
	var path := fixture + "-upgrade"
	var file := _old_p05(true, true)
	var ledger: Dictionary = file.get_value("p05", "gesture")
	ledger.serial = 2
	ledger.pending = {"id": "packing-gesture:5:2:old", "channel": "share", "phase": "waiting", "counted": false,
		"action": {"type": "turnCabin", "index": 0}, "before": ledger.authorization.after}
	check(file.save(path) == OK, "Seed a historical P05 replay and pending share")
	var bytes := FileAccess.get_file_as_bytes(path)
	var state := Attempt.new(path, 5)
	var opening := Attempt.new("", 5)
	check(state.save_ok and state.persisted_clear and state.completion_id == file.get_value("p05", "completion_id")
		and state.first_clear_assistance == Attempt.HELP_ASSISTED and state.ever_assisted, "Keep P05 first clear and attribution")
	check(Attempt.read_progress(path).cleared == PackedInt32Array([5]) and FileAccess.get_file_as_bytes(path) == bytes,
		"Opening and scanning old P05 do not rewrite it")
	check(state._gesture_geometry() == opening._gesture_geometry() and state.history.is_empty() and not state.undo()
		and state.gesture.steps == 6 and state.gesture.limit == 3 and state.gesture.authorization.is_empty(),
		"P05 starts at the new opening without stale undo or authorization")
	check(state.gesture.get("grants", {}).size() == 1 and state.gesture.total_used == 1
		and state.gesture.pending == {"id": ledger.pending.id, "channel": "share", "phase": "waiting", "counted": false},
		"Keep the old free grant and unconfirmed order without its demonstration board")
	var adjacent := Attempt.new(path, 6, null, state)
	check(adjacent.record_hint(3) and adjacent.save_ok, "P06 can save beside old P05")
	var disk := ConfigFile.new()
	check(disk.load(path) == OK and Attempt._snapshot(disk, "p05") == Attempt._snapshot(file, "p05"),
		"Neighbor saves leave the validated old P05 section alone")
	if not state.save_ok:
		DirAccess.remove_absolute(path)
		return
	bytes = FileAccess.get_file_as_bytes(path)
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Refuse the P05 upgrade write")
	check(state.resolve_gesture_request(ledger.pending.id, "share_return", true).get("reason") == "save_failed"
		and state.gesture.pending.phase == "waiting" and FileAccess.get_file_as_bytes(path) == bytes,
		"Refusal preserves the old bytes and retryable host order")
	DirAccess.remove_absolute(path + ".tmp")
	check(state.resolve_gesture_request(ledger.pending.id, "share_return", true).phase == "earned", "Retry the same share receipt")
	state = Attempt.new(path, 5)
	check(disk.load(path) == OK and disk.get_value("p05", "signature") == opening._signature()
		and disk.get_value("p05", "poses") == opening.poses and disk.get_value("p05", "history").is_empty()
		and state.gesture.steps == 6 and state.gesture.serial == 2 and state.gesture.total_used == 1
		and state.gesture.pending.phase == "earned" and Attempt.new(path, 6).hint_seen == 3,
		"Upgrade writes the new opening and preserves the neighbor, original serial and earned order")
	var result := state.claim_gesture()
	check(result.get("request_id") == ledger.pending.id and result.get("action") == opening.level.hintActions[0]
		and state.gesture_mark_presented(ledger.pending.id), "Claim the same order against the new puzzle")
	state = Attempt.new(path, 5)
	check(state.claim_gesture().get("reason") == "not_earned" and state.gesture.total_used == 2
		and state.gesture.grants.size() == 2 and state.gesture.share_used == 1 and state.gesture.serial == 2
		and state.first_clear_assistance == Attempt.HELP_ASSISTED and state.completion_id == file.get_value("p05", "completion_id"),
		"Repeated opens and claims cannot duplicate a P05 grant or change the receipt")
	DirAccess.remove_absolute(path)


func _p05_credits() -> void:
	var path := fixture + "-credit"
	for version in [1, 2]:
		var file := _old_p05(false)
		var ledger: Dictionary = file.get_value("p05", "gesture")
		var id: String = ledger.authorization.id
		if version == 2:
			var key := "a".repeat(64)
			ledger.version = 2
			ledger.serial = 2
			ledger.authorization = {}
			ledger.playtest_reveals = {"b".repeat(64): false, key: true}
			ledger.pending = {"id": id, "phase": "earned", "channel": "free", "counted": true, "preview_key": key}
		check(file.save(path) == OK, "Seed P05 unshown credit")
		var state := Attempt.new(path, 5)
		check(state.save_ok and not state.started and state.assistance == Attempt.HELP_ASSISTED and state.hint_seen == 3
			and state.gesture.pending.get("counted", false) and state.gesture.pending.get("id") == id
			and state.gesture.steps == 6 and state._playtest_spent() == version, "Keep counted P05 credit v%d" % version)
		var grant := state.claim_gesture()
		check(grant.get("state") == "authorized" and grant.get("request_id") == id and grant.get("action") == state.level.hintActions[0]
			and state.gesture_mark_presented(id), "Unshown credit authorizes the new H placement v%d" % version)
		state = Attempt.new(path, 5)
		check(state.gesture.total_used == 1 and state.gesture.serial == version and state._playtest_spent() == version
			and state.gesture.pending.is_empty() and state.claim_gesture().get("reason") == "not_earned",
			"Preview and normal credits rebind exactly once v%d" % version)
	for counted in [false, true]:
		var file := _old_p05(true)
		var ledger: Dictionary = file.get_value("p05", "gesture")
		ledger.merge({"version": 2, "serial": 7, "total_used": 3 if counted else 2, "share_used": 1,
			"video_used": 1 if counted else 0, "compensations": 1, "commercial_paused": true, "authorization": {},
			"grants": {"a".repeat(64): {"id": "packing-gesture:5:1:old", "channel": "free"},
				"b".repeat(64): {"id": "packing-gesture:5:2:old", "channel": "share"}},
			"pending": {"id": "packing-gesture:5:7:old", "phase": "earned", "channel": "video", "counted": counted}}, true)
		check(file.save(path) == OK, "Seed P05 earned video order")
		var state := Attempt.new(path, 5)
		check(state.gesture.pending == ledger.pending and state.gesture.grants == ledger.grants
			and state.gesture.total_used == ledger.total_used, "Video order and prior grants survive the upgrade")
		check(state.claim_gesture().get("request_id") == ledger.pending.id and state.gesture_mark_presented(ledger.pending.id),
			"Rebind the video order even at the cap or with new offers paused")
		state = Attempt.new(path, 5)
		check(state.gesture.total_used == 3 and state.gesture.video_used == 1 and state.gesture.serial == 7
			and state.gesture.compensations == 1 and state.gesture.commercial_paused and state.gesture.grants.size() == 3
			and state.gesture_status().state == "exhausted" and state.claim_gesture().get("reason") == "not_earned",
			"Count video once, preserve compensation and never reopen exhausted quota")
	DirAccess.remove_absolute(path)


func _p05_preview_order() -> void:
	var path := fixture + "-preview"
	var file := _old_p05(false)
	var ledger: Dictionary = file.get_value("p05", "gesture")
	var auth: Dictionary = ledger.authorization
	# v1 restart moved an unshown grant into pending with geometry but no preview_key.
	var old_key := JSON.stringify([auth.before, auth.action]).sha256_text()
	ledger.serial = 2
	ledger.playtest_reveals = {"a".repeat(64): false, old_key: true}
	ledger.pending = {"id": auth.id, "phase": "earned", "channel": "free", "counted": true,
		"action": auth.action, "before": auth.before}
	ledger.authorization = {}
	check(file.save(path) == OK, "Seed v1 unshown preview order after restart")
	var state := Attempt.new(path, 5)
	check(state.gesture.pending.get("preview_key") == old_key and state.claim_gesture().get("request_id") == auth.id
		and state.gesture_mark_presented(auth.id), "Recover the v1 preview identity before dropping the old geometry")
	state = Attempt.new(path, 5)
	var new_key := state._playtest_key(state._gesture_geometry(), state.level.hintActions[0])
	check(not state.gesture.get("playtest_reveals", {}).has(old_key) and state.gesture.get("playtest_reveals", {}).get(new_key, false)
		and state._playtest_spent() == 2 and state._known_grant(state.level.hintActions[0]).is_empty(),
		"A rebound preview extra cannot become a formal free replay")
	DirAccess.remove_absolute(path)


func _p05_corruption() -> void:
	var path := fixture + "-bad-p05"
	for kind in ["signature", "version", "steps", "identity", "help", "history", "action", "receipt", "new_geometry"]:
		var file := _old_p05(true, true)
		var ledger: Dictionary = file.get_value("p05", "gesture")
		match kind:
			"signature": file.set_value("p05", "signature", "f".repeat(64))
			"version": file.set_value("p05", "version", 1)
			"steps": ledger.steps = 6
			"identity": ledger.save_id = 6
			"help": file.get_value("p05", "help").attempt_id = "packing:6:wrong"
			"history": file.get_value("p05", "poses")[2] = Vector3i(-1, -1, 1)
			"action": ledger.authorization.action.y = 0
			"receipt": file.set_value("p05", "completion_id", "")
			"new_geometry": file.set_value("p05", "poses", Attempt.new("", 5).poses)
		check(file.save(path) == OK, "Seed bad old P05 " + kind)
		var bytes := FileAccess.get_file_as_bytes(path)
		check(Attempt.read_progress(path).cleared.is_empty() and not Attempt.new(path, 5).record_hint(3)
			and not Attempt.new(path, 4).record_hint(3) and FileAccess.get_file_as_bytes(path) == bytes,
			"Invalid old P05 blocks both current and neighboring writes: " + kind)
	DirAccess.remove_absolute(path)


func _handoff() -> void:
	var source := Attempt.new(fixture, 9)
	var next := Attempt.new(fixture, 10, null, source)
	var cold := Attempt.new(fixture, 10)
	check(next.started and next._validated_current != null and next._section_snapshot == cold._section_snapshot
		and next.poses == cold.poses and next.completion_id == cold.completion_id and next.gesture == cold.gesture,
		"Direct handoff restores the same current section, receipt and ledger as a cold open")
	check(next._disk_file != source._disk_file and next._validated_current != source._validated_current,
		"Handoff owns independent parsed data and current attempt")
	next._validated_sections.clear()
	check(source._validated_sections.size() == 30, "Destination cannot mutate the departure validation cache")
	var original := FileAccess.get_file_as_string(fixture)
	var signature := Attempt.new("", 1)._signature()
	var changed := original.replace(signature, ("1" if signature[0] == "0" else "0") + signature.substr(1))
	check(changed != original and changed.length() == original.length(), "Change a neighbouring section without resizing")
	var file := FileAccess.open(fixture, FileAccess.WRITE)
	file.store_string(changed)
	file.close()
	var damaged := Attempt.new(fixture, 10, null, source)
	damaged.record_hint(3)
	check(damaged._read_only and not damaged.save_ok and FileAccess.get_file_as_string(fixture) == changed,
		"A changed neighbour during flight still blocks writes and preserves the external bytes")
	file = FileAccess.open(fixture, FileAccess.WRITE)
	file.store_string(original)
	file.close()


func _damage() -> void:
	var original := FileAccess.get_file_as_bytes(fixture)
	for kind in ["overlap", "phase", "history", "signature", "receipt"]:
		var bad := ConfigFile.new()
		bad.load(fixture)
		match kind:
			"overlap": bad.set_value("p01", "poses", [Vector3i.ZERO, Vector3i.ZERO, Vector3i.ZERO])
			"phase": bad.set_value("p04", "cabin_turns", [3])
			"history": bad.set_value("p04", "history_cabins", [{}])
			"signature": bad.set_value("p01", "signature", "different puzzle")
			"receipt": bad.set_value("p01", "completion_id", "")
		bad.save(fixture)
		var bytes := FileAccess.get_file_as_bytes(fixture)
		var neighbor := Attempt.new(fixture, 2)
		neighbor.record_hint(3)
		check(not neighbor.save_ok and FileAccess.get_file_as_bytes(fixture) == bytes, "Preserve corrupted neighbor: " + kind)
		var file := FileAccess.open(fixture, FileAccess.WRITE)
		file.store_buffer(original)
		file.close()


func _failed_first_clear(record: Dictionary) -> void:
	var path := fixture + "-failure"
	var state := Attempt.new(path, 1)
	check(state.record_hint(1), "Seed a durable hint before simulating refusal")
	for step in record.witness.slice(0, -1):
		check(Support.apply(state, step), "Prepare failure board")
	var before := FileAccess.get_file_as_bytes(path)
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Block only isolated temp write")
	check(Support.apply(state, record.witness[-1]), "Finish puzzle during write failure")
	check(state.is_full() and state.cleared and not state.persisted_clear and not state.save_ok, "Solved is not persisted after failure")
	check(Attempt.read_progress(path).cleared.is_empty() and FileAccess.get_file_as_bytes(path) == before, "Failed clear does not unlock or overwrite prior state")
	var receipt := state.completion_id
	check(not state.retry_save() and state.completion_id == receipt, "Failed retry keeps original completion ID")
	DirAccess.remove_absolute(path + ".tmp")
	check(state.retry_save() and state.persisted_clear and state.completion_id == receipt, "Recovery commits same completion ID")
	var restored := Attempt.new(path, 1)
	check(restored.persisted_clear and restored.completion_id == receipt, "Cold restart restores confirmed receipt")
	var changed_copy := restored.level.duplicate(true)
	changed_copy.hints = {"L1": "Different hint"}
	changed_copy.pieces[0].color = ["#ffffff", "#000000"]
	restored.level = changed_copy
	check(restored._signature() == state._signature(), "Copy and pigments are outside save signature")
	DirAccess.remove_absolute(path)


func _stale_writer(record: Dictionary) -> void:
	var path := fixture + "-stale"
	var stale := Attempt.new(path, 1)
	var winner := Attempt.new(path, 1)
	for step in record.witness:
		check(Support.apply(winner, step), "Winner completes before stale writer")
	check(not stale.record_hint(3), "A stale hint write cannot replace a clear")
	check(not stale.save_ok and stale.persisted_clear and stale.completion_id == winner.completion_id and Attempt.new(path).persisted_clear, "Stale replay cannot erase a newer confirmed clear")
	DirAccess.remove_absolute(path)


func _clutch() -> void:
	var state := Support.legacy(51)
	var before: Array = state.poses.duplicate()
	check(state.held_cabin == 0 and not state.cabin_turn_status(0).allowed, "Isolated left cabin held")
	var status: Dictionary = state.cabin_turn_status(1)
	check(status.allowed and status.groups.size() == 1, "Held cabin excluded from gears")
	check(state.turn_cabin(1) and state.poses[0] == before[0] and state.poses[3] != before[3], "Turn carries heavy only in active bay")
	check(state.hold_cabin(1) and state.held_cabin == 1 and state.undo() and state.held_cabin == 0, "Undo restores held cabin")
	check(state.undo() and state.poses == before, "Undo restores heavy pose and phases")
	check(state.hold_cabin(0) and state.held_cabin == -1, "Toggle releases hold")
	check(state.cabin_turn_status(0).groups.size() == 2, "Released gears counter-rotate")
	check(state.move(2, Vector3i(1, 1, 2)) and not state.turn_cabin(0), "Crossing seam blocks geared motion")
	for step in 105:
		check(state.hold_cabin(0), "Capped history action")
	check(state.history.size() == 100 and state._history_truncated, "History remains bounded")
	var heavy := Support.legacy(39)
	check(not heavy.can_move(0, Vector3i(-1, -1, 1)), "Fixed partner cannot leave cabin")
	check(not heavy.can_move(3, Vector3i(-1, -1, 0)), "Heavy partner cannot turn independently")


func _section_concurrency(cases: Array) -> void:
	var path := fixture + "-concurrent"
	var first := Attempt.new(path, 1)
	var other := Attempt.new(path, 2)
	check(first.record_hint(1) and first.save_ok, "First section writes")
	check(other.record_hint(2) and other.save_ok, "Different section writes without whole-file conflict")
	var stale := Attempt.new(path, 1)
	check(Support.apply(first, cases[0].witness[0]) and first.record_hint(3), "Hint recorded after a move")
	var bytes := FileAccess.get_file_as_bytes(path)
	check(not stale.record_hint(3) and FileAccess.get_file_as_bytes(path) == bytes, "Stale same-level hint cannot overwrite newer evidence")
	var fresh := Attempt.new(path, 1)
	check(fresh.placed_count() == 0 and fresh.history.is_empty() and fresh.hint_seen == 3 and Attempt.new(path, 2).hint_seen == 2, "Both ledgers survive without the unfinished board")
	var ledger := ConfigFile.new()
	check(ledger.load(path) == OK and ledger.get_value("p01", "poses") == fresh.poses and ledger.get_value("p01", "history").is_empty(), "Mid-play hint checkpoint stores only opening geometry")
	# A neighbor becoming malformed after this instance loaded is also protected.
	var delayed := Attempt.new(path, 1)
	var damaged := ConfigFile.new()
	damaged.load(path)
	damaged.set_value("p02", "poses", [])
	damaged.save(path)
	bytes = FileAccess.get_file_as_bytes(path)
	delayed.record_hint(3)
	check(not delayed.save_ok and FileAccess.get_file_as_bytes(path) == bytes, "Late neighboring corruption is byte-preserved")
	DirAccess.remove_absolute(path)


func _unknown_structure() -> void:
	var path := fixture + "-unrelated"
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string("[unrelated]\nvalue=\"keep raw bytes\"\n")
	file.close()
	var bytes := FileAccess.get_file_as_bytes(path)
	var state := Attempt.new(path, 1)
	check(not state.started, "Unrelated-only file is not a saved attempt")
	check(state.move(0, Vector3i.ZERO), "Protected file still allows in-memory trial")
	check(not state.save_ok and FileAccess.get_file_as_bytes(path) == bytes, "Unrelated-only structure cannot be overwritten")
	DirAccess.remove_absolute(path)


func _repeated_hint_ownership(cases: Array) -> void:
	var path := fixture + "-hint-owner"
	var neighbor := Attempt.new(path, 1)
	check(neighbor.record_hint(1), "Seed neighboring record for hint ownership")
	var state := Attempt.new(path, 9)
	check(state._gesture_owner_ok() and state._gesture_owner_ok(), "Repeated hint checks accept unchanged disk state")
	# Same size does not imply the same file. Cached parsing must compare the
	# actual contents even if an external writer only changes one signature byte.
	var original_text := FileAccess.get_file_as_string(path)
	var signature := neighbor._signature()
	var changed_signature := ("0" if signature[0] != "0" else "1") + signature.substr(1)
	var changed_text := original_text.replace(signature, changed_signature)
	check(changed_text.length() == original_text.length() and changed_text != original_text, "Prepare equal-length external change")
	var writer := FileAccess.open(path, FileAccess.WRITE)
	writer.store_string(changed_text)
	writer.close()
	check(not state._gesture_owner_ok(), "Equal-length changed bytes invalidate parsed save cache")
	check(FileAccess.get_file_as_string(path) == changed_text, "Rejected cached ownership leaves external bytes untouched")
	writer = FileAccess.open(path, FileAccess.WRITE)
	writer.store_string(original_text)
	writer.close()
	check(state._gesture_owner_ok(), "Restoring original bytes permits the original owner")
	# A valid neighboring edit must merge; it must not look like a stale owner.
	check(Support.apply(neighbor, cases[0].witness[0]) and neighbor.record_hint(2), "Neighbor advances after repeated hint checks")
	var grant := state.request_gesture()
	check(grant.get("state") == "authorized", "Hint accepts a newly valid neighboring record")
	check(state._disk_file != null and state._validated_file == state._disk_file and state._validated_current != null,
		"Successful readback restores the parsed and validated disk cache")
	check(state._disk_bytes == FileAccess.get_file_as_bytes(path)
		and state._validated_sections.get(Attempt._section(9), "") == state._snapshot(state._disk_file, Attempt._section(9)),
		"Readback cache records the exact confirmed bytes and current section")
	var cached_file := state._disk_file
	check(state._gesture_owner_ok() and state._disk_file == cached_file,
		"An unchanged file reuses the confirmed parse without weakening the byte check")
	check(Attempt.new(path, 1).hint_seen == 2, "Hint checkpoint preserves new neighboring progress")
	var original := FileAccess.get_file_as_bytes(path)
	var damaged := ConfigFile.new()
	damaged.load(path)
	damaged.set_value(Attempt._section(1), "history", [[Vector3i(500, 500, 0)]])
	damaged.save(path)
	var bytes := FileAccess.get_file_as_bytes(path)
	check(not state.gesture_mark_presented(grant.get("request_id", "")), "First-frame check rejects changed neighboring history after authorization")
	check(not state.gesture.authorization.presented and FileAccess.get_file_as_bytes(path) == bytes, "Refused first-frame write preserves credit and damaged disk bytes")
	var restored := FileAccess.open(path, FileAccess.WRITE)
	restored.store_buffer(original)
	restored.close()
	check(state.gesture_mark_presented(grant.get("request_id", "")), "Restored original record permits the same grant without another charge")
	check(state.gesture.total_used == 1 and Attempt.new(path, 9).gesture.total_used == 1 and Attempt.new(path, 9).gesture.pending.is_empty(), "Retry durably presents exactly one hint")
	DirAccess.remove_absolute(path)


func _counterexamples(cases: Array) -> void:
	for record: Dictionary in cases:
		for example: Dictionary in record.counterexamples:
			var state := Attempt.new("", int(record.id))
			for step: Dictionary in example.actions:
				var before := [state.poses.duplicate(), state._cabin_turns.duplicate(), state.held_cabin, state.history.size()]
				var accepted := Support.apply(state, step)
				check(accepted == bool(step.get("accepted", true)), "P%02d counterexample %s action acceptance" % [int(record.id), example.id])
				if not accepted:
					check(before == [state.poses, state._cabin_turns, state.held_cabin, state.history.size()], "Rejected action preserves full state and history")
			check(state.is_full() == bool(example.expected.get("complete", false)), "Counterexample does not accidentally complete")
			if example.expected.get("effect") == "action-rejected":
				check(not Support.apply(state, example.expected.affectedAction), "Greedy placement blocks its intended next action")
			for step: Dictionary in example.recovery:
				check(Support.apply(state, step), "Counterexample recovers using authored undo and witness")
			check(state.is_full(), "Counterexample recovery completes")


func _chapter_mechanics() -> void:
	var turning := 0
	for id in range(1, 31):
		var state := Attempt.new("", id)
		if Support.cases()[id - 1].witness.any(func(step): return step.type == "turnCabin"):
			turning += 1
		if id in [12, 30]:
			check(state.level.board.size() == state.level.width * state.level.height, "Complete rectangular hull P%d" % id)
		check(bool(state.level.get("clutch", false)) == (id >= 25), "Clutch teaching starts at P25")
		if id >= 28:
			check(state.held_cabin == [1, 0, -1][id - 28], "Preserve authored initial lock on P%d" % id)
	check(turning == 27, "Exactly 27 witnesses use a cabin turn (P10 can be solved without turning)")
	var final := Attempt.new("", 30)
	var witness: Array = Support.cases()[29].witness
	check(witness.size() == 5, "P30 has five authored actions")
	for step in witness:
		check(Support.apply(final, step), "P30 witness action")
	check(final.is_full() and final.held_cabin == 1, "P30 finishes with right cabin locked")
