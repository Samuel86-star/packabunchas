extends SceneTree
## Native transition ownership. No player save or preference paths are used.
const Boot := preload("res://app/boot.tscn")
const AudioTest := preload("res://tests/audio_test_support.gd")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _run() -> void:
	var original := quit_on_go_back
	quit_on_go_back = true
	var boot := Boot.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "chart_save_dir",
			"signal_save_path", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	boot.reduced_motion = true
	root.add_child(boot)
	if not await _until(func(): return boot.phase_name() == "home"):
		quit(1)
		return
	# Reduced motion must stay synchronous even when the handoff itself emits
	# a second request. No intermediate cut may claim the same input.
	var calls: Array[String] = []
	var cut := func():
		calls.append("cut")
		boot._change_route(func(): calls.append("nested"))
	var restored := func():
		_check(quit_on_go_back and not boot._shade.visible and boot._route_transition == null,
			"Completion runs after the native input gate has been released")
		calls.append("done")
	boot._change_route(cut, restored)
	_check(calls == ["cut", "done"], "Synchronous handoff accepts one request and completes exactly once")

	# Focus can change during the synchronous cut, between the two tweens.
	boot.reduced_motion = false
	calls.clear()
	var pause_at_cut := func():
		calls.append("cut")
		boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	boot._change_route(pause_at_cut, restored)
	_check(await _until(func(): return not boot._focused), "Focus changes during handoff")
	await create_timer(0.24).timeout
	_check(calls == ["cut"] and boot._shade.visible and is_equal_approx(boot._shade.color.a, 1.0),
		"The reveal stays frozen when focus is lost during the cut")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_check(await _until(func(): return boot._route_transition == null) and calls == ["cut", "done"],
		"Resuming finishes the same request once")

	# A real failure must restore the lobby, show one notice, then allow retry.
	var path := "res://assets/stations/signal.tres"
	var source := load(path)
	var broken := Resource.new()
	broken.take_over_path(path)
	boot._open_station(&"signal")
	boot._open_station(&"convoy")
	_check(await _until(func(): return boot._modal_open), "Failed entry shows its notice")
	_check(boot._stage.visible and not boot._shade.visible and not quit_on_go_back
		and boot._station_route == null and boot._route_transition == null, "Failure leaves only the modal in charge")
	source.take_over_path(path)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(not boot._modal_open and quit_on_go_back, "Dismissing failure restores Home Back")
	boot._open_station(&"signal")
	_check(await _until(func(): return boot._route_transition == null), "A repaired station can be retried")
	_check(boot._station_route != null and boot._station_route.station_key == &"signal"
		and not boot._modal_open and not quit_on_go_back, "Retry only enters the requested route")
	if boot._station_route != null:
		boot._leave_active_route()
		boot._leave_active_route()
		_check(await _until(func(): return boot._route_transition == null), "Return finishes")
		_check(boot._stage.visible and quit_on_go_back, "Duplicate return restores Home just once")

	# The owner can leave the tree without being freed. Its old tween must
	# never wake up and open a station if the same instance is attached again.
	boot._open_station(&"convoy")
	var previous: WeakRef = weakref(boot._route_transition)
	root.remove_child(boot)
	_check(boot._route_transition == null and not boot._shade.visible and quit_on_go_back,
		"Detaching releases the shade, input lock and OS Back")
	root.add_child(boot)
	await create_timer(0.40).timeout
	_check(previous.get_ref() == null and boot._station_route == null and boot._convoy_attempts.is_empty()
		and not boot._home.get_node("SettingsHit").disabled,
		"A retired fade cannot reopen a detached station")
	# Detach while preparation is suspended, not just while the fade is running.
	boot.reduced_motion = true
	boot._open_station(&"convoy")
	_check(await _until(func(): return boot._shade.color.a >= 0.999), "Convoy reaches the covered cut")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	for frame in 3:
		await process_frame
	previous = weakref(boot._route_transition)
	var count: int = boot._convoy_attempts.size()
	root.remove_child(boot)
	root.add_child(boot)
	for frame in 3:
		await process_frame
	_check(previous.get_ref() == null, "Retired preparation releases even before resume")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	boot._open_station(&"packing")
	for frame in 4:
		await process_frame
	_check(boot._on_packing and boot._station_route == null and boot._convoy_attempts.size() == count
		and not boot._modal_open and not boot._shade.visible and not quit_on_go_back,
		"A retired sliced load cannot resume, unlock Back or open a notice over another station")
	boot._leave_active_route()
	_check(boot._stage.visible and quit_on_go_back, "Reduced return stays synchronous after cancellation")
	_check(await AudioTest.free_and_wait(boot), "Transition fixture releases audio")
	quit_on_go_back = original
	for message in failures:
		print("FAIL: ", message)
	if failures.is_empty():
		print("PASS: synchronous reentry guard, failure dismissal, retry, duplicate return and detached transition")
	quit(0 if failures.is_empty() else 1)
