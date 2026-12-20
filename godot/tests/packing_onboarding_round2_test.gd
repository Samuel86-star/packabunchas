extends "res://tests/packing_onboarding_stage1_test.gd"
## Round 2 regression: rendered lift, interruption continuity and touch recovery.

var trace: Array[Dictionary] = []


func _finger(at: Vector2, down: bool, index := 0, canceled := false) -> void:
	var event := InputEventScreenTouch.new()
	event.position = at
	event.index = index
	event.pressed = down
	event.canceled = canceled
	view.push_input(event, true)


func _swipe(at: Vector2, index := 0) -> void:
	var event := InputEventScreenDrag.new()
	event.position = at
	event.index = index
	view.push_input(event, true)


func _sample(label: String) -> void:
	var row := {"label": label, "width": view.size.x, "progress": board._pickup_progress,
		"frame": Engine.get_process_frames(), "dt": root.get_process_delta_time(), "focused": board._gesture_focused,
		"offset": -board._pickup_offset.y, "piece": board._pickup_piece,
		"drag": board._drag, "moving": board._moving, "reduced": board._reduced,
		"history": board.attempt.history.size()}
	trace.append(row)
	print("R2TRACE ", JSON.stringify(row))


func _draw_sample(label: String) -> void:
	if capture.is_empty():
		return
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	var directory := capture.path_join(label.get_base_dir())
	DirAccess.make_dir_recursive_absolute(directory)
	check(image != null and image.save_png(directory.path_join("%s-%d.png" % [label.get_file(), view.size.x])) == OK,
		"Save Round 2 frame " + label)


func _next_sample(label: String) -> void:
	_sample(label)
	await process_frame
	_draw_sample(label)


func _face_y(index: int) -> float:
	if DisplayServer.get_name() == "headless":
		return -1.0
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	var bounds := board.piece_bounds(index) as Rect2
	# On P01's square the smile extends below 58% of the body. Include
	# the whole face at rest and at full lift, excluding the stitched rim.
	var minimum := Vector2i((bounds.position + bounds.size * 0.25).floor())
	var maximum := Vector2i((bounds.end - bounds.size * 0.25).ceil())
	var weight := 0.0
	var total := 0.0
	for y in range(minimum.y, maximum.y):
		for x in range(minimum.x, maximum.x):
			var color := image.get_pixel(x, y)
			# Weight antialiased brown ink by coverage, ignoring peach cheeks.
			var ink := clampf((0.74 - color.r) / 0.53, 0.0, 1.0) * color.a
			weight += ink
			total += (y + 0.5) * ink
	check(weight > 1.0, "Rendered partner face pixels remain measurable")
	return total / weight if weight > 0.0 else INF


func _r2_rendered_lift() -> void:
	_begin(1)
	await process_frame
	var resting := _face_y(0)
	var at := _grab(0)
	_finger(at, true)
	check(is_instance_valid(board._pickup_tween), "Press creates the real lift tween")
	board._pause_pickup()
	board._pickup_progress = 0.5
	board._sync_pickup_offset()
	await process_frame
	await _next_sample("r2-mid")
	check(is_equal_approx(board._pickup_progress, 0.5), "Fixture holds the exact 0.5 animation pose")
	var measured_mid := 0.0
	if DisplayServer.get_name() != "headless":
		var middle := _face_y(0)
		measured_mid = resting - middle
		trace[-1]["rendered_offset"] = measured_mid
		print("R2PIXEL mid expected=1.5 actual=", measured_mid)
	board._pickup_progress = 1.0
	board._sync_pickup_offset()
	board._pause_pickup()
	await process_frame
	await _next_sample("r2-full")
	if DisplayServer.get_name() != "headless":
		var lifted := _face_y(0)
		var measured_full := resting - lifted
		var tolerance := maxf(0.35 * board._unit, measured_full * 0.12)
		check(absf(measured_mid - 1.5 * board._unit) <= tolerance,
			"Rendered half-lift stays within raster tolerance, measured %.3f" % measured_mid)
		check(absf(measured_mid / measured_full - 0.5) <= 0.15,
			"Rendered half/full ratio separates linear lift from squared lift")
		check(absf(measured_full - 3.0 * board._unit) <= tolerance,
			"Rendered face moves 3 units at progress 1, measured %.3f" % measured_full)
		trace[-1]["rendered_offset"] = measured_full
		trace[-1]["half_full_ratio"] = measured_mid / measured_full
		print("R2PIXEL full expected=3.0 actual=", measured_full, " ratio=", measured_mid / measured_full)
	var held: float = board._pickup_progress
	await create_timer(0.14).timeout
	check(board._pickup_progress == held and not _pickup_running(), "Held pose owns no continuing pickup animation")
	_finger(at, false)
	await create_timer(0.14).timeout

	_begin(1, true)
	await process_frame
	var reduced_rest := _face_y(0)
	_finger(at, true)
	await create_timer(0.04).timeout
	await _next_sample("r2-reduced")
	check(board._pickup_offset.is_equal_approx(Vector2.ZERO), "Reduced motion keeps zero visual offset")
	if DisplayServer.get_name() != "headless":
		var reduced_lift := _face_y(0)
		check(absf(reduced_rest - reduced_lift) <= 0.76, "Reduced-motion rendered face does not move")
	_finger(at, false)

	var source := FileAccess.get_file_as_string("res://scenes/packing/packing_board_art.gd")
	check(not source.contains("lift * pickup"), "Art applies the board-computed displacement exactly once")
	var draw_start := source.find("static func draw_partner")
	var atlas_start := source.find("if not _fabrics.is_empty():", draw_start)
	var geometry_start := source.find("_shape_geometry(cells)", draw_start)
	check(atlas_start >= 0 and geometry_start > atlas_start, "Static atlas rendering reaches no full geometry generation")
	var selection_start := source.find("\tif selected:", draw_start)
	var selection_end := source.find("\n\nstatic func ", selection_start)
	check(selection_start >= 0 and selection_end > selection_start and not source.substr(selection_start, selection_end - selection_start).contains("body_origin"),
		"Exported selection fragment depends only on its generated function parameters")


func _step_return(seconds: float) -> void:
	# A slow GPU frame can outlast the entire return. Sample the real tween at a known time.
	var tween: Tween = board._pickup_tween
	check(tween != null and tween.is_running() and _pickup_piece() == 0, "Release starts a live return")
	if tween == null:
		return
	tween.pause()
	tween.custom_step(seconds)
	check(_pickup_progress() > 0.0 and _pickup_progress() < 1.0, "Return is still interruptible at %.3fs" % seconds)


func _repress_same(delay: float, label: String) -> void:
	_begin(1)
	var state = board.attempt
	var at := _grab(0)
	_finger(at, true)
	await _pickup_interval(0.14)
	await process_frame
	check(is_equal_approx(_pickup_progress(), 1.0), label + " starts fully lifted")
	_finger(at, false)
	_step_return(delay)
	var returning: Tween = board._pickup_tween
	await process_frame
	var before := board._pickup_progress as float
	_sample(label + "-before")
	_finger(at, true)
	check(returning != null and not returning.is_valid(), label + " cancels the previous return tween")
	_sample(label + "-instant")
	check(_pickup_piece() == 0 and _pickup_progress() >= before - 0.0001,
		label + " repress never resets the visible height")
	check(_pickup_running(), label + " newest lift tween owns the next update")
	await process_frame
	_sample(label + "-next")
	check(_pickup_progress() > before, label + " first update rises instead of executing the old return")
	check(state.history.is_empty() and state.gesture.total_used == 0 and state.gesture_write_count == 0,
		label + " causes no history, hint or save side effect")
	_finger(at, false)
	await _pickup_interval(0.16)
	_expect_pickup_idle(label + " final")


func _r3_interruptions() -> void:
	await _repress_same(1.0 / 60.0, "r3-one-frame")
	await _repress_same(0.03, "r3-thirty-ms")

	_begin(1)
	var at := _grab(0)
	_finger(at, true)
	_finger(at, false)
	await process_frame
	_finger(at, true)
	await _next_sample("r3-quick-tap-repress")
	_swipe(at + Vector2(0, -12))
	check(board._moving and not _pickup_running(), "Quick tap repress can immediately enter real drag")
	_finger(at + Vector2(0, -12), false, 0, true)
	check(board._drag < 0 and board.attempt.history.is_empty(), "Cancel releases ownership without committing on this frame")
	await _pickup_interval(board.PICKUP_DURATION)
	check(board._pickup_offset.is_zero_approx(), "Cancellation returns to rest within the pickup duration")
	# When a frame ends exactly at 0.10s, the chained cleanup callback runs on the next tick.
	await _pickup_interval(0.0)
	_expect_pickup_idle("Touch drag cancellation")
	check(board.attempt.history.is_empty(), "Touch drag cancellation keeps the board unchanged")

	for iteration in 4:
		_finger(at, true)
		_finger(at, false)
		check(_pickup_piece() == 0 or _pickup_piece() == -1, "Rapid taps keep at most one pickup owner")
	await _pickup_interval(0.16)
	_expect_pickup_idle("Rapid repeated taps")

	_begin(1)
	_finger(at, true)
	await create_timer(0.14).timeout
	_finger(at, false)
	await process_frame
	_finger(_grab(1), true)
	await _next_sample("r3-switch-b")
	check(_pickup_piece() == 1, "A returning partner cannot retain ownership after switching to B")
	check(board.attempt.history.is_empty(), "Partner switch creates no undo record")
	_finger(_grab(1), false)
	await _pickup_interval(0.16)
	_expect_pickup_idle("A/B switch cleanup")

	_begin(1)
	_finger(at, true)
	_swipe(at + Vector2(0, -12))
	check(board._moving, "Touch drag starts before focus loss")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	_expect_pickup_idle("Focus loss during touch drag")
	check(board._touches.is_empty(), "Focus loss clears stale touch identifiers")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_finger(at, true, 1)
	await create_timer(0.14).timeout
	await _next_sample("r3-new-touch-after-focus")
	check(board._drag == 0 and _pickup_piece() == 0 and board._moving == false, "A new touch identifier picks up cleanly after recovery")
	_finger(at, false, 1)
	board.set_active(false)
	board.set_active(true)

	_begin(1, true)
	_finger(at, true)
	_finger(at, false)
	_finger(_grab(1), true)
	check(_pickup_piece() == 1 and board._pickup_offset.is_equal_approx(Vector2.ZERO), "Reduced-motion rapid switch stays static")
	_finger(_grab(1), false)


func _r3_invalid_and_aboard() -> void:
	board.set_active(false)
	board.set_active(true)
	var state := _begin(1)
	_drag_to(0, Vector2i(0, 0))
	_finish_feedback()
	var at := _grab(1)
	_finger(at, true)
	await create_timer(0.14).timeout
	var blocked: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(1, 0).front()) * board._cell()
	_swipe(blocked)
	_finger(blocked, false)
	check(board._feedback == board.Feedback.BLOCKED, "Invalid drop enters existing rebound")
	_finger(at, true)
	await _next_sample("r3-during-rebound")
	check(board._drag == 1 and _pickup_piece() == 1 and state.history.size() == 1, "Rebound can be interrupted by a clean new pickup")
	_finger(at, false, 0, true)

	state = _begin(1)
	_drag_to(0, Vector2i(1, 0))
	_finish_feedback()
	at = _grab(0)
	_finger(at, true)
	check(board._drag == 0 and _pickup_piece() == 0, "Aboard press immediately owns the partner")
	await _pickup_interval(0.14)
	check(board._drag == 0 and is_equal_approx(_pickup_progress(), 1.0), "Aboard pickup reaches full lift")
	await _next_sample("r3-aboard-press")
	check(_pickup_piece() == 0 and board.piece_bounds(0).position.y >= 0, "Aboard partner uses the same pickup owner")
	_finger(at, false)
	await _pickup_interval(0.14)
	_expect_pickup_idle("Aboard release")
	check(state.history.size() == 1, "Aboard press and release add no history")


func _capture_begin(id: int, reduced := false) -> void:
	_begin(id, reduced)
	await process_frame


func _capture_round2() -> void:
	await _capture_begin(1)
	await _next_sample("01-lift/000-idle")
	var at := _grab(0)
	_finger(at, true)
	for frame in range(1, 9):
		await _next_sample("01-lift/%03d-press" % frame)
	for frame in range(9, 12):
		await _next_sample("01-lift/%03d-hold" % frame)
	_finger(at, false)

	await _capture_begin(1)
	_finger(at, true)
	await _pickup_interval(0.14)
	await _next_sample("02-repress/000-full")
	_finger(at, false)
	_step_return(1.0 / 60.0)
	await _next_sample("02-repress/001-release")
	_finger(at, true)
	await _next_sample("02-repress/002-instant")
	check(board._pickup_progress > 0.0, "Repress keeps a visible pose before the drawn update")
	for frame in range(3, 9):
		await _next_sample("02-repress/%03d-rise" % frame)
	_finger(at, false)

	await _capture_begin(1)
	_finger(at, true)
	_finger(at, false)
	await _next_sample("03-quick-regrab/000-tap")
	await _next_sample("03-quick-regrab/001-return")
	_finger(at, true)
	await _next_sample("03-quick-regrab/002-repress")
	_swipe(at + Vector2(0, -12))
	await _next_sample("03-quick-regrab/003-drag")
	for frame in range(4, 8):
		await _next_sample("03-quick-regrab/%03d-drag" % frame)
	_finger(at + Vector2(0, -12), false, 0, true)

	await _capture_begin(1)
	await _next_sample("04-frame-zero-drag/000-idle")
	_finger(at, true)
	_swipe(at + Vector2(0, -12))
	check(board._moving, "Frame-zero input becomes a real drag before capture")
	await _next_sample("04-frame-zero-drag/001-same-frame")
	for frame in range(2, 7):
		await _next_sample("04-frame-zero-drag/%03d-drag" % frame)
	_finger(at + Vector2(0, -12), false, 0, true)
	check(board._drag < 0, "Canceled touch is cleared before the redrawn cancel frame")
	await _next_sample("04-frame-zero-drag/007-cancel")

	await _capture_begin(1)
	_finger(at, true)
	await create_timer(0.14).timeout
	_finger(at, false)
	await _next_sample("05-switch/000-a-return")
	_finger(_grab(1), true)
	check(_pickup_piece() == 1, "B owns pickup before the switch frame")
	await _next_sample("05-switch/001-b-press")
	for frame in range(2, 7):
		await _next_sample("05-switch/%03d-b-hold" % frame)
	_finger(_grab(1), false)

	await _capture_begin(1)
	_drag_to(0, Vector2i(0, 0))
	_finish_feedback()
	at = _grab(1)
	_finger(at, true)
	await create_timer(0.14).timeout
	var blocked: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(1, 0).front()) * board._cell()
	_swipe(blocked)
	_finger(blocked, false)
	check(board._feedback == board.Feedback.BLOCKED, "Blocked release is visible before repress")
	await _next_sample("06-rebound-regrab/000-blocked")
	_finger(at, true)
	check(board._drag == 1, "Repress owns the partner before the rebound frame")
	await _next_sample("06-rebound-regrab/001-repress")
	for frame in range(2, 7):
		await _next_sample("06-rebound-regrab/%03d-press" % frame)
	_finger(at, false, 0, true)

	await _capture_begin(1)
	_drag_to(0, Vector2i(1, 0))
	_finish_feedback()
	at = _grab(0)
	_finger(at, true)
	for frame in range(8):
		await _next_sample("07-aboard/%03d-press" % frame)
	_finger(at, false)
	for frame in range(8, 14):
		await _next_sample("07-aboard/%03d-release" % frame)

	await _capture_begin(5)
	at = _grab(0)
	_finger(at, true)
	_sample("08-fixed-heavy/000-fixed")
	check(board._drag < 0, "Fixed partner cannot own pickup")
	for frame in range(1, 4):
		await _next_sample("08-fixed-heavy/%03d-fixed" % frame)
	_finger(at, false)
	at = _grab(1)
	_finger(at, true)
	check(board._drag == 1 and board.attempt.level.pieces[1].get("heavy", false), "Captured partner is the movable heavy partner")
	for frame in range(4, 11):
		await _next_sample("08-fixed-heavy/%03d-heavy" % frame)
	_finger(at, false)

	await _capture_begin(1, true)
	at = _grab(0)
	_finger(at, true)
	for frame in range(5):
		await _next_sample("09-reduced/%03d-press" % frame)
	_finger(at, false)
	for frame in range(5, 9):
		await _next_sample("09-reduced/%03d-release" % frame)

	await _capture_begin(1)
	at = _grab(0)
	_finger(at, true)
	_swipe(at + Vector2(0, -12))
	check(board._moving, "Dragging is visible before focus loss")
	await _next_sample("10-focus-recovery/000-drag")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	check(board._drag < 0, "Focus loss clears the old drag before the recovery frame")
	await _next_sample("10-focus-recovery/001-focus-out")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_finger(at, true, 1)
	check(board._drag == 0, "New touch owns pickup after focus recovery")
	for frame in range(2, 8):
		await _next_sample("10-focus-recovery/%03d-new-touch" % frame)
	_finger(at, false, 1)


func _run() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			capture = arg.trim_prefix("--capture=")
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	fixture_root = "/tmp/packing-onboarding-round2-tests-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(fixture_root)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_DISABLED if DisplayServer.get_name() == "headless" else SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var monitor := FocusMonitor.new()
		monitor.changed.connect(_application_focus_changed)
		view.add_child(monitor)
		board = Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		await _r2_rendered_lift()
		await _r3_interruptions()
		await _r3_invalid_and_aboard()
		if not capture.is_empty():
			await _capture_round2()
		view.queue_free()
		await process_frame
	for name in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(name))
	DirAccess.remove_absolute(fixture_root)
	if not capture.is_empty():
		var file := FileAccess.open(capture.path_join("round2-trace.json"), FileAccess.WRITE)
		file.store_string(JSON.stringify(trace, "  "))
	for failure in failures:
		printerr("FAIL ", failure)
	print("Packing onboarding round two: ", failures.size(), " failures")
	quit(0 if failures.is_empty() else 1)
