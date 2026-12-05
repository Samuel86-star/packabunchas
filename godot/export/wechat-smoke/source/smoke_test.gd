extends SceneTree

const SCENE := preload("res://smoke/smoke.tscn")
var failures: Array[String] = []
var captures := ""
var fixture := "/tmp/wechat-smoke-test-%d.json" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		captures = args[0]
		DirAccess.make_dir_recursive_absolute(captures)
	for extent: Vector2i in [Vector2i(320, 568), Vector2i(430, 932)]:
		var view := SubViewport.new()
		view.size = extent
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var scene := SCENE.instantiate()
		scene.bridge.save_path = fixture
		view.add_child(scene)
		var deadline := Time.get_ticks_msec() + 10000
		while scene.phase != "home" and Time.get_ticks_msec() < deadline:
			await process_frame
		_check(scene.phase == "home", "Loading must reach Home")
		if scene.phase != "home":
			break
		var home: Control = scene.get_node("Stage/Home")
		var tall: bool = extent.x == 430
		var safe_top := 59 if tall else 20
		var capsule_top := 60 if tall else 24
		var capsule_bottom := capsule_top + 32
		var safe_bottom := extent.y - (34 if tall else 0)
		scene._window_info = {
			"windowWidth": extent.x, "windowHeight": extent.y, "pixelRatio": 3,
			"safeArea": {"left": 0, "top": safe_top, "right": extent.x, "bottom": safe_bottom},
			"adjustedSafeArea": {"left": 0, "top": capsule_bottom + 8, "right": extent.x, "bottom": safe_bottom},
			"menuButtonRect": {"top": capsule_top, "bottom": capsule_bottom},
		}
		scene._place()
		var gear: Control = home.get_node("Settings")
		var gear_hit: Control = home.get_node("SettingsHit")
		_check(is_equal_approx(gear.get_global_rect().get_center().y, (capsule_top + capsule_bottom) * 0.5),
			"Visible gear must share the capsule centerline")
		_check(gear_hit.get_global_rect().position.y >= safe_top - 0.01
			and is_equal_approx(gear_hit.get_global_rect().size.y, 44), "Gear keeps a 44 px tap target inside the safe area")
		_check(home.get_script().resource_path == "res://scenes/home/home.gd", "Must use actual current Home")
		_check(home._station_hits.size() == 5, "Five station slots retain their original indices")
		_check(home._station_hits.filter(func(hit: Button): return hit.is_visible_in_tree()).size() == 4,
			"Exactly four public station targets are visible")
		_check(home.motion_scene == null and not is_instance_valid(scene._settings),
			"First interactive frame must precede motion and settings")
		_check(scene.MODES[&"packing"] == "completed", "Packing must acknowledge the entry instead of timing out")
		await _shot(view, "home")
		for index in range(5):
			if home.ROUTES[index] == &"bridge":
				_check(not home._station_hits[index].is_visible_in_tree(), "Bridge keeps its hidden original slot")
				for point in [Vector2(351, 570), Vector2(320, 634)]:
					_tap(view, home.get_global_transform() * point)
					_check(not scene._modal and not scene._reward_pending and scene.phase == "home",
						"Stone bridge and former plaque taps open no diagnostic notice")
				scene._station(&"bridge")
				_check(not scene._modal and not scene._reward_pending, "A stale hidden station request opens no notice")
				continue
			_tap(view, home._station_hits[index].get_global_rect().get_center())
			_check(scene._modal and scene.phase == "home", "Station opens only diagnostic notice")
			if index == 3:
				scene._reward_finished({"status": "completed"})
				_check(scene._settings._notice_body == scene.NOTICE_RESULT.completed, "Packing shows the success acknowledgement")
				_check_card(scene, extent.x)
				await _shot(view, "notice")
			scene._close_panel()
		var body := scene._settings.body_font as FontVariation
		var supported := body.base_font.get_supported_chars()
		for fallback in body.fallbacks:
			supported += fallback.get_supported_chars()
		var notice_copy: Array = scene.NOTICE_RESULT.values()
		notice_copy.append_array([scene.NOTICE_TITLE, scene.NOTICE_PENDING, scene.NOTICE_UNKNOWN])
		for message in notice_copy:
			for letter in message:
				_check(supported.contains(letter), "Notice must use a bundled glyph: %s" % letter)
		_tap(view, home.get_node("SettingsHit").get_global_rect().get_center())
		_check(scene._settings.visible and (home.motion == null or not home.motion.is_processing()),
			"Original settings opens and freezes active motion")
		_check_card(scene, extent.x)
		await _shot(view, "settings")
		var before: bool = scene.preferences.music
		_tap(view, scene._settings.get_node("Card/music").get_global_rect().get_center())
		_check(scene.preferences.music != before, "Music switch changes preference")
		var saved: Variant = scene.bridge.read_preferences()
		_check(saved is Dictionary and saved.music == scene.preferences.music, "Music switch persists through isolated storage")
		_tap(view, scene._settings.get_node("Card/music").get_global_rect().get_center())
		_tap(view, scene._settings.get_node("Card/resume").get_global_rect().get_center())
		_check(not scene._modal and not scene._settings.visible, "Bottom return restores same Home")
		while home.motion == null and Time.get_ticks_msec() < deadline:
			await process_frame
		_check(home.motion != null, "Motion must attach after the first interactive frame")
		if home.motion == null:
			break
		scene._host_event("lifecycle_hide", {})
		_check(scene._music.stream_paused and not home.motion.is_processing(), "Hide freezes audio and motion")
		scene.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		_check(scene._music.stream_paused, "Native focus must not resume a hidden host")
		scene._host_event("lifecycle_show", {})
		_check(scene._music.stream_paused == not scene.preferences.music, "Show respects music preference")
		scene._music.stop()
		# Let the audio driver process stop before freeing the player and its stream.
		await create_timer(0.15).timeout
		scene._music.stream = null
		view.queue_free()
		await process_frame
	var callback_bridge := preload("res://smoke/bridge.gd").new()
	callback_bridge.save_path = fixture
	var received: Array[Dictionary] = []
	callback_bridge.reward_finished.connect(func(result: Dictionary): received.append(result))
	for status in ["completed", "cancelled", "failed", "timeout"]:
		var raw := JSON.stringify({"requestId": status, "status": status, "rewardGranted": status == "completed"})
		callback_bridge._on_reward([raw])
		callback_bridge._on_reward([raw])
	_check(received.size() == 4, "Each host terminal result is consumed only once")
	var corrupt := FileAccess.open(fixture, FileAccess.WRITE)
	corrupt.store_string("broken JSON")
	corrupt.close()
	_check(callback_bridge.read_preferences() is Dictionary, "Malformed JSON is distinct from missing storage")
	DirAccess.remove_absolute(fixture)
	for failure in failures:
		print("FAIL: ", failure)
	print("PASS: isolated Loading, real Home five slots/four targets, inert stone bridge, original Settings, preferences and lifecycle" if failures.is_empty() else "FAIL: smoke checks")
	quit(0 if failures.is_empty() else 1)


func _check_card(scene: Control, width: int) -> void:
	var card: Control = scene._settings.get_node("Card")
	var rect := card.get_global_rect()
	_check(is_equal_approx(rect.size.x, minf(320.0, width - 48.0)), "Card fits 24 px side margins and 320 px maximum")
	_check(is_equal_approx(rect.get_center().x, width * 0.5), "Card stays horizontally centered")


func _tap(view: Viewport, point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _shot(view: SubViewport, label: String) -> void:
	if captures.is_empty():
		return
	await RenderingServer.frame_post_draw
	var result := view.get_texture().get_image().save_png(captures.path_join("%s-%d.png" % [label, view.size.x]))
	_check(result == OK, "Capture must save")
