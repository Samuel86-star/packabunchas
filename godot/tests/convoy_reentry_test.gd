extends SceneTree
## Released map summaries are read-only evidence, never playable save objects.
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const Support := preload("res://tests/home_journey_boot_test.gd")
var failures: Array[String] = []

# Deterministically model an external replacement immediately after the exact
# ownership check. The production summary must describe the checked bytes.
class ReplaceAfterCheck:
	extends "res://scenes/starport-convoy/convoy_attempt.gd"
	var replacement := PackedByteArray()
	func can_release() -> bool:
		var safe := super.can_release()
		if safe and not replacement.is_empty():
			var file := FileAccess.open(_path, FileAccess.WRITE)
			file.store_buffer(replacement)
			file.close()
			replacement = PackedByteArray()
		return safe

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
	check(file.save(path) == OK, "Write isolated native save")

func _bytes(path: String, content: PackedByteArray) -> void:
	var file := FileAccess.open(path, FileAccess.WRITE)
	check(file != null, "Open isolated replacement")
	if file != null:
		file.store_buffer(content)
		file.close()

func _solve(a: RefCounted, sign: bool) -> void:
	for stroke: Dictionary in Fixtures.audit("convoy", int(a.level.id)).routes:
		check(a.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "Seed a real authored completion")
	check(a.trial().status == "success" and a.finish_trial(), "Seed a verified finish")
	if sign:
		check(a.consume_receipt(a.completion_id), "Seed a signed result")

func _catalog(folder: String, pending := false) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	for id in range(1, 61):
		var a = Attempt.open("", id)
		if id == 1 or (pending and id == 3):
			_solve(a, id == 1)
		_write(folder.path_join("convoy.c%02d.cfg" % id), a._record())

func _boot(folder: String) -> Control:
	var boot: Control = load("res://app/boot.tscn").instantiate()
	Support.use_fixture(boot, folder)
	boot.journey_save_path = ""
	boot.reduced_motion = true
	root.add_child(boot)
	check(await _until(func(): return boot.phase_name() == "home"), "Isolated native Home opens")
	return boot

func _leave(boot: Control) -> void:
	boot._close_station_route()
	check(await _until(func(): return not boot._convoy_release_pending), "Deferred release completes")
	await process_frame

func _states(boot: Control) -> Array:
	var result := []
	for id in range(1, 61):
		result.append(boot._station_route.level_state(id))
	return result

func _sparse_map(folder: String) -> void:
	var boot := await _boot(folder)
	boot._open_station(&"convoy")
	check(await _until(func(): return boot._route_transition == null and boot._station_route != null),
		"Empty public route finishes its covered preparation")
	check(boot._convoy_attempts.is_empty() and boot._convoy_released_progress.is_empty()
		and boot._station_route.level_state(1) == &"current", "Empty map needs no attempt IDs, hint solvers or trusted records")
	for id in range(2, 61):
		check(boot._station_route.level_state(id) in [&"locked", &"locked_checkpoint"], "Unplayed C%02d stays locked" % id)
	var signed = Attempt.open("", 1)
	_solve(signed, true)
	_write(boot.convoy_save_path + ".c01.cfg", signed._record())
	boot._sync_convoy_route()
	check(boot._convoy_attempts.is_empty() and boot._station_route.level_state(1) == &"current",
		"An ordinary progress signal keeps the current map snapshot")
	await _leave(boot)
	check(boot._enter_station(&"convoy") and boot._convoy_attempts.size() == 1
		and boot._station_route.level_state(2) == &"current", "Re-entry finds a newly created primary and skips only absent files")
	var empty: String = boot.convoy_save_path + ".c02.cfg"
	_bytes(empty, PackedByteArray())
	check(boot._open_convoy_board(2) and boot._convoy_attempts.size() == 2
		and boot._convoy_board.attempt.recovered and boot._convoy_board.attempt._path == empty + ".recovery",
		"Selection fully validates a new zero-byte file even when the map saw no file")
	check(FileAccess.file_exists(empty) and FileAccess.get_file_as_bytes(empty).is_empty(), "The empty primary stays intact")
	boot._return_to_convoy_route({})
	await _leave(boot)
	check(boot._convoy_attempts.size() == 1 and boot._convoy_attempts.has(2),
		"The unresolved board remains owned without materializing unopened neighbours")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Sparse map fixture releases audio")


func _reentry(folder: String) -> void:
	_catalog(folder)
	var boot := await _boot(folder)
	check(boot._enter_station(&"convoy") and boot._convoy_attempts.size() == 60, "First synchronous entry fully validates all saves")
	var expected := _states(boot)
	var original := FileAccess.get_file_as_bytes(boot.convoy_save_path + ".c01.cfg")
	var weak: WeakRef = weakref(boot._convoy_attempts[1])
	await _leave(boot)
	check(boot._convoy_attempts.is_empty() and weak.get_ref() == null and boot._convoy_released_progress.size() == 60,
		"Safe release keeps no live attempts")
	for record: Dictionary in boot._convoy_released_progress.values():
		check(record.size() == 4 and record.path is String and record.sha256 is String and record.sha256.length() == 64
			and record.cleared is bool and record.started is bool, "Map evidence holds only path, digest and progress flags")
		check(record.sha256 == FileAccess.get_sha256(record.path), "Released digest identifies the verified native record")
	for round in 3:
		boot._open_station(&"convoy")
		check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Public native re-entry finishes")
		check(boot._convoy_attempts.is_empty() and _states(boot) == expected, "Unchanged map re-entry does not reconstruct any attempts")
		boot._sync_convoy_route()
		check(boot._convoy_attempts.is_empty() and _states(boot) == expected, "Progress synchronization preserves unloaded levels")
		await _leave(boot)
		check(boot._convoy_released_progress.size() == 60, "A map-only departure keeps evidence for every unopened level")
	check(boot._enter_station(&"convoy"), "Synchronous re-entry also accepts verified map evidence")
	var changed = Attempt.open("", 2)
	var stroke: Dictionary = Fixtures.audit("convoy", 2).routes[0]
	check(changed.apply_stroke(stroke.cells, stroke.get("erase", false)).changed, "Create a newer valid external board")
	changed.hint(1)
	var legacy: Dictionary = changed._record()
	legacy.version = 1
	legacy.gesture.version = 1
	legacy.tracks = changed.tracks
	legacy.history = changed.history
	_write(boot.convoy_save_path + ".c02.cfg", legacy)
	check(boot._open_convoy_board(2), "Selecting an externally changed current level remains possible")
	check(boot._convoy_attempts.size() == 1 and boot._convoy_board.attempt.tracks == changed.level.initial
		and boot._convoy_board.attempt.history.is_empty() and boot._convoy_board.attempt.hint_seen == 1
		and not boot._convoy_board.attempt.recovered, "Selection validates the newest ledger and drops its old board")
	check(not boot._convoy_released_progress.has(2), "A selected live attempt supersedes its old summary")
	boot._return_to_convoy_route({})
	await _leave(boot)
	check(boot._convoy_released_progress.size() == 60, "One selected level merges back without dropping the other 59")
	check(boot._enter_station(&"convoy"), "Map displays the signed first level before a second external write")
	var reset = Attempt.open("", 1)
	_write(boot.convoy_save_path + ".c01.cfg", reset._record())
	check(not boot._open_convoy_board(2) and boot._station_route.level_state(1) == &"current"
		and boot._station_route.level_state(2) == &"locked",
		"Selection revalidates changed prerequisites before opening a formerly reachable board")
	check(boot._convoy_attempts.size() == 2, "Only the selected and externally changed prerequisite are reconstructed")
	await _leave(boot)
	_bytes(boot.convoy_save_path + ".c01.cfg", original)
	check(boot._enter_station(&"convoy") and _states(boot) == expected, "Restored bytes restore signed progress through full validation")
	await _leave(boot)
	# No active object is switched to a new source: all prior saves are released.
	boot.convoy_save_path = folder.path_join("different-source")
	check(boot._enter_station(&"convoy") and boot._convoy_attempts.size() == 60
		and boot._station_route.level_state(1) == &"current", "A different source cannot inherit the previous path's clear")
	for a: RefCounted in boot._convoy_attempts.values():
		check(a._path.begins_with(boot.convoy_save_path + ".c") and not a.started and not a.route_cleared,
			"Every first read belongs to the new missing source")
	await _leave(boot)
	check(boot._convoy_attempts.size() == 60 and boot._convoy_released_progress.is_empty(), "Missing unsaved attempts stay live without cached progress")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Re-entry fixture releases audio")

func _edit_snapshot(folder: String) -> void:
	_catalog(folder)
	var stroke: Dictionary = Fixtures.audit("convoy", 2).routes[0]
	var boot := await _boot(folder)
	check(boot._enter_station(&"convoy"), "Prime the editable snapshot")
	await _leave(boot)
	check(boot._enter_station(&"convoy") and boot._open_convoy_board(2), "Open a fresh board beside the cached map")
	var active: RefCounted = boot._convoy_board.attempt
	var original := FileAccess.get_file_as_bytes(active._path)
	check(active.apply_stroke(stroke.cells, stroke.get("erase", false)).changed, "Seed one undoable local edit")
	var path: String = boot.convoy_save_path + ".c60.cfg"
	var changed_bytes := FileAccess.get_file_as_bytes(path)
	changed_bytes[0] = 123
	_bytes(path, changed_bytes)
	boot._convoy_board._undo()
	check(active.history.is_empty() and active.tracks == active.level.initial
		and FileAccess.get_file_as_bytes(active._path) == original, "A real board Undo changes no save bytes")
	check(boot._convoy_attempts.size() == 1 and boot._convoy_released_progress.has(60),
		"Editing uses the current map snapshot without reopening unrelated changed files")
	boot._return_to_convoy_route({})
	check(boot._convoy_attempts.size() == 2 and boot._convoy_attempts[60].recovered
		and not boot._convoy_released_progress.has(60), "Returning to the map revalidates the externally changed record")
	check(FileAccess.get_file_as_bytes(path) == changed_bytes, "Map revalidation preserves the corrupted external bytes")
	await _leave(boot)
	check(boot._convoy_attempts.size() == 1 and boot._convoy_attempts.has(60), "The recovered neighbour remains live after normal edits release")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Edit snapshot fixture releases audio")

func _external_change(folder: String, mode: String) -> void:
	_catalog(folder)
	var boot := await _boot(folder)
	check(boot._enter_station(&"convoy"), "Prime the isolated external-change source")
	var path: String = boot.convoy_save_path + ".c01.cfg"
	var before := FileAccess.get_file_as_bytes(path)
	await _leave(boot)
	var after := before.duplicate()
	match mode:
		"same_length":
			after[0] = 123 # Same byte count, malformed section opener.
			_bytes(path, after)
		"zero":
			after = PackedByteArray()
			_bytes(path, after)
		"missing":
			check(DirAccess.remove_absolute(path) == OK, "Delete the cached primary")
		"recreated":
			check(DirAccess.remove_absolute(path) == OK, "Delete before identical replacement")
			_bytes(path, before)
	check(boot._enter_station(&"convoy"), "External mutation is resolved by the ordinary read path")
	if mode == "recreated":
		check(boot._convoy_attempts.is_empty() and boot._station_route.level_state(1) == &"complete",
			"An identical replacement may reuse only its read-only progress")
		check(boot._open_convoy_board(1) and boot._convoy_attempts.size() == 1
			and boot._convoy_board.attempt.route_cleared and not boot._convoy_board.attempt.completed
			and boot._convoy_board.attempt.history.is_empty() and FileAccess.get_file_as_bytes(path) == before,
			"Replay of an identical replacement opens a fresh attempt and leaves the signed clear intact")
		boot._return_to_convoy_route({})
	else:
		check(boot._convoy_attempts.size() == 1 and not boot._convoy_released_progress.has(1)
			and boot._station_route.level_state(1) == &"current",
			"Changed, empty and missing primary files invalidate old map progress")
		var a: RefCounted = boot._convoy_attempts[1]
		check(not a.route_cleared and (a.recovered if mode != "missing" else not a.started), "Existing recovery or missing-save contract is preserved")
		if mode != "missing":
			check(FileAccess.get_file_as_bytes(path) == after, "Read-only map fallback preserves corrupt/zero-byte originals")
	await _leave(boot)
	if mode != "recreated":
		check(boot._convoy_attempts.size() == 1 and not boot._convoy_released_progress.has(1), "Unresolved objects cannot acquire a trusted summary")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "External-change fixture releases audio")

func _release_race(folder: String) -> void:
	_catalog(folder)
	var boot := await _boot(folder)
	check(boot._enter_station(&"convoy"), "Prime an externally replaced signed result")
	var race := ReplaceAfterCheck.new(boot.convoy_save_path, 1)
	var expected_digest := FileAccess.get_sha256(race._path)
	race.replacement = "external replacement after ownership check".to_utf8_buffer()
	boot._convoy_attempts[1] = race
	await _leave(boot)
	check(boot._convoy_released_progress[1].sha256 == expected_digest
		and FileAccess.get_sha256(race._path) != expected_digest,
		"Released summary hashes only the original checked bytes, not a later replacement")
	check(boot._enter_station(&"convoy") and boot._convoy_attempts[1].recovered
		and not boot._convoy_attempts[1].route_cleared and not boot._convoy_released_progress.has(1),
		"A write between ownership check and release cannot inherit trusted map progress")
	check(FileAccess.get_file_as_string(race._path) == "external replacement after ownership check",
		"The replacement stays untouched through summary invalidation")
	await _leave(boot)
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Release-race fixture releases audio")

func _pending(folder: String) -> void:
	_catalog(folder, true)
	var boot := await _boot(folder)
	check(boot._enter_station(&"convoy"), "Read an unsigned completion beside safe saves")
	var pending: RefCounted = boot._convoy_attempts[3]
	var receipt: Dictionary = pending.completion_receipt()
	var opening: Array = boot._wechat_station_board_paths(&"convoy", 2)
	var restoring: Array = boot._wechat_station_board_paths(&"convoy", 3)
	for suffix in ["convoy_dispatch_track@2x.png", "convoy_dispatch_seal@2x.png",
			"convoy_cart_mint_happy@2x.png", "convoy_cart_coral_happy@2x.png", "convoy_cart_nebula_happy@2x.png"]:
		var path: String = "res://assets/convoy-play/" + suffix
		check(path not in opening and path in restoring, "Only a pending receipt needs " + suffix + " on entry")
	check(boot._convoy_attempts[3] == pending and pending.completion_receipt() == receipt,
		"Planning texture reads cannot consume or replace a pending receipt")
	await _leave(boot)
	check(boot._convoy_attempts.size() == 1 and boot._convoy_attempts[3] == pending
		and boot._convoy_released_progress.size() == 59 and not boot._convoy_released_progress.has(3),
		"An unconsumed first-clear keeps its live owner beside released summaries")
	check(boot._enter_station(&"convoy") and boot._convoy_attempts.size() == 1
		and pending.completion_receipt() == receipt, "Re-entry preserves the original pending receipt identity")
	await _leave(boot)
	check(pending.consume_receipt(receipt.completionId), "The retained pending owner can finish signing")
	check(boot._enter_station(&"convoy"), "The newly signed owner remains current")
	await _leave(boot)
	check(boot._convoy_attempts.is_empty() and boot._convoy_released_progress.size() == 60, "Only the newly confirmed signing permits summary release")
	check(await preload("res://tests/audio_test_support.gd").free_and_wait(boot), "Pending fixture releases audio")

func _run() -> void:
	var folder := "user://convoy-reentry-%d" % OS.get_process_id()
	await _sparse_map(folder.path_join("sparse"))
	await _reentry(folder.path_join("normal"))
	await _edit_snapshot(folder.path_join("editing"))
	for mode: String in ["same_length", "zero", "missing", "recreated"]:
		await _external_change(folder.path_join(mode), mode)
	await _release_race(folder.path_join("release-race"))
	await _pending(folder.path_join("pending"))
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: verified map-only re-entry, lazy board validation, changed paths/bytes, zero/missing/recreated saves and retained receipt ownership")
	quit(0 if failures.is_empty() else 1)
