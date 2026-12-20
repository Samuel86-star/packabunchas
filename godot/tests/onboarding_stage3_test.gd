extends "res://tests/onboarding_stage2_capture_test.gd"
## Native first-visit sequences. Each sample follows a real draw of the Boot viewport.

const Layout := preload("res://shared/portrait_layout.gd")
const CASES := ["idle", "drag", "cancel", "switch", "rapid", "settings"]


class ObservedBoot:
	extends "res://app/boot.gd"
	signal input_opened
	var commits := 0

	func _finish_direct_arrival(request: int) -> void:
		super._finish_direct_arrival(request)
		if _packing_board._active:
			input_opened.emit()

	func _configure_onboarding() -> void:
		super._configure_onboarding()
		_onboarding.replace_hook = _commit

	func _commit(source: String, destination: String) -> Error:
		var result := WechatPlatform.rename(source, destination, true)
		if result == OK:
			commits += 1
		return result


var events: Array[Dictionary] = []
var requests: Array[String] = []
var sequence := false
var first_draw := 0
var frames: Array[Image] = []


func _run() -> void:
	_capture_foreground()
	var quick := false
	var sizes := [Vector2i(320, 568), Vector2i(390, 844)]
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			capture_root = arg.trim_prefix("--capture=")
		if arg in ["--width=320", "--width=390"]:
			sizes = [sizes[0] if arg == "--width=320" else sizes[1]]
		if arg == "--quick":
			quick = true
	if DisplayServer.get_name() == "headless" or not capture_root.is_absolute_path() \
			or DirAccess.dir_exists_absolute(capture_root) or DirAccess.make_dir_recursive_absolute(capture_root) != OK:
		printerr("Requires native graphics and --capture=<new absolute directory>")
		quit(1)
		return
	for dimensions in sizes:
		for reduced in [false, true]:
			capture_view = SubViewport.new()
			capture_view.size = dimensions
			capture_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(capture_view)
			var prefix := "%dx%d/%s/" % [dimensions.x, dimensions.y, "reduced" if reduced else "normal"]
			for path in CASES:
				if quick and path != "drag":
					continue
				await _scenario(prefix + path, path, reduced)
			capture_view.queue_free()
			await process_frame
			if quick:
				break
		if quick:
			break
	await create_timer(0.25).timeout
	check(_release_suite(), "release only owned fixtures")
	print("ONBOARDING_STAGE3 failures=", failures.size())
	quit(0 if failures.is_empty() else 1)


func _scenario(relative: String, path: String, reduced: bool) -> void:
	begin_scenario(relative)
	sequence = path in ["drag", "idle"]
	first_draw = -1
	events.clear()
	requests.clear()
	var folder := _suite.get_current_dir().path_join(relative.replace("/", "-"))
	if not _claim_save_fixture(folder, str(Time.get_ticks_usec())):
		check(false, "cannot claim " + folder)
		return
	var boot := BootScene.instantiate()
	boot.set_script(ObservedBoot)
	isolate(boot, folder)
	boot.reduced_motion = reduced
	boot.resource_requested.connect(func(key: String): requests.append(key))
	boot.input_opened.connect(func():
		_event("input-open")
		check(boot.commits == 0 and not boot._direct_playable, "input opens before confirmation"))
	boot.phase_changed.connect(func(phase: String): _event(phase))
	boot.onboarding_fact_recorded.connect(func(key: StringName, saved: bool): _event(str(key) + "=" + str(saved)))
	capture_view.add_child(boot)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await _exercise(boot, path, reduced)
	# Encode only after play so PNG compression cannot delay the next touch or frame.
	for i in frames.size():
		var image := frames[i]
		var png := scenario_root.path_join("%04d.png" % i)
		check(image != null and image.get_size() == capture_view.size and image.save_png(png) == OK
			and not FileAccess.get_file_as_bytes(png).is_empty(), "write " + png)
	frames.clear()
	_write_trace()
	var file := FileAccess.open(scenario_root.path_join("events.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify({"events": events, "device": RenderingServer.get_video_adapter_name(),
		"renderer": RenderingServer.get_current_rendering_method(), "safe": str(Layout.safe_area(boot.size)),
		"arguments": OS.get_cmdline_args(), "resources": requests}, "\t"))
	file.close()
	boot.queue_free()
	await process_frame


func _event(label: String) -> void:
	events.append({"name": label, "ms": Time.get_ticks_msec() - scenario_started, "frame": Engine.get_process_frames()})


func _sample(boot: Control, label: String) -> void:
	await RenderingServer.frame_post_draw
	var frame := Engine.get_process_frames()
	if first_draw < 0:
		first_draw = frame
	check(frame == first_draw + trace.size(), "no missing draw: " + scenario_root)
	var board: Control = boot._packing_board
	var home: Control = boot._home
	var row := {"label": label, "frame": frame, "ms": Time.get_ticks_msec() - scenario_started,
		"page": visible_page(boot), "backdrop": boot._backdrop.is_visible_in_tree(),
		"grade": boot._lobby_grade.is_visible_in_tree(), "shade": boot._shade.is_visible_in_tree(),
		"stageAlpha": boot._stage.modulate.a, "stage": boot._stage.visible, "request": boot._direct_request_id,
		"focused": boot._focused, "paused": boot._paused, "direct": boot._packing_direct, "loading": is_instance_valid(boot._loading),
		"input": input_enabled(boot), "scale": boot._stage.scale.x, "return": boot._return_time,
		"returnActive": boot._return_active, "locked": boot._return_locked,
		"homeVisible": is_instance_valid(home) and home.is_visible_in_tree(),
		"homeEnabled": is_instance_valid(home) and home.is_visible_in_tree() and not home._settings_hit.disabled,
		"resources": requests.duplicate()}
	if is_instance_valid(home):
		row.merge({"packingAlpha": home._plaque_surfaces[3].modulate.a,
			"othersAlpha": home._plaque_surfaces[0].modulate.a})
	if is_instance_valid(boot._loading):
		var motion := boot._loading.get_node("Motion") as AnimationPlayer
		row.merge({"loadingMotion": motion.current_animation, "loadingAlpha": boot._loading.modulate.a})
	if is_instance_valid(board):
		row.merge({"boardVisible": board.is_visible_in_tree(), "boardAlpha": board.modulate.a,
			"lift": str(board._arrival_lift), "taken": board._arrival_taken, "arrival": board.first_arrival_time,
			"arrivalActive": board.first_arrival_active, "doors": str(board._arrival_doors),
			"doorsVisible": board._takeoff_art.visible, "owner": board._touch_owner,
			"piece": board._drag, "placed": board.attempt.placed_count(), "moving": board._moving})
	if sequence:
		frames.append(capture_view.get_texture().get_image())
	# The Boot post-draw listener may have connected after this coroutine.
	await process_frame
	row.merge({"confirmed": boot._direct_playable, "directShown": boot._onboarding.direct_p01_shown,
		"stationEntered": boot._onboarding.station_entered, "commits": boot.commits})
	trace.append(row)


func _exercise(boot: Control, path: String, reduced: bool) -> void:
	for i in 360:
		if is_instance_valid(boot._packing_board) and boot._packing_board.visible:
			break
		await _sample(boot, "loading")
	if not is_instance_valid(boot._packing_board) or not boot._packing_board.visible:
		check(false, "missing P01: " + scenario_root)
		return
	var board: Control = boot._packing_board
	for i in 100:
		if board._active or (not is_instance_valid(boot._loading) and not boot._stage.visible):
			break
		check(not boot._onboarding.direct_p01_shown or board._active, "no premature confirmation")
		await _sample(boot, "arrival")
	check(board._active, "first uncovered frame accepts input: " + scenario_root)
	_event("after-first-playable-draw")
	check(trace.back().input and not trace.back().loading and not trace.back().stage, "first rendered input frame")
	for prior in trace.slice(0, -1):
		check(not prior.input and not prior.directShown and prior.commits == 0, "no earlier input or write")
	check(events.filter(func(e): return e.name == "input-open").size() == 1, "one input release")
	check(boot._direct_board_unoccluded() and not boot._direct_preparing and not is_instance_valid(boot._home)
		and not is_instance_valid(boot._packing_route), "unobstructed P01 without Home or map")
	check(int(board.attempt.level.id) == 1 and board.attempt.placed_count() == 0 and board.attempt.hint_seen == 0,
		"true P01 opening")
	check(board.first_arrival_active != reduced and (reduced or board.first_arrival_time < 0.33),
		"input opens before partner landing: " + scenario_root)
	for index in 3:
		check(board._pick_partner(board.piece_bounds(index).get_center(), true) == index, "hittable partner %d" % index)
	if path not in ["idle", "settings"]:
		await _take_over(boot, board, path)
	for i in 100:
		if not board.first_arrival_active and boot._direct_playable:
			break
		await _sample(boot, "settle")
	await _sample(boot, "board-final")
	check(not board.first_arrival_active and not board._taking_off and not board._takeoff_art.visible,
		"arrival ends without takeoff")
	check(boot._direct_playable and boot._onboarding.persisted_direct_p01_shown and boot.commits == 1
		and not boot._onboarding.station_entered, "one post-draw direct commit")
	check(board.attempt.placed_count() == (1 if path == "drag" else 0) and board.attempt.hint_seen == 0,
		"no automatic progress")
	await _return_to_port(boot, board, path, reduced)


func _take_over(boot: Control, board: Control, path: String) -> void:
	var index := 1 if path == "cancel" else (2 if path == "switch" else 0)
	var origin: Vector2 = board.piece_bounds(index).get_center()
	var end: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	_event("press-%d" % index)
	_touch(capture_view, origin, 5, true)
	check(board._drag == index and board._touch_owner == 5, "first touch owns partner: " + scenario_root)
	if path == "switch":
		_touch(capture_view, origin, 5, false)
		check(board.selected == index, "tap selects")
		var other: Vector2 = board.piece_bounds(0).get_center()
		_touch(capture_view, other, 6, true)
		check(board._drag == 0, "switch partner")
		_drag(capture_view, Vector2(5, 5), 6)
		_touch(capture_view, Vector2(5, 5), 6, false)
	elif path == "cancel":
		_drag(capture_view, end, 5)
		var cancel := InputEventScreenTouch.new()
		cancel.index = 5
		cancel.position = end
		cancel.canceled = true
		capture_view.push_input(cancel, true)
	else:
		_drag(capture_view, end, 5)
		check(board._moving and board._drop_preview().has_area() and not board._takeoff_art.visible,
			"same-frame preview above open cabin")
		if path == "drag":
			await _sample(boot, "preview")
		_touch(capture_view, end, 5, false)
		check(board.attempt.history.size() == 1 and board.attempt.placed_count() == 1, "one legal release")
		if path == "rapid":
			var undo: Vector2 = board.get_node("Undo").get_global_rect().get_center()
			_touch(capture_view, undo, 6, true)
			_touch(capture_view, undo, 6, false)
	check(board._drag == -1 and board.attempt.history.size() == (1 if path == "drag" else 0),
		"cancel, invalid and undo leave no move")
	await _sample(boot, "release")


func _return_to_port(boot: Control, board: Control, path: String, reduced: bool) -> void:
	_event("back")
	if path in ["idle", "switch", "rapid"]:
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	else:
		var at: Vector2 = board.get_node("Back").get_global_rect().get_center()
		_touch(capture_view, at, 7, true)
		_touch(capture_view, at, 7, false)
	var slot: int = {"idle": 3, "drag": 0, "switch": 1, "rapid": 3, "cancel": 4, "settings": -1}[path]
	var held := false
	var home: Control
	for i in 120:
		await _sample(boot, "return")
		home = boot._home
		check(boot._route_transition == null, "no generic transition on direct return")
		if not is_instance_valid(home) or not home.is_visible_in_tree():
			continue
		if not boot._return_locked:
			break
		check(home._settings_hit.disabled, "settings locked during zoom")
		if boot._stage.modulate.a < 1.0:
			check(not home.motion.visible, "opaque water and windows stay behind the dock dissolve")
		for index in HomeInput.OPEN_SLOTS:
			check(home._station_hits[index].disabled, "all stations locked during zoom")
		if not held and path != "idle" and boot._return_time >= 0.1999:
			_touch(capture_view, _point(home, slot), 8, true)
			_event("moving-press")
			held = true
	if not is_instance_valid(home) or boot._return_locked or not home.is_visible_in_tree():
		check(false, "no stable Home: " + scenario_root)
		return
	_event("home-input")
	check(home.motion.visible, "full ambient scene restored before first tap")
	check(not home._settings_hit.disabled and home.station_tag_text(&"packing").is_empty(),
		"settings opens and no false P01 continuation")
	for index in HomeInput.OPEN_SLOTS:
		check(not home._station_hits[index].disabled, "all four stations live")
	check(boot._stage.scale.is_equal_approx(Layout.fit(boot.size, Layout.safe_area(boot.size)).get_scale()),
		"stable camera before first tap")
	check((not boot._return_active if reduced else boot._return_active and boot._return_time < 0.40),
		"stable input before final lighting: " + scenario_root)
	if path == "idle":
		for i in 60:
			if not boot._return_active:
				break
			await _sample(boot, "lighting")
		await _sample(boot, "home-final")
		check(not boot._return_active and boot.commits == 1 and not boot._onboarding.station_entered,
			"natural return ends with no autonomous selection")
		return
	var point := _point(home, slot)
	check(held != reduced, "normal motion crosses the gesture boundary")
	if held:
		_touch(capture_view, point, 8, false)
		check(boot._route_transition == null and not boot._modal_open and boot._home_selection == &"",
			"stale release must not enter a station or settings")
	_event("new-press-" + str(slot))
	_touch(capture_view, point, 9, true)
	check(home._settings_hit.is_pressed() if slot < 0 else home._held[slot], "first fresh press reaches target")
	_touch(capture_view, point, 9, false)
	if slot < 0:
		check(boot._modal_open and boot.commits == 1, "fresh tap opens settings only")
		return
	var station: StringName = HomeInput.ROUTES[slot]
	for i in 120:
		await _sample(boot, "select-" + str(station))
		var route: Control = boot._packing_route if station == &"packing" else boot._station_route
		if is_instance_valid(route) and route.is_visible_in_tree() and boot._route_transition == null:
			check(station == &"packing" or route.station_key == station, "chosen station matches first tap")
			check(not boot._return_active and route._active, "old lighting cannot disable the new route")
			return
	check(false, "first tap did not enter " + str(station))


func _point(home: Control, slot: int) -> Vector2:
	if slot < 0:
		return home._settings_hit.get_global_rect().get_center()
	return home.get_global_transform() * (HomeInput.BUILDINGS[slot] if slot in [0, 4] else HomeInput.PLAQUES[slot])
