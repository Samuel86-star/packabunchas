extends SceneTree
## Static artboards. The design subclasses live outside the exported game.
const NativeBoard := preload("res://scenes/bridge-workshop/bridge_board.gd")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const FONT := preload("res://assets/star-journal.ttf")

class StudyPaint extends "res://scenes/bridge-workshop/bridge_paint.gd":
	func _tray(c: CanvasItem, b: Control, offset: Vector2, alpha: float) -> void:
		# Two short brass feet fasten the raised count plaque to the tray seam.
		var plate: Rect2 = b.layout.plaque
		for side: int in [-1, 1]:
			var x := plate.get_center().x + side * (plate.size.x / 2 - 9)
			var foot := Rect2(x - 2, plate.end.y - 3, 4, b.layout.tray.position.y - plate.end.y + 8)
			foot.position += offset
			c.draw_rect(foot, Color("#775438", alpha))
			c.draw_line(foot.position + Vector2(1, 1), Vector2(foot.position.x + 1, foot.end.y), Color("#c4955f", alpha))
		super._tray(c, b, offset, alpha)

	func _tray_rotation(c: CanvasItem, b: Control, offset: Vector2, alpha: float, _body: Rect2) -> void:
		if b.selected.is_empty() or not b.held_id.is_empty():
			return
		# Seat both visible faces at the lower end of their hit boxes, next to the piece.
		var near_piece := offset + Vector2(0, (44.0 - b.layout.rotate_d) / 2 - 1)
		if b.is_turned():
			var start: Vector2 = b.rotate_rect().get_center() + near_piece
			var end: Vector2 = b.straighten_rect().get_center() + near_piece
			c.draw_line(start + Vector2.DOWN, end + Vector2.DOWN, Color("#714c31", alpha), 5, true)
			c.draw_line(start, end, Color("#b98a52", alpha), 3, true)
			c.draw_line(start - Vector2.DOWN, end - Vector2.DOWN, Color("#dfb978", alpha), 1, true)
		# The existing enamel, arrow and 90° lettering are the primary control.
		super._tray_rotation(c, b, near_piece, alpha, Rect2())

	func _image(c: CanvasItem, key: String, box: Rect2, alpha := 1.0, tint := Color.WHITE) -> void:
		if key.begins_with("straighten_enamel"):
			_shared_art.plate(c, "paper_small_button", box, 0.35, Color(tint, alpha))
		else:
			super._image(c, key, box, alpha, tint)

	func _text(c: CanvasItem, copy: String, center: Vector2, points: float, color: Color,
			display := false, alignment := HORIZONTAL_ALIGNMENT_CENTER) -> void:
		super._text(c, copy, center, points, Color(INK, color.a) if copy == "转正" else color, display, alignment)

class StudyBoard extends "res://scenes/bridge-workshop/bridge_board.gd":
	func arrange() -> void:
		var small: bool = layout.compact
		var tray: Rect2 = layout.tray
		tray.position.y = 388 if small else 610
		tray.size.y = 94 if small else 142
		layout.tray = tray
		layout.plaque.size.y = 15 if small else 20
		for i in 3:
			var grab: Rect2 = layout.slots[i]
			var pitch_px := 64 if small else 88
			grab.position = tray.get_center() + Vector2((i - 1) * pitch_px, 0) - grab.size / 2
			grab.position.y = tray.get_center().y - (15 if small else 24)
			grab.size.y = 44 if small else 54
			layout.slots[i] = grab
		_refresh()

	func rotate_rect() -> Rect2:
		var ids := tray_ids(page)
		var index := ids.find(selected)
		if index < 0 or not held_id.is_empty():
			return Rect2()
		var slot := tray_slot(index, ids.size())
		return Rect2(slot.get_center().x - 22, slot.position.y - 8 - 44, 44, 44)

	func straighten_rect() -> Rect2:
		var primary := rotate_rect()
		if not primary.has_area() or not is_turned():
			return Rect2()
		var direction := -1 if primary.get_center().x < layout.tray.get_center().x else 1
		return Rect2(primary.get_center() + Vector2(direction * 54 - 24, -22), Vector2(48, 44))

var output := ""
var problems: Array[String] = []

func _initialize() -> void:
	call_deferred("_render")

func check(ok: bool, message: String) -> void:
	if not ok:
		problems.append(message)

func surface(extent: Vector2i) -> SubViewport:
	var view := SubViewport.new()
	view.size = extent * 2
	view.size_2d_override = extent
	view.size_2d_override_stretch = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	return view

func photo(view: SubViewport) -> Image:
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	return view.get_texture().get_image()

func save(image: Image, stem: String) -> void:
	check(image.save_png(output.path_join(stem + ".png")) == OK, "Write " + stem)

func open_board(board: NativeBoard, phone: Vector2i, number: int) -> void:
	board.begin(Attempt.open("", number))
	board.fit(Rect2(Vector2.ZERO, Vector2(phone) - Vector2(0, 34 if phone.x == 320 else 0)))
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	if board is StudyBoard:
		board.arrange()

func validate(board: StudyBoard, state: String) -> void:
	var l := board.layout
	var ids := board.tray_ids(board.page)
	var selected := ids.find(board.selected)
	var knob := board.rotate_rect()
	if selected >= 0 and board.held_id.is_empty():
		var grip := board.tray_slot(selected, ids.size())
		check(is_equal_approx(knob.get_center().x, grip.get_center().x), state + " centered knob")
		check(grip.position.y - knob.end.y >= 8.0, state + " grip clearance")
		var face_top: float = knob.end.y - 1 - l.rotate_d
		check(face_top >= l.plaque.end.y + 2, state + " plaque clearance")
		var faces := board.art.tray_faces(board, board.page)
		for face: Dictionary in faces:
			var outline := Rect2(face.points[0], Vector2.ZERO)
			for p: Vector2 in face.points:
				outline = outline.expand(p)
			check(outline.position.y - knob.end.y >= 7.99, state + " body clearance " + str(outline.position.y - knob.end.y))
		var reset := board.straighten_rect()
		if reset.has_area():
			check(l.tray.position.x + 4 <= reset.position.x and reset.end.x <= l.tray.end.x - 4, state + " reset edges")
			check(is_equal_approx(absf(reset.get_center().x - knob.get_center().x) - 46, 8), state + " reset clearance")
	var targets: Array[Rect2] = []
	for key in ["Back", "Settings", "Rules", "Lower", "Upper", "HintMore", "Rotate", "Straighten", "Undo", "Hint", "Trial"]:
		var target := board.target(key)
		if not target.visible or target.disabled:
			continue
		var hit := target.get_rect()
		check(hit.size.x >= 44 and hit.size.y >= 44 and hit.end.y <= l.view.y - l.safe_bottom, state + " target " + key)
		for earlier in targets:
			check(not hit.intersects(earlier), state + " overlapping target " + key)
		targets.append(hit)
	if board.hint:
		var hint := board.art.hint_layout(board)
		check(hint.lines.size() * hint.row_gap + 12 <= hint.box.size.y + 0.01, state + " hint text")
		check(hint.box.end.y + 6 <= l.plaque.position.y, state + " hint clearance")

func orient(board: NativeBoard, id: String) -> void:
	board._select(id)
	board.rotate_selected(Vector3i(0, 0, 1))
	check(board.is_turned(), id + " differs from initial pose")

func page_check(board: StudyBoard, phone: Vector2i) -> void:
	for n in range(1, 31):
		open_board(board, phone, n)
		for id: String in board.tray_ids(0):
			board._select(id)
			var anchor := board.rotate_rect()
			for turn in 4:
				board.rotate_selected(Vector3i(0, 0, 1))
				check(board.rotate_rect() == anchor, "Repeated turn anchor")
				board.hint = 3
				board._refresh()
				validate(board, "%d/B%02d/%s/%d" % [phone.x,n,id,turn])
			board.hint = 0

func _render() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		printerr("Supply the output directory for the study frames.")
		quit(1)
		return
	output = args[0]
	DirAccess.make_dir_recursive_absolute(output)
	for width in [320, 390]:
		var phone := Vector2i(width, 568 if width == 320 else 844)
		var view := surface(phone)
		var native := NativeBoard.new()
		native.size = phone
		view.add_child(native)
		open_board(native, phone, 29)
		orient(native, "B")
		orient(native, "C")
		native.hint = 1
		native._refresh()
		save(await photo(view), "%d-native" % width)
		view.remove_child(native)
		native.free()
		var board := StudyBoard.new()
		board.art = StudyPaint.new()
		board.size = phone
		view.add_child(board)
		page_check(board, phone)
		open_board(board, phone, 2)
		board._select("B")
		board._refresh()
		save(await photo(view), "%d-selected" % width)
		orient(board, "B")
		save(await photo(view), "%d-turned" % width)
		open_board(board, phone, 29)
		orient(board, "B")
		save(await photo(view), "%d-middle" % width)
		orient(board, "C")
		save(await photo(view), "%d-edge" % width)
		board.hint = 1
		board._refresh()
		validate(board, "hint and edge")
		save(await photo(view), "%d-fit" % width)
		board.hint = 0
		board._refresh()
		var start := board.tray_slot(2, 3).get_center()
		board._pointer_down(start, -1)
		board._pointer_move(start + Vector2(-12, -24))
		board._pointer_move(start + Vector2(-24, -56))
		check(board.held_id == "C" and not board.target("Rotate").visible and not board.target("Straighten").visible, "Lift hides controls")
		save(await photo(view), "%d-drag" % width)
		view.queue_free()
		await process_frame
	for problem in problems:
		printerr(problem)
	print("Bridge rotation artboards: ", problems.size(), " errors")
	quit(0 if problems.is_empty() else 1)
