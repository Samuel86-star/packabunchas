extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const HOME := "res://scenes/home/home.tscn"
const JourneyTest := preload("res://tests/home_journey_boot_test.gd")
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")
const LAMP := Vector2(450.19, 622.37)
const HOME_PLAQUES := {&"packing": Vector2(245, 850), &"chart": Vector2(556, 345),
	&"bridge": Vector2(351, 570), &"convoy": Vector2(606, 952), &"signal": Vector2(201, 348)}

class CaptureBoot extends "res://app/boot.gd":
	var show_home_result := false

	func _process(delta: float) -> void:
		# The request still runs normally. Let the viewer see the real UI while
		# the capture alone delays delivery of the Home result.
		var waiting: String = _in_flight.get("home", "") if not show_home_result else ""
		if not waiting.is_empty():
			_in_flight.erase("home")
		super._process(delta)
		if not waiting.is_empty():
			_in_flight["home"] = waiting

var _destination: String
var _expected: Vector2i
var _boot: Control
var _viewport: SubViewport
var _deadline: int
var _frame := 0
var _startup_shots := {}
var _bridge_pixels := PackedByteArray()
var _lamp_samples := 0
var _arrival_frames := 0
var _capture_failed := false


func _initialize() -> void:
	call_deferred("_capture")


func _wait_for(condition: Callable) -> bool:
	_deadline = Time.get_ticks_msec() + 12000
	while not condition.call():
		if Time.get_ticks_msec() > _deadline:
			push_error("Timed out in startup phase " + _boot.phase_name())
			quit(1)
			return false
		await process_frame
	return true


func _viewport_image() -> Image:
	return _viewport.get_texture().get_image()


func _record_frame() -> void:
	var image := _viewport_image()
	if image.get_size() != _expected or image.save_png(_destination.path_join("frames/%05d.png" % _frame)) != OK:
		RenderingServer.frame_post_draw.disconnect(_record_frame)
		push_error("Could not save Godot viewport at " + str(_expected))
		quit(1)
		return
	_frame += 1


func _shot(label: String) -> void:
	await RenderingServer.frame_post_draw
	if _viewport_image().save_png(_destination.path_join(label + ".png")) != OK:
		push_error("Could not save state " + label)
		quit(1)


func _press_retry() -> void:
	var button: Button = _boot.get_node("Stage/Loading/Overlay/Retry")
	var point := button.get_global_rect().get_center()
	for pressed in [true, false]:
		_pointer_button(point, pressed)


func _pointer_button(point: Vector2, pressed: bool) -> void:
	var event := InputEventMouseButton.new()
	event.position = point
	event.button_index = MOUSE_BUTTON_LEFT
	event.pressed = pressed
	_viewport.push_input(event, true)


func _capture() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 4:
		push_error("Expected mode, output folder, width, height")
		quit(1)
		return
	var retry := args[0] == "retry"
	_destination = args[1]
	_expected = Vector2i(int(args[2]), int(args[3]))
	DirAccess.make_dir_recursive_absolute(_destination.path_join("frames"))
	# The desktop window manager can clamp tall windows. Render the reviewed
	# mobile viewport at the exact size on the same Godot graphics backend.
	_viewport = SubViewport.new()
	_viewport.size = _expected
	_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(_viewport)
	var preview := TextureRect.new()
	preview.texture = _viewport.get_texture()
	preview.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	preview.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	root.add_child(preview)
	preview.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if args[0] == "round1":
		await _capture_round_one()
		return
	if args[0] == "round2-retry":
		await _capture_retry_feedback()
		return
	_boot = BOOT.instantiate()
	_boot.set_script(CaptureBoot)
	JourneyTest.use_fixture(_boot, "/tmp/packabunchas-boot-capture-%d" % OS.get_process_id())
	if retry:
		_boot.resource_paths["home"] = "res://tests/unavailable_home.tscn"
	_viewport.add_child(_boot)
	await process_frame
	RenderingServer.frame_post_draw.connect(_record_frame)
	var backdrop: TextureRect = _boot.get_node("Stage/Backdrop")
	if retry:
		if not await _wait_for(func(): return _boot.phase_name() == "failed" and backdrop.texture != null):
			return
		await _shot("failed")
		await create_timer(0.65).timeout
		_boot.resource_paths["home"] = HOME
		_press_retry()
		if _boot.phase_name() != "retrying":
			push_error("The real retry button did not accept the click")
			quit(1)
			return
		await _shot("retrying")
		await create_timer(0.56).timeout
	else:
		if not await _wait_for(func(): return _boot.phase_name() == "loading" and backdrop.texture != null):
			return
		await _shot("loading")
		await create_timer(1.65).timeout
	_boot.show_home_result = true
	if not await _wait_for(func(): return _boot.phase_name() == "arriving"):
		return
	await _shot("arriving")
	if not await _wait_for(func(): return _boot.phase_name() == "home"):
		return
	await _shot("home")
	await create_timer(0.75).timeout
	RenderingServer.frame_post_draw.disconnect(_record_frame)
	print("CAPTURE ", _expected, " ", args[0], " passed")
	_boot.queue_free()
	await process_frame
	quit()


func _capture_retry_feedback() -> void:
	for reduced in [false, true]:
		_boot = BOOT.instantiate()
		_boot.set_script(CaptureBoot)
		var fixture := "/tmp/packabunchas-retry-capture-%d-%d-%s" % [OS.get_process_id(), _expected.x, str(reduced)]
		JourneyTest.use_fixture(_boot, fixture)
		_boot.reduced_motion = reduced
		# A loaded non-scene produces the same real resource failure without
		# requesting a deliberately nonexistent file from the host.
		_boot.resource_paths["home"] = "res://assets/retry.png"
		_boot.show_home_result = true
		_viewport.add_child(_boot)
		if not await _wait_for(func(): return _boot.phase_name() == "failed" and _boot.get_node("Stage/Backdrop").texture != null):
			return
		var prefix := "retry-reduced-" if reduced else "retry-"
		await _shot(prefix + "normal")
		var button := _boot.get_node("Stage/Loading/Overlay/Retry") as Button
		var bounds := button.get_global_rect()
		var point := bounds.get_center()
		_pointer_button(point, true)
		# Hold across an actual rendered frame, before any release/retry signal.
		await _shot(prefix + "pressed")
		if button.get_draw_mode() != BaseButton.DRAW_PRESSED or _boot.phase_name() != "failed" or button.get_global_rect() != bounds:
			_capture_error("Retry held frame did not retain failed state and fixed hitbox")
			return
		_boot.resource_paths["home"] = HOME
		_boot.show_home_result = false
		_pointer_button(point, false)
		if not button.disabled or _boot.phase_name() != "retrying":
			_capture_error("Releasing retry did not synchronously disable and request")
			return
		await _shot(prefix + "retrying")
		_boot.queue_free()
		await process_frame
	print("ROUND 2 RETRY CAPTURE ", _expected, ": normal, physically held, and released/disabled in ordinary and reduced motion")
	quit(0)


func _capture_round_one() -> void:
	_boot = BOOT.instantiate()
	var fixture := "/tmp/packabunchas-round1-capture-%d-%d" % [OS.get_process_id(), _expected.x]
	JourneyTest.use_fixture(_boot, fixture)
	_boot.meteor_seed = 7142
	DirAccess.make_dir_recursive_absolute(_destination.path_join("arrival-frames"))
	RenderingServer.frame_post_draw.connect(_record_round_one_start)
	_viewport.add_child(_boot)
	if not await _wait_for(func(): return _startup_shots.has("home-f0")):
		return
	RenderingServer.frame_post_draw.disconnect(_record_round_one_start)
	if _capture_failed or not _startup_shots.has_all(["loading-dwell", "loading-progress", "loading-needle",
			"arrive-content", "arrive-mid", "home-f0"]) or _arrival_frames < 12:
		_capture_error("Incomplete natural startup and arrival coverage")
		return
	var stage := _boot.get_node("Stage") as Control
	var home := stage.get_node("Home") as Control
	if not await _wait_for(func(): return home.packing_recommended):
		return
	home.motion.suspend(true)
	await _shot("home-recommend")

	for station in JourneyTest.STATIONS:
		if station in home.HIDDEN_ROUTES:
			continue
		_tap(home.get_global_transform() * HOME_PLAQUES[station])
		var shade := _boot.get_node("RouteTransition/Shade") as ColorRect
		if station == &"packing" and not await _shot_transition(shade, "home-to-packing-mid"):
			return
		await LobbyTest.wait_for_route(_boot)
		var route := _boot.get_node_or_null("PackingRoute" if station == &"packing" else "StationRoute") as Control
		if route == null or not route.visible:
			_capture_error("Could not open " + String(station))
			return
		_tap(route.level_center(1))
		var board := String(JourneyTest.BOARDS[station])
		if not await _wait_for(func(): return _boot.has_node(board) and _boot.get_node(board).visible):
			return
		if not JourneyTest.make_valid_edit(_boot, station):
			_capture_error("Could not make a legal edit in " + String(station))
			return
		_boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not route.visible:
			_capture_error("Board did not return to its own route")
			return
		_boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if station == &"packing" and not await _shot_transition(shade, "packing-to-home-mid"):
			return
		await LobbyTest.wait_for_route(_boot)
		if not stage.visible or not home.station_tag_text(station).is_empty():
			_capture_error("Home fabricated continuation for an ordinary edit in " + String(station))
			return
		home.motion.suspend(true)
		# Use the original F0 environment for the same-size tag comparison.
		home.motion.seek(0.0)
		await _shot("home-after-edit-" + String(station))
	print("ROUND 1 CAPTURE ", _expected, ": ", _arrival_frames, " arrival frames, ", _lamp_samples,
		" bit-identical 9x9 bridge-light samples, four unfinished boards without false progress, both route fades")
	_boot.queue_free()
	await process_frame
	quit(0)


func _record_round_one_start() -> void:
	var state: String = _boot.phase_name()
	var stage := _boot.get_node("Stage") as Control
	if stage.get_node("Backdrop").texture == null or _startup_shots.has("home-f0"):
		return
	var frame := _viewport_image()
	var lamp := Vector2i((stage.get_global_transform() * LAMP).round())
	var patch := frame.get_region(Rect2i(lamp - Vector2i(4, 4), Vector2i(9, 9))).get_data()
	if _bridge_pixels.is_empty():
		_bridge_pixels = patch
	elif patch != _bridge_pixels:
		_capture_error("Right bridge light changed during startup phase " + state)
		return
	_lamp_samples += 1
	match state:
		"loading":
			var elapsed: float = _boot.get("_cold_elapsed")
			for cue in [["loading-dwell", 0.10], ["loading-progress", 0.34], ["loading-needle", 0.63]]:
				if elapsed >= cue[1] and not _startup_shots.has(cue[0]):
					_save_startup_frame(frame, cue[0])
		"arriving":
			var motion := stage.get_node("Loading/Motion") as AnimationPlayer
			var at := motion.current_animation_position
			if frame.save_png(_destination.path_join("arrival-frames/%03d.png" % _arrival_frames)) != OK:
				_capture_error("Could not save arrival frame")
				return
			_arrival_frames += 1
			if at >= 0.10 and not _startup_shots.has("arrive-content"):
				_save_startup_frame(frame, "arrive-content")
			if at >= 0.22 and not _startup_shots.has("arrive-mid"):
				_save_startup_frame(frame, "arrive-mid")
		"home":
			_save_startup_frame(frame, "home-f0")


func _save_startup_frame(frame: Image, label: String) -> void:
	if frame.get_size() != _expected or frame.save_png(_destination.path_join(label + ".png")) != OK:
		_capture_error("Could not save " + label)
		return
	_startup_shots[label] = true


func _shot_transition(shade: ColorRect, label: String) -> bool:
	if not await _wait_for(func(): return shade.visible and shade.color.a >= 0.55):
		return false
	await _shot(label)
	return true


func _capture_error(message: String) -> void:
	_capture_failed = true
	push_error(message + " at " + str(_expected))
	quit(1)


func _tap(point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.position = point
		event.button_index = MOUSE_BUTTON_LEFT
		event.pressed = pressed
		_viewport.push_input(event, true)
