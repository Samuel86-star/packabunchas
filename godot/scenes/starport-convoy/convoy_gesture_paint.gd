extends Control

## One-shot, read-only convoy gesture ink. The board owns every real edit.
signal finished

const DRAW_DURATION := 2.2
const ERASE_DURATION := 1.65
const SINGLE_ERASE_DURATION := 1.35
var elapsed := 0.0
var reduced := false
var _spec: Dictionary = {}


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	focus_mode = Control.FOCUS_NONE
	set_process(false)
	hide()


static func can_present(spec: Dictionary) -> bool:
	if spec.get("kind", "") not in ["draw", "erase"] or spec.get("art") == null or float(spec.get("cell", 0.0)) <= 0.0:
		return false
	var cells: Array = spec.get("cells", [])
	var centers: Array = spec.get("centers", [])
	var masks: Array = spec.get("masks", [])
	if cells.size() < 1 or cells.size() > (2 if spec.kind == "erase" else 3) or centers.size() != cells.size() or masks.size() != cells.size():
		return false
	var grid: Rect2 = spec.get("grid", Rect2())
	for center in centers:
		if not center is Vector2 or not grid.has_point(center):
			return false
	return true


func start(spec: Dictionary, reduced_motion := false) -> bool:
	stop()
	if not can_present(spec):
		return false
	_spec = spec.duplicate(true)
	reduced = reduced_motion
	elapsed = 1.45 if reduced and _spec.kind == "draw" else 0.0
	show()
	set_process(not reduced)
	queue_redraw()
	return true


func stop() -> void:
	set_process(false)
	hide()
	elapsed = 0.0
	_spec = {}
	queue_redraw()


func duration() -> float:
	if _spec.get("kind", "") == "erase":
		return SINGLE_ERASE_DURATION if _spec.get("cells", []).size() == 1 else ERASE_DURATION
	return DRAW_DURATION


func seek(seconds: float) -> void:
	if _spec.is_empty():
		return
	set_process(false)
	elapsed = maxf(0.0, seconds)
	visible = reduced or elapsed < duration()
	queue_redraw()


func _process(delta: float) -> void:
	elapsed += delta
	if elapsed >= duration():
		set_process(false)
		hide()
		finished.emit()
	queue_redraw()


func _progress() -> float:
	if reduced:
		return 1.0
	if _spec.get("kind", "") == "erase":
		return clampf((elapsed - (0.0 if _spec.get("selected", false) else 0.35)) / 0.80, 0.0, 1.0)
	return smoothstep(0.32, 1.37, elapsed)


func _hand_tip() -> Vector2:
	var centers: Array = _spec.get("centers", [])
	if centers.is_empty():
		return Vector2.ZERO
	if _spec.get("kind", "") == "erase" and not _spec.get("selected", false) and elapsed < 0.35 and not reduced:
		return centers[0]
	var progress := _progress()
	if centers.size() == 1:
		return centers[0]
	var scaled := progress * float(centers.size() - 1)
	var index := mini(centers.size() - 2, floori(scaled))
	return (centers[index] as Vector2).lerp(centers[index + 1], scaled - index)


func snapshot() -> Dictionary:
	return {"kind": _spec.get("kind", ""), "hand_tip": _hand_tip(), "progress": _progress(),
		"selection_alpha": _selection_alpha(), "reduced": reduced, "elapsed": elapsed}


func _selection_alpha() -> float:
	if _spec.get("kind", "") != "erase":
		return 0.0
	if reduced or _spec.get("selected", false):
		return 1.0
	return 1.0 if elapsed <= 0.35 else 0.45


func _draw() -> void:
	if _spec.is_empty() or not visible:
		return
	var fade := 1.0 if reduced else 1.0 - smoothstep(duration() - 0.30, duration(), elapsed)
	if _spec.kind == "draw":
		_draw_track_hint(fade)
	else:
		_draw_erase_hint(fade)
	_draw_hand(_hand_tip(), float(_spec.cell) / 44.0, fade)


func _draw_track_hint(fade: float) -> void:
	var centers: Array = _spec.centers
	var cell := float(_spec.cell)
	var progress := _progress()
	_dashed_endpoint(centers.front(), cell, fade)
	_dashed_endpoint(centers.back(), cell, fade)
	for index in centers.size():
		var visibility := 1.0 if reduced else clampf(progress * centers.size() - index, 0.0, 1.0)
		if visibility > 0.0:
			_spec.art._rails_mask(self, centers[index], int(_spec.masks[index]), cell, false, false, 0.12, 0.40 * fade * visibility)
	if not reduced:
		var pulse := 0.5 + 0.5 * sin(elapsed * TAU * 2.0)
		var at: Vector2 = centers.front() if elapsed < 0.32 else centers.back()
		var strength := (1.0 - elapsed / 0.32) if elapsed < 0.32 else clampf((elapsed - 1.37) / 0.20, 0.0, 1.0)
		if strength > 0.0:
			draw_arc(at, cell * (0.30 + 0.035 * pulse), 0, TAU, 36, Color("#f2cf7e", fade * strength * 0.80), 1.6, true)


func _draw_erase_hint(fade: float) -> void:
	var centers: Array = _spec.centers
	var cell := float(_spec.cell)
	var progress := _progress()
	for index in centers.size():
		var at: Vector2 = centers[index]
		var ring_alpha := _selection_alpha() if index == 0 else progress
		draw_arc(at, cell * 0.40, 0, TAU, 40, Color("#f0c77e", fade * ring_alpha), 2.0, true)
		_spec.art._rails_mask(self, at, int(_spec.masks[index]), cell, false, false, 0.0, 0.34 * fade * (1.0 - progress))
		var local := clampf(progress * centers.size() - index, 0.0, 1.0)
		if local > 0.0:
			var slash := Vector2.ONE * cell * 0.20
			draw_line(at - slash, at + slash, Color("#9a5037", fade * local), 2.2, true)
			draw_line(at - slash * Vector2(1, -1), at + slash * Vector2(1, -1), Color("#f5e0b7", fade * local), 1.2, true)


func _dashed_endpoint(at: Vector2, cell: float, alpha: float) -> void:
	var box := Rect2(at - Vector2.ONE * cell * 0.39, Vector2.ONE * cell * 0.78)
	var corners := [box.position, Vector2(box.end.x, box.position.y), box.end, Vector2(box.position.x, box.end.y)]
	for index in 4:
		draw_dashed_line(corners[index], corners[(index + 1) % 4], Color("#f5e0b7", 0.75 * alpha), 1.2, 4.0, true)


func _draw_hand(tip: Vector2, unit: float, alpha: float) -> void:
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
		points.append(tip + point * unit)
		shadow.append(tip + (point + Vector2(0.6, 1.5)) * unit)
	draw_colored_polygon(shadow, Color("#4e3524", 0.15 * alpha))
	draw_colored_polygon(points, Color("#edc79b", alpha))
	points.append(points[0])
	draw_polyline(points, Color("#886344", alpha), 1.2 * unit, true)
	draw_line(tip + Vector2(20.5, 33) * unit, tip + Vector2(25, 28.5) * unit, Color("#486b5c", alpha), 3.5 * unit, true)
	draw_line(tip + Vector2(2, 2) * unit, tip + Vector2(3, 5) * unit, Color("#fff0d2", 0.7 * alpha), 1.1 * unit, true)
