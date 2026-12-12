extends SceneTree
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Replay := preload("res://scenes/starport-convoy/convoy_replay.gd")
const Obstruction := preload("res://scenes/starport-convoy/convoy_obstruction.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const Board := preload("res://scenes/starport-convoy/convoy_board.gd")
var failures: Array[String] = []

func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr(message)

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var input := ""
	var output := ""
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--input="):
			input = argument.trim_prefix("--input=")
		if argument.begins_with("--output="):
			output = argument.trim_prefix("--output=")
	var cases: Array = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string(input)))
	var results := []
	for spec in cases:
		var tracks := {}
		var events := []
		for op in spec.operations:
			var edit := Model.apply_stroke(spec.level, tracks, op.cells, op.get("erase", false))
			if edit.ok:
				tracks = edit.tracks
			events.append({"ok": edit.ok, "code": edit.get("code", ""), "tracks": tracks})
		var sim := Model.simulate(spec.level, tracks)
		var result := {"events": events, "sim": sim}
		if spec.has("recoveryOperations"):
			result.recovery = await _recovery(spec)
		results.append(result)
	_signatures(cases[0].level, cases[5].level, output.get_base_dir())
	var queue: Dictionary = cases[2]
	var crash := Model.simulate(queue.level, queue.tracks)
	var note := Replay.build(queue.level, crash)
	check(note.title == "①还在停靠，后车追上啦！" and note.detail == "前车停一拍，后车错开", "Rear-end note names the waiting car and its short cause")
	var fx := Obstruction.new()
	fx.start(queue.level, crash, false)
	check(fx.has_dizzy_stars() and fx.ids.size() == 2, "Rear-end retains both cars' existing stars")
	var loop := Model.simulate(cases[3].level, cases[3].tracks)
	fx.start(cases[3].level, loop, false)
	check(fx.cycle_paths.has("a") and fx.cycle_paths.a.size() > 2, "Cycle presentation includes wait state instead of highlighting a stationary beat")
	await _board(cases[0], queue)
	var file := FileAccess.open(output, FileAccess.WRITE)
	file.store_string(JSON.stringify(results))
	file.close()
	print("PASS native stop signature, wait pose, reduced pulse, replay and hint checks" if failures.is_empty() else "FAIL native stops")
	quit(int(not failures.is_empty()))

func _signatures(stop_level: Dictionary, old_level: Dictionary, directory: String) -> void:
	var old = Attempt.open_fixture(old_level)
	var old_fields := [old_level.get("levelVersion", 1), old_level.rulesVersion, old_level.revision, old_level.id, old_level.w, old_level.h, old_level.ships, old_level.order, old_level.blocks, old_level.fixed, old_level.junctions, old_level.exit, old_level.initial, old_level.budget]
	check(old._signature == var_to_str(old_fields).sha256_text(), "Old no-stop signature remains byte-identical")
	var empty: Dictionary = old_level.duplicate(true)
	empty.stops = {}
	check(Attempt.open_fixture(empty)._signature == old._signature, "Empty stops do not perturb legacy signature")
	var changed: Dictionary = stop_level.duplicate(true)
	var stop = Attempt.open_fixture(changed)
	changed.stops = {"1,0": 10}
	check(Attempt.open_fixture(changed)._signature != stop._signature, "Moving stop invalidates stored geometry signature")
	changed.stops = {"2,0": 5}
	check(Attempt.open_fixture(changed)._signature != stop._signature, "Rotating stop invalidates stored geometry signature")
	var record: Dictionary = stop._record()
	check(not Attempt.open_fixture(changed)._valid_record(record), "Mismatched stop record cannot load")
	var base := directory.path_join("save-stop")
	var saved = Attempt.open_fixture(stop_level, base)
	check(saved.save(), "Stop attempt writes to an isolated real save")
	check(not Attempt.open_fixture(stop_level, base).recovered, "Same stop geometry resumes its real save")
	var bytes := FileAccess.get_file_as_bytes(base + ".c01.cfg")
	var different = Attempt.open_fixture(changed, base)
	check(different.recovered and not different.completed, "Changed stop geometry rejects old save through recovery")
	check(FileAccess.get_file_as_bytes(base + ".c01.cfg") == bytes, "Signature recovery leaves original save untouched")
	var old_base := directory.path_join("save-old")
	check(Attempt.open_fixture(old_level, old_base).save(), "Old fixture can write its unchanged signature")
	check(not Attempt.open_fixture(empty, old_base).recovered, "Explicit empty stops resumes no-stop save without migration")

func _board(spec: Dictionary, queue: Dictionary) -> void:
	var b := Board.new()
	root.add_child(b)
	b.set_process(false)
	b.set_sound_enabled(false)
	b.size = Vector2(320,568)
	var labelled: Dictionary = spec.level.duplicate(true)
	labelled.trialLabel = "S01"
	var a = Attempt.open_fixture(labelled)
	a.tracks = spec.tracks
	b.begin(a, false)
	b.fit(Rect2(0,0,320,534))
	await process_frame
	await process_frame
	check(b.art.measurements().get("title", {}).get("copy", "") == "S01 · 停一拍", "Isolated trial title uses its explicit S01 label")
	b.trial()
	b.trial_tick = 2
	b._clock = 0.0
	var at: Vector2 = b.visible_boats()[0].at
	b._clock = Board.BEAT * .5
	check(b.visible_boats()[0].at == at, "Waiting cart stays completely still, without walking hop")
	check(b.stop_waiting("2,0") and b.stop_pulse("2,0") > .6, "Waiting copper plaque pulses within the occupied beat")
	b.set_reduced_motion(true)
	var pulse: float = b.stop_pulse("2,0")
	b._clock = Board.BEAT * .8
	check(b.stop_pulse("2,0") == pulse and b.visible_boats()[0].at == at, "Reduced motion keeps both plaque and waiting cart static")
	var repair_level: Dictionary = spec.level.duplicate(true)
	repair_level.hintTracks = spec.tracks.duplicate()
	var repair = Attempt.open_fixture(repair_level)
	var step: Dictionary = repair._witness_step()
	check(not step.is_empty() and step.cells.size() == 2, "Concrete hint can construct through a free fixed stop")
	var q = Attempt.open_fixture(queue.level)
	q.tracks = queue.tracks
	check(q._hint_info(1).text == "前车停一拍，后车追上啦。", "First hint distinguishes rear-end from simultaneous arrival")
	b.queue_free()
	await process_frame


func _recovery(spec: Dictionary) -> Dictionary:
	var b := Board.new()
	root.add_child(b)
	b.set_process(false)
	b.set_sound_enabled(false)
	b.size = Vector2(320,568)
	var a = Attempt.open_fixture(spec.level)
	for op in spec.operations:
		check(a.apply_stroke(op.cells, op.get("erase", false)).ok, "Authored failed attempt accepts its route")
	b.begin(a, false)
	b.fit(Rect2(0,0,320,534))
	b.trial()
	for index in b._trial.frames.size() + 1:
		b._advance_one()
	check(b.phase == "failure", "Real authored counterexample enters failure state")
	var events := []
	for op in spec.recoveryOperations:
		if op.get("undo", false):
			b._undo()
			check(b.phase == "edit", "Undo leaves real failure state ready to edit")
		else:
			check(a.apply_stroke(op.cells).ok, "Recovery path is accepted on the same attempt")
		events.append({"ok": true, "code": "", "tracks": a.tracks.duplicate()})
	b.trial()
	var sim: Dictionary = b._trial.duplicate(true)
	check(sim.status == "success", "Recovered authored attempt reaches legal success")
	b.queue_free()
	await process_frame
	return {"events": events, "sim": sim}
