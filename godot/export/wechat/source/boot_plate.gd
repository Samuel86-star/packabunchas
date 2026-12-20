extends ColorRect
class_name WechatBootPlate

const PLATE_SHADER := preload("res://wechat/boot_overlay.gdshader")
static var _texture: ImageTexture
var _fade_tween: Tween
var _fade_paused := false

func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	if _texture == null:
		var img := Image.new()
		if img.load_jpg_from_buffer(FileAccess.get_file_as_bytes("res://wechat/startup.jpg.bin")) != OK:
			hide()
			return
		_texture = ImageTexture.create_from_image(img)
	var plate := ShaderMaterial.new()
	plate.shader = PLATE_SHADER
	plate.set_shader_parameter(&"plate", _texture)
	material = plate

func plate_texture() -> Texture2D:
	return _texture

func progress(value: float) -> void:
	set_fraction(lerpf(0.72, 1.0, value))

func set_fraction(value: float) -> void:
	if material is ShaderMaterial:
		material.set_shader_parameter(&"progress", value)

func fit_to_boot(boot: Control, fallback: Rect2) -> void:
	var api := WechatPlatform.host()
	var rect: Variant = JSON.parse_string(api.getStartupRectJson()) if api != null else null
	if rect is Array and rect.size() == 4:
		position = Vector2(rect[0], rect[1]) * boot.size
		size = Vector2(rect[2], rect[3]) * boot.size
	else:
		position = fallback.position
		size = fallback.size

func reveal() -> void:
	_stop_fade()
	modulate.a = 1.0
	show()

func dismiss() -> void:
	_stop_fade()
	hide()

func fade(direct := false) -> void:
	_stop_fade()
	_fade_tween = create_tween()
	if direct:
		_fade_tween.tween_interval(0.08)
	_fade_tween.tween_property(self, "modulate:a", 0.0, 0.17 if direct else 0.27)
	_fade_tween.tween_callback(_finish_fade)

func suspend(paused: bool) -> void:
	if _fade_tween == null or not _fade_tween.is_valid():
		_fade_paused = false
		return
	if paused:
		_fade_paused = true
		_fade_tween.pause()
	elif _fade_paused:
		_fade_paused = false
		_fade_tween.play()

func is_occluding() -> bool:
	return visible and modulate.a > 0.01

func _finish_fade() -> void:
	_fade_tween = null
	_fade_paused = false
	hide()

func _stop_fade() -> void:
	if _fade_tween != null and _fade_tween.is_valid():
		_fade_tween.kill()
	_fade_tween = null
	_fade_paused = false
