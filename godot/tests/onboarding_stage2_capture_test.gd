extends "res://tests/onboarding_boot_test.gd"
## Native rendered evidence for the second-stage onboarding paths.


class CaptureBoot:
	extends "res://app/boot.gd"
	var fail_first := false
	var before_finish := Callable()

	func _show_packing_board(id: int, replay: bool, continuing := false) -> void:
		if _packing_direct and fail_first:
			fail_first = false
			return
		await super._show_packing_board(id, replay, continuing)

	func _finish_direct_arrival(request: int) -> void:
		if before_finish.is_valid():
			await before_finish.call()
		super._finish_direct_arrival(request)


var capture_root := ""
var scenario_root := ""
var capture_view: SubViewport
var trace: Array[Dictionary] = []
var scenario_started := 0
var captured := 0


func _capture_foreground() -> void:
	# Optional only for uninterrupted desktop recordings. Lifecycle tests run separately.
	if "--capture-foreground" not in OS.get_cmdline_user_args():
		return
	process_frame.connect(func():
		if not is_instance_valid(capture_view):
			return
		for child in capture_view.get_children():
			if child.has_method("phase_name"):
				if child._paused:
					child.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
				if not child._focused:
					child.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN))


func _run() -> void:
	_capture_foreground()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			capture_root = arg.trim_prefix("--capture=")
	if capture_root.is_empty():
		check(false, "capture requires --capture=<external-directory>")
		quit(1)
		return
	DirAccess.make_dir_recursive_absolute(capture_root)
	if DisplayServer.get_name() == "headless":
		printerr("capture requires a real display")
		quit(1)
		return
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for reduced in [false, true]:
			capture_view = SubViewport.new()
			capture_view.size = dimensions
			capture_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(capture_view)
			var mode := "reduced" if reduced else "normal"
			var prefix := "%dx%d/%s" % [dimensions.x, dimensions.y, mode]
			await continuous_capture(prefix + "/continuous", reduced)
			await unfinished_capture(prefix + "/unfinished", reduced)
			await failure_capture(prefix + "/failure-retry", reduced)
			capture_view.queue_free()
			await process_frame
	await create_timer(0.25).timeout
	check(captured == 56, "all 56 stage 2 samples were written")
	_remove(fixture_root)
	for failure in failures:
		print("FAIL: ", failure)
	print("ONBOARDING_STAGE2_CAPTURE failures=", failures.size())
	quit(0 if failures.is_empty() else 1)


func new_boot(folder: String, reduced: bool, loading_label: String, fail_first := false) -> Control:
	DirAccess.make_dir_recursive_absolute(folder)
	var boot := BootScene.instantiate()
	boot.set_script(CaptureBoot)
	isolate(boot, folder)
	boot.reduced_motion = reduced
	boot.fail_first = fail_first
	var requests: Array[String] = []
	boot.set_meta("capture_requests", requests)
	boot.resource_requested.connect(func(key: String): requests.append(key))
	boot.before_finish = func():
		check(not boot._packing_board._active and not boot._direct_playable,
			"loading still shields the real board: " + loading_label)
		if reduced:
			await _shot(boot, loading_label)
		else:
			# At animation_finished the viewport still contains the last rendered loading frame.
			var motion := boot._loading.get_node("Motion") as AnimationPlayer
			check(motion.assigned_animation == &"arrive_direct" and is_equal_approx(
				motion.get_animation(&"arrive_direct").length, 0.25), "direct release uses arrive_direct")
			check(not boot._backdrop.visible and not boot._lobby_grade.visible,
				"direct arrival hides dock backdrop and lobby grade: " + loading_label)
			_save_frame(boot, loading_label)
	capture_view.add_child(boot)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	return boot


func begin_scenario(relative: String) -> void:
	scenario_root = capture_root.path_join(relative)
	DirAccess.make_dir_recursive_absolute(scenario_root)
	trace = []
	scenario_started = Time.get_ticks_msec()


func continuous_capture(relative: String, reduced: bool) -> void:
	begin_scenario(relative)
	var folder := fixture_root.path_join(relative.replace("/", "-"))
	var boot := await new_boot(folder, reduced, "00-loading-last")
	if not await until(func(): return boot.get("_direct_playable") == true):
		check(false, "capture reaches playable P01")
		await end_scenario(boot)
		return
	await _shot(boot, "01-p01-ready")
	var board := boot.get_node_or_null("PackingBoard") as Control
	if board == null:
		check(false, "capture has the formal P01 board")
		await end_scenario(boot)
		return
	var origin: Vector2 = board.piece_bounds(0).get_center()
	var target: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	HomeInput.mouse(capture_view, origin, true)
	var motion := InputEventMouseMotion.new()
	motion.position = target
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	capture_view.push_input(motion, true)
	await _shot(boot, "02-first-drag")
	HomeInput.mouse(capture_view, target, false)
	await _shot(boot, "03-first-drop")
	check(board.attempt.placed_count() == 1, "capture first real drop commits")
	for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", 1).witness.slice(1):
		check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board), "capture completes P01")
	board._takeoff_motion.advance(20.0)
	check(await until(func(): return int(boot._packing_attempt.level.id) == 2 and not boot._packing_continuing), "capture reaches P02")
	await _shot(boot, "04-p02")
	for id in [2, 3]:
		board = boot.get_node("PackingBoard") as Control
		for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", id).witness:
			check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board), "capture advances P%02d" % id)
		board._takeoff_motion.advance(20.0)
		check(await until(func(): return int(boot._packing_attempt.level.id) == id + 1 and not boot._packing_continuing),
			"capture advances after P%02d" % id)
	check(await until(func(): return boot._packing_board._active), "P04 accepts real Back")
	await _shot(boot, "05-p04")
	board = boot.get_node("PackingBoard") as Control
	var back := board.get_node("Back") as Button
	HomeInput.mouse(capture_view, back.get_global_rect().get_center(), true)
	HomeInput.mouse(capture_view, back.get_global_rect().get_center(), false)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree() and not boot._return_active and boot._route_transition == null),
		"capture P04 returns Home")
	await _shot(boot, "06-home-p04")
	var home := boot.get_node_or_null("Stage/Home") as Control
	check(home != null and home.station_tag_text(&"packing") == "续玩第 4 关", "capture Home shows P04 continuation")
	check(await until(func(): return boot._journey_summaries.size() == 5), "capture Home verifies station summaries")
	if home == null:
		await end_scenario(boot)
		return
	JourneyFixture.enter_station_fixture(boot, capture_view, &"signal")
	check(await until(func(): return boot.get("_station_route") != null and not boot._return_active and boot._route_transition == null), "capture chooses Signal map")
	if boot._station_route == null:
		await end_scenario(boot)
		return
	boot._station_route.level_requested.emit(1)
	check(await until(func(): return boot.get("_signal_board") != null and boot._signal_board.visible), "capture enters Signal play")
	await _shot(boot, "07-signal")
	await end_scenario(boot)


func unfinished_capture(relative: String, reduced: bool) -> void:
	begin_scenario(relative)
	var folder := fixture_root.path_join(relative.replace("/", "-"))
	var boot := await new_boot(folder, reduced, "00-loading-last")
	if not await until(func(): return boot.get("_direct_playable") == true):
		check(false, "unfinished capture reaches P01")
		await end_scenario(boot)
		return
	var board := boot.get_node_or_null("PackingBoard") as Control
	if board == null:
		check(false, "unfinished capture has the formal P01 board")
		await end_scenario(boot)
		return
	var origin: Vector2 = board.piece_bounds(0).get_center()
	var target: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	HomeInput.mouse(capture_view, origin, true)
	var motion := InputEventMouseMotion.new()
	motion.position = target
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	capture_view.push_input(motion, true)
	HomeInput.mouse(capture_view, target, false)
	await _shot(boot, "01-one-placement")
	board.request_back()
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree() and not boot._return_active and boot._route_transition == null),
		"unfinished capture returns Home")
	await _shot(boot, "02-home-unfinished")
	var home := boot.get_node_or_null("Stage/Home") as Control
	check(home != null and home.station_tag_text(&"packing").is_empty(), "unfinished Home has no false continuation")
	await end_scenario(boot)


func failure_capture(relative: String, reduced: bool) -> void:
	begin_scenario(relative)
	var folder := fixture_root.path_join(relative.replace("/", "-"))
	var boot := await new_boot(folder, reduced, "01-retry-loading-last", true)
	if not await until(func(): return boot.phase_name() == "failed"):
		check(false, "failure capture reaches retry/Home choices")
		await end_scenario(boot)
		return
	await _shot(boot, "00-failure")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	boot.retry()
	if not await until(func(): return boot.get("_direct_playable") == true):
		check(false, "failure capture retries into P01")
		await end_scenario(boot)
		return
	await _shot(boot, "02-retry-p01")
	await end_scenario(boot)


func _shot(boot: Control, label: String) -> void:
	await RenderingServer.frame_post_draw
	_save_frame(boot, label)


func _save_frame(boot: Control, label: String) -> void:
	var image := capture_view.get_texture().get_image()
	check(image != null and image.get_size() == capture_view.size, "real redraw has exact dimensions: " + label)
	if image != null:
		var path := scenario_root.path_join(label + ".png")
		if image.save_png(path) == OK and not FileAccess.get_file_as_bytes(path).is_empty():
			captured += 1
		else:
			check(false, "save PNG: " + label)
	var state = boot.get("_onboarding")
	trace.append({"label": label, "visiblePage": visible_page(boot), "inputEnabled": input_enabled(boot),
		"directShown": state.direct_p01_shown if state != null else false,
		"stationEntered": state.station_entered if state != null else false,
		"directSource": boot.get("_packing_direct") == true,
		"resources": (boot.get_meta("capture_requests") as Array).duplicate(),
		"elapsedMs": Time.get_ticks_msec() - scenario_started,
		"width": capture_view.size.x, "height": capture_view.size.y, "reducedMotion": boot.reduced_motion})
	_write_trace()


func _write_trace() -> void:
	var file := FileAccess.open(scenario_root.path_join("trace.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify(trace, "\t"))
	file.close()


func visible_page(boot: Control) -> String:
	if is_instance_valid(boot.get("_loading")):
		return "loading"
	if boot.get("_packing_board") != null and boot._packing_board.visible:
		return "P%02d" % int(boot._packing_attempt.level.id)
	if boot.get("_signal_board") != null and boot._signal_board.visible:
		return "signal-board"
	if boot.get("_station_route") != null and boot._station_route.visible:
		return "station-map"
	var home := boot.get_node_or_null("Stage/Home") as Control
	if home != null and home.is_visible_in_tree():
		return "home"
	return boot.phase_name()


func input_enabled(boot: Control) -> bool:
	if boot.get("_packing_board") != null and boot._packing_board.visible:
		return boot._packing_board._active
	if boot.get("_signal_board") != null and boot._signal_board.visible:
		return boot._signal_board._active
	if boot.get("_station_route") != null and boot._station_route.visible:
		return boot._station_route._active
	var home := boot.get_node_or_null("Stage/Home") as Control
	return home != null and home.is_visible_in_tree() and not boot._on_packing and boot._station_route == null \
		and not boot._return_locked and not boot._modal_open and not boot._paused and boot._focused and boot._route_transition == null


func end_scenario(boot: Control) -> void:
	_write_trace()
	boot.queue_free()
	await process_frame
