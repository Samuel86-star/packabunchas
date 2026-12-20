extends SceneTree
## Compare the real Home with its original full-screen, all-glow compositor.
## No golden image updates: both branches render the same live state and assets.
const BOOT = preload("res://app/boot.tscn")
const AudioTest = preload("res://tests/audio_test_support.gd")
const Water = preload("res://scenes/home/home_water.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
const PHASES := [0.0, 0.36, 1.08, 2.74, 4.0, 5.5, 11.45, 13.705, 15.99, 27.45, 48.0]
var failures := 0

func _initialize() -> void:
	call_deferred("_run")

func _check(ok: bool, message: String) -> void:
	if not ok:
		failures += 1
		push_error(message)

func _run() -> void:
	if DisplayServer.get_name() == "headless":
		print("SKIP HOME water GPU comparison: run without --headless")
		quit()
		return
	var source := load("res://scenes/home/home_water.gdshader") as Shader
	var original := Shader.new()
	original.code = source.code.replace(
		"for (int i = int(glow_span.x); i < int(glow_span.y); i++) {",
		"for (int i = 0; i < 39; i++) {")
	_check(original.code != source.code, "Reference must scan every glow independently of row candidates")
	var output := OS.get_cmdline_user_args()[0] if not OS.get_cmdline_user_args().is_empty() else ""
	if not output.is_empty():
		DirAccess.make_dir_recursive_absolute(output)
	for dimensions: Vector2i in SIZES:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var boot = BOOT.instantiate()
		if boot.get_script() == null:
			_check(false, "Boot script must compile before GPU comparison")
			boot.free()
			view.free()
			quit(1)
			return
		boot.preferences_path = ""
		boot.journey_save_path = ""
		boot.packing_save_path = ""
		boot.chart_save_dir = ""
		boot.bridge_save_path = ""
		boot.convoy_save_path = ""
		boot.signal_save_path = ""
		boot.meteor_seed = 7142
		boot.reduced_motion = true
		view.add_child(boot)
		var deadline := Time.get_ticks_msec() + 15000
		while boot.phase_name() != "home":
			if Time.get_ticks_msec() > deadline:
				_check(false, "Real Home did not load")
				_check(await AudioTest.free_and_wait(view), "Mixer releases Home audio after load timeout")
				quit(1)
				return
			await process_frame
		var motion: Node2D = boot._home.motion
		motion.suspend(true)
		# A window focus notification can resume the lobby clock between draws.
		# Only seek() should advance the two samples being compared.
		motion.process_mode = Node.PROCESS_MODE_DISABLED
		var water: Node2D = motion.get_node("Water")
		var actual: CanvasItem = water.get_node("WaterAndBridgeLamps")
		var reference := Node2D.new()
		motion.add_child(reference)
		motion.move_child(reference, water.get_index())
		var reference_material := (actual.material as ShaderMaterial).duplicate() as ShaderMaterial
		reference_material.shader = original
		for bounds: Rect2 in Water.WATER_REGIONS:
			var clip := Control.new()
			clip.position = bounds.position
			clip.size = bounds.size
			clip.clip_contents = true
			clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
			reference.add_child(clip)
			var rectangle := ColorRect.new()
			rectangle.position = -bounds.position
			rectangle.size = Water.STAGE
			rectangle.mouse_filter = Control.MOUSE_FILTER_IGNORE
			rectangle.material = reference_material
			clip.add_child(rectangle)
		reference.hide()
		for reduced in [false, true]:
			motion.set_reduced(reduced)
			for seconds: float in PHASES:
				motion.seek(seconds)
				for parameter in source.get_shader_uniform_list():
					reference_material.set_shader_parameter(parameter.name,
						(actual.material as ShaderMaterial).get_shader_parameter(parameter.name))
				water.show()
				reference.hide()
				await process_frame
				await RenderingServer.frame_post_draw
				var rendered := view.get_texture().get_image()
				water.hide()
				reference.show()
				await process_frame
				await RenderingServer.frame_post_draw
				var expected := view.get_texture().get_image()
				_check(is_equal_approx(motion.elapsed, seconds), "Both renders must stay at the requested phase")
				var actual_bytes := rendered.get_data()
				var expected_bytes := expected.get_data()
				if actual_bytes != expected_bytes:
					var total := 0
					var maximum := 0
					for index in mini(actual_bytes.size(), expected_bytes.size()):
						var delta := absi(actual_bytes[index] - expected_bytes[index])
						total += delta
						maximum = maxi(maximum, delta)
					print("WATER PIXEL DIFF size=", dimensions, " phase=", seconds, " reduced=", reduced,
						" mean=", float(total) / maxi(1, actual_bytes.size()), " max=", maximum)
				_check(actual_bytes == expected_bytes,
					"Water must preserve every pixel: size=%s phase=%s reduced=%s" % [dimensions, seconds, reduced])
				if not output.is_empty():
					rendered.save_png(output.path_join("home-%d-%s-%s.png" % [dimensions.x, seconds, reduced]))
					expected.save_png(output.path_join("expected-%d-%s-%s.png" % [dimensions.x, seconds, reduced]))
		_check(await AudioTest.free_and_wait(view), "Mixer releases Home music at " + str(dimensions))
	if failures == 0:
		print("PASS HOME water GPU: 44 whole-page comparisons, two sizes, 11 phases, normal/reduced, exact original pixels")
	quit(1 if failures else 0)
