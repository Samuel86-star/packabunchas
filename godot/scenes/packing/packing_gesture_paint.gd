extends Control
## Read-only, one-shot gesture ink, above the board's pocket/bay canvases.
## All geometry is a snapshot in board-local coordinates. The owner cancels on
## the first real press, paging, layout changes or loss of foreground. This
## layer never receives input, owns a game attempt, or writes a save.

signal finished

const Art := preload("res://scenes/packing/packing_board_art.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const FONT := preload("res://assets/star-journal.ttf")
const DRAG_DURATION := 1.8
const TAP_DURATION := 1.1
const ROTATION_START := 0.36
const ROTATION_DURATION := 0.24

var elapsed := 0.0
var reduced := false
var _spec: Dictionary = {}


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	focus_mode = Control.FOCUS_NONE
	set_process(false)
	hide()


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


func stop() -> void:
	set_process(false)
	hide()
	elapsed = 0.0
	_spec = {}
	queue_redraw()


## Deterministic capture hook: seeking pauses the live clock, never the game.
func seek(seconds: float) -> void:
	if _spec.is_empty():
		return
	set_process(false)
	elapsed = maxf(0.0, seconds)
	visible = reduced or elapsed < duration()
	queue_redraw()


func duration() -> float:
	return TAP_DURATION if str(_spec.get("kind", "")) in ["rotate", "turnCabin", "holdCabin"] else DRAG_DURATION


func _process(delta: float) -> void:
	elapsed += delta
	if elapsed >= duration():
		# Keep the immutable spec only for capture/replay inspection. A new start
		# always resets its clock; nothing loops or resumes in the background.
		set_process(false)
		hide()
		finished.emit()
	queue_redraw()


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
		Art._dashes(self, points, Color("#ffe7b1", alpha), 1.6 * unit, 5.0 * unit, 3.5 * unit)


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
	Art._dashes(self, points, Color("#967044", 0.76 * alpha), 1.4 * unit, 5.5 * unit, 3.5 * unit)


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


func _draw_hand(tip: Vector2, unit: float, alpha: float, press: float) -> void:
	var local := PackedVector2Array([
		Vector2(0, 0), Vector2(2, -1.2), Vector2(4, 0), Vector2(9, 12),
		Vector2(10, 9.5), Vector2(12, 9), Vector2(15, 13), Vector2(16, 11),
		Vector2(18, 11), Vector2(21, 15), Vector2(22, 13), Vector2(24, 14),
		Vector2(27, 19), Vector2(28, 24), Vector2(25, 30), Vector2(21, 34),
		Vector2(13, 29), Vector2(7, 25), Vector2(2, 22), Vector2(-3, 18),
		Vector2(-3, 16), Vector2(-1, 15), Vector2(6, 18), Vector2(-1, 3)])
	var points := PackedVector2Array()
	var shadow := PackedVector2Array()
	for point in local:
		points.append(tip + point * unit * (1.0 - 0.055 * press))
		shadow.append(tip + (point + Vector2(0.6, 1.5)) * unit)
	draw_colored_polygon(shadow, Color("#4e3524", 0.15 * alpha))
	draw_colored_polygon(points, Color("#edc79b", alpha))
	points.append(points[0])
	draw_polyline(points, Color("#886344", alpha), 1.2 * unit, true)
	draw_line(tip + Vector2(20.5, 33) * unit, tip + Vector2(25, 28.5) * unit,
		Color("#486b5c", alpha), 3.5 * unit, true)
	draw_line(tip + Vector2(2, 2) * unit, tip + Vector2(3, 5) * unit,
		Color("#fff0d2", 0.7 * alpha), 1.1 * unit, true)


static func bubble_text(state: String) -> String:
	return {"replay": "再看一遍", "share": "分享可看", "empty": "本关额度用完"}.get(state, "")


## Bubble sits inside the existing toolbar's vertical span; only the right
## edge may overhang its leather. The returned rectangle is the exact paper
## body, suitable for extending the existing Hint target without a new focus.
static func bubble_rect(state: String, lamp_center: Vector2, unit: float, right_edge: float) -> Rect2:
	var copy := bubble_text(state)
	if copy.is_empty():
		return Rect2()
	var width := CanvasText.width(FONT, copy, 12 * unit, 2.0) + 12 * unit
	return Rect2(minf(lamp_center.x + 8 * unit, right_edge - width), lamp_center.y - 16 * unit, width, 20 * unit)


static func draw_toolbar_mark(canvas: CanvasItem, state: String, lamp_center: Vector2,
		bubble: Rect2, unit: float, free_count := 1) -> void:
	if not bubble_text(state).is_empty() and bubble.has_area():
		_draw_bubble(canvas, state, lamp_center, bubble, unit)
		return
	if state not in ["free", "video", "claim"]:
		return
	var at := lamp_center + Vector2(13, -7) * unit
	canvas.draw_line(lamp_center + Vector2(3, -8) * unit, at, Color("#b68a4f"), unit, true)
	canvas.draw_circle(at + Vector2(0, 1) * unit, 9.5 * unit, Color("#533a2680"), true, -1, true)
	canvas.draw_circle(at, 9.5 * unit, Color("#e5c17d"), true, -1, true)
	canvas.draw_arc(at, 9.5 * unit, 0, TAU, 40, Color("#815a30"), unit, true)
	canvas.draw_arc(at, 7.6 * unit, 0, TAU, 40, Color("#fff0c9"), 0.7 * unit, true)
	if state == "free":
		_draw_centered_copy(canvas, str(free_count), at, 13 * unit, Color("#503923"))
	elif state == "claim":
		canvas.draw_circle(at, 3.1 * unit, Color("#fff1bb"), true, -1, true)
		canvas.draw_arc(at, 3.4 * unit, 0, TAU, 24, Color("#ab7e3c"), 0.8 * unit, true)
	else:
		canvas.draw_circle(at, 6.7 * unit, Color("#5b472c"), true, -1, true)
		canvas.draw_colored_polygon(PackedVector2Array([at + Vector2(-1.8, -3.4) * unit,
			at + Vector2(3.6, 0) * unit, at + Vector2(-1.8, 3.4) * unit]), Color("#fff0c9"))
		for y in [-3.5, 0.0, 3.5]:
			canvas.draw_rect(Rect2(at + Vector2(-4.9, y - 0.6) * unit, Vector2(1.1, 1.2) * unit), Color("#edce91"))


static func _draw_bubble(canvas: CanvasItem, state: String, lamp_center: Vector2, box: Rect2, unit: float) -> void:
	var empty := state == "empty"
	# Empty really loses paper/edge contrast, while its words keep a dark ink.
	var fill := Color("#cbbd9d") if empty else Color("#f1dfb9")
	var edge := Color("#948467") if empty else Color("#a47b48")
	var ink := Color("#564b3c") if empty else Color("#503a26")
	var tail_x := clampf(lamp_center.x + 9 * unit, box.position.x + 4 * unit, box.end.x - 12 * unit)
	var tip := Vector2(lamp_center.x + 6 * unit, box.end.y + 5 * unit)
	var tail := PackedVector2Array([Vector2(tail_x, box.end.y - 3 * unit), tip,
		Vector2(tail_x + 9 * unit, box.end.y - 3 * unit)])
	canvas.draw_colored_polygon(tail, fill)
	canvas.draw_polyline(PackedVector2Array([tail[0], tail[1], tail[2]]), edge, unit, true)
	var paper := StyleBoxFlat.new()
	paper.bg_color = fill
	paper.border_color = edge
	paper.set_border_width_all(maxi(1, roundi(unit)))
	paper.set_corner_radius_all(roundi(7 * unit))
	canvas.draw_style_box(paper, box)
	# Two short edge fibres provide paper character without a noisy overlay.
	canvas.draw_line(box.position + Vector2(8, 2.2) * unit,
		box.position + Vector2(24, 2.2) * unit, Color("#fff5d5", 0.24 if empty else 0.50), 0.6 * unit, true)
	_draw_centered_copy(canvas, bubble_text(state), box.get_center(), 12 * unit, ink)


static func _draw_centered_copy(canvas: CanvasItem, copy: String, at: Vector2, font_size: float, ink: Color) -> void:
	var density := CanvasText.raster(canvas)
	var pixels := maxi(1, roundi(font_size * density))
	var bounds := CanvasText.ink_bounds(FONT, copy, pixels)
	canvas.draw_set_transform_matrix(Transform2D(0.0, Vector2.ONE / density, 0.0, at))
	canvas.draw_string(FONT, -bounds.get_center(), copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, ink)
	canvas.draw_set_transform_matrix(Transform2D.IDENTITY)
