extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
var _failed: Array[String] = []
var _destination := ""
var _test_boot: Control
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")


func _initialize() -> void:
	call_deferred("_run")


func _expect(value: bool, message: String) -> void:
	if not value:
		_failed.append(message)


func _focus_test_application() -> void:
	if is_instance_valid(_test_boot) and not _test_boot.get("_focused"):
		_test_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _tap(view: Viewport, point: Vector2) -> void:
	_focus_test_application()
	HomeTest.mouse(view, point, true)
	HomeTest.mouse(view, point, false)


func _wheel(view: Viewport, point: Vector2, button: MouseButton) -> void:
	_focus_test_application()
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.position = point
		event.button_index = button
		event.pressed = pressed
		event.factor = 100.0
		view.push_input(event, true)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		_destination = args[0]
		if DirAccess.make_dir_recursive_absolute(_destination) != OK:
			quit(1)
			return
	for dimensions in SIZES:
		var view := SubViewport.new()
		view.size = dimensions
		if not _destination.is_empty():
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var boot := BOOT.instantiate()
		_test_boot = boot
		boot.journey_save_path = ""
		boot.preferences_path = "/tmp/packing-route-test-%d.cfg" % OS.get_process_id()
		boot.packing_save_path = "/tmp/packing-route-save-%d.cfg" % OS.get_process_id()
		view.add_child(boot)
		var deadline := Time.get_ticks_msec() + 6000
		while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
			await process_frame
		if boot.phase_name() == "home":
			await _verify_route(view, boot)
		else:
			_expect(false, "Boot must reach the actual Home scene")
		view.queue_free()
		await create_timer(0.15).timeout
	for failure in _failed:
		print("FAIL: ", failure)
	if _failed.is_empty():
		print("PASS: Godot Packing navigation, real 60-level catalog, four states, touches and scroll limits in both views")
	quit(0 if _failed.is_empty() else 1)


func _verify_route(view: SubViewport, boot: Control) -> void:
	var stage := boot.get_node("Stage") as Control
	var home := stage.get_node("Home") as Control
	_tap(view, home.get_global_transform() * Vector2(245, 850))
	await LobbyTest.wait_for_route(boot)
	var route := boot.get_node_or_null("PackingRoute") as Control
	if route == null or not route.visible:
		_expect(false, "The packing plaque must show the real Packing route")
		return
	_expect(not stage.visible, "A full-screen route must replace the Home view")
	_expect(route.level_state(1) == &"current" and route.level_state(2) == &"locked"
		and route.level_state(60) == &"locked_checkpoint", "Fresh state must use the real 60-level catalog")
	var hint := route.get_node_or_null("FocusMotion") as AnimationPlayer
	var berth := route.get_node_or_null("BerthMotion") as AnimationPlayer
	_expect(hint != null and berth != null, "The route must have independent editable focus and berth timelines")
	if hint != null and berth != null:
		_expect(hint.is_playing() and berth.is_playing(), "The active route must begin its animations")
		hint.seek(0.75, true)
		berth.seek(1.8, true)
		_expect(route.get("_focus_gain") > 0.5 and route.get("_berth_gain") > route.get("_window_gain"),
			"The current sweep and berth glass must peak on their own beats")
		_expect(route.get("_berth_gain") >= 0.29 and route.get("_bank_phase") > 0.0,
			"Both waterfront reflections and the stronger berth lamp must be active")
		berth.seek(2.25, true)
		_expect(route.get("_berth_gain") >= 0.26, "The berth glow should linger briefly after its peak")
		var first_sweep: float = route.get("_focus_sweep")
		hint.seek(1.20, true)
		_expect(first_sweep > 0.1 and route.get("_focus_sweep") > first_sweep,
			"The highlight must travel across the current badge and action tag")
		hint.seek(1.75, true)
		_expect(route.get("_focus_gain") == 0.0 and is_equal_approx(hint.current_animation_length, 3.0),
			"The sweep must leave a quiet interval between cycles")
		berth.seek(3.0, true)
		_expect(route.get("_window_gain") > route.get("_berth_gain"), "The window's warm highlight must peak later than the berth light")
	await _shot(view, "fresh")
	var current: Vector2 = route.level_center(1)
	_expect(view.size.y - (current.y + 50.0) >= 14.0, "P01's departure tag must have a full bottom margin")
	var requested: Array[int] = []
	route.connect("level_requested", func(id: int): requested.append(id))
	_tap(view, route.level_center(2))
	_expect(requested.is_empty(), "A locked badge must not emit a level request")
	_tap(view, current + Vector2(24, -24))
	var entry := route.get_node("EntryMotion") as AnimationPlayer
	_expect(entry.is_playing() and is_equal_approx(entry.current_animation_length, 0.22)
		and requested.is_empty(), "A hit inside the 52 px core must start the 0.22-second entry")
	_tap(view, current)
	_expect(requested.is_empty(), "Repeated input must not emit an extra level request")
	if not _destination.is_empty():
		entry.pause()
		entry.seek(0.15, true)
		await _shot(view, "phase1-entry")
		entry.play(&"enter")
	entry.advance(0.23)
	var board := boot.get_node_or_null("PackingBoard") as Control
	_expect(requested == [1] and board != null and board.visible, "The active badge's 52 px target should open the real P01 board")
	if hint != null and berth != null:
		_expect(not hint.is_playing() and not berth.is_playing() and route.get("_berth_gain") == 0.0,
			"Leaving for the board must leave the map at resting brightness")
	HomeTest.back(view)
	_expect(board != null and not board.visible and route.visible, "Back must restore the same route")
	var motion := InputEventMouseMotion.new()
	var start := route.level_center(1) as Vector2
	HomeTest.mouse(view, start, true)
	if hint != null:
		_expect(not hint.is_playing() and route.get("_focus_gain") == 0.0,
			"Pressing or scrolling must suppress the current badge pulse")
	motion.position = start + Vector2(0, 45)
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	HomeTest.mouse(view, motion.position, false)
	_expect(requested == [1] and route.level_center(1).y > current.y + 30,
		"Dragging across a badge must scroll without activating it")
	_wheel(view, Vector2(160, 280), MOUSE_BUTTON_WHEEL_UP)
	_expect(absf(route.level_center(60).y - 148.0) < 1.0, "The highest badge must rest fully below the header")
	_wheel(view, Vector2(160, 280), MOUSE_BUTTON_WHEEL_DOWN)
	_expect(route.level_center(1).distance_to(current) < 1.0, "The lower limit must restore a fully visible P01 and action tag")
	if hint != null and berth != null:
		_expect(hint.is_playing(), "Returning the current badge to a settled position must rearm the focus")
		route.set_reduced_motion(true)
		_expect(not hint.is_playing() and not berth.is_playing()
			and route.get("_focus_gain") == 0.0 and route.get("_bank_phase") == 0.0,
			"Reduced motion must stop both timelines and retain stationary artwork")
	route.set_progress(PackedInt32Array(range(1, 18)), 18)
	route.focus_current()
	_expect(route.level_state(17) == &"complete" and route.level_state(18) == &"current"
		and route.level_state(19) == &"locked" and route.level_state(24) == &"locked_checkpoint",
		"The four states must derive from the supplied confirmed progress")
	await _shot(view, "p18-fixture")
	if hint != null and berth != null:
		route.set_reduced_motion(false)
		var center := route.level_center(18) as Vector2
		HomeTest.mouse(view, center, true)
		motion.position = center + Vector2(0, 24)
		motion.velocity = Vector2(0, 220)
		view.push_input(motion, true)
		HomeTest.mouse(view, motion.position, false)
		_expect(not hint.is_playing() and berth.is_playing(), "The hint stays quiet while the scroll coasts")
		await create_timer(0.30).timeout
		_focus_test_application()
		_expect(hint.is_playing(), "Once coasting ends, a fully visible current badge should resume its hint")
		boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		_expect(not hint.is_playing() and not berth.is_playing() and route.get("_window_gain") == 0.0,
			"Backgrounding must settle both light tracks")
		boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		_expect(hint.is_playing() and berth.is_playing(), "Returning to the active route must restore both light tracks")
	route.set_progress(PackedInt32Array(range(1, 23)), 23)
	route.focus_current()
	await _shot(view, "checkpoint-fixture")
	_verify_chapter_celebration(route)
	route.fit(Rect2(0, 47, view.size.x, view.size.y - 73), 1.0)
	var safe_back := route.get_node("Back") as Button
	_expect(safe_back.get_global_rect().position.y >= 47.0, "The top artwork must not push navigation into the safe inset")
	await _shot(view, "top-safe-inset")
	route.fit(Rect2(Vector2.ZERO, view.size), 1.0)
	_verify_environment(route)
	await _capture_upgrade_states(view, route)
	route.set_progress(PackedInt32Array(), 0)
	var back := route.get_node("Back") as Button
	var pointer := InputEventMouseMotion.new()
	pointer.position = back.get_global_rect().get_center()
	view.push_input(pointer, true)
	_tap(view, pointer.position)
	await LobbyTest.wait_for_route(boot)
	_expect(stage.visible and not route.visible, "The fixed back key must return to the same Home")


func _capture_upgrade_states(view: SubViewport, route: Control) -> void:
	if _destination.is_empty():
		return
	var motion := route.get_node("ReturnMotion") as AnimationPlayer
	var ambient := route.get_node("BerthMotion") as AnimationPlayer
	route.set_process(false)
	ambient.pause()
	ambient.seek(1.8, true)
	route.set_progress(PackedInt32Array(), 0)
	route.focus_current()
	route.set("_detail_time", 0.0)
	await _shot(view, "phase1-p01-idle")
	route.set_progress(PackedInt32Array(range(1, 4)), 4)
	route.focus_current()
	route._scroll_to(float(route.get("_offset")) + 31.0)
	route.set("_detail_time", 1.64)
	await _shot(view, "phase1-p04-steam")
	for checkpoint: int in [12, 30]:
		for state in ["locked", "current", "complete"]:
			var count: int = checkpoint - 1 + (1 if state == "complete" else 0) - (1 if state == "locked" else 0)
			route.set_progress(PackedInt32Array(range(1, count + 1)), 0)
			route._scroll_to(route._world_y(checkpoint) - route._focus_y())
			await _shot(view, "phase1-p%02d-%s" % [checkpoint, state])
	for sample in [[4, true], [12, true], [40, true], [4, false]]:
		var id: int = sample[0]
		var first: bool = sample[1]
		route.set_progress(PackedInt32Array(range(1, id + 1)), 0)
		route._scroll_to(route._world_y(id) - route._focus_y())
		route.celebrate_return(id, first)
		motion.pause()
		var times := [0.13, 0.49, 0.78, 0.96] if id == 4 else [0.16, 0.48, 0.93, 1.26, 1.44]
		if not first:
			times = [0.16]
		for when in times:
			motion.seek(when, true)
			await _shot(view, "phase1-%s-p%02d-f%02d" % ["clear" if first else "replay", id, roundi(when * 30.0)])
		if "--clips" in OS.get_cmdline_user_args():
			var clip: StringName = motion.assigned_animation
			var frames := roundi(motion.get_animation(clip).length * 30.0)
			for frame in frames:
				motion.seek(frame / 30.0, true)
				await _shot(view, "phase1-clip-%s-p%02d-f%02d" % [clip, id, frame])
		route._stop_celebration()
	await _capture_environment(view, route)
	route.set_process(true)
	ambient.play(&"ambient_idle")


func _verify_environment(route: Control) -> void:
	_expect(not route._dock_is_wide(route._tile_for_level(30))
		and route._dock_is_wide(route._tile_for_level(31)), "The berth switches between the approved P30 and P31 segments")
	_expect(route._environment_tint(route._world_y(1)) == Color.WHITE
		and route._environment_tint(route._world_y(25)).r > 1.0
		and route._environment_tint(route._world_y(45)).r < 0.9,
		"World-space tints represent the three atmosphere bands")
	var transition: float = route._world_y(40)
	var above: Color = route._environment_tint(transition - 0.5)
	var below: Color = route._environment_tint(transition + 0.5)
	_expect(absf(above.r - below.r) < 0.003, "The warm-to-night transition is continuous at scroll scale")
	route.set_progress(PackedInt32Array(range(1, 45)), 0)
	route.focus_current()
	var badge: Vector2 = route.level_center(45)
	var previous: float = route.get("_offset")
	var anchor: float = badge.y - 50.0
	var movement: float = route._near_shift(anchor)
	route._scroll_to(previous + 16.0)
	_expect(route.level_center(45).is_equal_approx(badge - Vector2(0, 16))
		and route._hit_level(route.level_center(45)) == 45
		and is_equal_approx(float(route._near_shift(anchor - 16.0)) - movement, -0.72),
		"Only the foreground receives 4.5 percent extra travel; the badge and hot zone stay locked to the map")
	route.set_reduced_motion(true)
	_expect(is_zero_approx(route._near_shift(anchor)) and route._hit_level(route.level_center(45)) == 45,
		"Reduced motion disables the foreground shift while keeping the same hit location")
	route.set_reduced_motion(false)


func _capture_environment(view: SubViewport, route: Control) -> void:
	route.set_progress(PackedInt32Array(range(1, 45)), 0)
	for id in [1, 19, 20, 22, 25, 30, 31, 36, 39, 40, 42, 45, 60]:
		route._scroll_to(route._world_y(id) - route._focus_y())
		route.set("_detail_time", 2.1)
		await _shot(view, "phase2-p%02d" % id)
	route.set_progress(PackedInt32Array(range(1, 61)), 0)
	route._scroll_to(route._world_y(53) - route._focus_y())
	await _shot(view, "phase2-complete-dock")
	route.set_reduced_motion(true)
	await _shot(view, "phase2-reduced-dock")
	route.set_reduced_motion(false)
	var wide_berth_offset: float = route._world_y(36) - route._focus_y()
	route.set_progress(PackedInt32Array(range(1, 31)), 0)
	route._scroll_to(wide_berth_offset)
	route.set("_detail_time", 0.0)
	await _shot(view, "closeout-wide-unpowered")
	route.set_progress(PackedInt32Array(range(1, 40)), 0)
	await _shot(view, "closeout-wide-powered")
	route.set_reduced_motion(true)
	await _shot(view, "closeout-wide-reduced")
	route.set_reduced_motion(false)
	if "--scroll-clip" in OS.get_cmdline_user_args():
		route.set_progress(PackedInt32Array(range(1, 45)), 0)
		var bottom: float = route.get("_max_offset")
		var top: float = route.get("_min_offset")
		for frame in 119:
			route._scroll_to(lerpf(bottom, top, 0.5 - 0.5 * cos(PI * frame / 118.0)))
			route.set("_detail_time", frame / 30.0)
			await _shot(view, "phase2-scroll-f%03d" % frame)


func _verify_chapter_celebration(route: Control) -> void:
	route.set_progress(PackedInt32Array(range(1, 13)), 0)
	route.celebrate_return(12, true)
	var celebration := route.get_node("ReturnMotion") as AnimationPlayer
	_expect(celebration.current_animation == &"grand" and route.get("_arrival_level") == 13,
		"The explicit grand tier must choose the larger celebration and newly unlocked P13")
	_expect(route._badge_fits(route.level_center(12), false) and route._badge_fits(route.level_center(13), true),
		"The return should reveal both badges when their positions are outside the viewport")
	celebration.seek(0.095, true)
	_expect(route.get("_clear_glow") > 0.8 and route.get("_firework_phase") == 0.0,
		"The completed badge must light before the firework")
	celebration.seek(0.48, true)
	_expect(route.get("_firework_phase") > 0.0 and route.get("_rail_phase") == 0.0,
		"The firework must burst before the rail travels")
	celebration.seek(0.96, true)
	_expect(route.get("_rail_phase") > 0.0 and route.get("_arrival_glow") == 0.0,
		"The rail must travel before the newly unlocked badge lights")
	celebration.seek(1.39, true)
	_expect(route.get("_arrival_glow") > 0.8 and route._badge_display_state(13) == &"current",
		"The final beat must show the unlocked badge and its departure action")
	route.set_reduced_motion(true)
	route.celebrate_return(12, true)
	_expect(not celebration.is_playing() and route.get("_celebrated_level") == 0
		and route.level_state(12) == &"complete" and route.level_state(13) == &"current",
		"Reduced motion must cancel the celebration and show the committed results immediately")
	route.set_reduced_motion(false)
	route.set_progress(PackedInt32Array(range(1, 19)), 0)
	route.celebrate_return(18, true)
	_expect(celebration.current_animation == &"grand" and route.get("_arrival_level") == 19
		and not route.get("_levels")[17].checkpoint, "A non-checkpoint grand level must use the same major return")
	route.set_progress(PackedInt32Array(range(1, 61)), 0)
	route.celebrate_return(60, true)
	_expect(celebration.current_animation == &"grand" and route.get("_arrival_level") == 0,
		"The final grand celebration must end at P60")
	celebration.advance(1.81)
	_expect(not celebration.is_playing() and route.get("_celebrated_level") == 0, "The celebration must clear after one playback")
	route.set_progress(PackedInt32Array(range(1, 5)), 0)
	route.celebrate_return(4, true)
	celebration.seek(0.72, true)
	_expect(route._badge_display_state(5) == &"locked", "During rail handoff the next badge still displays its lock")
	celebration.seek(0.84, true)
	_expect(route._badge_display_state(5) == &"current" and route.get("_arrival_glow") > 0.0,
		"The ordinary final beat reveals the departure action as its lock springs away")
	celebration.advance(1.16)


func _shot(view: SubViewport, state: String) -> void:
	if _destination.is_empty():
		return
	await process_frame
	_focus_test_application()
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	_expect(image.get_size() == view.size and image.save_png(_destination.path_join("%s-%d.png" % [state, view.size.x])) == OK,
		"Could not capture the real route view")
