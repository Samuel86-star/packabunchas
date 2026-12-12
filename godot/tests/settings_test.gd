extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")

const BOOT := preload("res://app/boot.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const Preferences := preload("res://shared/preferences.gd")
var failures: Array[String] = []
var fixture := "/tmp/settings-test-%s.cfg" % OS.get_process_id()
var capture_dir := ""
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")


func _initialize() -> void:
	call_deferred("_run")


func _expect(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _boot(view: Viewport) -> Control:
	var instance := BOOT.instantiate()
	instance.journey_save_path = ""
	instance.set("preferences_path", fixture)
	instance.set("convoy_save_path", "")
	view.add_child(instance)
	var deadline := Time.get_ticks_msec() + 6000
	while instance.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	return instance


static func _tap(view: Viewport, at: Vector2) -> void:
	HomeTest.mouse(view, at, true)
	HomeTest.mouse(view, at, false)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		capture_dir = args[0]
		if DirAccess.make_dir_recursive_absolute(capture_dir) != OK:
			print("FAIL: cannot create ", capture_dir)
			quit(1)
			return
	var view := SubViewport.new()
	view.size = Vector2i(320, 568)
	if not capture_dir.is_empty():
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var boot := await _boot(view)
	var home := boot.get_node_or_null("Stage/Home")
	if home == null or not home.has_node("SettingsHit"):
		_expect(false, "Home and its settings target must be ready")
	else:
		await _shot(view, "home")
		if not capture_dir.is_empty():
			view.size = Vector2i(390, 844)
			await process_frame
			await _shot(view, "home")
			view.size = Vector2i(320, 568)
			await process_frame
		var gear: TextureRect = home.get_node("Settings")
		var hit := home.get_node("SettingsHit") as Button
		var point := hit.get_global_rect().get_center()
		HomeTest.mouse(view, point, true)
		_expect(hit.is_pressed(), "Settings press must hold until release")
		await _shot(view, "home-pressed")
		if not capture_dir.is_empty():
			_expect(gear.modulate.a < 0.95, "The live gear artwork must darken while pressed")
		HomeTest.mouse(view, point, false)
		await process_frame
		var panel := boot.get_node_or_null("SettingsPanel") as Control
		if panel == null or not panel.visible:
			_expect(false, "Gear must open the actual Godot settings scene")
		else:
			await _verify_panel(view, boot, panel)
	_expect(await AudioTest.free_and_wait(view), "The mixer releases the restarted Home music")
	_verify_preference_protection()
	DirAccess.remove_absolute(fixture)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: settings pointer and Back, UI dimensions, modal clock, saved preferences and fresh-load reduction")
	quit(0 if failures.is_empty() else 1)


func _verify_panel(view: SubViewport, boot: Control, panel: Control) -> void:
	var cue: AudioStreamPlayer = boot.get_node("HomeClick")
	var motion = boot.get_node("Stage/HomeMotion")
	_expect(not motion.is_processing(), "Opening settings must freeze the scene clock")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect(not motion.is_processing(), "Returning to foreground must keep modal motion paused")
	for item in [[Vector2i(660, 1428), 501.0], [Vector2i(608, 736), 420.0],
		[Vector2i(320, 568), 288.0], [Vector2i(390, 844), 358.0]]:
		view.size = item[0]
		await process_frame
		var card := panel.get_node("Card") as Control
		var bounds := card.get_global_rect()
		_expect(absf(bounds.size.x - item[1]) < 1.0 and absf(bounds.get_center().x - view.size.x / 2.0) < 0.1,
			"Centered card at %s must be about %.0f px wide, got %.1f" % [view.size, item[1], bounds.size.x])
		for key in ["music", "sound", "reduced_motion", "resume"]:
			var target := card.get_node(NodePath(key)) as Control
			_expect(target.is_visible_in_tree() and target.get_global_rect().size.y >= 44.0,
				"%s must remain visible with at least a 44 px touch target" % key)
		var back := card.get_node("resume") as Button
		var back_bounds := back.get_global_rect()
		var rules_width: float = card.get_node("rules").get_global_rect().size.x
		_expect(not card.get_node("close").is_visible_in_tree()
			and back.accessibility_name == "返回游戏" and is_equal_approx(back_bounds.size.x, rules_width)
			and is_equal_approx(back_bounds.get_center().x, bounds.get_center().x)
			and back_bounds.position.y > card.get_node("reduced_motion").get_global_rect().end.y,
			"Home settings must show a centered bottom Return action sized like the rules button")
		await _shot(view, "settings")
		cue.stop()
		_tap(view, back_bounds.get_center())
		_expect(cue.playing, "Accepted settings return plays a click")
		_expect(not panel.visible and boot.get_node("Stage/Home").is_visible_in_tree() and motion.is_processing(),
			"Return to game must dismiss settings and resume the same Home")
		if view.size == Vector2i(660, 1428):
			_tap(view, boot.get_node("Stage/Home").get_global_transform() * Vector2(606, 952))
			await LobbyTest.wait_for_route(boot)
			var station := boot.get_node("StationRoute") as Control
			_tap(view, station.get_node("Menu").get_global_rect().get_center())
			var map_menu := card.get_global_rect()
			_tap(view, back.get_global_rect().get_center())
			_tap(view, station.level_center(1))
			var convoy := boot.get_node_or_null("ConvoyBoard") as Control
			_expect(convoy != null and convoy.visible and not panel.visible, "C01 opens the fifth station board")
			_tap(view, convoy.target("Trial").get_global_rect().get_center())
			convoy.advance_trial(100.0)
			_tap(view, convoy.target("Settings").get_global_rect().get_center())
			_expect(panel.visible and card.get_global_rect().is_equal_approx(map_menu)
				and card.get_node("restart").is_visible_in_tree(), "Convoy failure menu uses the map menu dimensions and keeps the replay action")
			_tap(view, back.get_global_rect().end - Vector2(3, 3))
			_expect(not panel.visible and convoy.phase == "failure" and convoy._active,
				"The enlarged Return target restores the stopped trial on an edge tap")
			_tap(view, convoy.target("Settings").get_global_rect().get_center())
			var trial_button: Vector2 = convoy.target("Trial").get_global_rect().get_center()
			_expect(not card.get_global_rect().has_point(trial_button), "The trial action lies behind the dimmer")
			_tap(view, trial_button)
			_expect(not panel.visible and convoy.phase == "failure" and convoy._active,
				"Dismissing over the trial action preserves the failed run")
			HomeTest.back(view)
			HomeTest.back(view)
			await LobbyTest.wait_for_route(boot)
			panel.open_notice("第 1 关", "盘面正在准备")
			panel.fit(Rect2(Vector2.ZERO, Vector2(view.size)), 1.0)
			_expect(panel.visible and absf(card.get_global_rect().size.x - 420.0) < 0.1,
				"Station notices must keep their compact width")
			panel.hide()
		_tap(view, boot.get_node("Stage/Home/SettingsHit").get_global_rect().get_center())
		_expect(panel.visible and absf(card.get_global_rect().size.x - bounds.size.x) < 0.1,
			"Opening settings again at the same size must restore its original width")
	var routed: Array[StringName] = []
	boot.get_node("Stage/Home").connect("station_requested", func(route: StringName): routed.append(route))
	_tap(view, boot.get_node("Stage/Home").get_global_transform() * Vector2(589, 1098))
	_expect(not panel.visible and routed.is_empty(), "Outside click should close the modal and stay in Home")
	await process_frame
	_expect(motion.is_processing(), "Closing settings should resume the time already elapsed")
	_tap(view, boot.get_node("Stage/Home/SettingsHit").get_global_rect().get_center())
	var sound := panel.get_node("Card/sound") as Button
	_tap(view, sound.get_global_rect().get_center())
	_expect(not cue.playing, "SFX off immediately stops the current click")
	_tap(view, sound.get_global_rect().get_center())
	_expect(cue.playing and not AudioServer.is_bus_mute(AudioServer.get_bus_index("SFX")), "SFX on confirms after unmuting")
	for key in ["music", "sound", "reduced_motion"]:
		cue.stop()
		_tap(view, panel.get_node(NodePath("Card/" + key)).get_global_rect().get_center())
		_expect(cue.playing == (key == "music"), "Preference feedback follows the new SFX state for " + key)
	await _shot(view, "settings-reduced")
	var values := ConfigFile.new()
	_expect(values.load(fixture) == OK, "The settings clicks should save the isolated local file")
	_expect(values.get_value("preferences", "music", true) == false and values.get_value("preferences", "sound", true) == false
		and values.get_value("preferences", "reduced_motion", false) == true, "Three whole-row taps must toggle and persist their own values")
	_expect(AudioServer.is_bus_mute(AudioServer.get_bus_index("Music")) and AudioServer.is_bus_mute(AudioServer.get_bus_index("SFX")), "Audio switches must apply to separate engine buses")
	HomeTest.back(view)
	_expect(not panel.visible and not boot._home.motion.is_processing(), "Back should close without restarting reduced motion")
	boot.queue_free()
	await process_frame
	var restarted := await _boot(view)
	_expect(restarted.phase_name() == "home" and not restarted.get_node("Stage/HomeMotion").is_processing(),
		"Saved reduction must apply before the loading dissolve starts")
	await _shot(view, "home-reduced")


func _write_raw(path: String, content: String) -> void:
	var raw := FileAccess.open(path, FileAccess.WRITE)
	_expect(raw != null, "Isolated preference fixture must open for writing")
	if raw != null:
		raw.store_string(content)
		raw.close()


func _verify_preference_protection() -> void:
	DirAccess.remove_absolute(fixture)
	var fresh := Preferences.new(fixture)
	_expect(fresh.enabled(&"sound") and fresh.enabled(&"music") and not fresh.enabled(&"reduced_motion")
		and fresh.toggle(&"reduced_motion") and Preferences.new(fixture).enabled(&"reduced_motion"),
		"Fresh preferences default cleanly and persist across reopen")

	var legacy_text := "[preferences]\nsound=false\n"
	_write_raw(fixture, legacy_text)
	var legacy := Preferences.new(fixture)
	_expect(not legacy.enabled(&"sound") and not legacy.enabled(&"music")
		and legacy.toggle(&"reduced_motion") and not Preferences.new(fixture).enabled(&"music"),
		"Legacy music follows sound=false and stays false after saving another key")

	_write_raw(fixture, legacy_text + "music=true\n")
	var explicit := Preferences.new(fixture)
	_expect(not explicit.enabled(&"sound") and explicit.enabled(&"music"),
		"Explicit music=true overrides legacy sound=false fallback")

	for sample in [legacy_text + 'reduced_motion="unsupported"\n', "[preferences\nsound=garbage\n"]:
		_write_raw(fixture, sample)
		var before := FileAccess.get_file_as_bytes(fixture)
		var protected := Preferences.new(fixture)
		var first := protected.toggle(&"reduced_motion")
		var visible := protected.enabled(&"reduced_motion")
		var second := protected.toggle(&"reduced_motion")
		_expect(not first and not second and visible and not protected.enabled(&"reduced_motion"),
			"Damaged preferences apply session toggles while reporting save failure")
		_expect(before == FileAccess.get_file_as_bytes(fixture),
			"Damaged preferences bytes must remain untouched across repeated toggles")

	var with_extra := legacy_text + '\n[extra]\nowner="player"\n'
	_write_raw(fixture, with_extra)
	var original_bytes := FileAccess.get_file_as_bytes(fixture)
	var retry_pref := Preferences.new(fixture)
	DirAccess.remove_absolute(fixture)
	_expect(DirAccess.make_dir_absolute(fixture) == OK, "Simulate replacement failure with an obstructing directory")
	var blocked_save := retry_pref.toggle(&"reduced_motion")
	_expect(not blocked_save and retry_pref.enabled(&"reduced_motion")
		and not FileAccess.file_exists(fixture + ".tmp"),
		"Failed replace keeps session value, returns false and cleans up the temporary file")
	DirAccess.remove_absolute(fixture)
	_write_raw(fixture, with_extra)
	_expect(FileAccess.get_file_as_bytes(fixture) == original_bytes, "Restore original file before retry")
	var saved := retry_pref.toggle(&"sound")
	var reloaded := Preferences.new(fixture)
	var extra_check := ConfigFile.new()
	_expect(saved and reloaded.enabled(&"sound") and reloaded.enabled(&"reduced_motion")
		and not reloaded.enabled(&"music") and extra_check.load(fixture) == OK
		and extra_check.get_value("extra", "owner", "") == "player",
		"Retry after failure persists current session choices and preserves unrelated sections")


func _shot(view: SubViewport, state: String) -> void:
	if capture_dir.is_empty():
		return
	await RenderingServer.frame_post_draw
	var image := view.get_texture().get_image()
	_expect(image.get_size() == view.size, "The evidence should use the exact viewport dimensions")
	_expect(image.save_png(capture_dir.path_join("%s-%d.png" % [state, view.size.x])) == OK,
		"The evidence PNG must be written")
