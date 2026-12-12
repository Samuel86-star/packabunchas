extends "res://scenes/route/route_map.gd"

signal album_requested

const AlbumPaper := preload("res://shared/paper_dialog.gd")
# Isolated paper tag in column five of the chart badge atlas (the 出发 plate).
const CHART_DEPART_TAG := Rect2(807, 148, 114, 37)
const ALBUM_CARD := Rect2(8, 6, 68, 58)
const ALBUM_TAG := Rect2(2, 63, 80, 23)
const CanvasText := preload("res://shared/canvas_text.gd")
const SIGNAL_RETURN_MOTION := preload("res://scenes/route/signal_return.tres")

# Coordinates in the original tiles. The reference role is level 18 in the
# approval proof. Changing progress or section length never moves these slots.
const BRIDGE_SLOTS := [
	Vector2(360, 37), Vector2(509, 340), Vector2(322, 410), Vector2(105, 837),
	Vector2(718, 863), Vector2(444, 1240), Vector2(355, 1514), Vector2(435, 1735),
]
const BRIDGE_BENDS := [
	[Vector2(432, 120), Vector2(488, 218), Vector2(509, 280)],
	[Vector2(460, 365), Vector2(399, 394)],
	[Vector2(301, 421), Vector2(212, 422), Vector2(112, 435), Vector2(104, 485), Vector2(104, 744)],
	[Vector2(147, 844), Vector2(174, 875), Vector2(188, 900), Vector2(201, 913), Vector2(219, 919),
		Vector2(605, 919), Vector2(650, 918), Vector2(681, 883), Vector2(699, 865)],
	[Vector2(746, 912), Vector2(748, 949), Vector2(724, 982), Vector2(708, 1029), Vector2(688, 1091),
		Vector2(672, 1140), Vector2(626, 1154), Vector2(574, 1156), Vector2(528, 1166), Vector2(477, 1201)],
	[], [], [],
]
const BRIDGE_COVER := Vector2(219, 777)
# Start on the main deck. The repeated bank-to-bank crossing begins after
# the introductory section, using the original slots from then on.
const BRIDGE_START := [Vector2(442, 1110), Vector2(387, 786)]
const BRIDGE_START_BENDS := [
	[Vector2(396, 909), Vector2(422, 1030)],
	[Vector2(344, 525), Vector2(379, 680)],
]
const ART_ANCHORS := {&"signal": 1003.0, &"chart": 875.0, &"convoy": 1551.48}
const EDGE_RIPPLES := [
	Vector3(11, 150, 11), Vector3(27, 160, 9), Vector3(18, 172, 14), Vector3(29, 184, 12),
	Vector3(13, 196, 13), Vector3(24, 205, 14), Vector3(16, 218, 10), Vector3(29, 229, 8),
]

var station_key: StringName
var _album_entry: TouchTarget
var _album_font: Font
var _album_picture: Texture2D
var _album_picture_id := 0
var _album_pressure := 0.0
var _album_tween: Tween
var _chart_available := PackedInt32Array()
var _chart_progress_configured := false
var _tile: Texture2D
var _cover: Texture2D
var _scene_scale := 1.0
var _tile_height := 0.0
var _origins: Array[float] = []
var _bridge_last_playable := 0
var _signal_return_id := 0
var _bridge_return_id := 0
var _convoy_return_id := 0
var _signal_return_motion: AnimationPlayer
var _signal_return_consumed: Dictionary = {}
var _return_clear_glow := 0.0:
	set(value):
		_return_clear_glow = value
		queue_redraw()
var _return_path_phase := 0.0:
	set(value):
		_return_path_phase = value
		queue_redraw()
var _return_arrival_glow := 0.0:
	set(value):
		_return_arrival_glow = value
		queue_redraw()


func _sync_motion() -> void:
	if WechatPlatform.is_wechat():
		_stop_focus()
		_berth_motion.stop()
		_berth_gain = 0.0
		_window_gain = 0.0
		_bank_phase = 0.0
		return
	super()


func load_station(key: StringName, catalog: JSON) -> void:
	station_key = key
	station_title = catalog.data.title
	_levels = catalog.data.levels
	_tile = catalog.data.tile
	trim = catalog.data.badges
	_cover = catalog.data.get("cover")
	if key != &"chart" and _album_entry != null:
		_reset_album_press()
		_album_font = null
		_album_picture = null
		_album_picture_id = 0
		remove_child(_album_entry)
		_album_entry.queue_free()
		_album_entry = null
	if key == &"chart" and _album_entry == null:
		var chart_art := load("res://scenes/star-chart-puzzle/chart_art.gd") as GDScript
		# The WeChat scene already supplies a FontVariation with its packaged fallback.
		_album_font = chart_art._pixel_font(body_font) if body_font is FontFile else body_font
		_album_entry = TouchTarget.new("航线画册")
		_album_entry.name = "ChartAlbumEntry"
		_album_entry.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		_album_entry.draw.connect(_draw_album_entry)
		_album_entry.button_down.connect(_press_album.bind(true))
		_album_entry.button_up.connect(_press_album.bind(false))
		_album_entry.mouse_exited.connect(_release_dragged_album)
		_album_entry.pressed.connect(func():
			if _active and is_visible_in_tree():
				album_requested.emit())
		add_child(_album_entry)
	if key == &"convoy":
		_berth_motion.speed_scale = 6.0 / 5.6
	set_progress(PackedInt32Array(), 0)


func fit(safe: Rect2, unit: float) -> void:
	super.fit(safe, unit)
	_place_album_entry()


func set_album_capsule(bounds: Rect2) -> void:
	set_native_capsule(bounds)
	# Keep the host update contract; the bottom keepsake never follows its capsule.
	_place_album_entry()


func _place_album_entry() -> void:
	if _album_entry == null or not _safe.has_area():
		return
	# Fixed to the safe area, independent of route scroll and repeated easel art.
	# Its right edge stays left of every chart badge, including 320 px screens.
	var hit := Vector2(84, 90) * _unit
	_album_entry.place(Rect2(Vector2(_safe.position.x + 12 * _unit,
		_safe.end.y - hit.y - 20 * _unit), hit))
	_album_entry.queue_redraw()


func album_entry_label() -> String:
	return "画册 %d/%d" % [_cleared.size(), _levels.size()]


func _refresh_album_cover(recent_id: int) -> void:
	if _album_entry == null:
		return
	# The linear route can restore its newest collected work from legacy saves.
	# A confirmed live completion also supplies the exact cover after a replay.
	var id := recent_id if recent_id in _cleared else (0 if _cleared.is_empty() else _cleared[-1])
	if id != _album_picture_id:
		_album_picture_id = id
		_album_picture = null
		if id > 0:
			var catalog := load("res://assets/chart-play/catalog.tres") as JSON
			var puzzle: Dictionary = catalog.data.puzzles["J%02d" % id]
			_album_picture = load("res://assets/chart-play/" + str(puzzle.image)) as Texture2D
	_album_entry.accessibility_name = album_entry_label()
	_album_entry.queue_redraw()


func _set_album_pressure(value: float) -> void:
	_album_pressure = value
	_album_entry.queue_redraw()


func _reset_album_press() -> void:
	if _album_tween != null:
		_album_tween.kill()
		_album_tween = null
	_set_album_pressure(0.0)


func _release_dragged_album() -> void:
	if _album_entry.button_pressed:
		_press_album(false)


func _press_album(down: bool) -> void:
	if _album_tween != null:
		_album_tween.kill()
		_album_tween = null
	var target := 1.0 if down else 0.0
	if _reduced or is_equal_approx(_album_pressure, target):
		_set_album_pressure(target)
		return
	_album_tween = _album_entry.create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_album_tween.tween_method(_set_album_pressure, _album_pressure, target, 0.060 if down else 0.090)


func _draw_album_cover(window: Rect2) -> void:
	if _album_picture != null:
		var pixels := _album_picture.get_size()
		var crop := window.size / maxf(window.size.x / pixels.x, window.size.y / pixels.y)
		# A horizontal window looks into the upper part of a portrait (arches and rooftops).
		var source := Rect2((pixels - crop) * Vector2(0.5, 0.16), crop)
		_album_entry.draw_texture_rect_region(_album_picture, window, source)
		return
	_album_entry.draw_texture_rect(AlbumPaper.PAPER, window, false)
	var copper := Color("#ab824d")
	_album_entry.draw_rect(window.grow(-2), Color("#b994634f"), false, 0.8, true)
	var center := window.get_center()
	_album_entry.draw_arc(center, 11.4, 0, TAU, 64, Color("#b692686b"), 0.8, true)
	for point in 4:
		var ray := Vector2.UP.rotated(point * PI / 2.0)
		var wing := ray.orthogonal() * 2.9
		var tip := center + ray * (15 if point % 2 == 0 else 12)
		_album_entry.draw_colored_polygon(PackedVector2Array([center - wing, tip, center]), copper)
		_album_entry.draw_colored_polygon(PackedVector2Array([center, tip, center + wing]), Color("#d2b889"))
	_album_entry.draw_circle(center, 1.3, Color("#f8e3b7"), true, -1, true)


func _draw_album_entry() -> void:
	var sink := 0.0 if _reduced else 1.8 * _album_pressure
	var stack := Transform2D(0, Vector2.ONE * _unit, 0, Vector2.DOWN * sink * _unit)
	var sheet := Rect2(-ALBUM_CARD.size * 0.5, ALBUM_CARD.size)
	var back := Transform2D(deg_to_rad(-6.0), Vector2(40.5, 36))
	_album_entry.draw_set_transform_matrix(stack * back)
	var shadow := StyleBoxFlat.new()
	shadow.bg_color = Color("#d2b990")
	shadow.set_corner_radius_all(2)
	shadow.shadow_color = Color("#21180ed6")
	var pressure := 0.0 if _reduced else _album_pressure
	shadow.shadow_size = roundi(lerpf(4, 2, pressure))
	shadow.shadow_offset = Vector2(0.5, lerpf(3.6, 1.4, pressure))
	_album_entry.draw_style_box(shadow, sheet)
	AlbumPaper.rounded(_album_entry, sheet, Color("#e5d2ad"), Color("#af936e"), 2)
	_album_entry.draw_set_transform_matrix(stack * Transform2D(deg_to_rad(5.0), Vector2(43, 37.5)))
	AlbumPaper.rounded(_album_entry, sheet, Color("#f2e3c7"), Color("#bca27d"), 2)
	_album_entry.draw_set_transform_matrix(stack)
	AlbumPaper.rounded(_album_entry, ALBUM_CARD, Color("#fff4dd"), Color("#b19973"), 2)
	var picture := ALBUM_CARD.grow(-3.6)
	_album_entry.draw_rect(picture.grow(0.65), Color("#ab865b"))
	_draw_album_cover(picture)
	var tint := Color.WHITE.lerp(Color("#e8d3af"), _album_pressure)
	_album_entry.draw_texture_rect_region(trim, ALBUM_TAG, CHART_DEPART_TAG, tint)
	# Snap the actual ink to framebuffer pixels, centered between the two rivets.
	var physical := CanvasText.physical_transform(_album_entry)
	var pixels := maxi(1, roundi(12.0 * (physical * stack).get_scale().x))
	var copy := album_entry_label()
	var ink := CanvasText.ink_bounds(_album_font, copy, pixels)
	var origin := stack * ALBUM_TAG.get_center() - ink.get_center() / physical.get_scale()
	CanvasText.draw_pixel_aligned(_album_entry, _album_font, copy, origin, pixels, Color("#4d3526"), physical)


func set_bridge_progress(cleared: PackedInt32Array, resume_id: int, last_playable: int) -> void:
	_bridge_last_playable = last_playable
	set_progress(cleared, resume_id)
	if _current > _bridge_last_playable:
		_current = 0
		_resume = false
		_stop_focus()
		queue_redraw()


func celebrate_bridge_return(receipt: Dictionary) -> void:
	if station_key != &"bridge" or _reduced or not _active or receipt.get("station") != "bridge" or not receipt.get("firstClear", false):
		return
	var id := str(receipt.get("levelId","")).get_slice(":",1).to_int()
	if id not in _cleared or id < 1 or id > _bridge_last_playable:
		return
	_stop_signal_return()
	_bridge_return_id = id
	_signal_return_motion.play(&"signal_return")


func celebrate_convoy_return(receipt: Dictionary) -> void:
	if station_key != &"convoy" or _reduced or not _active or receipt.get("station") != "convoy" or not receipt.get("firstClear", false):
		return
	var id := str(receipt.get("levelId", "")).get_slice(":", 1).to_int()
	if not id in _cleared:
		return
	_stop_signal_return()
	_convoy_return_id = id
	_signal_return_motion.play(&"signal_return")


func confirmed_chart_levels() -> PackedInt32Array:
	return _cleared.duplicate()


func set_chart_progress(available: PackedInt32Array, cleared: PackedInt32Array, resume_id: int, recent_id := 0) -> void:
	_chart_available = available.duplicate()
	_chart_available.sort()
	_chart_progress_configured = true
	set_progress(cleared, resume_id, recent_id)


func set_progress(cleared: PackedInt32Array, resume_id: int, recent_id := 0) -> void:
	if station_key != &"chart" or not _chart_progress_configured:
		super.set_progress(cleared, resume_id)
		_refresh_album_cover(recent_id)
		return
	_cleared.clear()
	_current = 0
	for id in _chart_available:
		if id in cleared:
			_cleared.append(id)
		elif _current == 0:
			_current = id
	_resume = resume_id > 0 and resume_id == _current
	_refresh_album_cover(recent_id)
	_stop_focus()
	_rearm_focus()
	queue_redraw()


func focus_current() -> void:
	if station_key == &"bridge" and _current == 0 and _bridge_last_playable > 0:
		_scroll_to(_world_y(_bridge_last_playable) - _focus_y())
		_rearm_focus()
		return
	if station_key == &"chart" and _chart_progress_configured and _current == 0 and not _chart_available.is_empty():
		_scroll_to(_world_y(_chart_available[-1]) - _focus_y())
		_rearm_focus()
	else:
		super.focus_current()


## Consume the confirmed Signal completion after Boot has applied route progress.
## Returns true only when this instance starts the one-shot route celebration.
func celebrate_signal_return(receipt: Dictionary) -> bool:
	if station_key != &"signal" or _reduced or not _active:
		return false
	if receipt.get("station") != "signal" or receipt.get("firstClear") != true:
		return false
	var level_id := str(receipt.get("levelId", ""))
	var id := level_id.get_slice(":", 1).to_int()
	if id < 1 or id > level_count() or level_key(id) != level_id or id not in _cleared:
		return false
	if (id < level_count() and _current != id + 1) or (id == level_count() and _current != 0):
		return false
	var completion_id := str(receipt.get("completionId", ""))
	var receipt_key := "signal|" + completion_id
	if completion_id.is_empty() or _signal_return_consumed.has(receipt_key):
		return false
	_signal_return_consumed[receipt_key] = true
	_stop_signal_return()
	_signal_return_id = id
	_signal_return_motion.play(&"signal_return")
	return true


func _stop_signal_return() -> void:
	if _signal_return_motion != null:
		_signal_return_motion.stop()
	_signal_return_id = 0
	_bridge_return_id = 0
	_convoy_return_id = 0
	_return_clear_glow = 0.0
	_return_path_phase = 0.0
	_return_arrival_glow = 0.0


func set_active(active: bool) -> void:
	super.set_active(active)
	if _album_entry != null:
		_album_entry.disabled = not active
		if not active:
			_reset_album_press()
	if not active:
		_stop_signal_return()


func set_reduced_motion(reduced: bool) -> void:
	var changed := _reduced != reduced
	super.set_reduced_motion(reduced)
	if changed and _album_entry != null:
		_reset_album_press()
		if _album_entry.button_pressed:
			_press_album(true)
	if reduced:
		_stop_signal_return()


func level_count() -> int:
	return _levels.size()


func level_key(id: int) -> String:
	return _levels[id - 1].key


func _prepare_layout() -> void:
	_scene_scale = _safe.size.x / _tile.get_width()
	_tile_height = _tile.get_height() * _scene_scale
	_pitch = _tile_height * (0.12 if station_key == &"convoy" else 0.125)


func _ready() -> void:
	super._ready()
	_signal_return_motion = AnimationPlayer.new()
	_signal_return_motion.name = "SignalReturnMotion"
	_signal_return_motion.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_IDLE
	_signal_return_motion.add_animation_library("", SIGNAL_RETURN_MOTION)
	add_child(_signal_return_motion)
	tree_exiting.connect(_stop_signal_return)
	visibility_changed.connect(func():
		if not visible:
			_stop_signal_return())


func _focus_y() -> float:
	var focus := roundf(_safe.position.y + _safe.size.y * (0.57 if station_key == &"convoy" else 0.565))
	return focus + ceilf(11.0 * _scene_scale) if station_key == &"bridge" else focus


func _world_y(id: int) -> float:
	if station_key == &"bridge":
		var slot := 29 - id
		return floorf(slot / 8.0) * _tile_height + _bridge_position(id).y * _scene_scale
	return ART_ANCHORS.get(station_key, 0.0) * _scene_scale + (18 - id) * _pitch


func level_center(id: int) -> Vector2:
	if station_key == &"bridge":
		return Vector2(_safe.position.x + _bridge_position(id).x * _scene_scale, _world_y(id) - _offset)
	var lane := _lane_x((18 - id) * PI)
	return Vector2(lane, _world_y(id) - _offset)


func _bridge_position(id: int) -> Vector2:
	return BRIDGE_START[id - 1] if id in [1, 2] else BRIDGE_SLOTS[posmod(29 - id, 8)]


func _lane_x(phase: float) -> float:
	var lane := 0.53 + 0.104 * cos(phase) if station_key == &"convoy" else 0.47 + 0.045 * cos(phase)
	return _safe.position.x + _safe.size.x * lane


func _draw_tiles() -> void:
	_origins.clear()
	var first := floori(_offset / _tile_height)
	var last := ceili((_offset + size.y) / _tile_height)
	for index in range(first, last):
		var y := index * _tile_height - _offset
		_origins.append(y)
		var start := roundf(y)
		var end := roundf(y + _tile_height)
		draw_texture_rect(_tile, Rect2(_safe.position.x, start, _safe.size.x, end - start), false)
		_draw_ambient(y)


func _draw_paths() -> void:
	if station_key == &"bridge":
		_draw_bridge_paths()
		return
	for lower in range(1, _levels.size()):
		var a := level_center(lower + 1)
		var b := level_center(lower)
		if a.y > size.y + 80 * _unit or b.y < -80 * _unit:
			continue
		var reached := _path_reached(lower)
		match station_key:
			&"signal": _draw_signal_path(a, b, lower, reached)
			&"chart": _draw_star_path(a, b, lower, reached)
			&"convoy": _draw_convoy_path(a, b, lower, reached)
	if station_key == &"signal":
		for id in range(2, _levels.size() + 1, 8):
			_draw_bench_feed(level_center(id))


func _draw_bridge_paths() -> void:
	for pass_index in 2:
		if pass_index == 1:
			for y in _origins:
				var at := _tile_point(BRIDGE_COVER, y)
				draw_texture_rect(_cover, Rect2(at, _cover.get_size() * _scene_scale), false)
		for upper in range(2, _levels.size() + 1):
			var slot := posmod(29 - upper, 8)
			var lower_layer := slot == 3 and upper > 3
			if lower_layer != (pass_index == 0):
				continue
			var a := level_center(upper)
			var b := level_center(upper - 1)
			if a.y > size.y + 80 * _unit or b.y < -80 * _unit:
				continue
			var origin := floorf((29 - upper) / 8.0) * _tile_height - _offset
			var points := PackedVector2Array([a])
			var bends: Array = BRIDGE_START_BENDS[upper - 2] if upper <= 3 else BRIDGE_BENDS[slot]
			for bend: Vector2 in bends:
				points.append(_tile_point(bend, origin))
			points.append(b)
			var rounded := _rounded_points(points)
			var reached := _path_reached(upper - 1)
			if not lower_layer:
				_dashes(rounded, Color("#54382094") if reached else Color("#42312a82"), 2.4, 5.6, 3.0, false)
			_dashes(rounded, Color("#f5ca80e8") if reached else Color("#ac9579aa"),
				1.45 if reached else 1.1, 5.3 if reached else 3.8, 3.1, lower_layer)
			if upper - 1 == _current:
				_draw_path_hint(rounded, _bridge_mouth_visibility if lower_layer else Callable())
			if lower_layer:
				_draw_bridge_mouths(origin, reached)
	if _bridge_return_id > 0 and _return_clear_glow > 0.0:
		var cleared := level_center(_bridge_return_id)
		for direction in [-1.0, 1.0]:
			var at := cleared + Vector2(direction * 34.0, 13.0) * _unit
			_glow(at, 17.0 * _unit, _return_clear_glow * 0.85)
			draw_circle(at, 2.1 * _unit, Color(0.96,0.79,0.50,_return_clear_glow), true, -1, true)


func _rounded_points(points: PackedVector2Array) -> PackedVector2Array:
	var rounded := PackedVector2Array([points[0]])
	for i in range(1, points.size() - 1):
		var corner := points[i]
		var a := corner.move_toward(points[i - 1], minf(12.0 * _unit, corner.distance_to(points[i - 1]) * 0.43))
		var b := corner.move_toward(points[i + 1], minf(12.0 * _unit, corner.distance_to(points[i + 1]) * 0.43))
		for sample in 7:
			var t := sample / 6.0
			rounded.append(a.lerp(corner, t).lerp(corner.lerp(b, t), t))
	rounded.append(points[-1])
	return rounded


func _dashes(points: PackedVector2Array, ink: Color, width: float, on: float, off: float, fade_under: bool) -> void:
	var length := on * _unit
	var drawing := true
	for i in range(1, points.size()):
		var start := points[i - 1]
		var end := points[i]
		var remaining := start.distance_to(end)
		while remaining > 0.001:
			var step := minf(length, remaining)
			var tip := start.move_toward(end, step)
			if drawing:
				var tint := ink
				if fade_under:
					tint.a *= _bridge_mouth_visibility((start + tip) * 0.5)
				draw_line(start, tip, tint, width * _unit, true)
			start = tip
			remaining -= step
			length -= step
			if length < 0.001:
				drawing = not drawing
				length = (on if drawing else off) * _unit


func _bridge_mouth_visibility(at: Vector2) -> float:
	var x := (at.x - _safe.position.x) / _scene_scale
	return (1.0 - smoothstep(182.0, 221.0, x)) + smoothstep(603.0, 657.0, x)


func _draw_bridge_mouths(y: float, reached: bool) -> void:
	for x in [189, 631]:
		var p := _tile_point(Vector2(x, 909), y)
		var box := Rect2(p - Vector2(2.3, 5.5) * _unit, Vector2(4.6, 9.0) * _unit)
		draw_rect(box, Color("#654c39"))
		draw_rect(box.grow(-1.05 * _unit), Color("#e4ba79") if reached else Color("#a88d66"))
		_glow(p, 9.0 * _unit, 0.16 + _berth_gain * 0.38)
	var left := _tile_point(Vector2(189, 912), y)
	var end := _tile_point(Vector2(221, 925), y)
	draw_line(left, end, Color("#daa86e72") if reached else Color("#9abfb63b"), 1.15 * _unit, true)


func _draw_signal_path(a: Vector2, b: Vector2, lower: int, reached: bool) -> void:
	var center := _signal_path_points(a, b, lower)
	var gold := PackedVector2Array()
	var teal := PackedVector2Array()
	for step in center.size():
		var t := step / 24.0
		var p := center[step]
		var bend := Vector2(1.35 * _unit * cos(t * TAU * 3.0), 0)
		gold.append(p + bend)
		teal.append(p - bend)
	_draw_rail_pass(center, Color("#34251a9e"), 5.65)
	_draw_rail_pass(center, Color("#87694a") if reached else Color("#655748"), 4.42)
	_draw_rail_pass(teal, Color("#afb28f") if reached else Color("#87877a"), 1.15)
	_draw_rail_pass(gold, Color("#eac286") if reached else Color("#a3907b"), 1.2)
	var joint := center[12]
	var angle := (center[13] - center[11]).angle() - PI / 2.0
	draw_set_transform(joint, angle, Vector2.ONE * _unit)
	draw_rect(Rect2(-4.4, -4.3, 8.8, 8.6), Color("#594a3a"))
	draw_rect(Rect2(-3.4, -3.4, 6.8, 6.8), Color("#ba9d73") if reached else Color("#897b66"))
	draw_line(Vector2(-2.9, -2.2), Vector2(2.9, -2.2), Color("#d1b589"), 0.7, true)
	draw_set_transform(Vector2.ZERO)
	if lower == _current:
		_draw_path_hint(center)
	if lower == _signal_return_id and _return_path_phase > 0.0:
		_draw_signal_return_light(center)


func _signal_path_points(a: Vector2, b: Vector2, lower: int) -> PackedVector2Array:
	var points := PackedVector2Array()
	for step in 25:
		var t := step / 24.0
		points.append(Vector2(_lane_x((17 - lower + t) * PI), lerpf(a.y, b.y, t)))
	return points


func _draw_signal_return_light(path: PackedVector2Array) -> void:
	var distance := 0.0
	for i in range(1, path.size()):
		distance += path[i - 1].distance_to(path[i])
	var at := _point_on_path(path, lerpf(0.0, distance, clampf(_return_path_phase, 0.0, 1.0)))
	var strength := sin(clampf(_return_path_phase, 0.0, 1.0) * PI)
	_glow(at, 17.0 * _unit, strength * 0.72)
	draw_circle(at, 3.1 * _unit, Color(1.0, 0.91, 0.63, strength), true, -1.0, true)


func _draw_bench_feed(at: Vector2) -> void:
	if at.y < -60.0 or at.y > size.y + 60.0:
		return
	var left := _safe.position.x + 226.0 * _scene_scale
	var right := _safe.position.x + 506.0 * _scene_scale
	draw_line(Vector2(left, at.y - 1.1 * _unit), Vector2(right, at.y - 1.1 * _unit),
		Color("#2d1f14a6"), 5.65 * _unit, true)
	for d in [-3.4, 0.92]:
		draw_line(Vector2(left, at.y + d * _unit), Vector2(right, at.y + d * _unit),
			Color("#b18a5e"), 1.3 * _unit, true)


func _draw_star_path(a: Vector2, b: Vector2, lower: int, reached: bool) -> void:
	var first := Vector2(lerpf(a.x, b.x, 0.23), lerpf(a.y, b.y, 0.39))
	var second := Vector2(lerpf(a.x, b.x, 0.76), lerpf(a.y, b.y, 0.62))
	var trace := PackedVector2Array([a, first, second, b])
	if reached:
		_draw_rail_pass(trace, Color("#e7af6e30"), 5.25)
	_draw_rail_pass(trace, Color("#453027c9") if reached else Color("#2c2b2fb0"), 2.65)
	var ink := Color("#f5cd94") if reached else Color("#aba191")
	_draw_rail_pass(trace, ink, 1.55 if reached else 0.85)
	_draw_star(first, (4.05 if reached else 2.50) * _unit, ink)
	draw_circle(second, (1.56 if reached else 1.21) * _unit, ink, true, -1, true)
	if lower == _current:
		_draw_path_hint(trace)


func _draw_star(at: Vector2, radius: float, ink: Color) -> void:
	var shape := PackedVector2Array()
	for i in 8:
		shape.append(at + Vector2.from_angle(i * PI / 4.0) * radius * (1.0 if i % 2 == 0 else 0.28))
	draw_colored_polygon(shape, ink)


func _draw_convoy_path(a: Vector2, b: Vector2, lower: int, reached: bool) -> void:
	var trace := PackedVector2Array()
	for i in 27:
		var t := i / 26.0
		trace.append(Vector2(lerpf(a.x, b.x, smoothstep(0.0, 1.0, t)), lerpf(a.y, b.y, t)))
	var siding := PackedVector2Array()
	# The proof's turnout belongs to this platform slot, not to the progress cursor.
	if posmod(lower - 18, 8) == 0:
		var start := trace[18]
		var tangent := (trace[17] - trace[19]).normalized() * 10.4 * _unit
		var top := start + Vector2(17.5, -28.4) * _unit
		for i in 25:
			siding.append(start.bezier_interpolate(start + tangent, top + Vector2(0, 11.2) * _unit, top, i / 24.0))
		for i in range(1, 7):
			siding.append(top - Vector2(0, 1.75 * i) * _unit)
		_rails(siding, false, true)
		var bumper := siding[-1]
		draw_set_transform(bumper, 0.0, Vector2.ONE * _unit)
		draw_rect(Rect2(-5.6, -2.5, 11.2, 6.9), Color("#514637"))
		draw_rect(Rect2(-6.4, -2.5, 12.8, 3.7), Color("#b49975"))
		draw_line(Vector2(-5.4, -1.8), Vector2(5.4, -1.8), Color("#dfc09a"), 0.7, true)
		for side in [-1, 1]:
			draw_circle(Vector2(side * 3.3, 1.05), 0.98, Color("#49433a"), true, -1, true)
		draw_set_transform(Vector2.ZERO)
	_rails(trace, reached, false)
	if lower == _convoy_return_id and _return_path_phase > 0.0:
		var progress := mini(trace.size() - 1, maxi(1, roundi(_return_path_phase * (trace.size() - 1))))
		var lit := trace.slice(0, progress + 1)
		draw_polyline(lit, Color(0.72, 0.95, 0.65, 0.78 * _return_path_phase), 2.0 * _unit, true)
		_glow(lit[-1], 18.0 * _unit, _return_path_phase * 0.75)
	if not siding.is_empty():
		# The final switch blades lie above the main rails over their shared fork.
		for side in [-1, 1]:
			var blades := PackedVector2Array()
			for i in range(3, 13):
				blades.append(siding[i] + _normal(siding, i) * side * 3.32 * _unit)
			_draw_rail_pass(blades, Color("#a69a8aaf"), 1.04)
	if lower == _current:
		_draw_path_hint(trace)


func _rails(trace: PackedVector2Array, reached: bool, branch: bool) -> void:
	_draw_rail_pass(trace, Color("#38281f7d"), 9.6 if branch else 12.8)
	_draw_rail_pass(trace, Color("#80624e") if reached else Color("#615b55"), 7.7 if branch else 10.4)
	for i in range(3, trace.size() - 2, 8 if branch else 5):
		var tie := _normal(trace, i) * (5.2 if branch else 6.0) * _unit
		draw_line(trace[i] - tie, trace[i] + tie, Color("#604b3d") if reached else Color("#4e4b47"), 1.7 * _unit, true)
	for side in [-1, 1]:
		var stripe := PackedVector2Array()
		for i in trace.size():
			stripe.append(trace[i] + _normal(trace, i) * side * 3.32 * _unit)
		_draw_rail_pass(stripe, Color("#b58b68") if reached else Color("#827e75"), 1.84)
		var high := Transform2D(0, Vector2(-0.36, -0.22) * _unit) * stripe
		_draw_rail_pass(high, Color("#e3ba85") if reached else Color("#a69a8a"), 0.74)


func _normal(points: PackedVector2Array, index: int) -> Vector2:
	var before := points[maxi(0, index - 1)]
	var after := points[mini(points.size() - 1, index + 1)]
	return (after - before).normalized().orthogonal()


func _draw_ambient(y: float) -> void:
	if _bank_phase <= 0.0:
		return
	var phase := TAU * _bank_phase
	match station_key:
		&"signal":
			_shimmer(_tile_point(Vector2(666, 854), y), phase, 18.0, 0.14)
		&"chart":
			_shimmer(_tile_point(Vector2(87, 750), y), phase + 1.25, 15.0, 0.11)
		&"convoy":
			_shimmer(_tile_point(Vector2(731, 254), y), phase - 1.2, 23.0, 0.17)
			for i in EDGE_RIPPLES.size():
				var ripple: Vector3 = EDGE_RIPPLES[i]
				var lag := phase + float(i) * 1.34
				var at := _tile_point(Vector2(ripple.x + 2.2 * sin(lag), ripple.y + sin(lag) * 2.0), y)
				var end := at + Vector2(ripple.z * _scene_scale, 0.3)
				var tint := Color(1.0, 0.79, 0.45, pow(0.5 + 0.5 * sin(lag), 2.0) * 0.38)
				draw_line(at, end, tint, _unit, true)


func _shimmer(point: Vector2, phase: float, radius: float, gain: float) -> void:
	_glow(point, radius * _unit, (0.5 + 0.5 * sin(phase)) * gain)


func _glow(at: Vector2, radius: float, intensity: float) -> void:
	if at.y + radius < 0.0 or at.y - radius > size.y:
		return
	draw_texture_rect(_lamp_halo, Rect2(at - Vector2.ONE * radius, Vector2.ONE * radius * 2.0),
		false, Color(1, 1, 1, intensity))


func _tile_point(p: Vector2, y: float) -> Vector2:
	return Vector2(_safe.position.x, y) + p * _scene_scale


func _draw_badge(id: int, center: Vector2) -> void:
	var state := level_state(id)
	var current := state == &"current"
	var visibility := smoothstep(_nav_y + 36.0 * _unit, _nav_y + 52.0 * _unit, center.y)
	if visibility <= 0.0:
		return
	var ink := Color("#392819") if state == &"complete" else Color("#ffefc8")
	var tint := Color(Color("#e6e6e6") if id == _pressed_id else Color.WHITE, visibility)
	draw_set_transform(center, 0.0, Vector2.ONE * _unit)
	_draw_trim(Vector2.ZERO, STATES.find(state), 0, tint)
	if station_key == &"signal" and id == _signal_return_id and _return_clear_glow > 0.0:
		_glow(Vector2.ZERO, 42.0, _return_clear_glow * visibility * 0.74)
		draw_arc(Vector2.ZERO, 31.0, 0.0, TAU, 24,
			Color(1.0, 0.82, 0.43, _return_clear_glow * visibility), 2.1, true)
	if station_key == &"signal" and _signal_return_id > 0 and id == _signal_return_id + 1 and _return_arrival_glow > 0.0:
		_glow(Vector2.ZERO, 38.0, _return_arrival_glow * visibility * 0.68)
	if station_key == &"convoy" and id == _convoy_return_id and _return_clear_glow > 0.0:
		_glow(Vector2.ZERO, 41.0, _return_clear_glow * visibility * 0.76)
		draw_circle(Vector2(24, -23), 4.0, Color(0.64, 0.91, 0.51, _return_clear_glow * visibility), true, -1, true)
	if station_key == &"convoy" and id == _convoy_return_id + 1 and _convoy_return_id > 0 and _return_arrival_glow > 0.0:
		_glow(Vector2.ZERO, 43.0, _return_arrival_glow * visibility * 0.72)
	if current:
		_draw_trim(Vector2.ZERO, 4, 0, tint)
		if _focus_gain > 0.0:
			_draw_current_sweep()
		var tag_y := 37.4 if station_key == &"bridge" else 40.4
		_text_center(body_font, "继续" if _resume else "出发", center, Vector2(0, tag_y), 12, Color("#4d3526", visibility))
	var digits := 20 if id >= 100 else (26 if current else 24)
	_text_center(title_font, str(id), center, Vector2(0.45, 0.65), digits, Color("#553b2a", visibility * 0.47))
	_text_center(title_font, str(id), center, Vector2.ZERO, digits, Color(ink, visibility))
	draw_set_transform(Vector2.ZERO)


func wechat_has_motion() -> bool:
	return (_album_tween != null and _album_tween.is_running()) or _tracking or _coast != null or (is_instance_valid(_signal_return_motion) and _signal_return_motion.is_playing())
