extends SceneTree

const BOOT := "res://app/boot.tscn"
const HOME := "res://scenes/home/home.tscn"
const LOADING := "res://scenes/loading/loading.tscn"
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
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: capped smooth progress, foreground cold dwell, layered arrival freeze, real retry, shared view, and reduced motion")
	quit(0 if failures.is_empty() else 1)


func _requests_finished(boot: Control) -> bool:
	for path: String in boot._in_flight.values():
		if ResourceLoader.load_threaded_get_status(path) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			return false
	return true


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
		_check(is_zero_approx(loading.get_node("Overlay/" + name).modulate.a), "%s must be gone before surround finishes" % name)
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
