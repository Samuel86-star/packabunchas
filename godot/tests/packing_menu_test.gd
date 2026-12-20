extends SceneTree

const Support := preload("res://tests/packing_test_support.gd")
const Boot := preload("res://app/boot.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")

var _failures: Array[String] = []
var _capture := ""


func _initialize() -> void:
	call_deferred("_run")


func _expect(value: bool, message: String) -> void:
	if not value:
		_failures.append(message)


func _start(view: Viewport, save: String, preferences: String) -> Control:
	var boot := Boot.instantiate()
	boot.journey_save_path = ""
	boot.packing_save_path = save
	boot.preferences_path = preferences
	view.add_child(boot)
	var deadline := Time.get_ticks_msec() + 6000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		_focus(view)
		await process_frame
	_expect(boot.phase_name() == "home", "Client must start at the real Home")
	await process_frame
	return boot


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		_capture = args[0]
		if DirAccess.make_dir_recursive_absolute(_capture) != OK:
			quit(1)
			return
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		var fixture := "/tmp/packing-menu-%d-%d" % [OS.get_process_id(), dimensions.x]
		var view := SubViewport.new()
		view.size = dimensions
		if not _capture.is_empty():
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		await _verify(view, fixture + "-attempt.cfg", fixture + "-prefs.cfg")
		view.queue_free()
		# Give the audio mixer time to release stopped players before teardown.
		await create_timer(0.15).timeout
		DirAccess.remove_absolute(fixture + "-attempt.cfg")
		DirAccess.remove_absolute(fixture + "-prefs.cfg")
	_check_damaged()
	# The final cold-boot fixture also owns both music players; drain their stopped handles.
	await create_timer(0.15).timeout
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: Packing menus, moves, preferences, completed-level replay and mainline recovery")
	quit(0 if _failures.is_empty() else 1)


func _tap(view: Viewport, point: Vector2) -> void:
	_focus(view)
	HomeTest.mouse(view, point, true)
	HomeTest.mouse(view, point, false)


func _focus(view: Viewport) -> void:
	# Desktop evidence can be rendered behind another window; synthetic input
	# represents the focused game just as in packing_motion_test.
	var boot := view.get_node_or_null("Boot")
	if boot != null and not boot._focused:
		boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _enter_level(view: Viewport, route: Control, id: int) -> void:
	_tap(view, route.level_center(id))
	var motion := route.get_node("EntryMotion") as AnimationPlayer
	if motion.is_playing():
		motion.advance(0.23)


func _press(view: Viewport, node: Control, key: String) -> void:
	_focus(view)
	var button := node.get_node(NodePath(key)) as Button
	_expect(button.is_visible_in_tree() and not button.disabled, key + " must be available")
	_tap(view, button.get_global_rect().get_center())


func _drag(view: Viewport, board: Control, index: int, cell: Vector2i) -> void:
	var origin: Vector2 = board.piece_bounds(index).get_center()
	var target: Vector2 = (board.cell_center(cell) + board.cell_center(cell + Vector2i.RIGHT)) / 2
	HomeTest.mouse(view, origin, true)
	var motion := InputEventMouseMotion.new()
	motion.position = target
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	HomeTest.mouse(view, target, false)


func _focus_offset(route: Control, id: int) -> float:
	return clampf(route._world_y(id) - route._focus_y(), route._min_offset, route._max_offset)


func _verify(view: SubViewport, save: String, preferences: String) -> void:
	var boot := await _start(view, save, preferences)
	if boot.phase_name() != "home":
		return
	await _enter_route(view, boot)
	var route := boot.get_node_or_null("PackingRoute") as Control
	_expect(route != null and route.visible, "Home opens the actual packing map")
	if route == null:
		return
	var panel := boot.get_node("SettingsPanel") as Control
	var cue: AudioStreamPlayer = boot.get_node("HomeClick")
	cue.stop()
	_press(view, route, "Menu")
	_expect(cue.playing, "Packing map settings plays a click")
	_assert_actions(view, panel, true)
	var map_card: Rect2 = panel.get_node("Card").get_global_rect()
	cue.stop()
	var paper := map_card.position + Vector2(10, 18)
	var map_back: Vector2 = route.get_node("Back").get_global_rect().get_center()
	_expect(not map_card.has_point(map_back), "Map Back is behind the dimmed margin")
	_tap(view, paper)
	HomeTest.mouse(view, map_back, true)
	HomeTest.mouse(view, paper, false)
	_expect(panel.visible and not cue.playing, "Tapping blank paper or releasing on it keeps the menu open")
	_tap(view, map_back)
	_expect(cue.playing and not panel.visible and route.is_visible_in_tree() and boot._route_transition == null,
		"A backdrop tap dismisses the menu without going back from the map")
	_press(view, route, "Menu")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(not panel.visible and route.visible, "System Back dismisses map settings")
	_enter_level(view, route, 1)
	var board := boot.get_node("PackingBoard") as Control
	_expect(board.visible and board.attempt.level.pieces.size() == 3, "Actual P01 has three partners")
	_press(view, board, "Menu")
	_assert_actions(view, panel, false)
	_expect(map_card.is_equal_approx(panel.get_node("Card").get_global_rect()),
		"The packing board and map menus occupy the same rectangle")
	cue.stop()
	_press(view, panel, "Card/rules")
	_expect(cue.playing, "The packing rules button plays a click")
	_expect(board.showing_rules and not panel.visible, "Rules return to preserved board")
	await _shot(view, "rules")
	_press(view, board, "Collapse")
	_expect(not board.showing_rules, "Inline instructions close without leaving the board")
	var first: Dictionary = Support.cases()[0].witness[0]
	_expect(Support.apply(board.attempt, first, board), "Actual P01 first placement")
	_press(view, board, "Menu")
	var count: int = board.attempt.history.size()
	_expect(board.attempt.history.size() == count and not board._active, "Settings pauses board input")
	var undo_position: Vector2 = board.get_node("Undo").get_global_rect().get_center()
	_expect(not map_card.has_point(undo_position), "Undo is behind the dimmed margin")
	_tap(view, undo_position)
	_expect(not panel.visible and board._active and board.attempt.history.size() == count and board.attempt.placed_count() == 1,
		"A backdrop tap above Undo restores the same packing move")
	_press(view, board, "Menu")
	_press(view, panel, "Card/music")
	_press(view, panel, "Card/sound")
	_press(view, panel, "Card/reduced_motion")
	_expect(AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music")) and AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")) and boot.reduced_motion, "Preferences apply immediately")
	_press(view, panel, "Card/restart")
	_expect(panel.get("_boarding").contains("1 / 3"), "Restart confirmation uses three-partner count")
	await _shot(view, "restart")
	_tap(view, undo_position)
	_expect(panel.action_available(&"restart") and not board._active and board.attempt.history.size() == count,
		"Tapping outside a restart confirmation cancels only the confirmation")
	_press(view, panel, "Card/restart")
	_press(view, panel, "Card/restart_cancel")
	_expect(map_card.is_equal_approx(panel.get_node("Card").get_global_rect()),
		"Cancelling restart restores the full board menu")
	_press(view, panel, "Card/resume")
	_expect(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1, "Cancel preserves progress")
	_press(view, board, "Back")
	boot.queue_free()
	await process_frame
	boot = await _start(view, save, preferences)
	_expect(boot.reduced_motion and AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music")), "Preferences survive cold boot")
	await _enter_route(view, boot)
	route = boot.get_node("PackingRoute")
	_enter_level(view, route, 1)
	board = boot.get_node("PackingBoard")
	panel = boot.get_node("SettingsPanel")
	_expect(board.attempt.placed_count() == 0 and board.attempt.history.is_empty(), "Cold boot starts P01 without old moves")
	_expect(board.get_node("Undo").disabled and not board.attempt.undo(), "No previous session move is undoable")
	for step in Support.cases()[0].witness:
		_expect(Support.apply(board.attempt, step, board), "Complete actual P01")
	_expect(board.attempt.persisted_clear and board._taking_off, "Confirmed first clear starts departure")
	_press(view, board, "Return")
	_expect(board.visible and not route.visible and int(board.attempt.level.id) == 2
		and route.level_state(1) == &"complete" and route.level_state(2) == &"current",
		"Skipping takeoff directly enters P02 in one action without a static result page")
	await _shot(view, "continued")
	_expect(Support.apply(board.attempt, Support.cases()[1].witness[0], board), "Start P02 mainline")
	var mainline: Array = Attempt.new("", 2).poses.duplicate()
	_press(view, board, "Back")
	# The player scrolls back to P01 for a replay. P01 and P02 share the lowest
	# scroll limit at phone sizes, so the return focus is asserted at P06/P07.
	route.focus_level(1)
	_enter_level(view, route, 1)
	_expect(board.attempt.persisted_clear and not board.attempt.is_full() and board.attempt.history.is_empty(), "Completed badge starts editable replay")
	_expect(not board.get_node("ReplayNotice").is_stopped(), "Replay notice visible without blocking input")
	_expect(Attempt.read_progress(save).resume_id == 0 and route.level_state(2) == &"current", "Mainline follows confirmed clears without a partial resume")
	_expect(Support.apply(board.attempt, first, board), "Replay first placement")
	await _shot(view, "replay")
	_press(view, board, "Back")
	_enter_level(view, route, 1)
	_expect(board.attempt.placed_count() == 0 and board.attempt.history.is_empty(), "Leaving a replay discards its moves")
	for step in Support.cases()[0].witness:
		_expect(Support.apply(board.attempt, step, board), "Finish replay before continuing")
	board.get_node("TakeoffMotion").advance(10.0)
	_expect(board.visible and not route.visible and int(board.attempt.level.id) == 2 and board.attempt.poses == mainline,
		"Natural reduced takeoff directly opens P02 and starts P02 from its opening")
	_press(view, board, "Back")
	await _verify_completion_boundaries(view, boot, save)
	_press(view, route, "Back")
	await LobbyTest.wait_for_route(boot)
	_expect(boot.phase_name() == "home", "Return restores actual Home")
	boot.queue_free()
	await process_frame


func _verify_completion_boundaries(view: SubViewport, boot: Control, save: String) -> void:
	var route: Control = boot._packing_route
	var previous_boundary := 1
	for boundary in [6, 12, 29, 30]:
		for id in range(previous_boundary + 1, boundary):
			var state := Attempt.new(save, id)
			state.restart()
			for step in Support.cases()[id - 1].witness:
				_expect(Support.apply(state, step), "Seed earlier durable level for boundary %d" % boundary)
		previous_boundary = boundary
		boot._packing_cleared = Attempt.read_progress(save).cleared
		boot._update_packing_progress()
		route.focus_level(boundary)
		_enter_level(view, route, boundary)
		var board: Control = boot._packing_board
		_expect(int(board.attempt.level.id) == boundary, "Enter the real unlocked boundary level")
		# Earlier preference checks enabled reduced motion; exercise the full tier here.
		board.set_reduced_motion(false)
		for step in Support.cases()[boundary - 1].witness:
			_expect(Support.apply(board.attempt, step, board), "Complete boundary level through board")
		var departure := board.get_node("TakeoffMotion") as AnimationPlayer
		var grand: bool = board.attempt.level.get("takeoff_tier", "standard") == "grand"
		_expect(departure.assigned_animation == (&"grand" if grand else &"takeoff"),
			"Boundary first clear uses its configured standard or grand takeoff")
		departure.advance(10.0)
		if boundary < 30:
			_expect(board.visible and not route.visible and int(board.attempt.level.id) == boundary + 1,
				"Natural chapter/penultimate takeoff directly enters the following level without a result click")
			await _shot(view, "continued-%d" % boundary)
			board.get_node("Return").pressed.emit()
			_expect(int(board.attempt.level.id) == boundary + 1, "A duplicate completion activation cannot skip a fresh level")
			if boundary == 6:
				await _verify_p07_restart(view, board, boot.get_node("SettingsPanel"))
			_press(view, board, "Back")
			if boundary == 6:
				await _verify_return_focus(view, route, board)
		else:
			_expect(route.visible and not board.visible and route.level_state(30) == &"complete",
				"Natural final takeoff returns to the completed route without constructing P31")


func _verify_return_focus(view: SubViewport, route: Control, board: Control) -> void:
	# The mainline sits at P07 after the chapter auto-advance.
	_expect(route.visible and not board.visible and is_equal_approx(route._offset, _focus_offset(route, 7)),
		"Returning from the auto-advanced P07 focuses the mainline level")
	# With replay auto-advance: scroll back to P01, finish the replay, continue into P02 and return from P02.
	route.focus_level(1)
	_enter_level(view, route, 1)
	_expect(int(board.attempt.level.id) == 1 and board.attempt.persisted_clear and not board.attempt.is_full(),
		"Scrolling back opens an editable P01 replay while the mainline stays at P07")
	for step in Support.cases()[0].witness:
		_expect(Support.apply(board.attempt, step, board), "Complete the P01 replay")
	(board.get_node("TakeoffMotion") as AnimationPlayer).advance(10.0)
	_expect(board.visible and not route.visible and int(board.attempt.level.id) == 2,
		"Replay takeoff auto-advances to P02")
	_press(view, board, "Back")
	_expect(route.visible and not board.visible and is_equal_approx(route._offset, _focus_offset(route, 7))
		and not is_equal_approx(route._offset, _focus_offset(route, 1)) and not is_equal_approx(route._offset, _focus_offset(route, 2)),
		"Returning from a replay auto-advance focuses the mainline level, not P01 or P02")
	# Without auto-advance: scroll far from the mainline, enter P01, leave before it is full.
	route.focus_level(1)
	var scrolled: float = route._offset
	_enter_level(view, route, 1)
	_expect(int(board.attempt.level.id) == 1 and not board.attempt.is_full(), "A cleared P01 reopens as an editable replay")
	_expect(Support.apply(board.attempt, Support.cases()[0].witness[0], board), "Make one P01 replay move")
	_press(view, board, "Back")
	_expect(route.visible and not board.visible and is_equal_approx(route._offset, scrolled)
		and is_equal_approx(route._offset, _focus_offset(route, 1)) and not is_equal_approx(route._offset, _focus_offset(route, 7)),
		"Leaving a replay without auto-advance keeps the original route scroll")


func _verify_p07_restart(view: SubViewport, board: Control, panel: Control) -> void:
	var phone_size := view.size
	var sizes := [phone_size]
	if phone_size.x == 390:
		sizes.append(Vector2i(644, 1418))
	var card: Control = panel.get_node("Card")
	_press(view, board, "Menu")
	for dimensions: Vector2i in sizes:
		view.size = dimensions
		await process_frame
		var menu := card.get_global_rect()
		_press(view, panel, "Card/restart")
		var paper := card.get_global_rect()
		var cancel: Rect2 = card.get_node("restart_cancel").get_global_rect()
		var confirm: Rect2 = card.get_node("restart_confirm").get_global_rect()
		_expect(panel._boarding.contains("1 / 4") and is_equal_approx(paper.size.x, menu.size.x)
			and paper.get_center().is_equal_approx(menu.get_center()) and paper.size.y < menu.size.y,
			"P07 restart should keep the menu width and center at %s, got %s vs %s" % [dimensions, paper, menu])
		_expect(paper.encloses(cancel) and paper.encloses(confirm) and cancel.end.x < confirm.position.x
			and cancel.size.is_equal_approx(confirm.size) and minf(cancel.size.x, cancel.size.y) >= 44.0,
			"P07 restart actions should be separate and finger-sized within the paper at %s" % dimensions)
		await _shot(view, "p07-restart")
		_tap(view, cancel.position + Vector2(3, 3))
		_expect(panel.action_available(&"restart") and card.get_global_rect().is_equal_approx(menu),
			"An edge tap on Cancel should return to the same board menu")
	view.size = phone_size
	await process_frame
	_press(view, panel, "Card/resume")
	var opening: Array = board.attempt.poses.duplicate()
	_expect(Support.apply(board.attempt, Support.cases()[6].witness[0], board), "Make a real P07 move before restarting")
	_press(view, board, "Menu")
	_press(view, panel, "Card/restart")
	_tap(view, card.get_node("restart_confirm").get_global_rect().end - Vector2(3, 3))
	_expect(not panel.visible and board._active and board.attempt.poses == opening and board.attempt.history.is_empty(),
		"An edge tap on Restart should restore the P07 opening and clear undo")


func _enter_route(view: Viewport, boot: Control) -> void:
	var home := boot.get_node("Stage/Home") as Control
	_tap(view, home.get_global_transform() * Vector2(245, 850))
	await LobbyTest.wait_for_route(boot)


func _assert_actions(view: SubViewport, panel: Control, from_route: bool) -> void:
	var restart := panel.get_node("Card/restart") as Button
	_expect(restart.is_visible_in_tree() != from_route, "Only the board menu should expose restart")
	var keys := ["music", "sound", "reduced_motion", "rules", "resume"]
	if not from_route:
		keys.append("restart")
	for key in keys:
		var button := panel.get_node("Card/" + key) as Button
		var bounds := button.get_global_rect()
		_expect(button.is_visible_in_tree() and bounds.size.x >= 44 and bounds.size.y >= 44
			and Rect2(Vector2.ZERO, Vector2(view.size)).encloses(bounds),
			key + " must have a fully visible 44 px touch target")
	var card := panel.get_node("Card") as Control
	var bounds := card.get_global_rect()
	var expected_width: float = {320: 288.0, 390: 358.0, 660: 501.0}[view.size.x]
	_expect(absf(bounds.size.x - expected_width) < 1.0
		and bounds.get_center().is_equal_approx(Vector2(view.size) / 2.0),
		"Menu must be centered and adapt at %s, saw width %.1f" % [view.size, bounds.size.x])
	var rules: Rect2 = panel.get_node("Card/rules").get_global_rect()
	var resume: Rect2 = panel.get_node("Card/resume").get_global_rect()
	_expect(is_equal_approx(rules.size.x, resume.size.x) and is_equal_approx(resume.get_center().x, bounds.get_center().x),
		"Return to game must be centered and match the rules button width in both menus")
	if from_route:
		_expect(is_equal_approx(rules.get_center().x, resume.get_center().x) and rules.end.y < resume.position.y,
			"The two route actions must be centered and stacked with a gap")


func _check_damaged() -> void:
	var fixture := "/tmp/packing-damaged-%d.cfg" % OS.get_process_id()
	var damaged := ConfigFile.new()
	damaged.set_value("p01", "version", 1)
	damaged.set_value("p01", "cleared", true)
	damaged.set_value("p01", "poses", [Vector3i.ZERO, Vector3i.ZERO])
	damaged.save(fixture)
	var before := FileAccess.get_file_as_bytes(fixture)
	var attempt := Attempt.new(fixture)
	_expect(attempt.placed_count() == 0 and not attempt.cleared, "An overlapping saved board must not be restored")
	_expect(attempt.move(0, Vector3i.ZERO), "A damaged file must still allow in-memory play")
	_expect(FileAccess.get_file_as_bytes(fixture) == before, "Play must preserve the damaged file")
	DirAccess.remove_absolute(fixture)


func _shot(view: SubViewport, state: String) -> void:
	if _capture.is_empty():
		return
	await process_frame
	await RenderingServer.frame_post_draw
	_focus(view)
	var image := view.get_texture().get_image()
	_expect(image.get_size() == view.size and image.save_png(_capture.path_join("%s-%d.png" % [state, view.size.x])) == OK,
		"Godot evidence must use the exact viewport size")
