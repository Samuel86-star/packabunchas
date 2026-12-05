extends SceneTree
## Exercises the production fragment shaders with scalar data whose alpha is 1.
## Headless uses the dummy renderer: run these suites again without --headless
## for the GPU gate. Reference shaders use legacy alpha masks with equal bytes.

var _standalone_failures := 0


func _initialize() -> void:
	call_deferred("_run_standalone")


func _run_standalone() -> void:
	for family in ["sky", "water", "skiff"]:
		await check(self, family, _expect_standalone)
	quit(1 if _standalone_failures else 0)


func _expect_standalone(ok: bool, message: String) -> void:
	if not ok:
		_standalone_failures += 1
		push_error(message)


static func check(tree: SceneTree, family: String, expect: Callable) -> void:
	var names: Array = {"sky": ["sky-opening", "cloud-opening", "sky-extension-opening"],
		"water": ["water-mask", "warm-reflections"], "skiff": ["skiff-return-water"]}[family]
	for name in names:
		var texture := load("res://assets/%s.png" % name) as Texture2D
		var image := texture.get_image()
		expect.call(image.get_format() == Image.FORMAT_L8, name + " imports as L8")
		expect.call(image.get_mipmap_count() == 0, name + " has no mip levels")
	var path := "res://scenes/home/home_%s.gdshader" % family
	var shader := load(path) as Shader
	var samples := RegEx.new()
	samples.compile("texture\\((?:upper_opening|opening|water_mask|warm_mask|return_mask),[\\s\\S]*?\\)\\.([ra])")
	var matches := samples.search_all(shader.code)
	expect.call(matches.size() == (3 if family == "water" else 2), "all mask sampling sites are covered")
	for sample in matches:
		expect.call(sample.get_string(1) == "r", "L8 sampling contract: " + sample.get_string())
	var reference := Shader.new()
	reference.code = shader.code
	for sample in matches:
		reference.code = reference.code.replace(sample.get_string(), sample.get_string().left(-1) + "a")
	for value in [0, 128, 255]:
		var mask := Image.create_from_data(1, 1, false, Image.FORMAT_L8, PackedByteArray([value]))
		expect.call(mask.get_pixel(0, 0).a == 1.0, "L8 fixture alpha remains opaque")
		expect.call(absf(mask.get_pixel(0, 0).r - value / 255.0) < 0.00001, "L8 fixture stores scalar red")
	if DisplayServer.get_name() == "headless":
		print("SKIP GPU mask pixels (%s): dummy renderer; rerun without --headless" % family)
		return
	var branches := [false, true] if family != "water" else [false]
	for branch in branches:
		for value in [0, 128, 255]:
			var actual := await _render(tree, shader, family, branch, value, false)
			var expected := await _render(tree, reference, family, branch, value, true)
			expect.call(actual.get_data() == expected.get_data(),
				"GPU %s branch=%s gray=%d equals original alpha-mask pixels" % [family, branch, value])
	print("GPU mask pixels checked: %s, black/midgray/white, all branches" % family)


static func _render(tree: SceneTree, shader: Shader, family: String, branch: bool, value: int, alpha: bool) -> Image:
	var viewport := SubViewport.new()
	viewport.size = Vector2i(236, 458)
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	tree.root.add_child(viewport)
	var backdrop := ColorRect.new()
	backdrop.size = Vector2(viewport.size)
	backdrop.color = Color(0.05, 0.12, 0.2)
	viewport.add_child(backdrop)
	var stage := Node2D.new()
	stage.scale = Vector2.ONE * 0.25
	stage.position.y = 40
	viewport.add_child(stage)
	var surface := Polygon2D.new()
	surface.polygon = PackedVector2Array([Vector2(0, -160), Vector2(942, -160), Vector2(942, 1670), Vector2(0, 1670)])
	surface.uv = PackedVector2Array([Vector2(0, -160.0 / 1670), Vector2(1, -160.0 / 1670), Vector2.ONE, Vector2.DOWN])
	var material := ShaderMaterial.new()
	material.shader = shader
	surface.material = material
	var gray := Image.create_from_data(1, 1, false, Image.FORMAT_L8, PackedByteArray([value]))
	if alpha:
		gray = Image.create(1, 1, false, Image.FORMAT_RGBA8)
		gray.fill(Color(1, 1, 1, value / 255.0))
	var mask := ImageTexture.create_from_image(gray)
	for name in ["opening", "upper_opening", "water_mask", "warm_mask", "return_mask"]:
		material.set_shader_parameter(name, mask)
	var solid := Image.create(1, 1, false, Image.FORMAT_RGBA8)
	solid.fill(Color(0.7, 0.4, 0.15, 1))
	var texture := ImageTexture.create_from_image(solid)
	for name in ["dock", "cargo_texture", "empty_texture"]:
		material.set_shader_parameter(name, texture)
	if family == "sky":
		material.set_shader_parameter("upper_layer", branch)
		material.set_shader_parameter("upper_height", 160.0)
	elif family == "skiff":
		material.set_shader_parameter("returning", branch)
		material.set_shader_parameter("course_center", Vector2(500, 1000))
		material.set_shader_parameter("track_time", 8.8)
	elif family == "water":
		material.set_shader_parameter("phase", 1.4)
		material.set_shader_parameter("displacement_blend", 0.8)
		material.set_shader_parameter("startup_blend", 1.0)
		material.set_shader_parameter("reflection_strength", PackedFloat32Array([1, 1, 1, 1, 1, 1]))
	if family == "water":
		# ColorRect supplies normalized UVs even with no drawable texture.
		var water := ColorRect.new()
		water.size = Vector2(942, 1670)
		water.material = material
		stage.add_child(water)
		surface.free()
	else:
		stage.add_child(surface)
	for frame in 3:
		await tree.process_frame
		await RenderingServer.frame_post_draw
	var result := viewport.get_texture().get_image()
	viewport.free()
	return result
