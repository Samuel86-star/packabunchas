@abstract
extends Control
## Shared by the one-shot gestures and toolbar marks. Keep station artwork
## on the concrete painter so opening another board never loads Packing.

signal finished

const CanvasText := preload("res://shared/canvas_text.gd")
const FONT := preload("res://assets/star-journal.ttf")

var elapsed := 0.0
var reduced := false
var _spec: Dictionary = {}


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	focus_mode = Control.FOCUS_NONE
	set_process(false)
	hide()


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


@abstract func duration() -> float


func _process(delta: float) -> void:
	elapsed += delta
	if elapsed >= duration():
		# Keep the immutable spec only for capture/replay inspection. A new start
		# always resets its clock; nothing loops or resumes in the background.
		set_process(false)
		hide()
		finished.emit()
	queue_redraw()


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


static func draw_dashes(canvas: CanvasItem, points: PackedVector2Array, color: Color, width: float,
		dash: float, gap: float) -> void:
	var segments := PackedVector2Array()
	var traveled := 0.0
	for i in points.size():
		var a := points[i]
		var b := points[(i + 1) % points.size()]
		var length := a.distance_to(b)
		var at := 0.0
		while at < length:
			var phase := fposmod(traveled, dash + gap)
			var drawing := phase < dash
			var step := minf(length - at, (dash if drawing else dash + gap) - phase)
			if step < 0.0001:
				step = minf(0.0001, length - at)
			if drawing and length > 0:
				segments.append(a.lerp(b, at / length))
				segments.append(a.lerp(b, (at + step) / length))
			at += step
			traveled += step
	if not segments.is_empty():
		canvas.draw_multiline(segments, color, width, true)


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
