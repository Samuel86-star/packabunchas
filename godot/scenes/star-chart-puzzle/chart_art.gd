extends RefCounted
## Paint helpers shared by the live board, tray and overlays.

const CanvasText := preload("res://shared/canvas_text.gd")
const PLAY := "res://assets/chart-play/"
const SIGNAL := "res://assets/signal-play/"
const INK := Color("#241c14")
const MUTED := Color("#513925")
const IVORY := Color("#f4e6cb")
const COPPER := Color("#c88a36")
const HINT := Color("#3c8b84")
const GOLD := Color("#efd18a")

var data: Dictionary
var background: Dictionary
var picture: Texture2D
var _regions: Dictionary = {}
var _textures: Dictionary = {}
var _outlines: Dictionary = {}
var _edge_offsets: Dictionary = {}
var _uv: Dictionary = {}
var _ink_bounds: Dictionary = {}
var _step := Vector2.ONE
var _body_font: Font
var _strong_font: FontVariation
var _width_font: Font
var _frame_inset := 14.0
var _shadow := StyleBoxFlat.new()


func _init() -> void:
	var manifest := load(PLAY + "art.tres") as JSON
	if manifest != null:
		data = manifest.data
		background = data.background
		for asset in data.ui.assets:
			_regions[asset.id] = asset.get("sliceLTRB", [])
			if asset.id == "chart_brass_frame":
				_frame_inset = float(asset.apertureInsetsLTRB[0])
	var journal := load(PLAY + "journal.ttf") as FontFile
	var fallback := _pixel_font(preload("res://assets/star-journal.ttf"))
	_body_font = fallback if journal == null else _pixel_font(journal)
	if _body_font != fallback:
		_body_font.fallbacks = [fallback]
	_width_font = _pixel_font(preload("res://assets/storybook-display.ttf"))
	_strong_font = FontVariation.new()
	_strong_font.base_font = _body_font
	_strong_font.variation_embolden = 0.32
	_shadow.bg_color = Color.TRANSPARENT


static func _pixel_font(source: FontFile) -> FontFile:
	var font := source.duplicate() as FontFile
	font.generate_mipmaps = false
	font.oversampling = 1.0
	font.hinting = TextServer.HINTING_NORMAL
	font.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	font.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	return font


func configure(puzzle: Dictionary) -> void:
	picture = texture(str(puzzle.image).get_basename())
	_step = Vector2(1.0 / float(puzzle.cols), 1.0 / float(puzzle.rows))
	_outlines.clear()
	_edge_offsets.clear()
	_uv.clear()
	for piece in puzzle.pieces:
		var id: String = piece.id
		var offsets := PackedInt32Array()
		var outline := _path(piece, offsets)
		_outlines[id] = outline
		_edge_offsets[id] = offsets
		var coords := PackedVector2Array()
		for t in outline:
			coords.append((t + Vector2(0.5 + float(piece.col), 0.5 + float(piece.row))) / Vector2(puzzle.cols, puzzle.rows))
		_uv[id] = coords


func texture(name: String, prefix := PLAY) -> Texture2D:
	var path := prefix + name + ".png"
	if not _textures.has(path):
		_textures[path] = load(path) as Texture2D
	return _textures[path]


func plate(canvas: CanvasItem, key: String, box: Rect2, cap := 1.0, tint := Color.WHITE,
		prefix := PLAY, custom: Array = []) -> void:
	var img := texture(key, prefix)
	var cuts: Array = custom if not custom.is_empty() else _regions.get(key, [])
	if cuts.is_empty():
		canvas.draw_texture_rect(img, box, false, tint)
		return
	var w := float(img.get_width())
	var h := float(img.get_height())
	var first := Vector2(cuts[0], cuts[1])
	var last := Vector2(cuts[2], cuts[3])
	var fit := cap * minf(1.0, minf(box.size.x / maxf(1.0, cap * (first.x + last.x) + 1),
		box.size.y / maxf(1.0, cap * (first.y + last.y) + 1)))
	var x := [0.0, first.x, w - last.x, w]
	var y := [0.0, first.y, h - last.y, h]
	var dx := [0.0, first.x * fit, box.size.x - last.x * fit, box.size.x]
	var dy := [0.0, first.y * fit, box.size.y - last.y * fit, box.size.y]
	for row in 3:
		for col in 3:
			var from := Rect2(x[col], y[row], x[col + 1] - x[col], y[row + 1] - y[row])
			var to := Rect2(box.position + Vector2(dx[col], dy[row]),
				Vector2(dx[col + 1] - dx[col], dy[row + 1] - dy[row]))
			canvas.draw_texture_rect_region(img, to, from, tint, false, true)


func shadow(canvas: CanvasItem, box: Rect2, radius: int, opacity: float, down := 2) -> void:
	_shadow.set_corner_radius_all(radius)
	_shadow.shadow_color = Color(0.095, 0.054, 0.035, opacity)
	_shadow.shadow_size = down + 3
	_shadow.shadow_offset = Vector2(0.6, down)
	canvas.draw_style_box(_shadow, box)


func frame(canvas: CanvasItem, box: Rect2, rim: float) -> void:
	plate(canvas, "chart_brass_frame", box, rim / _frame_inset)


func ink(canvas: CanvasItem, copy: String, box: Rect2, size: float, color := INK,
		left := false, count := false, strong := false) -> Rect2:
	var physical := CanvasText.physical_transform(canvas)
	var raster := physical.get_scale().abs().x
	var font := _font(count, strong)
	var pixels := _fit_ink(font, copy, size, box.size.x, raster)
	return _draw_ink(canvas, font, copy, box, pixels, color, left, physical, raster)


func ink_stack(canvas: CanvasItem, box: Rect2, lines: Array[Dictionary], gap: float,
		left := false) -> void:
	var physical := CanvasText.physical_transform(canvas)
	var raster := physical.get_scale().abs().x
	var stack_height := gap * (lines.size() - 1)
	var rows: Array[Dictionary] = []
	for line in lines:
		var font := _font(line.get("count", false), line.get("strong", false))
		var pixels := _fit_ink(font, line.copy, line.size, box.size.x, raster)
		var height := _bounds(font, line.copy, pixels).size.y / raster
		rows.append({"font": font, "pixels": pixels, "height": height})
		stack_height += height
	var y := box.get_center().y - stack_height * 0.5
	for i in rows.size():
		var row := rows[i]
		var line := lines[i]
		var band := Rect2(box.position.x, y, box.size.x, row.height)
		_draw_ink(canvas, row.font, line.copy, band, row.pixels, line.color, left, physical, raster)
		y += row.height + gap


func _font(count: bool, strong: bool) -> Font:
	return _width_font if count else (_strong_font if strong else _body_font)


func _fit_ink(font: Font, copy: String, size: float, width: float, raster: float) -> int:
	var pixels := maxi(1, roundi(size * raster))
	var limit := width * raster
	var ink_width_px := _bounds(font, copy, pixels).size.x
	while ink_width_px > limit and pixels > 1:
		pixels = maxi(1, mini(pixels - 1, floori(pixels * limit / ink_width_px)))
		ink_width_px = _bounds(font, copy, pixels).size.x
	return pixels


func _draw_ink(canvas: CanvasItem, font: Font, copy: String, box: Rect2, pixels: int,
		color: Color, left: bool, physical: Transform2D, raster: float) -> Rect2:
	var bounds := _bounds(font, copy, pixels)
	if not bounds.has_area():
		return Rect2()
	var center := bounds.get_center()
	if left:
		center.x = bounds.position.x
	var point := Vector2(box.position.x if left else box.get_center().x, box.get_center().y) - center / raster
	var pixel_origin := CanvasText.draw_pixel_aligned(canvas, font, copy, point, pixels, color, physical)
	return Rect2(physical.affine_inverse() * (pixel_origin + bounds.position), bounds.size / raster)


func _bounds(font: Font, copy: String, pixels: int) -> Rect2:
	var key := [font, copy, pixels]
	if not _ink_bounds.has(key):
		_ink_bounds[key] = CanvasText.ink_bounds(font, copy, pixels)
	return _ink_bounds[key]


func ink_width(canvas: CanvasItem, copy: String, size: float) -> float:
	var raster := CanvasText.physical_transform(canvas).get_scale().abs().x
	return _bounds(_body_font, copy, maxi(1, roundi(size * raster))).size.x / raster


func group(canvas: CanvasItem, copy: String, box: Rect2, size: float, color: Color, icon: String, tint: Color) -> void:
	var label_width := ink_width(canvas, copy, size)
	var image := texture(icon, SIGNAL)
	var extent := Vector2(image.get_size()) * (14.0 / maxf(image.get_width(), image.get_height()))
	var start := box.get_center().x - (extent.x + 5 + label_width) * 0.5
	canvas.draw_texture_rect(image, Rect2(Vector2(start, box.get_center().y - extent.y / 2.0), extent), false, tint)
	ink(canvas, copy, Rect2(start + extent.x + 5, box.position.y, label_width + 1, box.size.y), size, color, true)


func trace(id: String, at: Vector2, unit: float, angle := 0.0) -> PackedVector2Array:
	var points := PackedVector2Array()
	for point in _outlines[id]:
		points.append(at + (point * unit).rotated(angle))
	return points


func seam(id: String, edge: int, at: Vector2, unit: float) -> PackedVector2Array:
	var bounds: PackedInt32Array = _edge_offsets[id]
	var outline: PackedVector2Array = _outlines[id]
	var points := outline.slice(bounds[edge], bounds[edge + 1] + 1)
	for i in points.size():
		points[i] = at + points[i] * unit
	return points


func piece(canvas: CanvasItem, id: String, at: Vector2, unit: float, angle: float,
		opacity := 1.0, edge := Color.TRANSPARENT, width := 0.8, crop := Rect2(), lifted := false,
		shadow_drop := 2.2) -> void:
	var points := trace(id, at, unit, angle)
	var uv: PackedVector2Array = _uv[id]
	var tint := Color(1, 1, 1, opacity)
	if crop.has_area():
		var mask := PackedVector2Array([crop.position, Vector2(crop.end.x, crop.position.y),
			crop.end, Vector2(crop.position.x, crop.end.y)])
		var src: PackedVector2Array = _outlines[id]
		var origin := uv[0] - src[0] * _step
		for polygon in Geometry2D.intersect_polygons(points, mask):
			if polygon.size() < 3 or Geometry2D.triangulate_polygon(polygon).is_empty():
				continue
			var coords := PackedVector2Array()
			for point in polygon:
				coords.append(origin + (point - at).rotated(-angle) / unit * _step)
			canvas.draw_polygon(polygon, PackedColorArray([tint]), coords, picture)
		return
	if lifted:
		var silhouette := points.duplicate()
		for i in silhouette.size():
			silhouette[i] += Vector2(0.8, shadow_drop)
		if shadow_drop > 2.2:
			line(canvas, silhouette, Color(0.18, 0.09, 0.044, 0.10 * opacity), 3.0)
		canvas.draw_colored_polygon(silhouette, Color(0.18, 0.09, 0.044, 0.24 * opacity))
	canvas.draw_polygon(points, PackedColorArray([tint]), uv, picture)
	if edge.a > 0:
		line(canvas, points, Color(edge, edge.a * opacity), width)


static func line(canvas: CanvasItem, points: PackedVector2Array, color: Color, width: float) -> void:
	var closed := points.duplicate()
	closed.append(points[0])
	canvas.draw_polyline(closed, color, width, true)


static func dash(canvas: CanvasItem, points: PackedVector2Array, color: Color, accent := false) -> void:
	var distance := 0.0
	for i in points.size():
		var from := points[i]
		var to := points[(i + 1) % points.size()]
		var length := from.distance_to(to)
		var step := 0.0
		while step < length:
			var phase := fposmod(distance + step, 8)
			var end := minf(length, step + (5.0 - phase if phase < 5 else 8.0 - phase))
			# Avoid a zero-length iteration from floating point rounding.
			if end <= step + 0.0001:
				end = minf(length, step + 0.001)
			if phase < 5:
				canvas.draw_line(from.lerp(to, step / length), from.lerp(to, end / length), color, 1.65, true)
			elif accent and phase < 5.05:
				canvas.draw_circle(from.lerp(to, end / length), 0.65, Color(GOLD, color.a), true, -1, true)
			step = end
		distance += length


static func _path(piece: Dictionary, offsets: PackedInt32Array) -> PackedVector2Array:
	var points := PackedVector2Array([Vector2(-0.5, -0.5)])
	var edges: Array[String] = ["top", "right", "bottom", "left"]
	var starts := [Vector2(-0.5, -0.5), Vector2(0.5, -0.5), Vector2(0.5, 0.5), Vector2(-0.5, 0.5)]
	var dirs := [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]
	for i in 4:
		offsets.append(points.size() - 1)
		var p: Vector2 = starts[i]
		var tangent: Vector2 = dirs[i]
		var normal := Vector2(tangent.y, -tangent.x) * int(piece.edges[edges[i]])
		points.append(p + tangent * 0.35)
		if normal != Vector2.ZERO:
			_curve(points, p + tangent * 0.44, p + tangent * 0.39 + normal * 0.04, p + tangent * 0.39 + normal * 0.10)
			_curve(points, p + tangent * 0.39 + normal * 0.23, p + tangent * 0.61 + normal * 0.23, p + tangent * 0.61 + normal * 0.10)
			_curve(points, p + tangent * 0.61 + normal * 0.04, p + tangent * 0.56, p + tangent * 0.65)
		else:
			points.append(p + tangent * 0.65)
		if i < 3:
			points.append(p + tangent)
	offsets.append(points.size() - 1)
	return points


static func _curve(points: PackedVector2Array, a: Vector2, b: Vector2, end: Vector2) -> void:
	var start := points[points.size() - 1]
	for i in range(1, 9):
		points.append(start.bezier_interpolate(a, b, end, float(i) / 8.0))
