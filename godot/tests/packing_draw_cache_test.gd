extends SceneTree

const DrawCache := preload("res://scenes/packing/packing_draw_cache.gd")
const Art := preload("res://scenes/packing/packing_board_art.gd")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
var cache: RefCounted
var view: SubViewport
var layer: Node2D
var offset := 0.0
var tint := Color.RED
var paints := 0
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func settle() -> void:
	layer.queue_redraw()
	await process_frame
	await RenderingServer.frame_post_draw


func paint(canvas: CanvasItem) -> void:
	paints += 1
	canvas.draw_rect(Rect2(10 + offset, 10, 18, 18), tint)
	canvas.draw_rect(Rect2(10, 35, 18, 18), Color(1, 0, 0, 0.5))


func _check_markers() -> void:
	# Use the real shape normalisation and initial rotations, including the
	# symmetric pieces and the two heavy partners facing opposite ways on P29.
	for id in range(1, 31):
		var attempt := Attempt.new("", id)
		for index in attempt.poses.size():
			var piece: Dictionary = attempt.level.pieces[index]
			var locked := bool(piece.get("locked", false))
			if not locked and not piece.get("heavy", false):
				continue
			var before := {}
			var height := 0.0
			for rotation in 4:
				var cells := attempt.shape(index, attempt.poses[index].z + rotation).duplicate()
				var geometry := Art._contact_geometry(cells)
				var layout := Art._marker_layout(geometry, cells, locked, rotation)
				var label := "P%02d %s +%d " % [id, piece.id, rotation]
				if rotation > 0:
					for anchor in ["face"] if locked else ["face", "badge"]:
						var previous: Vector2 = before[anchor]
						check(layout[anchor] == Vector2(height - previous.y, previous.x), label + anchor + " follows the turn")
					check(layout.face_width == before.face_width, label + "face size stays constant")
				before = layout
				height = geometry.extent.y
				if locked:
					var bars: PackedVector2Array = layout.bars
					var horizontal := rotation % 2 == 1
					var occupied := 0
					for i in range(0, bars.size(), 2):
						var a := bars[i]
						var b := bars[i + 1]
						check(is_equal_approx(a.y, b.y) == horizontal, label + "initial bars vertical, turn with cabin")
						var lateral := a.y if horizontal else a.x
						check(is_equal_approx(fposmod(lateral, 0.5), 0.25), label + "quarter offsets")
						var span := roundi(a.distance_to(b) + 2 * Art.STITCH_INSET)
						occupied += span
						var axis := (b - a).normalized()
						for j in span:
							check(cells.has(Vector2i((a + axis * (j + 0.5)).floor())), label + "bars avoid empty cells")
						check(not cells.has(Vector2i((a - axis * 0.5).floor())) and not cells.has(Vector2i((b + axis * 0.5).floor())),
							label + "no internal breaks")
						var face: Vector2 = layout.face
						var clearance := absf(lateral - (face.y if horizontal else face.x))
						check(clearance > layout.face_width * 0.37 + 0.055, label + "cheeks clear the brass and shadow")
					check(occupied == cells.size() * 2, label + "two bars per occupied cell")
				else:
					check(cells.has(Vector2i(layout.badge.floor())), label + "badge stays on fabric")
					for point in cells:
						check(layout.face.distance_squared_to(layout.badge) >= layout.face.distance_squared_to(Vector2(point) + Vector2.ONE * 0.5),
							label + "badge on farthest occupied cell")
					cells.reverse()
					var reversed := Art._marker_layout({"corners": geometry.corners, "outlines": geometry.outlines}, cells, false, rotation)
					check(layout.badge == reversed.badge and layout.face == reversed.face, label + "independent of cell order")


func _check_narrow_faces() -> void:
	# Render on transparent paper so the coverage test is independent of the
	# pigment and weave. Eyes, cheek stitches and smile must remain distinct.
	for cell in [13.0, 18.0, 24.0]:
		var size := Art._ordinary_face_size(cell, 1.0 - 2.0 * (Art.STITCH_INSET + 0.055))
		var draw := func():
			Art._draw_face(layer, Vector2(24, 24), size, 1.0, false)
		layer.draw.connect(draw)
		await settle()
		layer.draw.disconnect(draw)
		var pixels := view.get_texture().get_image()
		var eyes := [false, false]
		var cheeks := [false, false]
		var smile := false
		for y in range(18, 31):
			for x in range(14, 34):
				var color := pixels.get_pixel(x, y)
				if color.a < 0.35:
					continue
				var side := int(x >= 24)
				var distance := absf(x + 0.5 - 24.0)
				if y < 24 and distance > size * 0.11:
					eyes[side] = true
				elif y >= 24 and distance > size * 0.21 and color.r > color.g * 1.5:
					cheeks[side] = true
				elif y > 24 and distance < size * 0.14:
					smile = true
		check(false not in eyes and false not in cheeks and smile, "Separate narrow-strip face details at cell %s" % cell)


func _check_rendered_markers() -> void:
	# Swap in four deliberately distinct fabric states. The overlay must still
	# come from the same runtime code, with no procedural fabric allocation.
	layer.queue_free()
	layer = Node2D.new()
	view.add_child(layer)
	var cells: Array[Vector2i] = [Vector2i.ZERO, Vector2i.RIGHT]
	var pose := Transform2D(0.0, Vector2(152, 108))
	var fixed := {"locked": true, "heavy": true, "tag": "legacy"}
	var heavy := {"heavy": true}
	var label := "native"
	for atlas in [false, true]:
		if atlas:
			label = "atlas"
			Art.release_wechat_textures()
			var name := Art._fabric_path(cells, Art._pigment(fixed, false))
			Art._partner_manifest[name] = {"tile": [186, 106], "face": [1, 0.5], "face_width": 1.0}
			Art._fabrics[name] = []
			var fill := Image.create(8, 8, false, Image.FORMAT_RGBA8)
			for color in [Color.RED, Color.GREEN, Color.BLUE, Color.YELLOW]:
				fill.fill(color)
				Art._fabrics[name].append(ImageTexture.create_from_image(fill))
			fill.fill(Color.TRANSPARENT)
			Art._partner_faces.assign([ImageTexture.create_from_image(fill), ImageTexture.create_from_image(fill)])
		for angle in [0.0, PI / 4, -PI / 4]:
			pose = Transform2D(angle, pose.origin)
			var draw := func():
				Art.draw_partner(layer, Vector2(8, 8), cells, 40.0, fixed, false)
				layer.draw_set_transform_matrix(pose)
				Art.draw_partner(layer, Vector2(-60, -20), cells, 40.0, heavy, true, 1.0, false, pose)
				layer.draw_set_transform_matrix(Transform2D.IDENTITY)
				Art.draw_no_rotate(layer, Vector2(32, 108), 12.0, 1.0)
			layer.draw.connect(draw)
			await settle()
			layer.draw.disconnect(draw)
			var output := view.get_texture().get_image()
			var actual := output.get_region(Rect2i(145, 101, 14, 14))
			var upright := output.get_region(Rect2i(25, 101, 14, 14))
			check(actual.get_data() == upright.get_data(), label + " badge stays upright at " + str(angle))
			check(output.get_pixel(18, 20).r > 0.62 and output.get_pixel(18, 20).b < 0.65,
				label + " locked overrides heavy and legacy tag")
			if atlas:
				check(output.get_pixel(29, 20).b > 0.98, "fixed partner uses shadowless state")
				check(output.get_pixelv(Vector2i(pose * Vector2(-40, 0))).g > 0.98, "selected heavy keeps shadow state")
				for geometry in Art._geometry.values():
					check(not geometry.has("fibers_dark"), "atlas markers never generate detailed fabric")
		for opacity in [0.53, 0.0]:
			var preview := func():
				Art.draw_partner(layer, Vector2(8, 8), cells, 40.0, heavy, false, opacity)
				Art.draw_partner(layer, Vector2(8, 80), cells, 40.0, fixed, false, opacity)
			layer.draw.connect(preview)
			await settle()
			layer.draw.disconnect(preview)
			var ghost := view.get_texture().get_image()
			for pixel in [Vector2i(68, 28), Vector2i(18, 92), Vector2i(32, 11)]:
				var ink := ghost.get_pixelv(pixel).a
				check((ink > 0.54 and ink < 0.91) if opacity > 0 else is_zero_approx(ink),
					label + " badge, rails and piping fade with preview at %s: %s" % [pixel, ink])
	Art.release_wechat_fabric_cache()
	Art.release_wechat_textures()
	await _check_narrow_faces()


func _run() -> void:
	_check_markers()
	if DisplayServer.get_name() == "headless":
		print("SKIP: packing_draw_cache_test requires a real renderer (run without --headless)")
		for failure in failures:
			print("FAIL: ", failure)
		quit(int(not failures.is_empty()))
		return
	cache = DrawCache.new()
	view = SubViewport.new()
	layer = Node2D.new()
	view.size = Vector2i(240, 180)
	view.disable_3d = true
	view.transparent_bg = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	view.add_child(layer)
	layer.draw.connect(func():
		layer.draw_rect(Rect2(0, 0, 160, 120), Color.BLACK)
		cache.draw_to(layer, Rect2(4, 4, 80, 60), [offset, tint], paint))
	await settle()
	check(paints == 1, "First draw rasterizes once")
	check(view.get_texture().get_image().get_pixel(15, 15).r > 0.99, "First visible frame contains the cached content")
	check(absf(view.get_texture().get_image().get_pixel(15, 40).r - 0.5) < 0.02, "Translucent edges composite only once")
	await settle()
	check(paints == 1, "Continuous parent redraw reuses unchanged content")
	offset = 30
	await settle()
	var output := view.get_texture().get_image()
	check(paints == 2 and output.get_pixel(15, 15).r < 0.01 and output.get_pixel(45, 15).r > 0.99,
		"Moving content erases the old position without a trail")
	tint = Color.BLUE
	await settle()
	check(paints == 3 and view.get_texture().get_image().get_pixel(45, 15).b > 0.99,
		"A changed visible state invalidates the cached pixels")
	layer.scale = Vector2.ONE * 1.5
	await settle()
	check(paints == 4 and cache.viewport.size == Vector2i(120, 90), "Display scale rerasterizes at physical pixel density")
	var released: WeakRef = weakref(cache.viewport)
	layer.hide()
	cache.release()
	await process_frame
	await RenderingServer.frame_post_draw
	await process_frame
	check(cache.viewport == null and released.get_ref() == null, "Inactive layers release their GPU target")
	layer.show()
	await settle()
	check(paints == 5 and view.get_texture().get_image().get_pixel(68, 23).b > 0.99,
		"Resuming rebuilds the current state instead of stale pixels")
	cache.release()
	await _check_rendered_markers()
	view.queue_free()
	await process_frame
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: packing cache reuse, move/state invalidation, pixel density, release and resume, native and atlas markers")
	quit(0 if failures.is_empty() else 1)
