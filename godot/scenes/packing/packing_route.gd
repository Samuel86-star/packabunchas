extends "res://scenes/route/route_map.gd"

const RailBatch := preload("res://scenes/packing/packing_route_batch.gd")
const RAIL_SPRITES_PATH := "res://wechat/packing-route-rails.png"
const MAP_CATALOG_PATH := "res://assets/packing-route/map.tres"
var STEAM := load("res://assets/packing-play/steam_puff.png") as Texture2D
var MILESTONE := load("res://assets/packing-route/milestone_pipes_lamp.png") as Texture2D
var WIDE_BERTH := load("res://assets/packing-route/berth_wide_ship.png") as Texture2D
var WIDE_WINDOW := load("res://assets/packing-route/wide_window_warm.png") as Texture2D
var BUNTING := load("res://assets/packing-route/berth_bunting.png") as Texture2D
var QUAY_AWNING := load("res://assets/packing-route/near_quay_awning.png") as Texture2D
var QUAY_BACKFILL := load("res://assets/packing-route/near_quay_backfill.png") as Texture2D
var _rail_sprites: Texture2D
var _wechat_rail_group: RefCounted
var _wechat_rail_trims: Array = []
var _wechat_additive_batch: RefCounted
var _wechat_additive_halos: Array = []
const PARALLAX := 0.045
const CHAPTER_SIZE := 6
# Keep the painted fourth-chapter quay aligned at its original world position.
const QUAY_ANCHOR := 4 * CHAPTER_SIZE
const WARM_END := 2.0 * CHAPTER_SIZE
const WARM_START := WARM_END - 3.0
const NIGHT_START := 3.0 * CHAPTER_SIZE + 1.0
const NIGHT_END := NIGHT_START + 3.0
const WIDE_START := 2.5 * CHAPTER_SIZE + 0.5
const TINT_CUTS := [WARM_START, WARM_START + 0.75, WARM_START + 1.5, WARM_START + 2.25, WARM_END,
	NIGHT_START, NIGHT_START + 0.75, NIGHT_START + 1.5, NIGHT_START + 2.25, NIGHT_END]
const WARM_DOCK := Color(1.066, 1.018, 0.953)
const NIGHT_DOCK := Color(0.871, 0.940, 0.995)
const LEFT_LAMPS := [294.0, 744.0, 1082.0, 1356.0]
const TILE_SIZE := Vector2(720.0, 1731.5)
# Centers on the 720-wide dock tile, following the painted canal and its brass fittings.
const BANK_REFLECTIONS := [34.0, 198.0, 316.0, 484.0, 585.0, 748.0, 957.0, 1165.0, 1362.0, 1596.0]
const BRASS_FITTINGS := [Vector2(646, 266), Vector2(609, 1088), Vector2(648, 1193)]

@export var berth_warm: Texture2D
@export var window_warm: Texture2D

var _layers: Array = []
var _scene_scale := 1.0
var _celebrated_level := 0
var _arrival_level := 0
var _grand_return := false
var _first_return := false
var _highest_clear := 0
var _resume_level := 0
var _detail_time := 0.0
var _entry_level := 0
var _entry_pivot := Vector2.ZERO
var _entry_progress := 0.0:
	set(value):
		_entry_progress = value
		queue_redraw()
var _return_time := 0.0:
	set(value):
		_return_time = value
		queue_redraw()
		_additive.queue_redraw()
var _dock_progress_by_tile: Dictionary[int, Vector2i] = {}
var _clear_glow := 0.0:
	set(value):
		_clear_glow = value
		queue_redraw()
var _firework_phase := 0.0:
	set(value):
		_firework_phase = value
		queue_redraw()
var _rail_phase := 0.0:
	set(value):
		_rail_phase = value
		queue_redraw()
var _arrival_glow := 0.0:
	set(value):
		_arrival_glow = value
		queue_redraw()

@onready var _return_motion: AnimationPlayer = $ReturnMotion
@onready var _entry_motion: AnimationPlayer = $EntryMotion
@onready var _additive: Node2D = $Additive


func _ready() -> void:
	super()
	_return_motion.animation_finished.connect(func(_animation: StringName):
		_stop_celebration()
		_rearm_focus())
	_entry_motion.animation_finished.connect(func(_clip: StringName): _finish_entry())
	_additive.draw.connect(_draw_additive)
	visibility_changed.connect(func():
		if not visible:
			_cancel_entry())
	set_process(false)


func load_route() -> bool:
	if not ResourceLoader.exists(MAP_CATALOG_PATH):
		return false
	var catalog := load(MAP_CATALOG_PATH) as JSON
	if catalog == null or not _valid_route_data(catalog.data):
		return false
	var layers: Array = []
	for layer: Dictionary in catalog.data.layers:
		var r: Array = layer.rect
		layers.append({"key": layer.key, "rect": Rect2(r[0], r[1], r[2], r[3]), "texture": layer.texture})
	if WechatPlatform.is_wechat() and ResourceLoader.exists(RAIL_SPRITES_PATH):
		_rail_sprites = load(RAIL_SPRITES_PATH) as Texture2D
	_layers = layers
	_levels = catalog.data.levels
	set_progress(PackedInt32Array(), 0)
	return true


static func _valid_route_data(data: Variant) -> bool:
	if not data is Dictionary or not data.get("layers") is Array or data.layers.is_empty() or not data.get("levels") is Array or data.levels.is_empty():
		return false
	var keys := {}
	for layer in data.layers:
		if not layer is Dictionary or not layer.get("key") is String or layer.key.is_empty() or keys.has(layer.key) or not layer.get("texture") is Texture2D:
			return false
		var rect: Variant = layer.get("rect")
		if not rect is Array or rect.size() != 4:
			return false
		for coordinate in rect:
			if not (coordinate is int or coordinate is float) or not is_finite(float(coordinate)):
				return false
		if rect[2] <= 0 or rect[3] <= 0:
			return false
		keys[layer.key] = true
	for index in data.levels.size():
		var level: Variant = data.levels[index]
		if not level is Dictionary or not (level.get("id") is int or level.get("id") is float) or level.id != index + 1 or not level.get("checkpoint") is bool or level.get("takeoff_tier") not in ["standard", "grand"]:
			return false
	return true


func set_progress(cleared: PackedInt32Array, resume_id: int) -> void:
	_resume_level = resume_id if resume_id not in cleared and preload("res://scenes/packing/packing_attempt.gd").resume_reachable(resume_id, cleared) else 0
	_highest_clear = 0
	for id in cleared:
		if id <= _levels.size():
			_highest_clear = maxi(id, _highest_clear)
	super(cleared, resume_id)
	if _pitch > 0.0:
		_refresh_dock_progress()


func level_state(id: int) -> StringName:
	# Keep a validated pre-reorder attempt accessible beside the first gap.
	return &"current" if id > 0 and id == _resume_level else super(id)


func celebrate_return(id: int, first_clear: bool) -> void:
	_stop_celebration()
	if not _active or id < 1 or id > _levels.size() or level_state(id) != &"complete":
		return
	var next := id + 1 if first_clear and id < _levels.size() and level_state(id + 1) == &"current" else 0
	if next > 0 and not _badge_fits(level_center(next), true):
		# Keep both badges readable on return without taking over the scroll while playing.
		var earliest := maxf(_min_offset, _world_y(id) - (_safe.end.y - 38.0 * _unit))
		var latest := minf(_max_offset, _world_y(next) - (_nav_bottom + 38.0 * _unit))
		if earliest <= latest:
			_scroll_to(clampf(_offset, earliest, latest))
	if first_clear and id == _levels.size():
		focus_current()
	if _reduced:
		return
	if first_clear and next > 0:
		_frame_return_dock(id, next)
	_celebrated_level = id
	_arrival_level = next
	_first_return = first_clear
	_grand_return = first_clear and _levels[id - 1].takeoff_tier == "grand"
	_stop_focus()
	var clip := (&"grand" if _grand_return else &"first_clear") if first_clear else &"replay"
	_return_motion.play(clip)
	_return_motion.advance(0.0)


func set_active(active: bool) -> void:
	if not active:
		_stop_celebration()
		_cancel_entry()
		_detail_time = 0.0
	super(active)
	set_process(active and not _reduced and not WechatPlatform.is_wechat())


func set_reduced_motion(reduced: bool) -> void:
	if reduced:
		_stop_celebration()
		_detail_time = 0.0
	super(reduced)
	set_process(_active and not reduced and not WechatPlatform.is_wechat())
	if reduced and _entry_level > 0:
		_finish_entry()


func _stop_celebration() -> void:
	if _celebrated_level == 0:
		return
	_return_motion.stop()
	_celebrated_level = 0
	_arrival_level = 0
	_grand_return = false
	_first_return = false
	_return_time = 0.0
	_clear_glow = 0.0
	_firework_phase = 0.0
	_rail_phase = 0.0
	_arrival_glow = 0.0


func _rearm_focus() -> void:
	if WechatPlatform.is_wechat():
		_stop_focus()
		return
	if _celebrated_level == 0 and _entry_level == 0:
		super()


func _sync_motion() -> void:
	if WechatPlatform.is_wechat():
		_stop_focus()
		_berth_motion.stop()
		_berth_gain = 0.0
		_window_gain = 0.0
		_bank_phase = 0.0
		return
	super()


func _process(delta: float) -> void:
	if _tracking or _coast != null or _entry_level > 0:
		if _detail_time != 0.0:
			_detail_time = 0.0
			queue_redraw()
		return
	_detail_time += delta
	queue_redraw()


func _gui_input(event: InputEvent) -> void:
	if _entry_level > 0:
		accept_event()
		return
	if event is InputEventMouseButton and event.pressed and event.position.y >= _nav_bottom:
		_stop_celebration()
		_detail_time = 0.0
	super(event)


func _request_level(id: int) -> void:
	_stop_celebration()
	if _reduced:
		super(id)
		return
	_entry_level = id
	_entry_pivot = level_center(id).lerp(Vector2(_safe.position.x + _safe.size.x * 0.89, level_center(id).y), 0.46)
	_entry_motion.play(&"enter")
	_entry_motion.advance(0.0)


func _finish_entry() -> void:
	var id := _entry_level
	_cancel_entry()
	if id > 0 and _active and visible:
		level_requested.emit(id)


func _cancel_entry() -> void:
	if _entry_level == 0:
		return
	_entry_level = 0
	_entry_motion.stop()
	_entry_progress = 0.0


func _draw() -> void:
	if _entry_level == 0:
		super()
		return
	var saved_safe := _safe
	var saved_metrics := Vector4(_unit, _scene_scale, _pitch, _padding)
	var saved_offset := _offset
	var zoom := 1.0 + 0.06 * pow(_entry_progress, 3.0)
	_safe.position = _entry_pivot + (_safe.position - _entry_pivot) * zoom
	_safe.size *= zoom
	_unit *= zoom
	_scene_scale *= zoom
	_pitch *= zoom
	_padding *= zoom
	_offset = saved_offset * zoom + _entry_pivot.y * (zoom - 1.0)
	_draw_map_content()
	_safe = saved_safe
	_unit = saved_metrics.x
	_scene_scale = saved_metrics.y
	_pitch = saved_metrics.z
	_padding = saved_metrics.w
	_offset = saved_offset
	draw_rect(Rect2(Vector2.ZERO, size), Color("#152b29", smoothstep(0.0, 1.0, _entry_progress)))
	_draw_header()


func _prepare_layout() -> void:
	_scene_scale = _safe.size.x / TILE_SIZE.x
	_pitch = roundf(1847.0 * _safe.size.x / (768.0 * _unit)) * 0.12 * _unit
	_padding = TILE_SIZE.y * _scene_scale * 0.12
	_refresh_dock_progress()


func _tile_phase(height: float) -> float:
	return -0.315365 - (_world_y(QUAY_ANCHOR) - _padding) / height


func _tile_for_level(id: int) -> int:
	var height := TILE_SIZE.y * _scene_scale
	return floori(_world_y(id) / height + _tile_phase(height))


func _refresh_dock_progress() -> void:
	_dock_progress_by_tile.clear()
	for id in range(1, _levels.size() + 1):
		var tile := _tile_for_level(id)
		var progress: Vector2i = _dock_progress_by_tile.get(tile, Vector2i.ZERO)
		_dock_progress_by_tile[tile] = progress + Vector2i(int(id in _cleared), 1)


func _draw_tiles() -> void:
	var height := TILE_SIZE.y * _scene_scale
	var paint_offset := _offset + _tile_phase(height) * height
	var first := floori(paint_offset / height)
	var last := ceili((paint_offset + size.y) / height)
	var current_tile := _tile_for_level(_current) if _current > 0 else -999
	var return_tile := _tile_for_level(_celebrated_level) if _first_return else -999
	for tile in range(first, last):
		var y := tile * height - paint_offset
		var progress: Vector2i = _dock_progress_by_tile.get(tile, Vector2i.ZERO)
		var ratio := float(progress.x) / maxi(1, progress.y)
		_draw_dock_tile(tile, roundf(y), roundf(y + height), ratio, tile == current_tile, tile == return_tile)


func _draw_dock_tile(tile: int, y: float, end_y: float, ratio: float, current: bool, returned: bool) -> void:
	var tile_rect := Rect2(_safe.position.x, y, TILE_SIZE.x * _scene_scale, end_y - y)
	var echo := _return_echo() if returned else 0.0
	var powered := ratio >= 1.0
	var wide := _dock_is_wide(tile)
	for layer in _layers:
		var key: String = layer.key
		var rect: Rect2 = layer.rect
		var at := Rect2(tile_rect.position + rect.position * (_scene_scale / 2.0), rect.size * (_scene_scale / 2.0))
		if _rail_sprites != null and key != "scene_tile":
			var visible_bounds := at
			if key == "rocket_fixed_body":
				visible_bounds = visible_bounds.merge(_dock_sprite(tile_rect, Vector2(541, 336.5), WIDE_BERTH))
				visible_bounds = visible_bounds.merge(_dock_sprite(tile_rect, Vector2(551, 294), BUNTING))
			elif key == "occluder_hatch_frame":
				visible_bounds = visible_bounds.grow(20.0 * _scene_scale)
			elif key == "berth_lantern_static":
				visible_bounds = visible_bounds.grow(absf(_near_shift(at.get_center().y)) + 85.0 * _scene_scale)
			if visible_bounds.end.y < 0.0 or visible_bounds.position.y > size.y:
				continue
		match key:
			"scene_tile":
				_draw_environment(layer.texture, tile_rect)
				_draw_floor_depth(tile_rect)
				if _bank_phase > 0.0:
					_draw_side_reflections(tile_rect, tile)
				_draw_night_air(tile_rect, tile)
				_draw_near_quay(tile_rect)
			"berth_lantern_static":
				var grade := _environment_tint(at.get_center().y + _offset)
				at.position.y += _near_shift(at.get_center().y)
				draw_texture_rect(layer.texture, at, false, grade)
				var halo_center := at.position + Vector2(96, 113) * (_scene_scale / 2.0)
				var glow_size := Vector2(68, 72) * _scene_scale * (1.0 + _berth_gain * 0.85)
				draw_texture_rect(_lamp_halo, Rect2(halo_center - glow_size / 2.0, glow_size), false,
					Color(grade, _berth_gain * 1.2 + echo * 0.35))
				draw_texture_rect(berth_warm, at, false, Color(grade, _berth_gain + echo * 0.34))
			"rocket_fixed_body":
				if wide:
					draw_texture_rect(WIDE_BERTH, _dock_sprite(tile_rect, Vector2(541, 336.5), WIDE_BERTH), false)
					var warmth := (0.39 + _window_gain if powered else 0.0) + 0.68 * echo
					if warmth > 0.0:
						draw_texture_rect(WIDE_WINDOW, _dock_sprite(tile_rect, Vector2(569.5, 562.5), WIDE_WINDOW),
							false, Color("#fff0c9", warmth))
				else:
					draw_texture_rect(layer.texture, at, false)
				if powered:
					_draw_bunting(tile_rect)
			"rocket_panel":
				if not wide:
					draw_texture_rect(layer.texture, at, false, Color(1, 1, 1, ratio))
			"rocket_porthole_light":
				if not wide and powered:
					draw_texture_rect(layer.texture, at, false, Color(1, 1, 1, 0.44))
			"rocket_movable_glow":
				if not wide and (powered or echo > 0.0):
					draw_texture_rect(layer.texture, at, false, Color(1, 1, 1, (0.18 if powered else 0.0) + echo * 0.34))
			"rocket_porthole_glass":
				if not wide:
					draw_texture_rect(layer.texture, at, false)
					var warmth := (0.22 + _window_gain if powered else 0.0) + 0.58 * echo
					if warmth > 0.0:
						draw_texture_rect(window_warm, at, false, Color(1, 1, 1, warmth))
			"occluder_hatch_frame":
				if powered:
					var at_window := Vector2(654.0, 589.5) if wide else Vector2(646.9, 591.6)
					_draw_window_passenger(tile_rect.position + at_window * _scene_scale)
				draw_texture_rect(layer.texture, at, false)
			_:
				draw_texture_rect(layer.texture, at, false)
	var tail := tile_rect.position + Vector2(631.0, 882.0) * _scene_scale
	if returned and _return_time <= 0.43:
		_draw_steam(tail, _return_time / 0.43, 2, 0.45)
	if current and _detail_time > 0.0:
		var puff := (fposmod(_detail_time + 4.0, 6.4) - 5.1) / 1.3
		_draw_steam(tail, puff, 3, 0.28)


func _dock_is_wide(tile: int) -> bool:
	var height := TILE_SIZE.y * _scene_scale
	var berth_world_y := (tile - _tile_phase(height)) * height + 591.6 * _scene_scale
	return _level_at(berth_world_y) >= WIDE_START


func _dock_sprite(tile: Rect2, origin: Vector2, texture: Texture2D) -> Rect2:
	return Rect2(tile.position + origin * _scene_scale, texture.get_size() * (_scene_scale / 2.0))


func _level_at(world_y: float) -> float:
	return _levels.size() - (world_y - _padding) / _pitch


func _environment_tint(world_y: float) -> Color:
	var level := _level_at(world_y)
	return Color.WHITE.lerp(WARM_DOCK, smoothstep(WARM_START, WARM_END, level)).lerp(
		NIGHT_DOCK, smoothstep(NIGHT_START, NIGHT_END, level))


func _draw_environment(texture: Texture2D, rect: Rect2) -> void:
	# The grade is evaluated in world space, so adjacent tiles share the same seam color.
	var cuts: Array[float] = [rect.position.y, rect.end.y]
	for level: float in TINT_CUTS:
		var screen_y := _padding + (_levels.size() - level) * _pitch - _offset
		if screen_y > rect.position.y and screen_y < rect.end.y:
			cuts.append(screen_y)
	cuts.sort()
	for i in range(cuts.size() - 1):
		var start := cuts[i]
		var end := cuts[i + 1]
		var a := _environment_tint(start + _offset)
		var b := _environment_tint(end + _offset)
		var y0 := (start - rect.position.y) / rect.size.y
		var y1 := (end - rect.position.y) / rect.size.y
		var points := PackedVector2Array([Vector2(rect.position.x, start), Vector2(rect.end.x, start),
			Vector2(rect.end.x, end), Vector2(rect.position.x, end)])
		var uv := PackedVector2Array([Vector2(0, y0), Vector2(1, y0), Vector2(1, y1), Vector2(0, y1)])
		draw_polygon(points, PackedColorArray([a, a, b, b]), uv, texture)


func _draw_night_air(tile: Rect2, index: int) -> void:
	if _level_at(tile.position.y + _offset) <= NIGHT_START:
		return
	var air: RefCounted = RailBatch.new() if _rail_sprites != null else null
	var sweeps: Array = []
	for i in 8:
		var t := fposmod(0.17 * i + 0.219 * index, 1.0)
		var height := fposmod(t - _detail_time * 0.008, 1.0)
		var y := tile.position.y + height * tile.size.y
		if _rail_sprites != null and (y < -16.0 * _scene_scale or y > size.y + 3.0 * _scene_scale):
			continue
		var dark := smoothstep(NIGHT_START, NIGHT_END, _level_at(y + _offset))
		var opacity := dark * 0.38 * smoothstep(0.01, 0.14, height) * (1.0 - smoothstep(0.87, 0.99, height))
		var color := Color("#ffd99a") if i % 3 != 0 else Color("#b9dace")
		var bank := 18.0 + fposmod(i * 17.6, 43.0)
		var x := tile.position.x + (bank if i % 2 == 0 else 607.0 + bank) * _scene_scale
		if air != null:
			air.disc(Vector2(x, y), 1.55 * _scene_scale, Color(color, opacity))
			if i % 2 == 0:
				var extent := Vector2(15.0 + i, 2.3) * _scene_scale
				sweeps.append([Rect2(Vector2(x, y + 9.0 * _scene_scale) - extent / 2.0, extent), Color(color, opacity * 0.79)])
		else:
			draw_circle(Vector2(x, y), 1.55 * _scene_scale, Color(color, opacity), true, -1, true)
			if i % 2 == 0:
				var extent := Vector2(15.0 + i, 2.3) * _scene_scale
				draw_texture_rect(_sweep_light, Rect2(Vector2(x, y + 9.0 * _scene_scale) - extent / 2.0, extent),
					false, Color(color, opacity * 0.79))
	if air != null:
		air.paint(self, Vector2.ZERO, -2.0, -1.0)
		for sweep in sweeps:
			draw_texture_rect(_sweep_light, sweep[0], false, sweep[1])


func _near_shift(y: float) -> float:
	return 0.0 if _reduced else (y - _safe.get_center().y) * PARALLAX


func _draw_near_quay(tile: Rect2) -> void:
	if _reduced:
		return
	var base := _dock_sprite(tile, Vector2(12, 920), QUAY_AWNING)
	var shift := _near_shift(base.get_center().y)
	if not base.grow(absf(shift)).intersects(Rect2(Vector2.ZERO, size)):
		return
	_draw_environment(QUAY_BACKFILL, base)
	base.position.y += shift
	_draw_environment(QUAY_AWNING, base)


func _draw_bunting(tile: Rect2) -> void:
	var box := _dock_sprite(tile, Vector2(551, 294), BUNTING)
	var wind := deg_to_rad(1.5) * sin(_detail_time * 1.37)
	draw_set_transform(box.get_center(), wind)
	draw_texture_rect(BUNTING, Rect2(-box.size / 2.0, box.size), false)
	draw_set_transform(Vector2.ZERO)


func _draw_floor_depth(tile: Rect2) -> void:
	var left := tile.position.x + 193.0 * _scene_scale
	var right := tile.position.x + 529.0 * _scene_scale
	var width := 29.0 * _scene_scale
	var edge := Color("#1a1210", 0.20)
	var clear := Color(edge, 0.0)
	_draw_gradient(Rect2(left, tile.position.y, width, tile.size.y), edge, clear, clear, edge)
	_draw_gradient(Rect2(right - width, tile.position.y, width, tile.size.y), clear, edge, edge, clear)
	var boundary := level_center(_highest_clear).y if _highest_clear > 0 else size.y + 180.0 * _scene_scale
	var half_band := 90.0 * _scene_scale
	var dark := Color("#142c30", 0.10)
	var fill := Rect2(left, tile.position.y, right - left, maxf(0.0, minf(tile.end.y, boundary - half_band) - tile.position.y))
	draw_rect(fill, dark)
	var top := maxf(tile.position.y, boundary - half_band)
	var bottom := minf(tile.end.y, boundary + half_band)
	if bottom > top:
		var a := Color(dark, dark.a * (boundary + half_band - top) / (half_band * 2.0))
		var b := Color(dark, dark.a * (boundary + half_band - bottom) / (half_band * 2.0))
		_draw_gradient(Rect2(left, top, right - left, bottom - top), a, a, b, b)
	for mark: float in LEFT_LAMPS:
		var y := tile.position.y + mark * _scene_scale
		if y < boundary - half_band or y < -45.0 or y > size.y + 45.0:
			continue
		var strength := smoothstep(boundary - half_band, boundary + half_band, y)
		var center := Vector2(tile.position.x + 202.0 * _scene_scale, y + 8.0 * _scene_scale)
		var spread := Vector2(129.0, 95.0) * _scene_scale
		draw_texture_rect(_lamp_halo, Rect2(center - spread * Vector2(0.26, 0.5), spread), false,
			Color("#ecc188", strength * (0.13 + 0.21 * _berth_gain)))
		var supply_light := Vector2(tile.position.x + 120.0 * _scene_scale, y + 44.0 * _scene_scale)
		var halo := Vector2(16.0, 13.0) * _scene_scale
		draw_texture_rect(_lamp_halo, Rect2(supply_light - halo / 2.0, halo), false, Color("#ffd896", 0.37 * strength))


func _draw_gradient(box: Rect2, a: Color, b: Color, c: Color, d: Color) -> void:
	var points := PackedVector2Array([box.position, Vector2(box.end.x, box.position.y), box.end, Vector2(box.position.x, box.end.y)])
	draw_polygon(points, PackedColorArray([a, b, c, d]))


func _draw_window_passenger(center: Vector2) -> void:
	center.y += sin(_detail_time * 1.4) * _scene_scale
	var tint := Color("#3d270f", 0.25)
	draw_circle(center + Vector2(-5.0, 0.0) * _scene_scale, 7.0 * _scene_scale, tint, true, -1, true)
	draw_circle(center + Vector2(7.0, 4.0) * _scene_scale, 5.0 * _scene_scale, tint, true, -1, true)


func _return_echo() -> float:
	var end := 0.55 if _grand_return else 0.36
	return smoothstep(0.0, 0.09, _return_time) * (1.0 - smoothstep(0.12, end, _return_time))


func _frame_return_dock(id: int, next: int) -> void:
	var height := TILE_SIZE.y * _scene_scale
	var window_world_y := (_tile_for_level(id) - _tile_phase(height)) * height + 591.6 * _scene_scale
	var window_y := window_world_y - _offset
	var aimed_y := clampf(window_y, _nav_bottom + 26.0 * _unit, _safe.end.y - 26.0 * _unit)
	if is_equal_approx(window_y, aimed_y):
		return
	var lower_badge := _world_y(id) + 36.0 * _unit
	var upper_badge := _world_y(next if next > 0 else id) - 34.0 * _unit
	var earliest := maxf(_min_offset, lower_badge - _safe.end.y)
	var latest := minf(_max_offset, upper_badge - _nav_bottom)
	if earliest <= latest:
		_scroll_to(clampf(_offset + window_y - aimed_y, earliest, latest))


func _draw_steam(origin: Vector2, phase: float, amount: int, opacity: float) -> void:
	if phase < 0.0 or phase >= 1.0:
		return
	for i in amount:
		var age := clampf((phase - i * 0.12), 0.0, 1.0)
		var visible_puff := smoothstep(0.0, 0.21, age) * (1.0 - smoothstep(0.39, 0.86, age))
		if visible_puff <= 0.0:
			continue
		var direction := -1.0 if i % 2 == 0 else 1.0
		var at := origin + Vector2(direction * (6.0 + i * 3.0 + age * 24.0), age * 23.0 + i * 4.0) * _scene_scale
		var extent := Vector2(25.0 + i * 2.0, 13.0) * lerpf(0.65, 1.35, age) * _scene_scale
		draw_texture_rect(STEAM, Rect2(at - extent * 0.5, extent), false, Color("#ffedce", visible_puff * opacity))


func _draw_side_reflections(tile_rect: Rect2, tile: int) -> void:
	var envelope := smoothstep(0.0, 0.12, _bank_phase) * (1.0 - smoothstep(0.87, 1.0, _bank_phase))
	for index in BANK_REFLECTIONS.size():
		var phase := TAU * (_bank_phase + 0.137 * index + 0.163 * tile)
		var amount := pow(maxf(0.0, sin(phase)), 2.0) * envelope
		if amount < 0.01:
			continue
		var y: float = BANK_REFLECTIONS[index] + 4.0 * cos(phase)
		for row in range(3):
			var width := lerpf(12.0, 26.0, amount) - row * 3.0
			var center := tile_rect.position + Vector2(29.0 + row * 2.0, y + row * 4.0) * _scene_scale
			var extent := Vector2(width, 2.7 - row * 0.45) * _scene_scale
			draw_texture_rect(_sweep_light, Rect2(center - extent / 2.0, extent), false,
				Color(1, 0.95, 0.83, amount * (0.84 - row * 0.22)))
	for index in BRASS_FITTINGS.size():
		var phase := _bank_phase + 0.24 * index + 0.13 * tile
		var amount := pow(maxf(0.0, sin(TAU * phase)), 4.0) * envelope
		if amount < 0.01:
			continue
		var center: Vector2 = tile_rect.position + BRASS_FITTINGS[index] * _scene_scale
		var extent := Vector2(34.0, 4.2) * _scene_scale
		draw_texture_rect(_sweep_light, Rect2(center - extent / 2.0, extent), false, Color(1, 0.92, 0.82, amount * 0.65))


func _rail_spine(a: Vector2, b: Vector2) -> PackedVector2Array:
	var spine := PackedVector2Array()
	var bend := Vector2(0, (b.y - a.y) * 0.49)
	for index in range(17):
		spine.append(a.bezier_interpolate(a + bend, b - bend, b, float(index) / 16.0))
	return spine


func _draw_rail(a: Vector2, b: Vector2, reached: bool, powered: bool, guide: bool) -> void:
	var spine := _rail_spine(a, b)
	var angle := -atan(1.5 * (b.x - a.x) / (0.765 * (b.y - a.y)))
	if _rail_sprites != null:
		_wechat_append_rail_sprite(a, b, reached)
		_wechat_rail_trims.append([(a + b) / 2.0, angle, (2 if powered else 1) if reached else 0])
		if guide:
			_draw_path_hint(spine)
		return
	var shadow := Transform2D(0, Vector2(0, _unit)) * spine
	_draw_rail_pass(shadow, Color("#44302585"), 17.1)
	_draw_rail_pass(spine, Color("#af825a" if reached else "#746e66"), 15.2)
	_draw_rail_pass(spine, Color("#876145" if reached else "#605b55"), 11.1)
	_draw_rail_pass(spine, Color("#674937" if reached else "#494641"), 5.55)
	for side in [-1, 1]:
		var edge := Transform2D(0, Vector2(side * 4.65 * _unit, 0)) * spine
		_draw_rail_pass(edge, Color("#c29764" if reached else "#74726b"), 2.4)
		_draw_rail_pass(edge, Color("#e3bb85" if reached else "#918b80"), 0.72)
	draw_set_transform((a + b) / 2.0, angle, Vector2.ONE * _unit)
	_draw_trim(Vector2.ZERO, (2 if powered else 1) if reached else 0, 1, Color(1, 1, 1, _navigation_fade((a.y + b.y) / 2.0)))
	draw_set_transform(Vector2.ZERO)
	if guide:
		_draw_path_hint(spine)


func _path_reached(lower: int) -> bool:
	if lower == _celebrated_level and _arrival_level > 0 and _rail_phase < 0.98:
		return false
	return super(lower)


func _draw_map_content() -> void:
	if _rail_sprites == null:
		super()
		return
	draw_rect(Rect2(Vector2.ZERO, size), Color("#283636"))
	_draw_tiles()
	_draw_paths()
	_wechat_draw_badges(_wechat_visible_levels())


func _draw_paths() -> void:
	if _rail_sprites != null:
		_wechat_rail_group = RailBatch.new()
		_wechat_rail_trims.clear()
		var ids := _wechat_visible_levels()
		for id in range(ids.x, mini(ids.y + 1, _levels.size())):
			var center := level_center(id)
			var above := level_center(id + 1)
			if center.y >= -80.0 * _unit and above.y <= size.y + 80.0 * _unit:
				_draw_rail(above, center, _path_reached(id), id + 1 == _current, id == _current)
		_wechat_rail_group.paint(self, Vector2.ZERO, _nav_y + 15.0 * _unit, _nav_bottom, _rail_sprites)
		for item in _wechat_rail_trims:
			draw_set_transform(item[0], item[1], Vector2.ONE * _unit)
			_draw_trim(Vector2.ZERO, item[2], 1, Color(1, 1, 1, _navigation_fade(item[0].y)))
		draw_set_transform(Vector2.ZERO)
	else:
		super()
	if _arrival_level == 0 or _rail_phase <= 0.0 or _rail_phase >= 0.98:
		return
	var path := _rail_spine(level_center(_celebrated_level), level_center(_arrival_level))
	var end := clampi(ceili(_rail_phase * (path.size() - 1)), 1, path.size() - 1)
	var pulse: RefCounted = RailBatch.new() if _rail_sprites != null else null
	for side in [-1.0, 1.0]:
		var shift := Vector2(side * 4.65, 0) * _unit
		for i in range(1, end + 1):
			var at := path[i] + shift
			var fade := _navigation_fade(at.y)
			if pulse != null:
				pulse.stroke(PackedVector2Array([path[i - 1] + shift, at]), Color("#c29b68", fade), 2.6 * _unit)
				if i % 2 == 0 and fade > 0.0:
					pulse.disc(at, 1.55 * _unit, Color("#e8bc79", fade))
			else:
				draw_line(path[i - 1] + shift, at, Color("#c29b68", fade), 2.6 * _unit, true)
				if i % 2 == 0 and fade > 0.0:
					draw_circle(at, 1.55 * _unit, Color("#e8bc79", fade), true, -1, true)
	if pulse != null:
		pulse.paint(self, Vector2.ZERO, -2.0, -1.0)


func _draw_additive() -> void:
	if _rail_sprites != null:
		_wechat_additive_batch = RailBatch.new()
		_wechat_additive_halos.clear()
		_collect_additive()
		for item in _wechat_additive_halos:
			_additive.draw_texture_rect(_lamp_halo, item[0], false, item[1])
		_wechat_additive_batch.paint(_additive, Vector2.ZERO, -2.0, -1.0)
		_wechat_additive_batch = null
		return
	_collect_additive()


func _collect_additive() -> void:
	if _grand_return and _firework_phase > 0.0 and _firework_phase < 1.0:
		_draw_firework(level_center(_celebrated_level), -1.0 if _celebrated_level % 2 == 1 else 1.0)
	if _arrival_level == 0 or _rail_phase <= 0.0 or _rail_phase >= 1.0:
		return
	var spine := _rail_spine(level_center(_celebrated_level), level_center(_arrival_level))
	var length := 0.0
	for i in range(1, spine.size()):
		length += spine[i - 1].distance_to(spine[i])
	var inset := minf(32.0 * _unit, length * 0.38)
	var front := lerpf(inset, length - inset, _rail_phase)
	var strength := smoothstep(0.0, 0.13, _rail_phase) * (1.0 - smoothstep(0.83, 1.0, _rail_phase))
	for side: float in [-1.0, 1.0]:
		var shift := Vector2(side * 4.65, 0) * _unit
		for i in range(8):
			var from := _point_on_path(spine, maxf(inset, front - (i + 1) * 3.3 * _unit)) + shift
			var to := _point_on_path(spine, maxf(inset, front - i * 3.3 * _unit)) + shift
			var alpha := strength * _navigation_fade(to.y) * (1.0 - i / 8.0)
			_add_line(from, to, Color("#ffaf51", alpha * 0.27), 4.6 * _unit)
			_add_line(from, to, Color("#ffe3a0", alpha * 0.51), 1.7 * _unit)


func _unlock_start() -> float:
	return 1.20 if _grand_return else 0.73


func _badge_display_state(id: int) -> StringName:
	if id == _arrival_level and _return_time < _unlock_start():
		return &"locked_checkpoint" if _levels[id - 1].checkpoint else &"locked"
	return super(id)


func _draw_milestone(id: int, center: Vector2) -> void:
	var state := level_state(id)
	var visibility := _navigation_fade(center.y)
	var base := Rect2(center - Vector2(64, 21) * _unit, Vector2(128, 42) * _unit)
	var lit := 1.0 if state == &"complete" else (0.47 + 0.53 * _berth_gain if state == &"current" else 0.0)
	if id == _celebrated_level and _grand_return:
		lit += _return_echo() * 0.52
	draw_texture_rect_region(MILESTONE, base, Rect2(0, 0, 256, 84), Color(1, 1, 1, visibility))
	if lit > 0.0:
		draw_texture_rect_region(MILESTONE, base, Rect2(0, 84, 256, 84), Color(1, 1, 1, minf(lit, 1.0) * visibility))
		for side in [-1.0, 1.0]:
			_return_halo(center + Vector2(side * 55, -3) * _unit, 11.5, lit * visibility * 0.36)


func _draw_badge(id: int, center: Vector2) -> void:
	var strength := _clear_glow if id == _celebrated_level else (_arrival_glow if id == _arrival_level else 0.0)
	var glow := strength * _navigation_fade(center.y)
	if glow > 0.0:
		_return_halo(center, 47.0, glow * 0.70)
	if _levels[id - 1].checkpoint:
		_draw_milestone(id, center)
	var saved_resume := _resume
	_resume = id == _resume_level
	super(id, center)
	_resume = saved_resume
	if glow > 0.0:
		draw_arc(center, 29.8 * _unit, 0, TAU, 48, Color("#f7b966", glow * 0.82), 2.4 * _unit, true)
	if id == _celebrated_level and _first_return and _return_time < 0.32:
		_draw_clear_stamp(center)
	if id == _arrival_level:
		var unlock := (_return_time - _unlock_start()) / 0.19
		if unlock >= 0.0 and unlock < 1.0:
			_draw_unlock(center, unlock)


func _draw_clear_stamp(center: Vector2) -> void:
	var t := clampf((_return_time - 0.055) / 0.25, 0.0, 1.0)
	var bounce := lerpf(0.85, 1.0, t) + 0.19 * sin(PI * t)
	var at := center + Vector2(22.7, 20.1) * _unit
	draw_set_transform(at, 0.0, Vector2.ONE * _unit * bounce)
	# Isolated latch crop from the same 2× finished badge atlas.
	draw_texture_rect_region(trim, Rect2(-8, -5.5, 16, 11), Rect2(125.4, 115.2, 32, 22),
		Color(1, 1, 1, _navigation_fade(center.y) * sin(PI * t)))
	draw_set_transform(Vector2.ZERO)


func _draw_unlock(center: Vector2, t: float) -> void:
	var at := center + Vector2(23, 22 - 4.0 * sin(PI * t)) * _unit
	draw_set_transform(at, deg_to_rad(12.0) * t, Vector2.ONE * _unit)
	draw_texture_rect_region(trim, Rect2(-6, -6, 12, 13), Rect2(514, 118, 24, 26),
		Color(1, 1, 1, (1.0 - t) * _navigation_fade(center.y)))
	draw_set_transform(Vector2.ZERO)


func _return_halo(center: Vector2, radius: float, alpha: float) -> void:
	var half := Vector2.ONE * radius * _unit
	draw_texture_rect(_lamp_halo, Rect2(center - half, half * 2.0), false, Color("#fff1ce", alpha))


func _additive_halo(center: Vector2, radius: float, alpha: float) -> void:
	var half := Vector2.ONE * radius * _unit
	if _wechat_additive_batch != null:
		_wechat_additive_halos.append([Rect2(center - half, half * 2.0), Color("#fff1ce", alpha)])
		return
	_additive.draw_texture_rect(_lamp_halo, Rect2(center - half, half * 2.0), false, Color("#fff1ce", alpha))


func _add_line(from: Vector2, to: Vector2, color: Color, width: float) -> void:
	if _wechat_additive_batch != null:
		_wechat_additive_batch.stroke(PackedVector2Array([from, to]), color, width)
	else:
		_additive.draw_line(from, to, color, width, true)


func _add_disc(at: Vector2, radius: float, color: Color) -> void:
	if _wechat_additive_batch != null:
		_wechat_additive_batch.disc(at, radius, color)
	else:
		_additive.draw_circle(at, radius, color, true, -1.0, true)


func _draw_firework(center: Vector2, side: float) -> void:
	var reach := 34.0 if _grand_return else 23.0
	var anchor := center + Vector2(side * (reach + 11.0), -55.0) * _unit
	anchor.y = maxf(anchor.y, _nav_bottom + (reach + 7.0) * _unit)
	var fuse := 0.24
	if _firework_phase < fuse:
		var origin := center + Vector2(side * 17.0, -13.0) * _unit
		origin.y = maxf(origin.y, anchor.y + 13.0 * _unit)
		var travel := _firework_phase / fuse
		var head := origin.lerp(anchor, travel)
		var tail := origin.lerp(anchor, maxf(0.0, travel - 0.24))
		var opacity := smoothstep(0.0, 0.25, travel) * _navigation_fade(head.y)
		_add_line(tail, head, Color("#ffcc7e", opacity), 1.7 * _unit)
		_additive_halo(head, 7.0, opacity * 0.44)
		_add_disc(head, 2.0 * _unit, Color("#fff0b8", opacity))
		return
	var age := inverse_lerp(fuse, 1.0, _firework_phase)
	var count := 14 if _grand_return else 9
	var flare := (1.0 - smoothstep(0.0, 0.56, age)) * _navigation_fade(anchor.y)
	_additive_halo(anchor, reach * 0.85, flare * 0.31)
	# Bright stars lead the burst, followed by short warm streaks and lingering embers.
	var delay := [0.0, 0.075, 0.17]
	var speed := [1.0, 0.78, 0.55]
	var span := [9.0, 5.0, 0.0]
	for i in range(count):
		var group := i % 3
		var onset: float = delay[group] + 0.035 * sin(i * 2.6)
		var travel := clampf((age - onset) / (1.0 - onset), 0.0, 1.0)
		var direction := Vector2.from_angle(TAU * i / count + 0.23 * sin(2.1 * i))
		var velocity: float = speed[group] * (0.82 + 0.18 * cos(i * 2.4))
		var distance := reach * velocity * (1.0 - pow(1.0 - travel, 2.1))
		var head := anchor + (direction * distance + Vector2(0, (8.0 + group * 2.0) * travel * travel)) * _unit
		var fade_start := 0.38 + 0.11 * group + 0.06 * sin(i * 3.1)
		var opacity := smoothstep(0.0, 0.11, travel) * (1.0 - smoothstep(fade_start, 1.0, travel))
		opacity *= _navigation_fade(head.y)
		if opacity <= 0.0:
			continue
		var radius := lerpf(4.0 if _grand_return else 3.25, 1.0, travel) * _unit
		if group < 2:
			var trail: float = span[group] * (0.77 + 0.23 * cos(i * 2.9)) * (1.0 - travel)
			var tail := head - direction * minf(distance * 0.8, trail) * _unit
			_add_line(tail, head, Color("#eda45b", opacity * 0.58), 1.5 * _unit)
			_add_line(tail.lerp(head, 0.60), head, Color("#ffda82", opacity * 0.78), 0.9 * _unit)
		_additive_halo(head, radius / _unit + 2.0, opacity * 0.25)
		match group:
			0:
				_draw_firework_star(head, radius, direction, Color("#fff0c3", opacity))
			1:
				_draw_firework_star(head, radius * 0.66, direction, Color("#ffce7c", opacity * 0.87))
			2:
				_add_disc(head, radius * 0.39, Color("#eeb76b", opacity * 0.84))


func _draw_firework_star(at: Vector2, radius: float, direction: Vector2, color: Color) -> void:
	var points := PackedVector2Array()
	for i in 8:
		var width := radius if i % 4 == 0 else radius * (0.73 if i % 2 == 0 else 0.29)
		points.append(at + direction.rotated(i * PI * 0.25) * width)
	if _wechat_additive_batch != null:
		_wechat_additive_batch.polygon(points, color)
	else:
		_additive.draw_colored_polygon(points, color)


func _wechat_visible_levels() -> Vector2i:
	var lower := _levels.size() - (_offset + size.y + 80.0 * _unit - _padding) / _pitch
	var upper := _levels.size() - (_offset - 80.0 * _unit - _padding) / _pitch
	return Vector2i(clampi(floori(lower), 1, _levels.size()), clampi(ceili(upper), 1, _levels.size()))


func _wechat_draw_badges(ids: Vector2i) -> void:
	for id in range(ids.x, ids.y + 1):
		var center := level_center(id)
		var strength := _clear_glow if id == _celebrated_level else (_arrival_glow if id == _arrival_level else 0.0)
		if strength > 0.0:
			_return_halo(center, 47.0, strength * _navigation_fade(center.y) * 0.70)
		if _levels[id - 1].checkpoint:
			_draw_milestone(id, center)
	for id in range(ids.x, ids.y + 1):
		var center := level_center(id)
		var state := _badge_display_state(id)
		var visibility := smoothstep(_nav_y + 36.0 * _unit, _nav_y + 52.0 * _unit, center.y)
		if visibility <= 0.0 or center.y > size.y + 80.0 * _unit:
			continue
		var tint := Color(Color(0.90, 0.90, 0.90) if id == _pressed_id else Color.WHITE, visibility)
		draw_texture_rect_region(trim, Rect2(center - Vector2(48, 43) * _unit, Vector2(96, 96) * _unit),
			Rect2(STATES.find(state) * 192, 0, 192, 192), tint)
	draw_set_transform(Vector2.ZERO)
	for id in range(ids.x, ids.y + 1):
		var center := level_center(id)
		var state := _badge_display_state(id)
		var visibility := smoothstep(_nav_y + 36.0 * _unit, _nav_y + 52.0 * _unit, center.y)
		if visibility <= 0.0 or center.y > size.y + 80.0 * _unit:
			continue
		_wechat_text(title_font, str(id), center, Vector2.ZERO, 26 if state == &"current" else 24,
			Color(Color("#392819") if state == &"complete" else Color("#ffefc8"), visibility))
		if state == &"current":
			_wechat_text(body_font, "继续" if id == _resume_level else "出发", center, Vector2(0, 40.4), 12, Color(Color("#4d3526"), visibility))
	draw_set_transform(Vector2.ZERO)
	var rings := RailBatch.new()
	for id in [_celebrated_level, _arrival_level]:
		if id <= 0:
			continue
		var center := level_center(id)
		var strength := _clear_glow if id == _celebrated_level else _arrival_glow
		if strength > 0.0:
			rings.ring(center, 29.8 * _unit, Color("#f7b966", strength * _navigation_fade(center.y) * 0.82), 2.4 * _unit)
	rings.paint(self, Vector2.ZERO, -2.0, -1.0)
	for id in [_celebrated_level, _arrival_level]:
		if id <= 0:
			continue
		var center := level_center(id)
		if id == _celebrated_level and _first_return and _return_time < 0.32:
			_draw_clear_stamp(center)
		if id == _arrival_level:
			var unlock := (_return_time - _unlock_start()) / 0.19
			if unlock >= 0.0 and unlock < 1.0:
				_draw_unlock(center, unlock)
	draw_set_transform(Vector2.ZERO)


func _wechat_text(font: Font, text: String, origin: Vector2, at: Vector2, font_size: int, ink: Color) -> void:
	var screen_scale := get_global_transform_with_canvas().get_scale().x * get_viewport().get_stretch_transform().get_scale().x
	var raster := maxf(2.0, ceilf(_unit * screen_scale))
	var pixels := roundi(font_size * raster)
	var width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x
	var baseline := (font.get_ascent(pixels) - font.get_descent(pixels)) / 2.0
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE * (_unit / raster))
	draw_string(font, origin * (raster / _unit) + at * raster + Vector2(-width / 2.0, baseline),
		text, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, ink)


func _wechat_append_rail_sprite(a: Vector2, b: Vector2, reached: bool) -> void:
	var normalized_width := _safe.size.x / _unit
	var variant := clampi(roundi((normalized_width - 320.0) / 10.0), 0, 7)
	var reference_width := 320.0 + variant * 10.0
	var reference_pitch := roundf(1847.0 * reference_width / 768.0) * 0.12
	var scale := Vector2(absf(b.x - a.x) / (reference_width * 0.15), (b.y - a.y) / reference_pitch)
	var box := Rect2(Vector2(minf(a.x, b.x), a.y) - Vector2(12, 12) * scale, Vector2(83, 137) * scale)
	if b.x < a.x:
		box.position.x = a.x + 12.0 * scale.x - box.size.x
	var uv := Rect2(float(int(reached)) * 0.5, variant / 8.0, 0.5, 1.0 / 8.0)
	var cuts: Array[float] = [box.position.y, box.end.y]
	for cut in [_nav_y + 15.0 * _unit, (_nav_y + 15.0 * _unit + _nav_bottom) * 0.5, _nav_bottom]:
		if cut > box.position.y and cut < box.end.y:
			cuts.append(cut)
	cuts.sort()
	for index in range(cuts.size() - 1):
		var top := (cuts[index] - box.position.y) / box.size.y
		var bottom := (cuts[index + 1] - box.position.y) / box.size.y
		_wechat_rail_group.quad(Rect2(box.position.x, cuts[index], box.size.x, cuts[index + 1] - cuts[index]),
			Rect2(uv.position.x, uv.position.y + top * uv.size.y, uv.size.x, (bottom - top) * uv.size.y), Color.WHITE, b.x < a.x)


func wechat_has_motion() -> bool:
	return _tracking or _coast != null or _entry_motion.is_playing() or _return_motion.is_playing()
