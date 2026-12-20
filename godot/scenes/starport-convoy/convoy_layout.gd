extends RefCounted
## One frame for every state and level: only the editable grid can be shorter.
const SMALL := Vector2(320, 568)
const LARGE := Vector2(390, 844)
const COMPACT_GOAL_Y := 62.0
const BOTTOM_MARGIN := 34.0


static func build(view: Vector2, safe_bottom: float, columns: int, rows: int, touch_height := 44.0, _safe_top := 0.0) -> Dictionary:
	var compact := view.x <= 320.0
	var cell := 44.0 if compact else 50.0
	var rim := 2.0 if compact else 4.0
	var side := cell * 7.0 + rim * 2.0
	var left := (view.x - side) * .5
	# The compact capsule-axis 44px hit ends at y=62. Keep the card below it
	# without moving its lower edge, the board, tray or footer.
	var goal_y := COMPACT_GOAL_Y if compact else 100.0
	var goal_height := 56.0 if compact else 90.0
	var well_y := 124.0 if compact else 220.0
	# The host top inset includes its right-hand capsule; only navigation follows
	# that capsule. Translating the whole small page would consume the safe bottom.
	var well := Rect2(left, well_y, side, side)
	var canvas := well.grow(-rim)
	var grid_size := Vector2(columns, rows) * cell
	var grid := Rect2(canvas.get_center() - grid_size * .5, grid_size)
	var guide := Rect2(left, well.end.y + (6.0 if compact else 20.0), side, 28.0 if compact else 56.0)
	var tray_height := maxf(50.0 if compact else 64.0, touch_height + 6.0)
	var tray_y := guide.end.y + (13.0 if compact else 48.0)
	var safe_end := view.y - maxf(BOTTOM_MARGIN, safe_bottom)
	# The flexible large-screen footer margin absorbs larger OS bottom insets.
	tray_y = maxf(guide.end.y + (13.0 if compact else 3.0), minf(tray_y, safe_end - tray_height - 1.0))
	var tray := Rect2(left, tray_y, side, tray_height)
	var gap := maxf(8.0, 8.0 * touch_height / 44.0)
	var inset := 4.0 if compact else 8.0
	var button_height := maxf(44.0 if compact else 48.0, touch_height)
	var button_width := (side - 2.0 * inset - 2.0 * gap) / 3.0
	var actions: Array[Rect2] = []
	for i in 3:
		actions.append(Rect2(left + inset + i * (button_width + gap), tray_y + (tray_height - button_height) * .5, button_width, button_height))
	var return_width := 214.0 if compact else 244.0
	var exit := Rect2(view.x * .5 - return_width * .5, actions[0].position.y, return_width, button_height)
	var skip_size := Vector2(112.0 if compact else 120.0, 44.0)
	return {
		"view": view, "compact": compact, "cell": cell, "rim": rim,
		"well": well, "canvas": canvas, "grid": grid,
		"goal": Rect2(left, goal_y, side, goal_height), "guide": guide,
		"tray": tray, "actions": actions,
		"review": actions, "main": actions[2], "return": exit,
		"receipt": guide, "skip": Rect2(tray.get_center() - skip_size * .5, skip_size),
		"nav": Vector2(30, 30) if compact else Vector2(38, 44),
	}
