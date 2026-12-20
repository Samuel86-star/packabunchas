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
	return {"active": active, "pending": pending, "next": next, "cleared_count": cleared_count, "damaged": damaged, "available_count": 30}

func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	_persistence()
	_hidden_station_legacy_index()
	_undone_continuations()
	_selection()
	_completion_selection()
	_attempts()
	_incremental_guards()
	_replay_notifications()
	_scan_edges()
	_packing_scan_matrix()
	_completed_catalogs()
	_save_failures()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: independent continuation evidence, damage/stale/failure protection, legacy selection, authored reachability and five verified save signals")
	quit(0 if failures.is_empty() else 1)


static func signal_witness() -> Array:
	return preload("res://tests/ch1_fixtures.gd").audit("signal", 1).witness


static func make_packing_save(path: String, count: int, long_history: bool = false, broken_neighbor: bool = false) -> Error:
	if count == 0:
		return OK
	# Cleared records may legitimately hold an untouched replay. This exercises
	# every authored board's restore contract without inventing solved geometry.
	var rules := load("res://assets/packing-route/catalog.tres") as JSON
	var file := ConfigFile.new()
	for id in range(1, mini(count, rules.data.boards.size()) + 1):
		var a := Packing.new("", id)
		if id == 1 and long_history:
			for step in Packing.HISTORY_LIMIT + 20:
				if not a.move(0, Vector3i(-1, -1, (step + 1) % 4)):
					return ERR_INVALID_DATA
		var section := Packing._section(id)
		file.set_value(section, "version", int(a.level.version))
		file.set_value(section, "signature", a._signature())
		file.set_value(section, "completion_id", "" if id == 1 and long_history else "packing:%02d:fixture" % id)
		file.set_value(section, "poses", a.poses)
		file.set_value(section, "history", a.history)
		file.set_value(section, "cleared", not (id == 1 and long_history))
		file.set_value(section, "cabin_turns", a._cabin_turns)
		file.set_value(section, "held_cabin", a.held_cabin)
		file.set_value(section, "history_cabins", a._history_cabins)
		file.set_value(section, "history_truncated", a._history_truncated)
	if broken_neighbor:
		file.set_value("p02", "version", -1)
	return file.save(path)


func _packing_scan_matrix() -> void:
	for count in [0, 1, 3, 6, 30]:
		var path := fixture.path_join("packing-%d.cfg" % count)
		check(make_packing_save(path, count) == OK, "Create isolated %d-level replay fixture" % count)
		var bytes := FileAccess.get_file_as_bytes(path) if count > 0 else PackedByteArray()
		var began := Time.get_ticks_usec()
		var scan := Journey.scan_station(&"packing", path)
		print("PACKING_SCAN count=%d elapsed_us=%d" % [count, Time.get_ticks_usec() - began])
		check(scan == {"active": 0, "pending": 0, "next": count + 1 if count < 30 else 0,
			"available_count": 30, "saved": 0, "cleared_count": count, "damaged": false}, "Complete scan result for %d saved levels" % count)
		check((FileAccess.get_file_as_bytes(path) == bytes) if count > 0 else not FileAccess.file_exists(path),
			"Scanning %d levels preserves original bytes or absence" % count)
	for broken in [false, true]:
		var path := fixture.path_join("packing-long-%s.cfg" % broken)
		check(make_packing_save(path, 6, true, broken) == OK, "Create capped long-history fixture")
		var bytes := FileAccess.get_file_as_bytes(path)
		var scan := Journey.scan_station(&"packing", path)
		check(scan == {"active": 0, "pending": 0, "next": 1, "saved": 1,
			"available_count": 30, "cleared_count": 4 if broken else 5, "damaged": broken},
			"Long history is ignored beside an independently rejected neighbour")
		check(FileAccess.get_file_as_bytes(path) == bytes and not FileAccess.file_exists(path + ".tmp"),
			"Long-history and adjacent damaged records remain byte-identical")

static func make_legacy_journey_save(path: String, version: int) -> Error:
	# Freeze the old keys independently of the current product station list.
	var stations := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
	var entries := {}
	for index in stations.size():
		entries[stations[index]] = {"level": 1}
		if version == 1:
			entries[stations[index]].sequence = index + 1
	var record := {"version": version, "entries": entries}
	if version == 1:
		record.sequence = stations.size()
	var file := ConfigFile.new()
	file.set_value("journey", "record", record)
	return file.save(path)


func _hidden_station_legacy_index() -> void:
	for version in [1, 2]:
		var path := fixture.path_join("legacy-bridge-v%d.cfg" % version)
		check(make_legacy_journey_save(path, version) == OK, "Write a real legacy index containing bridge")
		var bytes := FileAccess.get_file_as_bytes(path)
		var restored := Journey.new(path)
		check(not restored.damaged and restored.entries.size() == 5 and restored.entries.bridge.level == 1,
			"Hidden bridge remains a recognized save key in version %d" % version)
		check(restored.record_play(&"bridge", 1) and FileAccess.get_file_as_bytes(path) == bytes,
			"Reading unchanged legacy bridge evidence does not rewrite it")
		check(restored.record_play(&"signal", 2), "A public station can update a legacy index containing bridge")
		var cold := Journey.new(path)
		check(not cold.damaged and cold.entries.bridge.level == 1 and cold.entries.signal.level == 2,
			"Public writes and migration retain hidden station evidence")


func _persistence() -> void:
	var path := fixture.path_join("journey.cfg")
	var j := Journey.new(path)
	check(not FileAccess.file_exists(path), "Cold resume read must not write")
	check(j.record_play(&"chart", 1) and j.record_play(&"packing", 1), "Each station persists independent evidence")
	var restored := Journey.new(path)
	check(restored.entries == {&"chart": {"level": 1}, &"packing": {"level": 1}}, "Reload retains only station levels")
	var disk := ConfigFile.new()
	check(disk.load(path) == OK and disk.get_value("journey", "record") == {"version": 2, "entries": restored.entries}, "New schema has no cross-station order")
	var bytes := FileAccess.get_file_as_bytes(path)
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Block writes to prove repeated evidence is read-only")
	check(restored.record_play(&"chart", 1) and restored.record_play(&"packing", 1) and FileAccess.get_file_as_bytes(path) == bytes, "Revisiting unchanged stations requires no write")
	DirAccess.remove_absolute(path + ".tmp")
	check(not j.record_play(&"unknown", 1), "Unknown station rejected")
	check(restored.record_play(&"bridge", 1) and not j.record_play(&"signal", 1), "Stale evidence cannot overwrite another confirmed save")
	var empty := Journey.new("")
	check(not empty.record_play(&"packing", 1) and empty.entries.is_empty(), "Empty path cannot confirm persistence")
	var blocked_path := fixture.path_join("missing/journey.cfg")
	var blocked := Journey.new(blocked_path)
	check(not blocked.record_play(&"packing", 1) and blocked.entries.is_empty(), "Failed save never confirms evidence")
	DirAccess.make_dir_recursive_absolute(blocked_path.get_base_dir())
	check(blocked.record_play(&"packing", 1) and Journey.new(blocked_path).entries.packing.level == 1, "Retry persists previously failed evidence")
	var legacy_path := fixture.path_join("legacy-journey.cfg")
	var legacy := ConfigFile.new()
	legacy.set_value("journey", "record", {"version": 1, "sequence": 4, "entries": {&"packing": {"sequence": 1, "level": 3}, &"chart": {"sequence": 4, "level": 2}}})
	check(legacy.save(legacy_path) == OK, "Seed old ordered index")
	var old_bytes := FileAccess.get_file_as_bytes(legacy_path)
	var old := Journey.new(legacy_path)
	check(not old.damaged and old.entries == {&"packing": {"level": 3}, &"chart": {"level": 2}}, "Old index imports only independent levels")
	check(old.record_play(&"chart", 2) and FileAccess.get_file_as_bytes(legacy_path) == old_bytes, "Cold read and unchanged old evidence preserve original bytes")
	check(old.record_play(&"bridge", 1), "New evidence can migrate old metadata")
	check(legacy.load(legacy_path) == OK and legacy.get_value("journey", "record") == {"version": 2, "entries": old.entries}, "Migration drops all cross-station sequence fields")
	for invalid in ["damaged journey", {"version": 2, "entries": {&"chart": {"level": 0}}}, {"version": 1, "sequence": 2, "entries": {&"chart": {"level": 1, "sequence": 1}}}]:
		var file := ConfigFile.new()
		file.set_value("journey", "record", invalid)
		check(file.save(path) == OK, "Seed isolated invalid metadata")
		bytes = FileAccess.get_file_as_bytes(path)
		var damaged := Journey.new(path)
		check(damaged.damaged and not damaged.record_play(&"packing", 1), "Damaged metadata is read-only")
		check(FileAccess.get_file_as_bytes(path) == bytes, "Damaged bytes preserved")

func _selection() -> void:
	var j := Journey.new("")
	check(j.resolve({}) == {"stations": {}, "recommended": false, "unplayed": []},
		"Unscanned progress never flashes a recommendation or introductory subtitle")
	var summaries := {}
	for station in Journey.STATIONS:
		summaries[station] = _summary()
	var state := j.resolve(summaries)
	check(state.recommended and state.stations.is_empty(), "Clean saves recommend packing without inventing progress")
	check(state.unplayed == [&"packing", &"chart", &"convoy", &"signal"], "Only the four open stations receive subtitles")
	var entered := _summary(1)
	entered.saved = 1
	check(j.resolve({&"signal": entered}).unplayed == [&"signal"],
		"Having entered the first board is not a clear or a continuation")
	for invalid in [{}, {"damaged": true}, {"scanning": true}, {"available_count": 0}, {"next": 2}, {"pending": 1}]:
		var evidence := _summary() if not invalid.is_empty() else {}
		evidence.merge(invalid, true)
		state = j.resolve({&"signal": evidence, &"chart": _summary()})
		check(state.unplayed == [&"chart"], "Only the independently verified first board gets a subtitle: " + str(invalid))
	summaries.signal = _summary(7, 0, 7, 6)
	summaries.chart = _summary(0, 7, 8, 7)
	summaries.packing = _summary(0, 0, 12, 11)
	state = j.resolve(summaries)
	check(state.stations.size() == 3 and state.stations.signal.level == 7 and state.stations.chart.level == 8 and state.stations.packing.level == 12,
		"Each station retains its independent continuation")
	check(state.recommended and state.unplayed == [&"convoy"], "Legacy progress preserves recommendation and only one subtitle")
	var ordered := Journey.new(fixture.path_join("ordered.cfg"))
	check(ordered.record_play(&"signal", 7) and ordered.record_play(&"chart", 7), "Persist independent station evidence")
	state = ordered.resolve(summaries)
	check(state.recommended and state.stations.size() == 3, "Independent evidence preserves all progress and fixed recommendation")
	summaries.erase(&"chart")
	check(not ordered.resolve(summaries).stations.has(&"chart"), "Unscanned station cannot fabricate a continuation")
	summaries.chart = _summary(0, 7, 8, 7)
	ordered.damaged = true
	state = ordered.resolve(summaries)
	check(state.recommended and state.stations.size() == 3 and state.unplayed.is_empty(),
		"Damaged metadata retains verified progress and recommendation without claiming new stations")
	summaries.packing.damaged = true
	state = ordered.resolve(summaries)
	check(not state.recommended and state.stations.packing.level == 12 and state.stations.chart.level == 8, "Uncertain packing completion hides recommendation while verified candidates survive")
	summaries.erase(&"packing")
	check(not j.resolve(summaries).recommended and j.resolve(summaries).stations.chart.level == 8, "Missing packing evidence never blocks other station tags")
	var retired := Journey.new(fixture.path_join("retired-journey.cfg"))
	retired.record_play(&"packing", 60)
	var fresh := {}
	for station in Journey.STATIONS:
		fresh[station] = Journey.scan_station(station, fixture.path_join("new-empty"))
	state = retired.resolve(fresh)
	check(state.recommended and state.stations.is_empty() and state.unplayed.size() == 4,
		"All four real empty scans verify their catalog independently of retired P60 evidence")

func _attempts() -> void:
	var packing_path := fixture.path_join("packing.cfg")
	var p := Packing.new(packing_path)
	p.verified_play_saved.connect(_notice)
	p.restart()
	check(notices == 0, "Restarting untouched packing does not count")
	check(p.move(0, Vector3i.ZERO) and notices == 0 and not FileAccess.file_exists(packing_path), "Packing edit stays in memory")
	check(Journey.scan_station(&"packing", packing_path).active == 0, "Packing scan cannot resume an unsaved board")
	p.move(1, Vector3i(2, 0, 0))
	p.move(2, Vector3i(0, 2, 0))
	check(notices == 1, "Only the durable first clear notifies Home")
	var at_clear := notices
	p.restart()
	p.move(0, Vector3i.ZERO)
	check(notices == at_clear and Journey.scan_station(&"packing", packing_path).next == 2, "Packing replay preserves mainline progress without notifying Home")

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
	check(notices == before and not FileAccess.file_exists(c._path) and Journey.scan_station(&"chart", chart_dir).active == 0, "chart edits stay in memory")
	while not c.candidates().is_empty():
		c.change_page(1)
		var id: String = c.page_pieces()[0]
		c.select(id)
		while c.turns[id] != 0:
			c.rotate()
		var piece: Dictionary = c.piece(id)
		c.release_piece(id, int(piece.row), int(piece.col))
	var chart_scan := Journey.scan_station(&"chart", chart_dir)
	check(chart_scan.pending == 1 and Journey.new("").resolve({&"chart": chart_scan}).stations.chart.level == 2, "A confirmed J01 advances the badge while its receipt is still available")
	before = notices
	check(c.consume_receipt(c.completion_id) and notices == before + 1, "First-clear receipt confirmation counts")
	c.restart()
	c.select(c.page_pieces()[0])
	c.rotate()
	check(notices == before + 1, "Chart replay rotation leaves mainline evidence unchanged")

	var signal_path := fixture.path_join("signal.cfg")
	var s := SignalAttempt.open(signal_path, 1) as SignalAttempt
	s.verified_play_saved.connect(_notice)
	before = notices
	s.act({"type": "pan", "dx": 1, "dy": 0})
	check(notices == before and Journey.scan_station(&"signal", signal_path).active == 0, "Camera-only signal save is not active progress")
	s.act({"type": "place", "id": "E", "x": 20, "y": 20})
	check(notices == before and not FileAccess.file_exists(s._path) and Journey.scan_station(&"signal", signal_path).active == 0, "signal edits stay in memory")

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
	v.apply_stroke(preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells)
	check(notices == before and not FileAccess.file_exists(v._path) and Journey.scan_station(&"convoy", convoy_path).active == 0, "convoy edits stay in memory")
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
	check(undo_scan.active == 0 and not undo_journey.resolve({&"packing": undo_scan}).stations.has(&"packing"), "Edit then Undo leaves no continuation")
	# A later valid save is still locked behind the route's first uncleared node.
	var locked_path := fixture.path_join("locked-packing.cfg")
	var locked := Packing.new(locked_path, 4)
	check(locked.turn_cabin(0) and locked.record_hint(1), "Locked P04 fixture contains valid hint data")
	var scan := Journey.scan_station(&"packing", locked_path)
	check(scan.active == 0 and scan.next == 1, "Locked P04 cannot become a false accessible resume")
	var before := FileAccess.get_file_as_bytes(locked_path)
	Journey.scan_station(&"packing", locked_path)
	check(FileAccess.get_file_as_bytes(locked_path) == before, "Cold scan never mutates gameplay progress")

	var bridge_path := fixture.path_join("complete-bridge")
	for id in range(1, Bridge.levels().size() + 1):
		var a = Bridge.open(bridge_path, id)
		for action in preload("res://tests/ch1_fixtures.gd").audit("bridge", id).witness:
			match action.type:
				"place": a.place(action.id, Vector3i(action.x, action.y, action.z))
				"rotate": a.rotate(action.id, action.axis)
				"return": a.return_piece(action.id)
				"trial": a.trial()
		check(a.completed and a.consume_receipt(a.completion_id), "Bridge witness confirmed %d" % id)
	scan = Journey.scan_station(&"bridge", bridge_path)
	check(scan.next == 0 and scan.pending == 0 and scan.cleared_count == 30, "B30 end never advertises B31")
	check(scan.available_count == Bridge.levels().size() and Journey.new("").resolve({&"bridge": scan}).stations.bridge.kind == "complete", "Bridge completion uses the actual available catalog")

	var signal_path := fixture.path_join("complete-signal.cfg")
	var a := SignalAttempt.open(signal_path, 1) as SignalAttempt
	for action in signal_witness():
		var normalized: Dictionary = action.duplicate()
		for key in ["x", "y", "dx", "dy"]:
			if normalized.has(key):
				normalized[key] = int(normalized[key])
		a.act(normalized)
	a.read()
	check(a.cleared and Journey.scan_station(&"signal", signal_path).pending == 1, "Unread signal letter retains its receipt")
	a.close_letter()
	check(Journey.scan_station(&"signal", signal_path).pending == 1, "Closed but unconsumed signal receipt remains pending")
	check(a.consume_receipt(a.completion_id), "Signal receipt acknowledged")
	scan = Journey.scan_station(&"signal", signal_path)
	check(scan.pending == 0 and scan.next == 2, "S02 remains current after consuming S01")
	var before_notices := notices
	a.verified_play_saved.connect(_notice)
	a.restart()
	a.act({"type": "place", "id": "E", "x": 20, "y": 20})
	check(notices == before_notices, "Signal replay leaves mainline evidence unchanged after a durable edit")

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
	check(scan.available_count == puzzle_ids.size(), "Chart completion counts playable puzzles, not map placeholders")

	var bad_path := fixture.path_join("bad-packing.cfg")
	var bad := ConfigFile.new()
	bad.set_value("p01", "version", -1)
	bad.save(bad_path)
	before = FileAccess.get_file_as_bytes(bad_path)
	scan = Journey.scan_station(&"packing", bad_path)
	check(scan.damaged and scan.active == 0 and FileAccess.get_file_as_bytes(bad_path) == before, "Corrupt packing attempt is preserved and not resumable")
	check(undo_journey.resolve({&"packing": scan}).unplayed.is_empty(), "A damaged first board has no subtitle")

	for station in [&"packing", &"signal"]:
		var empty_cfg := fixture.path_join("invalid-%s.cfg" % station)
		var file := FileAccess.open(empty_cfg + ".s01.cfg" if station == &"signal" else empty_cfg, FileAccess.WRITE)
		file.store_string("[unrelated]\nvalue=1\n")
		file.close()
		check(Journey.scan_station(station, empty_cfg).damaged, "Unrecognized %s file cannot count as a clean first visit" % station)

func _save_failures() -> void:
	var puzzle: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J01
	var signal_catalog: Dictionary = SignalAttempt.levels()[0]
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
		v.apply_stroke(preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells)
		check(notices == before, "Five attempts suppress confirmed notifications for %s" % ("empty paths" if empty else "failed saves"))


func _completion_selection() -> void:
	var ordered := Journey.new(fixture.path_join("completed-order.cfg"))
	var summaries := {}
	for station in Journey.STATIONS:
		var last := Convoy.levels().size() if station == &"convoy" else 30
		summaries[station] = _summary(0, 0, 0, last)
		summaries[station].available_count = last
		check(ordered.record_play(station, last), "Record final confirmed play")
		var state := ordered.resolve(summaries)
		var choice: Dictionary = state.stations[station]
		check(choice.level == 0 and choice.kind == "complete" and choice.label == "已通关",
			"Verified complete stations retain independent badges: " + str(station))
	check(ordered.resolve(summaries).stations.size() == 5 and not ordered.resolve(summaries).recommended, "Five completed stations coexist and packing recommendation stays removed")
	for station in [&"chart", &"bridge", &"convoy", &"signal"]:
		summaries[station].pending = summaries[station].available_count
		check(ordered.resolve(summaries).stations[station].kind == "complete", "A final unsigned receipt keeps the station complete: " + str(station))
	check(ordered.record_play(&"packing", 3), "Previous level evidence remains independent of completion")
	var state := ordered.resolve(summaries)
	check(not state.recommended and state.stations.packing.kind == "complete", "Replaying an old packing level never restores its recommendation or mainline continuation")
	summaries.packing.damaged = true
	state = ordered.resolve(summaries)
	check(not state.stations.has(&"packing") and not state.recommended, "Damaged completion evidence cannot produce any unverified badge")
	summaries.packing.damaged = false
	summaries.packing.available_count = 31
	check(not ordered.resolve(summaries).stations.has(&"packing"), "Expanded catalog invalidates an obsolete all-clear badge")


func _completed_catalogs() -> void:
	var chart_dir := fixture.path_join("all-chart")
	DirAccess.make_dir_recursive_absolute(chart_dir)
	var puzzles: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	for puzzle: Dictionary in puzzles.values():
		var id := str(puzzle.id).trim_prefix("J").to_int()
		var a := Chart.new(chart_dir.path_join("j%02d.cfg" % id), puzzle, "jigsaw:%02d" % id)
		while not a.candidates().is_empty():
			a.change_page(1)
			var piece_id: String = a.page_pieces()[0]
			a.select(piece_id)
			while a.turns[piece_id] != 0:
				a.rotate()
			var piece: Dictionary = a.piece(piece_id)
			a.release_piece(piece_id, int(piece.row), int(piece.col))
		check(a.consume_receipt(a.completion_id), "Consume each actual chart completion")
	var chart_scan := Journey.scan_station(&"chart", chart_dir)
	check(chart_scan.available_count == puzzles.size() and Journey.new("").resolve({&"chart": chart_scan}).stations.chart.kind == "complete",
		"All sparse playable chart nodes count as complete without waiting for placeholder nodes")
	for station in [&"convoy", &"signal"]:
		var path := fixture.path_join("all-" + str(station))
		var levels: Array = Convoy.levels() if station == &"convoy" else SignalAttempt.levels()
		for id in range(1, levels.size() + 1):
			var a = Convoy.open(path, id) if station == &"convoy" else SignalAttempt.open(path, id)
			var audit := preload("res://tests/ch1_fixtures.gd").audit(str(station), id)
			if station == &"convoy":
				for stroke in audit.routes:
					check(a.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "Complete convoy with authored strokes")
				a.trial()
				check(a.finish_trial(), "Confirm convoy trial")
			else:
				for step in audit.witness:
					if step.type != "read":
						check(a.act(step), "Complete signal with authored actions")
				a.read()
				a.close_letter()
			if id == 7:
				var saved := Journey.scan_station(station, path)
				var target: Dictionary = Journey.new("").resolve({station: saved}).stations[station]
				check(saved.pending == 7 and target.kind == "next" and target.level == 8,
					"%s points Home to level 8 before collecting level 7" % station)
			if id == levels.size():
				var pending := Journey.scan_station(station, path)
				check(pending.pending == id and pending.cleared_count == levels.size() and Journey.new("").resolve({station: pending}).stations[station].kind == "complete",
					"%s final badge follows its station rule while retaining the unsigned receipt" % station)
			check(a.consume_receipt(a.completion_id), "Consume confirmed completion")
		var scan := Journey.scan_station(station, path)
		check(scan.available_count == levels.size() and Journey.new("").resolve({station: scan}).stations[station].kind == "complete",
			"Full completion uses the actual catalog: " + str(station))


func _incremental_guards() -> void:
	var external_path := fixture.path_join("incremental-external.cfg")
	var external := Packing.new(external_path)
	var journey := Journey.new("")
	journey.scan_current(&"packing", external_path)
	check(external.move(0, Vector3i.ZERO) and external.record_hint(1), "Seed a verified incremental record")
	check(journey.apply_attempt(&"packing", 1, external).get("saved", 0) == 1,
		"Exact saved bytes allow a one-record merge")
	var file := FileAccess.open(external_path, FileAccess.READ_WRITE)
	file.seek_end()
	file.store_string("\n# external change\n")
	file.close()
	check(journey.apply_attempt(&"packing", 1, external).is_empty(),
		"External byte changes force a read-only station scan")

	var failed_path := fixture.path_join("incremental-failed.cfg")
	var failed := Packing.new(failed_path)
	journey.scan_current(&"packing", failed_path)
	check(failed.move(0, Vector3i.ZERO) and failed.record_hint(1), "Seed another verified incremental record")
	check(DirAccess.make_dir_absolute(failed_path + ".tmp") == OK, "Block the next isolated packing write")
	check(failed.move(1, Vector3i(2, 0, 0)) and not failed.record_hint(3) and not failed.save_ok, "Live board contains an unsaved later edit")
	check(journey.apply_attempt(&"packing", 1, failed).is_empty(),
		"A failed latest save cannot merge unsaved live state")
	DirAccess.remove_absolute(failed_path + ".tmp")


func _replay_notifications() -> void:
	# Every fixture is a signed old level. Resetting and editing it must keep
	# the original receipt and station mainline target without notifying Home.
	var packing_path := fixture.path_join("replay-packing.cfg")
	var p := Packing.new(packing_path)
	for action in preload("res://tests/packing_test_support.gd").cases()[0].witness:
		check(preload("res://tests/packing_test_support.gd").apply(p, action), "Prepare completed packing replay")
	var chart_dir := fixture.path_join("replay-chart")
	DirAccess.make_dir_recursive_absolute(chart_dir)
	var c := Chart.new(chart_dir.path_join("j01.cfg"), preload("res://assets/chart-play/catalog.tres").data.puzzles.J01, "jigsaw:01")
	while not c.candidates().is_empty():
		c.change_page(1)
		var id: String = c.page_pieces()[0]
		c.select(id)
		while c.turns[id] != 0:
			c.rotate()
		var piece: Dictionary = c.piece(id)
		c.release_piece(id, int(piece.row), int(piece.col))
	check(c.consume_receipt(c.completion_id), "Sign completed chart replay")
	var signal_path := fixture.path_join("replay-signal")
	var s := SignalAttempt.open(signal_path, 1) as SignalAttempt
	for action in signal_witness():
		if action.type != "read":
			check(s.act(action), "Prepare completed signal replay")
	s.read()
	s.close_letter()
	check(s.consume_receipt(s.completion_id), "Sign completed signal replay")
	var bridge_path := fixture.path_join("replay-bridge")
	var b = Bridge.open(bridge_path, 1)
	for action in preload("res://tests/ch1_fixtures.gd").audit("bridge", 1).witness:
		match action.type:
			"place": b.place(action.id, Vector3i(action.x, action.y, action.z))
			"rotate": b.rotate(action.id, action.axis)
			"return": b.return_piece(action.id)
			"trial": b.trial()
	check(b.consume_receipt(b.completion_id), "Sign completed bridge replay")
	var convoy_path := fixture.path_join("replay-convoy")
	var v = Convoy.open(convoy_path, 1)
	var routes: Array = preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes
	for stroke in routes:
		v.apply_stroke(stroke.cells, stroke.get("erase", false))
	v.trial()
	check(v.finish_trial() and v.consume_receipt(v.completion_id), "Sign completed convoy replay")
	var cases := [
		[&"packing", p, packing_path, p.move.bind(0, Vector3i.ZERO), p._save],
		[&"chart", c, chart_dir, c.rotate, c.save],
		[&"signal", s, signal_path, s.act.bind({"type": "place", "id": "E", "x": 20, "y": 20}), s._save],
		[&"bridge", b, bridge_path, b.return_piece.bind("A"), b.save],
		[&"convoy", v, convoy_path, v.apply_stroke.bind(routes[0].cells), v.save],
	]
	for test in cases:
		var station: StringName = test[0]
		var attempt = test[1]
		var baseline := Journey.scan_station(station, test[2])
		var receipt: String = attempt.completion_id
		attempt.verified_play_saved.connect(_notice)
		var before := notices
		# A reset that fails to save, then retries, is still only entering replay.
		check(DirAccess.make_dir_absolute(attempt._path + ".tmp") == OK, "Block isolated replay reset write")
		attempt.restart()
		check(attempt.save_ok == (station != &"bridge") and notices == before, "Only legacy bridge tries to save a replay reset: " + str(station))
		DirAccess.remove_absolute(attempt._path + ".tmp")
		test[4].call()
		check(attempt.save_ok and notices == before, "Replay reset retry is not play: " + str(station))
		if station == &"chart":
			c.select(c.page_pieces()[0])
		elif station == &"signal":
			s.act({"type": "pan", "dx": 1, "dy": 0})
		elif station == &"bridge":
			b.candidate("A", Vector3i.ZERO)
			b.mark_assisted()
		elif station == &"convoy":
			v.preview_stroke(routes[0].cells)
		check(notices == before, "Replay browsing and previews are not play: " + str(station))
		check(DirAccess.make_dir_absolute(attempt._path + ".tmp") == OK, "Block isolated replay edit write")
		test[3].call()
		check(attempt.save_ok == (station != &"bridge") and notices == before, "Ordinary replay edits do not require writable storage: " + str(station))
		DirAccess.remove_absolute(attempt._path + ".tmp")
		test[4].call()
		check(attempt.save_ok and notices == before, "Confirmed replay edit leaves mainline evidence unchanged: " + str(station))
		test[4].call()
		if station == &"chart":
			c.select(c.selected)
		else:
			test[3].call() # Same placement/returned piece/track is a no-op.
		check(notices == before, "Repeated replay actions and saves do not notify Home: " + str(station))
		check(attempt.undo() and attempt.save_ok and notices == before, "Replay undo preserves mainline evidence: " + str(station))
		check(attempt.persisted_clear and attempt.completion_id == receipt and Journey.scan_station(station, test[2]) == baseline,
			"Replay retains original receipt and mainline summary: " + str(station))


func _undone_continuations() -> void:
	var folder := fixture.path_join("undone-five")
	DirAccess.make_dir_recursive_absolute(folder.path_join("chart"))
	var path := folder.path_join("journey.cfg")
	var journey := Journey.new(path)
	var packing := Packing.new(folder.path_join("packing.cfg"))
	var chart := Chart.new(folder.path_join("chart/j01.cfg"), preload("res://assets/chart-play/catalog.tres").data.puzzles.J01, "jigsaw:01")
	var bridge = Bridge.open(folder.path_join("bridge"), 1)
	var convoy = Convoy.open(folder.path_join("convoy"), 1)
	var signal_attempt := SignalAttempt.open(folder.path_join("signal"), 1) as SignalAttempt
	var chart_piece: Dictionary = chart.piece(chart.page_pieces()[0])
	var cases := [
		[&"packing", packing, folder.path_join("packing.cfg"), packing.move.bind(0, Vector3i.ZERO)],
		[&"chart", chart, folder.path_join("chart"), chart.release_piece.bind(chart_piece.id, int(chart_piece.row), int(chart_piece.col))],
		[&"bridge", bridge, folder.path_join("bridge"), bridge.return_piece.bind("A")],
		[&"convoy", convoy, folder.path_join("convoy"), convoy.apply_stroke.bind(preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells)],
		[&"signal", signal_attempt, folder.path_join("signal"), signal_attempt.act.bind({"type": "place", "id": "E", "x": 20, "y": 20})],
	]
	var summaries := {}
	for test in cases:
		var station: StringName = test[0]
		var attempt = test[1]
		attempt.verified_play_saved.connect(journey.record_play.bind(station, 1))
		test[3].call()
		check(attempt.save_ok and attempt.undo(), "Real edit and Undo succeed: " + str(station))
		summaries[station] = Journey.scan_station(station, test[2])
		check(summaries[station].active == 0 and summaries[station].saved == int(station == &"bridge"), "Only the hidden bridge keeps the undone board: " + str(station))
	var bytes := FileAccess.get_file_as_bytes(path)
	var restored := Journey.new(path)
	var state := restored.resolve(summaries)
	for station: StringName in Journey.STATIONS:
		check(state.stations.has(station) == (station == &"bridge"), "Only bridge retains an active session after cold launch: " + str(station))
	check(FileAccess.get_file_as_bytes(path) == bytes, "Cold resume of five undone boards leaves metadata untouched")
	var legacy := ConfigFile.new()
	var old_entries := {}
	for i in Journey.STATIONS.size():
		old_entries[Journey.STATIONS[i]] = {"level": 1, "sequence": i + 1}
	legacy.set_value("journey", "record", {"version": 1, "sequence": 5, "entries": old_entries})
	check(legacy.save(path) == OK, "Seed valid v1 evidence for all undone boards")
	bytes = FileAccess.get_file_as_bytes(path)
	check(Journey.new(path).resolve(summaries) == state and FileAccess.get_file_as_bytes(path) == bytes, "Old order metadata cannot resurrect old boards without migration writes")
