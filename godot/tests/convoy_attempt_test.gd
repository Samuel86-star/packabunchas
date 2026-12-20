extends SceneTree

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var failures: Array = []
var fixture := "/tmp/convoy-attempt-%d" % OS.get_process_id()
var parity := []

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, detail: String) -> void:
	if not ok:
		failures.append(detail)

func _draw(a, operations: Array, collect := false) -> String:
	var events := []
	var code := ""
	for operation in operations:
		var before: Dictionary = a.tracks.duplicate()
		var count: int = a.history.size()
		var edit: Dictionary = a.apply_stroke(operation.cells, operation.get("erase", false))
		events.append({"ok": edit.ok, "changed": edit.changed, "code": edit.code, "tracks": a.tracks.duplicate()})
		if not edit.ok:
			check(a.tracks == before and a.history.size() == count, "Rejected edit is atomic")
			code = edit.code
			break
	if collect:
		parity.append({"level": a.level, "operations": operations, "events": events, "tracks": a.tracks.duplicate(), "sim": a.trial() if code.is_empty() else null})
	return code

func _ticks(sim: Dictionary) -> Dictionary:
	var ticks := {}
	for frame in sim.frames:
		for id in frame.arrivals:
			if not ticks.has(id):
				ticks[id] = frame.tick
	return ticks

func _legacy_record(a, truncated := false) -> Dictionary:
	var record: Dictionary = a._record()
	record.version = 1
	record.gesture.version = 1
	record.tracks = a.tracks.duplicate()
	record.history = a.history.duplicate(true)
	record.truncated = truncated
	record.attempt_id = a.attempt_id
	return record

func _authored() -> void:
	check(Attempt.levels().size() == 60, "Sixty released convoy boards")
	var cases := []
	for level in Attempt.levels():
		cases.append({"level": level, "fixture": Fixtures.audit("convoy", level.id)})
	var frozen: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-replay-cases.json"))).cycle
	cases.append({"level":frozen.level, "fixture":frozen.audit})
	for item in cases:
		var a = Attempt.open_fixture(item.level)
		var audit: Dictionary = item.fixture
		check(_draw(a, audit.routes, true).is_empty(), "Accepted witness %d" % a.level.id)
		var sim: Dictionary = a.trial()
		check(sim.status == "success" and sim.arrivals == a.level.order and _ticks(sim) == audit.arrivalTicks, "Exact witness arrivals %d" % a.level.id)
		check(Model.all_connected(a.level, a.tracks), "Witness connected %d" % a.level.id)
		check(not a.cleared and a.finish_trial() and a.persisted_clear, "Completion acknowledged only after playback")
		for bad_case in audit.counterexamples:
			var bad = Attempt.open_fixture(item.level)
			var code := _draw(bad, bad_case.routes, true)
			if bad_case.phase in ["edit", "budget"]:
				check(code == bad_case.result.code, "Exact rejection %s" % bad_case.id)
			else:
				var result: Dictionary = bad.trial()
				check(code.is_empty() and result.status == "failure", "Simulation failure %s" % bad_case.id)
				if result.status == "failure":
					for key in ["code", "tick", "cells", "attempts"]:
						check(result.error.get(key, []) == bad_case.result[key], "Exact diagnostic %s %s" % [bad_case.id,key])
					check(result.frames.size() == bad_case.result.frames and result.arrivals == bad_case.result.arrivals and result.ticks == bad_case.result.tick-1, "Last legal frame %s" % bad_case.id)
					if int(a.level.id) == 7 and bad_case.id in ["same-target-collision", "opposite-swap-collision"]:
						check(result.error.kind == ("swap" if "swap" in bad_case.id else "collision") and result.error.boats.size() == 2, "C07 collision kind and participants")
				check(not bad.finish_trial(), "Failure cannot complete")
			var previous: Dictionary = bad.last_trial.duplicate(true)
			var snapshot: Dictionary = bad.trial_tracks.duplicate()
			var recovery: Array = bad_case.recovery.operations
			check(_draw(bad, recovery).is_empty(), "Recovery edits accepted %s" % bad_case.id)
			check(bad.last_trial == previous and bad.trial_tracks == snapshot, "Recovery preserves previous trial snapshot")
			# Parity replays the rejected prefix (if any) and recovery as separate phases.
			parity.append({"level": bad.level, "prefix": bad_case.routes, "operations": recovery, "tracks": bad.tracks.duplicate(), "sim": bad.trial()})
			check(bad.last_trial.status == "success" and _ticks(bad.last_trial) == bad_case.recovery.arrivalTicks, "Recovery exact arrivals %s" % bad_case.id)

func _edits() -> void:
	var a = Attempt.open("", 6)
	var facilities: Dictionary = a.level.duplicate(true)
	check(a.apply_stroke([[3,0]], true).changed and not a.tracks.has("3,0") and a.level == facilities, "C06 start rail erased without removing boat or facilities")
	var before: Dictionary = a.tracks.duplicate()
	check(a.apply_stroke([[0,2]], true).code == "fixed" and a.tracks == before, "C06 fixed rail remains protected")
	check(a.undo() and a.tracks == a.level.initial, "Undo restores start rail")
	check(a.apply_stroke([[3,0],[2,0]]).code == "degree", "Start retains one-port degree limit")
	check(a.apply_stroke([[3,0],[2,1]]).code == "stroke", "Diagonal rejected")
	var budget_level: Dictionary = Attempt.levels()[0].duplicate(true)
	budget_level.budget = 1
	var limited = Attempt.open_fixture(budget_level)
	check(limited.apply_stroke(Fixtures.audit("convoy", 1).routes[0].cells).code == "budget" and limited.history.is_empty(), "Budget rejection remains atomic")
	var copy: Dictionary = a.level.duplicate(true)
	copy.title = "标题调整"
	copy.hints = ["文案调整"]
	check(Attempt.open_fixture(copy)._signature == a._signature, "Copy excluded from signature")
	copy.initial = {}
	check(Attempt.open_fixture(copy)._signature != a._signature, "Initial track signed")

func _hints() -> void:
	for n in range(1, Attempt.levels().size() + 1):
		var a = Attempt.open("", n)
		for layer in [1, 2]:
			var opening: Dictionary = a.hint(layer)
			check(opening.text == a.level.hints[layer - 1] and opening.cells.is_empty() and not a.assisted, "Fresh C%02d offers its own clue without giving away an edit" % n)
		var opening_step: Dictionary = a._hint_info(3)
		check(opening_step.layer == 3 and opening_step.text == ("把标出的这格轨道拆掉试试。" if opening_step.erase else "把标出的这两格连起来试试。"), "Fresh C%02d names only its verified highlighted gesture" % n)
		_draw(a, Fixtures.audit("convoy", n).counterexamples[-1].routes)
		check(a.hint(1).layer == 1 and a.hint(2).layer == 2 and not a.assisted, "Observation and relation do not mark assistance")
		for i in 80:
			if Model.simulate(a.level,a.tracks).status == "success":
				break
			var before: Dictionary = a.tracks.duplicate()
			var count: int = a.history.size()
			var hint: Dictionary = a.hint(3)
			check(a.tracks == before and a.history.size() == count, "Hint leaves geometry and undo unchanged")
			if hint.layer != 3:
				check(false, "Executable repair hint exists %d" % n)
				break
			var instruction := "把标出的这格轨道拆掉试试。" if hint.erase else "把标出的这两格连起来试试。"
			check(hint.text.ends_with(instruction) and hint.cells.size() == (1 if hint.erase else 2), "Concrete hint names the exact highlighted gesture")
			check(a.assisted and a.apply_stroke(hint.cells,hint.erase).changed, "One concrete hint executes")
		check(a.trial().status == "success", "Hint repair reaches valid finish %d" % n)
		check(a.hint(3).text == "路线已经排好啦，点「试运行」看看吧。", "A solved board invites a trial")

func _hint_history() -> void:
	var base := fixture + "/hint-depth"
	DirAccess.make_dir_recursive_absolute(fixture)
	var a = Attempt.open(base, 1)
	a.hint(1)
	check(a.hint_seen == 1 and not a.assisted and a.history.is_empty(), "Observation records actual layer without editing or concrete assistance")
	var cold = Attempt.open(base, 1)
	check(cold.hint_seen == 1, "Observed hint survives cold load")
	cold.hint(2)
	cold.hint(3)
	check(cold.hint_seen == 3 and cold.assisted and cold.restart() and cold.hint_seen == 0 and cold.undo() and cold.hint_seen == 3, "Hint depth resets only for a new attempt and undo restores it")
	var legacy := _legacy_record(cold)
	legacy.erase("hint_seen")
	for entry in legacy.history:
		entry.erase("hint_seen")
	check(cold._valid_record(legacy), "Legacy records without hint depth remain readable")
	var old_file := ConfigFile.new()
	var old_base := fixture + "/unknown-observation"
	var old_attempt = Attempt.open(old_base,1)
	var old_record := _legacy_record(old_attempt)
	old_record.erase("hint_seen")
	old_file.set_value(Attempt.SECTION,"attempt",old_record)
	check(old_file.save(old_attempt._path) == OK,"Write isolated old record without observation history")
	var old_bytes := FileAccess.get_file_as_bytes(old_attempt._path)
	old_attempt = Attempt.open(old_base,1)
	check(old_attempt.hint_seen == Attempt.LEGACY_HINT_UNKNOWN and FileAccess.get_file_as_bytes(old_attempt._path) == old_bytes,
		"Loading an old unassisted record makes no claim about observation/relationship hints and leaves its bytes intact")
	old_attempt.hint(1)
	check(Attempt.open(old_base,1).hint_seen==1,"Explicit observation after migration establishes a known hint fact")
	var fixture_level: Dictionary = Attempt.levels()[0].duplicate(true)
	fixture_level.hintTracks = {}
	var unavailable = Attempt.open_fixture(fixture_level)
	check(unavailable.hint(3).layer == 2 and unavailable.hint_seen == 2 and not unavailable.assisted, "Unverified concrete step only records actual relationship layer")


func _storage() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var base := fixture + "/offline"
	var a = Attempt.open(base,1)
	a.hint(3)
	var help_bytes := FileAccess.get_file_as_bytes(a._path)
	_draw(a, Fixtures.audit("convoy", 1).routes)
	var cold = Attempt.open(base,1)
	check(cold.tracks == cold.level.initial and cold.history.is_empty() and not cold.undo() and cold.assisted
		and cold.attempt_id != a.attempt_id and FileAccess.get_file_as_bytes(a._path) == help_bytes,
		"Cold entry keeps confirmed assistance and discards pending strokes without a write")
	check(cold.restart() and not cold.assisted and cold.ever_assisted and cold.undo() and cold.assisted, "Restart undo retains lifetime assistance")
	_draw(cold, Fixtures.audit("convoy", 1).routes)
	cold.trial()
	cold.finish_trial()
	var legacy := _legacy_record(cold)
	var receipt: Dictionary = cold.completion_receipt()
	check(receipt.firstClear and receipt.levelId == "convoy:01", "Durable first receipt identity")
	cold = Attempt.open(base,1)
	check(cold.completion_receipt() == receipt and cold.persisted_clear and cold.history.is_empty()
		and cold.confirmed.history.is_empty() and cold.first_outcome.assisted, "Cold completion keeps verified outcome without edits")
	var expected := Model.simulate(cold.level, cold.tracks)
	check(cold.last_trial == expected and cold.trial_tracks == cold.tracks, "Cold completion restores every verified tick")
	cold.last_trial.frames[0].boats.clear()
	check(cold.trial() == expected, "Playback edits cannot change the verified simulation")
	var rejected := {}
	var forged: Dictionary = legacy
	forged.history[0].action.cells = [[99, 99]]
	check(not cold._valid_record(forged, rejected) and rejected.is_empty(),
		"A legal victory with invalid history must not publish a simulation")
	forged = cold._record()
	forged.gesture.steps += 1
	check(not cold._valid_record(forged), "Restored steps must match the level, even when the quota would be unchanged")
	var pending_record: Dictionary = cold._record()
	check(not cold.can_restart() and not cold.restart() and cold._record() == pending_record, "Pending first receipt blocks restart without mutation")
	DirAccess.make_dir_absolute(cold._path + ".tmp")
	check(not cold.consume_receipt(cold.completion_id) and not cold.receipt_consumed, "Consumption failure stays pending")
	check(not cold.restart() and cold._record() == pending_record and cold.completion_receipt() == receipt, "Refused consumption retains original result and receipt")
	DirAccess.remove_absolute(cold._path + ".tmp")
	check(cold.consume_receipt(cold.completion_id) and not cold.consume_receipt(cold.completion_id), "Consume once")
	check(not Attempt.open(base,1).consume_receipt(cold.completion_id), "Cold consume once")
	var signed := FileAccess.get_file_as_bytes(cold._path)
	var replay = Attempt.open(base, 1)
	replay.begin_replay()
	check(not replay.completed and not replay.undo() and not replay.assisted and replay.ever_assisted,
		"A signed map replay starts without an undo into the old victory")
	_draw(replay, Fixtures.audit("convoy", 1).routes)
	replay.discard_session()
	check(replay.persisted_clear and replay.receipt_consumed and replay.can_release()
		and replay.tracks == replay.level.initial and replay.history.is_empty()
		and FileAccess.get_file_as_bytes(cold._path) == signed, "Discarding an unfinished replay preserves signed bytes")
	cold.restart()
	check(cold.undo() and cold.completed and cold.receipt_consumed, "Undo restart retains consumed result")
	cold.restart()
	_draw(cold,Fixtures.audit("convoy", 1).routes)
	cold.trial()
	cold.finish_trial()
	check(not cold.first_clear and cold.completion_id != receipt.completionId and cold.first_outcome.completionId == receipt.completionId, "Replay preserves first outcome")
	check(not cold.restart() and not cold.can_restart(), "Replay result also waits for receipt consumption")
	var stale = Attempt.open(base,1)
	cold.consume_receipt(cold.completion_id)
	check(not stale.consume_receipt(stale.completion_id), "Stale writer cannot replace consumed state")
	var damaged := FileAccess.open(cold._path,FileAccess.WRITE)
	damaged.store_string("broken original")
	damaged.close()
	var restored = Attempt.open(base,1)
	check(restored.recovered and restored.persisted_clear and restored.receipt_consumed, "Confirmed backup recovery")
	restored.restart()
	check(FileAccess.get_file_as_string(cold._path) == "broken original", "Recovery preserves damaged bytes")
	var first = Attempt.open(fixture + "/missing/first", 1)
	_draw(first,Fixtures.audit("convoy", 1).routes)
	first.trial()
	first.finish_trial()
	var identity: String = first.completion_id
	check(first.completed and not first.persisted_clear and first.completion_receipt().is_empty(), "Failed first save cannot unlock or send receipt")
	var unsaved_record: Dictionary = first._record()
	check(not first.restart() and first._record() == unsaved_record, "Unsaved first result cannot be restarted or mutated")
	first.finish_trial()
	check(first.completion_id == identity, "Failed first retry retains identity")
	DirAccess.make_dir_recursive_absolute(fixture + "/missing")
	first.finish_trial()
	check(first.persisted_clear and first.completion_receipt().completionId == identity and Attempt.open(fixture+"/missing/first",1).completion_id == identity, "Retry confirms same completion across cold load")
	var record := _legacy_record(first)
	record.history[0].action.cells = [[99,99]]
	check(not first._valid_record(record), "Forged history rejected")
	for index in 16:
		var path := fixture + "/exhaust.c01.cfg.recovery" + (".%d" % index if index else "")
		var file := FileAccess.open(path,FileAccess.WRITE)
		file.store_string("damaged branch")
	var original := FileAccess.open(fixture+"/exhaust.c01.cfg",FileAccess.WRITE)
	original.store_string("damaged original")
	original.close()
	var exhausted = Attempt.open(fixture+"/exhaust",1)
	check(exhausted.recovered and not exhausted.save_ok and exhausted._path.is_empty() and not exhausted.save(), "Recovery branch exhaustion prohibits writes")
	var bounded = Attempt.open("",1)
	# A whole route now includes a protected junction. Toggle an editable
	# edge so every cycle actually exercises an edit and erasure.
	var stroke := [[0,3],[1,3]]
	for index in 204:
		check(bounded.apply_stroke(stroke, index % 2 == 1).changed, "Each bounded-history edit changes the board")
	check(bounded.history.size() == 200 and bounded._valid_record(_legacy_record(bounded, true)), "Bounded legacy undo suffix stays replayable")
	check(bounded._record().history.is_empty(), "No capped session history leaks into a new save")

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 4 and args[0] == "--refusal-worker":
		_refusal_worker(args[1], args[2], args[3] == "true")
		for failure in failures:
			printerr("FAIL: ", failure)
		quit(0 if failures.is_empty() else 1)
		return
	_authored()
	_full_contract()
	_edits()
	_hints()
	_storage()
	_save_byte_reuse()
	_hint_history()
	_hint_refusal_cold()
	_light_hint_refusal()
	_nohint_cold()
	_recovery_hint_coverage()
	_legacy_pending_restart()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--parity-out="):
			var file := FileAccess.open(arg.trim_prefix("--parity-out="),FileAccess.WRITE)
			file.store_string(JSON.stringify(parity))
	for failure in failures:
		printerr("FAIL: ",failure)
	if failures.is_empty():
		print("PASS convoy: C01–60, public C07 collisions, atomic edits, exact diagnostic frames/recovery, constructive hints and persistence")
	quit(0 if failures.is_empty() else 1)


func _legacy_pending_restart() -> void:
	for truncated in [false, true]:
		var base := fixture + "/legacy-restart-%s" % truncated
		var a = Attempt.open(base, 1)
		_draw(a, Fixtures.audit("convoy", 1).routes)
		a.trial()
		a.finish_trial()
		var receipt: Dictionary = a.completion_receipt()
		var record := _legacy_record(a)
		record.history.append({"tracks": record.tracks.duplicate(), "action": {"restart": true}, "completed": true, "assisted": record.assisted})
		record.tracks = a.level.initial.duplicate()
		record.completed = false
		record.assisted = false
		if truncated:
			record.history = []
			record.truncated = true
		check(a._valid_record(record), "Legacy pending restart fixture is a valid existing save")
		var invalid: Dictionary = record.duplicate(true)
		invalid.victory["-1,-1"] = 1
		check(not a._valid_record(invalid), "Invalid victory tracks cannot prove a pending first clear")
		if not truncated:
			invalid = record.duplicate(true)
			invalid.history[-1].tracks["-1,-1"] = 1
			check(not a._valid_record(invalid), "A completed restart must replay legal tracks")
		var file := ConfigFile.new()
		file.set_value(a.SECTION, "attempt", record)
		check(file.save(a._path) == OK, "Write isolated legacy pending restart")
		var original := FileAccess.get_file_as_bytes(a._path)
		var restored = Attempt.open(base, 1)
		check(restored.completed and restored.tracks == a.tracks and restored.completion_receipt() == receipt and not restored.can_restart(), "Legacy pending first clear restores its original result and receipt")
		check(restored._valid_record(restored._record()) and restored.history.is_empty()
			and FileAccess.get_file_as_bytes(a._path) == original, "Legacy restoration validates its prior history without publishing it or rewriting disk")
		check(restored.last_trial == Model.simulate(restored.level, restored.tracks),
			"Unsigned legacy restarts use the recovered victory for playback")
		check(restored.consume_receipt(receipt.completionId), "Legacy first receipt can be signed exactly once")
		var signed = Attempt.open(base, 1)
		check(signed.completed and signed.receipt_consumed and not signed.consume_receipt(receipt.completionId) and signed.restart(), "Signed legacy result survives cold load and permits normal replay")


func _save_byte_reuse() -> void:
	var source := FileAccess.get_file_as_string("res://scenes/starport-convoy/convoy_attempt.gd")
	var save_source := source.get_slice("func save(", 1).get_slice("func _journey_change", 0)
	check(save_source.contains("rename_encoded") and save_source.contains("store_buffer(content)"),
		"Checkpoint reuses exact serialized bytes for main and confirmed copies")
	var base := fixture + "/byte-reuse"
	var a = Attempt.open(base, 3)
	check(a.save(), "Byte-reuse baseline persists")
	var original := FileAccess.get_file_as_bytes(a._path)
	var operation: Dictionary = Fixtures.audit("convoy", 3).routes[0]
	check(a.apply_stroke(operation.cells, operation.get("erase", false)).changed and a.save_ok, "Ordinary edit succeeds")
	check(FileAccess.get_file_as_bytes(a._path) == original and a._revision == 1, "A stroke does not replace an existing baseline")
	check(a.hint(1).layer == 1 and a._revision == 2, "A hint saves while tracks are edited")
	var main := FileAccess.get_file_as_bytes(a._path)
	var backup := FileAccess.get_file_as_bytes(a._path + ".confirmed")
	check(not main.is_empty() and main == backup, "Main and confirmed files contain identical serialized bytes")
	var cold = Attempt.open(base, 3)
	check(cold.tracks == cold.level.initial and cold.history.is_empty() and cold._revision == a._revision
		and cold.hint_seen == 1 and a.confirmed.tracks == a.level.initial and a.confirmed.history.is_empty(),
		"Checkpoint preserves hint facts while omitting session geometry")
	var forged: Dictionary = a._record()
	forged.tracks = a.tracks
	check(not a._valid_record(forged), "A v2 hint checkpoint cannot contain a partial layout")
	forged.tracks = a.level.initial
	forged.history = a.history
	check(not a._valid_record(forged), "A v2 hint checkpoint cannot smuggle in undo history")


func _full_contract() -> void:
	var budgets := []
	for level in Attempt.levels():
		if level.budget != null:
			budgets.append(level.id)
		var a = Attempt.open("", level.id)
		check(_draw(a, Fixtures.audit("convoy", level.id).routes).is_empty(), "Full budget witness accepted")
		for key in a.tracks:
			check(not level.fixed.has(key) and not level.junctions.has(key), "Budget counts only editable rail cells")
		if level.budget != null:
			check(a.tracks.size() <= level.budget, "Witness respects public budget")
	check(budgets == range(5, Attempt.levels().size() + 1), "Every released C05+ board publishes its rail allowance")
	var c07: Array = Fixtures.audit("convoy", 7).counterexamples.map(func(e): return e.id)
	check("same-target-collision" in c07 and "opposite-swap-collision" in c07, "C07 teaches both kinds of collision with real public strokes")
	check(Attempt.open("",21).level.budget == 10, "C21 retains its ten-cell early merge")
	check(Attempt.open("",27).level.budget == 16, "C27 publishes sixteen editable cells")
	check(Attempt.open("",30).level.budget == 18, "C30 budget is eighteen editable cells")
	# Exercise every authored initial track, including helpful partial networks.
	# The repair lessons must still have a genuine erase in their solution.
	for level in Attempt.levels():
		if level.initial.is_empty():
			continue
		var a = Attempt.open("", level.id)
		var facilities: Dictionary = a.level.duplicate(true)
		var erase_cell := str(level.initial.keys()[0]).split(",")
		var cells := [[int(erase_cell[0]), int(erase_cell[1])]]
		if level.id in [6,14,15,17,35]:
			var operations: Array = Fixtures.audit("convoy",level.id).routes
			check(operations[0].get("erase",false), "C%02d authored start/shared erasure exists" % level.id)
			cells = operations[0].cells
		check(a.apply_stroke(cells,true).changed and a.level == facilities, "C%02d erasure preserves fixed facilities" % level.id)
		check(a.undo() and a.tracks == a.level.initial, "Undo restores the complete initial layout")
	for number in [6,14,15,17,35]:
		check(not Attempt.open("",number).level.initial.is_empty(), "C%02d retains a genuine editable start or shared rail" % number)
	var breather = Attempt.open("", 40)
	check(not breather.tracks.is_empty() and Fixtures.audit("convoy", 40).routes.all(func(op): return not op.get("erase", false)), "C40 keeps its starting rails throughout the playable solution")
	for number in [25,30]:
		var a = Attempt.open("", number)
		_draw(a, Fixtures.audit("convoy", number).routes)
		if number == 25:
			check(a.level.budget != null, "C25 three-ship solve uses the public allowance")
		check(_ticks(a.trial()) == ({"a":9,"b":10,"c":7} if number == 25 else {"b":8,"c":9,"a":10}), "C%02d exact arrival timing" % number)


func _hint_refusal_cold() -> void:
	for seeded in [false, true]:
		var base := fixture + "/refused-%s" % seeded
		for stage in ["reveal", "complete"]:
			var output: Array = []
			var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--log-file", base + "-" + stage + ".log", "--script", "res://tests/convoy_attempt_test.gd", "--", "--refusal-worker", stage, base, str(seeded)], output, true)
			check(code == 0, "Separate headless %s process exited cleanly: %s" % [stage, str(output)])
		var outcome: Dictionary = Attempt.open(base, 3).first_outcome
		check(not outcome.is_empty(), "Separate completion worker wrote a first clear")
		if outcome.is_empty():
			continue
		check(not outcome.assisted and outcome.hint_trusted and outcome.hint_seen == 0, "Refused unseen answer preserves independent first clear across process exit")
	_hint_ownership()
	var base := fixture + "/same-depth"
	var a = Attempt.open(base, 3)
	check(a.save(), "Same-layer test baseline")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var before: Dictionary = a._record()
	var refused: Dictionary = a.hint(3)
	check(refused.layer == 0 and refused.cells.is_empty() and not a.save_ok and a._record() == before, "Concrete refusal never reveals or mutates help facts")
	DirAccess.remove_absolute(a._path + ".tmp")
	a.hint(3)
	check(a.save_ok and Attempt.open(base, 3).assisted, "Same depth retries persist revealed help")
	before = a._record()
	DirAccess.make_dir_absolute(a._path + ".tmp")
	refused = a.hint(3)
	check(refused.layer == 0 and refused.cells.is_empty() and a._record() == before, "Already-assisted same-depth reveal still requires a fresh save")
	DirAccess.remove_absolute(a._path + ".tmp")
	check(a.hint(3).layer == 3 and Attempt.open(base, 3).assisted, "Already-assisted same-depth retry saves then reveals")
	var stale = Attempt.open(base, 3)
	var current = Attempt.open(base, 3)
	check(current.restart() and current.hint(1).layer == 1, "Current instance establishes a new durable hint")
	var bytes := FileAccess.get_file_as_bytes(current._path)
	check(not stale.save(), "Older instance detects updated disk bytes")
	stale.hint(3)
	check(not stale.save_ok and FileAccess.get_file_as_bytes(current._path) == bytes, "Repeated same-depth help refuses stale overwrite")
	for layer in [1, 2]:
		var light = Attempt.open("", 3)
		light.hint(layer)
		check(light.restart_available() and light.restart(), "Hint-only board can restart at each light layer")
		check(light.hint_seen == 0 and not light.assisted and light.hint_trusted, "Restart resets only this attempt's hint facts")
	for number in [2, 3, 5, 8]:
		for sample in Fixtures.audit("convoy", number).counterexamples:
			var order_attempt = Attempt.open("", number)
			_draw(order_attempt, sample.routes)
			var trial: Dictionary = order_attempt.trial()
			if trial.status == "failure" and trial.error.kind == "order":
				check(order_attempt.hint(2).text == "比较谁该提前，或让抢先的小车多绕一段。", "Wrong-order relation supports either arrival adjustment")
	var fresh = Attempt.open(fixture + "/unassisted-fresh", 3)
	_draw(fresh, Fixtures.audit("convoy", 3).routes)
	fresh.trial()
	fresh.finish_trial()
	check(Attempt.open(fixture + "/unassisted-fresh", 3).first_outcome.hint_trusted, "Continuous first attempt proves no help")


func _refusal_worker(stage: String, base: String, seeded: bool) -> void:
	var a = Attempt.open(base, 3)
	if stage == "pause":
		var operation: Dictionary = Fixtures.audit("convoy", 3).routes[0]
		check(a.apply_stroke(operation.cells, operation.get("erase", false)).changed and a.save_ok
			and not FileAccess.file_exists(a._path), "Unassisted process keeps partial play only in memory before real exit")
	elif stage == "reveal":
		if seeded:
			check(a.save(), "Neutral attempt baseline persists")
		DirAccess.make_dir_absolute(a._path + ".tmp")
		var info: Dictionary = a.hint(3)
		check(not a.save_ok, "Help write is refused")
		check(info.layer == 0 and info.cells.is_empty() and not a.assisted and a.hint_seen == 0, "Every refused concrete step stays hidden with no assistance facts")
		check(a.history.is_empty(), "Help failure never mutates geometry")
		# Exit with the refusal still in place and with no assistance save retry.
	else:
		DirAccess.remove_absolute(a._path + ".tmp")
		check(a.tracks == a.level.initial and a.history.is_empty(), "Independent process starts with a clean board")
		_draw(a, Fixtures.audit("convoy", 3).routes)
		a.trial()
		check(a.finish_trial() and a.persisted_clear, "Cold process completes and confirms first clear")


func _hint_ownership() -> void:
	for scenario in ["edit", "restart", "complete", "deleted"]:
		var base: String = fixture + "/ownership-" + scenario
		var stale = Attempt.open(base, 3)
		check(stale.save(), "Ownership baseline persists")
		var current = Attempt.open(base, 3)
		match scenario:
			"edit":
				check(current.apply_stroke([[1, 0], [2, 0]]).changed and current.hint(2).layer == 2, "Other controller records a hint from an edited board")
			"restart":
				current.hint(1)
				check(current.restart(), "Other controller establishes a fresh attempt")
			"complete":
				check(current.hint_trusted, "Other controller resumes known no-hint coverage")
				_draw(current, Fixtures.audit("convoy", 3).routes)
				current.trial()
				check(current.finish_trial(), "Other controller completes")
			"deleted":
				check(DirAccess.remove_absolute(current._path) == OK, "Remove owned baseline fixture")
		var bytes := FileAccess.get_file_as_bytes(stale._path) if FileAccess.file_exists(stale._path) else PackedByteArray()
		var before: Dictionary = stale._record()
		for layer in [1, 2, 3, 3]:
			var info: Dictionary = stale.hint(layer)
			check(info.layer == 0 and info.cells.is_empty() and not stale.save_ok, "Lost %s ownership blocks new help and same-depth retries" % scenario)
			check(stale._record() == before, "Lost ownership never records unseen help")
		check((FileAccess.get_file_as_bytes(stale._path) if FileAccess.file_exists(stale._path) else PackedByteArray()) == bytes, "Stale help preserves newer or deleted disk state")
		if scenario == "restart":
			_draw(current, Fixtures.audit("convoy", 3).routes)
			current.trial()
			current.finish_trial()
			check(Attempt.open(base, 3).first_outcome.hint_trusted, "Other continuous attempt remains independent because stale controller revealed nothing")
	var exhausted = Attempt.open(fixture + "/exhaust", 1)
	var before: Dictionary = exhausted._record()
	check(exhausted.recovered and exhausted._path.is_empty(), "Recovery-exhausted fixture exists")
	check(exhausted.hint(3).layer == 0 and exhausted._record() == before, "Exhausted recovery never reveals an unowned answer or pollutes facts")


func _nohint_cold() -> void:
	var base := fixture + "/nohint-interrupted"
	for stage in ["pause", "complete"]:
		var output: Array = []
		var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--log-file", base + "-" + stage + ".log", "--script", "res://tests/convoy_attempt_test.gd", "--", "--refusal-worker", stage, base, "false"], output, true)
		check(code == 0, "Real unassisted interruption %s process succeeds: %s" % [stage, str(output)])
	var cold = Attempt.open(base, 3)
	check(cold.persisted_clear and not cold.assisted and cold.hint_seen == 0 and cold.hint_trusted and cold.first_outcome.hint_trusted, "Normal interrupted no-hint play retains independent first completion")


func _light_hint_refusal() -> void:
	for seeded in [false, true]:
		for layer in [1, 2]:
			var base := fixture + "/light-%s-%d" % [seeded, layer]
			var a = Attempt.open(base, 3)
			if seeded:
				check(a.save(), "Light refusal existing baseline")
			DirAccess.make_dir_absolute(a._path + ".tmp")
			var info: Dictionary = a.hint(layer)
			check(info.layer == layer and a.hint_seen == layer and not a.assisted and not a.save_ok, "Light clues remain available on first or later I/O refusal")
			var operation: Dictionary = Fixtures.audit("convoy", 3).routes[0]
			check(a.apply_stroke(operation.cells, operation.get("erase", false)).changed, "Normal play remains available after light refusal")
			DirAccess.remove_absolute(a._path + ".tmp")
			check(a.save(), "A later successful save flushes pending light facts")
			var cold = Attempt.open(base, 3)
			check(cold.hint_seen == layer and not cold.assisted and cold.hint_trusted, "Cold light facts remain known after successful save")
			_draw(cold, Fixtures.audit("convoy", 3).routes)
			cold.trial()
			cold.finish_trial()
			check(Attempt.open(base, 3).first_outcome.hint_seen == layer, "First completion records light help without concrete assistance")


func _recovery_hint_coverage() -> void:
	for with_backup in [false, true]:
		var base := fixture + "/recovery-hint-%s" % with_backup
		var a = Attempt.open(base, 3)
		check(a.save(), "Recovery coverage baseline")
		if with_backup:
			var operation: Dictionary = Fixtures.audit("convoy", 3).routes[0]
			check(a.apply_stroke(operation.cells, operation.get("erase", false)).changed and a.restart(), "Recovery fixture includes a reversible restart with formerly known history")
			var old := ConfigFile.new()
			old.set_value(Attempt.SECTION, "attempt", _legacy_record(a))
			check(old.save(a._path + ".confirmed") == OK, "Seed a real legacy history in the earlier backup")
		var backup: String = a._path + ".confirmed"
		var old_backup := FileAccess.get_file_as_bytes(backup)
		DirAccess.make_dir_absolute(backup + ".tmp")
		check(a.hint(3).layer == 3 and a.assisted, "Successful main L3 save can coexist with refused backup write")
		check(FileAccess.get_file_as_bytes(backup) == old_backup, "Refused backup remains behind the revealed answer")
		DirAccess.remove_absolute(backup + ".tmp")
		if not with_backup:
			var broken_backup := FileAccess.open(backup, FileAccess.WRITE)
			broken_backup.store_string("broken backup")
			broken_backup.close()
		var broken := FileAccess.open(a._path, FileAccess.WRITE)
		broken.store_string("broken newest assisted main")
		broken.close()
		var recovered_attempt = Attempt.open(base, 3)
		check(recovered_attempt.recovered and not recovered_attempt.hint_trusted and not recovered_attempt.assisted, "Unreliable unfinished backup or fresh recovery branch does not claim independence")
		if with_backup:
			check(recovered_attempt.history.is_empty() and not recovered_attempt.undo() and not recovered_attempt.hint_trusted, "Undo cannot resurrect trusted coverage from an unreliable backup history")
		check(recovered_attempt.save(), "Unknown coverage persists on a separate recovery branch")
		var cold = Attempt.open(base, 3)
		check(not cold.hint_trusted, "Cold recovery preserves unknown coverage")
		_draw(cold, Fixtures.audit("convoy", 3).routes)
		cold.trial()
		cold.finish_trial()
		check(not Attempt.open(base, 3).first_outcome.hint_trusted, "Completion after evidence loss remains neutral")
		check(FileAccess.get_file_as_string(a._path) == "broken newest assisted main", "Recovery never overwrites damaged original")
