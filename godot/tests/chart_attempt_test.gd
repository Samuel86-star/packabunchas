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
	catalog = preload("res://assets/chart-play/catalog.tres").data.puzzles
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--resume-hint":
		var cold = make("J04", args[1])
		check(cold.assisted and cold.hint.is_empty(), "Cold process restores assisted fact without an open clue")
		solve(cold)
		for failure in failures:
			print("FAIL: ", failure)
		quit(int(not failures.is_empty()))
		return
	check(catalog.size() == 30, "Thirty production attempts")
	DirAccess.make_dir_recursive_absolute(fixture)
	_isolated_chapter_schema()
	_signatures()
	_previous_production_rules()
	_first_clear_write_failure()
	_first_rotations()
	_rules()
	_hints()
	_hint_regions()
	_replay_free_regions()
	_cold_hint_refusal()
	_hint_recommendations()
	_first_visit()
	_progress()
	_receipt_write_failure()
	_corruption()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: chart authored rules, session undo/restart, 328 hint regions, durable reveals and results, old-board reset, failed/stale/corrupt save isolation")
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


func _isolated_chapter_schema() -> void:
	var cases: Array = preload("res://tests/ch1_fixtures.gd").data("chart").isolated
	for item: Dictionary in cases:
		var puzzle: Dictionary = item.level
		check(puzzle.pageSize == 3 and puzzle.image == null, puzzle.id + " isolated rule fixture")
		for anchor: Dictionary in item.fixture.openingAnchors:
			var a = Attempt.new("", puzzle, puzzle.key)
			var id: String = puzzle.id + "-" + anchor.id
			a.change_page(anchor.page)
			check(id in a.page_pieces() and a.select(id), puzzle.id + " authored opening page")
			var target: Dictionary = a.piece(id)
			check(target.clues.size() == 3, puzzle.id + " mapped three clue layers")
			while a.turns[id] != 0:
				a.rotate()
			var other: String = a.candidates()[0] if a.candidates()[0] != id else a.candidates()[1]
			var away: Dictionary = a.piece(other)
			check(a.release_piece(id, away.row, away.col).reason == "wrong-slot", puzzle.id + " reject wrong opening slot")
			check(a.release_piece(id, target.row, target.col).ok, puzzle.id + " recover opening anchor")
			solve(a)
			check(a.completed, puzzle.id + " native rules complete from either opening")


func _first_rotations() -> void:
	for id in ["J01", "J02", "J04"]:
		check(catalog[id].pieces.all(func(piece): return int(piece.initialTurn) == 0),
			id + " remains a zero-turn introductory exception")
	var first = make("J03")
	var light: Array = catalog.J03.pieces.filter(func(piece): return int(piece.initialTurn) != 0)
	check(light.size() in [1, 2], "J03 introduces one or two light turns before chapter two")
	for piece: Dictionary in light:
		check(int(piece.initialTurn) == 3 and piece.id in first.candidates().slice(0, 6),
			"J03 first rotations are single clockwise turns within the first two pages")
		first.change_page(floori(first.candidates().find(piece.id) / 3.0) + 1)
		check(first.select(piece.id) and first.release_piece(piece.id, piece.row, piece.col).reason == "wrong-turn",
			"J03 genuine initial orientation rejects the correct slot before rotation")
		check(first.rotate() and first.turns[piece.id] == 0
			and first.release_piece(piece.id, piece.row, piece.col).ok, "J03 one clockwise turn permits the real target")
	var lighthouse = make("J07")
	var cap := "J07-r0c1"
	var cap_piece: Dictionary = lighthouse.piece(cap)
	check(cap in lighthouse.page_pieces() and lighthouse.turns[cap] == 3 and lighthouse.select(cap),
		"J07 keeps its first-page lamp cap at 270 degrees")
	check(lighthouse.rotate() and lighthouse.release_piece(cap, cap_piece.row, cap_piece.col).ok,
		"J07 lamp cap still lands after exactly one clockwise turn")
	var rotated: Array = catalog.J07.pieces.filter(func(piece): return int(piece.initialTurn) != 0)
	var inverted: Array = rotated.filter(func(piece): return int(piece.initialTurn) == 2)
	check(rotated.size() == 3 and inverted.size() == 1, "J07 adds one half-turn within a three-piece rotation quota")
	for piece: Dictionary in inverted:
		lighthouse.change_page(floori(lighthouse.candidates().find(piece.id) / 3.0) + 1)
		check(lighthouse.select(piece.id) and lighthouse.rotate()
			and lighthouse.release_piece(piece.id, piece.row, piece.col).reason == "wrong-turn",
			"J07 inverted piece still rejects after its first clockwise turn")
		check(lighthouse.rotate() and lighthouse.release_piece(piece.id, piece.row, piece.col).ok,
			"J07 inverted piece accepts only after its second clockwise turn")


func _rules() -> void:
	var a = make("J03")
	check(a.placed == catalog.J03.preset and a.page_pieces() == ["J03-r2c0", "J03-r0c2", "J03-r1c0"], "Authored preset and tray order")
	var id: String = a.page_pieces()[0]
	var target: Dictionary = a.piece(id)
	a.select(id)
	for turn in posmod(1 - int(a.turns[id]), 4):
		a.rotate()
	var before: Dictionary = a._board()
	check(a.release_piece(id, -1, -1).reason == "outside", "Outside has no orientation diagnostic")
	check(a.release_piece(id, 1, 1).reason == "occupied", "Occupied slot outranks orientation")
	check(a.release_piece(id, 0, 0).reason == "wrong-slot", "Wrong slot has no orientation diagnostic")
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
	a.obscured = true
	check(not a.restart() and not a.undo() and a._board() == prior and a.history == prior_history,
		"Reference overlay cannot restart or restore an underlying snapshot")
	a.obscured = false
	a.restart()
	check(a.placed == catalog.J03.preset and a.history.size() == prior_history.size() + 1, "Restart creates one undo record")
	var opening: Dictionary = a._board()
	check(a.undo() and a._board() == prior and a.history == prior_history,
		"Immediate replay recovery restores the full previous board without removing an earlier placement")
	check(a.restart() and a._board() == opening and a.history.size() == prior_history.size() + 1,
		"A later deliberate restart creates its own recoverable snapshot")
	var new_id: String = a.page_pieces()[0]
	var new_piece: Dictionary = a.piece(new_id)
	a.select(new_id)
	while a.turns[new_id] != 0:
		a.rotate()
	a.release_piece(new_id, int(new_piece.row), int(new_piece.col))
	check(a.undo() and a.placed == catalog.J03.preset, "Undo new placement before undoing restart")
	check(a.undo() and a._board() == prior and a.history == prior_history, "Undo restart restores previous board and history")
	var large = make("J21")
	large.change_page(6)
	var tail: String = large.page_pieces()[0]
	large.select(tail)
	var tail_piece: Dictionary = large.piece(tail)
	large.release_piece(tail, int(tail_piece.row), int(tail_piece.col))
	for unused in 2:
		tail = large.page_pieces()[0]
		tail_piece = large.piece(tail)
		large.release_piece(tail, int(tail_piece.row), int(tail_piece.col))
	check(large.page == 5 and large.page_count() == 5, "Empty last page falls back after compaction")
	large.drag_active = true
	check(not large.change_page(4) and not large.rotate() and not large.undo() and large.advance_hint().is_empty(), "Held drag locks controls")
	large.drag_active = false
	large.obscured = true
	check(not large.select(large.page_pieces()[0]) and not large.undo(), "Overlay locks editing")


func _hints() -> void:
	var a = make("J21")
	check(not a.reveal_hint() and not a.assisted, "An unopened hint cannot reveal")
	a.change_page(2)
	var opening: Dictionary = a.advance_hint()
	check(opening.target in a.page_pieces() and a.hint_page() == a.page
		and a.selected.is_empty() and a.hint_answer().is_empty()
		and a.hint_recommended() == opening.target and not a.hint_region().has_area(),
		"Unselected hint finds a visible recommendation across pages without selecting or revealing")
	var target_page: int = a.page
	var away_page: int = 1 if target_page != 1 else 2
	var clue: String = a.hint_clue()
	check(clue == a.piece(opening.target).clues[1] and not clue.is_empty(), "Authored relation remains available for legacy callers")
	for unused in 4:
		check(a.advance_hint() == opening and a.hint_clue() == clue
			and a.hint_answer().is_empty() and not a.assisted,
			"Repeated hint clicks do not escalate or expose the answer")
	a.collapse_hint()
	check(not a.hint.expanded and not a.hint_visible() and not a.reveal_hint() and not a.assisted, "Collapsed clue cannot reveal or mark assistance")
	check(a.advance_hint().expanded and a.hint_clue() == clue, "Reopening retains the same relation")
	a.select(opening.target)
	var region: Rect2i = a.hint_region()
	check(region.has_area() and a.hint_recommended().is_empty(), "Selecting the recommended piece converts its visual guidance into a region")
	a.rotate()
	check(a.hint_region() == region, "Same-target rotation preserves the exact first-tier region")
	check(a.hint.target == opening.target and a.hint_clue() == clue and not a.assisted
		and a.hint_reveal_count == 0 and a._revealed_keys.is_empty(),
		"Unrevealed same-piece rotation keeps the valid relation without recording assistance")
	a.change_page(away_page)
	check(not a.hint_available() and a.hint_clue().is_empty() and not a.reveal_hint(),
		"Other pages never describe or reveal the hidden target")
	a.change_page(target_page)
	check(a.hint_clue() == clue and a.selected.is_empty() and not a.hint_visible(),
		"Return restores the clue without selecting or revealing")
	check(a.reveal_hint() and a.assisted and a.hint_visible(), "One explicit action after the clue reveals and records assistance")
	check(a.hint_reveal_count == 1 and a.reveal_hint() and a.hint_reveal_count == 1, "Same hint counts only once")
	var target: String = a.hint.target
	var authored: Dictionary = a.piece(target)
	var answer: Dictionary = a.hint_answer()
	check(answer.id == target and answer.row == authored.row and answer.col == authored.col
		and answer.turn == 0 and answer.remainingTurns == posmod(-int(a.turns[target]), 4),
		"Revealed answer uses the real piece, target slot and current orientation")
	a.collapse_hint()
	check(a.hint_visible() and not a.hint.expanded, "Collapsed paper retains light markers")
	a.change_page(away_page)
	check(not a.hint_visible() and a.hint_answer().is_empty() and a.hint_clue().is_empty(), "Off-page clue, markers and answer are hidden")
	a.change_page(target_page)
	check(a.hint_visible() and a.selected.is_empty() and not a.rotate(), "Return restores marker but no selection")
	a.select(target)
	for unused in 4:
		a.rotate()
		check(a.hint_visible() and not a.hint.expanded and a.hint_clue() == clue
			and a.hint_answer().remainingTurns == posmod(-int(a.turns[target]), 4),
			"Same-target rotation preserves collapsed hint and updates remaining turns")
	check(a.hint_reveal_count == 1, "Same-target rotation aliases never add reveal counts")
	a.obscured = true
	check(not a.hint_available() and not a.hint_visible() and a.hint_answer().is_empty()
		and a.hint_clue().is_empty() and not a.reveal_hint(), "Overlay hides and locks the hint session")
	a.obscured = false
	a.drag_active = true
	check(a.hint_clue().is_empty() and a.hint_answer().is_empty() and not a.reveal_hint(), "Dragging hides and locks hint answers")
	a.drag_active = false
	var other: String = a.page_pieces()[1] if a.page_pieces()[1] != target else a.page_pieces()[0]
	a.select(other)
	check(a.hint.is_empty(), "Selecting another target invalidates the old hint")
	check(a.advance_hint().target == other and a.hint_clue() == a.piece(other).clues[1]
		and a.hint_answer().is_empty(), "A selected visible piece owns the new clue")
	a.change_page(away_page)
	check(a.advance_hint().target in a.page_pieces() and a.hint_page() == a.page
		and a.hint_answer().is_empty() and not a.hint_recommended().is_empty(),
		"Requesting a hint with no selection starts a visible recommendation, even across pages")
	a.select(a.hint.target)
	while a.turns[a.selected] != 0:
		a.rotate()
	var placed_piece: Dictionary = a.piece(a.selected)
	check(a.release_piece(placed_piece.id, placed_piece.row, placed_piece.col).ok
		and a.hint.is_empty(), "Placing the hinted piece clears its session")
	a.advance_hint()
	check(a.undo() and a.hint.is_empty(), "Undo clears a stale hint session")
	a.advance_hint()
	check(a.restart() and a.hint.is_empty(), "Restart clears the hint session")

	# Every production page offers a visible starter, even after tray compaction.
	for puzzle_id: String in catalog:
		var paged = make(puzzle_id)
		for page_number in range(1, paged.page_count() + 1):
			paged.change_page(page_number)
			var session: Dictionary = paged.advance_hint()
			check(session.target in paged.page_pieces() and not paged.hint_clue().is_empty(),
				puzzle_id + " visible relation on page %d" % page_number)
		paged.change_page(1)
		var first: Dictionary = paged.piece(paged.page_pieces()[0])
		paged.select(first.id)
		while paged.turns[first.id] != 0:
			paged.rotate()
		paged.release_piece(first.id, first.row, first.col)
		if not paged.completed:
			check(paged.advance_hint().target in paged.page_pieces(), puzzle_id + " hint follows compacted tray")

	var path := fixture + "/hint.cfg"
	var failing = make("J04", path)
	failing.select(failing.page_pieces()[0])
	failing.advance_hint()
	DirAccess.make_dir_absolute(path + ".tmp")
	var before_selection: String = failing.selected
	var before_region: Rect2i = failing.hint_region()
	check(not failing.reveal_hint() and not failing.assisted and failing.selected == before_selection
		and failing.hint_region() == before_region and failing.hint_answer().is_empty() and failing.hint_reveal_count == 0
		and failing._revealed_keys.is_empty(), "Failed first durable reveal preserves selected first-tier guidance without leaking an answer or assistance")
	DirAccess.remove_absolute(path + ".tmp")
	check(failing.save() and not failing.hint_visible(), "Retry never reveals without explicit input")
	check(failing.reveal_hint(), "Explicit retry can reveal")
	var resumed = make("J04", path)
	check(resumed.assisted and resumed.hint_reveal_count == 1 and resumed.hint.is_empty(), "Resume retains assistance but clears hint session")
	DirAccess.make_dir_absolute(path + ".tmp")
	failing.rotate()
	check(failing.save_ok and failing.hint_visible() and failing.selected == before_selection,
		"Rotation does not write or withdraw a verified hint")
	check(not failing.save() and not failing.hint_visible() and failing.hint_answer().is_empty()
		and failing.selected.is_empty(), "An actual checkpoint refusal withdraws a previously revealed answer and selection")
	DirAccess.remove_absolute(path + ".tmp")
	check(failing.save() and failing.hint_answer().is_empty(), "Storage recovery never automatically restores withdrawn answer marks")


func _hint_regions() -> void:
	var corners := {}
	var checked := 0
	for puzzle_id: String in catalog:
		for id: String in catalog[puzzle_id].trayOrder:
			var a = make(puzzle_id)
			a.change_page(floori(a.candidates().find(id) / 3.0) + 1)
			a.select(id)
			var board_before: Dictionary = a._board()
			a.advance_hint()
			var region: Rect2i = a.hint_region()
			var target: Dictionary = a.piece(id)
			var cell := Vector2i(int(target.col), int(target.row))
			var bounds := Rect2i(0, 0, int(a.puzzle.cols), int(a.puzzle.rows))
			check(region.size == Vector2i(2, 2) and bounds.encloses(region) and region.has_point(cell),
				id + " first-tier range covers four in-bounds cells including the real slot")
			check(a._board() == board_before and a.hint_recommended().is_empty() and a.hint_answer().is_empty()
				and not a.assisted and a.hint_reveal_count == 0 and a.history.is_empty(),
				id + " range neither reveals orientation nor changes gameplay or assistance")
			corners[cell - region.position] = true
			for turn in 4:
				a.rotate()
				check(a.hint_region() == region, id + " range remains stable through every orientation")
			a.collapse_hint()
			check(not a.hint_region().has_area() and not a.reveal_hint(), id + " collapsed first tier exposes no range or answer")
			a.advance_hint()
			a.obscured = true
			check(not a.hint_region().has_area() and not a.reveal_hint(), id + " reference overlay hides the range and blocks reveal")
			a.obscured = false
			a.drag_active = true
			check(not a.hint_region().has_area() and not a.reveal_hint(), id + " active drag hides the range and blocks reveal")
			a.drag_active = false
			check(a.hint_region() == region and a.reveal_hint() and not a.hint_region().has_area()
				and a.hint_recommended().is_empty() and a.hint_visible(), id + " explicit second tier replaces the range with the saved answer")
			checked += 1
	check(checked == 328 and corners.size() == 4, "All 328 loose pieces have valid ranges and targets occupy all four range corners")


func _replay_free_regions() -> void:
	var steps := 0
	var fallback := 0
	var exposed_before := 0
	for puzzle_id: String in catalog:
		var a = make(puzzle_id)
		for id: String in a.puzzle.trayOrder:
			a.select(id) # The first remaining tray piece always stays on page one.
			a.advance_hint()
			var cell := Vector2i(a.piece(id).col, a.piece(id).row)
			var edge := Vector2i(int(a.puzzle.cols) - 2, int(a.puzzle.rows) - 2)
			var former := Rect2i((cell - cell % 2).min(edge), Vector2i(2, 2))
			var region: Rect2i = a.hint_region()
			var nearby := false
			var old_count := 0
			var free_count := 0
			for loose: String in a.candidates():
				var at := Vector2i(a.piece(loose).col, a.piece(loose).row)
				old_count += int(former.has_point(at))
				free_count += int(region.has_point(at))
				var delta := (at - cell).abs()
				nearby = nearby or (loose != id and delta.x <= 1 and delta.y <= 1)
			if old_count == 1 and a.candidates().size() > 1:
				exposed_before += 1
			if nearby:
				check(region.size == Vector2i(2, 2) and region.has_point(cell) and free_count >= 2, id + " never identifies a unique empty cell")
				check(old_count < 2 or region == former, id + " stable authored window where still safe")
			else:
				fallback += 1
				check(not region.has_area() and a.hint_recommended() == id, id + " no safe window: only the tray piece glows")
			check(not a.assisted and a.hint_answer().is_empty() and a.hint_reveal_count == 0, id + " free clue stays free")
			while a.turns[id] != 0:
				a.rotate()
			check(a.release_piece(id, cell.y, cell.x).ok, id + " real placement advances the replay")
			steps += 1
	check(steps == 328 and exposed_before == 55 and fallback == 59,
		"Replayed all 55 old non-final disclosures, including J22/J04, and exercised 59 piece-only states")


func _cold_hint_refusal() -> void:
	var path := fixture + "/cold-hint.cfg"
	var a = make("J04", path)
	a.select(a.page_pieces()[0])
	a.advance_hint()
	DirAccess.make_dir_absolute(path + ".tmp")
	check(not a.reveal_hint() and a.hint_answer().is_empty(), "Refused reveal is unreadable")
	DirAccess.remove_absolute(path + ".tmp")
	a = make("J04", path)
	check(not a.assisted and a.hint.is_empty(), "Cold restore has no unconfirmed answer")
	a.advance_hint()
	check(a.reveal_hint() and not a.hint_answer().is_empty(), "Only a fresh, durable retry shows the answer")
	a = null
	var output := []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"),
		"--log-file", fixture + "/cold-child.log", "--script", "res://tests/chart_attempt_test.gd", "--", "--resume-hint", path], output, true)
	check(code == 0, "Child process completed the recovered board: " + str(output))
	a = make("J04", path)
	check(a.persisted_clear and a.first_clear and a.assisted and a.hint_reveal_count == 1,
		"Reading the first clear from disk retains the one actually disclosed step")


func _hint_recommendations() -> void:
	var puzzle: Dictionary = catalog.J21.duplicate(true)
	puzzle.preset = ["J21-r0c0"]
	puzzle.trayOrder = []
	for value: Dictionary in puzzle.pieces:
		if value.id not in puzzle.preset:
			puzzle.trayOrder.append(value.id)
	# The first authored clue is remote; two adjacent candidates establish a clear tie.
	puzzle.hintOrder = ["J21-r2c2", "J21-r1c0", "J21-r0c1"]
	for id: String in puzzle.trayOrder:
		if id not in puzzle.hintOrder:
			puzzle.hintOrder.append(id)
	puzzle.trayOrder.erase("J21-r1c0")
	puzzle.trayOrder.append("J21-r1c0")
	var a = Attempt.new("", puzzle, puzzle.key)
	var before_turns: Dictionary = a.turns.duplicate()
	check(a.advance_hint().target == "J21-r1c0" and a.page == a.page_count()
		and a.selected.is_empty() and a.hint_recommended() == "J21-r1c0"
		and not a.hint_region().has_area() and a.hint_answer().is_empty(),
		"Adjacent preset neighbor outranks a remote first clue; authored order breaks ties and auto-pages without selecting")
	check(a.turns == before_turns and not a.assisted and a.hint_reveal_count == 0 and a.history.is_empty(),
		"Auto-page recommendation preserves orientations, history and independent play")
	var recommendation: Dictionary = a.hint.duplicate(true)
	a.obscured = true
	check(a.hint_recommended().is_empty() and not a.reveal_hint(), "Reference overlay hides recommendation and blocks explicit reveal")
	a.obscured = false
	check(a.hint == recommendation and a.hint_recommended() == "J21-r1c0", "Closing reference restores the identical recommendation")
	a.drag_active = true
	check(a.hint_recommended().is_empty() and not a.reveal_hint(), "Dragging hides the recommendation and blocks explicit reveal")
	a.drag_active = false
	a.collapse_hint()
	check(a.hint_recommended().is_empty() and not a.reveal_hint(), "Collapsed recommendation cannot reveal")
	a.advance_hint()
	a.select("J21-r1c0")
	check(a.hint_recommended().is_empty() and a.hint_region().has_area(), "Selecting the recommendation switches to region mode immediately")
	var target: Dictionary = a.piece(a.selected)
	check(a.release_piece(target.id, target.row, target.col).ok and a.hint.is_empty(), "Placing the recommended target clears its session")
	# With no preset, authored order chooses the opener; later anchors include player placements.
	puzzle.preset = []
	puzzle.trayOrder.append("J21-r0c0")
	puzzle.hintOrder.append("J21-r0c0")
	var empty = Attempt.new("", puzzle, puzzle.key)
	check(empty.advance_hint().target == "J21-r2c2", "No adjacency available falls back to the first authored loose piece")
	empty.select("J21-r2c2")
	check(empty.release_piece("J21-r2c2", 2, 2).ok, "No-preset fixture creates a player-placed anchor")
	var chosen: String = empty.advance_hint().target
	var next_piece: Dictionary = empty.piece(chosen)
	check(absi(int(next_piece.row) - 2) + absi(int(next_piece.col) - 2) == 1,
		"Recommendation also prefers neighbors of player placements")
	var path := fixture + "/hint-recommend.cfg"
	var durable = Attempt.new(path, puzzle, puzzle.key)
	durable.change_page(durable.page_count())
	durable.advance_hint()
	var cold = Attempt.new(path, puzzle, puzzle.key)
	check(not FileAccess.file_exists(path) and cold.page == 1 and cold.selected.is_empty() and cold.hint.is_empty()
		and not cold.assisted, "Automatic paging and a free recommendation stay in this session")


func _first_visit() -> void:
	var path := fixture.path_join("entry.cfg")
	var a = make("J07", path)
	var initial: Dictionary = a._board()
	var events: Array[bool] = []
	a.verified_play_saved.connect(func(): events.append(true))
	check(a.enter_for_first_time() and events.is_empty() and a._board() == initial and not a.cleared
		and not a.assisted and a.history.is_empty(), "First visit marks the current session only")
	check(not FileAccess.file_exists(path) and not FileAccess.file_exists(path + ".confirmed"), "First entry creates no save")
	var revision: int = a._revision
	check(not a.enter_for_first_time() and a._revision == revision, "Repeated entry makes no extra save")
	var cold = make("J07", path)
	check(cold.enter_for_first_time() and cold._revision == 0 and cold._board() == initial,
		"A new process with no checkpoint starts a fresh visit")
	var blocked_path := fixture.path_join("blocked-entry.cfg")
	DirAccess.make_dir_absolute(blocked_path + ".tmp")
	var blocked = make("J07", blocked_path)
	check(blocked.enter_for_first_time() and blocked.save_ok and blocked._board() == initial,
		"Unavailable storage has no effect on entry")
	check(blocked.select(blocked.page_pieces()[0]) and blocked.save_ok and not FileAccess.file_exists(blocked_path),
		"Selection does not attempt to save")
	DirAccess.remove_absolute(blocked_path + ".tmp")


func _write_old_attempt(a) -> void:
	# Reproduce the pre-migration v1 save with real moves and undo entries.
	var record: Dictionary = a._record()
	record.board = a._board()
	record.history = a.history.duplicate(true)
	var file := ConfigFile.new()
	file.set_value(Attempt.SECTION, "attempt", record)
	check(file.save(a._path) == OK, "Write isolated prior-version chart")


func _progress() -> void:
	var path := fixture + "/progress.cfg"
	var a = make("J07", path)
	var opening: Dictionary = a._board()
	a.select(a.page_pieces()[0])
	a.rotate()
	var id: String = a.selected
	var target: Dictionary = a.piece(id)
	check(a.release_piece(id, int(target.row), int(target.col)).ok, "J07 active fixture has a real snap")
	a.change_page(3)
	a.select(a.page_pieces()[0])
	a.rotate()
	var snapshot: Dictionary = a._board()
	check(a.restart() and a.undo() and a._board() == snapshot and not a.history.is_empty(),
		"Within a session restart undo restores page, selection, turns and placements")
	check(not FileAccess.file_exists(path) and a._revision == 0 and a.confirmed.is_empty(),
		"Selection, rotation, placement, paging, restart and undo never write")
	_write_old_attempt(a)
	var legacy := FileAccess.get_file_as_bytes(path)
	var restarted = make("J07", path)
	check(restarted.started and not restarted.recovered and restarted._board() == opening and not restarted.undo()
		and restarted.confirmed.board == opening and restarted.confirmed.history.is_empty()
		and FileAccess.get_file_as_bytes(path) == legacy, "Valid legacy progress is read without restoring it or rewriting the save")
	solve(restarted)
	check(restarted.completed and restarted.cleared and restarted.first_clear and not restarted.undo(), "Final placement completes immediately and locks undo")
	var receipt: Dictionary = restarted.completion_receipt()
	check(receipt.firstClear and receipt.station == "chart" and receipt.levelId == "chart:J07", "Route receipt identity")
	var loaded = make("J07", path)
	check(loaded.history.is_empty() and loaded.confirmed.history.is_empty() and loaded.completed,
		"A completed checkpoint includes the final board without undo snapshots")
	loaded.discard_session()
	check(not loaded.begin_replay() and loaded.completion_receipt() == receipt, "Session reset cannot discard an unsigned result")
	check(loaded.completion_receipt() == receipt and loaded.consume_receipt(receipt.completionId), "Interrupted completion receipt resumes")
	check(not loaded.consume_receipt(receipt.completionId) and not make("J07", path).consume_receipt(receipt.completionId), "Receipt consumption survives cold start exactly once")
	var signed := FileAccess.get_file_as_bytes(path)
	check(loaded.begin_replay() and not loaded.undo() and loaded._board() == opening and loaded.persisted_clear,
		"Automatic replay cannot undo back into a signed result")
	loaded.select(loaded.page_pieces()[0])
	loaded.rotate()
	loaded.discard_session()
	check(loaded._board() == opening and loaded.history.is_empty() and loaded.receipt_consumed
		and loaded.completion_id == receipt.completionId and FileAccess.get_file_as_bytes(path) == signed,
		"Leaving unfinished replay keeps the signed result and discards rotations")
	solve(loaded)
	check(not loaded.first_clear and not loaded.completion_receipt().firstClear and loaded.completion_id != receipt.completionId, "Replay has independent completion identity without second first clear")
	var replay_receipt: Dictionary = loaded.completion_receipt()
	check(not loaded.consume_receipt(receipt.completionId) and loaded.consume_receipt(replay_receipt.completionId) and not loaded.consume_receipt(replay_receipt.completionId), "Every replay receipt consumes exactly once and rejects old identity")
	loaded.restart()
	check(loaded.undo() and loaded.completion_receipt().completionId == replay_receipt.completionId and loaded.receipt_consumed, "Restart undo restores original completed receipt identity and consumed flag")
	var pending = make("J01")
	solve(pending)
	var pending_first: String = pending.completion_id
	var pending_board: Dictionary = pending._board()
	check(not pending.can_restart() and not pending.restart() and pending._board() == pending_board
		and pending.completion_id == pending_first and pending.completion_receipt().firstClear,
		"Unconsumed first receipt blocks domain restart without losing first clear")
	var stale = make("J07", path)
	check(loaded.begin_replay(), "Begin another signed replay")
	loaded.advance_hint()
	check(loaded.reveal_hint(), "A durable new hint changes this owner's revision")
	var saved := FileAccess.get_file_as_bytes(path)
	check(stale.begin_replay() and stale.save_ok and not stale.save() and saved == FileAccess.get_file_as_bytes(path),
		"Only a checkpoint probes ownership and a stale scene cannot overwrite a newer hint")
	var confirmed: Dictionary = loaded.confirmed.duplicate(true)
	DirAccess.make_dir_absolute(path + ".tmp")
	loaded.select(loaded.page_pieces()[0])
	loaded.rotate()
	check(loaded.save_ok and not loaded.save() and loaded.confirmed == confirmed and saved == FileAccess.get_file_as_bytes(path),
		"Write failure preserves confirmed recovery and allows memory play")
	DirAccess.remove_absolute(path + ".tmp")
	check(loaded.save() and loaded.save_ok and loaded.confirmed.board == opening and loaded.confirmed.history.is_empty(),
		"Retry persists entitlement without the live board")
	# A signed painting could have an old unfinished replay on top of the receipt.
	loaded.change_page(1)
	check(loaded.select("J07-r0c1"), "The replay target is available")
	for turn in posmod(-int(loaded.turns["J07-r0c1"]), 4):
		check(loaded.rotate(), "The replay target can be rotated")
	check(loaded.release_piece("J07-r0c1", 0, 1).ok, "The old replay places a real piece")
	_write_old_attempt(loaded)
	var old_replay = make("J07", path)
	check(not old_replay.recovered and old_replay._board() == opening and old_replay.history.is_empty()
		and old_replay.persisted_clear and old_replay.receipt_consumed and old_replay.assisted
		and old_replay.completion_id == replay_receipt.completionId and old_replay.completion_receipt().is_empty(),
		"An old unfinished replay keeps the signed painting and assistance without issuing another receipt")
	solve(old_replay)
	check(not old_replay.completion_receipt().firstClear, "Completing that replay cannot grant a second first clear")


func _corruption() -> void:
	var path := fixture + "/corrupt.cfg"
	var a = make("J01", path)
	solve(a)
	var legacy_history: Array = a.history.duplicate(true)
	var receipt: Dictionary = a.completion_receipt()
	a.consume_receipt(receipt.completionId)
	check(a.history.is_empty(), "A signed painting no longer retains undo snapshots")
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string("unreadable original bytes")
	file.close()
	var raw := FileAccess.get_file_as_bytes(path)
	var recovered = make("J01", path)
	check(recovered.recovered and recovered.completed and recovered.receipt_consumed and recovered.completion_id == receipt.completionId, "Corrupt main resumes independently confirmed completion without downgrade")
	recovered.restart()
	check(recovered.save_ok and not FileAccess.file_exists(path + ".recovery"), "Restart never writes even during recovery")
	recovered.advance_hint()
	check(recovered.reveal_hint() and FileAccess.get_file_as_bytes(path) == raw and FileAccess.file_exists(path + ".recovery"),
		"Independent recovery writes preserve damaged original bytes")
	var cold = make("J01", path)
	check(cold.recovered and not cold.completed and cold.cleared and cold.receipt_consumed, "Cold restart selects valid independent recovery branch")
	for kind in ["turn", "duplicate", "selection", "history", "receipt"]:
		var bad := a._record()
		match kind:
			"turn": bad.board.turns[bad.board.placed[0]] = 1
			"duplicate": bad.board.placed.append(bad.board.placed[0])
			"selection": bad.board.selected = "missing-piece"
			"history":
				bad.history = legacy_history
				bad.history[0].board.page = 99
			"receipt": bad.completion_id = "other-level:broken"
		check(not make("J01")._restore(bad), "Reject invalid saved " + kind)

	var fresh_path := fixture + "/no-backup.cfg"
	var damaged := FileAccess.open(fresh_path, FileAccess.WRITE)
	damaged.store_string("damaged with no confirmed record")
	damaged.close()
	var original := FileAccess.get_file_as_bytes(fresh_path)
	var fresh = make("J01", fresh_path)
	fresh.select(fresh.page_pieces()[0])
	check(fresh.recovered and fresh.save_ok and fresh.placed == catalog.J01.preset and not FileAccess.file_exists(fresh_path + ".recovery"),
		"No-backup recovery waits for a real checkpoint")
	solve(fresh)
	check(fresh.persisted_clear and FileAccess.get_file_as_bytes(fresh_path) == original and FileAccess.file_exists(fresh_path + ".recovery"),
		"No-backup completion writes only to the independent branch")


func _receipt_write_failure() -> void:
	var path := fixture.path_join("receipt-retry.cfg")
	var a = make("J01", path)
	solve(a)
	var receipt: Dictionary = a.completion_receipt()
	var original := FileAccess.get_file_as_bytes(path)
	check(not a.consume_receipt("") and not a.consume_receipt("wrong-id"), "Empty and wrong chart receipts cannot consume")
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Inject chart receipt write failure")
	check(not a.consume_receipt(receipt.completionId) and not a.receipt_consumed and not a.save_ok,
		"Failed chart receipt write rolls back consumption")
	check(FileAccess.get_file_as_bytes(path) == original and not make("J01", path).receipt_consumed,
		"Failed receipt preserves durable unconsumed completion")
	DirAccess.remove_absolute(path + ".tmp")
	check(a.consume_receipt(receipt.completionId) and a.save_ok, "Same chart receipt retries successfully after recovery")
	check(not a.consume_receipt(receipt.completionId) and not make("J01", path).consume_receipt(receipt.completionId),
		"Recovered chart receipt consumes once across restart")


func _signatures() -> void:
	var shipped: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	var legacy: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/chart-five.json")).records
	var old_rules: Dictionary = preload("res://tests/ch1_fixtures.gd").normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/chart-five-rules.json"))).puzzles
	check(legacy.size() == 5 and old_rules.size() == 5 and shipped.size() == 30, "Five frozen legacy identities and thirty promoted paintings")
	for id: String in legacy:
		var puzzle: Dictionary = shipped[id]
		var key := "jigsaw:" + id.substr(1)
		for phase: String in ["active", "completed"]:
			var path := fixture.path_join("%s-%s.cfg" % [id.to_lower(), phase])
			# Actual released ConfigFile bytes, kept separate from new production geometry.
			var bytes := str(legacy[id][phase]).to_utf8_buffer()
			var writer := FileAccess.open(path, FileAccess.WRITE)
			writer.store_buffer(bytes)
			writer.close()
			var file := ConfigFile.new()
			check(file.load(path) == OK, id + " released ConfigFile")
			var record: Dictionary = file.get_value("chart", "attempt")
			var old = Attempt.new(path, old_rules[id], key)
			check(not old.recovered and old.started and old._signature == record.signature and old.history.is_empty()
				and old._board() == (record.board if phase == "completed" else old._initial_board())
				and FileAccess.get_file_as_bytes(path) == bytes,
				id + " frozen rules validate actual legacy " + phase + " bytes")
			var editorial: Dictionary = old_rules[id].duplicate(true)
			editorial.pieces[0].clues = ["更新观察文案", "更新关系文案", "更新第三层文案"]
			editorial.title = "更新展示标题"
			editorial.hintOrder.reverse()
			check(Attempt.rules_signature(editorial) == record.signature, id + " old editorial changes retain identity")
			var opened = Attempt.new(path, puzzle, key)
			check(opened.recovered and opened._path == path + ".recovery" and opened._signature != record.signature
				and opened.placed == puzzle.preset and opened.history.is_empty() and not opened.persisted_clear
				and not opened.completed and opened.completion_receipt().is_empty()
				and FileAccess.get_file_as_bytes(path) == bytes and not FileAccess.file_exists(path + ".recovery"),
				id + " promoted art opens a clean recovery without touching old coordinates or bytes")
			check(opened.gesture_status().state == "free", id + " known legacy painting starts with its own allowance")
			var target: Dictionary = opened.piece(opened.page_pieces()[0])
			opened.select(target.id)
			while opened.turns[target.id] != 0:
				opened.rotate()
			check(opened.release_piece(target.id, target.row, target.col).ok and opened.save_ok
				and not FileAccess.file_exists(path + ".recovery") and FileAccess.get_file_as_bytes(path) == bytes,
				id + " new play does not write the original or the recovery file")
			check(opened.request_gesture().state == "authorized" and FileAccess.file_exists(path + ".recovery"),
				id + " an authorized hint writes only the recovery branch")
			var cold = Attempt.new(path, puzzle, key)
			check(cold.recovered and cold._path == path + ".recovery" and cold._board() == opened._initial_board()
				and cold.history.is_empty() and cold.assisted and cold.gesture_status().phase == "earned"
				and FileAccess.get_file_as_bytes(path) == bytes, id + " cold recovery keeps entitlements and original bytes")

	# A released signature from another level cannot reset a damaged ledger.
	var mixed_path := fixture.path_join("mixed-legacy.cfg")
	var mixed := ConfigFile.new()
	mixed.parse(legacy.J01.active)
	var wrong: Dictionary = mixed.get_value("chart", "attempt")
	wrong.levelId = shipped.J07.key
	mixed.set_value("chart", "attempt", wrong)
	mixed.save(mixed_path)
	var mixed_attempt = Attempt.new(mixed_path, shipped.J07, shipped.J07.key)
	check(mixed_attempt.recovered and mixed_attempt.gesture_status().state == "exhausted", "A mismatched legacy identity never refills hints")

	var puzzle: Dictionary = shipped.J03
	var identity := Attempt.rules_signature(puzzle)
	var copy := puzzle.duplicate(true)
	copy.pieces[0].clues = ["另一观察", "另一关系", "另一步"]
	check(Attempt.rules_signature(copy) == identity, "New rule signature excludes piece clue text")
	for key in ["imageSha256", "cutSha256", "geometry", "initialTurn", "sourceCell"]:
		copy = puzzle.duplicate(true)
		match key:
			"geometry": copy.pieces[0].edges.right = -int(copy.pieces[0].edges.right)
			"initialTurn": copy.pieces[-1].initialTurn = posmod(int(copy.pieces[-1].initialTurn) + 1, 4)
			"sourceCell": copy.pieces[0].sourceCell = {"row": 0, "col": 1}
			_: copy[key] = "a".repeat(64)
		check(Attempt.rules_signature(copy) != identity, "Signature binds " + key)
		var path := fixture.path_join("identity-%s.cfg" % key)
		var original = Attempt.new(path, puzzle, puzzle.key)
		var target: Dictionary = original.piece(original.page_pieces()[0])
		original.select(target.id)
		while original.turns[target.id] != 0:
			original.rotate()
		check(original.release_piece(target.id, target.row, target.col).ok, key + " old rule record contains a real placement")
		_write_old_attempt(original)
		var bytes := FileAccess.get_file_as_bytes(path)
		var changed = Attempt.new(path, copy, puzzle.key)
		check(changed.recovered and changed.placed == copy.preset and changed.history.is_empty()
			and not changed.persisted_clear and changed._path == path + ".recovery",
			key + " mismatch never applies old coordinates or confirmed backup")
		check(changed.save() and FileAccess.get_file_as_bytes(path) == bytes
			and FileAccess.file_exists(path + ".recovery"), key + " recovery protects old bytes")


func _previous_production_rules() -> void:
	# Optional pre-build snapshot allows a data-only recut to prove its real saved
	# coordinates cannot leak into the newly authored board, without a second
	# permanent copy of all production paintings/rules in the fixture directory.
	var source := ""
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--previous-rules="):
			source = argument.trim_prefix("--previous-rules=")
	if source.is_empty():
		return
	var previous: Dictionary = preload("res://tests/ch1_fixtures.gd").normalize(
		JSON.parse_string(FileAccess.get_file_as_string(source)))
	check(previous.puzzles.size() == 30, "Pre-build snapshot contains all thirty actual production rules")
	var changed_count := 0
	for id: String in catalog:
		var old_rules: Dictionary = previous.puzzles[id]
		var new_rules: Dictionary = catalog[id]
		check(new_rules.imageSha256 == old_rules.imageSha256, id + " recut preserves the exact source painting")
		var path := fixture.path_join("pre-recut-%s.cfg" % id)
		var old = Attempt.new(path, old_rules, old_rules.key)
		var target: Dictionary = old.piece(old.page_pieces()[0])
		old.select(target.id)
		while old.turns[target.id] != 0:
			old.rotate()
		check(old.release_piece(target.id, target.row, target.col).ok and old.save_ok,
			id + " pre-recut fixture contains a real placement")
		_write_old_attempt(old)
		var bytes := FileAccess.get_file_as_bytes(path)
		var opened = Attempt.new(path, new_rules, new_rules.key)
		if old._signature == opened._signature:
			check(not opened.recovered and opened._board() == old._initial_board()
				and opened.history.is_empty() and FileAccess.get_file_as_bytes(path) == bytes,
				id + " unchanged rules preserve the old bytes and start at the opening")
			continue
		changed_count += 1
		check(opened.recovered and opened._path == path + ".recovery"
			and opened.placed == new_rules.preset and opened.history.is_empty()
			and not opened.completed and not opened.persisted_clear
			and FileAccess.get_file_as_bytes(path) == bytes,
			id + " new real rule signature rejects old coordinates and confirmed backup")
		check(not opened.enter_for_first_time(), id + " recovered rules skip the first-visit introduction")
		check(opened.save() and opened.save_ok and FileAccess.file_exists(path + ".recovery")
			and FileAccess.get_file_as_bytes(path) == bytes,
			id + " clean new-rule recovery never rewrites the original save")
		var cold = Attempt.new(path, new_rules, new_rules.key)
		check(cold.recovered and cold._path == path + ".recovery"
			and cold._board() == opened._board() and cold._signature == opened._signature,
			id + " cold launch selects the exact new-rule recovery")
	check(changed_count > 0, "Pre-build regression exercised an actual rule-signature change")
	print("Checked pre-build production save migration: %d changed signatures, %d unchanged" % [changed_count, 30 - changed_count])


func _first_clear_write_failure() -> void:
	var path := fixture.path_join("clear-retry.cfg")
	var a = make("J01", path)
	while a.candidates().size() > 1:
		var piece: Dictionary = a.piece(a.page_pieces()[0])
		a.release_piece(piece.id, piece.row, piece.col)
	var target: Dictionary = a.piece(a.page_pieces()[0])
	check(not FileAccess.file_exists(path), "No ordinary placement has been written")
	var revision: int = a._revision
	var events := [0]
	a.verified_play_saved.connect(func(): events[0] += 1)
	check(DirAccess.make_dir_absolute(path + ".tmp") == OK, "Inject final chart write failure")
	check(a.release_piece(target.id, target.row, target.col).ok and a.completed and a.cleared
		and not a.persisted_clear and a.completion_receipt().is_empty() and events[0] == 0,
		"Solved board without durable clear emits no receipt or journey clear")
	var completion: String = a.completion_id
	var solved: Dictionary = a._board()
	check(not a.consume_receipt(completion) and not a.can_restart() and not a.restart()
		and a._board() == solved and a.completion_id == completion and a._revision == revision,
		"Unwritten completion blocks consume and domain restart without losing result")
	check(not FileAccess.file_exists(path) and not make("J01", path).persisted_clear,
		"Failed first clear leaves disk and cold progress unchanged")
	DirAccess.remove_absolute(path + ".tmp")
	check(a.save() and a.persisted_clear and a._revision == revision + 1 and events[0] == 1
		and a.completion_id == completion, "In-place clear retry confirms exactly one revision and same identity")
	check(not a.can_restart() and not a.restart(), "Durable unconsumed completion also blocks restart")
	var cold = make("J01", path)
	check(cold.completion_receipt() == a.completion_receipt() and cold.consume_receipt(completion),
		"Cold launch resumes durable pending first receipt and acknowledges it")
	check(cold._revision == revision + 2 and cold.can_restart() and not cold.consume_receipt(completion),
		"Acknowledgment adds one revision, permits replay, and rejects duplicate delivery")
