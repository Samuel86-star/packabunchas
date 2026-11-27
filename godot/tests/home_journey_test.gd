extends SceneTree

const Journey := preload("res://app/home_journey.gd")
const Packing := preload("res://scenes/packing/packing_attempt.gd")
const Chart := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Bridge := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Convoy := preload("res://scenes/starport-convoy/convoy_attempt.gd")
var failures: Array[String] = []
var fixture := "/tmp/home-journey-%d" % OS.get_process_id()
var notices := 0

func _initialize() -> void:
	call_deferred("_run")

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)

func _notice() -> void:
	notices += 1

func _summary(active: int = 0, pending: int = 0, next: int = 1, cleared_count: int = 0, damaged: bool = false) -> Dictionary:
	return {"active": active, "pending": pending, "next": next, "cleared_count": cleared_count, "damaged": damaged}

func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	_persistence()
	_selection()
	_attempts()
	_scan_edges()
	_save_failures()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: durable journey order, damage/stale/failure protection, legacy selection, authored reachability and five verified save signals")
	quit(0 if failures.is_empty() else 1)

func _persistence() -> void:
	var path := fixture.path_join("journey.cfg")
	var j := Journey.new(path)
	check(not FileAccess.file_exists(path), "Cold journey read must not write")
	check(j.record_play(&"chart", 1) and j.record_play(&"packing", 1), "Confirmed plays persist in order")
	var restored := Journey.new(path)
	check(restored.sequence == 2 and restored.entries.packing.sequence == 2, "Reload retains monotonic order")
	check(not j.record_play(&"unknown", 1), "Unknown station rejected")
	check(restored.record_play(&"bridge", 1) and not j.record_play(&"signal", 1), "Stale journey cannot overwrite newer confirmed order")
	var empty := Journey.new("")
	check(not empty.record_play(&"packing", 1) and empty.sequence == 0, "Empty journey path means no persistence or confirmed sequence")
	var blocked := Journey.new(fixture.path_join("missing/journey.cfg"))
	check(not blocked.record_play(&"packing", 1) and blocked.sequence == 0, "Failed save never advances order")
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string("damaged journey")
	file.close()
	var bytes := FileAccess.get_file_as_bytes(path)
	var damaged := Journey.new(path)
	check(damaged.damaged and not damaged.record_play(&"packing", 1), "Damaged journey is read-only")
	check(FileAccess.get_file_as_bytes(path) == bytes, "Damaged journey bytes preserved")

func _selection() -> void:
	var j := Journey.new("")
	var summaries := {}
	for station in Journey.STATIONS:
		summaries[station] = _summary()
	check(j.resolve(summaries).kind == "recommend", "All-zero clean saves recommend packing")
	summaries.signal = _summary(1)
	summaries.chart = _summary(1)
	check(j.resolve(summaries).station == &"chart", "Legacy active precedence is deterministic")
	summaries.packing = _summary(0, 0, 2, 1)
	check(j.resolve(summaries).station == &"chart", "An active attempt beats cleared-next fallback")
	summaries.chart = _summary(0, 1, 2, 1)
	check(j.resolve(summaries).kind == "pending", "Pending receipt owns the unique focus")
	var ordered := Journey.new(fixture.path_join("ordered.cfg"))
	ordered.record_play(&"signal", 1)
	check(ordered.resolve(summaries).station == &"signal", "Confirmed order overrides legacy precedence")
	summaries.signal = _summary(0, 0, 0, 1)
	check(ordered.resolve(summaries).station == &"chart", "Completed station without reachable next cannot invent one")
	for station in Journey.STATIONS:
		summaries[station] = _summary(0, 0, 0, 1)
	check(j.resolve(summaries).kind == "none", "All complete permits no badge")
	for station in Journey.STATIONS:
		summaries[station] = _summary()
	summaries.convoy.damaged = true
	check(j.resolve(summaries).kind == "none", "Damaged zero-progress records cannot masquerade as first visit")

func _attempts() -> void:
	var packing_path := fixture.path_join("packing.cfg")
	var p := Packing.new(packing_path)
	p.verified_play_saved.connect(_notice)
	p.restart()
	check(notices == 0, "Restarting untouched packing does not count")
	check(p.move(0, Vector3i.ZERO) and notices == 1, "Packing valid edit is confirmed")
	check(Journey.scan_station(&"packing", packing_path).active == 1, "Packing scan restores active board")
	p.move(1, Vector3i(0, 1, 0))
	var at_clear := notices
	p.restart()
	p.move(0, Vector3i.ZERO)
	check(notices == at_clear and Journey.scan_station(&"packing", packing_path).next == 2, "Packing replay cannot replace mainline journey")

	var chart_dir := fixture.path_join("chart")
	DirAccess.make_dir_recursive_absolute(chart_dir)
	var puzzles: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	var puzzle: Dictionary = puzzles.J01
	var c := Chart.new(chart_dir.path_join("j01.cfg"), puzzle, "jigsaw:01")
	c.verified_play_saved.connect(_notice)
	var before := notices
	c.select(c.page_pieces()[0])
	check(notices == before, "Chart selection is not a meaningful board save")
	check(Journey.scan_station(&"chart", chart_dir).active == 0, "Selection-only chart save is not active progress")
	c.rotate()
	check(notices == before + 1 and Journey.scan_station(&"chart", chart_dir).active == 1, "Chart rotation persists real board progress")
	while not c.candidates().is_empty():
		c.change_page(1)
		var id: String = c.page_pieces()[0]
		c.select(id)
		while c.turns[id] != 0:
			c.rotate()
		var piece: Dictionary = c.piece(id)
		c.release_piece(id, int(piece.row), int(piece.col))
	check(Journey.scan_station(&"chart", chart_dir).pending == 1, "Chart pending first clear restored")
	before = notices
	check(c.consume_receipt(c.completion_id) and notices == before + 1, "First-clear receipt confirmation counts")
	c.restart()
	c.select(c.page_pieces()[0])
	c.rotate()
	check(notices == before + 1, "Chart replay cannot change journey order")

	var signal_path := fixture.path_join("signal.cfg")
	var s := SignalAttempt.new(signal_path, preload("res://assets/signal-play/s01.tres").data)
	s.verified_play_saved.connect(_notice)
	before = notices
	s.act({"type": "pan", "dx": 1, "dy": 0})
	check(notices == before and Journey.scan_station(&"signal", signal_path).active == 0, "Camera-only signal save is not active progress")
	s.act({"type": "place", "id": "E", "x": 20, "y": 20})
	check(notices == before + 1 and Journey.scan_station(&"signal", signal_path).active == 1, "Signal valid edit confirmed")

	var bridge_path := fixture.path_join("bridge")
	var b = Bridge.open(bridge_path, 1)
	b.verified_play_saved.connect(_notice)
	before = notices
	b.mark_assisted()
	check(notices == before, "Bridge assistance-only save is not a board change")
	b.return_piece("A")
	check(notices == before + 1 and Journey.scan_station(&"bridge", bridge_path).active == 1, "Bridge valid return confirmed")

	var convoy_path := fixture.path_join("convoy")
	var v = Convoy.open(convoy_path, 1)
	v.verified_play_saved.connect(_notice)
	before = notices
	v.apply_stroke(v.level.solution[0])
	check(notices == before + 1 and Journey.scan_station(&"convoy", convoy_path).active == 1, "Convoy accepted track confirmed")
	var broken := FileAccess.open(convoy_path + ".c01.cfg", FileAccess.WRITE)
	broken.store_string("damaged")
	broken.close()
	before = notices
	v.undo()
	check(notices == before, "Rejected stale save must not notify journey")
	check(Journey.scan_station(&"convoy", convoy_path).damaged, "Recovery still reports primary damage")

func _scan_edges() -> void:
	var undo_path := fixture.path_join("undo-packing.cfg")
	var undo_journey := Journey.new(fixture.path_join("undo-journey.cfg"))
	var undo_attempt := Packing.new(undo_path)
	undo_attempt.verified_play_saved.connect(func(): undo_journey.record_play(&"packing", 1))
	undo_attempt.move(0, Vector3i.ZERO)
	undo_attempt.undo()
	var undo_scan := Journey.scan_station(&"packing", undo_path)
	check(undo_scan.active == 0 and undo_journey.resolve({&"packing": undo_scan}).kind == "resume", "Confirmed play remains resumable after Undo reaches the initial board")
	# A later valid save is still locked behind the route's first uncleared node.
	var locked_path := fixture.path_join("locked-packing.cfg")
	var locked := Packing.new(locked_path, 4)
	locked.move(0, Vector3i.ZERO)
	var scan := Journey.scan_station(&"packing", locked_path)
	check(scan.active == 0 and scan.next == 1, "Locked P04 cannot become a false accessible resume")
	var before := FileAccess.get_file_as_bytes(locked_path)
	Journey.scan_station(&"packing", locked_path)
	check(FileAccess.get_file_as_bytes(locked_path) == before, "Cold scan never mutates gameplay progress")

	var bridge_path := fixture.path_join("complete-bridge")
	for id in range(1, Bridge.levels().size() + 1):
		var a = Bridge.open(bridge_path, id)
		for action in a.level.witness:
			match action.type:
				"place": a.place(action.id, Vector3i(action.x, action.y, action.z))
				"rotate": a.rotate(action.id, action.axis)
				"return": a.return_piece(action.id)
				"trial": a.trial()
		check(a.completed and a.consume_receipt(a.completion_id), "Bridge witness confirmed %d" % id)
	scan = Journey.scan_station(&"bridge", bridge_path)
	check(scan.next == 0 and scan.pending == 0 and scan.cleared_count == 4, "B04 end never advertises unimplemented B05")

	var signal_path := fixture.path_join("complete-signal.cfg")
	var a := SignalAttempt.new(signal_path, preload("res://assets/signal-play/s01.tres").data)
	for action in a.level.witness:
		var normalized: Dictionary = action.duplicate()
		for key in ["x", "y", "dx", "dy"]:
			if normalized.has(key):
				normalized[key] = int(normalized[key])
		a.act(normalized)
	a.read()
	check(a.cleared and Journey.scan_station(&"signal", signal_path).pending == 1, "Unread signal letter owns pending focus")
	a.close_letter()
	check(Journey.scan_station(&"signal", signal_path).pending == 1, "Closed but unconsumed signal receipt remains pending")
	check(a.consume_receipt(a.completion_id), "Signal receipt acknowledged")
	scan = Journey.scan_station(&"signal", signal_path)
	check(scan.pending == 0 and scan.next == 0, "S01 completion never advertises unimplemented S02")
	var before_notices := notices
	a.verified_play_saved.connect(_notice)
	a.restart()
	a.act({"type": "place", "id": "E", "x": 20, "y": 20})
	check(notices == before_notices, "Signal replay cannot change confirmed station order")

	var chart_dir := fixture.path_join("chart")
	var chart_path := chart_dir.path_join("j01.cfg")
	var damaged := FileAccess.open(chart_path, FileAccess.WRITE)
	damaged.store_string("damaged chart")
	damaged.close()
	before = FileAccess.get_file_as_bytes(chart_path)
	scan = Journey.scan_station(&"chart", chart_dir)
	check(scan.damaged and scan.cleared_count == 1, "Read-only chart scan recovers confirmed progress while reporting damage")
	check(FileAccess.get_file_as_bytes(chart_path) == before and not FileAccess.file_exists(chart_path + ".recovery"), "Cold recovery scan creates no recovery branch")
	var puzzle_ids: Array = preload("res://assets/chart-play/catalog.tres").data.puzzles.keys()
	puzzle_ids.sort()
	check(scan.next == str(puzzle_ids[1]).trim_prefix("J").to_int(), "Chart next follows actual sparse authored catalog")

	var bad_path := fixture.path_join("bad-packing.cfg")
	var bad := ConfigFile.new()
	bad.set_value("p01", "version", -1)
	bad.save(bad_path)
	before = FileAccess.get_file_as_bytes(bad_path)
	scan = Journey.scan_station(&"packing", bad_path)
	check(scan.damaged and scan.active == 0 and FileAccess.get_file_as_bytes(bad_path) == before, "Corrupt packing attempt is preserved and not resumable")

	for station in [&"packing", &"signal"]:
		var empty_cfg := fixture.path_join("invalid-%s.cfg" % station)
		var file := FileAccess.open(empty_cfg, FileAccess.WRITE)
		file.store_string("[unrelated]\nvalue=1\n")
		file.close()
		check(Journey.scan_station(station, empty_cfg).damaged, "Unrecognized %s file cannot count as a clean first visit" % station)

func _save_failures() -> void:
	var puzzle: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J01
	var signal_catalog: Dictionary = preload("res://assets/signal-play/s01.tres").data
	for empty in [false, true]:
		var path := "" if empty else fixture.path_join("no-directory/progress")
		var p := Packing.new(path)
		var c := Chart.new(path, puzzle, "jigsaw:01")
		var s := SignalAttempt.new(path, signal_catalog)
		var b = Bridge.open(path, 1)
		var v = Convoy.open(path, 1)
		for attempt in [p, c, s, b, v]:
			attempt.verified_play_saved.connect(_notice)
		var before := notices
		p.move(0, Vector3i.ZERO)
		c.select(c.page_pieces()[0])
		c.rotate()
		s.act({"type": "place", "id": "E", "x": 20, "y": 20})
		b.return_piece("A")
		v.apply_stroke(v.level.solution[0])
		check(notices == before, "Five attempts suppress confirmed notifications for %s" % ("empty paths" if empty else "failed saves"))
