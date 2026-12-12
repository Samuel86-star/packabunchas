extends "res://shared/gesture_paint.gd"
## Read-only signal-card gesture ink. Logical actions are reprojected by the board on every draw.

const SignalArt := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
var _action: Dictionary = {}
var _projection := Callable()
var _cards := SignalArt.new()


func start(action: Dictionary, reduced_motion := false, projection := Callable()) -> bool:
	stop()
	if action.is_empty() or not projection.is_valid():
		return false
	_action = action.duplicate(true)
	_projection = projection
	var spec := current_spec()
	if not can_present(spec):
		_action = {}
		_projection = Callable()
		return false
	reduced = reduced_motion
	elapsed = 0.0
	show()
	set_process(not reduced)
	queue_redraw()
	return true


func stop() -> void:
	super.stop()
	_action = {}
	_projection = Callable()


func current_spec() -> Dictionary:
	return _projection.call(_action.duplicate(true)) if not _action.is_empty() and _projection.is_valid() else {}


func duration() -> float:
	match str(_action.get("type", "")):
		"rotate": return 1.1 + 0.24 * maxi(0, int(_action.get("turns", 1)) - 1)
		"opening_pair":
			var turns := int(_action.get("placements", [{}, {}])[1].get("turns", 0))
			return 2.2 + (0.72 if turns > 0 else 0.0)
		"place", "return": return 1.8
	return 1.1


static func can_present(spec: Dictionary) -> bool:
	if spec.is_empty() or float(spec.get("unit", 1.0)) <= 0.0:
		return false
	match str(spec.get("kind", spec.get("type", ""))):
		"rotate":
			return (spec.get("source_rect", Rect2()).has_area() and spec.get("control_rect", Rect2()).has_area()
				and int(spec.get("turns", 1)) >= 1 and int(spec.get("turns", 1)) <= 3)
		"place":
			return spec.get("source_rect", Rect2()).has_area() and spec.get("target_rect", Rect2()).has_area()
		"return":
			return (spec.get("source_rect", Rect2()).has_area() and spec.get("target_rect", Rect2()).has_area()
				and spec.get("pocket_rect", Rect2()).has_area())
		"opening_pair":
			var first: Dictionary = spec.get("first", {})
			var second: Dictionary = spec.get("second", {})
			return (first.get("target_rect", Rect2()).has_area() and second.get("source_rect", Rect2()).has_area()
				and second.get("target_rect", Rect2()).has_area()
				and (int(second.get("turns", 0)) == 0 or second.get("control_rect", Rect2()).has_area()))
	return false


func _draw() -> void:
	if _action.is_empty() or not visible:
		return
	_spec = current_spec()
	if _spec.is_empty():
		return
	match str(_spec.get("kind", _spec.get("type", ""))):
		"rotate": _paint_rotation(_spec)
		"place", "return": _paint_signal_drag(_spec)
		"opening_pair": _paint_opening_pair(_spec)


func _paint_rotation(spec: Dictionary) -> void:
	var control: Rect2 = spec.get("knob_rect", spec.get("control_rect", Rect2()))
	var unit := float(spec.get("unit", 1.0))
	var turns := int(spec.get("turns", 1))
	var fade := 1.0 if reduced else 1.0 - smoothstep(duration() - 0.34, duration(), elapsed)
	var press := 0.0 if reduced else sin(PI * clampf(elapsed / 0.36, 0.0, 1.0))
	var at := control.get_center()
	if reduced or elapsed < 0.36:
		draw_arc(at, minf(control.size.x, control.size.y) * 0.5 + (2.0 + press * 2.0) * unit,
			0, TAU, 48, Color("#e4bc76", 0.85 * fade), 1.5 * unit, true)
	var total := float(turns) * PI * 0.5
	var angle := total if reduced else total * clampf((elapsed - 0.36) / (0.24 * turns), 0.0, 1.0)
	_draw_ghost(spec.source_rect, spec, angle, 0.4 * fade)
	if turns > 1:
		var badge: Vector2 = spec.get("badge_center", at + Vector2(control.size.x * 0.5 + 11.5, -4))
		draw_circle(badge, 9.5 * unit, Color("#ead2a3"), true, -1, true)
		draw_arc(badge, 9.5 * unit, 0, TAU, 32, Color("#9a7245"), unit, true)
		_draw_centered_copy(self, "×%d" % turns, badge, 12 * unit, Color("#503923"))
	if reduced or elapsed > 0.36 + 0.24 * turns - 0.05:
		var pulse := 1.0 if reduced else sin(PI * clampf((elapsed - 0.36 - 0.24 * turns + 0.05) / 0.24, 0.0, 1.0))
		for point in spec.get("seam_points", []):
			draw_arc(point, 5.0 + 4.0 * pulse, 0, TAU, 24, Color("#f1c679", 0.8 * pulse * fade), 1.4 * unit, true)
	_draw_hand(at, unit, fade, press)


func _paint_opening_pair(spec: Dictionary) -> void:
	var first: Dictionary = spec.first
	_dashed_rect(first.target_rect, Color("#f3d69a"), float(spec.get("unit", 1.0)), 1.0)
	var static_spec: Dictionary = first.duplicate(true)
	static_spec.turn = first.get("target_turn", first.get("turn", 0))
	_draw_ghost(first.target_rect, static_spec, 0.0, 0.4)
	_draw_centered_copy(self, str(first.get("id", "")), first.get("label_center", first.target_rect.position + Vector2(-8, -4)), 10, Color("#6b4c32"))
	if int(first.get("turns", 0)) > 0:
		var badge: Vector2 = first.get("badge_center", first.target_rect.end + Vector2(10, -10))
		draw_circle(badge, 9.5, Color("#ead2a3"), true, -1, true)
		draw_arc(badge, 9.5, 0, TAU, 32, Color("#9a7245"), 1.0, true)
		_draw_centered_copy(self, "×%d" % int(first.turns), badge, 12, Color("#503923"))
	var second: Dictionary = spec.second
	if not reduced and int(second.get("turns", 0)) > 0 and elapsed < 0.72:
		var rotating: Dictionary = second.duplicate(true)
		rotating.turn = rotating.get("start_turn", rotating.turn)
		rotating.cells = rotating.get("start_cells", rotating.cells)
		rotating.cols = rotating.get("start_cols", rotating.cols)
		_paint_rotation(rotating)
		return
	_paint_signal_drag(second, 0.72 if not reduced and int(second.get("turns", 0)) > 0 else 0.0)


func _paint_signal_drag(spec: Dictionary, offset := 0.0) -> void:
	var time := maxf(0.0, elapsed - offset)
	var source: Rect2 = spec.source_rect
	var target: Rect2 = spec.target_rect
	var unit := float(spec.get("unit", 1.0))
	var fade := 1.0 if reduced else 1.0 - smoothstep(1.4, 1.8, time)
	if spec.get("kind", spec.get("type")) == "return":
		_dashed_rect(spec.pocket_rect, Color("#b78954"), unit, fade)
	else:
		_dashed_rect(target, Color("#f3d69a"), unit, fade)
	var t := 1.0 if reduced else smoothstep(0.32, 1.12, time)
	var body := Rect2(source.position.lerp(target.position, t), source.size.lerp(target.size, t))
	if reduced or time >= 0.24:
		_draw_ghost(body, spec, 0.0, 0.4 * fade)
	var contact: Vector2 = spec.get("contact", Vector2(0.72, 0.3))
	var hand_at := source.position + source.size * contact if reduced else body.position + body.size * contact
	_draw_hand(hand_at, unit, fade, 0.0)


func _draw_ghost(box: Rect2, spec: Dictionary, angle: float, alpha: float) -> void:
	if not box.has_area() or alpha <= 0.0:
		return
	var turn := int(spec.get("turn", spec.get("target_turn", 0)))
	var cells: Array = spec.get("cells", [])
	if cells.is_empty():
		return
	var cols := int(spec.get("cols", 2 if turn % 2 == 0 else 3))
	_cards.card(self, box.get_center(), box.size, cols, cells, Color(1, 1, 1, alpha), angle, 1.0)


func _dashed_rect(box: Rect2, color: Color, unit: float, alpha: float) -> void:
	if not box.has_area():
		return
	var points := PackedVector2Array([box.position, Vector2(box.end.x, box.position.y), box.end,
		Vector2(box.position.x, box.end.y), box.position])
	color.a *= alpha
	draw_dashes(self, points, color, 1.4 * unit, 5.0 * unit, 3.5 * unit)
