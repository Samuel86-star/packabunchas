extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")
const BOOT := "res://app/boot.tscn"
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _isolate(boot: Control) -> void:
	boot.journey_save_path = ""
	boot.packing_save_path = ""
	boot.signal_save_path = ""
	boot.chart_save_dir = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""


func _check_motion_art(motion: Node2D) -> void:
	# Godot 4.7.2 can reinsert a redundant typed Dictionary on scene save.
	# Parsing that text leaves 38 built-in StringNames at exit. Keep the type on the script.
	var art: Dictionary = motion.motion_art
	_check(art.get_typed_key_builtin() == TYPE_STRING and art.get_typed_value_class_name() == &"Texture2D",
		"Home art must still be a typed texture dictionary at runtime")
	var source := FileAccess.get_file_as_string(motion.scene_file_path)
	_check(not source.contains("motion_art = Dictionary["), "Keep motion_art type in home_motion.gd only: " + motion.scene_file_path)


func _check_upper_lights(boot: Control, motion: Node2D) -> void:
	var windows := motion.get_node_or_null("UpperWindows")
	_check(windows != null, "Both upper stations must expose their local window lights")
	if windows == null:
		return
	var amber: ShaderMaterial = windows.get_node("SignalWindow").material
	var stars: ShaderMaterial = windows.get_node("ChartWindow").material
	_check(motion.get_index() < boot.get_node("Stage/Home").get_index(),
		"The upper light passes remain below Home plaques and navigation")
	for seconds in [0.0, 48.0]:
		motion.seek(seconds)
		_check(amber.get_shader_parameter("strength") == 0.0 and stars.get_shader_parameter("strength") == 0.0,
			"F0 and the 48-second seam must preserve both original windows exactly")
	motion.seek(4.0)
	var left_peak: float = amber.get_shader_parameter("strength")
	var right_early: float = stars.get_shader_parameter("strength")
	_check(is_equal_approx(left_peak, 1.0) and right_early < 0.5,
		"The amber window peaks before the chart stars")
	motion.seek(5.5)
	_check(is_equal_approx(stars.get_shader_parameter("strength"), 1.0) and amber.get_shader_parameter("strength") < left_peak,
		"The chart has its own delayed low-frequency breath")
	motion.seek(52.0)
	_check(is_equal_approx(amber.get_shader_parameter("strength"), left_peak)
		and is_equal_approx(stars.get_shader_parameter("strength"), right_early),
		"Both new lights repeat on the shared 48-second loop")
	motion.suspend(true)
	var frozen: float = motion.elapsed
	for _frame in 3:
		await process_frame
	_check(motion.elapsed == frozen and amber.get_shader_parameter("strength") == left_peak,
		"Suspending the shared clock also freezes both upper-window materials")
	motion.set_reduced(true)
	for seconds in [4.0, 5.5, 52.0]:
		motion.seek(seconds)
		_check(amber.get_shader_parameter("strength") == 0.0 and stars.get_shader_parameter("strength") == 0.0,
			"Reduced motion must clear both window effects even when seeking active phases")
	motion.set_reduced(false)
	_check(is_equal_approx(amber.get_shader_parameter("strength"), left_peak),
		"Restoring motion resumes the same sampled light phase")
	# Exercise actual Boot ownership, not merely the direct suspend API.
	for mode in ["settings", "route", "background", "focus"]:
		motion.suspend(false)
		motion.seek(5.5)
		if mode == "settings":
			boot._open_settings()
		elif mode == "route":
			boot._open_station(&"chart")
			_check(await _until(func(): return boot._station_route != null and boot._route_transition == null),
				"The light-freeze route check must open the actual chart selection")
		elif mode == "background":
			boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		else:
			boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
		var phase: float = motion.elapsed
		var glow: float = stars.get_shader_parameter("strength")
		for _frame in 3:
			await process_frame
		_check(not motion.is_processing() and motion.elapsed == phase
			and stars.get_shader_parameter("strength") == glow and glow > 0.9,
			"The upper stars freeze in place during " + mode)
		if mode == "settings":
			boot._close_panel()
		elif mode == "route":
			boot._leave_station_route()
			_check(await _until(func(): return boot._station_route == null and boot._route_transition == null),
				"Returning from chart must restore the same lobby")
		elif mode == "background":
			boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		else:
			boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		_check(motion.is_processing(), "The shared light clock resumes after " + mode)
		motion.suspend(true)


func _check_wechat_sampling(motion: Node2D) -> void:
	var samples: Array[float] = []
	var record := func(seconds: float, _reduced: bool): samples.append(seconds)
	var skiff := motion.get_node("Skiff")
	motion.seek(4.0)
	motion.sampled.connect(record)
	var poses := 0
	for i in 30:
		var previous: float = skiff.course_x
		# Alternate a little either side of 30 Hz, as on a real display.
		motion._advance_wechat((1.0 / 30.0) + (0.002 if i % 2 == 0 else -0.002))
		if skiff.course_x != previous:
			poses += 1
	motion.sampled.disconnect(record)
	_check(poses == 30 and samples.size() == 15, "Skiff tracks every 30 Hz frame while scenery stays at 15 Hz")
	var end_x: float = skiff.course_x
	_check(is_equal_approx(motion.elapsed, 5.0), "Frame jitter does not change the shared clock")
	motion.seek(5.0)
	_check(is_equal_approx(skiff.course_x, end_x), "The WeChat skiff keeps the original course and speed")
	motion.seek(10.74)
	motion._advance_wechat(1.0 / 30.0)
	_check(not skiff.visible, "The skiff retires even between two scenery samples")
	motion._advance_wechat(5.0)
	_check(skiff.visible and skiff.material.get_shader_parameter("returning"), "A long frame seeks straight to the return trip")


func _run() -> void:
	var scene := load(BOOT) as PackedScene
	var fixture := "/tmp/home-motion-test-%s" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(fixture)
	var preferences := fixture.path_join("preferences.cfg")
	var boot = scene.instantiate()
	_isolate(boot)
	boot.preferences_path = preferences
	boot.meteor_seed = 7142
	root.add_child(boot)
	if not await _until(func(): return boot.phase_name() == "arriving"):
		push_error("The normal Boot must reach the arrival fade")
		quit(1)
		return
	var motion = boot.get_node("Stage/HomeMotion")
	_check_motion_art(motion)
	_check(boot.get_node_or_null("Stage/SceneCopy") == null and boot.get_node_or_null("Stage/LobbyLighting") == null,
		"Home must not run a full-viewport SceneCopy and LobbyLighting pass")
	var grade := boot.get_node_or_null("Stage/LobbyGrade") as TextureRect
	_check(grade != null and grade.material is CanvasItemMaterial
		and (grade.material as CanvasItemMaterial).blend_mode == CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA,
		"A baked factor/add overlay replaces color classification without a screen texture")
	var loading := boot.get_node("Stage/Loading")
	_check(motion.is_visible_in_tree() and motion.get_index() < loading.get_index() and motion.elapsed == 0.0,
		"The actors must already be drawn at F0 below the dissolving window")
	if not await _until(func(): return boot.phase_name() == "home" and motion.elapsed > 0.0):
		push_error("The real Home clock never started")
		quit(1)
		return
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var frozen: float = motion.elapsed
	for _frame in 3:
		await process_frame
	_check(motion.elapsed == frozen, "Backgrounding must freeze the entire lobby clock")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_check(await _until(func(): return motion.elapsed > frozen), "Foreground must resume the same clock")
	motion.suspend(true)
	_check_wechat_sampling(motion)
	await _check_upper_lights(boot, motion)
	var home = boot.get_node("Stage/Home")
	home.set_journey({}, true)
	var plaque := boot.get_node_or_null("Stage/Home/PackingPlaque") as TextureRect
	_check(plaque != null, "Packing must expose its own masked sweep surface")
	if plaque != null:
		var material := plaque.material as ShaderMaterial
		motion.seek(0.0)
		_check(material.get_shader_parameter(&"sweep") < 0.0, "The loading handoff must start with the original plaque")
		motion.seek(2.55)
		var active: float = material.get_shader_parameter(&"sweep")
		_check(is_equal_approx(active, 0.5), "The first 1.1-second sweep should be halfway through at 2.55 seconds")
		motion.seek(3.2)
		_check(material.get_shader_parameter(&"sweep") < 0.0, "The plaque must return to its original finish after the pass")
		motion.seek(8.55)
		_check(is_equal_approx(material.get_shader_parameter(&"sweep"), active), "The next sweep should start six seconds after the first")
		motion.set_reduced(true)
		_check(material.get_shader_parameter(&"sweep") < 0.0, "Enabling reduced motion must clear a sweep already in flight")
		motion.set_reduced(false)
		_check(is_equal_approx(material.get_shader_parameter(&"sweep"), active), "Restoring motion should sample the same clock without creating a second timer")

	for route in home.ROUTES:
		home.set_journey({route: {"label": "续玩第 24 关"}}, true)
		for index in home.ROUTES.size():
			var finish: ShaderMaterial = home._plaque_surfaces[index].material
			var selected: bool = home.ROUTES[index] == &"packing"
			_check(home._plaque_surfaces[index].texture == (home.packing_amber if selected else home.finished_plates[index]),
				"Only the recommended packing station uses the baked amber face")
			_check(is_equal_approx(finish.get_shader_parameter(&"sweep"), 0.5 if selected else -1.0), "Updating progress at any station preserves the packing sweep")
	motion.seek(0.0)
	_check(home._plaque_surfaces[4].material.get_shader_parameter(&"sweep") < 0.0, "Every station respects the frozen F0 handoff")
	motion.seek(2.55)
	motion.set_reduced(true)
	for surface in home._plaque_surfaces:
		_check(surface.material.get_shader_parameter(&"sweep") < 0.0, "Reduced motion clears all station sweeps")
	home.set_journey({&"packing": {"label": "已通关"}}, false)
	motion.set_reduced(false)
	for index in home.ROUTES.size():
		var surface = home._plaque_surfaces[index]
		_check(surface.texture == home.finished_plates[index] and surface.material.get_shader_parameter(&"sweep") < 0.0,
			"Empty focus restores every normal baked face and clears its sweep")

	var ramp: Node2D = motion.get_node("Actors/Berth/Ramp")
	var red: Node2D = motion.get_node("Actors/Freight/cart-red")
	var gold: Node2D = motion.get_node("Actors/Freight/cart-gold")
	var mint: Node2D = motion.get_node("Actors/Berth/mint")
	var coral: Node2D = motion.get_node("Actors/Berth/coral")
	motion.seek(1.08)
	var hinge := Vector2(286, 220)
	_check((ramp.transform * hinge).distance_to(hinge) < 0.01, "The raised ramp must stay attached to the original hinge")
	_check((ramp.transform * Vector2(360, 294)).y < 290.0, "The outer ramp must lift at the approved beat")
	motion.seek(2.69)
	_check(absf(mint.position.x - 259.0) < 0.03, "The mint partner and its parcel must move together on the original track")
	_check(absf(coral.rotation_degrees) > 3.0, "The coral partner must respond to the warm berth at the approved beat")
	motion.seek(12.30)
	_check(red.position.x > 1.0 and gold.position.is_zero_approx(), "The red car must leave before the gold car")
	motion.seek(13.705)
	_check(red.position.distance_to(Vector2(159.0, 20.988)) < 0.05, "The red car must stay on the source rail trajectory")
	motion.seek(21.52)
	_check(red.position.is_zero_approx() and gold.position.is_zero_approx(), "Both cars must return to their original spots")
	motion.seek(29.0)
	_check(red.position.is_zero_approx() and gold.position.is_zero_approx(), "The return-only segment must keep both cars parked")
	motion.seek(61.705)
	_check(red.position.distance_to(Vector2(159.0, 20.988)) < 0.05, "Freight phases must repeat after 48 seconds")
	var actors = motion.get_node("Actors")
	motion.seek(4.0)
	var berth_sample: Variant = actors.get("_last_berth_sample")
	_check(berth_sample is float and is_equal_approx(berth_sample, 3.68), "Berth records its terminal sample")
	motion.seek(5.0)
	_check(actors.get("_last_berth_sample") == berth_sample, "Berth stays on its terminal sample without seeking again")
	_check(actors._ramp_lights[0].material is CanvasItemMaterial and actors._ramp_shadow.material is CanvasItemMaterial,
		"Actor glow and contact shadows use CanvasItemMaterial instead of custom shader programs")
	boot.queue_free()
	await process_frame

	var reduced = scene.instantiate()
	_isolate(reduced)
	reduced.preferences_path = preferences
	reduced.reduced_motion = true
	root.add_child(reduced)
	if await _until(func(): return reduced.phase_name() == "home"):
		var rest = reduced.get_node("Stage/HomeMotion")
		_check_motion_art(rest)
		rest.seek(14.0)
		_check(rest.get_node_or_null("Sky") == null and rest.get_node_or_null("Skiff") == null
			and rest.get_node_or_null("UpperWindows") == null,
			"Cold reduced motion instantiates only the visible water and actor still layers")
		_check(not rest.is_processing() and rest.get_node("Actors/Freight/cart-red").position.is_zero_approx(),
			"Reduced motion must keep the recomposed still pose")
	else:
		_check(false, "Reduced motion must still reach Home")
	var reduced_home: Control = reduced.get_node("Stage/Home")
	reduced_home.motion.free()
	reduced_home.motion = null
	reduced_home.set_reduced_feedback(false)
	reduced._apply_preferences()
	_check(reduced_home._reduced_feedback, "Preferences reach Home without a motion node")
	reduced_home._set_station_press(0, true)
	_check(reduced_home._plaque_surfaces[0].scale == Vector2.ONE, "Saved reduced preference disables plaque scale without motion")
	reduced_home._set_station_press(0, false)
	_check(reduced_home._rebounds[0] == null, "Saved reduced preference disables rebound without motion")
	reduced.queue_free()
	await process_frame
	var upgrade_preferences := fixture.path_join("upgrade-preferences.cfg")
	var preference_file := ConfigFile.new()
	preference_file.set_value("preferences", "reduced_motion", true)
	_check(preference_file.save(upgrade_preferences) == OK, "Seed a real reduced-motion preference")
	var upgraded = scene.instantiate()
	_isolate(upgraded)
	upgraded.preferences_path = upgrade_preferences
	root.add_child(upgraded)
	if await _until(func(): return upgraded.phase_name() == "home"):
		var compact = upgraded.get_node("Stage/HomeMotion")
		_check(compact.get_node_or_null("Sky") == null, "Preference-driven cold reduced start uses the compact scene")
		upgraded._toggle_preference(&"reduced_motion")
		_check(await _until(func(): return is_instance_valid(upgraded._home.motion) and upgraded._home.motion.get_node_or_null("Sky") != null),
			"Turning reduced motion off replaces the compact scene with the complete motion scene")
		var complete: Node2D = upgraded._home.motion
		complete.seek(7.25)
		upgraded._toggle_preference(&"reduced_motion")
		await process_frame
		_check(not is_instance_valid(complete) and upgraded._home.motion.get_node_or_null("Sky") == null,
			"Turning reduction back on frees the full motion node and restores the compact scene")
		_check(is_equal_approx(upgraded._home.motion.elapsed, 7.25) and not upgraded._home.motion.is_processing(),
			"Replacing motion preserves its sampled clock while reduction remains still")
		_check(not ResourceLoader.has_cached(upgraded.HOME_MOTION),
			"The Home PackedScene must not retain full motion after returning to reduction")
	else:
		_check(false, "Preference-driven reduced Home must load")
	_check(await AudioTest.free_and_wait(upgraded), "The mixer releases the final Home playback")
	for message in failures:
		print("FAIL: ", message)
	if failures.is_empty():
		print("PASS: frozen F0, shared upper-window phases, modal/route/background freeze, ramp hinge, packing poses, freight offsets, 48-second loop and reduced motion")
	quit(0 if failures.is_empty() else 1)
