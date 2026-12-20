extends Control

signal back_requested
signal level_activated(id: int)
signal level_requested(id: int)
signal menu_requested

const TouchTarget := preload("res://shared/touch_target.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const STATES := [&"complete", &"current", &"locked", &"locked_checkpoint"]
@export var station_title := "船舱拼装"
@export var title_font: Font
@export var body_font: Font
@export var trim: Texture2D

@onready var _focus_motion: AnimationPlayer = $FocusMotion
@onready var _berth_motion: AnimationPlayer = $BerthMotion

var _levels: Array = []
var _cleared := PackedInt32Array()
var _current := 0
var _resume := false

var _safe := Rect2()
var _unit := 1.0
var _pitch := 0.0
var _padding := 0.0
var _min_offset := 0.0
var _max_offset := 0.0
var _offset := 0.0
var _nav_y := 49.0
var _nav_bottom := 112.0
var _capsule_present := false
var _native_capsule := Rect2()
var _header: GradientTexture2D
var _back: TouchTarget
var _menu: TouchTarget
var _badge_face := PackedVector2Array()
var _tag_face := PackedVector2Array([Vector2(-22, 35), Vector2(22, 35), Vector2(22, 46.5), Vector2(-22, 46.5)])
var _sweep_light: GradientTexture2D
var _lamp_halo: GradientTexture2D

var _active := false
var _reduced := false
var _focus_gain := 0.0:
	set(value):
		if _focus_gain != value:
			_focus_gain = value
			queue_redraw()
var _focus_sweep := 0.0:
	set(value):
		if _focus_sweep != value:
			_focus_sweep = value
			if _focus_gain > 0.0:
				queue_redraw()
var _berth_gain := 0.0:
	set(value):
		if _berth_gain != value:
			_berth_gain = value
			queue_redraw()
var _window_gain := 0.0:
	set(value):
		if _window_gain != value:
			_window_gain = value
			queue_redraw()
var _bank_phase := 0.0:
	set(value):
		if _bank_phase != value:
			_bank_phase = value
			queue_redraw()
var _tracking := false
var _dragging := false
var _press_point := Vector2.ZERO
var _press_offset := 0.0
var _release_speed := 0.0
var _last_move := 0
var _pressed_id := 0
var _coast: Tween


func _ready() -> void:
	if WechatPlatform.is_wechat():
		if title_font != null:
			title_font = title_font.duplicate() as Font
		if body_font != null:
			body_font = body_font.duplicate() as Font
	for index in range(48):
		_badge_face.append(Vector2.from_angle(TAU * index / 48.0) * 28.1)
	var beam := Gradient.new()
	beam.offsets = PackedFloat32Array([0.0, 0.29, 0.47, 0.58, 0.78, 1.0])
	beam.colors = PackedColorArray([
		Color(1, 0.81, 0.48, 0), Color(1, 0.82, 0.53, 0.28), Color(1, 0.93, 0.73, 0.94),
		Color(1, 0.97, 0.84), Color(1, 0.86, 0.57, 0.39), Color(1, 0.81, 0.48, 0),
	])
	_sweep_light = GradientTexture2D.new()
	_sweep_light.width = 96
	_sweep_light.height = 2
	_sweep_light.gradient = beam
	var halo := Gradient.new()
	halo.offsets = PackedFloat32Array([0.0, 0.35, 0.72, 1.0])
	halo.colors = PackedColorArray([Color("#fff0ae"), Color("#ffc36bb3"), Color("#ffa64c4d"), Color("#ffa64c00")])
	_lamp_halo = GradientTexture2D.new()
	_lamp_halo.fill = GradientTexture2D.FILL_RADIAL
	_lamp_halo.fill_from = Vector2(0.5, 0.5)
	_lamp_halo.fill_to = Vector2(1.0, 0.5)
	_lamp_halo.gradient = halo
	_header = GradientTexture2D.new()
	_header.width = 1
	_header.height = 128
	_header.fill_to = Vector2(0, 1)
	var shade := Gradient.new()
	shade.offsets = PackedFloat32Array([0.0, 0.40, 0.73, 1.0])
	shade.colors = PackedColorArray([Color("#111e1fa3"), Color("#111e1fc4"), Color("#111e1f57"), Color("#101d1e00")])
	_header.gradient = shade
	_back = TouchTarget.new("返回大厅")
	_back.name = "Back"
	add_child(_back)
	_back.pressed.connect(func(): back_requested.emit())
	_back.draw.connect(queue_redraw)
	_menu = TouchTarget.new("设置")
	_menu.name = "Menu"
	add_child(_menu)
	_menu.pressed.connect(func(): menu_requested.emit())
	_menu.draw.connect(queue_redraw)
	visibility_changed.connect(func():
		_cancel_gesture()
		_sync_motion())



# The route consumes confirmed completion and a validated resume target.
# Browsing and tapping a node only emit requests and never write progress.
func set_progress(cleared: PackedInt32Array, resume_id: int) -> void:
	_cleared = cleared.duplicate()
	_current = 0
	for level in _levels:
		var id := int(level.id)
		if id not in _cleared:
			_current = id
			break
	_resume = resume_id > 0 and resume_id == _current
	_stop_focus()
	_rearm_focus()
	queue_redraw()


func fit(safe: Rect2, unit: float) -> void:
	var at_bottom := _pitch > 0.0 and is_equal_approx(_offset, _max_offset)
	var focus := _offset + _focus_y() if _pitch > 0.0 else 0.0
	var old_pitch := _pitch
	var old_top := _world_y(_levels.size()) if not _levels.is_empty() else 0.0
	_cancel_gesture()
	_safe = safe
	_unit = unit
	_prepare_layout()
	var capsule := _native_capsule if _native_capsule.has_area() else WechatPlatform.capsule(size)
	_capsule_present = capsule.has_area()
	_nav_y = capsule.get_center().y if _capsule_present else safe.position.y + 49.0 * unit
	_nav_bottom = maxf(safe.position.y + 38.0 * unit, _nav_y + 63.0 * unit)
	_min_offset = _world_y(_levels.size()) - (_nav_bottom + 36.0 * unit)
	# The lowest badge's action tag extends 50 units below its center.
	_max_offset = maxf(_min_offset, _world_y(1) - (safe.end.y - 64.0 * unit))
	NavKeys.place(_back, _menu, safe.position.x, _nav_y, unit, _native_capsule)
	var anchor := _world_y(_levels.size())
	if old_pitch > 0.0:
		anchor += (focus - old_top) * _pitch / old_pitch
	# Keep the first departure tag visible when the host updates its insets.
	_scroll_to(_max_offset if at_bottom else anchor - _focus_y())
	_rearm_focus()


func set_native_capsule(bounds: Rect2) -> void:
	if _native_capsule == bounds:
		return
	_native_capsule = bounds
	if _safe.has_area() and not _levels.is_empty():
		fit(_safe, _unit)


func _prepare_layout() -> void:
	pass


func open(reduced: bool) -> void:
	focus_current()
	show()
	set_reduced_motion(reduced)


func focus_current() -> void:
	var id := _current if _current > 0 else int(_levels.back().id)
	_scroll_to(_world_y(id) - _focus_y())
	_rearm_focus()


## Scroll to an accessible node without changing route progression.
func focus_level(id: int) -> void:
	if id < 1 or id > _levels.size() or level_state(id) not in [&"current", &"complete"]:
		return
	_scroll_to(_world_y(id) - _focus_y())
	_rearm_focus()


func set_active(active: bool) -> void:
	# Modal and lifecycle changes terminate the gesture without activating a node.
	_active = active
	if not active:
		_cancel_gesture()
	mouse_filter = Control.MOUSE_FILTER_STOP if active else Control.MOUSE_FILTER_IGNORE
	_back.disabled = not active
	_menu.disabled = not active
	_sync_motion()


func set_reduced_motion(reduced: bool) -> void:
	if _reduced != reduced:
		_reduced = reduced
		_cancel_gesture()
	_sync_motion()


func ambient_motion_active() -> bool:
	return _active and not _reduced and is_visible_in_tree()


func _sync_motion() -> void:
	if ambient_motion_active():
		if not _berth_motion.is_playing():
			_berth_motion.play(&"ambient_idle")
		_rearm_focus()
	else:
		_stop_focus()
		_berth_motion.stop()
		_berth_gain = 0.0
		_window_gain = 0.0
		_bank_phase = 0.0


func _stop_focus() -> void:
	_focus_motion.stop()
	_focus_gain = 0.0
	_focus_sweep = 0.0


func _rearm_focus() -> void:
	if not ambient_motion_active() or _tracking or _coast != null or _current == 0:
		return
	if not _badge_fits(level_center(_current), true):
		_stop_focus()
	elif not _focus_motion.is_playing():
		_focus_motion.play(&"focus_hint")


func level_state(id: int) -> StringName:
	if id < 1 or id > _levels.size():
		return &"unavailable"
	if id in _cleared:
		return &"complete"
	if id == _current:
		return &"current"
	return &"locked_checkpoint" if _levels[id - 1].checkpoint else &"locked"


func level_center(id: int) -> Vector2:
	var lane := 0.425 if id % 2 == 1 else 0.575
	return Vector2(_safe.position.x + _safe.size.x * lane, _world_y(id) - _offset)


func _focus_y() -> float:
	return roundf(_safe.position.y + _safe.size.y * 0.57)


func _world_y(id: int) -> float:
	return _padding + (_levels.size() - id) * _pitch


func _scroll_to(value: float) -> void:
	_offset = clampf(value, _min_offset, _max_offset)
	queue_redraw()


func _cancel_gesture() -> void:
	_tracking = false
	_dragging = false
	_pressed_id = 0
	if _coast != null:
		_coast.kill()
		_coast = null
	queue_redraw()


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		_handle_press(event)
	elif event is InputEventMouseMotion and _tracking:
		var delta: Vector2 = event.position - _press_point
		if delta.length() >= 7.0 * _unit:
			_dragging = true
		if _dragging:
			_pressed_id = 0
			_scroll_to(_press_offset - delta.y)
			_release_speed = -event.velocity.y
			_last_move = Time.get_ticks_msec()
		accept_event()


func _handle_press(event: InputEventMouseButton) -> void:
	if event.is_canceled():
		_cancel_gesture()
		_rearm_focus()
		accept_event()
		return
	if event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN] and event.pressed:
		_cancel_gesture()
		_stop_focus()
		var direction := -1.0 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0
		_scroll_to(_offset + direction * _pitch * maxf(0.2, event.factor))
		_rearm_focus()
		accept_event()
	elif event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			if event.position.y < _nav_bottom or event.position.y > _safe.end.y:
				return
			_cancel_gesture()
			_tracking = true
			_stop_focus()
			_press_point = event.position
			_press_offset = _offset
			_release_speed = 0.0
			_pressed_id = _hit_level(event.position)
			queue_redraw()
		elif _tracking:
			var target := _hit_level(event.position) if not _dragging and event.position.distance_to(_press_point) < 7.0 * _unit else 0
			var activate := target > 0 and target == _pressed_id
			var coast := _dragging and not _reduced and Time.get_ticks_msec() - _last_move < 110
			_cancel_gesture()
			if coast:
				var distance := clampf(_release_speed * 0.16, -2 * _pitch, 2 * _pitch)
				var destination := clampf(_offset + distance, _min_offset, _max_offset)
				if not is_equal_approx(destination, _offset):
					_coast = create_tween()
					_coast.tween_method(_scroll_to, _offset, destination, 0.22).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
					_coast.finished.connect(func():
						_coast = null
						_rearm_focus())
			if activate:
				if level_state(target) in [&"current", &"complete"]:
					level_activated.emit(target)
				_request_level(target)
			_rearm_focus()
		accept_event()


func _request_level(id: int) -> void:
	level_requested.emit(id)


func _badge_fits(center: Vector2, current: bool) -> bool:
	var below := 50.0 if current else 34.0
	return center.y - 34.0 * _unit >= _nav_bottom and center.y + below * _unit <= _safe.end.y


func _hit_level(point: Vector2) -> int:
	for level in _levels:
		var id := int(level.id)
		var state := level_state(id)
		if state not in [&"current", &"complete"]:
			continue
		var center := level_center(id)
		if not _badge_fits(center, state == &"current"):
			continue
		var relative := (point - center) / _unit
		if Rect2(-26, -26, 52, 52).has_point(relative) or (state == &"current" and Rect2(-28, 32, 56, 18).has_point(relative)):
			return id
	return 0


func _draw() -> void:
	if _levels.is_empty() or _pitch <= 0.0:
		return
	_draw_map_content()
	_draw_header()


func _draw_map_content() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("#283636"))
	_draw_tiles()
	_draw_paths()
	for id in range(1, _levels.size() + 1):
		var center := level_center(id)
		if center.y >= -80.0 * _unit and center.y <= size.y + 80.0 * _unit:
			_draw_badge(id, center)


func _draw_tiles() -> void:
	pass


func _draw_paths() -> void:
	for id in range(1, _levels.size()):
		var center := level_center(id)
		var above := level_center(id + 1)
		if center.y >= -80.0 * _unit and above.y <= size.y + 80.0 * _unit:
			_draw_rail(above, center, _path_reached(id), id + 1 == _current, id == _current)


func _path_reached(lower: int) -> bool:
	return lower in _cleared and (lower + 1 in _cleared or lower + 1 == _current)


func _draw_rail(_above: Vector2, _below: Vector2, _reached: bool, _powered: bool, _guide: bool) -> void:
	pass


func _draw_path_hint(path: PackedVector2Array, visibility := Callable()) -> void:
	# Paths run from the next badge to the current badge. Start the light
	# just after the rim sweep begins, with room at both ends for the faces.
	if _focus_gain <= 0.0 or _focus_sweep <= 0.20 or _focus_sweep >= 0.98:
		return
	var total := 0.0
	for i in range(1, path.size()):
		total += path[i - 1].distance_to(path[i])
	var inset := 32.0 * _unit
	if total < inset * 2.0 + 4.0 * _unit:
		return
	var progress := inverse_lerp(0.20, 0.98, _focus_sweep)
	var head := lerpf(total - inset, inset, progress)
	var opacity := _focus_gain * smoothstep(0.0, 0.16, progress) * (1.0 - smoothstep(0.80, 1.0, progress))
	for sample in range(4, -1, -1):
		var at := _point_on_path(path, minf(head + float(sample) * 3.0 * _unit, total - inset))
		var light := opacity * _navigation_fade(at.y)
		if visibility.is_valid():
			light *= float(visibility.call(at))
		if light <= 0.01:
			continue
		if sample == 0:
			var radius := 8.5 * _unit
			draw_texture_rect(_lamp_halo, Rect2(at - Vector2.ONE * radius, Vector2.ONE * radius * 2.0),
				false, Color(1.0, 0.95, 0.84, light * 0.61))
		draw_circle(at, (2.15 - sample * 0.26) * _unit,
			Color(1.0, 0.89, 0.66, light * (1.0 - sample * 0.20)), true, -1.0, true)


func _point_on_path(path: PackedVector2Array, distance: float) -> Vector2:
	for i in range(1, path.size()):
		var step := path[i - 1].distance_to(path[i])
		if distance <= step:
			return path[i - 1].move_toward(path[i], distance)
		distance -= step
	return path[-1]


func _navigation_fade(y: float) -> float:
	return smoothstep(_nav_y + 15.0 * _unit, _nav_bottom, y)


func _draw_rail_pass(line: PackedVector2Array, ink: Color, width: float) -> void:
	if line[0].y >= _nav_bottom:
		draw_polyline(line, ink, width * _unit, true)
	else:
		var colors := PackedColorArray()
		for point in line:
			colors.append(Color(ink, ink.a * _navigation_fade(point.y)))
		draw_polyline_colors(line, colors, width * _unit, true)


func _draw_trim(center: Vector2, column: int, row: int, tint := Color.WHITE) -> void:
	draw_texture_rect_region(trim, Rect2(center - Vector2(48, 43), Vector2(96, 96)),
		Rect2(column * 192, row * 192, 192, 192), tint)


func _draw_badge(id: int, center: Vector2) -> void:
	var state := _badge_display_state(id)
	var current := state == &"current"
	var visibility := smoothstep(_nav_y + 36.0 * _unit, _nav_y + 52.0 * _unit, center.y)
	if visibility <= 0.0:
		return
	var tint := Color(Color(0.90, 0.90, 0.90) if id == _pressed_id else Color.WHITE, visibility)
	draw_set_transform(center, 0, Vector2.ONE * _unit)
	_draw_trim(Vector2.ZERO, STATES.find(state), 0, tint)
	if current and _focus_gain > 0.0:
		_draw_current_sweep()
	_text_center(title_font, str(id), center, Vector2.ZERO, 26 if current else 24,
		Color(Color("#392819") if state == &"complete" else Color("#ffefc8"), visibility))
	if current:
		_text_center(body_font, "继续" if _resume else "出发", center, Vector2(0, 40.4), 12, Color(Color("#4d3526"), visibility))
	draw_set_transform(Vector2.ZERO)


func _badge_display_state(id: int) -> StringName:
	return level_state(id)


func _draw_current_sweep() -> void:
	# The enamel stays dark enough for the light numerals. The action tag
	# takes the brighter pass, slightly after the circular badge.
	var face_center := lerpf(-45.0, 45.0, _focus_sweep)
	_draw_sweep_band(_badge_face, face_center, 28.0, 0.23)
	var rim_angle := lerpf(deg_to_rad(180), deg_to_rad(360), _focus_sweep)
	var rim_fade := smoothstep(0.0, 0.17, _focus_sweep) * (1.0 - smoothstep(0.83, 1.0, _focus_sweep))
	draw_arc(Vector2.ZERO, 28.6, rim_angle - 0.27, rim_angle + 0.27, 16,
		Color(1, 0.72, 0.37, 0.6 * _focus_gain * rim_fade), 3.1, true)
	draw_arc(Vector2.ZERO, 28.6, rim_angle - 0.21, rim_angle + 0.21, 16,
		Color(1, 0.96, 0.76, 0.98 * _focus_gain * rim_fade), 1.45, true)
	var tag_progress := clampf((_focus_sweep - 0.18) / 0.82, 0.0, 1.0)
	_draw_sweep_band(_tag_face, lerpf(-34.0, 34.0, tag_progress), 23.0, 0.90, 40.4)


func _draw_sweep_band(outline: PackedVector2Array, at: float, width: float, opacity: float, pivot_y := 0.0) -> void:
	var uv := PackedVector2Array()
	for point in outline:
		uv.append(Vector2((point.x + (point.y - pivot_y) * 0.28 - at) / width + 0.5, 0.5))
	draw_colored_polygon(outline, Color(1, 1, 1, opacity * _focus_gain), uv, _sweep_light)


func _draw_header() -> void:
	draw_texture_rect(_header, Rect2(0, 0, size.x, _nav_bottom), false)
	NavKeys.paint(self, _back, _menu)
	# Keep the approved optical center. Native Godot has no WeChat capsule.
	var title_at := Vector2(_safe.get_center().x if _capsule_present else _safe.get_center().x + 4.0 * _unit, _nav_y)
	_text_center(title_font, station_title, title_at, Vector2(0, 1), 17, Color("#162223"))
	_text_center(title_font, station_title, title_at, Vector2.ZERO, 17, Color("#f2e7cc"))
	draw_set_transform(Vector2.ZERO)


func _text_center(font: Font, text: String, origin: Vector2, at: Vector2, font_size: int, ink: Color) -> void:
	# Rasterize at the display scale (with a 2× minimum) before applying the
	# canvas transform, so desktop previews don't magnify phone-size glyphs.
	var screen_scale := get_global_transform_with_canvas().get_scale().x * get_viewport().get_stretch_transform().get_scale().x
	var raster := maxf(2.0, ceilf(_unit * screen_scale))
	var pixels := roundi(font_size * raster)
	var width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x
	var baseline := (font.get_ascent(pixels) - font.get_descent(pixels)) / 2.0
	draw_set_transform(origin, 0.0, Vector2.ONE * (_unit / raster))
	draw_string(font, at * raster + Vector2(-width / 2.0, baseline), text, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, ink)
