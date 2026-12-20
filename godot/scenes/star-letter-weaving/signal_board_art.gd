extends RefCounted

const NinePatch := preload("res://shared/nine_patch.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const GesturePaint := preload("res://shared/gesture_paint.gd")
const FONT := preload("res://assets/star-journal.ttf")
const TITLE := preload("res://assets/storybook-display.ttf")
const INK := Color("#462d20")
const HEADER_DETAIL := Color("#523725")
const TEAL := Color("#315f55")
const CREAM := Color("#fff0cd")
const RUST := Color("#984a35")
const COPPER := Color("#a87849")
const SYMBOL_FILES := ["symbol-0-moon", "symbol-1-sun", "symbol-2-star",
	"symbol-3-waves", "symbol-4-leaf", "symbol-5-diamond"]
const TOOL_FILES := ["tool-undo", "tool-hint", "tool-read"]
const DIMS := Color(0.21, 0.13, 0.09, 0.32)

var _textures: Dictionary = {}
var _symbol_atlas: ImageTexture
var _symbol_regions: Array[Rect2] = []
var _parchment := _paper_gradient(Color("#fae0b7"), Color("#e8c59a"))
var _vellum := _paper_gradient(Color("#eed8b1"), Color("#e5c59b"))
var _card_contact := _card_shadow()
var _card_letters := _card_font()
var _read_shadow := StyleBoxFlat.new()


func _init() -> void:
	_read_shadow.bg_color = Color.TRANSPARENT
	_read_shadow.set_corner_radius_all(6)
	_read_shadow.shadow_offset = Vector2(1, 4)
	_read_shadow.shadow_size = 9


func read_shadow(canvas: CanvasItem, area: Rect2, opacity: float) -> void:
	if opacity > 0:
		_read_shadow.shadow_color = Color(0.09, 0.06, 0.045, 0.48 * opacity)
		canvas.draw_style_box(_read_shadow, area.grow(-4))


func _card_shadow() -> StyleBoxFlat:
	var shadow := StyleBoxFlat.new()
	shadow.bg_color = Color("#84603220")
	shadow.set_corner_radius_all(2)
	shadow.shadow_color = Color("#51362150")
	shadow.shadow_size = 2
	shadow.shadow_offset.y = 1.3
	return shadow


func _card_font() -> FontVariation:
	var letters := FontVariation.new()
	letters.base_font = FONT
	letters.variation_embolden = 0.55
	letters.variation_transform = Transform2D(Vector2.RIGHT, Vector2(-0.14, 1), Vector2.ZERO)
	return letters


func card_number(canvas: CanvasItem, id: String, at: Vector2, font_size: int, tint: Color = INK,
		offset := Vector2.ZERO) -> void:
	CanvasText.draw(canvas, _card_letters, id, at, font_size, tint,
		HORIZONTAL_ALIGNMENT_CENTER, Transform2D(0.0, offset))


func _paper_gradient(top: Color, bottom: Color) -> GradientTexture2D:
	var shade := Gradient.new()
	shade.colors = PackedColorArray([top, bottom])
	var texture := GradientTexture2D.new()
	texture.gradient = shade
	texture.fill_to = Vector2.DOWN
	return texture


func image(key: String) -> Texture2D:
	if not _textures.has(key):
		var folder := "chart-play/" if key in ["return_teal_idle", "return_teal_pressed"] else "signal-play/"
		var path := "res://assets/" + folder + key + ".png"
		_textures[key] = load(path) if ResourceLoader.exists(path) else null
	return _textures[key]


func symbol_texture(symbol: int) -> Texture2D:
	if symbol < 0 or symbol >= SYMBOL_FILES.size():
		return null
	if _symbol_atlas == null:
		_build_symbol_atlas()
	return _symbol_atlas if _symbol_regions[symbol].has_area() else null


func symbol_source(symbol: int, size: Vector2) -> Rect2:
	if symbol < 0 or symbol >= SYMBOL_FILES.size():
		return Rect2()
	if _symbol_atlas == null:
		_build_symbol_atlas()
	var region := _symbol_regions[symbol]
	return Rect2(region.position, size) if region.has_area() else Rect2()


func _build_symbol_atlas() -> void:
	_symbol_regions.clear()
	var atlas := Image.create_empty(SYMBOL_FILES.size() * 48, 48, false, Image.FORMAT_RGBA8)
	atlas.fill(Color.TRANSPARENT)
	for symbol in range(SYMBOL_FILES.size()):
		var glyph := image(SYMBOL_FILES[symbol])
		if glyph == null:
			_symbol_regions.append(Rect2())
			continue
		var pixels := glyph.get_image()
		if pixels == null or pixels.get_size() != Vector2i(48, 48):
			_symbol_regions.append(Rect2())
			continue
		pixels.convert(Image.FORMAT_RGBA8)
		var region := Rect2(symbol * 48, 0, 48, 48)
		_symbol_regions.append(region)
		atlas.blit_rect(pixels, Rect2(Vector2.ZERO, Vector2(48, 48)), Vector2i(symbol * 48, 0))
	_symbol_atlas = ImageTexture.create_from_image(atlas)


func text_raster(canvas: CanvasItem) -> float:
	return CanvasText.raster(canvas)


func ink_width(words: String, font_size: int, raster: float, title := false) -> float:
	return CanvasText.width(TITLE if title else FONT, words, font_size, raster)


func ink(canvas: CanvasItem, words: String, at: Vector2, font_size: int,
		color: Color = INK, centered := true, title := false, raster := 0.0, offset := Vector2.ZERO) -> void:
	var align := HORIZONTAL_ALIGNMENT_CENTER if centered else HORIZONTAL_ALIGNMENT_LEFT
	CanvasText.draw(canvas, TITLE if title else FONT, words, at, font_size, color, align,
		Transform2D(0.0, offset), raster)


func patch(canvas: CanvasItem, key: String, box: Rect2, edge: float, tint := Color.WHITE) -> bool:
	var art := image(key)
	if art == null:
		return false
	var inset := minf(edge * 0.5, minf(box.size.x, box.size.y) * 0.47)
	NinePatch.paint(canvas, art, box, Vector4.ONE * edge, Vector4.ONE * inset, tint)
	return true


func wood(canvas: CanvasItem, area: Rect2) -> void:
	var art := image("workbench_clean")
	if art == null:
		canvas.draw_rect(area, Color("#173c40"))
		return
	var pixels := art.get_size()
	var ratio := maxf(area.size.x / pixels.x, area.size.y / pixels.y)
	var frame := area.size / ratio
	var start := Vector2((pixels.x - frame.x) * 0.5, clampf(96, 0, pixels.y - frame.y))
	canvas.draw_texture_rect_region(art, area, Rect2(start, frame))


func lamp(canvas: CanvasItem, base: Rect2, title_top: float, pulse: float) -> void:
	var body := image("lamp_body")
	var wick := image("lamp_wick")
	var light := image("lamp_wood_light")
	if body == null:
		return
	if light != null:
		var focus := base.position + Vector2(0.16, 0.59) * base.size
		var glow := Rect2(focus - Vector2(0.9, 0.53) * base.size, Vector2(1.8, 1.06) * base.size)
		var clipped := Rect2(glow.position, Vector2(glow.size.x, minf(glow.end.y, title_top) - glow.position.y))
		var pixels := light.get_size()
		if clipped.has_area():
			canvas.draw_texture_rect_region(light, clipped,
				Rect2(Vector2.ZERO, clipped.size / glow.size * pixels), Color(1, 1, 1, 0.73 + 0.26 * pulse))
	canvas.draw_texture_rect(body, base, false)
	if wick != null:
		canvas.draw_texture_rect(wick, base, false, Color(1, 1, 1, 0.75 + 0.23 * pulse))


func _paper_face(canvas: CanvasItem, box: Rect2, radius: float, board: bool) -> void:
	Dialog.textured_round(canvas, box, _vellum if board else _parchment, radius)
	Dialog.textured_round(canvas, box, Dialog.PAPER, radius, Color(1, 1, 1, 0.46 if board else 0.38))
	Dialog.rounded(canvas, box.grow(-0.35), Color.TRANSPARENT, Color("#fff0c780"), int(radius))


func paper(canvas: CanvasItem, box: Rect2, dark_rim := false) -> void:
	if dark_rim:
		Dialog.rounded(canvas, box, Color("#355047"), Color("#a3854f"), 12, true)
		Dialog.rounded(canvas, box.grow(-2.1), Color("#61442a"), Color("#61442a"), 10)
		_paper_face(canvas, box.grow(-3.4), 8.3, true)
		_rivets(canvas, box, 8.2)
	else:
		var radius := minf(9, box.size.y * 0.26)
		Dialog.rounded(canvas, box, Color("#a4774f"), Color("#916642"), int(radius), true)
		_paper_face(canvas, box.grow(-1.25), radius - 0.5, false)


func _stud(canvas: CanvasItem, point: Vector2, radius: float) -> void:
	canvas.draw_circle(point + Vector2(0, 0.5), radius, Color("#79522c"), true, -1, true)
	canvas.draw_circle(point - Vector2(0.3, 0.3), radius * 0.72, Color("#c49656"), true, -1, true)
	canvas.draw_circle(point - Vector2(0.56, 0.57), radius * 0.25, Color("#f1d9a3"), true, -1, true)


func _rivets(canvas: CanvasItem, box: Rect2, inset: float) -> void:
	for x in [box.position.x + inset, box.end.x - inset]:
		for y in [box.position.y + inset, box.end.y - inset]:
			_stud(canvas, Vector2(x, y), 1.65)


func tray(canvas: CanvasItem, box: Rect2) -> void:
	patch(canvas, "leather-base", box, 28.0)
	_paper_face(canvas, box.grow(-3.9), 8.2, false)
	_rivets(canvas, box, 9)


func tray_label(canvas: CanvasItem, label: String, box: Rect2, compact: bool, tint: Color = INK) -> void:
	paper(canvas, box)
	for x in [box.position.x + 8, box.end.x - 8]:
		_stud(canvas, Vector2(x, box.get_center().y), 1.4)
	var raster := text_raster(canvas)
	var font_size := 10 if compact else 14
	while font_size > 8 and ink_width(label, font_size, raster, true) > box.size.x - 24.0:
		font_size -= 1
	ink(canvas, label, box.get_center(), font_size, tint, true, true, raster)


func caption(canvas: CanvasItem, copy: String, center: Vector2, font_size: int, opacity := 1.0) -> void:
	var raster := CanvasText.raster(canvas)
	var text_width := ink_width(copy, font_size, raster)
	var offset := text_width * 0.5 + 8.0
	for sign_value in [-1.0, 1.0]:
		var side := Vector2.RIGHT * float(sign_value)
		canvas.draw_line(center + side * offset, center + side * (offset + 11.0),
			Color("#98754a8e") * Color(1, 1, 1, opacity), 0.65, true)
	ink(canvas, copy, center, font_size, Color(HEADER_DETAIL, opacity), true, false, raster)


func hint_label_rect(canvas: CanvasItem, box: Rect2, lamp: Vector2) -> Rect2:
	var font_size := 13 if box.size.y < 50 else 15
	var density := CanvasText.raster(canvas)
	var pixels := roundi(font_size * density)
	var bounds := CanvasText.ink_bounds(TITLE, "提示", pixels)
	var origin := lamp + Vector2((6.75 if font_size == 13 else 8.5) + GesturePaint.INLINE_GAP, 0)
	origin.y += (TITLE.get_ascent(pixels) - TITLE.get_descent(pixels)) * 0.5 / density
	return Rect2(origin + bounds.position / density, bounds.size / density)


func tool(canvas: CanvasItem, label: String, index: int, box: Rect2,
		pressed: bool, disabled: bool, ready: float = 0.0, show_icon := true) -> void:
	var actual := box.grow(-2)
	if pressed:
		actual.position.y += 1
	var skin := "tool_leather"
	if index == 2:
		skin = "read_teal_pressed" if pressed else "read_teal_idle"
	var tint := Color.WHITE
	if disabled:
		tint = Color("#aa9b8e")
	elif pressed and index != 2:
		tint = Color("#dfc8ac")
	Dialog.rounded(canvas, actual.grow(-0.9), Color("#493023"), Color.TRANSPARENT, 10, true)
	patch(canvas, skin, actual, 26.0, tint)
	if ready > 0:
		Dialog.rounded(canvas, actual.grow(-2), Color.TRANSPARENT, Color(0.93, 0.72, 0.38, ready), 8)
	var icon := image(TOOL_FILES[index])
	var middle := actual.get_center()
	if index == 1:
		middle += GesturePaint.INLINE_OFFSET
	var font_size := 13 if box.size.y < 50 else 15
	var extent := Vector2(13.5, 16.5) if font_size == 13 else Vector2(17, 20)
	var raster := CanvasText.raster(canvas)
	var label_width := ink_width(label, font_size, raster, true)
	var gap := GesturePaint.INLINE_GAP if index == 1 else 5.0
	var left := middle.x - (extent.x + gap + label_width) * 0.5
	if icon != null and show_icon:
		canvas.draw_texture_rect(icon, Rect2(Vector2(left, middle.y - extent.y * 0.5), extent),
			false, Color(1 + 0.18 * ready, 1 + 0.08 * ready, 1, 0.58 if disabled else 0.92))
	ink(canvas, label, Vector2(left + extent.x + gap, middle.y), font_size,
		Color("#d0b091") if disabled else CREAM, false, true, raster)


func letter_action(canvas: CanvasItem, box: Rect2, label: String, pressed: bool,
		continuing: bool, compact: bool, opacity: float) -> void:
	var key := "return_teal_pressed" if pressed else "return_teal_idle"
	var texture := image(key)
	var tint := Color("#c4b69b") if pressed else Color("#e1d3b7")
	tint.a = opacity
	if texture != null:
		NinePatch.scaled(canvas, texture, box, NinePatch.chart_margins(key), 0.5, tint)
	var font_size := 15 if compact else 16
	var raster := CanvasText.raster(canvas)
	var width := ink_width(label, font_size, raster, true)
	var symbol := 15.0 if compact else 17.0
	var center := box.get_center()
	var glyph := center - Vector2((width + 4.0) * 0.5, 0)
	var color := Color(CREAM, opacity)
	if continuing:
		canvas.draw_polyline(PackedVector2Array([glyph + Vector2(-4, -5.5), glyph + Vector2(5, 0),
			glyph + Vector2(-4, 5.5), glyph + Vector2(-4, -5.5)]), color, 1.5, true)
	else:
		canvas.draw_polyline(PackedVector2Array([glyph + Vector2(3, -5), glyph + Vector2(-3, 0),
			glyph + Vector2(3, 5)]), color, 1.6, true)
	ink(canvas, label, center + Vector2((symbol + 4.0) * 0.5, 0), font_size, color, true, true, raster)


func face(canvas: CanvasItem, box: Rect2, tint := Color.WHITE) -> void:
	var art := image("signal_card_face")
	if art != null:
		if tint.a >= 0.95:
			canvas.draw_style_box(_card_contact, box.grow(-0.5))
		canvas.draw_texture_rect(art, box, false, tint)
	else:
		Dialog.rounded(canvas, box, Color("#f3e1bf") * tint, Color("#a47850") * tint, 3, true)


func symbol_area(box: Rect2, bottom_pad: float, top_pad: float = 0.0) -> Rect2:
	return Rect2(box.position + Vector2(1.6, 1.3 + top_pad),
		box.size - Vector2(3.2, 2.4 + bottom_pad + top_pad))


func symbol_size(cell_size: Vector2) -> float:
	return minf(cell_size.x, cell_size.y) * 0.80


func card_parts(center: Vector2, extent: Vector2, cols: int,
		cells: Array, tint := Color.WHITE, angle := 0.0, scale := 1.0, transform := Vector2.ZERO,
		bottom_pad := 0.0, top_pad := 0.0) -> Dictionary:
	var box := Rect2(-extent * 0.5, extent)
	var symbols := symbol_area(box, bottom_pad, top_pad)
	var dimensions := Vector2(cols, 3 if cols == 2 else 2)
	var cell_size := symbols.size / dimensions
	var vertical := PackedVector2Array()
	for x in range(1, int(dimensions.x)):
		var sx := symbols.position.x + x * cell_size.x
		vertical.append(Vector2(sx, symbols.position.y))
		vertical.append(Vector2(sx, symbols.end.y))
	var horizontal := PackedVector2Array()
	for y in range(1, int(dimensions.y)):
		var sy := symbols.position.y + y * cell_size.y
		horizontal.append(Vector2(symbols.position.x, sy))
		horizontal.append(Vector2(symbols.end.x, sy))
	var footer := PackedVector2Array()
	if bottom_pad > 0:
		footer.append(Vector2(box.position.x + 4, symbols.end.y))
		footer.append(Vector2(box.end.x - 4, symbols.end.y))
	var glyphs: Array[Dictionary] = []
	for cell in cells:
		var side := symbol_size(cell_size)
		var spot := symbols.position + (Vector2(float(cell.x), float(cell.y)) + Vector2.ONE * 0.5) * cell_size
		glyphs.append({"v": int(cell.v), "target": Rect2(spot - Vector2.ONE * side * 0.5, Vector2.ONE * side)})
	return {"origin": center + transform, "transform": transform, "tint": tint,
		"angle": angle, "scale": scale, "box": box, "symbols": symbols, "cell_size": cell_size,
		"vertical": vertical, "horizontal": horizontal, "footer": footer, "glyphs": glyphs}


func card_group_parts(cards: Array) -> Array[Dictionary]:
	var staged: Array[Dictionary] = []
	for descriptor: Dictionary in cards:
		staged.append(card_parts(descriptor.center, descriptor.extent, int(descriptor.cols), descriptor.cells,
			descriptor.get("tint", Color.WHITE), float(descriptor.get("angle", 0.0)),
			float(descriptor.get("scale", 1.0)), descriptor.get("transform", Vector2.ZERO),
			float(descriptor.get("bottom_pad", 0.0)), float(descriptor.get("top_pad", 0.0))))
	return staged


func card_group(canvas: CanvasItem, cards: Array) -> void:
	var staged := card_group_parts(cards)
	if staged.is_empty():
		return
	for parts: Dictionary in staged:
		if float(parts.angle) != 0.0 or float(parts.scale) != 1.0:
			for descriptor: Dictionary in cards:
				card(canvas, descriptor.center, descriptor.extent, int(descriptor.cols), descriptor.cells,
					descriptor.get("tint", Color.WHITE), float(descriptor.get("angle", 0.0)),
					float(descriptor.get("scale", 1.0)), descriptor.get("transform", Vector2.ZERO),
					float(descriptor.get("bottom_pad", 0.0)), float(descriptor.get("top_pad", 0.0)))
			return

	canvas.draw_set_transform(Vector2.ZERO)
	for parts: Dictionary in staged:
		var box: Rect2 = parts.box
		box.position += parts.origin
		face(canvas, box, parts.tint)
	var vertical_groups := {}
	var horizontal_groups := {}
	var footer_groups := {}
	for parts: Dictionary in staged:
		var origin: Vector2 = parts.origin
		var tint: Color = parts.tint
		var vertical_color := Color("#8f663738") * tint
		if not vertical_groups.has(vertical_color):
			vertical_groups[vertical_color] = PackedVector2Array()
		var vertical: PackedVector2Array = vertical_groups[vertical_color]
		for point: Vector2 in parts.vertical:
			vertical.append(point + origin)
		vertical_groups[vertical_color] = vertical
		var horizontal_color := Color("#8f66373d") * tint
		if not horizontal_groups.has(horizontal_color):
			horizontal_groups[horizontal_color] = PackedVector2Array()
		var horizontal: PackedVector2Array = horizontal_groups[horizontal_color]
		for point: Vector2 in parts.horizontal:
			horizontal.append(point + origin)
		horizontal_groups[horizontal_color] = horizontal
		var footer: PackedVector2Array = parts.footer
		if not footer.is_empty():
			var footer_color := Color("#a4794e49") * tint
			if not footer_groups.has(footer_color):
				footer_groups[footer_color] = PackedVector2Array()
			var grouped_footer: PackedVector2Array = footer_groups[footer_color]
			for point: Vector2 in footer:
				grouped_footer.append(point + origin)
			footer_groups[footer_color] = grouped_footer
	for color: Color in vertical_groups:
		canvas.draw_multiline(vertical_groups[color], color, 0.5, true)
	for color: Color in horizontal_groups:
		canvas.draw_multiline(horizontal_groups[color], color, 0.5, true)
	for color: Color in footer_groups:
		canvas.draw_multiline(footer_groups[color], color, 0.5, true)
	for parts: Dictionary in staged:
		for glyph_part: Dictionary in parts.glyphs:
			var glyph := symbol_texture(int(glyph_part.v))
			if glyph != null:
				var target: Rect2 = glyph_part.target
				target.position += parts.origin
				canvas.draw_texture_rect_region(glyph, target,
					symbol_source(int(glyph_part.v), Vector2(48, 48)), parts.tint)
	canvas.draw_set_transform(cards.back().get("transform", Vector2.ZERO))


func card(canvas: CanvasItem, center: Vector2, extent: Vector2, cols: int,
		cells: Array, tint := Color.WHITE, angle := 0.0, scale := 1.0, transform := Vector2.ZERO,
		bottom_pad := 0.0, top_pad := 0.0) -> void:
	var parts := card_parts(center, extent, cols, cells, tint, angle, scale, transform, bottom_pad, top_pad)
	canvas.draw_set_transform(center + transform, angle, Vector2.ONE * scale)
	var box: Rect2 = parts.box
	face(canvas, box, tint)
	canvas.draw_multiline(parts.vertical, Color("#8f663738") * tint, 0.5, true)
	canvas.draw_multiline(parts.horizontal, Color("#8f66373d") * tint, 0.5, true)
	if bottom_pad > 0:
		canvas.draw_multiline(parts.footer, Color("#a4794e49") * tint, 0.5, true)
	for glyph_part: Dictionary in parts.glyphs:
		var glyph := symbol_texture(int(glyph_part.v))
		if glyph != null:
			canvas.draw_texture_rect_region(glyph, glyph_part.target,
				symbol_source(int(glyph_part.v), Vector2(48, 48)), tint)
	canvas.draw_set_transform(transform)


func turn(canvas: CanvasItem, box: Rect2, pressed: bool, opacity: float) -> void:
	var art := image("turn_tab_pressed" if pressed else "turn_tab_idle")
	if art != null:
		canvas.draw_texture_rect(art, box, false, Color(1, 1, 1, opacity))
	else:
		Dialog.rounded(canvas, box, Color(Color("#213e39" if pressed else "#2d554d"), opacity),
			Color(Color("#ac8452"), opacity), 3)
		ink(canvas, "↻", box.get_center(), 10, Color(CREAM, opacity))


func _clip_transformed_bounds(transform: Transform2D, rect: Rect2) -> Rect2:
	var points: Array[Vector2] = [rect.position, Vector2(rect.end.x, rect.position.y), rect.end,
		Vector2(rect.position.x, rect.end.y)]
	var first := transform * points[0]
	var bounds := Rect2(first, Vector2.ZERO)
	for index in range(1, points.size()):
		bounds = bounds.expand(transform * points[index])
	return bounds


func clip_parts(center: Vector2, cell: float, vertical: bool,
		transform: Vector2, progress := 1.0, opacity := 1.0, miniature := false) -> Dictionary:
	var flare := sin(progress * PI) if progress >= 0 and progress < 1 else 0.0
	var bump := lerpf(0.94, 1.0, progress) + 0.09 * flare
	var extent := Vector2(clampf(cell * 0.34, 5.7, 7.8), clampf(cell * 0.48, 8.2, 10.2)) * bump
	if miniature:
		extent *= minf(1.0, cell / 16.0)
	var normal := Vector2.RIGHT if vertical else Vector2.DOWN
	var origin := center + transform - normal * (1.5 * (1 - progress))
	var angle := PI * 0.5 if vertical else 0.0
	var box := Rect2(-extent * 0.5, extent)
	var shadow := opacity >= 0.95 and not miniature
	var shadow_box := box.grow(-0.5)
	var canvas_transform := Transform2D(angle, origin)
	var bounds := _clip_transformed_bounds(canvas_transform, box)
	if shadow:
		var shadow_bounds := shadow_box.grow(4.0)
		shadow_bounds.position += Vector2(0, 2)
		bounds = bounds.merge(_clip_transformed_bounds(canvas_transform, shadow_bounds))
	return {"center": center, "cell": cell, "vertical": vertical, "transform": transform,
		"progress": progress, "opacity": opacity, "miniature": miniature,
		"flare": flare, "bump": bump, "extent": extent, "normal": normal,
		"origin": origin, "angle": angle, "box": box, "shadow": shadow, "shadow_box": shadow_box,
		"tint": Color(1.0 + 0.30 * flare, 1.0 + 0.14 * flare, 1.0, opacity), "bounds": bounds}


func clip_group_parts(clips: Array) -> Array[Dictionary]:
	var staged: Array[Dictionary] = []
	for descriptor: Dictionary in clips:
		staged.append(clip_parts(descriptor.center, float(descriptor.cell), bool(descriptor.vertical),
			descriptor.transform, float(descriptor.get("progress", 1.0)),
			float(descriptor.get("opacity", 1.0)), bool(descriptor.get("miniature", false))))
	return staged


func clip_group_overlap(staged: Array) -> bool:
	for first in range(staged.size()):
		var bounds: Rect2 = staged[first].bounds
		for second in range(first + 1, staged.size()):
			if bounds.intersects(staged[second].bounds):
				return true
	return false


func clip_group(canvas: CanvasItem, clips: Array) -> void:
	var art := image("copper-clip")
	if art == null:
		return
	var staged := clip_group_parts(clips)
	if staged.size() < 2 or clip_group_overlap(staged):
		for descriptor: Dictionary in clips:
			clip(canvas, descriptor.center, float(descriptor.cell), bool(descriptor.vertical),
				descriptor.transform, float(descriptor.get("progress", 1.0)),
				float(descriptor.get("opacity", 1.0)), bool(descriptor.get("miniature", false)))
		return

	# Disjoint transformed bounds make shadow/texture reordering unobservable.
	# Keep each original Transform2D: CPU-pretranslated vertices can rasterize
	# differently at fractional positions even though their geometry is equivalent.
	for parts: Dictionary in staged:
		if not bool(parts.shadow):
			continue
		canvas.draw_set_transform(parts.origin, float(parts.angle))
		Dialog.rounded(canvas, parts.shadow_box, Color("#6f421b47"), Color.TRANSPARENT, 2, true)
	for parts: Dictionary in staged:
		canvas.draw_set_transform(parts.origin, float(parts.angle))
		canvas.draw_texture_rect(art, parts.box, false, parts.tint)
	canvas.draw_set_transform(clips.back().get("transform", Vector2.ZERO))


func clip(canvas: CanvasItem, center: Vector2, cell: float, vertical: bool,
		transform: Vector2, progress := 1.0, opacity := 1.0, miniature := false) -> void:
	var art := image("copper-clip")
	if art == null:
		return
	var parts := clip_parts(center, cell, vertical, transform, progress, opacity, miniature)
	canvas.draw_set_transform(parts.origin, float(parts.angle))
	if bool(parts.shadow):
		Dialog.rounded(canvas, parts.shadow_box, Color("#6f421b47"), Color.TRANSPARENT, 2, true)
	canvas.draw_texture_rect(art, parts.box, false, parts.tint)
	canvas.draw_set_transform(transform)


func flip(canvas: CanvasItem, center: Vector2, extent: Vector2, progress: float) -> void:
	var phase := clampf(progress, 0, 1)
	var angle := smoothstep(0, 1, phase) * PI
	var edge_on := absf(cos(angle)) < 0.085
	var width := 3.0 if edge_on else maxf(3.0, extent.x * absf(cos(angle)))
	var key := "signal_card_edge" if edge_on else ("signal_card_back" if phase < 0.5 else "signal_card_face")
	var box := Rect2(center - Vector2(width, extent.y) * 0.5, Vector2(width, extent.y))
	var art := image(key)
	if art != null:
		canvas.draw_texture_rect(art, box, false, Color.WHITE.darkened(0.12 * sin(angle)))
	else:
		paper(canvas, box)
