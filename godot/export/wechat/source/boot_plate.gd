extends ColorRect
class_name WechatBootPlate

const PLATE_SHADER := preload("res://wechat/boot_overlay.gdshader")
static var _texture: ImageTexture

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

func fade() -> void:
	create_tween().tween_property(self, "modulate:a", 0.0, 0.27)
