extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]
var destination := "/tmp/signal-stage1"
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)


func _run() -> void:
	if not OS.get_cmdline_user_args().is_empty():
		destination = OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(destination)
	for dimensions in SIZES:
		for number in [1, 2, 6]:
			await _capture(dimensions, number)
	for failure in failures:
		print("FAIL: ", failure)
	print("PASS: Signal S01/S02/S06 three-size captures, real hint touch routing, edge-assisted drop/undo and truthful feedback" if failures.is_empty() else "FAIL: signal capture")
	quit(int(not failures.is_empty()))


func _capture(dimensions: Vector2i, number: int) -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	if not board.has_method("begin"):
		check(false, "Signal board script loads")
		view.queue_free()
		return
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = dimensions
	board.set_sound_enabled(false)
	var path := destination.path_join("save-%d-%d" % [OS.get_process_id(), dimensions.x])
	var a = Attempt.open(path, number)
	board.begin(a)
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - (34 if dimensions.x == 320 else 0)))
	board.set_active(true)
	board.set_reduced_motion(true)
	var prefix := "%d-S%02d" % [dimensions.x, number]
	check(board.footer.end.y * board._unit <= dimensions.y - (34 if dimensions.x == 320 else 0), prefix + " footer clears safe area")
	for key in ["Back", "Settings", "Undo", "Hint", "Read"]:
		check(board._targets[key].visible and board._targets[key].size.y >= 44, prefix + " target " + key)
	if number == 6:
		check(board._onboarding.eligible and not board._gesture_paint.visible and not a.assisted, "S06 uses its own empty-paper coach")
		check(board.tray_slots.has("B") and board.tray_slots.has("C"), prefix + " opening anchors are visible together")
	elif number == 1:
		check(board._onboarding.eligible and not a.assisted and a.gesture.total_used == 0, prefix + " S01 coaching follows actual initial state")
	await _shot(view, prefix + "-entry")
	board._onboarding.retire(board)
	await _shot(view, prefix + "-normal")
	var paper_before: Rect2 = board.paper
	var before: Dictionary = a.state.duplicate(true)
	var step := {}
	for play in 2:
		_tap(view, board._targets.Hint.get_global_rect().get_center())
		if not board._gesture_page_pause.is_stopped():
			await board._gesture_page_pause.timeout
		await _shot(view, prefix + ("-gesture" if play == 0 else "-replay"))
		if play == 0:
			step = board._hint_step.duplicate(true)
		check(board._gesture_paint.visible and not step.is_empty() and board._hint_step == step,
			prefix + " real lamp displays the same gesture on replay")
		check(board.paper == paper_before and a.state == before and a.assisted and a.gesture.total_used == 1,
			prefix + " replay preserves the board and spends no extra quota")
		_tap(view, board._layer.get_global_transform() * (board.paper.position + Vector2(8, 8)))
		check(not board._gesture_paint.visible, prefix + " real touch interrupts the gesture")
	var action: Dictionary = a._native_action(a.level.hintActions[0])
	if action.type == "place":
		var source: Vector2 = board.tray_slots[action.id].get_center()
		var target: Vector2 = board._origin() + Vector2(action.x + 1, action.y + 1.5) * board._cell()
		board._press_pointer(source, 0)
		board._move_pointer(source - Vector2(0, 16))
		board._move_pointer(target)
		board._release_pointer(target)
		check(a.state.poses.has(action.id) and a.state.poses[action.id].x == action.x and a.state.poses[action.id].y == action.y, prefix + " real drag submits visible opening card")
		await _shot(view, prefix + "-first-placement")
		check(Attempt.open(path, number).state.poses == a.state.poses, prefix + " opening drag survives reopen")
	await _feedback_checks(view, board, dimensions, prefix)
	view.queue_free()
	await process_frame


func _shot(view: SubViewport, label: String) -> void:
	# Render the local caches before their second process-frame callback sleeps them.
	for frame in 2:
		await process_frame
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null and image.save_png(destination.path_join(label + ".png")) == OK, label + " screenshot")
	if image != null:
		var paper_visible := false
		for x in [.2, .5, .8]:
			var color := image.get_pixel(int(view.size.x * x), int(view.size.y * .36))
			paper_visible = paper_visible or (color.r > .6 and color.r > color.b)
		check(paper_visible, label + " includes the warm paper, not just the background and hand")


func _tap(view: Viewport, point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = point
		event.index = 0
		event.pressed = pressed
		view.push_input(event, true)


func _feedback_checks(view: SubViewport, board: Control, dimensions: Vector2i, prefix: String) -> void:
	var a = Attempt.open("", 1)
	board.begin(a)
	board.fit(Rect2(0, 0, dimensions.x, dimensions.y - (34 if dimensions.x == 320 else 0)))
	board.set_active(true)
	board.set_reduced_motion(true)
	board._dismiss_hint()
	# Pan-only edge assistance keeps the held card and the complete undo history.
	var initial: Dictionary = a.state.poses.duplicate(true)
	var source: Vector2 = board.tray_slots.E.get_center()
	var pane: Rect2 = board._paper_window.get_rect()
	var edge := Vector2(pane.get_center().x, pane.end.y - 3)
	board._press_pointer(source, 0)
	board._move_pointer(source - Vector2(0, 16))
	board._move_pointer(edge)
	var camera: Vector2 = board._camera
	for tick in 20:
		board._advance_edge_pan(0.05)
	check(board._camera.y > camera.y and board._gesture == &"drag" and board._grab_id == "E", prefix + " edge hold pans without losing held card")
	check(a.state.poses == initial and a.history.is_empty(), prefix + " edge hold never places or counts a move")
	await _shot(view, prefix + "-edge-drag")
	var target: Vector2 = board._origin() + Vector2(1, 13.5) * board._cell()
	board._move_pointer(target)
	board._flush_refresh()
	check(board._drop_valid, prefix + " revealed connection has legal preview")
	board._release_pointer(target)
	check(a.state.poses.get("E") == {"x": 0, "y": 12, "r": 0} and a.history.size() == 1, prefix + " same drag places exactly once")
	check(a.undo() and a.state.poses == initial, prefix + " edge-assisted drop undoes in one action")
	board.begin(a)
	board._dismiss_hint()
	# S01 fifth-to-sixth card: keep the actual F-to-E two-symbol landing under
	# a clipped lower paper edge, then release without any corrective movement.
	var anchored = Attempt.open("", 1)
	anchored.act({"type": "place", "id": "E", "x": 0, "y": 12})
	board.begin(anchored)
	board._dismiss_hint()
	pane = board._paper_window.get_rect()
	var landing := Vector2(0, 15)
	board._camera.y += (board._origin().y + 16.5 * board._cell() - (pane.end.y - 5)) / board._cell()
	board._refresh()
	source = board.tray_slots.F.get_center()
	target = board._origin() + Vector2(1, 16.5) * board._cell()
	board._press_pointer(source, 0)
	board._move_pointer(source - Vector2(0, 16))
	board._move_pointer(target)
	board._flush_refresh()
	check(board._anchored_drop and not board._drop_valid, prefix + " visible F seam anchors clipped landing")
	for tick in 25:
		board._advance_edge_pan(0.05)
	check(board._drop_valid and board._drop_cell == Vector2i(landing), prefix + " reveal preserves the player's original F landing")
	await _shot(view, prefix + "-edge-anchored")
	board._release_pointer(target)
	check(anchored.state.poses.get("F") == {"x": 0, "y": 15, "r": 0} and anchored.history.size() == 2, prefix + " unmoved release joins fifth and sixth cards exactly once")
	check(anchored.inspect().bad.is_empty() and anchored.inspect().connected, prefix + " revealed F actually connects both symbols")
	check(anchored.undo() and not anchored.state.poses.has("F") and anchored.state.poses.has("E"), prefix + " anchored drop undo retains the fifth card")
	# Replay remains tied to geometry, independent of the camera.
	var guided = Attempt.open(destination.path_join(prefix + "-feedback-%d" % OS.get_process_id()), 1)
	board.begin(guided)
	board._dismiss_hint()
	_tap(view, board._targets.Hint.get_global_rect().get_center())
	await _shot(view, prefix + "-hint-before-move")
	var step: Dictionary = board._hint_step.duplicate(true)
	check(step.get("type") == "place", prefix + " S01 authorizes a placement")
	guided.act({"type": "pan", "dx": 1, "dy": 0})
	board._recheck_hint()
	check(board._hint_step == step and not step.is_empty(), prefix + " panning keeps guidance")
	if step.get("type") == "place":
		check(guided._apply_gesture_action(step), prefix + " player follows the gesture")
		board._update_after_move(step.id)
		board._refresh()
		check(board._hint_step.is_empty() and not board._gesture_paint.visible, prefix + " move retires the old gesture")
		await _shot(view, prefix + "-hint-done")
		board._undo()
		_tap(view, board._targets.Hint.get_global_rect().get_center())
		check(board._hint_step == step and guided.gesture.total_used == 1, prefix + " undo permits a free replay")
		check(guided.act({"type": "rotate", "id": "A"}), prefix + " player changes a different card")
		board._update_after_move("A", false)
		check(not board._gesture_paint.visible and guided.gesture.total_used == 1,
			prefix + " a different move stops playback without revoking the existing grant")
	# Adjacent one-cell and three-cell errors remain distinct from symbol mismatch.
	for mode in ["one", "three", "symbols"]:
		var fault = Attempt.open("", 1)
		fault.state.poses.clear()
		fault.act({"type": "place", "id": "E", "x": 0, "y": 0})
		if mode == "symbols":
			fault.act({"type": "rotate", "id": "F"})
		fault.act({"type": "place", "id": "F", "x": 2 if mode != "symbols" else 0, "y": 2 if mode == "one" else (0 if mode == "three" else 3)})
		board.begin(fault)
		board._camera = Vector2(-2, -3)
		board._update_after_move("F")
		var expected := "有格图案不同，两对都要吻合" if mode == "symbols" else ("只贴了 1 格，需对齐两格" if mode == "one" else "贴了 3 格太多，只能恰好贴 2 格")
		check(board._onboarding.cause.get("copy", "") == expected, prefix + " truthful local " + mode)
		if mode == "symbols":
			check(not board._onboarding.cause.get("crosses", []).is_empty(), prefix + " mismatch uses precise crosses")
		else:
			check(board._onboarding.cause.get("brackets", []).size() == 1, prefix + " contact count uses one bracket")
		for id in ["A", "B", "C", "D", "G"]:
			fault.act({"type": "place", "id": id, "x": 20 + fault.state.poses.size() * 4, "y": 20})
		var result: Dictionary = fault.feedback(fault.inspect())
		check(result.kind == ("symbols" if mode == "symbols" else "length") and not result.message.is_empty(),
			prefix + " read preserves the same real reason category in " + mode)
		board._refresh()
		await _shot(view, prefix + "-feedback-" + mode)
		board.set_reduced_motion(false)
		board._read()
		board._fx.pause()
		board.read_time = 0.45
		await _shot(view, prefix + "-read-" + mode)
		board._settle_motion()
		board.set_reduced_motion(true)
