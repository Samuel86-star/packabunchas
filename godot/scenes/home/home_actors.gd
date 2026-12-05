extends Node2D

const RAMP_LAMPS := [Vector2(337, 286), Vector2(323, 268), Vector2(310, 251), Vector2(295, 233)]

@onready var _berth: Node2D = $Berth
@onready var _ramp: Node2D = $Berth/Ramp
@onready var _berth_motion: AnimationPlayer = $BerthMotion
@onready var _freight_motion: AnimationPlayer = $FreightMotion

var _ramp_shadow: Sprite2D
var _ramp_lights: Array[Sprite2D] = []
var _interior_lights: Array[Sprite2D] = []
var _last_berth_sample := -1.0
var _last_freight_sample := -1.0
var _last_lift := -1.0


func _ready() -> void:
	var gradient := Gradient.new()
	gradient.offsets = PackedFloat32Array([0.0, 0.48, 1.0])
	gradient.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0.35), Color(1, 1, 1, 0)])
	var lens := GradientTexture2D.new()
	lens.gradient = gradient
	lens.fill = GradientTexture2D.FILL_RADIAL
	lens.fill_from = Vector2(0.5, 0.5)
	lens.fill_to = Vector2(1.0, 0.5)
	var shadow_material := CanvasItemMaterial.new()
	shadow_material.blend_mode = CanvasItemMaterial.BLEND_MODE_SUB
	var light_material := CanvasItemMaterial.new()
	light_material.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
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
	var berth_sample := minf(t, 3.68)
	if berth_sample != _last_berth_sample:
		_berth_motion.seek(berth_sample, true)
		_last_berth_sample = berth_sample
	if freight_frame != _last_freight_sample:
		_freight_motion.seek(freight_frame, true)
		_last_freight_sample = freight_frame
	_place_ramp(t)


func _place_ramp(t: float) -> void:
	var lift := smoothstep(0.55, 1.06, t) * (1.0 - smoothstep(1.10, 1.68, t))
	if lift != _last_lift:
		_last_lift = lift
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
		var on := light > 0.001
		for offset in [0, 1]:
			var lamp := _ramp_lights[index * 2 + offset]
			if lamp.visible != on:
				lamp.visible = on
			if on:
				var alpha := light * (0.71 if offset == 0 else 0.8)
				if not is_equal_approx(lamp.modulate.a, alpha):
					lamp.modulate.a = alpha
	var inside := _pulse(t, 2.28, 2.64, 3.52)
	var inside_on := inside > 0.001
	for index in _interior_lights.size():
		var lamp := _interior_lights[index]
		if lamp.visible != inside_on:
			lamp.visible = inside_on
		if inside_on:
			var alpha := inside * (0.42 if index == 0 else 0.56)
			if not is_equal_approx(lamp.modulate.a, alpha):
				lamp.modulate.a = alpha


static func _pulse(t: float, start: float, peak: float, end: float) -> float:
	return smoothstep(start, peak, t) * (1.0 - smoothstep(peak, end, t))


func _glow(parent: Node2D, texture: Texture2D, glow_material: CanvasItemMaterial, at: Vector2, radius: Vector2, tint: Color, alpha: float, angle := 0.0, below := false) -> Sprite2D:
	var sprite := Sprite2D.new()
	sprite.texture = texture
	sprite.material = glow_material
	sprite.position = at
	sprite.rotation = angle
	sprite.scale = radius / 32.0
	if glow_material.blend_mode == CanvasItemMaterial.BLEND_MODE_ADD:
		sprite.modulate = Color(tint.r * 0.45, tint.g * 0.45, tint.b * 0.45, alpha)
	else:
		# dst - (1 - tint) * alpha is the original transparent multiply.
		sprite.modulate = Color(1.0 - tint.r, 1.0 - tint.g, 1.0 - tint.b, alpha)
	parent.add_child(sprite)
	if below:
		parent.move_child(sprite, 0)
	return sprite
