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
	if event is InputEventScreenTouch:
		if event.pressed:
			if not button.is_pressed():
				button.set_meta(&"_touch_owner", event.index)
			return
		var owner := int(button.get_meta(&"_touch_owner", -1))
		if owner >= 0 and owner != event.index:
			return
		button.remove_meta(&"_touch_owner")
		# A release can arrive outside without a final motion event to update BaseButton.
		if button.is_pressed() and (event.is_canceled() or not Rect2(Vector2.ZERO, button.size).has_point(event.position)):
			cancel_press(button)
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if not event.pressed and button.is_pressed() and (event.is_canceled() or not Rect2(Vector2.ZERO, button.size).has_point(event.position)):
			cancel_press(button)


static func cancel_press(button: BaseButton) -> void:
	if button == null or not is_instance_valid(button):
		return
	button.remove_meta(&"_touch_owner")
	if button.is_pressed() or button.get_draw_mode() == BaseButton.DRAW_PRESSED:
		var was_disabled := button.disabled
		button.disabled = true
		button.disabled = was_disabled


func place(bounds: Rect2, minimum_hit_size := Vector2.ZERO) -> void:
	visual_bounds = bounds
	var hit_size := bounds.size.max(minimum_hit_size)
	position = bounds.position - (hit_size - bounds.size) * 0.5
	size = hit_size
