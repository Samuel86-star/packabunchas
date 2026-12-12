extends RefCounted

const CACHE_LIMIT := 512
static var _cache: Dictionary = {}


static func _remember(key: Array, value: Variant) -> void:
	if _cache.size() >= CACHE_LIMIT:
		_cache.clear()
	_cache[key] = value


static func _advance(font: Font, copy: String, pixels: int) -> float:
	var key := ["advance", font.get_instance_id(), copy, pixels]
	if not _cache.has(key):
		_remember(key, font.get_string_size(copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x)
	return float(_cache[key])


static func _vertical(font: Font, pixels: int) -> Vector2:
	var key := ["vertical", font.get_instance_id(), pixels]
	if not _cache.has(key):
		_remember(key, Vector2(font.get_ascent(pixels), font.get_descent(pixels)))
	var result: Vector2 = _cache[key]
	return result


static func raster(canvas: CanvasItem) -> float:
	var canvas_scale := canvas.get_global_transform_with_canvas().get_scale().abs()
	var stretch := canvas.get_viewport().get_stretch_transform().get_scale().abs()
	return maxf(2.0, ceilf(maxf(canvas_scale.x * stretch.x, canvas_scale.y * stretch.y)))


static func physical_transform(canvas: CanvasItem) -> Transform2D:
	return canvas.get_viewport_transform() * canvas.get_global_transform()


static func draw_pixel_aligned(canvas: CanvasItem, font: Font, copy: String, baseline: Vector2,
		pixels: int, color: Color, physical: Transform2D) -> Vector2:
	var pixel_origin := (physical * baseline).round()
	# Lay out in target pixels, then map the snapped glyph run back to the canvas.
	var to_canvas := physical.affine_inverse()
	canvas.draw_set_transform_matrix(to_canvas * Transform2D(0.0, pixel_origin))
	canvas.draw_string(font, Vector2.ZERO, copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, color)
	canvas.draw_set_transform_matrix(Transform2D.IDENTITY)
	return pixel_origin


static func width(font: Font, copy: String, font_size: float, density: float) -> float:
	return _advance(font, copy, roundi(font_size * density)) / density


static func ink_bounds(font: Font, copy: String, pixels: int) -> Rect2:
	var key := ["ink", font.get_instance_id(), copy, pixels]
	if _cache.has(key):
		var cached: Rect2 = _cache[key]
		return cached
	var line := TextLine.new()
	line.add_string(copy, font, pixels)
	var server := TextServerManager.get_primary_interface()
	var bounds := Rect2()
	var caret := 0.0
	for glyph in server.shaped_text_get_glyphs(line.get_rid()):
		if glyph.font_rid.is_valid():
			var raster_size := Vector2i(glyph.font_size, 0)
			server.font_render_glyph(glyph.font_rid, raster_size, glyph.index)
			var extent := server.font_get_glyph_size(glyph.font_rid, raster_size, glyph.index)
			var offset: Vector2 = glyph.offset + server.font_get_glyph_offset(glyph.font_rid, raster_size, glyph.index)
			if extent.x > 0 and extent.y > 0:
				for repeat in int(glyph.repeat):
					var rect := Rect2(offset + Vector2(caret + repeat * glyph.advance, 0), extent)
					bounds = bounds.merge(rect) if bounds.has_area() else rect
		caret += glyph.advance * glyph.repeat
	_remember(key, bounds)
	return bounds


static func draw(canvas: CanvasItem, font: Font, copy: String, at: Vector2, font_size: float, color: Color,
		align := HORIZONTAL_ALIGNMENT_CENTER, placement := Transform2D.IDENTITY, density := 0.0) -> void:
	var factor := density if density > 0.0 else raster(canvas)
	var pixels := maxi(1, roundi(font_size * factor))
	var advance := _advance(font, copy, pixels)
	var x := 0.0
	if align == HORIZONTAL_ALIGNMENT_CENTER:
		x = -advance * 0.5
	elif align == HORIZONTAL_ALIGNMENT_RIGHT:
		x = -advance
	var vertical := _vertical(font, pixels)
	var baseline := (vertical.x - vertical.y) * 0.5
	canvas.draw_set_transform_matrix(placement * Transform2D(0.0, Vector2.ONE / factor, 0.0, at))
	canvas.draw_string(font, Vector2(x, baseline), copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, color)
	canvas.draw_set_transform_matrix(placement)
