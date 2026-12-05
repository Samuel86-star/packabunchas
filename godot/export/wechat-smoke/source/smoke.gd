extends Control

const PortraitLayout := preload("res://shared/portrait_layout.gd")
const Bridge := preload("res://smoke/bridge.gd")
const BootOverlay := preload("res://smoke/boot_overlay.gdshader")
const PATHS := {
	"dock": "res://assets/dock.png",
	"surround": "res://assets/surround.png",
	"arrival_font": "res://assets/arrival.ttf",
	"loading_detail": "res://scenes/loading/loading.tscn",
	"lighting": "res://assets/lobby-lighting.gdshader",
	"home": "res://scenes/home/home.tscn",
}
const MOTION_PATH := "res://scenes/home/home_motion.tscn"
const SETTINGS_PATH := "res://scenes/settings/settings.tscn"
const STARTUP_PROGRESS := 0.72
const MODES := {&"signal": "completed", &"chart": "cancelled", &"bridge": "failed",
	&"packing": "completed", &"convoy": "completed"}
const NOTICE_TITLE := "入口测试"
const NOTICE_PENDING := "正在测试"
const NOTICE_RESULT := {"completed": "入口测试通过", "cancelled": "测试已取消",
	"failed": "测试未完成", "timeout": "测试超时 · 请重试", "unavailable": "接口未开放"}
const NOTICE_UNKNOWN := "未收到测试结果"
var bridge := Bridge.new()
var phase := "loading"
var preferences := {"version": 1, "music": true, "sound": true, "reduced_motion": false}
var _corrupt_save := false
var _resources: Dictionary = {}
var _home_frames := 0
var _home_sample := 0.0
var _suspended := false
var _host_hidden := false
var _native_paused := false
var _native_unfocused := false
var _modal := false
var _reward_pending := false
var _audio_unlocked := false
var _window_info: Dictionary = {}
var _home: Control
var _settings: Control
@onready var _stage: Control = $Stage
@onready var _backdrop: TextureRect = $Stage/Backdrop
var _loading: Control
var _boot_overlay: ColorRect
var _boot_material: ShaderMaterial
var _boot_progress := STARTUP_PROGRESS
@onready var _music: AudioStreamPlayer = $Music


func _enter_tree() -> void:
	bridge.report("smoke_shell_entered")


func _ready() -> void:
	var started := Time.get_ticks_usec()
	bridge.host_event.connect(_host_event)
	bridge.reward_finished.connect(_reward_finished)
	bridge.connect_host()
	_window_info = bridge.window_info()
	bridge.report("scene_window_info", _window_info)
	var saved: Variant = bridge.read_preferences()
	if saved != null:
		var valid: bool = saved is Dictionary and saved.get("version") == 1
		for key in ["music", "sound", "reduced_motion"]:
			valid = valid and saved is Dictionary and saved.get(key) is bool
		if valid:
			preferences = saved
		else:
			_corrupt_save = true
	bridge.report("save_loaded", {"present": saved != null, "protected": _corrupt_save})
	resized.connect(_place)
	var image := Image.new()
	_boot_material = ShaderMaterial.new()
	_boot_material.shader = BootOverlay
	if image.load_jpg_from_buffer(FileAccess.get_file_as_bytes("res://smoke/startup.jpg.bin")) == OK:
		_boot_material.set_shader_parameter(&"plate", ImageTexture.create_from_image(image))
	_boot_overlay = ColorRect.new()
	_boot_overlay.material = _boot_material
	_boot_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_boot_overlay)
	_set_progress(STARTUP_PROGRESS)
	_place()
	bridge.report("smoke_shell_ready", {"durationMs": (Time.get_ticks_usec() - started) / 1000.0})
	_start_loading.call_deferred()


func _start_loading() -> void:
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		bridge.report("loading_frame_drawn")
		# frame_post_draw may fire before callMain returns. A process frame in the
		# next iteration keeps the synchronous loads off the first painted frame.
		await get_tree().process_frame
		await get_tree().process_frame
	_request()


func _request() -> void:
	if phase == "failed" and is_instance_valid(_loading):
		_loading.begin_retry(preferences.reduced_motion)
		_boot_overlay.show()
	phase = "loading"
	_resources.clear()
	var can_draw := DisplayServer.get_name() != "headless"
	for key in PATHS:
		var started := Time.get_ticks_msec()
		var resource := load(PATHS[key])
		if resource == null:
			phase = "failed"
			if is_instance_valid(_loading):
				_loading.show_failure()
				_boot_overlay.hide()
			bridge.report("load_failed", {"resource": key})
			return
		_resources[key] = resource
		bridge.report("smoke_resource_loaded", {"resource": key, "durationMs": Time.get_ticks_msec() - started})
		if key == "lighting" and not is_instance_valid(_loading):
			_attach_loading()
		var progress := lerpf(STARTUP_PROGRESS, 1.0, float(_resources.size()) / PATHS.size())
		if is_instance_valid(_loading):
			_loading.set_progress(progress)
		else:
			_set_progress(progress)
		if can_draw and _resources.size() < PATHS.size():
			await RenderingServer.frame_post_draw
			await get_tree().process_frame
	bridge.report("resources_loaded", {"count": _resources.size()})


func _attach_loading() -> void:
	var started := Time.get_ticks_msec()
	_backdrop.texture = _resources.dock
	var copy := BackBufferCopy.new()
	copy.copy_mode = BackBufferCopy.COPY_MODE_VIEWPORT
	_stage.add_child(copy)
	var lighting := ColorRect.new()
	var material := ShaderMaterial.new()
	material.shader = _resources.lighting
	lighting.material = material
	lighting.position = _backdrop.position
	lighting.size = _backdrop.size
	lighting.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_stage.add_child(lighting)
	_loading = (_resources.loading_detail as PackedScene).instantiate()
	_stage.add_child(_loading)
	_loading.get_node("Overlay/ProgressTrack").hide()
	_loading.retry_requested.connect(_request)
	_loading.arrival_finished.connect(_show_home)
	_loading.begin_wait(preferences.reduced_motion)
	_loading.set_progress(_boot_progress)
	_loading.advance_progress(1.0)
	_loading.suspend(_suspended)
	_boot_material.set_shader_parameter(&"full_plate", false)
	bridge.report("loading_detail_attached", {"durationMs": Time.get_ticks_msec() - started})


func _set_progress(progress: float) -> void:
	_boot_progress = progress
	_boot_material.set_shader_parameter(&"progress", progress)


func _process(delta: float) -> void:
	if phase == "home" and not _suspended and _home_sample < 2.0:
		_home_sample += delta
		_home_frames += 1
		if _home_sample >= 2.0:
			bridge.report("home_fps_sample", {"frames": _home_frames, "seconds": _home_sample, "fps": _home_frames / _home_sample})
	if phase != "loading" or _suspended or not is_instance_valid(_loading):
		return
	_loading.advance_progress(delta)
	_set_progress(_loading.displayed_progress())
	if _resources.size() != PATHS.size():
		return
	if not _loading.progress_complete():
		return
	phase = "arriving"
	var started := Time.get_ticks_msec()
	_home = (_resources.home as PackedScene).instantiate()
	_stage.add_child(_home)
	_home.hide()
	_home.station_requested.connect(_station)
	_home.settings_requested.connect(_open_settings)
	_place()
	_resources.clear()
	bridge.report("home_instances_ready", {"durationMs": Time.get_ticks_msec() - started})
	if preferences.reduced_motion:
		_show_home()
	else:
		_loading.finish_arrival()
		create_tween().tween_property(_boot_overlay, "modulate:a", 0.0, 0.13)


func _show_home() -> void:
	_loading.queue_free()
	_loading = null
	_boot_overlay.queue_free()
	_boot_overlay = null
	_boot_material = null
	phase = "home"
	_home.show()
	_sync_activity()
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	bridge.report("scene_ready", {"scene": "home", "stationCount": _home.ROUTES.size() - _home.HIDDEN_ROUTES.size(), "stationSlots": _home.ROUTES.size(), "viewport": [size.x, size.y]})
	bridge.scene_ready()
	await get_tree().process_frame
	_report_memory("interactive")
	_load_motion.call_deferred()


func _report_memory(stage: String) -> void:
	bridge.report("scene_render_memory", {"stage": stage,
		"textureBytes": Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED),
		"videoBytes": Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)})


func _motion_dependencies(path: String, visited: Dictionary, textures: Array[String]) -> void:
	for dependency in ResourceLoader.get_dependencies(path):
		var parts := dependency.split("::")
		var resource_path := parts[-1]
		if not resource_path.begins_with("res://") or visited.has(resource_path):
			continue
		visited[resource_path] = true
		if resource_path.ends_with(".tscn"):
			_motion_dependencies(resource_path, visited, textures)
		elif resource_path.get_extension() in ["png", "jpg", "jpeg", "webp"]:
			textures.append(resource_path)


func _load_motion() -> void:
	var can_draw := DisplayServer.get_name() != "headless"
	var textures: Array[String] = []
	_motion_dependencies(MOTION_PATH, {}, textures)
	var retained: Array[Resource] = []
	var total_load_us := 0
	var frame_load_us := 0
	for path in textures:
		while _suspended or _modal:
			await get_tree().process_frame
		var started := Time.get_ticks_usec()
		retained.append(load(path))
		var cost := Time.get_ticks_usec() - started
		total_load_us += cost
		frame_load_us += cost
		if can_draw and frame_load_us >= 5000:
			await RenderingServer.frame_post_draw
			await get_tree().process_frame
			frame_load_us = 0
	while _suspended or _modal:
		await get_tree().process_frame
	var started := Time.get_ticks_usec()
	var motion_scene := load(MOTION_PATH) as PackedScene
	total_load_us += Time.get_ticks_usec() - started
	if motion_scene == null:
		bridge.report("optional_resource_failed", {"resource": "home_motion"})
		return
	bridge.report("smoke_resource_loaded", {"resource": "home_motion", "durationMs": total_load_us / 1000.0,
		"prewarmedTextures": textures.size()})
	_home.motion_scene = motion_scene
	_home.prepare_motion(_stage, _backdrop, preferences.reduced_motion, 7142)
	_home.motion.start()
	_sync_activity()
	bridge.report("home_motion_attached")
	if can_draw:
		await RenderingServer.frame_post_draw
	_report_memory("motion_attached")


func _ensure_settings() -> bool:
	if is_instance_valid(_settings):
		return true
	var started := Time.get_ticks_usec()
	var scene := load(SETTINGS_PATH) as PackedScene
	if scene == null:
		bridge.report("optional_resource_failed", {"resource": "settings"})
		return false
	_settings = scene.instantiate()
	add_child(_settings)
	_settings.dismiss_requested.connect(_close_panel)
	_settings.preference_requested.connect(_toggle)
	bridge.report("smoke_resource_loaded", {"resource": "settings", "durationMs": (Time.get_ticks_usec() - started) / 1000.0})
	return true


func _safe(avoid_capsule := true) -> Rect2:
	var safe := Rect2(Vector2.ZERO, size)
	var area: Variant = _window_info.get("safeArea")
	if avoid_capsule:
		area = _window_info.get("adjustedSafeArea", area)
	var width := float(_window_info.get("windowWidth", 0))
	var height := float(_window_info.get("windowHeight", 0))
	if area is Dictionary and width > 0 and height > 0:
		var ratio := size / Vector2(width, height)
		var top_left := Vector2(float(area.get("left", 0)), float(area.get("top", 0)))
		var bottom_right := Vector2(float(area.get("right", width)), float(area.get("bottom", height)))
		var supplied := Rect2(top_left * ratio, (bottom_right - top_left) * ratio).intersection(safe)
		if supplied.has_area():
			safe = supplied
	return safe


func _place() -> void:
	if not is_node_ready():
		return
	var safe := _safe()
	var fit := PortraitLayout.fit(size, safe)
	_stage.scale = fit.get_scale()
	_stage.position = fit.origin
	if is_instance_valid(_boot_overlay):
		var rect := bridge.startup_rect()
		if rect.has_area():
			_boot_overlay.position = rect.position * size
			_boot_overlay.size = rect.size * size
		else:
			_boot_overlay.position = _stage.position + _backdrop.position * _stage.scale
			_boot_overlay.size = _backdrop.size * _stage.scale
	var pixel := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	var window_width := float(_window_info.get("windowWidth", 0))
	var window_height := float(_window_info.get("windowHeight", 0))
	var host_window := window_width > 0.0 and window_height > 0.0
	if is_instance_valid(_home):
		var unit := maxf(pixel, PortraitLayout.DESIGN.x * _stage.scale.x / 390.0)
		var center := Vector2(maxf(_stage.position.x, safe.position.x) + 34 * unit, safe.position.y + 30 * unit)
		var capsule: Variant = _window_info.get("menuButtonRect")
		if host_window and capsule is Dictionary:
			unit = size.x / window_width
			center = Vector2(_safe(false).position.x + 34.0 * unit,
				(float(capsule.top) + float(capsule.bottom)) * 0.5 * size.y / window_height)
		var local_unit := unit / _stage.scale.x
		_home.place_menu((center - _stage.position) / _stage.scale, 34 * local_unit, 44 * local_unit)
		if host_window and capsule is Dictionary:
			# Keep the entire 44 px tap area below the status bar while the art stays on the capsule axis.
			var hit: Control = _home.get_node("SettingsHit")
			hit.position.y = maxf(hit.position.y, (_safe(false).position.y - _stage.position.y) / _stage.scale.y)
	if is_instance_valid(_settings):
		if host_window:
			var unit := size.x / window_width
			# fit() reserves 32 logical px inside this rect. Cap the visible card at 320 px.
			var width := minf(352.0 * unit, safe.size.x - 16.0 * unit)
			var panel_safe := Rect2(Vector2(safe.get_center().x - width * 0.5, safe.position.y), Vector2(width, safe.size.y))
			_settings.fit(panel_safe, unit)
		else:
			_settings.fit(safe, pixel)


func _station(route: StringName) -> void:
	if phase != "home" or _modal or _suspended or _reward_pending:
		return
	if route in _home.HIDDEN_ROUTES:
		return
	_unlock_audio()
	if not _ensure_settings():
		return
	_reward_pending = true
	_modal = true
	_settings.open_notice(NOTICE_TITLE, NOTICE_PENDING)
	_place()
	_sync_activity()
	bridge.report("station_pressed", {"route": str(route), "mode": MODES[route]})
	bridge.request_reward(MODES[route])


func _reward_finished(result: Dictionary) -> void:
	_reward_pending = false
	bridge.report("scene_reward_result", result)
	if _modal:
		_settings.open_notice(NOTICE_TITLE, NOTICE_RESULT.get(str(result.get("status")), NOTICE_UNKNOWN))
		_place()
	_sync_activity()


func _open_settings() -> void:
	if phase != "home" or _modal or _suspended or _reward_pending:
		return
	_unlock_audio()
	if not _ensure_settings():
		return
	_modal = true
	_settings.open_settings(_values(), false)
	_place()
	_sync_activity()
	bridge.report("settings_opened")


func _close_panel() -> void:
	_settings.hide()
	_modal = false
	_sync_activity()
	bridge.report("panel_closed")


func _values() -> Array[bool]:
	return [preferences.music, preferences.sound, preferences.reduced_motion]


func _toggle(key: StringName) -> void:
	preferences[key] = not preferences[key]
	var saved := not _corrupt_save and bridge.write_preferences(preferences)
	_settings.update_values(_values(), not saved)
	if is_instance_valid(_home.motion):
		_home.motion.set_reduced(preferences.reduced_motion)
	_sync_activity()
	bridge.report("preference_changed", {"key": str(key), "enabled": preferences[key], "saved": saved})


func _sync_activity() -> void:
	_suspended = _host_hidden or _native_paused or _native_unfocused
	if is_instance_valid(_home):
		_home.set_interaction(not _suspended and not _modal and not _reward_pending)
		if is_instance_valid(_home.motion):
			_home.motion.suspend(_suspended or _modal)
	var pause_music: bool = _suspended or not preferences.music
	_music.stream_paused = pause_music
	bridge.set_audio_active(_audio_unlocked and not pause_music)
	if is_instance_valid(_loading):
		_loading.suspend(_suspended)


func _unlock_audio() -> void:
	if not _audio_unlocked:
		_audio_unlocked = true
		var uses_host_audio := bridge.set_audio_active(not _suspended and preferences.music)
		if not uses_host_audio:
			_music.stream = load("res://assets/packing-play/star-voyage.mp3")
			if _music.stream is AudioStreamMP3:
				_music.stream.loop = true
				_music.play()
		_sync_activity()
		bridge.report("audio_play_requested", {"playing": _music.playing, "hostAudio": uses_host_audio, "audibility": "unverified"})
		bridge.report("scene_audio_state", bridge.audio_state())


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch and event.pressed or event is InputEventMouseButton and event.pressed:
		_unlock_audio()


func _host_event(event: String, payload: Dictionary) -> void:
	match event:
		"lifecycle_hide", "lifecycle_show":
			_host_hidden = event == "lifecycle_hide"
			_sync_activity()
			bridge.report("scene_lifecycle", {"suspended": _suspended, "musicPaused": _music.stream_paused})
		"window_resize":
			_window_info = bridge.window_info()
			bridge.report("scene_window_info", _window_info)
			_place()
		"touch_start":
			_unlock_audio()
		"audio_state":
			bridge.report("scene_audio_state", payload)


func _notification(what: int) -> void:
	if not is_node_ready():
		return
	match what:
		NOTIFICATION_APPLICATION_PAUSED:
			_native_paused = true
		NOTIFICATION_APPLICATION_RESUMED:
			_native_paused = false
		NOTIFICATION_APPLICATION_FOCUS_OUT:
			_native_unfocused = true
		NOTIFICATION_APPLICATION_FOCUS_IN:
			_native_unfocused = false
		_:
			return
	_sync_activity()
