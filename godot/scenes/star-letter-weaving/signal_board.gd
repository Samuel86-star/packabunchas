extends Control

signal back_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal read_audio_cue(cue: StringName)

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Art := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const Ceremony := preload("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const Target := preload("res://shared/touch_target.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const EMBLEM := preload("res://assets/signal-play/envelope-emblem.jpg")
const READ_STARS := preload("res://assets/signal-play/read-night-stars.jpg")
const READ_CUES := {
	&"seam_chime": [preload("res://assets/signal-play/seam_chime.wav"), -7.0],
	&"gather_breath": [preload("res://assets/signal-play/gather_breath.wav"), -12.0],
	&"seal_resonance": [preload("res://assets/signal-play/seal_resonance.wav"), -5.0],
	&"paper_foley": [preload("res://assets/signal-play/paper_foley.wav"), -9.0],
}
const INK_SWEEP_ANGLE := PI / 6.0
const INK_SWEEP_WIDTH := 32.0
const GAP := 8.0
const PEEK := 24.0
const PITCH := 8.0
const AUTO_READ_WAIT := 0.50
const READ_REMINDER_WAIT := 2.75
const READ_SKIP_FADE_START := 2.30
const READ_RETURN_FADE_START := 2.40
const READ_FINISH := 2.60
const LETTER_LINES := ["两枚相同的印记在纸边相遇。", "失散的讯号已接上，守望台亮起灯。"]

var attempt: Attempt
var paper := Rect2()
var tray := Rect2()
var footer := Rect2()
var tray_slots: Dictionary = {}
var tray_peeks: Dictionary = {}
var turn_hit := Rect2()
var turn_tab := Rect2()
var selected := ""
var page := 0
var page_count := 1

var _art := Art.new()
var _ceremony := Ceremony.new(_art)
var _layer: Control
var _background: Control
var _base: Control
var _lights: Control
var _paper_window: Control
var _paper_paint: Control
var _tray_window: Control
var _tray_paint: Control
var _front: Control
var _story_window: Control
var _story_paper: Control
var _seam_lights: Control
var _release_lights: Control
var _story_result: Control
var _burst_lights: Control
var _ink_window: Control
var _ink_light: Control
var _read_players: Dictionary = {}
var _targets: Dictionary = {}
var _letter: Button
var _locate: Button
var _back: Button
var _menu: Button
var _compact := true
var _safe := Rect2()
var _unit := 1.0
var _board_bounds := Rect2()
var _tray_content := Rect2()
var _title := Rect2()
var _tray_label := Rect2()
var _page_dots := Rect2()
var _help := Rect2()
var _active := false
var _reduced := false

var _press := Vector2.ZERO
var _pointer := -2
var _extra_touches: Dictionary = {}
var _gesture := &""
var _grab_id := ""
var _grab_ratio := Vector2(0.5, 0.5)
var _pressed_turn := false
var _drag_at := Vector2.ZERO
var _drop_rect := Rect2()
var _drop_cell := Vector2i.ZERO
var _drop_show := false
var _drop_valid := false
var _camera := Vector2.ZERO
var _pan_from := Vector2.ZERO
var _page_shift := 0.0
var _page_tween: Tween
var _locate_tween: Tween
var _edges: Array = []
var _last_new_edges: Array = []
var _pulse_elapsed := 1.0
var _pickup_elapsed := 1.0
var _side_id := ""
var _side_copy := ""
var _side_conflict := false
var _status_copy := ""
var _last_placed := ""
var _diagnostic: Dictionary = {}
var _hint_level := 0
var _hint_from := 0.0
var _hint_step: Dictionary = {}
var _return_flight: Dictionary = {}
var _sweep: Dictionary = {}
var _reading := &""
var _result: Dictionary = {}
var _auto_read_elapsed := -1.0
var _read_reminder_elapsed := -1.0
var _read_reminder_flash := 0.0
var _reminded_poses: Dictionary = {}

@onready var _ambient: AnimationPlayer = $AmbientMotion
@onready var _fx: AnimationPlayer = $FeedbackMotion
@onready var _tab_fx: AnimationPlayer = $TabMotion

@export var lamp_phase := 0.0:
	set(value):
		lamp_phase = value
		if is_instance_valid(_lights):
			_lights.queue_redraw()
@export var read_time := 0.0:
	set(value):
		read_time = value
		_update_skip_target()
		if is_instance_valid(_front):
			_front.queue_redraw()
			_paper_paint.queue_redraw()
			_lights.queue_redraw()
			_story_paper.queue_redraw()
			_seam_lights.queue_redraw()
			_release_lights.queue_redraw()
			_story_result.queue_redraw()
			_burst_lights.queue_redraw()
			_ink_light.queue_redraw()
@export var tab_reveal := 1.0:
	set(value):
		tab_reveal = value
		if is_instance_valid(_front):
			_front.queue_redraw()


func _ready() -> void:
	_layer = Control.new()
	_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer)
	_background = _painter(_layer, _paint_background)
	_lights = _painter(_layer, _paint_lights)
	_base = _painter(_layer, _paint_base)
	_paper_window = _make_window()
	_paper_paint = _painter(_paper_window, _paint_paper)
	_tray_window = _make_window()
	_tray_paint = _painter(_tray_window, _paint_tray)
	_front = _painter(_layer, _paint_front)
	_story_window = _make_window()
	_story_paper = _painter(_story_window, _paint_story_paper)
	var add_light := CanvasItemMaterial.new()
	add_light.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_seam_lights = _painter(_story_window, _paint_story_seams)
	_seam_lights.material = add_light
	_release_lights = _painter(_layer, _paint_story_release)
	_release_lights.material = add_light
	_story_result = _painter(_layer, _paint_story_result)
	_burst_lights = _painter(_layer, _paint_story_burst)
	_burst_lights.material = add_light
	_ink_window = _make_window()
	_ink_light = _painter(_ink_window, _paint_ink_sweep)
	_ink_light.material = add_light
	var read_sfx := Node.new()
	read_sfx.name = "ReadSFX"
	add_child(read_sfx)
	for cue in READ_CUES:
		var player := AudioStreamPlayer.new()
		player.name = cue
		player.stream = READ_CUES[cue][0]
		player.volume_db = READ_CUES[cue][1]
		player.bus = &"SFX"
		read_sfx.add_child(player)
		_read_players[cue] = player
	_back = _target("Back", "返回航线", _exit_board)
	_menu = _target("Settings", "设置", func(): menu_requested.emit())
	_target("Undo", "撤销", _undo)
	_target("Hint", "提示", _show_hint)
	_target("Read", "译读", _read)
	_letter = _target("Collect", "收好返航", _exit_board)
	_target("SkipRead", "跳过演出", _skip_read)
	_target("CloseHint", "收起提示", _dismiss_hint)
	_locate = _target("Locate", "定位问题", locate_problem)
	_fx.animation_finished.connect(_read_finished)
	hide()


func _target(key: String, label: String, activate: Callable) -> Button:
	var button := Target.new(label)
	_layer.add_child(button)
	button.name = key
	button.pressed.connect(activate)
	button.button_down.connect(_front.queue_redraw)
	button.button_down.connect(_story_result.queue_redraw)
	button.button_down.connect(_interrupt_read_wait)
	button.button_up.connect(_front.queue_redraw)
	button.button_up.connect(_story_result.queue_redraw)
	_targets[key] = button
	return button


func _painter(parent: Control, draw_content: Callable) -> Control:
	var canvas := Control.new()
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(canvas)
	canvas.draw.connect(draw_content)
	return canvas


func _make_window() -> Control:
	var pane := Control.new()
	pane.clip_contents = true
	pane.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layer.add_child(pane)
	return pane


func begin(session: Attempt) -> void:
	attempt = session
	_auto_read_elapsed = -1.0
	_read_reminder_elapsed = -1.0
	_read_reminder_flash = 0.0
	_reminded_poses.clear()
	_last_placed = ""
	_reading = &"letter" if attempt.letter_pending else &""
	_result = {} if not attempt.letter_pending else {"report": attempt.inspect()}
	_page_shift = 0
	page = 0
	selected = ""
	_side_id = ""
	_status_copy = ""
	_diagnostic = {}
	_hint_level = 0
	_hint_step.clear()
	_sweep.clear()
	_return_flight.clear()
	_camera = Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))
	if _tutorial_target() and not attempt.assisted:
		attempt.mark_assisted()
	_sync_edges()
	show()
	_refresh()


func fit(safe: Rect2) -> void:
	_safe = safe
	_compact = size.y / maxf(1.0, safe.size.x) < 2.0
	var reference_width := 320.0 if _compact else 390.0
	_unit = safe.size.x / reference_width
	if _unit <= 0.0:
		return
	_layer.position = safe.position
	_layer.scale = Vector2.ONE * _unit
	_layer.size = safe.size / _unit
	_board_bounds = Rect2(-safe.position / _unit, size / _unit)
	var x := 20.0 if _compact else 12.0
	var w := reference_width - x * 2
	var device_inset := maxf(0.0, (size.y - safe.end.y) / _unit)
	var below := maxf(7.0, (36.0 if _compact else 41.0) - device_inset)
	var bottom := safe.size.y / _unit - below
	var top_footer := bottom - (54.0 if _compact else 64.0)
	footer = Rect2(x, top_footer, w, bottom - top_footer)
	tray = Rect2(x, top_footer - (101.0 if _compact else 151.0), w, 95.0 if _compact else 143.0)
	_title = Rect2(x, 47.0 if _compact else 64.0, w, 45.0 if _compact else 70.0)
	paper = Rect2(x, _title.end.y + 7, w, maxf(44.0, tray.position.y - _title.end.y - 13))
	var chip := Vector2(116, 16) if _compact else Vector2(132, 21)
	_tray_label = Rect2(Vector2(reference_width * 0.5 - chip.x * 0.5, tray.position.y - 7), chip)
	_page_dots = Rect2(tray.end.x - 32, tray.position.y + 4, 17, 10)
	_tray_content = Rect2(tray.position + Vector2(9, 10), tray.size - Vector2(18, 21))
	_help = _title.grow(-1)
	_place_window(_paper_window, paper.grow(-3))
	_place_window(_story_window, paper.grow(-3))
	_place_window(_ink_window, _imprint_frame(_letter_rect()))
	_place_window(_tray_window, _tray_content)
	_back.place(Rect2(8, 0 if _compact else 6, 44, 44))
	_menu.place(Rect2(53, 0 if _compact else 6, 44, 44))
	var gap := 8.0
	var button_width := (footer.size.x - 24.0 - gap * 2) / 3.0
	var tool_height := maxf(44, footer.size.y - 10)
	for i in 3:
		_targets[["Undo", "Hint", "Read"][i]].place(Rect2(footer.position.x + 12 + i * (button_width + gap),
			footer.get_center().y - tool_height * 0.5, button_width, tool_height))
	_letter.place(Rect2(x + 31, _letter_rect().end.y - 62, w - 62, 44))
	var skip_y := minf(footer.end.y + 8.0, _layer.size.y - 25.0)
	_targets.SkipRead.place(Rect2(footer.get_center().x - 51, skip_y - 22, 102, 44))
	_targets.CloseHint.place(Rect2(_help.end.x - 46, _help.position.y, 44, 44))
	_locate.place(Rect2(x + 105, 3, 98, 44))
	_refresh()


func _place_window(window: Control, area: Rect2) -> void:
	window.position = area.position
	window.size = area.size


func set_active(enabled: bool) -> void:
	if _active == enabled:
		return
	_active = enabled
	if not enabled:
		_interrupt_read_wait()
		_cancel_gesture()
		_settle_motion()
	_update_ambient()
	_update_actions()


func set_reduced_motion(enabled: bool) -> void:
	_reduced = enabled
	if enabled:
		_settle_motion()
	_update_ambient()
	_refresh()


func _update_ambient() -> void:
	if not _reduced and _active:
		_ambient.play(&"ambient_lamp")
	else:
		_ambient.pause()
		lamp_phase = 0.0


func _settle_motion() -> void:
	for player in _read_players.values():
		player.stop()
	_stop_layout_motion()
	_sweep.clear()
	_return_flight.clear()
	_tab_fx.stop()
	tab_reveal = 1.0
	if _reading in [&"success", &"failure"]:
		_fx.stop()
		_reading = &"letter" if _reading == &"success" else &""
	_pickup_elapsed = 1.0
	_pulse_elapsed = 1.0
	_refresh()


func _process(delta: float) -> void:
	if not _active or attempt == null:
		return
	var changed := _advance_card_motion(delta)
	_advance_read_wait(delta)
	if _pulse_elapsed <= 0.46:
		_pulse_elapsed += delta
		_paper_paint.queue_redraw()
	if _gesture == &"drag" and _pickup_elapsed < 0.10:
		_pickup_elapsed += delta
		_front.queue_redraw()
	if _hint_from < 0.17 and _hint_level > 0:
		_hint_from += delta
		_front.queue_redraw()
	if changed:
		_refresh()


func _interrupt_read_wait() -> void:
	_auto_read_elapsed = -1.0
	_read_reminder_flash = 0.0
	if _read_reminder_elapsed >= 0.0:
		_read_reminder_elapsed = 0.0
	_front.queue_redraw()
	_paper_paint.queue_redraw()


func _advance_read_wait(delta: float) -> void:
	if _reading != &"" or _pointer != -2 or not _sweep.is_empty() or not _return_flight.is_empty():
		return
	if _auto_read_elapsed >= 0.0:
		_auto_read_elapsed += delta
		if _auto_read_elapsed >= AUTO_READ_WAIT:
			_auto_read_elapsed = -1.0
			if attempt.inspect().ok:
				_read()
		_front.queue_redraw()
		_paper_paint.queue_redraw()
	if _read_reminder_elapsed >= 0.0:
		_read_reminder_elapsed += delta
		if _read_reminder_elapsed >= READ_REMINDER_WAIT:
			_read_reminder_elapsed = -1.0
			_reminded_poses = attempt.state.poses.duplicate(true)
			_read_reminder_flash = 0.46 if not _reduced else 0.0
	if _read_reminder_flash > 0.0:
		_read_reminder_flash = maxf(0.0, _read_reminder_flash - delta)
		_front.queue_redraw()


func _advance_card_motion(delta: float) -> bool:
	var changed := false
	if not _sweep.is_empty():
		_sweep.time = minf(1.0, float(_sweep.time) + delta / float(_sweep.duration))
		if _sweep.time >= 1:
			_sweep.clear()
		changed = true
	if not _return_flight.is_empty():
		_return_flight.time = minf(1.0, float(_return_flight.time) + delta / float(_return_flight.get("duration", 0.17)))
		if _return_flight.time >= 1:
			_return_flight.clear()
		changed = true
	return changed


func _refresh() -> void:
	if not is_instance_valid(_base) or attempt == null:
		return
	_place_tray()
	_place_turn()
	_update_actions()
	for canvas in [_background, _base, _lights, _paper_paint, _tray_paint, _front, _story_paper,
		_seam_lights, _release_lights, _story_result, _burst_lights, _ink_light]:
		canvas.queue_redraw()


func _update_actions() -> void:
	if not is_instance_valid(_letter) or attempt == null:
		return
	var reading_letter := _reading in [&"success", &"letter"]
	for key in _targets:
		var button: Button = _targets[key]
		button.visible = _active
		button.disabled = not _active
	_targets.Undo.disabled = not _active or attempt.history.is_empty()
	for key in ["Undo", "Hint", "Read", "CloseHint", "Locate"]:
		_targets[key].visible = _active and not reading_letter
	_targets.Read.disabled = not _active or _reading == &"failure"
	_targets.CloseHint.visible = _active and not reading_letter and (_hint_level > 0 or _tutorial_target())
	_locate.visible = _active and not reading_letter and not _diagnostic_target().is_empty()
	_letter.visible = _active and _reading == &"letter"
	_update_skip_target()
	_back.disabled = not _active or reading_letter
	_menu.disabled = not _active or reading_letter


func _update_skip_target() -> void:
	var skip := _targets.get("SkipRead") as Button
	if skip != null:
		skip.visible = _active and _reading == &"success" and read_time < READ_RETURN_FADE_START


func _cell() -> float:
	return 16.0 if _compact else 23.8


func _origin() -> Vector2:
	return Vector2(paper.get_center().x - _cell(), paper.position.y + 12) - _camera * _cell()


func _pose_point(pose: Dictionary) -> Vector2:
	return Vector2(float(pose.x), float(pose.y))


func _shape_dimensions(turn: int) -> Vector2:
	return Vector2(2, 3) if turn % 2 == 0 else Vector2(3, 2)


func paper_rect(id: String) -> Rect2:
	if not attempt.state.poses.has(id):
		return Rect2()
	var pose: Dictionary = attempt.state.poses[id]
	return Rect2(_origin() + _pose_point(pose) * _cell(), _shape_dimensions(int(pose.r)) * _cell())


func _tray_size(id: String) -> Vector2:
	var wide := int(attempt.state.turns[id]) % 2 != 0
	if _compact:
		return Vector2(48.0, 55.0) if wide else Vector2(44.0, 59.0)
	return Vector2(74.0, 72.0) if wide else Vector2(59.0, 87.0)


func _ordered_candidates() -> Array[String]:
	var cards: Array[String] = []
	for id in attempt.state.turns:
		if not attempt.state.poses.has(id):
			cards.append(String(id))
	cards.sort()
	return cards


func _width_of(id: String) -> float:
	if _sweep.get("id") == id and _sweep.get("tray", false):
		var angle := _motion_angle()
		var face: Vector2 = _sweep.face
		return _turn_scale() * (face.x * absf(cos(angle)) + face.y * absf(sin(angle)))
	return _tray_size(id).x


func _tray_budget_width(id: String) -> float:
	if _sweep.get("id") == id and _sweep.get("tray", false):
		var face: Vector2 = _sweep.face
		return maxf(_tray_size(id).x, face.length() * 0.95)
	return _tray_size(id).x


func _pages(ids: Array[String]) -> Array:
	var result := []
	var row: Array[String] = []
	var used := 0.0
	for id in ids:
		var width := _tray_budget_width(id)
		var peek_space := GAP + PEEK if id != ids.back() or not result.is_empty() else 0.0
		if not row.is_empty() and (row.size() >= (4 if _compact else 5)
				or used + GAP + width + peek_space > _tray_content.size.x):
			result.append(row)
			row = []
			used = 0.0
		if not row.is_empty():
			used += GAP
		row.append(id)
		used += width
	if not row.is_empty():
		result.append(row)
	return result


func _place_tray() -> void:
	tray_slots.clear()
	tray_peeks.clear()
	var ids := _ordered_candidates()
	var pages := _pages(ids)
	page_count = maxi(1, pages.size())
	page = clampi(page, 0, page_count - 1)
	if pages.is_empty():
		return
	if _sweep.get("tray", false):
		for at in pages.size():
			if _sweep.id in pages[at]:
				page = at
				break
	var row: Array = pages[page]
	var first := ids.find(row.front())
	var last := ids.find(row.back())
	var left := ids[first - 1] if first > 0 else ""
	var right := ids[last + 1] if last + 1 < ids.size() else ""
	var width := GAP * (row.size() - 1)
	for id in row:
		width += _width_of(id)
	var spare := _tray_content.size.x - width
	var after := _peek_budget(right, spare)
	var before := _peek_budget(left, spare - after)
	var cursor := tray.get_center().x - (width + before + after) * 0.5 + _page_shift
	var center_y := tray.position.y + (43.5 if _compact else 70.0)
	if before > GAP:
		var extent := _tray_size(left)
		var reveal := before - GAP
		var card := Rect2(cursor + reveal - extent.x, center_y - extent.y * 0.5, extent.x, extent.y)
		tray_peeks[left] = {"rect": card, "clip": Rect2(cursor, card.position.y, reveal, card.size.y)}
	cursor += before
	for id in row:
		var extent := _tray_size(id)
		extent.x = _width_of(id)
		var visual := Rect2(Vector2(cursor, center_y - extent.y * 0.5), extent)
		tray_slots[id] = visual
		cursor += extent.x + GAP
	if after > GAP:
		var extent := _tray_size(right)
		var card := Rect2(cursor, center_y - extent.y * 0.5, extent.x, extent.y)
		tray_peeks[right] = {"rect": card, "clip": Rect2(cursor, card.position.y, after - GAP, card.size.y)}


func _peek_budget(id: String, remaining: float) -> float:
	if id.is_empty() or remaining <= GAP:
		return 0.0
	var amount := PEEK
	var old: Dictionary = _sweep.get("tray_start", {})
	if old.has(id):
		amount = lerpf(old[id].size.x, PEEK, float(_sweep.time))
	return minf(remaining, GAP + amount)


func _place_turn() -> void:
	turn_hit = Rect2()
	turn_tab = Rect2()
	if selected.is_empty() or _gesture in [&"drag", &"page", &"pan"] or _reading != &"" or not _sweep.is_empty():
		return
	var button := Vector2(20.0, 11.0) if _compact else Vector2(25, 14)
	if tray_slots.has(selected):
		var slot: Rect2 = tray_slots[selected]
		var touch_top := slot.position.y - 15
		var active := Rect2(slot.get_center().x - 22, touch_top, 44, 44)
		for protected in [_tray_label, _page_dots if page_count > 1 else Rect2()]:
			if protected.has_area() and active.intersects(protected):
				active.position.y = protected.end.y + 1
		var tab_y := maxf(slot.position.y - button.y + 1, active.position.y)
		var glyph_top := slot.position.y + (7.0 if _compact else 10.0)
		if tab_y + button.y > glyph_top:
			# On constrained rows the plate attaches to the upper paper margin.
			button.y = maxf(7, glyph_top - tab_y)
		if tab_y + button.y > glyph_top:
			tab_y = slot.end.y - button.y - 1
			active.position.y = maxf(slot.position.y, tab_y + button.y - 44)
		turn_tab = Rect2(slot.get_center().x - button.x * 0.5, tab_y, button.x, button.y)
		turn_hit = active
	elif attempt.state.poses.has(selected):
		var card := paper_rect(selected)
		if not paper.grow(-3).encloses(card):
			return
		for right in [true, false]:
			var x := card.end.x if right else card.position.x - 44
			var space := Rect2(x, card.get_center().y - 22, 44, 44)
			if _available_tab(space):
				turn_hit = space
				turn_tab = Rect2(card.end.x - 1 if right else card.position.x - button.x + 1,
					card.get_center().y - button.y * 0.5, button.x, button.y)
				return


func _available_tab(space: Rect2) -> bool:
	if not paper.grow(-3).encloses(space):
		return false
	for id in attempt.state.poses:
		if id != selected and space.intersects(paper_rect(id).grow(2)):
			return false
	return true


func _slot_at(point: Vector2) -> String:
	for id in tray_slots:
		if tray_slots[id].has_point(point) and _tray_content.has_point(point):
			return id
	return ""


func _paper_at(point: Vector2) -> String:
	if not _paper_window.get_rect().has_point(point):
		return ""
	for id in attempt.state.poses:
		if paper_rect(id).has_point(point):
			return id
	return ""


func _input(event: InputEvent) -> void:
	if not _active or not event is InputEventScreenTouch:
		return
	if event.pressed and _pointer >= 0 and event.index != _pointer:
		_extra_touches[_pointer] = true
		_extra_touches[event.index] = true
		_cancel_gesture()
	elif not event.pressed:
		_extra_touches.erase(event.index)


func _gui_input(event: InputEvent) -> void:
	if not _active or not _extra_touches.is_empty():
		return
	if event is InputEventScreenTouch:
		if event.canceled:
			_cancel_gesture()
		elif event.pressed:
			_press_pointer(_logical(event.position), event.index)
		elif _pointer == event.index:
			_release_pointer(_logical(event.position))
		accept_event()
	elif event is InputEventScreenDrag and _pointer == event.index:
		_move_pointer(_logical(event.position))
		accept_event()
	elif event.device != InputEvent.DEVICE_ID_EMULATION:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_press_pointer(_logical(event.position), -1)
			elif _pointer == -1:
				_release_pointer(_logical(event.position))
			accept_event()
		elif event is InputEventMouseMotion and _pointer == -1:
			_move_pointer(_logical(event.position))
			accept_event()


func _logical(point: Vector2) -> Vector2:
	return (point - _layer.position) / _unit


func _press_pointer(point: Vector2, touch: int) -> void:
	if _pointer != -2 or _reading in [&"success", &"letter"]:
		return
	_interrupt_read_wait()
	if _reading == &"failure":
		_fx.stop()
		_reading = &""
	_stop_layout_motion()
	_sweep.clear()
	_return_flight.clear()
	_refresh()
	_pointer = touch
	_press = point
	_pressed_turn = turn_hit.has_area() and turn_hit.has_point(point)
	_grab_id = _paper_at(point)
	if _grab_id.is_empty():
		_grab_id = _slot_at(point)
	if _pressed_turn and _grab_id.is_empty() and selected in attempt.state.poses:
		# The blank side of a paper handle is a button. Only an actual
		# card face can be the origin of a drag.
		_gesture = &"turn_pending"
	elif not _grab_id.is_empty():
		_gesture = &"card_pending"
		var area: Rect2 = paper_rect(_grab_id) if attempt.state.poses.has(_grab_id) else tray_slots[_grab_id]
		var ratio := (point - area.position) / area.size
		_grab_ratio = ratio.clamp(Vector2.ZERO, Vector2.ONE)
	elif tray.has_point(point):
		_gesture = &"tray_pending"
	elif paper.has_point(point):
		_gesture = &"paper_pending"
	else:
		_gesture = &"idle_pending"
	_refresh()


func _move_pointer(point: Vector2) -> void:
	var shift := point - _press
	if _gesture in [&"card_pending", &"tray_pending", &"paper_pending"] and shift.length() >= PITCH:
		_pressed_turn = false
		if _gesture == &"paper_pending":
			_gesture = &"pan"
			_pan_from = _camera
		elif _gesture == &"tray_pending" or (not attempt.state.poses.has(_grab_id) and absf(shift.x) > absf(shift.y)):
			_gesture = &"page"
			selected = ""
		elif attempt.state.poses.has(_grab_id) or shift.y < 0:
			_gesture = &"drag"
			_pickup_elapsed = 0.0
			selected = _grab_id
			_side_id = ""
			_pulse_elapsed = 1.0
		else:
			_gesture = &"idle_pending"
	match _gesture:
		&"pan": _camera = _pan_from - shift / _cell()
		&"page": _page_shift = clampf(shift.x * 0.55, -52, 52)
		&"drag":
			_drag_at = point
			_update_drop(point)
	_refresh()


func _update_drop(point: Vector2) -> void:
	var extent := _shape_dimensions(int(attempt.state.turns[_grab_id])) * _cell()
	var grid := ((point - extent * _grab_ratio - _origin()) / _cell()).round()
	_drop_cell = Vector2i(grid)
	_drop_rect = Rect2(_origin() + grid * _cell(), extent)
	_drop_show = _paper_window.get_rect().has_point(point) and _paper_window.get_rect().encloses(_drop_rect)
	_drop_valid = _drop_show and attempt.fits(_grab_id,
		{"x": _drop_cell.x, "y": _drop_cell.y, "r": int(attempt.state.turns[_grab_id])})


func _release_pointer(point: Vector2) -> void:
	# A release can arrive beyond the last move event. Submit only the
	# last displayed legal target, after validating it again on release.
	var motion := _gesture
	var id := _grab_id
	var turn := _pressed_turn and turn_hit.has_point(point) and point.distance_to(_press) < PITCH
	var from := _drag_at
	var valid := _drop_valid and _paper_window.get_rect().has_point(point)
	_pointer = -2
	_gesture = &""
	_pressed_turn = false
	_drop_show = false
	match motion:
		&"drag": _finish_drop(id, point, from, valid)
		&"pan": _persist_camera()
		&"page":
			var direction := point.x - _press.x
			if absf(direction) >= 28:
				page = clampi(page + (1 if direction < 0 else -1), 0, page_count - 1)
			_settle_page()
		_:
			if turn:
				_rotate()
			elif motion == &"card_pending" and point.distance_to(_press) < PITCH:
				_select(id)
			elif motion == &"paper_pending" and point.distance_to(_press) < PITCH:
				_select("")
				_dismiss_hint()
	_grab_id = ""
	_refresh()


func _cancel_gesture() -> void:
	_pointer = -2
	_gesture = &""
	_pressed_turn = false
	_grab_id = ""
	_page_shift = 0
	_drop_show = false
	if attempt != null:
		_camera = Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))


func _persist_camera() -> void:
	var destination := _camera.round()
	var at := Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))
	var change := Vector2i(destination - at)
	if change != Vector2i.ZERO:
		attempt.act({"type": "pan", "dx": change.x, "dy": change.y})
	_camera = Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))


func _stop_layout_motion() -> void:
	if _page_tween and _page_tween.is_valid():
		_page_tween.kill()
	_page_shift = 0.0
	if _locate_tween and _locate_tween.is_valid():
		_locate_tween.kill()
		_persist_camera()


func _settle_page() -> void:
	var previous := _page_shift
	_page_shift = 0.0
	if not _reduced and is_instance_valid(_tray_paint):
		_page_tween = create_tween()
		_page_tween.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT).tween_method(
			func(value: float):
				if _gesture != &"page":
					_page_shift = value
					_refresh(), previous, 0.0, 0.16)


func _select(id: String) -> void:
	selected = id
	_tab_fx.stop()
	tab_reveal = 1.0
	if not id.is_empty() and not _reduced:
		_tab_fx.play(&"turn_tab_reveal")
		_tab_fx.advance(0.0)
	_refresh()


func _finish_drop(id: String, point: Vector2, from: Vector2, legal: bool) -> void:
	var source := paper_rect(id) if attempt.state.poses.has(id) else Rect2(tray_slots.get(id, Rect2()))
	var answer := false
	var returning: bool = attempt.state.poses.has(id) and tray.has_point(point)
	if returning:
		answer = attempt.act({"type": "return", "id": id})
	elif legal:
		var demonstrated := _tutorial_target() and id == "E" and _drop_cell == Vector2i(0, 12)
		answer = attempt.act({"type": "place", "id": id, "x": _drop_cell.x, "y": _drop_cell.y})
		if answer and demonstrated:
			attempt.mark_assisted()
			attempt.set_tutorial_step(1)
	if answer:
		_update_after_move(id)
		if returning:
			selected = ""
			_show_status("%s 已收回" % id)
			_place_tray()
			if not _reduced and tray_slots.has(id):
				_return_flight = {"id": id, "from": from, "to": tray_slots[id].get_center(), "time": 0.0}
		elif not _reduced:
			_return_flight = {"id": id, "from": _drop_rect.get_center() + Vector2(0, 2),
				"to": _drop_rect.get_center(), "time": 0.0, "duration": 0.10}
	elif not source.has_area():
		return
	elif not _reduced:
		_return_flight = {"id": id, "from": from, "to": source.get_center(), "time": 0.0}
	if not answer and not (legal and source == _drop_rect):
		_show_status("这里会重叠" if paper.has_point(point) else "拖回纸面再放")


func _update_after_move(id: String, paper_changed := true) -> void:
	var previous := _edges.duplicate(true)
	var report := attempt.inspect()
	_edges = report.edges
	_diagnostic = {}
	_side_id = ""
	_status_copy = ""
	_last_new_edges = []
	if _hint_level == 3:
		_hint_step.clear()
		_hint_level = 2
	if not id.is_empty() and attempt.state.poses.has(id):
		_last_placed = id
		_inspect_landing(id, previous)
	if paper_changed:
		_auto_read_elapsed = 0.0 if report.ok else -1.0
		_read_reminder_elapsed = 0.0 if report.count == 7 and not report.ok and attempt.state.poses != _reminded_poses else -1.0
	progress_changed.emit()


func _sync_edges() -> void:
	_edges = attempt.inspect().edges


func _edge_key(edge: Dictionary) -> String:
	return str([edge.a, edge.b, edge.contacts])


func _inspect_landing(id: String, previous: Array) -> void:
	var touching := false
	var has_fault := false
	for edge in _edges:
		if id not in [edge.a, edge.b]:
			continue
		touching = true
		has_fault = has_fault or not edge.ok
		if edge.ok and not previous.any(func(other: Dictionary): return _edge_key(other) == _edge_key(edge)):
			_last_new_edges.append(edge)
	if not touching or has_fault:
		_side_id = id
		_side_conflict = has_fault
		_side_copy = "对齐两对图案" if has_fault else "还没接上，拖卡贴边"
	if not _last_new_edges.is_empty() and not _reduced:
		_pulse_elapsed = 0.0


func _motion_angle() -> float:
	var at: float = _sweep.get("time", 1.0)
	var curved := 4 * at * at * at if at < 0.5 else 1 - pow(2 - 2 * at, 3) / 2
	return curved * PI / 2.0


func _turn_scale() -> float:
	var at: float = _sweep.get("time", 1.0)
	return 1.0 - 0.05 * minf(1.0, minf(at / 0.2, (1.0 - at) / 0.25))


func _rotate() -> void:
	if selected.is_empty():
		return
	var id := selected
	var in_tray: bool = not attempt.state.poses.has(id)
	var old_turn := int(attempt.state.turns[id])
	var initial := paper_rect(id) if not in_tray else Rect2(tray_slots.get(id, Rect2()))
	var face := initial.size - Vector2(0, 11 if _compact else 13) if in_tray else initial.size
	var tray_start := tray_slots.duplicate() if in_tray else {}
	if not attempt.act({"type": "rotate", "id": id}):
		_show_status("先移开再转向")
		_side_id = id
		_side_conflict = true
		_side_copy = "先移开再转向"
		if not _reduced and not in_tray:
			_sweep = {"id": id, "tray": false, "blocked": true, "turn": old_turn, "face": face,
				"start": initial, "time": 0.0, "duration": 0.14}
		return
	if not _reduced:
		_sweep = {"id": id, "tray": in_tray, "blocked": false, "turn": old_turn, "face": face,
			"start": initial, "time": 0.0, "duration": 0.17, "tray_start": tray_start}
	_update_after_move(id, not in_tray)


func _undo() -> void:
	var poses_before: Dictionary = attempt.state.poses
	if attempt.undo():
		_cancel_gesture()
		_select("")
		var restored := ""
		for id in attempt.state.poses:
			if attempt.state.poses[id] != poses_before.get(id, {}):
				restored = id
				break
		_update_after_move(restored, poses_before != attempt.state.poses)
		_refresh()


func _show_status(copy: String) -> void:
	_status_copy = copy
	_front.queue_redraw()
	var shown := copy
	get_tree().create_timer(0.8).timeout.connect(func():
		if is_instance_valid(_front) and _status_copy == shown:
			_status_copy = ""
			_front.queue_redraw())


func _show_hint() -> void:
	match _hint_level:
		0, 1: _hint_level += 1
		2:
			_hint_step = attempt.verified_hint()
			if not _hint_step.is_empty():
				_hint_level = 3
			elif attempt.inspect().ok:
				_show_status("七张已接通，点译读")
			else:
				_show_status("先试着接上另一条纸边")
		_: _hint_level = 1
	_hint_from = 0.17 if _reduced else 0.0
	_refresh()


func _dismiss_hint() -> void:
	if _hint_level:
		_hint_level = 0
		_hint_step.clear()
	elif _tutorial_target():
		attempt.set_tutorial_step(1)
	_refresh()


func _read() -> void:
	if _reading != &"":
		return
	_interrupt_read_wait()
	_read_reminder_elapsed = -1.0
	_result = attempt.read()
	_diagnostic = {} if _result.kind == &"success" else _result
	selected = ""
	_side_id = ""
	if _result.kind == &"success":
		_sweep.clear()
		_return_flight.clear()
		_reading = &"letter" if _reduced else &"success"
		_hint_level = 0
		progress_changed.emit()
		if not _reduced:
			_ceremony.begin(attempt, _result.report, _last_placed)
			_place_window(_ink_window, _imprint_frame(_letter_rect()))
			_fx.play(&"read_success" if _result.firstClear else &"read_replay")
			_fx.advance(0.0)
	elif not _reduced:
		_reading = &"failure"
		_fx.play(&"read_fail")
		_fx.advance(0.0)
	_refresh()


func _cue_read(cue: StringName) -> void:
	if _reading == &"success" and _active and not _reduced:
		_read_players[cue].play()
		read_audio_cue.emit(cue)


func _skip_read() -> void:
	if _reading == &"success":
		_settle_motion()


func _read_finished(_clip: StringName) -> void:
	if _reading in [&"success", &"failure"]:
		_reading = &"letter" if _reading == &"success" else &""
		_refresh()


func _letter_rect() -> Rect2:
	var safe_top := _title.end.y + 4.0
	var height := minf(444, footer.end.y - safe_top - 9.0)
	var y := maxf(safe_top, (footer.end.y + _title.position.y - height) * 0.5)
	return Rect2(paper.position.x + 10, y, paper.size.x - 20, height)


func _diagnostic_target() -> Dictionary:
	var contacts: Array = _diagnostic.get("contacts", [])
	if not contacts.is_empty():
		return contacts[0].a
	var groups: Array = _diagnostic.get("report", {}).get("groups", [])
	if _diagnostic.get("kind") == &"groups" and not groups.is_empty() and not groups.back().is_empty():
		return attempt.state.poses[groups.back().front()]
	return {}


func locate_problem() -> void:
	var target := _diagnostic_target()
	if target.is_empty() or _gesture == &"drag":
		return
	var desired := _pose_point(target) + Vector2(1, 1)
	desired.y -= (paper.size.y * 0.5 - 12) / _cell()
	desired = desired.round()
	if _reduced:
		_camera = desired
		_persist_camera()
		_refresh()
		return
	_stop_layout_motion()
	_locate_tween = create_tween()
	_locate_tween.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT).tween_method(
		func(value: Vector2):
			if _gesture == &"":
				_camera = value
				_refresh(), _camera, desired, 0.25).finished.connect(func():
					_persist_camera()
					_refresh())


func _exit_board() -> void:
	if attempt == null:
		return
	var receipt := attempt.close_letter() if attempt.letter_pending else {}
	back_requested.emit(receipt)


func request_back() -> void:
	if _reading == &"success":
		_skip_read()
	else:
		_exit_board()


func _paint_background() -> void:
	if _board_bounds.has_area():
		_art.wood(_background, _board_bounds)


func _paint_base() -> void:
	if attempt == null:
		return
	_art.paper(_base, _title)
	_art.paper(_base, paper, true)
	_art.caption(_base, "拖空白处，移动纸面",
		Vector2(paper.get_center().x, paper.end.y - (11.8 if _compact else 20.0)), 9 if _compact else 11)
	_art.tray(_base, tray)
	if _gesture == &"drag" and attempt.state.poses.has(_grab_id) and tray.has_point(_drag_at):
		Dialog.rounded(_base, tray.grow(-3), Color.TRANSPARENT, Color(0.93, 0.72, 0.35, 0.8), 10)
	var caption := "向上拖卡，横滑切换" if page_count > 1 else "向上拖卡"
	_art.caption(_base, caption, Vector2(tray.get_center().x, tray.end.y - (11.5 if _compact else 16.0)),
		8 if _compact else 11)
	if _reading not in [&"success", &"letter"]:
		_art.patch(_base, "leather-base", footer, 28)


func _paint_header() -> void:
	var emblem_size := 31.0 if _compact else 47.0
	var corner := _title.position + Vector2(7.3, (_title.size.y - emblem_size) * 0.5)
	var badge := Rect2(corner, Vector2.ONE * emblem_size)
	Dialog.rounded(_front, badge, Color("#906639"), Color("#9a6f43"), 5, true)
	Dialog.textured_round(_front, badge.grow(-0.5), EMBLEM, 4.5)
	var left := badge.end.x + (8.0 if _compact else 10.0)
	var close_hit: Rect2 = _targets.CloseHint.get_rect()
	var center_y := _title.get_center().y
	var teaching := _tutorial_target()
	var showing_hint := teaching or _hint_level > 0
	var split := _title.position.x + _title.size.x * (0.66 if _compact else 0.69)
	var progress_end := close_hit.position.x - 3.0 if showing_hint else _title.end.x - 8.0
	var count_x := (split + progress_end) * 0.5
	_front.draw_line(Vector2(split, _title.position.y + 8), Vector2(split, _title.end.y - 8),
		Color("#a27d5559"), 0.75, true)

	var raster := _art.text_raster(_front)
	var title_size := 15 if _compact else 22
	var detail_size := 10 if _compact else 13
	var gap := 3.0 if _compact else 5.0
	var title_y := center_y - (detail_size + gap) * 0.5
	var detail_y := center_y + (title_size + gap) * 0.5
	var title := "星讯编织台"
	var title_width := _art.ink_width(title, title_size, raster, true)
	var tag_x := left + title_width + (3.0 if _compact else 7.0)
	var tag := "%s · %s" % [attempt.level.localId, attempt.level.title]
	if _hint_level > 0:
		tag = "提示 %d / 3" % _hint_level
	var tag_size := 8 if _compact else 10
	if _hint_level > 0:
		tag_size += 1
	if _art.ink_width(tag, tag_size, raster) > split - tag_x - 5.0:
		tag_size -= 1
	_art.ink(_front, title, Vector2(left, title_y), title_size, Art.INK, false, true, raster)
	_art.ink(_front, tag, Vector2(tag_x, title_y), tag_size, Art.HEADER_DETAIL, false, false, raster)
	if showing_hint:
		_paint_header_hint(left, detail_y, split, Vector2(close_hit.get_center().x, center_y), raster)
	else:
		_art.ink(_front, "九选七，接成一份星讯", Vector2(left, detail_y), detail_size, Art.HEADER_DETAIL, false, false, raster)

	var label_size := 10 if _compact else 12
	var count_size := 19 if _compact else 25
	var count_gap := 2.0 if _compact else 3.0
	_art.ink(_front, "已接入", Vector2(count_x, center_y - (count_size + count_gap) * 0.5),
		label_size, Art.HEADER_DETAIL, true, false, raster)
	_art.ink(_front, "%d / 7" % attempt.state.poses.size(),
		Vector2(count_x, center_y + (label_size + count_gap) * 0.5), count_size, Art.INK, true, true, raster)


func _paint_header_hint(left: float, message_y: float, split: float, close_center: Vector2, raster: float) -> void:
	var line := "把 E 拖到牌阵下方"
	match _hint_level:
		1: line = "看看链尾的两枚图案"
		2: line = "同一条缝，两对图案都要相同"
		3: line = "把 %s 拖到虚线框" % str(_hint_step.get("id", ""))
	var copy_x := left
	var font_size := 11 if _compact else 14
	if _hint_level == 0:
		var tag_size := Vector2(24, 11) if _compact else Vector2(31, 14)
		var tag := Rect2(Vector2(left, message_y - tag_size.y * 0.5), tag_size)
		Dialog.rounded(_front, tag, Color("#446352"), Color("#58745e"), 3)
		_art.ink(_front, "上手", tag.get_center(), 8 if _compact else 10, Art.CREAM, true, true, raster)
		copy_x = tag.end.x + 5
	var offset := 0.0
	if _hint_level > 0:
		offset = 3.0 * (1.0 - ease(clampf(_hint_from / 0.17, 0.0, 1.0), -2))
	if _art.ink_width(line, font_size, raster) > split - copy_x - 5.0:
		font_size -= 1
	_art.ink(_front, line, Vector2(copy_x, message_y - offset), font_size, Art.INK, false, false, raster)
	var extent := Vector2(29, 17) if _compact else Vector2(29, 20)
	var tab := Rect2(close_center - extent * 0.5, extent)
	Dialog.rounded(_front, tab, Color("#d2ab76") if _targets.CloseHint.is_pressed() else Color("#dfbe8b"),
		Color("#a07b50"), 4)
	_art.ink(_front, "收起", close_center, 10 if _compact else 12, Art.HEADER_DETAIL, true, false, raster)


func _paint_lights() -> void:
	if not _title.has_area():
		return
	var visual := 62.0 if _compact else 87.0
	var level := sin(lamp_phase) if _active and not _reduced else 0.0
	if _reading == &"success":
		var dim := smoothstep(0, 0.22, read_time) * (1.0 - smoothstep(1.85, 2.35, read_time))
		level = lerpf(level, -0.82, dim)
	_art.lamp(_lights, Rect2(_title.end.x - visual + 7, -8 if _compact else -6, visual, visual),
		_title.position.y, level)


func _paint_paper() -> void:
	if attempt == null or not paper.has_area() or _reading in [&"success", &"letter"]:
		return
	var shift := -_paper_window.position
	var canvas := _paper_paint
	canvas.draw_set_transform(shift)
	if _drop_show and _gesture == &"drag":
		_paint_preview(canvas, _drop_rect, false)
		if not _drop_valid:
			for id in attempt.state.poses:
				if id == _grab_id:
					continue
				var overlap := paper_rect(id).intersection(_drop_rect)
				if overlap.has_area():
					_paint_preview(canvas, overlap.grow(-0.8), true)
	if _gesture == &"" and _reading == &"":
		if _hint_level == 3 and not _hint_step.is_empty():
			var spot := _origin() + _pose_point(_hint_step) * _cell()
			var extent := _shape_dimensions(int(attempt.state.turns[_hint_step.id])) * _cell()
			_paint_preview(canvas, Rect2(spot, extent), false)
		elif _tutorial_target():
			_paint_preview(canvas, Rect2(_origin() + Vector2(0, 12) * _cell(), Vector2(2, 3) * _cell()), false)
	for id in attempt.state.poses:
		if (_gesture == &"drag" and id == _grab_id) or _return_flight.get("id") == id:
			continue
		var card := paper_rect(id)
		if not paper.intersects(card):
			continue
		var angle := 0.0
		var pose := int(attempt.state.turns[id])
		var extent := card.size
		var center := card.get_center()
		if _sweep.get("id") == id and not _sweep.tray:
			var before: Rect2 = _sweep.start
			center = before.get_center().lerp(center, float(_sweep.time))
			angle = deg_to_rad(2.6) * sin(PI * float(_sweep.time)) if _sweep.blocked else _motion_angle()
			pose = int(_sweep.turn)
			extent = _sweep.face
		_art.card(canvas, center, extent, int(_shape_dimensions(pose).x), attempt.shape(id, pose),
			Color.WHITE, angle, 1.0, shift)
		if id == selected:
			for edge in [card.position.x - 0.8, card.end.x + 0.8]:
				canvas.draw_line(Vector2(edge, card.position.y + 4), Vector2(edge, card.end.y - 4), Art.TEAL, 1.15, true)
		_art.card_number(canvas, id, card.position + Vector2(-7, 7 if _compact else 8),
			9 if _compact else 11, Art.TEAL if id == selected else Art.INK, shift)
	_paint_connections(canvas, shift)
	_paint_diag(canvas, shift)
	canvas.draw_set_transform(Vector2.ZERO)


func _paint_preview(canvas: CanvasItem, box: Rect2, conflict: bool) -> void:
	var edge := Art.RUST if conflict else Art.TEAL
	canvas.draw_rect(box, Color(edge, 0.08))
	canvas.draw_dashed_line(box.position, Vector2(box.end.x, box.position.y), edge, 1, 3, true)
	canvas.draw_dashed_line(Vector2(box.end.x, box.position.y), box.end, edge, 1, 3, true)
	canvas.draw_dashed_line(box.end, Vector2(box.position.x, box.end.y), edge, 1, 3, true)
	canvas.draw_dashed_line(Vector2(box.position.x, box.end.y), box.position, edge, 1, 3, true)
	if conflict:
		var pitch := _cell()
		for y in roundi(box.size.y / pitch):
			for x in roundi(box.size.x / pitch):
				var center := box.position + (Vector2(x, y) + Vector2.ONE * 0.5) * pitch
				_mark_contact(canvas, center, false)


func _point_on_contact(pair: Dictionary) -> Vector2:
	return _origin() + (_pose_point(pair.a) + _pose_point(pair.b) + Vector2.ONE) * (_cell() * 0.5)


func _paint_connections(canvas: CanvasItem, shift: Vector2) -> void:
	for edge in _edges:
		if not edge.ok or (_gesture == &"drag" and _grab_id in [edge.a, edge.b]):
			continue
		var index := 0
		for contact in edge.contacts:
			var position := _point_on_contact(contact)
			var progress := 1.0
			if edge in _last_new_edges and not _reduced:
				var start := (3.0 + 2.0 * index) / 30.0
				progress = clampf((_pulse_elapsed - start) / 0.12, 0, 1)
				if _pulse_elapsed < start:
					index += 1
					continue
			_art.clip(canvas, position, _cell(), contact.a.x != contact.b.x, shift, progress)
			var glint := sin(PI * progress) if progress < 1.0 else 0.0
			if glint > 0:
				for tile in [contact.a, contact.b]:
					canvas.draw_circle(_origin() + (_pose_point(tile) + Vector2.ONE * 0.5) * _cell(),
						_cell() * 0.29, Color(0.88, 0.57, 0.25, 0.12 * glint), true, -1, true)
			index += 1
	if not _reduced and _auto_read_elapsed >= 0.0:
		var priming := clampf(_auto_read_elapsed / AUTO_READ_WAIT, 0, 1)
		var sparks := _last_new_edges if not _last_new_edges.is_empty() else _edges.slice(0, 1)
		for edge in sparks:
			for contact in edge.contacts:
				var at := _point_on_contact(contact)
				canvas.draw_arc(at, lerpf(3, 11, priming), 0, TAU, 24,
					Color(Ceremony.GOLD, sin(PI * priming) * 0.66), 1, true)


func _mark_contact(canvas: CanvasItem, at: Vector2, backed := true) -> void:
	if backed:
		canvas.draw_circle(at, 4.5, Color("#e6bd88"), true, -1, true)
	for flip in [-1, 1]:
		canvas.draw_line(at - Vector2(2.7, flip * 2.7), at + Vector2(2.7, flip * 2.7), Art.RUST, 1.4, true)


func _paint_diag(canvas: CanvasItem, shift: Vector2) -> void:
	for contact in _diagnostic.get("contacts", []):
		_mark_contact(canvas, _point_on_contact(contact))
	if _diagnostic.is_empty() and _side_conflict and not _side_id.is_empty():
		for edge in _edges:
			if _side_id in [edge.a, edge.b] and not edge.ok:
				for contact in edge.contacts:
					if edge.contacts.size() != 2 or not contact.match:
						_mark_contact(canvas, _point_on_contact(contact))
	if _diagnostic.get("kind") == &"groups":
		var count := 0
		for group in _diagnostic.report.groups:
			count += 1
			for id in group:
				var card := paper_rect(id)
				_paint_preview(canvas, card.grow(0.6), false)
			var first := paper_rect(group[0])
			_art.ink(canvas, str(count), first.position - Vector2(5, 4), 11, Art.TEAL, true, true, 0.0, shift)


func _paint_tray() -> void:
	if attempt == null:
		return
	var shift := -_tray_content.position
	for id in tray_slots:
		if (_gesture == &"drag" and id == _grab_id) or _return_flight.get("id") == id:
			continue
		var box: Rect2 = tray_slots[id]
		var moving: bool = _sweep.get("id") == id and _sweep.tray
		_draw_tray_card(_tray_paint, id, box, shift, moving)
	for id in tray_peeks:
		_draw_peek(id, tray_peeks[id], shift)
	_tray_paint.draw_set_transform(Vector2.ZERO)


func _draw_tray_card(canvas: CanvasItem, id: String, box: Rect2, shift: Vector2, moving: bool) -> void:
	var pose := int(attempt.state.turns[id])
	var label_band := 12.0 if _compact else 16.0
	var extent := box.size - Vector2(0, label_band)
	var center := box.get_center() - Vector2(0, label_band * 0.5)
	var angle := 0.0
	var scale := 1.0
	var label_y := box.end.y - (7.4 if _compact else 9.3)
	if moving:
		pose = int(_sweep.turn)
		extent = _sweep.face
		angle = _motion_angle()
		scale = _turn_scale()
		# Fit the projected face into the reserved rotating window. Its
		# separate label keeps upright glyphs as the face passes through 45°.
		var height := scale * (extent.x * absf(sin(angle)) + extent.y * absf(cos(angle)))
		var top := tray.position.y + (10.0 if _compact else 12.0)
		var limit := tray.end.y - 22.0
		var half := height * 0.5
		center.y = clampf(center.y, top + half, maxf(top + half, limit - half))
		label_y = minf(tray.end.y - 17, center.y + half + 6)
	var top_padding := 0.0
	if not moving:
		center = box.get_center()
		extent = box.size
		if selected == id and turn_tab.has_area() and turn_tab.position.y < center.y:
			var glyph_box := _art.symbol_area(box, label_band)
			var rows := _shape_dimensions(pose).y
			var cell := glyph_box.size / _shape_dimensions(pose)
			var first_ink_top := glyph_box.position.y + (cell.y - _art.symbol_size(cell)) * 0.5
			top_padding = maxf(0, turn_tab.end.y + 1.2 - first_ink_top) / (1.0 - 0.5 / rows)
	_art.card(canvas, center, extent, int(_shape_dimensions(pose).x), attempt.shape(id, pose),
		Color.WHITE, angle, scale, shift, 0.0 if moving else label_band, top_padding)
	_art.card_number(canvas, id, Vector2(box.get_center().x, label_y), 10 if _compact else 12, Art.INK, shift)
	if selected == id and not moving:
		Dialog.rounded(canvas, box.grow(0.5), Color.TRANSPARENT, Art.TEAL, 4)


func _draw_peek(id: String, data: Dictionary, shift: Vector2) -> void:
	var box: Rect2 = data.rect
	var visible: Rect2 = data.clip.intersection(_tray_content)
	if not visible.has_area():
		return
	_tray_paint.draw_set_transform(shift)
	_tray_paint.draw_rect(visible, Color("#ead5ad"))
	var texture := _art.image("signal_card_face")
	if texture != null:
		var tex_size := texture.get_size()
		_tray_paint.draw_texture_rect_region(texture, visible,
			Rect2((visible.position - box.position) / box.size * tex_size, visible.size / box.size * tex_size))
	var turns := int(attempt.state.turns[id])
	var symbols := _art.symbol_area(box, 12.0 if _compact else 16.0)
	var cell := symbols.size / _shape_dimensions(turns)
	for shape in attempt.shape(id, turns):
		var at := symbols.position + (_pose_point(shape) + Vector2.ONE * 0.5) * cell
		var side := _art.symbol_size(cell)
		var bounds := Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side)
		var painted := bounds.intersection(visible)
		var symbol := _art.image(Art.SYMBOL_FILES[int(shape.v)])
		if symbol != null and painted.has_area():
			var tex_size := symbol.get_size()
			_tray_paint.draw_texture_rect_region(symbol, painted, Rect2(
				(painted.position - bounds.position) / bounds.size * tex_size, painted.size / bounds.size * tex_size))


func _paint_front() -> void:
	if attempt == null:
		return
	Nav.paint(_front, _back, _menu, 0.79 if _compact else 0.93)
	_paint_header()
	_art.tray_label(_front, "待选纸卡 · %d 张" % (9 - attempt.state.poses.size()), _tray_label, _compact)
	if page_count > 1:
		for i in page_count:
			_front.draw_circle(_page_dots.position + Vector2(2 + i * 6, 6), 1.9,
				Art.TEAL if i == page else Color("#b99a70"), true, -1, true)
	if _reading in [&"success", &"letter"]:
		_paint_read()
		return
	for i in 3:
		var key: String = ["Undo", "Hint", "Read"][i]
		var button: Button = _targets[key]
		var glow := 0.0
		if i == 2 and not _reduced:
			if _auto_read_elapsed >= 0.0:
				glow = 0.75 * sin(PI * clampf(_auto_read_elapsed / AUTO_READ_WAIT, 0, 1))
			elif _read_reminder_flash > 0.0:
				glow = 0.85 * sin(PI * _read_reminder_flash / 0.46)
		_art.tool(_front, str(button.accessibility_name), i, button.get_rect(), button.is_pressed(),
			i == 0 and attempt.history.is_empty(), glow)
	if turn_tab.has_area():
		var plate := turn_tab
		plate.position.y += (1 - tab_reveal) * 3
		_art.turn(_front, plate, _pressed_turn, tab_reveal)
	_paint_local_feedback()
	if _locate.visible:
		Dialog.title_plate(_front, _locate.get_rect().get_center(), Vector2(85, 25))
		_art.ink(_front, "定位问题", _locate.get_rect().get_center(), 11, Art.CREAM)
	if _gesture == &"drag":
		var turn := int(attempt.state.turns[_grab_id])
		var extent := _shape_dimensions(turn) * _cell()
		var center := _drag_at + extent * (Vector2.ONE * 0.5 - _grab_ratio)
		var pickup := ease(clampf(_pickup_elapsed / 0.10, 0, 1), -2.0) if not _reduced else 0.0
		Dialog.rounded(_front, Rect2(center - extent * 0.5 + Vector2(0, 2 + 3 * pickup), extent),
			Color(0.22, 0.13, 0.07, 0.15 + pickup * 0.05), Color.TRANSPARENT, 4, true)
		_art.card(_front, center, extent, int(_shape_dimensions(turn).x), attempt.shape(_grab_id, turn),
			Color.WHITE, 0.0, 1 + pickup * 0.045)
	elif not _return_flight.is_empty():
		var id: String = _return_flight.id
		var angle := int(attempt.state.turns[id])
		var extent := _shape_dimensions(angle) * _cell()
		var progress := 1.0 - pow(1.0 - float(_return_flight.time), 3)
		var from: Vector2 = _return_flight.from
		_art.card(_front, from.lerp(_return_flight.to, progress), extent, int(_shape_dimensions(angle).x), attempt.shape(id, angle))
	_paint_read()


func _paint_local_feedback() -> void:
	if not _status_copy.is_empty():
		var box := Rect2(footer.get_center().x - 76, tray.position.y - 40, 152, 21)
		_art.paper(_front, box)
		_art.ink(_front, _status_copy, box.get_center(), 10)
	elif not _side_id.is_empty() and attempt.state.poses.has(_side_id) and _gesture != &"drag":
		var card := paper_rect(_side_id)
		if not paper.intersects(card):
			return
		if not _side_conflict and _paper_window.get_rect().encloses(card.grow(1)):
			_paint_preview(_front, card.grow(1), false)
		var width := 115.0
		var center := card.get_center()
		var space := Rect2(paper.position + Vector2(3, 3), paper.size - Vector2(6, 22))
		var anchors := [Vector2(card.end.x + 8, center.y - 11), Vector2(card.position.x - width - 8, center.y - 11),
			Vector2(center.x - width * 0.5, card.position.y - 29), Vector2(center.x - width * 0.5, card.end.y + 7)]
		for at in anchors:
			var box := Rect2(at, Vector2(width, 22))
			if space.encloses(box) and not _has_card_at(box):
				_art.paper(_front, box)
				_art.ink(_front, _side_copy, box.get_center(), 8.5 if _compact else 10)
				return
	elif not _diagnostic.is_empty() and _reading == &"" and _gesture != &"drag":
		var box := Rect2(paper.get_center().x - 71, paper.position.y + 6, 142, 22)
		_art.paper(_front, box)
		_art.ink(_front, str(_diagnostic.message), box.get_center(), 10)


func _has_card_at(box: Rect2) -> bool:
	for id in attempt.state.poses:
		if box.intersects(paper_rect(id)):
			return true
	return false


func _tutorial_target() -> bool:
	return attempt != null and attempt.tutorial_step == 0 and not attempt.started and attempt.state.poses.size() == 4


func _paint_read() -> void:
	if _reading == &"failure":
		_front.draw_rect(paper.grow(-2), Color(Art.DIMS, 0.32 * clampf(read_time / 0.15, 0, 1)))
		var turn := clampf(read_time / 0.5, 0, 1)
		var center := paper.get_center()
		_art.flip(_front, center, Vector2(130, 163), turn)
		if turn > 0.68:
			_art.ink(_front, str(_result.message), center, 11, Art.INK, true, true)
	elif _reading in [&"success", &"letter"]:
		var amount := 0.62
		if _reading == &"success":
			amount = smoothstep(0, 0.22, read_time) * lerpf(1.0, 0.62, smoothstep(1.85, 2.42, read_time))
		var night := _art.image("read_night_vignette")
		# The physical paper receives a blue cast before the broad radial shade.
		_front.draw_rect(paper.grow(-3), Color(Color("#122d3c"), 0.84 * amount))
		if night != null:
			_front.draw_texture_rect(night, _board_bounds, false, Color(1, 1, 1, amount))
		var stars_size := READ_STARS.get_size()
		var ratio := minf(stars_size.x / _board_bounds.size.x, stars_size.y / _board_bounds.size.y)
		var stars_crop := _board_bounds.size * ratio
		_front.draw_texture_rect_region(READ_STARS, _board_bounds,
			Rect2((stars_size - stars_crop) * 0.5, stars_crop), Color(1, 1, 1, 0.16 * amount))


func _paint_story_paper() -> void:
	if _reading != &"success":
		return
	var local_paper := Rect2(Vector2.ZERO, _story_window.size)
	_ceremony.paint_paper(_story_paper, local_paper, _origin() - _story_window.position, _cell(), read_time)


func _paint_story_seams() -> void:
	if _reading != &"success":
		return
	var pane := Rect2(Vector2.ZERO, _story_window.size)
	_ceremony.paint_paper(_seam_lights, pane, _origin() - _story_window.position, _cell(), read_time, true)


func _paint_story_release() -> void:
	if _reading != &"success":
		return
	var center := paper.get_center()
	var width := 175.0 if _compact else 204.0
	_ceremony.paint_release(_release_lights, center, width, read_time)


func _paint_story_burst() -> void:
	if _reading == &"success":
		_ceremony.paint_burst(_burst_lights, paper.get_center(), 175.0 if _compact else 204.0, read_time)


func _paint_story_result() -> void:
	if _reading == &"success":
		_ceremony.paint_envelope(_story_result, paper.get_center(), 175.0 if _compact else 204.0,
			_letter_rect(), read_time)
		if read_time >= Ceremony.LETTER_READY:
			_paint_letter(read_time)
		if read_time < READ_RETURN_FADE_START:
			var opacity := 1.0 - smoothstep(READ_SKIP_FADE_START, READ_RETURN_FADE_START, read_time)
			var skip: Rect2 = _targets.SkipRead.get_rect()
			var capsule := Rect2(skip.get_center() - Vector2(45, 12), Vector2(90, 24))
			Dialog.rounded(_story_result, capsule, Color(0.06, 0.15, 0.17, 0.63), Color("#ad936b80"), 12, true, opacity)
			_art.ink(_story_result, "跳过演出", capsule.get_center(), 11, Color(Art.CREAM, opacity))
	elif _reading == &"letter":
		var area := _letter_rect()
		_ceremony.paint_letter_sheet(_story_result, area, area.end.y, 1.0)
		_paint_letter(READ_FINISH)


func _paint_letter(time: float) -> void:
	var canvas := _story_result
	var area := _letter_rect()
	var trim := area.grow(-7.0)
	Dialog.rounded(canvas, trim, Color.TRANSPARENT, Color(0.61, 0.38, 0.21, 0.50), 6)
	var reveal := smoothstep(Ceremony.LETTER_READY, 2.12, time)
	var center := area.get_center().x
	var seal := _art.image("star_envelope_seal")
	if seal != null:
		canvas.draw_texture_rect(seal, Rect2(center - 21, area.position.y + 13, 42, 42), false, Color(1, 1, 1, reveal))
	_art.ink(canvas, "译读完成", Vector2(center, area.position.y + 62), 12, Color(Art.TEAL, reveal), true, true)
	_art.ink(canvas, "守望台来信", Vector2(center, area.position.y + 88), 22, Color(Art.INK, reveal), true, true)
	for i in LETTER_LINES.size():
		_art.ink(canvas, LETTER_LINES[i], Vector2(center, area.position.y + 122 + i * 20),
			12 if _compact else 14, Color(Art.INK, reveal))
	if time >= 1.85 and area.size.y > 300:
		_paint_letter_cards(area, time)
	if time > READ_RETURN_FADE_START:
		var opacity := smoothstep(READ_RETURN_FADE_START, READ_FINISH, time)
		var exit_box := _letter.get_rect()
		exit_box.position.y += 4.0 * (1.0 - opacity)
		Dialog.leather_button(canvas, exit_box, _letter.is_pressed(), opacity)
		_art.ink(canvas, "收好返航", exit_box.get_center(), 15, Color(Art.CREAM, opacity), true, true)


func _imprint_bounds() -> Rect2:
	var bounds := Rect2()
	if attempt == null:
		return bounds
	for id in attempt.state.poses:
		var box := Rect2(_pose_point(attempt.state.poses[id]), _shape_dimensions(int(attempt.state.turns[id])))
		bounds = bounds.merge(box) if bounds.has_area() else box
	return bounds


func _imprint_frame(area: Rect2) -> Rect2:
	var bounds := _imprint_bounds()
	var height := maxf(1, area.size.y - 233)
	var ratio := bounds.size.x / maxf(1.0, bounds.size.y)
	var width := clampf((height - 18) * ratio + 70.0, 118.0, maxf(118.0, area.size.x - 38))
	return Rect2(area.get_center().x - width * 0.5, area.position.y + 158, width, height)


func _ink_front(extent: Vector2, time: float) -> float:
	var normal := Vector2.RIGHT.rotated(INK_SWEEP_ANGLE)
	return lerpf(-INK_SWEEP_WIDTH * 0.5, extent.dot(normal) + INK_SWEEP_WIDTH * 0.5,
		smoothstep(1.92, 2.36, time))


func _paint_ink_sweep() -> void:
	if _reading != &"success" or read_time <= 1.92 or read_time >= 2.36:
		return
	var extent := _ink_window.size
	var normal := Vector2.RIGHT.rotated(INK_SWEEP_ANGLE)
	var axis := Vector2.DOWN.rotated(INK_SWEEP_ANGLE)
	var center := normal * _ink_front(extent, read_time) + axis * extent.dot(axis) * 0.5
	var texture := _art.image("read_ink_band")
	if texture != null:
		var band := Vector2(INK_SWEEP_WIDTH, extent.length() * 2.1)
		_ink_light.draw_set_transform(center, INK_SWEEP_ANGLE)
		_ink_light.draw_texture_rect(texture, Rect2(-band * 0.5, band), false, Color("#ffb54963"))
		_ink_light.draw_set_transform(Vector2.ZERO)


func _paint_letter_cards(area: Rect2, time: float) -> void:
	var bounds := _imprint_bounds()
	if not bounds.has_area():
		return
	var frame := _imprint_frame(area)
	var reveal := smoothstep(Ceremony.LETTER_READY, 2.08, time)
	_paint_imprint_frame(frame, reveal)
	var available := frame.grow(-9)
	var pitch := minf(12, minf(available.size.x / bounds.size.x, available.size.y / bounds.size.y))
	var origin := available.get_center() - bounds.get_center() * pitch
	var normal := Vector2.RIGHT.rotated(INK_SWEEP_ANGLE)
	var front := _ink_front(frame.size, time)
	for id in attempt.state.poses:
		var state: Dictionary = attempt.state.poses[id]
		var extent := _shape_dimensions(int(state.r)) * pitch
		var at := origin + _pose_point(state) * pitch + extent * 0.5
		var ink_alpha := smoothstep(-9, 9, front - (at - frame.position).dot(normal))
		if ink_alpha > 0.0:
			_art.card(_story_result, at, extent, int(_shape_dimensions(int(state.r)).x),
				attempt.shape(id, int(state.r)), Color(0.98, 0.89, 0.74, ink_alpha))
	for edge in _edges:
		if not edge.ok:
			continue
		for contact in edge.contacts:
			var at := origin + (_pose_point(contact.a) + _pose_point(contact.b) + Vector2.ONE) * pitch * 0.5
			var ink_alpha := smoothstep(-7, 7, front - (at - frame.position).dot(normal))
			if ink_alpha > 0.0:
				_art.clip(_story_result, at, pitch, contact.a.x != contact.b.x, Vector2.ZERO, 1.0, ink_alpha, true)


func _paint_imprint_frame(frame: Rect2, reveal: float) -> void:
	var canvas := _story_result
	var gold := Color("#a27039")
	Dialog.rounded(canvas, frame, Color(0.70, 0.46, 0.24, reveal * 0.065), Color(gold, reveal * 0.58), 6)
	Dialog.rounded(canvas, frame.grow(-3), Color.TRANSPARENT, Color(gold, reveal * 0.25), 5)
	var cols := floori((frame.size.x - 15) / 8.0)
	var rows := floori((frame.size.y - 15) / 8.0)
	var grid := frame.get_center() - Vector2(cols - 1, rows - 1) * 4.0
	for y in rows:
		for x in cols:
			var alpha := 0.20 if x % 4 == 0 and y % 4 == 0 else 0.10
			canvas.draw_circle(grid + Vector2(x, y) * 8.0, 0.52, Color(gold, alpha * reveal), true, -1, true)
	for side in [-1.0, 1.0]:
		var base := frame.get_center() + Vector2(side * (frame.size.x * 0.5 - 9), 0)
		for notch in range(-4, 5):
			var length := 4.0 if notch % 2 == 0 else 2.5
			var at := base + Vector2(0, notch * 8.0)
			canvas.draw_line(at, at + Vector2(-side * length, 0), Color(gold, 0.45 * reveal), 0.8, true)
