extends Control

signal back_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed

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

enum Gesture { IDLE, PRESS, PAGE, LIFT }

@onready var motion: Ceremony = $Ceremony

var attempt: Attempt
var layout: Dictionary = {}
var art: Art
var paint: Paint
var finish_marks: Dictionary = {}
var native_capsule := Rect2()
var teaching := false
var overlays := 0.0
var hint_phase := 1.0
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
var undo_alpha := 0.0

var _layer: Control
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
var _grab_offset := Vector2.ZERO
var _lift_amount := 0.0
var _modal_pointer := NO_POINTER
var _modal_press_outside := false
var _spin_target := 0.0
var _tweens: Dictionary = {}
var _feedback_epoch := 0
var _animated_scene_last := false


func _ready() -> void:
	hide()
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
	_canvas = _painter("ChartArt", paint.draw)
	_canvas.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_ceremony_nav = _painter("CeremonyNavigation", paint.ceremony_nav)
	_ceremony_nav.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_target("Back", "返回选关", request_back)
	_target("Settings", "设置", func(): menu_requested.emit())
	_target("Reference", "查看全图", toggle_reference)
	_target("CloseReference", "收起全图", toggle_reference)
	_target("Rotate", "顺时针旋转", _rotate)
	_target("Undo", "撤销", _undo)
	_target("Hint", "提示", _hint)
	_target("SkipTeaching", "跳过教学", _hide_teaching)
	_target("HideNote", "收起", _hide_note)
	_target("HintAction", "显示一步", _hint_action)
	_target("Skip", "跳过演出", _skip)
	_target("Return", "返回航线", _return_complete)
	motion.changed.connect(_motion_changed)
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
	node.pressed.connect(callback)
	if key in ["Rotate", "Undo", "Hint"]:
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
	var release := 0.09 if key == "Rotate" else 0.10
	_animate(key, pressed_depth.get(key, 0.0), float(down), 0.06 if down else release,
		func(value: float): pressed_depth[key] = value)


func begin(session: Attempt, marks: Dictionary = {}) -> void:
	attempt = session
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
	if attempt.completed:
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
	var fixed_targets := {"Reference": "thumb", "Undo": "undo", "Hint": "hint",
		"SkipTeaching": "teach_skip", "HideNote": "teach_hide", "HintAction": "teach_skip",
		"Skip": "skip", "Return": "return"}
	for key in fixed_targets:
		_targets[key].place(layout[fixed_targets[key]])
	_targets.CloseReference.place(close_reference_rect())
	var back: Rect2 = layout.back
	NavKeys.place(_targets.Back, _targets.Settings, back.get_center().x - 38, back.get_center().y, 1.0, 52.0)
	_refresh()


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
	attempt.obscured = _modal or not _active
	motion.set_suspended(not _active)
	_refresh()


func set_reduced_motion(value: bool) -> void:
	_reduced = value
	motion.set_reduced_motion(value)
	if value:
		_settle_input()
		if _modal:
			overlays = 1.0
	_refresh()


func set_sound_enabled(value: bool) -> void:
	motion.set_sound_enabled(value)


func logical(view_point: Vector2) -> Vector2:
	return (view_point - _layer.position) / _layer.scale


func viewport_point(local_point: Vector2) -> Vector2:
	return _layer.position + local_point * _layer.scale


func slot(id: String, page_number := 0) -> int:
	return attempt.page_pieces(page_number).find(id)


func slot_point(id: String) -> Vector2:
	var index := slot(id)
	return Vector2.ZERO if index < 0 else layout.slots[index].get_center()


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
	return not teaching and not attempt.hint.is_empty() and attempt.hint.get("expanded", false) and not attempt.completed


func hint_action_visible() -> bool:
	return hint_expanded() and attempt.hint.layer == 3 and attempt.hint_answer().is_empty()


func hint_action_copy() -> String:
	return "去目标页" if attempt.hint_page() != attempt.page else "显示一步"


func close_reference_rect() -> Rect2:
	var box: Rect2 = layout.reference
	return Rect2(box.end.x - 52, box.position.y + 8, 44, 44)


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
	var running := motion.playing or (motion.skipped and not motion.settled) or motion.rotate_player.is_playing()
	if running or _animated_scene_last:
		_redraw()
		_actions()
	elif motion.has_afterglow():
		_dust.queue_redraw()
	_animated_scene_last = running


func _redraw() -> void:
	var goal_alpha := motion.goal_alpha()
	_ceremony_goal.position.y = -36.0 * (1.0 - goal_alpha)
	_ceremony_goal.modulate.a = goal_alpha
	_ceremony_nav.modulate.a = motion.navigation_alpha()
	_canvas.queue_redraw()
	_lamp.queue_redraw()
	_picture.queue_redraw()
	for layer in [_curtain, _instruments, _burst_light, _frame_shadow, _welding, _dust, _ceremony_goal, _ceremony_nav]:
		layer.queue_redraw()


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	var index := slot(attempt.selected)
	if index >= 0:
		_targets.Rotate.place(layout.rotates[index])
	motion.set_ambient_blocked(_gesture == Gesture.LIFT or _modal or overlays > 0)
	_actions()
	_redraw()


func _actions() -> void:
	_well.visible = not (attempt.completed and motion.clean_picture_visible())
	var available := _active and visible and not _returned
	var unlocked := available and not _modal and overlays <= 0 and _gesture == Gesture.IDLE
	var editing := unlocked and not attempt.completed
	_targets.CloseReference.visible = available and _modal and overlays > 0.02
	_targets.Back.visible = unlocked and (not attempt.completed or motion.can_return())
	_targets.Settings.visible = _targets.Back.visible
	_targets.Reference.visible = editing and (not hint_expanded() or attempt.hint_answer().is_empty())
	_targets.Undo.visible = editing
	var undo_disabled := attempt.history.is_empty()
	if _targets.Undo.disabled != undo_disabled:
		_targets.Undo.disabled = undo_disabled
		_animate("undo_skin", undo_alpha, float(not undo_disabled), 0.12, func(value: float): undo_alpha = value)
	_targets.Hint.visible = editing
	var rotate_ready := slot(attempt.selected) >= 0 and motion.rotation_alpha() > 0.02
	_targets.Rotate.visible = editing and rotate_ready and travel.get("id", "") != attempt.selected and absf(tray_shift) < 0.05
	_targets.SkipTeaching.visible = editing and teaching
	_targets.HideNote.visible = editing and (teaching or hint_expanded())
	_targets.HintAction.visible = editing and hint_action_visible()
	_targets.HintAction.accessibility_name = hint_action_copy() if _targets.HintAction.visible else "显示一步"
	_targets.Skip.visible = unlocked and attempt.completed and motion.can_skip()
	_targets.Return.visible = unlocked and attempt.completed and motion.can_return()


func _input(event: InputEvent) -> void:
	if not _active or not visible or not event is InputEventScreenTouch:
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
	elif event is InputEventScreenDrag and _pointer == event.index:
		_pointer_move(logical(event.position))
		accept_event()
	elif event.device != InputEvent.DEVICE_ID_EMULATION:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_pointer_down(logical(event.position), -1)
			else:
				_pointer_up(logical(event.position), -1)
			accept_event()
		elif event is InputEventMouseMotion and _pointer == -1:
			_pointer_move(logical(event.position))
			accept_event()


func _pointer_down(point: Vector2, index: int) -> void:
	if _modal:
		_modal_pointer = index
		_modal_press_outside = not layout.reference.has_point(point)
		return
	if overlays > 0 or _pointer != NO_POINTER or attempt.completed or _returned:
		return
	if not layout.tray.has_point(point):
		var cell := Layout.cell_at(layout.board, layout.cell, point)
		if cell != INVALID_CELL:
			for id in attempt.placed:
				if piece_cell(id) == cell:
					_show_fixed(id)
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
		if layout.slots[i].has_point(point):
			_grabbed = ids[i]
			_grab_offset = (point - layout.slots[i].get_center()) / float(layout.piece_unit)
			break
	_refresh()


func _pointer_move(point: Vector2) -> void:
	_latest = point
	var delta := point - _press
	if _gesture in [Gesture.PRESS, Gesture.PAGE] and not _grabbed.is_empty() and -delta.y >= 9 and (_gesture != Gesture.PAGE or -delta.y >= delta.length() * 0.38):
		_start_lift()
	elif _gesture == Gesture.PRESS and absf(delta.x) >= 7 and absf(delta.x) > absf(delta.y) and attempt.page_count() > 1:
		_gesture = Gesture.PAGE
	if _gesture == Gesture.LIFT:
		_update_drag()
	elif _gesture == Gesture.PAGE:
		var limited := (delta.x > 0 and attempt.page == 1) or (delta.x < 0 and attempt.page == attempt.page_count())
		tray_shift = clampf(delta.x * (0.35 if limited else 1.0), -float(layout.tray.size.x), float(layout.tray.size.x))
	_refresh()


func _pointer_up(point: Vector2, index: int) -> void:
	if _modal or overlays > 0:
		if index == _modal_pointer and _modal_press_outside and _modal and not layout.reference.has_point(point):
			toggle_reference()
		_modal_pointer = NO_POINTER
		return
	if index != _pointer or _pointer == NO_POINTER:
		return
	_latest = point
	var delta := point - _press
	var stage := _gesture
	_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	if stage == Gesture.LIFT:
		_commit_release()
	elif stage == Gesture.PAGE:
		var page_delta := -signi(int(delta.x)) if absf(delta.x) >= 28 and absf(delta.x) > absf(delta.y) else 0
		_turn_page(attempt.page + page_delta)
	elif stage == Gesture.PRESS and delta.length() < 8 and not _grabbed.is_empty():
		_select(_grabbed)
	_grabbed = ""
	_refresh()


func _select(id: String) -> void:
	var previous := slot(attempt.selected)
	var previous_alpha := motion.rotation_alpha()
	if attempt.selected != id and attempt.select(id):
		spin_id = ""
		if previous >= 0:
			rotate_departure = previous
			_animate("departure", previous_alpha, 0, 0.08, func(value: float): rotate_departure_alpha = value)
		_animate("tray_note", tray_note_alpha, 0, 0.10, func(value: float): tray_note_alpha = value)
		motion.reveal_rotate()
		motion.play_sfx("chart_select")
		progress_changed.emit()


func _start_lift() -> void:
	_select(_grabbed)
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
	drag_unit = lerpf(layout.piece_unit, layout.cell, _lift_amount)
	drag_center = _latest - _grab_offset * drag_unit - Vector2(0, drag_lift() * _lift_amount)
	var anchor := _latest - _grab_offset * float(layout.cell) - Vector2(0, drag_lift())
	var current := Layout.cell_at(layout.board, layout.cell, anchor)
	if current != preview:
		preview = current
		preview_alpha = 0 if not _reduced else 1
		_animate("preview", preview_alpha, 1, 0.08, func(value: float): preview_alpha = value)
	if preview != INVALID_CELL:
		drag_center = drag_center.lerp(cell_center(preview), 0.24 * preview_alpha * _lift_amount)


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
	drag_id = ""
	preview = INVALID_CELL
	attempt.drag_active = false
	if result.ok:
		last_cell = cell
		var end := cell_center(cell)
		if attempt.completed:
			var tier := "C" if not result.firstClear else ("B" if not finish_marks.is_empty() else "A")
			motion.begin(tier)
		else:
			motion.play_sfx("chart_snap")
			if not _reduced:
				snap_alpha = 1
				_flight(id, end, end, float(layout.cell) * 1.03, layout.cell, 0.0, 0.12, "settle")
				_animate("snap", 1, 0, 0.22, func(value: float): snap_alpha = value)
			else:
				snap_alpha = 0
			_reorder(previous, previous_page)
		progress_changed.emit()
	else:
		motion.play_sfx("chart_reject")
		if result.reason == "wrong-turn":
			rejected_cell = cell
			rejected_alpha = 1
			_animate("reject", 1, 0, 0.32 if not _reduced else 0.18, func(value: float): rejected_alpha = value)
		if not _reduced:
			_flight(id, start, origin, unit, layout.piece_unit, angle, 0.19, str(result.reason))
		motion.reveal_rotate()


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
		var start: Vector2 = layout.slots[before].get_center() if before >= 0 else Vector2(layout.tray.end.x + 22, layout.slots[i].get_center().y)
		moved_tray[next[i]] = {"start":start,"t":0.0}
	_animate("reorder", 0, 1, 0.18, func(value: float):
		for item in moved_tray.values():
			item.t = value
		if value >= 1:
			moved_tray.clear())


func _turn_page(to_page: int) -> void:
	var before := attempt.page
	if attempt.change_page(to_page):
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


func _undo() -> void:
	var before := attempt.placed.duplicate()
	_stop_motion("travel")
	travel.clear()
	spin_id = ""
	if not attempt.undo():
		return
	if before.size() > attempt.placed.size() and not _reduced:
		var id: String = before.back()
		if id in attempt.page_pieces():
			_flight(id, cell_center(piece_cell(id)), slot_point(id), layout.cell, layout.piece_unit,
				float(attempt.turns[id]) * PI * 0.5, 0.16, "undo")
	if attempt.completed:
		motion.settle()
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
	note = "已固定"
	_feedback_epoch += 1
	var current := _feedback_epoch
	get_tree().create_timer(0.85).timeout.connect(func():
		if current == _feedback_epoch:
			note = ""
			_refresh())


func _hint() -> void:
	teaching = false
	attempt.advance_hint()
	_note_motion()
	_refresh()


func _hint_action() -> void:
	if attempt.hint_page() != attempt.page:
		_turn_page(attempt.hint_page())
	elif attempt.reveal_hint():
		motion.reveal_rotate()
		hint_marks_alpha = 0.0
		_animate("hint_marks", 0, 1, 0.18, func(value: float): hint_marks_alpha = value)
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


func toggle_reference() -> void:
	if attempt.completed or _returned:
		return
	_cancel_gesture()
	_modal = not _modal
	attempt.obscured = _modal or overlays > 0.0
	motion.play_sfx("chart_page")
	_animate("overlay", overlays, 1.0 if _modal else 0.0, 0.18 if _modal else 0.14, func(value: float):
		overlays = value
		attempt.obscured = _modal or value > 0.0 or not _active
		_refresh(), Tween.TRANS_CUBIC)
	_refresh()


func restart() -> void:
	motion.reset_for_board()
	_settle_input()
	attempt.obscured = false
	attempt.restart()
	teaching = false
	last_cell = INVALID_CELL
	progress_changed.emit()
	_refresh()


func request_back() -> void:
	if _modal or overlays > 0:
		if _modal:
			toggle_reference()
	elif not _returned and (not attempt.completed or motion.can_return()):
		_exit({})


func _skip() -> void:
	motion.skip()
	_refresh()


func _return_complete() -> void:
	if motion.can_return() and attempt.completed and not _returned:
		_exit(attempt.completion_receipt())


func _exit(receipt: Dictionary) -> void:
	_returned = true
	motion.stop_audio()
	_settle_input()
	_actions()
	back_requested.emit(receipt)


func _cancel_gesture() -> void:
	_pointer = NO_POINTER
	_modal_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	_grabbed = ""
	drag_id = ""
	preview = INVALID_CELL
	tray_shift = 0.0
	if attempt != null:
		attempt.drag_active = false
	_refresh()


func _settle_input() -> void:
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
	pressed_depth.clear()
	undo_alpha = 0.0 if attempt == null or attempt.history.is_empty() else 1.0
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
	if _reduced and key != "reject":
		setter.call(to)
		_redraw()
		return
	var tween := create_tween().set_trans(trans).set_ease(direction)
	_tweens[key] = tween
	tween.tween_method(func(value: float):
		setter.call(value)
		if key in ["page", "travel"]:
			_actions()
		_redraw(), from, to, time).set_delay(delay)
	tween.finished.connect(func(): _tweens.erase(key))
