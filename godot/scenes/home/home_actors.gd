extends Node2D

const RAMP_LAMPS := [Vector2(337, 286), Vector2(323, 268), Vector2(310, 251), Vector2(295, 233)]

@export var shadow_shader: Shader
@export var light_shader: Shader

@onready var _berth: Node2D = $Berth
@onready var _ramp: Node2D = $Berth/Ramp
@onready var _berth_motion: AnimationPlayer = $BerthMotion
@onready var _freight_motion: AnimationPlayer = $FreightMotion

var _ramp_shadow: Sprite2D
var _ramp_lights: Array[Sprite2D] = []
var _interior_lights: Array[Sprite2D] = []


func _ready() -> void:
	var gradient := Gradient.new()
	gradient.offsets = PackedFloat32Array([0.0, 0.48, 1.0])
	gradient.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0.35), Color(1, 1, 1, 0)])
	var lens := GradientTexture2D.new()
	lens.gradient = gradient
	lens.fill = GradientTexture2D.FILL_RADIAL
	lens.fill_from = Vector2(0.5, 0.5)
	lens.fill_to = Vector2(1.0, 0.5)
	var shadow_material := ShaderMaterial.new()
	shadow_material.shader = shadow_shader
	var light_material := ShaderMaterial.new()
	light_material.shader = light_shader
	_glow($"Freight/cart-red", lens, shadow_material, Vector2(284, 169), Vector2(61, 9), Color("#4c3128"), 0.32, 0.13, true)
	_glow($"Freight/cart-gold", lens, shadow_material, Vector2(161, 154), Vector2(61, 9), Color("#4c3128"), 0.32, 0.13, true)
	_ramp_shadow = _glow(_berth, lens, shadow_material, Vector2(367, 291), Vector2(42, 7), Color("#381d15"), 0.29, -0.1)
	_berth.move_child(_ramp_shadow, _ramp.get_index())
	for at in RAMP_LAMPS:
		_ramp_lights.append(_glow(_ramp, lens, light_material, at, Vector2(15.5, 6), Color("#ffb43c"), 0.0, 0.83))
		_ramp_lights.append(_glow(_ramp, lens, light_material, at, Vector2(6.8, 3.2), Color("#ffeba0"), 0.0, 0.83))
	_interior_lights.append(_glow(_berth, lens, light_material, Vector2(312, 178), Vector2(30, 22), Color("#ffa42e"), 0.0))
	_interior_lights.append(_glow(_berth, lens, light_material, Vector2(316, 184), Vector2(19, 11), Color("#ffd678"), 0.0))
	for light in _interior_lights:
		_berth.move_child(light, _berth.get_node("mint-shadow").get_index())
	_berth_motion.play(&"prepare_loading")
	_freight_motion.play(&"freight_loop")
	seek(0.0, true)


func seek(seconds: float, reduced: bool) -> void:
	var t := 0.0 if reduced else fposmod(seconds, 16.0)
	var freight_time := 0.0 if reduced else maxf(0.0, seconds - 7.38)
	var freight_frame := 0.0 if (floori(freight_time / 16.0) % 3) == 1 else fposmod(freight_time, 16.0)
	_berth_motion.seek(minf(t, 3.68), true)
	_freight_motion.seek(freight_frame, true)
	_place_ramp(t)


func _place_ramp(t: float) -> void:
	var lift := smoothstep(0.55, 1.06, t) * (1.0 - smoothstep(1.10, 1.68, t))
	var dx := -0.026 * lift
	var dy := -0.095 * lift
	var slope := 0.018
	var offset := slope * 286.0 - 220.0
	_ramp.transform = Transform2D(Vector2(1.0 - dx * slope, -dy * slope), Vector2(dx, 1.0 + dy), Vector2(dx * offset, dy * offset))
	_ramp_shadow.scale = Vector2(42.0 + lift * 2.0, 7.0 + lift) / 32.0
	_ramp_shadow.modulate.a = 0.29 - lift * 0.07
	for index in RAMP_LAMPS.size():
		var start := 1.69 + index * 0.19
		var light := _pulse(t, start, start + 0.15, start + 0.54)
		_ramp_lights[index * 2].modulate.a = light * 0.71
		_ramp_lights[index * 2 + 1].modulate.a = light * 0.8
	var inside := _pulse(t, 2.28, 2.64, 3.52)
	_interior_lights[0].modulate.a = inside * 0.42
	_interior_lights[1].modulate.a = inside * 0.56


static func _pulse(t: float, start: float, peak: float, end: float) -> float:
	return smoothstep(start, peak, t) * (1.0 - smoothstep(peak, end, t))


func _glow(parent: Node2D, texture: Texture2D, glow_material: ShaderMaterial, at: Vector2, radius: Vector2, tint: Color, alpha: float, angle := 0.0, below := false) -> Sprite2D:
	var sprite := Sprite2D.new()
	sprite.texture = texture
	sprite.material = glow_material
	sprite.position = at
	sprite.rotation = angle
	sprite.scale = radius / 32.0
	sprite.modulate = Color(tint, alpha)
	parent.add_child(sprite)
	if below:
		parent.move_child(sprite, 0)
	return sprite
