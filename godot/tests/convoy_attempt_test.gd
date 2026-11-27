extends SceneTree

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
var failures: Array = []
var fixture := "/tmp/convoy-attempt-%d" % OS.get_process_id()
var parity := []


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, detail: String) -> void:
	if not ok:
		failures.append(detail)


func _draw(a, paths: Array) -> String:
	for path in paths:
		var edit: Dictionary = a.apply_stroke(path)
		if not edit.ok:
			return edit.code
	return ""


func _authored() -> void:
	check(Attempt.levels().size() == 24, "24 playable boards")
	for number in range(1, 25):
		var a = Attempt.open("", number)
		check(a.level.ceremony_tier == ("grand" if number in [2, 8, 12, 17, 24] else "standard"), "explicit tier %d" % number)
		check(_draw(a, a.level.solution) == "", "accepted witness %d" % number)
		var sim: Dictionary = a.trial()
		parity.append({"tracks": a.tracks, "sim": sim})
		check(sim.status == "success" and sim.arrivals == a.level.order, "successful witness %d" % number)
		check(Model.all_connected(a.level, a.tracks), "all boats physically connected %d" % number)
		var ticks := []
		for i in range(1, sim.frames.size()):
			if sim.frames[i].arrivals != sim.frames[i - 1].arrivals:
				ticks.append(i)
		check(ticks == a.level.design.arrivalTicks, "published arrival ticks %d" % number)
		check(not a.cleared and a.finish_trial() and a.completed and a.cleared, "success recorded at final playback %d" % number)
		for failure in a.level.counterexamples:
			var bad = Attempt.open("", number)
			var code := _draw(bad, failure.paths)
			if failure.has("tick"):
				var report: Dictionary = bad.trial()
				parity.append({"tracks": bad.tracks, "sim": report})
				check(code.is_empty() and report.status == "failure", "accepted failing route %d" % number)
				if report.status != "failure":
					continue
				check(report.error.code == failure.expect and report.error.tick == failure.tick and report.ticks == failure.tick - 1, "exact failure %d %s" % [number, failure.name])
				if failure.has("cell"):
					check(failure.cell in report.error.cells, "failure location %d %s" % [number, failure.name])
				check(not bad.finish_trial(), "failure does not complete")
			else:
				parity.append({"tracks": bad.tracks, "reject": code})
				check(code == failure.expect, "entire counterexample stroke rejected %d %s" % [number, failure.name])


func _edits() -> void:
	var a = Attempt.open("", 17)
	var budget: Dictionary = a.apply_stroke(a.level.counterexamples[0].paths[0])
	check(budget.code == "budget" and budget.projected == 6 and budget.cell == [5, 2] and a.tracks.is_empty() and a.history.is_empty(), "budget 6/5 first offending cell without commit")
	a = Attempt.open("", 24)
	_draw(a, a.level.solution)
	budget = a.preview_stroke([[3,0], [4,0]])
	check(budget.projected == 19 and budget.cell == [3,0] and a.tracks.size() == 17, "C24 full projection 19/17 preserves first exceeding cell")
	a = Attempt.open("", 1)
	var before: Dictionary = a.tracks.duplicate()
	for stroke in [[[1, 2], [0, 2]], [[4, 2]], [[1, 2], [2, 2]]]:
		var erase: Dictionary = a.apply_stroke(stroke, true)
		check(not erase.ok and before == a.tracks and a.history.is_empty(), "protected endpoints and cargo reject entire erase")
	check(a.apply_stroke([Vector2i(1, 2), Vector2i(1, 3)]).changed, "accept native grid vectors")
	var changed: Dictionary = a.tracks.duplicate()
	check(not a.apply_stroke([[1, 3], [1, 2], [1, 3]]).ok and a.tracks == changed and a.history.size() == 1, "self-intersection rejected atomically")
	check(not a.apply_stroke([[0, 0], [1, 1]]).ok and a.history.size() == 1, "diagonal rejected")
	check(a.apply_stroke([[1, 2]], true).changed and a.tracks.is_empty(), "erase disconnects both editable neighbors")
	check(not a.apply_stroke([[1, 2]], true).changed and a.history.size() == 2, "empty erase has no history")
	check(a.undo() and a.tracks == changed and a.undo() and a.tracks == before, "undo each atomic edit")
	a = Attempt.open("", 2)
	check(a.apply_stroke([[0, 2], [1, 2]]).changed, "allowed fixed port connection")
	check(not a.apply_stroke([[1, 1], [1, 2]]).ok and not a.apply_stroke([[1, 2]], true).ok and not a.apply_stroke([[4, 2]], true).ok, "fixed old rail and merge protected")
	a = Attempt.open("", 1)
	check(_draw(a, [[[0, 2], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2]]]) == "" and a.trial().status == "success", "alternative northern C01 path accepted")


func _diagnostics() -> void:
	var cycle := {"w": 3, "h": 3, "blocks": [], "fixed": {}, "junctions": {"1,1": {"inputs": ["W","S"], "output": "E"}}, "exit": {"x": 0,"y": 0}, "ships":[{"id":"a","x":0,"y":1}], "order":["a"], "budget":null}
	var rails := {"0,1": 2, "2,1": 12, "2,2": 9, "1,2": 3}
	var r := Model.simulate(cycle, rails)
	check(r.error.kind == "cycle" and r.error.tick == r.frames.size() and not Model.all_connected(cycle, rails), "cycle stops on repeated full boat state")
	cycle.junctions["1,1"] = {"inputs": ["E","S"], "output": "W"}
	r = Model.simulate(cycle, rails)
	check(r.error.code == "broken" and r.error.kind == "reverse" and r.error.cells == [[1,1]] and r.ticks == 0, "reverse merge diagnosed on attempted entry")
	var mixed := {"w":4, "h":4, "ships":[{"id":"a","x":0,"y":1},{"id":"b","x":1,"y":0},{"id":"c","x":3,"y":3}], "order":["a","b","c"], "exit":{"x":3,"y":2}, "blocks":[], "fixed":{}, "budget":null, "junctions":{"1,1":{"inputs":["W","N"],"output":"E"}}}
	r = Model.simulate(mixed, {"0,1":2,"1,0":4,"3,3":2})
	check(r.error.kind == "broken" and r.error.cells == [[4,3], [1,1]] and r.ticks == 0, "same tick preserves broken edge and separate collision without moving any boat")
	var a = Attempt.open("", 24)
	_draw(a, a.level.counterexamples[0].paths)
	r = a.trial()
	check(r.error.kind == "order" and r.ticks == 6 and r.error.tick == 7 and r.arrivals.is_empty(), "C24 failure freezes tick six")
	check(r.error.approaches.b.back() == [4,4] and r.error.approaches.c.back() == [4,4] and r.error.approaches.b[-2] == [4,3] and r.error.approaches.c[-2] == [5,4], "C24 two independent incoming paths to second merge")
	check(Model.all_connected(a.level, a.tracks), "fully connected can still fail order")
	var snapshot: Dictionary = a.trial_tracks.duplicate()
	var edits: int = a.history.size()
	check(a.apply_stroke([[6, 2]], true).changed and a.tracks != snapshot and a.trial_tracks == snapshot and a.last_trial == r and a.history.size() == edits + 1, "edits keep separate previous failure snapshot")
	a.trial()
	check(a.trial_tracks == a.tracks and a.last_trial != r and a.history.size() == edits + 1, "rerun replaces snapshot without edits")


func _hints() -> void:
	for n in [1, 2, 17, 24]:
		var a = Attempt.open("", n)
		if n in [2, 24]:
			_draw(a, a.level.counterexamples[0].paths)
		if n == 17:
			a.apply_stroke([[0,2], [1,2], [2,2]])
		var before: Dictionary = a.tracks.duplicate()
		var count: int = a.history.size()
		check(a.hint(1).layer == 1 and not a.hint(2).cells.is_empty() and not a.assisted, "observation and relation are free %d" % n)
		for i in 60:
			if Model.simulate(a.level, a.tracks).status == "success":
				break
			var h: Dictionary = a.hint(3)
			if i == 0:
				check(a.tracks == before and a.history.size() == count and a.assisted, "hint touches neither layout nor undo stack %d" % n)
			if h.layer != 3:
				check(false, "witness repair unavailable %d" % n)
				break
			check(a.apply_stroke(h.cells, h.erase).changed, "one independently executable hint %d" % n)
		check(a.trial().status == "success" and a.ever_assisted, "constructive half-board repair reaches success %d" % n)


func _storage() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var base := fixture + "/offline"
	var a = Attempt.open(base, 2)
	check(a.hint(3).layer == 3, "assist recorded before editing")
	_draw(a, a.level.solution)
	var cold = Attempt.open(base, 2)
	check(cold.started and cold.tracks == a.tracks and cold.history == a.history and cold.assisted, "cold resume after edits")
	check(cold.restart() and not cold.assisted and cold.ever_assisted and cold.undo() and cold.assisted and cold.tracks == a.tracks, "restart undo and attempt vs lifetime assistance")
	cold.trial()
	cold.finish_trial()
	var receipt: Dictionary = cold.completion_receipt()
	check(receipt.levelId == "convoy:02" and receipt.firstClear, "station receipt identity")
	cold = Attempt.open(base, 2)
	check(cold.completed and cold.last_trial.status == "success" and cold.completion_receipt() == receipt, "cold outcome and receipt restored")
	check(cold.consume_receipt(receipt.completionId) and not cold.consume_receipt(receipt.completionId), "single consume")
	cold = Attempt.open(base, 2)
	check(not cold.consume_receipt(receipt.completionId), "consumption survives cold process")
	cold.restart()
	check(cold.undo() and cold.completed and cold.receipt_consumed and cold.completion_id == receipt.completionId, "undo finished restart preserves consumed identity")
	cold.restart()
	_draw(cold, cold.level.solution)
	cold.trial()
	check(cold.finish_trial() and not cold.first_clear and cold.completion_id != receipt.completionId and not cold.assisted, "replay new id, no first or stale assisted stamp")
	check(Attempt.open(base, 2).first_outcome.assisted and cold.first_outcome.completionId == receipt.completionId, "independent replay preserves confirmed assisted first outcome")
	check(Attempt.read_progress(base).available == PackedInt32Array([1,3]), "per-station unlock")
	var stale = Attempt.open(base, 2)
	cold.consume_receipt(cold.completion_id)
	check(not stale.consume_receipt(stale.completion_id) and not stale.receipt_consumed, "stale writer cannot reissue consumed receipt")
	var actual := base + ".c02.cfg"
	var corrupt := FileAccess.open(actual, FileAccess.WRITE)
	corrupt.store_string("broken!")
	corrupt.close()
	var restored = Attempt.open(base, 2)
	check(restored.recovered and restored.completed and restored.completion_id == cold.completion_id and restored.receipt_consumed, "recover last verified backup")
	restored.restart()
	check(FileAccess.get_file_as_string(actual) == "broken!" and Attempt.open(base, 2).tracks == restored.tracks, "recover to separate branch; damaged bytes retained")
	var failure = Attempt.open(fixture + "/missing/attempt", 1)
	check(failure.apply_stroke([[1,2],[1,3]]).changed and not failure.save_ok and not failure.history.is_empty(), "write failure keeps live edit")
	DirAccess.make_dir_recursive_absolute(fixture + "/missing")
	check(failure.save() and Attempt.open(fixture + "/missing/attempt", 1).tracks == failure.tracks, "retry saves retained edit")
	# A structurally valid board with a fabricated undo action is still invalid.
	var forged = Attempt.open(fixture + "/history", 1)
	forged.apply_stroke([[1,2],[1,3]])
	var invalid: Dictionary = forged.confirmed.duplicate(true)
	invalid.history[0].action.cells = [[2,2]]
	check(not forged._valid_record(invalid), "corrupt edit chain rejected")
	invalid = forged.confirmed.duplicate(true)
	invalid.version += 1
	check(not forged._valid_record(invalid), "unknown save version rejected")
	var cold_base := fixture + "/bounded"
	var bounded = Attempt.open("", 2)
	for i in 204:
		bounded.apply_stroke([[0,0],[1,0]]) if i % 2 == 0 else bounded.apply_stroke([[0,0]], true)
	check(bounded.history.size() == 200 and bounded._valid_record(bounded._record()), "bounded undo history remains replayable after truncation")
	bounded._path = cold_base + ".c02.cfg"
	check(bounded.save() and Attempt.open(cold_base, 2).history == bounded.history, "cold resume of 200-action suffix")


func _run() -> void:
	_authored()
	_edits()
	_diagnostics()
	_hints()
	_storage()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--parity-out="):
			var f := FileAccess.open(arg.trim_prefix("--parity-out="), FileAccess.WRITE)
			f.store_string(JSON.stringify(parity))
			f.close()
	for m in failures:
		print("FAIL ", m)
	if failures.is_empty():
		print("PASS convoy: 24 authored levels, ", parity.size() - 24, " counterexamples, atomic strokes, synchronous diagnostics, current-layout hints and isolated persistence")
	quit(0 if failures.is_empty() else 1)
