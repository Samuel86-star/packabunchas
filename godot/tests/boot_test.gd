extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")

const BOOT := "res://app/boot.tscn"
const HOME := "res://scenes/home/home.tscn"
const LOADING := "res://scenes/loading/loading.tscn"
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")


class TravelCover:
	extends Control
	signal cancel_accepted
	var cancelled := false
	var transitioning := false

	func begin(_copy: String, _reduced: bool, _cancellable := true) -> void:
		cancelled = false
		transitioning = true
		modulate.a = 1.0
		show()

	func mark_target_loading() -> void:
		pass

	func request_cancel() -> void:
		if transitioning and not cancelled:
			cancelled = true
			cancel_accepted.emit()

	func finish(reduced: bool) -> void:
		if not reduced:
			await create_tween().tween_property(self, "modulate:a", 0.0, 0.22).finished
		hide()
		transitioning = false


class SampleBoard:
	extends Control
	var moving := true
	func wechat_has_motion() -> bool:
		return moving


var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _until(condition: Callable, seconds: float = 4.0) -> bool:
	var deadline := Time.get_ticks_msec() + int(seconds * 1000)
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _isolate_saves(boot: Control, preferences: String) -> void:
	boot.preferences_path = preferences
	boot.journey_save_path = ""
	boot.packing_save_path = ""
	boot.signal_save_path = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""
	boot.chart_save_dir = ""


func _run() -> void:
	if not ResourceLoader.exists(BOOT):
		print("FAIL: the approved cold start has no runnable Godot scene")
		quit(1)
		return
	await _check_loading_presentation()
	_check_tablet_framing()
	await _check_retry_press()
	if not failures.is_empty():
		for failure in failures:
			print("FAIL: ", failure)
		quit(1)
		return
	var scene := load(BOOT) as PackedScene
	var preferences := "/tmp/boot-test-%s.cfg" % OS.get_process_id()
	var boot = scene.instantiate()
	_isolate_saves(boot, preferences)
	boot.resource_paths["home"] = "res://assets/retry.png"
	root.add_child(boot)
	_check(await _until(func(): return boot.phase_name() == "failed"), "missing Home must enable retry")
	_check(await _until(func(): return boot.get_node("Stage/Backdrop").texture != null), "the successful dock load must be retained")
	var backdrop: TextureRect = boot.get_node("Stage/Backdrop")
	var first_texture := backdrop.texture
	var stage: Control = boot.get_node("Stage")
	var first_transform := stage.get_global_transform()
	var retry: Button = boot.get_node("Stage/Loading/Overlay/Retry")
	_check(retry.visible and not retry.disabled, "failed attempt must expose the enabled retry button")
	var requests: Array[String] = []
	boot.resource_requested.connect(func(key: String): requests.append(key))
	boot.resource_paths["home"] = HOME
	boot.set_process(false)
	var cue: AudioStreamPlayer = boot.get_node("HomeClick")
	retry.pressed.emit()
	_check(cue.playing, "An enabled retry plays the shared click")
	cue.stop()
	_check(retry.disabled, "retry must disable its button synchronously")
	retry.pressed.emit()
	_check(not cue.playing, "A disabled duplicate retry stays silent")
	_check(await _until(func(): return _requests_finished(boot)), "retry resources must finish")
	boot._process(0.001)
	_check(boot.phase_name() == "arriving", "retry must arrive on readiness without adding the 0.70s brand dwell")
	boot.set_process(true)
	_check(boot.has_node("Stage/Home") and not boot.get_node("Stage/Home").is_visible_in_tree(), "Home UI is withheld during the dissolve")
	var loading = boot.get_node("Stage/Loading")
	var motion: AnimationPlayer = loading.get_node("Motion")
	for sample in [0.06, 0.22]:
		motion.seek(sample, true)
		boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		var frozen := _arrival_properties(loading)
		await create_timer(0.08).timeout
		_check(boot.phase_name() == "arriving" and _arrival_properties(loading) == frozen, "backgrounding must freeze both arrival segments at %.2f" % sample)
		boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_check(await _until(func(): return boot.phase_name() == "home"), "arrival must finish at Home")
	_check(boot.get_node("Stage/Home/Settings").size.x > 10.0, "the real Home scene must position its settings artwork")
	_check(requests == ["home"], "retry must only request the missing resource once")
	_check(boot._settings_script == null and is_instance_valid(boot._settings),
		"The loaded panel no longer needs a separate script reference after retry")
	_check(backdrop.texture == first_texture and stage.get_global_transform() == first_transform, "window and Home must keep one shared camera and background")
	boot.queue_free()
	await process_frame

	var normal = scene.instantiate()
	_isolate_saves(normal, preferences)
	root.add_child(normal)
	await process_frame
	normal.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	var cold_loading = normal.get_node("Stage/Loading")
	var cold_progress: float = cold_loading.displayed_progress()
	var cold_needle: float = cold_loading.get_node("Overlay/Compass/Needle").rotation_degrees
	await create_timer(0.16).timeout
	_check(normal.phase_name() == "loading" and cold_loading.displayed_progress() == cold_progress, "loss of focus must freeze cold dwell and displayed progress")
	_check(cold_loading.get_node("Overlay/Compass/Needle").rotation_degrees == cold_needle, "loss of focus must freeze the waiting compass")
	normal.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await create_timer(0.18).timeout
	_check(normal.phase_name() == "loading", "normal cold start must retain its 0.70s foreground dwell")
	_check(await _until(func(): return normal.phase_name() == "arriving"), "normal cold start must reach arrival")
	_check(cold_loading.progress_complete(), "normal arrival must wait for displayed progress to finish")
	_check(is_equal_approx(cold_loading.get_node("Overlay/Compass/Needle").rotation_degrees, 29.48), "compass must settle before the earliest normal arrival")
	_check(await _until(func(): return normal.phase_name() == "home"), "normal arrival must finish at Home")
	normal.queue_free()
	await process_frame

	var reduced = scene.instantiate()
	_isolate_saves(reduced, preferences)
	reduced.reduced_motion = true
	var phases: Array[String] = []
	reduced.phase_changed.connect(func(next: String): phases.append(next))
	root.add_child(reduced)
	await process_frame
	if reduced.phase_name() != "home":
		reduced.set_process(false)
		_check(await _until(func(): return _requests_finished(reduced)), "reduced motion resources must finish")
		reduced._process(0.001)
	_check(reduced.phase_name() == "home", "reduced motion must arrive on readiness without brand dwell or smoothing")
	_check(not phases.has("arriving"), "reduced motion must skip the dissolve")
	_check(not reduced.has_node("Stage/Loading"), "a finished arrival must release the startup layer")
	reduced.queue_free()
	await process_frame
	await _check_wechat_route_preparation(scene)
	await _check_wechat_mount_cancellation()
	await _check_wechat_signal_preparation(scene)
	await _check_wechat_bridge_convoy_preparation(scene)
	await _check_station_sampling()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: capped smooth progress, foreground cold dwell, layered arrival freeze, real retry, shared view, and reduced motion")
	quit(0 if failures.is_empty() else 1)


func _check_station_sampling() -> void:
	var boot_script := load("res://app/boot.gd") as GDScript
	var sampler_class: Variant = boot_script.get("WechatStationSample")
	_check(sampler_class != null, "Station sampling owns an end-of-process still-state sampler")
	if sampler_class == null:
		return
	var board := SampleBoard.new()
	root.add_child(board)
	var now := [0]
	var sample = sampler_class.new(board, "convoy")
	sample.clock = func(): return now[0]
	root.add_child(sample)
	sample._process(0.0)
	now[0] = 16
	sample._process(0.016)
	board.moving = false
	now[0] = 32
	sample._process(0.016)
	_check(sample.done and sample.last_report.get("sleeping", false), "Still state reports immediately without waiting for a 0Hz frame")
	_check(is_equal_approx(sample.last_report.get("activeFps", 0.0), 62.5), "Station FPS uses active intervals, not wall-clock sleep")
	_check(sample.last_report.get("activeIntervals", 0) == 1 and sample.last_report.get("mode", "") == "still",
		"Station report separates active frames from still mode")
	board.queue_free()
	sample.queue_free()
	await process_frame


func _check_wechat_route_preparation(scene: PackedScene) -> void:
	var preferences := "/tmp/boot-wechat-test-%s.cfg" % OS.get_process_id()
	var travel = scene.instantiate()
	_isolate_saves(travel, preferences)
	root.add_child(travel)
	if not await _until(func(): return travel.phase_name() == "home"):
		_check(false, "WeChat travel fixture must reach Home")
		travel.queue_free()
		await process_frame
		return
	var transition := TravelCover.new()
	travel.add_child(transition)
	transition.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	travel._wechat_transition = transition
	travel._paused = true
	travel._wechat_open_station(&"chart")
	_check(await _until(func(): return travel._wechat_is_travelling()), "Station travel starts")
	await process_frame
	_check(not travel._stage.is_visible_in_tree(), "Covered station travel hides the lobby before mounting and loading")
	transition.request_cancel()
	travel._paused = false
	var fade_checked := false
	var deadline := Time.get_ticks_msec() + 4000
	while travel._wechat_is_travelling() and Time.get_ticks_msec() < deadline:
		if transition.modulate.a < 0.999:
			fade_checked = true
			_check(travel._stage.is_visible_in_tree(), "Cancelled station travel restores the lobby before cover fade")
		await process_frame
	_check(not travel._wechat_is_travelling(), "Cancelled station travel finishes[0]")
	_check(fade_checked, "Cancelled station travel exercises the real 0.22s fade")
	_check(travel._stage.is_visible_in_tree() and travel._station_route == null,
		"Cancelled station travel ends on the restored lobby")
	travel.queue_free()
	await process_frame

	var chart = scene.instantiate()
	_isolate_saves(chart, preferences)
	chart.reduced_motion = true
	root.add_child(chart)
	if not await _until(func(): return chart.phase_name() == "home"):
		_check(false, "Chart preparation fixture must reach Home")
		chart.queue_free()
		await process_frame
		return
	var route_paths: Array = chart._wechat_station_route_paths(&"chart") if chart.has_method("_wechat_station_route_paths") else []
	var scene_at := route_paths.find("res://scenes/route/station_route.tscn")
	var catalog_at := route_paths.find("res://assets/stations/chart.tres")
	var tile_at := route_paths.find("res://assets/stations/chart-tile.png")
	var badges_at := route_paths.find("res://assets/stations/chart-badges.png")
	_check(tile_at >= 0 and badges_at >= 0 and tile_at < scene_at and tile_at < catalog_at
		and badges_at < scene_at and badges_at < catalog_at,
		"Chart route leaf textures load before the scene and catalog")
	chart.chart_save_dir = _create_chart_completion_fixture()
	chart._open_chart_attempts()
	var synchronous := _chart_attempt_snapshot(chart)
	chart._chart_catalog = {}
	chart._chart_attempts.clear()
	chart._chart_album_cover_id = 0
	_check(chart.has_method("_wechat_open_chart_attempts"), "WeChat chart preparation exposes a sliced attempt loader")
	if chart.has_method("_wechat_open_chart_attempts"):
		await chart._wechat_open_chart_attempts()
		_check(_chart_attempt_snapshot(chart) == synchronous,
			"Sliced and synchronous chart loading produce identical attempts, clear states and album cover")

	transition = TravelCover.new()
	chart.add_child(transition)
	transition.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	transition.transitioning = true
	transition.show()
	chart._wechat_transition = transition
	_check(chart.has_method("_wechat_enter_station_route"), "WeChat station route exposes a sliced preparation path")
	var route_opened := false
	if chart.has_method("_wechat_enter_station_route"):
		route_opened = await chart._wechat_enter_station_route(&"chart")
	_check(route_opened, "Sliced chart route preparation opens the route")
	for frame in 4:
		await process_frame
	_check(chart._chart_album == null, "Album construction and prewarm steps wait for the travel cover fade to finish")
	transition.transitioning = false
	chart._sync_home_activity()
	_check(await _until(func():
		return is_instance_valid(chart._chart_album) and chart._chart_album._art._textures.has("res://assets/chart-play/tray_linen_inlay.png")),
		"Album prewarm resumes after travel and completes all six frame slices")
	chart.queue_free()
	await process_frame


func _check_wechat_mount_cancellation() -> void:
	var platform := GDScript.new()
	platform.source_code = FileAccess.get_file_as_string("res://export/wechat/source/platform.gd").replace("class_name WechatPlatform", "")
	var compiled := platform.reload()
	_check(compiled == OK, "WeChat platform cancellation fixture compiles without registering a duplicate global class")
	if compiled != OK:
		return
	var cover := TravelCover.new()
	root.add_child(cover)
	cover.transitioning = true
	var pending = platform.PendingPack.new()
	_check(pending.has_method("wait"), "PendingPack exposes the production cancellable wait")
	_check(platform.has_method("_track_pack_callback"), "Mount retains each JS callback until its actual receipt")
	if not pending.has_method("wait") or not platform.has_method("_track_pack_callback"):
		cover.queue_free()
		await process_frame
		return
	var callback := Object.new()
	platform._track_pack_callback(pending, callback)
	_check(platform._in_flight_pack_callbacks.size() == 1,
		"Mount tracking strongly retains pending state and its JS callback")
	var finishes := [0]
	pending.finished.connect(func(): finishes[0] += 1)
	pending.wait(cover)
	await process_frame
	_check(not pending.done and cover.cancel_accepted.is_connected(pending.cancel),
		"Pending download keeps one cancellation connection")
	cover.request_cancel()
	await process_frame
	_check(pending.done and pending.path.is_empty() and finishes[0] == 1,
		"Cancellation settles the pending mount exactly once: " + str([pending.done, pending.path, finishes[0]]))
	_check(not cover.cancel_accepted.is_connected(pending.cancel),
		"Cancellation wait disconnects its listener")
	_check(platform._in_flight_pack_callbacks.size() == 1,
		"Cancellation alone cannot release the JS callback before its late receipt")
	pending.receive(["/tmp/late-pack.pck"])
	_check(pending.path.is_empty() and finishes[0] == 1,
		"Late pack callback cannot revive a cancelled mount: " + str([pending.done, pending.path, finishes[0]]))
	_check(platform._in_flight_pack_callbacks.is_empty(),
		"Actual JS receipt releases the retained callback without changing cancellation")
	var pending_reference: WeakRef = weakref(pending)
	pending = null
	await process_frame
	_check(pending_reference.get_ref() == null,
		"Receipt cleanup breaks the pending-to-listener reference cycle")
	callback.free()
	cover.queue_free()
	await process_frame


func _check_wechat_signal_preparation(scene: PackedScene) -> void:
	var boot = scene.instantiate()
	_isolate_saves(boot, "/tmp/boot-signal-test-%s.cfg" % OS.get_process_id())
	boot.reduced_motion = true
	root.add_child(boot)
	if not await _until(func(): return boot.phase_name() == "home"):
		_check(false, "Signal preparation fixture must reach Home")
		boot.queue_free()
		await process_frame
		return
	for station: StringName in [&"chart", &"signal", &"bridge", &"convoy"]:
		var paths: Array = boot._wechat_station_board_paths(station, 1) if boot.has_method("_wechat_station_board_paths") else []
		var scene_paths := {
			&"chart": "res://scenes/star-chart-puzzle/chart_board.tscn",
			&"signal": "res://scenes/star-letter-weaving/signal_board.tscn",
			&"bridge": "res://scenes/bridge-workshop/bridge_board.tscn",
			&"convoy": "res://scenes/starport-convoy/convoy_board.tscn",
		}
		var scene_at := paths.find(scene_paths[station])
		var leaves_ok := scene_at > 0 and scene_at == paths.size() - 1
		var scripts: Array[String] = []
		for index in range(maxi(0, scene_at)):
			if paths[index].get_extension() == "gd":
				scripts.append(paths[index].get_file())
				leaves_ok = leaves_ok and ResourceLoader.exists(paths[index])
			else:
				leaves_ok = leaves_ok and scripts.is_empty() and paths[index].get_extension() in ["png", "jpg", "webp"]
		_check(leaves_ok and scripts.size() < scene_at, str(station) + " textures load before scripts and the final scene")
		if station != &"bridge":
			_check(scripts.has("gesture_paint.gd") and not scripts.has("packing_board_art.gd")
				and not scripts.has("packing_gesture_paint.gd"), str(station) + " uses only shared gesture ink")
			var paint: String = {&"signal": "signal_board_art.gd", &"chart": "chart_board_paint.gd", &"convoy": "convoy_paint.gd"}[station]
			_check(scripts.has(paint) and scripts.back() == str(station) + "_board.gd",
				str(station) + " warms its painter separately before the controller")
		if station == &"signal":
			_check(scripts.find("signal_board_view.gd") > scripts.find("signal_board_cache.gd")
				and scripts.find("signal_board_view.gd") < scripts.find("signal_board.gd"),
				"Signal loads its cache, then the view, then the controller")
	var cover := TravelCover.new()
	boot.add_child(cover)
	boot._wechat_transition = cover
	var held: Array[Resource] = []
	var reads := {}
	cover.cancelled = true
	_check(not await boot._wechat_prepare_station_board(&"signal", 1, held, reads) and held.is_empty(),
		"A cancelled request loads no board dependencies")
	cover.cancelled = false
	_check(await boot._wechat_prepare_station_board(&"signal", 1, held, reads) and held.back() is PackedScene
		and reads.has("signal_board_art.gd") and reads.has("signal_gesture_paint.gd")
		and reads.has("signal_board_view.gd") and reads.has("signal_board.gd") and reads.has("signal_board.tscn"),
		"Cold Signal retains scripts through the scene load and reports their separate cost")
	held.clear()
	boot._wechat_transition = null
	cover.free()
	boot.signal_save_path = _create_signal_attempt_fixture()
	var base: String = boot.signal_save_path
	boot.signal_save_path = base + "-empty"
	_check(await boot._wechat_open_signal_attempts() and boot._signal_attempts.is_empty(),
		"Preparing an empty Signal map constructs no playable attempts")
	boot._signal_attempts.clear()
	boot.signal_save_path = base
	_check(boot._open_station_route(&"signal"), "Signal route opens for synchronous attempt baseline")
	var synchronous := _signal_attempt_snapshot(boot)
	_check(boot._signal_attempts.size() == 2 and boot._station_route.level_state(1) == &"complete"
		and boot._station_route.level_state(2) == &"current" and boot._signal_attempts[1].letter_pending,
		"Only the pending letter and assisted level are opened for this map")
	boot._signal_attempts.clear()
	_check(boot.has_method("_wechat_open_signal_attempts"), "WeChat signal preparation exposes a sliced attempt loader")
	if boot.has_method("_wechat_open_signal_attempts"):
		await boot._wechat_open_signal_attempts()
		_check(_signal_attempt_snapshot(boot) == synchronous,
			"Sliced and synchronous Signal loading produce identical level counts and play states")
	var owned = boot._signal_attempts[2]
	var external := base + ".s03.cfg"
	FileAccess.open(external, FileAccess.WRITE).close()
	boot._sync_signal_route()
	_check(boot._signal_attempts.has(3) and not boot._signal_attempts[3].save_ok
		and not boot._signal_attempts[3]._save() and FileAccess.get_file_as_bytes(external).is_empty()
		and FileAccess.file_exists(external), "A newly created empty file is protected at the next map boundary")
	_check(boot._signal_attempts[2] == owned and boot._signal_attempts.size() == 3,
		"Refreshing a sparse map retains the live board and does not open unrelated slots")
	_check(not boot._open_signal_board(0) and not boot._open_signal_board(boot._station_route.level_count() + 1),
		"Reject invalid ids before opening")
	var late = SignalAttempt.open(base, 4)
	late.set_tutorial_step(1)
	_check(late.mark_assisted(), "Create S04 help evidence after scanning")
	_check(boot._open_signal_board(4) and boot._signal_board.attempt.tutorial_step == 1 and boot._signal_board.attempt.assisted
		and boot._signal_attempts.size() == 4, "Selection validates a save created after the last scan")
	var selected = boot._signal_board.attempt
	boot._sync_signal_route()
	_check(boot._signal_attempts[4] == selected and selected.verified_play_saved.get_connections().size() == 1,
		"Repeated progress updates retain a single Home listener per open attempt")
	boot.queue_free()
	await process_frame

	boot = scene.instantiate()
	_isolate_saves(boot, base + "-map.cfg")
	boot.reduced_motion = true
	boot.signal_save_path = _create_signal_attempt_fixture()
	root.add_child(boot)
	_check(await _until(func(): return boot.phase_name() == "home"), "Summary fixture reaches Home")
	boot._journey = boot.HomeJourney.new("")
	await boot._scan_journey_station(&"signal")
	var first := SignalAttempt.open(boot.signal_save_path, 1) as SignalAttempt
	_check(boot._journey.map_progress(&"signal", 1, first._path).is_empty(),
		"Unsigned letters keep their normal recovery path")
	first.close_letter()
	_check(first.consume_receipt(first.completion_id), "Sign fixture before taking Home snapshot")
	await boot._scan_journey_station(&"signal")
	_check(await boot._wechat_open_signal_attempts() and boot._signal_attempts.is_empty()
		and boot._signal_map_progress.size() == 2 and boot._open_station_route(&"signal", true)
		and boot._station_route.level_state(2) == &"current", "Only map evidence is reused for unchanged saves")
	var changed := FileAccess.get_file_as_bytes(first._path)
	changed[0] = 33
	var output := FileAccess.open(first._path, FileAccess.WRITE)
	output.store_buffer(changed)
	output.close()
	_check(not boot._open_signal_board(2) and boot._station_route.level_state(1) == &"current"
		and not boot._signal_attempts[1].save_ok and FileAccess.get_file_as_bytes(first._path) == changed,
		"Same-size prerequisite damage after paint blocks stale selection and preserves bytes")
	boot.queue_free()
	await process_frame


func _check_wechat_bridge_convoy_preparation(scene: PackedScene) -> void:
	var bridge_source := FileAccess.get_file_as_string("res://scenes/bridge-workshop/bridge_attempt.gd")
	var signal_source := FileAccess.get_file_as_string("res://scenes/star-letter-weaving/signal_attempt.gd")
	var bridge_init := bridge_source.get_slice("func _init(", 1).get_slice("\nstatic func", 0)
	var signal_open := signal_source.get_slice("static func open(", 1).get_slice("\nfunc ", 0)
	_check("_catalog()" in bridge_init and not "var catalog := levels()" in bridge_init,
		"Bridge attempt construction indexes the shared catalog instead of deep-copying all levels")
	_check("_catalog()" in signal_open and not "var catalog := levels()" in signal_open,
		"Signal attempt construction indexes the shared catalog instead of deep-copying all levels")
	var boot_source := FileAccess.get_file_as_string("res://app/boot.gd")
	for station: StringName in [&"convoy", &"bridge"]:
		var sync_source := boot_source.get_slice("func _sync_" + str(station) + "_route(", 1).get_slice("\nfunc ", 0)
		_check(sync_source.contains("_station_route.level_count()") and not sync_source.contains("Attempt.levels()"),
			str(station) + " route refresh uses the loaded read-only count without a catalog deep copy")
	for station: StringName in [&"bridge", &"convoy"]:
		var boot = scene.instantiate()
		_isolate_saves(boot, "/tmp/boot-%s-test-%s.cfg" % [station, OS.get_process_id()])
		boot.reduced_motion = true
		root.add_child(boot)
		if not await _until(func(): return boot.phase_name() == "home"):
			_check(false, str(station) + " preparation fixture must reach Home")
			boot.queue_free()
			await process_frame
			continue
		boot._journey = load("res://app/home_journey.gd").new("")
		var waiting_cover := TravelCover.new()
		boot.add_child(waiting_cover)
		waiting_cover.transitioning = true
		boot._wechat_transition = waiting_cover
		boot._scan_home_journey()
		for frame in 3:
			await process_frame
		_check(boot._journey_summaries.is_empty(),
			str(station) + " travel pauses Home's read-only journey scan")
		waiting_cover.transitioning = false
		_check(await _until(func(): return boot._journey_summaries.size() == boot.HomeJourney.STATIONS.size()),
			str(station) + " returns Home journey scanning after travel")
		boot._wechat_transition = null
		waiting_cover.queue_free()
		if station == &"convoy":
			# Exercise complete validation in both paths even with lazy empty levels.
			boot.convoy_save_path = "user://boot-convoy-%d" % OS.get_process_id()
			for id in range(1, 61):
				var attempt = boot.ConvoyAttempt.open(boot.convoy_save_path, id)
				_check(attempt.save(), "Create a real isolated Convoy record")
		_check(boot._open_station_route(station), str(station) + " route opens for synchronous attempt baseline")
		var synchronous := _station_attempt_snapshot(boot, station)
		var expected_count := 60 if station == &"convoy" else 30
		_check((boot._bridge_attempts if station == &"bridge" else boot._convoy_attempts).size() == expected_count,
			str(station) + " synchronous baseline contains every current level")
		if station == &"bridge":
			boot._bridge_attempts.clear()
		else:
			boot._convoy_attempts.clear()
		var method := "_wechat_open_" + str(station) + "_attempts"
		_check(boot.has_method(method), str(station) + " exposes a sliced attempt loader")
		if boot.has_method(method):
			await boot.call(method)
			_check(_station_attempt_snapshot(boot, station) == synchronous,
				str(station) + " sliced and synchronous loading produce identical attempts")
		_check(await AudioTest.free_and_wait(boot), "The mixer releases Home music after " + str(station))


func _station_attempt_snapshot(boot: Control, station: StringName) -> Dictionary:
	var attempts: Dictionary = boot._bridge_attempts if station == &"bridge" else boot._convoy_attempts
	var rows: Array = []
	var ids := attempts.keys()
	ids.sort()
	for id: int in ids:
		var attempt = attempts[id]
		rows.append([id, attempt.started, attempt.persisted_clear, attempt.save_ok, attempt._path])
	return {"attempts": rows}


func _create_signal_attempt_fixture() -> String:
	var folder := "/tmp/boot-signal-attempts-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()]
	DirAccess.make_dir_recursive_absolute(folder)
	var base := folder.path_join("signal")
	var completed = SignalAttempt.open(base, 1)
	for step: Dictionary in completed.level.hintActions:
		completed.act(completed._native_action(step))
	completed.read()
	var started = SignalAttempt.open(base, 2)
	var first: Dictionary = started.level.hintActions[0]
	started.act(started._native_action(first))
	_check(started.mark_assisted(), "S02 only saves its assistance")
	_check(completed.persisted_clear and started.started, "Isolated Signal fixture contains one clear and one started level")
	return base


func _signal_attempt_snapshot(boot: Control) -> Dictionary:
	var rows: Array = []
	var ids: Array = boot._signal_attempts.keys()
	ids.sort()
	for id: int in ids:
		var attempt = boot._signal_attempts[id]
		rows.append([id, attempt.started, attempt.persisted_clear, attempt.letter_pending,
			attempt.receipt_consumed, attempt.save_ok, attempt._path])
	return {"attempts": rows}


func _create_chart_completion_fixture() -> String:
	var folder := "/tmp/boot-chart-attempts-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()]
	DirAccess.make_dir_recursive_absolute(folder)
	var catalog := load("res://assets/chart-play/catalog.tres") as JSON
	var puzzle: Dictionary = catalog.data.puzzles.J01
	var attempt = load("res://scenes/star-chart-puzzle/chart_attempt.gd").new(
		folder.path_join("j01.cfg"), puzzle, "jigsaw:01")
	while not attempt.completed:
		var id: String = attempt.page_pieces()[0]
		attempt.select(id)
		while attempt.turns[id] != 0:
			attempt.rotate()
		var piece: Dictionary = attempt.piece(id)
		attempt.release_piece(id, piece.row, piece.col)
	_check(attempt.completed and attempt.persisted_clear, "Isolated chart fixture creates one confirmed completion")
	return folder


func _chart_attempt_snapshot(boot: Control) -> Dictionary:
	var rows: Array = []
	var ids: Array = boot._chart_attempts.keys()
	ids.sort()
	for id: int in ids:
		var attempt = boot._chart_attempts[id]
		rows.append([id, attempt.started, attempt.completed, attempt.cleared, attempt.persisted_clear,
			attempt.receipt_consumed, attempt.save_ok, attempt._path])
	return {"attempts": rows, "cover": boot._chart_album_cover_id}


func _requests_finished(boot: Control) -> bool:
	for path: String in boot._in_flight.values():
		if ResourceLoader.load_threaded_get_status(path) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			return false
	return true


func _check_tablet_framing() -> void:
	var layout := preload("res://shared/portrait_layout.gd")
	_check(layout.needs_unfold(Vector2(327, 327)), "Small square cover gets the unfold prompt")
	for screen in [Vector2(320, 568), Vector2(390, 844), Vector2(744, 1133), Vector2(768, 1024)]:
		_check(not layout.needs_unfold(screen) and not layout.needs_column(screen,
			Rect2(0, 98, screen.x, screen.y - 122), Vector2.ONE), "Phone and tablet preserve layout")
	for screen in [Vector2(460, 672), Vector2(717, 781), Vector2(940, 665)]:
		var safe := Rect2(0, 64, screen.x, screen.y - 80)
		var fit := layout.fit(screen, safe)
		_check(not layout.needs_unfold(screen) and layout.needs_column(screen, safe, Vector2.ONE),
			"Playable foldable uses height-limited editors")
		_check(safe.encloses(fit * Rect2(130, 298, 562, 811)), "All plaques and percentage fit the foldable")
		_check(is_equal_approx((fit * Vector2(360, 0)).x, screen.x * 0.5), "Center the lobby on the foldable")
	for screen in [Vector2(744, 1133), Vector2(768, 1024)]:
		var safe := Rect2(0, 98, screen.x, screen.y - 122)
		var fit := layout.fit(screen, safe)
		var art := fit * Rect2(0, -176, 720, 1656)
		_check(art.grow(0.01).encloses(Rect2(Vector2.ZERO, screen)), "Tablet home and window fill both edges")
		_check(fit.get_scale().is_equal_approx(Vector2.ONE * screen.x / 720.0), "Tablet artwork stays proportional")
		_check(safe.encloses(fit * Rect2(130, 298, 562, 701)), "Four plaques and progress tags stay inside safe area")
		_check(safe.encloses(fit * Rect2(143, 996, 434, 113)), "Retry, progress and percentage stay visible")


func _check_retry_press() -> void:
	var scene := load(LOADING) as PackedScene
	for reduced in [false, true]:
		var viewport := SubViewport.new()
		viewport.size = Vector2i(720, 1280)
		root.add_child(viewport)
		var loading = scene.instantiate()
		viewport.add_child(loading)
		loading.begin_wait(reduced)
		loading.show_failure()
		await process_frame
		var retry: Button = loading.get_node("Overlay/Retry")
		var normal := retry.get_theme_stylebox("normal") as StyleBoxTexture
		var pressed := retry.get_theme_stylebox("pressed") as StyleBoxTexture
		_check(pressed != normal and pressed.texture == normal.texture, "retry needs an independent pressed style reusing its approved texture")
		_check(pressed.modulate_color.is_equal_approx(Color("d9c5aa")), "retry pressed paper must visibly darken")
		var disabled_face: TextureRect = retry.get_node("DisabledFace")
		_check(disabled_face.texture == normal.texture and not disabled_face.visible, "disabled background reuses the approved texture and stays hidden during normal/pressed feedback")
		var sink := (pressed.get_margin(SIDE_TOP) - pressed.get_margin(SIDE_BOTTOM)
			- normal.get_margin(SIDE_TOP) + normal.get_margin(SIDE_BOTTOM)) / 2.0
		_check(is_equal_approx(sink, 0.0 if reduced else 1.5), "retry content moves down 1.5 logical pixels, with color only under reduced motion")
		var clicks: Array[bool] = []
		loading.retry_requested.connect(func(): clicks.append(true))
		var bounds := retry.get_global_rect()
		var point := bounds.get_center()
		_retry_pointer(viewport, point, true)
		await process_frame
		_check(retry.get_draw_mode() == BaseButton.DRAW_PRESSED and clicks.is_empty(), "retry must show pressed while held without starting a request")
		_check(retry.get_global_rect() == bounds, "retry feedback must retain the fixed hitbox")
		var outside := point + Vector2(400, 0)
		var move := InputEventMouseMotion.new()
		move.position = outside
		move.button_mask = MOUSE_BUTTON_MASK_LEFT
		viewport.push_input(move, true)
		_retry_pointer(viewport, outside, false)
		await process_frame
		_check(clicks.is_empty() and retry.get_draw_mode() != BaseButton.DRAW_PRESSED, "dragging outside must cancel retry and restore the normal feedback")
		_retry_pointer(viewport, point, true)
		_retry_pointer(viewport, outside, false)
		_check(clicks.is_empty(), "A coalesced outside release cancels even without a motion event")
		_retry_pointer(viewport, point, true)
		_retry_pointer(viewport, point, false)
		_check(clicks.size() == 1, "one accepted release must issue exactly one retry")
		loading.begin_retry(reduced)
		_check(retry.disabled and disabled_face.visible and disabled_face.mouse_filter == Control.MOUSE_FILTER_IGNORE, "retrying shows only the derived disabled face without intercepting input")
		_check(disabled_face.get_rect() == Rect2(Vector2.ZERO, retry.size), "derived disabled face keeps the same button bounds")
		viewport.queue_free()
		await process_frame


func _retry_pointer(viewport: SubViewport, point: Vector2, down: bool) -> void:
	var event := InputEventMouseButton.new()
	event.position = point
	event.button_index = MOUSE_BUTTON_LEFT
	event.pressed = down
	viewport.push_input(event, true)


func _arrival_properties(loading: Control) -> Array:
	var values: Array = []
	for child in loading.get_node("Overlay").get_children():
		values.append(child.modulate)
		values.append(child.scale)
		values.append(child.position)
	values.append(loading.get_node("Motion").current_animation_position)
	return values


func _check_loading_presentation() -> void:
	var scene := load(LOADING) as PackedScene
	var loading = scene.instantiate()
	root.add_child(loading)
	_check(loading.has_method("advance_progress") and loading.has_method("progress_complete") and loading.has_method("displayed_progress"), "Loading must expose capped smooth progress to the resource owner")
	if not loading.has_method("advance_progress"):
		loading.queue_free()
		await process_frame
		return
	loading.begin_wait(false)
	loading.set_progress(1.0 / 3.0)
	_check(loading.displayed_progress() == 0.0, "new ready resources must not snap the normal progress bar")
	loading.advance_progress(0.07)
	_check(loading.displayed_progress() > 0.0 and loading.displayed_progress() < 1.0 / 3.0, "normal progress must visibly approach its real limit")
	loading.advance_progress(2.0)
	_check(is_equal_approx(loading.displayed_progress(), 1.0 / 3.0), "slow resource loading must cap the bar at real readiness")
	_check(not loading.progress_complete(), "partial resource readiness must not report complete")
	loading.set_progress(1.0)
	loading.suspend(true)
	loading.advance_progress(1.0)
	_check(is_equal_approx(loading.displayed_progress(), 1.0 / 3.0), "suspended progress must retain the rendered value")
	loading.suspend(false)
	var previous: float = loading.displayed_progress()
	for index in range(8):
		loading.advance_progress(0.07)
		var value: float = loading.displayed_progress()
		_check(value >= previous and value <= 1.0 and value - previous <= 0.101, "ready progress must finish monotonically in bounded frame steps")
		previous = value
	_check(loading.progress_complete(), "fully ready progress must finish in bounded time")
	var motion: AnimationPlayer = loading.get_node("Motion")
	motion.seek(0.11, true)
	_check(is_zero_approx(loading.get_node("Overlay/Compass/Needle").rotation_degrees), "compass holds before 0.12s")
	motion.seek(0.30, true)
	_check(loading.get_node("Overlay/Compass/Needle").rotation_degrees > 0.0, "compass starts pointing soon after 0.12s")
	motion.seek(0.65, true)
	_check(is_equal_approx(loading.get_node("Overlay/Compass/Needle").rotation_degrees, 29.48), "compass settles before the 0.70s cold dwell")
	loading.finish_arrival()
	_check(is_equal_approx(motion.current_animation_length, 0.40), "layered arrival must take 0.40s")
	var surround: TextureRect = loading.get_node("Overlay/Surround")
	_check(surround.pivot_offset == Vector2(359.25, 531.5), "surround push must pivot around the approved window center")
	motion.seek(0.06, true)
	_check(surround.scale == Vector2.ONE and is_equal_approx(surround.modulate.a, 1.0), "surround stays still while graphic fade begins")
	var title: Label = loading.get_node("Overlay/Title")
	_check(title.modulate.a > 0.0 and title.modulate.a < 1.0, "title must fade during the first segment")
	motion.seek(0.22, true)
	for name in ["Compass", "TitleDepth", "Title", "Status", "ProgressTrack", "Retry", "Note"]:
		_check(is_zero_approx(loading.get_node("Overlay/" + name).modulate.a), "%s must be gone before surround finishes[0]" % name)
	_check(surround.scale.x > 1.0 and surround.scale.x < 1.05 and surround.modulate.a > 0.0 and surround.modulate.a < 1.0, "second arrival segment only pushes and fades the surround")
	_check(loading.get_node("Overlay").modulate == Color.WHITE and loading.get_node("Overlay").scale == Vector2.ONE, "arrival must preserve shared composition and graphic geometry")
	loading.queue_free()
	await process_frame
	for retrying in [false, true]:
		var immediate = scene.instantiate()
		root.add_child(immediate)
		immediate.begin_wait(not retrying)
		if retrying:
			immediate.show_failure()
			immediate.begin_retry(false)
		immediate.set_progress(1.0)
		_check(immediate.progress_complete(), "reduced motion and retry chains must not wait for progress smoothing")
		immediate.queue_free()
		await process_frame
	var host_loading = scene.instantiate()
	root.add_child(host_loading)
	host_loading.begin_wait(false, true)
	host_loading.set_progress(0.5)
	_check(is_equal_approx(host_loading.displayed_progress(), 0.5) and not host_loading.progress_complete(),
		"Host loading follows partial readiness without completing early")
	_check(host_loading.get_node("Motion").is_playing(), "Following host readiness preserves the waiting animation")
	host_loading.suspend(true)
	host_loading.set_progress(1.0)
	_check(not host_loading.progress_complete(), "Host readiness must not animate progress while suspended")
	host_loading.suspend(false)
	host_loading.set_progress(1.0)
	_check(host_loading.progress_complete(), "The host reaches ready without a second progress-bar dwell")
	host_loading.queue_free()
	await process_frame
