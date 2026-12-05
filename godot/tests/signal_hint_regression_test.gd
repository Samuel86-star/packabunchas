extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
var failures: Array[String] = []
var destination := ""

func _initialize() -> void:
	call_deferred("_run")

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() >= 2 and args[0] in ["refuse", "independent", "resume", "retry"]:
		_cold_worker(args[0], args[1])
	else:
		if not args.is_empty():
			destination = args[0]
			DirAccess.make_dir_recursive_absolute(destination)
		_prefixes()
		_persistence()
		for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
			for inset in [0, 34]:
				await _touch(dimensions, inset)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: translated prefixes, real turns, cold independent/refused/retried provenance, durable teaching and L3 UI gate, S11 fallback and S01 real viewport H turn")
	quit(int(not failures.is_empty()))

func _prefixes() -> void:
	for level in Attempt.levels():
		var a := Attempt.new("", level)
		for index in level.hintActions.size():
			var moved := Attempt.new("", level)
			moved.state = a.state.duplicate(true)
			for pose in moved.state.poses.values():
				pose.x += 17
				pose.y -= 9
			# A never-used tray card may face any direction.
			for id in level.deck:
				if not moved.state.poses.has(id) and not level.hintActions.any(func(step): return step.id == id):
					moved.state.turns[id] = (moved.state.turns[id] + 1) % 4
			var expected := a._native_action(level.hintActions[index])
			if expected.type == "place" and not moved.state.poses.is_empty():
				expected.x += 17
				expected.y -= 9
			var actual := moved.verified_hint()
			check(actual == expected, "%s prefix %d accepts translation and irrelevant tray turns" % [level.localId, index])
			check(a.act(a._native_action(level.hintActions[index])), "authored prefix advances")
	var invalid = Attempt.open("", 1)
	invalid.act({"type": "rotate", "id": "E"})
	check(invalid.verified_hint().is_empty() and not invalid.assisted, "Actual relevant turn rejects invalid suffix without recording assistance")

func _persistence() -> void:
	var base := "/tmp/signal-hint-regression-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(base)
	var path := base.path_join("cold.cfg")
	for mode in ["refuse", "resume"]:
		var output: Array = []
		var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_hint_regression_test.gd", "--", mode, path], output, true)
		check(code == 0, "Separate cold process %s: %s" % [mode, str(output)])
	var restored := Attempt.new(path, Attempt.levels()[2])
	check(restored.persisted_clear and restored.first_clear_assistance == "independent", "Refused unseen answer preserves independent first clear after cold restart")
	for scenario in ["independent", "retry"]:
		var cold_path := base.path_join(scenario + "-cold.cfg")
		for mode in (["independent", "resume"] if scenario == "independent" else ["refuse", "retry"]):
			var output: Array = []
			var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_hint_regression_test.gd", "--", mode, cold_path], output, true)
			check(code == 0, "Separate %s process %s: %s" % [scenario, mode, str(output)])
		var cold := Attempt.new(cold_path, Attempt.levels()[2])
		check(cold.persisted_clear and cold.first_clear_assistance == ("assisted" if scenario == "retry" else "independent"), "Reopened cold completion owns " + scenario)
	var a := Attempt.new(base.path_join("fresh.cfg"), Attempt.levels()[2])
	DirAccess.make_dir_absolute(a._path + ".tmp")
	check(a.verified_hint().is_empty() and not a.assisted, "No prior durable record plus refusal cannot reveal an untraceable answer")
	check(a.act({"type": "rotate", "id": "A"}), "Refusal never blocks free play")
	DirAccess.remove_absolute(a._path + ".tmp")
	check(not Attempt.new(a._path, a.level).started, "Unwritable fresh attempt leaves no false record")
	var legacy := ConfigFile.new()
	legacy.load(path)
	var record: Dictionary = legacy.get_value(Attempt.SECTION, "attempt")
	record.erase("assistance")
	record.erase("first_clear_assistance")
	legacy.set_value(Attempt.SECTION, "attempt", record)
	legacy.save(path)
	var bytes := FileAccess.get_file_as_bytes(path)
	check(Attempt.new(path, a.level).first_clear_assistance == "unknown" and Attempt.new(path, a.level).assistance == "unknown" and bytes == FileAccess.get_file_as_bytes(path), "Legacy record is neutral and read without mutation")
	record.first_clear_assistance = "fabricated"
	legacy.set_value(Attempt.SECTION, "attempt", record)
	legacy.save(path)
	bytes = FileAccess.get_file_as_bytes(path)
	var corrupt := Attempt.new(path, a.level)
	corrupt.restart()
	check(not corrupt.save_ok and bytes == FileAccess.get_file_as_bytes(path), "Invalid provenance preserves damaged bytes")
	var clean := Attempt.new(base.path_join("independent.cfg"), a.level)
	for step in clean.level.hintActions:
		clean.act(clean._native_action(step))
	clean.read()
	check(clean.first_clear_assistance == "independent", "Continuous no-answer play proves independent first clear")
	var receipt := clean.close_letter()
	check(clean.consume_receipt(receipt.completionId) and clean.restart(), "Signed first clear can replay")
	check(not clean.verified_hint().is_empty() and clean.assistance == "assisted", "Replay records its own revealed action")
	check(Attempt.new(clean._path, clean.level).first_clear_assistance == "independent", "Replay assistance cannot rewrite first-clear ownership")
	var assisted_clear := Attempt.new(base.path_join("assisted.cfg"), a.level)
	check(not assisted_clear.verified_hint().is_empty(), "Fresh writable attempt establishes evidence before revealing")
	DirAccess.make_dir_absolute(assisted_clear._path + ".tmp")
	check(assisted_clear.verified_hint().is_empty() and assisted_clear.assisted and assisted_clear.assistance == "assisted", "Another refused hint cannot erase assistance already shown")
	DirAccess.remove_absolute(assisted_clear._path + ".tmp")
	for step in assisted_clear.level.hintActions:
		assisted_clear.act(assisted_clear._native_action(step))
	assisted_clear.read()
	check(Attempt.new(assisted_clear._path, assisted_clear.level).first_clear_assistance == "assisted", "Revealed action persists assisted first clear")
	var first := Attempt.new(base.path_join("stale.cfg"), a.level)
	first.act({"type": "pan", "dx": 1, "dy": 0})
	var stale := Attempt.new(first._path, a.level)
	first.act({"type": "pan", "dx": 1, "dy": 0})
	bytes = FileAccess.get_file_as_bytes(first._path)
	check(stale.verified_hint().is_empty(), "Stale instance cannot reveal an unrecorded answer")
	check(not stale.save_ok and bytes == FileAccess.get_file_as_bytes(first._path), "Hint cannot overwrite a newer instance")

func _cold_worker(mode: String, path: String) -> void:
	var a := Attempt.new(path, Attempt.levels()[2])
	if mode in ["refuse", "independent"]:
		check(a.act({"type": "pan", "dx": 1, "dy": 0}), "create independent durable baseline")
		if mode == "refuse":
			var bytes := FileAccess.get_file_as_bytes(path)
			DirAccess.make_dir_absolute(path + ".tmp")
			check(a.verified_hint().is_empty() and not a.assisted and a.assistance == "independent" and not a.save_ok, "Refused write cannot reveal an answer or leave false assistance")
			check(FileAccess.get_file_as_bytes(path) == bytes, "Refused answer preserves durable baseline bytes")
	else:
		DirAccess.remove_absolute(path + ".tmp")
		check(a.assistance == "independent" and not a.assisted and not a.cleared, "Cold process preserves known unfinished independence")
		if mode == "retry":
			check(not a.verified_hint().is_empty() and a.save_ok, "Explicit retry reveals only after durable assistance")
			check(Attempt.new(path, a.level).assistance == "assisted", "Independent disk reader observes assisted before answer is used")
		for step in a.level.hintActions:
			check(a.act(a._native_action(step)), "cold completion action")
		var expected := "assisted" if mode == "retry" else "independent"
		check(a.read().saved and a.first_clear_assistance == expected, "cold first clear retains actual provenance")

func _touch(dimensions: Vector2i, inset: int) -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = dimensions
	board.begin(Attempt.open("", 1))
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - inset))
	board.set_active(true)
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	board._dismiss_hint()
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	var before: Dictionary = board.attempt.state.duplicate(true)
	var pick: Vector2 = board.paper_rect("H").intersection(board._paper_window.get_rect()).get_center()
	_tap(view, board._layer.get_global_transform() * pick)
	var label := "%d/%d H" % [dimensions.x, inset]
	check(board.selected == "H" and board._hint_level == 2, label + " selected through real viewport")
	check(board.turn_hit.size == Vector2(44, 44) and board._paper_window.get_rect().encloses(board.turn_hit), label + " 44px handle inside active paper window")
	check(not board.turn_hit.intersects(board._help) and board.turn_hit.has_point(board.turn_tab.get_center()), label + " whole target clears hint and includes icon")
	check(board.attempt.state == before, label + " temporary visibility never mutates game state")
	if not destination.is_empty() and DisplayServer.get_name() != "headless":
		await process_frame
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		check(view.get_texture().get_image().save_png(destination.path_join("S01-H-%d-%d.png" % [dimensions.x, inset])) == OK, "capture")
	_tap(view, board._layer.get_global_transform() * board.turn_tab.get_center())
	check(board.attempt.state.turns.H == (before.turns.H + 1) % 4 and board.selected == "H", label + " icon center rotates H exactly once")
	for id in before.turns:
		check(id == "H" or before.turns[id] == board.attempt.state.turns[id], label + " no adjacent card stolen")
	var fixtures: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-signal.json"))
	var checked_six := false
	for example in fixtures.levels[10].counterexamples:
		var a = Attempt.open("", 11)
		for step in example.actions:
			if step.type != "read":
				a.act(a._native_action(step))
		var report: Dictionary = a.inspect()
		if report.count == 6 and report.connected and report.bad.is_empty():
			checked_six = true
			board.begin(a)
			board._show_hint()
			board._advance_hint()
			check("".join(board._hint_lines()).contains("可撤销"), "S11 connected six-card detour offers actionable adjustment")
			check(a.verified_hint().is_empty(), "S11 dead end never receives an unchecked action")
	check(checked_six, "S11 connected-six fallback fixture was exercised")
	var unwritable := "/tmp/signal-teaching-refusal-%d-%d-%d.cfg" % [OS.get_process_id(), dimensions.x, inset]
	DirAccess.make_dir_absolute(unwritable + ".tmp")
	board.begin(Attempt.new(unwritable, Attempt.levels()[0]))
	check(not board._tutorial_target() and not board.attempt.assisted, "S01 cannot reveal teaching before any evidence can be saved")
	check(board._status_copy.contains("稍后再试"), "Teaching refusal offers a gentle retry message")
	await _capture(view, "teaching-refused-%d-%d" % [dimensions.x, inset])
	DirAccess.remove_absolute(unwritable + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 2 and not board.attempt.assisted, "Teaching refusal keeps light hints available without assistance")
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 3 and not board._hint_step.is_empty() and board.attempt.assisted, "Explicit UI request retries blocked teaching as a concrete hint")
	check(Attempt.new(unwritable, board.attempt.level).assistance == "assisted", "Retried teaching answer is already durable")
	var writable := unwritable + ".writable"
	board.begin(Attempt.new(writable, Attempt.levels()[0]))
	check(board._tutorial_target() and Attempt.new(writable, board.attempt.level).assistance == "assisted", "First teaching appears only after durable assisted record")
	var path := unwritable + ".l3"
	var a := Attempt.new(path, Attempt.levels()[2])
	a.act({"type": "pan", "dx": 1, "dy": 0})
	var bytes := FileAccess.get_file_as_bytes(path)
	board.begin(a)
	DirAccess.make_dir_absolute(path + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 2 and not a.assisted, "L1/L2 remain usable during durable refusal")
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 2 and board._hint_step.is_empty() and board._hint_before.is_empty() and board.selected.is_empty(), "Refused L3 leaves no answer, ghost or selected answer card")
	check(not a.assisted and a.assistance == "independent" and bytes == FileAccess.get_file_as_bytes(path), "Refused L3 rolls back provenance and preserves bytes")
	check(board._status_copy.contains("稍后再试") and board._targets.NextHint.visible, "L3 refusal keeps visible retry and gentle message")
	await _capture(view, "L3-refused-%d-%d" % [dimensions.x, inset])
	DirAccess.remove_absolute(path + ".tmp")
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 3 and not board._hint_step.is_empty() and board._status_copy.is_empty(), "Explicit UI retry reveals verified answer and clears failure copy")
	check(Attempt.new(path, a.level).assistance == "assisted", "Retried L3 is durable on independent disk read")
	await _capture(view, "L3-retried-%d-%d" % [dimensions.x, inset])
	_tap(view, board._targets.CloseHint.get_global_rect().get_center())
	bytes = FileAccess.get_file_as_bytes(path)
	DirAccess.make_dir_absolute(path + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	check(board._hint_level == 2 and board._hint_step.is_empty() and board._hint_before.is_empty() and board.selected.is_empty(), "Reopening a cached answer also requires durable write; refusal removes display markers")
	check(a.assisted and a.assistance == "assisted" and FileAccess.get_file_as_bytes(path) == bytes, "Cached-answer refusal preserves already confirmed assistance and disk bytes")
	check(board._status_copy.contains("稍后再试"), "Cached-answer refusal offers explicit retry")
	DirAccess.remove_absolute(path + ".tmp")
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._hint_level == 3 and not board._hint_step.is_empty() and Attempt.new(path, a.level).assistance == "assisted", "Previously seen answer can be explicitly retried and reread from disk")
	var cached: Dictionary = board._hint_step.duplicate(true)
	_tap(view, board._targets.CloseHint.get_global_rect().get_center())
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	check(board._hint_level == 3 and board._hint_step == cached, "Writable reopening preserves direct review of the current step")
	board.free()
	view.free()
	await process_frame

func _tap(view: Viewport, at: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = at
		event.index = 0
		event.pressed = pressed
		view.push_input(event, true)

func _capture(view: SubViewport, label: String) -> void:
	if destination.is_empty() or DisplayServer.get_name() == "headless":
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(view.get_texture().get_image().save_png(destination.path_join(label + ".png")) == OK, label + " capture")
