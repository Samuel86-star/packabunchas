extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const ROUTE := preload("res://scenes/packing/packing_route.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]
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
	_verify_catalog_contract()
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
		boot.packing_save_path = "/tmp/packing-route-save-%d-%d.cfg" % [OS.get_process_id(), dimensions.x]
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
		print("PASS: Godot Packing navigation, real 30-level catalog, four states, touches and scroll limits in three viewports")
	quit(0 if _failed.is_empty() else 1)


func _verify_catalog_contract() -> void:
	var rules := load("res://assets/packing-route/catalog.tres") as JSON
	var map := load("res://assets/packing-route/map.tres") as JSON
	_expect(rules != null and not rules.data.has("layers") and rules.data.boards.size() == 30,
		"Native packing rules contain all boards and no texture layers")
	_expect(ResourceLoader.get_dependencies("res://assets/packing-route/catalog.tres").is_empty(),
		"Cold rules loading must have no external texture dependencies")
	if map == null:
		_expect(false, "The shared generator must supply the native map catalog")
		return
	var original: Dictionary = map.data
	_expect(original.levels == rules.data.levels and original.layers.size() == 10,
		"Map owns ten layers and the same thirty ordered level records")
	var route := ROUTE.instantiate()
	root.add_child(route)
	_expect(route.load_route() and route.load_route() and route._layers.size() == 10,
		"Loading the valid map succeeds without accumulating duplicate layers")
	var invalid: Array = [null, [], {}, {"levels": [], "layers": []}, rules.data]
	for key in ["levels", "layers"]:
		for value in [null, "invalid", [], [null], [42], [{}]]:
			var data := original.duplicate(true)
			data[key] = value
			invalid.append(data)
	for replacement in [["key", ""], ["key", 1], ["texture", null], ["texture", "texture.png"],
		["rect", [0, 0, 1]], ["rect", [0, 0, 0, 1]], ["rect", [0, 0, 1, -1]],
		["rect", [NAN, 0, 1, 1]], ["rect", [0, INF, 1, 1]], ["rect", [0, 0, "1", 1]]]:
		var data := original.duplicate(true)
		data.layers[0][replacement[0]] = replacement[1]
		invalid.append(data)
	var duplicate := original.duplicate(true)
	duplicate.layers[1].key = duplicate.layers[0].key
	invalid.append(duplicate)
	for replacement in [["id", "1"], ["id", 1.5], ["id", 2], ["checkpoint", 1], ["takeoff_tier", "unknown"]]:
		var data := original.duplicate(true)
		data.levels[0][replacement[0]] = replacement[1]
		invalid.append(data)
	for data in invalid:
		map.data = data
		_expect(not route.load_route() and route._layers.size() == 10 and route._levels == original.levels,
			"Malformed map is rejected atomically before altering route state")
	map.data = original
	_expect(route.load_route(), "A repaired map can be retried successfully")
	route.free()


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
		and route.level_state(6) == &"locked_checkpoint", "Fresh state must use the real 30-level catalog")
	var hint := route.get_node_or_null("FocusMotion") as AnimationPlayer
	var berth := route.get_node_or_null("BerthMotion") as AnimationPlayer
	_expect(hint != null and berth != null, "The route must have independent editable focus and berth timelines")
	if hint != null and berth != null:
		_expect(hint.is_playing() and berth.is_playing() and route.is_processing() and not route.wechat_has_motion(),
			"The idle route runs its animations without requesting interaction pacing")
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
	_expect(entry.is_playing() and route.wechat_has_motion() and is_equal_approx(entry.current_animation_length, 0.22)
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
	_expect(requested == [1] and is_equal_approx(route._offset, clampf(route._world_y(1) - current.y - 45.0, route._min_offset, route._max_offset)),
		"Dragging scrolls within actual 30-node bounds without activating a badge")
	_wheel(view, Vector2(160, 280), MOUSE_BUTTON_WHEEL_UP)
	_expect(absf(route.level_center(30).y - (route._nav_bottom + 36.0 * route._unit)) < 1.0, "The highest badge must rest fully below the header")
	_wheel(view, Vector2(160, 280), MOUSE_BUTTON_WHEEL_DOWN)
	_expect(route.level_center(1).distance_to(current) < 1.0, "The lower limit must restore a fully visible P01 and action tag")
	if hint != null and berth != null:
		_expect(hint.is_playing(), "Returning the current badge to a settled position must rearm the focus")
		route.set_reduced_motion(true)
		_expect(not hint.is_playing() and not berth.is_playing()
			and route.get("_focus_gain") == 0.0 and route.get("_bank_phase") == 0.0,
			"Reduced motion must stop both timelines and retain stationary artwork")
	route.set_progress(PackedInt32Array(range(1, 3)), 3)
	route.focus_current()
	_expect(route.level_state(2) == &"complete" and route.level_state(3) == &"current"
		and route.level_state(4) == &"locked" and route.level_state(6) == &"locked_checkpoint",
		"The four states must derive from the supplied confirmed progress")
	await _shot(view, "p03-fixture")
	if hint != null and berth != null:
		route.set_reduced_motion(false)
		var center := route.level_center(3) as Vector2
		HomeTest.mouse(view, center, true)
		motion.position = center + Vector2(0, 24)
		motion.velocity = Vector2(0, 220)
		view.push_input(motion, true)
		HomeTest.mouse(view, motion.position, false)
		_expect(route._coast != null and not hint.is_playing() and berth.is_playing() and route.wechat_has_motion(),
			"Coasting keeps interaction pacing and suppresses the guide")
		await create_timer(0.30).timeout
		_focus_test_application()
		_expect(hint.is_playing() and not route.wechat_has_motion(), "After coasting, the visible badge resumes its idle hint")
		boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		_expect(not hint.is_playing() and not berth.is_playing() and not route.is_processing()
			and route._detail_time == 0.0 and route.get("_window_gain") == 0.0,
			"Backgrounding must settle both light tracks")
		boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		_expect(hint.is_playing() and berth.is_playing(), "Returning to the active route must restore both light tracks")
	route.set_progress(PackedInt32Array(range(1, 5)), 5)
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
	# Model WeChat's released board while retaining the cleared in-memory attempt.
	boot._open_packing()
	boot._show_packing_level(1)
	board = boot.get_node("PackingBoard")
	_expect(board.attempt.move(0, Vector3i.ZERO) and board.attempt.move(1, Vector3i(2, 0, 0)) and board.attempt.move(2, Vector3i(0, 2, 0)),
		"P01 fixture completes through real legal placements")
	board.progress_changed.emit()
	boot._return_to_packing_route()
	boot._close_packing()
	board.queue_free()
	route.queue_free()
	boot.set("_packing_board", null)
	boot.set("_packing_route", null)
	await process_frame
	_expect(boot._open_packing(), "Packing can reopen after its board was released")
	_expect(boot.get("_packing_route").level_state(1) == &"complete" and boot.get("_packing_route").level_state(2) == &"current",
		"Cleared P01 with a released board reopens at current P02")
	await create_timer(0.30).timeout # Let the real board-to-route music fade settle before teardown.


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
	for checkpoint: int in [6, 12, 18, 24, 30]:
		for state in ["locked", "current", "complete"]:
			var count: int = checkpoint - 1 + (1 if state == "complete" else 0) - (1 if state == "locked" else 0)
			route.set_progress(PackedInt32Array(range(1, count + 1)), 0)
			route._scroll_to(route._world_y(checkpoint) - route._focus_y())
			await _shot(view, "phase1-p%02d-%s" % [checkpoint, state])
	for sample in [[4, true], [6, true], [4, false]]:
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
	# World geometry QA may inspect future atmospheres without opening levels.
	_expect(route._environment_tint(route._world_y(1)) == Color.WHITE
		and route._environment_tint(route._world_y(15)).r > 1.0
		and route._environment_tint(route._world_y(25)).r < 0.9, "Thirty-level atmosphere thresholds share the production tint function")
	var transition: float = route._world_y(20)
	var above: Color = route._environment_tint(transition - 0.5)
	var below: Color = route._environment_tint(transition + 0.5)
	_expect(absf(above.r - below.r) < 0.003, "Warm-to-night boundary is continuous")
	_expect(not route._dock_is_wide(route._tile_for_level(1)) and route._dock_is_wide(route._tile_for_level(30)), "First and final full-route berth styles")
	route.set_progress(PackedInt32Array(range(1, 5)), 0)
	route.focus_current()
	var badge: Vector2 = route.level_center(5)
	var previous: float = route.get("_offset")
	var anchor: float = badge.y - 50.0
	var movement: float = route._near_shift(anchor)
	route._scroll_to(previous + 16.0)
	var travel: float = route._offset - previous
	_expect(route.level_center(5).is_equal_approx(badge - Vector2(0, travel))
		and route._hit_level(route.level_center(5)) == 5
		and is_equal_approx(float(route._near_shift(anchor - travel)) - movement, -travel * 0.045), "Foreground alone has extra travel; touch targets follow badges")
	route.set_reduced_motion(true)
	_expect(is_zero_approx(route._near_shift(anchor)) and route._hit_level(route.level_center(5)) == 5, "Reduced motion keeps exact touch target")
	route.set_reduced_motion(false)


func _capture_environment(view: SubViewport, route: Control) -> void:
	for id in [1, 6, 12, 15, 18, 24, 30]:
		route.set_progress(PackedInt32Array(range(1, id)), 0)
		route.focus_current()
		await _shot(view, "stage1-p%02d" % id)


func _verify_chapter_celebration(route: Control) -> void:
	route.set_progress(PackedInt32Array(range(1, 31)), 0)
	route.focus_current()
	route.celebrate_return(30, true)
	var celebration := route.get_node("ReturnMotion") as AnimationPlayer
	_expect(celebration.current_animation == &"grand" and route.get("_arrival_level") == 0, "Final celebration has no fake next badge")
	_expect(route._levels.size() == 30 and route._badge_fits(route.level_center(30), false), "Final focus remains on actual last level")
	celebration.seek(0.095, true)
	_expect(route._clear_glow > 0.8 and route._firework_phase == 0.0, "Clear lights before fireworks")
	celebration.seek(0.48, true)
	_expect(route._firework_phase > 0.0, "Final-level firework retains its beat")
	celebration.advance(1.81)
	_expect(not celebration.is_playing() and route._celebrated_level == 0, "One playback clears celebration")
	route.set_reduced_motion(true)
	route.celebrate_return(30, true)
	_expect(not celebration.is_playing() and route.level_state(30) == &"complete", "Reduced motion retains confirmed result without celebration")
	route.set_reduced_motion(false)
	route.set_progress(PackedInt32Array(range(1, 5)), 0)
	route.celebrate_return(4, true)
	celebration.seek(0.72, true)
	_expect(route._badge_display_state(5) == &"locked", "Rail handoff precedes unlock")
	celebration.seek(0.84, true)
	_expect(route._badge_display_state(5) == &"current" and route._arrival_glow > 0.0, "Next badge opens on final beat")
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
