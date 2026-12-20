extends Control

signal station_requested(route: StringName)
signal settings_requested

const TouchTarget := preload("res://shared/touch_target.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const CanvasText := preload("res://shared/canvas_text.gd")

# Placements from art/ui/home/lobby-plaques/plaques.js on the 720 × 1280 core.
# Font size and local vertical offset fit the approved Godot inner face.
const PLAQUES := [
	["星讯编织", Rect2(134.52, 313.49, 136.05, 66.68), Vector2(201.02, 348), 21, 0.118, -2.0],
	["拼合星图", Rect2(489.17, 315.78, 136.82, 54.42), Vector2(556.43, 345.10), 21, -0.022, -1.0],
	["陨石立交", Rect2(251.46, 541.13, 198.73, 57.49), Vector2(350.83, 570.25), 25, 0.0, -3.0],
	["船舱拼装", Rect2(148.28, 807.09, 247.64, 81.25), Vector2(245.35, 849.99), 30, 0.04, -4.0],
	["星港编队", Rect2(520.51, 914.40, 170.45, 72.05), Vector2(605.73, 952.38), 27, -0.027, 0.0],
]
# The approved hit areas follow the whole station, including its plaque.
const ROUTES := [&"signal", &"chart", &"bridge", &"packing", &"convoy"]
# Release visibility is independent of the artwork slots and saved station IDs.
const HIDDEN_ROUTES := [&"bridge"]
const PLOT_BOUNDS := [
	Rect2(8, 245, 304, 243), Rect2(434, 197, 278, 291), Rect2(55, 510, 611, 181),
	Rect2(8, 740, 414, 395), Rect2(444, 846, 268, 314),
]
const PACKING := 3
const SWEEP_START := 2.0
const SWEEP_PERIOD := 6.0
const SWEEP_DURATION := 1.10
const INK := Color("#332015")
const PACKING_INK := Color("#381b0c")
const ARROW_GAP := 5.0
const ARROW_WIDTH := 5.0
const TAG_FONT_SIZE := 22.0
const TAG_HEIGHT := 32.0
const PRESS_SCALE := 0.97
const PRESS_RETURN := 0.14
# Tag centers share the plaque lettering axis. Convoy hangs below its plate.
const TAG_TOPS := [298.0, 301.0, 512.0, 789.0, 965.0]
const TAG_FASTENERS := [334.0, 335.0, 550.0, 827.0, 0.0]
# In the introductory layout the plaque lifts one tag height. The building
# and its hit area stay fixed. Each top follows the lower lip of its plaque.
const SUBTITLES := {&"signal": "连卡读信", &"chart": "轻松拼画", &"packing": "巧思登船", &"convoy": "画轨发车"}
const SUBTITLE_TOPS := [338.0, 331.0, 0.0, 837.0, 943.0]
const SUBTITLE_SIZE := Vector2(120, 36)
const SUBTITLE_FONT_SIZE := 24.0
# Leave space between the plaque chevron and tag tip, inside the existing hit area.
const START_BOUNDS := Rect2(318, 828, 102, 39)
const RECOMMEND_BOUNDS := Rect2(334, 832, 61, 31)


@export var lettering: Font
@export var badge_lettering: Font
@export var finished_plates: Array[Texture2D]
@export var face_masks: Array[Texture2D]
@export var packing_amber: Texture2D
@export var motion_scene: PackedScene

@onready var _packing_plate: TextureRect = $PackingPlaque
@onready var _packing_finish := _packing_plate.material as ShaderMaterial

var motion: Node2D
var _settings_hit: Button
var _station_hits: Array[Button] = []
var _plaque_surfaces: Array[TextureRect] = []
var _sweep := -1.0
var _reduced_feedback := false
var _press_amounts: Array[float] = []
var _held: Array[bool] = []
var _rebounds: Array[Tween] = []
var _station_progress: Dictionary = {}
var _unplayed: Array[StringName] = []
var packing_recommended := true


func _ready() -> void:
	for index in ROUTES.size():
		_place_plaque_surface(index)
		var target := TouchTarget.new(PLAQUES[index][0])
		target.visible = ROUTES[index] not in HIDDEN_ROUTES
		target.disabled = not target.visible
		add_child(target)
		target.place(PLOT_BOUNDS[index])
		target.pressed.connect(func(): station_requested.emit(ROUTES[index]))
		_station_hits.append(target)
		_press_amounts.append(0.0)
		_held.append(false)
		_rebounds.append(null)
		target.button_down.connect(_set_station_press.bind(index, true))
		target.button_up.connect(_set_station_press.bind(index, false))
		target.mouse_exited.connect(_set_station_press.bind(index, false))
		target.gui_input.connect(_track_station_drag.bind(index))
	_apply_recommendation()
	_settings_hit = TouchTarget.new("设置")
	_settings_hit.name = "SettingsHit"
	add_child(_settings_hit)
	_settings_hit.pressed.connect(func(): settings_requested.emit())
	_settings_hit.draw.connect(func(): $Settings.modulate.a = 0.90 if _settings_hit.is_pressed() else 1.0)
	visibility_changed.connect(func():
		if not is_visible_in_tree():
			for index in ROUTES.size():
				_reset_station_press(index))


func _place_plaque_surface(index: int) -> void:
	var surface := _packing_plate
	if index != PACKING:
		surface = TextureRect.new()
		surface.show_behind_parent = true
		surface.mouse_filter = Control.MOUSE_FILTER_IGNORE
		surface.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		surface.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		var finish := ShaderMaterial.new()
		finish.shader = _packing_finish.shader
		finish.set_shader_parameter(&"sweep", -1.0)
		finish.set_shader_parameter(&"face_mask", face_masks[index])
		surface.material = finish
		add_child(surface)
	else:
		_packing_finish.set_shader_parameter(&"face_mask", face_masks[index])
	var bounds: Rect2 = PLAQUES[index][1]
	surface.texture = finished_plates[index]
	surface.visible = ROUTES[index] not in HIDDEN_ROUTES
	surface.position = bounds.position + _plaque_offset(index)
	surface.size = bounds.size
	surface.pivot_offset = _plaque_center(index) - surface.position
	_plaque_surfaces.append(surface)


func prepare_motion(stage: Control, backdrop: TextureRect, reduced: bool, meteor_seed: int) -> void:
	motion = motion_scene.instantiate()
	stage.add_child(motion)
	stage.move_child(motion, backdrop.get_index() + 1)
	motion.sampled.connect(_sample_focus_sweep)
	motion.configure(backdrop.texture, reduced, meteor_seed)


func set_journey(stations: Dictionary, recommended: bool, unplayed: Array[StringName] = []) -> void:
	_station_progress = stations
	_unplayed = unplayed
	packing_recommended = recommended
	for index in _plaque_surfaces.size():
		_plaque_surfaces[index].position = PLAQUES[index][1].position + _plaque_offset(index)
	_apply_recommendation()
	queue_redraw()


func recommendation_text() -> String:
	return "推荐" if packing_recommended else ""


func recommendation_bounds() -> Rect2:
	return Rect2(RECOMMEND_BOUNDS.position + _plaque_offset(PACKING), RECOMMEND_BOUNDS.size) if packing_recommended else Rect2()


func _apply_recommendation() -> void:
	if _station_hits.size() > PACKING:
		_station_hits[PACKING].accessibility_description = recommendation_text()
	if is_instance_valid(_packing_finish) and finished_plates.size() == ROUTES.size():
		_packing_plate.texture = packing_amber if packing_recommended else finished_plates[PACKING]
		_apply_sweep()


func _apply_sweep() -> void:
	_packing_finish.set_shader_parameter(&"sweep", _sweep if packing_recommended else -1.0)


func set_reduced_feedback(reduced: bool) -> void:
	if _reduced_feedback != reduced:
		_reduced_feedback = reduced
		for index in ROUTES.size():
			_stop_rebound(index)
			_apply_press(1.0 if _held[index] else 0.0, index)


func _sample_focus_sweep(seconds: float, reduced: bool) -> void:
	set_reduced_feedback(reduced)
	var progress := (fposmod(seconds, SWEEP_PERIOD) - SWEEP_START) / SWEEP_DURATION
	var next := smoothstep(0.0, 1.0, progress) if not reduced and progress >= 0.0 and progress < 1.0 else -1.0
	if next != _sweep:
		_sweep = next
		_apply_sweep()


func station_tag_text(station: StringName) -> String:
	if station in HIDDEN_ROUTES:
		return ""
	return _station_progress.get(station, {}).get("label", "")


func station_tag_bounds(station: StringName) -> Rect2:
	var index := ROUTES.find(station)
	var copy := station_tag_text(station)
	if index < 0 or copy.is_empty():
		return Rect2()
	var text_width := CanvasText.width(badge_lettering, copy, TAG_FONT_SIZE, CanvasText.raster(self))
	var width := maxf(58.0, text_width + 20.0)
	return Rect2(Vector2(_plaque_center(index).x - width * 0.5, TAG_TOPS[index]), Vector2(width, TAG_HEIGHT))


func station_subtitle_text(station: StringName) -> String:
	if station not in _unplayed or _station_progress.has(station):
		return ""
	return SUBTITLES.get(station, "")


func station_subtitle_bounds(station: StringName) -> Rect2:
	if station_subtitle_text(station).is_empty():
		return Rect2()
	var index := ROUTES.find(station)
	return Rect2(Vector2(_plaque_center(index).x - SUBTITLE_SIZE.x * 0.5, SUBTITLE_TOPS[index]), SUBTITLE_SIZE)


func place_menu(center: Vector2, _diameter: float, tap_size: float, native_capsule := Rect2()) -> void:
	var unit := tap_size / NavKeys.HIT_SIZE
	NavKeys.place_single(_settings_hit, center.x - NavKeys.FIRST_CENTER_X * unit, center.y, unit, native_capsule)
	var visual := NavKeys.visual_rect(_settings_hit)
	$Settings.position = visual.position
	$Settings.size = visual.size


func set_return_reveal(packing: float = 1.0, others: float = 1.0) -> void:
	# The finish shader reads vertex alpha. Use the same alpha for every drawn detail.
	for index in _plaque_surfaces.size():
		_plaque_surfaces[index].modulate.a = clampf(packing if index == PACKING else others, 0.0, 1.0)
	queue_redraw()


func set_interaction(enabled: bool) -> void:
	_settings_hit.disabled = not enabled
	for index in _station_hits.size():
		_station_hits[index].disabled = not enabled or not _station_hits[index].visible
		if not enabled:
			_reset_station_press(index)


func _plaque_offset(index: int) -> Vector2:
	return Vector2.ZERO if station_subtitle_text(ROUTES[index]).is_empty() else Vector2.UP * TAG_HEIGHT


func _plaque_center(index: int) -> Vector2:
	var plaque: Array = PLAQUES[index]
	return plaque[2] + Vector2(0, plaque[5]).rotated(plaque[4]) + _plaque_offset(index)


func _track_station_drag(event: InputEvent, index: int) -> void:
	var target := _station_hits[index]
	if event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
		var inside := Rect2(Vector2.ZERO, target.size).has_point(event.position)
		_set_station_press(index, target.is_pressed() and inside)


func _set_station_press(index: int, held: bool) -> void:
	held = held and not _station_hits[index].disabled
	if held == _held[index]:
		return
	_held[index] = held
	_stop_rebound(index)
	if held or _reduced_feedback or not is_visible_in_tree():
		_apply_press(1.0 if held else 0.0, index)
	else:
		var rebound := create_tween().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		_rebounds[index] = rebound
		rebound.tween_method(_apply_press.bind(index), _press_amounts[index], 0.0, PRESS_RETURN)


func _stop_rebound(index: int) -> void:
	if _rebounds[index] != null:
		_rebounds[index].kill()
		_rebounds[index] = null


func _reset_station_press(index: int) -> void:
	_held[index] = false
	_stop_rebound(index)
	if _press_amounts[index] > 0.0:
		_apply_press(0.0, index)


func _apply_press(amount: float, index: int) -> void:
	_press_amounts[index] = amount
	var scale_factor := 1.0 if _reduced_feedback else lerpf(1.0, PRESS_SCALE, amount)
	var surface := _plaque_surfaces[index]
	surface.scale = Vector2.ONE * scale_factor
	(surface.material as ShaderMaterial).set_shader_parameter(&"press", amount)
	queue_redraw()


func _press_transform(index: int) -> Transform2D:
	var scale_factor := _plaque_surfaces[index].scale.x
	return Transform2D(0.0, Vector2.ONE * scale_factor, 0.0, _plaque_center(index) * (1.0 - scale_factor))


func _draw() -> void:
	for index in PLAQUES.size():
		var station: StringName = ROUTES[index]
		var alpha := _plaque_surfaces[index].modulate.a
		if station in HIDDEN_ROUTES or alpha <= 0.0:
			continue
		var ink := PACKING_INK if index == PACKING and packing_recommended else INK
		_draw_plaque_lettering(index, Color(ink, alpha))
		var bounds := station_tag_bounds(station)
		if bounds.has_area():
			_draw_progress_tag(index, bounds, station_tag_text(station), alpha)
		else:
			bounds = station_subtitle_bounds(station)
			if bounds.has_area():
				_draw_subtitle(index, bounds, station_subtitle_text(station), alpha)
		if index == PACKING and packing_recommended:
			_draw_recommendation(alpha)
	draw_set_transform_matrix(Transform2D.IDENTITY)


func _draw_subtitle(index: int, bounds: Rect2, copy: String, alpha: float) -> void:
	var pressed := _press_transform(index)
	draw_set_transform_matrix(pressed)
	var face := StyleBoxFlat.new()
	face.bg_color = Color("#4c3225", alpha).lightened(0.08 * _press_amounts[index])
	face.border_color = Color("#c3985f", alpha)
	face.set_border_width_all(2)
	face.set_corner_radius_all(6)
	face.corner_radius_bottom_left = 11
	face.corner_radius_bottom_right = 11
	face.shadow_color = Color("#130b09", 0.65 * alpha)
	face.shadow_size = 3
	face.shadow_offset = Vector2(0, 2)
	draw_style_box(face, bounds)
	# Raster at the final size. Downsampling a 48 px glyph to 11 px loses
	# individual strokes on the 320-wide canvas.
	var physical := CanvasText.physical_transform(self)
	var center := pressed * bounds.get_center()
	var pixels := maxi(1, roundi(SUBTITLE_FONT_SIZE * physical.get_scale().x))
	var ink := CanvasText.ink_bounds(badge_lettering, copy, pixels)
	var origin := physical.affine_inverse() * (physical * center - ink.get_center())
	CanvasText.draw_pixel_aligned(self, badge_lettering, copy, origin, pixels, Color("#fff0ce", alpha), physical)


func _draw_progress_tag(index: int, bounds: Rect2, copy: String, alpha: float) -> void:
	var press_transform := _press_transform(index)
	draw_set_transform_matrix(press_transform)
	var pressure := _press_amounts[index]
	var face := StyleBoxFlat.new()
	face.bg_color = Color("#24473f", alpha).lerp(Color("#535945", alpha), 0.16 * pressure)
	face.border_color = Color("#b99558", alpha).lerp(Color("#e5b970", alpha), 0.16 * pressure)
	face.set_border_width_all(1)
	face.set_corner_radius_all(4)
	face.shadow_color = Color(0.08, 0.05, 0.025, 0.30 * alpha)
	face.shadow_size = 1
	face.shadow_offset = Vector2(0, 1)
	# Above-mounted tags fasten to the plaque below instead of floating in
	# the bridge deck / roof gap. Lower mounts overlap the bottom copper lip.
	var fastening_y: float = TAG_FASTENERS[index]
	if fastening_y > 0.0:
		for x in [bounds.get_center().x - 13, bounds.get_center().x + 13]:
			draw_line(Vector2(x, bounds.end.y - 3), Vector2(x, fastening_y),
				Color("#634728", alpha), 3.0, true)
			draw_line(Vector2(x - 0.4, bounds.end.y - 3), Vector2(x - 0.4, fastening_y),
				Color("#bc9354", alpha), 1.2, true)
	draw_style_box(face, bounds)
	# A restrained enamel lip, with two bronze fasteners on the tag ends.
	draw_line(bounds.position + Vector2(5, 2), Vector2(bounds.end.x - 5, bounds.position.y + 2),
		Color("#597064", 0.75 * alpha), 0.7, true)
	for x in [bounds.position.x + 6, bounds.end.x - 6]:
		var rivet := Vector2(x, bounds.get_center().y)
		draw_circle(rivet, 2.2, Color("#513b24", alpha), true, -1.0, true)
		draw_circle(rivet - Vector2(0, 0.3), 1.5, Color("#b18a50", alpha), true, -1.0, true)
		draw_circle(rivet - Vector2(0.4, 0.7), 0.55, Color("#ddbc7d", alpha), true, -1.0, true)
	_draw_tag_text(press_transform, bounds.get_center(), copy, TAG_FONT_SIZE, Color("#fff0ce", alpha))


func _draw_recommendation(alpha: float) -> void:
	var pressed := _press_transform(PACKING)
	var bounds := recommendation_bounds()
	var center := bounds.get_center()
	var tip := bounds.position.x
	var far := bounds.end.x
	var neck := tip + 8.0
	var top := bounds.position.y
	var bottom := bounds.end.y
	var points := PackedVector2Array([Vector2(tip, center.y), Vector2(neck, top),
		Vector2(far - 3, top), Vector2(far, top + 3), Vector2(far, bottom - 3),
		Vector2(far - 3, bottom), Vector2(neck, bottom)])
	draw_set_transform_matrix(pressed)
	draw_colored_polygon(points, Color("#ecc181", alpha).darkened(0.1 * _press_amounts[PACKING]))
	points.append(points[0])
	draw_polyline(points, Color("#664427", alpha), 1.8, true)
	draw_line(Vector2(neck, top + 2.5), Vector2(far - 4, top + 2.5), Color("#fff0c8", alpha), 1.0, true)
	draw_circle(Vector2(tip + 5, center.y), 1.8, Color("#795331", alpha), true, -1, true)
	_draw_tag_text(pressed, center + Vector2(3, 0), recommendation_text(), TAG_FONT_SIZE, Color(INK, alpha))


func _draw_tag_text(pressed: Transform2D, center: Vector2, copy: String, font_size: float, color: Color) -> void:
	var density := CanvasText.raster(self)
	var pixels := roundi(font_size * density)
	var ink := CanvasText.ink_bounds(badge_lettering, copy, pixels)
	draw_set_transform_matrix(pressed * Transform2D(0.0, Vector2.ONE / density, 0.0, center))
	draw_string(badge_lettering, -ink.get_center(), copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels,
		color)


func _draw_plaque_lettering(index: int, ink: Color) -> void:
	var plaque: Array = PLAQUES[index]
	var pixels: int = plaque[3] * 2
	var angle: float = plaque[4]
	var center := _plaque_center(index)
	var pressed := _press_transform(index)
	var arrow_gap := 4.0 if index == 0 else ARROW_GAP
	var width := lettering.get_string_size(plaque[0], HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x * 0.5
	var left := -(width + arrow_gap + ARROW_WIDTH) * 0.5
	var baseline := (lettering.get_ascent(pixels) - lettering.get_descent(pixels)) * 0.5
	draw_set_transform_matrix(pressed * Transform2D(angle, Vector2(0.5, 0.5), 0.0, center))
	draw_string(lettering, Vector2(left * 2, baseline), plaque[0], HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, ink)
	draw_set_transform_matrix(pressed * Transform2D(angle, center))
	var arrow := left + width + arrow_gap
	draw_polyline(PackedVector2Array([Vector2(arrow, -4.5), Vector2(arrow + ARROW_WIDTH, 0),
		Vector2(arrow, 4.5)]), ink, 2.35, true)
