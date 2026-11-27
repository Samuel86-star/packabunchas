extends SceneTree

const Boot := preload("res://app/boot.tscn")
const InputTest := preload("res://tests/home_interaction_test.gd")
const TakeoffArt := preload("res://scenes/packing/packing_takeoff_art.gd")
const Catalog := preload("res://assets/packing-route/catalog.tres")
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")

var failures: Array[String] = []
var capture := ""
var _test_boot: Control


func _initialize() -> void:
	call_deferred("_run")


func _expect(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)


func _focus_synthetic_input() -> void:
	# The desktop capture can run behind the editor. These inputs model a focused game.
	if is_instance_valid(_test_boot) and not _test_boot.get("_focused"):
		_test_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _tap(view: SubViewport, at: Vector2) -> void:
	_focus_synthetic_input()
	InputTest.mouse(view, at, true)
	InputTest.mouse(view, at, false)


func _touch(view: SubViewport, at: Vector2, index: int, pressed: bool, canceled := false) -> void:
	_focus_synthetic_input()
	var event := InputEventScreenTouch.new()
	event.position = at
	event.index = index
	event.pressed = pressed
	event.canceled = canceled
	view.push_input(event, true)


func _finger_move(view: SubViewport, start: Vector2, finish: Vector2) -> void:
	var event := InputEventScreenDrag.new()
	event.position = finish
	event.relative = finish - start
	view.push_input(event, true)


func _swipe(view: SubViewport, start: Vector2, dx: float) -> void:
	var end := start + Vector2(dx, 0.0)
	_touch(view, start, 0, true)
	_finger_move(view, start, end)
	_touch(view, end, 0, false)


func _button(view: SubViewport, board: Control, name: StringName) -> void:
	var button := board.get_node(NodePath(name)) as Button
	_tap(view, button.get_global_rect().get_center())


func _grab_point(board: Control, piece: int) -> Vector2:
	var shape: Array = board.attempt.shape(piece, board.attempt.poses[piece].z)
	var bounds: Rect2 = board.piece_bounds(piece)
	var cell: float = bounds.size.x / board._piece_extent(piece).x
	return bounds.position + (Vector2(shape.front()) + Vector2.ONE * 0.5) * cell


func _select(view: SubViewport, board: Control, piece: int) -> void:
	_tap(view, _grab_point(board, piece))


func _drag_to(view: SubViewport, board: Control, piece: int, cell: Vector2i, release := true) -> Vector2:
	_focus_synthetic_input()
	var shape: Array = board.attempt.shape(piece, board.attempt.poses[piece].z)
	var anchor: Vector2 = Vector2(shape.front()) + Vector2.ONE * 0.5
	var bounds: Rect2 = board.piece_bounds(piece)
	var extent := Vector2.ZERO
	for p: Vector2i in shape:
		extent = extent.max(Vector2(p) + Vector2.ONE)
	var start := bounds.position + bounds.size * anchor / extent
	var end: Vector2 = board.cell_center(cell) + (anchor - Vector2.ONE * 0.5) * board._cell()
	InputTest.mouse(view, start, true)
	var motion := InputEventMouseMotion.new()
	motion.position = end
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	if release:
		InputTest.mouse(view, end, false)
	return end


func _open(view: SubViewport, boot: Control, id: int, replay := false) -> Control:
	var route := boot.get_node("PackingRoute") as Control
	# Isolated review fixture exposes later nodes through the normal map.
	# The board then uses the real catalog and produces its own attempts.
	route.set_progress(PackedInt32Array(range(1, id + int(replay))), 0)
	route.focus_current()
	if replay:
		route._scroll_to(route._world_y(id) - route._focus_y())
	_tap(view, route.level_center(id))
	var entry := route.get_node("EntryMotion") as AnimationPlayer
	if entry.is_playing():
		entry.advance(0.23)
	await process_frame
	var board := boot.get_node_or_null("PackingBoard") as Control
	if board == null or not board.visible or int(board.attempt.level.id) != id:
		_expect(false, "The real Packing route must open P%02d" % id)
		return null
	return board


func _shot(view: SubViewport, key: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	_focus_synthetic_input()
	RenderingServer.force_draw(false)
	var bitmap := view.get_texture().get_image()
	_expect(bitmap.get_size() == view.size, "Capture viewport must preserve exact phone size")
	_expect(bitmap.save_png(capture.path_join("%s-%d.png" % [key, view.size.x])) == OK, "Cannot save " + key)


func _finish_clip(board: Control) -> void:
	var motion := board.get_node("FeedbackMotion") as AnimationPlayer
	if motion.is_playing():
		motion.advance(1.0)


func _takeoff_frames(view: SubViewport, motion: AnimationPlayer, level: String, frames: Array) -> void:
	if capture.is_empty():
		return
	motion.pause()
	for frame: int in frames:
		motion.seek(frame / 30.0, true)
		await _shot(view, "%s-takeoff-f%02d" % [level, frame])
	motion.play(motion.assigned_animation)


func _p04(view: SubViewport, board: Control) -> void:
	await _shot(view, "p04-opening")
	var state = board.attempt
	_expect(state.move(0, Vector3i(0, 0, 0)) and state.move(1, Vector3i(1, 0, 0)), "P04 fixture uses legal placements")
	board._update_tools()
	_drag_to(view, board, 2, Vector2i(1, 1))
	_expect(state.placed_count() == 2 and state.history.size() == 2 and not board.get("_blocked_after_release").is_empty(),
		"P04 overlap must keep the original board and identify the conflicting cells")
	await _shot(view, "p04-conflict")
	_finish_clip(board)
	var target := _drag_to(view, board, 2, Vector2i(2, 1), false)
	_expect(board._drop_preview().has_area() and state.placed_count() == 2, "P04 should expose a legal preview before commit")
	await _shot(view, "p04-preview")
	InputTest.mouse(view, target, false)
	var motion := board.get_node("FeedbackMotion") as AnimationPlayer
	_expect(state.is_full() and state.cleared and motion.current_animation == &"full",
		"P04 final release completes immediately and starts the cabin glow")
	var takeoff := board.get_node("TakeoffMotion") as AnimationPlayer
	var exit := board.get_node("Return") as Button
	_expect(takeoff.current_animation == &"takeoff" and not board.has_node("Takeoff")
		and is_equal_approx(takeoff.current_animation_length, 2.0) and is_zero_approx(board.takeoff_time)
		and exit.visible and not exit.disabled and exit.size.y >= 44 and exit.accessibility_name == "跳过起飞",
		"The first-clear takeoff must start automatically and expose its skip control")
	if motion.is_playing():
		motion.seek(0.09, true)
	await _shot(view, "p04-full")
	var saved := FileAccess.get_file_as_bytes(state._path)
	var doors := board.get_node("TakeoffArt") as Control
	takeoff.seek(0.59, true)
	_expect(doors.visible and is_zero_approx(TakeoffArt.engine_power(board.takeoff_time))
		and is_zero_approx(TakeoffArt.lift_distance(board.takeoff_time, 100)), "The ship must stay parked with engines off while the doors close")
	var boot := board.get_parent()
	var audio := board.get_node("TakeoffAudio") as AudioStreamPlayer
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_expect(not takeoff.is_playing() and audio.stream_paused and is_equal_approx(board.takeoff_time, 0.59),
		"Backgrounding must pause both takeoff and sound at their current positions")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect(takeoff.is_playing() and not audio.stream_paused and is_equal_approx(board.takeoff_time, 0.59),
		"Foreground must resume both takeoff and sound")
	takeoff.seek(1.0, true)
	_expect(not doors.visible and TakeoffArt.engine_power(board.takeoff_time) > 0.35
		and is_zero_approx(TakeoffArt.lift_distance(board.takeoff_time, 100)), "After closure, ignition must precede vertical lift")
	takeoff.seek(1.5, true)
	_expect(TakeoffArt.lift_distance(board.takeoff_time, 100) > 0, "The ship must lift after ignition")
	await _takeoff_frames(view, takeoff, "p04", [4, 15, 18, 30, 45, 58])
	takeoff.advance(2.01)
	_expect(not board.visible and boot.get_node("PackingRoute").visible and not takeoff.is_playing() and not audio.playing
		and FileAccess.get_file_as_bytes(state._path) == saved, "Natural takeoff returns to the map without changing committed progress")


func _finish_static_board(view: SubViewport, board: Control) -> void:
	var state = board.attempt
	var last: int = state.poses.size() - 1
	for index in last:
		var pose: Dictionary = state.level.solution[state.level.pieces[index].id]
		_expect(state.move(index, Vector3i(pose.x, pose.y, pose.r)), "Legal boarding setup")
	var final: Dictionary = state.level.solution[state.level.pieces[last].id]
	if state.poses[last].z != int(final.r):
		_expect(state.move(last, Vector3i(-1, -1, final.r)), "Final piece must rotate in the pocket")
	board._update_tools()
	_drag_to(view, board, last, Vector2i(final.x, final.y))


func _finish_p40(view: SubViewport, board: Control) -> void:
	var source := ProjectSettings.globalize_path("res://").path_join("../demo/tests/fixtures/levels-31-40.json")
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(source))
	var steps: Array = data.candidates.filter(func(level: Dictionary): return int(level.id) == 40)[0].referenceSteps
	var state = board.attempt
	for step: Dictionary in steps:
		var accepted := false
		match step.type:
			"hold": accepted = state.hold_cabin(int(step.index))
			"turn": accepted = state.turn_cabin(int(step.index))
			"place":
				var index: int = state.level.pieces.find_custom(func(piece: Dictionary): return piece.id == step.id)
				var pose := Vector3i(step.pose.x, step.pose.y, step.pose.r)
				if step == steps.back():
					_expect(state.move(index, Vector3i(-1, -1, pose.z)), "P40 last piece must rotate in the pocket")
					board._update_tools()
					_drag_to(view, board, index, Vector2i(pose.x, pose.y))
					accepted = state.is_full()
				else:
					accepted = state.move(index, pose)
		_expect(accepted, "P40 legal takeoff setup: " + str(step))


func _takeoff_tiers(view: SubViewport, boot: Control) -> void:
	var board := await _open(view, boot, 12)
	if board == null:
		return
	_finish_static_board(view, board)
	var motion := board.get_node("TakeoffMotion") as AnimationPlayer
	var route := boot.get_node("PackingRoute") as Control
	var returned := route.get_node("ReturnMotion") as AnimationPlayer
	var save_path: String = board.attempt._path
	var saved := FileAccess.get_file_as_bytes(save_path)
	_expect(board.attempt.is_full() and motion.current_animation == &"grand" and is_equal_approx(motion.current_animation_length, 2.75),
		"P12 first clear must use the configured 2.75-second grand flight")
	await _takeoff_frames(view, motion, "p12", [4, 18, 30, 45, 62, 74, 80])
	motion.advance(2.01 if capture.is_empty() else 0.01)
	_expect(board.visible and motion.is_playing(), "Grand must remain in flight past the standard end")
	motion.advance(0.76)
	_expect(route.visible and returned.current_animation == &"grand"
		and FileAccess.get_file_as_bytes(save_path) == saved, "P12 grand finish celebrates the original first clear once")
	for when in [0.0, 0.59, 1.0, 1.5, 1.95]:
		board = await _open(view, boot, 12, true)
		if board == null:
			return
		_finish_static_board(view, board)
		_expect(motion.current_animation == &"takeoff", "Completed grand levels must use standard takeoff on replay")
		motion.seek(when, true)
		saved = FileAccess.get_file_as_bytes(save_path)
		_button(view, board, &"Return")
		_expect(route.visible and returned.current_animation == &"replay"
			and FileAccess.get_file_as_bytes(save_path) == saved, "Skipping any standard phase must preserve the committed replay")

	board = await _open(view, boot, 40)
	if board == null:
		return
	_finish_p40(view, board)
	_expect(board.attempt.is_full() and motion.current_animation == &"grand", "P40 wide hull must start grand after legal boarding")
	await _takeoff_frames(view, motion, "p40", [4, 18, 30, 45, 62, 74, 80])
	motion.seek(2.31, true)
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect(motion.is_playing() and is_equal_approx(board.takeoff_time, 2.31), "Foreground must resume the grand tail in place")
	saved = FileAccess.get_file_as_bytes(save_path)
	_button(view, board, &"Return")
	_expect(route.visible and returned.current_animation == &"grand"
		and FileAccess.get_file_as_bytes(save_path) == saved, "Skipping the grand tail must preserve the committed first clear")

	board = await _open(view, boot, 18)
	if board == null:
		return
	board.set_reduced_motion(true)
	_finish_static_board(view, board)
	_expect(motion.current_animation == &"reduced_grand" and is_equal_approx(motion.current_animation_length, 0.2)
		and not board.get_node("TakeoffAudio").playing, "Grand reduced motion must use the quiet stationary 0.2-second fade")
	await _takeoff_frames(view, motion, "p18-reduced", [3])
	saved = FileAccess.get_file_as_bytes(save_path)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(route.visible and FileAccess.get_file_as_bytes(save_path) == saved, "Host back must use the same one-time return")
	board.set_reduced_motion(false)


func _p05(view: SubViewport, board: Control) -> void:
	var boot := board.get_parent() as Control
	var state = board.attempt
	var next := board.get_node("NextPage") as Button
	var footer: Rect2 = board.get("_page_area")
	var left: Vector2 = board.piece_bounds(0).get_center()
	var middle: Vector2 = board.piece_bounds(1).get_center()
	var right: Vector2 = board.piece_bounds(2).get_center()
	_expect(board._page_count() == 2 and not next.visible and not board._piece_visible(3),
		"P05 opening keeps the fourth partner on the second page")
	await _shot(view, "p05-opening")
	_swipe(view, footer.get_center(), -72.0)
	_drag_to(view, board, 3, Vector2i(2, 1))
	_expect(state.poses[3] == Vector3i(2, 1, 1) and board.get("_page") == 0
		and board._page_count() == 1 and board._piece_visible(0), "Boarding from page two must close the empty page")
	_button(view, board, &"Undo")
	_expect(board.get("_page") == 0 and board._page_count() == 2 and not board._piece_visible(3),
		"Undo restores page two and keeps page one in view")
	if board.get("_page") > 0:
		_swipe(view, footer.get_center(), 72.0)
	_select(view, board, 0)
	for i in 3:
		_button(view, board, &"Rotate")
	var release := _drag_to(view, board, 0, Vector2i(0, 0), false)
	_expect(board._drop_preview().has_area() and board._page_count() == 2 and not board._piece_visible(3),
		"Merely previewing a legal drop must leave the waiting partners in place")
	InputTest.mouse(view, release, false)
	_expect(state.placed_count() == 1 and board._page_count() == 1 and not next.visible
		and board._piece_visible(3) and board.piece_bounds(3).get_center().is_equal_approx(left)
		and board.piece_bounds(1).get_center().is_equal_approx(middle)
		and board.piece_bounds(2).get_center().is_equal_approx(right),
		"The fourth partner fills the exact vacancy on successful boarding")
	await _shot(view, "p05-first-refill")
	_select(view, board, 1)
	_button(view, board, &"Rotate")
	var steps: int = state.history.size()
	_drag_to(view, board, 1, Vector2i(0, 0))
	_expect(state.history.size() == steps and board.piece_bounds(1).get_center().is_equal_approx(middle),
		"A rejected drop keeps the partner in its waiting slot and records no move")
	_drag_to(view, board, 1, Vector2i(2, 0))
	_drag_to(view, board, 2, Vector2i(1, 1))
	_expect(state.placed_count() == 3 and board._piece_visible(3) and not next.visible,
		"At three of four boarded, P05 shows its last partner without paging")
	await _shot(view, "p05-last-waiting")
	_button(view, board, &"Back")
	var other := await _open(view, boot, 6)
	if other == null:
		return
	_button(view, other, &"Back")
	board = await _open(view, boot, 5)
	if board == null:
		return
	state = board.attempt
	_expect(state.placed_count() == 3 and board._page_count() == 1 and board._piece_visible(3),
		"Resuming P05 rebuilds the waiting pocket from saved poses")
	var pocket: Rect2 = board.get("_slot_area")
	_drag_to(view, board, 0, Vector2i(0, 0), false)
	var motion := InputEventMouseMotion.new()
	motion.position = pocket.get_center()
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	InputTest.mouse(view, motion.position, false)
	_expect(state.placed_count() == 2 and board.piece_bounds(0).get_center().is_equal_approx(left)
		and board.piece_bounds(3).get_center().is_equal_approx(middle),
		"Returning a partner restores its slot and advances the overflow to the next vacancy")
	_button(view, board, &"Undo")
	_expect(state.placed_count() == 3 and board.piece_bounds(3).get_center().is_equal_approx(left),
		"Undoing the return restores the exact previous pocket layout")
	_drag_to(view, board, 3, Vector2i(2, 1))
	_expect(state.is_full(), "The promoted partner must be draggable from its new slot to complete the level")
	_button(view, board, &"Return" if state.is_full() else &"Back")


func _p08(view: SubViewport, board: Control) -> void:
	var state = board.attempt
	var rotate := board.get_node("Rotate") as Button
	var undo := board.get_node("Undo") as Button
	var hint := board.get_node("Hint") as Button
	var next := board.get_node("NextPage") as Button
	var previous := board.get_node("PrevPage") as Button
	var pocket: Rect2 = board.get("_pocket")
	var slots: Rect2 = board.get("_slot_area")
	var at := _grab_point(board, 0)
	_expect(not rotate.visible and undo.size.is_equal_approx(hint.size)
		and is_equal_approx((undo.get_rect().get_center().x + hint.get_rect().get_center().x) * 0.5, view.size.x * 0.5),
		"The two bottom actions should be equal and centered; rotation waits for a selection")
	_touch(view, at, 0, true)
	_touch(view, at, 0, false)
	var body: Rect2 = board.piece_bounds(0)
	var hit := rotate.get_rect()
	_expect(board.selected == 0 and rotate.visible and hit.size.x >= 44.0 and hit.size.y >= 44.0
		and hit.position.y >= body.end.y and hit.get_center().y - body.end.y <= 28.0
		and not hit.intersects(undo.get_rect()) and not hit.intersects(hint.get_rect()),
		"P08 rotation must be directly below its partner and have an independent 44 px target")
	_expect(not next.visible and not previous.visible, "Touch paging uses dots in place of the desktop arrows")
	await _shot(view, "p08-selected")
	var facing: int = state.poses[0].z
	_button(view, board, &"Rotate")
	_expect(state.poses[0].z == (facing + 1) % 4 and state.history.size() == 1,
		"The local rotation button affects the selected partner exactly once")
	_button(view, board, &"Undo")
	at = _grab_point(board, 0)
	_touch(view, at, 0, true)
	_finger_move(view, at, at + Vector2(62, 0))
	_expect(board.get("_moving") and not board.get("_page_track") and not rotate.visible,
		"Starting a horizontal gesture on a partner must pick it up instead of paging")
	_touch(view, at + Vector2(62, 0), 0, false, true)
	var blank := Vector2(pocket.end.x - 15.0, slots.get_center().y)
	_touch(view, blank, 0, true)
	_finger_move(view, blank, blank + Vector2(-72, 0))
	_expect(is_equal_approx(float(board.get("_page_shift")), -72.0) and board.get("_page") == 0,
		"A finger on the side paper must slide the contents before changing pages")
	_touch(view, blank + Vector2(-72, 0), 0, false, true)
	_expect(board.get("_page") == 0 and is_zero_approx(float(board.get("_page_shift")))
		and state.history.is_empty(), "A canceled swipe restores the original page without changing history")
	_swipe(view, blank, -72.0)
	_expect(board.get("_page") == 1 and board._piece_visible(3) and board.selected == -1,
		"A completed swipe lands on the second page and clears its off-page selection")
	await create_timer(0.24).timeout
	await _shot(view, "p08-page2")
	_swipe(view, Vector2(pocket.position.x + 15.0, slots.get_center().y), 72.0)
	_expect(board.get("_page") == 0 and board._piece_visible(0), "The reverse swipe restores the first page")
	_button(view, board, &"Back")


func _p39(view: SubViewport, board: Control) -> void:
	var state = board.attempt
	var before: Array = state.poses.duplicate()
	var left := board.get_node("TurnLeft") as Button
	var right := board.get_node("TurnRight") as Button
	var left_at := left.get_global_rect().get_center()
	var panel: Rect2 = board.get("_grid")
	var physical_unit: float = board.get("_unit")
	_expect(left.get_rect().size.x / physical_unit >= 44.0 and not left.get_rect().intersects(panel),
		"Turn hit area must be at least 44 and clear of the grid")
	_touch(view, left_at, 0, true)
	_expect(not board.get("_turn_preview").is_empty(), "First finger must show the turn preview")
	_touch(view, left_at + Vector2(26, 63), 1, true)
	_touch(view, left_at, 0, false)
	_touch(view, left_at + Vector2(26, 63), 1, false)
	_expect(state.poses == before and state.history.is_empty() and board.get("_turn_preview").is_empty(),
		"A second finger cancels the original preview without submitting")
	InputTest.mouse(view, left_at, true)
	_expect(state.poses == before and not board.get("_turn_preview").is_empty(), "Turn press shows destinations without changing the board")
	await _shot(view, "p39-coupled-preview")
	var moved_out := InputEventMouseMotion.new()
	moved_out.position = left_at + Vector2(0, 63)
	moved_out.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(moved_out, true)
	InputTest.mouse(view, left_at, false)
	_expect(state.poses == before and state.history.is_empty(), "Leaving the held turn target cancels, even if release comes back")
	_tap(view, left_at)
	_expect(state.poses != before and state.history.size() == 1, "P39 linked turn must commit exactly once")
	var motion := board.get_node("FeedbackMotion") as AnimationPlayer
	_expect(motion.current_animation == &"turn", "P39 linked turn must start the native turn animation")
	if motion.is_playing():
		motion.seek(0.12, true)
	await _shot(view, "p39-coupled-turn")
	_finish_clip(board)
	_button(view, board, &"Undo")
	_finish_clip(board)
	_expect(state.poses == before, "P39 undo restores both turns together")
	_button(view, board, &"LockLeft")
	_finish_clip(board)
	_button(view, board, &"TurnRight")
	_finish_clip(board)
	var piece: int = 3 # D, the heavy piece in P39.
	var end := _drag_to(view, board, piece, Vector2i(5, 1), false)
	_expect(board._drop_preview().has_area() and not board.get("_drag_edges").is_empty(),
		"P39 cross-line trial must show a legal destination and the future blocked edge together")
	var edge: Array = board.get("_drag_edges").duplicate()
	await _shot(view, "p39-cross-preview")
	InputTest.mouse(view, end, false)
	_finish_clip(board)
	var laid_out: Array = state.poses.duplicate()
	var steps: int = state.history.size()
	_expect(state.poses[piece] == Vector3i(5, 1, 3) and state.placed_count() == 4, "P39 accepts legal cross-line movement")
	_tap(view, right.get_global_rect().get_center())
	_expect(state.poses == laid_out and state.history.size() == steps and board.get("_notice_edges") == edge,
		"Attempted right turn must preserve the board and show the same edge")
	await _shot(view, "p39-cross-blocked")
	board.set_reduced_motion(true)
	_tap(view, right.get_global_rect().get_center())
	_expect(not motion.is_playing() and board.get("_notice_edges") == edge, "Reduced motion keeps the static crossing feedback")
	await _shot(view, "p39-reduced")
	board.set_reduced_motion(false)
	_button(view, board, &"Back")


func _p51(view: SubViewport, board: Control) -> void:
	var state = board.attempt
	var initial: Array = state.poses.duplicate()
	_expect(state.held_cabin == 0, "P51 must start locked on the left")
	_button(view, board, &"LockRight")
	_expect(state.held_cabin == 1 and state.poses == initial, "Switching locks must leave positions and rotations intact")
	_expect((board.get_node("FeedbackMotion") as AnimationPlayer).current_animation == &"lock",
		"Changing the held side must start the lock clip")
	await _shot(view, "p51-switch")
	_finish_clip(board)
	_button(view, board, &"Undo")
	_expect(state.held_cabin == 0 and state.poses == initial, "Undo restores the same left-locked pose")
	for i in state.poses.size():
		if state.level.pieces[i].get("heavy", false) and state.poses[i].x < 0 and board._piece_visible(i):
			_select(view, board, i)
			_expect(board.selected == i and not (board.get_node("Rotate") as Button).visible,
				"A selected heavy partner must not show a local rotation button")
			break
	await _shot(view, "p51-undo")


func _p12(view: SubViewport, board: Control) -> void:
	var slot: Rect2 = board.get("_slot_area")
	var footer: Rect2 = board.get("_page_area")
	_expect(slot.size.y >= 52 and not slot.intersects(footer), "Page number must have a separate row below a full-height slot")
	_expect(board._page_count() == 2 and not board._piece_visible(3), "P12 starts with three first-page slots")
	await _shot(view, "p12-page1")
	_button(view, board, &"NextPage")
	_expect(board.get("_page") == 1 and board._piece_visible(3) and not board._piece_visible(0),
		"Changing pages exposes only the next set of original slots")
	await _shot(view, "p12-page2")
	_button(view, board, &"PrevPage")
	_expect(board.get("_page") == 0 and board._piece_visible(0), "Tapping back restores the original page")
	var start := footer.get_center()
	var end := start - Vector2(52, 0)
	_touch(view, start, 0, true)
	var event := InputEventScreenDrag.new()
	event.position = end
	event.relative = end - start
	view.push_input(event, true)
	_expect(board.get("_page_shift") < 0.0 and board.get("_page") == 0,
		"Swiping the footer must move only the current page until release")
	_touch(view, end, 0, false)
	_expect(board.get("_page") == 1 and board._piece_visible(3), "Touch release completes one page turn")
	_button(view, board, &"Back")


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		capture = args[0]
		DirAccess.make_dir_recursive_absolute(capture)
	var grand: Array[int] = []
	for i in Catalog.data.boards.size():
		var tier: String = Catalog.data.boards[i].takeoff_tier
		_expect(tier == Catalog.data.levels[i].takeoff_tier, "Route and board must read the same takeoff tier")
		if tier == "grand":
			grand.append(int(Catalog.data.boards[i].id))
	_expect(grand == [12, 18, 24, 30, 35, 40, 45, 50, 55, 60], "Catalog must contain the approved ten grand levels")
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not capture.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		var boot := Boot.instantiate()
		_test_boot = boot
		var stem := "/tmp/packing-motion-%d-%d" % [OS.get_process_id(), dimensions.x]
		boot.journey_save_path = ""
		boot.packing_save_path = stem + ".cfg"
		boot.preferences_path = stem + "-prefs.cfg"
		view.add_child(boot)
		var deadline := Time.get_ticks_msec() + 6000
		while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
			await process_frame
		_expect(boot.phase_name() == "home", "Boot must reach the real Home")
		if boot.phase_name() == "home":
			var home := boot.get_node("Stage/Home") as Control
			_tap(view, home.get_global_transform() * Vector2(245, 850))
			await LobbyTest.wait_for_route(boot)
			if boot.has_node("PackingRoute"):
				var board := await _open(view, boot, 4)
				if board != null:
					await _p04(view, board)
					board = await _open(view, boot, 12)
				if board != null:
					await _p12(view, board)
					board = await _open(view, boot, 8)
				if board != null:
					await _p08(view, board)
				if dimensions.x == 320:
					for id in [6, 23]:
						board = await _open(view, boot, id)
						if board != null:
							_select(view, board, 1)
							_expect((board.get_node("Rotate") as Button).visible,
								"P%02d center partner must keep a rotation target clear of the page dots" % id)
							_button(view, board, &"Back")
				if board != null:
					board = await _open(view, boot, 5)
				if board != null:
					await _p05(view, board)
					board = await _open(view, boot, 39)
				if board != null:
					await _p39(view, board)
					board = await _open(view, boot, 51)
				if board != null:
					await _p51(view, board)
					_button(view, board, &"Back")
					await _takeoff_tiers(view, boot)
		view.queue_free()
		await create_timer(0.15).timeout
		if FileAccess.file_exists(stem + ".cfg"):
			DirAccess.remove_absolute(stem + ".cfg")
		if FileAccess.file_exists(stem + "-prefs.cfg"):
			DirAccess.remove_absolute(stem + "-prefs.cfg")
	for message in failures:
		print("FAIL: ", message)
	if failures.is_empty():
		print("PASS: packing motion, standard P04 and grand P12/P40 takeoff, replay, skip and reduced motion in both viewports")
	quit(0 if failures.is_empty() else 1)
