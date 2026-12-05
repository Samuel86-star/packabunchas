extends SceneTree
## Local control ownership, physical target size and real native captures.
const Board := preload("res://scenes/packing/packing_board.tscn")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const InputTest := preload("res://tests/home_interaction_test.gd")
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
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, 34)), view.size.x / 390.0)
	board.set_active(true)
	board.set_reduced_motion(true)

func audit(label: String) -> void:
	checked += 1
	var control: Button = board.get_node("Rotate")
	check(control.visible and not control.disabled, label + ": rotation available")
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
	var spec: Dictionary = board._gesture_spec({"type": "rotate", "id": board.attempt.level.pieces[board.selected].id})
	check(spec.get("control_rect", Rect2()).is_equal_approx(control.visual_bounds) and hit.encloses(control.visual_bounds), label + ": hand guide points to real button")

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
		check(board._safe.encloses(button.get_rect()) and button.size.x >= 43.999 and button.size.y >= 43.999, label + ": safe physical cabin target " + key)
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
	var rotation: int = board.attempt.poses[board.selected].z
	var point: Vector2 = control.visual_bounds.get_center()
	InputTest.mouse(view, point, true)
	InputTest.mouse(view, point, false)
	check(board.attempt.poses[board.selected].z != rotation or not board._blocked_after_release.is_empty(), label + ": visible rotation disk activates rotate or blocked feedback")
	board._clear_feedback()
	var body: Rect2 = board.piece_bounds(board.selected)
	var cell: float = body.size.x / board._piece_extent(board.selected).x
	var grab: Vector2 = body.position + (Vector2(board.attempt.shape(board.selected, board.attempt.poses[board.selected].z)[0]) + Vector2.ONE * 0.5) * cell
	InputTest.mouse(view, grab, true)
	check(board._drag >= 0 and not control.visible, label + ": grabbing hides local knob")
	board._cancel_drag()
	InputTest.mouse(view, grab, false)
	board._update_tools()

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		output = args[0]
		DirAccess.make_dir_recursive_absolute(output)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not output.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		board = Board.instantiate()
		view.add_child(board)
		for id in range(1, 31):
			open(Attempt.new("", id))
			for index in board.attempt.poses.size():
				if not board._rotatable(index):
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
		for fixture in [[5, 2, Vector3i(0, 0, 1)], [30, 1, Vector3i(4, 0, 0)]]:
			open(Attempt.new("", fixture[0]))
			check(board.attempt.can_move(fixture[1], fixture[2]), "edge fixture uses legal placement")
			board.selected = fixture[1]
			board.attempt.poses[fixture[1]] = fixture[2]
			board._update_tools()
			await shot("p%02d-top-controls" % fixture[0])
			check_controls("%d P%02d" % [dimensions.x, fixture[0]])
		view.queue_free()
		await process_frame
	for failure in failures:
		printerr("FAIL ", failure)
	print("Packing rotation layout: ", checked, " cases, ", failures.size(), " failures")
	quit(0 if failures.is_empty() else 1)
