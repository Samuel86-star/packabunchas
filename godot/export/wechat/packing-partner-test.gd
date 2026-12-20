extends SceneTree
const Art := preload("res://scenes/packing/packing_board_art.gd")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")

func _initialize() -> void:
	var states := 0
	var reused := 0
	var count: int = (load("res://assets/packing-route/catalog.tres") as JSON).data.boards.size()
	var expected_reuse := 0
	var cached := {}
	var all_poses := {}
	for id in range(1, count + 1):
		var attempt := Attempt.new("", id)
		var wanted := {}
		for index in attempt.level.pieces.size():
			for turn in 4:
				wanted[Art._fabric_path(attempt.shape(index, turn), Art._pigment(attempt.level.pieces[index], id == 1))] = true
		for name in wanted:
			all_poses[name] = true
			if cached.has(name):
				expected_reuse += 1
		var previous := Art.begin_wechat_fabric_warm(attempt)
		assert(previous == wanted.keys().filter(func(key): return cached.has(key)).size() + (0 if id == 1 else 2), "Warm retains exactly shared atlases and faces")
		if id == 1:
			assert(previous == 0)
		reused += previous
		while Art._partner_cursor < Art._partner_queue.size():
			var done := Art.step_wechat_fabric_warm(1)
			var current := Art._fabrics.size() + Art._partner_faces.size()
			assert(current == previous + 1, "Each warm step must load exactly one atlas or face")
			previous = current
			if done:
				break
		assert(Art.step_wechat_fabric_warm(1), "Completed warm must be stable")
		if id == 1:
			for texture in Art._partner_faces:
				var faces := texture.get_image()
				assert(faces.get_size() == Vector2i(Art.FACE_LARGE + Art.FACE_SMALL, Art.FACE_LARGE))
				for region in [Rect2i(0, 0, Art.FACE_LARGE, Art.FACE_LARGE), Rect2i(Art.FACE_LARGE, 0, Art.FACE_SMALL, Art.FACE_SMALL)]:
					var ink := faces.get_region(region).get_used_rect()
					assert(ink.has_area() and region.size.x > ink.size.x and region.size.y > ink.size.y, "Both face scales have ink and clearance")
		assert(Art._fabrics.size() + Art._partner_faces.size() == previous)
		var live := {}
		for index in attempt.level.pieces.size():
			for turn in 4:
				var name := Art._fabric_path(attempt.shape(index, turn), Art._pigment(attempt.level.pieces[index], id == 1))
				live[name] = true
				assert(Art._fabrics.has(name), "All four poses must already be resident")
				var frames: Array = Art._fabrics[name]
				assert(frames.size() == 4)
				for state in 4:
					var frame: AtlasTexture = frames[state]
					assert(frame.region.position == Vector2(state % 2, state / 2) * frame.region.size)
					assert(frame.atlas.get_size() == frame.region.size * 2)
					states += 1
		assert(Art._fabrics.size() == live.size(), "Previous boards cannot accumulate atlases")
		assert(Art.begin_wechat_fabric_warm(attempt) == live.size() + 2, "A replay must reuse every atlas")
		assert(Art._partner_queue.is_empty(), "A replay must not schedule a decode")
		assert(Art.park_wechat_fabric() <= 4 * 1024 * 1024, "Route cache exceeds its decoded texture budget")
		cached = Art._fabrics.duplicate()
		Art.release_wechat_textures()
	assert(reused == expected_reuse + maxi(0, count - 1) * 2, "Cache reuse derives from live catalog intersections")
	# During direct continuation the old frame remains drawable, including reduced
	# motion's visible partners. Retain it until the new board commits, then prune.
	Art.begin_wechat_fabric_warm(Attempt.new("", 1))
	while not Art.step_wechat_fabric_warm():
		pass
	var old := Art._fabrics.duplicate()
	var next := Attempt.new("", 2)
	Art.begin_wechat_fabric_warm(next, true)
	while not Art.step_wechat_fabric_warm():
		assert(Art._fabrics.has_all(old.keys()), "Old terminal frame retains every partner while loading")
	assert(Art._fabrics.has_all(old.keys()), "Old terminal frame remains drawable until commit")
	Art.begin_wechat_fabric_warm(next)
	assert(Art._partner_queue.is_empty(), "Commit pruning requires no further texture loads")
	var next_names := {}
	for index in next.level.pieces.size():
		for turn in 4:
			next_names[Art._fabric_path(next.shape(index, turn), Art._pigment(next.level.pieces[index], false))] = true
	assert(Art._fabrics.size() == next_names.size() and Art._fabrics.has_all(next_names.keys()),
		"Commit releases all previous-only atlases")
	Art.release_wechat_fabric_cache()
	assert(Art._fabrics.is_empty() and Art._partner_manifest.is_empty())
	assert(Art._partner_faces.is_empty() and Art._partner_queue.is_empty())
	assert(Art._partner_cursor == 0)
	# Every tile has a transparent margin. It must retain the original expanded
	# contact shadows without clipping into a neighbouring atlas region.
	var manifest := (load("res://assets/packing-play/partners/manifest.tres") as JSON).data as Dictionary
	assert(manifest.size() == all_poses.size() and manifest.has_all(all_poses.keys()), "Only atlas poses used by the full catalog may ship")
	for name: String in manifest:
		var entry: Dictionary = manifest[name]
		var image := Image.load_from_file(ProjectSettings.globalize_path("res://assets/packing-play/partners/" + name))
		var tile := Vector2i(entry.tile[0], entry.tile[1])
		var imported := (load("res://assets/packing-play/partners/" + name) as Texture2D).get_image()
		assert(not imported.has_mipmaps(), "No unused mip chain in the export")
		assert(imported.get_size() == image.get_size(), "Export keeps the original raster density")
		# RGB compression must never alter the soft silhouette or shadow alpha.
		for y in range(0, image.get_height(), 3):
			for x in range(0, image.get_width(), 3):
				assert(is_equal_approx(image.get_pixel(x, y).a, imported.get_pixel(x, y).a), "Atlas compression altered alpha")
		for state in 4:
			var origin := Vector2i(state % 2, state / 2) * tile
			for x in tile.x:
				assert(image.get_pixelv(origin + Vector2i(x, 0)).a == 0)
				assert(image.get_pixelv(origin + Vector2i(x, tile.y - 1)).a == 0)
			for y in tile.y:
				assert(image.get_pixelv(origin + Vector2i(0, y)).a == 0)
				assert(image.get_pixelv(origin + Vector2i(tile.x - 1, y)).a == 0)
	print("Packing partner atlas tests passed: ", count, " boards, ", states, " pose/state checks, ", manifest.size(),
		" atlases with unclipped margins, ", reused, " cross-level cache hits")
	quit()
