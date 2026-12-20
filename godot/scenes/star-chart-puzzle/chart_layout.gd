extends RefCounted
## The two authored phone layouts from tools/star_chart_board_draft.py.

const NavKeys := preload("res://shared/route_nav_keys.gd")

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
	var plaque := Rect2(108, 328 + released, 104, 14) if compact else Rect2(128, 578, 134, 20)
	var board_y := 99.0 if compact else 153.0
	var rim := 5.0 if compact else 13.0
	var plaque_gap := 4.0 if compact else 10.0
	# Hint states now use short status copy. Authored clue length must not
	# reserve empty paper or shrink the board's working cells.
	var goal := Rect2(12, 44, 296, 44) if compact else Rect2(20, 70, 350, 60)
	var height_limit := floorf((plaque.position.y - plaque_gap - rim - board_y) / int(puzzle.rows))
	if compact:
		cell = floorf((view.x - 42) / int(puzzle.cols))
	cell = minf(cell, height_limit)
	var board_size := Vector2(puzzle.cols, puzzle.rows) * cell
	var board := Rect2((view.x - board_size.x) / 2.0, board_y, board_size.x, board_size.y)
	var board_outer := board.grow(rim)
	var slots: Array[Rect2] = []
	var tray := Rect2(12, 344 + released, 296, 142) if compact else Rect2(20, 598, 350, 172)
	var slot_xs := Vector3(92, 160, 228) if compact else Vector3(104, 195, 286)
	var grabs := Vector2(56, 44) if compact else Vector2(78, 68)
	var grab_y := tray.get_center().y + (1.0 if compact else 0.0)
	for x in [slot_xs.x, slot_xs.y, slot_xs.z]:
		slots.append(Rect2(Vector2(x, grab_y) - grabs / 2, grabs))
	return {
		"compact": compact, "view": view, "safe_bottom": reserved, "cell": cell,
		"back": Rect2(4, 0, 44, 44) if compact else Rect2(12, 19, 44, 44),
		"menu": Rect2(56, 0, 44, 44) if compact else Rect2(64, 19, 44, 44),
		"goal": goal,
		"thumb": Rect2(20, goal.get_center().y - 22, 44, 44) if compact else Rect2(28, goal.get_center().y - 24, 48, 48),
		"teach_hide": Rect2(260, goal.get_center().y - 22, 44, 44) if compact else Rect2(310, goal.get_center().y - 22, 52, 44),
		"replay_restore": Rect2(goal.end.x - 61, goal.get_center().y - 22, 54, 44) if compact else Rect2(goal.end.x - 66, goal.get_center().y - 22, 58, 44),
		"board": board, "board_outer": board_outer,
		"tray": tray,
		"plaque": plaque, "slots": slots,
		"piece_unit": 41.0 if compact else 62.0, "rotate_d": 28.0 if compact else 32.0,
		"note": Rect2(24, 457 + released, 272, 14) if compact else Rect2(36, 740, 318, 14),
		"bar": Rect2(12, 489 + released, 296, 45) if compact else Rect2(20, 776, 350, 56),
		"reference_tool": Rect2(20, 490 + released, 135, 44) if compact else Rect2(30, 782, 159, 44),
		"hint": Rect2(165, 490 + released, 135, 44) if compact else Rect2(201, 782, 159, 44),
		"reveal_title": Rect2(22, 368 + released, 276, 30) if compact else Rect2(34, 624, 322, 34),
		"skip": Rect2(107, 416 + released, 106, 44) if compact else Rect2(135, 678, 120, 44),
		"receipt": Rect2(22, 364 + released, 276, 86) if compact else Rect2(34, 616, 322, 92),
		"return": Rect2(57, 468 + released, 206, 46) if compact else Rect2(75, 730, 240, 48),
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
	var last := Vector2(tray.end.x - (18 if layout.compact else 22), tray.position.y + 22)
	var step := 6.0
	for i in count:
		positions.append(last - Vector2((count - i - 1) * step, 0))
	return positions


static func result(layout: Dictionary, min_hit_height: float) -> Dictionary:
	# Only the settled result uses the signed desk plate. Editing and ceremony
	# retain their exact cell geometry. A real compact safe inset fits the whole
	# result uniformly, preserving the painting and lettering aspect ratios.
	var compact: bool = layout.compact
	var k := (SMALL.y - float(layout.safe_bottom)) / SMALL.y if compact else 1.0
	var back_center := Vector2(32.5, 28.5) if compact else Vector2(37.0, 39.0)
	var menu_center := Vector2(76.5, 28.5) if compact else Vector2(86.0, 39.0)
	var nav_hit := Vector2.ONE * NavKeys.HIT_SIZE
	var result := {
		"title": Rect2(47.5, 55, 225, 25) if compact else Rect2(58.5, 78, 273, 32),
		"picture": Rect2(59.5, 93, 201, 268) if compact else Rect2(39, 137, 312, 416),
		"frame": Rect2(54.5, 88, 211, 278) if compact else Rect2(32, 130, 326, 430),
		"receipt": Rect2(30.5, 376, 259, 43) if compact else Rect2(35.5, 576, 319, 63),
		"wallpaper": Rect2(320 * .336 - 45.5, 430.5, 91, 23) if compact else Rect2(390 * .336 - 55, 655.5, 110, 29),
		"postcard": Rect2(320 * .683 - 40, 430.5, 80, 23) if compact else Rect2(390 * .683 - 45, 655.5, 90, 29),
		"next": Rect2(31, 468, 258, 44) if compact else Rect2(35.5, 711, 319, 57),
		"back": Rect2(back_center - nav_hit * 0.5, nav_hit),
		"menu": Rect2(menu_center - nav_hit * 0.5, nav_hit),
	}
	for key in result:
		var box: Rect2 = result[key]
		result[key] = Rect2(Vector2(layout.view.x * .5, 0) + (box.position - Vector2(layout.view.x * .5, 0)) * k, box.size * k)
	# On a short safe area the 44px hit surfaces grow beyond their artwork.
	# Leave a gap below both tags without shrinking the painting or the keys.
	var primary: Rect2 = result.next
	var tag: Rect2 = result.postcard
	var tag_bottom := tag.get_center().y + maxf(tag.size.y, min_hit_height) * .5
	var top := primary.get_center().y - maxf(primary.size.y, min_hit_height) * .5
	primary.position.y += maxf(0.0, tag_bottom + 2.0 - top)
	result.next = primary
	result["scale"] = k
	return result
