extends Control

signal back_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal cue_played(id: String, time: float)

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Layout := preload("res://scenes/starport-convoy/convoy_layout.gd")
const Ceremony := preload("res://scenes/starport-convoy/convoy_ceremony.gd")
const Paint := preload("res://scenes/starport-convoy/convoy_paint.gd")
const Target := preload("res://shared/touch_target.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const PLAY := "res://assets/convoy-play/"
const BEAT := 0.55
const NO_POINTER := -2

class Drawing extends Control:
	var painter: Callable
	func _draw() -> void:
		painter.call(self)

var attempt: Attempt
var motion: Ceremony
var art := Paint.new()
var layout: Dictionary = {}
var phase := "edit"
var erasing := false
var reduced := false
var inviting := false
var ambient := 0.0
var arrive_glow := 0.0
var hint_layer := 0
var hint_cells: Array = []
var trial_tick := 0
var preview: Dictionary = {}
var track_feedback := 0.0
var track_before: Dictionary = {}
var reject_flash := 0.0
var _safe := Rect2()
var _capsule := Rect2()
var _canvas: Drawing
var _controls: Dictionary = {}
var _audio: Array[AudioStreamPlayer] = []
var _sounds: Dictionary = {}
var _active := true
var _sound_enabled := true
var _stroke: Array[Vector2i] = []
var _stroke_result: Dictionary = {}
var _stroke_point := Vector2.ZERO
var _ambiguous := false
var _pointer := NO_POINTER
var _touches: Dictionary = {}
var _point_anchor := Vector2i(-1, -1)
var _instant_error: Array = []
var _feedback := ""
var _trial: Dictionary = {}
var _previous: Dictionary = {}
var _previous_tracks: Dictionary = {}
var _clock := 0.0
var _paused := false
var _review := 0
var _show_previous := false
var _returned := false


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
	_add_target("Rail", "铺轨", _set_erase.bind(false))
	_add_target("Erase", "拆除", _set_erase.bind(true))
	_add_target("Undo", "撤销", _undo)
	_add_target("Hint", "提示", _open_hint)
	_add_target("Previous", "上次试运行", _open_previous)
	_add_target("Trial", "试运行", _main_action)
	for i in 3:
		_add_target("Review%d" % i, "", _review_action.bind(i))
	_add_target("Skip", "跳过", _skip)
	_add_target("Return", "返回航线", request_return)
	for i in 8:
		var voice := AudioStreamPlayer.new()
		voice.bus = &"SFX"
		add_child(voice)
		_audio.append(voice)
	resized.connect(func(): fit(_safe))


func _add_target(key: String, label: String, action: Callable) -> void:
	var button := Target.new(label)
	button.name = key
	button.pressed.connect(action)
	button.button_down.connect(_redraw)
	button.button_up.connect(_redraw)
	_canvas.add_child(button)
	_controls[key] = button


func target(key: String) -> Button:
	return _controls.get(key)


func begin(session: Attempt) -> void:
	cancel_gesture()
	_touches.clear()
	_stop_audio()
	attempt = session
	_returned = false
	erasing = false
	ambient = 0.0
	_previous.clear()
	_previous_tracks.clear()
	_show_previous = false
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
	_review = 0
	motion.stop()
	if attempt.completed:
		phase = "result"
		_trial = attempt.last_trial.duplicate(true)
		trial_tick = int(_trial.get("ticks", 0))
		motion.start("C", _trial.get("arrivals", attempt.level.order), true)
	_update_invitation()
	show()
	fit(_safe)


func fit(safe: Rect2) -> void:
	_safe = safe
	if not is_node_ready() or attempt == null or not safe.has_area():
		return
	cancel_gesture()
	var view := Layout.SMALL if size.y / maxf(1.0, safe.size.x) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / view.x, (size.y - safe.position.y) / view.y)
	var bottom := ceilf(maxf(0.0, size.y - safe.end.y) / factor)
	_canvas.position = Vector2(safe.get_center().x - view.x * factor / 2.0, safe.position.y)
	_canvas.scale = Vector2.ONE * factor
	_canvas.size = view
	layout = Layout.build(view, bottom, int(attempt.level.w), int(attempt.level.h))
	var nav: Vector2 = layout.nav
	if _capsule.has_area():
		nav.y = clampf(logical(_capsule.get_center()).y, 22.0, layout.goal.position.y - 22.0)
	Nav.place(_controls.Back, _controls.Settings, nav.x - 38.0, nav.y, 1.0, 48.0)
	_controls.Trial.place(layout.main)
	_controls.Previous.place(Rect2(nav.x + 76, nav.y - 22, 105, 44))
	_controls.Skip.place(layout.skip)
	_controls.Return.place(layout.return)
	for i in 4:
		_controls[["Rail","Erase","Undo","Hint"][i]].place(layout.tools[i])
	for i in 3:
		_controls["Review%d" % i].place(layout.review[i])
	_refresh()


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
		cancel_gesture()
		_touches.clear()
		_stop_audio()
		if phase == "run":
			_paused = true
			_clock = 0.0
	motion.set_suspended(not value)
	_refresh()


func set_reduced_motion(value: bool) -> void:
	reduced = value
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
			voice.play()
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


func single_action_row() -> bool:
	return phase == "run" or hint_layer > 0


func action_tray() -> Rect2:
	var tray: Rect2 = layout.tray
	if single_action_row():
		tray.size.y = 73 if layout.compact else 71
	return tray


func action_box(index: int, count: int) -> Rect2:
	var tray := action_tray()
	var gap := 6.0
	var width := minf((tray.size.x - 16 - gap * (count - 1)) / count, 160)
	var left := tray.get_center().x - (count * width + (count - 1) * gap) / 2.0
	var top := tray.position.y + (23.0 if layout.compact else 13.0)
	return Rect2(left + index * (width + gap), top, width, 44 if layout.compact else 48)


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


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	var regular := phase != "result"
	var edit_keys := phase == "edit" and hint_layer == 0
	for key in ["Back", "Settings"]:
		target(key).visible = true
		target(key).disabled = not _active or _returned or (phase == "result" and not motion.return_enabled)
	for key in ["Rail", "Erase", "Undo", "Hint"]:
		target(key).visible = regular and edit_keys
		target(key).disabled = not _active or (key == "Undo" and attempt.history.is_empty())
	target("Previous").visible = phase == "edit" and hint_layer == 0 and not _show_previous and not _previous.is_empty()
	target("Previous").disabled = not _active
	var actions := review_actions()
	for i in 3:
		var button := target("Review%d" % i)
		button.visible = regular and not edit_keys and i < actions.size()
		button.disabled = not _active or (phase == "failure" and i == 1 and _review_data().get("approaches", {}).is_empty())
		if button.visible:
			button.place(action_box(i, actions.size()))
			button.accessibility_name = actions[i]
	target("Trial").visible = regular and not single_action_row()
	target("Trial").disabled = not _active
	target("Trial").accessibility_name = main_label()
	target("Skip").visible = motion.skip_enabled
	target("Skip").disabled = not _active
	target("Return").visible = motion.return_enabled
	target("Return").disabled = not _active or _returned
	_redraw()


func _process(delta: float) -> void:
	if not _active or not is_visible_in_tree() or attempt == null:
		return
	if not reduced and phase == "edit" and _pointer == NO_POINTER:
		ambient += delta
	if not reduced:
		arrive_glow = maxf(0, arrive_glow - delta / 0.24)
		reject_flash = maxf(0.0, reject_flash - delta / 0.36)
		track_feedback = maxf(0.0, track_feedback - delta / 0.18)
	advance_trial(delta)
	_redraw()


func _editable() -> bool:
	return _active and phase == "edit" and hint_layer == 0 and not _show_previous and not _returned


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree() or not _editable() or layout.is_empty():
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_touches[event.index] = true
			if _touches.size() > 1:
				cancel_gesture()
			elif layout.grid.has_point(logical(event.position)):
				_start_stroke(event.index, logical(event.position))
				get_viewport().set_input_as_handled()
		else:
			_touches.erase(event.index)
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
			_release_stroke(logical(event.position))
			get_viewport().set_input_as_handled()
	elif event is InputEventMouseMotion and _pointer == -1:
		_trace_to(logical(event.position))
		get_viewport().set_input_as_handled()


func _start_stroke(pointer: int, point: Vector2) -> void:
	cancel_gesture(false)
	_pointer = pointer
	_stroke_point = point
	_stroke.append(_cell_at(point))
	_update_preview()


func _trace_to(point: Vector2) -> void:
	if not layout.grid.has_point(point) or _ambiguous:
		return
	var src := _cell_at(_stroke_point)
	var dst := _cell_at(point)
	if src == dst:
		_stroke_point = point
		return
	var movement := point - _stroke_point
	var offset: Vector2 = layout.grid.position
	var cell: float = layout.cell
	var direction := Vector2i(signf(movement.x), signf(movement.y))
	while src != dst:
		var tx := INF
		var ty := INF
		if src.x != dst.x:
			tx = (offset.x + (src.x + int(direction.x > 0)) * cell - _stroke_point.x) / movement.x
		if src.y != dst.y:
			ty = (offset.y + (src.y + int(direction.y > 0)) * cell - _stroke_point.y) / movement.y
		if absf(tx - ty) < 0.00005:
			_ambiguous = true
			_stroke_result = {"ok":false,"reason":"请沿相邻格，不斜穿格角","cell":src + direction}
			preview.clear()
			_refresh()
			break
		if tx < ty:
			src.x += direction.x
		else:
			src.y += direction.y
		_add_cell(src)
	_stroke_point = point


func _add_cell(position: Vector2i) -> void:
	if _stroke.size() > 1 and position == _stroke[-2]:
		_stroke.pop_back()
	elif position != _stroke.back():
		_stroke.append(position)
	_update_preview()


func _update_preview() -> void:
	_stroke_result = attempt.preview_stroke(_stroke, erasing)
	preview = _stroke_result.get("tracks", {}).duplicate()
	if not _stroke_result.ok:
		preview.clear()
	_refresh()


func _release_stroke(point: Vector2) -> void:
	if not layout.grid.has_point(point):
		cancel_gesture()
		return
	_trace_to(point)
	var original: Dictionary = _stroke_result
	if not erasing and _stroke.size() == 1 and original.get("ok", false):
		var current := _stroke[0]
		if abs(current.x - _point_anchor.x) + abs(current.y - _point_anchor.y) == 1 and _point_anchor.x >= 0:
			_stroke.push_front(_point_anchor)
			original = attempt.preview_stroke(_stroke)
		else:
			_point_anchor = current
			_feedback = "再点相邻一格，或沿格子连划"
			cancel_gesture(false)
			return
	if original.get("ok", false):
		var before := attempt.tracks.duplicate()
		var result := attempt.apply_stroke(_stroke, erasing)
		if result.get("changed", false):
			track_before = before
			_on_edit()
			_play_sound("convoy_erase" if erasing else "convoy_lay_rail")
			_point_anchor = _stroke.back() if not erasing else Vector2i(-1,-1)
		elif not result.ok:
			_reject(result)
	else:
		_reject(original)
	cancel_gesture(false)


func _reject(result: Dictionary) -> void:
	_feedback = result.get("reason", "此处不能改轨")
	var point: Variant = result.get("cell")
	_instant_error = [point] if point != null and (point is Vector2i or (point is Array and point.size() == 2)) else []
	reject_flash = 1.0
	_play_sound("convoy_reject")
	_refresh()


func cancel_gesture(reset_anchor := true) -> void:
	_pointer = NO_POINTER
	_ambiguous = false
	_stroke.clear()
	_stroke_result = {}
	preview.clear()
	if reset_anchor:
		_point_anchor = Vector2i(-1, -1)
	if is_instance_valid(_canvas):
		_redraw()


func _set_erase(value: bool) -> void:
	cancel_gesture()
	erasing = value
	_feedback = "点按或连划拆除玩家轨道" if value else ""
	_refresh()


func _undo() -> void:
	var old := attempt.tracks.duplicate()
	if attempt.undo():
		if attempt.completed:
			begin(attempt)
			progress_changed.emit()
			return
		cancel_gesture()
		phase = "edit"
		track_before = old
		_on_edit()
		_play_sound("convoy_lay_rail")
		_refresh()


func _on_edit() -> void:
	if _trial.get("status") == "failure":
		_previous = _trial.duplicate(true)
		_previous_tracks = attempt.trial_tracks.duplicate(true)
	_trial = {}
	_show_previous = false
	_feedback = ""
	_instant_error.clear()
	track_feedback = 0.0 if reduced else 1.0
	_update_invitation()
	progress_changed.emit()


func _update_invitation() -> void:
	inviting = not attempt.completed and Model.all_connected(attempt.level, attempt.tracks)


func preview_tracks() -> Dictionary:
	return {} if erasing else preview


func erase_preview() -> Array:
	return _stroke if erasing and _stroke_result.get("ok", false) else []


func view_tracks() -> Dictionary:
	return _previous_tracks if _show_previous else attempt.tracks


func arrivals() -> Array:
	var frames: Array = _trial.get("frames", [])
	if trial_tick >= 0 and trial_tick < frames.size() and phase != "edit":
		return frames[trial_tick].arrivals
	return []


func _frame_boats() -> Array:
	var frames: Array = _trial.get("frames", [])
	if phase in ["run", "failure", "result"] and trial_tick < frames.size():
		return frames[trial_tick].boats
	return attempt.level.ships


func _rail_for(cell: Vector2i) -> int:
	var index := "%d,%d" % [cell.x, cell.y]
	if attempt.level.junctions.has(index):
		return 0
	return int(attempt.level.fixed.get(index, attempt.tracks.get(index, 0)))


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
					at.y -= sin(PI * interp) * 0.9
					happy = next.arrived and interp > 0.78
					break
		boats.append({"id":boat.id, "at":at, "happy":happy, "alpha":1.0})
	return boats


func trial() -> void:
	cancel_gesture()
	hint_layer = 0
	hint_cells.clear()
	_feedback = ""
	_instant_error.clear()
	_show_previous = false
	_previous.clear()
	_previous_tracks.clear()
	_trial = attempt.trial()
	phase = "run"
	trial_tick = 0
	_review = 0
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
	var frames: Array = _trial.get("frames", [])
	if trial_tick + 1 >= frames.size():
		if _trial.get("status") == "failure":
			phase = "failure"
			_review = 0
			_play_sound("convoy_trial_fail")
		_refresh()
		return
	var before := arrivals().size()
	trial_tick += 1
	var after := arrivals().size()
	if trial_tick + 1 == frames.size() and _trial.get("status") == "success":
		if attempt.finish_trial():
			phase = "result"
			var tier := "C" if not attempt.first_clear else ("B" if attempt.level.ceremony_tier == "grand" else "A")
			progress_changed.emit()
			# The dispatch downbeat takes ownership of SFX from trial playback.
			_stop_audio()
			motion.start(tier, arrivals(), reduced)
	elif after > before:
		arrive_glow = 0.0 if reduced else 1.0
		_play_sound("convoy_arrive_one")
	else:
		_play_sound("convoy_tick_step")
	_refresh()


func _back_to_edit() -> void:
	phase = "edit"
	_clock = 0.0
	trial_tick = 0
	_paused = false
	_review = 0
	_show_previous = false
	_refresh()


func _review_data() -> Dictionary:
	if _show_previous:
		return _previous.get("error", {})
	if phase == "failure" or (phase == "edit" and _trial.get("status") == "failure"):
		return _trial.get("error", {})
	return {}


func diagnosis_marks() -> Array:
	if _pointer != NO_POINTER and not _stroke_result.get("ok", true):
		var cell: Variant = _stroke_result.get("cell")
		if cell is Vector2i or (cell is Array and cell.size() == 2):
			return [cell]
	if phase == "edit" and reject_flash > 0.0:
		return _instant_error
	return _review_data().get("cells", [])


func diagnosis_attempts() -> Array:
	return _review_data().get("attempts", []) if phase == "failure" or _show_previous else []


func diagnosis_paths() -> Array:
	var approaches: Dictionary = _review_data().get("approaches", {})
	return approaches.values() if _review == 2 else []


func review_actions() -> Array:
	if phase == "run":
		return ["继续" if _paused else "暂停", "单步", "返回编辑"]
	if phase == "failure":
		return ["定位问题", "查来路"] if attempt.history.is_empty() else ["定位问题", "查来路", "撤销一笔"]
	if hint_layer > 0:
		return ["收起提示", "看关系" if hint_layer == 1 else "确认具体一步"] if hint_layer < 3 else ["收起提示"]
	return []


func review_selected(index: int) -> bool:
	return (phase == "failure" and _review == index + 1) or (_show_previous and index == 1)


func _review_action(index: int) -> void:
	if phase == "run":
		match index:
			0:
				_paused = not _paused
				_clock = 0.0
			1:
				_paused = true
				_clock = 0.0
				_advance_one()
			2: _back_to_edit()
	elif phase == "failure":
		match index:
			0, 1: _review = index + 1
			2:
				if attempt.history.is_empty():
					_back_to_edit()
				else:
					_undo()
	elif hint_layer > 0:
		if index == 0:
			hint_layer = 0
			hint_cells.clear()
			_feedback = ""
		else:
			_show_hint(hint_layer + 1)
	_refresh()


func _open_hint() -> void:
	cancel_gesture()
	if _show_previous:
		_show_previous = false
		_review = 0
	else:
		_show_hint(1)


func _show_hint(layer: int) -> void:
	var info := attempt.hint(layer)
	hint_layer = int(info.get("layer", layer))
	hint_cells = info.get("cells", [])
	_feedback = info.get("text", "")
	_refresh()


func _open_previous() -> void:
	cancel_gesture()
	_show_previous = true
	_review = 2
	_refresh()


func _main_action() -> void:
	if phase == "run":
		_back_to_edit()
	elif phase == "failure":
		_back_to_edit()
	elif hint_layer > 0:
		_review_action(0)
	elif _show_previous:
		_show_previous = false
		_review = 0
		_refresh()
	else:
		trial()


func main_label() -> String:
	if phase == "run":
		return "返回编辑"
	if phase == "failure":
		return "返回编辑"
	if hint_layer > 0:
		return "收起提示"
	if _show_previous:
		return "返回当前轨道"
	return "试运行"


func guide_title() -> String:
	if phase == "run":
		return "试运行"
	if phase == "failure":
		return "行车诊断"
	if _show_previous:
		return "上次试运行"
	if hint_layer > 0:
		return ["", "观察提示", "关系提示", "具体一步"][hint_layer]
	return "行车说明"


func _diag_text() -> String:
	var error := _review_data()
	if error.is_empty():
		return ""
	if _review == 2:
		var paths: Dictionary = error.get("approaches", {})
		var descriptions := PackedStringArray()
		for id in paths:
			descriptions.append("%s号第%d拍到" % ["abc".find(id) + 1, paths[id].size() - 1])
		if not descriptions.is_empty():
			return "来路 · " + "，".join(descriptions)
		return "沿虚线查看涉事小车的尝试"
	if _review == 1 and not error.get("cells", []).is_empty():
		var focus := cell_of(error.cells[0])
		if focus.x >= 0 and focus.y >= 0 and focus.x < int(attempt.level.w) and focus.y < int(attempt.level.h):
			return "第%d拍 · 第%d列第%d行" % [int(error.get("tick", 0)), focus.x + 1, focus.y + 1]
	if error.get("kind") == "reverse":
		return "汇口只能顺箭头进出"
	return "第%d拍 · %s" % [int(error.get("tick", 0)), error.get("message", "路线受阻")]


func status_line() -> String:
	if phase == "run":
		return ("暂停" if _paused else "同步行驶") + " · 第%d拍" % trial_tick
	if phase == "failure" or _show_previous:
		return _diag_text()
	if not _feedback.is_empty():
		return _feedback
	if attempt.recovered and not attempt.started:
		return "已回到本关初始盘面"
	if int(attempt.level.id) == 1 and not attempt.started:
		return "沿格子划一笔，绕过货箱接通出口"
	if int(attempt.level.id) == 2:
		return "两艇同时走，每拍一格"
	return "沿格子划一笔，接通轨道"


func teaching_line() -> String:
	if int(attempt.level.id) == 2:
		return "参照暖色箭头，从入口驶入汇口"
	return "按目标签顺序归队，再按「试运行」"


func _skip() -> void:
	_stop_audio()
	motion.skip()


func restart() -> void:
	if attempt.restart():
		begin(attempt)
		progress_changed.emit()


func request_back() -> void:
	if phase == "result":
		request_return()
	elif _active and not _returned:
		_returned = true
		cancel_gesture()
		_stop_audio()
		back_requested.emit({})


func request_return() -> void:
	if not _active or _returned or not motion.return_enabled:
		return
	_returned = true
	_stop_audio()
	back_requested.emit(attempt.completion_receipt())
