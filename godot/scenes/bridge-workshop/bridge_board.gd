extends Control

signal back_requested(receipt: Dictionary)
signal menu_requested
signal rules_requested
signal progress_changed

const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Layout := preload("res://scenes/bridge-workshop/bridge_layout.gd")
const BridgeProjection := preload("res://scenes/bridge-workshop/bridge_projection.gd")
const Paint := preload("res://scenes/bridge-workshop/bridge_paint.gd")
const Target := preload("res://shared/touch_target.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const NO_POINTER := -2

class Drawing extends Control:
	var painter: Callable
	func _draw() -> void:
		painter.call(self)

var attempt: Attempt
var motion: Node
var layout: Dictionary = {}
var selected := ""
var view_layer := 0.0
var drop_layer := 0
var yaw := PI / 4.0
var pitch := 0.505
var page := 0
var tray_shift := 0.0
var hint := 0
var feedback := ""
var teaching := false
var candidate: Dictionary = {}
var held_id := ""
var held_pose := Vector3i.ZERO
var held_turn := -1
var ambient := 0.0
var reject: Dictionary = {}
var reject_alpha := 0.0
var rebound_progress := 1.0
var rotate_alpha := 0.0
var lift_scale := 1.0
var settle_id := ""
var settle_height := 0.0
var spin_id := ""
var spin_cells: Array[Vector3i] = []
var spin_axis := Vector3.UP
var spin_angle := 0.0
var spin_t := 1.0
var held_axis := Vector3.UP
var held_angle := 0.0
var _active := true
var _reduced := false
var _sound := true
var _pointer := NO_POINTER
var _second := NO_POINTER
var _gesture := ""
var _pressed := Vector2.ZERO
var _latest := Vector2.ZERO
var _pinch_start := Vector2.ZERO
var _pinch_anchor := Vector2.ZERO
var _grab: Dictionary = {}
var _where := ""
var _returned := false
var _was_trial := false
var _observer_moved := false
var _slider := 0.0
var _targets: Dictionary = {}
var _tweens: Dictionary = {}
var _tray_letter_alpha: Dictionary = {}
var _canvas: Control
var _background: Drawing
var _board: Drawing
var _hud: Drawing
var _safe := Rect2()
var _capsule := Rect2()
var art := Paint.new()


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas = Control.new()
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.z_index = -48
	add_child(_canvas)
	_background = _drawing(art.background.bind(self), 0)
	var ceremony := load("res://scenes/bridge-workshop/bridge_ceremony.gd") as Script
	motion = ceremony.new()
	add_child(motion)
	motion.setup_layers(_canvas)
	_board = _drawing(art.board.bind(self), 20)
	_hud = _drawing(art.hud.bind(self), 40)
	_target("Back", "返回", request_back)
	_target("Settings", "设置", func(): menu_requested.emit())
	_target("Undo", "撤销", undo)
	_target("Hint", "提示", show_hint)
	_target("Trial", "试跑", trial)
	_target("Lower", "落在下层", change_layer.bind(0))
	_target("Upper", "落在上层", change_layer.bind(1))
	_target("Rotate", "顺转九十度", rotate_selected.bind(Vector3i(0,0,1)))
	_target("Straighten", "转正", straighten)
	_target("HintMore", "下一层提示", next_hint)
	_target("Skip", "跳过", func(): motion.skip())
	_target("Return", "返回航线", request_return)
	_target("Rules", "玩法说明", func(): rules_requested.emit())
	resized.connect(func(): fit(_safe))


func _drawing(painter: Callable, layer: int) -> Drawing:
	var node := Drawing.new()
	node.painter = painter
	node.z_index = layer
	node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.add_child(node)
	return node


func _target(key: String, label: String, action: Callable) -> void:
	var button := Target.new(label)
	button.name = key
	button.z_index = 41
	button.pressed.connect(action)
	button.button_down.connect(_refresh)
	button.button_up.connect(_refresh)
	_canvas.add_child(button)
	_targets[key] = button


func target(key: String) -> Button:
	return _targets[key]


func begin(session: Attempt) -> void:
	cancel_gesture()
	for tween: Tween in _tweens.values():
		tween.kill()
	_tweens.clear()
	_tray_letter_alpha.clear()
	spin_id = ""
	settle_id = ""
	attempt = session
	selected = ""
	rotate_alpha = 0.0
	feedback = ""
	hint = 0
	page = 0
	tray_shift = 0.0
	view_layer = 0.0
	drop_layer = 0
	yaw = PI / 4.0
	pitch = 0.505
	reject_alpha = 0.0
	_returned = false
	_was_trial = false
	_observer_moved = false
	teaching = str(attempt.level.id) == "bridge:01" and not attempt.started
	motion.stop()
	if attempt.completed:
		_restore_result()
	show()
	_refresh()


func fit(safe: Rect2) -> void:
	_safe = safe
	if not is_node_ready() or not safe.has_area():
		return
	cancel_gesture()
	var profile := Layout.SMALL if size.y / maxf(1.0, safe.size.x) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / profile.x, size.y / profile.y)
	var bottom := ceilf(maxf(0.0, size.y - safe.end.y) / factor)
	layout = Layout.build(profile, bottom)
	_canvas.position = safe.position + Vector2((safe.size.x - profile.x * factor) * 0.5, 0)
	_canvas.scale = Vector2.ONE * factor
	_canvas.size = profile
	var nav: Vector2 = layout.nav
	if _capsule.has_area():
		nav.y = clampf(logical(_capsule.get_center()).y, 22.0, layout.goal.position.y - 22)
	Nav.place(_targets.Back, _targets.Settings, nav.x - 38.0, nav.y, 1.0, 48.0 if layout.compact else 50.0)
	for pair: Array in [["Undo",layout.tools[0]],["Hint",layout.tools[1]],["Trial",layout.tools[2]],
		["Lower",layout.down],["Upper",layout.up],["Skip",layout.skip],["Return",layout.return]]:
		_targets[pair[0]].place(pair[1])
	_targets.Rules.place(Rect2(layout.goal.position + Vector2(6, 1), Vector2(44, 44)))
	_refresh()


func set_native_capsule(bounds: Rect2) -> void:
	_capsule = bounds
	fit(_safe)


func logical(point: Vector2) -> Vector2:
	return (point - _canvas.position) / _canvas.scale


func canvas_point(point: Vector2) -> Vector2:
	return _canvas.position + point * _canvas.scale


func set_active(value: bool) -> void:
	_active = value
	if not value:
		cancel_gesture()
	motion.set_suspended(not value)
	_refresh()


func set_reduced_motion(value: bool) -> void:
	_reduced = value
	motion.set_reduced_motion(value)
	_refresh()


func set_sound_enabled(value: bool) -> void:
	_sound = value
	motion.set_sound_enabled(value)


func editable() -> bool:
	return _active and attempt != null and not _returned and not attempt.completed and not motion.playing


func observing() -> bool:
	return _active and attempt != null and motion.controls_restored


func observation() -> float:
	return motion.observation if _was_trial and not _observer_moved else view_layer


func orbiting_with_motion() -> bool:
	return _gesture == "orbit" and not _reduced


func slider_position(value: float) -> float:
	if _gesture == "observe" or _tweens.has("view") and _tweens.view.is_running():
		return _slider
	return 1.0 - value if value < 0.0 else value


func camera() -> BridgeProjection:
	var compact: bool = layout.compact
	var playing: bool = motion.playing
	var zoom: float = motion.zoom if playing else 1.0
	var heading := yaw
	var elevation := pitch
	if playing and not motion.failed:
		var time: float = motion.time
		var cross := 0.62 if motion.tier == "C" else 2.05
		var finish := 0.92 if motion.tier == "C" else (2.90 if motion.tier == "B" else 2.45)
		var n := smoothstep(cross - 0.52,cross - 0.17,time) * (1.0 - smoothstep(cross + 0.20,finish,time))
		heading = lerp_angle(yaw, deg_to_rad(40.0), n) - motion.angle
		elevation = lerpf(pitch, 0.18, n) + motion.tilt * 0.75
	elif playing and motion.failed:
		# The second inspection looks towards the north inlet. Showing the
		# near edge of the waterway makes its z=0 contact visually explicit.
		var look: float = smoothstep(0.76,1.13,motion.time) * (1.0-smoothstep(1.47,1.70,motion.time))
		heading = lerp_angle(yaw,deg_to_rad(129.0),look)
		elevation = lerpf(pitch,0.45,look)
	elevation = clampf(elevation, 0.18, 1.0)
	var scale_xy := Vector2(39,38) if compact else Vector2(62,62)
	var rise := 25.5 if compact else 42.0
	var field: Rect2 = layout.field
	var extent := 3.0 * (absf(cos(heading)) + absf(sin(heading)))
	var projected := Vector2(scale_xy.x * extent, scale_xy.y * elevation * extent + rise * 2.0)
	var fit := minf(1.0, minf(field.size.x / projected.x, field.size.y / projected.y))
	if playing and not motion.failed:
		fit = minf(zoom, fit * zoom)
	return BridgeProjection.new(field.get_center() + (motion.shake if playing else Vector2.ZERO),
		heading, elevation, scale_xy * fit, rise * fit, Vector3(1.5,1.5,1.0))


func pending() -> Array:
	var ids: Array = []
	for id: String in attempt.level.pieces:
		if id not in attempt.poses:
			ids.append(id)
	return ids


func page_count() -> int:
	return maxi(1, ceili(pending().size() / 3.0))


func tray_ids(on_page: int) -> Array:
	return pending().slice(on_page * 3, on_page * 3 + 3) if on_page >= 0 and on_page < page_count() else []


func tray_slot(index: int, count: int) -> Rect2:
	var slot: Rect2 = layout.slots[index]
	var gap: float = layout.slots[1].position.x - layout.slots[0].position.x
	slot.position.x += gap * (3 - count) * 0.5
	return slot


func rotate_rect() -> Rect2:
	var ids := tray_ids(page)
	var index := ids.find(selected)
	if index < 0:
		return Rect2()
	var x := tray_slot(index, ids.size()).get_center().x
	return Rect2(x - 22.0, float(layout.rotate_y) - 22.0, 44, 44)


func straighten_rect() -> Rect2:
	var rotate := rotate_rect()
	return Rect2(rotate.end.x + 8, rotate.position.y, 48, 44) if rotate.has_area() else Rect2()


func is_turned() -> bool:
	return int(attempt.turns.get(selected, 0)) != int(attempt.level.initial.turns.get(selected, 0))


func _process(delta: float) -> void:
	if not visible or attempt == null:
		return
	if _active and not _reduced and not motion.playing and held_id.is_empty() and not attempt.completed:
		ambient += delta
	if _was_trial and motion.failed and not motion.playing:
		view_layer = motion.observation
		_was_trial = false
	_refresh()


func _refresh() -> void:
	if not is_node_ready() or layout.is_empty() or attempt == null:
		return
	var edit := editable() and _pointer == NO_POINTER
	var rest := observing()
	for key in _targets:
		var enabled := false
		match key:
			"Back", "Settings": enabled = rest
			"Undo": enabled = edit and not attempt.history.is_empty()
			"Trial", "Hint": enabled = edit
			"Lower", "Upper": enabled = edit or (editable() and not held_id.is_empty())
			"Rotate": enabled = edit and not selected.is_empty() and not is_zero_approx(rotate_alpha) and rotate_rect().has_area()
			"Straighten": enabled = edit and not selected.is_empty() and is_turned() and straighten_rect().has_area()
			"HintMore": enabled = edit and hint > 0
			"Skip": enabled = _active and motion.skip_enabled
			"Return": enabled = rest and attempt.completed and motion.receipt_enabled
			"Rules": enabled = edit and teaching
		_targets[key].visible = enabled or key in ["Back","Settings"]
		_targets[key].disabled = not enabled
	if hint > 0:
		_targets.HintMore.place(art.hint_layout(self).action)
	if rotate_rect().has_area():
		_targets.Rotate.place(rotate_rect())
		_targets.Straighten.place(straighten_rect())
	motion.set_ambient_blocked(not _active or not held_id.is_empty())
	motion.layout_fx(Rect2(Vector2.ZERO, layout.view), camera().project(Vector3(1.5,1.5,1.15)), layout.safe_bottom)
	_background.queue_redraw()
	_board.queue_redraw()
	_hud.queue_redraw()


func _input(event: InputEvent) -> void:
	if not visible or not observing() or layout.is_empty():
		return
	if event is InputEventScreenTouch:
		if not event.pressed and _second == event.index:
			_second = NO_POINTER
			_ease("flip", held_angle, 0.0, 0.12, func(v: float): held_angle = v)
			get_viewport().set_input_as_handled()
			return
		if event.pressed and _pointer != NO_POINTER and event.index != _pointer:
			var point := logical(event.position)
			if not held_id.is_empty() and (layout.down.has_point(point) or layout.up.has_point(point)):
				change_layer(0 if layout.down.has_point(point) else 1)
			elif not held_id.is_empty() and _second == NO_POINTER:
				_second = event.index
				_stop_tween("flip")
				held_angle = 0.0
				_pinch_start = point - _latest
				_pinch_anchor = point
			else:
				cancel_gesture()
			get_viewport().set_input_as_handled()
		elif event.pressed:
			_pointer_down(logical(event.position), event.index)
		elif event.canceled:
			cancel_gesture()
		elif event.index == _pointer:
			_pointer_up(logical(event.position))
	elif event is InputEventScreenDrag and event.index == _second:
		_two_finger(logical(event.position))
	elif event is InputEventScreenDrag and event.index == _pointer:
		_pointer_move(logical(event.position))
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_pointer_down(logical(event.position), -1)
		elif _pointer == -1:
			_pointer_up(logical(event.position))
	elif event is InputEventMouseMotion and _pointer == -1:
		_pointer_move(logical(event.position))


func _pointer_down(point: Vector2, index: int) -> void:
	if _pointer != NO_POINTER:
		return
	for button: Button in _targets.values():
		if button.visible and not button.disabled and button.get_rect().has_point(point):
			return
	if layout.track.grow_individual(7,0,7,0).has_point(point):
		_gesture = "observe"
		_observer_moved = true
		_slide(point)
	elif editable() and layout.tray.has_point(point):
		_gesture = "tray"
		_where = "tray"
		_grab = BridgeProjection.hit(art.tray_faces(self, page), point)
		if _grab.is_empty():
			for slot_index in tray_ids(page).size():
				if tray_slot(slot_index, tray_ids(page).size()).has_point(point):
					_grab = {"id":tray_ids(page)[slot_index], "normal":Vector3i(0,0,1), "grab":Vector3(0.5,0.5,0.5)}
					break
	elif layout.well.has_point(point):
		_gesture = "orbit"
		if editable():
			_grab = BridgeProjection.hit(art.board_faces(self, camera()), point)
			if not _grab.is_empty():
				_gesture = "piece"
				_where = "board"
	else:
		return
	_pressed = point
	_latest = point
	_pointer = index
	get_viewport().set_input_as_handled()
	_refresh()


func _pointer_move(point: Vector2) -> void:
	var step := point - _latest
	var delta := point - _pressed
	_latest = point
	if _gesture == "observe":
		_slide(point)
	elif _gesture == "orbit" and delta.length() >= 2.0:
		yaw = fposmod(yaw + deg_to_rad(step.x * 0.5), TAU)
		pitch = clampf(pitch + step.y * 0.005, 0.18, 1.0)
	elif _gesture in ["tray","page"] and not _grab.is_empty() and -delta.y >= 9 and -delta.y >= delta.length() * 0.38:
		_lift()
	elif _gesture in ["tray","page"] and page_count() > 1 and absf(delta.x) > maxf(7, absf(delta.y)):
		_gesture = "page"
		var limited := (delta.x > 0 and page == 0) or (delta.x < 0 and page == page_count() - 1)
		tray_shift = clampf(delta.x * (0.35 if limited else 1.0), -layout.tray.size.x, layout.tray.size.x)
	elif _gesture == "piece" and delta.length() >= 7:
		_lift()
	if _gesture == "hold":
		_update_candidate()
	get_viewport().set_input_as_handled()
	_refresh()


func _pointer_up(point: Vector2) -> void:
	_latest = point
	var delta := point - _pressed
	var gesture := _gesture
	_pointer = NO_POINTER
	_second = NO_POINTER
	_gesture = ""
	if gesture == "observe":
		var stop := roundf(_slider)
		motion.sfx("bridge_layer")
		_ease("view", _slider, stop, 0.14, _apply_slider)
	elif gesture == "page":
		var previous := page
		if absf(delta.x) >= 28.0 and absf(delta.x) > absf(delta.y):
			page = clampi(page - signi(int(delta.x)), 0, page_count() - 1)
		var from: float = tray_shift + (page - previous) * layout.tray.size.x
		_ease("page", from, 0.0, 0.18, func(v: float): tray_shift = v)
		_select("")
	elif gesture == "hold":
		_release_piece(point)
	elif gesture in ["tray","piece"] and delta.length() < 8 and not _grab.is_empty():
		var id: String = _grab.id
		if gesture == "piece" or id == selected:
			rotate_id(id, _grab.normal)
		_select(id if gesture == "tray" else "")
	_grab = {}
	get_viewport().set_input_as_handled()
	_refresh()


func _slide(point: Vector2) -> void:
	_stop_tween("view")
	var track: Rect2 = layout.track
	var t := clampf((point.x - track.position.x) / track.size.x * 2.0, 0, 2)
	_apply_slider(t)


func _apply_slider(value: float) -> void:
	_slider = value
	view_layer = value if value <= 1.0 else 1.0 - (value - 1.0) * 2.0


func _select(id: String) -> void:
	if id == selected:
		return
	var previous := selected
	selected = id
	_ease("rotate", 0.0, float(not id.is_empty()), 0.13, func(v: float): rotate_alpha = v)
	if not previous.is_empty():
		_fade_tray_letter(previous,1.0)
	if not id.is_empty():
		_fade_tray_letter(id,0.0)


func _fade_tray_letter(id: String, opacity: float) -> void:
	_ease("tray-letter-"+id,_tray_letter_alpha.get(id,1.0),opacity,0.10,
		func(v: float): _tray_letter_alpha[id] = v)


func tray_letter_alpha(id: String) -> float:
	return _tray_letter_alpha.get(id,1.0) if layout.compact else 1.0


func _lift() -> void:
	held_id = _grab.id
	held_turn = int(attempt.turns[held_id])
	spin_id = ""
	held_angle = 0.0
	_ease("lift",0.47 if _where == "tray" else 1.0,1.0,0.12,func(v: float): lift_scale = v)
	_gesture = "hold"
	_select("")
	teach_done()
	reject_alpha = 0.0
	if _where == "board":
		var pose: Vector3i = attempt.poses[held_id]
		drop_layer = pose.z
		_grab.grab = Vector3(_grab.grab) - Vector3(pose)
	motion.sfx("bridge_pickup")


func _update_candidate() -> void:
	var grab: Vector3 = _grab.grab
	var point := camera().unproject(_latest, drop_layer + grab.z) - grab
	var nearest := Vector3i(roundi(point.x), roundi(point.y), drop_layer)
	if not candidate.is_empty() and nearest != held_pose and held_pose.z == drop_layer:
		if Vector2(point.x - held_pose.x, point.y - held_pose.y).length() <= 0.75:
			nearest = held_pose
	held_pose = nearest
	candidate = attempt.candidate(held_id, held_pose, held_turn)


func _release_piece(point: Vector2) -> void:
	_update_candidate()
	var id := held_id
	var valid := false
	var on_tray: bool = layout.tray.has_point(point)
	if on_tray and _where == "board":
		valid = attempt.return_piece(id)
	elif layout.well.has_point(point) and candidate.ok:
		valid = attempt.place(id, held_pose, held_turn)
	elif not on_tray:
		_refuse(candidate, id)
	if valid:
		motion.sfx("bridge_place")
		if not on_tray:
			settle_id = id
			_ease("settle",6.0,0.0,0.13,func(v: float): settle_height = v)
		_changed()
	held_id = ""
	held_turn = -1
	candidate = {}


func _two_finger(point: Vector2) -> void:
	var now := point - _latest
	var turn := wrapf(now.angle() - _pinch_start.angle(), -PI, PI)
	var travel := point - _pinch_anchor
	var axis := "Z"
	var direction := signi(int(rad_to_deg(turn)))
	var radial := absf(now.length() - _pinch_start.length())
	if absf(turn) < PI / 2.0 and radial > 16.0 and travel.length() > 22.0:
		axis = "Y" if absf(travel.x) > absf(travel.y) else "X"
		var move := travel.x if axis == "Y" else travel.y
		turn = clampf(move / 55.0,-1,1) * PI / 2.0
		direction = signi(int(move))
	held_axis = Vector3.RIGHT if axis == "X" else (Vector3.UP if axis == "Y" else Vector3.BACK)
	held_angle = turn
	if absf(turn) < PI / 2.0:
		return
	held_turn = attempt.rotated_turn(held_id, axis, direction, held_turn)
	held_angle = 0.0
	_grab.grab = Vector3(0.5, 0.5, 0.5)
	_pinch_start = now
	_pinch_anchor = point
	motion.sfx("bridge_rotate")
	_update_candidate()


func change_layer(layer: int) -> void:
	if not editable() or layer == drop_layer:
		return
	drop_layer = layer
	motion.sfx("bridge_layer")
	if not held_id.is_empty():
		_update_candidate()
	_refresh()


func rotate_selected(normal: Vector3i) -> void:
	if editable() and not selected.is_empty():
		rotate_id(selected, normal)


func rotate_id(id: String, normal: Vector3i) -> void:
	var axis := "Z" if normal.z else ("X" if normal.x else "Y")
	var direction := normal.x + normal.y + normal.z
	if attempt.rotated_turn(id,axis,direction) == int(attempt.turns.get(id,-2)):
		motion.sfx("bridge_rotate")
		return
	var previous := attempt.rotated_cells(id)
	if attempt.rotate(id, axis, direction):
		_spin(id,previous,Vector3(normal),PI/2,0.17)
		motion.sfx("bridge_rotate")
		_changed()
	else:
		_refuse({}, id)


func straighten() -> void:
	if not editable() or selected.is_empty():
		return
	var previous := attempt.rotated_cells(selected)
	var from := int(attempt.turns[selected])
	var to := int(attempt.level.initial.turns[selected])
	var rotation := _straighten_rotation(selected,from,to)
	if attempt.straighten(selected):
		if rotation.get_angle() > 0.001:
			_spin(selected,previous,rotation.get_axis(),rotation.get_angle(),0.18)
		motion.sfx("bridge_rotate")
		_changed()


func _straighten_rotation(id: String, from: int, to: int) -> Quaternion:
	var variants := {from:Basis.IDENTITY}
	var queue: Array[int] = [from]
	while not queue.is_empty():
		var current: int = queue.pop_front()
		if current == to:
			return variants[current].get_rotation_quaternion()
		for axis in ["X","Y","Z"]:
			var unit := Vector3.RIGHT if axis == "X" else (Vector3.UP if axis == "Y" else Vector3.BACK)
			for turn in [-1,1]:
				var next := attempt.rotated_turn(id,axis,turn,current)
				if not variants.has(next):
					variants[next] = Basis(unit,turn*PI/2)*variants[current]
					queue.append(next)
	return Quaternion.IDENTITY


func _spin(id: String, cells: Array[Vector3i], axis: Vector3, angle: float, duration: float) -> void:
	spin_id = id
	spin_cells = cells
	spin_axis = axis.normalized()
	spin_angle = angle
	_ease("spin",0.0,1.0,duration,func(v: float): spin_t = v)


func spin_rotation() -> Basis:
	return Basis(spin_axis, spin_angle * spin_t)


func drag_offset(camera_at: BridgeProjection) -> Vector2:
	var grab: Vector3 = _grab.get("grab",Vector3(0.5,0.5,0.5))
	var snapped := camera_at.project(Vector3(held_pose) + grab)
	var offset := _latest - snapped
	if not layout.well.has_point(_latest):
		return offset
	return offset * smoothstep(1.0,12.0,offset.length())


func undo() -> void:
	if editable() and attempt.undo():
		_select("")
		if attempt.completed:
			_restore_result()
		_changed()


func _restore_result() -> void:
	motion.start("C", {"passed":true}, view_layer)
	motion.sample(1.55)
	_was_trial = true


func restart() -> void:
	if attempt != null and attempt.restart():
		motion.stop()
		_was_trial = false
		_returned = false
		page = 0
		_select("")
		_changed()
		feedback = "已重玩 · 撤销可还原"


func _changed() -> void:
	page = mini(page, page_count() - 1)
	hint = 0
	feedback = ""
	teach_done()
	progress_changed.emit()
	_refresh()


func teach_done() -> void:
	teaching = false


func show_hint() -> void:
	if editable():
		hint = 0 if hint else 1
		if hint > 0:
			attempt.mark_assisted()
		teach_done()
		_refresh()


func next_hint() -> void:
	if editable():
		hint = (hint + 1) % 4
		_refresh()


func _refuse(check: Dictionary, id: String) -> void:
	reject = check.duplicate(true)
	reject.id = id
	reject.pose = held_pose
	reject.turn = held_turn
	reject.from = _latest
	reject.to = _pressed
	reject_alpha = 1.0
	feedback = "与 %s 重叠 · 换层或转向" % check.with if check.get("reason") == "overlap" else "这里放不下 · 换层或转向"
	motion.sfx("bridge_reject")
	_ease("rebound",0.0,1.0,0.22,func(v: float): rebound_progress = v)
	_ease("reject", 1, 0, 0.36, func(v: float): reject_alpha = v)


func trial() -> void:
	if not editable() or _pointer != NO_POINTER:
		return
	_select("")
	hint = 0
	teach_done()
	var result := attempt.trial()
	if result.is_empty():
		return
	var passed: bool = result.ok
	var tier := "B" if str(attempt.level.id) == "bridge:04" else "A"
	if passed and not result.firstClear:
		tier = "C"
	var run := {"passed":passed, "upper_clear":result.upper.ok, "lower_clear":result.lower.ok,
		"upper_stop":3.7, "lower_stop":3.7}
	if not result.upper.ok:
		run.upper_stop = _first_stop(result.blocked, 1)
	if not result.lower.ok:
		run.lower_stop = _first_stop(result.blocked, 0)
	var prior := observation()
	_observer_moved = false
	_was_trial = true
	motion.start(tier, run, prior)
	if passed:
		progress_changed.emit()
	else:
		feedback = "%s · %s · %s" % ["上层通" if result.upper.ok else "上层断",
			"下层通" if result.lower.ok else "下层堵", "构件齐" if result.count == attempt.level.pieces.size() else "构件未齐"]
	_refresh()


func _first_stop(cells: Array, layer: int) -> float:
	var blocked := 2.7
	for cell: Vector3i in cells:
		if cell.z == layer and (cell.y == 1 if layer else cell.x == 1):
			blocked = minf(blocked, (cell.x if layer else cell.y) - 0.36)
	return blocked


func request_back() -> void:
	if observing():
		_exit({})


func request_return() -> void:
	if attempt.completed and motion.receipt_enabled:
		_exit(attempt.completion_receipt())


func _exit(receipt: Dictionary) -> void:
	if _returned:
		return
	_returned = true
	cancel_gesture()
	motion.stop()
	back_requested.emit(receipt)


func cancel_gesture() -> void:
	_pointer = NO_POINTER
	_second = NO_POINTER
	_gesture = ""
	_grab = {}
	held_id = ""
	held_turn = -1
	candidate = {}
	held_angle = 0.0
	tray_shift = 0.0


func _stop_tween(key: String) -> void:
	if _tweens.has(key):
		_tweens[key].kill()
		_tweens.erase(key)


func _ease(key: String, from: float, to: float, duration: float, setter: Callable) -> void:
	_stop_tween(key)
	if _reduced:
		setter.call(to)
		return
	var tween := create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.tween_method(setter, from, to, duration)
	_tweens[key] = tween
