extends RefCounted
## Shared rounded rim geometry. Each board owns an instance and its own clock.
## Drawing does not request processing, redraw any parent, or depend on a station.

const FADE := 0.35
const PERIOD := 4.6
const STEPS := 48
const PATH_SAMPLES := 512

enum Profile { STANDARD, FEATHERED }
const FEATHER_STEPS := 120
const FEATHER_OFFSETS := [-3.1, -1.7, -0.82, 0.0, 0.82, 1.7, 3.1]
const FEATHER_ALPHA := [0.0, 0.31, 0.90, 1.0, 0.90, 0.31, 0.0]

var _profile: Profile
var _rect := Rect2()
var _radius := 0.0
var path := PackedVector2Array()
var normals := PackedVector2Array()
var vertices := PackedVector2Array()
var colors := PackedColorArray()
var _indices := PackedInt32Array()
var _perimeter := 0.0
var _feather_fade := -1.0


func _init(profile := Profile.STANDARD) -> void:
	_profile = profile


func rebuild(button: Rect2, corner_radius := INF) -> void:
	# The approved 96px source capsule has a 2–3 source-pixel brass rim.
	# At the 0.5 nine-patch cap scale its centerline is about 2 logical px inside.
	var inset := 2.1 if _profile == Profile.FEATHERED else 2.0
	var border := button.grow(-inset)
	var radius := clampf(corner_radius - inset, 0.0, border.size.y * 0.5)
	if _rect == button and _radius == radius and not path.is_empty():
		return
	_rect = button
	_radius = radius
	# Capsule ends meet halfway. The chart's leather button also has straight sides.
	var inner := border.grow(-radius)
	var corners := [Vector2(inner.end.x, inner.position.y), inner.end,
		Vector2(inner.position.x, inner.end.y), inner.position]
	var raw := PackedVector2Array([Vector2(inner.position.x, border.position.y)])
	for corner in 4:
		for i in 13:
			var angle := PI * 0.5 * (corner - 1 + i / 12.0)
			raw.append(corners[corner] + Vector2.from_angle(angle) * radius)
	raw.append(raw[0])
	var distances := PackedFloat32Array()
	distances.append(0.0)
	_perimeter = 0.0
	for i in range(1, raw.size()):
		_perimeter += raw[i - 1].distance_to(raw[i])
		distances.append(_perimeter)
	path.resize(PATH_SAMPLES)
	normals.resize(PATH_SAMPLES)
	var segment := 1
	for i in PATH_SAMPLES:
		var distance := _perimeter * float(i) / PATH_SAMPLES
		while segment < distances.size() - 1 and distances[segment] < distance:
			segment += 1
		var span := distances[segment] - distances[segment - 1]
		path[i] = raw[segment - 1].lerp(raw[segment], (distance - distances[segment - 1]) / maxf(0.0001, span))
	for i in PATH_SAMPLES:
		var tangent := path[(i + 1) % PATH_SAMPLES] - path[(i + PATH_SAMPLES - 1) % PATH_SAMPLES]
		normals[i] = tangent.normalized().orthogonal()
	if not vertices.is_empty():
		return
	if _profile == Profile.FEATHERED:
		_build_feathered_strip()
	else:
		vertices.resize(STEPS * 6)
		colors.resize(STEPS * 6)


func _build_feathered_strip() -> void:
	# One shared row of vertices per sample. Only the path changes on resize.
	var stride := FEATHER_OFFSETS.size()
	vertices.resize((FEATHER_STEPS + 1) * stride)
	colors.resize(vertices.size())
	for row in FEATHER_STEPS:
		for column in range(stride - 1):
			var a := row * stride + column
			var b := a + stride
			_indices.append(a)
			_indices.append(a + 1)
			_indices.append(b + 1)
			_indices.append(a)
			_indices.append(b + 1)
			_indices.append(b)


func _paint_feathered_row(row: int, t: float, at: Vector2, normal: Vector2, fade: float) -> void:
	var power := smoothstep(0.0, 0.83, t) * (1.0 - smoothstep(0.85, 1.0, t))
	var width := normal * (0.6 + 0.4 * power)
	var base := row * FEATHER_OFFSETS.size()
	for column in FEATHER_OFFSETS.size():
		vertices[base + column] = at + width * FEATHER_OFFSETS[column]
	# After the initial fade the same colors travel with the strip.
	if fade == _feather_fade:
		return
	var core := Color("#f7b548").lerp(Color("#fffceb"), smoothstep(0.53, 0.79, t))
	for column in FEATHER_OFFSETS.size():
		var ink := core if column >= 2 and column <= 4 else Color("#ffce6f")
		colors[base + column] = Color(ink, FEATHER_ALPHA[column] * power * fade)


func paint(canvas: CanvasItem, elapsed: float) -> void:
	if path.size() != PATH_SAMPLES:
		return
	var clock_value := elapsed
	var fade := smoothstep(0.0, FADE, clock_value)
	var progress := fposmod(clock_value, PERIOD) / PERIOD
	var feathered := _profile == Profile.FEATHERED
	var steps := FEATHER_STEPS if feathered else STEPS
	var band := _perimeter * (0.28 if feathered else 0.30)
	var head := progress * _perimeter
	var start := head - band * (0.87 if feathered else 1.0)
	var previous_at := Vector2.ZERO
	var previous_normal := Vector2.ZERO
	var previous_width := 0.0
	var previous_color := Color.TRANSPARENT
	for i in range(steps + 1):
		var t := float(i) / steps
		var distance := start + band * t
		var sample := fposmod(distance, _perimeter) / _perimeter * PATH_SAMPLES
		var whole := floori(sample)
		var index := whole % PATH_SAMPLES
		var next := (index + 1) % PATH_SAMPLES
		var weight := sample - whole
		var at := path[index].lerp(path[next], weight)
		var normal := normals[index].lerp(normals[next], weight).normalized()
		if feathered:
			_paint_feathered_row(i, t, at, normal, fade)
			continue
		var envelope := pow(sin(PI * t), 0.65)
		var width := 2.8 * envelope
		var ink := Color("#d8a354").lerp(Color("#f2ce83"), clampf(t * 2.0, 0.0, 1.0))
		if t > 0.5:
			ink = Color("#f2ce83").lerp(Color("#fff8e2"), (t - 0.5) * 2.0)
		ink.a = 0.88 * envelope * fade
		if i > 0:
			var a := previous_at + previous_normal * previous_width * 0.5
			var b := previous_at - previous_normal * previous_width * 0.5
			var c := at + normal * width * 0.5
			var d := at - normal * width * 0.5
			var base := (i - 1) * 6
			vertices[base] = a
			vertices[base + 1] = c
			vertices[base + 2] = d
			vertices[base + 3] = a
			vertices[base + 4] = d
			vertices[base + 5] = b
			colors[base] = previous_color
			colors[base + 1] = ink
			colors[base + 2] = ink
			colors[base + 3] = previous_color
			colors[base + 4] = ink
			colors[base + 5] = previous_color
		previous_at = at
		previous_normal = normal
		previous_width = width
		previous_color = ink
	if feathered:
		_feather_fade = fade
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _indices, vertices, colors)


