extends Node2D
## Native water/light port of art/motion/home/lobby/painter.js.
## All positions use the approved 942 × 1670 reference stage. No private clock.

const STAGE := Vector2(942, 1670)
# Water-mask starts at reference Y=770.4; include its bilinear fringe. The
# only effects above this strip are the two small lamps. Keep the original
# stage UVs while avoiding a full-screen fragment pass over the quiet sky.
const WATER_REGIONS := [Rect2(0, 768, 942, 902), Rect2(241, 385, 58, 58), Rect2(670, 477, 42, 42)]
const GLOW_ROW_HEIGHT := 32.0
const GLOW_ROW_COUNT := 53

class WaterSurface extends Node2D:
	func _ready() -> void:
		for bounds: Rect2 in WATER_REGIONS:
			var clip := Control.new()
			clip.position = bounds.position
			clip.size = bounds.size
			clip.clip_contents = true
			clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
			clip.use_parent_material = true
			add_child(clip)
			var surface := ColorRect.new()
			surface.position = -bounds.position
			surface.size = STAGE
			surface.mouse_filter = Control.MOUSE_FILTER_IGNORE
			surface.use_parent_material = true
			clip.add_child(surface)

const RIPPLES := [
	[325, 909, 23, 0.07, Color8(255, 207, 126), 0.78],
	[588, 917, 26, 0.43, Color8(255, 194, 107), 0.74],
	[460, 967, 33, 0.24, Color8(137, 203, 235), 0.61],
	[543, 1035, 29, 0.61, Color8(131, 199, 231), 0.56],
	[565, 1502, 21, 0.33, Color8(255, 206, 129), 0.59],
	[685, 1540, 25, 0.68, Color8(255, 196, 110), 0.62],
]
const REFLECTIONS := [
	[Vector2(510, 1087), Color8(255, 207, 125), 0.42, Vector3(2.22, 2.74, 3.66),
		[Vector4(-11, -11, 13, 1.6), Vector4(4, -7, 23, 2), Vector4(-5, 0, 34, 2.5),
		Vector4(15, 3, 12, 1.5), Vector4(-11, 9, 19, 2.1), Vector4(8, 14, 23, 1.6)]],
	[Vector2(571, 1127), Color8(255, 205, 131), 0.38, Vector3(2.60, 3.24, 4.13),
		[Vector4(7, -13, 15, 1.4), Vector4(-9, -6, 20, 1.9), Vector4(7, -1, 29, 2.3),
		Vector4(1, 5, 18, 1.9), Vector4(-15, 11, 11, 1.6), Vector4(14, 15, 17, 1.4)]],
	[Vector2(624, 1162), Color8(255, 209, 132), 0.40, Vector3(3.14, 3.92, 4.75),
		[Vector4(-13, -11, 12, 1.5), Vector4(6, -8, 22, 1.8), Vector4(-1, -1, 32, 2.3),
		Vector4(7, 4, 15, 1.7), Vector4(-11, 10, 21, 1.7), Vector4(-1, 16, 13, 1.3)]],
]

# Reparent this node after freight/packing and before plaques, preserving local
# coordinates. The station lamp was the last environment pass in the source.
var foreground_lamps: Node2D
@export var water_shader: Shader
@export var lamp_shader: Shader
var _water_material: ShaderMaterial
var _lamp_material: ShaderMaterial


func configure(assets: Dictionary[String, Texture2D]) -> void:
	for key in ["dock", "water-mask", "warm-reflections"]:
		assert(assets.has(key) and assets[key] != null, "Missing HOME water asset: " + key)
	if _water_material == null:
		_water_material = ShaderMaterial.new()
		_water_material.shader = water_shader
		_add_water_pass(self, "WaterAndBridgeLamps", _water_material)
		foreground_lamps = Node2D.new()
		foreground_lamps.name = "StationLamps"
		add_child(foreground_lamps)
		_lamp_material = ShaderMaterial.new()
		_lamp_material.shader = lamp_shader
		_add_foreground_light(foreground_lamps, "StationWarmth", Rect2(632, 1235, 76, 60), _lamp_material)
	_water_material.set_shader_parameter("dock", assets["dock"])
	_water_material.set_shader_parameter("water_mask", assets["water-mask"])
	_water_material.set_shader_parameter("warm_mask", assets["warm-reflections"])
	seek(0.0, false)


func _add_water_pass(parent: Node, title: String, shader_material: ShaderMaterial) -> void:
	var surface := WaterSurface.new()
	surface.name = title
	surface.material = shader_material
	parent.add_child(surface)


func _add_foreground_light(parent: Node, title: String, bounds: Rect2, shader_material: ShaderMaterial) -> void:
	var rectangle := ColorRect.new()
	rectangle.name = title
	rectangle.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rectangle.position = bounds.position
	rectangle.size = bounds.size
	rectangle.material = shader_material
	parent.add_child(rectangle)


static func _ease(value: float) -> float:
	var x := clampf(value, 0.0, 1.0)
	return x * x * (3.0 - 2.0 * x)


static func _pulse(t: float, start: float, peak: float, end: float) -> float:
	return _ease((t - start) / (peak - start)) * (1.0 - _ease((t - peak) / (end - peak)))


static func sample_pose(seconds: float, reduced: bool = false) -> Dictionary:
	var t := fposmod(seconds, 16.0) if not reduced else 0.0
	var atmosphere_time := t
	if t < 0.24:
		var progress := t / 0.24
		atmosphere_time = t * progress * (2.0 - progress)
	elif t > 15.76:
		var remaining := 16.0 - t
		var progress := remaining / 0.24
		atmosphere_time = 16.0 - remaining * progress * (2.0 - progress)
	var phase := atmosphere_time / 16.0 * TAU
	var returning := posmod(floori(seconds / 16.0), 3) == 1
	return {
		"t": t,
		"phase": phase,
		"atmosphere": _ease(minf(t, 16.0 - t) / 0.24),
		"startup": 1.0 if reduced else _ease(seconds / 0.36),
		"left": 0.14 * sin(phase * 3.0) + 0.07 * sin(phase * 4.0),
		"right": -0.13 * sin(phase * 3.0) + 0.05 * sin(phase * 5.0),
		"station": 0.0 if reduced or returning else _pulse(t - 7.38, 3.44, 4.07, 4.76),
	}


func seek(seconds: float, reduced: bool) -> void:
	if _water_material == null:
		return
	var pose := sample_pose(seconds, reduced)
	var phase: float = pose.phase
	var t: float = pose.t
	var rects := PackedVector4Array()
	var colors := PackedVector4Array()
	if not reduced:
		for ripple: Array in RIPPLES:
			for index in 3:
				var travel := fposmod(phase / TAU * 5.0 + ripple[3] + index / 3.0, 1.0)
				var strength := pow(sin(travel * PI), 1.75) * float(ripple[5]) * float(pose.atmosphere)
				var center := Vector2(ripple[0] + sin(travel * TAU + index) * 8.0 + (index - 1) * 7.0,
					ripple[1] + travel * 33.0 + index * 11.0)
				_append_glow(rects, colors, center, Vector2(ripple[2] * (0.65 + travel * 0.46), 3.5), ripple[4], strength)
	for reflection: Array in REFLECTIONS:
		var timing: Vector3 = reflection[3]
		var response := _pulse(t, timing.x, timing.y, timing.z)
		var strength: float = reflection[2] + 0.43 * response
		var streaks: Array = reflection[4]
		for index in streaks.size():
			var streak: Vector4 = streaks[index]
			var wave := sin(phase * 3.0 + index * 1.49) - sin(index * 1.49)
			var center: Vector2 = reflection[0] + Vector2(streak.x + wave * 2.0, streak.y)
			_append_glow(rects, colors, center, Vector2(streak.z, streak.w * 1.36), reflection[1], strength * (0.88 + 0.12 * wave))
			if index == 2:
				_append_glow(rects, colors, center + Vector2(2, 0), Vector2(streak.z * 0.66, streak.w * 1.25), Color8(255, 222, 153), 0.44 + 0.44 * response)
	var count := rects.size()
	_water_material.set_shader_parameter("glow_rows", _glow_rows(rects))
	rects.resize(39)
	colors.resize(39)
	_water_material.set_shader_parameter("glow_count", count)
	_water_material.set_shader_parameter("glow_rects", rects)
	_water_material.set_shader_parameter("glow_colors", colors)
	_water_material.set_shader_parameter("phase", phase)
	_water_material.set_shader_parameter("displacement_blend", pose.atmosphere * pose.startup)
	_water_material.set_shader_parameter("startup_blend", pose.startup)
	_water_material.set_shader_parameter("reflection_strength", PackedFloat32Array([
		maxf(0.0, 0.26 * sin(phase * 3.0) + pose.left * 0.64),
		maxf(0.0, -0.26 * sin(phase * 3.0) + pose.right * 0.64),
		maxf(0.0, 0.44 * sin(phase * 2.0)), maxf(0.0, 0.45 * sin(phase * 3.0)),
		maxf(0.0, -0.44 * sin(phase * 3.0) + 0.22 * pose.station), maxf(0.0, -0.45 * sin(phase * 2.0)),
	]))
	_water_material.set_shader_parameter("lamp_strength", PackedFloat32Array([
		pose.left, pose.right, maxf(0.0, sin(phase * 2.0)) * 0.13,
		maxf(0.0, -sin(phase * 2.0)) * 0.13, maxf(0.0, -sin(phase)) * 0.13,
	]))
	_lamp_material.set_shader_parameter("strength", pose.station)
	foreground_lamps.visible = float(pose.station) > 0.001


static func _glow_rows(rects: PackedVector4Array) -> PackedVector2Array:
	var rows := PackedVector2Array()
	rows.resize(GLOW_ROW_COUNT)
	for index in rects.size():
		var ellipse := rects[index]
		var first := clampi(floori((ellipse.y - ellipse.w) / GLOW_ROW_HEIGHT), 0, GLOW_ROW_COUNT - 1)
		var last := clampi(floori((ellipse.y + ellipse.w) / GLOW_ROW_HEIGHT), 0, GLOW_ROW_COUNT - 1)
		for row in range(first, last + 1):
			# End is exclusive. Keep the original source-over ordering, including
			# any gap between the first and last glow touching this row.
			var span := rows[row]
			rows[row] = Vector2(index if span.y == 0.0 else span.x, index + 1)
	return rows


func _append_glow(rects: PackedVector4Array, colors: PackedVector4Array, center: Vector2,
		radius: Vector2, color: Color, strength: float) -> void:
	rects.append(Vector4(center.x, center.y, radius.x, radius.y))
	colors.append(Vector4(color.r, color.g, color.b, strength))
