extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
var failures: Array[String] = []
var destination := ""
var base := "/tmp/signal-hint-regression-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() >= 2 and args[0] in ["refuse", "independent", "resume", "retry"]:
		_cold_worker(args[0], args[1])
	else:
		if not args.is_empty():
			destination = args[0]
			DirAccess.make_dir_recursive_absolute(destination)
		DirAccess.make_dir_recursive_absolute(base)
		_prefixes()
		_persistence()
		for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
			for inset in [0, 34]:
				await _touch(dimensions, inset)
	_finish()


func _finish() -> void:
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: signal read-only translated prefixes, cold provenance, S01 historical facts, refusal/retry and zero-write replay")
	quit(0 if failures.is_empty() else 1)


func _prefixes() -> void:
	for level in Attempt.levels():
		var a = Attempt.new("", level)
		for index in level.hintActions.size() + 1:
			var moved = Attempt.new("", level)
			moved.state = a.state.duplicate(true)
			for pose in moved.state.poses.values():
				pose.x += 17
				pose.y -= 9
			for id in level.deck:
				if not moved.state.poses.has(id) and not level.hintActions.any(func(step): return step.id == id):
					moved.state.turns[id] = (moved.state.turns[id] + 1) % 4
			var geometry: Dictionary = moved.state.duplicate(true)
			var history: Array = moved.history.duplicate(true)
			var offset := {"x": 17, "y": -9} if not moved.state.poses.is_empty() else {"x": 0, "y": 0}
			var suffix: Array = moved.merged_actions(level.hintActions.slice(index), offset)
			var ready: Dictionary = moved.gesture_preflight()
			var opening: bool = moved.state.poses.is_empty() and index == 0
			var expected_remaining := suffix.size() - (3 if level.localId == "S23" and opening else (1 if opening else 0))
			var gate := 1 if moved.merged_actions(level.hintActions).size() == 2 else 2
			if expected_remaining <= gate:
				check(ready.get("reason") == "finish" and ready.get("remaining") == expected_remaining, "%s prefix %d protects merged ending" % [level.localId, index])
			else:
				check(ready.get("ok", false) and ready.remaining == expected_remaining, "%s prefix %d reports merged R" % [level.localId, index])
				if opening:
					check(ready.action.get("type") == "opening_pair" and ready.action.get("placements", []).size() == 2, "%s empty opening teaches a pair" % level.localId)
				elif not suffix.is_empty() and ready.get("ok", false):
					_check_action(ready.action, suffix[0], "%s prefix %d" % [level.localId, index])
			check(moved.state == geometry and moved.history == history and not moved.assisted, "%s prefix %d preflight is read-only" % [level.localId, index])
			if index < level.hintActions.size():
				check(a.act(a._native_action(level.hintActions[index])), "authored prefix advances")
			else:
				check(a.inspect().ok, "authored witness reaches victory")


func _check_action(actual: Dictionary, expected: Dictionary, label: String) -> void:
	check(actual.get("type") == expected.get("type") and actual.get("id") == expected.get("id"), label + " action identity")
	if expected.get("type") == "place":
		check(int(actual.get("x")) == int(expected.get("x")) and int(actual.get("y")) == int(expected.get("y")), label + " translated landing")
	elif expected.get("type") == "rotate":
		check(int(actual.get("turns")) == int(expected.get("turns")), label + " merged turn count")


func _persistence() -> void:
	var path := base.path_join("cold.cfg")
	for mode in ["refuse", "resume"]:
		var output: Array = []
		var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_hint_regression_test.gd", "--", mode, path], output, true)
		check(code == 0, "Separate cold process %s: %s" % [mode, str(output)])
	var restored = Attempt.new(path, Attempt.levels()[2])
	check(restored.persisted_clear and restored.first_clear_assistance == "independent", "Refused unseen gesture preserves independent first clear")
	for scenario in ["independent", "retry"]:
		var cold_path := base.path_join(scenario + "-cold.cfg")
		for mode in (["independent", "resume"] if scenario == "independent" else ["refuse", "retry"]):
			var output: Array = []
			var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_hint_regression_test.gd", "--", mode, cold_path], output, true)
			check(code == 0, "Separate %s process %s: %s" % [scenario, mode, str(output)])
		var cold = Attempt.new(cold_path, Attempt.levels()[2])
		check(cold.persisted_clear and cold.first_clear_assistance == ("assisted" if scenario == "retry" else "independent"), "Reopened completion owns " + scenario)
	var replay = Attempt.new(base.path_join("replay.cfg"), Attempt.levels()[2])
	for step in replay.level.hintActions:
		replay.act(replay._native_action(step))
	replay.read()
	var receipt: Dictionary = replay.close_letter()
	check(replay.consume_receipt(receipt.completionId) and replay.restart(), "Signed independent clear can replay")
	check(replay.request_gesture().get("state") == "authorized" and replay.assistance == "assisted", "Replay records its own assisted attempt")
	check(Attempt.new(replay._path, replay.level).first_clear_assistance == "independent", "Replay assistance cannot rewrite first clear")
	var stale = Attempt.new(replay._path, replay.level)
	check(replay.act({"type": "pan", "dx": 1, "dy": 0}), "Advance replay instance")
	var bytes := FileAccess.get_file_as_bytes(replay._path)
	check(stale.request_gesture().get("reason") == "ownership", "Stale instance cannot reveal")
	check(FileAccess.get_file_as_bytes(replay._path) == bytes, "Stale instance preserves newer bytes")
	var legacy := ConfigFile.new()
	legacy.load(path)
	var record: Dictionary = legacy.get_value(Attempt.SECTION, "attempt")
	record.erase("assistance")
	record.erase("first_clear_assistance")
	legacy.set_value(Attempt.SECTION, "attempt", record)
	legacy.save(path)
	bytes = FileAccess.get_file_as_bytes(path)
	check(Attempt.new(path, restored.level).first_clear_assistance == "unknown" and Attempt.new(path, restored.level).assistance == "unknown" and bytes == FileAccess.get_file_as_bytes(path), "Legacy provenance remains unknown without eager mutation")
	record.first_clear_assistance = "fabricated"
	legacy.set_value(Attempt.SECTION, "attempt", record)
	legacy.save(path)
	bytes = FileAccess.get_file_as_bytes(path)
	var corrupt = Attempt.new(path, restored.level)
	corrupt.restart()
	check(not corrupt.save_ok and bytes == FileAccess.get_file_as_bytes(path), "Invalid provenance preserves damaged bytes")


func _cold_worker(mode: String, path: String) -> void:
	var a = Attempt.new(path, Attempt.levels()[2])
	if mode in ["refuse", "independent"]:
		check(a.act({"type": "pan", "dx": 1, "dy": 0}), "Create independent durable baseline")
		if mode == "refuse":
			var bytes := FileAccess.get_file_as_bytes(path)
			DirAccess.make_dir_absolute(path + ".tmp")
			check(a.request_gesture().get("reason") == "save_failed" and not a.assisted and a.assistance == "independent", "Refused write cannot reveal or mark assistance")
			check(FileAccess.get_file_as_bytes(path) == bytes, "Refused request preserves bytes")
	else:
		DirAccess.remove_absolute(path + ".tmp")
		check(a.assistance == "independent" and not a.assisted and not a.cleared, "Cold process preserves known unfinished independence")
		if mode == "retry":
			check(a.request_gesture().get("state") == "authorized" and a.save_ok, "Explicit retry reveals after durable authorization")
			check(Attempt.new(path, a.level).assistance == "assisted", "Independent reader sees assisted before animation")
		for step in a.level.hintActions:
			check(a.act(a._native_action(step)), "Cold completion action")
		var expected := "assisted" if mode == "retry" else "independent"
		check(a.read().saved and a.first_clear_assistance == expected, "Cold first clear retains actual provenance")
	_finish()


func _touch(dimensions: Vector2i, inset: int) -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = dimensions
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	var teaching_path := base.path_join("teaching-%d-%d.cfg" % [dimensions.x, inset])
	board.begin(Attempt.new(teaching_path, Attempt.levels()[0]))
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - inset))
	board.set_active(true)
	check(board._tutorial_target() and not board.attempt.assisted and board.attempt.gesture.total_used == 0, "S01 automatic teaching is free")
	check(not FileAccess.file_exists(teaching_path), "Automatic teaching performs no durable write")
	board._dismiss_hint()
	var before: Dictionary = board.attempt.state.duplicate(true)
	_tap(view, board._layer.get_global_transform() * board.paper_rect("H").intersection(board._paper_window.get_rect()).get_center())
	var label := "%d/%d H" % [dimensions.x, inset]
	check(board.selected == "H", label + " selected through real viewport")
	check(board.turn_hit.size == Vector2(44, 44) and board._paper_window.get_rect().encloses(board.turn_hit), label + " 44px handle inside paper window")
	check(board.attempt.state == before, label + " selection never mutates geometry")
	_tap(view, board._layer.get_global_transform() * board.turn_tab.get_center())
	check(board.attempt.state.turns.H == 1, label + " real knob rotates exactly once")
	var path := base.path_join("ui-retry-%d-%d.cfg" % [dimensions.x, inset])
	var a = Attempt.new(path, Attempt.levels()[2])
	a.act({"type": "pan", "dx": 1, "dy": 0})
	board.begin(a)
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - inset))
	board.set_active(true)
	var bytes := FileAccess.get_file_as_bytes(path)
	DirAccess.make_dir_absolute(path + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	check(board._gesture_copy == Attempt.HINT_SAVE_RETRY and board._hint_step.is_empty() and not a.assisted, label + " refusal shows retry note without answer")
	check(FileAccess.get_file_as_bytes(path) == bytes, label + " refusal preserves bytes")
	await _capture(view, "refused-%d-%d" % [dimensions.x, inset])
	DirAccess.remove_absolute(path + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(board._gesture_paint.visible and a.assisted and Attempt.new(path, a.level).assistance == "assisted", label + " explicit retry is durable before display")
	await _capture(view, "retried-%d-%d" % [dimensions.x, inset])
	bytes = FileAccess.get_file_as_bytes(path)
	var writes: int = a.gesture_write_count
	DirAccess.make_dir_absolute(path + ".tmp")
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	await process_frame
	check(board._gesture_paint.visible and a.gesture_write_count == writes and FileAccess.get_file_as_bytes(path) == bytes, label + " presented replay needs zero writes even while storage is blocked")
	DirAccess.remove_absolute(path + ".tmp")
	var historical = Attempt.new(base.path_join("historical-%d-%d.cfg" % [dimensions.x, inset]), Attempt.levels()[0])
	check(historical.mark_assisted(), "Seed historical assisted fact")
	for step in historical.level.hintActions:
		historical.act(historical._native_action(step))
	check(historical.read().firstClear and historical.first_clear_assistance == "assisted", "Historical first clear is assisted")
	var historical_bytes := FileAccess.get_file_as_bytes(historical._path)
	board.begin(historical)
	check(historical.assisted and historical.first_clear_assistance == "assisted" and FileAccess.get_file_as_bytes(historical._path) == historical_bytes, "S01 redesign never rewrites old assistance or first-clear history")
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
