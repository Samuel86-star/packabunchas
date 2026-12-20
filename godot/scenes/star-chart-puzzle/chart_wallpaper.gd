extends RefCounted
## CPU-only local composition. Clock and interactive UI deliberately have no input here.
## No offscreen viewport, second painting asset, or system-font dependency is needed.
## WeChat shares the painting alone. Only desktop wallpaper export uses the mount.

const SIZE := Vector2i(1080, 2340)
const BORDER := 32
const ART_LIMIT := Vector2i(960, 1044)
const FRAME_TOP := 668
const CAPTION_GAP := 72
const PAPER := preload("res://assets/guides/warm-paper.jpg")
const CAPTION_FONT := preload("res://assets/storybook-display.ttf")
const BASE := Color("efe6d5")
const CARD := Color("fff7e9")
const INK := Color("77634f")
static var _blended_paper: Image


static func _painting_copy(texture: Texture2D) -> Image:
	if texture == null:
		return null
	var painting := texture.get_image()
	if painting == null or painting.is_empty():
		return null
	# Headless imported textures can return their backing Image directly.
	# Never resize the shared painting or warm-paper image in place.
	painting = painting.duplicate()
	painting.clear_mipmaps()
	if painting.is_compressed() and painting.decompress() != OK:
		return null
	painting.convert(Image.FORMAT_RGB8)
	return painting


static func compose(texture: Texture2D, id: String, title: String, caption: bool) -> Image:
	var painting := _painting_copy(texture)
	if painting == null:
		return null
	var result := Image.create(SIZE.x, SIZE.y, false, Image.FORMAT_RGB8)
	_paper(result)
	var geometry := layout(painting.get_size())
	var frame: Rect2i = geometry.frame
	var art: Rect2i = geometry.art
	_shadow(result, frame)
	result.fill_rect(frame, CARD)
	_outline(result, frame.grow(-4), Color("ab9175"))
	_outline(result, frame.grow(-13), Color("d7c5a6"))
	painting.resize(art.size.x, art.size.y, Image.INTERPOLATE_LANCZOS)
	result.blit_rect(painting, Rect2i(Vector2i.ZERO, art.size), art.position)
	if caption:
		_caption(result, id + " · " + title, geometry.caption_center)
	return result


# Use the full game texture at its native resolution, including square works.
static func artwork_jpg(texture: Texture2D) -> PackedByteArray:
	var painting := _painting_copy(texture)
	return PackedByteArray() if painting == null else painting.save_jpg_to_buffer(0.95)


# One geometry contract serves the preview and the exported pixels. The mat is
# cut to the actual picture, never to an invisible square contain box.
static func layout(source_size: Vector2i) -> Dictionary:
	if source_size.x <= 0 or source_size.y <= 0:
		return {}
	var scale := minf(float(ART_LIMIT.x) / source_size.x, float(ART_LIMIT.y) / source_size.y)
	var extent := Vector2i(maxi(1, roundi(source_size.x * scale)), maxi(1, roundi(source_size.y * scale)))
	var frame_size := extent + Vector2i.ONE * BORDER * 2
	var frame := Rect2i(Vector2i((SIZE.x - frame_size.x) / 2, FRAME_TOP), frame_size)
	return {"frame": frame, "art": Rect2i(frame.position + Vector2i.ONE * BORDER, extent),
		"caption_center": Vector2(SIZE.x / 2.0, frame.end.y + CAPTION_GAP)}


static func _paper(result: Image) -> void:
	if _blended_paper == null:
		_blended_paper = PAPER.get_image().duplicate() as Image
		_blended_paper.clear_mipmaps()
		if _blended_paper.is_compressed():
			_blended_paper.decompress()
		_blended_paper.resize(540, 540, Image.INTERPOLATE_LANCZOS)
		_blended_paper.convert(Image.FORMAT_RGB8)
		for y in 540:
			for x in 540:
				_blended_paper.set_pixel(x, y, BASE.lerp(_blended_paper.get_pixel(x, y), 0.33))
	# Blit a private copy so alternating mirror flips never mutate the cached blend.
	var tile := _blended_paper.duplicate() as Image
	for row in 5:
		for col in 2:
			result.blit_rect(tile, Rect2i(0, 0, 540, mini(540, SIZE.y - row * 540)), Vector2i(col * 540, row * 540))
			tile.flip_x()
		tile.flip_y()


static func _shadow(result: Image, frame: Rect2i) -> void:
	# Soft, bounded paper shadow; the pristine clock zone ends at y=655.
	# Four disjoint bands cover exactly the old exterior pixels without scanning
	# the opaque frame interior.
	var box := Rect2(frame)
	box.position.y += 4
	var left := frame.position.x - 10
	var top := frame.position.y - 10
	var bands: Array[Rect2i] = [
		Rect2i(left, top, frame.size.x + 20, 10),
		Rect2i(left, frame.end.y, frame.size.x + 20, 14),
		Rect2i(left, frame.position.y, 10, frame.size.y),
		Rect2i(frame.end.x, frame.position.y, 10, frame.size.y),
	]
	for band in bands:
		for y in range(band.position.y, band.end.y):
			for x in range(band.position.x, band.end.x):
				var dx := maxf(maxf(box.position.x - x, x - box.end.x), 0)
				var dy := maxf(maxf(box.position.y - y, y - box.end.y), 0)
				var opacity := 0.18 * exp(-(dx * dx + dy * dy) / 32.0)
				if opacity > 0.001:
					result.set_pixel(x, y, result.get_pixel(x, y).lerp(Color("442f1b"), opacity))


static func _outline(result: Image, box: Rect2i, color: Color) -> void:
	result.fill_rect(Rect2i(box.position, Vector2i(box.size.x, 1)), color)
	result.fill_rect(Rect2i(box.position.x, box.end.y - 1, box.size.x, 1), color)
	result.fill_rect(Rect2i(box.position, Vector2i(1, box.size.y)), color)
	result.fill_rect(Rect2i(box.end.x - 1, box.position.y, 1, box.size.y), color)


static func _caption(result: Image, copy: String, center: Vector2, size := 30, ink := INK) -> void:
	var font := CAPTION_FONT.duplicate() as FontFile
	font.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	font.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	font.oversampling = 1.0
	font.generate_mipmaps = false
	font.allow_system_fallback = false
	var line := TextLine.new()
	line.add_string(copy, font, size)
	var server := TextServerManager.get_primary_interface()
	var glyphs := server.shaped_text_get_glyphs(line.get_rid())
	var caret := 0.0
	var bounds := Rect2()
	var runs: Array[Dictionary] = []
	# Shape first and center the visible glyph bounds on both axes, not the baseline.
	for glyph in glyphs:
		if glyph.font_rid.is_valid():
			var raster := Vector2i(glyph.font_size, 0)
			server.font_render_glyph(glyph.font_rid, raster, glyph.index)
			var extent := server.font_get_glyph_size(glyph.font_rid, raster, glyph.index)
			var offset: Vector2 = glyph.offset + server.font_get_glyph_offset(glyph.font_rid, raster, glyph.index)
			if extent.x > 0 and extent.y > 0:
				for repeat in int(glyph.repeat):
					var rect := Rect2(offset + Vector2(caret + repeat * glyph.advance, 0), extent)
					bounds = bounds.merge(rect) if bounds.has_area() else rect
					runs.append({"glyph": glyph, "rect": rect})
		caret += glyph.advance * glyph.repeat
	var atlases := {}
	for run in runs:
		var glyph: Dictionary = run.glyph
		var raster := Vector2i(glyph.font_size, 0)
		var index := server.font_get_glyph_texture_idx(glyph.font_rid, raster, glyph.index)
		var key := [glyph.font_rid, index]
		if not atlases.has(key):
			atlases[key] = server.font_get_texture_image(glyph.font_rid, raster, index)
		var atlas: Image = atlases[key]
		var uv := Rect2i(server.font_get_glyph_uv_rect(glyph.font_rid, raster, glyph.index))
		var origin := Vector2i((center - bounds.get_center() + run.rect.position).round())
		for y in uv.size.y:
			for x in uv.size.x:
				var alpha := atlas.get_pixel(uv.position.x + x, uv.position.y + y).a
				if alpha > 0:
					var at := origin + Vector2i(x, y)
					if Rect2i(Vector2i.ZERO, result.get_size()).has_point(at):
						result.set_pixelv(at, result.get_pixelv(at).lerp(ink, alpha))
