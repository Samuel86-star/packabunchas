extends RefCounted

const TouchTarget := preload("res://shared/touch_target.gd")
const BACK_ART := preload("res://assets/packing-route/back.png")
const SETTINGS_ART := preload("res://assets/settings.png")


static func place(back: TouchTarget, settings: TouchTarget, safe_left: float, center_y: float, unit: float, spacing := 50.0) -> void:
	var half := Vector2.ONE * 22.0 * unit
	back.place(Rect2(Vector2(safe_left + 38.0 * unit, center_y) - half, half * 2.0))
	settings.place(Rect2(Vector2(safe_left + (38.0 + spacing) * unit, center_y) - half, half * 2.0))


static func paint(canvas: CanvasItem, back: Button, settings: Button, unit: float, visual := 37.0) -> void:
	var extent := Vector2.ONE * visual * unit
	canvas.draw_texture_rect(BACK_ART, Rect2(back.get_rect().get_center() - extent / 2.0, extent), false,
		Color(0.85, 0.85, 0.85) if back.is_pressed() else Color.WHITE)
	canvas.draw_texture_rect(SETTINGS_ART, Rect2(settings.get_rect().get_center() - extent / 2.0, extent), false,
		Color("#d6c2a5") if settings.is_pressed() else Color.WHITE)
