extends RefCounted

const TouchTarget := preload("res://shared/touch_target.gd")
const BACK_ART := preload("res://assets/packing-route/back.png")
const SETTINGS_ART := preload("res://assets/settings.png")


static func place(back: TouchTarget, settings: TouchTarget, safe_left: float, center_y: float, unit: float, spacing := 50.0) -> void:
	if _place_on_capsule_axis(back, settings, spacing):
		return
	var half := Vector2.ONE * 22.0 * unit
	back.place(Rect2(Vector2(safe_left + 38.0 * unit, center_y) - half, half * 2.0))
	settings.place(Rect2(Vector2(safe_left + (38.0 + spacing) * unit, center_y) - half, half * 2.0))


static func paint(canvas: CanvasItem, back: Button, settings: Button, unit: float, visual := 37.0) -> void:
	var extent := Vector2.ONE * visual * unit
	canvas.draw_texture_rect(BACK_ART, Rect2(visual_center(back) - extent / 2.0, extent), false,
		Color(0.85, 0.85, 0.85) if back.is_pressed() else Color.WHITE)
	canvas.draw_texture_rect(SETTINGS_ART, Rect2(visual_center(settings) - extent / 2.0, extent), false,
		Color("#d6c2a5") if settings.is_pressed() else Color.WHITE)


static func _place_on_capsule_axis(back: TouchTarget, settings: TouchTarget, spacing: float) -> bool:
	var view := back.get_viewport_rect().size
	var capsule := WechatPlatform.capsule(view)
	if not capsule.has_area():
		return false
	var css := WechatPlatform.logical_scale(view)
	var safe := WechatPlatform.safe_area(view)
	var parent := back.get_parent() as CanvasItem
	var to_local := parent.get_global_transform_with_canvas().affine_inverse()
	var hit_top := maxf(WechatPlatform.raw_top(view), capsule.get_center().y - 22.0 * css.y)
	for index in 2:
		var target: TouchTarget = back if index == 0 else settings
		var center := Vector2(safe.position.x + (38.0 + index * spacing) * css.x, capsule.get_center().y)
		var origin := to_local * Vector2(center.x - 22.0 * css.x, hit_top)
		target.place(Rect2(origin, to_local.basis_xform(Vector2(44, 44) * css)))
		target.set_meta(&"wechat_icon_center", to_local * center)
	return true


static func visual_center(target: Button) -> Vector2:
	return target.get_meta(&"wechat_icon_center", target.get_rect().get_center())
