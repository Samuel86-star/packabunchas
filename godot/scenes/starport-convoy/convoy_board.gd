extends Control

signal back_requested(receipt: Dictionary)
signal continue_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal ui_click_requested
signal cue_played(id: String, time: float)

const CompletionAction := preload("res://shared/completion_action.gd")
const ROUTE_CATALOG := preload("res://assets/stations/convoy.tres")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Layout := preload("res://scenes/starport-convoy/convoy_layout.gd")
const Ceremony := preload("res://scenes/starport-convoy/convoy_ceremony.gd")
const Obstruction := preload("res://scenes/starport-convoy/convoy_obstruction.gd")
const Replay := preload("res://scenes/starport-convoy/convoy_replay.gd")
const Paint := preload("res://scenes/starport-convoy/convoy_paint.gd")
const Target := preload("res://shared/touch_target.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const PLAY := "res://assets/convoy-play/"
const INTRO_DURATION := 0.45
const DIZZY_IDLE_DURATION := 4.95
const LEVEL_START_CUE := "convoy_level_start"
const BEAT := 0.55
const NO_POINTER := -2

class Drawing extends Control:
	var painter: Callable
	func _draw() -> void:
		painter.call(self)

var _continue_result := true
var attempt: Attempt
var motion: Ceremony
var fail_fx := Obstruction.new()
var _returned_on_press := false
var art := Paint.new()
var layout: Dictionary = {}
var phase := "edit"
var erasing := false # Current gesture only; there is no persistent erase mode.
var selected_cell := Vector2i(-1, -1)
var _stroke_start := Vector2.ZERO
var _stroke_distance := 0.0
var _dragging := false
var _started_selected := false
var _touch_blocked := false
var _feedback_time := 0.0
var _rejected_shortfall := 0
var _hint_text := ""
var _hint_close_next := false
var _hint_retry_layer := 0
var reduced := false
var inviting := false
var intro_elapsed := INTRO_DURATION
var intro_active: bool:
	get:
		return intro_elapsed < INTRO_DURATION
var _intro_pending := false
var ambient := 0.0
var arrive_glow := 0.0
var hint_layer := 0
var hint_cells: Array = []
var trial_tick := 0
var preview: Dictionary = {}
var replay_data: Dictionary = {}
var track_feedback := 0.0
var track_before: Dictionary = {}
var reject_flash := 0.0
var _safe := Rect2()
var _capsule := Rect2()
var _canvas: Drawing
var _controls: Dictionary = {}
var _audio: Array[AudioStreamPlayer] = []
var _sounds: Dictionary = {LEVEL_START_CUE: preload("res://assets/convoy-play/convoy_level_start.wav")}
var _active := true
var _sound_enabled := true
var _user_activation := false
var _sound_serial := 0
var _stroke: Array[Vector2i] = []
var _stroke_result: Dictionary = {}
var _stroke_point := Vector2.ZERO
var _ambiguous := false
var _pointer := NO_POINTER
var _touches: Dictionary = {}
var _instant_error: Array = []
var _feedback := ""
var _trial: Dictionary = {}
var _clock := 0.0
var _paused := false
var _returned := false
var _minimum_hit := Vector2(44, 44)


func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	_canvas = Drawing.new()
	_canvas.painter = _paint
	_canvas.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_canvas)
	motion = Ceremony.new()
	add_child(motion)
	motion.changed.connect(_refresh)
	motion.cue.connect(_play_sound)
	_add_target("Back", "返回", request_back)
	_add_target("Settings", "设置", func(): menu_requested.emit())
	_add_target("Undo", "撤销", _undo)
	_add_target("Hint", "提示", _open_hint)
	_add_target("HintClose", "收起提示", _close_hint)
	_add_target("Trial", "试运行", _main_action)
	for i in 3:
		_add_target("Review%d" % i, "", _review_action.bind(i))
	_add_target("Skip", "跳过", _skip)
	_add_target("Return", "返回航线", request_continue)
	for i in 8:
		var voice := AudioStreamPlayer.new()
		voice.bus = &"SFX"
		add_child(voice)
		_audio.append(voice)
	resized.connect(func(): fit(_safe))


func _add_target(key: String, label: String, action: Callable) -> void:
	var button := Target.new(label)
	button.name = key
	button.pressed.connect(_activate_target.bind(key, action))
	button.button_down.connect(_press_target.bind(key))
	button.button_up.connect(_redraw)
	_canvas.add_child(button)
	_controls[key] = button


func _press_target(key: String) -> void:
	_settle_intro()
	_returned_on_press = false
	if _active and not _returned and key == "Trial" and phase == "failure":
		# Return starts on press, while the current probe position is still visible.
		# The later Button.pressed release must not start a new run.
		_user_activation = true
		_back_to_edit()
		_user_activation = false
		_returned_on_press = true
	else:
		fail_fx.settle()
	_redraw()


func _activate_target(key: String, action: Callable) -> void:
	if key == "Trial" and _returned_on_press:
		_returned_on_press = false
		return
	var button: Button = _controls[key]
	if not _active or _returned or not is_visible_in_tree() or not button.visible or button.disabled:
		return
	_settle_intro()
	if key != "Trial" or phase != "failure":
		fail_fx.settle()
	_user_activation = true
	action.call()
	_user_activation = false


func _ui_click() -> void:
	if _user_activation and _sound_enabled:
		ui_click_requested.emit()


func target(key: String) -> Button:
	return _controls.get(key)


func begin(session: Attempt, announce: bool = true) -> void:
	intro_elapsed = INTRO_DURATION
	_intro_pending = announce and not session.completed
	fail_fx.clear()
	_returned_on_press = false
	cancel_gesture()
	_touches.clear()
	_stop_audio()
	attempt = session
	_continue_result = true
	_returned = false
	erasing = false
	selected_cell = Vector2i(-1, -1)
	_touch_blocked = false
	_feedback_time = 0.0
	_hint_text = ""
	_hint_close_next = false
	_hint_retry_layer = 0
	ambient = 0.0
	replay_data.clear()
	hint_layer = 0
	hint_cells.clear()
	_feedback = ""
	_instant_error.clear()
	track_feedback = 0.0
	track_before.clear()
	phase = "edit"
	trial_tick = 0
	_trial = {}
	_clock = 0.0
	_paused = false
	motion.stop()
	if attempt.completed:
		_trial = attempt.last_trial.duplicate(true)
		trial_tick = int(_trial.get("ticks", 0))
		_show_completion(true)
	_update_invitation()
	show()
	_start_pending_intro()
	fit(_safe)


# Map entry can prepare this board behind a travel cover. Ring once when it becomes playable.
func _start_pending_intro() -> void:
	if not _intro_pending or not _active:
		return
	_intro_pending = false
	intro_elapsed = INTRO_DURATION if reduced else 0.0
	_play_sound(LEVEL_START_CUE)


func _settle_intro() -> void:
	_intro_pending = false
	if intro_active:
		intro_elapsed = INTRO_DURATION
		_redraw()


func fit(safe: Rect2) -> void:
	_safe = safe
	if not is_node_ready() or attempt == null or not safe.has_area():
		return
	cancel_gesture()
	var view := Layout.SMALL if size.y / maxf(1.0, safe.size.x) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / view.x, size.y / view.y)
	var origin_y := 0.0
	var bottom := ceilf(maxf(0.0, size.y - safe.end.y) / factor)
	_canvas.position = Vector2(safe.get_center().x - view.x * factor / 2.0, origin_y)
	_canvas.scale = Vector2.ONE * factor
	_canvas.size = view
	var css_scale := WechatPlatform.logical_scale(get_viewport_rect().size)
	_minimum_hit = Vector2(44, 44) * css_scale / _canvas.get_global_transform_with_canvas().get_scale().abs()
	layout = Layout.build(view, bottom, int(attempt.level.w), int(attempt.level.h), _minimum_hit.y, safe.position.y / factor)
	var nav: Vector2 = layout.nav
	if _capsule.has_area():
		nav.y = clampf(logical(_capsule.get_center()).y, 22.0, layout.goal.position.y - 22.0)
	var nav_spacing := 52.0 if WechatPlatform.is_wechat() else maxf(52.0, _minimum_hit.x * 52.0 / 44.0)
	Nav.place(_controls.Back, _controls.Settings, nav.x - 38.0, nav.y, 1.0, nav_spacing)
	if not WechatPlatform.is_wechat():
		for key in ["Back", "Settings"]:
			_place_hit(key, target(key).get_rect())
	_place_hit("Skip", layout.skip)
	_place_hit("Return", layout.return)
	for i in 3:
		_place_hit(["Undo","Hint","Trial"][i], layout.actions[i])
	for i in 3:
		_place_hit("Review%d" % i, layout.actions[i])
	_refresh()


func _place_hit(key: String, visual: Rect2) -> void:
	var extent := visual.size.max(_minimum_hit)
	target(key).place(Rect2(visual.get_center() - extent * 0.5, extent))


func set_native_capsule(bounds: Rect2) -> void:
	_capsule = bounds
	fit(_safe)


func logical(point: Vector2) -> Vector2:
	return (point - _canvas.position) / _canvas.scale


func canvas_point(point: Vector2) -> Vector2:
	return _canvas.position + point * _canvas.scale


func cell_of(pair: Variant) -> Vector2i:
	return pair if pair is Vector2i else Vector2i(int(pair[0]), int(pair[1]))


func cell_center(cell: Vector2i) -> Vector2:
	return layout.grid.position + (Vector2(cell) + Vector2.ONE * 0.5) * float(layout.cell)


func _cell_at(point: Vector2) -> Vector2i:
	return Vector2i(((point - layout.grid.position) / float(layout.cell)).floor())


func set_active(value: bool) -> void:
	_active = value
	if not is_node_ready():
		return
	if not value:
		intro_elapsed = INTRO_DURATION
		fail_fx.settle()
		_returned_on_press = false
		cancel_gesture()
		_touches.clear()
		_touch_blocked = false
		_stop_audio()
		if phase == "run":
			_paused = true
			_clock = 0.0
	else:
		_start_pending_intro()
	motion.set_suspended(not value)
	_refresh()
	_sync_process()


func set_reduced_motion(value: bool) -> void:
	reduced = value
	fail_fx.reduced = value
	if value:
		intro_elapsed = INTRO_DURATION
		fail_fx.settle()
	if is_instance_valid(motion):
		if value:
			_stop_audio()
		motion.set_reduced_motion(value)
		_refresh()


func set_sound_enabled(value: bool) -> void:
	_sound_enabled = value
	if not value:
		_stop_audio()


func _play_sound(id: String, time := 0.0) -> void:
	if not _sound_enabled or not _active:
		return
	if not _sounds.has(id):
		var file := PLAY + id + ".wav"
		_sounds[id] = load(file) if ResourceLoader.exists(file) else null
	var stream: AudioStream = _sounds[id]
	if stream == null:
		return
	for voice in _audio:
		if not voice.playing:
			voice.stream = stream
			voice.volume_db = -6.0 if reduced and id == LEVEL_START_CUE else 0.0
			voice.play()
			_sound_serial += 1
			cue_played.emit(id, time)
			return


func _stop_audio() -> void:
	for voice in _audio:
		voice.stop()


func _paint(canvas: CanvasItem) -> void:
	if attempt == null or layout.is_empty():
		return
	art.background(canvas, self)
	motion.paint_underlay(canvas, layout.view)
	art.board(canvas, self)
	motion.paint_foreground(canvas, layout.view)
	art.hud(canvas, self)


func _redraw() -> void:
	_canvas.queue_redraw()


func dispatch_paths() -> Dictionary:
	var paths := {}
	for frame: Dictionary in _trial.get("frames", []):
		for boat: Dictionary in frame.boats:
			var id: String = boat.id
			var p := Vector2i(boat.x, boat.y)
			if not paths.has(id):
				paths[id] = []
			if paths[id].is_empty() or paths[id].back() != p:
				paths[id].append(p)
	return paths


func _sync_process() -> void:
	set_process(_active and (wechat_has_motion() or dizzy_ambient_active()))


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	var editing := phase in ["edit", "failure"]
	for key in ["Back", "Settings"]:
		target(key).visible = true
		target(key).disabled = not _active or _returned or (phase == "result" and not motion.return_enabled)
	for key in ["Undo", "Hint", "Trial"]:
		target(key).visible = editing
		target(key).disabled = not _active or (key == "Undo" and attempt.history.is_empty())
	target("HintClose").visible = editing and hint_can_deepen()
	target("HintClose").disabled = not _active
	_place_hit("Hint", hint_action_rect(false))
	_place_hit("HintClose", hint_action_rect(true))
	target("Hint").accessibility_name = hint_label()
	target("Trial").accessibility_name = "返回改轨" if phase == "failure" else "试运行"
	var actions := review_actions()
	for i in 3:
		var button := target("Review%d" % i)
		button.visible = phase == "run" and (i != 1 or _paused)
		button.disabled = not _active
		if button.visible:
			_place_hit("Review%d" % i, layout.actions[i])
			button.accessibility_name = actions[i]
	target("Skip").visible = motion.skip_enabled
	target("Skip").disabled = not _active
	target("Return").visible = motion.return_enabled or phase == "pending_save"
	target("Return").disabled = not _active or _returned
	target("Return").accessibility_name = return_label()
	_redraw()
	_sync_process()


func _process(delta: float) -> void:
	if not _active or not is_visible_in_tree() or attempt == null:
		return
	var opening := intro_active
	if opening:
		intro_elapsed = minf(INTRO_DURATION, intro_elapsed + maxf(0.0, delta))
	var obstruction_animating := fail_fx.is_animating()
	fail_fx.advance(delta)
	var redraw := opening or obstruction_animating or not WechatPlatform.is_wechat() or (phase == "run" and not _paused) or arrive_glow > 0 or reject_flash > 0 or track_feedback > 0
	# Keep the workshop still while thinking on WeChat. The failure's dizzy
	# stars convey a live outcome and retain their separate breathing cadence.
	if (not WechatPlatform.is_wechat() and not reduced and phase == "edit" and _pointer == NO_POINTER) or dizzy_ambient_active():
		var previous := ambient
		# Only the time after the impact belongs to the idle clock.
		ambient += maxf(0.0, fail_fx.elapsed - .74) if obstruction_animating and phase == "failure" else delta
		if WechatPlatform.is_wechat():
			redraw = redraw or int(previous * 15.0) != int(ambient * 15.0)
	if not reduced:
		arrive_glow = maxf(0, arrive_glow - delta / 0.24)
		track_feedback = maxf(0.0, track_feedback - delta / 0.18)
	reject_flash = maxf(0.0, reject_flash - delta / 0.36)
	if _feedback_time > 0.0:
		_feedback_time = maxf(0.0, _feedback_time - delta)
		if _feedback_time == 0.0:
			_feedback = ""
			_instant_error.clear()
			redraw = true
	advance_trial(delta)
	if redraw:
		_redraw()
	_sync_process()


func _editable() -> bool:
	return _active and phase in ["edit", "failure"] and not _returned


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree() or not _editable() or layout.is_empty():
		return
	# _input precedes GUI button signals. Preserve the return button's current
	# visible positions until button_down; every other usable press settles now.
	if (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.pressed:
		var point := logical(event.position)
		var return_press: bool = phase == "failure" and target("Trial").get_rect().has_point(point)
		if not return_press:
			var usable: bool = layout.grid.has_point(point)
			if intro_active and layout.well.has_point(point):
				_settle_intro()
			for button: Button in _controls.values():
				if button.visible and button.get_rect().has_point(point):
					_settle_intro()
					usable = usable or not button.disabled
					break
			if usable:
				fail_fx.settle()
	if event is InputEventScreenTouch:
		if event.pressed:
			_touches[event.index] = true
			if _touches.size() > 1:
				_touch_blocked = true
				cancel_gesture()
			elif not _touch_blocked and layout.grid.has_point(logical(event.position)):
				_start_stroke(event.index, logical(event.position))
				get_viewport().set_input_as_handled()
		else:
			_touches.erase(event.index)
			if _touches.is_empty():
				_touch_blocked = false
			if event.index == _pointer:
				if event.canceled:
					cancel_gesture()
				else:
					_release_stroke(logical(event.position))
				get_viewport().set_input_as_handled()
	elif event is InputEventScreenDrag and event.index == _pointer:
		_trace_to(logical(event.position))
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.device != -1:
		if event.pressed and layout.grid.has_point(logical(event.position)):
			_start_stroke(-1, logical(event.position))
			get_viewport().set_input_as_handled()
		elif not event.pressed and _pointer == -1:
			if event.canceled:
				cancel_gesture()
			else:
				_release_stroke(logical(event.position))
			get_viewport().set_input_as_handled()
	elif event is InputEventMouseMotion and _pointer == -1:
		_trace_to(logical(event.position))
		get_viewport().set_input_as_handled()


func _start_stroke(pointer: int, point: Vector2) -> void:
	if not _editable() or _touch_blocked or not layout.grid.has_point(point):
		return
	_settle_intro()
	fail_fx.settle()
	cancel_gesture()
	_rejected_shortfall = 0
	_pointer = pointer
	_stroke_start = point
	_stroke_point = point
	_stroke_distance = 0.0
	_dragging = false
	_stroke.append(_cell_at(point))
	_started_selected = _stroke[0] == selected_cell and _editable_rail(selected_cell)
	_update_preview()


func _editable_rail(cell: Vector2i) -> bool:
	return attempt.tracks.has(Model._key(cell))


func _connected_rail(a: Vector2i, b: Vector2i) -> bool:
	var d := Model.STEPS.find(b - a)
	return d >= 0 and _editable_rail(a) and _editable_rail(b) and (int(attempt.tracks[Model._key(a)]) & (1 << d)) != 0 and (int(attempt.tracks[Model._key(b)]) & (1 << ((d + 2) % 4))) != 0


func _trace_to(point: Vector2) -> void:
	if _pointer == NO_POINTER:
		return
	if not layout.grid.has_point(point):
		cancel_gesture()
		return
	_stroke_distance = maxf(_stroke_distance, point.distance_to(_stroke_start))
	if _ambiguous or _stroke_distance < 8.0 * _minimum_hit.x / 44.0:
		return
	_dragging = true
	var src: Vector2i = _stroke.back()
	var dst := _cell_at(point)
	if src == dst:
		_stroke_point = point
		return
	# A neighbouring cell is entered only after passing its four-pixel rim.
	var core := Rect2(layout.grid.position + Vector2(dst) * float(layout.cell), Vector2.ONE * float(layout.cell)).grow(-4.0 * _minimum_hit.x / 44.0)
	if not core.has_point(point):
		return
	var movement := point - _stroke_point
	var offset: Vector2 = layout.grid.position
	var cell: float = layout.cell
	var direction := Vector2i(signf(movement.x), signf(movement.y))
	while src != dst:
		var tx := INF
		var ty := INF
		if src.x != dst.x and movement.x != 0:
			tx = (offset.x + (src.x + int(direction.x > 0)) * cell - _stroke_point.x) / movement.x
		if src.y != dst.y and movement.y != 0:
			ty = (offset.y + (src.y + int(direction.y > 0)) * cell - _stroke_point.y) / movement.y
		if absf(tx - ty) < 0.00005 or (is_inf(tx) and is_inf(ty)):
			_ambiguous = true
			_stroke_result = {"ok":false,"reason":"格子要横着或竖着连。","cell":src + direction}
			preview.clear()
			_refresh()
			break
		if tx < ty:
			src.x += direction.x
		else:
			src.y += direction.y
		if not _segment_reaches_core(_stroke_point, point, src):
			_ambiguous = true
			_stroke_result = {"ok": false, "reason": "划到格子中间试试。", "cell": src}
			preview.clear()
			_refresh()
			break
		if _stroke.size() == 1 and _started_selected:
			erasing = _connected_rail(_stroke[0], src)
		_add_cell(src)
	_stroke_point = point


# Fast pointer events may cross several cells. Each crossed cell must actually
# receive the stroke inside its four-pixel core, just like a slowly sampled drag.
func _segment_reaches_core(from: Vector2, to: Vector2, cell: Vector2i) -> bool:
	var core := Rect2(layout.grid.position + Vector2(cell) * float(layout.cell), Vector2.ONE * float(layout.cell)).grow(-4.0 * _minimum_hit.x / 44.0)
	var delta := to - from
	var near := 0.0
	var far := 1.0
	for axis in 2:
		if absf(delta[axis]) < 0.00001:
			if from[axis] < core.position[axis] or from[axis] > core.end[axis]:
				return false
		else:
			var first := (core.position[axis] - from[axis]) / delta[axis]
			var last := (core.end[axis] - from[axis]) / delta[axis]
			near = maxf(near, minf(first, last))
			far = minf(far, maxf(first, last))
			if near > far:
				return false
	return true


func _add_cell(position: Vector2i) -> void:
	if _stroke.size() > 1 and position == _stroke[-2]:
		_stroke.pop_back()
	elif position != _stroke.back():
		_stroke.append(position)
	_update_preview()


func _update_preview() -> void:
	# A drag rewound to its origin changes no cells. A stationary second tap still cuts one.
	var cut := erasing and (not _dragging or _stroke.size() > 1)
	_stroke_result = attempt.preview_stroke(_stroke, cut)
	if erasing:
		for i in range(1, _stroke.size()):
			if not _connected_rail(_stroke[i - 1], _stroke[i]):
				_stroke_result = {"ok": false, "reason": "这两格没连上，沿着轨道拆。", "cell": _stroke[i], "code": "disconnected"}
				break
	preview = _stroke_result.get("tracks", {}).duplicate() if _stroke_result.ok else {}
	_refresh()


func _release_stroke(point: Vector2) -> void:
	if _pointer == NO_POINTER:
		return
	if not layout.grid.has_point(point):
		cancel_gesture()
		return
	_trace_to(point)
	if _pointer == NO_POINTER:
		return
	var start := _stroke[0]
	if not _dragging:
		if _started_selected:
			# Below the threshold, brushing a neighbouring cell still removes only
			# the selected starting cell, never the neighbour.
			erasing = true
			_stroke.assign([start])
			_update_preview()
		elif _cell_at(point) == start:
			selected_cell = start if _editable_rail(start) else Vector2i(-1, -1)
			if phase == "edit":
				_feedback = ""
				_feedback_time = 0.0
			cancel_gesture()
			return
		else:
			cancel_gesture()
			return
	elif _stroke.size() == 1:
		cancel_gesture()
		return
	if _stroke_result.get("ok", false):
		var before := attempt.tracks.duplicate()
		var result := attempt.apply_stroke(_stroke, erasing)
		if result.get("changed", false):
			track_before = before
			_on_edit()
			_play_sound("convoy_erase" if erasing else "convoy_lay_rail")
		elif not result.ok:
			_reject(result)
		elif _dragging:
			_feedback = "想拆这段？先点一下，再沿路划。"
			_feedback_time = 1.8
	else:
		_reject(_stroke_result)
	cancel_gesture()


func _reject(result: Dictionary) -> void:
	_rejected_shortfall = _shortfall(result)
	_feedback = "" if _rejected_shortfall > 0 else result.get("reason", "这里改不了轨道。")
	_feedback_time = 1.8 if phase == "failure" or _rejected_shortfall > 0 else 0.0
	var point: Variant = result.get("cell")
	_instant_error = [point] if point != null and (point is Vector2i or (point is Array and point.size() == 2)) else []
	reject_flash = 1.0
	_play_sound("convoy_reject")
	_refresh()


func cancel_gesture() -> void:
	_pointer = NO_POINTER
	erasing = false
	_dragging = false
	_ambiguous = false
	_stroke.clear()
	_stroke_result = {}
	preview.clear()
	if is_instance_valid(_canvas):
		_redraw()
	_sync_process()


func _undo() -> void:
	_settle_intro()
	fail_fx.settle()
	var old := attempt.tracks.duplicate()
	if attempt.undo():
		if attempt.completed:
			begin(attempt, false)
			_play_sound("convoy_lay_rail")
			progress_changed.emit()
			return
		cancel_gesture()
		phase = "edit"
		track_before = old
		_on_edit()
		_play_sound("convoy_lay_rail")
		_refresh()


func _on_edit() -> void:
	_settle_intro()
	fail_fx.clear()
	replay_data.clear()
	phase = "edit"
	trial_tick = 0
	_clock = 0.0
	_paused = false
	selected_cell = Vector2i(-1, -1)
	hint_layer = 0
	hint_cells.clear()
	_hint_text = ""
	_hint_close_next = false
	_hint_retry_layer = 0
	_feedback_time = 0.0
	_trial = {}
	_feedback = ""
	_instant_error.clear()
	track_feedback = 0.0 if reduced else 1.0
	_update_invitation()
	progress_changed.emit()
	_refresh()


func _update_invitation() -> void:
	inviting = not attempt.completed and Model.all_connected(attempt.level, attempt.tracks)


func preview_tracks() -> Dictionary:
	return {} if erasing else preview


func erase_preview() -> Array[Vector2i]:
	var cells: Array[Vector2i] = []
	if erasing and _stroke_result.get("ok", false):
		for key: String in attempt.tracks:
			if not preview.has(key):
				cells.append(Vector2i(int(key.get_slice(",", 0)), int(key.get_slice(",", 1))))
	return cells


func erase_ports() -> Dictionary:
	var ports := {}
	if erasing and _stroke_result.get("ok", false):
		for key: String in attempt.tracks:
			var removed := int(attempt.tracks[key]) & ~int(preview.get(key, 0))
			if removed:
				ports[key] = removed
	return ports


func selection_seams() -> Dictionary:
	var seams := {}
	var selected := _stroke[0] if _pointer != NO_POINTER and not _stroke.is_empty() and _editable_rail(_stroke[0]) else selected_cell
	if not _editable_rail(selected):
		return seams
	var mask := 0
	for d in 4:
		if _connected_rail(selected, selected + Model.STEPS[d]):
			mask |= 1 << d
	if mask:
		seams[Model._key(selected)] = mask
	return seams


func view_tracks() -> Dictionary:
	return attempt.tracks


func arrivals() -> Array:
	var frames: Array = _trial.get("frames", [])
	if trial_tick >= 0 and trial_tick < frames.size() and phase != "edit":
		return frames[trial_tick].arrivals
	return []


func _frame_boats() -> Array:
	var frames: Array = _trial.get("frames", [])
	if phase in ["run", "failure", "result", "pending_save"] and trial_tick < frames.size():
		return frames[trial_tick].boats
	return attempt.level.ships


func _rail_for(cell: Vector2i) -> int:
	var index := "%d,%d" % [cell.x, cell.y]
	if attempt.level.junctions.has(index):
		return 0
	return int(attempt.level.get("stops", {}).get(index, attempt.level.fixed.get(index, attempt.tracks.get(index, 0))))


func stop_waiting(key: String) -> bool:
	if phase not in ["run", "failure"]:
		return false
	return _frame_boats().any(func(boat): return boat.get("wait", 0) > 0 and "%d,%d" % [boat.x, boat.y] == key)


func stop_pulse(key: String) -> float:
	if not stop_waiting(key):
		return 0.0
	# One matte copper lift during this real waiting beat; pause/reduced stay still.
	return 0.45 if reduced or _paused or phase == "failure" else 0.20 + 0.50 * sin(PI * clampf(_clock / BEAT, 0.0, 1.0))


func visible_boats() -> Array:
	var boats := []
	var change := clampf(_clock / BEAT, 0.0, 1.0)
	var interp := 0.5 - cos(change * PI) * 0.5 if not reduced and not _paused else 0.0
	var frames: Array = _trial.get("frames", [])
	for boat in _frame_boats():
		if boat.get("arrived", false):
			continue
		var current := Vector2i(int(boat.x), int(boat.y))
		var at := art.cart_on_rail(cell_center(current), float(layout.cell), _rail_for(current))
		var happy := false
		if phase == "run" and trial_tick + 1 < frames.size() and interp > 0.0:
			for next in frames[trial_tick + 1].boats:
				if next.id == boat.id:
					var destination := Vector2i(int(next.x), int(next.y))
					var dir := Vector2(destination - current)
					if interp < 0.5:
						at = art.cart_on_rail(cell_center(current), float(layout.cell), _rail_for(current), dir, interp * 2.0)
					else:
						at = art.cart_on_rail(cell_center(destination), float(layout.cell), _rail_for(destination), -dir, (1.0-interp)*2.0)
					if destination != current:
						at.y -= sin(PI * interp) * 0.9
					happy = next.arrived and interp > 0.78
					break
		var pose: Dictionary = fail_fx.pose(boat.id, float(layout.cell), ambient)
		at = fail_fx.return_position(boat.id, at) + pose.offset
		boats.append({"id":boat.id, "at":at, "happy":happy, "alpha":1.0, "oops":pose.oops, "tilt":pose.tilt})
	return boats


func trial() -> void:
	if not _active or _returned or attempt.completed:
		return
	_settle_intro()
	fail_fx.clear()
	cancel_gesture()
	hint_layer = 0
	hint_cells.clear()
	_hint_text = ""
	_hint_close_next = false
	_hint_retry_layer = 0
	selected_cell = Vector2i(-1, -1)
	_feedback_time = 0.0
	_feedback = ""
	_instant_error.clear()
	replay_data.clear()
	_trial = attempt.trial()
	phase = "run"
	_ui_click()
	trial_tick = 0
	_clock = 0.0
	_paused = false
	_refresh()


func advance_trial(delta: float) -> void:
	if phase != "run" or _paused:
		return
	_clock += delta
	while _clock >= BEAT and phase == "run":
		_clock -= BEAT
		_advance_one()


func _advance_one() -> void:
	if phase != "run":
		return
	var frames: Array = _trial.get("frames", [])
	if trial_tick + 1 >= frames.size():
		if _trial.get("status") == "failure":
			phase = "failure"
			_clock = 0.0
			replay_data = Replay.build(attempt.level, _trial)
			fail_fx.start(attempt.level, _trial, reduced)
			if fail_fx.has_dizzy_stars():
				ambient = 0.0
			_stop_audio()
			_play_sound("convoy_trial_fail")
		_refresh()
		return
	var before := arrivals().size()
	trial_tick += 1
	var after := arrivals().size()
	if trial_tick + 1 == frames.size() and _trial.get("status") == "success":
		if attempt.finish_trial():
			_show_completion()
	elif after > before:
		arrive_glow = 0.0 if reduced else 1.0
		_play_sound("convoy_arrive_one")
	else:
		_play_sound("convoy_tick_step")
	_refresh()


func _show_completion(restored := false) -> void:
	# A legal solution is not a durable first clear. Keep the same attempt and
	# completion identity available for retry, without starting any tier's theatre.
	_stop_audio()
	if attempt.completion_receipt().is_empty():
		phase = "pending_save"
		motion.stop()
	else:
		phase = "result"
		var tier := "C" if not attempt.first_clear else ("B" if attempt.level.ceremony_tier == "grand" else "A")
		motion.start(tier, _trial.get("arrivals", attempt.level.order), reduced or restored)
		progress_changed.emit()
	_refresh()


func _back_to_edit() -> void:
	var origins: Array = []
	if phase == "failure":
		origins = visible_boats()
		for boat in _frame_boats():
			if boat.get("arrived", false):
				var exit_cell := Vector2i(attempt.level.exit.x, attempt.level.exit.y)
				origins.append({"id":boat.id, "at":art.cart_on_rail(cell_center(exit_cell), float(layout.cell), _rail_for(exit_cell))})
	if origins.is_empty():
		fail_fx.clear()
	else:
		fail_fx.begin_return(origins, reduced)
	cancel_gesture()
	hint_layer = 0
	hint_cells.clear()
	_hint_text = ""
	_hint_close_next = false
	_hint_retry_layer = 0
	_feedback = ""
	_feedback_time = 0.0
	_instant_error.clear()
	arrive_glow = 0.0
	selected_cell = Vector2i(-1, -1)
	if phase != "edit":
		_ui_click()
	phase = "edit"
	replay_data.clear()
	_trial = {}
	_clock = 0.0
	trial_tick = 0
	_paused = false
	_refresh()


func diagnosis_marks() -> Array:
	if _pointer != NO_POINTER and not _stroke_result.get("ok", true):
		var cell: Variant = _stroke_result.get("cell")
		if cell is Vector2i or (cell is Array and cell.size() == 2):
			return [cell]
	if phase == "edit" and reject_flash > 0.0:
		return _instant_error
	if phase == "failure" and fail_fx.kind == "order":
		return [] # The barrier and the dizzy cart already mark the exit.
	return replay_data.get("cells", [])


func review_actions() -> Array:
	return ["回编辑", "下一拍" if _paused else "", "继续" if _paused else "暂停"] if phase == "run" else []


func _review_action(index: int) -> void:
	if phase != "run":
		return
	match index:
		0: _back_to_edit()
		1:
			if not _paused:
				return
			_clock = 0.0
			var sounds_before := _sound_serial
			_advance_one()
			if _sound_serial == sounds_before:
				_ui_click()
		2:
			_paused = not _paused
			_ui_click()
			_clock = 0.0
	_refresh()


func hint_can_deepen() -> bool:
	return _hint_retry_layer > 0 or (hint_layer in [1, 2] and not _hint_close_next)


func hint_action_rect(close: bool) -> Rect2:
	var box: Rect2 = layout.actions[1]
	if hint_can_deepen():
		var gap := 8.0 * _minimum_hit.x / 44.0
		box.size.x = (box.size.x - gap) * 0.5
		if close:
			box.position.x += box.size.x + gap
	return box


func hint_label() -> String:
	if _hint_retry_layer > 0:
		return "重试"
	if _hint_close_next or hint_layer >= 3:
		return "收起"
	if hint_layer == 0 and attempt.playtest_hints_enabled():
		return "提示%d" % attempt.playtest_hints_remaining()
	return "继续" if hint_layer > 0 else "提示"


func _open_hint() -> void:
	_settle_intro()
	_rejected_shortfall = 0
	fail_fx.settle()
	if phase not in ["edit", "failure"]:
		return
	cancel_gesture()
	if _hint_close_next or hint_layer >= 3:
		_close_hint()
	else:
		_show_hint(_hint_retry_layer if _hint_retry_layer > 0 else hint_layer + 1)


func _close_hint() -> void:
	if (hint_layer == 0 and _hint_retry_layer == 0) or phase not in ["edit", "failure"]:
		return
	_ui_click()
	hint_layer = 0
	hint_cells.clear()
	_hint_text = ""
	_hint_close_next = false
	_hint_retry_layer = 0
	_feedback = ""
	_feedback_time = 0.0
	_refresh()


func _show_hint(layer: int) -> void:
	var info := attempt.hint(layer)
	_feedback = ""
	_feedback_time = 0.0
	hint_layer = int(info.get("layer", layer))
	_hint_close_next = layer >= 3 and hint_layer > 0
	_hint_retry_layer = int(info.get("retry_layer", 0))
	_ui_click()
	hint_cells = info.get("cells", [])
	_hint_text = info.get("text", "")
	if hint_layer == 0:
		_feedback = _hint_text
		_feedback_time = 4.0
	_refresh()


func _main_action() -> void:
	if phase == "failure":
		_back_to_edit()
	elif phase == "edit":
		trial()


func _shortfall(result: Dictionary) -> int:
	if result.get("code") != "budget":
		return 0
	return maxi(0, int(result.projected) - int(attempt.level.budget))


func budget_shortfall() -> int:
	if _pointer != NO_POINTER:
		return _shortfall(_stroke_result)
	return _rejected_shortfall if _feedback_time > 0.0 else 0


func _gesture_note() -> Array[String]:
	if not _stroke_result.get("ok", true):
		return [_stroke_result.get("reason", "这里接不上啦。"), "松手，再划一次。" if _ambiguous else "往回划就能退回刚才那笔。"]
	var used := preview.size() - attempt.tracks.size()
	if _stroke.size() < 2:
		return ["刚才那笔退回来了。", ""]
	if erasing:
		var remaining := "。" if attempt.level.budget == null else "，还剩%d条。" % (int(attempt.level.budget) - preview.size())
		return ["松手就能收回%d条轨道%s" % [-used, remaining], ""]
	if not _stroke_result.get("changed", false):
		return ["想拆这段？先点一下，再沿路划。", ""]
	if used == 0:
		return ["松手就接好了，不用再铺一条。", ""]
	if attempt.level.budget != null:
		return ["这笔用%d条，松手后还剩%d条。" % [used, int(attempt.level.budget) - preview.size()], ""]
	return ["松手就铺好这%d条轨道。" % used, ""]


func note_lines() -> Array[String]:
	if phase == "pending_save":
		return ["伙伴都到啦，这趟还没存好。", "点「重试保存」。"]
	if phase == "result":
		if not _feedback.is_empty():
			return ["伙伴们都到啦。", _feedback]
		var visits: Dictionary = {}
		for frame: Dictionary in _trial.get("frames", []):
			for id: String in frame.arrivals:
				if not visits.has(id):
					visits[id] = int(frame.tick)
		var parts := PackedStringArray()
		var order: Array = _trial.get("arrivals", [])
		for id: String in order:
			var tick: int = visits[id]
			if order.size() == 3:
				parts.append("%s%d拍" % [_boat_number(id),tick])
			else:
				parts.append("%s第%d拍%s" % [_boat_number(id),tick,"到站" if parts.is_empty() else "也到了"])
		var first := "→".join(parts) + "，全员到站！" if order.size()==3 else "，".join(parts)+"。"
		return [first, result_note()]
	if phase == "run":
		if _paused:
			return ["第%d拍，大家停在这儿。" % trial_tick if trial_tick else "伙伴们还在起点。", "点「下一拍」走一格。"]
		return ["走到第%d拍啦。" % trial_tick if trial_tick else "伙伴们出发啦！", ""]
	var missing := budget_shortfall()
	if missing > 0:
		var remaining := int(attempt.level.budget) - attempt.tracks.size()
		var reason := "轨道用完了，还差%d条。" % missing
		if remaining > 0:
			reason = "这笔要用%d条轨道，还差%d条。" % [remaining + missing, missing]
		if phase == "failure":
			return [replay_data.get("title", "小车停在这儿了。"), reason]
		return [reason, "往回划，就能少铺一段。" if _dragging else "拆一段轨道，就能收回来。"]
	if hint_layer > 0 or _hint_retry_layer > 0:
		var lines := _hint_text.split("\n", true, 1)
		var second: String = lines[1] if lines.size() > 1 else ""
		if second.is_empty() and attempt.playtest_hints_enabled():
			second = "本关免费提示还剩%d次" % attempt.playtest_hints_remaining()
		return [lines[0], second]
	var gesture: Array = _gesture_note() if _pointer != NO_POINTER and _dragging else []
	if phase == "failure":
		var detail: String = replay_data.get("detail", "点轨道就能直接改。")
		if not gesture.is_empty():
			detail = gesture[0]
		elif not _feedback.is_empty():
			detail = _feedback
		return [replay_data.get("title", "小车停在这儿了。"), detail]
	if not gesture.is_empty():
		return [gesture[0], gesture[1]]
	if not _feedback.is_empty():
		return [_feedback, ""]
	if _editable_rail(selected_cell):
		return ["再点一下拆这格，沿着轨道划可以连着拆。", ""]
	if attempt != null and attempt.level.get("number") == 43 and attempt.tracks == attempt.level.initial:
		return ["有长椅的地方，小车会停一拍。", "点「试运行」，看看谁会停下来。"]
	return ["横竖划格子铺轨，点一下再划就能拆。", ""]


func _boat_number(id: String) -> String:
	var index := "abc".find(id)
	return ["①", "②", "③"][index] if index >= 0 else id


func _skip() -> void:
	if not _active or not motion.skip_enabled:
		return
	_stop_audio()
	motion.skip()
	_ui_click()


func restart() -> void:
	_settle_intro()
	if phase == "pending_save":
		return
	if attempt.restart():
		begin(attempt, false)
		progress_changed.emit()


func request_user_back() -> void:
	if not _active or _returned or not is_visible_in_tree():
		return
	_user_activation = true
	request_back()
	_user_activation = false


func request_back() -> void:
	_settle_intro()
	if phase in ["result", "pending_save"]:
		request_return()
	elif _active and not _returned:
		if not attempt.save_ok:
			attempt.save(true) # Retry pending light clues before leaving; never trap the player.
		_returned = true
		fail_fx.clear()
		_ui_click()
		cancel_gesture()
		_stop_audio()
		back_requested.emit({})


func request_return() -> void:
	if not _active or _returned or (phase != "pending_save" and not motion.return_enabled):
		return
	_continue_result = false
	request_continue()


func request_continue() -> void:
	if not _active or _returned:
		return
	if phase == "pending_save":
		var sounds_before := _sound_serial
		if attempt.save():
			_show_completion()
		else:
			_refresh()
		if _sound_serial == sounds_before:
			_ui_click()
		return
	if not motion.return_enabled:
		return
	_returned = true
	_ui_click()
	_stop_audio()
	if _continue_result:
		continue_requested.emit(attempt.completion_receipt())
	else:
		back_requested.emit(attempt.completion_receipt())


func receipt_save_failed() -> void:
	_returned = false
	_feedback = "这趟没存好，再点一次试试。"
	_refresh()


func result_note() -> String:
	if phase == "pending_save":
		return "这趟还没存好。"
	if not _feedback.is_empty():
		return _feedback
	# The receipt describes this confirmed completion, not lifetime or first-clear help.
	var record: Dictionary = attempt.confirmed
	if record.get("assisted", false):
		return "一共铺了%d条，看过具体一步。" % attempt.tracks.size()
	if not record.get("hint_trusted", false) or int(record.get("hint_seen", -1)) < 0:
		return "一共铺了%d条轨道。" % attempt.tracks.size()
	if int(record.get("hint_seen", 0)) > 0:
		return "一共铺了%d条，参考了线索。" % attempt.tracks.size()
	return "一共铺了%d条，全程没用提示。" % attempt.tracks.size()


func return_label() -> String:
	if phase == "pending_save":
		return "重试保存"
	return CompletionAction.label(next_level() if _continue_result else 0)


func dizzy_ambient_active() -> bool:
	return (not reduced and phase == "failure" and fail_fx.has_dizzy_stars() and not fail_fx.is_animating()
		and ambient < DIZZY_IDLE_DURATION)


func wechat_has_motion() -> bool:
	return intro_active or fail_fx.is_animating() or _pointer != NO_POINTER or (phase == "run" and not _paused) or motion.playing or arrive_glow > 0 or reject_flash > 0 or track_feedback > 0 or _feedback_time > 0


func next_level() -> int:
	return CompletionAction.next_level(int(attempt.level.id), ROUTE_CATALOG.data.levels.size())
