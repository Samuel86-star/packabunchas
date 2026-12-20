extends RefCounted
## C01 only. This clock belongs to the open board, never to the attempt ledger.
const GestureMark := preload("res://shared/gesture_paint.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const NOTE := "沿格子划出轨道，让 ① 先到、② 后到。"
const TRACK_WAIT := 0.35
const LAUNCH_WAIT := 0.4
const HAND_WAIT := 4.5
const FADE := 0.22
const CARS := [Vector2i(1, 0), Vector2i(4, 0)]

var track_alpha := 0.0
var launch_alpha := 0.0
var launch_hand := false
var car_left := 0.0
var car := Vector2i(-1, -1)
var launched := false
var _laid := false
var _ready_to_run := false
var _elapsed := 0.0
var _track_time := 0.0
var _track_fade := 0.0
var _resizing := false
var moving := false


func retired_steps() -> Dictionary:
	return {"laid": _laid, "launched": launched}


func restore_steps(steps: Dictionary) -> void:
	_laid = steps.laid
	launched = steps.launched
	_ready_to_run = false
	_elapsed = 0.0
	_track_time = 0.0
	_track_fade = 0.0


func check_route(attempt: RefCounted, laid: bool) -> void:
	_laid = _laid or laid
	clear_car()
	if launched:
		return
	var success: bool = Model.simulate(attempt.level, attempt.tracks).status == "success"
	if success != _ready_to_run:
		_elapsed = 0.0
		_ready_to_run = success


func resize() -> void:
	_resizing = true


func clear_car() -> void:
	car_left = 0.0
	car = Vector2i(-1, -1)


func press(cell: Vector2i) -> void:
	# Test at press time, before hiding the paper for the new stroke.
	var armed := car_left > 0 and cell == car
	car_left = 0.0
	if not armed:
		clear_car()


func explain(cell: Vector2i) -> void:
	car = cell
	car_left = 1.8


func sync(b: Control, delta := 0.0) -> void:
	var previous_alpha := track_alpha
	track_alpha = 0.0
	launch_alpha = 0.0
	launch_hand = false
	moving = false
	if b._touch_blocked or b._gesture_paint.visible or b._hint_note_visible():
		# Neither a canceled gesture nor a dismissed lantern may restore a stale fade.
		_track_fade = 0.0
		clear_car()
		return
	# The button owns the gap between dismissing the car paper and requesting the hint.
	if (not b._interactive() or b._returned or b.phase != "edit" or b.intro_active or b._intro_pending
			or b.target("Hint").is_pressed() or b.layout.is_empty() or b._fit_key.is_empty()):
		clear_car()
		return
	if _resizing:
		clear_car()
		if delta <= 0:
			moving = true
			return
		_resizing = false
	if car_left > 0:
		var spent := minf(delta, car_left)
		car_left -= spent
		delta -= spent
		if car_left > 0:
			moving = true
			return
	if b._pointer != b.NO_POINTER:
		# Freeze the pose. Reverse only the fade, keeping both directions on
		# the same curve so a partial release cannot change alpha at zero delta.
		if not b.reduced:
			# A car bubble or a rejection may already have hidden the coach.
			_track_fade = maxf(0, _track_fade - delta / 0.15) if previous_alpha > 0 else 0.0
			track_alpha = smoothstep(0, 1, _track_fade)
		moving = track_alpha > 0
		return
	if b._editable_rail(b.selected_cell) or not b._feedback.is_empty():
		return
	if _ready_to_run and not launched:
		_elapsed += delta
		launch_alpha = _opacity(_elapsed - LAUNCH_WAIT, b.reduced)
		launch_hand = _elapsed >= HAND_WAIT
		moving = not b.reduced or not launch_hand
	elif not _laid and b.attempt.tracks == b.attempt.level.initial:
		_track_time += delta
		var visible_delta := clampf(_track_time - TRACK_WAIT, 0, delta)
		_track_fade = minf(1, _track_fade + visible_delta / FADE)
		track_alpha = float(_track_time >= TRACK_WAIT) if b.reduced else smoothstep(0, 1, _track_fade)
		moving = not b.reduced or track_alpha == 0


func _opacity(age: float, reduced: bool) -> float:
	return float(age >= 0) if reduced else smoothstep(0, FADE, age)


# One small sheet per layout. Only texture regions move or change opacity on
# subsequent frames. The board, paper and goal caches keep their own lifetimes.
const SHEET := Vector2(368, 240)
const NOTE_TILE := Rect2(0, 0, 360, 32)
const TRACK := Rect2(0, 34, 220, 40)
const CAR := Rect2(0, 76, 240, 44)
const LAUNCH := Rect2(0, 122, 172, 44)
const HAND := Rect2(178, 122, 38, 44)
const RING := Rect2(224, 126, 26, 26)
const DOT := Rect2(256, 126, 6, 6)
const RIM := Rect2(0, 170, 128, 62)
const LAMP := Rect2(138, 170, 108, 62)
var sheet: Texture2D
var _scale := 2.0
var track_box: Rect2
var launch_box: Rect2
var dims_note := false


func layout(b: Control, vp: SubViewport) -> void:
	var l: Dictionary = b.layout
	var grid: Rect2 = l.grid
	var key: Rect2 = l.actions[2]
	var band := Rect2(l.canvas.position, Vector2(l.canvas.size.x, grid.position.y - l.canvas.position.y))
	track_box = Rect2((band.get_center() + Vector2(l.cell * 0.5, 0) - TRACK.size / 2).round(), TRACK.size)
	var bottom := minf(l.tray.position.y, key.position.y - 2)
	launch_box = Rect2(roundf(minf(key.get_center().x - LAUNCH.size.x / 2, l.tray.end.x - LAUNCH.size.x)),
		bottom - LAUNCH.size.y, LAUNCH.size.x, LAUNCH.size.y)
	dims_note = launch_box.intersects(l.guide)
	_scale = maxf(2, b._cap_cache_physical_scale(b._canvas.get_global_transform_with_canvas().get_scale()).x)
	vp.size = Vector2i((SHEET * _scale).ceil())
	vp.canvas_transform = Transform2D.IDENTITY.scaled(Vector2.ONE * _scale)
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	sheet = vp.get_texture()


func _paper(c: Control, b: Control, tile: Rect2, copy: String, tail_x := -1.0) -> void:
	var box := tile.grow_individual(-3, -3, -3, -10 if tail_x >= 0 else -5)
	var paper := StyleBoxFlat.new()
	paper.set_corner_radius_all(7)
	paper.bg_color = Color("#f4e4c2")
	paper.border_color = Color("#9d7546")
	paper.set_border_width_all(1)
	paper.shadow_color = Color("#23170d", 0.26)
	paper.shadow_offset = Vector2(0, 1.8)
	paper.shadow_size = 2
	c.draw_style_box(paper, box)
	if tail_x >= 0:
		var at := Vector2(clampf(tail_x, box.position.x + 12, box.end.x - 12), box.end.y - 0.5)
		var pts := PackedVector2Array([at - Vector2(5, 0), at + Vector2(0, 6), at + Vector2(5, 0)])
		c.draw_colored_polygon(pts, paper.bg_color)
		c.draw_polyline(pts, paper.border_color, 1.2, true)
	c.draw_line(box.position + Vector2(9, 2.2), box.position + Vector2(34, 2.2), Color("#fff8e0", 0.58), 0.8, true)
	b.art.words(c, copy, box.get_center(), 14 if b.layout.compact else 15, Color("#463324"))


func bake(c: Control, b: Control) -> void:
	var l: Dictionary = b.layout
	_paper(c, b, TRACK, "按住断轨往左划，接进汇口")
	_paper(c, b, CAR, "小车自己开，划格子给它铺路")
	_paper(c, b, LAUNCH, "轨通了，点这里发车", l.actions[2].get_center().x - launch_box.position.x)
	GestureMark.draw_hand(c, HAND.position + Vector2(5, 4), 1, 1, 0)
	c.draw_arc(RING.get_center(), 10, 0, TAU, 36, Color("#ffe3a6"), 1.6, true)
	c.draw_circle(DOT.get_center(), 1.4, Color("#ffe3a6"), true, -1, true)
	var rim := StyleBoxFlat.new()
	rim.bg_color = Color("#ffe3a6", 0.07)
	rim.set_corner_radius_all(13)
	rim.border_color = Color("#ffe3a6")
	rim.set_border_width_all(2)
	c.draw_style_box(rim, Rect2(RIM.get_center() - l.actions[2].size / 2, l.actions[2].size))
	b.art._rich_line(c, NOTE, NOTE_TILE.get_center(), 13.5 if l.compact else 15, l.guide.size.x - 18, b.art.INK, 1, "c01-note")
	var offset: Vector2 = LAMP.get_center() - b.target("Hint")._core.get_center()
	var lamp: Vector2 = b._hint_lamp_center() + offset
	var label: Rect2 = b.art.hint_label_rect(b)
	label.position += offset
	b.art.lantern(c, lamp, Color.WHITE, l.compact)
	GestureMark.draw_toolbar_mark(c, "free", lamp, Rect2(), 1, 1, label)


func stamp(c: Control, tile: Rect2, center: Vector2, alpha := 1.0, scale := 1.0) -> void:
	if alpha <= 0:
		return
	var extent := tile.size * scale
	c.draw_texture_rect_region(sheet, Rect2(center - extent / 2, extent),
		Rect2(tile.position * _scale, tile.size * _scale), Color(1, 1, 1, alpha))


func _hand(c: Control, tip: Vector2, alpha: float, press: float, size: float) -> void:
	var scale := size * (1 - 0.055 * press)
	stamp(c, HAND, tip + (HAND.size / 2 - Vector2(5, 4)) * scale, alpha, scale)


func paint_board(c: Control, b: Control) -> void:
	if track_alpha <= 0:
		return
	var t := fposmod(_track_time - TRACK_WAIT, 2.0)
	var p := 1.0 if b.reduced else smoothstep(0.36, 1.3, t)
	var alpha := track_alpha if b.reduced else track_alpha * smoothstep(0, 0.12, t) * (1 - smoothstep(1.32, 1.62, t))
	var from: Vector2 = b.cell_center(Vector2i(4, 1))
	var to: Vector2 = b.cell_center(Vector2i(3, 1))
	var press := 0.0 if b.reduced else smoothstep(0, 0.25, t)
	var port: Vector2 = b.cell_center(Vector2i(2, 2)) + Vector2.UP * b.layout.cell * 0.292
	var breath := 0.6 if b.reduced else 0.5 - 0.25 * cos(TAU * t / 2)
	stamp(c, RING, port, breath * track_alpha, b.layout.cell / 44.0)
	for i in range(1, 8):
		if p >= i / 8.0:
			stamp(c, DOT, from.lerp(to, i / 8.0), alpha * 0.48)
	if not b.reduced:
		stamp(c, RING, from, alpha * (1 - smoothstep(0.28, 0.55, t)), 0.7 + 0.5 * press)
	_hand(c, from.lerp(to, p), alpha, press, b.layout.cell / 50.0)


func paint_hud(c: Control, b: Control) -> void:
	var l: Dictionary = b.layout
	if car_left > 0:
		var x := clampf(b.cell_center(car).x, l.canvas.position.x + CAR.size.x / 2 + 5, l.canvas.end.x - CAR.size.x / 2 - 5)
		stamp(c, CAR, Vector2(x, l.grid.position.y - CAR.size.y / 2 - 5), smoothstep(0, 0.35, car_left))
	elif track_alpha > 0:
		stamp(c, TRACK, track_box.get_center(), track_alpha)
	elif launch_alpha > 0:
		var key: Rect2 = l.actions[2]
		var breath := 0.65 if b.reduced else 0.55 + 0.22 * sin(TAU * (_elapsed - LAUNCH_WAIT) / 2.4)
		stamp(c, RIM, key.get_center(), launch_alpha * breath)
		var paper_alpha := smoothstep(0.35, 1, launch_alpha) if dims_note else launch_alpha
		stamp(c, LAUNCH, launch_box.get_center(), paper_alpha)
		if launch_hand:
			var t := fposmod(_elapsed - HAND_WAIT, 2.2)
			var press := 0.65 * smoothstep(0, 0.30, t) * (1 - smoothstep(0.90, 1.25, t))
			var alpha := 1.0 if b.reduced else smoothstep(0, 0.14, t) * (1 - smoothstep(1.08, 1.25, t))
			var tip := key.end - Vector2(18 if l.compact else 15, 9)
			if not b.reduced:
				tip.y -= 4.5 * (1 - press / 0.65)
				stamp(c, RING, tip, alpha * press, 0.68)
				stamp(c, RING, tip, alpha * press * 0.42)
			_hand(c, tip, alpha, 0 if b.reduced else press, 0.80)
