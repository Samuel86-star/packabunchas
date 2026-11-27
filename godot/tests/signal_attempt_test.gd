extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var failures: Array[String] = []
var fixture := "/tmp/signal-attempt-%d.cfg" % OS.get_process_id()
var catalog: Dictionary


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func place(attempt, id: String, x: int, y: int) -> bool:
	return attempt.act({"type": "place", "id": id, "x": x, "y": y})


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		catalog = (load("res://assets/signal-play/s01.tres") as JSON).data
	else:
		catalog = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	_geometry()
	_diagnostics()
	_progress()
	_corruption()
	DirAccess.remove_absolute(fixture)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: S01 geometry, mixed diagnostics, witness, undo/resume, first-clear receipts, save corruption/failure/stale protection")
	quit(0 if failures.is_empty() else 1)


func _geometry() -> void:
	var a := Attempt.new("", catalog)
	check(a.inspect().count == 4 and a.inspect().bad.is_empty(), "Authored four-card initial chain")
	check(a.shape("E", 1) == [{"x": 2, "y": 0, "v": 1}, {"x": 2, "y": 1, "v": 4}, {"x": 1, "y": 0, "v": 2}, {"x": 1, "y": 1, "v": 0}, {"x": 0, "y": 0, "v": 3}, {"x": 0, "y": 1, "v": 5}], "Rotate all six actual symbols clockwise")
	var before: Dictionary = a.state.duplicate(true)
	check(not place(a, "E", 0, 0) and a.state == before and a.history.is_empty(), "Overlap preserves committed board/history")
	check(place(a, "E", -100, -100), "Negative offscreen coordinates remain valid")
	check(a.act({"type": "rotate", "id": "E"}), "Placed card rotates")
	check(a.act({"type": "return", "id": "E"}) and a.state.turns.E == 1, "Return preserves orientation")
	check(a.undo() and a.state.poses.E.r == 1, "Undo restores returned card")
	var blocked := Attempt.new("", catalog)
	check(place(blocked, "E", 2, 0), "Adjacent card may have mismatching seam")
	var size: int = blocked.history.size()
	check(not blocked.act({"type": "rotate", "id": "A"}) and blocked.history.size() == size and blocked.state.turns.A == 0, "Blocked rotation preserves history/turn")
	check(a._valid_state(a.state), "Actions maintain valid native state")


func _diagnostics() -> void:
	var a := Attempt.new("", catalog)
	check(place(a, "H", 0, 12), "Formal one-symbol counterexample placement")
	var report: Dictionary = a.inspect()
	check(report.bad.size() == 1 and report.bad[0].contacts.size() == 2 and report.bad[0].contacts.filter(func(c): return c.match).size() == 1, "Counterexample compares both contact symbols")
	check(a.read().kind == "count", "Count outranks symbol defect")
	check(place(a, "E", 20, 20) and place(a, "F", 30, 30), "Seven mixed cards")
	check(a.read().kind == "symbols", "Symbols outrank disconnected groups")
	check(place(a, "F", 22, 20), "Add three-contact E/F defect after earlier D/H symbol defect")
	check(a.read().kind == "length", "Contact length outranks earlier symbol mismatch")
	check(a.act({"type": "return", "id": "H"}) and place(a, "G", 40, 40), "Remove symbol defect")
	check(place(a, "F", 30, 30) and a.read().kind == "groups", "Seven cards with no bad seam still need connection")
	check(place(a, "H", 50, 50) and a.read().message == "收回 1 张", "More than seven is rejected")


func _solve(a) -> void:
	for action in catalog.witness:
		if action.type != "read":
			check(place(a, action.id, int(action.x), int(action.y)), "Formal witness " + action.id)


func _progress() -> void:
	var a := Attempt.new(fixture, catalog)
	a.set_tutorial_step(2)
	a.mark_assisted()
	check(place(a, "E", 0, 12), "Save first move")
	check(a.act({"type": "pan", "dx": -3, "dy": 7}), "Save viewport")
	var resumed := Attempt.new(fixture, catalog)
	check(resumed.started and resumed.state == a.state and resumed.history.size() == 1 and resumed.tutorial_step == 2 and resumed.assisted, "Resume pose, history, viewport, tutorial and assistance")
	check(resumed.undo() and resumed.state.camera == {"x": -3, "y": 7} and resumed.tutorial_step == 2, "Undo preserves viewport and tutorial")
	_solve(resumed)
	check(not resumed.cleared and resumed.inspect().ok, "Seven valid cards await explicit read")
	check(resumed.read().firstClear and resumed.letter_pending and resumed.cleared, "First clear committed at read")
	check(not resumed.read().firstClear, "Repeated read does not repeat first clear")
	var saved := Attempt.new(fixture, catalog)
	check(saved.letter_pending and saved.cleared and saved.inspect().ok, "Interrupted success resumes pending letter")
	var receipt: Dictionary = saved.close_letter()
	check(receipt.firstClear and receipt.station == "signal" and receipt == saved.close_letter(), "Repeated close returns same receipt")
	var route := Attempt.new(fixture, catalog)
	check(route.consume_receipt(receipt.completionId) and not route.consume_receipt(receipt.completionId), "Receipt consumes exactly once")
	check(not Attempt.new(fixture, catalog).consume_receipt(receipt.completionId), "Receipt consumption survives restart")
	route.restart()
	_solve(route)
	check(not route.read().firstClear and route.completion_id == receipt.completionId, "Replay retains completion identity without first-clear grant")
	check(not route.close_letter().firstClear, "Replay receipt has no first-clear effect")
	var stale := Attempt.new(fixture, catalog)
	route.restart()
	var bytes := FileAccess.get_file_as_bytes(fixture)
	stale.restart()
	check(not stale.save_ok and bytes == FileAccess.get_file_as_bytes(fixture), "Stale instance cannot overwrite newer progress")
	check(DirAccess.make_dir_absolute(fixture + ".tmp") == OK, "Create failing write fixture")
	check(place(route, "E", 0, 12) and not route.save_ok and bytes == FileAccess.get_file_as_bytes(fixture), "Failed atomic save retains previous bytes and allows play")
	DirAccess.remove_absolute(fixture + ".tmp")
	# Capped histories retain a valid truncated chain after repeated undo/save.
	DirAccess.remove_absolute(fixture)
	var capped := Attempt.new(fixture, catalog)
	for i in 105:
		check(capped.act({"type": "rotate", "id": "I"}), "Capped-history rotation")
	var cap_resume := Attempt.new(fixture, catalog)
	check(cap_resume.started and cap_resume.history.size() == 100 and cap_resume.undo(), "Capped history restores and undoes")


func _corruption() -> void:
	var original := FileAccess.get_file_as_bytes(fixture)
	for kind in ["pose", "history", "camera", "report", "victory", "type"]:
		var file := ConfigFile.new()
		file.load(fixture)
		var data: Dictionary = file.get_value(Attempt.SECTION, "attempt")
		match kind:
			"pose": data.state.poses.B = data.state.poses.A.duplicate()
			"history": data.history[0].turns.A = 3
			"camera": data.state.camera.x = "invalid"
			"report": data.state.report = {"ok": true}
			"victory": data.cleared = true
			"type": data.state.poses.A = {"x": 0, "y": 0, "r": "zero"}
		file.set_value(Attempt.SECTION, "attempt", data)
		file.save(fixture)
		var bytes := FileAccess.get_file_as_bytes(fixture)
		var rejected := Attempt.new(fixture, catalog)
		check(not rejected.started and not rejected.save_ok, "Reject corrupted " + kind)
		rejected.restart()
		check(bytes == FileAccess.get_file_as_bytes(fixture), "Preserve corrupted " + kind)
		var writer := FileAccess.open(fixture, FileAccess.WRITE)
		writer.store_buffer(original)
		writer.close()
