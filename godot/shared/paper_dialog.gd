extends RefCounted

const PAPER := preload("res://assets/guides/warm-paper.jpg")
const LEATHER := preload("res://assets/packing-play/leather.png")
const LEATHER_PRIMARY := Rect2(0, 160, 512, 75)
const DIM := Color("#1e241c8d")
const INK := Color("#573926")
const CREAM := Color("#fff2d3")
const RETURN_LABEL := "返回游戏"

static var _enamel := _make_enamel()


static func _make_enamel() -> GradientTexture2D:
	var gradient := Gradient.new()
	gradient.colors = PackedColorArray([Color("#3c6560"), Color("#244440")])
	var texture := GradientTexture2D.new()
	texture.gradient = gradient
	texture.fill_to = Vector2.DOWN
	return texture


static func surface(canvas: CanvasItem, box: Rect2, opacity := 1.0) -> void:
	rounded(canvas, box, Color("#edcd9b"), Color("#9b734a"), 14, true, opacity)
	textured_round(canvas, box.grow(-2), PAPER, 12, Color(1, 1, 1, 0.82 * opacity))
	rounded(canvas, box.grow(-4), Color.TRANSPARENT, Color("#a17c4d9e"), 11, false, opacity)


static func title_plate(canvas: CanvasItem, center: Vector2, extent: Vector2) -> void:
	var title := Rect2(center - extent / 2.0, extent)
	rounded(canvas, title, Color("#244440"), Color("#a67d4c"), 7)
	textured_round(canvas, title.grow(-1), _enamel, 6)
	rounded(canvas, title.grow(-3), Color.TRANSPARENT, Color("#efca8a6a"), 5)
	for peg in [title.position.x + 10, title.end.x - 10]:
		canvas.draw_circle(Vector2(peg, center.y), 2.6, Color("#7d5535"), true, -1, true)
		canvas.draw_circle(Vector2(peg - 0.4, center.y - 0.4), 1.7, Color("#dab67e"), true, -1, true)


static func close_button(canvas: CanvasItem, center: Vector2, side: float, pressed: bool) -> void:
	rounded(canvas, Rect2(center - Vector2.ONE * side / 2, Vector2.ONE * side),
		Color("#dfb988") if pressed else Color("#f3d9ab"), Color("#9b734a"), 5)
	for direction in [-1.0, 1.0]:
		var tip := Vector2(6, 6 * direction)
		canvas.draw_line(center - tip, center + tip, INK, 1.4, true)


static func leather_button(canvas: CanvasItem, box: Rect2, pressed: bool, opacity := 1.0) -> void:
	var edge_scale := minf(box.size.x / LEATHER_PRIMARY.size.x, box.size.y / LEATHER_PRIMARY.size.y)
	var xs := [0.0, 42.0, LEATHER_PRIMARY.size.x - 42.0, LEATHER_PRIMARY.size.x]
	var ys := [0.0, 30.0, LEATHER_PRIMARY.size.y - 30.0, LEATHER_PRIMARY.size.y]
	var dx := [box.position.x, box.position.x + 42 * edge_scale, box.end.x - 42 * edge_scale, box.end.x]
	var dy := [box.position.y, box.position.y + 30 * edge_scale, box.end.y - 30 * edge_scale, box.end.y]
	var tint := Color(Color("#d8b78d") if pressed else Color.WHITE, opacity)
	for row in 3:
		for column in 3:
			var source := Rect2(LEATHER_PRIMARY.position + Vector2(xs[column], ys[row]),
				Vector2(xs[column + 1] - xs[column], ys[row + 1] - ys[row]))
			var target := Rect2(dx[column], dy[row], dx[column + 1] - dx[column], dy[row + 1] - dy[row])
			if target.has_area():
				canvas.draw_texture_rect_region(LEATHER, target, source, tint)


static func rounded(canvas: CanvasItem, rect: Rect2, fill: Color, border: Color, radius: int, shadow := false,
		opacity := 1.0) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = Color(fill, fill.a * opacity)
	style.border_color = Color(border, border.a * opacity)
	style.set_border_width_all(1)
	style.set_corner_radius_all(radius)
	if shadow:
		style.shadow_color = Color(Color("#3b241b"), 69.0 / 255.0 * opacity)
		style.shadow_size = 4
		style.shadow_offset.y = 2
	canvas.draw_style_box(style, rect)


static func textured_round(canvas: CanvasItem, rect: Rect2, texture: Texture2D, radius: float,
		tint := Color.WHITE) -> void:
	var rim := Vector2.ONE * radius
	var corners := [rect.position + rim, Vector2(rect.end.x - radius, rect.position.y + radius),
		rect.end - rim, Vector2(rect.position.x + radius, rect.end.y - radius)]
	var points := PackedVector2Array()
	var uvs := PackedVector2Array()
	for i in 4:
		for j in 7:
			var point: Vector2 = corners[i] + Vector2.from_angle(-PI + (i + j / 6.0) * PI / 2.0) * radius
			points.append(point)
			uvs.append((point - rect.position) / rect.size)
	canvas.draw_polygon(points, PackedColorArray([tint]), uvs, texture)
