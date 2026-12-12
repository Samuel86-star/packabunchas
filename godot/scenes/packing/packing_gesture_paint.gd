extends "res://shared/gesture_paint.gd"
## Read-only, one-shot gesture ink, above the board's pocket/bay canvases.
## All geometry is a snapshot in board-local coordinates. The owner cancels on
## the first real press, paging, layout changes or loss of foreground. This
## layer never receives input, owns a game attempt, or writes a save.

const Art := preload("res://scenes/packing/packing_board_art.gd")
const DRAG_DURATION := 1.8
const TAP_DURATION := 1.1
const ROTATION_START := 0.36
const ROTATION_DURATION := 0.24


static func can_present(spec: Dictionary) -> bool:
	var kind := str(spec.get("kind", ""))
	var source: Rect2 = spec.get("source_rect", Rect2())
	var control: Rect2 = spec.get("control_rect", Rect2())
	if float(spec.get("unit", 1.0)) <= 0.0:
		return false
	if kind == "holdCabin":
		return control.has_area()
	if kind == "turnCabin":
		if not control.has_area():
			return false
		var groups: Array = spec.get("cabin_groups", [])
		if groups.is_empty():
			return false
		for group: Dictionary in groups:
			var cabin: Rect2 = group.get("rect", Rect2())
			if (not cabin.has_area() or int(group.get("turns", 0)) not in [-1, 1]
					or not group.get("parts") is Array):
				return false
			for part: Dictionary in group.get("parts", []):
				var box: Rect2 = part.get("rect", Rect2())
				if (not box.has_area() or not cabin.grow(0.01).encloses(box)
						or part.get("cells", []).is_empty()):
					return false
		return true
	if kind not in ["placement", "remove", "rotate"] or not source.has_area() or spec.get("cells", []).is_empty():
		return false
	if kind == "rotate":
		return control.has_area()
	var target: Rect2 = spec.get("target_rect", Rect2())
	if not target.has_area():
		return false
	var pocket: Rect2 = spec.get("pocket_rect", Rect2())
	return kind != "remove" or pocket.has_area()


func start(spec: Dictionary, reduced_motion := false) -> bool:
	stop()
	if not can_present(spec):
		return false
	_spec = spec.duplicate(true)
	reduced = reduced_motion
	elapsed = 0.0
	show()
	set_process(not reduced)
	queue_redraw()
	return true


func duration() -> float:
	return TAP_DURATION if str(_spec.get("kind", "")) in ["rotate", "turnCabin", "holdCabin"] else DRAG_DURATION


func _draw() -> void:
	if _spec.is_empty() or not visible:
		return
	var kind := str(_spec.kind)
	var unit := float(_spec.get("unit", 1.0))
	if kind in ["rotate", "turnCabin", "holdCabin"]:
		_paint_tap(kind, unit)
	else:
		_paint_drag(kind, unit)


func _paint_drag(kind: String, unit: float) -> void:
	var source: Rect2 = _spec.source_rect
	var target: Rect2 = _spec.target_rect
	var cells: Array[Vector2i] = []
	cells.assign(_spec.cells)
	var destination_cells: Array[Vector2i] = []
	destination_cells.assign(_spec.get("target_cells", cells))
	var fade := 1.0 if reduced else 1.0 - smoothstep(1.40, DRAG_DURATION, elapsed)
	# The receiving outline stays fixed while the paper and hand travel. The
	# pocket uses its complete slot area, never one partner-sized drop target.
	if kind == "remove":
		_draw_pocket_receiver(_spec.pocket_rect, unit, fade)
	else:
		_draw_shape_receiver(target, destination_cells, unit, fade)
	var t := 1.0 if reduced else smoothstep(0.32, 1.12, elapsed)
	var body := Rect2(source.position.lerp(target.position, t), source.size.lerp(target.size, t))
	var pigment: Color = _spec.get("pigment", Color("#c8b486"))
	if reduced or elapsed >= 0.24:
		_draw_paper(body, cells, pigment, 0.4 * fade)
	var contact := _contact_fraction(cells)
	var hand_at := source.position + source.size * contact if reduced else body.position + body.size * contact
	if not reduced and elapsed < 0.32:
		draw_source_pulse(self, source, cells, unit, 1.0 - elapsed / 0.32)
	_draw_hand(hand_at, unit, fade, 0.0)


func _paint_tap(kind: String, unit: float) -> void:
	var control: Rect2 = _spec.control_rect
	var at := control.get_center()
	var fade := 1.0 if reduced else 1.0 - smoothstep(0.76, TAP_DURATION, elapsed)
	var press := 0.0 if reduced else sin(PI * clampf(elapsed / ROTATION_START, 0.0, 1.0))
	if reduced or elapsed < ROTATION_START:
		draw_arc(at, minf(control.size.x, control.size.y) * 0.5 + (2.0 + press * 2.0) * unit,
			0, TAU, 48, Color("#e4bc76", 0.85 * fade), 1.5 * unit, true)
	# A quarter turn in 0.24 seconds: captures at .36/.44/.52/.60 show
	# 0/30/60/90 degrees, with each linked cabin's real direction below.
	# A lock tap has no moving partner or invented receiver outline.
	var angle := PI * 0.5 if reduced else PI * 0.5 * clampf((elapsed - ROTATION_START) / ROTATION_DURATION, 0.0, 1.0)
	if reduced or elapsed >= ROTATION_START:
		if kind == "rotate":
			var source: Rect2 = _spec.source_rect
			var cells: Array[Vector2i] = []
			cells.assign(_spec.cells)
			_draw_paper(source, cells, _spec.get("pigment", Color("#c8a2d7")),
				0.4 * fade, angle, source.get_center())
		elif kind == "turnCabin":
			for group: Dictionary in _spec.cabin_groups:
				var cabin: Rect2 = group.rect
				for part: Dictionary in group.parts:
					var cells: Array[Vector2i] = []
					cells.assign(part.cells)
					_draw_paper(part.rect, cells, part.get("pigment", Color("#c8b486")),
						0.4 * fade, angle * int(group.turns), cabin.get_center())
	# The fingertip is on the actual knob from the first frame. No touch on
	# the partner, imaginary knob, circular drag or generated input events.
	_draw_hand(at, unit, fade, press)


func _draw_paper(box: Rect2, cells: Array[Vector2i], pigment: Color, alpha: float,
		angle := 0.0, pivot := Vector2.ZERO) -> void:
	if cells.is_empty() or alpha <= 0.0:
		return
	var geometry := Art._shape_geometry(cells)
	var cell := box.size.x / float(geometry.extent.x)
	for outline: PackedVector2Array in geometry.outlines:
		var points := PackedVector2Array()
		for point in outline:
			var placed := box.position + point * cell
			points.append(pivot + (placed - pivot).rotated(angle))
		# Reuse the real organic silhouette, but deliberately omit faces,
		# stitches, internal grids and a second translucent partner texture.
		var paper := pigment.lerp(Color("#f1e6cc"), 0.25)
		paper.a = alpha
		draw_colored_polygon(points, paper)


func _draw_shape_receiver(box: Rect2, cells: Array[Vector2i], unit: float, alpha: float) -> void:
	var geometry := Art._shape_geometry(cells)
	var cell := box.size.x / float(geometry.extent.x)
	for corners: PackedVector2Array in geometry.corners:
		# Fixed cell geometry distinguishes a landing area from organic paper.
		var points := Art._positioned(corners, box.position, cell)
		draw_dashes(self, points, Color("#ffe7b1", alpha), 1.6 * unit, 5.0 * unit, 3.5 * unit)


func _draw_pocket_receiver(box: Rect2, unit: float, alpha: float) -> void:
	var corners := PackedVector2Array([Vector2.ZERO, Vector2(box.size.x, 0), box.size, Vector2(0, box.size.y)])
	var points := PackedVector2Array()
	for i in corners.size():
		var p := corners[i]
		var previous := corners[posmod(i - 1, corners.size())]
		var next := corners[(i + 1) % corners.size()]
		var radius := minf(8 * unit, minf(box.size.x, box.size.y) * 0.2)
		var start_point := p + (previous - p).normalized() * radius
		var end_point := p + (next - p).normalized() * radius
		for segment in 7:
			var t := segment / 6.0
			points.append(box.position + start_point * (1 - t) * (1 - t) + p * 2 * (1 - t) * t + end_point * t * t)
	draw_dashes(self, points, Color("#967044", 0.76 * alpha), 1.4 * unit, 5.5 * unit, 3.5 * unit)


static func draw_source_pulse(canvas: CanvasItem, box: Rect2, cells: Array[Vector2i], unit: float, alpha: float) -> void:
	var geometry := Art._shape_geometry(cells)
	for outline: PackedVector2Array in geometry.outlines:
		var path := Art._positioned(outline, box.position, box.size.x / float(geometry.extent.x))
		path.append(path[0])
		canvas.draw_polyline(path, Color("#f3cf8d", 0.8 * alpha), 2.1 * unit, true)


static func _contact_fraction(cells: Array[Vector2i]) -> Vector2:
	var geometry := Art._shape_geometry(cells)
	# Put the tip inside an occupied cell, never in the concavity of an L.
	var contact := Vector2(cells[0]) + Vector2(0.72, 0.3)
	return contact / Vector2(geometry.extent)
