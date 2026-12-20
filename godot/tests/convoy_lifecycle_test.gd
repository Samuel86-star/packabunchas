extends SceneTree
## Real native entry, durable release and conservative recovery/retry retention.
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const Support := preload("res://tests/home_journey_boot_test.gd")
var failures: Array[String] = []

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)

func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 12000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true

func _write(path: String, record: Dictionary) -> void:
	var file := ConfigFile.new()
	file.set_value(Attempt.SECTION, "attempt", record)
	check(file.save(path) == OK, "Write isolated record")

func _history_validation(folder: String) -> void:
	for id in range(1, 61):
		var a = Attempt.open("", id)
		var stroke: Dictionary = Fixtures.audit("convoy", id).routes[0]
		for index in 100:
			check(a.apply_stroke(stroke.cells, stroke.get("erase", false)).changed and a.restart(), "Valid history C%02d" % id)
		var record: Dictionary = a._record()
		record.version = 1
		record.gesture.version = 1
		record.history = a.history.duplicate(true)
		_write(folder.path_join("convoy") + ".c%02d.cfg" % id, record)
		check(record.history.size() == 200 and a._valid_record(record), "Every capped history still replays C%02d" % id)
		for index in [0, 1, 198, 199]:
			var bad: Dictionary = record.duplicate(true)
			bad.truncated = true
			bad.history[index].tracks["999,999"] = 1
			check(not a._valid_record(bad), "Invalid tracks rejected for edit/restart at history boundaries C%02d" % id)
		var bad_action: Dictionary = record.duplicate(true)
		bad_action.history[198].action.cells = [[999, 999]]
		check(not a._valid_record(bad_action), "Late forged action remains rejected C%02d" % id)

func _release_boundaries(folder: String) -> void:
	var base := folder.path_join("boundaries")
	var a = Attempt.open(base, 1)
	check(not a.can_release(), "An unsaved attempt stays owned")
	check(a.save() and a.can_release(), "Verified durable neutral state can release")
	var original: PackedByteArray = a._disk_bytes
	a.hint_seen = 1
	check(not a.can_release(), "Unwritten help facts stay owned even if save_ok is stale")
	a.hint_seen = 0
	check(a.can_release(), "Exact confirmed state can release again")
	a.trial()
	check(not a.can_release(), "A failure trial keeps its replay state")
	a.last_trial = {}
	a.gesture.pending = {"phase": "waiting"}
	check(not a.can_release(), "Waiting commercial order stays owned")
	a.gesture.pending = {"phase": "earned"}
	check(not a.can_release(), "Earned hint stays owned")
	a.gesture.pending = {}
	a.gesture.authorization = {"presented": true, "completed": true}
	check(not a.can_release(), "Even presented authorization remains owned")
	a.gesture.authorization = {}
	DirAccess.make_dir_absolute(a._path + ".tmp")
	check(not a.save() and not a.can_release(), "Write failure retains retry state")
	DirAccess.remove_absolute(a._path + ".tmp")
	check(a.save() and a.can_release(), "Successful retry restores release eligibility")
	var foreign := FileAccess.open(a._path, FileAccess.WRITE)
	foreign.store_string("foreign bytes")
	foreign.close()
	check(not a.can_release() and FileAccess.get_file_as_string(a._path) == "foreign bytes", "Ownership probe never changes foreign bytes")
	var recovered = Attempt.open(base, 1)
	check(recovered.recovered and not recovered.can_release(), "Recovery branches remain resident")
	check(recovered.save() and not recovered.can_release(), "A persisted recovery still preserves recovery context")
	check(FileAccess.get_file_as_string(a._path) == "foreign bytes", "Recovery keeps damaged main intact")
	var cleared = Attempt.open(folder.path_join("receipt"), 1)
	for stroke: Dictionary in Fixtures.audit("convoy", 1).routes:
		cleared.apply_stroke(stroke.cells, stroke.get("erase", false))
	cleared.trial()
	check(cleared.finish_trial() and not cleared.can_release(), "Pending signed result stays owned")
	var receipt: Dictionary = cleared.completion_receipt()
	check(cleared.consume_receipt(receipt.completionId) and cleared.can_release(), "Durable signed result can release")
	var cold = Attempt.open(folder.path_join("receipt"), 1)
	check(cold.completion_receipt() == cleared.completion_receipt() and cold.receipt_consumed,
		"Released signed identity survives cold restore")
	check(not original.is_empty(), "Baseline is a genuine serialized save")

func _memory_only(folder: String) -> void:
	var base := folder.path_join("unsaved")
	var a = Attempt.open(base, 6)
	var events := []
	a.verified_play_saved.connect(func(): events.append(true))
	check(a.apply_stroke([[3, 0]], true).changed and a.tracks != a.level.initial, "C06 removes a real starter track")
	var edited: Dictionary = a.tracks.duplicate()
	check(a.trial().status == "failure" and not a.finish_trial(), "A failed trial remains local")
	check(a.restart() and a.undo() and a.tracks == edited, "In-session restart is still a single undoable edit")
	check(a.undo() and a.tracks == a.level.initial and a.apply_stroke([[3, 0]], true).changed,
		"Ordinary undo and erase remain available on a fresh level")
	a.discard_session()
	check(a.tracks == a.level.initial and not a.undo() and a.last_trial.is_empty()
		and a.trial_tracks.is_empty() and a._revision == 0 and events.is_empty() and not a.started,
		"Leaving discards geometry and trial snapshots without updating Home")
	for suffix in ["", ".confirmed", ".tmp", ".confirmed.tmp"]:
		check(not FileAccess.file_exists(a._path + suffix), "No save or temporary file for ordinary play: " + suffix)

func _native_lifecycle(folder: String) -> void:
	var base := folder.path_join("convoy")
	var bytes := FileAccess.get_file_as_bytes(base + ".c01.cfg")
	var boot: Control = load("res://app/boot.tscn").instantiate()
	Support.use_fixture(boot, folder)
	boot.journey_save_path = ""
	boot.reduced_motion = true
	root.add_child(boot)
	check(await _until(func(): return boot.phase_name() == "home"), "Native boot reaches Home")
	boot._open_station(&"convoy")
	check(boot._route_transition != null, "Native entry owns input before reading saves")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	for frame in 3:
		await process_frame
	check(boot._convoy_attempts.is_empty(), "Backgrounding pauses the covered native load")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	var partial := false
	var deadline := Time.get_ticks_msec() + 12000
	while boot._route_transition != null and Time.get_ticks_msec() < deadline:
		if not partial and boot._convoy_attempts.size() > 0 and boot._convoy_attempts.size() < 60:
			partial = true
			boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			var loaded: int = boot._convoy_attempts.size()
			for frame in 3:
				await process_frame
			check(boot._convoy_attempts.size() == loaded and boot._route_transition != null,
				"Backgrounding mid-load preserves its next unread record and input cover")
			boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		await process_frame
	check(partial and boot._convoy_attempts.size() == 60 and boot._station_route != null,
		"Native entry yields between records and publishes a full route")
	check(boot._open_convoy_board(1), "Open the validated board")
	var first: RefCounted = boot._convoy_attempts[1]
	var weak: WeakRef = weakref(first)
	check(first.history.is_empty() and not first.undo() and not first.recovered and first.can_release(),
		"Native entry validates and drops the complete 200-step legacy history")
	var stroke: Array = Fixtures.audit("convoy", 1).routes[0].cells
	check(first.apply_stroke(stroke).changed and not first.can_release(), "A live edit stays owned until explicit exit")
	var layout: Dictionary = first.tracks.duplicate()
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await process_frame
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	boot._convoy_board.target("Settings").pressed.emit()
	check(boot._modal_open, "Settings opens over the active attempt")
	boot._settings._actions[&"resume"].pressed.emit()
	check(not boot._modal_open and first.tracks == layout and first.history.size() == 1
		and boot._convoy_board.attempt == first, "Background and settings preserve this session's edits and undo")
	boot._return_to_convoy_route({})
	check(boot._open_convoy_board(1) and boot._convoy_board.attempt.tracks == first.level.initial
		and not boot._convoy_board.attempt.undo() and FileAccess.get_file_as_bytes(first._path) == bytes,
		"Returning immediately through the map discards the board without changing the old save")
	boot._return_to_convoy_route({})
	first = null
	boot._close_station_route()
	check(boot._stage.visible and boot._convoy_release_pending, "Home is visible before deferred cleanup")
	check(await _until(func(): return boot._convoy_attempts.size() > 0 and boot._convoy_attempts.size() < 60), "Long-history release spans frames")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var resident: int = boot._convoy_attempts.size()
	for frame in 3:
		await process_frame
	check(boot._convoy_attempts.size() == resident, "Backgrounding pauses deferred release")
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	var retained: RefCounted = boot._convoy_attempts[60]
	check(boot._enter_station(&"signal"), "Another station can interrupt cleanup")
	for frame in 3:
		await process_frame
	check(boot._convoy_attempts.size() == resident, "A superseded sweep stops before another station's loading")
	boot._close_station_route()
	boot._open_station(&"convoy")
	check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Immediate native re-entry completes")
	check(boot._convoy_attempts[60] == retained and boot._convoy_attempts.size() == resident, "Interrupted cleanup preserves objects adopted on re-entry")
	boot._close_station_route()
	boot._open_station(&"convoy")
	check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Immediate same-station re-entry completes")
	check(boot._convoy_attempts[60] == retained and boot._convoy_attempts.size() == resident, "A deferred old sweep cannot erase immediate re-entry's attempts")
	retained = null
	boot._close_station_route()
	check(await _until(func(): return not boot._convoy_release_pending), "Later departure finishes cleanup")
	await process_frame
	check(boot._convoy_attempts.is_empty() and boot._convoy_board == null and weak.get_ref() == null,
		"Safe departure releases attempts and the board's final reference")
	check(FileAccess.get_file_as_bytes(base + ".c01.cfg") == bytes, "Safe release is read-only")
	for round in 2:
		boot._open_station(&"convoy")
		check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Re-enter through native sliced path")
		check(boot._convoy_attempts.is_empty() and boot._convoy_released_progress.size() == 60,
			"Re-entry reuses only verified map evidence for released levels")
		check(boot._open_convoy_board(1), "Reopen released board")
		check(boot._convoy_attempts.size() == 1, "Opening one board does not reconstruct the other 59 histories")
		var attempt: RefCounted = boot._convoy_attempts[1]
		check(attempt.history.is_empty() and not attempt.undo() and attempt.save_ok, "Released boards cannot restore old edits")
		check(attempt.apply_stroke(stroke).changed and attempt.restart() and attempt.undo()
			and attempt.tracks == layout, "Fresh edits can restart and undo in this session")
		boot._return_to_convoy_route({})
		check(attempt.tracks == attempt.level.initial and attempt.history.is_empty()
			and FileAccess.get_file_as_bytes(attempt._path) == bytes, "Repeated exit preserves every original byte")
		boot._close_station_route()
		check(await _until(func(): return not boot._convoy_release_pending), "Safe return cleanup finishes")
		await process_frame
		check(boot._convoy_attempts.is_empty(), "Repeated safe returns do not accumulate attempts")
	# Board retry references are retained even after another save has succeeded.
	check(boot._enter_station(&"convoy") and boot._open_convoy_board(1), "Open isolated retry board")
	var retry: RefCounted = boot._convoy_attempts[1]
	boot._convoy_board._hint_retry_layer = 3
	boot._return_to_convoy_route({})
	boot._close_station_route()
	check(await _until(func(): return not boot._convoy_release_pending), "Retry-aware cleanup finishes")
	check(boot._convoy_attempts.get(1) == retry and is_instance_valid(boot._convoy_board), "A visible retry's attempt and board remain paired")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Native audio resources settle")

func _run() -> void:
	var folder := "user://convoy-lifecycle-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(folder)
	_history_validation(folder)
	_memory_only(folder)
	_release_boundaries(folder)
	await _native_lifecycle(folder)
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: capped history validation, native sliced entry, pause/resume, safe release and conservative retry/recovery retention")
	quit(0 if failures.is_empty() else 1)
