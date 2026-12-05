extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]
const CAPTURE_LEVELS := [2, 6, 18, 20, 23, 25, 28, 30]
var failures: Array[String] = []
var destination := ""
var measurements: Array = []


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		destination = args[0]
		DirAccess.make_dir_recursive_absolute(destination)
	for dimensions in SIZES:
		await _verify(dimensions)
	await _verify_stretched_paper_touch()
	for failure in failures:
		print("FAIL: ", failure)
	if not destination.is_empty():
		var file := FileAccess.open(destination.path_join("measurements.json"), FileAccess.WRITE)
		file.store_string(JSON.stringify({"viewports": measurements, "failures": failures}, "  "))
	if failures.is_empty():
		print("PASS: S01–30 hints at 320/390/430; S20 44px nearest-card touch/drag/pan, negative framing, initial turns and S30 player hints/tree/ring results")
	quit(int(not failures.is_empty()))


func _verify(dimensions: Vector2i) -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = dimensions
	for number in range(1, 31):
		var a = Attempt.open("", number)
		board.begin(a)
		board.fit(Rect2(0, 0, dimensions.x, dimensions.y - (34 if dimensions.x == 320 else 0)))
		board.set_active(true)
		board.set_reduced_motion(true)
		board._dismiss_hint()
		var prefix := "%d-S%02d" % [dimensions.x, number]
		var initial: Dictionary = a.state.duplicate(true)
		var paper: Rect2 = board.paper
		var camera: Vector2 = board._camera
		for key in ["Back", "Settings", "Undo", "Hint", "Read"]:
			var target: Rect2 = board._targets[key].get_global_rect()
			check(target.size.x >= 44 and target.size.y >= 44, prefix + " target size " + key)
		check(board.footer.end.y * board._unit <= dimensions.y - (34 if dimensions.x == 320 else 0), prefix + " safe footer")
		if number in [6, 18, 23]:
			check(a.state.poses.is_empty() and not board._tutorial_target() and not a.assisted, prefix + " empty opening")
			for id in a.level.opening.anchorIds:
				check(board.tray_slots.has(id), prefix + " opening anchor visible " + str(id))
		if number == 20:
			check(a.state.camera.y == -5, prefix + " negative initial camera")
			for id in a.state.poses:
				check(board._paper_window.get_rect().encloses(board.paper_rect(id)), prefix + " entire initial card " + str(id))
				var label := Rect2(board._card_label_position(id) - Vector2(5, 6), Vector2(10, 12))
				for other in a.state.poses:
					check(other == id or not label.intersects(board.paper_rect(other)), prefix + " card label clears neighboring symbols " + str(id))
			if dimensions == Vector2i(320, 568):
				_verify_paper_touch(view, board, prefix)
		await _shot(view, prefix + "-entry", number)
		var hints: Array = []
		for tier in 2:
			_tap(view, board._targets.Hint if tier == 0 else board._targets.NextHint)
			check(board._hint_level == tier + 1, prefix + " hint touch tier " + str(tier + 1))
			var copy: String = a.level.hints["observe" if tier == 0 else "relation"]
			if number == 30:
				var expected := "看已放好的两张卡：哪些边缘符号能接上手里的卡？" if tier == 0 else "每条接缝的符号都要相同；连成分支或围成一圈，都能译读。"
				check(copy == expected and board._authored_hint_copy() == expected, prefix + " player-facing S30 hint " + str(tier + 1))
			var lines: Array[String] = board._hint_lines()
			check("".join(lines) == copy, prefix + " complete authored hint without truncation")
			var font_size := 11 if board._compact else 14
			for line in lines:
				check(board._art.ink_width(line, font_size, board._art.text_raster(board._front)) <= board._help.size.x - 20,
					prefix + " hint line stays inside note")
			check(board.paper == paper and board._camera == camera and a.state == initial, prefix + " hints preserve geometry and saved camera")
			check(not board._help.intersects(board._paper_window.get_rect()), prefix + " note cannot cover an active landing")
			check(board._help.end.y + 6 < board.tray.position.y, prefix + " note clears candidates")
			check(not board._targets.NextHint.get_rect().intersects(board._targets.CloseHint.get_rect()), prefix + " independent hint controls")
			check(board._targets.CloseHint.size == Vector2(52, 52), prefix + " close target retained")
			if number == 20:
				for id in a.state.poses:
					check(board._paper_window.get_rect().encloses(board.paper_rect(id)), prefix + " hint keeps initial card visible " + str(id))
			hints.append({"tier": tier + 1, "copy": copy, "lines": lines, "note": str(board._help), "paperOffset": board._hint_paper_offset})
			await _shot(view, prefix + "-hint-%d" % (tier + 1), number)
		check(not a.assisted or number == 1, prefix + " observation and relation do not grant action assistance")
		_tap(view, board._targets.NextHint)
		check(board._hint_level == 3 and not board._hint_step.is_empty() and a.assisted, prefix + " verified concrete hint")
		check(board._hint_paper_offset == 0, prefix + " concrete step returns normal view")
		await _shot(view, prefix + "-hint-3", number)
		_tap(view, board._targets.CloseHint)
		check(board._hint_level == 0 and board.paper == paper and board._hint_paper_offset == 0, prefix + " close restores note layout")
		var card: String = board._ordered_candidates()[0]
		check(a.act({"type": "rotate", "id": card}), prefix + " change current board")
		board._update_after_move(card, false)
		board._show_hint()
		check(board._authored_hint_copy().is_empty(), prefix + " changed board receives current-state diagnosis")
		measurements.append({"viewport": str(dimensions), "level": number, "safeBottom": 34 if dimensions.x == 320 else 0, "paper": str(paper), "hints": hints})
		if number == 30:
			await _solutions(view, board, prefix)
	board.free()
	view.queue_free()
	await process_frame


func _solutions(view: SubViewport, board: Control, prefix: String) -> void:
	var fixtures: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-signal.json"))
	var audit: Dictionary = fixtures.levels[29]
	var solutions: Array = [{"id": "tree", "actions": audit.witness}]
	solutions.append_array(audit.extraReplays)
	for solution in solutions:
		var a = Attempt.open("", 30)
		for action in solution.actions:
			if action.type == "read":
				a.read()
			else:
				check(a.act(a._native_action(action)), prefix + " solution action " + str(solution.id))
		check(a.inspect().ok and a.persisted_clear, prefix + " durable solution " + str(solution.id))
		board.begin(a)
		await _shot(view, prefix + "-" + str(solution.id), 30)


func _verify_paper_touch(view: SubViewport, board: Control, prefix: String) -> void:
	var original = board.attempt
	board.begin(Attempt.open("", 20))
	var initial: Dictionary = board.attempt.state.duplicate(true)
	var camera: Vector2 = board._camera
	var d: Rect2 = board.paper_rect("D")
	var b: Rect2 = board.paper_rect("B")
	check(d.size * board._unit == Vector2(32, 48) and b.size * board._unit == Vector2(48, 32),
		prefix + " portrait and landscape printed sizes unchanged")
	# D's free right edge is 3 physical pixels beyond the visible paper card.
	var outside := Vector2(d.end.x + 3 / board._unit, d.get_center().y)
	_touch_at(view, board, outside, true)
	check(board._gesture == &"card_pending" and board._grab_id == "D", prefix + " D outside-3px press picks card")
	_touch_at(view, board, outside, false)
	check(board.selected == "D" and board.attempt.state == initial, prefix + " D outside-3px tap selects without editing")
	board._select("")
	_touch_at(view, board, outside, true)
	_drag_at(view, board, outside + Vector2(0, 16))
	check(board._gesture == &"drag" and board._grab_id == "D" and board._camera == camera,
		prefix + " D outside-3px drag does not pan")
	_cancel_touch(view, board, outside + Vector2(0, 16))
	board._select("")
	# Both sides of the shared B/D edge are in two 44px targets. The nearest
	# center wins even when that card appears later in the pose dictionary.
	for offset in [-1.0, 1.0]:
		var point := (d.get_center() + b.get_center()) * 0.5 + Vector2(offset, 0)
		var expected := "B" if offset < 0 else "D"
		_touch_at(view, board, point, true)
		check(board._grab_id == expected and board._gesture == &"card_pending", prefix + " nearest neighbor " + expected)
		_cancel_touch(view, board, point)
	# Probe the far end of each expanded short axis: 44px, without scaling art.
	check(board._paper_at(Vector2(d.end.x + 5.9, d.get_center().y)) == "D", prefix + " portrait target reaches 44px")
	check(board._paper_at(Vector2(b.get_center().x, b.position.y - 5.9)) == "B", prefix + " landscape target reaches 44px")
	var blank := Vector2(d.end.x + 7, d.get_center().y)
	_touch_at(view, board, blank, true)
	check(board._gesture == &"paper_pending" and board._grab_id.is_empty(), prefix + " outside tolerance falls back to paper")
	_drag_at(view, board, blank + Vector2(0, 16))
	check(board._gesture == &"pan" and board._camera != camera, prefix + " outside tolerance drag pans")
	_touch_at(view, board, blank + Vector2(0, 16), false)
	check(board.attempt.state.poses == initial.poses and board.attempt.state.camera != initial.camera,
		prefix + " paper pan persists camera without moving cards")
	board.begin(original)


func _verify_stretched_paper_touch() -> void:
	# A 720-wide logical board is displayed in a 320px native viewport, like
	# a small host displaying the project's base canvas rather than a 1:1 test.
	var view := SubViewport.new()
	view.size = Vector2i(320, 568)
	view.size_2d_override = Vector2i(720, 1278)
	view.size_2d_override_stretch = true
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size_2d_override
	board.begin(Attempt.open("", 20))
	board.fit(Rect2(0, 0, 720, 1278 - 34 * 2.25))
	board.set_active(true)
	board.set_reduced_motion(true)
	var screen_scale: Vector2 = board._layer.get_global_transform_with_canvas().get_scale().abs() * view.get_stretch_transform().get_scale().abs()
	var d: Rect2 = board.paper_rect("D")
	check((d.size * screen_scale).is_equal_approx(Vector2(32, 48)), "720 logical / 320 native: printed card remains 32x48")
	check((board._paper_minimum_hit * screen_scale).is_equal_approx(Vector2(44, 44)), "720 logical / 320 native: finger target remains 44px")
	var outside := Vector2(d.end.x + 3 / screen_scale.x, d.get_center().y)
	_touch_at(view, board, outside, true)
	check(board._gesture == &"card_pending" and board._grab_id == "D", "720 logical / 320 native: D outside-3px press picks card")
	_drag_at(view, board, outside + Vector2(0, 16 / screen_scale.y))
	check(board._gesture == &"drag" and board._grab_id == "D", "720 logical / 320 native: D outside-3px drag")
	_cancel_touch(view, board, outside)
	measurements.append({"viewport": str(view.size), "logicalViewport": str(view.size_2d_override), "paperScale": str(screen_scale),
		"minimumTouchPixels": str(board._paper_minimum_hit * screen_scale)})
	board.free()
	view.queue_free()
	await process_frame


func _touch_at(view: Viewport, board: Control, point: Vector2, pressed: bool) -> void:
	var event := InputEventScreenTouch.new()
	event.position = board._layer.get_global_transform() * point
	event.index = 0
	event.pressed = pressed
	view.push_input(event, true)


func _drag_at(view: Viewport, board: Control, point: Vector2) -> void:
	var event := InputEventScreenDrag.new()
	event.position = board._layer.get_global_transform() * point
	event.index = 0
	view.push_input(event, true)


func _cancel_touch(view: Viewport, board: Control, point: Vector2) -> void:
	var event := InputEventScreenTouch.new()
	event.position = board._layer.get_global_transform() * point
	event.index = 0
	event.canceled = true
	view.push_input(event, true)


func _tap(view: Viewport, target: Button) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = target.get_global_rect().get_center()
		event.index = 0
		event.pressed = pressed
		view.push_input(event, true)


func _shot(view: SubViewport, label: String, number: int) -> void:
	if destination.is_empty() or number not in CAPTURE_LEVELS:
		return
	await process_frame
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	check(image != null and image.save_png(destination.path_join(label + ".png")) == OK, label + " capture")
