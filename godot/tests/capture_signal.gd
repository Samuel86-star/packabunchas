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
		check(not board._tutorial_target() and not a.assisted, "S06 does not inherit first-level teaching")
		check(board.tray_slots.has("B") and board.tray_slots.has("C"), prefix + " opening anchors are visible together")
	elif number == 1:
		check(board._tutorial_target() and a.assisted, prefix + " S01 teaching follows actual initial state")
	await _shot(view, prefix + "-entry")
	board._dismiss_hint()
	await _shot(view, prefix + "-normal")
	var paper_before: Rect2 = board.paper
	for tier in 3:
		_tap(view, board._targets.Hint if tier == 0 else board._targets.NextHint)
		check(board.paper == paper_before, prefix + " hint keeps paper fixed")
		check(board._targets.CloseHint.size == Vector2(52, 52), prefix + " close target is 52px")
		check(board._targets.NextHint.get_rect().end.x + 16 <= board._targets.CloseHint.position.x, prefix + " hint targets have 16px gap")
		check(board._hint_level == tier + 1, prefix + " hint tier " + str(tier + 1))
		await _shot(view, prefix + "-hint-%d" % (tier + 1))
	_tap(view, board._targets.CloseHint)
	check(board._hint_level == 0 and board.paper == paper_before, prefix + " real close target")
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
	await process_frame
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	check(image != null and image.save_png(destination.path_join(label + ".png")) == OK, label + " screenshot")


func _tap(view: Viewport, target: Button) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = target.get_global_rect().get_center()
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
	check(board._anchored_drop and not board._drop_valid, prefix + " visible F seam anchors clipped landing")
	for tick in 25:
		board._advance_edge_pan(0.05)
	check(board._drop_valid and board._drop_cell == Vector2i(landing), prefix + " reveal preserves the player's original F landing")
	await _shot(view, prefix + "-edge-anchored")
	board._release_pointer(target)
	check(anchored.state.poses.get("F") == {"x": 0, "y": 15, "r": 0} and anchored.history.size() == 2, prefix + " unmoved release joins fifth and sixth cards exactly once")
	check(anchored.inspect().bad.is_empty() and anchored.inspect().connected, prefix + " revealed F actually connects both symbols")
	check(anchored.undo() and not anchored.state.poses.has("F") and anchored.state.poses.has("E"), prefix + " anchored drop undo retains the fifth card")
	# Basic hints do not mark a fresh non-tutorial attempt as assisted.
	var unassisted = Attempt.open("", 2)
	board.begin(unassisted)
	_tap(view, board._targets.Hint)
	_tap(view, board._targets.NextHint)
	check(not unassisted.assisted, prefix + " observation/relation are free of action assistance")
	# Concrete hints survive panning, closing, reopening and executing the step.
	board.begin(Attempt.open("", 1))
	board._dismiss_hint()
	_tap(view, board._targets.Hint)
	_tap(view, board._targets.NextHint)
	_tap(view, board._targets.NextHint)
	var step: Dictionary = board._hint_step.duplicate(true)
	_tap(view, board._targets.CloseHint)
	_tap(view, board._targets.Hint)
	check(board._hint_level == 3 and board._hint_step == step, prefix + " concrete step reopens intact")
	board.attempt.act({"type": "pan", "dx": 1, "dy": 0})
	board._recheck_hint()
	check(board._hint_step == step, prefix + " panning does not invalidate guidance")
	board.attempt.act(step)
	board._update_after_move(step.id)
	check(board._hint_done and board._hint_level == 3, prefix + " executed step reports completion")
	board._interrupt_read_wait()
	await _shot(view, prefix + "-hint-done")
	board._undo()
	check(not board._hint_done and board._hint_step == step, prefix + " undo restores same useful step")
	board.attempt.act({"type": "rotate", "id": "A"})
	board._update_after_move("A", false)
	check(board._hint_level == 2 and board._hint_step.is_empty(), prefix + " changed board retires stale exact step")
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
		var seam: Dictionary = fault.inspect().bad[0]
		check(board._side_copy == fault.seam_message(seam), prefix + " truthful local " + mode)
		for id in ["A", "B", "C", "D", "G"]:
			fault.act({"type": "place", "id": id, "x": 20 + fault.state.poses.size() * 4, "y": 20})
		var result: Dictionary = fault.feedback(fault.inspect())
		check(result.kind == ("symbols" if mode == "symbols" else "length") and result.message == board._side_copy, prefix + " same real reason in read " + mode)
		board._refresh()
		await _shot(view, prefix + "-feedback-" + mode)
		board.set_reduced_motion(false)
		board._read()
		board._fx.pause()
		board.read_time = 0.45
		await _shot(view, prefix + "-read-" + mode)
		board._settle_motion()
		board.set_reduced_motion(true)
