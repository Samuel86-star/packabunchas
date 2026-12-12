extends RefCounted
## Shared desk objects. Callers own 320/390 design-space layout, live state and text.
## Derived textures are cached in memory from packaged art; no new image/audio files.

const Paper := preload("res://shared/paper_dialog.gd")
const NinePatch := preload("res://shared/nine_patch.gd")
const THUMB := preload("res://assets/settings-compass-thumb.png")
const CREAM := Color("#ffead0")
static var _materials: Dictionary = {}


static func desk_lamp(canvas: CanvasItem, art, shelf: Rect2, phase := 0.0, compact_override := -1) -> void:
	if not shelf.has_area():
		return
	# A capsule narrows the available shelf, never the authored lamp itself.
	var view := shelf.size
	if canvas is Control and (canvas as Control).size.x > 0:
		view = (canvas as Control).size
	elif canvas.get_parent() is Control and (canvas.get_parent() as Control).size.x > 0:
		view = (canvas.get_parent() as Control).size
	var compact := view.y / maxf(view.x, 1.0) < 1.95 if compact_override < 0 else compact_override == 1
	var width := 66.0 if compact else 88.0
	var top := 6.0 if compact else 8.0
	var right := 9.0 if compact else 10.0
	var body: Texture2D = art.texture("lamp_body")
	var scale_factor := width / body.get_width()
	var origin := Vector2(shelf.end.x - right - width, shelf.position.y + top)
	var fixture := Rect2(origin, body.get_size() * scale_factor)
	var light: Texture2D = art.texture("desk_lamp_glow")
	var socket := Vector2(0.283, 0.869)
	var light_socket := Vector2(271, 72)
	var glow := Rect2(origin + fixture.size * socket - light_socket * scale_factor, light.get_size() * scale_factor)
	canvas.draw_texture_rect(light, glow, false, Color(1, 1, 1, 0.91 + 0.025 * sin(phase)))
	canvas.draw_texture_rect(body, fixture, false)
	canvas.draw_texture_rect(art.texture("lamp_wick"), fixture, false, Color(1, 1, 1, 0.88 + 0.025 * sin(phase)))


static func prepare_title_plaque(art) -> void:
	if not _materials.has("plaque"):
		_materials.plaque = _relief("plaque", art.texture("tray_plaque_brass"), Color("38291c"), Color("c89a5b"))
	if _materials.has("wood"):
		return
	var source := (art.texture("observatory_desk_clean") as Texture2D).get_image()
	if source == null or source.is_empty():
		return
	source.clear_mipmaps()
	if source.is_compressed():
		source.decompress()
	var scale := Vector2(source.get_size()) / Vector2(1440.0, 3116.0)
	var region := Rect2i(Vector2i((Vector2(315, 1080) * scale).round()),
		Vector2i((Vector2(360, 850) * scale).round()))
	region = region.intersection(Rect2i(Vector2i.ZERO, source.get_size()))
	if not region.has_area():
		return
	# Decode the atlas once, then convert and recolour only the small plank crop.
	var plank := source.get_region(region)
	plank.convert(Image.FORMAT_RGBA8)
	plank.rotate_90(CLOCKWISE)
	_materials.wood = _relief("wood-grain", ImageTexture.create_from_image(plank), Color("523c2a"), Color("866641"), true)


static func title_plaque(canvas: CanvasItem, art, box: Rect2, label: String, font_size := 19.0) -> void:
	prepare_title_plaque(art)
	art.shadow(canvas, box, 2, 0.52, 2)
	NinePatch.paint(canvas, _materials.plaque, box, Vector4(18, 8, 18, 8), Vector4(8, 3, 8, 3))
	Paper.textured_round(canvas, box.grow_individual(-7.5, -3, -7.5, -3), _materials.wood, 1.5)
	canvas.draw_line(box.position + Vector2(10, 4.3), Vector2(box.end.x - 10, box.position.y + 4.3), Color("b08d58"), 0.65, true)
	canvas.draw_line(Vector2(box.position.x + 10, box.end.y - 4.3), box.end - Vector2(10, 4.3), Color("45311f"), 0.65, true)
	for x in [box.position.x + 5.2, box.end.x - 5.2]:
		canvas.draw_line(Vector2(x, box.position.y + 2), Vector2(x, box.end.y - 2), Color("cfab6c"), 1.0, true)
		for y in [box.position.y + 2.8, box.end.y - 3.2]:
			canvas.draw_line(Vector2(x - 2.5, y), Vector2(x + 2.4, y), Color("a6804d"), 1.5, true)
	art.ink(canvas, label, box.grow_individual(-12, -1, -12, -1), font_size, Color("ffebc6"), false, true)


static func paper_sheet(canvas: CanvasItem, screen: Rect2, texture: Texture2D) -> void:
	if not screen.has_area():
		return
	var shadow := StyleBoxFlat.new()
	shadow.bg_color = Color.TRANSPARENT
	shadow.set_corner_radius_all(roundi(screen.size.x * 0.025))
	shadow.shadow_color = Color("#1a110e9e")
	shadow.shadow_size = 5
	shadow.shadow_offset = Vector2(-1.5, 3)
	canvas.draw_style_box(shadow, screen)
	Paper.rounded(canvas, screen, Color("fff4dc"), Color("c6a882"), roundi(screen.size.x * 0.025))
	if texture != null:
		Paper.textured_round(canvas, screen.grow(-0.35), texture, screen.size.x * 0.025)


static func paper_tag(canvas: CanvasItem, art, box: Rect2, label: String, kind: String,
		pressed := 0.0, selected := false, toggle := false, font_size := 14.0, alpha := 1.0, reduced_motion := false) -> void:
	var face := box
	face.position.y += 0.0 if reduced_motion else 1.7 * pressed
	art.shadow(canvas, face, 1, (0.40 - 0.14 * pressed) * alpha, 1)
	var points := PackedVector2Array([face.position + Vector2(0.5, face.size.y * 0.38),
		face.position + Vector2(5.8, 1.8), Vector2(face.end.x - 2, face.position.y + 0.3),
		face.end - Vector2(0.4, 2), Vector2(face.position.x + 5.6, face.end.y - 0.4),
		face.position + Vector2(0.5, face.size.y * 0.65)])
	var uv := PackedVector2Array()
	for point in points:
		uv.append((point - face.position) / face.size)
	var off := toggle and not selected
	var stock := _relief("tag-off" if off else "tag", art.texture("paper_small_button"),
		Color("a2967f") if off else Color("c9b58e"), Color("c9bca2") if off else Color("eedfc3"), true,
		Rect2i(12, 11, 88, 64))
	canvas.draw_polygon(points, PackedColorArray([Color(1, 1, 1, alpha)]), uv, stock)
	var outline := points.duplicate()
	outline.append(points[0])
	canvas.draw_polyline(outline, Color(Color("9c825e"), alpha), 0.8, true)
	canvas.draw_circle(face.position + Vector2(4.5, face.size.y * 0.5), 1.1, Color(Color("594a32"), alpha), true, -1, true)
	var side := 17.0 if face.size.y < 28 else 20.0
	var label_width: float = art.ink_extent(canvas, label, font_size).x
	var available := face.size.x - side - 5 - (20 if toggle else 14)
	if label_width > available:
		font_size *= available / label_width
		label_width = available
	var start := face.get_center().x - (side + 5 + label_width) / 2.0 - (2 if toggle else -1)
	icon(canvas, art, kind, Rect2(start, face.get_center().y - side / 2, side, side), alpha, off)
	art.ink(canvas, label, Rect2(start + side + 5, face.position.y, label_width + 1, face.size.y), font_size,
		Color(Color("766d5e") if off else Color("39281b"), alpha), false, true)
	if toggle:
		var pin := Vector2(face.end.x - 6.2, face.get_center().y)
		if selected:
			canvas.draw_circle(pin, 2.1, Color(Color("874536"), alpha), true, -1, true)
		else:
			canvas.draw_arc(pin, 2.1, 0, TAU, 16, Color(Color("796e5d"), alpha), 0.8, true)


static func leather_button(canvas: CanvasItem, art, box: Rect2, pressed := 0.0, alpha := 1.0, reduced_motion := false) -> void:
	var face := box
	face.position.y += 0.0 if reduced_motion else 1.7 * pressed
	art.shadow(canvas, face, roundi(face.size.y * 0.22), (0.5 - 0.18 * pressed) * alpha, 2)
	var cap := face.size.y * 0.39
	NinePatch.paint(canvas, art.texture("leather-tool", art.SIGNAL), face, Vector4(38, 38, 38, 38),
		Vector4.ONE * cap, Color(0.59 - pressed * 0.05, 0.57 - pressed * 0.05, 0.71 - pressed * 0.05, alpha))


static func exit_button(canvas: CanvasItem, art, box: Rect2, label: String, pressed := 0.0, alpha := 1.0, reduced_motion := false) -> void:
	var face := box
	face.position.y += 0.0 if reduced_motion else 1.7 * pressed
	art.shadow(canvas, face, roundi(face.size.y * 0.4), (0.34 - pressed * 0.12) * alpha, 1)
	NinePatch.paint(canvas, art.texture("return_teal_idle"), face, Vector4(57, 26, 57, 26),
		Vector4(13, 6, 13, 6), Color(0.78 - pressed * 0.06, 0.78 - pressed * 0.06, 0.78 - pressed * 0.06, alpha))
	art.ink(canvas, label, face.grow_individual(-8, -1, -8, -1), face.size.y * 0.49, Color(Color("fff0ce"), alpha), false, true)


static func share_seal(canvas: CanvasItem, art, box: Rect2, pressed := 0.0, reduced_motion := false) -> void:
	var face := box
	face.position.y += 0.0 if reduced_motion else 1.7 * pressed
	art.shadow(canvas, face, roundi(face.size.x / 2), 0.4 - pressed * 0.15, 1)
	canvas.draw_texture_rect(THUMB, face, false, Color("d2b17a"))
	var center := face.get_center()
	var radius := face.size.x * 0.40
	canvas.draw_circle(center, radius, Color("244b46"), true, -1, true)
	var side := face.size.x * 0.69
	icon(canvas, art, "post", Rect2(center - Vector2.ONE * side / 2, Vector2.ONE * side))


static func envelope_relief(art, part: String) -> Texture2D:
	return _relief("envelope-" + part, art.texture("star_envelope_" + part, art.SIGNAL), Color("f6deab"), Color("64462d"))


static func icon(canvas: CanvasItem, art, kind: String, box: Rect2, alpha := 1.0, muted := false) -> void:
	var s := box.size.x
	var tint := Color(1, 1, 1, alpha)
	match kind:
		"post":
			var envelope := Rect2(box.position + Vector2(0, s * 0.14), Vector2(s, s * 0.72))
			for part in ["back", "front", "flap"]:
				var target := envelope
				if part == "flap":
					target.size.y *= 0.64
					target.position.y -= 0.25
				canvas.draw_texture_rect(envelope_relief(art, part), target, false, tint)
			var seal := s * 0.29
			canvas.draw_texture_rect(art.texture("observatory_wax_seal"), Rect2(envelope.get_center().x - seal / 2, envelope.position.y + envelope.size.y * 0.44, seal, seal), false, tint)
		"frame":
			var frame := Rect2(box.position + Vector2(s * 0.105, s * 0.02), Vector2(s * 0.79, s * 0.96))
			if art.picture != null:
				var texture: Texture2D = art.picture
				var inset := frame.grow(-1.4)
				var extent := texture.get_size() * minf(inset.size.x / texture.get_width(), inset.size.y / texture.get_height())
				canvas.draw_texture_rect(texture, Rect2(inset.get_center() - extent / 2, extent), false, tint)
			NinePatch.paint(canvas, art.texture("chart_brass_frame"), frame, Vector4.ONE * 56, Vector4.ONE * 3, tint)
		"seal":
			canvas.draw_texture_rect(_relief("impression-off" if muted else "impression", art.texture("observatory_wax_seal"), Color("7a7469") if muted else Color("84462f"), Color("c0b8a7") if muted else Color("f0cea1"), true), box, false, tint)
		"watch":
			var c := box.position + Vector2(s * 0.5, s * 0.60)
			canvas.draw_arc(box.position + Vector2(s * 0.51, s * 0.13), s * 0.105, 0, TAU, 20, Color(Color("726e65") if muted else Color("705938"), alpha), 0.9, true)
			canvas.draw_line(box.position + Vector2(s * 0.51, s * 0.16), box.position + Vector2(s * 0.51, s * 0.29), Color(Color("716c62") if muted else Color("644927"), alpha), s * 0.11, true)
			canvas.draw_circle(c, s * 0.37, Color(Color("706b63") if muted else Color("654b31"), alpha), true, -1, true)
			canvas.draw_circle(c, s * 0.33, Color(Color("948b7a") if muted else Color("b18a50"), alpha), true, -1, true)
			canvas.draw_circle(c, s * 0.28, Color(Color("c4bba7") if muted else Color("e8d6a7"), alpha), true, -1, true)
			for direction in [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]:
				canvas.draw_circle(c + direction * s * 0.215, 0.5, Color(Color("7c766a") if muted else Color("725c40"), alpha), true, -1, true)
			canvas.draw_polyline(PackedVector2Array([c + Vector2(0, -s * 0.18), c, c + Vector2(s * 0.16, 0)]), Color(Color("706b62") if muted else Color("523d2c"), alpha), 1.0, true)


static func _read(texture: Texture2D) -> Image:
	var source := texture.get_image().duplicate() as Image
	source.clear_mipmaps()
	if source.is_compressed():
		source.decompress()
	source.convert(Image.FORMAT_RGBA8)
	return source


static func _relief(key: String, texture: Texture2D, low: Color, high: Color, contrast := false, region := Rect2i()) -> Texture2D:
	if _materials.has(key):
		return _materials[key]
	var source := _read(texture)
	if region.has_area():
		source = source.get_region(region)
	# Small physical props do not need full source-resolution recolouring. Keep
	# the nine-patch plaque at authored resolution so its cap coordinates stay exact.
	var limit := 0 if key == "plaque" else (96 if key in ["album_photo_stock", "album_photo_corner"] else 128)
	if limit > 0 and maxi(source.get_width(), source.get_height()) > limit:
		var reduction := float(limit) / maxi(source.get_width(), source.get_height())
		source.resize(maxi(1, roundi(source.get_width() * reduction)), maxi(1, roundi(source.get_height() * reduction)), Image.INTERPOLATE_BILINEAR)
	var minimum := 1.0 if contrast else 0.0
	var maximum := 0.0 if contrast else 1.0
	if contrast:
		for y in source.get_height():
			for x in source.get_width():
				var pixel := source.get_pixel(x, y)
				if pixel.a > 0.75:
					var gray := pixel.r * 0.299 + pixel.g * 0.587 + pixel.b * 0.114
					minimum = minf(minimum, gray)
					maximum = maxf(maximum, gray)
	for y in source.get_height():
		for x in source.get_width():
			var pixel := source.get_pixel(x, y)
			var gray := pixel.r * 0.299 + pixel.g * 0.587 + pixel.b * 0.114
			var color := low.lerp(high, clampf((gray - minimum) / maxf(0.001, maximum - minimum), 0, 1))
			color.a = pixel.a
			source.set_pixel(x, y, color)
	source.generate_mipmaps()
	var result := ImageTexture.create_from_image(source)
	_materials[key] = result
	return result


static func release_wechat_cache() -> void:
	_materials.clear()
