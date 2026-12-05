extends SceneTree

const Water = preload("res://scenes/home/home_water.gd")
var failures := 0


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	# Arrival cue follows the 10.75-second mooring and finishes before carts go.
	_expect(is_zero_approx(Water.sample_pose(10.75).station), "station stays at original brightness before arrival")
	_expect(is_equal_approx(Water.sample_pose(11.45).station, 1.0), "station peaks at 11.45 seconds")
	_expect(is_zero_approx(Water.sample_pose(12.18).station), "station settles before the red cart leaves")
	_expect(is_zero_approx(Water.sample_pose(27.45).station), "empty return does not trigger arrival light")
	_expect(is_equal_approx(Water.sample_pose(43.45).station, 1.0), "third scene segment resumes delivery")
	_expect(is_equal_approx(Water.sample_pose(59.45).station, 1.0), "next 48-second freight group repeats arrival")
	_expect(Water.sample_pose(4.0).left < 0.0 and Water.sample_pose(4.0).right > 0.0, "opposite bridge banks keep distinct phases")
	for seconds in [0.0, 16.0, 32.0, 48.0]:
		var pose := Water.sample_pose(seconds)
		_expect(is_zero_approx(pose.atmosphere) and is_zero_approx(pose.left) and is_zero_approx(pose.right), "water displacement and bridge bulbs return to original at %s" % seconds)
	_expect(is_zero_approx(Water.sample_pose(0.0).startup), "first frame adds no atmosphere")
	_expect(is_equal_approx(Water.sample_pose(0.36).startup, 1.0), "atmosphere reaches full strength after startup")
	_expect(Water.sample_pose(15.99).atmosphere < 0.01, "end of loop fades water displacement into seam")
	for seconds in [0.0, 2.74, 11.45, 27.45, 48.0]:
		var pose := Water.sample_pose(seconds, true)
		_expect(is_zero_approx(pose.phase) and is_zero_approx(pose.station) and is_zero_approx(pose.atmosphere), "reduced mode uses setup pose at %s" % seconds)
		_expect(is_equal_approx(pose.startup, 1.0), "reduced mode preserves resting reflections")
	var water := Water.new()
	water.water_shader = load("res://scenes/home/home_water.gdshader")
	water.lamp_shader = load("res://scenes/home/home_water_lamps.gdshader")
	root.add_child(water)
	var image := Image.create(4, 4, false, Image.FORMAT_RGBA8)
	image.fill(Color.WHITE)
	var texture := ImageTexture.create_from_image(image)
	var assets: Dictionary[String, Texture2D] = {"dock": texture, "water-mask": texture, "warm-reflections": texture}
	water.configure(assets)
	water.seek(2.74, false)
	var shader_material: ShaderMaterial = water.get_node("WaterAndBridgeLamps").material
	_expect(shader_material.get_shader_parameter("glow_count") == 39, "full motion includes eighteen ripples and twenty-one dock streak layers")
	water.seek(2.74, true)
	_expect(shader_material.get_shader_parameter("glow_count") == 21, "reduced motion keeps only resting dock streaks")
	var resting: PackedVector4Array = shader_material.get_shader_parameter("glow_rects")
	water.seek(93.12, true)
	_expect(resting == shader_material.get_shader_parameter("glow_rects"), "reduced water stays identical across elapsed time")
	for reduced in [false, true]:
		for tick in range(193):
			water.seek(tick * 0.25, reduced)
			var rects: PackedVector4Array = shader_material.get_shader_parameter("glow_rects")
			var rows: PackedVector2Array = shader_material.get_shader_parameter("glow_rows")
			var count: int = shader_material.get_shader_parameter("glow_count")
			for index in count:
				var ellipse := rects[index]
				# Compare every row against ellipse bounds, independently of the
				# production index builder, including both sides of a row boundary.
				for row in rows.size():
					var low := row * 32.0
					var high := low + 32.0
					if ellipse.y + ellipse.w >= low and ellipse.y - ellipse.w < high:
						_expect(rows[row].x <= index and rows[row].y > index,
							"row candidates never omit an overlapping glow across the 48-second cycle")
	_expect(water.get_node_or_null("WaterAndBridgeLampsBackdrop") == null
		and water.get_node_or_null("BridgeBulbsBackdrop") == null,
		"water samples the static dock directly and needs no BackBufferCopy")
	_expect(water.foreground_lamps.get_node_or_null("StationWarmthBackdrop") == null,
		"station light must not own an independent BackBufferCopy")
	_expect(not (water.lamp_shader as Shader).code.contains("hint_screen_texture"),
		"foreground station light composites without a screen read")
	await preload("res://tests/home_mask_pixels.gd").check(self, "water", _expect)
	if failures == 0:
		print("PASS HOME water: arrival relay, shared phases, startup, seams, reduced motion, foreground composition")
	quit(1 if failures else 0)


func _expect(condition: bool, description: String) -> void:
	if not condition:
		failures += 1
		push_error(description)
