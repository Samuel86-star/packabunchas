extends SceneTree
## Exercise real read-only scans and a save while a cold Home scan is suspended.
const Journey := preload("res://app/home_journey.gd")
const Convoy := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Support := preload("res://tests/home_journey_boot_test.gd")
var failures: Array[String] = []
var checkpoints := 0
var slices := 0
var slice_started := 0
var longest_slice := 0
var cancel_after := 0

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)

func _checkpoint() -> bool:
	checkpoints += 1
	if cancel_after > 0 and checkpoints >= cancel_after:
		return false
	var elapsed := Time.get_ticks_usec() - slice_started
	longest_slice = maxi(longest_slice, elapsed)
	if elapsed >= 4000:
		slices += 1
		await process_frame
		slice_started = Time.get_ticks_usec()
	return true

func _until(condition: Callable) -> bool:
	var end := Time.get_ticks_msec() + 8000
	while not condition.call():
		if Time.get_ticks_msec() >= end:
			return false
		await process_frame
	return true

func _run() -> void:
	var folder := "user://home-slices-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(folder)
	var path := folder.path_join("convoy")
	var bytes := {}
	for id in range(1, 61):
		var a = Convoy.open(path, id)
		check(a.save(), "Seed real isolated convoy record")
		bytes[a._path] = FileAccess.get_file_as_bytes(a._path)
	var expected := Journey.scan_station(&"convoy", path)
	var journey := Journey.new("")
	slice_started = Time.get_ticks_usec()
	var timing := {}
	var actual := await journey.scan_current_sliced(&"convoy", path, _checkpoint, timing)
	check(actual == expected and slices > 1 and checkpoints == 61 + timing.reads.size()
		and timing.reads.has("convoy_model.gd") and timing.reads.has("convoy_hint_solver.gd")
		and timing.reads.has("convoy_attempt.gd") and timing.recordsMs >= timing.maxRecordMs,
		"Catalog and script dependencies yield before sixty records with identical scan results")
	print("HOME_SCAN slices=", slices, " maximum_slice_us=", longest_slice)
	var confirmed := journey._scan_details.duplicate(true)
	checkpoints = 0
	cancel_after = 6
	slice_started = Time.get_ticks_usec()
	check((await journey.scan_current_sliced(&"convoy", path, _checkpoint)).is_empty()
		and journey._scan_details == confirmed, "Cancellation cannot publish partial details")
	for file: String in bytes:
		check(FileAccess.get_file_as_bytes(file) == bytes[file], "Sliced and cancelled reads preserve source bytes")

	var long_path := folder.path_join("long-convoy")
	var long_attempt = Convoy.open("", 1)
	var cells: Array = preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells
	for step in 100:
		check(long_attempt.apply_stroke(cells).changed and long_attempt.restart(), "Create valid capped history")
	var long_file := ConfigFile.new()
	long_file.set_value(Convoy.SECTION, "attempt", long_attempt._record())
	check(long_file.save(long_path + ".c01.cfg") == OK, "Store isolated capped history")
	var broken_path := long_path + ".c02.cfg"
	var broken := FileAccess.open(broken_path, FileAccess.WRITE)
	broken.store_string("invalid record")
	broken.close()
	var long_bytes := FileAccess.get_file_as_bytes(long_path + ".c01.cfg")
	var bad_bytes := FileAccess.get_file_as_bytes(broken_path)
	cancel_after = 0
	slice_started = Time.get_ticks_usec()
	var long_result := await journey.scan_current_sliced(&"convoy", long_path, _checkpoint)
	check(long_result == Journey.scan_station(&"convoy", long_path) and long_result.active == 1 and long_result.damaged,
		"Long history and damaged neighbours retain the synchronous continuation semantics")
	check(FileAccess.get_file_as_bytes(long_path + ".c01.cfg") == long_bytes
		and FileAccess.get_file_as_bytes(broken_path) == bad_bytes,
		"Sliced validation preserves long and corrupt source bytes")
	check(journey.map_progress(&"convoy", 2, broken_path).is_empty(),
		"Damaged neighbours never publish usable map evidence")

	var boot: Control = load("res://app/boot.tscn").instantiate()
	Support.use_fixture(boot, folder)
	boot.journey_save_path = ""
	boot.reduced_motion = true
	root.add_child(boot)
	check(await _until(func(): return boot.phase_name() == "home"), "Isolated real Boot reaches Home")
	boot._journey = Journey.new(folder.path_join("journey.cfg"))
	boot._scan_journey_station(&"convoy")
	check(not boot._journey_summaries.has(&"convoy"), "Cold scan suspends before publishing")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	for frame in 3:
		await process_frame
	check(not boot._journey_summaries.has(&"convoy"), "Backgrounding keeps the suspended scan unpublished")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check(await _until(func(): return boot._journey_summaries.has(&"convoy")), "Foreground resumes the same scan")
	check(boot._journey_summaries.convoy == expected, "Resumed scan preserves the full summary")
	check(await boot._wechat_open_convoy_attempts() and boot._convoy_attempts.is_empty()
		and boot._convoy_released_progress.size() == 60, "A verified map needs no second set of sixty histories")
	var selected := boot._open_convoy_attempt(1) as RefCounted
	check(selected.started and not boot._convoy_released_progress.has(1)
		and boot._convoy_attempts.size() == 1, "Selected board goes through the full validator")
	boot._convoy_released_progress.clear()

	boot._journey_summaries.erase(&"convoy")
	boot._scan_journey_station(&"convoy")
	var old_token: int = boot._journey_scan_tokens.convoy
	check(boot._enter_station(&"convoy"), "Enter the real route during a suspended Home scan")
	for frame in 3:
		await process_frame
	check(not boot._journey_summaries.has(&"convoy"), "Station entry pauses the in-flight Home scan")
	var attempt: RefCounted = boot._convoy_attempts[1]
	var stroke: Array = preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells
	check(attempt.apply_stroke(stroke).ok, "Persist a real edit while Home is covered")
	check(boot._journey_scan_tokens.convoy > old_token, "Verified play invalidates the old scan")
	boot._close_station_route()
	check(await _until(func(): return boot._journey_summaries.has(&"convoy") and boot._journey_summaries.convoy.active == 1), "Returning publishes the newly saved continuation")
	check(boot._journey_summaries.convoy == Journey.scan_station(&"convoy", path),
		"A superseded scan cannot overwrite the return summary")
	for frame in 3:
		await process_frame
	check(boot._home.station_tag_text(&"convoy") == "续玩第 1 关", "The saved continuation remains visible after older work resumes")
	# If another return interrupts a multi-level rescan, the latest single save
	# alone cannot account for the change to the first level.
	check(boot._enter_station(&"convoy"), "Reopen the station to edit two levels")
	attempt = boot._open_convoy_attempt(1)
	var second: RefCounted = boot._open_convoy_attempt(2)
	var next_stroke: Array = preload("res://tests/ch1_fixtures.gd").audit("convoy", 2).routes[0].cells
	check(attempt.undo() and second.apply_stroke(next_stroke).changed, "Change two independent saves")
	boot._close_station_route()
	check(boot._enter_station(&"convoy") and boot._open_convoy_attempt(2).undo(), "Cancel the pending rescan with a save on the same second level")
	boot._close_station_route()
	var after_edits := Journey.scan_station(&"convoy", path)
	check(await _until(func(): return boot._journey_summaries.convoy == after_edits),
		"A cancelled multi-level refresh still picks up the first level on the next return")
	boot.queue_free()
	await process_frame
	await create_timer(0.5).timeout
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: sliced scan parity, cancellation, byte protection, background resume and save during station entry")
	quit(0 if failures.is_empty() else 1)
