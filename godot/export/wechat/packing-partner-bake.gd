extends SceneTree
## Export-only CPU recorder. The production draw functions below are inserted by
## packing-export.mjs; SVG rasterization uses Godot's bundled native rasterizer.
const CELL := 43.0
const DENSITY := 80.0
const PAD := 13

class RasterCanvas extends RefCounted:
	var image: Image
	var logical: Vector2
	var commands := PackedStringArray()
	var shadows := true

	func _init(pixels: Vector2i, scale: float) -> void:
		image = Image.create(pixels.x, pixels.y, false, Image.FORMAT_RGBA8)
		image.fill(Color.TRANSPARENT)
		logical = Vector2(pixels) / scale

	func flush() -> void:
		if commands.is_empty():
			return
		var svg := '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %f %f">%s</svg>' % [image.get_width(), image.get_height(), logical.x, logical.y, "".join(commands)]
		var layer := Image.new()
		assert(layer.load_svg_from_string(svg) == OK, "Packing SVG raster failed")
		image.blend_rect(layer, Rect2i(Vector2i.ZERO, layer.get_size()), Vector2i.ZERO)
		commands.clear()

	func points_text(points: PackedVector2Array) -> String:
		var items := PackedStringArray()
		for point in points:
			items.append("%f,%f" % [point.x, point.y])
		return " ".join(items)

	func draw_colored_polygon(points: PackedVector2Array, color: Color) -> void:
		commands.append('<polygon points="%s" fill="#%s" fill-opacity="%f"/>' % [points_text(points), color.to_html(false), color.a])

	func draw_multiline(points: PackedVector2Array, color: Color, width: float, _aa := false) -> void:
		var lines := PackedStringArray()
		for i in range(0, points.size(), 2):
			lines.append("M%f,%fL%f,%f" % [points[i].x, points[i].y, points[i + 1].x, points[i + 1].y])
		commands.append('<path d="%s" fill="none" stroke="#%s" stroke-opacity="%f" stroke-width="%f"/>' % [" ".join(lines), color.to_html(false), color.a, width])

	func draw_arc(center: Vector2, radius: float, from: float, to: float, count: int, color: Color, width: float, _aa := false) -> void:
		var points := PackedVector2Array()
		for i in count - 1:
			for j in [i, i + 1]:
				var angle := lerpf(from, to, float(j) / (count - 1))
				points.append(center + Vector2(cos(angle), sin(angle)) * radius)
		draw_multiline(points, color, width)

	func draw_texture_rect(texture: Texture2D, rect: Rect2, _tile: bool, _color: Color) -> void:
		flush()
		var body := texture.get_image()
		body.clear_mipmaps()
		var ratio := Vector2(image.get_size()) / logical
		var target := Vector2i((rect.size * ratio).round())
		if body.get_size() != target:
			body.resize(target.x, target.y, Image.INTERPOLATE_LANCZOS)
		image.blend_rect(body, Rect2i(Vector2i.ZERO, body.get_size()), Vector2i((rect.position * ratio).round()))

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	_cloth_image = Image.load_from_file(args[0])
	var levels: Array = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	var manifest := {}
	for level: Dictionary in levels:
		for piece: Dictionary in level.pieces:
			var first := int(level.id) == 1
			var pigment := _pigment(piece, first)
			for turn in 4:
				var cells := shape(piece, turn)
				var name := _fabric_path(cells, pigment)
				if manifest.has(name):
					if level.id not in manifest[name].levels:
						manifest[name].levels.append(level.id)
					continue
				var geometry := _shape_geometry(cells)
				var pixels := Vector2i(Vector2(geometry.extent) * DENSITY) + Vector2i.ONE * PAD * 2
				var atlas := Image.create(pixels.x * 2, pixels.y * 2, false, Image.FORMAT_RGBA8)
				atlas.fill(Color.TRANSPARENT)
				for ghost in 2:
					var canvas := RasterCanvas.new(pixels, DENSITY / CELL)
					canvas.shadows = ghost == 0
					var origin := Vector2.ONE * PAD * CELL / DENSITY
					_draw_fabric(canvas, origin, CELL, geometry, pigment, 1.0)
					canvas.flush()
					atlas.blit_rect(canvas.image, Rect2i(Vector2i.ZERO, pixels), Vector2i(0, ghost * pixels.y))
					_draw_selection(canvas, origin, CELL, geometry, first)
					canvas.flush()
					atlas.blit_rect(canvas.image, Rect2i(Vector2i.ZERO, pixels), Vector2i(pixels.x, ghost * pixels.y))
				if atlas.save_png(args[2].path_join(name)) != OK:
					push_error("Could not write packing partner " + name)
					quit(1)
					return
				manifest[name] = {"tile": [pixels.x, pixels.y], "face": [geometry.face.x, geometry.face.y],
					"face_width": geometry.face_width, "levels": [level.id]}
	for happy in 2:
		var face := RasterCanvas.new(Vector2i(128, 128), 128.0 / CELL)
		_draw_face(face, Vector2.ONE * CELL * 0.5, CELL, 1.0, happy == 1)
		face.flush()
		assert(face.image.save_png(args[2].path_join("face-%d.png" % happy)) == OK)
	var output := FileAccess.open(args[2].path_join("manifest.tres"), FileAccess.WRITE)
	output.store_string('[gd_resource type="JSON" format=3]\n\n[resource]\ndata = ' + JSON.stringify(manifest) + '\n')
	output.close()
	print("Baked ", manifest.size(), " lossless packing partner atlases and 2 face overlays")
	quit()

@@NATIVE@@
