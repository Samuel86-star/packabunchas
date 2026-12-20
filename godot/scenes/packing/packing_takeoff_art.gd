extends Control

const HULL_SOURCE := Vector2(1337.0, 1176.0)
var SHELL := load("res://assets/packing-play/hangar-hull.png") as Texture2D
var STEAM := load("res://assets/packing-play/steam_puff.png") as Texture2D
var SKY: Texture2D
var SHIP_SINGLE := load("res://assets/packing-play/ship_distant_single.png") as Texture2D
var SHIP_WIDE := load("res://assets/packing-play/ship_distant_wide.png") as Texture2D
const DOOR_PLATE := preload("res://scenes/packing/packing_board_art.gd").DOOR_PLATE
const DOOR_PAINT := Rect2(558, 128, 82, 51)
const INK := Color("#2d2621")
const COPPER := Color("#b78956")
const CLOSE_AT := 0.4
const SEAL_AT := 0.7
const IGNITE_AT := 0.75
const LIFT_AT := 1.15
const EXIT_AT := 1.85

var light: Texture2D
var _unit := 1.0
var _door_pose := Vector3.ZERO
var _enamel := GradientTexture2D.new()
@onready var _leaves: Node2D = $Leaves


func _ready() -> void:
	_leaves.draw.connect(_draw_sliding_doors)
	var colors := Gradient.new()
	colors.offsets = PackedFloat32Array([0.0, 0.24, 0.7, 1.0])
	colors.colors = PackedColorArray([Color("#6d7c6a"), Color("#526e63"), Color("#345653"), Color("#284447")])
	_enamel.gradient = colors
	_enamel.fill_from = Vector2(0.2, 0.0)
	_enamel.fill_to = Vector2(0.8, 1.0)


func show_sliding_doors(aperture: Rect2, pose: Vector3, unit: float) -> void:
	position = aperture.position
	size = aperture.size
	_door_pose = pose
	_unit = unit
	_leaves.queue_redraw()


func _draw_sliding_doors() -> void:
	paint_doors(_leaves, Rect2(Vector2.ZERO, size), _door_pose, _unit)


static func engine_power(elapsed: float) -> float:
	var warmup := 0.46 * smoothstep(IGNITE_AT, 0.86, elapsed)
	return lerpf(warmup, 1.0, smoothstep(LIFT_AT, 1.20, elapsed))


static func lift_distance(elapsed: float, distance: float) -> float:
	var travel := clampf(inverse_lerp(LIFT_AT, EXIT_AT, elapsed), 0.0, 1.0)
	return distance * travel * travel


static func cheer_pose(elapsed: float) -> Vector2:
	var stretch := 0.07 * smoothstep(0.0, 0.075, elapsed) * (1.0 - smoothstep(0.075, 0.14, elapsed))
	var settle := 0.02 * smoothstep(0.12, 0.17, elapsed) * (1.0 - smoothstep(0.17, 0.22, elapsed))
	return Vector2(1.0 + stretch - settle, -2.5 * sin(PI * clampf(elapsed / 0.16, 0.0, 1.0)))


static func ship_pose(elapsed: float, lift: float, pivot: Vector2, unit: float) -> Transform2D:
	var rumble := smoothstep(IGNITE_AT, 0.82, elapsed) * (1.0 - smoothstep(LIFT_AT, 1.21, elapsed))
	var compression := 3.7 * smoothstep(1.0, LIFT_AT, elapsed) * (1.0 - smoothstep(LIFT_AT, 1.22, elapsed))
	var stretch := 0.035 * smoothstep(LIFT_AT, 1.55, elapsed)
	var displacement := Vector2(1.7 * sin(elapsed * 97.0) * rumble,
		compression + 1.5 * sin(elapsed * 83.0 + 1.4) * rumble) * unit
	displacement.y -= lift + stretch * pivot.y
	return Transform2D(Vector2.RIGHT, Vector2(0, 1.0 + stretch), displacement)


func paint_cheer(canvas: CanvasItem, grid: Rect2, elapsed: float, unit: float) -> void:
	if elapsed <= 0.0 or elapsed >= CLOSE_AT:
		return
	var rim := grid.grow(1.4 * unit)
	var remaining := minf(elapsed / 0.15, 1.0) * 2.0 * (rim.size.x + rim.size.y)
	var corners := PackedVector2Array([rim.position, Vector2(rim.end.x, rim.position.y),
		rim.end, Vector2(rim.position.x, rim.end.y), rim.position])
	var alpha := (1.0 - smoothstep(0.24, CLOSE_AT, elapsed)) * 0.84
	for i in 4:
		var start := corners[i]
		var end := corners[i + 1]
		var edge := start.distance_to(end)
		canvas.draw_line(start, start.lerp(end, minf(remaining / edge, 1.0)),
			Color("#ffd180", alpha), 1.7 * unit, true)
		remaining -= edge
		if remaining <= 0.0:
			break
	for i in 3:
		var age := clampf((elapsed - 0.035 - 0.026 * i) / 0.31, 0.0, 1.0)
		var at := Vector2(grid.get_center().x + (i - 1) * grid.size.x * 0.22, grid.position.y + 11 * unit)
		at += Vector2((i - 1) * 8, -21.0) * age * unit
		var sparkle := smoothstep(0.0, 0.24, age) * (1.0 - smoothstep(0.56, 1.0, age))
		if sparkle > 0.0:
			_star(canvas, at, (2.5 + i * 0.65) * unit, Color("#f4cc83", sparkle))


func paint_vapor(canvas: CanvasItem, pavement: Vector2, motor_center: Vector2, gap: float,
		elapsed: float, unit: float) -> void:
	for side in [-1.0, 1.0]:
		for i in 4:
			var age := (elapsed - IGNITE_AT - 0.037 * i) / (0.56 + 0.065 * i)
			if age <= 0.0 or age >= 1.0:
				continue
			var spread := (13.0 + 18.0 * i) * smoothstep(0.0, 0.22, age) + age * (37.0 + 7.0 * i)
			var at := pavement + Vector2(side * (spread * unit + gap * 0.47), (6.5 - 13.0 * age - 3.4 * i) * unit)
			var extent := Vector2(44.0 + 8.0 * i, 15.5 + 3.7 * i) * (0.62 + 0.66 * age) * unit
			var alpha := smoothstep(0.0, 0.23, age) * (1.0 - smoothstep(0.5, 1.0, age))
			canvas.draw_texture_rect(STEAM, Rect2(at - extent * 0.5, extent), false,
				Color("#ffe3b9", alpha * (0.83 if i % 2 == 0 else 0.61)))
		if elapsed < LIFT_AT:
			continue
		for i in 8:
			var birth := LIFT_AT + i * 0.055
			var age := (elapsed - birth) / 0.54
			if age <= 0.0 or age >= 1.0:
				continue
			var old_lift := lift_distance(birth, motor_center.y + 150.0 * unit)
			var at := motor_center + Vector2(side * (gap + age * (7 + 3 * sin(i * 4.0)) * unit),
				(43 + age * 8 + sin(i * 2.3) * 4) * unit - old_lift)
			var alpha := smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.28, 1.0, age))
			var extent := Vector2(11 + age * 20, 18 + age * 11) * unit
			canvas.draw_texture_rect(STEAM, Rect2(at - extent * 0.5, extent), false,
				Color("#f5dbc1", alpha * 0.43))


func prepare_grand() -> void:
	if SKY == null:
		SKY = load("res://assets/packing-play/sky_breakout.png") as Texture2D


func paint_sky(canvas: CanvasItem, viewport: Vector2) -> void:
	prepare_grand()
	var scale_to_cover := maxf(viewport.x / SKY.get_width(), viewport.y / SKY.get_height())
	var extent := SKY.get_size() * scale_to_cover
	canvas.draw_texture_rect(SKY, Rect2((viewport - extent) * 0.5, extent), false)


func paint_breakout(canvas: CanvasItem, viewport: Vector2, elapsed: float, wide: bool, unit: float) -> void:
	var reveal := smoothstep(2.0, 2.12, elapsed)
	if reveal <= 0.0:
		return
	var ship: Texture2D = SHIP_WIDE if wide else SHIP_SINGLE
	var travel := clampf(inverse_lerp(2.0, 2.60, elapsed), 0.0, 1.0)
	var point := _flight_point(viewport, travel)
	var departure := 1.0 - smoothstep(2.49, 2.60, elapsed)
	for i in 11:
		var old := maxf(0.0, travel - (i + 1) * 0.032)
		var dust := _flight_point(viewport, old) + Vector2(-4.5 + 6.5 * sin(i * 2.4), 13 + 2.2 * i) * unit * (1.0 - old)
		var opacity := reveal * (1.0 - i / 12.0) * (1.0 - smoothstep(2.60, 2.73, elapsed))
		canvas.draw_circle(dust, (1.54 - i * 0.075) * unit, Color("#f4c888", opacity * 0.74), true, -1, true)
	var width := viewport.x * lerpf(0.24 if wide else 0.22, 0.061, travel)
	var extent := Vector2(width, width * ship.get_height() / ship.get_width())
	if departure > 0.0:
		canvas.draw_set_transform(point, -0.15 - travel * 0.25)
		canvas.draw_texture_rect(ship, Rect2(-extent * 0.5, extent), false, Color(1, 1, 1, reveal * departure))
		canvas.draw_set_transform(Vector2.ZERO)
	var sparkle := smoothstep(2.50, 2.64, elapsed) * (1.0 - 0.36 * smoothstep(2.67, 2.75, elapsed))
	if sparkle > 0.0:
		var at := _flight_point(viewport, 1.0)
		var halo := Vector2.ONE * 24.0 * unit
		canvas.draw_texture_rect(light, Rect2(at - halo * 0.5, halo), false, Color("#f3c578", 0.26 * sparkle))
		_star(canvas, at, 7.8 * unit * sparkle, Color("#fff0c1", sparkle))


static func _flight_point(viewport: Vector2, t: float) -> Vector2:
	return viewport * Vector2(0.42 + 0.34 * t * t, 0.76 - 0.46 * (1.0 - pow(1.0 - t, 1.9)))


static func _star(canvas: CanvasItem, at: Vector2, radius: float, tint: Color) -> void:
	if radius < 0.1:
		return
	var points := PackedVector2Array()
	for i in 8:
		var reach := radius if i % 2 == 0 else radius * 0.24
		points.append(at + Vector2(cos(i * TAU / 8) * 0.72, sin(i * TAU / 8)) * reach)
	canvas.draw_colored_polygon(points, tint)


func paint_exhaust(canvas: CanvasItem, center: Vector2, gap: float, elapsed: float, unit: float) -> void:
	var reveal := smoothstep(0.71, 0.83, elapsed)
	if reveal <= 0.0:
		return
	var power := engine_power(elapsed)
	for side in [-1.0, 1.0]:
		var socket := center + Vector2(side * gap, -6.0 * unit * (1.0 - reveal))
		var ring := Rect2(socket - Vector2(10, 4) * unit, Vector2(20, 8.5) * unit)
		_panel(canvas, ring, Color("#51433b"), Color("#926640"), 4, unit)
		var inner := ring.grow_individual(-2.8 * unit, -unit, -2.8 * unit, -3.8 * unit)
		_panel(canvas, inner, Color("#271f1f").lerp(Color("#ffcb83"), power), Color("#987559"), 3, unit)
		if power <= 0.0:
			continue
		var flicker := 0.96 + 0.04 * sin(elapsed * 45.0 + side)
		var length := lerpf(30.0, 111.0, smoothstep(LIFT_AT, 1.23, elapsed)) * unit * pow(power, 0.62) * flicker
		var flame := socket + Vector2(0, 1.3) * unit
		var halo := Vector2(35, 39) * unit
		canvas.draw_texture_rect(light, Rect2(flame + Vector2(-0.5, 0.13) * halo, halo),
			false, Color("#ff974b", 0.58 * power))
		_plume(canvas, flame, 13.8 * unit, length, Color("#e98638", 0.68 * power), 1.0)
		_plume(canvas, flame, 9.0 * unit, length * 0.82, Color("#ffc472", 0.90 * power), 1.3)
		_plume(canvas, flame, 5.5 * unit, length * 0.52, Color("#fff1bf", 0.95 * power), 1.5)
		_paint_exhaust_sparks(canvas, flame, length, elapsed, side, power, unit)


func _paint_exhaust_sparks(canvas: CanvasItem, mouth: Vector2, length: float, elapsed: float,
		side: float, power: float, unit: float) -> void:
	for i in 8:
		var age := fposmod((elapsed - IGNITE_AT) * (2.9 + 0.14 * i) + 0.127 * i + side * 0.18, 1.0)
		var spread := sin(i * 2.39 + side) * lerpf(3.0, 17.0, age)
		var at := mouth + Vector2(spread * unit, length * (0.24 + age * (0.61 + 0.08 * (i % 3))))
		var alpha := power * smoothstep(0.05, 0.32, age) * (1.0 - smoothstep(0.53, 0.99, age))
		var softness := lerpf(7.0, 3.2, age) * unit
		var extent := Vector2.ONE * softness
		canvas.draw_texture_rect(light, Rect2(at - extent * 0.5, extent), false, Color("#ee974c", 0.48 * alpha))
		canvas.draw_circle(at, lerpf(1.05, 0.45, age) * unit, Color("#ffd29b", 0.70 * alpha), true, -1, true)


func _plume(canvas: CanvasItem, mouth: Vector2, half_width: float, length: float, hue: Color, taper: float) -> void:
	var points := PackedVector2Array()
	var colors := PackedColorArray()
	for side in [-1, 1]:
		for i in 11:
			var t := (i if side < 0 else 10 - i) / 10.0
			var width := half_width * (0.68 + 0.40 * sin(PI * t)) * pow(1.0 - t, taper)
			points.append(mouth + Vector2(side * maxf(0.3, width), length * t))
			colors.append(Color(hue, hue.a * pow(1.0 - t, 0.85)))
	canvas.draw_polygon(points, colors)


# Shared pose channels: closure, lamp brightness and latch extension.
static func takeoff_doors(elapsed: float) -> Vector3:
	var closed := ease(clampf(inverse_lerp(CLOSE_AT, SEAL_AT, elapsed), 0.0, 1.0), -3.0)
	return Vector3(closed, smoothstep(0.64, 0.78, elapsed), smoothstep(0.64, SEAL_AT, elapsed))


func paint_doors(canvas: CanvasItem, aperture: Rect2, pose: Vector3, unit: float) -> void:
	var half_width := aperture.size.x * 0.5
	var offset := (1.0 - pose.x) * half_width
	var leaf_size := Vector2(half_width, aperture.size.y)
	var lamp := pose.y
	_paint_leaf(canvas, Rect2(aperture.position - Vector2(offset, 0), leaf_size), true, lamp, unit)
	_paint_leaf(canvas, Rect2(aperture.position + Vector2(half_width + offset, 0), leaf_size), false, lamp, unit)
	var latch := pose.z
	if latch > 0.0:
		var joint := aperture.position + Vector2(half_width, aperture.size.y * 0.64)
		var bar := Rect2(joint - Vector2(12.5 * latch, 3.5) * unit, Vector2(25.0 * latch, 7) * unit)
		_panel(canvas, bar, Color("#ab7648"), Color("#533322"), 2, unit)
		canvas.draw_line(bar.position + Vector2(1.5, 1.5) * unit,
			Vector2(bar.end.x - 1.5 * unit, bar.position.y + 1.5 * unit), Color("#e4b97b"), unit, true)


func _paint_leaf(canvas: CanvasItem, leaf: Rect2, left: bool, lamp: float, unit: float) -> void:
	var texel_scale := SHELL.get_size() / HULL_SOURCE
	canvas.draw_texture_rect_region(SHELL, leaf, Rect2(DOOR_PLATE.position * texel_scale, DOOR_PLATE.size * texel_scale), Color("#e4cda8"))
	var frame := leaf.grow(-3.0 * unit)
	_panel(canvas, frame, Color("#41605a"), COPPER, 6, unit)
	var plate := frame.grow(-3.5 * unit)
	canvas.draw_texture_rect(_enamel, plate, false)
	canvas.draw_texture_rect_region(SHELL, plate, Rect2(DOOR_PAINT.position * texel_scale, DOOR_PAINT.size * texel_scale), Color(0.87, 0.84, 0.72, 0.21))
	canvas.draw_line(frame.position + Vector2(5, 2) * unit,
		Vector2(frame.end.x - 5 * unit, frame.position.y + 2 * unit), Color("#d5b58b"), unit, true)
	var bevel := frame.grow(-6.0 * unit)
	var corners := PackedVector2Array([bevel.position + Vector2(6, 0) * unit,
		Vector2(bevel.end.x - 6 * unit, bevel.position.y), Vector2(bevel.end.x, bevel.position.y + 6 * unit),
		bevel.end - Vector2(0, 7) * unit, bevel.end - Vector2(8, 0) * unit,
		Vector2(bevel.position.x + 6 * unit, bevel.end.y), Vector2(bevel.position.x, bevel.end.y - 7 * unit),
		bevel.position + Vector2(0, 6) * unit, bevel.position + Vector2(6, 0) * unit])
	canvas.draw_polyline(corners, Color("#2a443d80"), unit, true)
	for x in [leaf.position.x + 7 * unit, leaf.end.x - 7 * unit]:
		for y in [leaf.position.y + 8 * unit, leaf.end.y - 8 * unit]:
			canvas.draw_circle(Vector2(x, y), 1.75 * unit, INK, true, -1, true)
			canvas.draw_circle(Vector2(x, y) - Vector2.ONE * 0.35 * unit, unit, Color("#ddbb82"), true, -1, true)
	for band: float in [0.226, 0.78]:
		var y := plate.position.y + plate.size.y * band
		canvas.draw_line(Vector2(plate.position.x + 7 * unit, y), Vector2(plate.end.x - 7 * unit, y),
			Color("#29443eaa"), 1.2 * unit, true)
		canvas.draw_line(Vector2(plate.position.x + 8 * unit, y + 1.1 * unit), Vector2(plate.end.x - 8 * unit, y + 1.1 * unit),
			Color("#aab19b65"), unit, true)
	var glass_center := Vector2(leaf.get_center().x, leaf.position.y + leaf.size.y * 0.39)
	var glass := Rect2(glass_center - Vector2(20, 11) * unit, Vector2(40, 22) * unit)
	_panel(canvas, glass, Color("#7f542f"), Color("#493422"), 5, unit)
	_panel(canvas, glass.grow(-2.3 * unit), Color("#1d3438").lerp(Color("#b97a44"), lamp), Color("#d2a268"), 3, unit)
	var glass_face := glass.grow(-4.5 * unit)
	_panel(canvas, glass_face, Color("#354b47").lerp(Color("#f1be72"), lamp), Color("#b08450"), 3, unit)
	canvas.draw_line(glass_face.position + Vector2(3.7, 3.1) * unit,
		Vector2(glass_face.end.x - 4.5 * unit, glass_face.position.y + 3.1 * unit),
		Color("#ffe0a6", 0.18 + lamp * 0.42), unit, true)
	for bar: float in [-1.0, 1.0]:
		var x := glass_center.x + bar * 5.4 * unit
		canvas.draw_line(Vector2(x, glass_face.position.y), Vector2(x, glass_face.end.y), Color("#68503a"), 1.2 * unit, true)
	if lamp > 0.01:
		var glow := Vector2(62, 34) * unit
		canvas.draw_texture_rect(light, Rect2(glass_center - glow * 0.5, glow), false, Color("#ffbe72", 0.30 * lamp))
	var seam_x := leaf.end.x - 0.8 * unit if left else leaf.position.x + 0.8 * unit
	var seam_top := leaf.position.y + 2.5 * unit
	var seam_end := leaf.end.y - 2.5 * unit
	canvas.draw_line(Vector2(seam_x, seam_top), Vector2(seam_x, seam_end), Color("#374139bb"), 1.10 * unit, true)
	var lip_x := seam_x + (-0.9 if left else 0.9) * unit
	canvas.draw_line(Vector2(lip_x, seam_top), Vector2(lip_x, seam_end), Color("#d6b99489"), 0.75 * unit, true)


func _panel(canvas: CanvasItem, box: Rect2, fill: Color, edge: Color, radius: float, unit: float) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = edge
	style.set_border_width_all(maxi(1, roundi(unit)))
	style.set_corner_radius_all(roundi(radius * unit))
	canvas.draw_style_box(style, box)
