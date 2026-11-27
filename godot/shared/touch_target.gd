extends Button


func _init(label: String) -> void:
	accessibility_name = label
	flat = true
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	add_theme_stylebox_override("focus", StyleBoxEmpty.new())


func place(bounds: Rect2) -> void:
	position = bounds.position
	size = bounds.size
