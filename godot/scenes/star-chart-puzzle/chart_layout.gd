extends RefCounted
## The two authored phone layouts from tools/star_chart_board_draft.py.

const SMALL := Vector2(320, 568)
const LARGE := Vector2(390, 844)
const TURN_SCALE := 0.88
const COMPACT_SAFE_BOTTOM := 34.0


static func build(view: Vector2, puzzle: Dictionary, safe_bottom := COMPACT_SAFE_BOTTOM) -> Dictionary:
	var compact := view == SMALL
	var reserved := clampf(safe_bottom, 0, COMPACT_SAFE_BOTTOM) if compact else 0.0
	var released := COMPACT_SAFE_BOTTOM - reserved if compact else 0.0
	var cells := {2: 139, 3: 104, 4: 82}
	var cell: float = cells.get(int(puzzle.cols), floorf((view.x - 42) / int(puzzle.cols)))
	var plaque := Rect2(108, 352 + released, 104, 16) if compact else Rect2(128, 593, 134, 20)
	var board_y := 112.0 if compact else 153.0
	var rim := 8.0 if compact else 13.0
	var plaque_gap := 7.0 if compact else 10.0
	var height_limit := floorf((plaque.position.y - plaque_gap - rim - board_y) / int(puzzle.rows))
	if compact:
		cell = floorf((view.x - 42) / int(puzzle.cols))
	cell = minf(cell, height_limit)
	var board_size := Vector2(puzzle.cols, puzzle.rows) * cell
	var board := Rect2((view.x - board_size.x) / 2.0, board_y, board_size.x, board_size.y)
	var board_outer := board.grow(rim)
	var slots: Array[Rect2] = []
	var rotates: Array[Rect2] = []
	var slot_xs := Vector3(80, 160, 240) if compact else Vector3(98, 195, 292)
	var grabs := Vector2(64, 46) if compact else Vector2(78, 68)
	for i in 3:
		var x := slot_xs[i]
		slots.append(Rect2(Vector2(x, 403 + released if compact else 664) - grabs / 2, grabs))
		rotates.append(Rect2(x - 22, 434 + released if compact else 706, 44, 44))
	return {
		"compact": compact, "view": view, "safe_bottom": reserved, "cell": cell,
		"back": Rect2(4, 0, 44, 44) if compact else Rect2(12, 19, 44, 44),
		"menu": Rect2(56, 0, 44, 44) if compact else Rect2(64, 19, 44, 44),
		"goal": Rect2(12, 46, 296, 52) if compact else Rect2(20, 70, 350, 60),
		"thumb": Rect2(20, 50, 44, 44) if compact else Rect2(28, 76, 48, 48),
		"teach_skip": Rect2(208, 50, 44, 44) if compact else Rect2(246, 78, 56, 44),
		"teach_hide": Rect2(260, 50, 44, 44) if compact else Rect2(310, 78, 52, 44),
		"board": board, "board_outer": board_outer,
		"tray": Rect2(12, 361 + released, 296, 102) if compact else Rect2(20, 603, 350, 128),
		"plaque": plaque, "slots": slots, "rotates": rotates,
		"piece_unit": 41.0 if compact else 62.0, "rotate_d": 28.0 if compact else 32.0,
		"note": Rect2(24, 437 + released, 272, 15) if compact else Rect2(36, 708, 318, 16),
		"bar": Rect2(12, 482 + released, 296, 52) if compact else Rect2(20, 756, 350, 56),
		"undo": Rect2(20, 486 + released, 135, 44) if compact else Rect2(30, 762, 159, 44),
		"hint": Rect2(165, 486 + released, 135, 44) if compact else Rect2(201, 762, 159, 44),
		"reveal_title": Rect2(22, 368 + released, 276, 30) if compact else Rect2(34, 624, 322, 34),
		"skip": Rect2(107, 416 + released, 106, 44) if compact else Rect2(135, 678, 120, 44),
		"receipt": Rect2(22, 364 + released, 276, 86) if compact else Rect2(34, 616, 322, 92),
		"return": Rect2(57, 468 + released, 206, 46) if compact else Rect2(75, 730, 240, 48),
		"reference": Rect2(18, 54, 284, 462) if compact else Rect2(22, 92, 346, 656),
	}


static func cell_at(area: Rect2, unit: float, point: Vector2) -> Vector2i:
	if not area.has_point(point):
		return Vector2i(-1, -1)
	var at := (point - area.position) / unit
	# An exact shared edge has two equally close candidates.
	if (at.x > 0 and is_equal_approx(at.x, roundf(at.x))) or (at.y > 0 and is_equal_approx(at.y, roundf(at.y))):
		return Vector2i(-1, -1)
	return Vector2i(floori(at.x), floori(at.y))


static func dots(layout: Dictionary, count: int) -> PackedVector2Array:
	var positions := PackedVector2Array()
	if count <= 1:
		return positions
	var tray: Rect2 = layout.tray
	var last := tray.position + (Vector2(279, 7.5) if layout.compact else Vector2(334, 8.5))
	if layout.compact and count == 7:
		last.x -= 5
	var step := 8.5 if layout.compact else 10.0
	for i in count:
		positions.append(last - Vector2((count - i - 1) * step, 0))
	return positions
