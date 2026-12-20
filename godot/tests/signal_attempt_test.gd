extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var failures: Array[String] = []
var fixture_dir := "/tmp/signal-attempt-%d" % OS.get_process_id()
var catalog: Array = []


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _actions(a, actions: Array) -> void:
	for action in actions:
		if action.type == "read":
			a.read()
		else:
			check(a.act(a._native_action(action)), "%s accepts %s" % [a.level.localId, str(action)])


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture_dir)
	catalog = Attempt.levels()
	check(catalog.size() == 30, "S01–S30 are public")
	var fixtures: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-signal.json"))
	for level in catalog:
		var matches: Array = fixtures.levels.filter(func(f): return int(f.id) == int(level.number))
		check(matches.size() == 1, "One audit fixture per public level")
		if not matches.is_empty():
			_replay(level, matches[0])
	for isolated in fixtures.get("isolated", []):
		_replay(isolated.level, isolated.fixture)
	_geometry()
	_session_only()
	_progress()
	_close_write_retries()
	_legacy_unsigned_restart()
	_corruption()
	_external_writes()
	_hint_continuations()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: S01–30 witnesses/counterexamples/recovery, topology alternatives, initial turns/signatures, persisted clears, receipt retry, session-only undo and stale/corrupt protection")
	quit(int(not failures.is_empty()))


func _replay(level: Dictionary, audit: Dictionary) -> void:
	var path := fixture_dir.path_join("level-%s.cfg" % level.localId)
	var a := Attempt.new(path, level)
	if level.localId == "S20":
		check(a.state.camera.y == -5, "S20 initial framing includes negative-y cards")
	for id in level.get("initialTurns", {}):
		check(a.state.turns[id] == int(level.initialTurns[id]), "%s preserves initial turn %s" % [level.localId, id])
	if level.localId in ["S02", "S25", "S28"]:
		var changed := level.duplicate(true)
		changed.initialTurns = {}
		check(Attempt.new("", changed)._signature != a._signature, "%s initial turns are signed" % level.localId)
	var annotated := level.duplicate(true)
	annotated.expectedTopology = "not-a-victory-condition"
	check(Attempt.new("", annotated)._signature == a._signature, "%s audit topology is not a rule signature" % level.localId)
	_actions(a, audit.witness)
	check(a.inspect().ok and a.persisted_clear, "%s witness is durable" % level.localId)
	check(Attempt.new(path, level).persisted_clear, "%s completed save restores" % level.localId)
	if level.localId == "S01":
		var saved := ConfigFile.new()
		saved.load(path)
		var record: Dictionary = saved.get_value(Attempt.SECTION, "attempt")
		for field in ["state", "victory"]:
			var altered: Dictionary = record.duplicate(true)
			altered[field].report.edges.clear()
			check(not Attempt.new("", level)._restore(altered),
				"An ok flag cannot authenticate a forged %s seam report" % field)
	_check_pending_restart(a, path, "%s durable unsigned clear" % level.localId)
	for replay in audit.get("extraReplays", []):
		var extra := Attempt.new("", level)
		_actions(extra, replay.actions)
		check(extra.inspect().ok, "%s extra solution %s" % [level.localId, replay.id])
		if level.localId == "S30":
			check(a.inspect().edges.size() == 6 and extra.inspect().edges.size() == 7
				and a.state.poses.keys().all(func(id): return extra.state.poses.has(id)), "S30 accepts tree and ring for the same seven cards")
	for example in audit.get("counterexamples", []):
		var rejected := Attempt.new("", level)
		_actions(rejected, example.actions)
		var report: Dictionary = rejected.inspect()
		check(not report.ok and not rejected.cleared, "%s rejects %s" % [level.localId, example.id])
		var expected: Dictionary = example.expected
		check(report.count == int(expected.count) and report.bad.size() == int(expected.badSeams) and report.connected == expected.connected,
			"%s diagnostic count, bad seams and connection: %s" % [level.localId, example.id])
		var kind := str(expected.layer)
		check(rejected.feedback(report).kind == ({"symbol": "symbols", "quantity": "count"}.get(kind, kind)), "%s diagnostic priority: %s" % [level.localId, example.id])
		if expected.has("pair"):
			var pair: Array = expected.pair
			var edges: Array = report.edges.filter(func(e): return e.a in pair and e.b in pair)
			check(edges.size() == 1 and edges[0].contacts.size() == int(expected.contacts)
				and edges[0].contacts.filter(func(c): return c.match).size() == int(expected.matches), "Both actual contact symbols are checked")
		_actions(rejected, example.get("recovery", []))
		check(rejected.inspect().ok, "%s counterexample recovers: %s" % [level.localId, example.id])


func _geometry() -> void:
	var a := Attempt.new("", catalog[0])
	var before: Dictionary = a.state.duplicate(true)
	check(not a.act({"type": "place", "id": "E", "x": 0, "y": 0}) and a.state == before and a.history.is_empty(), "Overlap preserves board and history")
	check(a.act({"type": "place", "id": "E", "x": -100, "y": -100}), "Negative offscreen coordinates are legal")
	check(a.act({"type": "rotate", "id": "E"}), "Placed card rotates")
	check(a.act({"type": "return", "id": "E"}) and a.state.turns.E == 1, "Return preserves rotation")
	check(a.undo() and a.state.poses.E.r == 1, "Undo restores complete card state")
	check(a._valid_state(a.state), "Geometry actions preserve state contract")
	var overlapping: Dictionary = a.state.duplicate(true)
	overlapping.poses.E.x = 0
	overlapping.poses.E.y = 0
	check(not a._valid_state(overlapping), "Reject overlapping undo positions without a report")
	overlapping.report = a.inspect(overlapping)
	check(not overlapping.report.geometry and not a._valid_state(overlapping),
		"An accurate diagnostic does not make overlapping geometry restorable")
	check(a.shape("E", 1) == [{"x": 2, "y": 0, "v": 1}, {"x": 2, "y": 1, "v": 2}, {"x": 1, "y": 0, "v": 4}, {"x": 1, "y": 1, "v": 0}, {"x": 0, "y": 0, "v": 0}, {"x": 0, "y": 1, "v": 4}], "Clockwise rotation moves all six authored symbols")


func _session_only() -> void:
	var a := Attempt.new(fixture_dir.path_join("session.cfg"), catalog[0])
	var events: Array = []
	a.verified_play_saved.connect(func(): events.append(true))
	a.set_tutorial_step(1)
	check(a.act({"type": "place", "id": "E", "x": 0, "y": 12})
		and a.act({"type": "pan", "dx": -3, "dy": 7}) and a.act({"type": "rotate", "id": "E"})
		and a.act({"type": "return", "id": "E"}) and a.undo()
		and a.state.camera == {"x": -3, "y": 7} and a.state.poses.E.r == 1,
		"Live undo keeps the camera and restores the rotated card")
	check(a.act({"type": "focus"}) and a.read().kind == "count" and a.state.report != null,
		"An unsuccessful read keeps the live diagnostic")
	check(a.restart() and a.state == a._initial() and a.history.is_empty(),
		"Restart resets the live board")
	check(a._revision == 0 and events.is_empty() and not FileAccess.file_exists(a._path),
		"Teaching, edits, camera, undo, a failed read and restart create no file or journey event")
	for i in 105:
		a.act({"type": "rotate", "id": "A"})
	check(a.history.size() == 100 and a.undo(), "The live undo stack still caps at 100")
	check(a.mark_assisted() and events.is_empty(), "Saving assistance after edits does not record a journey")
	var saved: Dictionary = a._disk_file.get_value(Attempt.SECTION, "attempt")
	check(saved.state == a._initial() and saved.history.is_empty() and not saved.truncated
		and a.history.size() == 99, "Hint writes exclude the live board and capped undo stack")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var cold := Attempt.new(a._path, a.level)
	check(cold.state == a._initial() and not cold.undo() and cold.assisted
		and cold.attempt_id != a.attempt_id, "Cold entry keeps help but not edits or session identity")
	check(a.discard_session() and a.state == cold.state and a.history.is_empty() and a.assisted
		and a._revision == 1 and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Leaving discards the live board without flushing it")


func _progress() -> void:
	var base := fixture_dir.path_join("multi")
	var path := base + ".s01.cfg"
	var a = Attempt.open(base, 1)
	a.set_tutorial_step(2)
	a.act({"type": "place", "id": "E", "x": 0, "y": 12})
	a.act({"type": "pan", "dx": -3, "dy": 7})
	var confirmed_file: ConfigFile = a._disk_file
	check(a.mark_assisted() and a._disk_file == confirmed_file and a._confirmed_previous._revision == a._revision,
		"Unchanged signal bytes reuse the parsed file and detached confirmed previous state")
	var committed: Dictionary = confirmed_file.get_value(Attempt.SECTION, "attempt")
	check(committed.state == a._initial() and committed.history.is_empty(), "A hint checkpoint saves only the initial layout")
	# Seed a genuine v2 partial board as written before session-only editing.
	committed.state = a.state
	committed.history = a.history
	confirmed_file.set_value(Attempt.SECTION, "attempt", committed)
	confirmed_file.save(path)
	var bytes := FileAccess.get_file_as_bytes(path)
	var resumed = Attempt.open(base, 1)
	check(resumed.state == resumed._initial() and resumed.tutorial_step == 2 and resumed.assisted
		and not resumed.undo(), "Valid older edits reset cards, camera and undo while preserving historical help")
	_actions(resumed, catalog[0].hintActions)
	check(resumed.solved and not resumed.cleared and not resumed.persisted_clear and FileAccess.get_file_as_bytes(path) == bytes,
		"Loading and solving an old board neither rewrites it nor unlocks before reading")
	DirAccess.make_dir_absolute(path + ".tmp")
	var failed_timings := {}
	var result: Dictionary = resumed.read(failed_timings)
	check(failed_timings.has("saveSerializeMs") and failed_timings.get("saveCommitMs", -1) == 0.0
		and failed_timings.get("saveVerifyMs", -1) == 0.0, "Failed temporary write skips commit and verification")
	var identity: String = resumed.completion_id
	check(resumed.cleared and not resumed.persisted_clear and not result.firstClear and not result.saved, "Failed first-clear write leaves only a local solved result")
	_check_pending_restart(resumed, path, "failed first-clear save")
	check(resumed.close_letter().is_empty() and resumed.letter_pending and not resumed.consume_receipt(identity), "Failed save cannot issue or consume a receipt")
	check(bytes == FileAccess.get_file_as_bytes(path) and not Attempt.open(base, 1).persisted_clear, "Failure preserves durable bytes")
	DirAccess.remove_absolute(path + ".tmp")
	var receipt: Dictionary = resumed.close_letter()
	check(resumed.persisted_clear and receipt.get("completionId") == identity and receipt.get("firstClear", false), "Retry persists the original completion identity")
	check(resumed.return_receipt() == receipt, "Ready receipt has a public, non-writing identity check")
	_check_pending_restart(resumed, path, "closed but unsigned letter")
	check(Attempt.open(base, 1).persisted_clear and not Attempt.open(base, 2).started, "Per-level saves isolate neighboring progress")
	DirAccess.make_dir_absolute(path + ".tmp")
	check(not resumed.consume_receipt(identity) and not resumed.receipt_consumed, "Consumption write failure rolls back")
	var revision: int = resumed._revision
	check(resumed.close_letter() == receipt and resumed._revision == revision,
		"Receipt retry reuses the already durable close without another write")
	_check_pending_restart(resumed, path, "receipt write failure")
	DirAccess.remove_absolute(path + ".tmp")
	var recovery = Attempt.open(base, 1)
	check(recovery.return_receipt() == receipt, "Cold start retains the same unsigned receipt")
	_check_pending_restart(recovery, path, "cold-start unsigned letter")
	check(recovery.consume_receipt(identity) and not recovery.consume_receipt(identity), "Recovered receipt consumes once")
	check(not Attempt.open(base, 1).consume_receipt(identity), "Consumption remains durable after restart")
	check(recovery.restart(), "Signed receipt permits normal replay")
	check(recovery.return_receipt().is_empty(), "Editing a signed replay cannot submit the old result receipt")
	_actions(recovery, catalog[0].hintActions)
	var timings := {}
	check(not recovery.read(timings).firstClear and recovery.completion_id == identity and recovery.persisted_clear, "Replay retains durable first clear")
	var measured := 0.0
	for part in ["savePrepareMs", "saveSerializeMs", "saveCommitMs", "saveVerifyMs", "saveFinishMs"]:
		check(timings.get(part, -1) >= 0, "Reading records " + part)
		measured += timings.get(part, 0.0)
	check(measured <= timings.saveMs + 0.001, "Save timings do not double count the synchronous checkpoint")
	var stale = Attempt.open(base, 1)
	var replay: Dictionary = recovery.close_letter()
	check(not replay.firstClear and replay.completionId == identity and replay == recovery.return_receipt(),
		"Signed replay returns a valid non-first-clear receipt with the original ID")
	bytes = FileAccess.get_file_as_bytes(path)
	check(recovery.restart() and recovery.act({"type": "rotate", "id": "A"}) and bytes == FileAccess.get_file_as_bytes(path),
		"Restarting and editing a signed replay leave the previous receipt untouched")
	var cold = Attempt.open(base, 1)
	check(cold.state == cold._initial() and not cold.undo() and cold.receipt_consumed and cold.persisted_clear
		and cold.completion_id == identity, "Signed replay reopens from the initial puzzle without losing its clear")
	check(stale.close_letter().is_empty() and not stale.save_ok and bytes == FileAccess.get_file_as_bytes(path),
		"A stale close cannot overwrite the newer receipt")
	var old_replay := ConfigFile.new()
	old_replay.load(path)
	var replay_record: Dictionary = old_replay.get_value(Attempt.SECTION, "attempt")
	replay_record.state = recovery.state
	replay_record.history = recovery.history
	old_replay.set_value(Attempt.SECTION, "attempt", replay_record)
	old_replay.save(path)
	bytes = FileAccess.get_file_as_bytes(path)
	var migrated = Attempt.open(base, 1)
	check(migrated.state == migrated._initial() and migrated.history.is_empty() and migrated.receipt_consumed
		and migrated.completion_id == identity and migrated.first_clear_assistance == "assisted"
		and FileAccess.get_file_as_bytes(path) == bytes, "A legacy partial replay preserves the signed assisted first clear only")


func _close_write_retries() -> void:
	for replay in [false, true]:
		var label := "replay" if replay else "first clear"
		var base := fixture_dir.path_join("close-retry-" + label.replace(" ", "-"))
		var a = Attempt.open(base, 1)
		_actions(a, catalog[0].hintActions)
		var result: Dictionary = a.read()
		if replay:
			var first: Dictionary = a.close_letter()
			check(result.firstClear and first.firstClear and a.consume_receipt(a.completion_id) and a.restart(),
				"Replay close retry starts from one consumed first-clear receipt")
			_actions(a, catalog[0].hintActions)
			result = a.read()
		check(a.persisted_clear and a.letter_pending and result.saved and result.firstClear == not replay,
			label + " has a durable solved letter before close")
		check(a._confirmed_previous.letter_pending,
			label + " confirmed snapshot retains the pending letter for an immediate close checkpoint")
		var saved: Dictionary = a._disk_file.get_value(Attempt.SECTION, "attempt")
		check(not is_same(saved.victory.report.edges, a._victory.report.edges)
				and not is_same(saved.state.report, a.state.report) and not is_same(saved.receipt, a._receipt),
			label + " keeps readback evidence separate from the live result")
		var identity: String = a.completion_id
		var revision: int = a._revision
		var bytes := FileAccess.get_file_as_bytes(a._path)
		DirAccess.make_dir_absolute(a._path + ".tmp")
		check(a.close_letter().is_empty() and a.letter_pending and a.return_receipt().is_empty()
			and a._revision == revision and a.completion_id == identity
			and FileAccess.get_file_as_bytes(a._path) == bytes,
			label + " rejected close keeps the letter retryable without advancing persisted state")
		DirAccess.remove_absolute(a._path + ".tmp")
		var receipt: Dictionary = a.close_letter()
		check(not receipt.is_empty() and receipt.completionId == identity and receipt.firstClear == not replay
			and not a.letter_pending and a._revision == revision + 1,
			label + " close retry commits once with the original completion identity")
		var cold = Attempt.open(base, 1)
		check(cold.persisted_clear and not cold.letter_pending and cold.completion_id == identity
			and (cold.return_receipt().is_empty() if replay else cold.return_receipt() == receipt),
			label + " closed letter stays closed after a cold restart")
		if not replay:
			check(cold.consume_receipt(identity), label + " consumes its receipt after restart")
		check(not cold.consume_receipt(identity), label + " never consumes the same receipt twice")
		check(cold.restart() and not cold.letter_pending and cold.return_receipt().is_empty(),
			label + " signed replay cannot resurrect the closed letter")


func _check_pending_restart(attempt, path: String, phase: String) -> void:
	var state: Dictionary = attempt.state.duplicate(true)
	var history: Array = attempt.history.duplicate(true)
	var identity: String = attempt.completion_id
	var pending: bool = attempt.letter_pending
	var bytes := FileAccess.get_file_as_bytes(path)
	check(not attempt.restart() and not attempt.discard_session() and not attempt.undo()
		and not attempt.act({"type": "rotate", "id": "A"}), phase + " cannot bypass signing through restart or edit")
	check(attempt.state == state and attempt.history == history and attempt.completion_id == identity
		and attempt.letter_pending == pending and FileAccess.get_file_as_bytes(path) == bytes,
		phase + " preserves the solution, history, completion identity and durable bytes")


func _legacy_unsigned_restart() -> void:
	var path := fixture_dir.path_join("unsigned-legacy-restart.cfg")
	var original := Attempt.new(path, catalog[0])
	_actions(original, catalog[0].hintActions)
	original.read()
	var receipt: Dictionary = original.close_letter()
	var file := ConfigFile.new()
	file.load(path)
	var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	# Previous builds allowed restart after clearing but before consumption.
	record.state = original._initial()
	record.history = []
	record.truncated = false
	file.set_value(Attempt.SECTION, "attempt", record)
	file.save(path)
	var bytes := FileAccess.get_file_as_bytes(path)
	var recovered := Attempt.new(path, catalog[0])
	check(recovered.save_ok and recovered.inspect().ok and recovered.state == original.state
		and recovered.return_receipt() == receipt and FileAccess.get_file_as_bytes(path) == bytes,
		"Older unsigned replay restores the proven result and original ID without eager disk mutation")
	_check_pending_restart(recovered, path, "older unsigned replay")
	check(recovered.consume_receipt(receipt.completionId), "Older unsigned replay can sign its original receipt")
	var signed := Attempt.new(path, catalog[0])
	check(signed.receipt_consumed and signed.completion_id == receipt.completionId and signed.restart(),
		"Recovered legacy receipt remains valid after cold start and permits replay")


func _external_writes() -> void:
	for contents in ["", "[unrelated]\nvalue=1\n"]:
		var path := fixture_dir.path_join("external-%d.cfg" % contents.length())
		var a := Attempt.new(path, catalog[0])
		var output := FileAccess.open(path, FileAccess.WRITE)
		output.store_string(contents)
		output.close()
		check(a.request_gesture().get("reason") == "ownership", "A newly created file blocks hint authorization")
		check(not a.mark_assisted() and not a.save_ok and FileAccess.file_exists(path) and FileAccess.get_file_as_string(path) == contents,
			"A checkpoint preserves an external file even when it is empty")
	var path := fixture_dir.path_join("changed-same-revision.cfg")
	var a := Attempt.new(path, catalog[0])
	a.set_tutorial_step(1)
	check(a.mark_assisted(), "Seed a durable checkpoint for external modification")
	var file := ConfigFile.new()
	file.load(path)
	var data: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	data.tutorial_step = 2
	file.set_value(Attempt.SECTION, "attempt", data)
	file.save(path)
	var changed := FileAccess.get_file_as_bytes(path)
	check(not a.mark_assisted() and not a.save_ok and FileAccess.get_file_as_bytes(path) == changed, "Same revision does not prove ownership")

	var owner := Attempt.new(path, catalog[0])
	check(owner._matches_checkpoint(file, true), "An intact snapshot confirms progress and gesture")
	for key in ["gesture", "attempt_id"]:
		file.load(path)
		file.erase_section_key(Attempt.SECTION, key)
		check(not owner._matches_checkpoint(file, true), "Missing " + key + " prevents checkpoint confirmation")
	file.load(path)
	file.set_value(Attempt.SECTION, "attempt_id", 123)
	file.save(path)
	check(not Attempt.new(path, catalog[0]).save_ok, "Malformed attempt ID is read-only")


func _corruption() -> void:
	var path := fixture_dir.path_join("corruption.cfg")
	var a := Attempt.new(path, catalog[0])
	a.act({"type": "rotate", "id": "A"})
	check(a.mark_assisted(), "Seed the old progress envelope")
	var old: Dictionary = a._disk_file.get_value(Attempt.SECTION, "attempt")
	old.state = a.state
	old.history = a.history
	a._disk_file.set_value(Attempt.SECTION, "attempt", old)
	a._disk_file.save(path)
	var original := FileAccess.get_file_as_bytes(path)
	for kind in ["pose", "history", "camera", "report", "report_type", "victory", "signature", "legacy"]:
		var file := ConfigFile.new()
		file.load(path)
		var data: Dictionary = file.get_value(Attempt.SECTION, "attempt")
		match kind:
			"pose": data.state.poses.B = data.state.poses.H.duplicate()
			"history": data.history[0].turns.A = 3
			"camera": data.state.camera.x = "invalid"
			"report": data.state.report = {"ok": true}
			"report_type": data.state.report = "invalid"
			"victory": data.cleared = true
			"signature": data.signature = "wrong"
			"legacy": data.version = 1
		file.set_value(Attempt.SECTION, "attempt", data)
		file.save(path)
		var bytes := FileAccess.get_file_as_bytes(path)
		var rejected := Attempt.new(path, catalog[0])
		check(not rejected.started and not rejected.save_ok and not rejected.persisted_clear, "Reject corrupted " + kind)
		rejected.restart()
		check(not rejected.mark_assisted() and bytes == FileAccess.get_file_as_bytes(path), "Preserve corrupted " + kind)
		var writer := FileAccess.open(path, FileAccess.WRITE)
		writer.store_buffer(original)
		writer.close()
	for missing in ["[unrelated]\nvalue=1\n", "[signal]\n"]:
		var broken_path := fixture_dir.path_join("missing-section.cfg")
		var missing_writer := FileAccess.open(broken_path, FileAccess.WRITE)
		missing_writer.store_string(missing)
		missing_writer.close()
		var rejected := Attempt.new(broken_path, catalog[0])
		check(not rejected.save_ok and not rejected.started, "Missing save section/key is read-only")
		rejected.restart()
		check(FileAccess.get_file_as_string(broken_path) == missing, "Missing save section/key bytes are preserved")
	var changed: Dictionary = catalog[0].duplicate(true)
	changed.title = "文案更正"
	check(Attempt.new(path, changed).started, "Copy does not invalidate a geometry signature")
	changed.initialTurns = {"A": 1}
	check(not Attempt.new(path, changed).started, "Initial turns are part of the signature")
	var legacy_path := fixture_dir.path_join("signal-s01.cfg")
	var writer := FileAccess.open(legacy_path, FileAccess.WRITE)
	writer.store_string("legacy original bytes")
	writer.close()
	Attempt.open(fixture_dir.path_join("signal-weaving"), 1).restart()
	check(FileAccess.get_file_as_string(legacy_path) == "legacy original bytes", "New S01 never reads or changes the old path")


func _hint_continuations() -> void:
	for level in catalog:
		var a := Attempt.new("", level)
		for step in level.hintActions:
			var hint: Dictionary = a.verified_hint()
			check(hint == a._native_action(step), "%s hint preserves every action including turns" % level.localId)
			check(a.act(hint), "%s verified hint applies" % level.localId)
		check(a.inspect().ok and a.verified_hint().is_empty(), "Hints end at a true solution")
	var deviated := Attempt.new("", catalog[1])
	deviated.act({"type": "place", "id": "F", "x": 100, "y": 100})
	check(deviated.verified_hint().is_empty(), "Never expose an authored action on an unverified current layout")
