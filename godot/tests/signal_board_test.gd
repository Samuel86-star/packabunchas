extends SceneTree

const Boot := preload("res://app/boot.tscn")
const HomeInput := preload("res://tests/home_interaction_test.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
var failures: Array[String] = []
var destination := ""
var dimensions := Vector2i()
var _test_boot: Control
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, description: String) -> void:
	if not condition:
		failures.append("%d×%d %s" % [dimensions.x, dimensions.y, description])


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		destination = args[0]
		DirAccess.make_dir_recursive_absolute(destination)
	for viewport_size in SIZES:
		dimensions = viewport_size
		await _verify()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: S01 touch routing, two layouts, auto-read/diagnostics, letter timeline, replay, return and reduced motion")
	quit(int(not failures.is_empty()))


func _verify() -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var boot := Boot.instantiate()
	_test_boot = boot
	var save := "/tmp/signal-board-%d-%d.cfg" % [OS.get_process_id(), dimensions.x]
	boot.journey_save_path = ""
	boot.signal_save_path = save
	boot.preferences_path = save + ".preferences"
	view.add_child(boot)
	var deadline := Time.get_ticks_msec() + 12000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	check(boot.phase_name() == "home", "Cold boot reaches Home")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await process_frame
	var home := boot.get_node("Stage/Home") as Control
	_click(view, home.get_global_transform() * Vector2(201, 348))
	await LobbyTest.wait_for_route(boot)
	var route := boot.get("_station_route") as Control
	check(route != null and route.visible, "Home plaque displays Signal route")
	if route != null:
		_click(view, route.level_center(1))
		var board := boot.get_node_or_null("SignalBoard") as Control
		check(board != null and board.visible, "S01 route opens an actual board")
		if board != null:
			await _verify_board(view, boot, route, board, save)
	_test_boot = null
	view.queue_free()
	await create_timer(0.15).timeout
	DirAccess.remove_absolute(save)
	DirAccess.remove_absolute(save + ".preferences")


func _verify_board(view: SubViewport, boot: Control, route: Control, board: Control, save: String) -> void:
	await _shot(view, "entry")
	check(board.tray_slots.keys() == (["E", "F", "G", "H"] if dimensions.x == 320 else ["E", "F", "G", "H", "I"]),
		"First page shows the authored tray capacity")
	check(board.attempt.state.poses.size() == 4, "Four starter cards")
	var small := dimensions.x == 320
	var read_sfx := board.get_node_or_null("ReadSFX")
	check(read_sfx != null and read_sfx.get_child_count() == 4
		and read_sfx.get_children().all(func(player: AudioStreamPlayer):
			return player.bus == &"SFX" and player.stream != null and player.stream.get_length() > 0.0),
		"The four translated-letter cues have playable assets on the SFX bus")
	var letter_bounds: Rect2 = board._letter_rect()
	var title_bounds: Rect2 = board.get("_title")
	check(letter_bounds.position.y >= title_bounds.end.y + 4,
		"The entire letter clears the 7/7 task banner")
	check(board.paper == (Rect2(20, 99, 280, 272) if small else Rect2(12, 141, 366, 441))
		and board.tray == (Rect2(20, 377, 280, 95) if small else Rect2(12, 588, 366, 143))
		and board.footer == (Rect2(20, 478, 280, 54) if small else Rect2(12, 739, 366, 64)),
		"The approved finish retains the current paper, tray and tool positions")
	var close_button: Button = board.get("_targets").CloseHint
	_focus_synthetic_input()
	check(board._tutorial_target() and close_button.visible and close_button.size == Vector2(44, 44),
		"First-time guidance uses the existing dismiss target")
	_button(view, board, "CloseHint")
	check(not board._tutorial_target() and not close_button.visible and board.attempt.state.poses.size() == 4,
		"Dismissing guidance changes only the help state")
	await _shot(view, "normal")
	await _check_ambient(view, board)
	for id in ["F", "G", "H"]:
		if not board.tray_slots.has(id):
			check(false, "Missing tray slot " + id)
			continue
		_touch(view, _screen(board, board.tray_slots[id].get_center()))
		await create_timer(0.15).timeout
		check(board.selected == id and board.turn_hit.size == Vector2(44, 44)
			and board.turn_hit.encloses(board.turn_tab)
			and not board.turn_hit.intersects(board.get("_tray_label"))
			and (board.page_count == 1 or not board.turn_hit.intersects(board.get("_page_dots"))),
			"%s turn target stays within its own column and clears the tray header" % id)
		await _shot(view, "selected-" + id)
		_touch(view, _screen(board, board.turn_tab.get_center()))
		check(board.attempt.state.turns[id] == 1, "Touch rotates %s exactly once" % id)
		await create_timer(0.2).timeout
		_button(view, board, "Undo")
		check(board.attempt.state.turns[id] == 0, "Undo restores orientation")
		_check_high_drag(view, board, id)
	await _check_tray_turns(view, board)
	_button(view, board, "Read")
	check(board.get("_reading") == &"failure" and board.get("_diagnostic").kind == "count",
		"4/7 translate remains actionable")
	await create_timer(0.21).timeout
	await _shot(view, "translate-fail")
	var witness: Array = board.attempt.level.witness
	_place(view, board, witness[0], true)
	check(board.get("_reading") == &"" and board.attempt.state.poses.has("E")
		and board.attempt.state.turns.E == 0, "High drag supersedes the turn tap and interrupts a flip")
	check(board.selected == "E" and board.turn_hit.size == Vector2(44, 44)
		and board.turn_hit.has_point(board.turn_tab.get_center()), "The paper card retains a separate turn target")
	if not destination.is_empty():
		await create_timer(0.15).timeout
		await _shot(view, "paper-selected-E")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	check(not (board.get_node("AmbientMotion") as AnimationPlayer).is_playing(), "Pause settles board")
	_focus_synthetic_input()
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check((board.get_node("AmbientMotion") as AnimationPlayer).is_playing(), "Resume rearms ambient lamp")
	var disk = board.attempt.get_script().new(save, board.attempt.level)
	check(disk.state.poses == board.attempt.state.poses, "Committed poses survive restart")
	_place(view, board, witness[1], false)
	for step in range(1, 4):
		_button(view, board, "Hint")
		check(board.get("_hint_level") == step, "Verified hint progression reaches step %d" % step)
		if step == 2 and not destination.is_empty():
			await create_timer(0.18).timeout
			await _shot(view, "hint-two")
	check(board.get("_hint_step").get("id") == "G", "The exact hint must advance the actual current chain")
	_button(view, board, "CloseHint")
	var misplaced: Dictionary = witness[2].duplicate()
	misplaced.x = 5
	misplaced.y = 1
	_place(view, board, misplaced, false)
	check(board.attempt.inspect().count == 7 and not board.attempt.inspect().ok, "Seven cards can be disconnected")
	var reminder_deadline := Time.get_ticks_msec() + 5000
	while float(board.get("_read_reminder_flash")) <= 0.0 and Time.get_ticks_msec() < reminder_deadline:
		_focus_synthetic_input()
		await process_frame
	var reminder: Variant = board.get("_read_reminder_flash")
	check(not board.attempt.cleared and board.get("_reading") == &""
		and reminder is float and reminder > 0, "Disconnected seven only receive one tool rim reminder")
	await _shot(view, "read-reminder")
	await create_timer(0.55).timeout
	check(board.get("_read_reminder_flash") == 0.0 and board.get("_read_reminder_elapsed") < 0.0,
		"The reminder ends and does not schedule another pulse")
	_button(view, board, "Undo")
	var cues: Array[StringName] = []
	board.read_audio_cue.connect(func(cue: StringName):
		cues.append(cue)
		if read_sfx != null:
			var player := read_sfx.get_node_or_null(NodePath(str(cue))) as AudioStreamPlayer
			check(player != null and player.playing, "%s cue starts its audio player" % cue))
	_place(view, board, witness[2], false)
	check(board.attempt.inspect().ok, "Touch placements form a real seven-card solution")
	if not board.attempt.inspect().ok:
		return
	await create_timer(0.25).timeout
	await _shot(view, "read-priming")
	check(not board.attempt.cleared, "The read waits for the last card and a half-second of rest")
	_button(view, board, "Hint")
	await create_timer(0.60).timeout
	check(not board.attempt.cleared, "Opening a hint cancels auto-read immediately")
	_button(view, board, "CloseHint")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	await create_timer(0.55).timeout
	check(not board.attempt.cleared, "Returning to a valid interrupted board does not auto-start reading")
	_button(view, board, "Undo")
	_place(view, board, witness[2], false)
	check(board.attempt.inspect().ok, "The fresh edit restores a connected layout")
	await _await_letter_commit(board)
	check(board.attempt.cleared and board.attempt.letter_pending, "A connected seven auto-commits before its animation")
	if not board.attempt.letter_pending:
		return
	var reading := board.get_node("FeedbackMotion") as AnimationPlayer
	check(reading.current_animation == &"read_success" and is_equal_approx(reading.current_animation_length, 2.60),
		"First clear runs the 78-frame timeline")
	var skip: Button = board.get("_targets").SkipRead
	check(skip.visible and skip.size.y >= 44.0 and skip.get_rect().end.y <= float(dimensions.y),
		"The skip target is fully inside the viewport")
	var playback_time: float = board.get("read_time")
	board.set("read_time", 2.35)
	check(skip.visible, "Skip is still available during its fade")
	board.set("read_time", 2.41)
	check(not skip.visible, "Skip no longer has a hit target when the return action begins to appear")
	if not skip.visible:
		_button(view, board, "SkipRead")
		check(board.get("_reading") == &"success", "The faded skip does not handle a tap")
	board.set("read_time", playback_time)
	var stored_camera: Dictionary = board.attempt.state.camera.duplicate()
	if not destination.is_empty() and reading.is_playing():
		reading.pause()
		for frame in [0, 13, 20, 27, 33, 35, 36, 39, 42, 47, 49, 52, 55, 61, 65, 69, 71, 72, 74, 77]:
			reading.seek(float(frame) / 30.0, true, true)
			await _shot(view, "read-f%02d" % frame)
		reading.play()
	await create_timer(2.65 if destination.is_empty() else 0.50).timeout
	check(board.get("_reading") == &"letter", "Native timeline transitions to the real letter")
	check(board.attempt.state.camera == stored_camera, "The paper framing never changes the stored camera")
	if destination.is_empty():
		check(cues == [&"seam_chime", &"gather_breath", &"seal_resonance", &"paper_foley"],
			"The first-clear timeline plays the four audio cues in order")
	await _shot(view, "read-f78")
	_button(view, board, "Collect")
	check(not board.visible and route.visible and route.level_state(1) == &"complete"
		and route.level_state(2) == &"current", "First return unlocks S02 and shows the same map")
	var track := route.get_node("SignalReturnMotion") as AnimationPlayer
	check(track.is_playing(), "First return starts the dedicated route timeline")
	var receipt: Dictionary = board.attempt.close_letter()
	check(not board.attempt.consume_receipt(receipt.completionId), "Receipt cannot replay after return")
	var duplicate := receipt.duplicate()
	duplicate.firstClear = true
	check(not route.celebrate_signal_return(duplicate), "Route also rejects a duplicate first-clear celebration")
	await create_timer(0.4).timeout
	await _shot(view, "route-return")
	_click(view, route.level_center(1))
	check(board.visible and board.attempt.state.poses.size() == 4, "Replay opens a fresh S01 with previous clear retained")
	for action in witness:
		if action.type == "place":
			_place(view, board, action, false)
	await _await_letter_commit(board)
	check(reading.current_animation == &"read_replay" and is_equal_approx(reading.current_animation_length, 1.10),
		"Replay auto-reads on the shorter timeline")
	await _shot(view, "read-replay")
	await create_timer(0.13).timeout
	check(read_sfx != null and read_sfx.get_children().any(func(player: AudioStreamPlayer): return player.playing),
		"Replay is playing a cue before being skipped")
	_button(view, board, "SkipRead")
	check(board.get("_reading") == &"letter", "Skipping leaves the same letter available")
	check(read_sfx != null and not read_sfx.get_children().any(func(player: AudioStreamPlayer): return player.playing),
		"Skipping also stops all sound tails")
	_button(view, board, "Collect")
	_click(view, route.level_center(1))
	board.set_reduced_motion(true)
	for action in witness:
		if action.type == "place":
			_place(view, board, action, false)
	await _await_letter_commit(board)
	check(board.get("_reading") == &"letter" and not board.get_node("FeedbackMotion").is_playing()
		and not board.get_node("AmbientMotion").is_playing(), "Reduced motion keeps the board playable and shows the letter directly")
	await _shot(view, "read-reduced")
	_button(view, board, "Collect")
	check(route.level_state(2) == &"current" and board.attempt.completion_id == receipt.completionId and not track.is_playing(),
		"Replay does not change the first-clear receipt")


func _await_letter_commit(board: Control) -> void:
	var until := Time.get_ticks_msec() + 1400
	while not board.attempt.letter_pending and Time.get_ticks_msec() < until:
		_focus_synthetic_input()
		await process_frame


func _check_ambient(view: SubViewport, board: Control) -> void:
	var lamp := board.get_node("AmbientMotion") as AnimationPlayer
	check(lamp.is_playing() and is_equal_approx(lamp.current_animation_length, 7.0),
		"Idle lantern uses the seven-second loop")
	lamp.seek(1.75, true)
	check(is_equal_approx(sin(board.get("lamp_phase")), 1.0), "Warm-light peak follows the ambient track")
	await _shot(view, "lamp-bright")
	lamp.seek(5.25, true)
	check(is_equal_approx(sin(board.get("lamp_phase")), -1.0), "Warm-light trough follows the ambient track")
	await _shot(view, "lamp-dim")
	board.set_reduced_motion(true)
	check(not lamp.is_playing() and board.get("lamp_phase") == 0.0,
		"Reduced motion settles the lantern at its neutral appearance")
	await _shot(view, "lamp-reduced")
	board.set_reduced_motion(false)


func _check_high_drag(view: Viewport, board: Control, id: String) -> void:
	var slot: Rect2 = board.tray_slots[id]
	_touch(view, _screen(board, slot.get_center()))
	var upper: Vector2 = slot.position + Vector2(slot.size.x * 0.5, 9)
	var start := _screen(board, upper)
	check(board.turn_hit.has_point(upper), "High drag starts within %s's turn target" % id)
	var blank: Vector2 = board.paper.position + Vector2(32, 43)
	_gesture(view, start, _screen(board, blank), true)
	check(board.attempt.state.poses.has(id) and board.attempt.state.turns[id] == 0,
		"%s upper-face drag picks up the card without rotating it" % id)
	if board.attempt.state.poses.has(id):
		_gesture(view, _screen(board, board.paper_rect(id).get_center()), _screen(board, board.tray.get_center()))
		check(not board.attempt.state.poses.has(id), "%s returns to the actual tray" % id)
		_button(view, board, "Undo")
		_button(view, board, "Undo")


func _check_tray_turns(view: Viewport, board: Control) -> void:
	for id in ["E", "F", "G"]:
		if not board.tray_slots.has(id):
			check(false, "Multiple horizontal cards keep %s reachable" % id)
			return
		_touch(view, _screen(board, board.tray_slots[id].get_center()))
		_touch(view, _screen(board, board.turn_tab.get_center()))
		check(board.attempt.state.turns[id] == 1, "Rotation commits before animation")
		var until := Time.get_ticks_msec() + 220
		while Time.get_ticks_msec() < until:
			var previous := -INF
			var bounds: Rect2 = board.get("_tray_content")
			for slot in board.tray_slots.values():
				check(slot.position.x >= previous + 7.99 and slot.position.x >= bounds.position.x - 0.01
					and slot.end.x <= bounds.end.x + 0.01, "Rotating projected cards keep their 8 px gap and fit within the tray")
				previous = slot.end.x
			await process_frame
		check(board.tray_slots.has(id) and board.tray_slots[id].size.x >= board.tray_slots[id].size.y - 7.1,
			"%s settles horizontal and complete" % id)
	await _shot(view, "three-horizontal")
	for id in ["G", "F", "E"]:
		_button(view, board, "Undo")
		check(board.attempt.state.turns[id] == 0, "Horizontal orientation remains reversible")


func _place(view: Viewport, board: Control, action: Dictionary, high: bool) -> void:
	var id: String = action.id
	if not board.tray_slots.has(id):
		check(false, "Action card absent " + id)
		return
	var card: Rect2 = board.tray_slots[id]
	var ratio := Vector2(0.5, 0.15 if high else 0.5)
	var center := card.position + ratio * card.size
	var point := Vector2(action.x, action.y)
	var target: Vector2 = (point + Vector2(2, 3) * ratio) * board._cell() + board._origin()
	if not board.paper.grow(-board._cell() * 1.5 - 5).has_point(target):
		var from: Vector2 = board.paper.position + Vector2(22, 155)
		var shift: float = board.paper.get_center().y - target.y
		_gesture(view, _screen(board, from), _screen(board, from + Vector2(0, shift)))
		target = (point + Vector2(2, 3) * ratio) * board._cell() + board._origin()
	_gesture(view, _screen(board, center), _screen(board, target), true)


func _screen(board: Control, point: Vector2) -> Vector2:
	return board.get("_layer").get_global_transform() * point


func _button(view: Viewport, board: Control, key: String) -> void:
	var button: Button = board.get("_targets")[key]
	_click(view, button.get_global_rect().get_center())


func _focus_synthetic_input() -> void:
	# Captures can run behind the editor. Synthetic input models a focused game.
	if is_instance_valid(_test_boot) and not _test_boot.get("_focused"):
		_test_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _click(view: Viewport, point: Vector2) -> void:
	_focus_synthetic_input()
	HomeInput.mouse(view, point, true)
	HomeInput.mouse(view, point, false)


func _touch(view: Viewport, point: Vector2) -> void:
	_touch_event(view, point, true)
	_touch_event(view, point, false)


func _touch_event(view: Viewport, point: Vector2, pressed: bool) -> void:
	if pressed:
		_focus_synthetic_input()
	var event := InputEventScreenTouch.new()
	event.position = point
	event.index = 0
	event.pressed = pressed
	view.push_input(event, true)


func _gesture(view: Viewport, from: Vector2, to: Vector2, lift := false) -> void:
	_touch_event(view, from, true)
	var points := [from.lerp(to, 0.5), to]
	if lift:
		points.push_front(from - Vector2(0, 15))
	for point in points:
		var event := InputEventScreenDrag.new()
		event.index = 0
		event.position = point
		event.relative = event.position - from
		view.push_input(event, true)
	_touch_event(view, to, false)


func _shot(view: SubViewport, state: String) -> void:
	if destination.is_empty():
		return
	await process_frame
	_focus_synthetic_input()
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	check(image != null and image.save_png("%s/%d-%s.png" % [destination, dimensions.x, state]) == OK, state + " screenshot")
