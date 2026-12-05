extends Button

var visual_bounds := Rect2()

func _init(label: String) -> void:
	accessibility_name = label
	flat = true
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	add_theme_stylebox_override("focus", StyleBoxEmpty.new())


func _gui_input(event: InputEvent) -> void:
	disarm_cancelled_release(event, self)


static func disarm_cancelled_release(event: InputEvent, button: BaseButton) -> void:
	if not (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)):
		return
	# A release can arrive outside without a final motion event to update BaseButton.
	if not event.pressed and button.is_pressed() and (event.is_canceled() or not Rect2(Vector2.ZERO, button.size).has_point(event.position)):
		button.disabled = true
		button.disabled = false


func place(bounds: Rect2, minimum_hit_size := Vector2.ZERO) -> void:
	visual_bounds = bounds
	var hit_size := bounds.size.max(minimum_hit_size)
	position = bounds.position - (hit_size - bounds.size) * 0.5
	size = hit_size
