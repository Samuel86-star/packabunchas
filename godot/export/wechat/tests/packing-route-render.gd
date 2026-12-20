extends SceneTree

# Run against the prepared project, with an isolated screenshot directory as
# the first user argument. --baseline runs the same poses on native source.
var _failures: Array[String] = []
var _last_primitives := 0


func _initialize() -> void:
	call_deferred("_run")


func _check(ok: bool, message: String) -> void:
	if not ok:
		_failures.append(message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var output := args[0] if not args.is_empty() else ""
	var baseline := "--baseline" in args
	if not output.is_empty():
		DirAccess.make_dir_recursive_absolute(output)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var route = load("res://scenes/packing/packing_route.tscn").instantiate()
		view.add_child(route)
		_check(route.load_route() and route._levels.size() == 30, "Render the full thirty-berth catalog")
		route.fit(Rect2(Vector2.ZERO, dimensions), 1.0)
		route.set_progress(PackedInt32Array(range(1, 11)), 11)
		route.focus_current()
		route.set_active(true)
		if not baseline:
			_check(route._rail_sprites != null and route._rail_sprites.get_size() == Vector2(332, 2192), "Load both rail states across eight baked rows")
		_check(route.is_processing() and route._focus_motion.is_playing() and route._berth_motion.is_playing()
			and not route.wechat_has_motion(), "Idle dock details and lighting run without interaction pacing")
		await _check_focus(view, route, output)
		route.set_active(false)
		route.set_progress(PackedInt32Array(range(1, route._levels.size() + 1)), 0)
		for id in [1, 12, 15, 22, 30]:
			route._scroll_to(route._world_y(id) - route._focus_y())
			var calls: int = await _capture(view, route, output, "p%d" % id)
			if not baseline:
				_check(calls < 60, "Steady route exceeds draw budget at P%d %s: %d" % [id, dimensions, calls])
		# Preserve the first-clear rail handoff, milestone firework and entry zoom.
		for id in [1, route._levels.size() - 1, route._levels.size()]:
			route.set_progress(PackedInt32Array(range(1, id + 1)), 0)
			route._scroll_to(route._world_y(id) - route._focus_y())
			route.set_active(true)
			route.celebrate_return(id, true)
			var motion: AnimationPlayer = route.get_node("ReturnMotion")
			_check(motion.is_playing(), "Return animation must play for P%d" % id)
			motion.pause()
			route.set_process(false)
			route.get_node("BerthMotion").stop()
			var primitive_sum := 0
			for time in [0.16, 0.48, 0.93, 1.26]:
				motion.seek(time, true)
				var calls: int = await _capture(view, route, output, "return-p%d-%d" % [id, roundi(time * 100)])
				primitive_sum += _last_primitives
				if not baseline:
					_check(calls < 60, "Return exceeds draw budget at %s %.2f: %d" % [dimensions, time, calls])
			if not baseline:
				# Triangle primitives ×3 approximate WebGL submitted indices; Chromium
				# remains the authority for full animation averages and frame time.
				_check(primitive_sum * 3.0 / 4.0 < 6000.0,
					"Return exceeds sampled geometry budget at P%d %s: %.0f" % [id, dimensions, primitive_sum * 3.0 / 4.0])
			route._stop_celebration()
			route.set_active(false)
		route.set_active(true)
		route._request_level(route._levels.size())
		var entry: AnimationPlayer = route.get_node("EntryMotion")
		entry.pause()
		entry.seek(0.15, true)
		route.set_process(false)
		route.get_node("BerthMotion").stop()
		await _capture(view, route, output, "entry")
		route._cancel_entry()
		route.set_active(false)
		view.queue_free()
		await process_frame
	for failure in _failures:
		printerr("FAIL: ", failure)
	print("PASS: Packing route render checks" if _failures.is_empty() else "FAIL: Packing route render checks")
	quit(0 if _failures.is_empty() else 1)


func _check_focus(view: SubViewport, route: Control, output: String) -> void:
	# Freeze the dock so that only the guide can change the sampled pixels.
	route.set_process(false)
	route._berth_motion.pause()
	route._focus_motion.pause()
	route._focus_motion.seek(0.0, true)
	await _capture(view, route, output, "p11-quiet")
	var before := view.get_texture().get_image()
	# 59% through the sweep puts the guide halfway along P11–P12.
	route._focus_motion.seek(1.1644, true)
	await _capture(view, route, output, "p11-focus")
	var after := view.get_texture().get_image()
	var badge: Vector2 = route.level_center(11)
	var rail: Vector2 = badge.lerp(route.level_center(12), 0.5)
	for center: Vector2 in [badge, badge + Vector2(0, 40), rail]:
		var area := Rect2i(Vector2i(center) - Vector2i(6, 4), Vector2i(12, 8))
		_check(before.get_region(area).get_data() != after.get_region(area).get_data(),
			"Visible sweep missing at %s in %s" % [center, view.size])


func _capture(view: SubViewport, route: Control, output: String, state: String) -> int:
	route.queue_redraw()
	await process_frame
	RenderingServer.force_draw(false)
	var calls := view.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME)
	if not output.is_empty():
		_check(view.get_texture().get_image().save_png(output.path_join("%s-%d.png" % [state, view.size.x])) == OK,
			"Could not save " + state)
	_last_primitives = view.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME)
	print("ROUTE ", view.size, " ", state, " draw_calls=", calls, " primitives=", _last_primitives)
	return calls
