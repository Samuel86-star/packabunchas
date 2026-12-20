extends SceneTree
## Real Boot/Home/route inputs and chart UI. All progress is isolated in /tmp.
## With a capture directory this also records rendered screenshots on both sizes.

const Boot := preload("res://app/boot.tscn")
const AudioTest := preload("res://tests/audio_test_support.gd")
const HomeInput := preload("res://tests/home_interaction_test.gd")
const ChartLayout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const CONTENT_SCALE_FACTOR := 2.0
const DESKTOP := Vector2i(660, 1428)
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]
var failures: Array[String] = []
var destination := ""
var record_illuminate := false
var dimensions := Vector2i()
var _boot: Control
var _recorded_safe0 := false
var _receipts: Array[Dictionary] = []
var _cues: Array[Dictionary] = []
var _fixture_serial := 0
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
	if "--entry-only" in args:
		await _verify_entry_experience()
		print("PASS: chart entry handoff and first-try feedback" if failures.is_empty() else "FAIL: chart entry handoff and first-try feedback")
		quit(int(not failures.is_empty()))
		return
	await _verify_click_audio()
	if "--audio-only" in args:
		print("PASS: chart click audio boundaries" if failures.is_empty() else "FAIL: chart click audio boundaries")
		quit(int(not failures.is_empty()))
		return
	await _verify_entry_experience()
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
		print("PASS: chart Boot/Home/map touch entry, authored layouts and cuts, drag/turn/page/free hints/in-place reference, 30 production A completions and C replay, skip/reduced/lifecycle and once-only returns")
	else:
		print("FAILED: %d chart integration assertions" % failures.size())
	quit(int(not failures.is_empty()))


func _verify_entry_experience() -> void:
	for logical_size in [Vector2i(320, 568), Vector2i(390, 844)]:
		dimensions = logical_size
		var view := SubViewport.new()
		view.size = logical_size
		root.add_child(view)
		for touch in [true, false]:
			for moment in [0.0, 0.45, 0.90]:
				for action in ["drag", "page", "board", "reference", "hint", "peek"]:
					var board = _entry_fixture(view)
					board._advance_entry(moment)
					check(board.entry_time < 1.05, "Fresh chart is still entering at %.2f" % moment)
					await _entry_handoff(view, board, touch, action, moment)
					board.queue_free()
					await process_frame
		var board = _entry_fixture(view)
		check(board.entry_time == 0 and board.entry_picture_alpha > 0.8,
			"Fresh chart immediately shows the softly developed original painting")
		board._advance_entry(0.75)
		check(board.entry_time < 1.05 and board.entry_picture_alpha > 0,
			"Natural entry retains the complete picture through its quiet observation beat")
		board._advance_entry(0.30)
		check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0,
			"Natural entry completes within 1.05 seconds")
		var attempt = board.attempt
		board.begin(attempt)
		check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0,
			"Reentering the same in-memory attempt skips the entry presentation")
		board.restart()
		check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0, "Menu replay skips entry immediately")
		board.queue_free()
		await process_frame
		var path := _fixture.path_join("entry-%d.cfg" % logical_size.x)
		DirAccess.make_dir_recursive_absolute(_fixture)
		board = _entry_fixture(view, path)
		check(board.attempt.started and board.attempt.save_ok and not FileAccess.file_exists(path), "First entry is session-only")
		board.set_active(false)
		board.set_active(true)
		check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0, "Returning from settings or suspension skips entry")
		board.queue_free()
		await process_frame
		board = _entry_fixture(view, path)
		check(board.entry_time == 0 and board.entry_picture_alpha > 0.8 and not FileAccess.file_exists(path),
			"A new visit without any durable checkpoint starts at the opening")
		board.queue_free()
		await process_frame
		board = _entry_fixture(view, "", true)
		check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0, "Reduced motion opens directly in a playable state")
		await _first_try_feedback(view, board)
		board.queue_free()
		view.queue_free()
		await process_frame
	await _verify_drag_redraw_budget()


func _verify_drag_redraw_budget() -> void:
	dimensions = Vector2i(390, 844)
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board = _entry_fixture(view, "", true)
	var id: String = board.attempt.page_pieces()[0]
	var start: Vector2 = board.slot_point(id)
	board._pointer_down(start, 0)
	board._pointer_move(start - Vector2(0, 20))
	board._flush_refresh()
	await process_frame
	await process_frame
	var draws := {}
	for key in ["canvas", "edit_tray", "edit_tools", "lamp", "picture", "curtain", "instruments", "burst_light",
		"frame_shadow", "welding", "dust", "ceremony_goal", "ceremony_nav", "drag_layer"]:
		draws[key] = 0
		var canvas := board.get("_" + key) as Control
		canvas.draw.connect(func(): draws[key] += 1)
	board._pointer_move(start - Vector2(0, 24))
	board._flush_refresh()
	await process_frame
	await process_frame
	for key in ["canvas", "edit_tray", "edit_tools", "lamp", "picture", "curtain", "instruments", "burst_light", "frame_shadow", "welding",
		"dust", "ceremony_goal", "ceremony_nav"]:
		check(draws[key] == 0, "Pure Chart drag leaves unchanged layer untouched: " + key)
	check(draws.drag_layer > 0, "Pure Chart drag redraws only its independent held-piece layer")
	board._cancel_gesture()
	view.queue_free()
	await process_frame


func _entry_fixture(view: SubViewport, path := "", reduced := false):
	if path.is_empty():
		_fixture_serial += 1
		path = _fixture.path_join("entry-memory-%d.cfg" % _fixture_serial)
		DirAccess.make_dir_recursive_absolute(_fixture)
	var board = preload("res://scenes/star-chart-puzzle/chart_board.tscn").instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	board.set_sound_enabled(false)
	board.set_reduced_motion(reduced)
	var puzzle: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J21
	board.begin(preload("res://scenes/star-chart-puzzle/chart_attempt.gd").new(path, puzzle, puzzle.key))
	board.fit(Rect2(0, 0, view.size.x, view.size.y - (34 if view.size.x == 320 else 0)))
	board.set_active(true)
	# Only the entry clock is advanced manually; GUI input, target hold timers,
	# and tweens remain the same native paths used in the production scene.
	board.set_process(false)
	return board


func _entry_handoff(view: SubViewport, board, touch: bool, action: String, moment: float) -> void:
	var label := "%s %s at %.2f" % ["touch" if touch else "mouse", action, moment]
	var id: String = board.attempt.page_pieces()[0]
	var point: Vector2
	match action:
		"drag": point = board.viewport_point(board.slot_point(id))
		"page": point = board.viewport_point(board.layout.tray.get_center())
		"board": point = board.viewport_point(board.cell_center(board.piece_cell(board.attempt.placed[0])))
		"reference", "peek": point = board.target("ToolReference").get_global_rect().get_center()
		"hint": point = board.target("Hint").get_global_rect().get_center()
	_raw_press(view, point, true, touch)
	var to := point
	if action == "drag":
		_raw_move(view, point - Vector2(0, 20), touch)
		to = board.viewport_point(board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift()))
		_raw_move(view, to, touch)
		check(board.drag_id == id and board.attempt.drag_active, label + " preserves the very first grab")
	elif action == "page":
		to = point - Vector2(65, 0)
		_raw_move(view, to, touch)
	board._advance_entry(0.12)
	check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0,
		label + " completes entry fade and anchors within 120 ms")
	if action == "peek":
		await create_timer(0.29).timeout
		check(board._modal, label + " initial footer hold continues into reference peek")
	_raw_press(view, to, false, touch)
	match action:
		"drag": check(id in board.attempt.placed, label + " first release places the same grabbed piece")
		"page": check(board.attempt.page == 2, label + " first horizontal swipe changes page")
		"board": check(board.note == "已固定", label + " first board click reaches its fixed piece")
		"reference": check(board._modal, label + " first footer click opens reference")
		"hint": check(not board._hint_step.is_empty() and board.attempt.assisted, label + " first footer click authorizes a gesture")
		"peek":
			await create_timer(0.16).timeout
			check(not board._modal and not board.attempt.obscured, label + " releasing that initial hold closes peek")
	check(board.attempt.placed.size() >= board.attempt.puzzle.preset.size(), label + " preserves every preset anchor")


func _raw_press(view: Viewport, point: Vector2, down: bool, touch: bool) -> void:
	if touch:
		_touch_event(view, point, down)
	else:
		HomeInput.mouse(view, point, down)


func _raw_move(view: Viewport, point: Vector2, touch: bool) -> void:
	if touch:
		_drag(view, point)
	else:
		var event := InputEventMouseMotion.new()
		event.position = point
		event.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(event, true)


func _feedback_drop(view: Viewport, board, id: String, cell: Vector2i) -> void:
	var from: Vector2 = board.viewport_point(board.slot_point(id))
	var to: Vector2 = board.viewport_point(board.cell_center(cell) + Vector2(0, board.drag_lift()))
	_touch_event(view, from, true)
	_drag(view, from - Vector2(0, 20))
	_drag(view, to)
	board._flush_refresh()
	check(board.preview == cell and board.rejected_alpha == 0, "Drag preview remains neutral before any drop verdict")
	_touch_event(view, to, false)


func _first_try_feedback(view: Viewport, board) -> void:
	for count in range(1, 7):
		var id: String = board.attempt.page_pieces()[0]
		_feedback_drop(view, board, id, board.piece_cell(id))
		check(id in board.attempt.placed and board.clean_streak == mini(count, 4),
			"Consecutive first-try correct placements build a modest streak capped at four")
	var id: String = board.attempt.page_pieces()[0]
	var other: String = board.attempt.page_pieces()[1]
	var wrong: Vector2i = board.piece_cell(other)
	for rejection in 3:
		_feedback_drop(view, board, id, wrong)
		check(id not in board.attempt.placed and board.clean_streak == 0, "A wrong slot resets the clean-placement streak")
	check(board.note == "先按住左下角核对原图", "Three wrong slots for one piece within three seconds show the gentle reference cue")
	_feedback_drop(view, board, id, board.piece_cell(id))
	check(id in board.attempt.placed and board.clean_streak == 0,
		"Correcting an already-tried piece does not count as a first-try placement")
	var clean: String = board.attempt.page_pieces()[0]
	_feedback_drop(view, board, clean, board.piece_cell(clean))
	check(board.clean_streak == 1, "A fresh piece can start a new first-try streak")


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
	_boot.bridge_save_path = ""
	_boot.convoy_save_path = ""
	_receipts.clear()
	_boot.chart_returned.connect(func(receipt: Dictionary): _receipts.append(receipt.duplicate(true)))
	view.add_child(_boot)
	await _verify_route(view)
	check(await AudioTest.free_and_wait(_boot if desktop else view), "Chart teardown releases music and effects")
	_boot = null


func _verify_route(view: Viewport) -> void:
	var started := Time.get_ticks_msec()
	var deadline := started + 15000
	while _boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		if _boot.phase_name() == "failed" and _boot._in_flight.is_empty():
			break
		await process_frame
		# --fixed-fps advances Boot's timeout faster than threaded loads can run.
		# Pace only the outstanding loads, leaving arrival and capture at native delta.
		if not _boot._in_flight.is_empty():
			var ahead := roundi(_boot._elapsed * 1000.0) - (Time.get_ticks_msec() - started)
			if ahead > 0:
				OS.delay_msec(ahead)
	if _boot.phase_name() != "home":
		check(false, "Cold boot reaches Home (phase=%s, pending=%s)" % [_boot.phase_name(), _boot._in_flight.keys()])
		return
	_focus()
	await process_frame
	var home := _boot.get_node_or_null("Stage/Home") as Control
	if home == null:
		check(false, "Home phase exposes Stage/Home")
		return
	_click(view, home.get_global_transform() * Vector2(556, 345))
	await LobbyTest.wait_for_route(_boot)
	var route := _boot.get("_station_route") as Control
	if route == null or not route.visible or route.station_key != &"chart":
		check(false, "Home chart plaque opens actual route")
		return
	var board = await _open_with_settings_check(view, route)
	if board == null:
		return
	await _j01(view, route, board)
	# Unlock every production node by actual placement and acknowledged return.
	for id in range(2, 31):
		board = await _open(view, route, id)
		if board == null:
			break
		match id:
			4: await _j04(view, route, board)
			7: await _j07(view, route, board)
			29: await _j29(view, route, board)
			_:
				board.set_reduced_motion(false)
				if id == 21:
					await _j21_search(view, board)
				await _solve(view, board)
				check(board.motion.tier == "A" and board.motion.playing and board.finish_marks.is_empty(),
					"J%02d starts generic picture-safe completion" % id)
				board.motion.sample_finish(board.motion.duration)
				if not board.motion.has_afterglow():
					check(not board.motion.is_processing(), "J%02d settled Ceremony stops when no afterglow is visible" % id)
				check(board.motion.clean_picture_visible() and board.motion.seal_visible() and board.motion.can_return(),
					"J%02d completes with picture, seal and reachable exit" % id)
				if id == 2:
					board.motion._sampling = false
					board.motion._process(board.motion.duration + 3.0)
					check(not board.motion.has_afterglow() and not board.motion.is_processing(),
						"Natural afterglow fades and stops after its bounded tail")
				_return(view, route, board, true)
	check(route.level_count() == 30 and route.level_state(30) == &"complete"
		and route.level_state(31) == &"unavailable" and route._current == 0,
		"All thirty acknowledged clears finish the route without a phantom J31")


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
	check(is_equal_approx(card.get_global_rect().size.x, route_card.size.x)
		and card.get_global_rect().get_center().is_equal_approx(route_card.get_center()),
		"Chart replay confirmation follows the width and center of its menu")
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
	check(not board.replay_restore_visible() and not board.target("CancelRestart").visible,
		"Entering or automatically replaying a chart does not expose menu-only recovery")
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
	var board_box: Rect2 = board.layout.board
	var outer: Rect2 = board.layout.board_outer
	check(board.layout.safe_bottom == reserved, "Board uses the supplied bottom safe inset")
	check(board.layout.cell >= 44
		and board_box.size == Vector2(board.attempt.puzzle.cols, board.attempt.puzzle.rows) * board.layout.cell
		and outer.position.x > 0 and outer.end.x < board.layout.view.x,
		"All production grids retain square readable cells and background margins")
	check(board_box.position.x - outer.position.x == (5.0 if compact else 13.0)
		and board.layout.plaque.position.y - outer.end.y >= (4 if compact else 10), "Frame and its plaque clearance")
	check(board.layout.piece_unit == (41.0 if compact else 62.0)
		and board.layout.tray.size.y == (142.0 if compact else 172.0), "Full size tray art and candidate pieces")
	check(board._canvas.texture_filter == CanvasItem.TEXTURE_FILTER_LINEAR, "Glyph canvas samples without mipmaps")
	if dimensions != DESKTOP:
		check(is_equal_approx(CanvasText.physical_transform(board._canvas).x.length(), CONTENT_SCALE_FACTOR * minf(float(dimensions.x) / 390.0, float(dimensions.y) / 844.0) if dimensions.x == 430 else CONTENT_SCALE_FACTOR), "Glyph raster sees the true physical pixel density")
	check(board.layout.goal.end.y + (6 if compact else 10) <= outer.position.y, "Goal and its shadow leave board clearance")
	check(board.layout.bar.end.y <= board.layout.view.y - reserved, "Footer respects bottom safe area")
	if compact:
		check(board.layout.bar.end.y == 568.0 - reserved, "Compact toolbar rests on the bottom safe line")
	check(board.layout.tray.position.x > 0 and board.layout.tray.end.x < board.layout.view.x, "Tray leaves background margins")
	for i in 3:
		var rotate: Rect2 = board.rotate_rect(i)
		var grab: Rect2 = board.slot_rect(i)
		check(grab.size.x >= 44 and grab.size.y >= 44 and absf(grab.get_center().y - board.layout.tray.get_center().y) <= 1,
			"Full-size grab follows the candidate row")
		check(rotate.size == Vector2(44, 44) and rotate.get_center().x == grab.get_center().x and grab.position.y - rotate.end.y >= 8,
			"Rotate hit target sits above its own grab area")
		check(board.target("ToolReference").position.y - rotate.end.y >= 8 and not rotate.intersects(board.layout.plaque),
			"Rotate leaves the title and footer controls clear")
	var third: Vector2 = board.layout.slots[2].get_center()
	var dot_radius := 2.35 if compact else 2.65
	var dot_floor := ChartLayout.dots(board.layout, 7)[0].y + dot_radius
	check(third.y - board.layout.piece_unit * 0.7 - dot_floor >= 2.0,
		"Even a fully raised third-slot tab clears the seven-dot group")
	check(board.layout["return"].position.y >= board.layout.skip.end.y + 8, "Skip and return hit targets cannot overlap")
	var nav_to_physical: Transform2D = board.get_viewport().get_stretch_transform()
	for key in ["Back", "Settings"]:
		var hit: Rect2 = nav_to_physical * board.target(key).get_global_rect()
		check(hit.size.x >= 43.9999 and hit.size.y >= 43.9999, "Shared navigation has at least 44 physical px hit targets: " + key)
	check(not board._targets.has("Undo") and board.target("ToolReference").visible,
		"Footer exposes reference instead of a general undo action")
	if int(board.attempt.puzzle.number) > 2:
		check(board.tray_guidance_visible(), "Every nonempty tray retains its action line")
	check(board.motion._streams.size() == 9 and AudioServer.get_bus_index("SFX") >= 0, "All nine chart streams load into the existing SFX bus")


func _j01(view: Viewport, route: Control, board) -> void:
	check(board.teaching and board.target("SkipTeaching").visible and board.attempt.placed.size() == 2, "J01 opens with first teaching and two fixed pieces")
	check(not board.target("HideNote").visible and board.target("SkipTeaching").accessibility_name == "知道了",
		"J01 acknowledges the instructions without offering to skip the level")
	await _shot(view, "j01-teaching")
	var capsule := Rect2(board.size.x - 82, 6, 72, 32)
	_boot.set_native_capsule(capsule)
	var lamp: Rect2 = board.paint._lamp_boxes()[0]
	var local_capsule: Rect2 = board.local_capsule()
	check(is_equal_approx(local_capsule.position.x - lamp.end.x, 7.0), "Host capsule shifts lamp and wick left by exactly the specified clearance")
	await _shot(view, "j01-native-capsule")
	_boot.set_native_capsule(Rect2())
	board._gesture_feedback("上次指引待领取")
	board._refresh()
	check(board.target("HideNote").visible and not board.target("SkipTeaching").visible, "A hint note replaces the teaching action")
	_button(view, board, "HideNote")
	check(board.teaching and board.target("SkipTeaching").visible and not board.target("HideNote").visible,
		"Closing a note restores the teaching without skipping it")
	var initial_pieces: Array = board.attempt.placed.duplicate()
	_button(view, board, "SkipTeaching")
	check(not board.teaching and not board.target("SkipTeaching").visible and not board.attempt.completed
		and board.attempt.placed == initial_pieces, "Acknowledging teaching keeps the same two pieces and level")
	var fixed_id: String = board.attempt.placed[0]
	_touch(view, board.viewport_point(board.cell_center(board.piece_cell(fixed_id))))
	check(board.note == "已固定" and board.attempt.selected.is_empty() and not board.target("Rotate").visible, "Fixed piece only emits the fixed-piece hint")
	_touch(view, board.viewport_point(board.slot_point(board.attempt.page_pieces()[0])))
	await create_timer(0.10).timeout
	# SceneTree emits timer timeouts before processing tweens and painting this frame.
	await process_frame
	check(board.tray_note_alpha == 1, "Selecting a piece retains the persistent action line")
	_button(view, board, "Hint")
	check(board._hint_step.get("id") == board.attempt.selected and board.hint_selected == board.attempt.selected
		and board.attempt.assisted and board.attempt.gesture.total_used == 1 and not board._targets.has("HintAction"),
		"First Hint authorizes a real gesture for the selected piece")
	var grant: Dictionary = board._hint_step.duplicate(true)
	var writes: int = board.attempt.gesture_write_count
	_button(view, board, "Hint")
	check(board._hint_step == grant and board.attempt.gesture.total_used == 1 and board.attempt.gesture_write_count == writes,
		"Repeated footer Hint replays the same piece without another charge or write")
	await _settle_knob(board)
	await create_timer(0.09).timeout
	check(board.tray_note_alpha == 1, "Gesture display selection retains the persistent action line clear of the rotate knob")
	await _shot(view, "j01-hint-revealed")
	check(board._gesture_copy.is_empty() and board.target("Hint").visible and board.attempt.hint_answer().is_empty(),
		"Pure gesture leaves no text drawer or legacy answer")
	var bounds: Rect2 = board.layout.board
	await _solve(view, board)
	check(board.motion.tier == "A" and board.motion.duration == 2.45 and board.attempt.first_clear, "J01 actual last release starts A")
	check(board.layout.board == bounds, "Ceremony preserves logical board geometry while presentation transforms it")
	await _observe_finish(view, board, "j01-a")
	_check_guard(board, "A")
	await _finish_keyframes(view, board, "j01-a")
	await _shot(view, "j01-complete")
	await _retry_failed_return(view, route, board)
	var first_id: String = _receipts.back().completionId
	board = await _open(view, route, 1)
	check(not board.attempt.completed and board.attempt.cleared and board.attempt.history.is_empty()
		and not board.attempt.undo(), "Consumed completion reopens as replay without an undo into the result")
	await _solve(view, board)
	check(board.motion.tier == "C" and board.motion.duration == 1.30 and not board.attempt.first_clear and board.attempt.completion_id != first_id, "Replay starts C with its own completion identity")
	await _observe_finish(view, board, "j01-c")
	_check_guard(board, "C")
	# Restart actual playback after deterministic timeline inspection, then skip.
	_focus()
	board.motion.finish_player.stop()
	board.motion.begin("C")
	var deadline := Time.get_ticks_msec() + 3000
	while not board.target("Skip").is_visible_in_tree() and Time.get_ticks_msec() < deadline:
		await process_frame
	check(board.motion.can_skip(), "C skip becomes actionable after last piece settles (t=%.3f, active=%s)" %
		[board.motion.finish_time, board._active])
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
	check(board.attempt.placed.size() == 3 and board.attempt.page_count() == 1, "J04 authored three fixed pieces and one page")
	await _shot(view, "j04-idle")
	_touch(view, board.viewport_point(board.slot_point(board.attempt.page_pieces()[0])))
	await create_timer(0.15).timeout
	await _reference_context(view, board, "j04-reference")
	await _hint_save_retry(view, board)
	await _solve(view, board)
	check(board.motion.tier == "A" and board.motion.duration == 2.45 and board.finish_marks.is_empty(), "New J04 uses picture-safe A without old painting coordinates")
	await _observe_finish(view, board, "j04-a")
	_check_guard(board, "A")
	await _finish_keyframes(view, board, "j04-a")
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


func _wait_overlay(board, expected: float) -> void:
	var deadline := Time.get_ticks_msec() + 1500
	while Time.get_ticks_msec() < deadline:
		if is_equal_approx(board.overlays, expected) and board._modal == (expected > 0.0) and board.attempt.obscured == (expected > 0.0 or not board._active):
			return
		await process_frame
	check(false, "Reference overlay reaches expected state %.2f; actual %.4f modal=%s" % [expected, board.overlays, board._modal])


func _reference_context(view: Viewport, board, label: String) -> void:
	var before: Dictionary = board.attempt._board()
	var hint: Dictionary = board.attempt.hint.duplicate(true)
	var assisted: bool = board.attempt.assisted
	var reveals: int = board.attempt.hint_reveal_count
	var revision: int = board.attempt._revision
	var geometry: Rect2 = board.layout.board
	_button(view, board, "Reference")
	await _wait_overlay(board, 1.0)
	check(board.get("_modal") and board.attempt.obscured and board.target("ToolReference").visible
		and not board.target("Hint").visible and not board.target("Rotate").visible,
		"Reference keeps the footer return reachable while blocking puzzle and hint actions")
	check(board.target("ToolReference").accessibility_name == "返回拼图",
		"Footer reference synchronizes its active return label")
	check(board.layout.board == geometry and Rect2(board.target("CloseReference").position, board.target("CloseReference").size) == board.layout.thumb,
		"Reference preserves board geometry and keeps its close target on the original thumbnail")
	await _shot(view, label)
	_swipe(view, board, -65)
	check(board.get("_modal") and board.attempt._board() == before and board.attempt.hint == hint,
		"A swipe over the dim tray neither closes reference nor changes its page")
	_touch_event(view, board.viewport_point(geometry.get_center()), true)
	_touch_event(view, board.viewport_point(board.layout.tray.get_center()), false)
	check(board.get("_modal"), "Dragging away from the close press does not activate either surface")
	_button(view, board, "CloseReference")
	await _wait_overlay(board, 0.0)
	check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before
		and board.attempt.hint == hint, "Original thumbnail restores exact context without click-through")
	# Every authorized close surface consumes its own gesture, including the dim hint button.
	for surface in ["piece", "hint", "picture", "footer"]:
		_button(view, board, "ToolReference")
		await _wait_overlay(board, 1.0)
		match surface:
			"piece": _touch(view, board.viewport_point(board.slot_point(board.attempt.page_pieces().back())))
			"hint": _click(view, board.viewport_point(board.layout.hint.get_center()))
			"picture": _touch(view, board.viewport_point(geometry.get_center()))
			"footer": _button(view, board, "ToolReference")
		await _wait_overlay(board, 0.0)
		check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before
			and board.attempt.hint == hint, surface + " closes reference without selection, rotation, paging or hint click-through")
	for key in ["Reference", "ToolReference"]:
		await _reference_peek(view, board, key, before, hint)
	_button(view, board, "Reference")
	await _wait_overlay(board, 1.0)
	var was_reduced: bool = board._reduced
	board.set_reduced_motion(false)
	_touch(view, board.viewport_point(geometry.get_center()))
	board.set_reduced_motion(true)
	board.set_reduced_motion(was_reduced)
	await create_timer(0.16).timeout
	check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before
		and board.attempt.hint == hint, "Changing reduced motion during close releases the edit lock and preserves context")
	check(board.attempt.assisted == assisted and board.attempt.hint_reveal_count == reveals
		and board.attempt._revision == revision, "Reference is free and does not write gameplay or assistance state")


func _reference_peek(view: Viewport, board, key: String, before: Dictionary, hint: Dictionary) -> void:
	var point: Vector2 = board.target(key).get_global_rect().get_center()
	for touch in [false, true]:
		if touch:
			_touch_event(view, point, true)
		else:
			HomeInput.mouse(view, point, true)
		await create_timer(0.18).timeout
		check(not board.get("_modal"), key + " does not enter peek before the 250 ms hold threshold")
		await _wait_overlay(board, 1.0)
		check(board.get("_modal") and board.attempt.obscured, key + " real held button enters peek after 250 ms")
		if touch:
			_touch_event(view, point, false)
		else:
			HomeInput.mouse(view, point, false)
		await _wait_overlay(board, 0.0)
		check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before
			and board.attempt.hint == hint, key + " peek release closes without a second toggle or gameplay mutation")
		# A quick tap must toggle once and its expired hold timer must stay canceled.
		if touch:
			_touch(view, point)
		else:
			_click(view, point)
		await _wait_overlay(board, 1.0)
		check(board.get("_modal"), key + " quick release remains toggled after the old hold deadline")
		_button(view, board, "ToolReference")
		await create_timer(0.17).timeout
		# Cancellation before the threshold must not turn into a delayed peek.
		_touch_event(view, point, true)
		var canceled := InputEventScreenTouch.new()
		canceled.position = point
		canceled.index = 0
		canceled.canceled = true
		view.push_input(canceled, true)
		await _wait_overlay(board, 0.0)
		check(not board.get("_modal") and not board.attempt.obscured, key + " canceled hold never opens a delayed reference")
	# A system cancellation after peek has opened must also release the overlay lock.
	_touch_event(view, point, true)
	await _wait_overlay(board, 1.0)
	var canceled := InputEventScreenTouch.new()
	canceled.position = point
	canceled.index = 0
	canceled.canceled = true
	view.push_input(canceled, true)
	await create_timer(0.17).timeout
	check(not board.get("_modal") and not board.attempt.obscured and board.attempt._board() == before
		and board.attempt.hint == hint, key + " cancellation during peek closes cleanly without toggle or click-through")


func _j07(view: Viewport, route: Control, board) -> void:
	var id := "J07-r0c1"
	check(id in board.attempt.page_pieces() and board.attempt.turns[id] == 3, "J07 authored opening target starts at 270 degrees")
	_touch(view, board.viewport_point(board.slot_point(id)))
	await _settle_knob(board)
	_check_turn_sweep(board, id)
	await _shot(view, "j07-270-selected")
	var snapshot: Dictionary = board.attempt._board()
	var cell: Vector2i = board.piece_cell(id)
	var finger: Vector2 = board.cell_center(cell) + Vector2(0, board.drag_lift())
	await _hold_drag(view, board, id, finger)
	check(not board.target("Rotate").visible, "Lifting the selected piece hides its rotate target")
	check(board.preview == cell and board.rejected_alpha == 0 and board.attempt.placed.size() == 1, "Wrong-turn hover has neutral slot preview and no answer diagnostic")
	await _shot(view, "j07-wrong-turn-neutral")
	_touch_event(view, board.viewport_point(finger), false)
	check(board.attempt._board() == snapshot and board.attempt.history.is_empty() and board.rejected_alpha > 0 and board.travel.get("kind") == "wrong-turn" and board.note == "位置对了，转一转", "Wrong-turn release explains orientation and rebounds without committing")
	await _shot(view, "j07-wrong-turn-rebound")
	await create_timer(0.34).timeout
	await _settle_knob(board)
	_touch(view, board.viewport_point(board.rotate_center(board.slot(id))))
	check(board.attempt.turns[id] == 0, "Actual rotate tap commits 270 to zero immediately")
	for i in 4:
		if i % 2 == 0:
			_touch(view, board.viewport_point(board.slot_point(id)))
		else:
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
	var shell := "J07-r2c0"
	_touch(view, board.viewport_point(board.slot_point(shell)))
	await _settle_knob(board)
	check(board.attempt.placed.size() == 2 and board.attempt.selected == shell,
		"J07 2/9 selects the now-visible shell")
	_button(view, board, "Hint")
	check(board._hint_step.get("id") == shell and board.hint_selected == shell
		and board.attempt.gesture.total_used == 1 and board.attempt.hint_answer().is_empty()
		and not board.paint.hint_region_box().has_area(),
		"Selected shell receives a complete gesture without a region or legacy answer")
	await _shot(view, "j07-shell-region")
	var grant: Dictionary = board._hint_step.duplicate(true)
	await _settle_knob(board)
	for turn in 4:
		_button(view, board, "Rotate")
	check(board._hint_step == grant and board.attempt.gesture_write_count >= 1
		and board.attempt.hint_reveal_count == 1 and board.attempt.gesture.total_used == 1,
		"Same-piece rotation preserves its authorization and reveal count")
	await _reference_context(view, board, "j07-shell-reference")
	await _shot(view, "j07-shell-revealed")
	await _reference_context(view, board, "j07-revealed-reference")
	var revealed_count: int = board.attempt.hint_reveal_count
	_button(view, board, "Rotate")
	check(board._hint_step.get("id") == shell and board.attempt.gesture.total_used == 1
		and board.attempt.gesture.authorization.completed == false
		and board.attempt.hint_reveal_count == revealed_count,
		"Rotating the same shell retains free replay until actual landing")
	# Restore the shell's opening orientation before the existing undo scenario.
	for turn in 3:
		_button(view, board, "Rotate")
	var other: String = board.attempt.page_pieces()[0]
	_touch(view, board.viewport_point(board.slot_point(other)))
	await create_timer(0.15).timeout
	_button(view, board, "Rotate")
	check(board.attempt.undo(), "Domain undo remains available without a footer entry")
	board._refresh()
	check(id not in board.attempt.placed and board.attempt.turns[id] == 0 and board.attempt.turns[other] == int(board.attempt.piece(other).initialTurn), "Undo restores snap snapshot including later turns of other piece")
	await _shot(view, "j07-domain-undo")
	await _restart_context(view, board)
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


func _restart_context(view: Viewport, board) -> void:
	var before: Dictionary = board.attempt._board()
	var history: Array = board.attempt.history.duplicate(true)
	check(not board.target("CancelRestart").visible, "Ordinary placements never expose replay recovery")
	_menu_restart(view, board)
	check(board.replay_restore_visible() and board.target("CancelRestart").visible
		and board.attempt.placed == board.attempt.puzzle.preset, "Confirmed menu replay exposes the lightweight return-to-previous-game action")
	var recovery: Rect2 = board.target("CancelRestart").get_global_rect()
	check(not recovery.intersects(board.target("Reference").get_global_rect())
		and recovery.get_center().y < board.viewport_point(board.layout.board.position).y,
		"Replay recovery stays above the board and clear of the reference thumbnail")
	_button(view, board, "CancelRestart")
	check(board.attempt._board() == before and board.attempt.history == history
		and not board.replay_restore_visible() and not board.target("CancelRestart").visible,
		"Return to previous game restores the complete snapshot exactly once")
	board.target("CancelRestart").pressed.emit()
	check(board.attempt._board() == before and board.attempt.history == history,
		"Duplicate recovery activation cannot undo a previous placement")
	_menu_restart(view, board)
	var id: String = board.attempt.page_pieces()[0]
	_touch(view, board.viewport_point(board.slot_point(id)))
	await _settle_knob(board)
	for turn in posmod(-int(board.attempt.turns[id]), 4):
		_button(view, board, "Rotate")
	check(board.replay_restore_visible(), "Selection and rotation before the first new placement retain replay recovery")
	var finger: Vector2 = board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift())
	await _hold_drag(view, board, id, finger)
	_touch_event(view, board.viewport_point(finger), false)
	check(id in board.attempt.placed and not board.replay_restore_visible() and not board.target("CancelRestart").visible,
		"First new successful placement expires replay recovery")
	var placed: Dictionary = board.attempt._board()
	board.target("CancelRestart").pressed.emit()
	check(board.attempt._board() == placed, "Expired recovery never discards the new placement")
	# Keep exercising the lower-level undo contract while confirming it cannot resurrect the UI permission.
	check(board.attempt.undo(), "Domain undo still restores a replay's first placement")
	board._refresh()
	check(not board.replay_restore_visible(), "Domain undo after a placement cannot resurrect expired replay recovery")
	check(board.attempt.undo() and board.attempt._board() == before and board.attempt.history == history,
		"Retained domain restart snapshot restores the original board independently of the UI permission")
	board._refresh()


func _menu_restart(view: Viewport, board) -> void:
	_button(view, board, "Settings")
	var settings: Control = _boot.get_node("SettingsPanel")
	_click(view, settings.get_node("Card/restart").get_global_rect().get_center())
	_click(view, settings.get_node("Card/restart_confirm").get_global_rect().get_center())
	check(not settings.visible and board._active, "Menu replay confirmation returns to the active chart")


func _hint_save_retry(view: Viewport, board) -> void:
	var path: String = board.attempt._path
	board._select(board.attempt.page_pieces()[0])
	var original := FileAccess.get_file_as_bytes(path)
	var count: int = board.attempt.hint_reveal_count
	var assisted: bool = board.attempt.assisted
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Inject gesture save failure")
	_button(view, board, "Hint")
	check(board._hint_step.is_empty() and board._gesture_copy == "暂时无法保存，请重试"
		and not board.attempt.save_ok and board.attempt.assisted == assisted
		and board.attempt.hint_reveal_count == count and board.attempt.gesture.total_used == 0
		and board.target("Hint").visible and FileAccess.get_file_as_bytes(path) == original,
		"Failed gesture save exposes no action or assistance and keeps explicit retry reachable")
	check(DirAccess.remove_absolute(path + ".tmp") == OK, "Remove gesture save blocker")
	_button(view, board, "Hint")
	check(not board._hint_step.is_empty() and board.attempt.assisted and board.attempt.hint_reveal_count == count + 1
		and board.attempt.gesture.total_used == 1, "Explicit free retry saves assistance once before displaying the gesture")
	await _settle_knob(board)


func _check_turn_sweep(board, id: String) -> void:
	var slot_index: int = board.slot(id)
	var center: Vector2 = board.slot_point(id)
	var face_bottom: float = board.rotate_center(slot_index).y + board.layout.rotate_d * .5
	var upper: float = board.layout.plaque.end.y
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
			var at: Vector2 = board.tray_origin(id, center.x, board.layout.piece_unit * scale, angle)
			for point in board.art.trace(id, at, board.layout.piece_unit * scale, angle):
				clearance = minf(clearance, minf(minf(point.y - upper, point.y - face_bottom), minf(point.x - left, right - point.x)))
	check(clearance >= 1.0, "J07 true cut clears plaque, adjacent columns and rotate through normal and merged turns")


func _j21_search(view: Viewport, board) -> void:
	for page in range(2, 7):
		_swipe(view, board, -65)
	check(board.attempt.page == 6 and board.attempt.selected.is_empty(), "J21 starts the search on the last of six pages")
	_button(view, board, "Hint")
	var recommended: String = board._hint_step.get("id", "")
	check(recommended == "J21-r3c3" and board.slot(recommended) >= 0 and board._display_page() == 1
		and board.attempt.page == 6 and board.attempt.selected.is_empty() and board.hint_selected == recommended
		and board.attempt.assisted and board.attempt.gesture.total_used == 1,
		"J21 locates the recommended piece in display state without writing page or selection")
	_button(view, board, "ToolReference")
	check(not board._targets.has("HintAction") and not board.attempt.reveal_hint(),
		"A preview cannot record another assist or expose a legacy answer")
	board.request_back()
	await create_timer(0.2).timeout
	check(board.attempt.page == 6 and board._hint_step.get("id") == recommended and board.target("Hint").visible
		and not board._targets.has("HintAction"), "Closing reference preserves replay authorization without autoplay")


func _j29(view: Viewport, route: Control, board) -> void:
	check(board.attempt.placed.is_empty() and board.attempt.page_count() == 7, "J29 starts 0/20 with seven pages")
	for expected in range(2, 8):
		_swipe(view, board, -65)
		check(board.attempt.page == expected and board.attempt.selected.is_empty(), "Horizontal swipe advances exactly one page")
	await create_timer(0.2).timeout
	_button(view, board, "Hint")
	check(board._hint_step.get("id") == board.attempt.puzzle.hintOrder[0]
		and board.hint_selected == board.attempt.puzzle.hintOrder[0] and board._display_page() == 1
		and board.attempt.page == 7 and board.attempt.selected.is_empty()
		and not board._targets.has("HintAction") and board.attempt.assisted,
		"From page seven Hint locates the first authored piece through display-only paging")
	for expected in range(2, 8):
		_swipe(view, board, -65)
	await create_timer(0.2).timeout
	var last: String = board.attempt.page_pieces()[1]
	_touch(view, board.viewport_point(board.slot_point(last)))
	check(board.attempt.selected == last, "J29 touch selects the second piece")
	await _settle_knob(board)
	var dots := ChartLayout.dots(board.layout, board.attempt.page_count())
	check(dots.size() == 7 and board.peeks().size() == 1 and board.peeks()[0].direction == -1, "Last page retains seven dots and left neighbour only")
	for dot in dots:
		check(board.layout.tray.has_point(dot) and not board.layout.plaque.has_point(dot), "All seven dots belong to tray and clear plaque")
	if dimensions.x == 320:
		check(dots[6].x == board.layout.tray.end.x - 18 and dots[0].x - 2.25 - board.layout.plaque.end.x >= 8, "Compact J29 whole dots remain on paper clear of plaque and frame")
	await _shot(view, "j29-page7-selected2")
	_swipe(view, board, -65)
	check(board.attempt.page == 7 and board.attempt.selected == last, "End-page swipe leaves selection intact")
	_swipe(view, board, 65)
	check(board.attempt.page == 6 and board.attempt.selected.is_empty(), "Leaving page clears selection")
	_swipe(view, board, -65)
	check(board.attempt.page == 7 and board.attempt.selected.is_empty(), "Returning does not reselect")
	_button(view, board, "Back")
	check(route.visible and not board.visible, "Mid-puzzle return restores route without completion payload")
	var count := _receipts.size()
	board = await _open(view, route, 29)
	check(board.attempt.page == 1 and board.attempt.placed.is_empty() and board.attempt.selected.is_empty()
		and board.attempt.history.is_empty() and board.attempt.assisted and board.attempt.gesture.total_used == 1
		and _receipts.size() == count, "Reopen resets the unfinished page but preserves assistance and produces no receipt")
	board.set_reduced_motion(true)
	await _solve(view, board)
	check(board.attempt.completed and board.attempt.placed.size() == 20 and board.motion.settled, "J29 all twenty pieces solve using actual controls")
	await _shot(view, "j29-complete")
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
	if board.motion.settled and not board.motion.has_afterglow():
		check(not board.motion.is_processing(), label + " has no idle Ceremony process")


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
		await process_frame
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
	_button(view, board, "Back")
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
		if board.attempt.turns[id] != 0:
			await _settle_knob(board)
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
	RenderingServer.force_sync()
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


func _retry_failed_return(view: Viewport, route: Control, board) -> void:
	var receipt: Dictionary = board.attempt.completion_receipt()
	var path: String = board.attempt._path
	var original := FileAccess.get_file_as_bytes(path)
	var count := _receipts.size()
	route._scroll_to(route._offset + 24.0)
	var offset: float = route._offset
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Inject chart return receipt write failure")
	_button(view, board, "Back")
	check(not route.visible and board.visible and _receipts.size() == count and not board.attempt.receipt_consumed
		and not board._returned and board.target("Return").visible,
		"Failed chart consumption stays on result with an actionable retry and zero notifications")
	check(is_equal_approx(route._offset, offset) and FileAccess.get_file_as_bytes(path) == original,
		"Failed chart consumption neither focuses next level nor changes saved bytes")
	var revision: int = board.attempt._revision
	var result_board: Dictionary = board.attempt._board()
	board.restart()
	check(board.attempt._board() == result_board and board.attempt.completed and not board.restart_allowed(),
		"Pending chart receipt rejects direct board restart")
	_button(view, board, "Settings")
	var settings := _boot.get_node("SettingsPanel") as Control
	check(not settings.get_node("Card/restart").visible, "Pending result menu exposes no restart action")
	_boot._game_menu_action(&"restart_confirm")
	check(board.attempt._board() == result_board and board.attempt.completed, "Forged restart-confirm cannot discard pending chart result")
	check(settings.visible and not board._active, "Rejected restart-confirm leaves the current settings modal intact")
	_click(view, settings.get_node("Card/resume").get_global_rect().get_center())
	check(not settings.visible and board._active, "Explicit resume returns to the pending chart result")
	DirAccess.remove_absolute(path + ".tmp")
	check(board.attempt.completed and board.attempt.completion_id == receipt.completionId,
		"Failed chart return retains the same pending receipt in place")
	board.motion.sample_finish(board.motion.duration)
	_return(view, route, board, true)
	check(board.attempt._revision == revision + 1, "In-place receipt retry adds exactly one revision")
	check(_receipts.size() == count + 1 and is_equal_approx(route._offset, clampf(route._world_y(2) - route._focus_y(), route._min_offset, route._max_offset)),
		"Recovered chart return notifies exactly once and focuses the next playable level")
	_boot._return_to_chart_route(receipt)
	check(_receipts.size() == count + 1, "Duplicate hidden chart return cannot notify again")


func _verify_click_audio() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	var board := preload("res://scenes/star-chart-puzzle/chart_board.tscn").instantiate()
	view.add_child(board)
	var clicks: Array[String] = []
	var cues: Array[String] = []
	board.ui_click_requested.connect(func(): clicks.append("click"))
	board.motion.cue_played.connect(func(id: String): cues.append(id))
	var puzzle: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J01
	_verify_piece_audio(view, board, puzzle, clicks, cues)
	for reduced in [false, true]:
		var attempt = _isolated_attempt(puzzle)
		board.begin(attempt)
		board.set_active(true)
		board.set_sound_enabled(true)
		board.set_reduced_motion(reduced)
		board._advance_entry(2.0)
		clicks.clear()
		cues.clear()
		var hint: Vector2 = board.target("Hint").get_global_rect().get_center()
		HomeInput.mouse(view, hint, true)
		check(clicks.is_empty(), "Chart press alone stays silent")
		var outside := InputEventMouseMotion.new()
		outside.position = Vector2(2, 2)
		outside.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(outside, true)
		HomeInput.mouse(view, Vector2(2, 2), false)
		check(clicks.is_empty(), "Chart mouse drag-out release stays silent")
		_touch_event(view, hint, true)
		var canceled := InputEventScreenTouch.new()
		canceled.position = hint
		canceled.index = 0
		canceled.canceled = true
		view.push_input(canceled, true)
		check(clicks.is_empty(), "Chart canceled touch stays silent")
		board.target("CancelRestart").pressed.emit()
		check(clicks.is_empty(), "Chart outside release, canceled touch and unavailable replay recovery are silent")
		_button(view, board, "SkipTeaching")
		check(clicks.size() == 1, "Skip teaching clicks once")
		_button(view, board, "Hint")
		check(clicks.size() == 2, "First gesture activation clicks once")
		_button(view, board, "Hint")
		check(clicks.size() == 3 and cues.is_empty(), "Replay clicks once without an action double sound")
		_button(view, board, "Settings")
		check(clicks.size() == 3, "Chart settings does not duplicate the host click")
		await _settle_knob(board)
		_button(view, board, "Rotate")
		check(clicks.size() == 3 and cues == ["chart_rotate"], "Chart Rotate retains only its action cue, including reduced motion")
		_button(view, board, "Reference")
		_check_page_voice(board.motion, 1.0, -2.0, "Opening reference")
		await create_timer(0.20).timeout
		check(clicks.size() == 3 and cues == ["chart_rotate", "chart_page"], "Reference uses its page cue alone")
		board.target("Hint").pressed.emit()
		check(clicks.size() == 3, "Reference-obscured chart target cannot click")
		board.request_back()
		_check_page_voice(board.motion, 0.88, -5.5, "Closing reference")
		await create_timer(0.16).timeout
		check(clicks.size() == 3 and cues.back() == "chart_page" and cues.size() == 3, "Soft close of reference keeps page cue alone")
		board.set_sound_enabled(false)
		_button(view, board, "Hint")
		await _settle_knob(board)
		_button(view, board, "Rotate")
		check(clicks.size() == 3 and cues.size() == 3, "Chart local sound off suppresses generic and dedicated cues")
		board.set_sound_enabled(true)
		board.set_active(false)
		board.target("Hint").pressed.emit()
		board.request_back()
		board.set_active(true)
		board.restart()
		check(clicks.size() == 3 and cues.size() == 3, "Chart suspend, resume and restart are silent")
		_button(view, board, "CancelRestart")
		check(clicks.size() == 4, "Chart replay recovery clicks once")
		var other: String = state_unused_id(board)
		_touch(view, board.viewport_point(board.slot_point(other)))
		check(clicks.size() == 4 and cues.size() == 4 and cues.back() == "chart_select",
			"Chart new selection retains only its dedicated cue in reduced motion")
		var voice: AudioStreamPlayer = board.motion._voices[(board.motion._voice_index - 1) % board.motion._voices.size()]
		check(is_equal_approx(voice.volume_db, -3.0), "Chart selection uses -3dB")
		_button(view, board, "Back")
		board.request_back()
		check(clicks.size() == 5, "Chart return clicks once and duplicate return stays silent")
	var paged: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J07
	board.begin(_isolated_attempt(paged))
	board.set_reduced_motion(true)
	board.set_active(true)
	cues.clear()
	clicks.clear()
	var footer: Vector2 = board.target("ToolReference").get_global_rect().get_center()
	_touch_event(view, footer, true)
	await create_timer(0.30).timeout
	_check_page_voice(board.motion, 1.0, -2.0, "Holding to peek")
	_touch_event(view, footer, false)
	_check_page_voice(board.motion, 0.84, -8.5, "Releasing peek")
	_swipe(view, board, -65)
	_check_page_voice(board.motion, 1.0, 0.0, "Turning the tray page")
	check(board.attempt.page == 2 and clicks.is_empty() and cues == ["chart_page", "chart_page", "chart_page"],
		"Peek open, release and tray turn each report their single shared cue")
	# Result guard, user skip, natural settlement, return and duplicates.
	board.begin(_isolated_attempt(puzzle))
	board.set_reduced_motion(false)
	board.set_active(true)
	var state = board.attempt
	while not state.completed:
		var id: String = state.page_pieces()[0]
		state.select(id)
		while state.turns[id] != 0:
			state.rotate()
		var piece: Dictionary = state.piece(id)
		state.release_piece(id, piece.row, piece.col)
	board.motion.begin("A")
	clicks.clear()
	board._skip()
	board._return_complete()
	check(clicks.is_empty(), "Chart early skip and return guard stay silent")
	# sample_finish stops the final voices before teardown can inspect them.
	var playing := AudioTest.playbacks(view)
	board.motion.sample_finish(0.20)
	_button(view, board, "Skip")
	check(clicks.size() == 1, "Chart valid skip clicks once")
	await create_timer(0.17).timeout
	check(clicks.size() == 1, "Automatic skip settlement stays silent")
	_button(view, board, "Return")
	board._return_complete()
	check(clicks.size() == 2, "Chart result return clicks once and duplicate remains silent")
	check(await AudioTest.free_and_wait(view, playing), "Mixer releases chart click and placement audio")


func _check_page_voice(motion, pitch: float, gain_db: float, action: String) -> void:
	var voice: AudioStreamPlayer = motion._voices[(motion._voice_index - 1) % motion._voices.size()]
	check(voice.stream == motion._streams["chart_page"] and is_equal_approx(voice.pitch_scale, pitch)
		and is_equal_approx(voice.volume_db, gain_db), action + " uses the intended paper sound, pitch and gain")


func _isolated_attempt(puzzle: Dictionary):
	_fixture_serial += 1
	DirAccess.make_dir_recursive_absolute(_fixture)
	return preload("res://scenes/star-chart-puzzle/chart_attempt.gd").new(_fixture.path_join("audio-%d.cfg" % _fixture_serial), puzzle, puzzle.key)


func state_unused_id(board: Control) -> String:
	for id: String in board.attempt.page_pieces():
		if id != board.attempt.selected:
			return id
	return board.attempt.page_pieces()[0]


func _verify_piece_audio(view: SubViewport, board: Control, puzzle: Dictionary,
		clicks: Array[String], cues: Array[String]) -> void:
	for reduced in [false, true]:
		var attempt = _isolated_attempt(puzzle)
		board.begin(attempt)
		board.set_active(true)
		board.set_sound_enabled(true)
		board.set_reduced_motion(reduced)
		board._advance_entry(2.0)
		clicks.clear()
		cues.clear()
		var fixed: String = attempt.placed[0]
		var at: Vector2 = board.viewport_point(board.cell_center(board.piece_cell(fixed)))
		_touch_event(view, at, true)
		check(clicks.is_empty() and cues.is_empty() and board.note.is_empty(), "Fixed piece press waits for release before showing feedback or sounding")
		_touch_event(view, at, false)
		check(clicks.size() == 1 and cues.is_empty() and board.note == "已固定", "Same fixed piece release shows feedback and clicks exactly once")
		clicks.clear()
		board.note = ""
		_touch_event(view, at, true)
		_drag(view, at + Vector2(board.layout.cell * 1.1, 0))
		_drag(view, at)
		_touch_event(view, at, false)
		check(clicks.is_empty() and cues.is_empty() and board.note.is_empty(), "Leaving a held fixed piece cancels even if release returns inside")
		_touch_event(view, at, true)
		_touch_event(view, at + Vector2(board.layout.cell * 1.1, 0), false)
		check(clicks.is_empty() and board.note.is_empty(), "Fixed piece outside release without final motion stays silent")
		_touch_event(view, at, true)
		var canceled_touch := InputEventScreenTouch.new()
		canceled_touch.position = at
		canceled_touch.index = 0
		canceled_touch.canceled = true
		view.push_input(canceled_touch, true)
		check(clicks.is_empty() and board.note.is_empty(), "Fixed piece touch cancellation never shows feedback or clicks")
		HomeInput.mouse(view, at, true)
		var canceled_mouse := InputEventMouseButton.new()
		canceled_mouse.position = at
		canceled_mouse.button_index = MOUSE_BUTTON_LEFT
		canceled_mouse.canceled = true
		view.push_input(canceled_mouse, true)
		check(clicks.is_empty() and board.note.is_empty(), "Fixed piece native mouse cancellation never confirms a click")
		board.set_sound_enabled(false)
		_touch(view, at)
		check(clicks.is_empty() and cues.is_empty() and board.note == "已固定", "Muted fixed-piece activation keeps its visual feedback without audio")
		board.set_sound_enabled(true)
		board.note = ""
		var id: String = attempt.page_pieces()[0]
		var origin: Vector2 = board.viewport_point(board.slot_point(id))
		_touch_event(view, origin, true)
		check(clicks.is_empty() and cues.is_empty(), "Loose piece press does not sound before choosing tap or lift")
		_drag(view, origin - Vector2(0, 20))
		check(clicks.is_empty() and cues == ["chart_lift"] and board.drag_id == id,
			"First lift of an unselected piece plays only chart_lift, without chart_select")
		canceled_touch.position = origin - Vector2(0, 20)
		view.push_input(canceled_touch, true)
		check(cues == ["chart_lift"] and attempt.history.is_empty() and board.drag_id.is_empty(),
			"Canceling an active lift adds no select, snap or reject cue")
		attempt.clear_selection()
		board._refresh()
		cues.clear()
		_touch(view, origin)
		check(clicks.is_empty() and cues == ["chart_select"], "A deliberate piece tap retains exactly its selection cue")
		var prior_turn: int = attempt.turns[id]
		_touch(view, origin)
		check(clicks.is_empty() and cues == ["chart_select", "chart_rotate"]
			and attempt.turns[id] == (prior_turn + 1) % 4,
			"Tapping the selected piece rotates clockwise with exactly the shared rotation cue")
		attempt.clear_selection()
		board._refresh()
		cues.clear()
		HomeInput.mouse(view, origin, true)
		var move := InputEventMouseMotion.new()
		move.position = origin - Vector2(0, 20)
		move.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(move, true)
		move.position = board.viewport_point(board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift()))
		view.push_input(move, true)
		canceled_mouse.position = move.position
		view.push_input(canceled_mouse, true)
		check(clicks.is_empty() and cues == ["chart_lift"] and attempt.history.is_empty()
			and id not in attempt.placed and board.drag_id.is_empty(), "Native mouse canceled over a valid drop cancels instead of placing or rejecting")
