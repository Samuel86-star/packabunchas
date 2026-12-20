extends SceneTree

const BootScene := preload("res://app/boot.tscn")
const Activity := preload("res://export/wechat/source/frame_activity.gd")
const Album := preload("res://scenes/star-chart-puzzle/chart_album.gd")
const Journey := preload("res://app/home_journey.gd")
var failures: Array[String] = []

class TravelState extends Control:
	var transitioning := true


class SignalActivityBoard extends Control:
	var glint := false
	var moving := false
	func return_glint_active() -> bool:
		return glint
	func wechat_has_motion() -> bool:
		return moving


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


func _expect(boot: Control, page: String, busy: bool, label: String, skiff := false) -> void:
	var state := _state(boot)
	_check(state == [page, busy, skiff], label + " expected [%s, %s, %s], got %s" % [page, busy, skiff, state])


func _check_route_activity(boot: Control, route: Control, label: String) -> void:
	_expect(boot, "breathing", false, label + " idle lighting uses 15 Hz")
	_check(route._focus_motion.is_playing() and route._berth_motion.is_playing(), label + " runs both light tracks")
	route.hide()
	_expect(boot, "still", false, label + " hidden route sleeps")
	route.show()
	_expect(boot, "breathing", false, label + " visible route resumes")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_expect(boot, "still", false, label + " paused route sleeps")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect(boot, "breathing", false, label + " foreground route resumes")
	route.set_reduced_motion(true)
	_expect(boot, "still", false, label + " reduced route sleeps")
	route.set_reduced_motion(false)
	_expect(boot, "breathing", false, label + " regular lighting resumes")


func _check_hint_motion(boot: Control, board: Control, label: String, reduced: bool) -> void:
	# Isolate each source of motion on an otherwise stationary board.
	board._channel_poll.start()
	_check(_state(boot)[1], label + " receipt timer stays awake")
	board._channel_poll.stop()
	_check(not _state(boot)[1], label + " stopped timer releases busy")
	board._gesture_paint.show()
	board._gesture_paint.set_process(false)
	_check(not _state(boot)[1], label + " static visible hand sleeps")
	board._gesture_paint.set_process(true)
	_check(_state(boot)[1], label + " moving hand stays awake")
	board._gesture_paint.set_process(false)
	board._gesture_paint.hide()

	board.set_reduced_motion(false)
	var lamp: String = board._gesture_lamp
	var visible: bool = board._gesture_lamp_canvas.visible
	var started: int = board._replay_breath_started
	board._gesture_lamp = "replay"
	board._gesture_lamp_canvas.show()
	board._replay_breath_started = Time.get_ticks_msec()
	_check(board._replay_breathing() and _state(boot)[1], label + " replay breath stays awake alone")
	board._replay_breath_started -= 6400
	_check(not _state(boot)[1], label + " replay breath releases busy when finished")
	board._gesture_lamp = lamp
	board._gesture_lamp_canvas.visible = visible
	board._replay_breath_started = started
	board.set_reduced_motion(reduced)


func _run() -> void:
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	root.size = Vector2i(390, 844)
	var boot := BootScene.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	root.add_child(boot)
	if not await _until(func(): return boot.phase_name() == "home"):
		_check(false, "Home did not load")
		quit(1)
		return
	boot._home.motion.suspend(true)
	# Frame pacing does not exercise audio. Unload both players before route and
	# board transitions can create additional native playback objects.
	boot._voyage.stop()
	boot._orbit.stop()
	boot._voyage.stream = null
	boot._orbit.stream = null
	_check(not boot._home.motion.has_method("_queue_wechat_activity"), "HomeMotion cannot bypass the shared activity owner")
	var activity_source := FileAccess.get_file_as_string("res://export/wechat/source/frame_activity.gd")
	_check(not activity_source.contains("album._"), "Frame activity must not read ChartAlbum private fields")
	var motion = boot._home.motion
	motion.seek(4.0)
	_expect(boot, "breathing", false, "A suspended skiff cannot request extra frames")
	motion.suspend(false)
	for seconds in [4.0, 19.0, 36.0]:
		motion.seek(seconds)
		_expect(boot, "ambient", false, "Only visible cargo and return trips request 30 Hz", true)
	boot._modal_open = true
	_expect(boot, "still", false, "Settings closes the visible skiff sample")
	boot._modal_open = false
	motion.hide()
	_expect(boot, "breathing", false, "A hidden Home cannot request extra frames")
	motion.show()
	motion.seek(29.0)
	_expect(boot, "breathing", false, "Home between trips stays at 15 Hz")
	motion.suspend(true)

	boot.reduced_motion = true
	boot._journey = Journey.new("")
	_check(not _state(boot).is_empty() and _state(boot)[1] == true, "Incomplete cold journey scan stays awake")
	for station in Journey.STATIONS:
		boot._journey_summaries[station] = {}
	_expect(boot, "still", false, "Completed reduced cold scan sleeps")
	boot._return_active = true
	_check(_state(boot)[1], "First return lighting keeps an otherwise quiet Home awake")
	boot._return_active = false
	_expect(boot, "still", false, "Finishing the reveal releases its frame request")
	boot._journey_summaries.clear()
	boot._open_station(&"chart")
	_check(await _until(func(): return boot._station_route != null), "Journey fixture opens a static route before scan completion")
	boot._station_route.show()
	boot.reduced_motion = true
	_expect(boot, "still", false, "An active route never keeps busy for the paused Home scan")
	boot._leave_station_route()
	_check(await _until(func(): return boot._station_route == null), "Journey fixture returns Home")
	boot.reduced_motion = true
	_check(_state(boot)[1] == true, "Returning Home resumes busy until the journey scan completes")
	for station in Journey.STATIONS:
		boot._journey_summaries[station] = {}
	_expect(boot, "still", false, "Completed journey scan releases Home busy again")
	boot._journey = null
	var travel := TravelState.new()
	boot.add_child(travel)
	boot._wechat_transition = travel
	boot._modal_open = true
	_expect(boot, "still", false, "Open modal stops travelling from forcing 60 Hz")
	boot._wechat_motion_loading = true
	_expect(boot, "still", false, "Open modal also suppresses a paused Home motion load")
	boot._close_panel()
	_expect(boot, "ambient", true, "Closing modal resumes the existing motion load and travel state")
	boot._wechat_motion_loading = false
	boot._wechat_transition = null
	travel.queue_free()
	await process_frame

	boot._open_station(&"chart")
	_check(await _until(func(): return boot._station_route != null), "Reduced chart route opens")
	_expect(boot, "still", false, "Reduced stationary station route uses zero Hz")
	boot.reduced_motion = false
	boot._station_route.set_reduced_motion(false)
	_check_route_activity(boot, boot._station_route, "Chart")
	boot._open_chart_album()
	_check(not boot._station_route._berth_motion.is_playing() and not boot._station_route._focus_motion.is_playing(),
		"Chart gallery stops both hidden route tracks")
	boot._back_from_route()
	_expect(boot, "breathing", false, "Closing the album resumes the chart route")
	boot.reduced_motion = true
	boot._station_route.set_reduced_motion(true)
	boot._enter_station_level(1)
	var chart: Control = boot._chart_board
	_check(chart != null and chart.is_visible_in_tree(), "Chart board opens for activity pacing")
	if chart != null:
		_check(await _until(func(): return not chart.wechat_has_motion()), "Chart initial caches and prewarm finish")
		_expect(boot, "still", false, "Stationary chart thinking sleeps after cache bakes")
		_check_hint_motion(boot, chart, "Chart", true)
		chart._gesture_page_pause.start()
		_expect(boot, "still", true, "Chart cross-page gesture stays awake")
		chart._gesture_page_pause.stop()
		while not chart.attempt.completed:
			var id: String = chart.attempt.page_pieces()[0]
			chart.attempt.select(id)
			while chart.attempt.turns[id] != 0:
				chart.attempt.rotate()
			var piece: Dictionary = chart.attempt.piece(id)
			chart.attempt.release_piece(id, piece.row, piece.col)
		chart.motion.settle()
		chart.result_elapsed = 1.0
		chart._sync_process()
		_check(await _until(func(): return not chart.wechat_has_motion()), "Chart stable result finishes its short reveal")
		_expect(boot, "still", false, "Reduced chart result uses zero Hz")
		chart.set_reduced_motion(false)
		_expect(boot, "ambient", false, "Chart result glint uses 30 Hz after reveal")
		chart.set_active(false)
		_expect(boot, "still", false, "Inactive chart result stops the glint")
		chart.set_active(true)
		_expect(boot, "ambient", false, "Chart result glint resumes without a second reveal")
		chart._return_complete()
		_check(await _until(func(): return boot._station_route.visible), "Chart result returns to the route")
	boot._leave_station_route()
	_check(await _until(func(): return boot._station_route == null), "Chart route closes")
	boot.reduced_motion = false
	boot._open_station(&"signal")
	_check(await _until(func(): return boot._station_route != null and boot._route_transition == null and not boot._wechat_is_travelling()), "Normal Signal route opens and settles")
	_check_route_activity(boot, boot._station_route, "Signal")
	boot._leave_station_route()
	_check(await _until(func(): return boot._station_route == null and boot._route_transition == null), "Normal Signal route closes")

	var signal_board := SignalActivityBoard.new()
	boot.add_child(signal_board)
	boot._signal_board = signal_board
	_expect(boot, "still", false, "Quiet Signal result sleeps without its glint")
	signal_board.glint = true
	_expect(boot, "ambient", false, "Signal result glint uses 30 Hz without requesting 60 Hz motion")
	signal_board.moving = true
	_expect(boot, "ambient", true, "Signal transient motion retains priority over its quiet glint")
	boot._modal_open = true
	_expect(boot, "still", false, "Open modal suppresses Signal glint and transient motion")
	boot._modal_open = false
	signal_board.moving = false
	signal_board.glint = false
	_expect(boot, "still", false, "Stopped Signal glint restores zero Hz")
	boot._signal_board = null
	signal_board.queue_free()
	await process_frame

	boot._open_station(&"convoy")
	_check(await _until(func(): return boot._station_route != null and boot._route_transition == null and not boot._wechat_is_travelling()), "Convoy route opens")
	_check_route_activity(boot, boot._station_route, "Convoy")
	boot._enter_station_level(1)
	var convoy: Control = boot._convoy_board
	_check(convoy != null and convoy.is_visible_in_tree(), "Convoy board is visible for result pacing")
	if convoy != null:
		convoy._settle_intro()
		var played: bool = convoy._gesture_played
		convoy._gesture_played = false
		_check_hint_motion(boot, convoy, "Convoy", false)
		convoy._gesture_played = played
		convoy.phase = "result"
		convoy.motion.start("A", ["a"], false)
		convoy.motion._process(10.0)
		convoy.set_active(true)
		convoy.set_process(false)
		if convoy.has_method("return_glint_active") and convoy.has_method("return_glint_sweeping"):
			for clock in [0.0, 0.2, 0.7, 1.7, 4.6, 9.2]:
				convoy.set("_glint_clock", clock)
				convoy.set("_glint_last_msec", Time.get_ticks_msec())
				_expect(boot, "ambient", false, "Active convoy result glint keeps continuous 30 Hz pacing")
			convoy.set("_glint_last_msec", Time.get_ticks_msec() - 500)
			_expect(boot, "ambient", false, "Frame activity never demotes continuous glint to clock")
			convoy.set_reduced_motion(true)
			_expect(boot, "still", false, "Reduced result suppresses glint activity")
			convoy.set_reduced_motion(false)
			boot._modal_open = true
			_expect(boot, "still", false, "Open modal suppresses convoy glint activity")
			boot._modal_open = false
			convoy.set_active(false)
			_expect(boot, "still", false, "Inactive convoy result suppresses glint activity")
		else:
			_check(false, "Convoy exposes glint state to shared frame activity")
		convoy.queue_free()
		await process_frame
		boot._convoy_board = null

	boot._open_packing()
	_check_route_activity(boot, boot._packing_route, "Packing")
	boot._show_packing_board(1, false)
	var packing: Control = boot._packing_board
	_check(packing != null and packing.is_visible_in_tree(), "Packing board opens for timer activity pacing")
	if packing != null:
		packing.set_reduced_motion(true)
		_check(await _until(func(): return not packing.wechat_has_motion()), "Packing reaches a quiet reduced board")
		packing._gesture_page_pause.start()
		_expect(boot, "still", true, "Reduced cross-page gesture delay stays awake until its Timer fires")
		packing._gesture_page_pause.stop()
		_check_hint_motion(boot, packing, "Packing", true)
		_expect(boot, "still", false, "Stopped gesture and receipt timers restore zero Hz")
		packing.queue_free()
		await process_frame
		boot._packing_board = null
		boot._on_packing = false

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
	_check(album.has_method("wechat_activity"), "ChartAlbum exposes its activity facts")
	if album.has_method("wechat_activity"):
		_check(album.wechat_activity() == {"busy": false, "ambient": false, "clock": true},
			"Quiet ChartAlbum reports clock activity without host frame-rate names")
	album._elapsed = 0.0
	_expect(boot, "ambient", false, "Album entry transition uses ambient pacing")
	album._elapsed = 0.28
	album._receipt_age = 0.0
	_expect(boot, "ambient", false, "Album receipt transition uses ambient pacing")
	album._receipt_age = 1.0
	var ink := album.create_tween()
	ink.tween_interval(1.0)
	album._ink_jobs[&"test"] = ink
	_expect(boot, "ambient", false, "Running album ink tween uses ambient pacing")
	ink.kill()
	album._ink_jobs.clear()
	var press := album.create_tween()
	press.tween_interval(1.0)
	album._press_jobs[&"test"] = press
	_expect(boot, "ambient", false, "Running album press tween uses ambient pacing")
	press.kill()
	album._press_jobs.clear()
	album._lamp_player.play(&"ambient_lamp")
	_expect(boot, "ambient", false, "Playing album lamp uses ambient pacing")
	album._lamp_player.pause()
	album._elapsed = 0.0
	album._texture_queue.assign([1])
	boot._modal_open = true
	_expect(boot, "still", false, "Open modal overrides active album ambient and busy states")
	boot._modal_open = false
	album._elapsed = 0.28
	album._texture_queue.clear()
	_expect(boot, "clock", false, "Album activity facts restore the quiet clock state")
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
	if boot._music_fade != null:
		boot._music_fade.kill()
	boot._voyage.stop()
	boot._orbit.stop()
	boot._voyage.stream = null
	boot._orbit.stream = null
	boot.queue_free()
	await process_frame
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS frame activity: Home, route, cold scan, album queue/scroll/clock")
	quit(0 if failures.is_empty() else 1)
