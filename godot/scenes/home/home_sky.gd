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
const METEOR_STOPS := [0.0, 0.29, 0.64, 1.0]
const METEOR_SHADES := [Color(157.0 / 255, 202.0 / 255, 1, 0), Color(157.0 / 255, 202.0 / 255, 1, 0.35), Color(175.0 / 255, 216.0 / 255, 1, 0.78), Color(1, 243.0 / 255, 213.0 / 255, 0.98)]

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
var _accent_outline := PackedVector2Array()
var _accent_work := PackedVector2Array()
var _cloud_work := PackedVector2Array()
var _cloud_uvs := PackedVector2Array()
var _cloud_bands: Array[Dictionary] = []
var _meteor_group := -1
var _meteor_events: Array[Dictionary] = []
var _upper_meteor_cycle := -1
var _upper_meteor: Dictionary = {}
@export var mask_shader: Shader


func configure(assets: Dictionary[String, Texture2D], meteor_seed: int) -> void:
	_assets = assets.duplicate()
	_seed = meteor_seed
	_upper_started_at = -1.0
	_meteor_group = -1
	_upper_meteor_cycle = -1
	_create_cloud_bands()
	if _accent_outline.is_empty():
		_create_accent_outline()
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
			mask_material.set_shader_parameter("upper_height", 352.0 * 1670.0 / 2560.0 if upper else 0.0)
		_layers[index].material = mask_material
	seek(_seconds, _reduced)


func seek(seconds: float, reduced: bool = false) -> void:
	var next_seconds := maxf(0.0, seconds)
	var changed := next_seconds != _seconds or reduced != _reduced
	_seconds = next_seconds
	_reduced = reduced
	if _layers.is_empty():
		return
	var startup := smoothstep(0.0, 0.36, _seconds)
	var has_upper := _assets.get("sky-extension-opening") != null
	if has_upper and (_upper_started_at < 0.0 or _seconds < _upper_started_at):
		_upper_started_at = _seconds
	for index in _layers.size():
		var key := "cloud-opening" if index == 2 else "sky-opening"
		var layer := _layers[index]
		var was_visible := layer.visible
		var previous_alpha := layer.modulate.a
		var visible_now := not reduced and _assets.get(key) != null and (index != 1 or has_upper)
		var alpha := smoothstep(_upper_started_at, _upper_started_at + 0.36, _seconds) if index == 1 else startup
		layer.visible = visible_now
		layer.modulate.a = alpha
		if visible_now and (changed or not was_visible or alpha != previous_alpha):
			layer.queue_redraw()


func _create_accent_outline() -> void:
	var tips := [Vector2(-2.6, 0), Vector2(0, -2.9), Vector2(2.6, 0), Vector2(0, 2.9)]
	var controls := [Vector2(0, -0.3), Vector2(0.3, 0), Vector2(0, 0.3), Vector2(-0.3, 0)]
	for edge in 4:
		for step in 6:
			var t := float(step) / 6.0
			_accent_outline.append(tips[edge] * (1.0 - t) * (1.0 - t) + controls[edge] * 2.0 * (1.0 - t) * t + tips[(edge + 1) % 4] * t * t)


func _create_cloud_bands() -> void:
	_cloud_bands.clear()
	_cloud_uvs = PackedVector2Array([Vector2.ZERO, Vector2.RIGHT, Vector2.ONE, Vector2.DOWN])
	_cloud_work.resize(4)
	for band in CLOUD_BANDS:
		var size := Vector2(band[3], band[4])
		_cloud_bands.append({"sprite": int(band[0]), "start": float(band[1]), "y": float(band[2]),
			"size": size, "angle": float(band[5]), "travel": float(band[6]), "opacity": float(band[7]),
			"colors": PackedColorArray([Color(1, 1, 1, band[7])]),
			"half_width": (band[3] * cos(band[5]) + band[4] * absf(sin(band[5]))) / 2.0,
			"texture": _assets.get("cloud-%d" % (int(band[0]) + 1))})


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
	var accents: Array = []
	for star in _stars:
		var light: float = star.alpha * (0.76 + 0.24 * sin(progress * TAU * star.twinkles + star.phase))
		var center := fposmod(float(star.x) + progress * float(star.travel), float(star.travel)) - float(star.travel)
		while center < SKY_WIDTH + float(star.radius) * 4.0:
			if center + float(star.radius) * 4.0 > 0.0:
				var point := Vector2(center, star.y)
				_draw_star_glow(layer, point, star.radius, light, star.accent)
				if star.accent:
					accents.append([point, star.radius, light])
			center += float(star.travel)
	for accent in accents:
		_draw_star_accent(layer, accent[0], accent[1], accent[2])
	var group := floori(_seconds / 4.0)
	if group != _meteor_group:
		_meteor_group = group
		_meteor_events = _meteor_group_events(group, _seed)
	for event in _meteor_events:
		var age: float = _seconds - group * 4.0 - event.start
		if age >= 0.0 and age < event.life:
			_draw_meteor(layer, event, age)


func _draw_upper(layer: Node2D) -> void:
	var phase := fposmod(_seconds, LOOP_SECONDS) / LOOP_SECONDS * TAU
	for index in UPPER_STARS.size():
		var star: Array = UPPER_STARS[index]
		var light: float = star[3] * (0.65 + 0.35 * sin(phase * (4 + index % 4) + index * 2.37))
		_draw_star(layer, Vector2(star[0], star[1]), star[2], light, false)
	var cycle := floori(_seconds / LOOP_SECONDS)
	if cycle != _upper_meteor_cycle:
		_upper_meteor_cycle = cycle
		_upper_meteor = _upper_meteor_event(cycle, _seed)
	var progress: float = (fposmod(_seconds, LOOP_SECONDS) - _upper_meteor.start) / _upper_meteor.life
	if progress > 0.0 and progress < 1.0:
		_draw_meteor(layer, _upper_meteor, progress * _upper_meteor.life)


func _draw_clouds(layer: Node2D) -> void:
	for cloud in _cloud_bands:
		var texture: Texture2D = cloud.texture
		if texture == null:
			continue
		var elapsed: float = _seconds - cloud.start
		if elapsed <= 0.0:
			continue
		var copy := floori(elapsed / LOOP_SECONDS)
		var center: float = fposmod(elapsed, LOOP_SECONDS) / LOOP_SECONDS * cloud.travel - cloud.half_width
		var half: Vector2 = cloud.size * 0.5
		while copy >= 0 and center < SKY_WIDTH + cloud.half_width:
			for index in 4:
				var corner := Vector2(-half.x if index == 0 or index == 3 else half.x,
					-half.y if index < 2 else half.y)
				_cloud_work[index] = corner.rotated(cloud.angle) + Vector2(center, cloud.y)
			layer.draw_polygon(_cloud_work, cloud.colors, _cloud_uvs, texture)
			center += cloud.travel
			copy -= 1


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


static func _meteor_group_events(group: int, meteor_seed: int) -> Array[Dictionary]:
	var random := SkyRandom.new(meteor_seed ^ (((group + 1) * 0x9e3779b9) & 0xffffffff))
	var count := 1 + floori(random.next() * 3.0)
	var first_cue := random.next()
	var starts_at := 0.66 + first_cue * 0.62 if count == 1 else 0.42 + first_cue * 0.30
	var events: Array[Dictionary] = []
	for index in count:
		var spacing := 0.70 + random.next() * 0.14
		if index > 0:
			starts_at += spacing
		var life := 1.14 + random.next() * 0.39
		var start := Vector2(559 + random.next() * 119 + index * 12, 72 + random.next() * 23 + index * 40)
		var travel := Vector2(-(211 + random.next() * 90), 102 + random.next() * 52)
		var tail := 111 + random.next() * 37
		events.append({"start": starts_at, "life": life, "origin": start, "travel": travel, "tail": tail, "opacity_power": 0.66, "opacity_scale": 1.0})
	return events


static func meteors_at(seconds: float, meteor_seed: int) -> Array[Dictionary]:
	var group := floori(seconds / 4.0)
	var time := seconds - group * 4.0
	var events: Array[Dictionary] = []
	for event in _meteor_group_events(group, meteor_seed):
		var age: float = time - event.start
		if age >= 0.0 and age < event.life:
			var progress: float = age / event.life
			events.append({"position": event.origin + event.travel * progress, "angle": event.travel.angle(),
				"tail": minf(event.tail, event.travel.length() * progress), "opacity": pow(sin(PI * progress), 0.66)})
	return events


static func _upper_meteor_event(cycle: int, meteor_seed: int) -> Dictionary:
	var random := SkyRandom.new(meteor_seed ^ (((cycle + 1) * 0x85ebca6b) & 0xffffffff))
	var start_time := 8.03 + random.next() * 0.20
	var life := 1.48 + random.next() * 0.16
	var start := Vector2(668 + random.next() * 20, -127 + random.next() * 13)
	var travel := Vector2(-(310 + random.next() * 22), 233 + random.next() * 12)
	return {"start": start_time, "life": life, "origin": start, "travel": travel, "tail": 150.0, "opacity_power": 0.75, "opacity_scale": 0.78}


static func upper_meteor_at(seconds: float, meteor_seed: int) -> Dictionary:
	var cycle := floori(seconds / LOOP_SECONDS)
	var event := _upper_meteor_event(cycle, meteor_seed)
	var progress: float = (fposmod(seconds, LOOP_SECONDS) - event.start) / event.life
	if progress <= 0.0 or progress >= 1.0:
		return {}
	return {"position": event.origin + event.travel * progress, "angle": event.travel.angle(),
		"tail": minf(event.tail, event.travel.length() * progress), "opacity": 0.78 * pow(sin(PI * progress), 0.75)}


func _draw_star(layer: Node2D, point: Vector2, radius: float, alpha: float, accent: bool) -> void:
	_draw_star_glow(layer, point, radius, alpha, accent)
	if accent:
		_draw_star_accent(layer, point, radius, alpha)


func _draw_star_glow(layer: Node2D, point: Vector2, radius: float, alpha: float, accent: bool) -> void:
	var glow_radius := radius * (4.0 if accent else 2.3)
	layer.draw_texture_rect(_glow, Rect2(point - Vector2.ONE * glow_radius, Vector2.ONE * glow_radius * 2.0), false, Color(1, 1, 1, alpha))


func _draw_star_accent(layer: Node2D, point: Vector2, radius: float, alpha: float) -> void:
	_accent_work.resize(_accent_outline.size())
	for index in _accent_outline.size():
		_accent_work[index] = point + _accent_outline[index] * radius
	layer.draw_colored_polygon(_accent_work, Color(1, 240.0 / 255.0, 223.0 / 255.0, alpha * 0.89))


func _draw_meteor(layer: Node2D, meteor: Dictionary, age: float) -> void:
	var points := PackedVector2Array()
	var colors := PackedColorArray()
	var progress: float = age / meteor.life
	var position: Vector2 = meteor.origin + meteor.travel * progress
	var angle: float = meteor.travel.angle()
	var tail := minf(float(meteor.tail), meteor.travel.length() * progress)
	var opacity := float(meteor.opacity_scale) * pow(sin(PI * progress), float(meteor.opacity_power))
	# Thin tapered strip with the approved tail-to-head gradient.
	var stops := METEOR_STOPS
	var shades := METEOR_SHADES
	for index in stops.size() - 1:
		points.clear()
		colors.clear()
		for pair in [[index, -1.0], [index + 1, -1.0], [index + 1, 1.0], [index, 1.0]]:
			var stop_index: int = pair[0]
			var t: float = stops[stop_index]
			var point := Vector2(-tail * (1.0 - t), float(pair[1]) * (0.15 + 2.35 * t))
			points.append(point.rotated(angle) + position)
			var color: Color = shades[stop_index]
			color.a *= opacity
			colors.append(color)
		# Each strip is already a convex quad. Direct primitives also accept its
		# near-zero launch length without unstable general polygon triangulation.
		layer.draw_primitive(points, colors, PackedVector2Array())
	_draw_star(layer, position, 2.8, opacity, false)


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
