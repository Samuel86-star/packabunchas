extends SceneTree
## Focused native regression for Signal's five static caches and dynamic painters.

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const SignalBoard := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const BoardArt := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const SignalCeremony := preload("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const CACHE_REGIONS := ["chrome", "paper_static", "tray_static", "header", "footer"]
const READ_LAYERS := ["front", "lights", "paper_paint", "story_paper", "seam_lights",
	"release_lights", "story_result", "burst_lights", "ink_light"]
const PARTICLE_DISC_SEGMENTS := 64

var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var full := args.is_empty()
	if "--release-only" in args:
		await _verify_release_and_prewarm()
		await _verify_prewarm_activation()
	elif "--render-only" in args:
		await _verify_rendered_caches()
	elif "--batch-only" in args:
		await _verify_batching()
	elif "--read-only" in args:
		await _verify_read_invalidations()
	elif full or "--cache-only" in args:
		await _verify_static_caches()
		await _verify_release_and_prewarm()
		await _verify_prewarm_activation()
		if full:
			await _verify_batching()
			await _verify_read_invalidations()
	else:
		check(false, "signal_performance_test supports --cache-only, --batch-only, --read-only or --render-only")
	if failures.is_empty():
		if "--release-only" in args:
			print("PASS: Signal cache release, texture rebuild and sliced ceremony prewarm")
		elif "--render-only" in args:
			print("PASS: Signal five caches render representative pixels at both target sizes")
		elif "--batch-only" in args:
			print("PASS: Signal atlases, exact lines and ceremony particle triangles preserve their sources")
		elif "--read-only" in args:
			print("PASS: Signal read_time redraws only changing layers and leaves all five caches fixed")
		elif full:
			print("PASS: Signal static caches, precise reading invalidation and draw batches preserve content")
		else:
			print("PASS: Signal five caches stay fixed during pointer motion and ceremony, rebake on state, and release")
	for failure in failures:
		print("FAIL: ", failure)
	quit(int(not failures.is_empty()))


func _settle() -> void:
	await process_frame
	# A real renderer can otherwise count both disable callbacks before its first draw.
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	await process_frame
	await process_frame


func _verify_batching() -> void:
	await _verify_symbol_atlas()
	await _verify_card_group()
	await _verify_miniature_number_overlap()
	await _verify_clip_group()
	await _verify_dashes_imprint_and_draw_sources()
	await _verify_ceremony_particles()
	await _verify_ceremony_texture_batch()


func _verify_symbol_atlas() -> void:
	var art := BoardArt.new()
	check(art.has_method("symbol_texture"), "Art exposes symbol_texture(symbol)")
	check(art.has_method("symbol_source"), "Art exposes symbol_source(symbol, size)")
	if not art.has_method("symbol_texture") or not art.has_method("symbol_source"):
		return
	var first: Texture2D = art.call("symbol_texture", 0)
	check(first is ImageTexture, "The six glyphs share one runtime ImageTexture")
	if first == null:
		return
	check(first.get_size() == Vector2(288, 48), "The transparent atlas is exactly 288x48")
	var atlas_image := first.get_image()
	check(atlas_image != null and atlas_image.get_format() == Image.FORMAT_RGBA8,
		"The runtime atlas stores RGBA8 pixels")
	if atlas_image == null:
		return
	check(not atlas_image.has_mipmaps(), "The runtime atlas never allocates unused mipmaps")
	var regions: Variant = art.get("_symbol_regions")
	check(regions is Array and regions.size() == 6, "The Art instance owns six source regions")
	var other_art := BoardArt.new()
	var other_atlas: Texture2D = other_art.call("symbol_texture", 0)
	check(other_atlas != null and other_atlas != first, "Atlas allocation is per Art, never static or global")
	other_atlas = null
	other_art = null
	for symbol in range(6):
		var texture: Texture2D = art.call("symbol_texture", symbol)
		check(texture == first, "Symbol %d reuses the one allocated atlas" % symbol)
		var source: Rect2 = art.call("symbol_source", symbol, Vector2(48, 48))
		check(source == Rect2(symbol * 48, 0, 48, 48), "Symbol %d maps to its own 48x48 source region" % symbol)
		if regions is Array and regions.size() == 6:
			check(regions[symbol] == source, "Symbol %d helper returns its stored source region" % symbol)
			for previous in range(symbol):
				check(not source.intersects(regions[previous]), "Symbol regions %d and %d do not overlap" % [previous, symbol])
		var original_texture := load("res://assets/signal-play/" + BoardArt.SYMBOL_FILES[symbol] + ".png") as Texture2D
		check(original_texture != null, "Original symbol %d remains available for pixel comparison" % symbol)
		if original_texture == null:
			continue
		var original := original_texture.get_image()
		original.convert(Image.FORMAT_RGBA8)
		check(original.get_size() == Vector2i(48, 48), "Original symbol %d is 48x48" % symbol)
		var pixels_match: bool = original.get_size() == Vector2i(48, 48)
		if pixels_match:
			for y in range(48):
				for x in range(48):
					if atlas_image.get_pixel(symbol * 48 + x, y) != original.get_pixel(x, y):
						pixels_match = false
						break
				if not pixels_match:
					break
		check(pixels_match, "Atlas symbol %d preserves every original RGBA source pixel" % symbol)
	var art_reference: WeakRef = weakref(art)
	var atlas_reference: WeakRef = weakref(first)
	first = null
	art = null
	await process_frame
	await process_frame
	check(art_reference.get_ref() == null, "Releasing Art releases its instance owner")
	check(atlas_reference.get_ref() == null, "Releasing Art releases the runtime atlas by WeakRef")


func _verify_card_group() -> void:
	var art := BoardArt.new()
	for method in ["card_parts", "card_group_parts", "card_group"]:
		check(art.has_method(method), "Art exposes staged card API " + method)
	if not art.has_method("card_parts") or not art.has_method("card_group_parts") or not art.has_method("card_group"):
		return
	var atlas: Texture2D = art.call("symbol_texture", 0)
	var descriptors: Array = [
		{"center": Vector2(40, 50), "extent": Vector2(32, 48), "cols": 2,
			"cells": [{"x": 0, "y": 0, "v": 0}, {"x": 1, "y": 2, "v": 4}],
			"tint": Color(0.98, 0.89, 0.74, 0.72), "angle": 0.0, "scale": 1.0,
			"transform": Vector2(3, -2), "bottom_pad": 5.0, "top_pad": 1.5},
		{"center": Vector2(91, 67), "extent": Vector2(48, 32), "cols": 3,
			"cells": [{"x": 2, "y": 1, "v": 5}, {"x": 0, "y": 1, "v": 2}, {"x": 1, "y": 0, "v": 3}],
			"tint": Color(1, 0.96, 0.86, 0.43), "angle": 0.22, "scale": 0.87,
			"transform": Vector2(-4, 6), "bottom_pad": 0.0, "top_pad": 0.0},
	]
	var staged: Variant = art.call("card_group_parts", descriptors)
	check(staged is Array and staged.size() == descriptors.size(),
		"Card grouping returns exactly one computed part record per input card, with no missing or duplicate cards")
	if not staged is Array or staged.size() != descriptors.size():
		return
	for index in range(descriptors.size()):
		var descriptor: Dictionary = descriptors[index]
		var parts: Dictionary = staged[index]
		var center: Vector2 = descriptor.center
		var extent: Vector2 = descriptor.extent
		var transform: Vector2 = descriptor.transform
		var tint: Color = descriptor.tint
		var bottom_pad := float(descriptor.bottom_pad)
		var top_pad := float(descriptor.top_pad)
		var box := Rect2(-extent * 0.5, extent)
		var symbols: Rect2 = art.symbol_area(box, bottom_pad, top_pad)
		var dimensions := Vector2(int(descriptor.cols), 3 if int(descriptor.cols) == 2 else 2)
		var cell_size := symbols.size / dimensions
		check(parts.get("origin") == center + transform and parts.get("transform") == transform,
			"Card %d retains its exact center and transform" % index)
		check(is_equal_approx(float(parts.get("angle", -1.0)), float(descriptor.angle))
			and is_equal_approx(float(parts.get("scale", -1.0)), float(descriptor.scale)),
			"Card %d retains its exact angle and scale for the single-card fallback" % index)
		check(parts.get("tint") == tint and parts.get("box") == box and parts.get("symbols") == symbols
			and parts.get("cell_size") == cell_size,
			"Card %d retains extent, tint, symbol area, padding and cell size" % index)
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
		check(parts.get("vertical") == vertical and parts.get("horizontal") == horizontal
			and parts.get("footer") == footer,
			"Card %d computes exactly the original vertical, horizontal and footer line endpoints" % index)
		var glyphs: Variant = parts.get("glyphs")
		check(glyphs is Array and glyphs.size() == descriptor.cells.size(),
			"Card %d has exactly one staged glyph per authored cell" % index)
		if not glyphs is Array or glyphs.size() != descriptor.cells.size():
			continue
		for glyph_index in range(glyphs.size()):
			var cell: Dictionary = descriptor.cells[glyph_index]
			var glyph: Dictionary = glyphs[glyph_index]
			var spot := symbols.position + (Vector2(float(cell.x), float(cell.y)) + Vector2.ONE * 0.5) * cell_size
			var side: float = art.symbol_size(cell_size)
			var target := Rect2(spot - Vector2.ONE * side * 0.5, Vector2.ONE * side)
			check(int(glyph.get("v", -1)) == int(cell.v) and glyph.get("target") == target,
				"Card %d glyph %d keeps input order, symbol identity and exact target rect" % [index, glyph_index])
			check(art.symbol_texture(int(cell.v)) == atlas
				and art.symbol_source(int(cell.v), Vector2(48, 48)) == Rect2(int(cell.v) * 48, 0, 48, 48),
				"Card %d glyph %d resolves through the same per-Art atlas and source region" % [index, glyph_index])

	var art_source := _read_source("res://scenes/star-letter-weaving/signal_board_art.gd")
	var card_source := _function_source(art_source, "card")
	var group_parts_source := _function_source(art_source, "card_group_parts")
	var group_source := _function_source(art_source, "card_group")
	check("card_parts(" in card_source, "Existing single Art.card drawing consumes the same computed parts")
	check("card_parts(" in group_parts_source, "Grouped cards consume the single-card geometry builder")
	check("card_group_parts(cards)" in group_source and "card(canvas" in group_source,
		"Card group paints the computed parts and retains an exact per-card fallback for rotated or scaled descriptors")
	check("float(parts.angle) != 0.0" in group_source and "float(parts.scale) != 1.0" in group_source
		and not "is_zero_approx(float(parts.angle))" in group_source
		and not "is_equal_approx(float(parts.scale), 1.0)" in group_source,
		"Every nonzero angle or non-unit scale, however small, uses the exact single-card path")
	var face_at := group_source.find("face(canvas")
	var grids_at := group_source.find("draw_multiline(")
	var glyphs_at := group_source.find("draw_texture_rect_region(")
	check(face_at >= 0 and grids_at > face_at and glyphs_at > grids_at,
		"Grouped fast path issues all faces, then grid groups, then atlas symbols")
	check("symbol_texture(" in group_source and "symbol_source(" in group_source,
		"Grouped glyphs resolve through the existing shared atlas helpers")
	for parameter in ["center", "extent", "cols", "cells", "tint", "angle", "scale", "transform", "bottom_pad", "top_pad"]:
		check(parameter in group_source, "Single-card fallback forwards " + parameter)

	var ceremony_source := _read_source("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
	var paper_source := _function_source(ceremony_source, "paint_paper")
	check("_art.card_group(" in paper_source and "if rim > 0:" in paper_source
		and "_art.card(canvas" in paper_source,
		"Ceremony groups rim-free miniatures and keeps exact per-card order while rims are visible")
	check("_art.card_number(" in paper_source and "_art.clip_group(" in paper_source,
		"Ceremony keeps card numbers and groups seam clips in their existing layer")
	var board_source := _read_source("res://scenes/star-letter-weaving/signal_board_view.gd")
	var letter_source := _function_source(board_source, "_paint_letter_cards")
	check("_art.card_group(" in letter_source and not "_art.card(_story_result" in letter_source,
		"Final-letter imprints use grouped cards while retaining their existing painter")


func _verify_miniature_number_overlap() -> void:
	var ceremony := SignalCeremony.new(BoardArt.new())
	check(ceremony.has_method("_miniature_number_overlap"),
		"Ceremony exposes real miniature-number/later-card overlap eligibility")
	if not ceremony.has_method("_miniature_number_overlap"):
		return
	var vertical_cards: Array = []
	var vertical_numbers: Array = []
	for box: Rect2 in [Rect2(40, 20, 20, 30), Rect2(40, 50, 20, 30), Rect2(40, 80, 20, 30)]:
		vertical_cards.append({"center": box.get_center(), "extent": box.size})
		vertical_numbers.append({"at": box.position + Vector2(-6, 6)})
	check(not bool(ceremony.call("_miniature_number_overlap", vertical_cards, vertical_numbers)),
		"Vertical S01-style miniatures retain card_group eligibility when no later card covers a number")
	var left := Rect2(16, 16, 40, 60)
	var right := Rect2(56, 16, 40, 60)
	for test_case: Array in [[[right, left], true], [[left, right], false]]:
		var cards: Array = []
		var numbers: Array = []
		for box: Rect2 in test_case[0]:
			cards.append({"center": box.get_center(), "extent": box.size})
			numbers.append({"at": box.position + Vector2(-6, 6)})
		check(bool(ceremony.call("_miniature_number_overlap", cards, numbers)) == bool(test_case[1]),
			"Abutment order %s has expected number occlusion eligibility" % str(test_case[0]))


func _verify_clip_group() -> void:
	var art := BoardArt.new()
	for method in ["clip_parts", "clip_group_parts", "clip_group_overlap", "clip_group"]:
		check(art.has_method(method), "Art exposes staged clip API " + method)
	if not art.has_method("clip_parts") or not art.has_method("clip_group_parts") \
			or not art.has_method("clip_group_overlap") or not art.has_method("clip_group"):
		return
	var descriptors: Array = [
		{"center": Vector2(20, 25), "cell": 16.0, "vertical": false, "transform": Vector2(2, 3),
			"progress": 1.0, "opacity": 1.0, "miniature": false},
		{"center": Vector2(70, 25), "cell": 23.8, "vertical": true, "transform": Vector2(-2, 1),
			"progress": 0.5, "opacity": 0.95, "miniature": false},
		{"center": Vector2(125, 30), "cell": 20.0, "vertical": false, "transform": Vector2(4, -2),
			"progress": 0.25, "opacity": 0.5, "miniature": false},
		{"center": Vector2(35, 105), "cell": 12.0, "vertical": true, "transform": Vector2(-3, 4),
			"progress": 1.0, "opacity": 1.0, "miniature": true},
		{"center": Vector2(110, 100), "cell": 16.0, "vertical": false, "transform": Vector2(7, 5),
			"progress": 0.75, "opacity": 0.949, "miniature": false},
	]
	var staged: Variant = art.call("clip_group_parts", descriptors)
	check(staged is Array and staged.size() == descriptors.size(),
		"Clip grouping creates exactly one descriptor part per input clip without drops or duplicates")
	if not staged is Array or staged.size() != descriptors.size():
		return
	for index in range(descriptors.size()):
		var descriptor: Dictionary = descriptors[index]
		var parts: Dictionary = staged[index]
		var center: Vector2 = descriptor.center
		var cell := float(descriptor.cell)
		var vertical := bool(descriptor.vertical)
		var transform: Vector2 = descriptor.transform
		var progress := float(descriptor.progress)
		var opacity := float(descriptor.opacity)
		var miniature := bool(descriptor.miniature)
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
		var tint := Color(1.0 + 0.30 * flare, 1.0 + 0.14 * flare, 1.0, opacity)
		var expected_bounds := _clip_test_bounds(Transform2D(angle, origin), box)
		if shadow:
			var shadow_rect := box.grow(-0.5).grow(4.0)
			shadow_rect.position += Vector2(0, 2)
			expected_bounds = expected_bounds.merge(_clip_test_bounds(Transform2D(angle, origin), shadow_rect))
		check(parts.get("center") == center and parts.get("cell") == cell
			and parts.get("vertical") == vertical and parts.get("transform") == transform
			and parts.get("progress") == progress and parts.get("opacity") == opacity
			and parts.get("miniature") == miniature,
			"Clip %d retains every original input value and descriptor identity" % index)
		check(parts.get("origin") == origin and parts.get("normal") == normal
			and is_equal_approx(float(parts.get("angle", -1.0)), angle),
			"Clip %d preserves horizontal/vertical progress offset and canvas angle" % index)
		check(is_equal_approx(float(parts.get("flare", -1.0)), flare)
			and is_equal_approx(float(parts.get("bump", -1.0)), bump)
			and parts.get("extent") == extent and parts.get("box") == box,
			"Clip %d preserves flare, extent bump, miniature scaling and local box" % index)
		check(parts.get("shadow") == shadow and parts.get("tint") == tint,
			"Clip %d preserves exact shadow threshold and mixed opacity/flare tint" % index)
		check(parts.get("bounds") == expected_bounds,
			"Clip %d computes transformed texture and shadow bounds for exact overlap fallback" % index)
	check(bool(staged[0].shadow) and bool(staged[1].shadow) and not bool(staged[2].shadow)
		and not bool(staged[3].shadow) and not bool(staged[4].shadow),
		"Opacity 1 and 0.95 cast shadows; mixed opacity, 0.949 and miniature clips do not")

	var disjoint: Variant = art.call("clip_group_parts", [descriptors[0], descriptors[1]])
	check(not bool(art.call("clip_group_overlap", disjoint)),
		"Separated horizontal and vertical clips are eligible for grouped drawing")
	var colliding: Variant = art.call("clip_group_parts", [
		{"center": Vector2(50, 50), "cell": 16.0, "vertical": false, "transform": Vector2.ZERO, "opacity": 1.0},
		{"center": Vector2(52, 51), "cell": 16.0, "vertical": true, "transform": Vector2.ZERO, "opacity": 0.5},
	])
	check(bool(art.call("clip_group_overlap", colliding)),
		"Intersecting transformed shadow/texture bounds require original per-clip ordering")
	check(not bool(art.call("clip_group_overlap", [])) and not bool(art.call("clip_group_overlap", [staged[0]])),
		"Empty and single-clip groups have no overlap")

	var art_source := _read_source("res://scenes/star-letter-weaving/signal_board_art.gd")
	check("clip_parts(" in _function_source(art_source, "clip"),
		"Original single Art.clip consumes the tested clip parts")
	var group_source := _function_source(art_source, "clip_group")
	check("clip_group_overlap(staged)" in group_source and "clip(canvas" in group_source,
		"Clip group actively uses the tested overlap guard and original per-clip fallback")
	var ceremony_source := _read_source("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
	check("_art.clip_group(canvas" in _function_source(ceremony_source, "paint_paper"),
		"Ceremony nonlighting seam loop submits its clip descriptors through the group API")
	var board_source := _read_source("res://scenes/star-letter-weaving/signal_board_view.gd")
	check("_art.clip_group(_story_result" in _function_source(board_source, "_paint_letter_cards"),
		"Final-letter miniature seam loop submits through the group API on its original painter")


func _clip_test_bounds(transform: Transform2D, rect: Rect2) -> Rect2:
	var points: Array[Vector2] = [rect.position, Vector2(rect.end.x, rect.position.y), rect.end,
		Vector2(rect.position.x, rect.end.y)]
	var first := transform * points[0]
	var bounds := Rect2(first, Vector2.ZERO)
	for index in range(1, points.size()):
		bounds = bounds.expand(transform * points[index])
	return bounds


func _verify_dashes_imprint_and_draw_sources() -> void:
	var art_source := _read_source("res://scenes/star-letter-weaving/signal_board_art.gd")
	var board_source := _read_source("res://scenes/star-letter-weaving/signal_board_view.gd")
	var card_source := _function_source(art_source, "card")
	check(card_source.count("draw_multiline(") == 3 and not "draw_line(" in card_source,
		"Card grid lines use one multiline for each of the three original color groups")
	for color in ["#8f663738", "#8f66373d", "#a4794e49"]:
		check(color in card_source, "Card grid retains distinct original color " + color)
	check("symbol_texture(" in card_source and "draw_texture_rect_region(" in card_source,
		"Every Art.card glyph draws its region from the shared atlas")
	var peek_source := _function_source(board_source, "_draw_peek")
	check("_art.symbol_texture(" in peek_source and "draw_texture_rect_region(" in peek_source
		and not "_art.image(Art.SYMBOL_FILES" in peek_source,
		"Signal _draw_peek clips regions from the same atlas")
	check("draw_set_transform(shift)" in peek_source, "Peek clipping keeps its original transform and target rectangles")
	var preview_source := _function_source(board_source, "_paint_preview")
	check("draw_rect(" in preview_source, "Preview retains its translucent fill")
	check(preview_source.count("draw_multiline(") == 2 and not "draw_dashed_line(" in preview_source,
		"Preview submits one dashed-edge multiline and one separate conflict-cross multiline")
	check("1.0, false" in preview_source, "Preview dashed edges retain width 1.0 and antialiased=false")
	check("1.4, true" in preview_source, "Conflict crosses retain width 1.4 and antialiased=true")
	var mark_source := _function_source(board_source, "_mark_contact")
	check("draw_circle(" in mark_source and "4.5" in mark_source,
		"Other _mark_contact callers retain their backed circular marker")

	var orphans := Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)
	var board := SignalBoard.instantiate() as Control
	check(board.has_method("_aligned_dash_segments"), "Board exposes exact Godot-aligned dash expansion")
	if board.has_method("_aligned_dash_segments"):
		var even_adjusted: PackedVector2Array = board.call("_aligned_dash_segments", Vector2.ZERO, Vector2(10, 0))
		check(even_adjusted == PackedVector2Array([Vector2(0, 0), Vector2(3.5, 0), Vector2(6.5, 0), Vector2(10, 0)]),
			"Aligned dashes preserve ceil, odd step count, symmetric offset and final endpoint")
		var exact: PackedVector2Array = board.call("_aligned_dash_segments", Vector2.ZERO, Vector2(9, 0))
		check(exact == PackedVector2Array([Vector2(0, 0), Vector2(3, 0), Vector2(6, 0), Vector2(9, 0)]),
			"An exactly divisible edge keeps both aligned dash endpoints")
		var short_line: PackedVector2Array = board.call("_aligned_dash_segments", Vector2.ZERO, Vector2(2, 0))
		check(short_line == PackedVector2Array([Vector2.ZERO, Vector2(2, 0)]),
			"A short edge uses Godot's solid-line fallback")

	check(board.has_method("_build_imprint_dot_geometry"), "Board exposes the production imprint geometry builder")
	if board.has_method("_build_imprint_dot_geometry"):
		var frame := Rect2(10, 20, 118, 80)
		var reveal := 0.75
		board.call("_build_imprint_dot_geometry", frame, reveal)
		var vertices: PackedVector2Array = board.get("_imprint_vertices")
		var colors: PackedColorArray = board.get("_imprint_colors")
		var indices: PackedInt32Array = board.get("_imprint_indices")
		var cols := floori((frame.size.x - 15) / 8.0)
		var rows := floori((frame.size.y - 15) / 8.0)
		var dots := cols * rows
		check(vertices.size() == dots * 4 and colors.size() == dots * 4 and indices.size() == dots * 6,
			"Every imprint dot submits four vertices, four colors and six indices in one shared array")
		var grid := frame.get_center() - Vector2(cols - 1, rows - 1) * 4.0
		var gold := Color("#a27039")
		var geometry_ok := true
		var colors_ok := true
		var indices_ok := true
		for y in range(rows):
			for x in range(cols):
				var dot := y * cols + x
				var base := dot * 4
				var center := grid + Vector2(x, y) * 8.0
				var expected := [center + Vector2(0, -0.52), center + Vector2(0.52, 0),
					center + Vector2(0, 0.52), center + Vector2(-0.52, 0)]
				var alpha := 0.20 if x % 4 == 0 and y % 4 == 0 else 0.10
				var expected_color := Color(gold, alpha * reveal)
				for corner in range(4):
					geometry_ok = geometry_ok and vertices[base + corner].is_equal_approx(expected[corner])
					colors_ok = colors_ok and colors[base + corner] == expected_color
				var index_base := dot * 6
				var expected_indices := [base, base + 1, base + 2, base, base + 2, base + 3]
				for offset in range(6):
					indices_ok = indices_ok and indices[index_base + offset] == expected_indices[offset]
		check(geometry_ok, "All imprint diamonds retain their 8px grid centers and 0.52px radius")
		check(colors_ok, "All imprint vertices retain gold and both reveal-scaled alpha classes")
		check(indices_ok, "Each imprint diamond uses the expected two-triangle index winding")
		board.call("_build_imprint_dot_geometry", frame, reveal)
		check((board.get("_imprint_vertices") as PackedVector2Array).size() == dots * 4
			and (board.get("_imprint_indices") as PackedInt32Array).size() == dots * 6,
			"Rebuilding reuses cleared board-owned buffers instead of appending duplicates")

	var imprint_source := _function_source(board_source, "_paint_imprint_frame")
	check(imprint_source.count("canvas_item_add_triangle_array(") == 1
		and "RenderingServer.canvas_item_add_triangle_array" in imprint_source,
		"Production submits exactly one RenderingServer triangle array per imprint draw")
	check("_build_imprint_dot_geometry(frame, reveal)" in imprint_source,
		"Production submits the tested generated imprint arrays")
	check(not "draw_circle(" in imprint_source, "The old per-dot draw_circle loop is absent")
	check(imprint_source.count("draw_multiline(") == 1 and not "draw_line(" in imprint_source
		and "range(-4, 5)" in imprint_source and "[-1.0, 1.0]" in imprint_source
		and "0.8, true" in imprint_source,
		"All 18 side ticks share one original-width antialiased multiline")
	check(imprint_source.count("Dialog.rounded(") == 2, "The two rounded imprint frame calls remain unchanged")

	var board_art: Variant = board.get("_art")
	var board_art_reference: WeakRef = weakref(board_art)
	var board_atlas: Texture2D = board_art.call("symbol_texture", 0) if board_art.has_method("symbol_texture") else null
	var board_atlas_reference: WeakRef = weakref(board_atlas) if board_atlas != null else null
	board_atlas = null
	board_art = null
	board.free()
	check(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT) == orphans,
		"Freeing a board before tree entry leaves no orphan gesture nodes")
	await process_frame
	check(board_art_reference.get_ref() == null, "Freeing the board releases its Art owner")
	check(board_atlas_reference == null or board_atlas_reference.get_ref() == null,
		"Freeing the board releases its atlas by WeakRef")


func _verify_ceremony_particles() -> void:
	var source := _read_source("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
	for method in ["_begin_particle_batch", "_append_particle_disc", "_queue_particle_line",
		"_queue_particle_polyline", "_flush_particle_batch"]:
		check(("func " + method + "(") in source, "Ceremony exposes " + method)
	var spark_source := _function_source(source, "_spark")
	check("_append_particle_disc(" in spark_source and "_queue_particle_line(" in spark_source
		and not "draw_circle(" in spark_source and not "draw_line(" in spark_source,
		"Spark circles and starburst segments enter reusable batches instead of per-particle draw calls")
	for method in ["_release_dust", "_paint_opening_dust"]:
		var effect_source := _function_source(source, method)
		check("_begin_particle_batch()" in effect_source and "_flush_particle_batch(canvas)" in effect_source,
			method + " owns one complete particle batch")
		check(not "draw_circle(" in effect_source and not "draw_line(" in effect_source,
			method + " has no residual per-particle circle or line submission")
	var paper_source := _function_source(source, "paint_paper")
	check("_begin_particle_batch()" in paper_source and "_flush_particle_batch(canvas)" in paper_source,
		"Lighting paper owns one batch across all contacts and strand sparks")
	check(not "draw_circle(" in paper_source and not "draw_line(" in paper_source,
		"Contact circles, pulse lines and strand stars leave no hot-loop draw calls")
	var strand_source := _function_source(source, "_strand")
	check("for step in 9" in strand_source and strand_source.count("_queue_particle_polyline(") == 2
		and not "draw_polyline(" in strand_source and not "draw_multiline(" in strand_source
		and "0.28 * brightness" in strand_source and "5.0" in strand_source
		and "0.72 * brightness" in strand_source and "2.0" in strand_source,
		"Both exact nine-point strands retain joined miter/feather geometry inside the shared triangle batch")
	var flush_source := _function_source(source, "_flush_particle_batch")
	check(flush_source.count("canvas_item_add_triangle_array(") == 1
		and "_particle_indices" in flush_source and "_particle_vertices" in flush_source and "_particle_colors" in flush_source,
		"Each active effect group submits its circle geometry through one triangle-array helper")
	check("draw_multiline(" in flush_source and not "draw_line(" in flush_source,
		"Exact color/width line groups flush as multilines")
	var symbol_source := _function_source(source, "_light_symbol")
	check("_art.symbol_texture(" in symbol_source and "_art.symbol_source(" in symbol_source
		and "draw_texture_rect_region(" in symbol_source and not "_art.image(BoardArt.SYMBOL_FILES" in symbol_source,
		"Ceremony symbols use the per-Art atlas with their original target and tint")

	var ceremony := SignalCeremony.new(BoardArt.new())
	for method in ["_begin_particle_batch", "_append_particle_disc", "_queue_particle_line", "_queue_particle_polyline"]:
		if not ceremony.has_method(method):
			return
	ceremony.call("_begin_particle_batch")
	var center := Vector2(10, 20)
	var radius := 0.75
	var ink := Color(1.0, 0.8, 0.4, 0.6)
	ceremony.call("_append_particle_disc", center, radius, ink)
	var vertices: PackedVector2Array = ceremony.get("_particle_vertices")
	var colors: PackedColorArray = ceremony.get("_particle_colors")
	var indices: PackedInt32Array = ceremony.get("_particle_indices")
	var segments := PARTICLE_DISC_SEGMENTS
	var expected_vertices := 1 + (segments + 1) * 2
	var expected_indices := segments * 9
	check(vertices.size() == expected_vertices and colors.size() == expected_vertices and indices.size() == expected_indices,
		"One antialiased disc uses a center, closed 64-sector inner/feather rings and three triangles per sector")
	if vertices.size() == expected_vertices and colors.size() == expected_vertices and indices.size() == expected_indices:
		var inner_radius := maxf(0.0, radius - 1.25 * 0.25)
		var feather := 1.25
		var diameter := inner_radius * 2.0
		if 0.0 <= diameter and diameter < 1.0:
			feather *= diameter * 0.5
		var outer_offset := segments + 2
		var geometry_ok := vertices[0].is_equal_approx(center)
		var colors_ok := colors[0] == ink
		for i in range(segments + 1):
			var angle := i * TAU / float(segments)
			var direction := Vector2(cos(angle), sin(angle))
			geometry_ok = geometry_ok and vertices[1 + i].is_equal_approx(center + direction * inner_radius)
			geometry_ok = geometry_ok and vertices[outer_offset + i].is_equal_approx(center + direction * (inner_radius + feather))
			colors_ok = colors_ok and colors[1 + i] == ink and colors[outer_offset + i] == Color(ink, 0.0)
		var indices_ok := true
		for i in range(segments):
			var inner := 1 + i
			var outer := outer_offset + i
			var expected := [0, inner, inner + 1,
				inner, outer, inner + 1,
				outer, outer + 1, inner + 1]
			for offset in range(9):
				indices_ok = indices_ok and indices[i * 9 + offset] == expected[offset]
		check(geometry_ok, "Disc tessellation preserves Godot's compensated inner radius, closed 64-sector ring and feather extent")
		check(colors_ok, "Disc center/inner vertices retain exact RGBA and only the feather ring fades to zero alpha")
		check(indices_ok, "Disc indices preserve the original center fan and feather-strip diagonal")
	ceremony.call("_begin_particle_batch")
	ceremony.call("_append_particle_disc", Vector2(3, 4), 0.5, ink)
	check((ceremony.get("_particle_vertices") as PackedVector2Array).size() == expected_vertices
		and (ceremony.get("_particle_indices") as PackedInt32Array).size() == expected_indices,
		"Beginning a new group clears and reuses all circle buffers without duplicate geometry")
	ceremony.call("_begin_particle_batch")
	var strand_points := PackedVector2Array([Vector2(0, 0), Vector2(10, 0), Vector2(10, 10)])
	ceremony.call("_queue_particle_polyline", strand_points, ink, 2.0)
	vertices = ceremony.get("_particle_vertices")
	colors = ceremony.get("_particle_colors")
	indices = ceremony.get("_particle_indices")
	check(vertices.size() == 32 and colors.size() == 32 and indices.size() == 78,
		"A joined three-point antialiased polyline expands to main/left/right strips inside the same reusable arrays")
	check(strand_points == PackedVector2Array([Vector2(0, 0), Vector2(10, 0), Vector2(10, 10)]),
		"Polyline expansion never mutates the authored curve samples")
	if vertices.size() == 32:
		var joint_ok := vertices[4].is_equal_approx(Vector2(10.5, -0.5)) and vertices[5].is_equal_approx(Vector2(9.5, 0.5))
		check(joint_ok, "The interior joint preserves Godot's clamped miter instead of disconnected segment caps")
		var caps_ok := vertices[0].is_equal_approx(Vector2(-1.25, -0.5))
		caps_ok = caps_ok and vertices[1].is_equal_approx(Vector2(-1.25, 0.5))
		caps_ok = caps_ok and vertices[8].is_equal_approx(Vector2(10.5, 11.25))
		caps_ok = caps_ok and vertices[9].is_equal_approx(Vector2(9.5, 11.25))
		check(caps_ok, "Both antialiased endpoint feathers retain the original compensated width and direction: " + str([
			vertices[0], vertices[1], vertices[8], vertices[9]]))
		check(colors[0] == Color(ink, 0.0) and colors[1] == Color(ink, 0.0)
			and colors[4] == ink and colors[5] == ink and colors[8] == Color(ink, 0.0) and colors[9] == Color(ink, 0.0),
			"Polyline solid joints and transparent endpoint feathers preserve exact RGBA")
	ceremony.call("_begin_particle_batch")
	ceremony.call("_queue_particle_line", Vector2.ZERO, Vector2.RIGHT, ink, 1.0, true)
	ceremony.call("_queue_particle_line", Vector2.ONE, Vector2(2, 2), ink, 1.0, true)
	ceremony.call("_queue_particle_line", Vector2.ZERO, Vector2.UP, Color(ink, 0.4), 1.0, true)
	ceremony.call("_queue_particle_line", Vector2.ZERO, Vector2.DOWN, ink, 2.0, true)
	var groups: Dictionary = ceremony.get("_particle_lines")
	check(groups.size() == 3, "Line batching separates two exact colors and two widths into three groups")
	var matching := 0
	for group: Dictionary in groups.values():
		if group.color == ink and is_equal_approx(float(group.width), 1.0) and bool(group.antialiased):
			matching = (group.points as PackedVector2Array).size()
	check(matching == 4, "Only exactly matching color/width/antialiasing segments share one multiline buffer")
	ceremony.call("_begin_particle_batch")
	var pool_value: Variant = ceremony.get("_particle_line_pool")
	check(pool_value is Array and (pool_value as Array).size() == 3,
		"Starting a new frame retains exactly the three allocated line buffers in an instance pool")
	if pool_value is Array:
		for group: Dictionary in (pool_value as Array):
			check((group.points as PackedVector2Array).is_empty(), "New groups reuse and clear every pooled line buffer")
	ceremony.call("_queue_particle_line", Vector2(4, 5), Vector2(6, 7), Color(0.2, 0.3, 0.4, 0.5), 3.0, false)
	check((ceremony.get("_particle_lines") as Dictionary).size() == 1
		and pool_value is Array and (pool_value as Array).size() == 3,
		"New exact alpha keys replace the previous frame without growing the reusable line pool")
	var ceremony_reference: WeakRef = weakref(ceremony)
	ceremony = null
	await process_frame
	check(ceremony_reference.get_ref() == null, "Releasing Ceremony releases its reusable particle and line buffers")


func _verify_ceremony_texture_batch() -> void:
	var art := BoardArt.new()
	var ceremony := SignalCeremony.new(art)
	check(ceremony.has_method("_queue_particle_texture"),
		"Ceremony exposes active-scope texture queueing")
	if not ceremony.has_method("_queue_particle_texture"):
		return
	var glow := art.image("read_glow")
	var atlas := art.symbol_texture(0)
	check(glow != null and atlas != null and glow.get_rid() != atlas.get_rid(),
		"Texture batch fixture has two distinct production texture RIDs")
	check(not bool(ceremony.get("_particle_batch_active")),
		"Texture queue is inactive outside the existing particle batch")
	check(not bool(ceremony.call("_queue_particle_texture", glow, Rect2(1, 2, 3, 4), Color.WHITE, Rect2(), false))
		and (ceremony.get("_particle_textures") as Dictionary).is_empty(),
		"Inactive queue returns the immediate-fallback response without retaining descriptors")

	ceremony._begin_particle_batch()
	check(bool(ceremony.get("_particle_batch_active")), "Existing begin scope activates texture batching")
	var glow_rect_a := Rect2(10, 20, 30, 40)
	var glow_rect_b := Rect2(100, 22, 34, 42)
	var glow_color_a := Color(0.9, 0.8, 0.4, 0.6)
	var glow_color_b := Color(0.8, 0.7, 0.3, 0.25)
	var symbol_rect := Rect2(50, 60, 20, 22)
	var symbol_color := Color(1.0, 0.8, 0.39, 0.75)
	var symbol_source := Rect2(96, 0, 48, 48)
	check(bool(ceremony.call("_queue_particle_texture", glow, glow_rect_a, glow_color_a, Rect2(), false)),
		"Queue accepts the first full glow descriptor")
	check(bool(ceremony.call("_queue_particle_texture", atlas, symbol_rect, symbol_color, symbol_source, true)),
		"Queue accepts the atlas region descriptor")
	check(bool(ceremony.call("_queue_particle_texture", glow, glow_rect_b, glow_color_b, Rect2(), false)),
		"Queue accepts a second descriptor for an existing RID")
	var groups := ceremony.get("_particle_textures") as Dictionary
	check(groups.size() == 2 and groups.has(glow.get_rid()) and groups.has(atlas.get_rid()),
		"Active descriptors group by actual texture RID, not path or symbol index")
	if groups.size() == 2:
		var glow_group: Dictionary = groups[glow.get_rid()]
		var atlas_group: Dictionary = groups[atlas.get_rid()]
		check(glow_group.texture == glow and glow_group.rid == glow.get_rid()
			and glow_group.rects == [glow_rect_a, glow_rect_b]
			and glow_group.colors == [glow_color_a, glow_color_b]
			and glow_group.sources == [Rect2(), Rect2()] and glow_group.regions == [false, false],
			"Glow group preserves both full-texture rects, exact colors and insertion order")
		check(atlas_group.texture == atlas and atlas_group.rid == atlas.get_rid()
			and atlas_group.rects == [symbol_rect] and atlas_group.colors == [symbol_color]
			and atlas_group.sources == [symbol_source] and atlas_group.regions == [true],
			"Atlas group preserves exact source region, rect, color and region mode")
	var pool := ceremony.get("_particle_texture_pool") as Array
	check(pool.size() == 2, "Two actual RIDs allocate exactly two reusable texture groups")
	var overflow := GradientTexture2D.new()
	check(not bool(ceremony.call("_queue_particle_texture", overflow, Rect2(1, 1, 2, 2), Color.WHITE, Rect2(), false))
		and pool.size() == 2 and groups.size() == 2,
		"The per-Ceremony pool is bounded and a third distinct RID requests immediate fallback")
	for cycle in range(5):
		ceremony._begin_particle_batch()
		check(groups.is_empty(), "Begin cycle %d clears the active RID dictionary" % cycle)
		var cleared := true
		for group: Dictionary in pool:
			cleared = cleared and group.texture == null and group.rects.is_empty() and group.colors.is_empty()
			cleared = cleared and group.sources.is_empty() and group.regions.is_empty()
		check(cleared, "Begin cycle %d leaves no stale texture, rect, color, source or region descriptor" % cycle)
		check(bool(ceremony.call("_queue_particle_texture", glow, glow_rect_a, glow_color_a, Rect2(), false)),
			"Queue accepts reused-pool descriptor in cycle %d" % cycle)
		check(pool.size() == 2 and groups.size() == 1,
			"Begin cycle %d reuses the same bounded pool without dictionary growth" % cycle)


func _verify_read_invalidations() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = Vector2(view.size)
	var completed = Attempt.open("", 1)
	for step: Dictionary in completed.level.hintActions:
		completed.act(completed._native_action(step))
	board.begin(completed)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_active(true)
	board.set_reduced_motion(false)
	check((board.get("_paper_static_view") as Control).visible and (board.get("_footer_view") as Control).visible,
		"Edit keeps the paper-static and footer cache views visible")
	board._read(true)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	(board.get_node("AmbientMotion") as AnimationPlayer).pause()
	board.set_process(false)
	board.set("read_time", 0.0)
	board._refresh()
	await _settle()
	check(board.get("_reading") == &"success", "Read invalidation fixture enters a real successful ceremony")
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"Success hides the blank paper-static and footer cache views")
	check(board.has_method("_read_vignette_amount"), "Board exposes the exact vignette output used by paint and invalidation")
	if board.has_method("_read_vignette_amount"):
		for sample: Array in [[0.0, 0.0], [0.11, 0.5], [0.22, 1.0], [0.50, 1.0],
			[1.85, 1.0], [2.135, 0.81], [2.42, 0.62], [2.50, 0.62]]:
			var actual := float(board.call("_read_vignette_amount", float(sample[0])))
			check(is_equal_approx(actual, float(sample[1])), "Vignette amount at %.3f is %.3f, got %.6f" % [
				float(sample[0]), float(sample[1]), actual])
	var board_source := _read_source("res://scenes/star-letter-weaving/signal_board_view.gd")
	check("_read_vignette_amount(read_time)" in _function_source(board_source, "_paint_read"),
		"The front painter uses the same exact vignette helper as read_time invalidation")
	var draws := {}
	for key in READ_LAYERS:
		draws[key] = 0
		(board.get("_" + key) as Control).draw.connect(func(): draws[key] += 1)
	var caches := {}
	for region in CACHE_REGIONS:
		caches[region] = {"vp": board.get("_" + region + "_vp") as SubViewport}
	var steps: Array = [
		[0.0, [], "Repeated initial time"],
		[0.10, ["front", "lights", "story_paper", "seam_lights"], "Opening vignette and paper keep static skip cached"],
		[0.10, [], "Repeated opening time"],
		[0.30, ["front", "lights", "story_paper", "seam_lights"], "Opening vignette reaches its bright plateau"],
		[0.50, ["story_paper", "seam_lights"], "Equal bright plateau does not redraw front or static skip"],
		[0.70, ["story_paper", "seam_lights", "release_lights"], "Release entry leaves static skip untouched"],
		[1.00, ["story_paper", "seam_lights", "release_lights"], "Gathering leaves static skip untouched"],
		[SignalCeremony.BLOOM, ["story_paper", "seam_lights", "release_lights", "burst_lights", "story_result"], "Bloom enters envelope and exits paper"],
		[1.30, ["release_lights", "burst_lights", "story_result"], "Post-bloom burst"],
		[1.85, ["lights", "release_lights", "burst_lights", "story_result"], "Letter entry retains equal bright front plateau"],
		[1.93, ["front", "lights", "release_lights", "burst_lights", "ink_light", "story_result"], "Ink entry"],
		[2.00, ["front", "lights", "release_lights", "burst_lights", "ink_light", "story_result"], "Release and burst exit"],
		[2.20, ["front", "lights", "ink_light", "story_result"], "Ink-only lighting"],
		[2.36, ["front", "lights", "ink_light", "story_result"], "Ink and ambient-lamp exit"],
		[2.40, ["front", "story_result"], "Skip and return fade"],
		[2.43, ["front", "story_result"], "Vignette reaches its final plateau"],
		[2.50, ["story_result"], "Equal final front plateau redraws only return motion"],
		[2.60, ["story_result"], "Finished success frame"],
		[2.60, [], "Repeated finished success frame"],
		[0.20, ["front", "lights", "story_paper", "seam_lights", "story_result"], "Backward jump restores opening and static skip"],
		[2.00, ["front", "lights", "story_paper", "seam_lights", "ink_light", "story_result"], "Forward jump clears paper and enters ink"],
		[1.50, ["front", "lights", "release_lights", "burst_lights", "ink_light", "story_result"], "Backward jump clears ink and enters release/burst"],
		[2.50, ["front", "release_lights", "burst_lights", "story_result"], "Forward jump restores final vignette and clears release/burst"],
		[2.50, [], "Repeated post-ceremony success value"],
		[0.50, ["front", "story_paper", "seam_lights", "story_result"], "Backward plateau jump restores full vignette and static skip"],
		[2.50, ["front", "story_paper", "seam_lights", "story_result"], "Forward plateau jump restores return vignette and envelope"],
		[2.55, ["story_result"], "Equal final plateau adds no front redraw"],
	]
	for step: Array in steps:
		await _check_read_step(board, draws, caches, float(step[0]), step[1], "success " + str(step[2]))

	board.set("_reading", &"failure")
	board.set("_result", {"message": "译读失败"})
	board.set("read_time", 0.0)
	board._refresh()
	await _settle()
	check((board.get("_paper_static_view") as Control).visible and (board.get("_footer_view") as Control).visible,
		"Failure keeps the real paper-static and footer cache views visible")
	for step: Array in [[0.10, ["front"]], [0.30, ["front"]], [0.50, ["front"]], [0.50, []]]:
		await _check_read_step(board, draws, caches, float(step[0]), step[1], "failure only redraws front")

	board.set("_reading", &"letter")
	board.set("read_time", 2.60)
	board._refresh()
	await _settle()
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"Letter hides the blank paper-static and footer cache views")
	for at in [2.60, 2.80, 3.00, 3.00]:
		await _check_read_step(board, draws, caches, at, [], "stable letter does not redraw")

	# Re-entry from the letter restores both views through the authoritative refresh,
	# and the re-shown bakes complete their normal two-frame disable lifecycle.
	var reentry = Attempt.open("", 1)
	board.begin(reentry)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	check(board.get("_reading") == &"" and (board.get("_paper_static_view") as Control).visible
		and (board.get("_footer_view") as Control).visible,
		"Edit re-entry restores the paper-static and footer cache views")
	for region in CACHE_REGIONS:
		check((board.get("_" + region + "_vp") as SubViewport).render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"Edit re-entry lets the re-shown " + region + " bake disable after its frames")

	# A cleared attempt re-enters straight into the letter with both views hidden.
	var cleared_again = Attempt.open("", 1)
	for step: Dictionary in cleared_again.level.hintActions:
		cleared_again.act(cleared_again._native_action(step))
	cleared_again.read()
	board.begin(cleared_again)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	check(board.get("_reading") == &"letter" and not (board.get("_paper_static_view") as Control).visible
		and not (board.get("_footer_view") as Control).visible,
		"Letter re-entry keeps the blank paper-static and footer cache views hidden")
	view.queue_free()
	await process_frame


func _check_read_step(board: Control, draws: Dictionary, caches: Dictionary, at: float,
		expected: Array, label: String) -> void:
	var before := draws.duplicate()
	var serials := _serials(board)
	var sizes := _sizes(caches)
	var rects := _bake_rects(board)
	board.set("read_time", at)
	await _settle()
	for key in READ_LAYERS:
		var delta := int(draws[key]) - int(before[key])
		var wanted := 1 if key in expected else 0
		check(delta == wanted, "%s: %s actual draw delta %d, expected %d at %.3f" % [label, key, delta, wanted, at])
	check(_serials(board) == serials, label + ": read_time leaves all five cache serials unchanged")
	check(_sizes(caches) == sizes, label + ": read_time leaves all five cache sizes unchanged")
	check(_bake_rects(board) == rects, label + ": read_time leaves all five fixed bake rects unchanged")


func _function_source(source: String, method: String) -> String:
	var start := source.find("func " + method + "(")
	if start < 0:
		return ""
	var finish := source.find("\nfunc ", start + 1)
	return source.substr(start, finish - start if finish >= 0 else source.length() - start)


func _read_source(path: String) -> String:
	var file := FileAccess.open(path, FileAccess.READ)
	return file.get_as_text() if file != null else ""


func _verify_prewarm_activation() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = Vector2(view.size)
	board.set_active(false)
	board.begin(Attempt.open("", 1))
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	var allowed: Array = board.READ_PREWARM_KEYS
	for frame in 3:
		await process_frame
	for key: String in allowed:
		check(not board._art._textures.has(key), "Inactive travel keeps " + key + " undecoded")
	check(not board._read_prewarm_running, "Inactive travel owns no running read prewarm")
	board.set_active(true)
	board._press_pointer(board.paper.get_center(), 0)
	for frame in 6:
		await process_frame
	check(board._read_prewarm_running and board._pointer == 0, "Held touch keeps prewarm pending")
	for key: String in allowed:
		check(not board._art._textures.has(key), "Active touch defers decoding " + key)
	board.set_active(false)
	await process_frame
	check(not board._read_prewarm_running, "Leaving during a held touch cancels deferred work")
	board.set_active(true)
	for frame in range(allowed.size() + 8):
		if board._art._textures.has("star_envelope_seal"):
			break
		await process_frame
	check(board._art._textures.has("star_envelope_seal") and not board._art._textures.has("letter_blank"),
		"The sheet is the next pending texture")
	board._press_pointer(board.paper.get_center(), 0)
	await process_frame
	board._release_pointer(board.paper.get_center())
	await process_frame
	check(not board._art._textures.has("letter_blank"), "Release gets a frame before decoding the letter sheet")
	var seen := {}
	for key: String in allowed:
		if board._art._textures.has(key):
			seen[key] = true
	for frame in range(allowed.size() + 8):
		await process_frame
		var additions := 0
		for key: String in allowed:
			if board._art._textures.has(key) and not seen.has(key):
				seen[key] = true
				additions += 1
		check(additions <= 1, "Resumed travel prewarm still decodes at most one texture per frame")
		var complete := true
		for key: String in allowed:
			complete = complete and board._art._textures.get(key) != null
		if complete and not board._read_prewarm_running:
			break
	for key: String in allowed:
		check(board._art._textures.get(key) != null, "Activating after travel fades resumes and caches " + key)
	check(not board._read_prewarm_running, "Activation-triggered prewarm ends at idle")
	view.queue_free()
	await process_frame


func _verify_release_and_prewarm() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = Vector2(view.size)
	board.begin(Attempt.open("", 1))
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_active(true)
	board.set_reduced_motion(true)
	await _settle()
	check(board.has_method("release_cache_viewports"), "Signal board exposes explicit cache and texture release")
	if not board.has_method("release_cache_viewports"):
		view.queue_free()
		await process_frame
		return
	var caches := {}
	for region in CACHE_REGIONS:
		caches[region] = board.get("_" + region + "_vp") as SubViewport
		check(caches[region].size.x > 1 and caches[region].size.y > 1, region + " starts with allocated pixels")
	await _verify_cache_retirement(board)
	board.set_active(false)
	board.hide()
	board.release_cache_viewports(false)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	board.set_reduced_motion(false)
	await _settle()
	for region in CACHE_REGIONS:
		var viewport := caches[region] as SubViewport
		check(viewport.size.x <= 2 and viewport.size.y <= 2 and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " shrinks and disables when returning to the route")
		check((board.get("_" + region + "_cache_key") as Array).is_empty(), region + " clears its stale content key")
	check(board._cache.pending.is_empty(), "Release cancels every pending cache waiter")
	check(not (board.get("_art")._textures as Dictionary).is_empty(), "Route release retains reusable board textures")

	board.begin(Attempt.open("", 2))
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	for region in CACHE_REGIONS:
		var viewport := caches[region] as SubViewport
		check(viewport.size.x > 1 and viewport.size.y > 1 and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " rebakes at full size after board re-entry")

	# Keep the automatic warm-up inactive while establishing a fully decoded baseline.
	await _settle()
	board.set_active(true)
	await _settle()
	var allowed: Array = board.READ_PREWARM_KEYS
	check(not allowed.is_empty() and board.has_method("_prewarm_read_ceremony"),
		"Signal board exposes its bounded read-ceremony prewarm list")
	if allowed.is_empty() or not board.has_method("_prewarm_read_ceremony"):
		view.queue_free()
		await process_frame
		return
	for key: String in allowed:
		board._art._textures.erase(key)
	var baseline: Array = board._art._textures.keys()
	var generation: int = int(board._read_prewarm_generation) + 1
	board._read_prewarm_generation = generation
	board._read_prewarm_running = true
	board._prewarm_read_ceremony.call_deferred(generation, board.attempt)
	var seen := {}
	for frame in range(allowed.size() + 8):
		await process_frame
		var additions := 0
		for key: String in board._art._textures.keys():
			if key in baseline or seen.has(key):
				continue
			seen[key] = true
			additions += 1
			check(key in allowed, "Read prewarm never decodes unrelated texture " + key)
		check(additions <= 1, "Read prewarm decodes at most one new texture per frame")
		var complete := true
		for key: String in allowed:
			complete = complete and board._art._textures.has(key)
		if complete and not board._read_prewarm_running:
			break
	for key: String in allowed:
		check(board._art._textures.get(key) != null, "Read prewarm caches " + key)
	check(not board._read_prewarm_running, "Completed read prewarm restores idle frame pacing")

	board.release_cache_viewports(true)
	check((board.get("_art")._textures as Dictionary).is_empty(), "Full release clears all Art textures")
	check(board._art._symbol_atlas == null and (board._art._symbol_regions as Array).is_empty(),
		"Full release clears the runtime symbol atlas and regions")
	check(board._emblem == null and board._read_stars == null, "Full release clears both direct ceremony backgrounds")
	check(board._art.image("read_glow") != null and board._art.symbol_texture(0) != null,
		"Art image and symbol atlas rebuild safely after a full release")
	view.queue_free()
	await process_frame


func _verify_cache_retirement(board: Control) -> void:
	# A hidden bake must retire its wake-up immediately when superseded.
	var header: Control = board._header_view
	var listeners := header.visibility_changed.get_connections().size()
	header.hide()
	board._cache.bake("header", board._header_bake_rect, board._header_vp.size)
	await _settle()
	check(header.visibility_changed.get_connections().size() == listeners + 1, "One hidden bake waits for visibility")
	board._cache.bake("header", board._header_bake_rect, board._header_vp.size)
	check(header.visibility_changed.get_connections().size() == listeners, "Rebaking retires the previous hidden waiter immediately")
	await _settle()
	var obsolete_tick: Callable = board._cache._tick
	board.begin(Attempt.open("", 2))
	var pending: Dictionary = board._cache.pending.duplicate()
	obsolete_tick.call()
	check(not pending.is_empty() and board._cache.pending == pending and process_frame.is_connected(board._cache._tick),
		"A prior session's in-flight frame cannot count down or disconnect the new session")
	check(header.visibility_changed.get_connections().size() == listeners, "begin retires the previous session's hidden waiter")
	await _settle()
	check(not process_frame.is_connected(board._cache._tick), "A hidden-only cache has no frame listener")
	header.show()
	check(process_frame.is_connected(board._cache._tick) and board._cache.pending.header == 2,
		"Showing a waiting layer schedules two fresh frames")
	await _settle()
	check(not process_frame.is_connected(board._cache._tick) and board._header_vp.render_target_update_mode == SubViewport.UPDATE_DISABLED, "The new session settles after becoming visible")
	# Deferred input from S02 must not consume work queued by S03 in the same tick.
	board._queue_refresh()
	var observed: Array[bool] = []
	var observe := func(): observed.append(board._refresh_pending)
	observe.call_deferred()
	board.begin(Attempt.open("", 3))
	board._queue_refresh()
	await _settle()
	check(observed == [true] and not board._refresh_pending, "Only S03's own deferred call flushes its queued input")


func _verify_static_caches() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = Vector2(view.size)
	var state = Attempt.open("", 1)
	board.begin(state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_active(true)
	board.set_reduced_motion(true)
	await _settle()

	var complete := true
	for key in ["_chrome_vp", "_paper_static_vp", "_tray_static_vp", "_header_vp", "_footer_vp",
		"_chrome_view", "_paper_static_view", "_tray_static_view", "_header_view", "_footer_view",
		"_paper_static_layer", "_tray_static_layer", "_header_layer", "_footer_layer"]:
		if board.get(key) == null:
			complete = false
			check(false, "Missing static cache node " + key)
	if not complete:
		view.queue_free()
		await process_frame
		return

	var caches := {}
	for region in CACHE_REGIONS:
		caches[region] = {
			"vp": board.get("_" + region + "_vp") as SubViewport,
			"view": board.get("_" + region + "_view") as Control,
			"rect": board.get("_" + region + "_bake_rect") as Rect2,
		}
		var cache: Dictionary = caches[region]
		check(cache.vp != null and cache.view != null, region + " owns a viewport and texture view")
		var cache_material := cache.view.material as CanvasItemMaterial
		check(cache_material != null, region + " uses a shared CanvasItemMaterial")
		if cache_material != null:
			check(cache_material.blend_mode == CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA,
				region + " composites premultiplied transparent-cache pixels without darkening them twice")
		check(cache.view.material == caches.chrome.view.material, region + " shares the one transparent-cache material")
		check((cache.rect as Rect2).has_area(), region + " has a fixed non-empty bake rect")
		check(cache.vp.size.x > 1 and cache.vp.size.y > 1, region + " allocates a physical-pixel viewport")
		check(cache.vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " returns to UPDATE_DISABLED after its initial bake")
		var physical := CanvasText.physical_transform(board.get("_layer") as Control).get_scale().abs()
		physical.x = maxf(1.0, physical.x)
		physical.y = maxf(1.0, physical.y)
		var expected_size := Vector2i(maxi(1, ceili(cache.rect.size.x * physical.x)),
			maxi(1, ceili(cache.rect.size.y * physical.y)))
		check(cache.vp.size == expected_size, region + " uses 1:1 physical pixels with ceil sizing")

	check((board.get("_base") as Control).get_parent() == caches.chrome.vp, "The original base painter moves under chrome")
	check((board.get("_header_layer") as Control).get_parent() == caches.header.vp, "Header painter draws into its own viewport")
	check((board.get("_footer_layer") as Control).get_parent() == caches.footer.vp, "Footer painter draws into its own viewport")
	check((board.get("_paper_static_layer") as Control).get_parent() == caches.paper_static.vp,
		"Static paper painter draws into its own viewport")
	check((board.get("_tray_static_layer") as Control).get_parent() == caches.tray_static.vp,
		"Static tray painter draws into its own viewport")
	check((board.get("_paper_paint") as Control).get_parent() == board.get("_paper_window"),
		"The paper painter remains the live painter in its original clip window")
	check((board.get("_tray_paint") as Control).get_parent() == board.get("_tray_window"),
		"The tray painter remains the live painter in its original clip window")
	check((caches.paper_static.view as Control).get_parent() == board.get("_paper_window"),
		"Static paper texture remains inside the original paper clip")
	check((caches.tray_static.view as Control).get_parent() == board.get("_tray_window"),
		"Static tray texture remains inside the original tray clip")
	check((caches.paper_static.view as Control).get_index() < (board.get("_paper_paint") as Control).get_index(),
		"Dynamic paper paints above its static texture")
	check((caches.tray_static.view as Control).get_index() < (board.get("_tray_paint") as Control).get_index(),
		"Dynamic tray paints above its static texture")
	for region in ["paper_static", "tray_static"]:
		var window := board.get("_paper_window" if region == "paper_static" else "_tray_window") as Control
		var painter := board.get("_" + region + "_layer") as Control
		var cache: Dictionary = caches[region]
		check(cache.rect == Rect2(Vector2.ZERO, window.size), region + " bakes exactly the local window bounds")
		check(painter.size == window.size, region + " painter bounds cover rect.size without a second global translation")
		check((cache.view as Control).size == window.size, region + " texture view covers the local window at zero")
		check((cache.vp as SubViewport).canvas_transform.origin == Vector2.ZERO,
			region + " viewport transform contains no second window translation")
	var layer := board.get("_layer") as Control
	var ordered: Array[CanvasItem] = [board.get("_background"), board.get("_lights"), caches.chrome.view,
		board.get("_paper_window"), board.get("_tray_window"), caches.header.view, caches.footer.view,
		board.get("_front"), board.get("_gesture_lamp_canvas"), board.get("_gesture_paint"), board.get("_story_window")]
	var indices: Array[int] = []
	for canvas in ordered:
		indices.append(canvas.get_index())
	check(indices == Array(range(indices.size())), "Chrome, windows, header, footer, front, gesture layers and story preserve paint order")
	var chrome_rect: Rect2 = caches.chrome.rect
	for rect: Rect2 in [board.get("_title"), board.paper, board.tray, board.footer, board.get("_tray_label")]:
		check(chrome_rect.encloses(rect), "Chrome cache encloses every static base component")
	if (board.get("_page_dots") as Rect2).has_area():
		check(chrome_rect.encloses(board.get("_page_dots")), "Chrome cache encloses page dots")
	var header_rect: Rect2 = caches.header.rect
	for rect: Rect2 in [board.get("_title"), board.get("_help"), board.get("_targets").Back.get_rect(),
		board.get("_targets").Settings.get_rect()]:
		check(header_rect.encloses(rect.grow(3.0)), "Header cache includes navigation and hint overshoot clearance")
	check((caches.footer.rect as Rect2).encloses(board.footer), "Footer cache encloses the complete tool strip")
	check(board.has_method("_make_cache_viewport"), "Cache viewport factory uses the brief's name")
	check(not board.has_method("_make_local_viewport"), "The old local viewport factory name is fully replaced")

	# Two visible invalidations in one pending window replace the serial. Drive the
	# real frame callback synchronously and observe the viewport, not just pending data.
	var header_viewport := caches.header.vp as SubViewport
	var header_bake := board.get("_header_bake_rect") as Rect2
	var serial_before_replacement := _serial(board, "header")
	board._cache.bake("header", header_bake, header_viewport.size)
	board._cache.bake("header", header_bake, header_viewport.size)
	var newest_serial := _serial(board, "header")
	check(newest_serial == serial_before_replacement + 2, "Both same-window invalidations receive new serials")
	board._cache._tick.call()
	check(_serial(board, "header") == newest_serial and header_viewport.render_target_update_mode != SubViewport.UPDATE_DISABLED,
		"The first frame cannot let an older serial disable the replacement bake")
	board._cache._tick.call()
	check(_serial(board, "header") == newest_serial and header_viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
		"Only the newest visible serial disables after its own second frame")
	check(not board._cache.pending.has("header"), "The completed newest bake leaves no pending header callback")

	var draws := {"background": 0, "tray_page_faces": 0, "base": 0, "paper_static_layer": 0, "tray_static_layer": 0, "header_layer": 0,
		"footer_layer": 0, "paper_paint": 0, "tray_paint": 0, "front": 0}
	for key in draws:
		(board.get("_" + key) as Control).draw.connect(func(): draws[key] += 1)
	var action: Dictionary = state.level.hintActions[0]
	var id := str(action.id)
	check(board.tray_slots.has(id), "The cache drag fixture starts from a real tray card")
	if not board.tray_slots.has(id):
		view.queue_free()
		await process_frame
		return
	var from: Vector2 = board.tray_slots[id].get_center()
	var target: Vector2 = board._origin() + (Vector2(action.x, action.y) + Vector2(2, 3) * 0.5) * board._cell()
	board._press_pointer(from, 0)
	board._move_pointer(from - Vector2(0, 15))
	board._flush_refresh()
	await _settle()
	var before_draws := draws.duplicate()
	var before_serials := _serials(board)
	var before_sizes := _sizes(caches)
	var camera: Vector2 = board.get("_camera")
	board._move_pointer(target - Vector2(8, 0))
	board._move_pointer(target)
	board._flush_refresh()
	await _settle()
	check(board.get("_camera") == camera, "The pure drag fixture does not trigger edge panning")
	for key in ["base", "paper_static_layer", "tray_static_layer", "header_layer", "footer_layer"]:
		check(draws[key] == before_draws[key], "Pure tray drag leaves " + key + " draw count flat")
	for key in ["paper_paint", "tray_paint", "front"]:
		check(draws[key] > before_draws[key], "Pure tray drag still redraws " + key)
	for region in caches:
		check(caches[region].vp.size == before_sizes[region], region + " does not resize during pure drag")
		check(caches[region].vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " remains disabled during pure drag")
		check(_serial(board, region) == before_serials[region], region + " does not rebake during pure drag")
	board._release_pointer(target)
	await _settle()
	check(state.state.poses.has(id), "The real drag still commits its card")
	for region in CACHE_REGIONS:
		check(_serial(board, region) > before_serials[region], region + " rebakes after count/history content changes")

	# A placed-card turn changes paper pixels only. The static chrome depends on the
	# number of placed cards, not their coordinates or orientation.
	var placed_turn := int(state.state.turns[id])
	var placed_count: int = state.state.poses.size()
	var placed_chrome := _serial(board, "chrome")
	board._select(id)
	board._rotate()
	board._refresh()
	await _settle()
	check(int(state.state.turns[id]) != placed_turn and state.state.poses.size() == placed_count,
		"The chrome fixture really rotates a placed card without changing the placed count")
	check(_serial(board, "chrome") == placed_chrome,
		"Rotating a placed card leaves the chrome cache serial unchanged")
	board._undo()
	await _settle()

	# Move that same placed card through the real pointer path. Its pose changes,
	# but chrome content and its cache serial must remain fixed.
	var move_from: Vector2 = board.paper_rect(id).get_center()
	var move_target := Vector2.ZERO
	var move_pose := Vector2i.ZERO
	var origin: Vector2 = board._origin()
	var cell_size: float = board._cell()
	var card_size := Vector2(2, 3) * cell_size
	var paper_window := (board.get("_paper_window") as Control).get_rect()
	var placed_position := Vector2i(state.state.poses[id].x, state.state.poses[id].y)
	for y in range(-2, 6):
		for x in range(-2, 6):
			var candidate := Vector2i(x, y)
			var box := Rect2(origin + Vector2(candidate) * cell_size, card_size)
			if candidate != placed_position and paper_window.encloses(box) and state.fits(id, {"x": x, "y": y, "r": int(state.state.turns[id])}):
				move_pose = candidate
				move_target = box.get_center()
				break
		if move_target != Vector2.ZERO:
			break
	check(move_target != Vector2.ZERO, "The chrome fixture finds a real legal destination for a placed-card move")
	if move_target != Vector2.ZERO:
		placed_chrome = _serial(board, "chrome")
		board._press_pointer(move_from, 0)
		board._move_pointer(move_from + Vector2(12, 0))
		board._move_pointer(move_target)
		board._flush_refresh()
		board._release_pointer(move_target)
		await _settle()
		check(Vector2i(state.state.poses[id].x, state.state.poses[id].y) == move_pose
			and state.state.poses.size() == placed_count,
			"The real pointer path moves a placed card without changing the placed count")
		check(_serial(board, "chrome") == placed_chrome,
			"Moving a placed card leaves the chrome cache serial unchanged")
		board._undo()
		await _settle()

	# Repeat with a card that already lives on the paper. Pointer coordinates and
	# pickup time must never enter a static key, while all dynamic painters stay live.
	var paper_from: Vector2 = board.paper_rect(id).get_center()
	var toward_center: Vector2 = (board.get("_paper_window") as Control).get_rect().get_center() - paper_from
	var paper_step := toward_center.normalized() * 12.0 if toward_center.length() > 0.1 else Vector2(12, 0)
	board._press_pointer(paper_from, 0)
	board._move_pointer(paper_from + paper_step)
	board._flush_refresh()
	await _settle()
	check(board.get("_gesture") == &"drag", "The second fixture really drags an existing paper card")
	before_draws = draws.duplicate()
	before_serials = _serials(board)
	before_sizes = _sizes(caches)
	camera = board.get("_camera")
	board._move_pointer(paper_from + paper_step + Vector2(2, 1))
	board._move_pointer(paper_from + paper_step + Vector2(4, 2))
	board._flush_refresh()
	await _settle()
	check(board.get("_camera") == camera, "Pure paper-card drag does not move the camera")
	for key in ["base", "paper_static_layer", "tray_static_layer", "header_layer", "footer_layer"]:
		check(draws[key] == before_draws[key], "Pure paper drag leaves " + key + " draw count flat")
	for key in ["paper_paint", "tray_paint", "front"]:
		check(draws[key] > before_draws[key], "Pure paper drag still redraws " + key)
	for region in CACHE_REGIONS:
		check(caches[region].vp.size == before_sizes[region], region + " does not resize during pure paper drag")
		check(caches[region].vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " remains disabled during pure paper drag")
		check(_serial(board, region) == before_serials[region], region + " does not rebake during pure paper drag")
	board._cancel_gesture()
	board._refresh()
	await _settle()
	check(_serial(board, "paper_static") > before_serials.paper_static,
		"Ending a paper drag bakes its settled card once")
	check(_serial(board, "tray_static") == before_serials.tray_static,
		"Ending a paper drag leaves the stable tray cached")

	# Camera movement invalidates paper geometry only. Task 2's three camera-independent
	# caches and the stable tray must retain both their pixels and their serials.
	before_serials = _serials(board)
	board._camera += Vector2.RIGHT
	board._refresh_interaction()
	await _settle()
	check(_serial(board, "paper_static") > before_serials.paper_static, "Camera movement rebakes paper")
	for region in ["chrome", "tray_static", "header", "footer"]:
		check(_serial(board, region) == before_serials[region], "Camera movement leaves " + region + " unchanged")
	board._camera -= Vector2.RIGHT
	board._refresh_interaction()
	await _settle()

	board._select("")
	await _settle()
	var tray_choice := ""
	for candidate: String in board._ordered_candidates():
		if board.tray_slots.has(candidate):
			tray_choice = candidate
			break
	check(not tray_choice.is_empty(), "A stable tray card remains available for selection")
	if not tray_choice.is_empty():
		before_serials = _serials(board)
		board._select(tray_choice)
		await _settle()
		check(_serial(board, "tray_static") > before_serials.tray_static, "Tray selection invalidates its static border")
		check(_serial(board, "paper_static") == before_serials.paper_static, "Tray selection does not rebake paper")

	before_serials = _serials(board)
	board._undo()
	await _settle()
	check(not state.state.poses.has(id), "The real undo restores the placed card to the tray")
	check(_serial(board, "paper_static") > before_serials.paper_static, "Undo rebakes paper")
	check(_serial(board, "tray_static") > before_serials.tray_static, "Undo rebakes tray")

	# Bake active pulse edges out of the static paper, keep them dynamic throughout
	# the pulse, then bake their settled clips exactly once at the boundary.
	board.set_reduced_motion(false)
	board.set_process(false)
	check(state.act(state._native_action(action)), "The pulse fixture commits the authored placement")
	board._update_after_move(id)
	board._refresh()
	board.set_process(false)
	await _settle()
	check(not (board.get("_last_new_edges") as Array).is_empty() and float(board.get("_pulse_elapsed")) == 0.0,
		"The placement starts a real new-edge pulse")
	var pulse_serial := _serial(board, "paper_static")
	var pulse_draw: int = draws.paper_static_layer
	var pulse_dynamic_draw: int = draws.paper_paint
	board._process(0.05)
	board.set_process(false)
	await _settle()
	check(_serial(board, "paper_static") == pulse_serial and draws.paper_static_layer == pulse_draw,
		"An active pulse does not rebake or redraw static paper")
	check(draws.paper_paint > pulse_dynamic_draw, "Dynamic paper continues to own pulse rendering")
	board._process(0.50)
	board.set_process(false)
	await _settle()
	check(float(board.get("_pulse_elapsed")) > 0.46, "The pulse crosses its real end boundary")
	check(_serial(board, "paper_static") == pulse_serial + 1,
		"Pulse end performs exactly one settled-paper bake")
	board.set_reduced_motion(true)
	await _settle()

	var level_before := _serials(board)
	board.begin(Attempt.open("", 2))
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	for region in caches:
		check(_serial(board, region) > level_before[region], region + " rebakes for a new level")

	# A hidden cache must retain UPDATE_ONCE until its view becomes visible again.
	board.hide()
	var hidden_before := _serials(board)
	board._show_hint()
	board.fit(Rect2(Vector2(0, 12), Vector2(380, 820)))
	await _settle()
	check(not board.is_visible_in_tree(), "The hidden-bake fixture keeps the board hidden")
	for region in caches:
		check(_serial(board, region) > hidden_before[region], region + " records its hidden state change")
		check(caches[region].vp.render_target_update_mode != SubViewport.UPDATE_DISABLED,
			region + " never cancels an unobserved hidden bake")
	board.show()
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	for region in caches:
		check(caches[region].vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " disables after its hidden bake becomes visible")
	board._dismiss_hint()
	await _settle()

	# Real button press/release changes the cache that now owns the pressed pixels.
	before_serials = _serials(board)
	await _press_button(view, board.get("_targets").Settings as Button, true)
	check(_serial(board, "header") > before_serials.header, "Navigation press rebakes the header cache")
	before_serials = _serials(board)
	await _press_button(view, board.get("_targets").Settings as Button, false)
	check(_serial(board, "header") > before_serials.header, "Navigation release rebakes the header cache")
	before_serials = _serials(board)
	await _press_button(view, board.get("_targets").Read as Button, true)
	check(_serial(board, "footer") > before_serials.footer, "Tool press rebakes the footer cache")
	before_serials = _serials(board)
	await _press_button(view, board.get("_targets").Read as Button, false)
	check(_serial(board, "footer") > before_serials.footer, "Tool release rebakes the footer cache")

	var hint_path := OS.get_temp_dir().path_join("signal-cache-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()])
	var hint_attempt = Attempt.open(hint_path, 2)
	board.begin(hint_attempt)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(false)
	board._show_hint()
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	await _settle()
	var hand = board._gesture_paint
	check(hand.visible and hand.is_processing() and hint_attempt.gesture.total_used == 1
		and hint_attempt.gesture.authorization.get("presented", false),
		"S02 plays a real authorized gesture over the cached header")
	before_serials = _serials(board)
	var hint_rect: Rect2 = board.get("_header_bake_rect")
	var hint_size: Vector2i = (caches.header.vp as SubViewport).size
	var hand_elapsed: float = hand.elapsed
	hand._process(0.05)
	await _settle()
	check(hand.elapsed > hand_elapsed and _serial(board, "header") == before_serials.header,
		"Gesture motion advances without rebaking the static header")
	check(board.get("_header_bake_rect") == hint_rect and (caches.header.vp as SubViewport).size == hint_size,
		"Gesture motion keeps the header rect and viewport stable")
	board.set_reduced_motion(true)
	board._dismiss_hint()
	await _settle()

	before_serials = _serials(board)
	before_sizes = _sizes(caches)
	view.size = Vector2i(320, 568)
	board.size = Vector2(view.size)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	await _settle()
	for region in caches:
		check(_serial(board, region) > before_serials[region], region + " rebakes after a layout change")
		check(caches[region].vp.size != before_sizes[region], region + " resizes for the new physical cache rect")

	# A committed camera-only pan is not static content once teaching was dismissed.
	var pan_state = Attempt.open("", 1)
	board.begin(pan_state)
	check(DirAccess.remove_absolute(hint_attempt._path) == OK, "Remove the isolated S02 gesture save")
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	board._dismiss_hint()
	await _settle()
	var blank := Vector2(-1, -1)
	for y in range(int(board.paper.position.y + 8), int(board.paper.end.y - 8), 16):
		for x in range(int(board.paper.position.x + 8), int(board.paper.end.x - 8), 16):
			var point := Vector2(x, y)
			if board._paper_at(point).is_empty():
				blank = point
				break
		if blank.x >= 0:
			break
	check(blank.x >= 0, "Pan fixture finds blank paper outside all cards")
	var moving_pan_before := _serial(board, "paper_static")
	if blank.x >= 0:
		board._press_pointer(blank, 0)
		board._move_pointer(blank + Vector2(board._cell() * 2, board._cell()))
		board._flush_refresh()
		check(board._gesture == &"pan", "Pan fixture enters the real manual-pan gesture")
		check(not (caches.paper_static.view as Control).visible,
			"Manual pan bypasses the static paper texture")
		check(_serial(board, "paper_static") == moving_pan_before,
			"Manual pan does not rebake after its first camera movement")
		board._move_pointer(blank + Vector2(board._cell() * 3, board._cell() * 2))
		board._flush_refresh()
		check(_serial(board, "paper_static") == moving_pan_before,
			"Manual pan keeps the static serial fixed across repeated movement")
		board._release_pointer(blank + Vector2(board._cell() * 3, board._cell() * 2))
		await _settle()
		check(_serial(board, "paper_static") == moving_pan_before + 1,
			"Pan release performs exactly one settled paper bake")
		check((caches.paper_static.view as Control).visible,
			"Pan release restores the static paper texture")
	await _settle()
	var pan_before := _serials(board)
	var camera_before: Dictionary = pan_state.state.camera.duplicate()
	board._camera += Vector2.RIGHT
	board._persist_camera()
	board._refresh()
	await _settle()
	check(pan_state.state.camera != camera_before, "The dismissed-teaching fixture commits a real camera pan")
	var pan_after := _serials(board)
	check(pan_after.paper_static > pan_before.paper_static, "A committed pan rebakes the paper geometry")
	for region in ["chrome", "tray_static", "header", "footer"]:
		check(pan_after[region] == pan_before[region], "A committed pan leaves camera-independent " + region + " unchanged")

	# Proactive coaching is dynamic overlay state. A camera pan rebakes paper only.
	var teaching_state = Attempt.open("", 1)
	board.begin(teaching_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	await _settle()
	check(board._onboarding.eligible, "The first-action fixture starts with proactive coaching")
	var teaching_before := _serial(board, "header")
	check(teaching_state.act({"type": "pan", "dx": 1, "dy": 0}), "The first-action pan commits to the attempt")
	board._camera = Vector2(float(teaching_state.state.camera.x), float(teaching_state.state.camera.y))
	board._sync_static_caches()
	await _settle()
	check(teaching_state.started and board._onboarding.eligible, "Pan preserves the unfinished session")
	check(_serial(board, "header") == teaching_before, "Proactive coaching does not invalidate the static header cache")

	# A real horizontal page gesture and its tween use the dynamic strip. No static
	# serial may advance until the destination page has completely settled.
	var page_state = Attempt.open("", 8)
	board.begin(page_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	board._dismiss_hint()
	board.set_reduced_motion(false)
	board.set_process(false)
	await _settle()
	check(board.page_count > 1, "The 320px fixture has a real second tray page")
	if board.page_count > 1:
		var page_from := Vector2(board.tray.get_center().x, board.tray.end.y - 3)
		var page_before := _serial(board, "tray_static")
		var chrome_before := _serial(board, "chrome")
		var page_dynamic_before: int = draws.tray_paint
		board._press_pointer(page_from, 0)
		board._move_pointer(page_from - Vector2(40, 0))
		board._move_pointer(page_from - Vector2(30, 0))
		board._flush_refresh()
		await _settle()
		check(board.get("_gesture") == &"page" and not (caches.tray_static.view as Control).visible,
			"Page dragging hides the static strip and uses dynamic tray drawing")
		check(_serial(board, "tray_static") == page_before, "Page dragging never rebakes offscreen static cards")
		check(draws.tray_paint > page_dynamic_before, "The dynamic tray redraws during page dragging")
		var drag_draws := draws.duplicate()
		var x_before: float = board.tray_slots.E.position.x
		board._move_pointer(page_from - Vector2(31, 0))
		board._flush_refresh()
		await _settle()
		check(is_equal_approx(board.tray_slots.E.position.x, x_before - 1.0)
			and draws.tray_page_faces == drag_draws.tray_page_faces and draws.tray_paint > drag_draws.tray_paint,
			"A one-pixel move translates the retained whole cards and redraws the clipped edges")
		board._release_pointer(page_from - Vector2(31, 0))
		await _settle()
		check(board.page == 1, "The real release settles toward the second page")
		check(_serial(board, "tray_static") == page_before, "The running page tween does not rebake offscreen")
		await create_timer(0.05).timeout
		check(_serial(board, "tray_static") == page_before, "The page tween midpoint remains dynamic")
		await create_timer(0.20).timeout
		await _settle()
		var finished_tween := board.get("_page_tween") as Tween
		check(finished_tween == null or not finished_tween.is_running(), "The real page tween finishes")
		check((caches.tray_static.view as Control).visible, "The settled page restores its static view")
		check(_serial(board, "tray_static") == page_before + 1, "Page settle performs exactly one static bake")
		check(_serial(board, "chrome") == chrome_before, "Switching the active page dot reuses the panel texture")
		check((caches.tray_static.vp as SubViewport).render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"The settled tray cache returns to UPDATE_DISABLED")
		check(not board.is_processing() and not board.wechat_has_motion(),
			"The settled S08 tray releases the WeChat active-frame request")
		for key in ["background", "front", "paper_paint"]:
			check(draws[key] == drag_draws[key], "Following and snapping the S08 tray leaves " + key + " untouched (before=%d, after=%d)" % [drag_draws[key], draws[key]])

	# Tray rotation likewise uses one dynamic strip, then one settled bake with no
	# duplicate dynamic card left behind. Paper rotation excludes only its moving card.
	var rotating_tray := ""
	for candidate: String in board._ordered_candidates():
		if board.tray_slots.has(candidate):
			rotating_tray = candidate
			break
	check(not rotating_tray.is_empty(), "A visible tray card is available for rotation")
	if not rotating_tray.is_empty():
		board._select(rotating_tray)
		await _settle()
		var tray_rotation_start := _serial(board, "tray_static")
		board._rotate()
		board._refresh()
		board.set_process(false)
		await _settle()
		check(not (board.get("_sweep") as Dictionary).is_empty() and not (caches.tray_static.view as Control).visible,
			"Tray rotation starts with the dynamic strip visible")
		check(_serial(board, "tray_static") == tray_rotation_start, "Tray rotation start does not bake a hidden strip")
		board._process(0.05)
		board.set_process(false)
		await _settle()
		check(_serial(board, "tray_static") == tray_rotation_start, "Tray rotation midpoint does not rebake")
		board._process(0.20)
		board.set_process(false)
		await _settle()
		check((board.get("_sweep") as Dictionary).is_empty() and (caches.tray_static.view as Control).visible,
			"Tray rotation ends with only the settled static strip")
		check(_serial(board, "tray_static") == tray_rotation_start + 1, "Tray rotation settle bakes exactly once")

	var rotating_paper := str(page_state.state.poses.keys().front())
	board._select(rotating_paper)
	await _settle()
	var paper_rotation_before := _serial(board, "paper_static")
	board._rotate()
	board._refresh()
	board.set_process(false)
	await _settle()
	check(not (board.get("_sweep") as Dictionary).is_empty(), "Paper rotation starts a real sweep")
	var paper_rotation_start := _serial(board, "paper_static")
	check(paper_rotation_start > paper_rotation_before, "Rotation start excludes the moving paper card once")
	board._process(0.05)
	board.set_process(false)
	await _settle()
	check(_serial(board, "paper_static") == paper_rotation_start, "Paper rotation midpoint does not rebake")
	board._process(0.20)
	board.set_process(false)
	await _settle()
	check((board.get("_sweep") as Dictionary).is_empty(), "Paper rotation ends without a dynamic duplicate")
	check(_serial(board, "paper_static") == paper_rotation_start + 1, "Paper rotation settle bakes exactly once")
	board.set_reduced_motion(true)
	await _settle()

	# Manual Read can interrupt the final new-edge pulse. Once success entry has
	# baked its initial frame, crossing the pulse boundary must not touch any cache.
	var pulse_state = Attempt.open("", 1)
	var pulse_actions: Array = pulse_state.level.hintActions
	for step in pulse_actions.slice(0, pulse_actions.size() - 1):
		pulse_state.act(pulse_state._native_action(step))
	board.begin(pulse_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(false)
	board.set_process(false)
	var pulse_final: Dictionary = pulse_actions.back()
	pulse_state.act(pulse_state._native_action(pulse_final))
	board._update_after_move(str(pulse_final.id))
	board._refresh()
	board.set_process(false)
	await _settle()
	check(float(board.get("_pulse_elapsed")) <= 0.46 and pulse_state.inspect().ok,
		"The immediate-Read fixture has a real completed board and active pulse")
	var manual_before := _serials(board)
	board._read(true)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	board.set_process(false)
	await _settle()
	check(board.get("_reading") == &"success" and float(board.get("_pulse_elapsed")) <= 0.46,
		"Manual Read enters success before the pulse boundary")
	check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
		"Success entry hides the blank paper-static and footer views without touching the tray latch")
	var pulse_overlap_serials := _serials(board)
	check(pulse_overlap_serials.paper_static == manual_before.paper_static and pulse_overlap_serials.footer == manual_before.footer,
		"Manual success does not repaint two invisible textures")
	var pulse_overlap_sizes := _sizes(caches)
	var pulse_overlap_draws := _static_draw_counts(draws)
	board._process(0.50)
	board.set_process(false)
	board._refresh()
	await _settle()
	check(float(board.get("_pulse_elapsed")) > 0.46, "The interrupted pulse really settles after success entry")
	check(_serials(board) == pulse_overlap_serials and _sizes(caches) == pulse_overlap_sizes,
		"Pulse settling during success changes no cache serial or size")
	check(_static_draw_counts(draws) == pulse_overlap_draws,
		"Pulse settling during success invokes no static cache painter")
	check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
		"Pulse settling during success keeps the blank views hidden")

	# Start a real opening-tray page tween, then complete the puzzle and manually
	# Read before it finishes. Suppress the pulse so this isolates page completion.
	var page_read_state = Attempt.open("", 1)
	board.begin(page_read_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	board._dismiss_hint()
	board.set_reduced_motion(false)
	board.set_process(false)
	await _settle()
	check(board.page_count > 1, "The page/Read overlap fixture starts with multiple tray pages")
	if board.page_count > 1:
		var read_page_from := Vector2(board.tray.get_center().x, board.tray.end.y - 3)
		board._press_pointer(read_page_from, 0)
		# A short drag rebounds even when this fixture's next stop is under 28 px away.
		board._move_pointer(read_page_from - Vector2(12, 0))
		board._flush_refresh()
		board._release_pointer(read_page_from - Vector2(12, 0))
		board.set_process(false)
		var read_page_tween := board.get("_page_tween") as Tween
		check(read_page_tween != null and read_page_tween.is_running() and not is_zero_approx(float(board.get("_page_shift"))),
			"Manual Read fixture starts a real nonzero page tween")
		for step: Dictionary in page_read_state.level.hintActions:
			page_read_state.act(page_read_state._native_action(step))
		board._update_after_move(str(page_read_state.level.hintActions.back().id))
		board.set("_pulse_elapsed", 1.0)
		board._read(true)
		(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
		board.set_process(false)
		await _settle()
		check(board.get("_reading") == &"success" and board._tray_dynamic_strip()
			and not (caches.tray_static.view as Control).visible,
			"Success entry keeps the unfinished page strip dynamic")
		check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
			"Success entry hides the blank paper-static and footer views alongside the strip latch")
		var page_overlap_serials := _serials(board)
		var page_overlap_sizes := _sizes(caches)
		var page_overlap_draws := _static_draw_counts(draws)
		var page_dynamic_draw: int = draws.tray_paint
		await create_timer(0.25).timeout
		await _settle()
		read_page_tween = board.get("_page_tween") as Tween
		check(read_page_tween == null or not read_page_tween.is_running(), "The overlapped page tween really finishes")
		check(is_zero_approx(float(board.get("_page_shift"))) and draws.tray_paint > page_dynamic_draw,
			"Page completion retains its final dynamic tray draw")
		check(_serials(board) == page_overlap_serials and _sizes(caches) == page_overlap_sizes,
			"Page completion during success changes no cache serial or size")
		check(_static_draw_counts(draws) == page_overlap_draws,
			"Page completion during success invokes no static cache painter")
		check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
			"Page completion during success keeps the blank views hidden")

	# Exercise the actual auto-read path, then verify ceremony time never enters a cache key.
	var partial = Attempt.open("", 1)
	var actions: Array = partial.level.hintActions
	for step in actions.slice(0, actions.size() - 1):
		partial.act(partial._native_action(step))
	board.begin(partial)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(false)
	board.set_process(false)
	await _settle()
	var final_action: Dictionary = actions.back()
	partial.act(partial._native_action(final_action))
	board._update_after_move(str(final_action.id))
	board._refresh()
	board.set_process(false)
	await _settle()
	before_serials = _serials(board)
	board._process(0.10)
	board.set_process(false)
	await _settle()
	check(_serial(board, "footer") > before_serials.footer, "Auto-read glow rebakes the footer while it changes")
	var glow_serials := _serials(board)
	board._process(0.40)
	board.set_process(false)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	await _settle()
	check(board.get("_reading") == &"success", "The fixture enters the real Signal reading ceremony")
	check(_serial(board, "tray_static") == glow_serials.tray_static,
		"Entering the ceremony reuses the unchanged unselected cards")
	check(_serial(board, "paper_static") == glow_serials.paper_static and _serial(board, "footer") == glow_serials.footer,
		"Auto-read skips the last glow reset and the invisible paper and footer bakes")
	check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
		"Auto-read success hides the blank paper-static and footer views")
	var ceremony_sizes := _sizes(caches)
	var ceremony_rects := _bake_rects(board)
	before_serials = _serials(board)
	for at in [0.20, 1.00, 2.35]:
		board.set("read_time", at)
		board._refresh()
		await _settle()
	check(_sizes(caches) == ceremony_sizes and _bake_rects(board) == ceremony_rects,
		"Reading ceremony never resizes a static cache or changes its fixed rect")
	check(_serials(board) == before_serials, "read_time never rebakes any of the five static caches")

	# Reduced motion has no footer glow, so its changing countdown is not cache content.
	var reduced_state = Attempt.open("", 1)
	for step in actions.slice(0, actions.size() - 1):
		reduced_state.act(reduced_state._native_action(step))
	board.begin(reduced_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	board.set_process(false)
	reduced_state.act(reduced_state._native_action(final_action))
	board._update_after_move(str(final_action.id))
	board._refresh()
	board.set_process(false)
	await _settle()
	var reduced_footer := _serial(board, "footer")
	for elapsed in [0.10, 0.12, 0.12]:
		board._process(elapsed)
		board.set_process(false)
		await _settle()
		check(_serial(board, "footer") == reduced_footer,
			"Reduced auto-read wait leaves the non-glowing footer cache unchanged")
	board._process(0.05)
	board.set_process(false)
	await _settle()
	check(reduced_state.letter_pending and board.get("_reading") == &"letter",
		"The reduced auto-read wait still completes and opens the letter")
	check(not (caches.paper_static.view as Control).visible and not (caches.footer.view as Control).visible,
		"The reduced letter keeps the blank paper-static and footer views hidden")
	check(_serial(board, "footer") == reduced_footer, "Reduced letter never rebakes the hidden footer")

	# Tray-only motion never changes paper pixels, so neither pickup nor its return
	# flight may invalidate the paper cache. Once placed, that same flight does own
	# a dynamic paper card and must remain excluded until it settles.
	var tray_flight_state = Attempt.open("", 1)
	board.begin(tray_flight_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_reduced_motion(true)
	board._dismiss_hint()
	board.set_reduced_motion(false)
	board.set_process(false)
	await _settle()
	var tray_flight_action: Dictionary = tray_flight_state.level.hintActions[0]
	var tray_flight_id := str(tray_flight_action.id)
	check(board.tray_slots.has(tray_flight_id), "The tray-only flight fixture starts from a real tray card")
	if board.tray_slots.has(tray_flight_id):
		var tray_flight_from: Vector2 = board.tray_slots[tray_flight_id].get_center()
		var tray_pickup_serial := _serial(board, "paper_static")
		board._press_pointer(tray_flight_from, 0)
		board._move_pointer(tray_flight_from - Vector2(0, 15))
		board._flush_refresh()
		board.set_process(false)
		await _settle()
		check(board.get("_gesture") == &"drag", "Tray pickup enters a real drag before its serial check")
		check(_serial(board, "paper_static") == tray_pickup_serial,
			"Tray-card pickup does not add a paper exclusion or rebake static paper")

		board._move_pointer(tray_flight_from)
		board._flush_refresh()
		var tray_flight_serial := _serial(board, "paper_static")
		board._release_pointer(tray_flight_from)
		board.set_process(false)
		await _settle()
		var tray_flight: Dictionary = board.get("_return_flight")
		check(str(tray_flight.get("id", "")) == tray_flight_id and not tray_flight_state.state.poses.has(tray_flight_id),
			"Returning an unplaced card starts a real tray-only flight")
		check(_serial(board, "paper_static") == tray_flight_serial,
			"Tray-only flight start does not rebake static paper")
		board._process(0.20)
		board.set_process(false)
		await _settle()
		check((board.get("_return_flight") as Dictionary).is_empty(), "The tray-only flight really finishes")
		check(_serial(board, "paper_static") == tray_flight_serial,
			"Tray-only flight end does not rebake static paper")

		tray_flight_from = (board.tray_slots[tray_flight_id] as Rect2).get_center()
		# The signed coach no longer auto-frames E. Reveal the target through the view camera first.
		board._camera = Vector2(0, 2)
		board._refresh()
		var placed_target: Vector2 = board._origin() + (Vector2(tray_flight_action.x, tray_flight_action.y)
			+ board._shape_dimensions(int(tray_flight_state.state.turns[tray_flight_id])) * 0.5) * board._cell()
		board._press_pointer(tray_flight_from, 0)
		board._move_pointer(tray_flight_from - Vector2(0, 15))
		board._move_pointer(placed_target)
		board._flush_refresh()
		board._release_pointer(placed_target)
		board.set_process(false)
		await _settle()
		check(tray_flight_state.state.poses.has(tray_flight_id)
			and str((board.get("_return_flight") as Dictionary).get("id", "")) == tray_flight_id,
			"A valid tray-to-paper drop starts its real settling flight (poses=%s, flight=%s, gesture=%s, valid=%s)" % [tray_flight_state.state.poses, board.get("_return_flight"), board.get("_gesture"), board.get("_drop_valid")])
		check((board._paper_dynamic_exclusion_ids() as Array).has("flight:" + tray_flight_id)
			and board._paper_card_dynamic(tray_flight_id),
			"A placed card retains its paper-flight exclusion after entering poses")

	var refs: Array[WeakRef] = []
	for region in caches:
		refs.append(weakref(caches[region].vp))
	board.queue_free()
	await process_frame
	await process_frame
	for reference in refs:
		check(reference.get_ref() == null, "queue_free releases every Signal cache viewport")
	view.queue_free()
	await process_frame


func _render_output_dir() -> String:
	var root := OS.get_temp_dir().path_join("signal-cache-render")
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--render-dir="):
			var configured := argument.trim_prefix("--render-dir=")
			if not configured.is_empty():
				root = configured if configured.is_absolute_path() else OS.get_temp_dir().path_join(configured)
	# Each run owns a new child, so a caller's root never overwrites prior artifacts.
	return root.path_join("render-%d" % OS.get_process_id())


func _render_painter(dimensions: Vector2i, paint: Callable, additive := false) -> Image:
	var view := SubViewport.new()
	view.size = dimensions
	view.disable_3d = true
	view.transparent_bg = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var canvas := Control.new()
	canvas.size = Vector2(dimensions)
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if additive:
		var material := CanvasItemMaterial.new()
		material.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
		canvas.material = material
	view.add_child(canvas)
	canvas.draw.connect(func(): paint.call(canvas))
	await _settle()
	var image := view.get_texture().get_image()
	view.queue_free()
	await process_frame
	return image


func _raw_render_difference(original: Image, candidate: Image) -> Dictionary:
	if original == null or candidate == null or original.get_size() != candidate.get_size() \
			or original.get_format() != candidate.get_format():
		return {"valid": false, "exact": false, "max": -1, "over2": -1, "changed": -1}
	var channels := 4 if original.get_format() == Image.FORMAT_RGBA8 else 3 if original.get_format() == Image.FORMAT_RGB8 else 0
	if channels == 0:
		return {"valid": false, "exact": false, "max": -1, "over2": -1, "changed": -1}
	var original_bytes := original.get_data()
	var candidate_bytes := candidate.get_data()
	var maximum := 0
	var over2 := 0
	var changed := 0
	if original_bytes != candidate_bytes:
		for index in range(0, original_bytes.size(), channels):
			var pixel_max := 0
			for channel in channels:
				var delta := absi(int(original_bytes[index + channel]) - int(candidate_bytes[index + channel]))
				maximum = maxi(maximum, delta)
				pixel_max = maxi(pixel_max, delta)
			changed += int(pixel_max > 0)
			over2 += int(pixel_max > 2)
	return {"valid": true, "exact": original_bytes == candidate_bytes, "max": maximum,
		"over2": over2, "changed": changed, "channels": channels}


func _paint_additive_texture_probe(ceremony, canvas: CanvasItem, batched: bool) -> void:
	if batched:
		ceremony._begin_particle_batch()
	ceremony._glow(canvas, Vector2(35, 45), 42.0, SignalCeremony.GOLD, 0.65)
	ceremony._light_symbol(canvas, "A", {"x": 0, "y": 0, "v": 0}, Vector2(30, 30), 24.0, 0.85)
	ceremony._glow(canvas, Vector2(140, 50), 50.0, Color("#f8b65e"), 0.35)
	ceremony._light_symbol(canvas, "B", {"x": 3, "y": 1, "v": 3}, Vector2(30, 30), 24.0, 0.70)
	ceremony._glow(canvas, Vector2(80, 130), 46.0, SignalCeremony.GOLD, 0.50)
	if batched:
		ceremony._flush_particle_batch(canvas)
	# Exercises immediate behavior after the active scope has ended.
	ceremony._glow(canvas, Vector2(190, 140), 30.0, SignalCeremony.GOLD, 0.40)


func _render_additive_mode(ceremony, grouped: bool) -> Image:
	var paint := func(canvas: CanvasItem):
		_paint_additive_texture_probe(ceremony, canvas, grouped)
	return await _render_painter(Vector2i(240, 180), paint, true)


func _verify_additive_texture_render(output: String) -> void:
	var api := SignalCeremony.new(BoardArt.new())
	if not api.has_method("_queue_particle_texture"):
		check(false, "Real additive texture comparison requires Ceremony._queue_particle_texture")
		return
	var made := DirAccess.make_dir_recursive_absolute(output)
	check(made == OK, "Texture render probe directory is writable: " + output)
	if made != OK:
		return
	var cards := {"A": {"box": Rect2(0, 0, 2, 3)}, "B": {"box": Rect2(2, 0, 2, 3)}}
	var old_art := BoardArt.new()
	var old_ceremony := SignalCeremony.new(old_art)
	old_ceremony.set("_cards", cards.duplicate(true))
	var new_art := BoardArt.new()
	var new_ceremony := SignalCeremony.new(new_art)
	new_ceremony.set("_cards", cards.duplicate(true))
	var atlas := new_art.symbol_texture(0)
	var ceremony_reference: WeakRef = weakref(new_ceremony)
	var atlas_reference: WeakRef = weakref(atlas)
	var images := {}
	for mode: String in ["immediate", "grouped"]:
		var image: Image
		if mode == "immediate":
			image = await _render_additive_mode(old_ceremony, false)
		else:
			image = await _render_additive_mode(new_ceremony, true)
		images[mode] = image
		check(image != null, "Additive %s texture render is readable" % mode)
		if image != null:
			check(image.save_png(output.path_join("additive-%s.png" % mode)) == OK,
				"Additive %s texture render saves evidence" % mode)
	var difference := _raw_render_difference(images.immediate, images.grouped)
	print("TEXTURE_RENDER additive exact=", difference.get("exact"), " max=", difference.get("max"),
		" changed=", difference.get("changed"), " pixelsOver2=", difference.get("over2"))
	check(bool(difference.get("valid")) and bool(difference.get("exact")),
		"Grouped glows/symbols match immediate additive rendering byte-for-byte")
	var content := false
	if images.immediate is Image:
		for value: int in images.immediate.get_data():
			content = content or value != 0
	check(content, "Additive fixture actually renders visible glow/symbol pixels")
	var active := new_ceremony.get("_particle_textures") as Dictionary
	var pool := new_ceremony.get("_particle_texture_pool") as Array
	check(active.is_empty() and not bool(new_ceremony.get("_particle_batch_active")),
		"Flush leaves no active RID dictionary and restores immediate mode")
	var cleared := true
	for group: Dictionary in pool:
		cleared = cleared and group.texture == null and group.rects.is_empty() and group.colors.is_empty()
		cleared = cleared and group.sources.is_empty() and group.regions.is_empty()
	check(cleared and pool.size() == 2,
		"Flush clears every pooled descriptor without discarding the two reusable groups")
	atlas = null
	new_ceremony = null
	new_art = null
	await process_frame
	await process_frame
	check(ceremony_reference.get_ref() == null, "Releasing Ceremony releases its texture batch owner")
	check(atlas_reference.get_ref() == null, "Cleared texture groups do not retain the runtime atlas")


func _card_render_cases() -> Dictionary:
	return {
		"simple": [
			{"center": Vector2(45, 70), "extent": Vector2(40, 60), "cols": 2,
				"cells": [{"x": 0, "y": 0, "v": 0}, {"x": 1, "y": 2, "v": 4}],
				"tint": Color(0.98, 0.89, 0.74, 0.96), "transform": Vector2(3, -2),
				"bottom_pad": 5.0, "top_pad": 1.5},
			{"center": Vector2(130, 75), "extent": Vector2(60, 40), "cols": 3,
				"cells": [{"x": 2, "y": 1, "v": 5}, {"x": 0, "y": 1, "v": 2}],
				"tint": Color(1, 0.96, 0.86, 0.43), "transform": Vector2(7, 5)},
		],
		"tiny-transform": [
			{"center": Vector2(250, 260), "extent": Vector2(240, 360), "cols": 2,
				"cells": [{"x": 0, "y": 0, "v": 0}, {"x": 1, "y": 2, "v": 4}],
				"tint": Color.WHITE, "angle": 0.003, "scale": 1.0, "transform": Vector2(11, 7),
				"bottom_pad": 6.0, "top_pad": 2.0},
		],
	}


func _verify_card_group_render(output: String) -> void:
	var made := DirAccess.make_dir_recursive_absolute(output)
	check(made == OK, "Card render probe directory is writable: " + output)
	if made != OK:
		return
	for label: String in _card_render_cases():
		var descriptors: Array = _card_render_cases()[label]
		var dimensions := Vector2i(500, 560) if label == "tiny-transform" else Vector2i(240, 180)
		var modes := ["original", "grouped", "plain"] if label == "tiny-transform" else ["original", "grouped"]
		var images := {}
		for mode: String in modes:
			var art := BoardArt.new()
			var image := await _render_painter(dimensions, func(canvas: CanvasItem):
				if mode == "grouped":
					art.card_group(canvas, descriptors)
				else:
					for descriptor: Dictionary in descriptors:
						art.card(canvas, descriptor.center, descriptor.extent, int(descriptor.cols), descriptor.cells,
							descriptor.get("tint", Color.WHITE), 0.0 if mode == "plain" else float(descriptor.get("angle", 0.0)),
							1.0 if mode == "plain" else float(descriptor.get("scale", 1.0)),
							descriptor.get("transform", Vector2.ZERO), float(descriptor.get("bottom_pad", 0.0)),
							float(descriptor.get("top_pad", 0.0)))
				canvas.draw_rect(Rect2(2, 2, 5, 5), Color("#ff00ff"))
			)
			images[mode] = image
			check(image != null, "Card %s %s render is readable" % [label, mode])
			if image != null:
				check(image.save_png(output.path_join("%s-%s.png" % [label, mode])) == OK,
					"Card %s saves %s render evidence" % [label, mode])
		if not images.original is Image or not images.grouped is Image:
			continue
		var last_transform: Vector2 = descriptors.back().get("transform", Vector2.ZERO)
		var probe := Vector2i(4, 4) + Vector2i(last_transform)
		check(images.original.get_pixel(probe.x, probe.y) == Color("#ff00ff"),
			"Card %s original drawing proves final-transform marker position" % label)
		var difference := _raw_render_difference(images.original, images.grouped)
		print("CARD_RENDER ", label, " exact=", difference.get("exact"), " max=", difference.get("max"),
			" changed=", difference.get("changed"), " pixelsOver2=", difference.get("over2"))
		check(bool(difference.get("valid")) and bool(difference.get("exact")),
			"Card %s card_group matches original canvas pixels and restores final transform" % label)
		if label == "tiny-transform":
			var plain := _raw_render_difference(images.original, images.plain)
			check(bool(plain.get("valid")) and not bool(plain.get("exact")),
				"Tiny-transform fixture is representable: original rotated pixels differ from an unrotated reference")


func _number_order_cases() -> Dictionary:
	var left := {"x": 0, "y": 0, "r": 0}
	var right := {"x": 2, "y": 0, "r": 0}
	return {
		"left-later-b-right": {"poses": {"B": right, "A": left}, "occluded": true},
		"right-later-a-left": {"poses": {"A": left, "B": right}, "occluded": false},
		"left-later-a-right": {"poses": {"A": right, "B": left}, "occluded": true},
		"right-later-b-left": {"poses": {"B": left, "A": right}, "occluded": false},
	}


func _verify_number_order_render(output: String) -> void:
	var made := DirAccess.make_dir_recursive_absolute(output)
	check(made == OK, "Number-order render probe directory is writable: " + output)
	if made != OK:
		return
	const ORIGIN := Vector2(16, 16)
	const PITCH := 20.0
	const VIEW := Vector2i(160, 120)
	var fill := Color(1, 0.96, 0.86, 1.0)
	for label: String in _number_order_cases():
		var test_case: Dictionary = _number_order_cases()[label]
		var poses: Dictionary = test_case.poses
		var images := {}
		for mode: String in ["old", "production", "deferred"]:
			var art := BoardArt.new()
			var ceremony := SignalCeremony.new(art)
			var attempt = Attempt.open("", 1)
			attempt.state.poses = poses.duplicate(true)
			if mode == "production":
				ceremony.begin(attempt, {"edges": []}, str(poses.keys().front()))
			var image := await _render_painter(VIEW, func(canvas: CanvasItem):
				if mode == "production":
					ceremony.paint_paper(canvas, Rect2(Vector2.ZERO, Vector2(VIEW)), ORIGIN, PITCH, 0.0)
				elif mode == "old":
					for id: String in poses:
						var pose: Dictionary = poses[id]
						var dims := Vector2(2, 3) if int(pose.r) % 2 == 0 else Vector2(3, 2)
						var box := Rect2(ORIGIN + Vector2(pose.x, pose.y) * PITCH, dims * PITCH)
						art.card(canvas, box.get_center(), box.size, int(dims.x), attempt.shape(id, int(pose.r)), fill)
						art.card_number(canvas, id, box.position + Vector2(-6, 6), 9, Color(Color("#765337"), 1.0))
				else:
					var cards: Array = []
					for id: String in poses:
						var pose: Dictionary = poses[id]
						var dims := Vector2(2, 3) if int(pose.r) % 2 == 0 else Vector2(3, 2)
						var box := Rect2(ORIGIN + Vector2(pose.x, pose.y) * PITCH, dims * PITCH)
						cards.append({"center": box.get_center(), "extent": box.size, "cols": int(dims.x),
							"cells": attempt.shape(id, int(pose.r)), "tint": fill})
					art.card_group(canvas, cards)
					for id: String in poses:
						var pose: Dictionary = poses[id]
						var dims := Vector2(2, 3) if int(pose.r) % 2 == 0 else Vector2(3, 2)
						var box := Rect2(ORIGIN + Vector2(pose.x, pose.y) * PITCH, dims * PITCH)
						art.card_number(canvas, id, box.position + Vector2(-6, 6), 9, Color(Color("#765337"), 1.0))
			)
			images[mode] = image
			check(image != null, "Number-order %s %s render is readable" % [label, mode])
			if image != null:
				check(image.save_png(output.path_join("%s-%s.png" % [label, mode])) == OK,
					"Number-order %s saves %s evidence" % [label, mode])
		var production := _raw_render_difference(images.old, images.production)
		var deferred := _raw_render_difference(images.old, images.deferred)
		print("NUMBER_RENDER ", label, " exact=", production.get("exact"), " changed=", production.get("changed"),
			" max=", production.get("max"), " deferredExact=", deferred.get("exact"))
		check(bool(production.get("valid")) and bool(production.get("exact")),
			"Number-order %s production preserves old per-card+number pixels" % label)
		if bool(test_case.occluded):
			check(bool(deferred.get("valid")) and not bool(deferred.get("exact")),
				"Number-order %s is a representable occlusion: deferred numbers differ from old" % label)
		else:
			check(bool(deferred.get("valid")) and bool(deferred.get("exact")),
				"Number-order %s safely permits grouped faces with deferred numbers" % label)


func _clip_render_cases() -> Dictionary:
	return {
		"disjoint": [
			{"center": Vector2(20, 25), "cell": 16.0, "vertical": false, "transform": Vector2(2, 3),
				"progress": 1.0, "opacity": 1.0, "miniature": false},
			{"center": Vector2(70, 25), "cell": 23.8, "vertical": true, "transform": Vector2(-2, 1),
				"progress": 0.5, "opacity": 0.95, "miniature": false},
			{"center": Vector2(125, 30), "cell": 20.0, "vertical": false, "transform": Vector2(4, -2),
				"progress": 0.25, "opacity": 0.5, "miniature": false},
			{"center": Vector2(35, 105), "cell": 12.0, "vertical": true, "transform": Vector2(-3, 4),
				"progress": 1.0, "opacity": 1.0, "miniature": true},
			{"center": Vector2(110, 100), "cell": 16.0, "vertical": false, "transform": Vector2(7, 5),
				"progress": 0.75, "opacity": 0.949, "miniature": false},
		],
		"overlap": [
			{"center": Vector2(80, 70), "cell": 23.8, "vertical": false, "transform": Vector2.ZERO,
				"progress": 0.5, "opacity": 1.0, "miniature": false},
			{"center": Vector2(82, 71), "cell": 23.8, "vertical": true, "transform": Vector2.ZERO,
				"progress": 1.0, "opacity": 0.5, "miniature": false},
			{"center": Vector2(80, 72), "cell": 12.0, "vertical": false, "transform": Vector2(3, -2),
				"progress": 1.0, "opacity": 1.0, "miniature": true},
		],
		"fractional": _fractional_clip_descriptors(),
	}


func _fractional_clip_descriptors() -> Array:
	var descriptors: Array = []
	var rows := [
		[188.142852783203125, 1.0], [129.428573608398438, 1.0],
		[246.857147216796875, 0.965119101805492], [305.5714111328125, 0.828980768689312],
		[364.28570556640625, 1.0], [70.714286804199219, 0.965119101805492],
	]
	for row: Array in rows:
		for center_x in [170.21429443359375, 189.785720825195312]:
			descriptors.append({"center": Vector2(center_x, float(row[0])),
				"cell": 19.571428298950195, "vertical": false, "transform": Vector2.ZERO,
				"progress": float(row[1]), "opacity": 1.0, "miniature": false})
	return descriptors


func _verify_clip_group_render(output: String) -> void:
	var api := BoardArt.new()
	for method in ["clip_parts", "clip_group_parts", "clip_group_overlap", "clip_group"]:
		if not api.has_method(method):
			check(false, "Real clip render comparison requires Art." + method)
			return
	check(api.image("copper-clip") != null, "Real clip render comparison loads the production copper texture")
	var made := DirAccess.make_dir_recursive_absolute(output)
	check(made == OK, "Clip render probe directory is writable: " + output)
	if made != OK:
		return
	var cases := _clip_render_cases()
	for label: String in cases:
		var descriptors: Array = cases[label]
		var images: Array[Image] = []
		var canvas_origin := Vector2(15, 144) if label == "fractional" else Vector2.ZERO
		for grouped in [false, true]:
			var view := SubViewport.new()
			view.size = Vector2i(390, 844) if label == "fractional" else Vector2i(180, 150)
			view.disable_3d = true
			view.transparent_bg = true
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var canvas := Control.new()
			canvas.position = canvas_origin
			canvas.size = Vector2(view.size)
			canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
			view.add_child(canvas)
			var art := BoardArt.new()
			canvas.draw.connect(func():
				if grouped:
					art.call("clip_group", canvas, descriptors)
				else:
					for descriptor: Dictionary in descriptors:
						art.clip(canvas, descriptor.center, float(descriptor.cell), bool(descriptor.vertical),
							descriptor.transform, float(descriptor.get("progress", 1.0)),
							float(descriptor.get("opacity", 1.0)), bool(descriptor.get("miniature", false)))
				# This marker is intentionally outside every clip. It matches only if
				# grouped drawing restores the last original descriptor's transform.
				canvas.draw_rect(Rect2(2, 2, 5, 5), Color("#ff00ff"))
			)
			await _settle()
			var image := view.get_texture().get_image()
			check(image != null, "Clip %s %s viewport returns readable pixels" % [label, "grouped" if grouped else "original"])
			if image != null:
				images.append(image)
				check(image.save_png(output.path_join("%s-%s.png" % [label, "grouped" if grouped else "original"])) == OK,
					"Clip %s saves its %s raw render evidence" % [label, "grouped" if grouped else "original"])
			view.queue_free()
			await process_frame
		if images.size() != 2:
			continue
		var original := images[0]
		var grouped := images[1]
		var last_transform: Vector2 = descriptors.back().get("transform", Vector2.ZERO)
		var probe := Vector2i(4, 4) + Vector2i(last_transform) + Vector2i(canvas_origin)
		check(original.get_pixel(probe.x, probe.y) == Color("#ff00ff"),
			"Clip %s original fixture proves the final-transform marker position" % label)
		check(original.get_size() == grouped.get_size() and original.get_format() == grouped.get_format(),
			"Clip %s original/grouped images have identical dimensions and raw format" % label)
		var channels := 4 if original.get_format() == Image.FORMAT_RGBA8 else 3 if original.get_format() == Image.FORMAT_RGB8 else 0
		check(channels > 0, "Clip %s comparison uses raw RGBA8/RGB8 bytes" % label)
		if channels == 0 or original.get_size() != grouped.get_size() or original.get_format() != grouped.get_format():
			continue
		var original_bytes := original.get_data()
		var grouped_bytes := grouped.get_data()
		var maximum := 0
		var over2 := 0
		if original_bytes != grouped_bytes:
			for index in range(0, original_bytes.size(), channels):
				var pixel_max := 0
				for channel in channels:
					var delta := absi(int(original_bytes[index + channel]) - int(grouped_bytes[index + channel]))
					maximum = maxi(maximum, delta)
					pixel_max = maxi(pixel_max, delta)
				over2 += int(pixel_max > 2)
		print("CLIP_RENDER ", label, " raw=", "RGBA8" if channels == 4 else "RGB8",
			" exact=", original_bytes == grouped_bytes, " max=", maximum, " pixelsOver2=", over2)
		check(original_bytes == grouped_bytes,
			"Clip %s grouped render matches original shadow/texture order and final transform byte-for-byte (max=%d, over2=%d)" % [
				label, maximum, over2])


func _verify_rendered_caches() -> void:
	if DisplayServer.get_name() == "headless":
		check(false, "--render-only requires a real renderer; run without --headless")
		return
	var output := _render_output_dir()
	var made := DirAccess.make_dir_recursive_absolute(output)
	check(made == OK, "Render output directory is writable: " + output)
	if made != OK:
		return
	await _verify_additive_texture_render(output.path_join("texture-probes"))
	await _verify_card_group_render(output.path_join("card-probes"))
	await _verify_number_order_render(output.path_join("number-order-probes"))
	await _verify_clip_group_render(output.path_join("clip-probes"))
	for dimensions in [Vector2i(390, 844), Vector2i(320, 568)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := SignalBoard.instantiate() as Control
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = Vector2(dimensions)
		var visual_attempt = Attempt.open(output.path_join("gesture-%d-%d" % [dimensions.x, Time.get_ticks_usec()]), 1)
		board.begin(visual_attempt)
		board.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
		board.set_active(true)
		board.set_reduced_motion(true)
		board._dismiss_hint()
		await _settle()
		var shared_material := (board.get("_chrome_view") as Control).material as CanvasItemMaterial
		for region in CACHE_REGIONS:
			var viewport := board.get("_" + region + "_vp") as SubViewport
			var cache_view := board.get("_" + region + "_view") as Control
			var label := "%dx%d %s" % [dimensions.x, dimensions.y, region]
			var cache_material := cache_view.material as CanvasItemMaterial
			check(cache_material != null and cache_material == shared_material
				and cache_material.blend_mode == CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA,
				label + " shares the one PREMULT_ALPHA cache material")
			var image := viewport.get_texture().get_image()
			check(image != null, label + " returns a readable image")
			if image == null:
				continue
			var used := image.get_used_rect()
			print(label, " used=", used, " size=", image.get_size())
			check(used.has_area(), label + " has a nonzero rendered used_rect")
			if region in ["chrome", "header", "footer"]:
				check(used.size.x >= viewport.size.x / 2 and used.size.y >= viewport.size.y / 2,
					label + " contains substantial cache coverage")
			var probes: Array[Vector2] = []
			match region:
				"chrome":
					probes.assign([(board.get("_title") as Rect2).get_center(),
						board.paper.position + Vector2(7, 7), board.tray.position + Vector2(7, 7),
						board.footer.position + Vector2(7, 7)])
				"header":
					var title: Rect2 = board.get("_title")
					probes.assign([title.position + Vector2(title.size.y * 0.5, title.size.y * 0.5),
						(board.get("_targets").Back as Button).get_rect().get_center()])
				"footer":
					for key in ["Undo", "Hint", "Read"]:
						probes.append((board.get("_targets")[key] as Button).get_rect().get_center())
				"paper_static":
					var window := board.get("_paper_window") as Control
					for id in board.attempt.state.poses:
						var card: Rect2 = board.paper_rect(id)
						if window.get_rect().intersects(card):
							probes.append(card.get_center() - window.position)
							probes.append(card.get_center() + Vector2(3, 3) - window.position)
							break
				"tray_static":
					var window := board.get("_tray_window") as Control
					for id in board.tray_slots:
						probes.append((board.tray_slots[id] as Rect2).get_center() - window.position)
						break
			var bake_rect := board.get("_" + region + "_bake_rect") as Rect2
			var ratio := Vector2(viewport.size) / bake_rect.size
			check(not probes.is_empty(), label + " has representative logical probes")
			for logical in probes:
				var pixel := Vector2i(((logical - bake_rect.position) * ratio).floor())
				var inside := Rect2(Vector2i.ZERO, image.get_size()).has_point(pixel)
				check(inside and image.get_pixel(pixel.x, pixel.y).a > 0.05,
					label + " has representative content at " + str(logical))
			check(image.save_png(output.path_join("%d-%s.png" % [dimensions.x, region])) == OK,
				label + " saves its render evidence")
		await _capture_visual_states(view, board, dimensions, output)
		await _verify_scrolled_tray_pixels(view, board)
		DirAccess.remove_absolute(visual_attempt._path)
		view.queue_free()
		await process_frame
	print("Signal rendered-cache evidence: ", output)


func _verify_scrolled_tray_pixels(view: SubViewport, board: Control) -> void:
	board.begin(Attempt.open("", 8))
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_active(true)
	board.set_reduced_motion(true)
	var from: Vector2 = board.tray_slots.E.get_center()
	board._press_pointer(from, 0)
	board._move_pointer(from - Vector2(120, 0))
	await _settle()
	check(board._tray_page_faces.visible and board.tray_slots.has("E"), "Long S08 drag retains whole faces")
	var region := Rect2i(board._tray_content)
	var retained := view.get_texture().get_image().get_region(region)
	# Compare every visible card and peek at the same offset, including when the
	# moving Control's origin is offscreen and Compatibility can cull its rect.
	board._tray_page_faces.hide()
	board._tray_paint.queue_redraw()
	await _settle()
	var direct := view.get_texture().get_image().get_region(region)
	check(retained.get_data() == direct.get_data(), "%dpx scrolled S08 strip matches direct rendering" % view.size.x)
	var first_dot := Vector2i(board._page_dots.position) + Vector2i(3, 3)
	var next_dot := first_dot + Vector2i(12, 0)
	var opening := view.get_texture().get_image()
	board._release_pointer(from - Vector2(120, 0))
	await _settle()
	var stopped := view.get_texture().get_image()
	check(opening.get_pixelv(first_dot).r + 0.2 < opening.get_pixelv(next_dot).r
		and stopped.get_pixelv(next_dot).r + 0.2 < stopped.get_pixelv(first_dot).r,
		"%dpx page indicator moves to the newly settled page" % view.size.x)


func _capture_visual_states(view: SubViewport, board: Control, dimensions: Vector2i, output: String) -> void:
	await _save_visual_state(view, dimensions, output, "normal")
	var id := "A" if board.tray_slots.has("A") else str(board.tray_slots.keys().front())
	board._select(id)
	await _settle()
	await _save_visual_state(view, dimensions, output, "selected")

	var from: Vector2 = board.tray_slots[id].get_center()
	var target: Vector2 = (board.get("_paper_window") as Control).get_rect().get_center()
	board._press_pointer(from, 0)
	board._move_pointer(from - Vector2(0, 15))
	board._move_pointer(target)
	board._flush_refresh()
	board.set_process(false)
	await _settle()
	check(board.get("_gesture") == &"drag", "%dpx visual fixture captures a real held card" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "drag")
	var held_turn := int(board.attempt.state.turns[id])
	var held_extent: Vector2 = board._shape_dimensions(held_turn) * board._cell()
	var paper_window := (board.get("_paper_window") as Control).get_rect()
	var overlapped_pose: Dictionary = {}
	for candidate: Dictionary in board.attempt.state.poses.values():
		var held_target := Rect2(board._origin() + board._pose_point(candidate) * board._cell(), held_extent)
		if paper_window.encloses(held_target):
			overlapped_pose = candidate
			break
	check(not overlapped_pose.is_empty(), "%dpx visual fixture finds a fully visible overlap target" % dimensions.x)
	if not overlapped_pose.is_empty():
		var conflict_point: Vector2 = board._origin() + (board._pose_point(overlapped_pose)
			+ (board.get("_grab_ratio") as Vector2) * board._shape_dimensions(held_turn)) * board._cell()
		board._move_pointer(conflict_point)
		board._flush_refresh()
		board.set_process(false)
		await _settle()
		check(bool(board.get("_drop_show")) and not bool(board.get("_drop_valid")),
			"%dpx visual fixture captures a real overlapping conflict preview: drop=%s window=%s" % [
				dimensions.x, str(board.get("_drop_rect")), str(paper_window)])
		await _save_visual_state(view, dimensions, output, "drag-conflict")
	board._cancel_gesture()
	board._select("")
	board._refresh()
	await _settle()

	await _press_button(view, board._targets.Hint, true)
	await _press_button(view, board._targets.Hint, false)
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	await _settle()
	check(board._gesture_paint.visible and board.attempt.gesture.total_used == 1,
		"%dpx visual evidence uses the real authorized hand" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "hint")
	board._dismiss_hint()
	await _settle()

	board.set_reduced_motion(false)
	board._select(id)
	board._rotate()
	board._refresh()
	var sweep := board.get("_sweep") as Dictionary
	check(not sweep.is_empty() and bool(sweep.get("tray", false)),
		"%dpx visual fixture starts a real tray rotation" % dimensions.x)
	if not sweep.is_empty():
		sweep.time = 0.5
		board._refresh()
		board.set_process(false)
		await _settle()
		await _save_visual_state(view, dimensions, output, "rotation-midpoint")
		sweep.time = 1.0
		board._advance_card_motion(0.0)
		board._refresh()
		board.set_process(false)
		(board.get_node("TabMotion") as AnimationPlayer).stop()
		board.set("tab_reveal", 1.0)
		await _settle()
		check((board.get("_sweep") as Dictionary).is_empty() and not board._tray_dynamic_strip()
			and (board.get("_paper_static_view") as Control).visible
			and (board.get("_tray_static_view") as Control).visible,
			"%dpx rotation-final ends the sweep and restores static ownership" % dimensions.x)
		await _save_visual_state(view, dimensions, output, "rotation-final")

	await _capture_ceremony_overlaps(view, board, dimensions, output)

	var completed = Attempt.open("", 1)
	for step: Dictionary in completed.level.hintActions:
		completed.act(completed._native_action(step))
	board.begin(completed)
	board.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	board.set_active(true)
	board.set_reduced_motion(false)
	board._read(true)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	(board.get_node("AmbientMotion") as AnimationPlayer).pause()
	board.set_process(false)
	board.set("read_time", 0.20)
	await _settle()
	check(board.get("_reading") == &"success", "%dpx visual fixture reaches the real beginning of reading" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "read-beginning")
	board.set("read_time", 0.85)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-gather")
	board.set("read_time", 1.30)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-burst")
	board.set("read_time", 1.65)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-opening")
	board.set("read_time", 2.0)
	await _settle()
	check(board.get("_reading") == &"success", "%dpx visual fixture reaches the real middle of reading" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "read-middle")
	board.set("read_time", 2.10)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-ink")
	board.set("read_time", 2.35)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-skip-fade")
	# Reference frames use _refresh only to establish correct comparison images.
	# The two jump frames themselves exercise read_time without masking its invalidation.
	board.set("read_time", 0.50)
	board._refresh()
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-early-plateau")
	board.set("read_time", 2.50)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-plateau-forward")
	board._refresh()
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-plateau-final")
	board.set("read_time", 0.50)
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-plateau-backward")
	board._refresh()
	await _settle()
	await _save_visual_state(view, dimensions, output, "read-early-reference")
	board.set_reduced_motion(true)
	await _settle()
	check(board.get("_reading") == &"letter", "%dpx visual fixture reaches the real final letter" % dimensions.x)
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"%dpx letter keeps the blank paper-static and footer views hidden" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "letter")

	# Re-entry from the letter to a fresh edit board must restore both blank-state views.
	board.begin(Attempt.open("", 1))
	board.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	board.set_active(true)
	board.set_reduced_motion(true)
	board._dismiss_hint()
	await _settle()
	check(board.get("_reading") == &"" and (board.get("_paper_static_view") as Control).visible
		and (board.get("_footer_view") as Control).visible,
		"%dpx edit re-entry restores the paper-static and footer cache views" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "re-entry")


func _capture_ceremony_overlaps(view: SubViewport, board: Control, dimensions: Vector2i, output: String) -> void:
	var pulse_state = Attempt.open("", 1)
	var actions: Array = pulse_state.level.hintActions
	for step in actions.slice(0, actions.size() - 1):
		pulse_state.act(pulse_state._native_action(step))
	board.begin(pulse_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	board.set_reduced_motion(false)
	board.set_process(false)
	var final_action: Dictionary = actions.back()
	pulse_state.act(pulse_state._native_action(final_action))
	board._update_after_move(str(final_action.id))
	board._refresh()
	board.set_process(false)
	await _settle()
	board._read(true)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	(board.get_node("AmbientMotion") as AnimationPlayer).pause()
	board.set_process(false)
	board.set("read_time", 0.20)
	await _settle()
	check(board.get("_reading") == &"success" and float(board.get("_pulse_elapsed")) <= 0.46,
		"%dpx render fixture enters success with an active pulse" % dimensions.x)
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"%dpx pulse overlap hides the blank paper-static and footer views" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "pulse-overlap-start")
	board._process(0.50)
	board.set_process(false)
	board._refresh()
	await _settle()
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"%dpx pulse settle during success keeps the blank views hidden" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "pulse-overlap-settled")

	# Widen all five opening candidates through real rotations so both aspect ratios
	# have enough overflow for a nonzero page tween. Restore solution-card turns before
	# applying the authored witness; A/D remain widened as the two final tray cards.
	var page_state = Attempt.open("", 1)
	var initial_turns: Dictionary = page_state.state.turns.duplicate()
	board.begin(page_state)
	board.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	board.set_reduced_motion(true)
	board._dismiss_hint()
	for id in ["A", "D", "E", "F", "G"]:
		if board.tray_slots.has(id):
			board._select(id)
			board._rotate()
			board._refresh()
	board._select("")
	board._settle_page(0)
	board.set_reduced_motion(false)
	board.set_process(false)
	await _settle()
	check(board.page_count > 1, "%dpx render fixture has a real page tween range" % dimensions.x)
	if board.page_count <= 1:
		return
	var from := Vector2(board.tray.get_center().x, board.tray.end.y - 3)
	board._press_pointer(from, 0)
	board._move_pointer(from - Vector2(12, 0))
	board._flush_refresh()
	board._release_pointer(from - Vector2(12, 0))
	board.set_process(false)
	var tween := board.get("_page_tween") as Tween
	check(tween != null and tween.is_running() and not is_zero_approx(float(board.get("_page_shift"))),
		"%dpx render fixture starts a nonzero page tween" % dimensions.x)
	for id in ["E", "F", "G"]:
		var turns := 0
		while int(page_state.state.turns[id]) % 4 != int(initial_turns[id]) % 4 and turns < 4:
			check(page_state.act({"type": "rotate", "id": id}), "Restore authored turn for " + id)
			turns += 1
		check(int(page_state.state.turns[id]) % 4 == int(initial_turns[id]) % 4,
			"%dpx fixture restores %s's authored turn" % [dimensions.x, id])
	for step: Dictionary in page_state.level.hintActions:
		check(page_state.act(page_state._native_action(step)), "Apply authored overlap witness step")
	board._update_after_move(str(page_state.level.hintActions.back().id))
	board.set("_pulse_elapsed", 1.0)
	board._read(true)
	(board.get_node("FeedbackMotion") as AnimationPlayer).pause()
	(board.get_node("AmbientMotion") as AnimationPlayer).pause()
	board.set_process(false)
	board.set("read_time", 0.20)
	await _settle()
	check(board.get("_reading") == &"success" and board._tray_dynamic_strip()
		and not (board.get("_tray_static_view") as Control).visible,
		"%dpx success entry keeps the active page strip dynamic" % dimensions.x)
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"%dpx page overlap hides the blank paper-static and footer views" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "page-overlap-start")
	await create_timer(0.25).timeout
	await _settle()
	check(is_zero_approx(float(board.get("_page_shift"))) and board._tray_dynamic_strip()
		and not (board.get("_tray_static_view") as Control).visible,
		"%dpx page finish draws its final strip dynamically without restoring a success cache" % dimensions.x)
	check(not (board.get("_paper_static_view") as Control).visible and not (board.get("_footer_view") as Control).visible,
		"%dpx page finish during success keeps the blank views hidden" % dimensions.x)
	await _save_visual_state(view, dimensions, output, "page-overlap-final")


func _save_visual_state(view: SubViewport, dimensions: Vector2i, output: String, state: String) -> void:
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null, "%dpx %s returns a readable full-frame image" % [dimensions.x, state])
	if image != null:
		check(image.save_png(output.path_join("%d-%s.png" % [dimensions.x, state])) == OK,
			"%dpx %s saves full-frame visual evidence" % [dimensions.x, state])


func _static_draw_counts(draws: Dictionary) -> Dictionary:
	var result := {}
	for key in ["base", "paper_static_layer", "tray_static_layer", "header_layer", "footer_layer"]:
		result[key] = int(draws[key])
	return result


func _serials(board: Control) -> Dictionary:
	var result := {}
	var values: Variant = board._cache.serials
	for region in CACHE_REGIONS:
		result[region] = int(values.get(region, -1)) if values is Dictionary else -1
	return result


func _serial(board: Control, region: String) -> int:
	return int(_serials(board)[region])


func _sizes(caches: Dictionary) -> Dictionary:
	var result := {}
	for region in caches:
		result[region] = (caches[region].vp as SubViewport).size
	return result


func _bake_rects(board: Control) -> Dictionary:
	var result := {}
	for region in CACHE_REGIONS:
		result[region] = board.get("_" + region + "_bake_rect") as Rect2
	return result


func _press_button(view: SubViewport, button: Button, pressed: bool) -> void:
	var event := InputEventMouseButton.new()
	event.button_index = MOUSE_BUTTON_LEFT
	event.position = button.get_global_rect().get_center()
	event.global_position = event.position
	event.pressed = pressed
	view.push_input(event, true)
	await _settle()
	check(button.is_pressed() == pressed, button.name + " exposes its real pressed state")
