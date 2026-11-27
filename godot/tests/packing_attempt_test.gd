extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
var failures: Array[String] = []
var fixture := "/tmp/packing-attempt-%d.cfg" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _run() -> void:
	for id in range(1, 61):
		var attempt := Attempt.new("", id)
		check(int(attempt.level.id) == id and attempt._valid_state(attempt.poses, attempt._cabin_turns, attempt.held_cabin), "P%02d initial state" % id)
		for cabin in attempt.cabins.size():
			var status := attempt.cabin_turn_status(cabin)
			if status.allowed:
				var before := attempt.poses.duplicate()
				check(attempt.turn_cabin(cabin) and attempt.poses == status.target, "P%02d cabin projection" % id)
				check(attempt.undo() and attempt.poses == before, "P%02d cabin undo" % id)
	_legacy_and_progress()
	_witness()
	_clutch()
	_damage()
	_save_edges()
	_differential()
	DirAccess.remove_absolute(fixture)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: 60 native initial states, P04 placement, P39 witness, P51 clutch/undo, legacy/multi-level saves and corruption protection")
	quit(0 if failures.is_empty() else 1)


func _legacy_and_progress() -> void:
	var legacy := ConfigFile.new()
	legacy.set_value("p01", "version", 1)
	legacy.set_value("p01", "poses", [Vector3i(0, 0, 0), Vector3i(-1, -1, 0)])
	legacy.set_value("p01", "history", [[Vector3i(-1, -1, 0), Vector3i(-1, -1, 0)]])
	legacy.set_value("p01", "cleared", false)
	legacy.set_value("unrelated", "value", "preserved")
	check(legacy.save(fixture) == OK, "Write isolated fixture")
	var first := Attempt.new(fixture)
	check(first.started and first.placed_count() == 1 and first.undo(), "Legacy P01 load/undo")
	check(first.move(0, Vector3i.ZERO) and first.move(1, Vector3i(0, 1, 0)), "P01 finish")
	check(first.is_full() and not first.undo() and not first.move(1, Vector3i(-1, -1, 0)), "Full layout locks editing")
	first.restart()
	check(first.cleared and first.placed_count() == 0, "Restart retains prior clear")
	var four := Attempt.new(fixture, 4)
	check(four.move(0, Vector3i.ZERO), "P04 actual board available")
	var restored := Attempt.new(fixture, 4)
	check(restored.started and restored.poses == four.poses and restored.undo(), "P04 independent save and undo")
	check(Attempt.new(fixture, 1).cleared, "P04 save preserves P01 clear")
	var progress := Attempt.read_progress(fixture)
	check(progress.cleared == PackedInt32Array([1]) and progress.resume_id == 4, "Latest meaningful attempt and clear IDs")
	Attempt.new(fixture, 2)
	check(Attempt.read_progress(fixture).resume_id == 4, "Opening another level does not replace resume")
	legacy.load(fixture)
	check(legacy.get_value("unrelated", "value") == "preserved", "Unknown sections preserved")
	var second := Attempt.new(fixture, 2)
	var first_piece: Dictionary = second.level.pieces[0]
	var pose: Dictionary = second.level.solution[first_piece.id]
	check(second.move(0, Vector3i(pose.x, pose.y, pose.r)), "P02 mainline partial save")
	check(legacy.load(fixture) == OK, "Read existing progress")
	legacy.set_value("packing", "resume_id", 1)
	check(legacy.save(fixture) == OK, "Simulate older save with a replay resume ID")
	check(Attempt.read_progress(fixture).resume_id == 2, "Legacy replay pointer resolves to the current mainline attempt")


func _witness() -> void:
	var source := ProjectSettings.globalize_path("res://").path_join("../demo/tests/fixtures/levels-31-40.json")
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(source))
	var attempt := Attempt.new(fixture, 39)
	check(not attempt.can_move(0, Vector3i(-1, -1, 1)), "Locked partner cannot leave cabin")
	check(not attempt.can_move(3, Vector3i(-1, -1, 0)), "Heavy partner cannot rotate independently")
	for candidate in data.candidates:
		if int(candidate.id) != 39:
			continue
		for step in candidate.referenceSteps:
			var accepted := false
			match step.type:
				"hold": accepted = attempt.hold_cabin(int(step.index))
				"turn": accepted = attempt.turn_cabin(int(step.index))
				"place":
					for i in attempt.level.pieces.size():
						if attempt.level.pieces[i].id == step.id:
							accepted = attempt.move(i, Vector3i(step.pose.x, step.pose.y, step.pose.r))
			check(accepted, "P39 reference action " + str(step))
			var loaded := Attempt.new(fixture, 39)
			check(loaded.started and loaded.poses == attempt.poses and loaded.held_cabin == attempt.held_cabin, "P39 each witness state reloads")
	check(attempt.is_full() and attempt.cleared, "P39 reference witness completes")


func _clutch() -> void:
	var attempt := Attempt.new(fixture, 51)
	var before := attempt.poses.duplicate()
	check(attempt.held_cabin == 0 and not attempt.cabin_turn_status(0).allowed, "P51 begins with left cabin held")
	var status := attempt.cabin_turn_status(1)
	check(status.allowed and status.groups.size() == 1 and status.groups[0].index == 1, "P51 held cabin excluded from gears")
	check(attempt.turn_cabin(1) and attempt.poses[0] == before[0] and attempt.poses[3] != before[3], "P51 right turn carries heavy while left stays")
	check(attempt.hold_cabin(1) and attempt.held_cabin == 1, "P51 swap hold in one action")
	var restored := Attempt.new(fixture, 51)
	check(restored.held_cabin == 1 and restored.undo() and restored.held_cabin == 0, "P51 restored undo reverses swap")
	check(restored.undo() and restored.poses == before, "P51 undo restores carried heavy and cabin phases")
	check(restored.hold_cabin(0) and restored.held_cabin == -1, "P51 hold toggle releases")
	status = restored.cabin_turn_status(0)
	check(status.allowed and status.groups.size() == 2 and status.groups[0].turns == 1 and status.groups[1].turns == 3, "Unheld gears counter-rotate")
	# A real movable T crossing the cabin seam blocks the whole geared action.
	check(restored.move(2, Vector3i(1, 1, 2)), "Create seam-crossing piece")
	status = restored.cabin_turn_status(0)
	check(not status.allowed and 2 in status.blocked and not restored.turn_cabin(0), "Seam crossing blocks turn with partner identity")


func _damage() -> void:
	var original := FileAccess.get_file_as_bytes(fixture)
	for kind in ["overlap", "phase", "history", "full"]:
		var bad := ConfigFile.new()
		bad.load(fixture)
		var section := "p51"
		if kind == "full":
			section = "p39"
			bad.set_value(section, "cleared", false)
		elif kind == "history":
			bad.set_value(section, "history_cabins", [])
		else:
			var saved: Array = bad.get_value(section, "poses")
			saved[0] = saved[1] if kind == "overlap" else Vector3i(-1, -1, 0)
			bad.set_value(section, "poses", saved)
		bad.save(fixture)
		var bytes := FileAccess.get_file_as_bytes(fixture)
		var rejected := Attempt.new(fixture, int(section.substr(1)))
		check(not rejected.started, "Reject invalid " + kind)
		rejected.restart()
		var neighbor := Attempt.new(fixture, 4)
		neighbor.restart()
		check(FileAccess.get_file_as_bytes(fixture) == bytes, "Preserve damaged " + kind + " across neighboring writes")
		var file := FileAccess.open(fixture, FileAccess.WRITE)
		file.store_buffer(original)
		file.close()


func _save_edges() -> void:
	var capped := Attempt.new("", 51)
	for step in 105:
		check(capped.hold_cabin(0), "Hold history action")
	capped._path = fixture
	capped._save()
	var restored := Attempt.new(fixture, 51)
	check(restored.started and restored.history.size() == 100, "Capped cabin history restores")
	check(restored.undo() and Attempt.new(fixture, 51).history.size() == 99, "Undo after capped history restores")
	var stale := Attempt.new(fixture, 4)
	var winner := Attempt.new(fixture, 4)
	winner.restart()
	for i in winner.level.pieces.size():
		var pose: Dictionary = winner.level.solution[winner.level.pieces[i].id]
		check(winner.move(i, Vector3i(pose.x, pose.y, pose.r)), "P04 solution")
	stale.restart()
	check(stale.cleared and Attempt.new(fixture, 4).cleared, "Stale instance restart preserves newer clear")
	var bytes := FileAccess.get_file_as_bytes(fixture)
	check(DirAccess.make_dir_absolute(fixture + ".tmp") == OK, "Create isolated failed-write fixture")
	check(stale.move(0, Vector3i.ZERO), "Failed save retains in-memory play")
	check(FileAccess.get_file_as_bytes(fixture) == bytes, "Failed temp write preserves original save")
	DirAccess.remove_absolute(fixture + ".tmp")


func _differential() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		return
	var cases: Array = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	for record in cases:
		var attempt := Attempt.new("", int(record.id))
		for step in record.steps:
			var accepted := false
			match step.action:
				"turn": accepted = attempt.turn_cabin(int(step.index))
				"hold": accepted = attempt.hold_cabin(int(step.index))
				"move": accepted = attempt.move(int(step.index), Vector3i(step.pose[0], step.pose[1], step.pose[2]))
				"undo": accepted = attempt.undo()
			check(accepted == step.accepted, "JS action result P%02d" % record.id)
			var expected: Array[Vector3i] = []
			for raw in step.poses:
				expected.append(Vector3i(raw[0], raw[1], raw[2]))
			check(attempt.poses == expected and attempt.held_cabin == int(step.held), "JS state parity P%02d" % record.id)
	print("Compared native actions against JS oracle for ", cases.size(), " levels")
