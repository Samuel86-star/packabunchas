extends Control

signal back_requested(receipt: Dictionary)
signal continue_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal ui_click_requested
signal wallpaper_requested
signal postcard_requested

const CompletionAction := preload("res://shared/completion_action.gd")
const PICTURE_CATALOG := preload("res://assets/chart-play/catalog.tres")
const ROUTE_CATALOG := preload("res://assets/stations/chart.tres")
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const Ceremony := preload("res://scenes/star-chart-puzzle/chart_ceremony.gd")
const Paint := preload("res://scenes/star-chart-puzzle/chart_board_paint.gd")
const DESK := preload("res://scenes/star-chart-puzzle/chart_desk.gdshader")
const WELL := preload("res://scenes/star-chart-puzzle/chart_well.gdshader")
const THEATRE := preload("res://scenes/star-chart-puzzle/chart_theatre.gdshader")
const BURST_LIGHT := preload("res://scenes/star-chart-puzzle/chart_burst_light.gdshader")
const WELD := preload("res://scenes/star-chart-puzzle/chart_weld.gdshader")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const Target := preload("res://shared/touch_target.gd")
const INVALID_CELL := Vector2i(-1, -1)
const NO_POINTER := -2
const ENTRY_END := 1.05
const ENTRY_RELEASE := 0.09

enum Gesture { IDLE, PRESS, PAGE, LIFT }

@onready var motion: Ceremony = $Ceremony

var result_elapsed := 0.0
var result_idle := 0.0
var _album_origin := false
var _next_picture: Texture2D
var _next_picture_id := ""
var _continue_result := true
var attempt: Attempt
var layout: Dictionary = {}
var art: Art
var paint: Paint
var finish_marks: Dictionary = {}
var native_capsule := Rect2()
var teaching := false
var overlays := 0.0
var _minimum_hit := Vector2(44, 44)
var hint_phase := 1.0
var hint_breath: float:
	get:
		return 0.5 if _reduced else (0.5 + 0.5 * sin(motion.lamp_phase))
var hint_marks_alpha := 1.0
var preview := INVALID_CELL
var preview_alpha := 0.0
var drag_center := Vector2.ZERO
var drag_unit := 0.0
var drag_id := ""
var tray_shift := 0.0
var spin_id := ""
var spin_angle := 0.0
var spin_scale := 1.0
var travel: Dictionary = {}
var moved_tray: Dictionary = {}
var note := ""
var last_cell := INVALID_CELL
var rejected_cell := INVALID_CELL
var rejected_alpha := 0.0
var fixed_flash := ""
var fixed_alpha := 0.0
var snap_alpha := 0.0
var pressed_depth: Dictionary = {}
var rotate_departure := -1
var rotate_departure_alpha := 0.0
var tray_note_alpha := 1.0
var _menu_restart := false
var _reference_key := ""
var _peek := false
var _peek_timer: Tween
var entry_time := ENTRY_END
var _entry_tail := 0.0
var _entry_tail_start := 0.0
var entry_picture_alpha: float:
	get:
		if _entry_tail > 0:
			return _entry_tail_start * smoothstep(0.0, ENTRY_RELEASE, _entry_tail)
		return 1.0 - smoothstep(0.87, ENTRY_END, entry_time)
var entry_seam_alpha: float:
	get:
		return sin(PI * clampf((entry_time - 0.75) / 0.12, 0.0, 1.0)) if entry_time < 0.87 else 0.0
var entry_anchor_alpha: float:
	get:
		return sin(PI * clampf((entry_time - 0.87) / 0.18, 0.0, 1.0)) if entry_time < ENTRY_END else 0.0
var entry_reference_glow: float:
	get:
		return entry_anchor_alpha
var clean_streak := 0
var _tried_incorrectly: Dictionary = {}
var _wrong_piece := ""
var _wrong_times: Array[int] = []

var _layer: Control
var _edit_tray: Control
var _edit_tools: Control
var _canvas: Control
var _lamp: Control
var _curtain: Control
var _instruments: Control
var _burst_light: Control
var _frame_shadow: Control
var _well: TextureRect
var _picture: Control
var _welding: Control
var _dust: Control
var _ceremony_goal: Control
var _ceremony_nav: Control
var _desk: TextureRect
var _desk_material: ShaderMaterial
var _targets: Dictionary = {}
var _effective := Rect2()
var _active := false
var _reduced := false
var _returned := false
var _modal := false
var _pointer := NO_POINTER
var _gesture := Gesture.IDLE
var _blocked_touches: Dictionary = {}
var _press := Vector2.ZERO
var _latest := Vector2.ZERO
var _grabbed := ""
var _fixed_press := ""
var _grab_offset := Vector2.ZERO
var _lift_amount := 0.0
var _modal_pointer := NO_POINTER
var _reference_press := Vector2.ZERO
var _spin_target := 0.0
var _tweens: Dictionary = {}
var _feedback_epoch := 0
var _animated_scene_last := false
var _afterglow_last := false
var _refresh_pending := false
var _drag_update_pending := false


func _ready() -> void:
	hide()
	set_process(false)
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	art = Art.new()
	paint = Paint.new(self)
	_desk_material = ShaderMaterial.new()
	_desk_material.shader = DESK
	_desk = TextureRect.new()
	_desk.name = "Desk"
	_desk.texture = art.texture("observatory_desk_clean")
	_desk.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_desk.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_desk.material = _desk_material
	add_child(_desk)
	_layer = Control.new()
	_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer)
	_lamp = _painter("Lamp", paint.lamp)
	_curtain = _painter("TheatreCurtain", paint.curtain, THEATRE)
	_instruments = _painter("Astrolabe", paint.instruments)
	_burst_light = _painter("BurstLight", paint.burst_light, BURST_LIGHT)
	_frame_shadow = _painter("FrameShadow", paint.frame_shadow)
	_well = TextureRect.new()
	_well.name = "RecessedParchment"
	_well.texture = art.texture("chart_empty_well")
	_well.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_well.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var well_material := ShaderMaterial.new()
	well_material.shader = WELL
	_well.material = well_material
	_layer.add_child(_well)
	_picture = _painter("Picture", paint.board)
	_picture.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_welding = _painter("GoldSeams", paint.weld, WELD)
	_dust = _painter("CelebrationDust", paint.dust)
	_ceremony_goal = _painter("CeremonyGoal", paint.ceremony_goal)
	_ceremony_goal.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_edit_tray = _painter("EditTray", paint.edit_tray)
	_edit_tray.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_edit_tools = _painter("EditTools", paint.edit_tools)
	_edit_tools.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_canvas = _painter("ChartArt", paint.draw)
	_canvas.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_ceremony_nav = _painter("CeremonyNavigation", paint.ceremony_nav)
	_ceremony_nav.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_target("Back", "返回选关", request_back)
	_target("Settings", "设置", func(): menu_requested.emit())
	_target("Reference", "查看原图", toggle_reference)
	_target("CloseReference", "返回拼图", toggle_reference)
	_target("Rotate", "顺时针旋转", _rotate)
	_target("ToolReference", "原图", toggle_reference)
	_target("CancelRestart", "回上局", _cancel_restart)
	_target("Hint", "提示", _hint)
	_target("SkipTeaching", "跳过教学", _hide_teaching)
	_target("HideNote", "收起", _hide_note)
	_target("HintAction", "显示一步", _hint_action)
	_target("Skip", "跳过演出", _skip)
	_target("Return", "返回航线", request_continue)
	_target("Wallpaper", "保存锁屏壁纸", request_wallpaper)
	_target("Postcard", "分享这幅画", request_postcard)
	_target("RouteReturn", "返回航线", _return_complete)
	motion.changed.connect(_motion_changed)
	motion.finished.connect(_start_result)
	resized.connect(func():
		if attempt != null:
			fit(_effective if _effective.has_area() else Rect2(Vector2.ZERO, size)))


func _painter(label: String, callback: Callable, shader: Shader = null) -> Control:
	var canvas := Control.new()
	canvas.name = label
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.draw.connect(callback.bind(canvas))
	if shader != null:
		var material := ShaderMaterial.new()
		material.shader = shader
		canvas.material = material
	_layer.add_child(canvas)
	return canvas


func _target(key: String, label: String, callback: Callable) -> void:
	var node := Target.new(label)
	node.name = key
	node.pressed.connect(func():
		if not _active or not node.is_visible_in_tree() or node.disabled:
			return
		_interrupt_entry()
		if key in ["Reference", "ToolReference", "CloseReference"] and _peek:
			return
		if key in ["CancelRestart", "Hint", "SkipTeaching", "HideNote"]:
			_ui_click()
		callback.call())
	if key in ["Reference", "ToolReference", "CloseReference"]:
		node.button_down.connect(_reference_down.bind(key))
		node.button_up.connect(_reference_up.bind(key))
	if key in ["Rotate", "ToolReference", "Hint", "Wallpaper", "Postcard", "Return", "RouteReturn", "Back", "Settings"]:
		node.button_down.connect(_press_skin.bind(key, true))
		node.button_up.connect(_press_skin.bind(key, false))
	else:
		node.button_down.connect(_redraw)
		node.button_up.connect(_redraw)
	_layer.add_child(node)
	_targets[key] = node


func target(key: String) -> Button:
	return _targets[key]


func _press_skin(key: String, down: bool) -> void:
	result_idle = 0.0
	var release := 0.09 if key in ["Rotate", "Wallpaper", "Postcard", "Return", "RouteReturn", "Back", "Settings"] else 0.10
	_animate(key, pressed_depth.get(key, 0.0), float(down), 0.06 if down else release,
		func(value: float): pressed_depth[key] = value)


func begin(session: Attempt, marks: Dictionary = {}, _introductory_levels_cleared := false) -> void:
	attempt = session
	result_elapsed = 0.0
	result_idle = 0.0
	_menu_restart = false
	_continue_result = true
	_album_origin = false
	_next_picture = null
	_next_picture_id = ""
	finish_marks = marks.get(str(session.puzzle.id), {})
	art.configure(attempt.puzzle)
	_returned = false
	_feedback_epoch += 1
	note = ""
	_modal = false
	overlays = 0.0
	attempt.obscured = false
	teaching = attempt.puzzle.id == "J01" and not attempt.started and not attempt.completed
	motion.reset_for_board()
	_settle_input()
	_reset_drop_feedback()
	var first_visit := attempt.enter_for_first_time()
	if first_visit and not _reduced:
		entry_time = 0.0
		_sync_process()
	if attempt.completed:
		note = "通关待保存" if completion_pending_save() else ""
		motion.settle()
	elif not attempt.selected.is_empty():
		motion.reveal_rotate()
	show()
	fit(Rect2(Vector2.ZERO, size))


func fit(safe: Rect2) -> void:
	_effective = safe
	if attempt == null or not safe.has_area():
		return
	_cancel_gesture()
	var profile := Layout.SMALL if size.y / maxf(safe.size.x, 1) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / profile.x, size.y / profile.y)
	var host_bottom := ceilf(maxf(0.0, size.y - safe.end.y) / factor)
	layout = Layout.build(profile, attempt.puzzle, host_bottom)
	factor = minf(factor, safe.size.y / (profile.y - layout.safe_bottom))
	_layer.scale = Vector2.ONE * factor
	_layer.position = safe.position + Vector2((safe.size.x - profile.x * factor) * 0.5, 0)
	_layer.size = profile
	var viewport_units := WechatPlatform.logical_scale(get_viewport_rect().size)
	if not WechatPlatform.is_wechat():
		# A desktop window can also downsample the project canvas. Retain the
		# logical hit size on dense displays and compensate when downsampled.
		viewport_units /= get_viewport().get_stretch_transform().get_scale().abs().min(Vector2.ONE)
	_minimum_hit = Vector2.ONE * 44.0 * viewport_units / _layer.get_global_transform_with_canvas().get_scale().abs()
	_frame_shadow.queue_redraw()
	_well.position = layout.board.position
	_well.size = layout.board.size
	_desk.size = size
	_desk_material.set_shader_parameter("view_size", size)
	_desk_material.set_shader_parameter("compact", layout.compact)
	var source: Array = art.background.master.pixelSize
	_desk_material.set_shader_parameter("source_size", Vector2(source[0], source[1]))
	var crop: Dictionary = art.background.viewportCrop["320x568"]
	_desk_material.set_shader_parameter("transition_rows", Vector2(crop.transitionRowsAt2x[0],crop.transitionRowsAt2x[1]))
	_desk_material.set_shader_parameter("core_offset", float(crop.bodySourceYOffsetPx))
	var fixed_targets := {"Reference": "thumb", "ToolReference": "reference_tool", "CancelRestart": "replay_restore", "Hint": "hint",
		"SkipTeaching": "teach_skip", "CloseReference": "thumb", "HintAction": "teach_hide",
		"Skip": "skip", "Return": "return"}
	for key in fixed_targets:
		_place_target(key, layout[fixed_targets[key]])
	var back: Rect2 = layout.back
	NavKeys.place(_targets.Back, _targets.Settings, back.get_center().x - 38, back.get_center().y, 1.0, 52.0)
	for key in ["Back", "Settings"]:
		_place_target(key, _targets[key].visual_bounds)
	_refresh()


func _place_target(key: String, bounds: Rect2) -> void:
	# The layout and painted button stay in authored coordinates; the input
	# surface must still span 44 viewport units after safe-area fitting.
	_targets[key].place(bounds, _minimum_hit)


func set_native_capsule(rect_in_view: Rect2) -> void:
	native_capsule = rect_in_view
	if _lamp != null:
		_lamp.queue_redraw()


func local_capsule() -> Rect2:
	if not native_capsule.has_area():
		return Rect2()
	return Rect2((native_capsule.position - _layer.position) / _layer.scale,
		native_capsule.size / _layer.scale)


func set_active(value: bool) -> void:
	if _active == value:
		return
	_active = value
	if not value:
		_settle_input()
	else:
		_sync_process()
	attempt.obscured = _modal or not _active
	motion.set_suspended(not _active)
	_refresh()


func set_reduced_motion(value: bool) -> void:
	_reduced = value
	motion.set_reduced_motion(value)
	if value:
		_settle_input()
		if attempt != null:
			attempt.obscured = _modal or not _active
			if attempt.completed and motion.settled:
				_start_result()
	elif _active and attempt != null and attempt.completed and motion.settled:
		_sync_process()
	_refresh()


func set_sound_enabled(value: bool) -> void:
	motion.set_sound_enabled(value)


func _entry_running() -> bool:
	return attempt != null and not attempt.completed and (entry_time < ENTRY_END or _entry_tail > 0.0)


func _result_running() -> bool:
	return (_active and not _returned and attempt != null and attempt.completed and motion.settled
		and result_elapsed < (.08 if _reduced else .28))


func _sync_process() -> void:
	set_process(_active and (_entry_running() or _result_running()))


func _process(delta: float) -> void:
	_advance_entry(delta)
	if _result_running():
		result_elapsed += delta
		result_idle += delta
		_canvas.queue_redraw()
	_sync_process()


func _start_result() -> void:
	result_elapsed = 0.0
	result_idle = 0.0
	next_picture_texture()
	_sync_process()


func result_reveal(primary := false) -> float:
	if _reduced:
		return smoothstep(0.0, .08, result_elapsed)
	return smoothstep(.14 if primary else .08, .28 if primary else .24, result_elapsed)


func result_offset(primary := false) -> float:
	return 0.0 if _reduced else 6.0 * (1.0 - result_reveal(primary))


func result_arrow_offset() -> float:
	if _reduced or result_idle < 1.5:
		return 0.0
	var phase := fposmod((result_idle - 1.5) / 2.8, 1.0)
	var leg := phase * 2.0 if phase <= .5 else (1.0 - phase) * 2.0
	return 2.0 * smoothstep(0.0, 1.0, leg)


func result_sheen() -> float:
	if _reduced or result_idle < 4.5:
		return 0.0
	var phase := fmod(result_idle - 4.5, 4.5)
	return phase / .26 if phase < .26 else -1.0


func result_subtitle() -> String:
	if not attempt.save_ok or completion_pending_save():
		return "保存未成功，请点继续或返回重试"
	var count := "%d/%d" % [attempt.placed.size(), attempt.puzzle.pieces.size()]
	var number := int(attempt.puzzle.number)
	var level: Dictionary = ROUTE_CATALOG.data.levels[number - 1]
	if level.checkpoint:
		var chapters := ["一", "二", "三", "四", "五"]
		return "第%s章完成 · %s 已入画册" % [chapters[int(attempt.puzzle.chapterId) - 1], count]
	return "%s 完整拼合 · 已入画册" % count


func _advance_entry(delta: float) -> void:
	if not _active or (entry_time >= ENTRY_END and _entry_tail <= 0):
		return
	var before := entry_time
	entry_time = minf(entry_time + delta, ENTRY_END)
	_entry_tail = maxf(0.0, _entry_tail - delta)
	if before < 0.87 and entry_time >= 0.87 and not attempt.puzzle.preset.is_empty():
		motion.play_entry_anchor()
	_sync_process()
	_redraw()


func _interrupt_entry() -> void:
	if entry_time >= ENTRY_END:
		return
	_entry_tail_start = entry_picture_alpha
	_entry_tail = ENTRY_RELEASE
	entry_time = ENTRY_END
	_redraw()


func _ui_click() -> void:
	if _active and motion.sound_enabled and not _returned:
		ui_click_requested.emit()


func logical(view_point: Vector2) -> Vector2:
	return (view_point - _layer.position) / _layer.scale


func viewport_point(local_point: Vector2) -> Vector2:
	return _layer.position + local_point * _layer.scale


func slot(id: String, page_number := 0) -> int:
	return attempt.page_pieces(page_number).find(id)


func slot_rect(index: int, total := -1) -> Rect2:
	var box: Rect2 = layout.slots[index]
	var count: int = attempt.candidates().size() if total < 0 else total
	if count <= 3:
		var pitch: float = layout.slots[1].get_center().x - layout.slots[0].get_center().x
		box.position.x = layout.tray.get_center().x + (index - (count - 1) * .5) * pitch - box.size.x * .5
	return box


func tray_origin(id: String, x: float, unit: float, angle: float) -> Vector2:
	var points := art.trace(id, Vector2.ZERO, unit, angle)
	var low := INF
	var high := -INF
	for point in points:
		low = minf(low, point.y)
		high = maxf(high, point.y)
	return Vector2(x, layout.tray.get_center().y - (low + high) * .5)


func slot_point(id: String, page_number := 0) -> Vector2:
	var index := slot(id, page_number)
	return Vector2.ZERO if index < 0 else tray_origin(id, slot_rect(index).get_center().x,
		layout.piece_unit, PI * .5 * float(attempt.turns[id]))


func rotate_rect(index: int) -> Rect2:
	var grab := slot_rect(index)
	return Rect2(grab.get_center().x - 22, grab.position.y - 8 - 44, 44, 44)


func rotate_center(index: int) -> Vector2:
	var hit := rotate_rect(index)
	var ids := attempt.page_pieces()
	if index < 0 or index >= ids.size():
		return hit.get_center()
	# A quarter turn swaps the cut's width and height. Reserve the larger span
	# once for every orientation, keeping the face still during rapid turns.
	var half_span: float = art.turn_span[ids[index]] * layout.piece_unit * 0.5
	var upper_tip: float = layout.tray.get_center().y - half_span
	var bottom := minf(upper_tip - 4.0, hit.end.y - 1.0)
	return Vector2(hit.get_center().x, bottom - layout.rotate_d * 0.5)


func tray_action_copy() -> String:
	if attempt.candidates().is_empty():
		return ""
	return "- 拖拼片入图框，横滑翻页 -" if attempt.page_count() > 1 else "- 拖拼片入图框 -"


func piece_cell(id: String) -> Vector2i:
	var p := attempt.piece(id)
	return Vector2i(int(p.col), int(p.row))


func cell_center(cell: Vector2i) -> Vector2:
	var area: Rect2 = layout.board
	return area.position + (Vector2(cell) + Vector2(0.5, 0.5)) * float(layout.cell)


func drag_lift() -> float:
	return clampf(20.0 + 4.0 * float(layout.cell) / float(layout.piece_unit), 24.0, 32.0)


func drag_shadow_drop() -> float:
	return lerpf(2.0, 6.0, _lift_amount)


func hint_expanded() -> bool:
	return not teaching and attempt.hint_available() and attempt.hint.expanded


func hint_action_visible() -> bool:
	if not hint_expanded() or not attempt.hint_answer().is_empty():
		return false
	var id: String = attempt.hint.target
	return absf(tray_shift) < 0.05 and not moved_tray.has(id) and travel.get("id", "") != id


func peeks() -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	if attempt.page_count() <= 1:
		return result
	var ids := attempt.candidates()
	var tray: Rect2 = layout.tray
	var y := float(layout.slots[0].get_center().y)
	for direction in [-1, 1]:
		var index := (attempt.page - 1) * 3 - 1 if direction < 0 else attempt.page * 3
		if index >= 0 and index < ids.size():
			var x := tray.position.x + 13 if direction < 0 else tray.end.x - 25
			result.append({"id":ids[index], "direction":direction, "rect":Rect2(x,y-36,12,72)})
	return result


func _motion_changed() -> void:
	if not visible or attempt == null or layout.is_empty():
		return
	_lamp.queue_redraw()
	if not _reduced and not attempt.hint.is_empty() and not attempt.hint_recommended().is_empty():
		_edit_tray.queue_redraw()
	var running := motion.playing or (motion.skipped and not motion.settled) or motion.rotate_player.is_playing()
	if running or _animated_scene_last:
		_redraw()
		_actions()
	elif motion.has_afterglow() or _afterglow_last:
		_dust.queue_redraw()
	_animated_scene_last = running
	_afterglow_last = motion.has_afterglow()


func _redraw() -> void:
	var goal_alpha := motion.goal_alpha()
	_ceremony_goal.position.y = -36.0 * (1.0 - goal_alpha)
	_ceremony_goal.modulate.a = goal_alpha
	_ceremony_nav.modulate.a = motion.navigation_alpha()
	var arrival := smoothstep(0.0, 0.25, entry_time)
	_desk.self_modulate = Color.WHITE.darkened((1.0 - arrival) * 0.07)
	_lamp.self_modulate = Color.WHITE.darkened((1.0 - arrival) * 0.16)
	_edit_tray.self_modulate = Color.WHITE.darkened(maxf(0.45 * overlays, 0.24 * entry_picture_alpha))
	_edit_tray.queue_redraw()
	_edit_tools.queue_redraw()
	_canvas.queue_redraw()
	_lamp.queue_redraw()
	_picture.queue_redraw()
	for layer in [_curtain, _instruments, _burst_light, _frame_shadow, _welding, _dust, _ceremony_goal, _ceremony_nav]:
		layer.queue_redraw()


func _queue_refresh() -> void:
	if _refresh_pending:
		return
	_refresh_pending = true
	_flush_refresh.call_deferred()


func _flush_refresh() -> void:
	if _refresh_pending:
		_refresh()


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	_refresh_pending = false
	if _drag_update_pending:
		_update_drag()
	var index := slot(attempt.selected)
	if index >= 0:
		_place_target("Rotate", rotate_rect(index))
	motion.set_ambient_blocked(_gesture == Gesture.LIFT or _modal or overlays > 0)
	_actions()
	_redraw()


func _actions() -> void:
	var result_filter := CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS if attempt.completed and motion.settled else CanvasItem.TEXTURE_FILTER_LINEAR
	_picture.texture_filter = result_filter
	_canvas.texture_filter = result_filter
	_well.visible = not (attempt.completed and motion.clean_picture_visible())
	var available := _active and visible and not _returned
	var unlocked := available and not _modal and overlays <= 0 and _gesture == Gesture.IDLE
	var editing := unlocked and not attempt.completed
	_targets.CloseReference.visible = available and _modal and _reference_key != "Reference"
	_targets.Back.visible = unlocked and (not attempt.completed or motion.can_return())
	_targets.Settings.visible = _targets.Back.visible
	_targets.Reference.visible = editing or (available and _reference_key == "Reference")
	_targets.ToolReference.visible = editing or (available and _modal)
	_targets.ToolReference.accessibility_name = "返回拼图" if _modal else "原图"
	_targets.CancelRestart.visible = editing and replay_restore_visible()
	_targets.Hint.visible = editing and not hint_expanded()
	_targets.Hint.accessibility_name = "免费提示剩余%d次" % attempt.free_hints_remaining() if attempt.three_free_hints() else "提示"
	var rotate_ready := slot(attempt.selected) >= 0 and motion.rotation_alpha() > 0.02
	_targets.Rotate.visible = editing and rotate_ready and travel.get("id", "") != attempt.selected and absf(tray_shift) < 0.05
	_targets.SkipTeaching.visible = editing and teaching
	_place_target("HideNote", layout.teach_hide if teaching else layout.hint)
	_targets.HideNote.accessibility_name = "收起" if teaching else "收起提示"
	_targets.HideNote.visible = editing and (teaching or hint_expanded())
	_targets.HintAction.visible = editing and hint_action_visible()
	_targets.HintAction.accessibility_name = "本关免费提示已用完" if attempt.hint_quota_exhausted() else "显示一步"
	_targets.Skip.visible = unlocked and attempt.completed and motion.can_skip()
	_targets.Return.visible = unlocked and attempt.completed and motion.can_return()
	_targets.Return.accessibility_name = return_label()
	_targets.Back.accessibility_name = exit_label()
	_targets.RouteReturn.accessibility_name = exit_label()
	var settled := unlocked and attempt.completed and motion.settled
	_targets.Wallpaper.visible = settled
	_targets.Postcard.visible = settled
	_targets.Wallpaper.disabled = not result_export_ready()
	_targets.Postcard.disabled = not result_export_ready()
	_targets.RouteReturn.visible = settled
	var result := result_layout()
	if motion.settled:
		_place_target("Back", result.back)
		_place_target("Settings", result.menu)
	_place_target("Return", result.next if motion.settled else layout["return"])
	_place_target("Wallpaper", result.wallpaper)
	_place_target("Postcard", result.postcard)
	_place_target("RouteReturn", result.exit)
	if motion.settled:
		for key in ["Wallpaper", "Postcard", "Return", "RouteReturn"]:
			_targets[key].place(_targets[key].visual_bounds, _minimum_hit.max(Vector2(44, 44)))


func _input(event: InputEvent) -> void:
	if not _active or not visible:
		return
	if (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.pressed:
		_interrupt_entry()
		if attempt != null and attempt.completed and motion.settled:
			result_idle = 0.0
	if not event is InputEventScreenTouch:
		return
	if event.pressed and _pointer >= 0 and event.index != _pointer:
		_blocked_touches[_pointer] = true
		_blocked_touches[event.index] = true
		_cancel_gesture()
	elif event.pressed and not _blocked_touches.is_empty():
		_blocked_touches[event.index] = true
	elif not event.pressed:
		_blocked_touches.erase(event.index)


func _gui_input(event: InputEvent) -> void:
	if not _active or attempt == null or layout.is_empty() or not _blocked_touches.is_empty():
		return
	if event is InputEventScreenTouch:
		if event.canceled:
			_cancel_gesture()
		elif event.pressed:
			_pointer_down(logical(event.position), event.index)
		else:
			_pointer_up(logical(event.position), event.index)
		accept_event()
	elif event is InputEventScreenDrag and (_pointer == event.index or _modal_pointer == event.index):
		_pointer_move(logical(event.position))
		accept_event()
	elif event.device != InputEvent.DEVICE_ID_EMULATION:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.is_canceled():
				_cancel_gesture()
			elif event.pressed:
				_pointer_down(logical(event.position), -1)
			else:
				_pointer_up(logical(event.position), -1)
			accept_event()
		elif event is InputEventMouseMotion and (_pointer == -1 or _modal_pointer == -1):
			_pointer_move(logical(event.position))
			accept_event()


func _pointer_down(point: Vector2, index: int) -> void:
	_interrupt_entry()
	if _modal:
		if _modal_pointer == NO_POINTER and _reference_close_area(point):
			_modal_pointer = index
			_reference_press = point
		return
	if overlays > 0 or _pointer != NO_POINTER or attempt.completed or _returned:
		return
	if not layout.tray.has_point(point):
		var cell := Layout.cell_at(layout.board, layout.cell, point)
		if cell != INVALID_CELL:
			for id in attempt.placed:
				if piece_cell(id) == cell:
					_pointer = index
					_gesture = Gesture.PRESS
					_fixed_press = id
					_refresh()
					break
		return
	_stop_motion("page")
	tray_shift = 0
	_pointer = index
	_gesture = Gesture.PRESS
	_press = point
	_latest = point
	_grabbed = ""
	var ids := attempt.page_pieces()
	for i in ids.size():
		if slot_rect(i).has_point(point):
			_grabbed = ids[i]
			_grab_offset = (point - slot_point(ids[i])) / float(layout.piece_unit)
			break
	_refresh()


func _pointer_move(point: Vector2) -> void:
	if _modal:
		if point.distance_to(_reference_press) >= 8:
			_modal_pointer = NO_POINTER
		return
	if not _fixed_press.is_empty():
		if Layout.cell_at(layout.board, layout.cell, point) != piece_cell(_fixed_press):
			_cancel_gesture()
		return
	_latest = point
	var delta := point - _press
	if _gesture in [Gesture.PRESS, Gesture.PAGE] and not _grabbed.is_empty() and -delta.y >= 9 and (_gesture != Gesture.PAGE or -delta.y >= delta.length() * 0.38):
		_start_lift()
	elif _gesture == Gesture.PRESS and absf(delta.x) >= 7 and absf(delta.x) > absf(delta.y) and attempt.page_count() > 1:
		_gesture = Gesture.PAGE
	if _gesture == Gesture.LIFT:
		_drag_update_pending = true
	elif _gesture == Gesture.PAGE:
		var limited := (delta.x > 0 and attempt.page == 1) or (delta.x < 0 and attempt.page == attempt.page_count())
		tray_shift = clampf(delta.x * (0.35 if limited else 1.0), -float(layout.tray.size.x), float(layout.tray.size.x))
	_queue_refresh()


func _pointer_up(point: Vector2, index: int) -> void:
	if _modal or overlays > 0:
		if index == _modal_pointer:
			_modal_pointer = NO_POINTER
			if _modal and _reference_close_area(point) and point.distance_to(_reference_press) < 8:
				toggle_reference()
		return
	if index != _pointer or _pointer == NO_POINTER:
		return
	_latest = point
	var delta := point - _press
	var stage := _gesture
	_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	if not _fixed_press.is_empty():
		var id := _fixed_press
		_fixed_press = ""
		if Layout.cell_at(layout.board, layout.cell, point) == piece_cell(id):
			_ui_click()
			_show_fixed(id)
	elif stage == Gesture.LIFT:
		_commit_release()
	elif stage == Gesture.PAGE:
		var page_delta := -signi(int(delta.x)) if absf(delta.x) >= 28 and absf(delta.x) > absf(delta.y) else 0
		_turn_page(attempt.page + page_delta)
	elif stage == Gesture.PRESS and delta.length() < 8 and not _grabbed.is_empty():
		if attempt.selected == _grabbed:
			_rotate()
		else:
			_select(_grabbed)
	_grabbed = ""
	_refresh()


func _select(id: String, play_sound := true) -> void:
	var previous := slot(attempt.selected)
	var previous_alpha := motion.rotation_alpha()
	if attempt.selected != id and attempt.select(id):
		note = ""
		spin_id = ""
		if previous >= 0:
			rotate_departure = previous
			_animate("departure", previous_alpha, 0, 0.08, func(value: float): rotate_departure_alpha = value)
		tray_note_alpha = 1.0
		motion.reveal_rotate()
		if play_sound:
			motion.play_sfx("chart_select")
		progress_changed.emit()


func _start_lift() -> void:
	_select(_grabbed, false)
	_stop_motion("reject")
	rejected_alpha = 0.0
	rejected_cell = INVALID_CELL
	_stop_motion("spin")
	spin_id = ""
	_stop_motion("page")
	_stop_motion("reorder")
	_stop_motion("travel")
	travel.clear()
	moved_tray.clear()
	tray_shift = 0
	_gesture = Gesture.LIFT
	attempt.drag_active = true
	drag_id = _grabbed
	preview = INVALID_CELL
	preview_alpha = 0.0
	_lift_amount = 1.0 if _reduced else 0.0
	motion.play_sfx("chart_lift")
	if not _reduced:
		_animate("lift", 0, 1, 0.11, func(value: float):
			_lift_amount = value
			_update_drag(), Tween.TRANS_QUAD)
	_update_drag()


func _update_drag() -> void:
	_drag_update_pending = false
	drag_unit = lerpf(layout.piece_unit, layout.cell, _lift_amount)
	drag_center = _latest - _grab_offset * drag_unit - Vector2(0, drag_lift() * _lift_amount)
	var anchor := _latest - _grab_offset * float(layout.cell) - Vector2(0, drag_lift())
	var current := Layout.cell_at(layout.board, layout.cell, anchor)
	if current != preview:
		preview = current
		preview_alpha = 0 if not _reduced else 1
		_animate("preview", preview_alpha, 1, 0.08, func(value: float): preview_alpha = value)


func _commit_release() -> void:
	_stop_motion("lift")
	var id := drag_id
	var start := drag_center
	var unit := drag_unit
	# The drop evaluates the final finger coordinate at the settled grab offset.
	_lift_amount = 1
	_update_drag()
	var cell := preview
	var origin := slot_point(id)
	var previous: Array[String] = attempt.page_pieces()
	var previous_page := attempt.page
	var angle := float(attempt.turns[id]) * PI * 0.5
	var result := attempt.release_piece(id, cell.y, cell.x)
	_record_drop_feedback(id, str(result.reason))
	drag_id = ""
	preview = INVALID_CELL
	attempt.drag_active = false
	if result.ok:
		_menu_restart = false
		_stop_motion("tray_note")
		tray_note_alpha = 1.0
		note = ""
		last_cell = cell
		var end := cell_center(cell)
		if attempt.completed:
			note = "通关待保存" if completion_pending_save() else ""
			var tier := "C" if not result.firstClear else ("B" if not finish_marks.is_empty() else "A")
			motion.begin(tier, clean_streak)
		else:
			motion.play_snap(clean_streak)
			if not _reduced:
				snap_alpha = 1.0 + 0.08 * maxi(0, clean_streak - 1)
				_flight(id, end, end, float(layout.cell) * 1.03, layout.cell, 0.0, 0.12, "settle")
				_animate("snap", snap_alpha, 0, 0.22, func(value: float): snap_alpha = value)
			else:
				snap_alpha = 0
			_reorder(previous, previous_page)
		progress_changed.emit()
	else:
		motion.play_sfx("chart_reject")
		match result.reason:
			"wrong-slot":
				_short_note("先按住左下角核对原图" if _wrong_times.size() >= 3 else "换个位置试试")
			"wrong-turn":
				_short_note("位置对了，转一转")
			"occupied":
				_short_note("这里已有拼片")
		if result.reason == "wrong-turn":
			rejected_cell = cell
			rejected_alpha = 1
			_animate("reject", 1, 0, 0.32 if not _reduced else 0.18, func(value: float): rejected_alpha = value)
		if not _reduced:
			_flight(id, start, origin, unit, layout.piece_unit, angle, 0.19, str(result.reason))
		motion.reveal_rotate()


func _record_drop_feedback(id: String, reason: String) -> void:
	if reason == "valid":
		clean_streak = 0 if _tried_incorrectly.has(id) else mini(clean_streak + 1, 4)
		_tried_incorrectly.erase(id)
	elif reason in ["wrong-slot", "occupied", "wrong-turn"]:
		clean_streak = 0
		_tried_incorrectly[id] = true
	if reason != "wrong-slot" or _wrong_piece != id:
		_wrong_times.clear()
	_wrong_piece = id
	if reason == "wrong-slot":
		var now := Time.get_ticks_msec()
		while not _wrong_times.is_empty() and (now - _wrong_times[0] > 3000 or _wrong_times.size() >= 3):
			_wrong_times.pop_front()
		_wrong_times.append(now)


func _reset_drop_feedback() -> void:
	clean_streak = 0
	_tried_incorrectly.clear()
	_wrong_times.clear()
	_wrong_piece = ""


func _reorder(previous: Array[String], previous_page: int) -> void:
	moved_tray.clear()
	if _reduced:
		return
	if attempt.page < previous_page:
		tray_shift = -float(layout.tray.size.x)
		_animate("page", tray_shift, 0, 0.18, func(v: float): tray_shift = v,
			Tween.TRANS_CUBIC, Tween.EASE_OUT, 0.06)
		return
	var next := attempt.page_pieces()
	for i in next.size():
		var before := previous.find(next[i])
		var start: Vector2 = tray_origin(next[i], slot_rect(before, attempt.candidates().size() + 1).get_center().x, layout.piece_unit, PI * .5 * float(attempt.turns[next[i]])) if before >= 0 else Vector2(layout.tray.end.x + 22, slot_point(next[i]).y)
		moved_tray[next[i]] = {"start":start,"t":0.0}
	_animate("reorder", 0, 1, 0.18, func(value: float):
		for item in moved_tray.values():
			item.t = value
		if value >= 1:
			moved_tray.clear())


func _turn_page(to_page: int) -> void:
	var before := attempt.page
	if attempt.change_page(to_page):
		_stop_motion("tray_note")
		tray_note_alpha = 1.0
		note = ""
		tray_shift += (to_page - before) * float(layout.tray.size.x)
		motion.play_sfx("chart_page")
		progress_changed.emit()
	_animate("page", tray_shift, 0, 0.15 if before == attempt.page else 0.18, func(value: float): tray_shift = value)
	_refresh()


func _rotate() -> void:
	if attempt.selected.is_empty():
		return
	var id := attempt.selected
	var prior := PI * 0.5 * float(attempt.turns[id])
	var base := spin_angle if spin_id == id else prior
	var from_scale := spin_scale if spin_id == id else 1.0
	_spin_target = _spin_target + PI * 0.5 if spin_id == id else prior + PI * 0.5
	var finishing := _spin_target
	if not attempt.rotate():
		return
	note = ""
	motion.play_sfx("chart_rotate")
	spin_id = id
	_animate("spin", 0, 1, 0.17, func(f: float):
		var angle_progress: float = Tween.interpolate_value(0.0, 1.0, f, 1.0, Tween.TRANS_CUBIC, Tween.EASE_IN_OUT)
		spin_angle = lerpf(base, finishing, angle_progress)
		spin_scale = lerpf(from_scale, Layout.TURN_SCALE, f * 4) if f < 0.25 else lerpf(Layout.TURN_SCALE, 1.0, clampf((f - 0.75) * 4, 0, 1))
		if f >= 1:
			spin_id = "", Tween.TRANS_LINEAR)
	progress_changed.emit()
	_refresh()


func tray_guidance_visible() -> bool:
	return not attempt.candidates().is_empty()


func replay_restore_visible() -> bool:
	return _menu_restart and not _modal and overlays <= 0 and not teaching and not hint_expanded() and not attempt.completed


func _cancel_restart() -> void:
	if not replay_restore_visible() or attempt.history.is_empty() or attempt.history.back().kind != "restart":
		return
	if attempt.undo():
		_menu_restart = false
		_reset_drop_feedback()
		note = ""
		_settle_input()
		if attempt.completed:
			motion.settle()
		elif not attempt.selected.is_empty():
			motion.reveal_rotate()
		progress_changed.emit()
		_refresh()


func _flight(id: String, from: Vector2, to: Vector2, old_size: float, new_size: float, angle: float,
		duration: float, kind: String) -> void:
	travel = {"id":id,"center":from,"unit":old_size,"angle":angle,"kind":kind}
	_animate("travel", 0, 1, duration, func(f: float):
		var t := 1.0 - pow(1.0 - f, 3.0)
		travel.center = from.lerp(to, t)
		travel.unit = lerpf(old_size, new_size, t)
		var wobble := minf(f * duration / 0.12, 1.0)
		travel.angle = angle + deg_to_rad(2.5) * sin(wobble * TAU) if kind == "wrong-turn" else angle
		if f >= 1:
			travel.clear(), Tween.TRANS_LINEAR)


func _show_fixed(id: String) -> void:
	fixed_flash = id
	fixed_alpha = 1
	_animate("fixed", 1, 0, 0.16, func(v: float): fixed_alpha = v)
	_short_note("已固定")


func _short_note(copy: String) -> void:
	note = copy
	_feedback_epoch += 1
	var current := _feedback_epoch
	get_tree().create_timer(1.4).timeout.connect(func():
		if current == _feedback_epoch and note == copy:
			note = ""
			_refresh())


func _hint() -> void:
	teaching = false
	var old_page := attempt.page
	attempt.advance_hint()
	if old_page != attempt.page:
		# Show the destination tray directly, without sweeping through unrelated pages.
		_stop_motion("page")
		_stop_motion("reorder")
		moved_tray.clear()
		tray_shift = 0.0
		progress_changed.emit()
	_note_motion()
	_refresh()


func _hint_action() -> void:
	if not hint_action_visible():
		return
	if attempt.reveal_hint():
		_ui_click()
		tray_note_alpha = 1.0
		motion.reveal_rotate()
		hint_marks_alpha = 0.0
		_animate("hint_marks", 0, 1, 0.18, func(value: float): hint_marks_alpha = value)
	elif attempt.hint_quota_exhausted():
		_short_note("本关免费提示已用完")
	elif not attempt.save_ok:
		_short_note("请再点显示一步")
	_note_motion()
	_refresh()


func _note_motion() -> void:
	hint_phase = 0.0 if not _reduced else 1.0
	_animate("note", hint_phase, 1, 0.14, func(value: float): hint_phase = value)


func _hide_teaching() -> void:
	teaching = false
	_note_motion()
	_refresh()


func _hide_note() -> void:
	if teaching:
		_hide_teaching()
	else:
		attempt.collapse_hint()
		_note_motion()
		_refresh()


func show_rules() -> void:
	if not attempt.completed:
		teaching = true
		_note_motion()
		_refresh()


func _reference_close_area(point: Vector2) -> bool:
	return layout.board.has_point(point) or point.y >= layout.tray.position.y


func _reference_down(key: String) -> void:
	if not _active or _reference_key != "":
		return
	_interrupt_entry()
	_reference_key = key
	_peek = false
	_peek_timer = create_tween()
	_peek_timer.tween_interval(0.25)
	_peek_timer.tween_callback(func():
		if _reference_key == key and _targets[key].button_pressed:
			_peek = true
			if not _modal:
				toggle_reference())


func _reference_up(key: String) -> void:
	if key != _reference_key:
		return
	_stop_peek_timer()
	if _peek and _modal:
		toggle_reference()
	_reference_key = ""
	# BaseButton can emit pressed on the same release after button_up.
	_finish_reference_release.call_deferred()


func _finish_reference_release() -> void:
	if _reference_key.is_empty():
		_peek = false
		_refresh()


func _stop_peek_timer() -> void:
	if _peek_timer != null:
		_peek_timer.kill()
		_peek_timer = null


func toggle_reference() -> void:
	if attempt.completed or _returned:
		return
	_cancel_gesture()
	_modal = not _modal
	attempt.obscured = _modal or overlays > 0.0
	motion.play_reference(_modal, _peek)
	_animate("overlay", overlays, 1.0 if _modal else 0.0, 0.18 if _modal else 0.14, func(value: float):
		overlays = value
		attempt.obscured = _modal or value > 0.0 or not _active
		_refresh(), Tween.TRANS_CUBIC)
	_refresh()


func completion_pending_save() -> bool:
	return attempt != null and attempt.completed and attempt.completion_receipt().is_empty()


func restart_allowed() -> bool:
	return attempt != null and attempt.can_restart()


func restart() -> void:
	if not restart_allowed():
		note = "请先保存并返回航线"
		_refresh()
		return
	motion.reset_for_board()
	_settle_input()
	_reset_drop_feedback()
	attempt.obscured = false
	_menu_restart = attempt.restart()
	teaching = false
	last_cell = INVALID_CELL
	progress_changed.emit()
	_refresh()


func request_back() -> void:
	if not _active or not is_visible_in_tree():
		return
	if _modal or overlays > 0:
		if _modal:
			toggle_reference()
	elif not _returned and (not attempt.completed or motion.can_return()):
		if attempt.completed:
			_return_complete()
		else:
			_ui_click()
			_exit({})


func _skip() -> void:
	if not _active or not motion.can_skip():
		return
	_ui_click()
	motion.skip()
	_refresh()


func _return_complete() -> void:
	if not _active or not motion.can_return() or not attempt.completed or _returned:
		return
	_continue_result = false
	request_continue()
	if not _returned:
		_continue_result = true
		_refresh()


func request_continue() -> void:
	if not _active or not motion.can_return() or not attempt.completed or _returned:
		return
	_ui_click()
	if completion_pending_save():
		if not attempt.save():
			receipt_save_failed()
			return
		progress_changed.emit()
	var receipt := attempt.completion_receipt()
	if not receipt.is_empty():
		note = ""
		_exit(receipt, _continue_result)


func receipt_save_failed() -> void:
	_returned = false
	note = "保存未成功，请再点按钮重试"
	motion.settle()
	_refresh()


func _exit(receipt: Dictionary, advance := false) -> void:
	_returned = true
	motion.stop_audio()
	_settle_input()
	_actions()
	if advance:
		continue_requested.emit(receipt)
	else:
		back_requested.emit(receipt)


func _cancel_gesture() -> void:
	_pointer = NO_POINTER
	_modal_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	_grabbed = ""
	_fixed_press = ""
	drag_id = ""
	preview = INVALID_CELL
	_drag_update_pending = false
	_refresh_pending = false
	tray_shift = 0.0
	if attempt != null:
		attempt.drag_active = false
	_refresh()


func _settle_input() -> void:
	entry_time = ENTRY_END
	_entry_tail = 0.0
	set_process(false)
	for key in _tweens.keys():
		_stop_motion(key)
	spin_id = ""
	travel.clear()
	moved_tray.clear()
	rejected_alpha = 0.0
	fixed_alpha = 0.0
	snap_alpha = 0.0
	rotate_departure = -1
	rotate_departure_alpha = 0.0
	tray_note_alpha = 1.0
	_stop_peek_timer()
	_reference_key = ""
	if _peek:
		_modal = false
	_peek = false
	pressed_depth.clear()
	hint_phase = 1.0
	hint_marks_alpha = 1.0
	overlays = 1.0 if _modal else 0.0
	_blocked_touches.clear()
	_cancel_gesture()


func _stop_motion(key: String) -> void:
	if _tweens.has(key):
		_tweens[key].kill()
		_tweens.erase(key)


func _animate(key: String, from: float, to: float, time: float, setter: Callable,
		trans := Tween.TRANS_CUBIC, direction := Tween.EASE_OUT, delay := 0.0) -> void:
	_stop_motion(key)
	var result_press := key in ["Wallpaper", "Postcard", "Return", "RouteReturn", "Back", "Settings"] and attempt.completed and motion.settled
	if _reduced and result_press:
		time = .08
	if _reduced and key != "reject" and not result_press:
		setter.call(to)
		_redraw()
		return
	var tween := create_tween().set_trans(trans).set_ease(direction)
	_tweens[key] = tween
	tween.tween_method(func(value: float):
		setter.call(value)
		if key in ["page", "travel", "reorder"]:
			_actions()
		_redraw(), from, to, time).set_delay(delay)
	tween.finished.connect(func(): _tweens.erase(key))


func wechat_has_motion() -> bool:
	return _entry_running() or _result_running() or _pointer != NO_POINTER or motion.playing or motion.has_afterglow() \
		or (motion.skipped and not motion.settled) or motion.rotate_player.is_playing() or not _tweens.is_empty()


func next_level() -> int:
	return CompletionAction.next_level(int(attempt.puzzle.number), ROUTE_CATALOG.data.levels.size())


func return_label() -> String:
	return CompletionAction.label(next_level() if _continue_result else 0)


func set_album_origin(value: bool) -> void:
	_album_origin = value
	_refresh()


func exit_label() -> String:
	return "返回画册" if _album_origin else "返回航线"


func result_layout() -> Dictionary:
	return Layout.result(layout)


func next_picture() -> Dictionary:
	var number := next_level()
	return PICTURE_CATALOG.data.puzzles.get("J%02d" % number, {}) if number > 0 else {}


func next_picture_texture() -> Texture2D:
	var puzzle := next_picture()
	if puzzle.is_empty():
		return null
	if _next_picture_id != str(puzzle.id):
		# Only the upcoming painting is retained by the result preview.
		_next_picture = load(Art.PLAY + str(puzzle.image)) as Texture2D
		_next_picture_id = str(puzzle.id)
	return _next_picture


func result_export_ready() -> bool:
	return (_active and visible and not _returned and not _modal and overlays <= 0
		and attempt != null and attempt.completed and motion.settled
		and not attempt.completion_receipt().is_empty())


func request_wallpaper() -> void:
	if result_export_ready():
		_ui_click()
		wallpaper_requested.emit()


func request_postcard() -> void:
	if result_export_ready():
		_ui_click()
		postcard_requested.emit()
