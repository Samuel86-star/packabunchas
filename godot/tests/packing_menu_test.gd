extends SceneTree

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
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: Packing menus, moves, preferences, completed-level replay and mainline recovery")
	quit(0 if _failures.is_empty() else 1)


func _tap(view: Viewport, point: Vector2) -> void:
	HomeTest.mouse(view, point, true)
	HomeTest.mouse(view, point, false)


func _enter_level(view: Viewport, route: Control, id: int) -> void:
	_tap(view, route.level_center(id))
	var motion := route.get_node("EntryMotion") as AnimationPlayer
	if motion.is_playing():
		motion.advance(0.23)


func _press(view: Viewport, node: Control, key: String) -> void:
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


func _verify(view: SubViewport, save: String, preferences: String) -> void:
	var boot := await _start(view, save, preferences)
	if boot.phase_name() != "home":
		return
	await _enter_route(view, boot)
	var route := boot.get_node_or_null("PackingRoute") as Control
	_expect(route != null and route.visible, "Home must open the real Packing route")
	if route == null or not route.visible:
		return
	var panel := boot.get_node("SettingsPanel") as Control
	_press(view, route, "Menu")
	_expect(panel.visible and route.visible and not route.get_node("BerthMotion").is_playing(),
		"Map menu must keep the map visible and pause its ambience")
	_assert_actions(view, panel, true)
	await _shot(view, "route-menu")
	if view.size.x == 390:
		view.size = Vector2i(660, 1428)
		await process_frame
		_assert_actions(view, panel, true)
		await _shot(view, "route-menu")
		view.size = Vector2i(390, 844)
		await process_frame
	_tap(view, Vector2(7, 7))
	_expect(panel.visible, "The Packing menu must ignore taps on the dimmer")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(not panel.visible and route.visible and not boot.has_node("PackingBoard"),
		"System Back should dismiss the route menu without opening an attempt")
	_press(view, route, "Menu")
	var first: Vector2 = route.level_center(1)
	_press(view, panel, "Card/resume")
	_expect(not panel.visible and route.visible and not boot.has_node("PackingBoard")
		and first.is_equal_approx(route.level_center(1)),
		"Returning from route settings must dismiss the modal and hold the same map position without opening P01")
	_enter_level(view, route, 1)
	var rules_board := boot.get_node_or_null("PackingBoard") as Control
	if rules_board == null or not rules_board.visible:
		_expect(false, "The first level badge must open the live P01 board")
		return
	for key in ["Back", "Menu"]:
		var route_key: Rect2 = route.get_node(key).get_rect()
		var board_key: Rect2 = rules_board.get_node(key).get_rect()
		var goal: Rect2 = rules_board.get("_goal")
		_expect(board_key.size.is_equal_approx(route_key.size) and board_key.size.x >= 44.0
			and is_equal_approx(board_key.get_center().x, route_key.get_center().x)
			and board_key.end.y < goal.position.y,
			key + " must match the route navigation size and inset, above the level goal")
	await _shot(view, "board")
	_press(view, rules_board, "Menu")
	_press(view, panel, "Card/rules")
	_expect(not panel.visible and rules_board.visible and rules_board.showing_rules,
		"The menu inside P01 must still open the inline instruction")
	var collapse := rules_board.get_node("Collapse") as Button
	var note: Rect2 = rules_board.get("_note")
	var pocket: Rect2 = rules_board.get("_pocket")
	var shell: Rect2 = rules_board.get("_shell")
	_expect(collapse.size.x >= 56 and collapse.size.y >= 44 and note.encloses(collapse.get_rect()),
		"The 56×44 collapse target must sit inside the paper slip at %s, saw %s on %s" % [view.size, collapse.get_rect(), note])
	_expect(is_equal_approx(note.size.x, 296.0 if view.size.x == 320 else 338.0)
		and pocket.position.y - note.end.y >= 13.0
		and note.position.y >= shell.end.y + 6.0 and note.position.y <= shell.end.y + 8.01,
		"The paper slip must stay by the cabin and clear the pocket nameplate")
	_expect(view.size.x != 320 or is_equal_approx(pocket.size.y, 100.0),
		"The accepted small-screen waiting pocket must remain 100 px high")
	await _shot(view, "rules-first")
	var origin: Vector2 = rules_board.piece_bounds(0).get_center()
	var motion := InputEventMouseMotion.new()
	motion.position = (rules_board.cell_center(Vector2i.ZERO) + rules_board.cell_center(Vector2i.RIGHT)) / 2
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	HomeTest.mouse(view, origin, true)
	view.push_input(motion, true)
	var preview: Rect2 = rules_board._drop_preview()
	_expect(preview.has_area() and motion.position.is_equal_approx(preview.get_center())
		and rules_board.attempt.placed_count() == 0 and rules_board.attempt.history.is_empty(),
		"Dragging to a legal cell must snap the preview without boarding a partner")
	await _shot(view, "rules-placement")
	# Centering the two-cell partner on the far right makes it extend beyond the grid.
	motion.position = rules_board.cell_center(Vector2i.RIGHT) + Vector2(14, 0)
	view.push_input(motion, true)
	preview = rules_board._drop_preview()
	_expect(not preview.has_area() and rules_board.get("_moving"),
		"A drag past the cabin edge must never show a legal placement")
	await _shot(view, "blocked-edge")
	HomeTest.mouse(view, motion.position, false)
	_expect(rules_board.attempt.placed_count() == 0, "Releasing at an invalid drop must cancel the preview")
	var feedback := rules_board.get_node("FeedbackMotion") as AnimationPlayer
	_expect(feedback.current_animation == &"return"
		and rules_board.get("_blocked_after_release") == [Vector2i(2, 0)],
		"An invalid release must animate the partner back and flag only its actual out-of-bounds cell")
	if not _capture.is_empty():
		feedback.seek(0.06, true)
		await _shot(view, "blocked-release")
	_press(view, rules_board, "Collapse")
	_expect(not rules_board.showing_rules and rules_board.visible, "Collapsing the sheet must keep the player on the same board")
	var board := rules_board
	_expect(not panel.visible and not route.visible, "Entering P01 must close its menu and hide the map")
	var music := boot.get_node("OrbitMusic") as AudioStreamPlayer
	_expect(music.playing and music.bus == &"Music", "Packing board must use the shared quiet score on the Music bus")
	# The last visible valid candidate is authoritative if a platform delivers
	# a slightly shifted release coordinate without a new motion event.
	origin = board.piece_bounds(0).get_center()
	motion.position = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.RIGHT)) / 2
	HomeTest.mouse(view, origin, true)
	view.push_input(motion, true)
	_expect(board._drop_preview().has_area(), "The visible placement must be legal before release")
	HomeTest.mouse(view, board.cell_center(Vector2i.RIGHT) + Vector2(14, 0), false)
	_expect(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1,
		"Releasing must commit the last shown candidate exactly once")
	_expect(board.get_node("BoardSFX").playing and board.get_node("BoardSFX").bus == &"SFX",
		"Valid drop must use the independently controlled SFX bus")
	_expect(feedback.current_animation == &"settle", "A committed placement must start the short cloth contact feedback")
	if not _capture.is_empty():
		feedback.seek(0.03, true)
		await _shot(view, "settled")
	_press(view, board, "Menu")
	_assert_actions(view, panel, false)
	_drag(view, board, 1, Vector2i.DOWN)
	_expect(board.attempt.placed_count() == 1, "Dragging while the menu is open must not reach the board")
	_press(view, panel, "Card/music")
	_expect(AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music"))
		and not AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")), "Music must mute independently")
	_press(view, panel, "Card/sound")
	_press(view, panel, "Card/reduced_motion")
	_expect(AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")) and boot.reduced_motion,
		"SFX and reduction apply immediately and keep the menu open")
	await _shot(view, "menu")
	_press(view, panel, "Card/restart")
	_expect(panel.get("_boarding").contains("1 / 2"), "Confirmation must show the live boarding count")
	await _shot(view, "restart")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(panel.get_node("Card/resume").visible and board.visible, "System Back on restart must restore the board menu")
	_press(view, panel, "Card/restart")
	_press(view, panel, "Card/restart_cancel")
	_expect(panel.visible and panel.get_node("Card/resume").visible, "Cancel must return to the same menu")
	_press(view, panel, "Card/resume")
	_expect(board.attempt.placed_count() == 1 and board.selected == 0 and board.attempt.history.size() == 1,
		"Back to play must preserve the placed partner, selection and undo entry")
	_press(view, board, "Menu")
	_press(view, panel, "Card/rules")
	_expect(board.showing_rules and not panel.visible and board.attempt.placed_count() == 1,
		"Rules must open the real P01 note on the preserved board")
	await _shot(view, "rules")
	HomeTest.back(view)
	_expect(route.visible and not panel.visible and not route.get_node("BerthMotion").is_playing(),
		"Board Back restores the map and honors reduced motion")
	await _shot(view, "route-resume")

	boot.queue_free()
	await process_frame
	boot = await _start(view, save, preferences)
	_expect(boot.reduced_motion and AudioServer.is_bus_mute(AudioServer.get_bus_index(&"Music"))
		and AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")), "Preferences must survive a fresh boot")
	await _enter_route(view, boot)
	route = boot.get_node_or_null("PackingRoute")
	_expect(route != null and route.visible, "The restored Home must reopen the real Packing route")
	if route == null or not route.visible:
		return
	panel = boot.get_node("SettingsPanel")
	_enter_level(view, route, 1)
	board = boot.get_node("PackingBoard")
	_expect(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1,
		"Continue must reload the actual half-filled P01 and its undo")
	_press(view, board, "Undo")
	_expect(board.attempt.placed_count() == 0, "Restored undo must actually undo the drop")
	_drag(view, board, 0, Vector2i.ZERO)
	_press(view, board, "Menu")
	_press(view, panel, "Card/restart")
	_press(view, panel, "Card/restart_confirm")
	_expect(not panel.visible and board.attempt.placed_count() == 0 and board.attempt.history.is_empty()
		and board.selected == -1, "Confirm must reset the actual board and undo stack")
	_drag(view, board, 0, Vector2i.ZERO)
	_drag(view, board, 1, Vector2i.ZERO)
	_expect(board.attempt.placed_count() == 1, "Overlapping a committed partner must fail")
	feedback = board.get_node("FeedbackMotion")
	_expect(not feedback.is_playing() and board.get("_blocked_after_release").size() == 2,
		"Reduced motion must retain the two blocked-cell marks without moving the rejected partner")
	await _shot(view, "reduced-blocked")
	_press(view, board, "Menu")
	_press(view, panel, "Card/reduced_motion")
	_press(view, panel, "Card/resume")
	_drag(view, board, 1, Vector2i.DOWN)
	_expect(board.attempt.is_full() and board.attempt.cleared, "Two correct drops must actually clear P01")
	_expect(feedback.current_animation == &"full", "Only the actual final placement may start the full-cabin glow")
	var departure := board.get_node("TakeoffMotion") as AnimationPlayer
	_expect(departure.current_animation == &"takeoff" and not board.has_node("Takeoff"), "First clear must take off without a Watch button")
	if not _capture.is_empty():
		feedback.seek(0.09, true)
	await _shot(view, "full")
	board.set_reduced_motion(true)
	_expect(departure.current_animation == &"reduced" and is_equal_approx(departure.current_animation_length, 0.5)
		and not board.get_node("TakeoffArt").visible, "Standard reduced motion holds the smiling ship, then fades")
	departure.advance(0.30)
	_expect(board.visible, "The stationary smile must be visible before the reduced fade ends")
	departure.advance(0.21)
	board.set_reduced_motion(false)
	_expect(route.visible and route.level_state(1) == &"complete" and route.level_state(2) == &"current",
		"The full-board exit must return to the map and reflect P01 completion")
	var celebration := route.get_node("ReturnMotion") as AnimationPlayer
	_expect(celebration.current_animation == &"first_clear", "First clear must be celebrated once when returning to the map")
	celebration.seek(0.48, true)
	var start := Vector2(view.size.x * 0.5, view.size.y * 0.58)
	var offset: float = route.get("_offset")
	HomeTest.mouse(view, start, true)
	var scroll := InputEventMouseMotion.new()
	scroll.position = start + Vector2(0, 24)
	scroll.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(scroll, true)
	HomeTest.mouse(view, scroll.position, false)
	_expect(not celebration.is_playing() and not is_equal_approx(float(route.get("_offset")), offset),
		"Scrolling must interrupt first-clear celebration and move the real map")
	await _verify_completed_replay(view, boot, route, board, save, preferences)


func _verify_completed_replay(view: SubViewport, boot: Control, route: Control, board: Control, save: String, preferences: String) -> void:
	_enter_level(view, route, 2)
	_expect(board.visible and int(board.attempt.level.id) == 2, "P02 must open as the current level")
	_expect(not route.get_node("ReturnMotion").is_playing(), "Entering an unlocked badge must stop the celebration before showing the board")
	if int(board.attempt.level.id) != 2:
		return
	var piece: Dictionary = board.attempt.level.pieces[0]
	var pose: Dictionary = board.attempt.level.solution[piece.id]
	_expect(board._commit(0, Vector3i(pose.x, pose.y, pose.r)), "Start a legal P02 mainline save")
	var mainline_poses: Array = board.attempt.poses.duplicate()
	_press(view, board, "Back")
	_expect(route.get("_resume"), "The current P02 badge must say Continue")
	_enter_level(view, route, 1)
	var replay_opened: bool = board.visible and board.attempt.cleared and board.attempt.placed_count() == 0
	_expect(replay_opened and board.attempt.history.is_empty(), "Tapping completed P01 must open its editable initial state")
	if not replay_opened:
		return
	var notice := board.get_node("ReplayNotice") as Timer
	_expect(not notice.is_stopped(), "A completed badge must start the replay notice")
	var toast: Rect2 = board.get("_replay_toast")
	var settings: Rect2 = board.get_node("Menu").get_rect()
	var goal: Rect2 = board.get("_goal")
	_expect(toast.size.x >= 160 and settings.end.x < toast.position.x and toast.end.y < goal.position.y
		and Rect2(Vector2.ZERO, Vector2(view.size)).encloses(toast), "Replay toast must clear navigation and the goal on both phones")
	await _shot(view, "replay-start")
	_expect(Attempt.read_progress(save).resume_id == 2, "Starting a replay must preserve the saved mainline resume ID")
	_drag(view, board, 0, Vector2i.ZERO)
	_expect(board.attempt.placed_count() == 1 and not notice.is_stopped(), "Replay must accept input while the toast is visible")
	_press(view, board, "Back")
	_expect(notice.is_stopped(), "Leaving the board must dismiss the toast")
	_expect(not route.get_node("ReturnMotion").is_playing(), "An incomplete replay must return without celebrating")
	_expect(route.level_state(1) == &"complete" and route.level_state(2) == &"current" and route.get("_resume"),
		"A partial replay must keep the checkmark and P02 Continue on the map")
	var saved := FileAccess.get_file_as_bytes(save)
	_enter_level(view, route, 1)
	_expect(board.visible and board.attempt.placed_count() == 1 and board.attempt.history.size() == 1,
		"Reopening P01 in the same session must resume the replay")
	_expect(saved == FileAccess.get_file_as_bytes(save), "Opening an unfinished replay must not rewrite its save")
	boot.queue_free()
	await process_frame
	boot = await _start(view, save, preferences)
	await _enter_route(view, boot)
	route = boot.get_node_or_null("PackingRoute") as Control
	_expect(route != null and route.visible, "The replay test must open the map after relaunch")
	if route == null or not route.visible:
		return
	_expect(route.get("_resume"), "P02 Continue must survive relaunch during a P01 replay")
	_enter_level(view, route, 1)
	board = boot.get_node("PackingBoard")
	notice = board.get_node("ReplayNotice") as Timer
	_expect(board.visible and board.attempt.cleared and board.attempt.placed_count() == 1 and board.attempt.history.size() == 1,
		"Relaunch must resume P01 with its replay placement and undo")
	_expect(not notice.is_stopped(), "A resumed replay must show the toast again")
	await _shot(view, "replay-resume")
	if not notice.is_stopped():
		await create_timer(notice.time_left + 0.15).timeout
	_expect(notice.is_stopped(), "Replay toast must dismiss itself after 2.5 seconds")
	await process_frame
	await _shot(view, "replay-dismissed")
	_drag(view, board, 1, Vector2i.DOWN)
	_expect(board.attempt.is_full(), "The resumed replay must still complete normally")
	var departure := board.get_node("TakeoffMotion") as AnimationPlayer
	_expect(departure.current_animation == &"takeoff" and not board.has_node("Takeoff")
		and board.get_node("Return").accessibility_name == "跳过起飞", "The last replay placement must start takeoff without a Watch click")
	departure.seek(0.20, true)
	_press(view, board, "Return")
	_expect(not departure.is_playing() and not board.visible, "Skipping takeoff must stop the animation and return immediately")
	var celebration := route.get_node("ReturnMotion") as AnimationPlayer
	_expect(celebration.current_animation == &"replay", "A completed replay must use the short badge-only celebration")
	celebration.seek(0.12, true)
	_expect(route.get("_clear_glow") > 0.0 and route.get("_firework_phase") == 0.0 and route.get("_rail_phase") == 0.0,
		"Replay must only illuminate the completed badge")
	var progress := Attempt.read_progress(save)
	_expect(progress.cleared == PackedInt32Array([1]) and progress.resume_id == 2
		and route.level_state(1) == &"complete" and route.level_state(2) == &"current" and route.get("_resume"),
		"Replay completion must not advance or duplicate first-clear progress")
	await _shot(view, "replay-return")
	_enter_level(view, route, 1)
	_expect(board.visible and board.attempt.placed_count() == 0 and board.attempt.history.is_empty(),
		"Reopening the same finished replay must start another editable attempt")
	_drag(view, board, 1, Vector2i.ZERO)
	_expect(not departure.is_playing(), "A replay with a partner still waiting must not take off")
	_drag(view, board, 0, Vector2i.DOWN)
	var completed_save := FileAccess.get_file_as_bytes(save)
	_expect(departure.current_animation == &"takeoff", "A fresh replay must also start takeoff on its last placement")
	departure.advance(2.01)
	_expect(route.visible and not board.visible and completed_save == FileAccess.get_file_as_bytes(save),
		"Automatic departure must return naturally without rewriting the replay save")
	_enter_level(view, route, 2)
	_expect(board.visible and board.attempt.poses == mainline_poses and board.get_node("ReplayNotice").is_stopped(),
		"The mainline attempt must resume untouched and without a replay notice")
	var final_piece: Dictionary = board.attempt.level.pieces[1]
	var final_pose: Dictionary = board.attempt.level.solution[final_piece.id]
	_expect(board._commit(1, Vector3i(final_pose.x, final_pose.y, final_pose.r)) and departure.current_animation == &"takeoff",
		"The first clear of P02 must start the same flight immediately")
	departure.advance(2.01)
	_expect(route.visible and route.level_state(2) == &"complete" and route.level_state(3) == &"current"
		and celebration.current_animation == &"first_clear", "P02 automatic flight must lead straight to its first-clear celebration")
	_press(view, route, "Back")
	await LobbyTest.wait_for_route(boot)
	_expect(boot.get_node("VoyageMusic").playing, "Leaving Packing must preserve the shared voyage score")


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
	var expected_width: float = {320: 288.0, 390: 358.0, 660: 501.0}[view.size.x] if from_route else 260.0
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
	await RenderingServer.frame_post_draw
	var image := view.get_texture().get_image()
	_expect(image.get_size() == view.size and image.save_png(_capture.path_join("%s-%d.png" % [state, view.size.x])) == OK,
		"Godot evidence must use the exact viewport size")
