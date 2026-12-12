extends RefCounted
## Shared capsule-rim geometry. Each board owns an instance and its own clock.
## Drawing does not request processing, redraw any parent, or depend on a station.

const FADE := 0.35
const PERIOD := 4.6
const STEPS := 48
const PATH_SAMPLES := 512

var _rect := Rect2()
var path := PackedVector2Array()
var normals := PackedVector2Array()
var vertices := PackedVector2Array()
var colors := PackedColorArray()
var _indices := PackedInt32Array()
var _perimeter := 0.0


func rebuild(button: Rect2) -> void:
	if _rect == button and not path.is_empty():
		return
	_rect = button
	var raw := PackedVector2Array()
	# The approved 96px source capsule has a 2–3 source-pixel brass rim.
	# At the 0.5 nine-patch cap scale its centerline is about 2 logical px inside.
	var border := button.grow(-2.0)
	var radius := border.size.y * 0.5
	var left := Vector2(border.position.x + radius, border.get_center().y)
	var right := Vector2(border.end.x - radius, border.get_center().y)
	raw.append(Vector2(left.x, border.position.y))
	raw.append(Vector2(right.x, border.position.y))
	for i in range(1, 25):
		var angle := -PI * 0.5 + PI * float(i) / 24.0
		raw.append(right + Vector2.from_angle(angle) * radius)
	raw.append(Vector2(left.x, border.end.y))
	for i in range(1, 25):
		var angle := PI * 0.5 + PI * float(i) / 24.0
		raw.append(left + Vector2.from_angle(angle) * radius)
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
	vertices.resize(STEPS * 6)
	colors.resize(STEPS * 6)


func paint(canvas: CanvasItem, elapsed: float, peak_multiplier := 1.0) -> void:
	if path.size() != PATH_SAMPLES:
		return
	var clock_value := elapsed
	var fade := smoothstep(0.0, FADE, clock_value)
	var progress := fposmod(clock_value, PERIOD) / PERIOD
	var band := _perimeter * 0.30
	var head := progress * _perimeter
	var previous_at := Vector2.ZERO
	var previous_normal := Vector2.ZERO
	var previous_width := 0.0
	var previous_color := Color.TRANSPARENT
	for i in range(STEPS + 1):
		var t := float(i) / STEPS
		var distance := head - band + band * t
		var sample := fposmod(distance, _perimeter) / _perimeter * PATH_SAMPLES
		var whole := floori(sample)
		var index := whole % PATH_SAMPLES
		var next := (index + 1) % PATH_SAMPLES
		var weight := sample - whole
		var at := path[index].lerp(path[next], weight)
		var normal := normals[index].lerp(normals[next], weight).normalized()
		var envelope := pow(sin(PI * t), 0.65)
		var width := 2.8 * envelope
		var ink := Color("#d8a354").lerp(Color("#f2ce83"), clampf(t * 2.0, 0.0, 1.0))
		if t > 0.5:
			ink = Color("#f2ce83").lerp(Color("#fff8e2"), (t - 0.5) * 2.0)
		ink.a = 0.88 * envelope * fade * peak_multiplier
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
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _indices, vertices, colors)


