extends SceneTree

const Board := preload("res://scenes/packing/packing_board.tscn")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const AudioTest := preload("res://tests/audio_test_support.gd")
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


func _touch_target_boundaries(view: SubViewport, board: Control) -> void:
	var bounds: Rect2 = board.piece_bounds(0)
	var at := _grab_point(board, 0)
	var outer := Vector2(bounds.position.x - 8.0, at.y)
	_expect(not bounds.has_point(outer) and board._pocket.has_point(outer),
		"P05 should have a real 8px miss inside the pocket")
	_touch(view, outer, 0, true)
	_expect(board._drag == 0 and not board._page_track, "Pocket touch slop takes priority over paging")
	var following := outer + Vector2(0, -maxf(4.0, 4.0 * board._unit))
	_finger_move(view, outer, following)
	_expect(board._moving, "Four logical pixels start the touch drag")
	_touch(view, following, 0, false, true)
	_expect(not board._moving and board._page == 0, "Cancelling the drag leaves the page alone")


func _touch_adjacent(view: SubViewport, board: Control, first: int, second: int) -> void:
	var first_pose: Vector3i = board.attempt.poses[first]
	var second_pose: Vector3i = board.attempt.poses[second]
	for a: Vector2i in board.attempt.shape(first, first_pose.z):
		for b: Vector2i in board.attempt.shape(second, second_pose.z):
			var a_cell := Vector2i(first_pose.x, first_pose.y) + a
			var b_cell := Vector2i(second_pose.x, second_pose.y) + b
			if (a_cell - b_cell).length_squared() != 1:
				continue
			var midpoint: Vector2 = (board.cell_center(a_cell) + board.cell_center(b_cell)) / 2.0
			for pair in [[first, a_cell], [second, b_cell]]:
				# This checks piece-vs-piece slop, without an intentional local-button overlay.
				board.selected = -1
				board._update_tools()
				var direction: Vector2 = midpoint.direction_to(board.cell_center(pair[1]))
				var tap := midpoint + direction * 0.8
				_touch(view, tap, 0, true)
				_expect(board._drag == pair[0], "Exact grid hit wins over neighbour touch slop")
				_touch(view, tap, 0, false, true)
			return
	_expect(false, "P05 test needs two edge-adjacent pieces")


func _p05(view: SubViewport, board: Control) -> void:
	var state = board.attempt
	var next := board.get_node("NextPage") as Button
	var footer: Rect2 = board.get("_page_area")
	var left: Vector2 = board.piece_bounds(0).get_center()
	var middle: Vector2 = board.piece_bounds(1).get_center()
	var right: Vector2 = board.piece_bounds(2).get_center()
	_expect(board._page_count() == 2 and not next.visible and not board._piece_visible(3),
		"P05 opening keeps the fourth partner on the second page")
	await _shot(view, "p05-opening")
	_touch_target_boundaries(view, board)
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
	_touch_adjacent(view, board, 0, 1)
	await _shot(view, "p05-last-waiting")
	board._sync_pocket()
	_expect(state.placed_count() == 3 and board._piece_visible(3), "Rebuilt pocket retains promoted partner")
	var pocket: Rect2 = board.get("_slot_area")
	var paper_center := pocket.get_center().x
	var paper_width: float = board.Art.pocket_paper_bounds(board._pocket).size.x
	var centered_left := paper_center - paper_width / 6.0
	var centered_right := paper_center + paper_width / 6.0
	_drag_to(view, board, 0, Vector2i(0, 0), false)
	var motion := InputEventMouseMotion.new()
	motion.position = pocket.get_center()
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	InputTest.mouse(view, motion.position, false)
	_expect(state.placed_count() == 2 and board.piece_bounds(0).get_center().is_equal_approx(Vector2(centered_left, left.y))
		and board.piece_bounds(3).get_center().is_equal_approx(Vector2(centered_right, middle.y)),
		"Returning to a two-partner page centres the group with paper-width thirds")
	_button(view, board, &"Undo")
	_expect(state.placed_count() == 3 and board.piece_bounds(3).get_center().is_equal_approx(middle),
		"Undoing the return restores one partner at the paper centre")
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
	_expect(not rotate.visible and rotate.disabled and undo.size.is_equal_approx(hint.size)
		and is_equal_approx((undo.get_rect().get_center().x + hint.get_rect().get_center().x) * 0.5, view.size.x * 0.5),
		"Two bottom actions are equal and centered; local rotation is hidden until selection")
	_touch(view, at, 0, true)
	_touch(view, at, 0, false)
	var body: Rect2 = board.piece_bounds(0)
	var hit := rotate.get_rect()
	_expect(board.selected == 0 and rotate.visible and hit.size.x >= 44.0 and hit.size.y >= 44.0
		and hit.end.y <= body.position.y and is_equal_approx(hit.get_center().x, body.get_center().x) and not board._edit_tools.intersects(hit)
		and not hit.intersects(undo.get_rect()) and not hit.intersects(hint.get_rect()),
		"Partner rotation: size=%s hit=%s body=%s selected=%s" % [view.size, hit, body, board.selected])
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
	_expect(board.get("_moving") and not board.get("_page_track") and rotate.disabled,
		"Starting a horizontal gesture on a partner must pick it up instead of paging")
	_touch(view, at + Vector2(62, 0), 0, false, true)
	var blank := Vector2(pocket.end.x - 15.0, slots.get_center().y)
	_touch(view, blank, 0, true)
	_finger_move(view, blank, blank + Vector2(-72, 0))
	_expect(is_equal_approx(float(board.get("_page_shift")), -72.0) and board.get("_page") == 0,
		"Paper swipe: size=%s shift=%s page=%s drag=%s" % [view.size, board._page_shift, board._page, board._drag])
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
	_expect(state.poses[piece] == Vector3i(5, 1, 3) and state.placed_count() == 4
		and board._notice.is_empty() and board.get("_notice_edges").is_empty(),
		"P39 accepts legal cross-line movement without a premature notice banner")
	_tap(view, right.get_global_rect().get_center())
	_expect(state.poses == laid_out and state.history.size() == steps and board.get("_notice_edges") == edge
		and board._notice.is_empty() and board.get("_rule_tip_control") == &"TurnRight"
		and board.get("_rule_tip_copy") == board.TURN_BLOCK_CROSS_COPY,
		"Attempted right turn must preserve the board and show the blocked edge and near-button bubble")
	await _shot(view, "p39-cross-blocked")
	board.set_reduced_motion(true)
	_tap(view, right.get_global_rect().get_center())
	_expect(not motion.is_playing() and board.get("_notice_edges") == edge
		and board.get("_rule_tip_control") == &"TurnRight",
		"Reduced motion keeps the static crossing feedback and near-button bubble")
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
			_expect(board.selected == i and (board.get_node("Rotate") as Button).disabled,
				"A selected heavy partner must not show a local rotation button")
			break
	await _shot(view, "p51-undo")


func _p12(view: SubViewport, board: Control) -> void:
	var footer: Rect2 = board.get("_page_area")
	_expect(board._page_count() == 2 and not board._piece_visible(3), "P12 starts with three first-page slots")
	_expect(not board.get_node("PrevPage").visible and not board.get_node("NextPage").visible and board._pocket_dots().size() == 2,
		"Unified paging uses two dots and hides desktop arrows")
	await _shot(view, "p12-page1")
	_swipe(view, footer.get_center(), -72.0)
	_expect(board.get("_page") == 1 and board._piece_visible(3) and not board._piece_visible(0),
		"Changing pages exposes only the next set of original slots")
	await _shot(view, "p12-page2")
	_swipe(view, footer.get_center(), 72.0)
	_expect(board.get("_page") == 0 and board._piece_visible(0), "Swiping back restores the original page")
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
	await _verify_click_audio()
	if "--audio-only" in args:
		for message in failures:
			print("FAIL: ", message)
		print("PASS: packing click audio boundaries" if failures.is_empty() else "FAIL: packing click audio boundaries")
		quit(0 if failures.is_empty() else 1)
		return
	if not args.is_empty():
		capture = args[0]
		DirAccess.make_dir_recursive_absolute(capture)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not capture.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		var board := Board.instantiate()
		view.add_child(board)
		var path := "/tmp/packing-motion-%d-%d.cfg" % [OS.get_process_id(), dimensions.x]
		for record in Support.cases():
			var state := Attempt.new(path, int(record.id))
			board.begin(state)
			board.fit(Rect2(Vector2.ZERO, dimensions), 1.0)
			board.set_active(true)
			board.set_reduced_motion(false)
			await process_frame
			if int(record.id) == 9:
				await _verify_live_pocket(view, board)
			await _verify_stage_board(view, board, record)
		await _verify_save_retry(view, board, path + "-failed")
		_verify_takeoff_back(board)
		# Keep the older gesture and geometry edge cases as isolated regression fixtures.
		for id in [8, 5, 39, 51, 12]:
			board.set_reduced_motion(false)
			board.begin(Support.legacy(id))
			board._touch_paging = true
			board.fit(Rect2(Vector2.ZERO, dimensions), 1.0)
			board.set_active(true)
			board._update_tools()
			match id:
				8: await _p08(view, board)
				5: await _p05(view, board)
				39: await _p39(view, board)
				51: await _p51(view, board)
				12: await _p12(view, board)
		_expect(await AudioTest.free_and_wait(view), "Mixer releases board audio at " + str(dimensions))
		DirAccess.remove_absolute(path)
	for message in failures:
		print("FAIL: ", message)
	if failures.is_empty():
		print("PASS: P01–P30 three-size native input, hints, selected-partner rotation, save retry, takeoff and isolated paging/gears/clutch regressions")
	quit(0 if failures.is_empty() else 1)


func _verify_live_pocket(view: SubViewport, board: Control) -> void:
	var start: Array = board._pocket_slots.duplicate()
	var passenger: int = start[0]
	var last: int = start[3]
	_expect(board._page_count() == 2, "P09 opens with four waiting partners")
	board._turn_page(1)
	await create_timer(0.24).timeout
	_expect(board._piece_visible(last), "Fourth partner can be selected on page two")
	board._turn_page(-1)
	await create_timer(0.24).timeout
	_drag_to(view, board, passenger, Vector2i(2, 0))
	_finish_clip(board)
	_expect(board._page_count() == 1 and board._pocket_slots[0] == last, "Boarding promotes the fourth waiting partner")
	var from := _grab_point(board, passenger)
	var to: Vector2 = board._slot_area.get_center()
	_touch(view, from, 0, true)
	_finger_move(view, from, to)
	_touch(view, to, 0, false)
	_finish_clip(board)
	_expect(board._pocket_slots == start and not board._piece_visible(last), "Returning rebuilds both pocket pages")
	_button(view, board, &"Undo")
	_finish_clip(board)
	_expect(board._page_count() == 1 and board._piece_visible(last), "Undo restores the cross-page promotion")
	_button(view, board, &"Undo")
	_finish_clip(board)
	_expect(board._pocket_slots == start, "Second undo restores the original two pages")


func _verify_stage_board(view: SubViewport, board: Control, record: Dictionary) -> void:
	var state = board.attempt
	var screen := Rect2(Vector2.ZERO, view.size)
	await _shot(view, "p%02d-opening" % int(record.id))
	_expect(is_equal_approx(board._grid.size.x / state.level.width, board._grid.size.y / state.level.height), "Square grid cells follow authored dimensions")
	if int(record.id) == 3:
		_expect(board._side_panels.size() == 2, "P03 narrow board has a stowed door on each side")
		for side in board._side_panels.size():
			for point: Vector2 in board._side_panels[side].points:
				var outside: bool = point.x <= board._grid.position.x + 0.001 if side == 0 else point.x >= board._grid.end.x - 0.001
				_expect(outside and point.y >= board._opening.position.y - 0.001 and point.y <= board._opening.end.y + 0.001,
					"Stowed metal stays inside the hull and outside the playable columns")
	_expect(board._grid.end.y < board._pocket.position.y and board._pocket.end.y < board._tools.position.y, "Board, waiting pocket and tools have distinct regions")
	if state.cabins.size() == 1 and state.cabin_turn_status(0).allowed:
		var turn := board.get_node("TurnLeft") as Button
		var bounds := turn.get_global_rect()
		_expect(turn.accessibility_name == "转船舱" and bounds.size.y >= 44
			and not bounds.intersects(board._grid) and not bounds.intersects(board._goal),
			"The named cabin control clears the goal and all playable cells")
		var label := bounds.get_center() + Vector2(bounds.size.x * 0.25, 0)
		_touch(view, label, 0, true)
		_expect(board._turn_press == 0 and state.history.is_empty(), "The text end of the cabin control previews the turn")
		_touch(view, label, 0, false)
		_expect(state.history.size() == 1, "Releasing the cabin label turns the cabin once")
		_finish_clip(board)
		_button(view, board, &"Undo")
		_finish_clip(board)
	for key in ["Undo", "Hint"]:
		var button := board.get_node(key) as Button
		_expect(button.visible and button.size.x >= 44 and button.size.y >= 44 and screen.encloses(button.get_rect()) and board._edit_tools.encloses(button.get_rect()), "Undo and Hint remain visible and reachable")
	_expect(not board.get_node("Rotate").visible, "Rotation is hidden on arrival")
	if int(record.id) == 3 and view.size.x == 320:
		# The 44px touch surface can extend above its painted leather button.
		var original_unit: float = board._unit
		board.fit(screen, 0.7)
		var waiting: int = board._pocket_ids.front()
		_select(view, board, waiting)
		var local := board.get_node("Rotate") as Button
		_expect(local.visible and not local.get_rect().intersects(board.get_node("Hint").get_rect())
			and not local.get_rect().intersects(board.get_node("Undo").get_rect()), "Short screens reserve the full rotation hit area")
		board.selected = -1
		board.fit(screen, original_unit)
	for index in state.poses.size():
		if state.level.pieces[index].get("locked", false):
			continue
		if state.poses[index].x < 0:
			var page := floori(float(board._pocket_slots.find(index)) / board.POCKET_PAGE_SIZE)
			if page != board._page:
				board._turn_page(page - board._page)
				await create_timer(0.24).timeout
			_expect(board._pocket.encloses(board.piece_bounds(index)), "Waiting partner fits on its own page")
		_select(view, board, index)
		_expect(board.selected == index, "Every opening partner is independently selectable")
		var rotate := board.get_node("Rotate") as Button
		var pose: Vector3i = state.poses[index]
		var can_turn: bool = state.can_move(index, Vector3i(pose.x, pose.y, (pose.z + 1) % 4))
		var p01_exception: bool = int(record.id) == 1
		var ordinary: bool = not p01_exception and not state.level.pieces[index].get("heavy", false)
		_expect(rotate.visible == ordinary and rotate.disabled != ordinary
			and board._rotate_layout(index).get("enabled", false) == (ordinary and can_turn),
			"P%02d partner %d keeps ordinary knobs tappable and only legal turns green" % [int(record.id), index])
		if can_turn and not p01_exception and pose.x < 0:
			var hit := rotate.get_rect()
			var body: Rect2 = board.piece_bounds(index)
			_expect(hit.end.y <= body.position.y and is_equal_approx(hit.get_center().x, body.get_center().x) and not hit.intersects(board._edit_tools)
				and screen.encloses(hit) and hit.size.x >= 44 and hit.size.y >= 44, "Local turn clears the selected partner and the toolbar")
	if int(record.id) in [12, 25, 28, 30]:
		await _shot(view, "p%02d-selected" % int(record.id))
	var pilot: bool = state.gesture_enabled()
	for hint in (1 if pilot else 3):
		_button(view, board, &"Hint")
		if pilot and not board._gesture_paint.visible:
			await create_timer(0.5).timeout
		_expect(board._hint and board._hint_level == (3 if pilot else hint + 1), "Player explicitly requests a pilot gesture or legacy hint layer")
		if pilot and board._hint_message().is_empty():
			_expect(not board.get_node("Collapse").visible, "A self-explanatory gesture has no orphan Collapse control")
			await _shot(view, "p%02d-gesture" % int(record.id))
			continue
		_expect(not board._hint_message().is_empty(), "Hint has player-facing content")
		var layout: Dictionary = board._hint_note_layout()
		var visible_text := ""
		for line: Dictionary in layout.lines:
			visible_text += line.text
		_expect(visible_text == board._hint_message(), "P%02d L%d at %s complete: %s" % [int(record.id), hint + 1, view.size, board._hint_message()])
		_expect(layout.lines[-1].text not in ["。", "！", "？", "；"], "Terminal punctuation never stands alone")
		_expect(layout.pixels >= roundi(11 * board._unit * 2), "Production hints retain readable type")
		_expect(layout.lines.size() <= 2, "P%02d hint %d has at most two lines at %s" % [int(record.id), hint + 1, view.size])
		for line: Dictionary in layout.lines:
			_expect(layout.content.encloses(line.bounds), "P%02d hint %d actual ink fits its paper at %s: %s" % [int(record.id), hint + 1, view.size, line.bounds])
			_expect(not line.bounds.intersects(board._shell) and line.bounds.end.y < board._pocket.position.y
				and (board._note != board._goal or board._goal.encloses(line.bounds)),
				"Hint ink clears playable art, using the goal paper only when the small-screen gap is occupied")
		await _shot(view, "p%02d-hint%d" % [int(record.id), hint + 1])
	if int(record.id) == 1:
		var overflow: Dictionary = board._hint_note_layout("先看伙伴的形状，再观察船舱空位。".repeat(20))
		_expect(overflow.lines.size() <= 2 and not overflow.lines.is_empty(), "Unexpected long hints keep a readable two-line preview")
		_expect(overflow.lines[-1].text.ends_with("…"), "Unexpected long hints visibly signal omitted text")
		for line: Dictionary in overflow.lines:
			_expect(overflow.content.encloses(line.bounds), "Long-copy fallback never paints outside the paper")
	var first: Dictionary = record.witness[0]
	if int(record.id) == 1:
		_drag_to(view, board, 0, Vector2i(first.x, first.y))
		_expect(state.placed_count() == 1, "P01 actual drag boards first partner")
	else:
		_expect(Support.apply(state, first, board), "First witness action through board")
	_expect(not board._hint and board._hint_level == 0, "Geometry edit invalidates prior hint")
	_finish_clip(board)
	_button(view, board, &"Undo")
	_finish_clip(board)
	_expect(board._hint_step_available(), "Undo to exact initial state permits initial concrete action again")
	for step_index in record.witness.size():
		var step: Dictionary = record.witness[step_index]
		_expect(Support.apply(state, step, board), "Native board witness P%02d %s" % [int(record.id), step])
		_finish_clip(board)
		if int(record.id) == 8 and step_index == 2:
			_expect(state.placed_count() == 2 and not state.is_full(), "P08 two-of-four fixture has two waiting partners")
			await _shot(view, "p08-two-remaining")
	_expect(state.is_full() and state.persisted_clear and board._taking_off, "Only durable completion starts departure")
	var departure := board.get_node("TakeoffMotion") as AnimationPlayer
	var grand: bool = state.level.takeoff_tier == "grand"
	_expect(departure.current_animation == (&"grand" if grand else &"takeoff"), "Board and catalog agree on first-clear takeoff tier")
	if grand:
		_expect(board._takeoff_art.SKY != null, "Grand takeoff finishes the sky read before its first animation frame")
	departure.pause()
	departure.seek(0.35, true)
	await _shot(view, "p%02d-full" % int(record.id))
	var actions: Array[String] = []
	var on_next := func(): actions.append("next")
	var on_back := func(): actions.append("back")
	board.continue_requested.connect(on_next)
	board.back_requested.connect(on_back)
	var expected_action := "next" if int(record.id) < Support.cases().size() else "back"
	var terminal := 0.0
	if int(record.id) in [1, 8, 30]:
		terminal = departure.get_animation(departure.assigned_animation).length
		_button(view, board, &"Return")
	else:
		board.set_reduced_motion(true)
		_expect(departure.current_animation == (&"reduced_grand" if grand else &"reduced"), "Reduced completion has stationary mode")
		terminal = departure.get_animation(departure.assigned_animation).length
		departure.advance(1.0)
	_expect(actions == [expected_action], "Takeoff skip or reduced ending automatically emits its exact next/route action once")
	_expect(board._taking_off and board._completion_handoff and is_equal_approx(board.takeoff_time, terminal),
		"Pending handoff holds the departed or faded terminal frame instead of resetting the old hangar")
	if int(record.id) in [1, 6, 8, 12, 30]:
		await _shot(view, "p%02d-handoff" % int(record.id))
	_button(view, board, &"Return")
	board.request_back()
	board._finish_takeoff()
	_expect(actions == [expected_action], "Natural finish, skip and top Back are mutually exclusive under repeated input")
	# An exceptional/cold open of a full saved board still has an explicit exit.
	board.begin(state)
	var expected := "继续第%d关" % (int(record.id) + 1) if int(record.id) < Support.cases().size() else "返回航线"
	_expect(not board._taking_off and state.is_full() and board.get_node("Return").accessibility_name == expected,
		"Restored full boards retain the exact continue or terminal fallback")
	actions.clear()
	_button(view, board, &"Return")
	_expect(actions == [expected_action], "Restored result fallback emits exactly one matching action")
	board.continue_requested.disconnect(on_next)
	board.back_requested.disconnect(on_back)
	board.restart()
	_expect(state.persisted_clear and not state.is_full(), "Replay is editable and retains first clear")


func _verify_takeoff_back(board: Control) -> void:
	board._start_takeoff(false)
	var departure := board.get_node("TakeoffMotion") as AnimationPlayer
	var actions: Array[String] = []
	var on_next := func(): actions.append("next")
	var on_back := func(): actions.append("back")
	board.continue_requested.connect(on_next)
	board.back_requested.connect(on_back)
	board.request_back()
	board._finish_takeoff()
	board._completion_action()
	_expect(actions == ["back"] and board._taking_off and board._completion_handoff
		and is_equal_approx(board.takeoff_time, departure.get_animation(&"takeoff").length),
		"Top Back wins once during takeoff and holds the terminal frame until the host hides the board")
	board.continue_requested.disconnect(on_next)
	board.back_requested.disconnect(on_back)


func _verify_save_retry(view: SubViewport, board: Control, path: String, reduced := false) -> void:
	var record: Dictionary = Support.cases()[0]
	var state := Attempt.new(path, 1)
	board.begin(state)
	board.fit(Rect2(Vector2.ZERO, view.size), 1.0)
	board.set_active(true)
	board.set_reduced_motion(reduced)
	for step in record.witness.slice(0, -1):
		_expect(Support.apply(state, step, board), "Prepare failed-save UI")
	DirAccess.make_dir_absolute(path + ".tmp")
	_expect(Support.apply(state, record.witness[-1], board), "Final placement accepted while write fails")
	_expect(state.is_full() and not state.persisted_clear and not board._taking_off and board.get_node("RetrySave").visible, "Failed clear stays on solved board with retry and no takeoff")
	await _shot(view, "p01-save-failed")
	var receipt := state.completion_id
	var clicks: Array[String] = []
	var on_click := func(): clicks.append("click")
	board.ui_click_requested.connect(on_click)
	_button(view, board, &"RetrySave")
	_expect(clicks.size() == 1 and not board._takeoff_audio.playing and not board._taking_off
		and not state.persisted_clear, "Failed save retry has exactly one generic click and no takeoff sound")
	DirAccess.remove_absolute(path + ".tmp")
	clicks.clear()
	_button(view, board, &"RetrySave")
	if reduced:
		_expect(clicks.size() == 1 and not board._takeoff_audio.playing,
			"Reduced-motion save retry has one generic click without a takeoff sound")
	else:
		_expect(clicks.is_empty() and board._takeoff_audio.playing,
			"Successful save retry uses immediate takeoff sound alone without a generic double click")
	board.ui_click_requested.disconnect(on_click)
	_expect(state.persisted_clear and state.completion_id == receipt and board._taking_off, "Retry persists same completion and starts departure")
	var continued := [0]
	var on_continue := func(): continued[0] += 1
	board.continue_requested.connect(on_continue)
	(board.get_node("TakeoffMotion") as AnimationPlayer).advance(3.0)
	_expect(continued[0] == 1 and board._completion_handoff,
		"Successful save retry finishes takeoff and automatically continues exactly once")
	board.continue_requested.disconnect(on_continue)
	board.cancel_takeoff()
	DirAccess.remove_absolute(path)


func _verify_click_audio() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	var clicks: Array[String] = []
	board.ui_click_requested.connect(func(): clicks.append("click"))
	for reduced in [false, true]:
		board.begin(Attempt.new("", 1))
		board.fit(Rect2(Vector2.ZERO, view.size), 1.0)
		board.set_active(true)
		board.set_sound_enabled(true)
		board.set_reduced_motion(reduced)
		clicks.clear()
		var hint: Vector2 = board.get_node("Hint").get_global_rect().get_center()
		InputTest.mouse(view, hint, true)
		_expect(clicks.is_empty(), "Packing button press alone is silent")
		var outside := InputEventMouseMotion.new()
		outside.position = Vector2(2, 2)
		outside.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(outside, true)
		InputTest.mouse(view, Vector2(2, 2), false)
		_expect(clicks.is_empty(), "Packing mouse drag-out release stays silent")
		_touch(view, hint, 0, true)
		_touch(view, hint, 0, false, true)
		_expect(clicks.is_empty(), "Packing canceled touch stays silent")
		_button(view, board, &"Undo")
		_expect(clicks.is_empty(), "Packing outside release, canceled touch and disabled undo stay silent")
		_button(view, board, &"Hint")
		_expect(clicks.size() == 1, "Packing Hint clicks once, including reduced motion")
		board.show_rules()
		_expect(clicks.size() == 1, "Programmatic rules do not click")
		_button(view, board, &"Collapse")
		_expect(clicks.size() == 2, "Packing Collapse clicks once")
		_button(view, board, &"Menu")
		_expect(clicks.size() == 2, "Packing settings does not duplicate the host click")
		var at := _grab_point(board, 0)
		_touch(view, at, 0, true)
		_expect(clicks.size() == 2, "Partner press does not click before confirmation")
		_touch(view, at, 0, false, true)
		_expect(clicks.size() == 2 and board.selected == -1, "Canceled partner selection restores the prior selection silently")
		InputTest.mouse(view, at, true)
		var canceled_mouse := InputEventMouseButton.new()
		canceled_mouse.position = at
		canceled_mouse.button_index = MOUSE_BUTTON_LEFT
		canceled_mouse.canceled = true
		view.push_input(canceled_mouse, true)
		_expect(clicks.size() == 2 and board.selected == -1 and board._drag == -1,
			"Native mouse cancellation restores uncommitted partner selection without a click")
		var bounds: Rect2 = board.piece_bounds(0)
		var edge := Vector2(bounds.position.x + 0.5, at.y)
		var beyond := edge - Vector2(2.0, 0)
		_expect(board._pick_partner(edge, false) == 0 and board._pick_partner(beyond, false) != 0,
			"Selection edge fixture crosses the same partner within the click travel threshold")
		InputTest.mouse(view, edge, true)
		InputTest.mouse(view, beyond, false)
		_expect(clicks.size() == 2 and board.selected == -1,
			"A tiny mouse release outside the partner neither confirms nor clicks the preselection")
		board.selected = -1
		board._update_tools()
		_select(view, board, 0)
		_expect(clicks.size() == 3, "Confirmed partner selection clicks once")
		_select(view, board, 0)
		_expect(clicks.size() == 3, "Unchanged partner selection stays silent")
		_button(view, board, &"Rotate")
		_expect(clicks.size() == 3 and not board._sfx.playing,
			"P01 hidden rotation stays silent and does not create an undo record")
		_drag_to(view, board, 0, Vector2i(0, 0))
		_expect(clicks.size() == 3 and board._sfx.playing and board._sfx.stream == board.SETTLE,
			"Packing placement uses cloth alone, including reduced motion")
		_button(view, board, &"Undo")
		_expect(clicks.size() == 4, "Packing real undo clicks once")
		board.set_sound_enabled(false)
		_button(view, board, &"Hint")
		_expect(clicks.size() == 4 and not board._sfx.playing, "Packing local sound off suppresses requests and stops action audio")
		board.set_sound_enabled(true)
		board.set_active(false)
		_button(view, board, &"Hint")
		board.request_back()
		board.restart()
		board.set_active(true)
		_expect(clicks.size() == 4, "Packing obscured actions, programmatic restart and resume stay silent")
		_button(view, board, &"Back")
		_expect(clicks.size() == 5, "Packing button return clicks once")
		board.request_back()
		_expect(clicks.size() == 6, "Packing soft return clicks once")
		board.begin(Attempt.new("", 2))
		board.fit(Rect2(Vector2.ZERO, view.size), 1.0)
		board.set_active(true)
		board.set_sound_enabled(true)
		board.set_reduced_motion(reduced)
		var rotating: int = 2
		_select(view, board, rotating)
		var orientation: int = board.attempt.poses[rotating].z
		clicks.clear()
		_button(view, board, &"Rotate")
		_expect(clicks.is_empty() and board._sfx.playing and board._sfx.stream == board.SETTLE
			and board.attempt.poses[rotating].z == (orientation + 1) % 4 and board.attempt.history.size() == 1,
			"P02 legal rotation uses only SETTLE, turns once and records one move in normal and reduced motion")
		board._sfx.stop()
	board.begin(Support.legacy(39))
	board.fit(Rect2(Vector2.ZERO, view.size), 1.0)
	board.set_active(true)
	clicks.clear()
	var turn: Vector2 = board.get_node("TurnLeft").get_global_rect().get_center()
	_touch(view, turn, 0, true)
	_finger_move(view, turn, turn + Vector2(0, 70))
	_touch(view, turn, 0, false)
	_expect(clicks.is_empty(), "Canceled cabin preview is silent")
	_button(view, board, &"TurnLeft")
	_expect(clicks.size() == 1, "Confirmed cabin turn clicks once")
	_button(view, board, &"LockLeft")
	_button(view, board, &"TurnLeft")
	_expect(clicks.size() == 2, "Lock clicks once and locked turn is silent")
	board.begin(Support.legacy(12))
	board.fit(Rect2(Vector2.ZERO, view.size), 1.0)
	clicks.clear()
	_swipe(view, board._page_area.get_center(), 72.0)
	_swipe(view, board._page_area.get_center(), -72.0)
	_expect(clicks.size() == 1, "Only a valid unified paging swipe clicks")
	await _verify_save_retry(view, board, "/tmp/packing-audio-retry-%d.cfg" % OS.get_process_id())
	await _verify_save_retry(view, board, "/tmp/packing-audio-retry-reduced-%d.cfg" % OS.get_process_id(), true)
	board._start_takeoff(false)
	clicks.clear()
	board.get_node("TakeoffMotion").animation_finished.emit(&"takeoff")
	_expect(clicks.is_empty() and board._taking_off and board._completion_handoff,
		"Automatic packing departure handoff is silent and holds its terminal frame")
	_button(view, board, &"Return")
	_expect(clicks.is_empty(), "A duplicate skip during automatic handoff stays silent")
	board.begin(board.attempt)
	_button(view, board, &"Return")
	_expect(clicks.size() == 1, "Packing restored-result continue fallback clicks once")
	_expect(await AudioTest.free_and_wait(view), "Mixer releases packing click and takeoff audio")
