extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const Journey := preload("res://app/home_journey.gd")
const ROUTE := preload("res://scenes/packing/packing_route.tscn")
const BOARD := preload("res://scenes/packing/packing_board.tscn")
const ORDER := [1, 2, 4, 3, 5, 6]
var failures: Array[String] = []
var folder := "/tmp/packing-order-%d" % OS.get_process_id()
var destination := ""


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _legacy_file(path: String, clears: Array, started: int = 0, undo_initial: bool = false) -> void:
	var file := ConfigFile.new()
	for identity in ORDER:
		if identity not in clears and identity != started:
			continue
		var id := ORDER.find(identity) + 1
		var a := Attempt.new("", id)
		if identity == started:
			check(Support.apply(a, Support.cases()[id - 1].witness[0]), "Legacy partial action")
			if undo_initial:
				check(a.undo(), "Legacy undo returns to initial geometry")
		# Write the pre-reorder schema directly: p03 is the five-step source,
		# p04 is the two-step source, and resume_id is the original source ID.
		var section := "p%02d" % identity
		for pair in [["version", int(a.level.version)], ["signature", a._signature()],
			["poses", a.poses], ["history", a.history], ["cabin_turns", a._cabin_turns],
			["held_cabin", a.held_cabin], ["history_cabins", a._history_cabins],
			["history_truncated", a._history_truncated], ["cleared", identity in clears],
			["completion_id", "packing:%02d:legacy-receipt" % identity if identity in clears else ""]]:
			file.set_value(section, pair[0], pair[1])
	file.set_value("packing", "resume_id", started)
	check(file.save(path) == OK, "Seed isolated old file")


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		destination = args[0]
		DirAccess.make_dir_recursive_absolute(destination)
	var catalog: Dictionary = (load("res://assets/packing-route/catalog.tres") as JSON).data
	check(catalog.boards.size() == 30, "Thirty boards stay open")
	for i in ORDER.size():
		var a := Attempt.new("", i + 1)
		check(int(a.level.id) == i + 1 and int(a.level.saveId) == ORDER[i], "Display/source identity mapping")
		check(Attempt._section(i + 1) == "p%02d" % ORDER[i], "Save sections keep old identity")
		check(catalog.levels[i].title == a.level.title, "Map and editor name same puzzle")
	check(Support.cases()[2].witness.size() == 2 and Support.cases()[3].witness.size() == 5, "Two-step puzzle precedes five-step puzzle")
	var route := ROUTE.instantiate()
	root.add_child(route)
	check(route.load_route(), "Load current map")
	var scenarios := [
		{"name": "old3-clear", "clear": [1, 2, 3], "started": 0, "next": 3, "resume": 0},
		{"name": "old4-started", "clear": [1, 2, 3], "started": 4, "next": 3, "resume": 3},
		{"name": "old3-started", "clear": [1, 2], "started": 3, "next": 3, "resume": 4},
		{"name": "old4-clear", "clear": [1, 2, 4], "started": 0, "next": 4, "resume": 0},
		{"name": "both-clear", "clear": [1, 2, 3, 4], "started": 0, "next": 5, "resume": 0},
		{"name": "clear-gap", "clear": [1, 4], "started": 3, "next": 2, "resume": 0},
		{"name": "chapter-clear", "clear": [1, 2, 3, 4, 5, 6], "started": 0, "next": 7, "resume": 0},
	]
	for scenario in scenarios:
		var path := folder.path_join(scenario.name + ".cfg")
		_legacy_file(path, scenario.clear, scenario.started)
		var bytes := FileAccess.get_file_as_bytes(path)
		var progress := Attempt.read_progress(path)
		var summary := Journey.scan_station(&"packing", path)
		check(not summary.damaged and summary.next == scenario.next and summary.active == (scenario.next if scenario.resume == scenario.next else 0),
			"Home scans mapped clear/active state: " + scenario.name)
		check(progress.resume_id == scenario.resume and progress.cleared.size() == scenario.clear.size(), "Progress uses display IDs: " + scenario.name)
		route.set_progress(progress.cleared, progress.resume_id)
		for id in range(1, 7):
			var expected := &"complete" if ORDER[id - 1] in scenario.clear else (&"current" if id in [scenario.next, scenario.resume] else (&"locked_checkpoint" if id == 6 else &"locked"))
			check(route.level_state(id) == expected, "Map reachability %s level %d" % [scenario.name, id])
		check(route._current == scenario.next and route.level_state(7) == (&"current" if scenario.next == 7 else &"locked"), "Seventh opens exactly after the first chapter")
		var choice: Dictionary = Journey.new("").resolve({&"packing": summary}).stations.packing
		check(choice.kind == "complete" if scenario.next == 0 else choice.level == route._current, "Home chooses the map’s current display node, including reordered saves")
		for identity in scenario.clear:
			var a := Attempt.new(path, ORDER.find(identity) + 1)
			check(a.persisted_clear and a.completion_id == "packing:%02d:legacy-receipt" % identity, "Old first-clear receipt follows source puzzle")
		check(FileAccess.get_file_as_bytes(path) == bytes, "Reading reordered progress leaves old bytes untouched")
		if scenario.resume > 0:
			var state := Attempt.new(path, scenario.resume)
			var expected := Attempt.new("", scenario.resume)
			Support.apply(expected, Support.cases()[scenario.resume - 1].witness[0])
			check(state.started and state.poses == expected.poses and state._cabin_turns == expected._cabin_turns and state.history == expected.history, "Old partial board and undo history follow source puzzle")
			for step in Support.cases()[scenario.resume - 1].witness.slice(1):
				check(Support.apply(state, step), "Resume same old puzzle to completion")
			check(state.persisted_clear and state.completion_id.begins_with("packing:%02d:" % scenario.started), "New first-clear uses stable source identity")
			var receipt := state.completion_id
			state.restart()
			check(Attempt.new(path, scenario.resume).completion_id == receipt, "Replay cannot duplicate or move receipt")
		DirAccess.remove_absolute(path)
	_undo_resume()
	route.queue_free()
	await process_frame
	if not destination.is_empty():
		await _capture()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: packing 3/4 order, old sections/boards/history/receipts, first-gap and prior-resume reachability, Home labels and chapter-two unlock")
	quit(0 if failures.is_empty() else 1)


func _undo_resume() -> void:
	for identity in [3, 4]:
		var path := folder.path_join("undo-%d.cfg" % identity)
		_legacy_file(path, [1, 2], identity, true)
		var legacy_path := folder.path_join("old-journey-%d.cfg" % identity)
		var legacy := ConfigFile.new()
		legacy.set_value("journey", "record", {"version": 1, "sequence": 1, "entries": {&"packing": {"sequence": 1, "level": identity}}})
		check(legacy.save(legacy_path) == OK, "Seed old journey index")
		var journey := Journey.new(legacy_path)
		var display := ORDER.find(identity) + 1
		var summary := Journey.scan_station(&"packing", path)
		var choice: Dictionary = journey.resolve({&"packing": summary}).stations.packing
		check(choice.kind == ("resume" if display == summary.next else "next") and choice.level == summary.next, "Undo evidence resumes the same puzzle only when it is the map’s current node")
		var index_path := folder.path_join("journey-%d.cfg" % identity)
		var fresh := Journey.new(index_path)
		check(fresh.record_play(&"packing", display) and Journey.new(index_path).entries.packing.level == identity, "New journey writes stable identity")
		var state := Attempt.new(path, display)
		state.restart()
		var file := ConfigFile.new()
		file.load(path)
		check(file.get_value("packing", "resume_id") == identity, "New writes keep stable resume identity")
		DirAccess.remove_absolute(path)
		DirAccess.remove_absolute(index_path)


func _capture() -> void:
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := BOARD.instantiate()
		view.add_child(board)
		for id in [3, 4]:
			board.begin(Attempt.new("", id))
			board.fit(Rect2(Vector2.ZERO, dimensions), dimensions.x / 390.0)
			board.set_reduced_motion(true)
			await process_frame
			await RenderingServer.frame_post_draw
			view.get_texture().get_image().save_png(destination.path_join("packing-%d-%d.png" % [id, dimensions.x]))
		board.queue_free()
		await process_frame
		var route := ROUTE.instantiate()
		view.add_child(route)
		route.load_route()
		route.set_progress(PackedInt32Array([1, 2]), 4)
		route.fit(Rect2(Vector2.ZERO, dimensions), dimensions.x / 390.0)
		route.open(true)
		await process_frame
		await RenderingServer.frame_post_draw
		view.get_texture().get_image().save_png(destination.path_join("packing-gap-%d.png" % dimensions.x))
		view.queue_free()
		await process_frame
