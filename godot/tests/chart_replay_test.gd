extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var failures: Array[String] = []
var openings := 0
var recoveries := 0


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _run() -> void:
	var data: Dictionary = Fixtures.data("chart")
	var production: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	check(production.size() == 30 and data.isolated.size() == 30, "All thirty charts ship in the production catalog")
	var pieces := 0
	check(data.statistics == {"levels": 30, "total": 368, "preset": 40, "loose": 328, "rotated": 85, "clues": 984}, "Approved route totals")
	var clues := 0
	for index in data.isolated.size():
		var entry: Dictionary = data.isolated[index]
		var puzzle: Dictionary = production["J%02d" % (index + 1)]
		pieces += puzzle.pieces.size()
		var audit: Dictionary = entry.fixture
		var label: String = puzzle.id
		_geometry(puzzle, entry.level)
		check(puzzle.number == index + 1 and puzzle.chapterId == (index / 6) + 1, label + " independent ordinal and chapter")
		check(puzzle.id == "J%02d" % (index + 1) and puzzle.key == "jigsaw:%02d" % (index + 1), label + " native identity")
		check(puzzle.pageSize == 3 and puzzle.image == "%s.png" % label.to_lower()
			and ResourceLoader.exists("res://assets/chart-play/" + puzzle.image) and puzzle.imageSha256.length() == 64
			and puzzle.cutSha256.length() == 64, label + " production painting and cut identities")
		for piece: Dictionary in puzzle.pieces:
			check(piece.clues.size() == (0 if piece.id in puzzle.preset else 3), label + " three clue layers only on loose pieces")
			clues += piece.clues.size()
		for anchor_index in audit.openingAnchors.size():
			var anchor: Dictionary = audit.openingAnchors[anchor_index]
			var a = Attempt.new("", puzzle, puzzle.key)
			var first: String = label + "-" + anchor.id
			check(anchor.page in [1, 2] and first in a.page_pieces(anchor.page), label + " opening within first two authored pages")
			var order: Array = puzzle.trayOrder.duplicate()
			order.erase(first)
			if anchor_index == 1:
				order.reverse()
			order.push_front(first)
			_solve(a, order, label + " opening %d" % anchor_index)
			openings += 1
		_rejections(puzzle, audit)
		_restart_snapshot(puzzle)
		_last_page(puzzle)
		_representatives(puzzle, audit)
	check(pieces == 368 and clues == 984 and openings == 60 and recoveries == 30, "368 pieces, 984 clues, 60 complete openings, 30 complete error recoveries")
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: production J01–J30, 368 pieces, 984 hints, 60 dual-opening completions, 30 wrong-slot/wrong-turn recovery completions, compact paging, preset undo floor and J04/J07/J15/J21/J29 boundaries")
	quit(0 if failures.is_empty() else 1)


func _geometry(puzzle: Dictionary, rules: Dictionary) -> void:
	check(puzzle.pieces == rules.pieces and puzzle.preset == rules.preset
		and puzzle.trayOrder == rules.trayOrder and puzzle.version == rules.version,
		puzzle.id + " production geometry, orientation and order match the imported upstream fixture")
	var cells := {}
	for piece: Dictionary in puzzle.pieces:
		cells[Vector2i(piece.col, piece.row)] = piece
	for piece: Dictionary in puzzle.pieces:
		var edges: Dictionary = piece.edges
		check(edges.size() == 4 and edges.values().all(func(edge): return edge in [-1, 0, 1]),
			piece.id + " has four legal cut polarities")
		for side in ["top", "right", "bottom", "left"]:
			var border: bool = (side == "top" and piece.row == 0) or (side == "right" and piece.col == puzzle.cols - 1) \
				or (side == "bottom" and piece.row == puzzle.rows - 1) or (side == "left" and piece.col == 0)
			check((int(edges[side]) == 0) == border, piece.id + " only exterior edges are flat: " + side)
		if piece.col + 1 < puzzle.cols:
			check(int(edges.right) == -int(cells[Vector2i(piece.col + 1, piece.row)].edges.left), piece.id + " horizontal cuts complement")
		if piece.row + 1 < puzzle.rows:
			check(int(edges.bottom) == -int(cells[Vector2i(piece.col, piece.row + 1)].edges.top), piece.id + " vertical cuts complement")


func _visible(a, id: String) -> void:
	var index: int = a.candidates().find(id)
	check(index >= 0, a.puzzle.id + " target remains loose: " + id)
	if index < 0:
		return
	a.change_page(floori(index / 3.0) + 1)
	check(a.select(id), a.puzzle.id + " select visible target " + id)


func _upright(a, id: String) -> void:
	for unused in 4:
		if a.turns[id] == 0:
			break
		check(a.rotate(), a.puzzle.id + " clockwise turn")
	check(a.turns[id] == 0, a.puzzle.id + " returned upright")


func _page_contract(a) -> void:
	var remaining: Array = a.puzzle.trayOrder.filter(func(id): return id not in a.placed)
	check(a.candidates() == remaining, a.puzzle.id + " stable filter compacts tray")
	check(a.page_count() == maxi(1, ceili(remaining.size() / 3.0)), a.puzzle.id + " recomputed page count")
	check(a.page >= 1 and a.page <= a.page_count(), a.puzzle.id + " page clamped")
	check(a.page_pieces() == remaining.slice((a.page - 1) * 3, a.page * 3), a.puzzle.id + " page fills from left")


func _solve(a, order: Array, label: String) -> void:
	for index in order.size():
		var id: String = order[index]
		_visible(a, id)
		_upright(a, id)
		var piece: Dictionary = a.piece(id)
		check(a.release_piece(id, piece.row, piece.col).ok, label + " correct placement " + id)
		check(a.completed == (index == order.size() - 1), label + " only last piece completes")
		_page_contract(a)
	check(a.completed and a.placed.size() == a.puzzle.pieces.size(), label + " complete")
	check(not a.assisted and a.hint_reveal_count == 0, label + " manual completion stays unassisted")


func _rejections(puzzle: Dictionary, audit: Dictionary) -> void:
	var a = Attempt.new("", puzzle, puzzle.key)
	var label: String = puzzle.id
	check(not a.undo() and a.placed == puzzle.preset, label + " preset undo floor")
	for id: String in puzzle.preset:
		check(not a.select(id) and not a.release_piece(id, a.piece(id).row, a.piece(id).col).ok, label + " preset remains locked")
	var pair: Array = []
	for group: Dictionary in audit.confusionGroups:
		if group.pieces.size() >= 2 and group.pieces.all(func(id): return label + "-" + id in puzzle.trayOrder):
			pair = group.pieces
			break
	check(pair.size() >= 2, label + " authored confusion pair")
	if pair.size() < 2:
		return
	var id: String = label + "-" + pair[0]
	var other: String = label + "-" + pair[1]
	var target: Dictionary = a.piece(id)
	var wrong: Dictionary = a.piece(other)
	_visible(a, id)
	var before: Dictionary = a._board()
	check(a.release_piece(id, wrong.row, wrong.col).reason == "wrong-slot", label + " authored confusion rejects wrong slot")
	check(a._board() == before and a.history.is_empty(), label + " wrong slot changes no board state or undo history")
	if a.turns[id] == 0:
		a.rotate()
	before = a._board()
	check(a.release_piece(id, target.row, target.col).reason == "wrong-turn", label + " exact slot rejects wrong turn")
	check(a._board() == before and a.history.is_empty(), label + " wrong turn changes no board state or undo history")
	_upright(a, id)
	before = a._board()
	check(a.release_piece(id, target.row, target.col).ok, label + " recover by correcting orientation")
	check(not a.select(id), label + " successful piece locks")
	_visible(a, other)
	check(a.release_piece(other, target.row, target.col).reason == "occupied", label + " occupied slot stays locked")
	check(a.undo() and a._board() == before, label + " undo restores complete pre-placement snapshot")
	check(not a.undo() and a.placed == puzzle.preset, label + " undo never removes presets")
	_solve(a, a.candidates().duplicate(), label + " error recovery")
	recoveries += 1


func _last_page(puzzle: Dictionary) -> void:
	var a = Attempt.new("", puzzle, puzzle.key)
	var last: int = a.page_count()
	a.change_page(last)
	var tail: Array = a.page_pieces()
	for id: String in tail:
		_visible(a, id)
		_upright(a, id)
		var piece: Dictionary = a.piece(id)
		check(a.release_piece(id, piece.row, piece.col).ok, puzzle.id + " last-page drop")
		_page_contract(a)
	check(a.page == maxi(1, last - 1), puzzle.id + " empty tail clamps to preceding page")
	if last > 1:
		check(a.undo() and a.page == last, puzzle.id + " undo restores last-page snapshot")
	else:
		check(a.completed and a.page_pieces().is_empty(), puzzle.id + " single-page completion stays page one")


func _restart_snapshot(puzzle: Dictionary) -> void:
	var a = Attempt.new("", puzzle, puzzle.key)
	var id: String = a.page_pieces()[0]
	_visible(a, id)
	_upright(a, id)
	var piece: Dictionary = a.piece(id)
	check(a.release_piece(id, piece.row, piece.col).ok, puzzle.id + " replay fixture has real progress")
	a.change_page(a.page_count())
	a.select(a.page_pieces().back())
	a.rotate()
	var before: Dictionary = a._board()
	var history: Array = a.history.duplicate(true)
	check(a.restart() and a.placed == puzzle.preset, puzzle.id + " restart returns to authored presets")
	check(a.undo() and a._board() == before and a.history == history,
		puzzle.id + " retained replay snapshot restores placement, page, selection, turns and history")


func _representatives(puzzle: Dictionary, audit: Dictionary) -> void:
	var stats: Dictionary = audit.statistics
	match puzzle.id:
		"J03":
			check(stats.total == 9 and stats.loose == 8 and stats.rotated in [1, 2], "J03 first light-turn three-by-three board")
		"J04":
			check(stats.total == 6 and stats.preset == 3 and stats.pages == 1, "J04 approved three-preset one-page exception")
			check(puzzle.trayOrder == ["J04-r1c1", "J04-r2c0", "J04-r0c1"], "J04 retains its first anchor and a non-answer-scan one-page order")
		"J05":
			check(stats.rotated == 2 and puzzle.pieces.all(func(piece): return int(piece.initialTurn) in [0, 3]),
				"J05 keeps two single-turn copper-arc comparisons")
		"J06":
			check(stats.loose == 9 and stats.rotated == 3, "J06 chapter-one test uses three rotated pieces")
		"J07":
			var a = Attempt.new("", puzzle, puzzle.key)
			var id: String = puzzle.id + "-" + audit.openingAnchors[0].id
			_visible(a, id)
			var piece: Dictionary = a.piece(id)
			check(a.turns[id] == 3 and a.release_piece(id, piece.row, piece.col).reason == "wrong-turn", "J07 teaches the visible incorrect orientation")
			check(a.rotate() and a.release_piece(id, piece.row, piece.col).ok, "J07 clockwise once permits correct placement")
		"J15":
			check(puzzle.rows == 4 and puzzle.cols == 3 and stats.rotated == 2, "J15 twelve-piece composition uses two light turns to activate visual pump-house ambiguity")
		"J17":
			check(stats.rotated == 3 and puzzle.pieces.all(func(piece): return int(piece.initialTurn) in [0, 2, 3]),
				"J17 isolates occlusion learning with only three single/half-turn pieces")
		"J21":
			check(stats.total == 20 and stats.preset == 2 and stats.pages == 6 and stats.rotated == 0, "J21 twenty pieces, two anchors, six pages, no rotation")
		"J29":
			check(stats.total == 20 and stats.loose == 20 and stats.pages == 7 and stats.rotated == 10, "J29 seven-page fifty-percent rotation peak")
			var triple_turns := 0
			var clockwise_turns := 0
			for piece: Dictionary in puzzle.pieces:
				triple_turns += int(int(piece.initialTurn) == 1)
				clockwise_turns += posmod(-int(piece.initialTurn), 4)
			check(triple_turns in [1, 2] and clockwise_turns <= 13,
				"J29 keeps at most two triple-click pieces and caps total clockwise operation tax")
			var a = Attempt.new("", puzzle, puzzle.key)
			for anchor: Dictionary in audit.openingAnchors:
				check(a.turns[puzzle.id + "-" + anchor.id] == 0, "J29 both diagonal opening anchors remain upright")
