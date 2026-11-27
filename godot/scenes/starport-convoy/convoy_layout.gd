extends RefCounted

const SMALL := Vector2(320, 568)
const LARGE := Vector2(390, 844)


static func build(view: Vector2, safe_bottom: float, columns: int, rows: int) -> Dictionary:
	var compact := view == SMALL
	var inset := 12.0 if compact else 20.0
	var width := view.x - 2.0 * inset
	var lift := maxf(0.0, safe_bottom - (34.0 if compact else 64.0))
	var tray_y := (420.0 if compact else 646.0) - lift
	var rim := (4.0 if columns == 7 else 6.0) if compact else 7.0
	var cell := 44.0 if compact and columns == 7 else minf(52.0,
		floorf(minf((width - 2 * rim) / columns, (308.0 if compact else 336.0) / rows)))
	var grid_size := Vector2(columns, rows) * cell
	var center := Vector2(view.x / 2.0, 258 if compact else 331)
	var grid := Rect2(center - grid_size / 2.0, grid_size)
	var well := grid.grow(rim)
	var tools: Array[Rect2] = []
	var tool_size := Vector2(66, 44) if compact else Vector2(77, 48)
	var gap := 6.0 if compact else 8.0
	for i in 4:
		var x := (view.x - 4.0 * tool_size.x - 3.0 * gap) / 2.0 + i * (tool_size.x + gap)
		tools.append(Rect2(Vector2(x, tray_y + (23 if compact else 14)), tool_size))
	var guide := Rect2(inset, tray_y, width, 23) if compact else Rect2(inset, 524 - lift, width, 108)
	var review: Array[Rect2] = []
	var review_y := tray_y + 23.0 if compact else guide.position.y + 55.0
	for i in 3:
		var review_width := (width - 24.0) / 3.0
		review.append(Rect2(inset + 8.0 + i * (review_width + 4.0), review_y, review_width, 44.0))
	return {
		"view": view, "compact": compact, "cell": cell, "well": well, "grid": grid,
		"rim": rim,
		"goal": Rect2(inset, 46 if compact else 78, width, 52 if compact else 68),
		"guide": guide, "plaque": Rect2(view.x / 2.0 - 56, guide.position.y - 8, 112, 23),
		"tray": Rect2(inset, tray_y, width, 114 if compact else 134), "tools": tools, "review": review,
		"main": Rect2(inset + 8, tray_y + (68 if compact else 70), width - 16, 44 if compact else 48),
		"skip": Rect2(view.x / 2.0 - 55, (484 if compact else 731) - lift, 110, 44),
		"receipt": Rect2(20, (396 if compact else 524) - lift, 280 if compact else 350, 78 if compact else 118),
		"return": Rect2(53, 484 - lift, 214, 46) if compact else Rect2(76, 666 - lift, 238, 52),
		"nav": Vector2(32, 24) if compact else Vector2(41, 48),
	}
