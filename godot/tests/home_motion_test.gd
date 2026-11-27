extends SceneTree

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


func _check_upper_lights(boot: Control, motion: Node2D) -> void:
	var windows := motion.get_node_or_null("UpperWindows")
	_check(windows != null, "Both upper stations must expose their local window lights")
	if windows == null:
		return
	var amber: ShaderMaterial = windows.get_node("SignalWindow").material
	var stars: ShaderMaterial = windows.get_node("ChartWindow").material
	_check(motion.get_index() < boot.get_node("Stage/SceneCopy").get_index(),
		"The upper light passes must be included before SceneCopy and dusk lighting")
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


func _run() -> void:
	var scene := load(BOOT) as PackedScene
	var preferences := "user://home-motion-test-%s.cfg" % OS.get_process_id()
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
	await _check_upper_lights(boot, motion)
	var home = boot.get_node("Stage/Home")
	home.set_focus(&"packing", 0)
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
		home.set_focus(route, 24)
		for index in home.ROUTES.size():
			var finish: ShaderMaterial = home._plaque_surfaces[index].material
			var selected: bool = route == home.ROUTES[index]
			_check(is_equal_approx(finish.get_shader_parameter(&"amber"), 1.0 if selected else 0.0), "Exactly the current station owns amber")
			_check(is_equal_approx(finish.get_shader_parameter(&"sweep"), 0.5 if selected else -1.0), "Moving focus transfers the same live clock phase and clears the old sweep")
	motion.seek(0.0)
	_check(home._plaque_surfaces[4].material.get_shader_parameter(&"sweep") < 0.0, "Every station respects the frozen F0 handoff")
	motion.seek(2.55)
	motion.set_reduced(true)
	for surface in home._plaque_surfaces:
		_check(surface.material.get_shader_parameter(&"sweep") < 0.0, "Reduced motion clears all station sweeps")
	home.set_focus(&"", 0)
	motion.set_reduced(false)
	for surface in home._plaque_surfaces:
		_check(surface.material.get_shader_parameter(&"amber") == 0.0 and surface.material.get_shader_parameter(&"sweep") < 0.0, "Empty focus clears amber and sweep on every plate")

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
	boot.queue_free()
	await process_frame

	var reduced = scene.instantiate()
	_isolate(reduced)
	reduced.preferences_path = preferences
	reduced.reduced_motion = true
	root.add_child(reduced)
	if await _until(func(): return reduced.phase_name() == "home"):
		var rest = reduced.get_node("Stage/HomeMotion")
		rest.seek(14.0)
		_check(not rest.is_processing() and rest.get_node("Actors/Freight/cart-red").position.is_zero_approx(),
			"Reduced motion must keep the recomposed still pose")
	else:
		_check(false, "Reduced motion must still reach Home")
	reduced.queue_free()
	await process_frame
	for message in failures:
		print("FAIL: ", message)
	if failures.is_empty():
		print("PASS: frozen F0, shared upper-window phases, modal/route/background freeze, ramp hinge, packing poses, freight offsets, 48-second loop and reduced motion")
	quit(0 if failures.is_empty() else 1)
