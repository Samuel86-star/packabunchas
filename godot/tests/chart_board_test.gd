extends SceneTree
## Real Boot/Home/route inputs and chart UI. All progress is isolated in /tmp.
## With a capture directory this also records rendered screenshots on both sizes.

const Boot := preload("res://app/boot.tscn")
const HomeInput := preload("res://tests/home_interaction_test.gd")
const ChartLayout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const CONTENT_SCALE_FACTOR := 2.0
const DESKTOP := Vector2i(660, 1428)
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
var failures: Array[String] = []
var destination := ""
var record_illuminate := false
var dimensions := Vector2i()
var _boot: Control
var _recorded_safe0 := false
var _receipts: Array[Dictionary] = []
var _cues: Array[Dictionary] = []
var _fixture := "/tmp/chart-board-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()]
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, description: String) -> void:
	if not condition:
		failures.append("%d×%d %s" % [dimensions.x, dimensions.y, description])
		print("FAIL: ", failures.back())


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		destination = args[0]
		DirAccess.make_dir_recursive_absolute(destination)
		record_illuminate = "--record" in args
	for viewport_size in SIZES:
		dimensions = viewport_size
		await _verify()
	if not destination.is_empty() and "--phones-only" not in args:
		dimensions = DESKTOP
		await _verify()
	if failures.is_empty():
		print("PASS: chart Boot/Home/map touch entry, authored layouts and cuts, drag/turn/page/hints/modal, A/B/C completion, skip/reduced/lifecycle and once-only returns")
	else:
		print("FAILED: %d chart integration assertions" % failures.size())
	quit(int(not failures.is_empty()))


func _verify() -> void:
	var desktop := dimensions == DESKTOP
	var view: Viewport = root
	if desktop:
		root.size = DESKTOP
	else:
		var phone := SubViewport.new()
		phone.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		# SubViewport equivalent of Window.content_scale_factor = 2.0.
		phone.size = Vector2i(Vector2(dimensions) * CONTENT_SCALE_FACTOR)
		phone.size_2d_override = dimensions
		phone.size_2d_override_stretch = true
		root.add_child(phone)
		view = phone
		check(view.get_visible_rect().size == Vector2(dimensions), "Physical 2x preserves the authored logical viewport")
	_boot = Boot.instantiate()
	var save := _fixture.path_join(str(dimensions.x))
	DirAccess.make_dir_recursive_absolute(save)
	_boot.journey_save_path = ""
	_boot.chart_save_dir = save.path_join("chart")
	_boot.preferences_path = save.path_join("preferences.cfg")
	_boot.packing_save_path = save.path_join("packing.cfg")
	_boot.signal_save_path = save.path_join("signal.cfg")
	_receipts.clear()
	_boot.chart_returned.connect(func(receipt: Dictionary): _receipts.append(receipt.duplicate(true)))
	view.add_child(_boot)
	var deadline := Time.get_ticks_msec() + 15000
	while _boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	check(_boot.phase_name() == "home", "Cold boot reaches Home")
	_focus()
	await process_frame
	var home := _boot.get_node("Stage/Home") as Control
	_click(view, home.get_global_transform() * Vector2(556, 345))
	await LobbyTest.wait_for_route(_boot)
	var route := _boot.get("_station_route") as Control
	check(route != null and route.visible and route.station_key == &"chart", "Home chart plaque opens actual route")
	if route == null:
		_dispose(view)
		await process_frame
		return
	var board = await _open_with_settings_check(view, route)
	if board == null:
		_dispose(view)
		await process_frame
		return
	await _j01(view, route, board)
	# J03 is authored in the shared cut catalog and sits between J01 and J04.
	# Finish it through the same controls; do not forge unlock flags.
	board = await _open(view, route, 3)
	if board != null:
		board.set_reduced_motion(true)
		await _solve(view, board)
		_return(view, route, board, true)
	board = await _open(view, route, 4)
	if board != null:
		await _j04(view, route, board)
	board = await _open(view, route, 7)
	if board != null:
		await _j07(view, route, board)
	board = await _open(view, route, 21)
	if board != null:
		await _j21(view, route, board)
	_dispose(view)
	await create_timer(0.1).timeout


func _dispose(view: Viewport) -> void:
	if view == root:
		_boot.queue_free()
	else:
		view.queue_free()
	_boot = null


func _open_with_settings_check(view: Viewport, route: Control):
	var settings := _boot.get_node("SettingsPanel") as Control
	var card := settings.get_node("Card") as Control
	var resume := card.get_node("resume") as Button
	var restart := card.get_node("restart") as Button
	var cancel := card.get_node("restart_cancel") as Button
	_click(view, (route.get_node("Menu") as Button).get_global_rect().get_center())
	check(settings.visible and not restart.visible, "Chart route opens the shared settings without play actions")
	var route_card := card.get_global_rect()
	await _shot(view, "chart-route-settings")
	_click(view, resume.get_global_rect().get_center())
	check(not settings.visible and route.visible, "Closing route settings returns to the chart map")

	var board = await _open(view, route, 1)
	if board == null:
		return null
	var before: Dictionary = board.attempt._board()
	_button(view, board, "Settings")
	check(settings.visible and restart.visible, "Chart board settings retains the replay action")
	check(card.get_global_rect().is_equal_approx(route_card),
		"Chart board and route settings share the same size and position (%s vs %s)" % [card.get_global_rect(), route_card])
	await _shot(view, "chart-board-settings")
	_click(view, restart.get_global_rect().get_center())
	check(settings.visible and cancel.visible, "Chart settings opens the existing replay confirmation")
	_click(view, cancel.get_global_rect().get_center())
	check(settings.visible and restart.visible and card.get_global_rect().is_equal_approx(route_card),
		"Cancelling replay restores the full-size chart settings")
	_click(view, resume.get_global_rect().get_center())
	check(not settings.visible and board.visible and board.attempt._board() == before and board.target("Settings").visible,
		"Returning from chart settings restores the same playable board")
	return board


func _open(view: Viewport, route: Control, id: int):
	check(route.visible and route.level_state(id) in [&"current", &"complete"], "J%02d is genuinely unlocked on the route" % id)
	# Focus changes only map framing, keeping the actual badge click as entry.
	route._scroll_to(route._world_y(id) - route._focus_y())
	await process_frame
	_click(view, route.level_center(id))
	var board = _boot.get_node_or_null("ChartBoard")
	check(board != null and board.visible and board.attempt.puzzle.id == "J%02d" % id, "Route badge opens J%02d" % id)
	if board == null or not board.visible or board.attempt.puzzle.id != "J%02d" % id:
		return null
	await process_frame
	_focus()
	if dimensions.x == 320:
		# The desktop host reports a full 320×568 usable area for this fixture.
		_check_layout(board, 0.0)
		var usable := view.get_visible_rect()
		if id == 4 and not _recorded_safe0:
			await _shot(view, "j04-idle-safe0")
			_recorded_safe0 = true
			board.fit(Rect2(usable.position, usable.size - Vector2(0, 17)))
			_check_layout(board, 17.0)
		board.fit(Rect2(usable.position, usable.size - Vector2(0, 34)))
		_check_layout(board, 34.0)
	else:
		_check_layout(board, 0.0)
	return board


func _check_layout(board, reserved: float) -> void:
	var compact: bool = board.layout.compact
	var expected_cell: float = {2: 139.0, 3: 104.0, 4: 82.0}[int(board.attempt.puzzle.cols)]
	if compact:
		expected_cell = floorf((259.0 - reserved) / float(board.attempt.puzzle.rows))
	var board_box: Rect2 = board.layout.board
	var outer: Rect2 = board.layout.board_outer
	check(board.layout.safe_bottom == reserved, "Board uses the supplied bottom safe inset")
	check(board.layout.cell == expected_cell and board_box.position.y == (112.0 if compact else 153.0)
		and board_box.size == Vector2(board.attempt.puzzle.cols, board.attempt.puzzle.rows) * expected_cell,
		"Safe area releases the expected square board cells")
	check(board_box.position.x - outer.position.x == (8.0 if compact else 13.0)
		and board.layout.plaque.position.y - outer.end.y >= (7 if compact else 10), "Frame and its plaque clearance")
	check(board.layout.piece_unit == (41.0 if compact else 62.0)
		and board.layout.tray.size.y == (102.0 if compact else 128.0), "Full size tray art and candidate pieces")
	check(board._canvas.texture_filter == CanvasItem.TEXTURE_FILTER_LINEAR, "Glyph canvas samples without mipmaps")
	if dimensions != DESKTOP:
		check(is_equal_approx(CanvasText.physical_transform(board._canvas).x.length(), CONTENT_SCALE_FACTOR), "Glyph raster sees the true physical pixel density")
	check(board.layout.goal.end.y + (6 if compact else 10) <= outer.position.y, "Goal and its shadow leave board clearance")
	check(board.layout.bar.end.y <= board.layout.view.y - reserved, "Footer respects bottom safe area")
	if compact:
		check(board.layout.bar.end.y == 568.0 - reserved, "Compact toolbar rests on the bottom safe line")
	check(board.layout.tray.position.x > 0 and board.layout.tray.end.x < board.layout.view.x, "Tray leaves background margins")
	for i in 3:
		var rotate: Rect2 = board.layout.rotates[i]
		var grab: Rect2 = board.layout.slots[i]
		check(grab.size.x >= 44 and grab.size.y >= 44
			and grab.get_center().y == (437.0 - reserved if compact else 664.0), "Usable grab stays centered on the lowered piece")
		check(rotate.size == Vector2(44, 44) and rotate.position.y >= grab.end.y + 8,
			"Rotate hit target clears piece grab area")
		check(board.layout.undo.position.y - rotate.end.y >= 8 and board.layout.tray.end.y - rotate.get_center().y == (7.0 if compact else 3.0),
			"Rotate rides the stitched rim and leaves independent footer targets")
	var third: Vector2 = board.layout.slots[2].get_center()
	var dot_radius := 2.35 if compact else 2.65
	var dot_floor := ChartLayout.dots(board.layout, 7)[0].y + dot_radius
	check(third.y - board.layout.piece_unit * 0.7 - dot_floor >= 2.0,
		"Even a fully raised third-slot tab clears the seven-dot group")
	check(board.layout["return"].position.y >= board.layout.skip.end.y + 8, "Skip and return hit targets cannot overlap")
	check(board.target("Back").size == Vector2(44, 44) and board.target("Settings").size == Vector2(44, 44), "Shared navigation has 44 px hit targets")
	check(board.motion._streams.size() == 9 and AudioServer.get_bus_index("SFX") >= 0, "All nine chart streams load into the existing SFX bus")


func _j01(view: Viewport, route: Control, board) -> void:
	check(board.teaching and board.target("SkipTeaching").visible and board.attempt.placed.size() == 3, "J01 opens with first teaching and three fixed pieces")
	await _shot(view, "j01-teaching")
	var capsule := Rect2(board.size.x - 82, 6, 72, 32)
	_boot.set_native_capsule(capsule)
	var lamp: Rect2 = board.paint._lamp_boxes()[0]
	var local_capsule: Rect2 = board.local_capsule()
	check(is_equal_approx(local_capsule.position.x - lamp.end.x, 7.0), "Host capsule shifts lamp and wick left by exactly the specified clearance")
	await _shot(view, "j01-native-capsule")
	_boot.set_native_capsule(Rect2())
	_button(view, board, "SkipTeaching")
	check(not board.teaching and board.attempt.placed.size() == 3, "Skip teaching changes no puzzle state")
	var fixed_id: String = board.attempt.placed[0]
	_touch(view, board.viewport_point(board.cell_center(board.piece_cell(fixed_id))))
	check(board.note == "已固定" and board.attempt.selected.is_empty() and not board.target("Rotate").visible, "Fixed piece only emits the fixed-piece hint")
	for layer in range(1, 4):
		_button(view, board, "Hint")
		check(board.attempt.hint.layer == layer and board.attempt.hint_answer().is_empty() and not board.attempt.assisted, "Hint layer %d has no implicit answer" % layer)
	_button(view, board, "HintAction")
	check(board.attempt.assisted and board.attempt.hint_visible() and not board.attempt.selected.is_empty(), "Only explicit show-step reveals the unique hint")
	await _settle_knob(board)
	await create_timer(0.09).timeout
	await _shot(view, "j01-hint-revealed")
	_button(view, board, "HideNote")
	check(not board.hint_expanded() and board.attempt.hint_visible(), "Collapsing paper keeps the light hint marks")
	var bounds: Rect2 = board.layout.board
	await _solve(view, board)
	check(board.motion.tier == "A" and board.motion.duration == 2.45 and board.attempt.first_clear, "J01 actual last release starts A")
	check(board.layout.board == bounds, "Ceremony preserves logical board geometry while presentation transforms it")
	await _observe_finish(view, board, "j01-a")
	_check_guard(board, "A")
	await _finish_keyframes(view, board, "j01-a")
	await _shot(view, "j01-complete")
	_return(view, route, board, true)
	var first_id: String = _receipts.back().completionId
	board = await _open(view, route, 1)
	check(not board.attempt.completed and board.attempt.cleared, "Consumed completion reopens as replay")
	await _solve(view, board)
	check(board.motion.tier == "C" and board.motion.duration == 1.30 and not board.attempt.first_clear and board.attempt.completion_id != first_id, "Replay starts C with its own completion identity")
	await _observe_finish(view, board, "j01-c")
	_check_guard(board, "C")
	# Restart actual playback after deterministic timeline inspection, then skip.
	board.motion.finish_player.stop()
	board.motion.begin("C")
	await create_timer(0.20).timeout
	check(board.motion.can_skip(), "C skip becomes actionable after last piece settles")
	_button(view, board, "Skip")
	check(board.motion.skipped and not board.motion.can_return() and not board.target("Skip").visible, "Skip closes its hit target and starts 150 ms guard")
	_check_stable_picture(board, "Skipped", false)
	var cue_count := _cues.size()
	await create_timer(0.08).timeout
	check(not board.motion.can_return() and not board.motion.seal_visible(), "Skip guard keeps return and seal hidden before 150 ms")
	await create_timer(0.10).timeout
	check(board.motion.settled and board.motion.can_return(), "Skip guard exposes stable return after 150 ms")
	check(_cues.size() == cue_count, "Skipping cancels every pending ceremony cue")
	_check_stable_picture(board, "Skipped after guard")
	await _shot(view, "j01-replay-skipped")
	_return(view, route, board, false)
	board = await _open(view, route, 1)
	board.set_reduced_motion(true)
	await _solve(view, board)
	check(board.motion.settled and not board.motion.finish_player.is_playing() and not board.motion.lamp_player.is_playing(), "Reduced motion completes directly with static lamp")
	_check_stable_picture(board, "Reduced motion")
	check(_cues.is_empty(), "Reduced motion emits no final placement or ceremony sounds")
	await _shot(view, "j01-reduced")
	_return(view, route, board, false)


func _j04(view: Viewport, route: Control, board) -> void:
	check(board.attempt.placed.size() == 6 and board.attempt.page_count() == 2, "J04 authored six fixed pieces and two pages")
	await _shot(view, "j04-idle")
	_touch(view, board.viewport_point(board.slot_point(board.attempt.page_pieces()[0])))
	await create_timer(0.15).timeout
	var before: Dictionary = board.attempt._board()
	_button(view, board, "Reference")
	await create_timer(0.2).timeout
	check(board.get("_modal") and board.attempt.obscured and not board.target("Undo").visible, "Reference modal obscures and blocks the board")
	await _shot(view, "j04-reference")
	_touch(view, board.viewport_point(board.slot_point(board.attempt.page_pieces()[1])))
	check(board.attempt._board() == before, "Modal taps cannot change selected piece or turn")
	_button(view, board, "CloseReference")
	await create_timer(0.16).timeout
	check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before, "Closing reference restores exact context without click-through")
	await _solve(view, board)
	check(board.motion.tier == "B" and board.motion.duration == 2.95 and not board.finish_marks.is_empty(), "J04 actual completion selects authored B timeline")
	await _observe_finish(view, board, "j04-b")
	_check_guard(board, "B")
	await _finish_keyframes(view, board, "j04-b")
	_return(view, route, board, true)
	board = await _open(view, route, 4)
	await _solve(view, board)
	check(board.motion.playing, "Replay starts before lifecycle interruption")
	await create_timer(0.35).timeout
	_boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var frozen_time: float = board.motion.finish_time
	var frozen_ambient: float = board.motion.ambient_time
	var cue_count := _cues.size()
	await create_timer(0.2).timeout
	check(is_equal_approx(board.motion.finish_time, frozen_time) and is_equal_approx(board.motion.ambient_time, frozen_ambient) and _cues.size() == cue_count and _audio_stopped(board), "Background freezes clocks and stops audio without delayed cues")
	check(not board.motion.finish_player.is_playing() and not board.motion.lamp_player.is_playing(), "Pause stops completion and ambient timelines")
	_boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_focus()
	check(board.motion.settled and board.motion.can_return(), "Resume settles full picture without replaying ceremony")
	_check_stable_picture(board, "Resumed")
	await create_timer(0.2).timeout
	check(_cues.size() == cue_count, "Foreground never replays skipped ceremony cues")
	await _shot(view, "j04-resumed-complete")
	_return(view, route, board, false)


func _j07(view: Viewport, route: Control, board) -> void:
	var id := "J07-r1c2"
	check(id in board.attempt.page_pieces() and board.attempt.turns[id] == 3, "J07 authored lighthouse target starts at 270 degrees")
	_touch(view, board.viewport_point(board.slot_point(id)))
	await _settle_knob(board)
	_check_turn_sweep(board, id)
	await _shot(view, "j07-270-selected")
	var snapshot: Dictionary = board.attempt._board()
	var cell: Vector2i = board.piece_cell(id)
	var finger: Vector2 = board.cell_center(cell) + Vector2(0, board.drag_lift())
	await _hold_drag(view, board, id, finger)
	check(board.preview == cell and board.rejected_alpha == 0 and board.attempt.placed.size() == 1, "Wrong-turn hover has neutral slot preview and no answer diagnostic")
	await _shot(view, "j07-wrong-turn-neutral")
	_touch_event(view, board.viewport_point(finger), false)
	check(board.attempt._board() == snapshot and board.attempt.history.is_empty() and board.rejected_alpha > 0 and board.travel.get("kind") == "wrong-turn", "Wrong-turn release rebounds without committing")
	await _shot(view, "j07-wrong-turn-rebound")
	await create_timer(0.34).timeout
	await _settle_knob(board)
	_button(view, board, "Rotate")
	check(board.attempt.turns[id] == 0, "Actual rotate tap commits 270 to zero immediately")
	for i in 4:
		_button(view, board, "Rotate")
	check(board.attempt.turns[id] == 0 and board.get("_spin_target") > TAU, "Rapid clockwise taps are accumulated without loss")
	await create_timer(0.2).timeout
	await _shot(view, "j07-zero-selected")
	await _hold_drag(view, board, id, finger)
	check(board.preview == cell and board.rejected_alpha == 0, "Valid hover uses same neutral preview as wrong-turn hover")
	await _shot(view, "j07-valid-neutral")
	_touch_event(view, board.viewport_point(finger), false)
	check(id in board.attempt.placed and board.attempt.history.size() == 1, "Valid release commits one snap")
	await _shot(view, "j07-snapped")
	var other: String = board.attempt.page_pieces()[0]
	_touch(view, board.viewport_point(board.slot_point(other)))
	await create_timer(0.15).timeout
	_button(view, board, "Rotate")
	_button(view, board, "Undo")
	check(id not in board.attempt.placed and board.attempt.turns[id] == 0 and board.attempt.turns[other] == int(board.attempt.piece(other).initialTurn), "Undo restores snap snapshot including later turns of other piece")
	await _shot(view, "j07-undo")
	# Cancel both held and horizontal gestures on lifecycle interruption.
	await _hold_drag(view, board, id, finger)
	_boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	check(board.drag_id.is_empty() and not board.attempt.drag_active and id not in board.attempt.placed, "Pause cancels uncommitted drag")
	_boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_focus()
	await _solve(view, board)
	check(board.motion.tier == "A", "J07 has first-class A finish")
	await create_timer(0.35).timeout
	board.set_reduced_motion(true)
	var cue_count := _cues.size()
	_check_stable_picture(board, "Reduced during playback")
	await create_timer(0.2).timeout
	check(board.motion.can_return() and _cues.size() == cue_count, "Enabling reduced motion cancels pending cues and enables stable return")
	_return(view, route, board, true)


func _check_turn_sweep(board, id: String) -> void:
	var slot_index: int = board.slot(id)
	var center: Vector2 = board.slot_point(id)
	var knob: Rect2 = board.layout.rotates[slot_index]
	var upper: float = board.layout.plaque.end.y
	var lower: float = knob.get_center().y - board.layout.rotate_d * 0.5
	var pitch: float = board.layout.slots[1].get_center().x - board.layout.slots[0].get_center().x
	var left := center.x - pitch * 0.5
	var right: float = center.x * 2.0 - left
	var clearance := INF
	for turns in [1, 5]:
		for sample in 181:
			var progress := float(sample) / 180.0
			var ease: float = Tween.interpolate_value(0.0, 1.0, progress, 1.0, Tween.TRANS_CUBIC, Tween.EASE_IN_OUT)
			var scale := lerpf(ChartLayout.TURN_SCALE, 1.0, maxf(0, absf(progress - 0.5) * 4.0 - 1.0))
			var angle: float = (3.0 + turns * ease) * PI * 0.5
			for point in board.art.trace(id, center, board.layout.piece_unit * scale, angle):
				clearance = minf(clearance, minf(minf(point.y - upper, lower - point.y), minf(point.x - left, right - point.x)))
	check(clearance >= 1.0, "J07 true cut clears plaque, adjacent columns and rotate through normal and merged turns")


func _j21(view: Viewport, route: Control, board) -> void:
	check(board.attempt.placed.is_empty() and board.attempt.page_count() == 7, "J21 starts 0/20 with seven pages")
	for expected in range(2, 8):
		_swipe(view, board, -65)
		check(board.attempt.page == expected and board.attempt.selected.is_empty(), "Horizontal swipe advances exactly one page")
	await create_timer(0.2).timeout
	var last: String = board.attempt.page_pieces()[1]
	_touch(view, board.viewport_point(board.slot_point(last)))
	check(board.attempt.selected == last, "J21 touch selects the second piece")
	await _settle_knob(board)
	var dots := ChartLayout.dots(board.layout, board.attempt.page_count())
	check(dots.size() == 7 and board.peeks().size() == 1 and board.peeks()[0].direction == -1, "Last page retains seven dots and left neighbour only")
	for dot in dots:
		check(board.layout.tray.has_point(dot) and not board.layout.plaque.has_point(dot), "All seven dots belong to tray and clear plaque")
	if dimensions.x == 320:
		check(dots[6].x == 291 - 5 and dots[0].x - 2.35 - board.layout.plaque.end.x > 20, "Compact J21 dots shift 5 px and still clear the plaque by over 20 px")
	await _shot(view, "j21-page7-selected2")
	_swipe(view, board, -65)
	check(board.attempt.page == 7 and board.attempt.selected == last, "End-page swipe leaves selection intact")
	_swipe(view, board, 65)
	check(board.attempt.page == 6 and board.attempt.selected.is_empty(), "Leaving page clears selection")
	_swipe(view, board, -65)
	check(board.attempt.page == 7 and board.attempt.selected.is_empty(), "Returning does not reselect")
	_button(view, board, "Back")
	check(route.visible and not board.visible, "Mid-puzzle return restores route without completion payload")
	var count := _receipts.size()
	board = await _open(view, route, 21)
	check(board.attempt.page == 7 and _receipts.size() == count, "Reopen preserves unfinished page and produces no receipt")
	board.set_reduced_motion(true)
	await _solve(view, board)
	check(board.attempt.completed and board.attempt.placed.size() == 20 and board.motion.settled, "J21 all twenty pieces solve using actual controls")
	await _shot(view, "j21-complete")
	_return(view, route, board, true)


func _check_guard(board, tier: String) -> void:
	var receipts_before := _receipts.size()
	var stop: float = board.motion.SKIP_END[tier]
	var start: float = board.motion.CARD_START[tier]
	var expected_stop: float = {"A": 2.00, "B": 2.50, "C": 0.90}[tier]
	var expected_start: float = {"A": 2.15, "B": 2.65, "C": 1.05}[tier]
	check(is_equal_approx(stop, expected_stop) and is_equal_approx(start, expected_start), tier + " uses the v2 skip cutoff and card onset")
	check(is_equal_approx(start - stop, 0.15), tier + " authors a full 150 ms safety gap")
	board.motion.sample_finish(0.149)
	check(not board.motion.can_skip() and not board.target("Skip").visible and not board.motion.can_return(), tier + " final snap must settle before skip becomes actionable")
	board.motion.skip()
	check(not board.motion.skipped, tier + " early skip cannot bypass the final snap")
	board.motion.sample_finish(0.15)
	check(board.motion.can_skip() and board.target("Skip").visible, tier + " exposes skip at the 150 ms boundary")
	board.motion.sample_finish(stop - 0.01)
	check(board.motion.can_skip() and not board.motion.can_return(), tier + " skip owns pre-guard input")
	for time in [stop, start - 0.001, start + 0.079]:
		board.motion.sample_finish(time)
		check(not board.motion.can_skip() and not board.motion.can_return() and not board.target("Skip").visible and not board.target("Return").visible, tier + " guard disables both targets")
		board._return_complete()
		check(board.visible and _receipts.size() == receipts_before, tier + " guard rejects return without consuming receipt")
	board.motion.sample_finish(start + 0.05)
	check(board.motion.card_alpha() > 0 and is_zero_approx(board.motion.return_alpha()) and not board.motion.can_return() and not board.target("Return").visible, tier + " card leads return by 80 ms without an invisible hit target")
	board.motion.sample_finish(start + 0.081)
	check(not board.motion.can_skip() and board.motion.return_alpha() > 0 and board.motion.can_return() and board.target("Return").visible, tier + " visible return owns post-stagger input")


func _check_stable_picture(board, label: String, seal_expected := true) -> void:
	check(board.motion.clean_picture_visible() and is_equal_approx(board.motion.frame_scale(), 1.0)
		and is_zero_approx(board.motion.ring_alpha()) and is_zero_approx(board.motion.flash_alpha())
		and not board.motion.has_afterglow() and _audio_stopped(board), label + " keeps the complete picture at rest without effects or sound tails")
	check(board.motion.seal_visible() == seal_expected, label + " only exposes the static seal after the stable-result gate")


func _audio_stopped(board) -> bool:
	for voice in board.motion._voices:
		if voice.playing:
			return false
	return true


func _finish_keyframes(view: Viewport, board, name: String) -> void:
	for time in [0.22, 0.85, 0.95, 1.12, 1.27, 2.14]:
		board.motion.sample_finish(time)
		check(is_equal_approx(board.motion.finish_time, time), "%s samples actual AnimationPlayer %.2f" % [name, time])
		check(board.motion.clean_picture_visible(), name + " complete image hides cut seams from 160 ms")
		if time == 0.85:
			check(is_equal_approx(board.motion.frame_scale(), 0.74) and board.motion.ring_alpha() > 0 and board.motion.stage_alpha() > 0,
				name + " alignment holds the exact 0.74 frame scale with stage and brass rings")
			var exposure: float = board.motion.outer_ring_exposure(
				board.paint._posed(board.layout.board_outer), board.paint._stage())
			check(exposure >= 0.70, "%d %s outer brass circle exposed %.1f%%" % [dimensions.x, name, exposure * 100.0])
			print("Chart outer brass circle %d %s: %.1f%%" % [dimensions.x, name, exposure * 100.0])
		if time == 1.12:
			check(board.motion.flash_alpha() > 0, name + " ignition burst is visible at the exact 1.12 s inspection point")
		check(not board.motion.seal_visible(), name + " seal stays hidden before its authored landing")
		await _shot(view, "%s-%03d" % [name, roundi(time * 100)])
	var contact: float = {"A": 2.23, "B": 2.73}[board.motion.tier]
	board.motion.sample_finish(contact)
	check(board.motion.seal_visible(), name + " seal is visible at its contact beat")
	await _shot(view, name + "-stamp")
	board.motion.sample_finish(board.motion.duration)
	check(board.motion.seal_visible() and board.motion.can_return(), name + " final result retains the seal and return")
	await _shot(view, name + "-end")


func _return(view: Viewport, route: Control, board, first_clear: bool) -> void:
	var count := _receipts.size()
	var identity: String = board.attempt.completion_id
	_button(view, board, "Return")
	check(route.visible and not board.visible and _receipts.size() == count + 1, "Return sends exactly one payload to actual route")
	if _receipts.size() > count:
		var result: Dictionary = _receipts.back()
		check(result.station == "chart" and result.completionId == identity and result.firstClear == first_clear
			and int(result.levelId) == int(board.attempt.puzzle.id.substr(1)), "Return level, identity and first-clear semantics")
	board._return_complete()
	check(_receipts.size() == count + 1 and not board.attempt.consume_receipt(identity), "Duplicate return and consumed receipt cannot emit again")


func _solve(view: Viewport, board) -> void:
	var listener := _on_cue.bind(board.motion)
	if not board.motion.cue_played.is_connected(listener):
		board.motion.cue_played.connect(listener)
	var guard := 0
	while not board.attempt.completed and guard < 32:
		guard += 1
		while board.attempt.page > 1:
			var before: int = board.attempt.page
			_swipe(view, board, 65)
			if board.attempt.page >= before:
				check(false, "Solver can return to the previous tray page")
				return
		var id: String = board.attempt.page_pieces()[0]
		_touch(view, board.viewport_point(board.slot_point(id)))
		await create_timer(0.035).timeout
		for turn in posmod(-int(board.attempt.turns[id]), 4):
			_button(view, board, "Rotate")
		check(board.attempt.turns[id] == 0, "Solver rotates actual selected piece " + id)
		var from: Vector2 = board.viewport_point(board.slot_point(id))
		var to: Vector2 = board.viewport_point(board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift()))
		_touch_event(view, from, true)
		_drag(view, from - Vector2(0, 18))
		_drag(view, to)
		if board.attempt.candidates().size() == 1:
			_cues.clear()
		_touch_event(view, to, false)
		check(id in board.attempt.placed, "Solver releases actual piece " + id)
		if id not in board.attempt.placed:
			break
	check(board.attempt.completed, "Input solution reaches completion")


func _hold_drag(view: Viewport, board, id: String, finger: Vector2) -> void:
	var start: Vector2 = board.viewport_point(board.slot_point(id))
	_touch_event(view, start, true)
	_drag(view, start - Vector2(0, 18))
	_drag(view, board.viewport_point(finger))
	await create_timer(0.14).timeout
	_drag(view, board.viewport_point(finger))
	check(board.drag_id == id and is_equal_approx(board.drag_unit, board.layout.cell), "Lift uses real board scale")


func _swipe(view: Viewport, board, delta: float) -> void:
	var from: Vector2 = board.viewport_point(board.layout.tray.get_center())
	var to := from + Vector2(delta, 0)
	_touch_event(view, from, true)
	_drag(view, to)
	_touch_event(view, to, false)


func _button(view: Viewport, board, key: String) -> void:
	_focus()
	var button: Button = board.target(key)
	check(button.visible and not button.disabled, "Action reachable: " + key)
	if button.visible and not button.disabled:
		_click(view, button.get_global_rect().get_center())


func _focus() -> void:
	if is_instance_valid(_boot) and not _boot.get("_focused"):
		_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _click(view: Viewport, point: Vector2) -> void:
	_focus()
	HomeInput.mouse(view, point, true)
	HomeInput.mouse(view, point, false)


func _touch(view: Viewport, point: Vector2) -> void:
	_touch_event(view, point, true)
	_touch_event(view, point, false)


func _touch_event(view: Viewport, point: Vector2, pressed: bool) -> void:
	if pressed:
		_focus()
	var event := InputEventScreenTouch.new()
	event.position = point
	event.index = 0
	event.pressed = pressed
	view.push_input(event, true)


func _drag(view: Viewport, point: Vector2) -> void:
	var event := InputEventScreenDrag.new()
	event.index = 0
	event.position = point
	view.push_input(event, true)


func _shot(view: Viewport, state: String) -> void:
	if destination.is_empty():
		return
	await process_frame
	_focus()
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	var expected := dimensions if dimensions == DESKTOP else Vector2i(Vector2(dimensions) * CONTENT_SCALE_FACTOR)
	check(image != null and image.get_size() == expected, "%s physical framebuffer %s (got %s)" % [state, expected, image.get_size()])
	check(image.save_png("%s/%d-%s.png" % [destination, dimensions.x, state]) == OK, state + " rendered screenshot")


func _settle_knob(board) -> void:
	_focus()
	for i in 45:
		if board.motion.rotation_alpha() >= 0.999 and board.target("Rotate").visible:
			break
		await process_frame
	check(board.motion.rotation_alpha() >= 0.999 and board.target("Rotate").visible,
		"Selected slot presents a fully settled, actionable rotate knob: " + board.attempt.selected)


func _on_cue(id: String, motion) -> void:
	# The final snap fires synchronously; later cues read the actual playing clock.
	_cues.append({"id": id, "time": 0.0 if id == "chart_snap" else motion.finish_time})


func _observe_finish(view: Viewport, board, name: String) -> void:
	# --fixed-fps 60: retain every second real process frame at native 2x.
	# No seek, timer-based simulation, or disk writes inside the recorded loop.
	var recording: bool = record_illuminate and dimensions != DESKTOP and board.motion.tier != "C"
	var folder := "%s/%d-%s-frames" % [destination, dimensions.x, name]
	var frames: Array[Image] = []
	var receipts_before := _receipts.size()
	var frame_count := ceili((float(board.motion.duration) + 0.5) * 30.0) * 2
	var natural_end: Image
	var afterglow_start := -1.0
	var postroll: SceneTreeTimer
	var deadline := Time.get_ticks_msec() + 15000
	var process_index := 0
	while Time.get_ticks_msec() < deadline:
		if recording and process_index % 2 == 0:
			RenderingServer.force_draw(false)
			frames.append(view.get_texture().get_image())
		if board.motion.settled and afterglow_start < 0.0:
			afterglow_start = board.motion.ambient_time
			postroll = create_timer(0.5)
			if not destination.is_empty():
				RenderingServer.force_draw(false)
				natural_end = view.get_texture().get_image()
		process_index += 1
		if recording and process_index >= frame_count:
			break
		if not recording and postroll != null and postroll.time_left <= 0.0:
			break
		await process_frame
	check(board.motion.settled and board.motion.can_return() and board.motion.seal_visible(), name + " naturally finishes with the seal and enables the return")
	check(is_equal_approx(board.motion.frame_scale(), 1.0), name + " settles frame at original size")
	if board.motion.tier != "C":
		check(board.motion.has_afterglow() and board.motion.ambient_time > afterglow_start + 0.4, name + " natural end retains advancing afterglow")
	check(_receipts.size() == receipts_before, name + " natural ceremony never emits a route receipt before return")
	_check_cues(board.motion.tier)
	if not destination.is_empty():
		if natural_end != null:
			check(natural_end.save_png("%s/%d-%s-natural-end.png" % [destination, dimensions.x, name]) == OK, name + " natural end screenshot")
		await _shot(view, name + "-afterglow")
		var report := FileAccess.open("%s/%d-%s-cues.json" % [destination, dimensions.x, name], FileAccess.WRITE)
		check(report != null, name + " cue evidence file opens")
		if report != null:
			report.store_string(JSON.stringify({"tier": board.motion.tier, "duration": board.motion.duration, "cues": _cues, "frames": frames.size(), "fps": 30, "audio": "cue events verified; PNG sequence has no mixed audio"}, "\t"))
	if recording:
		DirAccess.make_dir_recursive_absolute(folder)
		var expected := Vector2i(Vector2(dimensions) * CONTENT_SCALE_FACTOR)
		check(frames.size() == frame_count / 2, name + " keeps all 30 fps frames through post-roll")
		for i in frames.size():
			check(frames[i].get_size() == expected and frames[i].save_png("%s/%03d.png" % [folder, i]) == OK, name + " recorded native 2x frame")


func _check_cues(tier: String) -> void:
	var ids := ["chart_snap", "chart_astrolabe_spin", "chart_illuminate", "chart_stamp_settle"]
	var times := [0.0, 0.42, 1.05, 2.23 if tier == "A" else 2.73]
	if tier == "C":
		times = [0.0, 0.24, 0.52, 1.13]
	check(_cues.size() == ids.size(), tier + " triggers every authored cue once with no extras")
	for i in mini(_cues.size(), ids.size()):
		check(_cues[i].id == ids[i] and absf(float(_cues[i].time) - float(times[i])) <= 0.035,
			"%s actual sound cue %s at %.2f s (got %s)" % [tier, ids[i], times[i], _cues[i]])
