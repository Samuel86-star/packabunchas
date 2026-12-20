extends "res://tests/packing_menu_test.gd"
## Long-term touch ownership and last-move recovery regression.

const Board := preload("res://scenes/packing/packing_board.tscn")
const InputTest := preload("res://tests/home_interaction_test.gd")

var view: SubViewport
var board: Control
var fixture_root := "/tmp/packing-touch-recovery-%d" % OS.get_process_id()
var serial := 0
var boot_save := ""


func _send(kind: String, at: Vector2, id: int, target_view: Viewport = null) -> void:
	var event: InputEvent
	if kind == "drag":
		event = InputEventScreenDrag.new()
	else:
		event = InputEventScreenTouch.new()
		event.pressed = kind == "press"
		event.canceled = kind == "cancel"
	event.index = id
	event.position = at
	(target_view if target_view != null else view).push_input(event, true)


func _grab(index: int) -> Vector2:
	var bounds := board.piece_bounds(index) as Rect2
	var shape: Array = board.attempt.shape(index, board.attempt.poses[index].z)
	var cell: float = bounds.size.x / board._piece_extent(index).x
	return bounds.position + (Vector2(shape.front()) + Vector2.ONE * 0.5) * cell


func _target(index: int, cell: Vector2i) -> Vector2:
	var shape: Array = board.attempt.shape(index, board.attempt.poses[index].z)
	return board.cell_center(cell) + Vector2(shape.front()) * board._cell()


func _open(id: int, reduced := false, save := "") -> void:
	serial += 1
	var path := fixture_root.path_join("%d-%d.cfg" % [serial, id]) if save.is_empty() else save
	board.begin(Attempt.new(path, id))
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), 1.0)
	board.set_active(true)
	board.set_reduced_motion(reduced)


func _mouse_drag(index: int, cell: Vector2i) -> void:
	InputTest.mouse(view, _grab(index), true)
	var motion := InputEventMouseMotion.new()
	motion.position = _target(index, cell)
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	InputTest.mouse(view, motion.position, false)


func _focus_matrix(reduced: bool) -> void:
	for kind in ["drag", "cancel", "release"]:
		_open(1, reduced)
		var at := _grab(0)
		_send("press", at, 0)
		_send("drag", at + Vector2.UP * 24, 0)
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		_send("press", at, 1)
		var target := _target(0, Vector2i.ZERO)
		_send("drag", target, 1)
		var cursor: Vector2 = board._cursor
		_expect(board._drag == 0 and board._moving, "Recovered touch owns a live drag")
		_send(kind, at + Vector2.DOWN * 40 if kind == "drag" else at, 0)
		_expect(board._cursor.is_equal_approx(cursor), "Stale %s cannot move the current cursor" % kind)
		_expect(board._drag == 0 and board._moving and board.attempt.history.is_empty(),
			"Stale %s cannot cancel or submit the current drag" % kind)
		_send("release", target, 1)
		_expect(board.attempt.history.size() == 1, "Current touch releases exactly once")
		_send("release", target, 1)
		_expect(board.attempt.history.size() == 1, "Duplicate release cannot record another move")

	_open(1, reduced)
	var at := _grab(0)
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 20, 0)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_send("press", at, 1)
	_send("drag", _target(0, Vector2i.ZERO), 1)
	_send("cancel", at, 1)
	_expect(board._drag < 0 and board.attempt.history.is_empty(), "Current touch cancel restores without committing")


func _input_matrix() -> void:
	_open(1)
	_mouse_drag(0, Vector2i.ZERO)
	_expect(board.attempt.history.size() == 1, "A normal single-touch drop commits")

	_open(1)
	var at := _grab(0)
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 20, 0)
	_send("cancel", at, 0)
	_expect(board._drag < 0 and board.attempt.history.is_empty(), "A normal touch cancel restores")

	_open(1)
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 20, 0)
	_send("press", _grab(1), 1)
	_expect(board._drag < 0 and board.attempt.history.is_empty(), "Multi-touch conflict cancels the original operation")
	_send("release", _grab(1), 1)
	_send("release", at, 0)
	_mouse_drag(0, Vector2i.ZERO)
	_expect(board.attempt.history.size() == 1, "A fresh operation works after multi-touch cancellation")

	_open(1)
	_send("press", at, 0)
	_send("drag", _target(0, Vector2i.ZERO), 0)
	_send("release", _target(0, Vector2i.ZERO), 0)
	_send("press", _grab(1), 0)
	_send("drag", _target(1, Vector2i(2, 0)), 0)
	_send("release", _target(1, Vector2i(2, 0)), 0)
	_expect(board.attempt.history.size() == 2, "A released touch ID can be reused")

	_open(1)
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 20, 0)
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_send("press", at, 1)
	_send("drag", _target(0, Vector2i.ZERO), 1)
	_send("release", _target(0, Vector2i.ZERO), 1)
	_expect(board.attempt.history.size() == 1, "Pause and resume accepts a new owner")

	_open(1)
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 20, 0)
	board.set_active(false)
	board.set_active(true)
	_send("press", at, 1)
	_send("drag", _target(0, Vector2i.ZERO), 1)
	_send("release", _target(0, Vector2i.ZERO), 1)
	_expect(board.attempt.history.size() == 1, "Menu deactivation accepts a new owner")

	_open(1)
	InputTest.mouse(view, at, true)
	var canceled := InputEventMouseButton.new()
	canceled.position = at
	canceled.button_index = MOUSE_BUTTON_LEFT
	canceled.pressed = false
	canceled.canceled = true
	view.push_input(canceled, true)
	_expect(board._drag < 0 and board.attempt.history.is_empty(), "Mouse cancellation keeps its original semantics")

	_open(3)
	var turn: Vector2 = board.get_node("TurnLeft").get_global_rect().get_center()
	_send("press", turn, 0)
	_send("release", turn, 0)
	_expect(board.attempt.history.size() == 1 and board.attempt._cabin_turns == [1], "P03 cabin control retains touch release")

	_open(9)
	var paper := board._page_area as Rect2
	var start := paper.get_center()
	_send("press", start, 0)
	_send("drag", start - Vector2(52, 0), 0)
	_send("release", start - Vector2(52, 0), 0)
	_expect(board._page == 1, "Pocket paging retains touch release")


func _bytes(path: String) -> PackedByteArray:
	return FileAccess.get_file_as_bytes(path) if FileAccess.file_exists(path) else PackedByteArray()


func _blocked_drop(index := 0) -> void:
	var destination := board.cell_center(Vector2i(board.attempt.level.width - 1, board.attempt.level.height - 1)) as Vector2
	_send("press", _grab(index), 0)
	for i in 4:
		_send("drag", destination + Vector2.LEFT * i, 0)
		board._drop_preview()
	_send("release", destination, 0)
	_send("release", destination, 0)


func _dock_cues() -> void:
	var shown := []
	var watch := func():
		_expect(board._dock_cue_left == 2.5, "The first painted frame owns all 2.5 seconds")
		shown.append(board.attempt.level.id)
	board.dock_cue_shown.connect(watch)
	var back := board.get_node("Back") as Button
	var menu := board.get_node("Menu") as Button
	_open(1)
	board.set_direct_dock(true, false, false)
	_expect(back.accessibility_name == "回暖光船坞" and back.size == Vector2(44, 44), "Direct arrival uses the original 44px exit")
	for i in 3:
		_blocked_drop()
	board._advance_dock_cue(20.0)
	_expect(board._dock_rejections == 0 and board._dock_cue_wait < 0, "P01 only changes the key")
	_open(5)
	board.set_direct_dock(true, false, false)
	for index in [0, 1]:
		_tap(view, _grab(index))
	_blocked_drop(1)
	_tap(view, board.get_node("Undo").get_rect().get_center())
	_expect(board._dock_rejections == 0, "Rails, sealed partners and a disabled key do not count")

	_open(2)
	board.set_direct_dock(true, false, false)
	var ledger: Dictionary = board.attempt.gesture.duplicate(true)
	var saved := _bytes(board.attempt._path)
	_send("press", _grab(0), 0)
	_send("drag", board.cell_center(Vector2i(3, 2)), 0)
	_send("cancel", board.cell_center(Vector2i(3, 2)), 0)
	_blocked_drop()
	_expect(board._dock_rejections == 1, "A cancel, repeated previews and duplicate releases leave one genuine rejection")
	_mouse_drag(2, Vector2i(0, 1))
	_expect(board._dock_rejections == 0 and not board._rotate_enabled, "A legal move clears the streak and exposes a gray knob")
	var knob := board.get_node("Rotate") as Button
	for i in 3:
		_tap(view, knob.get_rect().get_center())
	_expect(board._dock_rejections == 3 and board._dock_cue_wait == 8.0, "Gray releases arm the idle timer")
	_tap(view, board.get_node("Undo").get_rect().get_center())
	board._advance_dock_cue(9.0)
	_expect(board._dock_cue_wait < 0.0 and board._dock_rejections == 0 and board.attempt.history.is_empty(),
		"Undo restores the board and disarms the cue")
	_mouse_drag(2, Vector2i(0, 1))
	_tap(view, knob.get_rect().get_center())
	_blocked_drop()
	board._advance_dock_cue(9.0)
	_expect(board._dock_rejections == 2 and board._dock_cue_wait < 0.0, "Two mixed rejections cannot arm a cue")
	_blocked_drop()
	board._advance_dock_cue(7.99)
	_expect(board._dock_cue_wait > 0.0 and shown.is_empty(), "An eight-second idle window is required")
	_blocked_drop()
	_expect(board._dock_cue_wait == 8.0, "Fourth rejection starts a fresh eight seconds")
	board._advance_dock_cue(7.5)
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	board._advance_dock_cue(30.0)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect(board._dock_cue_wait == 8.0 and shown.is_empty(), "Suspension interrupts idle time")
	board._advance_dock_cue(8.0)
	_expect(shown.is_empty() and board._dock_cue_wait == 0.0, "Due but undrawn text does not consume the allowance")
	board.set_active(false)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(shown.is_empty(), "A menu covering the first draw cannot spend the cue")
	board.set_active(true)
	board._advance_dock_cue(8.0)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(shown == [2] and board._dock_cue_left > 0.0, "Only the first visible fallback uses the allowance")
	_expect(_bytes(board.attempt._path) == saved and board.attempt.gesture == ledger, "Dock cues leave saves and hints untouched")
	var pick := _grab(0)
	_send("press", pick, 0)
	_expect(board._dock_cue_left == 0.0 and board._drag == 0, "The same press dismisses the cue and picks up the partner")
	_send("cancel", pick, 0)
	_open(4)
	board.set_direct_dock(true, true, true)
	board._advance_dock_cue(10.0)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(shown == [2] and board._dock_rejections == 0, "A continuation cannot repeat the earlier fallback")

	_open(4, view.size.x == 320)
	board.set_direct_dock(true, true, false)
	var capsule := Rect2(view.size.x - 93, 24 if view.size.x == 320 else 60, 86, 32)
	board.set_native_capsule(capsule)
	var top := capsule.end.y + 8.0
	board.fit(Rect2(0, top, view.size.x, view.size.y - top), 1.0)
	var bubble := board._dock_cue_rect() as Rect2
	_expect(bubble.size.y == (40.0 if view.size.x == 320 else 28.0)
		and not bubble.intersects(menu.get_rect()) and not bubble.intersects(capsule) and not bubble.intersects(board._goal),
		"Dock bubble adapts to width and clears Settings, capsule and goal")
	board.set_native_capsule(Rect2())
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), 1.0)
	_tap(view, board.get_node("Hint").get_rect().get_center())
	board._advance_dock_cue(1.0)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(board._gesture_paint.visible and shown == [2] and not board._dock_cue_spent,
		"Hand guidance keeps priority over an unspent regular cue")
	_tap(view, Vector2(2, view.size.y - 2))
	_expect(not board._gesture_paint.visible and board.is_processing(), "After the hand closes the cue clock can resume")
	board._advance_dock_cue(0.79)
	_expect(board._dock_cue_wait > 0.0, "The regular cue waits for 0.8 seconds")
	_send("press", _grab(2), 0)
	board._advance_dock_cue(5.0)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(shown == [2], "The cue never covers a held piece")
	_send("cancel", _grab(2), 0)
	for i in 3:
		_blocked_drop(2)
	_expect(board._dock_rejections == 3 and board._dock_cue_wait == 0.8, "P04 keeps one regular cue when both conditions qualify")
	board._advance_dock_cue(0.81)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(shown == [2, 4] and board._dock_cue_left > 0.0, "Regular cue starts at the first drawn frame")
	board._advance_dock_cue(maxf(0.0, board._dock_cue_left - 0.01))
	_expect(board._dock_cue_left > 0.0, "The cue lasts 2.5 seconds including fade")
	board._advance_dock_cue(0.02)
	for i in 3:
		_blocked_drop(2)
	board._advance_dock_cue(9.0)
	await process_frame
	RenderingServer.force_draw(false)
	_expect(board._dock_cue_left == 0.0 and shown == [2, 4], "A faded cue cannot be rearmed")
	_open(4)
	_expect(not board._direct_dock and back.accessibility_name == "返回航线", "Map entry restores the original key")
	board.dock_cue_shown.disconnect(watch)


func _frame(key: String) -> void:
	await process_frame
	print(view.size.x, " ", key, " drag=", board._drag, " moving=", board._moving,
		" cursor=", board._cursor, " history=", board.attempt.history.size(), " full=", board.attempt.is_full(),
		" saved=", board.attempt.persisted_clear, " takeoff=", board._taking_off,
		" touches=", board._touches, " owner=", board.get("_touch_owner"))
	if not _capture.is_empty() and DisplayServer.get_name() != "headless":
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var directory := _capture.path_join(key.get_base_dir())
		DirAccess.make_dir_recursive_absolute(directory)
		view.get_texture().get_image().save_png(directory.path_join("%s-%d.png" % [key.get_file(), view.size.x]))


func _boot_control_conflict(key: String, first: int) -> void:
	var label := "%d-%s-release-%d-first" % [view.size.x, key, first]
	var path := fixture_root.path_join(label + ".cfg")
	_expect(Attempt.new(path, 1)._save(), label + " seeds an independent P01 save")
	var saved := _bytes(path)
	var boot := await _start(view, path, path + ".prefs")
	await _enter_route(view, boot)
	_enter_level(view, boot.get_node("PackingRoute"), 1)
	board = boot.get_node("PackingBoard")
	await process_frame
	var attempt: Attempt = board.attempt
	var button := board.get_node(NodePath(key)) as Button
	var moves := 1 if key == "Undo" else 0
	if key == "Undo":
		_send("press", _grab(0), 0)
		_send("drag", _target(0, Vector2i.ZERO), 0)
		_send("release", _target(0, Vector2i.ZERO), 0)
		await create_timer(0.18).timeout
	else:
		var step := attempt.gesture_preflight()
		_expect(attempt.gesture_status().state == "free" and step.ok and board._gesture_can_present(step.action),
			label + " has a chargeable, presentable step")
	_expect(attempt.level.id == 1 and attempt.history.size() == moves and button.is_visible_in_tree()
		and not button.disabled and not saved.is_empty() and _bytes(path) == saved, label + " starts ready")
	var points := [button.get_global_rect().get_center(), _grab(1)]
	_send("press", points[0], 0)
	await process_frame
	_expect(button.is_pressed(), label + " first finger holds the control")
	_send("press", points[1], 1)
	await process_frame
	_expect(not button.is_pressed(), label + " second finger disarms the control")
	for id in [first, 1 - first, first, 1 - first]:
		_send("release", points[id], id)
		await process_frame
		var released := label + " release %d" % id
		_expect(attempt.history.size() == moves and attempt.placed_count() == moves,
			released + " expected %d moves, got %d" % [moves, attempt.history.size()])
		_expect(attempt.gesture.total_used == 0 and not board._gesture_paint.visible
			and attempt.assistance == Attempt.HELP_INDEPENDENT and not attempt.ever_assisted,
			released + " unexpected hints=%d assistance=%d" % [attempt.gesture.total_used, attempt.assistance])
		_expect(_bytes(path) == saved, released + " changed the original save")
	var cold := Attempt.new(path, 1)
	_expect(cold.save_ok and cold.gesture.total_used == 0 and not cold.ever_assisted,
		label + " reload hints=%d ever_assisted=%s" % [cold.gesture.total_used, cold.ever_assisted])
	_send("press", points[0], 0)
	_send("release", points[0], 0)
	await process_frame
	if key == "Undo":
		_expect(attempt.history.is_empty() and attempt.placed_count() == 0, label + " fresh Undo works")
	else:
		cold = Attempt.new(path, 1)
		_expect(board._gesture_paint.visible and attempt.gesture.total_used == 1
			and attempt.assistance == Attempt.HELP_ASSISTED and cold.gesture.total_used == 1
			and cold.ever_assisted, label + " fresh Hint demonstrates and charges exactly once")
	boot.queue_free()
	await create_timer(0.15).timeout


func _last_step(reduced: bool) -> void:
	boot_save = fixture_root.path_join("last-%d-%s.cfg" % [view.size.x, reduced])
	var boot := await _start(view, boot_save, fixture_root.path_join("preferences-%d-%s.cfg" % [view.size.x, reduced]))
	_expect(boot.phase_name() == "home", "Last-step fixture reaches Home")
	if boot.phase_name() != "home":
		return
	await _enter_route(view, boot)
	_enter_level(view, boot.get_node("PackingRoute"), 1)
	board = boot.get_node("PackingBoard")
	board.set_sound_enabled(false)
	board.set_reduced_motion(reduced)
	await process_frame
	var at := Vector2.ZERO
	for index in 2:
		at = board.piece_bounds(index).get_center()
		var target: Vector2 = (board.cell_center(Vector2i(index * 2, 0)) + board.cell_center(Vector2i(index * 2 + 1, 1))) * 0.5
		_send("press", at, 0)
		_send("drag", target, 0)
		_send("release", target, 0)
		await create_timer(0.18).timeout
	at = board.piece_bounds(2).get_center()
	var final_target: Vector2 = (board.cell_center(Vector2i(0, 2)) + board.cell_center(Vector2i(3, 2))) * 0.5
	_send("press", at, 0)
	_send("drag", at + Vector2.UP * 30, 0)
	view.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	await _frame("last/01-suspended")
	view.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_send("press", at, 1)
	_send("drag", final_target, 1)
	await _frame("last/02-new-preview")
	_expect(board._drag == 2 and board._moving and board.attempt.history.size() == 2 and not board.attempt.persisted_clear,
		"Last-step valid precondition")
	var saved := _bytes(boot_save)
	_send("drag", at + Vector2.DOWN * 40, 0)
	_expect(board._cursor.is_equal_approx(final_target), "Stale move keeps the final preview")
	_send("cancel", at, 0)
	_expect(board._drag == 2 and board._moving and board.attempt.history.size() == 2 and not board.attempt.persisted_clear,
		"Stale cancel cannot end the current last drag")
	_send("release", at, 0)
	await _frame("last/03-late-release")
	_expect(board._drag == 2 and board._moving and board.attempt.placed_count() == 2 and board.attempt.history.size() == 2
		and not board.attempt.persisted_clear and not board._taking_off and _bytes(boot_save) == saved,
		"Stale release cannot complete, save or start takeoff")
	var completions: Array = []
	board.progress_changed.connect(func(): completions.append(1))
	_send("release", final_target, 1)
	await _frame("last/04-actual-release")
	_expect(board.attempt.placed_count() == 3 and board.attempt.history.size() == 3 and board.attempt.persisted_clear
		and board._taking_off and completions.size() == 1, "Current release completes and saves exactly once")
	var receipt: String = board.attempt.completion_id
	_send("release", final_target, 1)
	_expect(board.attempt.history.size() == 3 and board.attempt.completion_id == receipt and completions.size() == 1,
		"Repeated current release cannot duplicate completion")
	boot.queue_free()
	await create_timer(0.15).timeout


func _cancel_last_step() -> void:
	_open(1, false, fixture_root.path_join("cancel-last-%d.cfg" % view.size.x))
	for step in Support.cases()[0].witness.slice(0, 2):
		_expect(Support.apply(board.attempt, step, board), "Cancel-last fixture accepts the first two placements")
	var at := _grab(2)
	_send("press", at, 0)
	_send("drag", _target(2, Vector2i(0, 2)), 0)
	_send("cancel", at, 0)
	_expect(board.attempt.placed_count() == 2 and board.attempt.history.size() == 2
		and not board.attempt.persisted_clear and not board._taking_off,
		"Current cancel at the last step cannot complete or save")


func _run() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			_capture = arg.trim_prefix("--capture=")
	DirAccess.make_dir_recursive_absolute(fixture_root)
	if not _capture.is_empty():
		DirAccess.make_dir_recursive_absolute(_capture)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not _capture.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		board = Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		_input_matrix()
		_focus_matrix(false)
		_focus_matrix(true)
		_cancel_last_step()
		await _dock_cues()
		view.queue_free()
		await process_frame
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not _capture.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		for key in ["Hint", "Undo"]:
			for first in [0, 1]:
				await _boot_control_conflict(key, first)
		await _last_step(false)
		await _last_step(true)
		view.queue_free()
		await process_frame
	for name in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(name))
	DirAccess.remove_absolute(fixture_root)
	for failure in _failures:
		print("FAIL: ", failure)
	print("Packing touch recovery: ", _failures.size(), " failures")
	quit(0 if _failures.is_empty() else 1)
