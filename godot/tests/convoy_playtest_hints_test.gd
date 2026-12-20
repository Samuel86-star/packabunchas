extends SceneTree

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var failures: Array[String] = []
var base := "/tmp/convoy-playtest-%d/attempt" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)
		printerr("FAIL: ", label)


func _run() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--cold":
		var cold = Attempt.open(args[1], 3)
		check(cold.playtest_hints_remaining() == 0 and cold.playtest_hint_reveals.size() == 3, "Real process exit retains level credits")
		check(cold.hint(3).layer == 3 and cold.playtest_hints_remaining() == 0, "Real cold restart can replay an already purchased clue")
		quit(0 if failures.is_empty() else 1)
		return
	DirAccess.make_dir_recursive_absolute(base.get_base_dir())
	var a = Attempt.open(base, 3)
	check(a.playtest_hints_remaining() == 3, "Fresh level starts with three")
	a.hint(1)
	a.hint(2)
	check(a.playtest_hints_remaining() == 3, "Non-actionable layers are free")
	var before: Dictionary = a.tracks.duplicate()
	var first: Dictionary = a.hint(3)
	check(first.layer == 3 and a.assisted and a.playtest_hints_remaining() == 2 and a.tracks == before, "Explicit valid reveal charges once and never edits geometry")
	check(a.hint(3) == first and a.playtest_hints_remaining() == 2, "Unchanged clue replays without charging")
	check(a.apply_stroke(first.cells, first.erase).changed, "Player must apply hint themselves")
	check(a.undo() and a.hint(3) == first and a.playtest_hints_remaining() == 2, "Undo cannot replenish or recharge same clue")
	for index in 3:
		var info: Dictionary = a.hint(3)
		check(info.layer == 3, "Three distinct steps remain available")
		check(a.apply_stroke(info.cells, info.erase).changed, "Hint is actionable")
	check(a.playtest_hints_remaining() == 0, "Three new clues exhaust credit")
	var record: Dictionary = a._record()
	var refused: Dictionary = a.hint(3)
	check(refused.layer == 0 and refused.cells.is_empty() and a._record() == record, "Fourth clue withheld without changing progress or hint ledger")
	check(a.restart() and a.playtest_hints_remaining() == 0, "Restart keeps exhausted allowance")
	check(a.hint(3) == first and a.playtest_hints_remaining() == 0, "Purchased clue can replay at zero after restart")
	var cold = Attempt.open(base, 3)
	check(cold.playtest_hints_remaining() == 0 and cold.hint(3) == first, "Cold load keeps credits and replay IDs")
	check(Attempt.open(base, 4).playtest_hints_remaining() == 3, "Levels have separate allowances")
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	cold = Attempt.open(base, 3)
	check(cold.restart(), "Flag-off restart remains normal")
	check(cold.hint(3).layer == 3 and cold.playtest_hint_reveals.size() == 3 and cold.save(), "Flag off preserves prior ledger and normal help")
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var output: Array = []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--log-file", base + "-cold.log", "--script", "res://tests/convoy_playtest_hints_test.gd", "--", "--cold", base], output, true)
	check(code == 0, "Cold worker succeeds: " + str(output))
	var finished = Attempt.open(base, 3)
	for op in Fixtures.audit("convoy", 3).routes:
		finished.apply_stroke(op.cells, op.get("erase", false))
	finished.trial()
	check(finished.finish_trial() and finished.persisted_clear and finished.first_outcome.assisted, "Quota leaves earned progress and honest assisted first-clear intact")
	var identity: String = finished.completion_id
	check(finished.consume_receipt(identity) and finished.restart() and finished.playtest_hints_remaining() == 0, "Signed replay preserves level exhaustion")
	finished = Attempt.open(base, 3)
	check(finished.persisted_clear and finished.first_outcome.completionId == identity and finished.first_outcome.assisted, "Replay keeps the original earned receipt and assistance facts")
	var broken = Attempt.open(base + "-refusal", 3)
	check(broken.save(), "Failure baseline")
	DirAccess.make_dir_absolute(broken._path + ".tmp")
	var facts: Dictionary = broken._record()
	refused = broken.hint(3)
	check(refused.layer == 0 and refused.cells.is_empty() and broken._record() == facts and broken.playtest_hints_remaining() == 3, "Failed save grants no clue and consumes no credit")
	DirAccess.remove_absolute(broken._path + ".tmp")
	check(broken.hint(3).layer == 3 and broken.playtest_hints_remaining() == 2, "Save retry grants exactly one")
	var stale = Attempt.open(base + "-refusal", 3)
	check(broken.restart() and broken.hint(1).layer == 1, "Current writer persists a new hint fact")
	check(stale.hint(3).layer == 0 and stale.playtest_hints_remaining() == 2, "Stale writer cannot reveal or double spend")
	var invalid: Dictionary = broken._record()
	invalid.playtest_hint_reveals.append(invalid.playtest_hint_reveals[0])
	check(not broken._valid_record(invalid), "Duplicate ledger IDs reject malformed record")
	var legacy: Dictionary = broken._record()
	legacy.version = 1
	legacy.erase("gesture")
	legacy.erase("playtest_hint_reveals")
	legacy.erase("playtest_hint_blocked")
	check(broken._valid_record(legacy), "Existing records remain readable")
	var damaged := FileAccess.open(broken._path, FileAccess.WRITE)
	damaged.store_string("preserve damaged source")
	damaged.close()
	var recovered = Attempt.open(base + "-refusal", 3)
	check(recovered.recovered and recovered.playtest_hints_remaining() == 0, "Uncertain backup cannot replenish allowance")
	check(recovered.save() and Attempt.open(base + "-refusal", 3).playtest_hints_remaining() == 0, "Conservative recovery survives reload")
	check(FileAccess.get_file_as_string(broken._path) == "preserve damaged source", "Recovery preserves original damaged bytes")
	var solved = Attempt.open(base + "-solved", 3)
	for op in Fixtures.audit("convoy", 3).routes:
		solved.apply_stroke(op.cells, op.get("erase", false))
	check(solved.hint(3).layer < 3 and solved.playtest_hints_remaining() == 3 and not solved.assisted, "Solved/no-action state never charges or marks concrete help")
	if args.size() == 1:
		await _capture(args[0])
	print("PASS convoy playtest hints" if failures.is_empty() else "FAIL convoy playtest hints")
	quit(0 if failures.is_empty() else 1)


func _capture(folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var view := SubViewport.new()
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board = Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	board.set_reduced_motion(true)
	board.set_process(false)
	for size in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = size
		board.begin(Attempt.open(base + "-capture-%d" % size.x, 5), false)
		board.fit(Rect2(0, 0, size.x, size.y - 34))
		await process_frame
		check(board.hint_label() == "提示" and board.attempt.playtest_hints_remaining() == 3, "Fresh playtest allowance is visible on the single Hint key")
		for index in 3:
			board._open_hint()
			check(not board._hint_step.is_empty() and board.attempt.playtest_hints_remaining() == 2 - index, "Gesture plays and consumes one playtest allowance")
			if index == 0:
				await _shot(view, board, folder.path_join("convoy-hint-%d.png" % size.x))
			var action: Dictionary = board.attempt.gesture.authorization.action
			board.attempt.gesture_mark_presented(board.attempt.gesture.authorization.id)
			board.attempt.apply_stroke(action.cells, action.erase)
			board._on_edit()
		board._open_hint()
		check(board._hint_step.is_empty() and board.hint_label() == "提示" and board.note_lines()[0] == "本局提示已用完", "Exhaustion visibly withholds a fourth gesture")
		await _shot(view, board, folder.path_join("convoy-exhausted-%d.png" % size.x))
	view.queue_free()
	await process_frame


func _shot(view: SubViewport, board: Control, path: String) -> void:
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var picture := view.get_texture().get_image()
	check(picture != null and picture.save_png(path) == OK, "Save actual hint screenshot")
	var marks: Dictionary = board.art.measurements()
	for key in ["note-first", "note-second", "key-group-Hint"]:
		if marks.has(key):
			check(marks[key].width <= marks[key].available, "Hint copy stays within original slot: " + key)
