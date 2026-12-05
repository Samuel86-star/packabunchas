extends SceneTree

const BootScene := preload("res://app/boot.tscn")
const Activity := preload("res://export/wechat/source/frame_activity.gd")
const Album := preload("res://scenes/star-chart-puzzle/chart_album.gd")
const Journey := preload("res://app/home_journey.gd")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 8000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _state(boot: Control) -> Array:
	var activity := Activity.new(boot, null)
	if not activity.has_method("_evaluate"):
		activity.free()
		return []
	var result: Array = activity._evaluate()
	activity.free()
	return result


func _expect(boot: Control, page: String, busy: bool, label: String) -> void:
	_check(_state(boot) == [page, busy], label + " expected [%s, %s], got %s" % [page, busy, _state(boot)])


func _run() -> void:
	var boot := BootScene.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	root.add_child(boot)
	if not await _until(func(): return boot.phase_name() == "home"):
		_check(false, "Home did not load")
		quit(1)
		return
	boot._home.motion.suspend(true)
	_check(not boot._home.motion.has_method("_queue_wechat_activity"), "HomeMotion cannot bypass the shared activity owner")
	_expect(boot, "breathing", false, "Normal visible Home uses the single 15 Hz decision")

	boot.reduced_motion = true
	boot._journey = Journey.new("")
	_check(not _state(boot).is_empty() and _state(boot)[1] == true, "Incomplete cold journey scan stays awake")
	for station in Journey.STATIONS:
		boot._journey_summaries[station] = {}
	_expect(boot, "still", false, "Completed reduced cold scan sleeps")
	boot._journey = null

	boot._open_station(&"chart")
	_check(await _until(func(): return boot._station_route != null), "Reduced chart route opens")
	_expect(boot, "still", false, "Reduced stationary station route uses zero Hz")
	boot._leave_station_route()
	_check(await _until(func(): return boot._station_route == null), "Chart route closes")

	var album := Album.new() as Control
	boot._chart_album = album
	album.reduced_motion = true
	root.add_child(album)
	album.page = &"preview"
	album.caption_visible = false
	album._ink_caption = 0.0
	album._elapsed = 0.28
	album._gallery_elapsed = 1.0
	album._receipt_age = 1.0
	album._lamp_finished = true
	album.show()
	album.fit(Rect2(Vector2.ZERO, Vector2(390, 844)))
	album._sync_clock()
	_expect(boot, "clock", false, "A quiet HH:MM preview uses the 1 Hz clock page")
	album._texture_queue.assign([1])
	_expect(boot, "clock", true, "Queued picture decoding cannot sleep")
	album._texture_queue.clear()
	var before := Time.get_ticks_msec()
	album._scrolled(1.0)
	_check(album.get("_last_scroll_msec") is int and album.get("_last_scroll_msec") >= before,
		"ScrollContainer changes record their actual timestamp")
	_expect(boot, "clock", true, "Recent native scrolling stays awake beyond the touch tail")
	if album.get("_last_scroll_msec") is int:
		album.set("_last_scroll_msec", Time.get_ticks_msec() - 201)
	album._clock_timer.stop()
	_expect(boot, "still", false, "A stopped album without clock sleeps after the scroll window")

	boot._chart_album = null
	album.queue_free()
	boot.queue_free()
	await process_frame
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS frame activity: Home, route, cold scan, album queue/scroll/clock")
	quit(0 if failures.is_empty() else 1)
