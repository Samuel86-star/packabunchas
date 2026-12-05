extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
var failures: Array[String] = []
var fixture_dir := "/tmp/signal-free-hints-%d" % OS.get_process_id()

func _initialize() -> void:
	call_deferred("_run")

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)

func _run() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "cold":
		var cold := Attempt.new(args[1], Attempt.levels()[2])
		check(cold.hints_remaining() == 0 and cold.verified_hint().is_empty(), "Cold process retains exhausted quota")
		check(cold.restart() and not cold.verified_hint().is_empty() and cold.hints_remaining() == 0, "Cold replay of known step is free")
	else:
		DirAccess.make_dir_recursive_absolute(fixture_dir)
		_persistence()
		for size in [Vector2i(320, 568), Vector2i(390, 844)]:
			await _ui(size, args[0] if not args.is_empty() else "")
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: signal three new hints, repeat/undo/restart/cold persistence, refusal/stale/corruption, normal mode and live two-size UI")
	quit(int(not failures.is_empty()))

func _persistence() -> void:
	var level: Dictionary = Attempt.levels()[2]
	var path := fixture_dir.path_join("quota.cfg")
	var a := Attempt.new(path, level)
	check(a.mark_assisted() and a.hints_remaining() == 3, "Automatic teaching provenance does not charge")
	for index in 3:
		var before: Dictionary = a.state.duplicate(true)
		var hint := a.verified_hint()
		check(not hint.is_empty() and a.hints_remaining() == 2 - index and a.state == before, "New hint charges once without moving cards")
		check(a.verified_hint() == hint and a.hints_remaining() == 2 - index, "Unchanged board review is free")
		check(a.act(hint) and a.undo(), "Real hinted move and undo remain available")
		check(a.verified_hint() == hint and a.hints_remaining() == 2 - index, "Undo replay is free")
		check(a.act(hint), "Hint remains a manual action")
	check(a.verified_hint().is_empty() and a.last_message == Attempt.HINTS_EXHAUSTED, "Fourth new hint is blocked with feedback")
	var output: Array = []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_free_hint_test.gd", "--", "cold", path], output, true)
	check(code == 0, "Independent cold process: " + str(output))
	a = Attempt.new(path, level)
	check(a.restart() and a.hints_remaining() == 0 and not a.verified_hint().is_empty(), "Restart keeps quota and known answer review")
	var other = Attempt.open(fixture_dir.path_join("neighbor"), 4)
	check(other.hints_remaining() == 3, "Neighbor level owns a fresh quota")
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	a = Attempt.new(path, level)
	for step in level.hintActions:
		check(not a.verified_hint().is_empty() and a.act(a._native_action(step)), "Normal mode loads preview save and has unchanged hint access")
	check(a.hints_remaining() == 0, "Normal mode preserves preview ledger")
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var refused_path := fixture_dir.path_join("refused.cfg")
	var refused := Attempt.new(refused_path, level)
	refused.act({"type": "pan", "dx": 1, "dy": 0})
	var bytes := FileAccess.get_file_as_bytes(refused_path)
	DirAccess.make_dir_absolute(refused_path + ".tmp")
	check(refused.verified_hint().is_empty() and refused.hints_remaining() == 3 and not refused.assisted, "Refused save neither reveals nor charges")
	check(bytes == FileAccess.get_file_as_bytes(refused_path), "Refused save preserves prior bytes")
	DirAccess.remove_absolute(refused_path + ".tmp")
	var stale := Attempt.new(refused_path, level)
	check(not refused.verified_hint().is_empty() and refused.hints_remaining() == 2, "Retry commits exactly once")
	check(stale.verified_hint().is_empty() and stale.hints_remaining() == 3, "Stale writer cannot reveal or decrement")
	var malformed := ConfigFile.new()
	malformed.load(refused_path)
	var record: Dictionary = malformed.get_value("signal", "attempt")
	record.free_hint_steps = [0, 0]
	malformed.set_value("signal", "attempt", record)
	malformed.save(refused_path)
	bytes = FileAccess.get_file_as_bytes(refused_path)
	var broken := Attempt.new(refused_path, level)
	check(not broken.save_ok and broken.verified_hint().is_empty() and bytes == FileAccess.get_file_as_bytes(refused_path), "Invalid ledger is protected without overwriting")
	var deviated := Attempt.new("", level)
	deviated.act({"type": "place", "id": "F", "x": 100, "y": 100})
	check(deviated.verified_hint().is_empty() and deviated.hints_remaining() == 3, "Unavailable concrete step does not charge")

func _ui(dimensions: Vector2i, destination: String) -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = dimensions
	board.begin(Attempt.new("", Attempt.levels()[0]))
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - 34))
	board.set_active(true)
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	check(board._tutorial_target() and board.attempt.hints_remaining() == 3, "Automatic live teaching is free")
	board.begin(Attempt.new("", Attempt.levels()[2]))
	check(board._targets.Hint.accessibility_name == "提示 3/3", "Visible initial remaining count")
	for index in 3:
		_tap(view, board._targets.Hint.get_global_rect().get_center())
		_tap(view, board._targets.NextHint.get_global_rect().get_center())
		_tap(view, board._targets.NextHint.get_global_rect().get_center())
		check(board._hint_level == 3 and board.attempt.hints_remaining() == 2 - index, "Real touch requests charge only concrete hints")
		check(board.attempt.act(board._hint_step), "Hint is manually executable")
		board._update_after_move("")
		board._dismiss_hint()
		# A second legal manual action leaves the completed hint behind.
		if index < 2:
			var next_step: Dictionary = board.attempt.level.hintActions[2 * index + 1]
			check(board.attempt.act(board.attempt._native_action(next_step)), "Player continues independently")
			board._update_after_move("")
	# Restart retains the ledger; replay the authored prefix to an unseen step.
	board.attempt.restart()
	for index in 5:
		board.attempt.act(board.attempt._native_action(board.attempt.level.hintActions[index]))
	board.begin(board.attempt)
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	_tap(view, board._targets.NextHint.get_global_rect().get_center())
	check(board._status_copy == Attempt.HINTS_EXHAUSTED and board._hint_step.is_empty(), "Exhaustion is visible without leaking a fourth answer")
	check(board._targets.Hint.accessibility_name == "提示 0/3" and not board._targets.Hint.disabled, "Remaining count stays visible and interactive")
	if not destination.is_empty() and DisplayServer.get_name() != "headless":
		DirAccess.make_dir_recursive_absolute(destination)
		await process_frame
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		check(view.get_texture().get_image().save_png(destination.path_join("signal-exhausted-%d.png" % dimensions.x)) == OK, "Runtime capture")
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	board._refresh()
	check(board._targets.Hint.accessibility_name == "提示", "Disabled preview mode preserves original label")
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	board.free()
	view.free()

func _tap(view: Viewport, point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.index = 0
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)
