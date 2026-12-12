extends Control
## Read-only chart gesture ink. Real pieces and the attempt never belong to this layer.

signal finished

const ChartArt := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const GesturePaint := preload("res://shared/gesture_paint.gd")
const DRAG_DURATION := 1.8
const ROTATION_START := 0.36
const ROTATION_STEP := 0.24
const ROTATION_PAUSE := 0.35

var elapsed := 0.0
var reduced := false
var _action: Dictionary = {}
var _projection := Callable()
var _spec: Dictionary = {}


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	focus_mode = Control.FOCUS_NONE
	set_process(false)
	hide()


static func can_present(spec: Dictionary) -> bool:
	if spec.is_empty() or spec.get("art") == null or str(spec.get("id", "")).is_empty():
		return false
	if float(spec.get("source_unit", 0.0)) <= 0.0 or float(spec.get("target_unit", 0.0)) <= 0.0:
		return false
	if spec.get("target_outline", PackedVector2Array()).size() < 3:
		return false
	var turns := int(spec.get("turns", 0))
	if turns > 1:
		var badge: Vector2 = spec.get("badge_center", Vector2.INF)
		if not badge.is_finite() or not spec.get("badge_bounds", Rect2()).encloses(Rect2(badge - Vector2.ONE * 9.5, Vector2.ONE * 19)):
			return false
	return turns == 0 or (turns >= 1 and turns <= 3 and spec.get("knob_rect", Rect2()).has_area())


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
	set_process(false)
	hide()
	elapsed = 0.0
	_action = {}
	_projection = Callable()
	_spec = {}
	queue_redraw()


func seek(seconds: float) -> void:
	if _action.is_empty():
		return
	set_process(false)
	elapsed = maxf(0.0, seconds)
	visible = reduced or elapsed < duration()
	queue_redraw()


func current_spec() -> Dictionary:
	return _projection.call(_action.duplicate(true)) if not _action.is_empty() and _projection.is_valid() else {}


func _drag_start() -> float:
	var turns := int(_action.get("turns", 0))
	return ROTATION_START + ROTATION_STEP * turns + ROTATION_PAUSE if turns > 0 else 0.0


func duration() -> float:
	return _drag_start() + DRAG_DURATION


func _process(delta: float) -> void:
	elapsed += delta
	if elapsed >= duration():
		set_process(false)
		hide()
		finished.emit()
	queue_redraw()


func _draw() -> void:
	if _action.is_empty() or not visible:
		return
	_spec = current_spec()
	if _spec.is_empty():
		return
	var turns := int(_spec.get("turns", 0))
	var fade := 1.0 if reduced else 1.0 - smoothstep(duration() - 0.4, duration(), elapsed)
	if turns > 0:
		_paint_knob(_spec, fade)
	if reduced or elapsed >= _drag_start():
		_paint_drag(_spec, fade)
	else:
		_paint_rotation(_spec, fade)


func _paint_knob(spec: Dictionary, fade: float) -> void:
	var control: Rect2 = spec.knob_rect
	var at := control.get_center()
	var press := 0.0 if reduced else sin(PI * clampf(elapsed / ROTATION_START, 0.0, 1.0))
	if reduced or elapsed < ROTATION_START + int(spec.get("turns", 0)) * ROTATION_STEP:
		draw_arc(at, minf(control.size.x, control.size.y) * 0.5 + 2.0 + press * 2.0,
			0, TAU, 48, Color("#e4bc76", 0.85 * fade), 1.5, true)
	if int(spec.get("turns", 0)) > 1:
		var badge: Vector2 = spec.badge_center
		draw_circle(badge, 9.5, Color("#ead2a3", fade), true, -1, true)
		draw_arc(badge, 9.5, 0, TAU, 32, Color("#9a7245", fade), 1.0, true)
		GesturePaint._draw_centered_copy(self, "×%d" % int(spec.turns), badge, 12, Color("#503923", fade))


func _paint_rotation(spec: Dictionary, fade: float) -> void:
	var turns := int(spec.get("turns", 0))
	var progress := float(turns) if reduced else float(turns) * clampf((elapsed - ROTATION_START) / (ROTATION_STEP * turns), 0.0, 1.0)
	var angle := (float(spec.get("start_turn", 0)) + progress) * PI * 0.5
	_ghost(spec, spec.source_center, float(spec.source_unit), angle, 0.4 * fade)
	var hand_at: Vector2 = spec.knob_rect.get_center() if elapsed <= ROTATION_START + turns * ROTATION_STEP else _drag_contact(spec, spec.source_center, float(spec.source_unit))
	_draw_hand(hand_at, fade, 0.0, deg_to_rad(-22))


func _paint_drag(spec: Dictionary, fade: float) -> void:
	var time := maxf(0.0, elapsed - _drag_start())
	var t := 1.0 if reduced else smoothstep(0.32, 1.12, time)
	var at: Vector2 = spec.source_center.lerp(spec.target_center, t)
	var unit := lerpf(float(spec.source_unit), float(spec.target_unit), t)
	ChartArt.dash(self, spec.target_outline, Color("#f3d69a", 0.88 * fade), true)
	_ghost(spec, at, unit, 0.0, 0.4 * fade)
	_draw_hand(_drag_contact(spec, at, unit), fade, 0.0)


func _drag_contact(spec: Dictionary, at: Vector2, unit: float) -> Vector2:
	# Contact the lower-right body quadrant; the palm continues away from the badge.
	return at + Vector2(unit * 0.18, unit * 0.12)


func _ghost(spec: Dictionary, at: Vector2, unit: float, angle: float, alpha: float) -> void:
	if alpha <= 0.0:
		return
	spec.art.piece(self, str(spec.id), at, unit, angle, alpha, Color(0.30, 0.18, 0.09, 0.82), 0.9)


func _draw_hand(tip: Vector2, alpha: float, press: float, angle := 0.0) -> void:
	var local := PackedVector2Array([
		Vector2(0, 0), Vector2(2, -1.2), Vector2(4, 0), Vector2(9, 12),
		Vector2(10, 9.5), Vector2(12, 9), Vector2(15, 13), Vector2(16, 11),
		Vector2(18, 11), Vector2(21, 15), Vector2(22, 13), Vector2(24, 14),
		Vector2(27, 19), Vector2(28, 24), Vector2(25, 30), Vector2(21, 34),
		Vector2(13, 29), Vector2(7, 25), Vector2(2, 22), Vector2(-3, 18),
		Vector2(-3, 16), Vector2(-1, 15), Vector2(6, 18), Vector2(-1, 3)])
	var points := PackedVector2Array()
	var shadow := PackedVector2Array()
	for point in local:
		points.append(tip + point.rotated(angle) * (1.0 - 0.055 * press))
		shadow.append(tip + point.rotated(angle) + Vector2(0.6, 1.5))
	draw_colored_polygon(shadow, Color("#4e3524", 0.15 * alpha))
	draw_colored_polygon(points, Color("#edc79b", alpha))
	points.append(points[0])
	draw_polyline(points, Color("#886344", alpha), 1.2, true)
	draw_line(tip + Vector2(20.5, 33).rotated(angle), tip + Vector2(25, 28.5).rotated(angle), Color("#486b5c", alpha), 3.5, true)
	draw_line(tip + Vector2(2, 2).rotated(angle), tip + Vector2(3, 5).rotated(angle), Color("#fff0d2", 0.7 * alpha), 1.1, true)
