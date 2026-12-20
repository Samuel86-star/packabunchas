extends RefCounted

const TouchTarget := preload("res://shared/touch_target.gd")
const BACK_ART := preload("res://assets/packing-route/back.png")
const SETTINGS_ART := preload("res://assets/settings.png")
const VISUAL_SIZE := 37.0
const HIT_SIZE := 44.0
const CENTER_SPACING := 50.0
const FIRST_CENTER_X := 38.0
const VISUAL_RECT := &"nav_visual_rect"


static func route_unit(canvas: CanvasItem, safe: Rect2) -> float:
	var stretch := canvas.get_viewport().get_stretch_transform().get_scale().x
	return maxf(1.0 / maxf(stretch, 0.0001), safe.size.x / 390.0)


static func local_unit(target: Button, safe: Rect2) -> float:
	var parent := target.get_parent() as CanvasItem
	var scale := parent.get_global_transform_with_canvas().get_scale().abs().x
	return route_unit(target, safe) / maxf(scale, 0.0001)


static func place(back: TouchTarget, settings: TouchTarget, safe_left: float, center_y: float, unit: float, native_capsule := Rect2()) -> void:
	if _place_on_capsule_axis(back, settings, native_capsule):
		return
	var targets: Array[TouchTarget] = [back]
	if settings != null:
		targets.append(settings)
	var half := Vector2.ONE * HIT_SIZE * unit * 0.5
	for index in targets.size():
		var target := targets[index]
		target.remove_meta(&"wechat_icon_center")
		target.remove_meta(&"wechat_icon_size")
		var center := Vector2(safe_left + (FIRST_CENTER_X + index * CENTER_SPACING) * unit, center_y)
		target.place(Rect2(center - half, half * 2.0))
		_set_visual_rect(target, center, Vector2.ONE * VISUAL_SIZE * unit)


static func place_single(target: TouchTarget, safe_left: float, center_y: float, unit: float, native_capsule := Rect2()) -> void:
	place(target, null, safe_left, center_y, unit, native_capsule)


static func paint(canvas: CanvasItem, back: Button, settings: Button) -> void:
	paint_key(canvas, back, BACK_ART, Color(0.85, 0.85, 0.85))
	if settings != null:
		paint_key(canvas, settings, SETTINGS_ART, Color("#d6c2a5"))


static func paint_key(canvas: CanvasItem, target: Button, art: Texture2D, pressed_tint: Color) -> void:
	canvas.draw_texture_rect(art, visual_rect(target), false, pressed_tint if target.is_pressed() else Color.WHITE)


static func visual_rect(target: Button) -> Rect2:
	if target.has_meta(VISUAL_RECT):
		return target.get_meta(VISUAL_RECT) as Rect2
	var extent: Vector2 = target.get_meta(&"wechat_icon_size", Vector2.ONE * VISUAL_SIZE)
	return Rect2(visual_center(target) - extent / 2.0, extent)


static func visual_center(target: Button) -> Vector2:
	return target.get_meta(&"wechat_icon_center", target.get_rect().get_center())


static func _set_visual_rect(target: TouchTarget, center: Vector2, extent: Vector2) -> void:
	target.set_meta(VISUAL_RECT, Rect2(center - extent / 2.0, extent.abs()))


static func _place_on_capsule_axis(back: TouchTarget, settings: TouchTarget, native_capsule := Rect2()) -> bool:
	var view := back.get_viewport_rect().size
	var capsule := native_capsule if native_capsule.has_area() else WechatPlatform.capsule(view)
	if not capsule.has_area():
		return false
	var targets: Array[TouchTarget] = [back]
	if settings != null:
		targets.append(settings)
	var css := WechatPlatform.logical_scale(view)
	var safe := WechatPlatform.safe_area(view)
	var parent := back.get_parent() as CanvasItem
	var to_local := parent.get_global_transform_with_canvas().affine_inverse()
	var raw_top := WechatPlatform.raw_top(view)
	var half_hit := HIT_SIZE * css.y * 0.5
	var center_y := capsule.get_center().y
	# DevTools can put the system capsule inside the status bar. Move our
	# icons with their hit boxes instead of painting above the tappable row.
	if capsule.position.y < raw_top:
		center_y = raw_top + half_hit
	var hit_top := maxf(raw_top, center_y - half_hit)
	for index in targets.size():
		var target := targets[index]
		var center := Vector2(safe.position.x + (FIRST_CENTER_X + index * CENTER_SPACING) * css.x, center_y)
		var origin := to_local * Vector2(center.x - HIT_SIZE * css.x * 0.5, hit_top)
		target.place(Rect2(origin, to_local.basis_xform(Vector2.ONE * HIT_SIZE * css).abs()))
		var local_center := to_local * center
		var visual_size := to_local.basis_xform(Vector2.ONE * VISUAL_SIZE * css).abs()
		target.set_meta(&"wechat_icon_center", local_center)
		target.set_meta(&"wechat_icon_size", visual_size)
		_set_visual_rect(target, local_center, visual_size)
	return true
