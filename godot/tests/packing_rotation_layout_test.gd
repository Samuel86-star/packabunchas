extends SceneTree
## Local control ownership, physical target size and real native captures.
const Board := preload("res://scenes/packing/packing_board.tscn")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const InputTest := preload("res://tests/home_interaction_test.gd")
const FOLDABLES := [Vector2i(460, 672), Vector2i(717, 781), Vector2i(940, 665)]
var failures: Array[String] = []
var checked := 0
var output := ""
var view: SubViewport
var board: Control

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok and label not in failures:
		failures.append(label)

func open(state) -> void:
	board.begin(state)
	var safe := Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, 34))
	if view.size in FOLDABLES:
		safe = Rect2(0, 64, view.size.x, view.size.y - 80)
	elif view.size.x >= 700:
		safe = Rect2(0, 98, view.size.x, view.size.y - 122)
	board.fit(safe, view.size.x / 390.0)
	board.set_active(true)
	board.set_reduced_motion(true)

func audit(label: String) -> void:
	checked += 1
	var control: Button = board.get_node("Rotate")
	var pose: Vector3i = board.attempt.poses[board.selected]
	var next := Vector3i(pose.x, pose.y, (pose.z + 1) % 4)
	var action := {"type": "rotate", "id": board.attempt.level.pieces[board.selected].id}
	var spec: Dictionary = board._gesture_spec(action)
	var formal_p01: bool = int(board.attempt.level.id) == 1 and board.attempt.level == Attempt.CATALOG.data.boards[0]
	if formal_p01:
		check(not control.visible and control.disabled, label + ": signed P01 exception hides the rotation target")
		check(board._rotate_layout(board.selected).is_empty(), label + ": P01 has no residual rotation hit layout")
		check(not spec.has("control_rect"), label + ": P01 has no rotation hand target")
		return
	var enabled: bool = board.attempt.can_move(board.selected, next)
	check(control.visible and not control.disabled, label + ": ordinary knob remains tappable")
	check(board._rotate_layout(board.selected).get("enabled") == enabled, label + ": knob matches the legal turn")
	if not control.visible:
		return
	var body: Rect2 = board.piece_bounds(board.selected)
	var hit := control.get_rect()
	check(is_equal_approx(hit.get_center().x, body.get_center().x), label + ": centered over bounds")
	check(is_equal_approx(hit.end.y, body.position.y - 2 * board._unit), label + ": close above body")
	check(hit.size.x >= 43.999 and hit.size.y >= 43.999, label + ": real 44px target")
	check(board._safe.encloses(hit), label + ": target within safe screen")
	check(not hit.intersects(board._goal), label + ": clears goal")
	check(not control.visual_bounds.intersects(board.Art.pocket_plaque_bounds(board._pocket)), label + ": visible knob clears pocket title")
	check(is_equal_approx(control.visual_bounds.end.y, body.position.y - 2 * board._unit), label + ": visible knob close to body")
	for key in ["Back", "Menu", "Undo", "Hint", "TurnLeft", "TurnRight", "LockLeft", "LockRight"]:
		var other: Button = board.get_node(key)
		check(not other.visible or not hit.intersects(other.get_rect()), label + ": clears " + key)
	check(hit.encloses(control.visual_bounds), label + ": disk inside hit box")
	if enabled:
		check(spec.get("control_rect", Rect2()).is_equal_approx(control.visual_bounds), label + ": hand guide points to real button")
	else:
		check(not spec.has("control_rect") and not board._gesture_can_present(action), label + ": no blocked rotation hand target")

func shot(label: String) -> void:
	audit(label)
	if output.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(view.get_texture().get_image().save_png(output.path_join("%s-%d.png" % [label, view.size.x])) == OK, "capture " + label)

func check_controls(label: String) -> void:
	var keys: Array = []
	for key in ["TurnLeft", "LockLeft", "LockRight", "TurnRight"]:
		var button: Button = board.get_node(key)
		if not button.visible:
			continue
		keys.append(key)
		check(board._safe.encloses(button.get_rect()) and not button.get_rect().intersects(board._goal)
			and button.size.x >= 43.999 and button.size.y >= 43.999, label + ": safe physical cabin target " + key)
	for a in keys.size():
		for b in range(a + 1, keys.size()):
			check(not board.get_node(keys[a]).get_rect().intersects(board.get_node(keys[b]).get_rect()), label + ": separate " + keys[a] + " and " + keys[b])
	for side in board.attempt.cabins.size():
		var button: Button = board.get_node("TurnLeft" if side == 0 else "TurnRight")
		if button.disabled:
			continue
		var before := button.get_rect()
		InputTest.mouse(view, before.get_center(), true)
		check(board._turn_press == side and button.get_rect().is_equal_approx(before), label + ": cabin press stays at visible key")
		board._cancel_turn()
		InputTest.mouse(view, before.get_center(), false)
		board._update_tools()
	if board.attempt.level.get("clutch", false):
		for key in ["LockLeft", "LockRight"]:
			var previous: int = board.attempt.held_cabin
			var point: Vector2 = board.get_node(key).get_rect().get_center()
			InputTest.mouse(view, point, true)
			InputTest.mouse(view, point, false)
			check(board.attempt.held_cabin != previous, label + ": real lock activation " + key)
			board._clear_feedback()
	var control: Button = board.get_node("Rotate")
	var pose: Vector3i = board.attempt.poses[board.selected]
	var next := Vector3i(pose.x, pose.y, (pose.z + 1) % 4)
	if board.attempt.can_move(board.selected, next):
		check(control.visible and not control.disabled, label + ": legal turn remains available after cabin controls")
		var point: Vector2 = control.visual_bounds.get_center()
		InputTest.mouse(view, point, true)
		InputTest.mouse(view, point, false)
		check(board.attempt.poses[board.selected] == next, label + ": visible rotation disk turns in place once")
		board._clear_feedback()
		audit(label + " after turn")
	var body: Rect2 = board.piece_bounds(board.selected)
	var cell: float = body.size.x / board._piece_extent(board.selected).x
	var grab: Vector2 = body.position + (Vector2(board.attempt.shape(board.selected, board.attempt.poses[board.selected].z)[0]) + Vector2.ONE * 0.5) * cell
	InputTest.mouse(view, grab, true)
	check(board._drag >= 0 and not control.visible, label + ": grabbing hides local knob")
	board._cancel_drag()
	InputTest.mouse(view, grab, false)
	board._update_tools()

func _touch(point: Vector2, pressed: bool, index := 0) -> void:
	var event := InputEventScreenTouch.new()
	event.position = point
	event.index = index
	event.pressed = pressed
	view.push_input(event, true)

func _click(point: Vector2) -> void:
	_touch(point, true)
	_touch(point, false)

func _blocked_fixture(id: int, index: int, pose: Vector3i) -> void:
	var state := Attempt.new("", id)
	check(state.move(index, pose), "P%02d accepts test placement" % id)
	open(state)
	board.selected = index
	board._update_tools()

func _test_feedback() -> void:
	var knob: Button = board.get_node("Rotate")
	var clicks := []
	var listen := func(): clicks.append(true)
	board.ui_click_requested.connect(listen)
	board.set_sound_enabled(true)
	# Bottom wall, missing cell and another partner, each alone.
	for fixture in [[2, 2, Vector3i(0, 1, 1), [Vector2i(0, 3), Vector2i(1, 3)]],
			[7, 1, Vector3i(2, 0, 3), [Vector2i(3, 2)]], [30, 1, Vector3i(1, 0, 0), [Vector2i(3, 1)]]]:
		_blocked_fixture(fixture[0], fixture[1], fixture[2])
		var state: Attempt = board.attempt
		var geometry := state._gesture_geometry()
		var history := state.history.duplicate(true)
		var ledger := state.gesture.duplicate(true)
		var label := "%d P%02d" % [view.size.x, fixture[0]]
		for reduced in [false, true]:
			board.set_reduced_motion(reduced)
			var point := knob.get_rect().position + Vector2.ONE
			_click(point)
			var conflicts: Array = board._rotation_conflicts.duplicate()
			conflicts.sort()
			check(conflicts == fixture[3] and board._constraint_piece == board.selected, label + ": exact blocked cells")
			check(board._notice.is_empty() and board._blocked_after_release.is_empty()
				and board._feedback == board.Feedback.NONE, label + ": no drag rejection")
			check(clicks.is_empty() and not board._sfx.playing, label + ": blocked turn stays silent")
			var response: Tween = board._constraint_tween
			if response == null:
				check(false, label + ": tap on the rim triggers a response")
				continue
			response.custom_step(0.07)
			check(is_zero_approx(board._constraint_shift()) == reduced, label + ": shake respects reduced motion")
			response.custom_step(0.37)
			check(not board._rotation_conflicts.is_empty() and is_zero_approx(board._constraint_shift()),
				label + ": static conflict ink remains at 0.44s")
			response.custom_step(0.02)
			check(board._rotation_conflicts.is_empty() and board._constraint_tween == null, label + ": clear by 0.46s")
			check(state._gesture_geometry() == geometry and state.history == history and state.gesture == ledger
				and state.gesture_write_count == 0 and state.gesture_preflight_count == 0
				and state.assistance == Attempt.HELP_INDEPENDENT, label + ": no move, undo, preflight, write or charge")
		_click(knob.visual_bounds.get_center())
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		check(board._rotation_conflicts.is_empty(), label + ": focus loss clears feedback")
		_click(knob.visual_bounds.get_center())
		board._undo()
		check(board._rotation_conflicts.is_empty() and state.history.is_empty(), label + ": undo removes real placement")
	board.set_sound_enabled(false)
	board.ui_click_requested.disconnect(listen)

func _test_recovery() -> void:
	_blocked_fixture(2, 2, Vector3i(0, 1, 1))
	var knob: Button = board.get_node("Rotate")
	var state: Attempt = board.attempt
	var point := knob.get_rect().get_center()
	_touch(point, true)
	_touch(Vector2.ZERO, false)
	check(board._rotation_conflicts.is_empty(), "Release outside the knob cancels")
	_touch(point, true)
	board.selected = 0
	board._update_tools()
	_touch(point, false)
	check(board._rotation_conflicts.is_empty() and state.history.size() == 1, "Old release cannot turn a different partner")
	board.selected = 2
	board._update_tools()
	_touch(point, true)
	check(state.move(2, Vector3i(0, 0, 1)), "Make space while the old knob is held")
	board._update_tools()
	_touch(point, false)
	check(state.history.size() == 2 and state.poses[2] == Vector3i(0, 0, 1), "Stale grey press cannot turn the new pose")
	audit("P02 after making space")
	point = knob.get_rect().get_center()
	_touch(point, true)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_touch(point, false)
	_touch(point, true)
	_touch(board._slot_area.get_center(), true, 1)
	_touch(board._slot_area.get_center(), false, 1)
	_touch(point, false)
	check(state.history.size() == 2, "Focus loss and second touch each disarm rotation")
	_click(point)
	check(state.history.size() == 3 and state.poses[2] == Vector3i(0, 0, 2), "Fresh green press commits one rotation")
	board._undo()
	board._undo()
	_click(knob.get_rect().get_center())
	var grab: Vector2 = board.cell_center(Vector2i(1, 1))
	InputTest.mouse(view, grab, true)
	check(board._drag == 2 and not knob.visible and board._rotation_conflicts.is_empty(), "Drag hides grey knob and ink")
	var motion := InputEventMouseMotion.new()
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	motion.position = board._slot_area.get_center()
	view.push_input(motion, true)
	InputTest.mouse(view, motion.position, false)
	check(state.poses[2] == Vector3i(-1, -1, 1) and board._rotate_enabled, "Returning to the pocket immediately restores green")
	_click(knob.visual_bounds.get_center())
	check(state.poses[2] == Vector3i(-1, -1, 2), "Pocket knob still rotates once")
	_blocked_fixture(30, 1, Vector3i(1, 0, 0))
	var lock: Button = board.get_node("LockLeft")
	var held := lock.get_rect()
	_touch(held.get_center(), true)
	board.selected = -1
	board._update_tools()
	check(lock.is_pressed() and lock.get_rect().is_equal_approx(held), "Lock stays in place during a selection refresh")
	_touch(Vector2.ZERO, false)
	check(board.attempt.held_cabin == -1 and not board._compact_cabin_controls, "Cancelled lock releases layout without committing")
	# P10 can turn an empty cabin without changing any partner pose.
	state = Attempt.new("", 10)
	open(state)
	board.selected = 0
	board._update_tools()
	point = knob.get_rect().get_center()
	var opening := state.poses.duplicate()
	_touch(point, true)
	check(knob.is_pressed(), "P10 press starts on the pocket knob")
	board._turn(0)
	_touch(point, false)
	check(state.history.size() == 1 and state.poses == opening and state._cabin_turns == [1],
		"A cabin phase change disarms the earlier knob press even when all poses are unchanged")

func _test_clutch_row(label: String) -> void:
	var state: Attempt = board.attempt
	var boxes := {}
	for key in ["Rotate", "LockLeft", "LockRight", "TurnLeft", "TurnRight"]:
		boxes[key] = board.get_node(key).get_rect()
	for key: String in boxes:
		if board.get_node(key).disabled:
			continue
		var point: Vector2 = boxes[key].get_center()
		var before := state.history.size()
		var held := state.held_cabin
		_touch(point, true)
		for frame in 2:
			board._update_tools()
			await process_frame
			for other: String in boxes:
				check(board.get_node(other).get_rect().is_equal_approx(boxes[other]), label + ": stable " + other + " while holding " + key)
			check(state.history.size() == before, label + ": no early commit for " + key)
		if key.begins_with("Turn"):
			check(board._turn_press >= 0, label + ": live turn preview")
			_touch(Vector2.ZERO, false)
		else:
			_touch(point, false)
		if key.begins_with("Lock"):
			var side := 0 if key == "LockLeft" else 1
			check(state.history.size() == before + 1 and state.held_cabin == (-1 if held == side else side),
				label + ": one real " + key)
			board._undo()
		else:
			check(state.history.size() == before, label + ": no change for rejected or cancelled " + key)
			if key == "Rotate":
				check(not board._rotation_conflicts.is_empty(), label + ": top-row grey knob responds")

func _test_top_row() -> void:
	for id in [25, 26, 27, 28, 29, 30, 125]:
		var state := Attempt.new("", id % 100)
		if id == 125:
			# P25 has no blocked top-row rotation. Move B only in this isolated fixture.
			var level := state.level.duplicate(true)
			level.initialPlacements.B.y = 1
			state = Support.from_level(level)
		open(state)
		var count := 0
		for index in state.poses.size():
			var piece: Dictionary = state.level.pieces[index]
			if piece.get("locked", false) or piece.get("heavy", false):
				continue
			for turn in 4:
				for x in int(state.level.width):
					var pose := Vector3i(x, 0, turn)
					if not state.can_move(index, pose) or state.can_move(index, Vector3i(x, 0, (turn + 1) % 4)):
						continue
					var label := "%d P%d %s r%d x%d" % [view.size.x, id, piece.id, turn, x]
					check(state.move(index, pose), label + ": legal top-row placement")
					board.selected = index
					board._update_tools()
					count += 1
					audit(label)
					check(board._compact_cabin_controls, label + ": compact four-key row")
					await _test_clutch_row(label)
					check_controls(label)
					for step in state.history.size():
						check(state.undo(), label + ": restore opening")
		check(count == {25: 0, 26: 2, 27: 4, 28: 2, 29: 4, 30: 3, 125: 8}[id],
			"%d P%d expected blocked top-row cases, got %d" % [view.size.x, id, count])

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		output = args[0]
		DirAccess.make_dir_recursive_absolute(output)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(744, 1133), Vector2i(768, 1024)] + FOLDABLES:
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not output.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		board = Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		if dimensions.x in [320, 390]:
			_test_feedback()
			_test_recovery()
			await _test_top_row()
		for id in range(1, 31):
			open(Attempt.new("", id))
			if dimensions.x >= 700 or dimensions in FOLDABLES:
				var label := "%d P%02d" % [dimensions.x, id]
				if dimensions not in FOLDABLES:
					check(board._cell() >= 44, label + ": tablet squares stay finger-sized")
				check(board._safe.encloses(board._shell) and board._safe.encloses(board._tools),
					label + ": hull and tools inside safe area")
				check(board._shell.encloses(board._opening) and board._shell.end.y < board._pocket.position.y,
					label + ": hull encloses the doors above the pocket")
				if id == 1:
					check(board._grid.size.x > board._shell.size.x * 0.55, label + ": 4x3 grid fills the central well")
					check(board._goal.end.y < board._shell.position.y, label + ": mast clears the goal")
			for index in board.attempt.poses.size():
				var piece: Dictionary = board.attempt.level.pieces[index]
				if piece.get("locked", false) or piece.get("heavy", false):
					continue
				board.selected = index
				board._page = board._pocket_slots.find(index) / 3
				for turn in 4:
					board.attempt.poses[index] = Vector3i(-1, -1, turn)
					board._sync_pocket()
					board._page = board._pocket_slots.find(index) / 3
					board.selected = index
					board._update_tools()
					audit("%d P%02d pocket %d r%d" % [dimensions.x, id, index, turn])
					for y in board.attempt.level.height:
						for x in board.attempt.level.width:
							var pose := Vector3i(x, y, turn)
							if not board.attempt.can_move(index, pose):
								continue
							board.attempt.poses[index] = pose
							board._update_tools()
							if board.attempt.is_full():
								continue
							audit("%d P%02d board %d r%d at %d,%d" % [dimensions.x, id, index, turn, x, y])
					board.attempt.poses[index] = Vector3i(-1, -1, turn)
				board.attempt.poses[index] = Vector3i(-1, -1, 0)
		open(Attempt.new("", 1))
		board.selected = 1
		board._update_tools()
		await shot("p01-pocket-middle")
		open(Attempt.new("", 9))
		board.selected = 2
		board._update_tools()
		await shot("p09-pocket-middle")
		open(Attempt.new("", 1))
		for step in Support.cases()[0].witness.slice(0, 2):
			check(Support.apply(board.attempt, step), "single tall fixture uses legal placements")
		board.attempt.poses[2].z = 1
		board.selected = 2
		board._update_tools()
		await shot("single-tall-pocket")
		open(Attempt.new("", 5))
		for step in Support.cases()[4].witness:
			if step.type == "place" and step.id == "C":
				continue
			check(Support.apply(board.attempt, step), "P05 final purple fixture uses legal actions")
		board.selected = 2
		board._update_tools()
		await shot("p05-single-purple")
		open(Attempt.new("", 1))
		board.selected = 0
		board.attempt.poses[0] = Vector3i(0, 0, 0)
		board._update_tools()
		await shot("p01-board-top")
		open(Attempt.new("", 1))
		board.selected = 2
		board.attempt.poses[2] = Vector3i(0, 1, 0)
		board._update_tools()
		await shot("p01-board-middle")
		for fixture in [[5, 2, Vector3i(4, 0, 1), "p05-top-controls"], [30, 1, Vector3i(4, 0, 0), "p30-top-controls"],
				[7, 2, Vector3i(2, 0, 1), "p07-legal-turn"], [30, 1, Vector3i(0, 0, 0), "p30-legal-turn"]]:
			open(Attempt.new("", fixture[0]))
			check(board.attempt.can_move(fixture[1], fixture[2]), "edge fixture uses legal placement")
			board.selected = fixture[1]
			board.attempt.poses[fixture[1]] = fixture[2]
			board._update_tools()
			await shot(fixture[3])
			check_controls("%d P%02d" % [dimensions.x, fixture[0]])
		view.queue_free()
		await process_frame
	for failure in failures:
		printerr("FAIL ", failure)
	print("Packing rotation layout: ", checked, " cases, ", failures.size(), " failures")
	quit(0 if failures.is_empty() else 1)
