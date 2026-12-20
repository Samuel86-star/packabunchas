extends Control
## SignalBoard's geometry, static caches and drawing share the controller's
## Control and animation properties. WeChat can load this view separately.

const CompletionAction := preload("res://shared/completion_action.gd")
var _route_catalog: JSON
var _emblem: Texture2D
var _read_stars: Texture2D
const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const BoardCache := preload("res://scenes/star-letter-weaving/signal_board_cache.gd")
const LevelHandoff := preload("res://scenes/star-letter-weaving/signal_level_handoff.gd")
const Art := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const Onboarding := preload("res://scenes/star-letter-weaving/signal_onboarding.gd")
const Ceremony := preload("res://scenes/star-letter-weaving/signal_read_ceremony.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const GesturePaint := preload("res://shared/gesture_paint.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const EdgeGlint := preload("res://shared/edge_glint.gd")
const CACHE_CLEARANCE := 8.0
const PAGE_DOT_TILE := 10.0 # 6 px dot with a 2 px transparent border.
const INK_SWEEP_ANGLE := PI / 6.0
const INK_SWEEP_WIDTH := 32.0
const GAP := 8.0
const PEEK := 24.0
const AUTO_READ_WAIT := 0.35
const READ_READY_COPY := "七张已连成，点译读开信"
const DISPLAY_TITLES := {
	"S01": "第一封来信", "S02": "风里的来信", "S03": "两岸的灯",
	"S04": "一路灯火", "S05": "相似的邮戳", "S06": "一张白纸",
}
const READ_SKIP_FADE_START := 2.30
const READ_RETURN_FADE_START := 2.40
const READ_FINISH := 2.60
const LETTER_LINES := ["两枚相同的印记在纸边相遇。", "失散的讯号已接上，守望台亮起灯。"]

# The same board owns both sides; only the presentation is transient.
var _handoff: LevelHandoff
var _handoff_tag: Control
var _handoff_header: Control
var _handoff_tray_pending := false

var _continue_result := true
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
var _onboarding := Onboarding.new()
var _layer: Control
var _background: Control
var _base: Control
var _chrome_vp: SubViewport
var _chrome_view: Control
var _chrome_bake_rect := Rect2()
var _chrome_cache_key: Array = []
var _chrome_page := -1
var _header_vp: SubViewport
var _header_view: Control
var _header_layer: Control
var _header_bake_rect := Rect2()
var _header_cache_key: Array = []
var _footer_vp: SubViewport
var _footer_view: Control
var _footer_layer: Control
var _footer_bake_rect := Rect2()
var _footer_cache_key: Array = []
@onready var _cache := BoardCache.new(get_tree())
var _transparent_cache_material: CanvasItemMaterial
var _lights: Control
var _paper_window: Control
var _paper_static_vp: SubViewport
var _paper_static_layer: Control
var _paper_static_view: Control
var _paper_static_bake_rect := Rect2()
var _paper_static_cache_key: Array = []
var _paper_paint: Control
var _tray_window: Control
var _tray_static_vp: SubViewport
var _tray_static_layer: Control
var _tray_static_view: Control
var _tray_static_bake_rect := Rect2()
var _tray_static_cache_key: Array = []
var _tray_page_faces: Control
var _page_face_ids: Array = []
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
var _targets: Dictionary = {}
var _letter: Button
var _locate: Button
var _back: Button
var _menu: Button
var _compact := true
var _board_generation := 0
var _report: Dictionary = {}
var _imprint_vertices := PackedVector2Array()
var _imprint_colors := PackedColorArray()
var _imprint_indices := PackedInt32Array()
var _imprint_geometry_key: Array = []
var _paper_minimum_hit := Vector2(44, 44)
var _board_bounds := Rect2()
var _tray_content := Rect2()
var _title := Rect2()
var _tray_label := Rect2()
var _page_dots := Rect2()
var _help := Rect2()
var _active := false
var _reduced := false
var _gesture := &""
var _grab_id := ""
var _grab_ratio := Vector2(0.5, 0.5)
var _pressed_turn := false
var _drag_at := Vector2.ZERO
var _drop_rect := Rect2()
var _drop_show := false
var _drop_valid := false
var _edge_pan_active := false
var _anchored_drop := false
var _camera := Vector2.ZERO
var _raised_title := false
var _paper_top_inset: float:
	get: return 8.0 if _raised_title else 12.0
var _page_shift := 0.0
var _page_offsets: Array[float] = [0.0]
var _tray_card_rects: Dictionary[String, Rect2] = {}
var _tray_clip := Rect2()
var _page_tween: Tween
var _edges: Array = []
var _last_new_edges: Array = []
var _pulse_elapsed := 1.0
var _pickup_elapsed := 1.0
var _last_placed := ""
var _diagnostic: Dictionary = {}
var _hint_step: Dictionary = {}
@onready var _gesture_lamp_canvas := Node2D.new()
var _gesture_lamp := ""
var _gesture_copy := ""
var _gesture_conflicts: Array = []
var _gesture_suspects: Array[String] = []
var _turn_view_offset := 0.0
var _return_flight: Dictionary = {}
var _sweep: Dictionary = {}
var _reading := &""
var _result: Dictionary = {}
var _auto_read_elapsed := -1.0
@export var lamp_phase := 0.0:
	set(value):
		if lamp_phase == value:
			return
		lamp_phase = value
		if is_instance_valid(_lights):
			_lights.queue_redraw()
@export var read_time := 0.0:
	set(value):
		var previous := read_time
		read_time = value
		_update_skip_target()
		if previous == value or not is_instance_valid(_front):
			return
		if _reading == &"failure":
			_front.queue_redraw()
		elif _reading == &"success":
			_queue_success_read(previous, value)
@export var tab_reveal := 1.0:
	set(value):
		tab_reveal = value
		if is_instance_valid(_front):
			_front.queue_redraw()


class LetterReturnGlint extends Control:
	var elapsed := 0.0
	var eligibility: Callable
	var edge := EdgeGlint.new(EdgeGlint.Profile.FEATHERED)
	var running := false

	func _init() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		hide()
		set_process(false)

	func _ready() -> void:
		set_process(running)

	func sync(enabled: bool, box: Rect2) -> void:
		var changed := get_rect() != box
		position = box.position
		size = box.size
		if changed:
			edge.rebuild(Rect2(Vector2.ZERO, size))
		if running == enabled:
			if enabled and changed:
				queue_redraw()
			return
		running = enabled
		elapsed = 0.0
		visible = enabled
		set_process(enabled)
		if enabled:
			queue_redraw()
		else:
			RenderingServer.canvas_item_clear(get_canvas_item())

	func _process(delta: float) -> void:
		if not eligibility.call():
			sync(false, get_rect())
			return
		elapsed += delta
		queue_redraw()

	func _draw() -> void:
		if running:
			edge.paint(self, elapsed)


func _painter(parent: Node, draw_content: Callable) -> Control:
	var canvas := Control.new()
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(canvas)
	canvas.draw.connect(draw_content)
	return canvas


func _transparent_cache_view(draw_content: Callable, parent: Node = null) -> Control:
	# Cache textures are premultiplied; any fade must use Color(a, a, a, a).
	var canvas := _painter(_layer if parent == null else parent, draw_content)
	canvas.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	canvas.material = _transparent_cache_material
	return canvas


func _make_cache_viewport() -> SubViewport:
	var viewport := SubViewport.new()
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.msaa_2d = Viewport.MSAA_DISABLED
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	viewport.size = Vector2i.ONE
	add_child(viewport)
	return viewport


func _cache_union(rects: Array) -> Rect2:
	var bounds := Rect2()
	for value: Variant in rects:
		if value is Rect2 and value.has_area():
			bounds = bounds.merge(value) if bounds.has_area() else value
	return bounds.grow(CACHE_CLEARANCE) if bounds.has_area() else Rect2()


func _cache_vp_size(rect: Rect2, physical_scale: Vector2) -> Vector2i:
	return Vector2i(maxi(1, ceili(rect.size.x * physical_scale.x)),
		maxi(1, ceili(rect.size.y * physical_scale.y)))


func _cache_button_states(keys: Array) -> Array:
	var states: Array = []
	for key: String in keys:
		var button := _targets[key] as Button
		states.append([button.visible, button.disabled, button.is_pressed(), button.get_rect(), button.accessibility_name])
	return states


func _paper_pulse_active() -> bool:
	return not _reduced and _pulse_elapsed <= 0.46 and not _last_new_edges.is_empty()


func _paper_card_dynamic(id: String) -> bool:
	return ((_gesture == &"drag" and id == _grab_id) or _return_flight.get("id") == id
		or (_sweep.get("id") == id and not bool(_sweep.get("tray", false))))


func _paper_dynamic_exclusion_ids() -> Array[String]:
	var ids: Array[String] = []
	if _gesture == &"drag" and attempt.state.poses.has(_grab_id):
		ids.append("drag:" + _grab_id)
	if not _return_flight.is_empty() and attempt.state.poses.has(str(_return_flight.get("id", ""))):
		ids.append("flight:" + str(_return_flight.get("id", "")))
	if not _sweep.is_empty() and not bool(_sweep.get("tray", false)):
		ids.append("sweep:" + str(_sweep.get("id", "")))
	if _paper_pulse_active():
		for edge: Dictionary in _last_new_edges:
			ids.append("pulse:" + _edge_key(edge))
	ids.sort()
	return ids


func _paper_dynamic_bypass() -> bool:
	return _gesture == &"pan" or _edge_pan_active


func _tray_dynamic_strip() -> bool:
	# If success interrupts a dynamic strip, keep its final draw dynamic until the
	# letter transition; restoring the static view here would bake during ceremony.
	return ((_gesture == &"page" and page_count > 1) or not is_zero_approx(_page_shift)
		or (_page_tween != null and _page_tween.is_running())
		or bool(_sweep.get("tray", false))
		or (_reading == &"success" and is_instance_valid(_tray_static_view) and not _tray_static_view.visible))


func _tray_card_dynamic(id: String) -> bool:
	return ((_gesture == &"drag" and id == _grab_id) or _return_flight.get("id") == id
		or (_sweep.get("id") == id and bool(_sweep.get("tray", false))))


func _tray_dynamic_exclusion_ids() -> Array[String]:
	var ids: Array[String] = []
	var candidates := _ordered_candidates()
	if _gesture == &"drag" and _grab_id in candidates:
		ids.append("drag:" + _grab_id)
	var flight_id := str(_return_flight.get("id", ""))
	if not flight_id.is_empty() and flight_id in candidates:
		ids.append("flight:" + flight_id)
	ids.sort()
	return ids


func _sync_static_caches() -> void:
	if attempt == null or not is_instance_valid(_chrome_vp) or _cache.released or not footer.has_area():
		return
	var physical_scale := CanvasText.physical_transform(_layer).get_scale().abs()
	physical_scale.x = maxf(1.0, physical_scale.x)
	physical_scale.y = maxf(1.0, physical_scale.y)
	var content_key: Array = [attempt, str(attempt.level.id), hash(attempt.state.poses), hash(attempt.state.turns), _board_generation]
	var reading := str(_reading)
	# No blank viewport passes during the ceremony. Invalidate the keys so
	# returning to the same board also repaints any interrupted bake.
	var read_blank := _reading in [&"success", &"letter"]
	_tray_window.visible = _reading != &"letter"

	var paper_cache_rect := Rect2(Vector2.ZERO, _paper_window.size)
	var paper_vp_size := _cache_vp_size(paper_cache_rect, physical_scale)
	_paper_static_view.size = _paper_window.size
	_paper_paint.size = _paper_window.size
	var paper_selection := selected if attempt.state.poses.has(selected) else ""
	var paper_dynamic := _paper_dynamic_bypass()
	_paper_static_view.visible = not read_blank and not paper_dynamic
	if read_blank:
		_paper_static_cache_key.clear()
	elif not paper_dynamic:
		var paper_key: Array = content_key + [_compact, reading, paper, _paper_window.get_rect(), _camera, _origin(),
			paper_selection, hash(_diagnostic), hash(_report),
			_hint_step.duplicate(true), _paper_dynamic_exclusion_ids(), paper_cache_rect, paper_vp_size]
		if _paper_static_cache_key != paper_key:
			_paper_static_cache_key = paper_key
			_paper_static_bake_rect = paper_cache_rect
			_cache.bake("paper_static", paper_cache_rect, paper_vp_size)

	var tray_cache_rect := Rect2(Vector2.ZERO, _tray_window.size)
	var tray_vp_size := _cache_vp_size(tray_cache_rect, physical_scale)
	_tray_static_view.size = _tray_window.size
	_tray_paint.size = _tray_window.size
	var dynamic_strip := _tray_dynamic_strip()
	_tray_static_view.visible = not dynamic_strip and _reading != &"letter"
	if _reading == &"letter":
		_tray_static_cache_key.clear()
	elif not dynamic_strip:
		var candidates := _ordered_candidates()
		var tray_selection := selected if selected in candidates else ""
		# The ceremony changes the chrome, but not the cards. Letter mode
		# explicitly hides and invalidates this layer above.
		var tray_key: Array = content_key + [_compact, _tray_content, _tray_window.get_rect(),
			page, page_count, candidates, _page_offsets.duplicate(), hash(tray_slots), hash(tray_peeks),
			tray_selection, turn_tab if not tray_selection.is_empty() else Rect2(),
			_tray_card_tint(), _tray_dynamic_exclusion_ids(), tray_cache_rect, tray_vp_size]
		if _tray_static_cache_key != tray_key:
			# The tray stays invisible until .73s. Give its card bake a separate
			# frame from the .30s board exchange; never commit an unpainted key.
			_handoff_tray_pending = (is_level_handoff_active() and not _handoff.short
				and attempt == _handoff.target and _handoff.elapsed < LevelHandoff.TRAY_BAKE
				and _active and is_visible_in_tree())
			if not _handoff_tray_pending:
				_tray_static_cache_key = tray_key
				_tray_static_bake_rect = tray_cache_rect
				_cache.bake("tray_static", tray_cache_rect, tray_vp_size)

	var chrome_rect := _cache_union([_title, paper, tray, footer, _tray_label, _page_dots])
	if page_count > 1:
		chrome_rect.size.y += PAGE_DOT_TILE
	var chrome_vp_size := _cache_vp_size(chrome_rect, physical_scale)
	var chrome_key: Array = [attempt, str(attempt.level.id), attempt.state.poses.size(),
		_tray_label_text(), _tray_label_color(), _onboarding.dims_paper_caption(),
		_compact, reading, _page_dots, page_count, _tray_caption(), chrome_rect, chrome_vp_size]
	if _chrome_cache_key != chrome_key:
		_chrome_cache_key = chrome_key
		_chrome_bake_rect = chrome_rect
		_cache.bake("chrome", chrome_rect, chrome_vp_size)
	elif _chrome_page != page:
		_chrome_view.queue_redraw()
	_chrome_page = page

	var header_rect := _cache_union([_title, _help, _back.get_rect(), _menu.get_rect()])
	for button: Button in [_back, _menu]:
		header_rect = header_rect.merge(Nav.visual_rect(button).grow(CACHE_CLEARANCE))
	var header_vp_size := _cache_vp_size(header_rect, physical_scale)
	var header_key: Array = content_key + [_compact, reading, hash(_report), _last_placed,
		_header_subtitle(), _header_count_color(),
		_gesture_copy, _hint_step.duplicate(true),
		_cache_button_states(["Back", "Settings", "CloseHint"]),
		header_rect, header_vp_size]
	if _header_cache_key != header_key:
		_header_cache_key = header_key
		_header_bake_rect = header_rect
		_cache.bake("header", header_rect, header_vp_size)

	_footer_view.visible = not read_blank
	if read_blank:
		_footer_cache_key.clear()
		return
	var footer_rect := footer.grow(CACHE_CLEARANCE)
	var footer_vp_size := _cache_vp_size(footer_rect, physical_scale)
	var footer_key: Array = content_key + [_compact, reading, _reduced, attempt.history.size(),
		_auto_read_elapsed if not _reduced and _auto_read_elapsed >= 0.0 else -1.0,
		bool(_report.get("ok", false)) and _auto_read_elapsed < 0.0, _onboarding.read_highlight(),
		_cache_button_states(["Undo", "Hint", "Read"]), footer_rect, footer_vp_size]
	if _footer_cache_key != footer_key:
		_footer_cache_key = footer_key
		_footer_bake_rect = footer_rect
		_cache.bake("footer", footer_rect, footer_vp_size)


func _paint_chrome_view() -> void:
	if not _chrome_bake_rect.has_area():
		return
	var texture := _chrome_vp.get_texture()
	if is_level_handoff_active() and _handoff.swapped:
		_paint_handoff_chrome(texture)
		return
	if page_count == 1 or _reading == &"letter":
		_chrome_view.draw_texture_rect(texture, _chrome_bake_rect, false)
		return
	# The last row of the same texture holds one reusable dot. A page change
	# updates only these quads, without a panel bake or another texture bind.
	var body := _chrome_bake_rect
	body.size.y -= PAGE_DOT_TILE
	var ratio := Vector2(_chrome_vp.size) / _chrome_bake_rect.size
	_chrome_view.draw_texture_rect_region(texture, body, Rect2(Vector2.ZERO, body.size * ratio))
	var tile := Vector2.ONE * PAGE_DOT_TILE
	var source := Rect2(Vector2(0, body.size.y * ratio.y), tile * ratio)
	for i in page_count:
		var center := _page_dots.position + Vector2(3 + i * 12, 3)
		_chrome_view.draw_texture_rect_region(texture, Rect2(center - tile * 0.5, tile), source,
			Art.INK if i == page else Color("#b99a70"))


func _paint_paper_static_view() -> void:
	if _paper_static_bake_rect.has_area():
		_paper_static_view.draw_texture_rect(_paper_static_vp.get_texture(),
			Rect2(Vector2.ZERO, _paper_window.size), false)


func _paint_tray_static_view() -> void:
	if _tray_static_bake_rect.has_area():
		_tray_static_view.draw_texture_rect(_tray_static_vp.get_texture(),
			Rect2(Vector2.ZERO, _tray_window.size), false)


func _paint_header_view() -> void:
	if not _header_bake_rect.has_area():
		return
	if is_level_handoff_active() and _handoff.swapped and not _handoff.short:
		# The tag owns the moving title and fixed navigation until docking.
		return
	_header_view.draw_texture_rect(_header_vp.get_texture(), _header_bake_rect, false)


func _paint_footer_view() -> void:
	if _footer_bake_rect.has_area():
		_footer_view.draw_texture_rect(_footer_vp.get_texture(), _footer_bake_rect, false)


func _make_window() -> Control:
	var pane := Control.new()
	pane.clip_contents = true
	pane.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layer.add_child(pane)
	return pane


func _place_window(window: Control, area: Rect2) -> void:
	window.position = area.position
	window.size = area.size


func _hint_note_visible() -> bool:
	return not _gesture_copy.is_empty() and _reading == &""


func _gesture_action_id(action: Dictionary) -> String:
	if action.get("type") == "opening_pair":
		return str(action.placements[1].id)
	return str(action.get("id", ""))


func _gesture_target_page(action: Dictionary) -> int:
	var id := _gesture_action_id(action)
	if attempt.state.poses.has(id) or not _tray_card_rects.has(id):
		return -1
	if tray_slots.has(id):
		return page
	var box: Rect2 = _tray_card_rects[id]
	for index in _page_offsets.size():
		var offset := _page_offsets[index]
		if box.position.x >= offset - 0.001 and box.end.x <= offset + _tray_clip.size.x + 0.001:
			return index
	return -1


func _gesture_source_rect(id: String, view_page := -1) -> Rect2:
	if attempt.state.poses.has(id):
		return paper_rect(id)
	var box := Rect2()
	if view_page < 0 and tray_slots.has(id):
		box = tray_slots[id]
	elif _tray_card_rects.has(id):
		var at := page if view_page < 0 else view_page
		if at < 0 or at >= _page_offsets.size():
			return Rect2()
		box = _tray_card_rects[id]
		box.position.x += _tray_clip.position.x - _page_offsets[at]
	if not box.has_area():
		return Rect2()
	var band := 12.0 if _compact else 16.0
	var extent := box.size - Vector2(0, band)
	return Rect2(box.get_center() - Vector2(0, band * 0.5) - extent * 0.5, extent)


func _gesture_rotation_badge_bounds() -> Rect2:
	var top := tray.position.y + 20
	if _tray_label.has_area():
		top = maxf(top, _tray_label.end.y + 2)
	if page_count > 1 and _page_dots.has_area():
		top = maxf(top, _page_dots.end.y + 2)
	return Rect2(tray.position.x + 4, top, tray.size.x - 8, tray.end.y - 4 - top)


func _rotation_badge_center(control: Rect2, bounds: Rect2) -> Vector2:
	var center := control.get_center()
	for direction in [1.0, -1.0]:
		var at := center + Vector2(direction * (control.size.x * 0.5 + 11.5), -4)
		at.x = clampf(at.x, bounds.position.x + 9.5, bounds.end.x - 9.5)
		at.y = clampf(at.y, bounds.position.y + 9.5, bounds.end.y - 9.5)
		var box := Rect2(at - Vector2.ONE * 9.5, Vector2.ONE * 19)
		if bounds.encloses(box) and not box.intersects(control.grow(2)):
			return at
	return Vector2(clampf(center.x, bounds.position.x + 9.5, bounds.end.x - 9.5),
		clampf(center.y, bounds.position.y + 9.5, bounds.end.y - 9.5))


func _gesture_control_rect(id: String, view_page := -1) -> Rect2:
	if selected == id and turn_hit.has_area():
		return turn_hit
	var slot := Rect2()
	if tray_slots.has(id):
		slot = tray_slots[id]
	elif _tray_card_rects.has(id):
		var at := page if view_page < 0 else view_page
		if at < 0 or at >= _page_offsets.size():
			return Rect2()
		slot = _tray_card_rects[id]
		slot.position.x += _tray_clip.position.x - _page_offsets[at]
	if not slot.has_area():
		return Rect2()
	var active := Rect2(slot.get_center().x - 22, slot.position.y - 15, 44, 44)
	for protected in [_tray_label, _page_dots if page_count > 1 else Rect2()]:
		if protected.has_area() and active.intersects(protected):
			active.position.y = protected.end.y + 1
	return active


func _pose_rect(pose: Dictionary) -> Rect2:
	return Rect2(_origin() + Vector2(float(pose.x), float(pose.y)) * _cell(), _shape_dimensions(int(pose.r)) * _cell())


func _gesture_seam_points(action: Dictionary) -> Array[Vector2]:
	var result: Array[Vector2] = []
	var probe = attempt._gesture_clone()
	if not probe._apply_gesture_action(action):
		return result
	var id := str(action.get("id", ""))
	for edge in probe.inspect().edges:
		if edge.ok and id in [edge.a, edge.b]:
			for contact in edge.contacts:
				result.append(_point_on_contact(contact))
	return result


func _tray_receiver_rect() -> Rect2:
	var top := tray.position.y + 4
	if _tray_label.has_area():
		top = maxf(top, _tray_label.end.y + 4)
	if page_count > 1 and _page_dots.has_area():
		top = maxf(top, _page_dots.end.y + 4)
	return Rect2(tray.position.x + 4, top, tray.size.x - 8, tray.end.y - 4 - top)


func _gesture_spec(action: Dictionary, probe := false) -> Dictionary:
	var spec := {"kind": action.get("type", ""), "unit": 1.0}
	match str(action.get("type", "")):
		"rotate":
			var id := str(action.id)
			var turn := int(attempt.state.turns[id])
			spec.merge({"source_rect": _gesture_source_rect(id, _gesture_target_page(action) if probe else -1),
				"control_rect": _gesture_control_rect(id, _gesture_target_page(action) if probe else -1), "turn": turn, "target_turn": int(action.target_turn),
				"turns": int(action.turns), "cells": attempt.shape(id, turn), "cols": int(_shape_dimensions(turn).x),
				"seam_points": _gesture_seam_points(action)})
			spec.knob_rect = turn_tab if selected == id else Rect2()
			spec.badge_bounds = _gesture_rotation_badge_bounds()
			spec.badge_center = _rotation_badge_center(spec.knob_rect if spec.knob_rect.has_area() else spec.control_rect, spec.badge_bounds)
		"place":
			var id := str(action.id)
			var turn := int(attempt.state.turns[id])
			var pose := {"x": int(action.x), "y": int(action.y), "r": turn}
			spec.merge({"source_rect": _gesture_source_rect(id, _gesture_target_page(action) if probe else -1),
				"target_rect": _pose_rect(pose), "turn": turn, "cells": attempt.shape(id, turn),
				"cols": int(_shape_dimensions(turn).x), "contact": Vector2(0.24, 0.28)})
		"return":
			var id := str(action.id)
			var turn := int(attempt.state.turns[id])
			var receiver := _tray_receiver_rect()
			spec.merge({"source_rect": paper_rect(id), "target_rect": Rect2(receiver.get_center() - Vector2(16, 16), Vector2(32, 32)),
				"pocket_rect": receiver, "turn": turn, "cells": attempt.shape(id, turn),
				"cols": int(_shape_dimensions(turn).x), "contact": Vector2(0.72, 0.3)})
		"opening_pair":
			spec.first = _opening_placement_spec(action.placements[0], false, probe)
			spec.second = _opening_placement_spec(action.placements[1], true, probe)
	return spec


func _opening_placement_spec(placement: Dictionary, second: bool, probe: bool) -> Dictionary:
	var id := str(placement.id)
	var turn := int(placement.r)
	var turns := int(placement.get("turns", 0))
	var start_turn := posmod(turn - turns, 4)
	var action: Dictionary = {"type": "place", "id": id, "x": int(placement.x), "y": int(placement.y)}
	var control := _gesture_control_rect(id, _gesture_target_page(action) if probe and second else -1) if second else Rect2()
	var knob := turn_tab if second and selected == id else Rect2()
	var bounds := _gesture_rotation_badge_bounds()
	var target := _pose_rect(placement)
	return {"kind": "place", "id": id, "source_rect": _gesture_source_rect(id, _gesture_target_page(action) if probe else -1),
		"control_rect": control, "knob_rect": knob, "target_rect": target,
		"turn": turn, "target_turn": turn, "turns": turns, "start_turn": start_turn,
		"start_cells": attempt.shape(id, start_turn), "start_cols": int(_shape_dimensions(start_turn).x),
		"cells": attempt.shape(id, turn), "cols": int(_shape_dimensions(turn).x), "contact": Vector2(0.24, 0.28),
		"label_center": target.position + Vector2(-8, -4),
		"badge_center": _rotation_badge_center(knob if knob.has_area() else control, bounds) if second else target.end + Vector2(10, -10),
		"badge_bounds": bounds}


func _update_skip_target() -> void:
	var skip := _targets.get("SkipRead") as Button
	if skip != null:
		skip.visible = _active and not is_level_handoff_active() and _reading == &"success" and read_time < READ_RETURN_FADE_START


func _read_vignette_amount(time: float) -> float:
	return smoothstep(0, 0.22, time) * lerpf(1.0, 0.62, smoothstep(1.85, 2.42, time))


func _read_window_active(time: float, start: float, end: float,
		include_start := true, include_end := false) -> bool:
	return (time > start or (include_start and time == start)) and (time < end or (include_end and time == end))


func _queue_success_read(previous: float, current: float) -> void:
	if _read_vignette_amount(previous) != _read_vignette_amount(current):
		_front.queue_redraw()
	var lights_was := _read_window_active(previous, 0.0, 0.22, true, true) or _read_window_active(previous, 1.85, 2.35, true, true)
	var lights_now := _read_window_active(current, 0.0, 0.22, true, true) or _read_window_active(current, 1.85, 2.35, true, true)
	if lights_was or lights_now:
		_lights.queue_redraw()
	# A window active at either endpoint needs a draw: both continuously while it
	# changes, and once on its final inactive sample to clear stale draw commands.
	var paper_was := _read_window_active(previous, 0.0, Ceremony.BLOOM)
	var paper_now := _read_window_active(current, 0.0, Ceremony.BLOOM)
	if paper_was or paper_now:
		_story_paper.queue_redraw()
		_seam_lights.queue_redraw()
	if _read_window_active(previous, 0.66, 2.0) or _read_window_active(current, 0.66, 2.0):
		_release_lights.queue_redraw()
	if _read_window_active(previous, Ceremony.BLOOM, 2.0) or _read_window_active(current, Ceremony.BLOOM, 2.0):
		_burst_lights.queue_redraw()
	if _read_window_active(previous, 1.92, 2.36, false, false) or _read_window_active(current, 1.92, 2.36, false, false):
		_ink_light.queue_redraw()
	# Before BLOOM the envelope/letter are absent and skip opacity is a static one,
	# initially painted by _refresh(). Entry/exit still redraw to restore that skip.
	if _read_window_active(previous, Ceremony.BLOOM, READ_FINISH, true, true) or _read_window_active(current, Ceremony.BLOOM, READ_FINISH, true, true):
		_story_result.queue_redraw()


func _cell() -> float:
	return 16.0 if _compact else 23.8


func _origin() -> Vector2:
	return Vector2(paper.get_center().x - _cell(), paper.position.y + _paper_top_inset + _turn_view_offset) - _camera * _cell()


func _pose_point(pose: Dictionary) -> Vector2:
	return Vector2(float(pose.x), float(pose.y))


func _shape_dimensions(turn: int) -> Vector2:
	return Vector2(2, 3) if turn % 2 == 0 else Vector2(3, 2)


func paper_rect(id: String) -> Rect2:
	if not attempt.state.poses.has(id):
		return Rect2()
	var pose: Dictionary = attempt.state.poses[id]
	return Rect2(_origin() + _pose_point(pose) * _cell(), _shape_dimensions(int(pose.r)) * _cell())


func _card_label_position(id: String) -> Vector2:
	var card := paper_rect(id)
	var y := card.position.y + (7 if _compact else 8)
	var candidates := [Vector2(card.position.x - 7, y), Vector2(card.end.x + 7, y),
		Vector2(card.get_center().x, card.position.y - 7), Vector2(card.get_center().x, card.end.y + 7)]
	for point in candidates:
		var label := Rect2(point - Vector2(5, 6), Vector2(10, 12))
		if not _paper_window.get_rect().encloses(label):
			continue
		var overlaps := false
		for other in attempt.state.poses:
			if other != id and paper_rect(other).grow(1).intersects(label):
				overlaps = true
				break
		if not overlaps:
			return point
	return candidates[0]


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
	var anchors: Variant = attempt.level.get("opening", {}).get("anchorIds")
	if anchors is Array:
		var ordered: Array[String] = []
		for id in anchors:
			if str(id) in cards:
				ordered.append(str(id))
		for id in cards:
			if id not in ordered:
				ordered.append(id)
		return ordered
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


func _tray_view_width(ids: Array[String]) -> float:
	# The opening row fixes the two margins for the whole strip.
	var width := 0.0
	var budget := 0.0
	for i in ids.size():
		var gap := GAP if i > 0 else 0.0
		var next_width := _tray_budget_width(ids[i])
		var peek := GAP + PEEK if i + 1 < ids.size() else 0.0
		if i > 0 and (i >= (4 if _compact else 5) or budget + gap + next_width + peek > _tray_content.size.x):
			return minf(_tray_content.size.x, width + GAP + PEEK)
		budget += gap + next_width
		width += gap + _width_of(ids[i])
	return minf(_tray_content.size.x, width)


func _place_tray() -> void:
	_tray_card_rects.clear()
	_tray_clip = Rect2()
	_page_offsets.assign([0.0])
	_page_dots = Rect2()
	var ids := _ordered_candidates()
	if ids.is_empty() or not _tray_content.has_area():
		page_count = 1
		page = 0
		_project_tray_cards(true)
		return
	var width := _tray_view_width(ids)
	var center_y := _tray_content.get_center().y
	var cursor := 0.0
	for id in ids:
		var extent := _tray_size(id)
		extent.x = _width_of(id)
		_tray_card_rects[id] = Rect2(Vector2(cursor, center_y - extent.y * 0.5), extent)
		cursor += extent.x + GAP
	# Compatibility culls a Control by its rect when the strip origin moves offscreen.
	_tray_page_faces.size = Vector2(cursor - GAP, _tray_content.size.y)
	var max_offset := maxf(0.0, cursor - GAP - width)
	for id in ids:
		var box := _tray_card_rects[id]
		if box.end.x > _page_offsets.back() + width + 0.001:
			# Start the next page with the preceding card peeking in. At the
			# last stop, keep as many earlier cards as the fixed window fits.
			_page_offsets.append(minf(box.position.x - GAP - PEEK, max_offset))
	page_count = _page_offsets.size()
	if page_count > 1:
		_page_dots = Rect2(tray.end.x - 27 - (page_count - 1) * 12, tray.position.y + 11,
			6 + (page_count - 1) * 12, 6)
	page = clampi(page, 0, page_count - 1)
	if selected in ids and _gesture != &"page":
		var box := _tray_card_rects[selected]
		# Keep a turned card on its current page if it fits more than one.
		var nearest := page
		var distance := page_count
		for i in page_count:
			var offset := _page_offsets[i]
			if box.position.x >= offset - 0.001 and box.end.x <= offset + width + 0.001 and absi(i - page) < distance:
				nearest = i
				distance = absi(i - page)
		page = nearest
	_tray_clip = Rect2(tray.get_center().x - width * 0.5, _tray_content.position.y, width, _tray_content.size.y)
	_project_tray_cards(true)


func _project_tray_cards(layout_changed := false) -> void:
	tray_slots.clear()
	tray_peeks.clear()
	var offset := clampf(_page_offsets[page] - _page_shift, 0.0, _page_offsets.back())
	for id in _tray_card_rects:
		var box := _tray_card_rects[id]
		box.position.x += _tray_clip.position.x - offset
		var visible := box.intersection(_tray_clip)
		if visible.size.x <= 0.001:
			continue
		if visible.size.x >= box.size.x - 0.001:
			tray_slots[id] = box
		else:
			tray_peeks[id] = {"rect": box, "clip": visible}
	# Whole cards share one moving CanvasItem. Only the two clipped edges need
	# new drawing commands while the same whole cards remain in the window.
	var paging := _gesture == &"page" or (_page_tween != null and _page_tween.is_running())
	_tray_page_faces.visible = (paging and page_count > 1 and selected.is_empty()
		and _sweep.is_empty() and _return_flight.is_empty())
	if _tray_page_faces.visible:
		_tray_page_faces.position.x = _tray_clip.position.x - _tray_content.position.x - offset
		var ids := tray_slots.keys()
		if layout_changed or ids != _page_face_ids:
			_page_face_ids = ids
			_tray_page_faces.queue_redraw()
	elif not _page_face_ids.is_empty():
		_page_face_ids.clear()
		RenderingServer.canvas_item_clear(_tray_page_faces.get_canvas_item())


func _refresh_tray_scroll() -> void:
	_project_tray_cards()
	_tray_paint.queue_redraw()


func _place_turn() -> void:
	turn_hit = Rect2()
	turn_tab = Rect2()
	if attempt != null and attempt.level.id == "signal:01":
		return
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
		var pane := _paper_window.get_rect()
		if not pane.intersects(card):
			return
		# Reveal a selected edge card using a temporary view shift, without a pan,
		# history entry or disk write.
		if card.size.y <= pane.size.y:
			_turn_view_offset = clampf(card.position.y, pane.position.y, pane.end.y - card.size.y) - card.position.y
			card = paper_rect(selected)
		if not pane.encloses(card):
			return
		for right in [true, false]:
			var x := card.end.x if right else card.position.x - 44
			var space := Rect2(x, clampf(card.get_center().y - 22, pane.position.y, pane.end.y - 44), 44, 44)
			if _available_tab(space):
				turn_hit = space
				turn_tab = Rect2(card.end.x - 1 if right else card.position.x - button.x + 1,
					card.get_center().y - button.y * 0.5, button.x, button.y)
				return


func _available_tab(space: Rect2) -> bool:
	if not _paper_window.get_rect().encloses(space):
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
	var nearest := ""
	var distance := INF
	for id in attempt.state.poses:
		var card := paper_rect(id)
		# Keep the printed card unchanged; only its finger target grows.
		var extent := card.size.max(_paper_minimum_hit)
		var target := Rect2(card.get_center() - extent * 0.5, extent)
		var candidate := point.distance_squared_to(card.get_center())
		if target.has_point(point) and candidate < distance:
			nearest = id
			distance = candidate
	return nearest


func _edge_key(edge: Dictionary) -> String:
	return str([edge.a, edge.b, edge.contacts])


func _motion_angle() -> float:
	var at: float = _sweep.get("time", 1.0)
	var curved := 4 * at * at * at if at < 0.5 else 1 - pow(2 - 2 * at, 3) / 2
	return curved * PI / 2.0


func _turn_scale() -> float:
	var at: float = _sweep.get("time", 1.0)
	return 1.0 - 0.05 * minf(1.0, minf(at / 0.2, (1.0 - at) / 0.25))


func _letter_rect() -> Rect2:
	var safe_top := _title.end.y + 6.0
	var action_space := 59.0 if _compact else 64.0
	var height := minf(373.0 if _compact else 444.0, footer.end.y - safe_top - action_space - 2.0)
	var y := safe_top if _compact else maxf(safe_top,
		(_title.end.y + footer.end.y - height - action_space) * 0.5)
	var width := paper.size.x if _compact else paper.size.x - 20.0
	return Rect2(paper.get_center().x - width * 0.5, y, width, height)


func _paint_background() -> void:
	if _board_bounds.has_area():
		_art.wood(_background, _board_bounds)


func _tray_caption() -> String:
	var count: int = attempt.state.poses.size()
	if count > 7:
		return "把多放的卡拖回这里"
	if count == 7:
		if _report.ok:
			return "剩下两张不用接"
		return "把七张连成一组" if _report.bad.is_empty() else "点译读，看看接缝"
	if attempt.level.id == "signal:01":
		return "向上拖卡，对齐两格图案，横滑翻页" if page_count > 1 else "向上拖卡，对齐两格图案"
	return "轻点选卡转向，向上拖卡，横滑翻页" if page_count > 1 else "轻点选卡转向，向上拖卡"


func _tray_label_text() -> String:
	var count: int = attempt.state.poses.size()
	if count < 7:
		return "待选 · 再接 %d 张" % (7 - count)
	if count == 7:
		if _report.ok:
			return "已接满 7 张"
		return "7 张已齐 · 还没连成一组" if _report.bad.is_empty() else "7 张已齐 · 看看接缝"
	return "多放 %d 张 · 拖回" % (count - 7)


func _tray_label_color() -> Color:
	var count: int = attempt.state.poses.size()
	if count < 7:
		return Art.INK
	return Art.TEAL if count == 7 and _report.get("ok", false) else Art.RUST


func _tray_card_tint() -> Color:
	var count: int = attempt.state.poses.size()
	if count < 7:
		return Color.WHITE
	return Color(1, 1, 1, 0.45) if count == 7 and _report.get("ok", false) else Color(1, 1, 1, 0.70)


func _display_title(level: Dictionary) -> String:
	return DISPLAY_TITLES.get(level.localId, level.title)


func _header_subtitle() -> String:
	if _reading == &"letter":
		return "七张已连成，译读完成"
	if _report.get("ok", false):
		return "七张已连成，正在译读" if _reading == &"success" or _auto_read_elapsed >= 0.0 else READ_READY_COPY
	return "九选七，接成一份星讯"


func _header_count_color() -> Color:
	var count: int = attempt.state.poses.size()
	if count < 7:
		return Art.INK
	return Art.TEAL if count == 7 and _report.get("ok", false) else Art.RUST


func _paint_base() -> void:
	if attempt == null:
		return
	_art.paper(_base, _title)
	if _reading == &"letter":
		return
	var caption_size := 9 if _compact else 11
	_art.paper(_base, paper, true)
	_art.caption(_base, "拖空白处，移动纸面",
		Vector2(paper.get_center().x, paper.end.y - (11.8 if _compact else 20.0)), caption_size,
		0.22 if _onboarding.dims_paper_caption() else 1.0)
	_art.tray(_base, tray)
	var caption := _tray_caption()
	if not caption.is_empty():
		_art.caption(_base, caption, Vector2(tray.get_center().x, tray.end.y - (12 if _compact else 14)), caption_size)
	if _reading not in [&"success", &"letter"]:
		_art.patch(_base, "leather-base", footer, 28)
	_art.tray_label(_base, _tray_label_text(), _tray_label, _compact, _tray_label_color())
	if page_count > 1:
		var center := Vector2(_chrome_bake_rect.position.x + PAGE_DOT_TILE * 0.5,
			_chrome_bake_rect.end.y - PAGE_DOT_TILE * 0.5)
		_base.draw_circle(center, 3.0, Color.WHITE, true, -1, true)


func _paint_header() -> void:
	var canvas := _header_layer
	if _reading == &"success":
		Nav.paint_key(canvas, _back, Nav.BACK_ART, Color(0.85, 0.85, 0.85))
	elif _reading != &"letter":
		Nav.paint(canvas, _back, _menu)
	var emblem_size := 31.0 if _compact else 47.0
	var corner := _title.position + Vector2(7.3, ((45.0 if _compact else 70.0) - emblem_size) * 0.5)
	var badge := Rect2(corner, Vector2.ONE * emblem_size)
	Dialog.rounded(canvas, badge, Color("#906639"), Color("#9a6f43"), 5, true)
	Dialog.textured_round(canvas, badge.grow(-0.5), _emblem, 4.5)
	var left := badge.end.x + (8.0 if _compact else 10.0)
	var close_hit: Rect2 = _targets.CloseHint.get_rect()
	var center_y := _title.position.y + (22.5 if _compact else 35.0)
	var showing_hint := _hint_note_visible()
	var split := _title.position.x + _title.size.x * (0.66 if _compact else 0.69)
	var progress_end := close_hit.position.x - 3.0 if showing_hint else _title.end.x - 8.0
	var count_x := (split + progress_end) * 0.5
	canvas.draw_line(Vector2(split, _title.position.y + 8), Vector2(split, _title.position.y + (37.0 if _compact else 62.0)),
		Color("#a27d5559"), 0.75, true)

	var raster := _art.text_raster(canvas)
	var title_size := 15 if _compact else 22
	var detail_size := 10 if _compact else 13
	var gap := 3.0 if _compact else 5.0
	var title_y := center_y - (detail_size + gap) * 0.5
	var detail_y := center_y + (title_size + gap) * 0.5
	var title := "%s · %s" % [attempt.level.localId, _display_title(attempt.level)]
	while title_size > 9 and _art.ink_width(title, title_size, raster, true) > split - left - 5:
		title_size -= 1
	_art.ink(canvas, title, Vector2(left, title_y), title_size, Art.INK, false, true, raster)

	if showing_hint:
		_paint_header_hint(canvas, left, detail_y, split, Vector2(close_hit.get_center().x, center_y), raster)
	else:
		var detail := _header_subtitle()
		var detail_fit := detail_size
		while detail_fit > 8 and _art.ink_width(detail, detail_fit, raster) > split - left - 5:
			detail_fit -= 1
		_art.ink(canvas, detail, Vector2(left, detail_y), detail_fit,
			Art.TEAL if _report.get("ok", false) else Art.HEADER_DETAIL, false, false, raster)

	var label_size := 10 if _compact else 12
	var count_size := 19 if _compact else 25
	var count_gap := 2.0 if _compact else 3.0
	_art.ink(canvas, "已接入", Vector2(count_x, center_y - (count_size + count_gap) * 0.5),
		label_size, Art.HEADER_DETAIL, true, false, raster)
	_art.ink(canvas, "%d / 7" % attempt.state.poses.size(),
		Vector2(count_x, center_y + (label_size + count_gap) * 0.5), count_size, _header_count_color(), true, true, raster)


func _paint_header_hint(canvas: CanvasItem, left: float, message_y: float, split: float, close_center: Vector2, raster: float) -> void:
	var line := _gesture_copy
	var font_size := 11 if _compact else 14
	while font_size > 8 and _art.ink_width(line, font_size, raster) > split - left - 5.0:
		font_size -= 1
	_art.ink(canvas, line, Vector2(left, message_y), font_size, Art.INK, false, false, raster)
	_art.ink(canvas, "收起", close_center, 10 if _compact else 12, Art.HEADER_DETAIL, true, false, raster)


func _footer_button_rect(button: Button) -> Rect2:
	return _targets.Hint._core if button == _targets.Hint else button.visual_bounds


func _paint_footer() -> void:
	if attempt == null or _reading in [&"success", &"letter"]:
		return
	for i in 3:
		var key: String = ["Undo", "Hint", "Read"][i]
		var button: Button = _targets[key]
		var box := _footer_button_rect(button)
		var glow := 0.0
		if i == 2:
			if not _reduced and _auto_read_elapsed >= 0.0:
				glow = 0.75 * sin(PI * clampf(_auto_read_elapsed / AUTO_READ_WAIT, 0, 1))
			elif _onboarding.read_highlight():
				glow = 0.90
			elif _report.get("ok", false) and _auto_read_elapsed < 0.0:
				glow = 0.65
		_art.tool(_footer_layer, "提示" if key == "Hint" else str(button.accessibility_name), i, box, button.is_pressed(),
			i == 0 and attempt.history.is_empty(), glow, i != 1)
		if i == 2 and _onboarding.read_highlight():
			Dialog.rounded(_footer_layer, box.grow(-0.5), Color("#e7b96d", 0.10), Color("#f0c775", 0.96), 10, true)
	_gesture_lamp_canvas.queue_redraw()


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


func _paint_paper_static() -> void:
	if attempt == null or not paper.has_area() or _reading in [&"success", &"letter"]:
		return
	_paint_paper_settled(_paper_static_layer)


func _paint_paper_settled(canvas: Control) -> void:
	var shift := -_paper_window.position
	canvas.draw_set_transform(shift)
	for id in attempt.state.poses:
		if _paper_card_dynamic(id):
			continue
		var card := paper_rect(id)
		if not paper.intersects(card):
			continue
		_draw_paper_card(canvas, id, card, shift, false)
	_paint_settled_connections(canvas, shift)
	_paint_diag(canvas, shift)
	canvas.draw_set_transform(Vector2.ZERO)


func _paint_paper() -> void:
	if attempt == null or not paper.has_area() or _reading in [&"success", &"letter"]:
		return
	var shift := -_paper_window.position
	var canvas := _paper_paint
	if _paper_dynamic_bypass():
		_paint_paper_settled(canvas)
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
	if not _sweep.is_empty() and not bool(_sweep.get("tray", false)):
		var id := str(_sweep.get("id", ""))
		if attempt.state.poses.has(id):
			var card := paper_rect(id)
			if paper.intersects(card):
				_draw_paper_card(canvas, id, card, shift, true)
	_paint_dynamic_connections(canvas, shift)
	for edge in _gesture_conflicts:
		for contact in edge.get("contacts", []):
			_mark_contact(canvas, _point_on_contact(contact))
	for id in _gesture_suspects:
		if attempt.state.poses.has(id):
			_paint_preview(canvas, paper_rect(id).grow(1), false)
	_onboarding.paint_marks(canvas, self)
	canvas.draw_set_transform(Vector2.ZERO)


func _draw_paper_card(canvas: CanvasItem, id: String, card: Rect2, shift: Vector2, moving: bool) -> void:
	var angle := 0.0
	var pose := int(attempt.state.turns[id])
	var extent := card.size
	var center := card.get_center()
	if moving:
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
	_art.card_number(canvas, id, _card_label_position(id),
		9 if _compact else 11, Art.TEAL if id == selected else Art.INK, shift)


func _aligned_dash_segments(from: Vector2, to: Vector2) -> PackedVector2Array:
	# Mirrors CanvasItem::draw_dashed_line(..., aligned=true) in Godot 4.7.2.
	var points := PackedVector2Array()
	var dash := 3.0
	var length := (to - from).length()
	var direction := (to - from).normalized()
	var step := dash * direction
	if length < dash or step == Vector2.ZERO:
		points.append(from)
		points.append(to)
		return points
	var steps := ceili(length / dash)
	if steps % 2 == 0:
		steps -= 1
	var offset := from + direction * (length - steps * dash) / 2.0
	for i in range(0, steps, 2):
		points.append(from if i == 0 else offset)
		points.append(to if i == steps - 1 else offset + step)
		offset += step * 2.0
	return points


func _paint_preview(canvas: CanvasItem, box: Rect2, conflict: bool) -> void:
	var edge := Art.RUST if conflict else Art.TEAL
	canvas.draw_rect(box, Color(edge, 0.08))
	var dashes := PackedVector2Array()
	dashes.append_array(_aligned_dash_segments(box.position, Vector2(box.end.x, box.position.y)))
	dashes.append_array(_aligned_dash_segments(Vector2(box.end.x, box.position.y), box.end))
	dashes.append_array(_aligned_dash_segments(box.end, Vector2(box.position.x, box.end.y)))
	dashes.append_array(_aligned_dash_segments(Vector2(box.position.x, box.end.y), box.position))
	canvas.draw_multiline(dashes, edge, 1.0, false)
	if conflict:
		var crosses := PackedVector2Array()
		var pitch := _cell()
		for y in roundi(box.size.y / pitch):
			for x in roundi(box.size.x / pitch):
				var center := box.position + (Vector2(x, y) + Vector2.ONE * 0.5) * pitch
				for flip in [-1, 1]:
					crosses.append(center - Vector2(2.7, flip * 2.7))
					crosses.append(center + Vector2(2.7, flip * 2.7))
		canvas.draw_multiline(crosses, Art.RUST, 1.4, true)


func _point_on_contact(pair: Dictionary) -> Vector2:
	return _origin() + (_pose_point(pair.a) + _pose_point(pair.b) + Vector2.ONE) * (_cell() * 0.5)


func _paint_settled_connections(canvas: CanvasItem, shift: Vector2) -> void:
	for edge in _edges:
		if (not edge.ok or (_gesture == &"drag" and _grab_id in [edge.a, edge.b])
			or (_paper_pulse_active() and edge in _last_new_edges)):
			continue
		for contact in edge.contacts:
			_art.clip(canvas, _point_on_contact(contact), _cell(), contact.a.x != contact.b.x, shift)


func _paint_dynamic_connections(canvas: CanvasItem, shift: Vector2) -> void:
	if _paper_pulse_active():
		for edge in _last_new_edges:
			if not edge.ok or (_gesture == &"drag" and _grab_id in [edge.a, edge.b]):
				continue
			var index := 0
			for contact in edge.contacts:
				var position := _point_on_contact(contact)
				var start := (3.0 + 2.0 * index) / 30.0
				var progress := clampf((_pulse_elapsed - start) / 0.12, 0, 1)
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
	if _diagnostic.get("kind") == &"groups":
		var count := 0
		for group in _diagnostic.report.groups:
			count += 1
			for id in group:
				var card := paper_rect(id)
				_paint_preview(canvas, card.grow(0.6), false)
			var first := paper_rect(group[0])
			_art.ink(canvas, str(count), first.position - Vector2(5, 4), 11, Art.TEAL, true, true, 0.0, shift)


func _paint_tray_static() -> void:
	if attempt == null or _reading == &"letter":
		return
	var shift := -_tray_content.position
	var canvas := _tray_static_layer
	for id in tray_slots:
		if _tray_card_dynamic(id):
			continue
		var box: Rect2 = tray_slots[id]
		_draw_tray_card(canvas, id, box, shift, false)
	for id in tray_peeks:
		if not _tray_card_dynamic(id):
			_draw_peek(canvas, id, tray_peeks[id], shift)
	canvas.draw_set_transform(Vector2.ZERO)


func _paint_tray() -> void:
	if attempt == null or not _tray_dynamic_strip():
		return
	var shift := -_tray_content.position
	var canvas := _tray_paint
	if not _tray_page_faces.visible:
		for id in tray_slots:
			if (_gesture == &"drag" and id == _grab_id) or _return_flight.get("id") == id:
				continue
			var box: Rect2 = tray_slots[id]
			var moving: bool = _sweep.get("id") == id and bool(_sweep.get("tray", false))
			_draw_tray_card(canvas, id, box, shift, moving)
	for id in tray_peeks:
		_draw_peek(canvas, id, tray_peeks[id], shift)
	canvas.draw_set_transform(Vector2.ZERO)


func _paint_page_faces() -> void:
	var cards := []
	var label_band := 12.0 if _compact else 16.0
	var card_tint := _tray_card_tint()
	var ink_tint := Color(Art.INK, card_tint.a)
	for id: String in _page_face_ids:
		var box := _tray_card_rects[id]
		var turn := int(attempt.state.turns[id])
		cards.append({"center": box.get_center() - Vector2(0, _tray_content.position.y),
			"extent": box.size, "cols": int(_shape_dimensions(turn).x),
			"cells": attempt.shape(id, turn), "bottom_pad": label_band, "tint": card_tint})
	_art.card_group(_tray_page_faces, cards)
	for id: String in _page_face_ids:
		var box := _tray_card_rects[id]
		var at := Vector2(box.get_center().x, box.end.y - _tray_content.position.y - (7.4 if _compact else 9.3))
		_art.card_number(_tray_page_faces, id, at, 10 if _compact else 12, ink_tint)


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
		var projected_height := extent.x * absf(sin(angle)) + extent.y * absf(cos(angle))
		scale = minf(scale, (_tray_content.size.y - label_band) / maxf(1.0, projected_height))
		# Fit the projected face into the reserved rotating window. Its
		# separate label keeps upright glyphs as the face passes through 45°.
		var height := scale * (extent.x * absf(sin(angle)) + extent.y * absf(cos(angle)))
		var top := _tray_content.position.y
		var limit := _tray_content.end.y - label_band
		var half := height * 0.5
		center.y = clampf(center.y, top + half, maxf(top + half, limit - half))
		label_y = box.end.y - (7.4 if _compact else 9.3)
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
	var card_tint := Color.WHITE if moving or selected == id else _tray_card_tint()
	_art.card(canvas, center, extent, int(_shape_dimensions(pose).x), attempt.shape(id, pose),
		card_tint, angle, scale, shift, 0.0 if moving else label_band, top_padding)
	_art.card_number(canvas, id, Vector2(box.get_center().x, label_y), 10 if _compact else 12,
		Color(Art.INK, card_tint.a), shift)
	if selected == id and not moving:
		Dialog.rounded(canvas, box.grow(0.5), Color.TRANSPARENT, Art.TEAL, 4)


func _draw_peek(canvas: CanvasItem, id: String, data: Dictionary, shift: Vector2) -> void:
	var box: Rect2 = data.rect
	var visible: Rect2 = data.clip.intersection(_tray_content)
	if not visible.has_area():
		return
	var card_tint := _tray_card_tint()
	canvas.draw_set_transform(shift)
	canvas.draw_rect(visible, Color("#ead5ad", card_tint.a))
	var texture := _art.image("signal_card_face")
	if texture != null:
		var tex_size := texture.get_size()
		canvas.draw_texture_rect_region(texture, visible,
			Rect2((visible.position - box.position) / box.size * tex_size, visible.size / box.size * tex_size), card_tint)
	var turns := int(attempt.state.turns[id])
	var symbols := _art.symbol_area(box, 12.0 if _compact else 16.0)
	var cell := symbols.size / _shape_dimensions(turns)
	for shape in attempt.shape(id, turns):
		var at := symbols.position + (_pose_point(shape) + Vector2.ONE * 0.5) * cell
		var side := _art.symbol_size(cell)
		var bounds := Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side)
		var painted := bounds.intersection(visible)
		var symbol := _art.symbol_texture(int(shape.v))
		if symbol != null and painted.has_area():
			var source := _art.symbol_source(int(shape.v), Vector2(48, 48))
			var source_position := source.position + (painted.position - bounds.position) / bounds.size * source.size
			var source_size := painted.size / bounds.size * source.size
			canvas.draw_texture_rect_region(symbol, painted, Rect2(source_position, source_size), card_tint)


func _paint_front() -> void:
	if attempt == null:
		return
	if _gesture == &"drag" and attempt.state.poses.has(_grab_id) and tray.has_point(_drag_at):
		Dialog.rounded(_front, tray.grow(-3), Color.TRANSPARENT, Color(0.93, 0.72, 0.35, 0.8), 10)
	if _reading in [&"success", &"letter"]:
		_paint_read()
		if _reading == &"letter":
			Nav.paint_key(_front, _back, Nav.BACK_ART, Color(0.85, 0.85, 0.85))
		return
	if turn_tab.has_area():
		var plate := turn_tab
		plate.position.y += (1 - tab_reveal) * 3
		_art.turn(_front, plate, _pressed_turn, tab_reveal)
	_paint_local_feedback()
	_onboarding.paint(_front, self)
	if _locate.visible:
		Dialog.title_plate(_front, _locate.get_rect().get_center(), Vector2(85, 25))
		_art.ink(_front, _locate.accessibility_name, _locate.get_rect().get_center(), 11, Art.CREAM)
	if _gesture == &"drag":
		var turn := int(attempt.state.turns[_grab_id])
		var extent := _shape_dimensions(turn) * _cell()
		var center := _drag_at + extent * (Vector2.ONE * 0.5 - _grab_ratio)
		if _anchored_drop:
			center = _drop_rect.get_center()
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
	if not _diagnostic.is_empty() and _reading == &"" and _gesture != &"drag":
		var box := _diagnostic_rect(_diagnostic.message)
		_art.paper(_front, box)
		_art.ink(_front, str(_diagnostic.message), box.get_center(), 10)


func _diagnostic_rect(message: String) -> Rect2:
	var center := Rect2(paper.get_center().x - 85, paper.position.y + 6, 170, 22)
	# Keep the first row and group numbers visible when checking seven cards.
	if (_raised_title or _locate.visible) and _has_card_at(center.grow(6)):
		var width := ceilf(_art.ink_width(message, 10, _art.text_raster(_front))) + 20
		for y in [center.position.y, paper.end.y - 48]:
			for x in [paper.end.x - width - 10, paper.position.x + 10]:
				var side := Rect2(x, y, width, center.size.y)
				if paper.encloses(side) and not _has_card_at(side.grow(6)):
					return side
	return center


func _has_card_at(box: Rect2) -> bool:
	for id in attempt.state.poses:
		if box.intersects(paper_rect(id)):
			return true
	return false


func _paint_read() -> void:
	if _reading == &"failure":
		_front.draw_rect(paper.grow(-2), Color(Art.DIMS, 0.32 * clampf(read_time / 0.15, 0, 1)))
		var turn := clampf(read_time / 0.5, 0, 1)
		var center := paper.get_center()
		_art.flip(_front, center, Vector2(130, 163), turn)
		if turn > 0.68:
			var lines: Array[String] = [""]
			for character in str(_result.message):
				if character == "，":
					lines.append("")
					continue
				if _art.ink_width(lines.back() + character, 11, _art.text_raster(_front), true) > 112:
					lines.append("")
				lines[lines.size() - 1] += character
			for index in lines.size():
				_art.ink(_front, lines[index], center + Vector2(0, (index - (lines.size() - 1) * 0.5) * 17), 11, Art.INK, true, true)
	elif _reading in [&"success", &"letter"]:
		var amount := _read_vignette_amount(read_time) if _reading == &"success" else 0.62
		var night := _art.image("read_night_vignette")
		# The physical paper receives a blue cast before the broad radial shade.
		if _reading == &"success":
			_front.draw_rect(paper.grow(-3), Color(Color("#122d3c"), 0.84 * amount))
		if night != null:
			_front.draw_texture_rect(night, _board_bounds, false, Color(1, 1, 1, amount))
		var stars_size := _read_stars.get_size()
		var ratio := minf(stars_size.x / _board_bounds.size.x, stars_size.y / _board_bounds.size.y)
		var stars_crop := _board_bounds.size * ratio
		_front.draw_texture_rect_region(_read_stars, _board_bounds,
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
	if time >= Ceremony.LETTER_READY:
		_paint_letter_cards(area, time)
	if time > READ_RETURN_FADE_START:
		var opacity := smoothstep(READ_RETURN_FADE_START, READ_FINISH, time)
		var exit_box := _letter.get_rect()
		exit_box.position.y += 4.0 * (1.0 - opacity)
		_art.letter_action(canvas, exit_box, return_label(), _letter.is_pressed() or (is_level_handoff_active() and _handoff.elapsed < LevelHandoff.PRESS_END),
			next_level() > 0 and _continue_result, _compact, opacity)
		if not attempt.save_ok:
			_art.ink(canvas, "成果未保存，请重试", Vector2(center, area.end.y - 17), 11, Art.RUST)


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
	var height := maxf(1, area.size.y - 180)
	if not attempt.save_ok:
		height = maxf(1, height - 16)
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
	var available := frame.grow(-9)
	if not available.has_area():
		return
	var reveal := smoothstep(Ceremony.LETTER_READY, 2.08, time)
	_paint_imprint_frame(frame, reveal)
	var pitch := minf(16 if _compact else 18, minf(available.size.x / bounds.size.x, available.size.y / bounds.size.y))
	var origin := available.get_center() - bounds.get_center() * pitch
	var normal := Vector2.RIGHT.rotated(INK_SWEEP_ANGLE)
	var front := _ink_front(frame.size, time)
	var cards: Array = []
	for id in attempt.state.poses:
		var state: Dictionary = attempt.state.poses[id]
		var extent := _shape_dimensions(int(state.r)) * pitch
		var at := origin + _pose_point(state) * pitch + extent * 0.5
		var ink_alpha := smoothstep(-9, 9, front - (at - frame.position).dot(normal))
		if ink_alpha > 0.0:
			cards.append({"center": at, "extent": extent, "cols": int(_shape_dimensions(int(state.r)).x),
				"cells": attempt.shape(id, int(state.r)), "tint": Color(0.98, 0.89, 0.74, ink_alpha)})
	_art.card_group(_story_result, cards)
	var clips: Array = []
	for edge in _edges:
		if not edge.ok:
			continue
		for contact in edge.contacts:
			var at := origin + (_pose_point(contact.a) + _pose_point(contact.b) + Vector2.ONE) * pitch * 0.5
			var ink_alpha := smoothstep(-7, 7, front - (at - frame.position).dot(normal))
			if ink_alpha > 0.0:
				clips.append({"center": at, "cell": pitch, "vertical": contact.a.x != contact.b.x,
					"transform": Vector2.ZERO, "progress": 1.0, "opacity": ink_alpha, "miniature": true})
	_art.clip_group(_story_result, clips)


func _build_imprint_dot_geometry(frame: Rect2, reveal: float) -> void:
	var key: Array = [frame, reveal]
	if key == _imprint_geometry_key:
		return
	_imprint_geometry_key = key
	_imprint_vertices.clear()
	_imprint_colors.clear()
	_imprint_indices.clear()
	var cols := floori((frame.size.x - 15) / 8.0)
	var rows := floori((frame.size.y - 15) / 8.0)
	var grid := frame.get_center() - Vector2(cols - 1, rows - 1) * 4.0
	var gold := Color("#a27039")
	for y in rows:
		for x in cols:
			var base := _imprint_vertices.size()
			var center := grid + Vector2(x, y) * 8.0
			_imprint_vertices.append(center + Vector2(0, -0.52))
			_imprint_vertices.append(center + Vector2(0.52, 0))
			_imprint_vertices.append(center + Vector2(0, 0.52))
			_imprint_vertices.append(center + Vector2(-0.52, 0))
			var alpha := 0.20 if x % 4 == 0 and y % 4 == 0 else 0.10
			var color := Color(gold, alpha * reveal)
			for corner in range(4):
				_imprint_colors.append(color)
			_imprint_indices.append(base)
			_imprint_indices.append(base + 1)
			_imprint_indices.append(base + 2)
			_imprint_indices.append(base)
			_imprint_indices.append(base + 2)
			_imprint_indices.append(base + 3)


func _paint_imprint_frame(frame: Rect2, reveal: float) -> void:
	var canvas := _story_result
	var gold := Color("#a27039")
	Dialog.rounded(canvas, frame, Color(0.70, 0.46, 0.24, reveal * 0.065), Color(gold, reveal * 0.58), 6)
	Dialog.rounded(canvas, frame.grow(-3), Color.TRANSPARENT, Color(gold, reveal * 0.25), 5)
	_build_imprint_dot_geometry(frame, reveal)
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _imprint_indices, _imprint_vertices, _imprint_colors)
	var ticks := PackedVector2Array()
	for side in [-1.0, 1.0]:
		var base := frame.get_center() + Vector2(side * (frame.size.x * 0.5 - 9), 0)
		for notch in range(-4, 5):
			var length := 4.0 if notch % 2 == 0 else 2.5
			var at := base + Vector2(0, notch * 8.0)
			ticks.append(at)
			ticks.append(at + Vector2(-side * length, 0))
	canvas.draw_multiline(ticks, Color(gold, 0.45 * reveal), 0.8, true)


func is_level_handoff_active() -> bool:
	return _handoff != null


func _paint_handoff_chrome(texture: Texture2D) -> void:
	# The existing chrome atlas owns all panels; reveal its regions independently.
	var ratio := Vector2(_chrome_vp.size) / _chrome_bake_rect.size
	var dots := page_count > 1 and _reading != &"letter"
	var body_end := _chrome_bake_rect.end.y - (PAGE_DOT_TILE if dots else 0.0)
	var cuts := [_chrome_bake_rect.position.y, paper.position.y - 3.0, _tray_label.position.y - 3.0,
		footer.position.y - 3.0, body_end]
	for i in range(4):
		var area := Rect2(_chrome_bake_rect.position.x, cuts[i], _chrome_bake_rect.size.x, cuts[i + 1] - cuts[i])
		var amount := _handoff.reveal(0.85, 0.95) if i == 0 else (_handoff.reveal(0.66, 0.87) if i == 1 else _handoff.reveal(0.73, 0.95))
		if amount <= 0.0:
			continue
		var target := area
		if not _handoff.short and i > 0:
			target.position.y += 8.0 * (1.0 - amount)
		_chrome_view.draw_texture_rect_region(texture, target,
			Rect2((area.position - _chrome_bake_rect.position) * ratio, area.size * ratio), Color(amount, amount, amount, amount))
	if dots:
		var tile := Vector2.ONE * PAGE_DOT_TILE
		var source := Rect2(Vector2(0, (body_end - _chrome_bake_rect.position.y) * ratio.y), tile * ratio)
		var amount := _handoff.reveal(0.73, 0.95)
		var dy := 0.0 if _handoff.short else 8.0 * (1.0 - amount)
		for i in page_count:
			var center := _page_dots.position + Vector2(3 + i * 12, 3 + dy)
			var color := Art.INK if i == page else Color("#b99a70")
			_chrome_view.draw_texture_rect_region(texture, Rect2(center - tile * 0.5, tile), source,
				color * Color(amount, amount, amount, amount))


func _handoff_tag_rect() -> Rect2:
	var extent := Vector2(minf(258.0, _title.size.x - 32.0), 58.0 if _compact else 70.0)
	var center := Vector2(_title.get_center().x, paper.position.y + paper.size.y * 0.35)
	var origin := Rect2(center - extent * 0.5, extent)
	var dock := smoothstep(0.62, 0.90, _handoff.elapsed)
	return Rect2(origin.position.lerp(_title.position, dock), origin.size.lerp(_title.size, dock))


func _paint_handoff_header() -> void:
	if not is_level_handoff_active() or not _handoff.swapped or _handoff.short or not _header_bake_rect.has_area():
		return
	var amount := smoothstep(0.76, 0.84, _handoff.elapsed)
	if amount <= 0.0:
		return
	var ratio := Vector2(_header_vp.size) / _header_bake_rect.size
	_handoff_header.draw_texture_rect_region(_header_vp.get_texture(), _handoff_tag_rect(),
		Rect2((_title.position - _header_bake_rect.position) * ratio, _title.size * ratio),
		Color(amount, amount, amount, amount))


func _paint_handoff_tag() -> void:
	if not is_level_handoff_active():
		return
	Nav.paint(_handoff_tag, _back, _menu)
	if _handoff.short:
		return
	var t := _handoff.elapsed
	var opacity := smoothstep(0.20, 0.32, t) * (1.0 - smoothstep(0.85, 0.95, t))
	if opacity <= 0.0:
		return
	var box := _handoff_tag_rect()
	var sheet := _art.image("letter_blank")
	if sheet != null:
		_handoff_tag.draw_texture_rect(sheet, box, false, Color(1, 1, 1, opacity))
	Dialog.rounded(_handoff_tag, box.grow(-4), Color.TRANSPARENT, Color(0.61, 0.39, 0.23, 0.42 * opacity), 4)
	# Finish outgoing ink before the real target header becomes visible.
	var ink := smoothstep(0.20, 0.32, t) * (1.0 - smoothstep(0.70, 0.75, t))
	var number := str(_handoff.target.level.id).get_slice(":", 1).to_int()
	_art.ink(_handoff_tag, "第 %d 关" % number, box.get_center() + Vector2(0, -15), 15 if _compact else 17, Color(Art.TEAL, ink), true, true)
	var title := _display_title(_handoff.target.level)
	var font_size := 17 if _compact else 20
	while font_size > 10 and _art.ink_width(title, font_size, _art.text_raster(_handoff_tag), true) > box.size.x - 24:
		font_size -= 1
	_art.ink(_handoff_tag, title, box.get_center() + Vector2(0, 13), font_size, Color(Art.INK, ink), true, true)


func next_level() -> int:
	return CompletionAction.next_level(str(attempt.level.id).get_slice(":", 1).to_int(), _route_catalog.data.levels.size())


func return_label() -> String:
	return CompletionAction.label(next_level() if _continue_result else 0)
