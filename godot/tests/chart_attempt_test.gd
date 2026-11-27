extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
var failures: Array[String] = []
var catalog: Dictionary = {}
var fixture := "/tmp/chart-attempt-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func make(id: String = "J04", path: String = ""):
	return Attempt.new(path, catalog[id], "chart:" + id)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var source := args[0] if not args.is_empty() else ProjectSettings.globalize_path("res://../assets/art/journal-source/play/star-chart-puzzle/cut-config.json")
	catalog = JSON.parse_string(FileAccess.get_file_as_string(source)).puzzles
	DirAccess.make_dir_recursive_absolute(fixture)
	_rules()
	_hints()
	_progress()
	_corruption()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: chart authored rules, invalid drops, full undo/restart, paging, explicit hints, completion receipts, resume, failed/stale/corrupt save isolation")
	quit(0 if failures.is_empty() else 1)


func solve(a) -> void:
	while not a.candidates().is_empty():
		a.change_page(1)
		var id: String = a.page_pieces()[0]
		a.select(id)
		while a.turns[id] != 0:
			a.rotate()
		var piece: Dictionary = a.piece(id)
		check(a.release_piece(id, int(piece.row), int(piece.col)).ok, "Solve " + id)


func _rules() -> void:
	var a = make()
	check(a.placed.size() == 6 and a.page_pieces() == ["J04-r2c1", "J04-r3c1", "J04-r2c0"], "Authored preset and tray order")
	var id: String = a.page_pieces()[0]
	var target: Dictionary = a.piece(id)
	a.select(id)
	a.rotate()
	var before: Dictionary = a._board()
	check(a.release_piece(id, -1, -1).reason == "outside", "Outside has no orientation diagnostic")
	check(a.release_piece(id, 0, 0).reason == "occupied", "Occupied slot outranks orientation")
	check(a.release_piece(id, 3, 0).reason == "wrong-slot", "Wrong slot has no orientation diagnostic")
	check(a.release_piece(id, int(target.row), int(target.col)).reason == "wrong-turn", "Only exact empty target diagnoses orientation")
	check(a._board() == before and a.history.is_empty(), "Rejected releases preserve page, selection, every turn and history")
	check(not a.select(a.placed[0]), "Preset is fixed")
	check(a.change_page(2) and a.selected.is_empty() and a.turns[id] == 1, "Leave page clears selection but retains orientation")
	check(a.change_page(1) and a.selected.is_empty() and not a.rotate(), "Returning page never reselects")
	a.select(id)
	check(not a.change_page(1) and a.selected == id, "Same-page gesture does not clear selection")
	for i in 3:
		a.rotate()
	var before_snap: Dictionary = a._board()
	check(a.release_piece(id, int(target.row), int(target.col)).ok, "Valid placement")
	var other: String = a.page_pieces()[0]
	a.select(other)
	a.rotate()
	check(a.undo() and a._board() == before_snap, "Undo snapshot restores later rotations of other pieces")
	a.release_piece(id, int(target.row), int(target.col))
	var prior: Dictionary = a._board()
	var prior_history: Array = a.history.duplicate(true)
	a.restart()
	check(a.placed == catalog.J04.preset and a.history.size() == prior_history.size() + 1, "Restart creates one undo record")
	var new_id: String = a.page_pieces()[0]
	var new_piece: Dictionary = a.piece(new_id)
	a.release_piece(new_id, int(new_piece.row), int(new_piece.col))
	check(a.undo() and a.placed == catalog.J04.preset, "Undo new placement before undoing restart")
	check(a.undo() and a._board() == prior and a.history == prior_history, "Undo restart restores previous board and history")
	var large = make("J21")
	large.change_page(7)
	var tail: String = large.page_pieces()[0]
	large.select(tail)
	var tail_piece: Dictionary = large.piece(tail)
	large.release_piece(tail, int(tail_piece.row), int(tail_piece.col))
	tail = large.page_pieces()[0]
	tail_piece = large.piece(tail)
	large.release_piece(tail, int(tail_piece.row), int(tail_piece.col))
	check(large.page == 6 and large.page_count() == 6, "Empty last page falls back after compaction")
	large.drag_active = true
	check(not large.change_page(5) and not large.rotate() and not large.undo() and large.advance_hint().is_empty(), "Held drag locks controls")
	large.drag_active = false
	large.obscured = true
	check(not large.select(large.page_pieces()[0]) and not large.undo(), "Overlay locks editing")


func _hints() -> void:
	var a = make("J21")
	check(a.advance_hint().layer == 1 and a.selected.is_empty() and a.hint_answer().is_empty(), "Observation selects no piece and leaks no answer")
	check(a.advance_hint().layer == 2 and a.hint_answer().is_empty(), "Relation leaks no answer")
	check(a.advance_hint().layer == 3 and not a.assisted, "Request is not reveal")
	check(not a.reveal_hint() and a.hint_page() == 7, "Off-page reveal requires manual navigation")
	a.change_page(7)
	check(not a.hint_visible() and a.selected.is_empty() and not a.assisted, "Arrival does not reveal or assist")
	check(a.reveal_hint() and a.assisted and a.hint_visible(), "Explicit readable reveal marks assistance")
	check(a.hint_reveal_count == 1 and a.reveal_hint() and a.hint_reveal_count == 1, "Same hint counts only once")
	var target: String = a.hint.target
	a.collapse_hint()
	check(a.hint_visible() and not a.hint.expanded, "Collapsed paper retains light markers")
	a.change_page(6)
	check(not a.hint_visible() and a.hint_answer().is_empty(), "Off-page markers and answer are hidden")
	a.change_page(7)
	check(a.hint_visible() and a.selected.is_empty() and not a.rotate(), "Return restores marker but no selection")
	a.select(target)
	a.rotate()
	check(a.hint_visible() and not a.hint.expanded and a.hint_answer().remainingTurns == 3, "Same-target rotation preserves collapsed hint and updates count")
	for expected in [2, 1, 0]:
		a.rotate()
		check(a.hint_answer().remainingTurns == expected, "Remaining clockwise turns %d" % expected)
	check(a.hint_reveal_count == 1, "Same-target rotation aliases never add reveal counts")
	a.obscured = true
	check(not a.hint_visible() and a.hint_answer().is_empty(), "Overlay hides exact answer")
	a.obscured = false
	a.select(a.page_pieces()[1])
	check(a.hint.is_empty(), "Selecting another target invalidates hint")
	a.advance_hint()
	a.rotate()
	check(a.hint.is_empty(), "Unrevealed rotation invalidates hint")
	var path := fixture + "/hint.cfg"
	var failing = make("J04", path)
	failing.select(failing.page_pieces()[0])
	for i in 3:
		failing.advance_hint()
	DirAccess.make_dir_absolute(path + ".tmp")
	check(not failing.reveal_hint() and not failing.assisted and failing.selected.is_empty() and failing.hint_answer().is_empty(), "Failed durable reveal leaks no answer or assistance")
	DirAccess.remove_absolute(path + ".tmp")
	check(failing.save() and not failing.hint_visible(), "Retry never reveals without explicit input")
	check(failing.reveal_hint(), "Explicit retry can reveal")
	var resumed = make("J04", path)
	check(resumed.assisted and resumed.hint_reveal_count == 1 and resumed.hint.is_empty(), "Resume retains assistance but clears hint session")


func _progress() -> void:
	var path := fixture + "/progress.cfg"
	var a = make("J07", path)
	a.select(a.page_pieces()[0])
	a.rotate()
	var id: String = a.selected
	var target: Dictionary = a.piece(id)
	a.release_piece(id, int(target.row), int(target.col))
	a.change_page(3)
	a.select(a.page_pieces()[1])
	a.rotate()
	var resumed = make("J07", path)
	check(resumed.started and resumed._board() == a._board() and resumed.history == a.history, "Resume exact board, page, selection, turns and snapshots")
	resumed.restart()
	var restarted = make("J07", path)
	check(restarted.undo() and restarted._board() == a._board(), "Restart undo survives cold resume")
	solve(restarted)
	check(restarted.completed and restarted.cleared and restarted.first_clear and not restarted.undo(), "Final placement completes immediately and locks undo")
	var receipt: Dictionary = restarted.completion_receipt()
	check(receipt.firstClear and receipt.station == "chart" and receipt.levelId == "chart:J07", "Route receipt identity")
	var loaded = make("J07", path)
	check(loaded.completion_receipt() == receipt and loaded.consume_receipt(receipt.completionId), "Interrupted completion receipt resumes")
	check(not loaded.consume_receipt(receipt.completionId) and not make("J07", path).consume_receipt(receipt.completionId), "Receipt consumption survives cold start exactly once")
	loaded.restart()
	solve(loaded)
	check(not loaded.first_clear and not loaded.completion_receipt().firstClear and loaded.completion_id != receipt.completionId, "Replay has independent completion identity without second first clear")
	var replay_receipt: Dictionary = loaded.completion_receipt()
	check(not loaded.consume_receipt(receipt.completionId) and loaded.consume_receipt(replay_receipt.completionId) and not loaded.consume_receipt(replay_receipt.completionId), "Every replay receipt consumes exactly once and rejects old identity")
	loaded.restart()
	check(loaded.undo() and loaded.completion_receipt().completionId == replay_receipt.completionId and loaded.receipt_consumed, "Restart undo restores original completed receipt identity and consumed flag")
	var pending = make("J01")
	solve(pending)
	var pending_first: String = pending.completion_id
	pending.restart()
	solve(pending)
	check(pending.completion_id != pending_first and not pending.completion_receipt().firstClear, "Unconsumed first receipt cannot turn a replay into first clear")
	var stale = make("J07", path)
	loaded.restart()
	var saved := FileAccess.get_file_as_bytes(path)
	stale.restart()
	check(not stale.save_ok and saved == FileAccess.get_file_as_bytes(path), "Stale scene cannot overwrite later progress")
	var confirmed: Dictionary = loaded.confirmed.duplicate(true)
	DirAccess.make_dir_absolute(path + ".tmp")
	loaded.select(loaded.page_pieces()[0])
	loaded.rotate()
	check(not loaded.save_ok and loaded.confirmed == confirmed and saved == FileAccess.get_file_as_bytes(path), "Write failure preserves confirmed recovery and allows memory play")
	DirAccess.remove_absolute(path + ".tmp")
	check(loaded.save() and loaded.save_ok, "Retry persists latest memory state")


func _corruption() -> void:
	var path := fixture + "/corrupt.cfg"
	var a = make("J01", path)
	solve(a)
	var receipt: Dictionary = a.completion_receipt()
	a.consume_receipt(receipt.completionId)
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string("unreadable original bytes")
	file.close()
	var raw := FileAccess.get_file_as_bytes(path)
	var recovered = make("J01", path)
	check(recovered.recovered and recovered.completed and recovered.receipt_consumed and recovered.completion_id == receipt.completionId, "Corrupt main resumes independently confirmed completion without downgrade")
	recovered.restart()
	check(recovered.save_ok and FileAccess.get_file_as_bytes(path) == raw and FileAccess.file_exists(path + ".recovery"), "Independent recovery writes preserve damaged original bytes")
	var cold = make("J01", path)
	check(cold.recovered and not cold.completed and cold.cleared and cold.receipt_consumed, "Cold restart selects valid independent recovery branch")
	for kind in ["turn", "duplicate", "selection", "history", "receipt"]:
		var bad := a._record()
		match kind:
			"turn": bad.board.turns[bad.board.placed[0]] = 1
			"duplicate": bad.board.placed.append(bad.board.placed[0])
			"selection": bad.board.selected = "missing-piece"
			"history": bad.history[0].board.page = 99
			"receipt": bad.completion_id = "other-level:broken"
		check(not make("J01")._restore(bad), "Reject invalid saved " + kind)

	var fresh_path := fixture + "/no-backup.cfg"
	var damaged := FileAccess.open(fresh_path, FileAccess.WRITE)
	damaged.store_string("damaged with no confirmed record")
	damaged.close()
	var original := FileAccess.get_file_as_bytes(fresh_path)
	var fresh = make("J01", fresh_path)
	fresh.select(fresh.page_pieces()[0])
	check(fresh.recovered and fresh.save_ok and fresh.placed == catalog.J01.preset and FileAccess.get_file_as_bytes(fresh_path) == original and FileAccess.file_exists(fresh_path + ".recovery"), "No-backup corruption recovers as independent new attempt")
