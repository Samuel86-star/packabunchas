extends Node2D
## Outdoor HOME atmosphere, ported from art/motion/home/lobby/sky-painter.js.
## Parent owns the static master, its planet, screen scaling and paused clock.
## Submit absolute elapsed seconds: clouds retain older copies across 32 s.

const SKY_WIDTH := 942.0
const LOOP_SECONDS := 32.0
const CLOUD_BANDS := [
	[0, 1.1, 260.0, 354.0, 96.0, -0.17, 790.0, 0.86],
	[1, 2.8, 339.0, 262.0, 59.0, -0.13, 690.0, 0.70],
	[2, 0.0, 311.0, 190.0, 42.0, -0.11, 790.0, 0.64],
	[3, 4.1, 252.0, 242.0, 55.0, -0.09, 650.0, 0.65],
	[2, 6.8, 390.0, 165.0, 37.0, -0.12, 690.0, 0.42],
]
const UPPER_STARS := [
	[225, -118, 1.8, 0.48], [300, -85, 1.5, 0.37], [350, -131, 1.6, 0.42],
	[416, -44, 1.8, 0.46], [489, -109, 2.0, 0.57], [543, -73, 1.5, 0.41],
	[623, -135, 1.7, 0.46], [665, -48, 1.7, 0.42], [706, -101, 1.8, 0.51],
	[785, -70, 1.6, 0.43], [871, -130, 1.7, 0.46],
]

# The same unsigned LCG as the approved JavaScript sampler, not Godot's RNG.
class SkyRandom:
	var state: int
	func _init(value: int) -> void:
		state = value & 0xffffffff
	func next() -> float:
		state = (state * 1664525 + 1013904223) & 0xffffffff
		return float(state) / 4294967296.0

class SkyLayer extends Node2D:
	var painter: Callable
	func _draw() -> void:
		painter.call(self)

var _assets: Dictionary[String, Texture2D] = {}
var _seed := 0
var _seconds := 0.0
var _reduced := false
var _stars: Array[Dictionary] = []
var _layers: Array[SkyLayer] = []
var _glow: Texture2D
var _upper_started_at := -1.0
@export var mask_shader: Shader


func configure(assets: Dictionary[String, Texture2D], meteor_seed: int) -> void:
	_assets = assets.duplicate()
	_seed = meteor_seed
	_upper_started_at = -1.0
	if _layers.is_empty():
		_glow = _make_glow()
		_create_stars()
		for painter in [_draw_core, _draw_upper, _draw_clouds]:
			var layer := SkyLayer.new()
			layer.painter = painter
			layer.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
			add_child(layer)
			_layers.append(layer)
	for index in _layers.size():
		var mask_material := ShaderMaterial.new()
		mask_material.shader = mask_shader
		var key := "cloud-opening" if index == 2 else "sky-opening"
		mask_material.set_shader_parameter("opening", _assets.get(key))
		if index == 1:
			var upper: Texture2D = _assets.get("sky-extension-opening")
			mask_material.set_shader_parameter("upper_layer", true)
			mask_material.set_shader_parameter("upper_opening", upper)
			mask_material.set_shader_parameter("upper_height", float(upper.get_height()) * 1670.0 / 2560.0 if upper else 0.0)
		_layers[index].material = mask_material
	seek(_seconds, _reduced)


func seek(seconds: float, reduced: bool = false) -> void:
	_seconds = maxf(0.0, seconds)
	_reduced = reduced
	if _layers.is_empty():
		return
	var startup := smoothstep(0.0, 0.36, _seconds)
	var has_upper := _assets.get("sky-extension-opening") != null
	if has_upper and (_upper_started_at < 0.0 or _seconds < _upper_started_at):
		_upper_started_at = _seconds
	for index in _layers.size():
		var key := "cloud-opening" if index == 2 else "sky-opening"
		_layers[index].visible = not reduced and _assets.get(key) != null and (index != 1 or has_upper)
		_layers[index].modulate.a = smoothstep(_upper_started_at, _upper_started_at + 0.36, _seconds) if index == 1 else startup
		_layers[index].queue_redraw()


func _create_stars() -> void:
	var bands := [[181, 12, 35, 275, 0.58, 0], [241, 10, 49, 257, 0.71, 0], [363, 7, 59, 243, 0.90, 2]]
	for band_index in bands.size():
		var band: Array = bands[band_index]
		var random := SkyRandom.new(7142 + band_index * 842)
		for index in int(band[1]):
			var accent := index < int(band[5])
			_stars.append({"travel": float(band[0]), "x": random.next() * float(band[0]),
				"y": float(band[2]) + random.next() * (float(band[3]) - float(band[2])),
				"phase": random.next() * TAU, "twinkles": 5 + floori(random.next() * 5),
				"radius": 2.3 + random.next() * 0.8 if accent else 1.18 + random.next() * 1.1,
				"alpha": float(band[4]) * (0.67 + random.next() * 0.33), "accent": accent})


func _draw_core(layer: Node2D) -> void:
	var progress := fposmod(_seconds, LOOP_SECONDS) / LOOP_SECONDS
	for star in _stars:
		var light: float = star.alpha * (0.76 + 0.24 * sin(progress * TAU * star.twinkles + star.phase))
		var center := fposmod(float(star.x) + progress * float(star.travel), float(star.travel)) - float(star.travel)
		while center < SKY_WIDTH + float(star.radius) * 4.0:
			if center + float(star.radius) * 4.0 > 0.0:
				_draw_star(layer, Vector2(center, star.y), star.radius, light, star.accent)
			center += float(star.travel)
	for meteor in meteors_at(_seconds, _seed):
		_draw_meteor(layer, meteor)


func _draw_upper(layer: Node2D) -> void:
	var phase := fposmod(_seconds, LOOP_SECONDS) / LOOP_SECONDS * TAU
	for index in UPPER_STARS.size():
		var star: Array = UPPER_STARS[index]
		var light: float = star[3] * (0.65 + 0.35 * sin(phase * (4 + index % 4) + index * 2.37))
		_draw_star(layer, Vector2(star[0], star[1]), star[2], light, false)
	var meteor := upper_meteor_at(_seconds, _seed)
	if not meteor.is_empty():
		_draw_meteor(layer, meteor)


func _draw_clouds(layer: Node2D) -> void:
	for cloud in cloud_poses_at(_seconds):
		var texture: Texture2D = _assets.get("cloud-%d" % (int(cloud.sprite) + 1))
		if texture == null:
			continue
		var points := PackedVector2Array()
		var half: Vector2 = cloud.size * 0.5
		for corner in [Vector2(-half.x, -half.y), Vector2(half.x, -half.y), Vector2(half.x, half.y), Vector2(-half.x, half.y)]:
			points.append(corner.rotated(cloud.angle) + cloud.position)
		layer.draw_polygon(points, PackedColorArray([Color(1, 1, 1, cloud.opacity)]),
			PackedVector2Array([Vector2.ZERO, Vector2.RIGHT, Vector2.ONE, Vector2.DOWN]), texture)


static func cloud_poses_at(seconds: float) -> Array[Dictionary]:
	var poses: Array[Dictionary] = []
	for band in CLOUD_BANDS:
		var elapsed: float = seconds - band[1]
		if elapsed <= 0.0:
			continue
		var half_width: float = (band[3] * cos(band[5]) + band[4] * absf(sin(band[5]))) / 2.0
		var copy := floori(elapsed / LOOP_SECONDS)
		var center: float = fposmod(elapsed, LOOP_SECONDS) / LOOP_SECONDS * band[6] - half_width
		while copy >= 0 and center < SKY_WIDTH + half_width:
			poses.append({"sprite": band[0], "position": Vector2(center, band[2]), "size": Vector2(band[3], band[4]), "angle": band[5], "opacity": band[7]})
			center += float(band[6])
			copy -= 1
	return poses


static func meteors_at(seconds: float, meteor_seed: int) -> Array[Dictionary]:
	var group := floori(seconds / 4.0)
	var time := seconds - group * 4.0
	var random := SkyRandom.new(meteor_seed ^ (((group + 1) * 0x9e3779b9) & 0xffffffff))
	var count := 1 + floori(random.next() * 3.0)
	var first_cue := random.next()
	var starts_at := 0.66 + first_cue * 0.62 if count == 1 else 0.42 + first_cue * 0.30
	var events: Array[Dictionary] = []
	for index in count:
		var spacing := 0.70 + random.next() * 0.14
		if index > 0:
			starts_at += spacing
		var age := time - starts_at
		var life := 1.14 + random.next() * 0.39
		var start := Vector2(559 + random.next() * 119 + index * 12, 72 + random.next() * 23 + index * 40)
		var travel := Vector2(-(211 + random.next() * 90), 102 + random.next() * 52)
		var tail := 111 + random.next() * 37
		if age >= 0.0 and age < life:
			var progress := age / life
			events.append({"position": start + travel * progress, "angle": travel.angle(),
				"tail": minf(tail, travel.length() * progress), "opacity": pow(sin(PI * progress), 0.66)})
	return events


static func upper_meteor_at(seconds: float, meteor_seed: int) -> Dictionary:
	var cycle := floori(seconds / LOOP_SECONDS)
	var random := SkyRandom.new(meteor_seed ^ (((cycle + 1) * 0x85ebca6b) & 0xffffffff))
	var start_time := 8.03 + random.next() * 0.20
	var life := 1.48 + random.next() * 0.16
	var progress := (fposmod(seconds, LOOP_SECONDS) - start_time) / life
	if progress <= 0.0 or progress >= 1.0:
		return {}
	var start := Vector2(668 + random.next() * 20, -127 + random.next() * 13)
	var travel := Vector2(-(310 + random.next() * 22), 233 + random.next() * 12)
	return {"position": start + travel * progress, "angle": travel.angle(),
		"tail": minf(150, travel.length() * progress), "opacity": 0.78 * pow(sin(PI * progress), 0.75)}


func _draw_star(layer: Node2D, point: Vector2, radius: float, alpha: float, accent: bool) -> void:
	var glow_radius := radius * (4.0 if accent else 2.3)
	layer.draw_texture_rect(_glow, Rect2(point - Vector2.ONE * glow_radius, Vector2.ONE * glow_radius * 2.0), false, Color(1, 1, 1, alpha))
	if accent:
		var outline := PackedVector2Array()
		var tips := [Vector2(-2.6, 0), Vector2(0, -2.9), Vector2(2.6, 0), Vector2(0, 2.9)]
		var controls := [Vector2(0, -0.3), Vector2(0.3, 0), Vector2(0, 0.3), Vector2(-0.3, 0)]
		for edge in 4:
			for step in 6:
				var t := float(step) / 6.0
				var curve: Vector2 = tips[edge] * (1.0 - t) * (1.0 - t) + controls[edge] * 2.0 * (1.0 - t) * t + tips[(edge + 1) % 4] * t * t
				outline.append(point + curve * radius)
		layer.draw_colored_polygon(outline, Color(1, 240.0 / 255.0, 223.0 / 255.0, alpha * 0.89))


func _draw_meteor(layer: Node2D, meteor: Dictionary) -> void:
	var points := PackedVector2Array()
	var colors := PackedColorArray()
	var tail: float = meteor.tail
	# Thin tapered strip with the approved tail-to-head gradient.
	var stops := [0.0, 0.29, 0.64, 1.0]
	var shades := [Color(157.0 / 255, 202.0 / 255, 1, 0), Color(157.0 / 255, 202.0 / 255, 1, 0.35), Color(175.0 / 255, 216.0 / 255, 1, 0.78), Color(1, 243.0 / 255, 213.0 / 255, 0.98)]
	for index in stops.size() - 1:
		points.clear()
		colors.clear()
		for pair in [[index, -1.0], [index + 1, -1.0], [index + 1, 1.0], [index, 1.0]]:
			var stop_index: int = pair[0]
			var t: float = stops[stop_index]
			var point := Vector2(-tail * (1.0 - t), float(pair[1]) * (0.15 + 2.35 * t))
			points.append(point.rotated(meteor.angle) + meteor.position)
			var color: Color = shades[stop_index]
			color.a *= float(meteor.opacity)
			colors.append(color)
		layer.draw_polygon(points, colors)
	_draw_star(layer, meteor.position, 2.8, meteor.opacity, false)


func _make_glow() -> Texture2D:
	var image := Image.create(64, 64, false, Image.FORMAT_RGBA8)
	var inner := Color(251.0 / 255, 239.0 / 255, 220.0 / 255, 1)
	var middle := Color(192.0 / 255, 219.0 / 255, 1, 0.55)
	var outer := Color(144.0 / 255, 194.0 / 255, 1, 0)
	for y in 64:
		for x in 64:
			var radius := Vector2(x + 0.5 - 32, y + 0.5 - 32).length() / 32.0
			var color := inner.lerp(middle, clampf(radius / 0.3, 0, 1)) if radius < 0.3 else middle.lerp(outer, clampf((radius - 0.3) / 0.7, 0, 1))
			image.set_pixel(x, y, color)
	return ImageTexture.create_from_image(image)
