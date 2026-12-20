extends Control

signal back_requested(receipt: Dictionary)
signal continue_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal ui_click_requested
signal cue_played(id: String, time: float)

const EdgeGlint := preload("res://shared/edge_glint.gd")
const CompletionAction := preload("res://shared/completion_action.gd")
var _route_catalog: JSON
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Onboarding := preload("res://scenes/starport-convoy/convoy_onboarding.gd")
const Layout := preload("res://scenes/starport-convoy/convoy_layout.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const Backdrop := preload("res://shared/workshop_backdrop.gd")
const Ceremony := preload("res://scenes/starport-convoy/convoy_ceremony.gd")
const Obstruction := preload("res://scenes/starport-convoy/convoy_obstruction.gd")
const Replay := preload("res://scenes/starport-convoy/convoy_replay.gd")
const Paint := preload("res://scenes/starport-convoy/convoy_paint.gd")
const Target := preload("res://shared/touch_target.gd")
const HintTarget := preload("res://scenes/packing/packing_hint_target.gd")
const GestureMark := preload("res://shared/gesture_paint.gd")
const GesturePaint := preload("res://scenes/starport-convoy/convoy_gesture_paint.gd")
const HintChannel := preload("res://scenes/packing/packing_hint_channel.gd")
const Text := preload("res://shared/canvas_text.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const PLAY := "res://assets/convoy-play/"
const INTRO_DURATION := 0.45
const DIZZY_IDLE_DURATION := 4.95
const LEVEL_START_CUE := "convoy_level_start"
const BEAT := 0.55
const NO_POINTER := -2
const GLINT_FADE := EdgeGlint.FADE
const GLINT_PERIOD := EdgeGlint.PERIOD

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
var _rail_mask_key: Array = []
var _rail_mask_cache: Dictionary = {}
var phase := "edit"
var erasing := false # Current gesture only; there is no persistent erase mode.
var selected_cell := Vector2i(-1, -1)
var _stroke_start := Vector2.ZERO
var _stroke_distance := 0.0
var _dragging := false
var _started_selected := false
var _touch_blocked := false
var _canceling_button_touch := false
var _emulated_mouse_down := false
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
var _changed_track_keys: Dictionary = {}
var _append_on_settle := false
var reject_flash := 0.0
var _safe := Rect2()
var _capsule := Rect2()
var _fit_key: Array = []
var _canvas: Drawing
var _background: Drawing
var _effects: Drawing
var _underlay: ColorRect
var _settled_backdrop_vp: SubViewport
var _settled_backdrop_view: Drawing
var _settled_underlay: ColorRect
var _settled_ceremony: Drawing
var _settled_backdrop_serial := 0
var _settled_backdrop_key: Array = []
var _board_stage: Control
var _board_static_vp: SubViewport
var _board_static_view: Drawing
var _board_static_bake_rect := Rect2()
var _board_static_bake_serial := 0
var _board_static: Drawing
var _dynamic_atlas_vp: SubViewport
var _dynamic_atlas_layer: Drawing
var _board_dynamic: Drawing
var _ceremony_fg: Drawing
var _hud: Drawing
var _onboarding: Onboarding
var _guide_vp: SubViewport
var _guide_sheet: Drawing
var _guide_board: Drawing
var _guide_hud: Drawing
var _guide_restarts: Dictionary[String, Dictionary] = {}
var _gesture_paint := GesturePaint.new()
var _gesture_lamp_canvas: Drawing
var _gesture_lamp := ""
var _gesture_free := 0
var _gesture_copy := ""
var _hint_step: Dictionary = {}
var _gesture_first_frame := ""
var _gesture_focused := true
var _gesture_paused := false
var _replay_breath_started := -1
var _gesture_played := false
var _hint_channel: Variant = HintChannel.new()
@onready var _channel_poll := HintChannel.ReceiptPoll.new()
var _nav_layer: Drawing
var _nav_vp: SubViewport
var _nav_view: Drawing
var _goal_vp: SubViewport
var _goal_view: Drawing
var _goal_fx: Drawing
var _goal_layer: Drawing
var _footer_vp: SubViewport
var _footer_view: Drawing
var _footer_fx: Drawing
var _footer_layer: Drawing
var _nav_bake_rect := Rect2()
var _goal_bake_rect := Rect2()
var _footer_bake_rect := Rect2()
var _local_cache_serials := {"nav": 0, "goal": 0, "footer": 0, "guide": 0}
var _local_cache_pending: Dictionary = {}
var _return_glint: Drawing
var _glint_epoch_msec := -1
var _glint_last_msec := -1
var _glint_clock := 0.0
var _glint_was_active := false
var _glint_mesh := EdgeGlint.new()
var _background_key: Array = []
var _effects_key: Array = []
var _board_static_key: Array = []
var _static_additions: Dictionary = {}
var _ceremony_key: Array = []
var _goal_key: Array = []
var _goal_fx_key: Array = []
var _footer_key: Array = []
var _footer_fx_key: Array = []
var _nav_key: Array = []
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
var _touches: Dictionary = {} # Physical ID -> captured GUI button, or null.
var _instant_error: Array = []
var _feedback := ""
var _trial: Dictionary = {}
var _route_light_serial := 0
var _prewarm_running := false
var _prewarm_done := false
var _prewarm_generation := 0
var _prewarm_viewport: SubViewport
var _prewarm_texture: Texture2D
var _clock := 0.0
var _paused := false
var _returned := false
var _minimum_hit := Vector2(44, 44)


func _make_drawing(callback: Callable, parent: Node = null) -> Drawing:
	var layer := Drawing.new()
	layer.painter = callback
	layer.mouse_filter = MOUSE_FILTER_IGNORE
	(parent if parent != null else self).add_child(layer)
	return layer


func _make_local_viewport() -> SubViewport:
	var viewport := SubViewport.new()
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.msaa_2d = Viewport.MSAA_DISABLED
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	viewport.size = Vector2i.ONE
	add_child(viewport)
	return viewport


func _ready() -> void:
	_route_catalog = load("res://assets/stations/convoy.tres") as JSON
	mouse_filter = MOUSE_FILTER_IGNORE
	_background = _make_drawing(_paint_background)
	_effects = _make_drawing(_paint_background_effects)
	_canvas = _make_drawing(_paint)
	_underlay = ColorRect.new()
	_underlay.mouse_filter = MOUSE_FILTER_IGNORE
	_underlay.visible = false
	_canvas.add_child(_underlay)
	_settled_backdrop_vp = _make_local_viewport()
	_settled_underlay = ColorRect.new()
	_settled_underlay.mouse_filter = MOUSE_FILTER_IGNORE
	_settled_backdrop_vp.add_child(_settled_underlay)
	_settled_ceremony = _make_drawing(_paint_ceremony_foreground, _settled_backdrop_vp)
	_settled_backdrop_view = _make_drawing(_paint_settled_backdrop_view, _canvas)
	_settled_backdrop_view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_settled_backdrop_view.visible = false
	_board_stage = Control.new()
	_board_stage.mouse_filter = MOUSE_FILTER_IGNORE
	_canvas.add_child(_board_stage)
	_board_static_vp = SubViewport.new()
	_board_static_vp.disable_3d = true
	_board_static_vp.transparent_bg = true
	_board_static_vp.gui_disable_input = true
	_board_static_vp.msaa_2d = Viewport.MSAA_DISABLED
	_board_static_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_board_static_vp.size = Vector2i.ONE
	add_child(_board_static_vp)
	_board_static_view = _make_drawing(_paint_board_static_view, _board_stage)
	_board_static_view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_board_static = _make_drawing(_paint_board_static, _board_static_vp)
	_dynamic_atlas_vp = _make_local_viewport()
	_dynamic_atlas_layer = _make_drawing(_paint_dynamic_atlas, _dynamic_atlas_vp)
	_board_dynamic = _make_drawing(_paint_board_dynamic, _board_stage)
	_guide_board = _make_drawing(_paint_guide_board, _board_stage)
	_guide_board.hide()
	_board_stage.add_child(_gesture_paint)
	_gesture_paint.draw.connect(_gesture_drawing)
	_gesture_paint.finished.connect(_gesture_finished)
	_ceremony_fg = _make_drawing(_paint_ceremony_foreground, _canvas)
	_hud = _make_drawing(_paint_hud, _canvas)
	_goal_vp = _make_local_viewport()
	_goal_view = _make_drawing(_paint_goal_view, _hud)
	_goal_view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_goal_fx = _make_drawing(_paint_goal_fx, _hud)
	_goal_layer = _make_drawing(_paint_goal, _goal_vp)
	_footer_vp = _make_local_viewport()
	_footer_view = _make_drawing(_paint_footer_view, _hud)
	_footer_view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_footer_fx = _make_drawing(_paint_footer_fx, _hud)
	_gesture_lamp_canvas = _make_drawing(_draw_gesture_lamp, _hud)
	_footer_layer = _make_drawing(_paint_footer, _footer_vp)
	_guide_hud = _make_drawing(_paint_guide_hud, _hud)
	_guide_hud.hide()
	_nav_vp = _make_local_viewport()
	_nav_view = _make_drawing(_paint_navigation_view, _canvas)
	_nav_view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_nav_layer = _make_drawing(_paint_navigation, _nav_vp)
	_return_glint = _make_drawing(_paint_return_glint, _canvas)
	_return_glint.visible = false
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
	_channel_poll.timeout.connect(_sync_hint_channel)
	add_child(_channel_poll)
	for i in 8:
		var voice := AudioStreamPlayer.new()
		voice.bus = &"SFX"
		add_child(voice)
		_audio.append(voice)
	resized.connect(func(): fit(_safe))
	visibility_changed.connect(_on_visibility_changed)


func _add_target(key: String, label: String, action: Callable) -> void:
	var button := HintTarget.new(label) if key == "Hint" else Target.new(label)
	button.name = key
	button.gui_input.connect(_track_button_touch.bind(button))
	button.pressed.connect(_activate_target.bind(key, action))
	button.button_down.connect(_press_target.bind(key))
	button.button_up.connect(_release_target)
	_canvas.add_child(button)
	_controls[key] = button


func _track_button_touch(event: InputEvent, button: Button) -> void:
	# Either half of the emulated pair can arrive first. The touch still
	# captures the GUI target even when the mouse already pressed it.
	if event is InputEventScreenTouch and event.pressed and _touches.has(event.index):
		_touches[event.index] = button


func _release_target() -> void:
	_redraw()
	_sync_process()


func _press_target(key: String) -> void:
	if not _interactive():
		return
	if _onboarding:
		_onboarding.clear_car()
		_sync_process()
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
	if not _interactive() or _returned or not button.visible or button.disabled:
		return
	# An emulated click can hide or disable the target before touch-up.
	if _touches.find_key(button) != null:
		_cancel_button_presses()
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


func _teaches_c01(session: Attempt) -> bool:
	return (not session.completed and not session.route_cleared and session.level.id == 1
		and session.level.get("localId") == "C01" and session.gesture_enabled())


func begin(session: Attempt, announce: bool = true) -> void:
	intro_elapsed = INTRO_DURATION
	_intro_pending = announce and not session.completed
	fail_fx.clear()
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = ""
	_gesture_lamp = ""
	_gesture_played = false
	cancel_gesture()
	_reset_touch_state()
	_stop_audio()
	_channel_poll.reset()
	if session != attempt:
		_guide_restarts.clear()
	attempt = session
	_onboarding = null
	_guide_hud.hide()
	_guide_board.hide()
	_footer_fx.self_modulate.a = 1
	if _teaches_c01(session):
		_onboarding = Onboarding.new()
		_onboarding.check_route(session, session.tracks != session.level.initial)
		if not _guide_vp:
			_guide_vp = _make_local_viewport()
			_guide_sheet = _make_drawing(_paint_guide_sheet, _guide_vp)
		_fit_key.clear()
	elif _guide_vp:
		_release_guide_sheet()
	_sync_channel_configuration()
	_continue_result = true
	_returned = false
	erasing = false
	selected_cell = Vector2i(-1, -1)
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
	_changed_track_keys.clear()
	_append_on_settle = false
	phase = "edit"
	trial_tick = 0
	_trial = {}
	_route_light_serial += 1
	_clock = 0.0
	_paused = false
	motion.stop()
	if attempt.completed:
		_trial = attempt.last_trial.duplicate(true)
		_route_light_serial += 1
		trial_tick = int(_trial.get("ticks", 0))
		_show_completion(true)
	_update_invitation()
	_start_pending_intro()
	show()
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
	if not is_node_ready() or attempt == null or not is_visible_in_tree():
		return
	if not safe.has_area() or size.x <= 0.0 or size.y <= 0.0:
		if _onboarding:
			_fit_key.clear()
			_sync_process()
		return
	var fit_key := [safe, size, _capsule, attempt.level.id]
	if _fit_key == fit_key and not layout.is_empty():
		return
	if _onboarding and _onboarding.sheet:
		_onboarding.resize()
	_fit_key = fit_key
	_stop_gesture()
	cancel_gesture()
	var view := Layout.SMALL if size.y / maxf(1.0, safe.size.x) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / view.x, size.y / view.y)
	var css_scale := WechatPlatform.logical_scale(get_viewport_rect().size)
	var top := 0.0
	if view == Layout.SMALL and PortraitLayout.needs_column(size, safe, css_scale):
		# A low capsule can reach the goal on a short outer screen.
		var content_height := view.y - Layout.COMPACT_GOAL_Y - Layout.BOTTOM_MARGIN
		factor = minf(factor, safe.size.y / content_height)
		top = maxf(0.0, safe.position.y - Layout.COMPACT_GOAL_Y * factor)
	var bottom := ceilf(maxf(0.0, top + size.y - safe.end.y) / factor)
	_canvas.position = Vector2(safe.get_center().x - view.x * factor / 2.0, top)
	_canvas.scale = Vector2.ONE * factor
	_canvas.size = view
	Backdrop.fit_layer(_background, size, _canvas)
	Backdrop.fit_layer(_effects, size, _canvas)
	_board_stage.size = view
	for layer in [_guide_board, _guide_hud, _board_static_view, _board_static, _board_dynamic, _gesture_paint, _ceremony_fg, _hud,
			_goal_view, _goal_fx, _goal_layer, _footer_view, _footer_fx, _gesture_lamp_canvas, _footer_layer, _nav_view, _nav_layer, _return_glint,
			_settled_backdrop_view, _settled_ceremony]:
		layer.size = view
	_underlay.size = view
	_settled_underlay.size = view
	_minimum_hit = Vector2(44, 44) * css_scale / _canvas.get_global_transform_with_canvas().get_scale().abs()
	layout = Layout.build(view, bottom, int(attempt.level.w), int(attempt.level.h), _minimum_hit.y, safe.position.y / factor)
	var nav: Vector2 = layout.nav
	if _capsule.has_area():
		nav.y = clampf(logical(_capsule.get_center()).y, 22.0, layout.goal.position.y - 22.0)
	var nav_unit := Nav.local_unit(_controls.Back, safe)
	Nav.place(_controls.Back, _controls.Settings, nav.x - Nav.FIRST_CENTER_X * nav_unit, nav.y, nav_unit, _capsule)
	_place_hit("Skip", layout.skip)
	_place_hit("Return", layout.return)
	for i in 3:
		_place_hit(["Undo","Hint","Trial"][i], layout.actions[i])
	for i in 3:
		_place_hit("Review%d" % i, layout.actions[i])
	_prepare_dynamic_atlas()
	if _onboarding:
		_onboarding.layout(self, _guide_vp)
		_guide_sheet.size = Onboarding.SHEET
		_guide_sheet.queue_redraw()
		_local_cache_serials.guide += 1
		_queue_local_cache_disable("guide", _local_cache_serials.guide, _guide_vp, _board_static_view)
		_footer_fx_key.clear()
	_refresh()


func _place_hit(key: String, visual: Rect2) -> void:
	var extent := visual.size.max(_minimum_hit)
	target(key).place(Rect2(visual.get_center() - extent * 0.5, extent))


func set_native_capsule(bounds: Rect2) -> void:
	if _capsule == bounds:
		return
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


func _cap_cache_physical_scale(scale: Vector2) -> Vector2:
	var result := Vector2(maxf(1.0, scale.x), maxf(1.0, scale.y))
	if WechatPlatform.is_wechat():
		result.x = minf(result.x, 2.0)
		result.y = minf(result.y, 2.0)
	return result


func release_cache_viewports(release_textures := false) -> void:
	_prewarm_generation += 1
	_prewarm_running = false
	if release_textures:
		_prewarm_done = false
	_prewarm_texture = null
	if is_instance_valid(_prewarm_viewport):
		_prewarm_viewport.queue_free()
	_prewarm_viewport = null
	_release_guide_sheet()
	_local_cache_pending.clear()
	_sync_local_cache_disable_connection()
	_reset_touch_state()
	var regions := {
		"board_static": [_board_static_vp, _board_static, _board_static_view],
		"nav": [_nav_vp, _nav_layer, _nav_view],
		"goal": [_goal_vp, _goal_layer, _goal_view],
		"footer": [_footer_vp, _footer_layer, _footer_view],
		"settled_backdrop": [_settled_backdrop_vp, _settled_ceremony, _settled_backdrop_view],
		"dynamic_atlas": [_dynamic_atlas_vp, _dynamic_atlas_layer, null],
	}
	for entry: Array in regions.values():
		for index in range(1, entry.size()):
			var item: Variant = entry[index]
			if is_instance_valid(item):
				RenderingServer.canvas_item_clear(item.get_canvas_item())
		var viewport := entry[0] as SubViewport
		if is_instance_valid(viewport):
			viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
			viewport.size = Vector2i.ONE
	_board_static_bake_serial += 1
	_settled_backdrop_serial += 1
	for region: String in _local_cache_serials:
		_local_cache_serials[region] = int(_local_cache_serials[region]) + 1
	for layer in [_board_dynamic, _goal_fx, _footer_fx]:
		if is_instance_valid(layer):
			RenderingServer.canvas_item_clear(layer.get_canvas_item())
	_board_static_key.clear()
	_static_additions.clear()
	_nav_key.clear()
	_goal_key.clear()
	_footer_key.clear()
	_goal_fx_key.clear()
	_footer_fx_key.clear()
	_settled_backdrop_key.clear()
	_board_static_bake_rect = Rect2()
	_nav_bake_rect = Rect2()
	_goal_bake_rect = Rect2()
	_footer_bake_rect = Rect2()
	_fit_key.clear()
	if is_instance_valid(art):
		art.invalidate_dynamic_atlas()
		if release_textures:
			art._textures.clear()
			art._bounds.clear()
	if release_textures:
		_sounds.clear()
		if is_instance_valid(motion):
			motion._textures.clear()
			motion._resources_ready = false
			motion._spark = null
			motion._glow = null
			motion._steam = null


func _exit_tree() -> void:
	release_cache_viewports(true)


func _on_visibility_changed() -> void:
	motion.set_suspended(not _interactive())
	if is_visible_in_tree():
		fit(_safe)
	else:
		_stop_gesture()
		_reset_touch_state()
		cancel_gesture()
		release_cache_viewports(false)


func set_active(value: bool) -> void:
	_active = value
	if not is_node_ready():
		return
	if not value:
		_cancel_button_presses()
		_stop_gesture()
		intro_elapsed = INTRO_DURATION
		fail_fx.settle()
		cancel_gesture()
		_reset_touch_state()
		_stop_audio()
		if phase == "run":
			_paused = true
			_clock = 0.0
	else:
		_sync_channel_configuration()
		_start_pending_intro()
		_sync_hint_channel()
	motion.set_suspended(not _interactive())
	_refresh()
	_sync_process()


func set_reduced_motion(value: bool) -> void:
	if reduced != value and _onboarding:
		_guide_board.queue_redraw()
		_guide_hud.queue_redraw()
	reduced = value
	fail_fx.reduced = value
	if value:
		# Reduced mode stops both board clocks, including on replays without a coach.
		_append_on_settle = false
		track_feedback = 0.0
		arrive_glow = 0.0
		_changed_track_keys.clear()
		_stop_gesture()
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


func _paint_ceremony_prewarm(canvas: CanvasItem) -> void:
	if _prewarm_texture != null:
		canvas.draw_texture_rect(_prewarm_texture, Rect2(Vector2.ZERO, Vector2.ONE * 2.0), false, Color(1, 1, 1, 0.004))


func _prewarm_renderer_available() -> bool:
	return DisplayServer.get_name() != "headless"


func _prewarm_wait_post_draw() -> void:
	await RenderingServer.frame_post_draw


func _finish_prewarm(generation: int, viewport: SubViewport, completed: bool) -> void:
	if is_instance_valid(viewport):
		viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		viewport.queue_free()
	if generation != _prewarm_generation:
		return
	_prewarm_running = false
	_prewarm_done = completed
	_prewarm_texture = null
	if _prewarm_viewport == viewport:
		_prewarm_viewport = null


func _prewarm_ceremony_resources() -> void:
	if _prewarm_running or _prewarm_done:
		return
	_prewarm_running = true
	var generation := _prewarm_generation
	if not _prewarm_renderer_available():
		_prewarm_running = false
		_prewarm_done = true
		return
	# A successful simulation makes the ceremony likely. Let its first trial paint
	# finish, then compile once and upload at most one texture per rendered frame.
	await get_tree().process_frame
	if not is_instance_valid(motion) or not _interactive() or generation != _prewarm_generation:
		_finish_prewarm(generation, null, false)
		return
	var viewport := SubViewport.new()
	_prewarm_viewport = viewport
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.size = Vector2i(2, 2)
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(viewport)
	var shader_rect := ColorRect.new()
	shader_rect.size = Vector2.ONE * 2.0
	shader_rect.mouse_filter = MOUSE_FILTER_IGNORE
	var material := ShaderMaterial.new()
	material.shader = Ceremony.THEATRE
	material.set_shader_parameter("logical_size", Vector2.ONE * 2.0)
	material.set_shader_parameter("dusk", 0.38)
	material.set_shader_parameter("age", 0.25)
	material.set_shader_parameter("sky", 1.0)
	shader_rect.material = material
	viewport.add_child(shader_rect)
	var texture_layer := _make_drawing(_paint_ceremony_prewarm, viewport)
	texture_layer.size = Vector2.ONE * 2.0
	for step in range(Ceremony.TEXTURE_ORDER.size() + 1):
		if not _interactive() or generation != _prewarm_generation:
			_finish_prewarm(generation, viewport, false)
			return
		shader_rect.visible = step == 0
		texture_layer.visible = step > 0
		if step > 0:
			_prewarm_texture = motion.prepare_texture(Ceremony.TEXTURE_ORDER[step - 1])
			texture_layer.queue_redraw()
		viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
		await _prewarm_wait_post_draw()
		if is_instance_valid(viewport):
			viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		if generation != _prewarm_generation:
			_finish_prewarm(generation, viewport, false)
			return
	_finish_prewarm(generation, viewport, true)


func _paint_background(canvas: CanvasItem) -> void:
	art.background(canvas, self)


func _paint_background_effects(canvas: CanvasItem) -> void:
	art.background_effects(canvas, self)


func _paint(_canvas: CanvasItem) -> void:
	# `_canvas` remains the public coordinate frame and button parent. Its children
	# own all pixels so an unchanged layer never rebuilds another layer's commands.
	pass


func _paint_board_static(canvas: CanvasItem) -> void:
	if _static_additions.is_empty():
		art.board_static(canvas, self)
	else:
		art.paint_added_tracks(canvas, self, _static_additions, _board_static_key[3])


func _prepare_dynamic_atlas() -> void:
	var physical_scale := _cap_cache_physical_scale(Text.physical_transform(_canvas).get_scale().abs())
	art.prepare_dynamic_atlas(self, _dynamic_atlas_vp, physical_scale)


func _paint_dynamic_atlas(canvas: CanvasItem) -> void:
	art.paint_dynamic_atlas(canvas, self)


func _paint_board_static_view(canvas: CanvasItem) -> void:
	if _board_static_bake_rect.has_area():
		canvas.draw_texture_rect(_board_static_vp.get_texture(), _board_static_bake_rect, false)


func _cache_serial(region: String) -> int:
	match region:
		"board_static":
			return _board_static_bake_serial
		"settled_backdrop":
			return _settled_backdrop_serial
		"dynamic_atlas":
			return art.dynamic_atlas_serial()
	return int(_local_cache_serials.get(region, -1))


func _sync_local_cache_disable_connection() -> void:
	var callback := _disable_local_caches_post_draw
	if _local_cache_pending.is_empty():
		if RenderingServer.frame_post_draw.is_connected(callback):
			RenderingServer.frame_post_draw.disconnect(callback)
	elif not RenderingServer.frame_post_draw.is_connected(callback):
		RenderingServer.frame_post_draw.connect(callback)


func _queue_local_cache_disable(region: String, serial: int, viewport: SubViewport, view: Drawing) -> void:
	_local_cache_pending[region] = {"serial": serial, "viewport": viewport, "view": view}
	_sync_local_cache_disable_connection()


func _disable_local_caches_post_draw() -> void:
	for region: String in _local_cache_pending.keys():
		var pending: Dictionary = _local_cache_pending[region]
		var viewport := pending.viewport as SubViewport
		var view := pending.view as Drawing
		if int(pending.serial) != _cache_serial(region) or not is_instance_valid(viewport) or not is_instance_valid(view):
			_local_cache_pending.erase(region)
			continue
		# frame_post_draw proves this exact UPDATE_ONCE has reached the GPU.
		# Hidden views stay pending; their next visible frame still owns the bake.
		if view.is_visible_in_tree():
			viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
			if region == "board_static":
				viewport.render_target_clear_mode = SubViewport.CLEAR_MODE_ALWAYS
				_static_additions.clear()
			if region == "dynamic_atlas":
				art.complete_dynamic_atlas()
				_board_dynamic.queue_redraw()
				if phase == "result" and not motion.playing:
					_board_static_key.clear()
					_redraw()
			_local_cache_pending.erase(region)
	_sync_local_cache_disable_connection()


func _disable_static_cache_after_draw(serial: int) -> void:
	_queue_local_cache_disable("board_static", serial, _board_static_vp, _board_static_view)


func _paint_board_dynamic(canvas: CanvasItem) -> void:
	art.board_dynamic(canvas, self)


func _paint_ceremony_foreground(canvas: CanvasItem) -> void:
	motion.paint_foreground(canvas, layout.view)


func _paint_settled_backdrop_view(canvas: CanvasItem) -> void:
	canvas.draw_texture_rect(_settled_backdrop_vp.get_texture(), Rect2(Vector2.ZERO, layout.view), false)


func _paint_hud(_canvas: CanvasItem) -> void:
	# Compatibility frame: its children draw the independently cached goal/footer.
	pass


func _paint_goal(canvas: CanvasItem) -> void:
	# Only immutable card, counts and queue art enter the texture cache.
	art.goal_base(canvas, self, 1.0)


func _paint_goal_fx(canvas: CanvasItem) -> void:
	# Intro text and foil retain their commands here without rebuilding the FBO.
	art.goal_dynamic(canvas, self, 1.0)


func _paint_goal_view(canvas: CanvasItem) -> void:
	if _goal_bake_rect.has_area():
		canvas.draw_texture_rect(_goal_vp.get_texture(), _goal_bake_rect, false)


func _footer_view_transform_active() -> bool:
	return motion.playing and not motion.result_visible and motion.skip_alpha() <= 0.001


func _paint_footer(canvas: CanvasItem) -> void:
	art.footer(canvas, self, 1.0 if _footer_view_transform_active() else -1.0, false)


func _release_guide_sheet() -> void:
	if is_instance_valid(_guide_vp):
		_local_cache_pending.erase("guide")
		_sync_local_cache_disable_connection()
		_guide_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
		_guide_vp.size = Vector2i.ONE
		RenderingServer.canvas_item_clear(_guide_sheet.get_canvas_item())


func _paint_guide_sheet(canvas: Drawing) -> void:
	if _onboarding:
		_onboarding.bake(canvas, self)


func _paint_guide_board(canvas: Drawing) -> void:
	if _onboarding:
		_onboarding.paint_board(canvas, self)


func _paint_guide_hud(canvas: Drawing) -> void:
	if _onboarding:
		_onboarding.paint_hud(canvas, self)


func _sync_onboarding(delta := 0.0) -> void:
	if not _onboarding or not _onboarding.sheet:
		return
	var was_tapping := _onboarding.launch_hand
	var was_launch := _onboarding.launch_alpha > 0
	var was_drawing := _guide_board.visible
	var was_visible := _guide_hud.visible
	_onboarding.sync(self, delta)
	_guide_board.visible = _onboarding.track_alpha > 0
	_guide_hud.visible = _guide_board.visible or _onboarding.launch_alpha > 0 or _onboarding.car_left > 0
	# Static reduced marks need no repeat draw while awaiting the next pose.
	if _guide_board.visible and (not reduced or not was_drawing):
		_guide_board.queue_redraw()
	if _guide_hud.visible and (not reduced or not was_visible or was_drawing != _guide_board.visible
			or _onboarding.car_left > 0 or was_launch != (_onboarding.launch_alpha > 0)
			or was_tapping != _onboarding.launch_hand):
		_guide_hud.queue_redraw()
	_footer_fx.self_modulate.a = 1 - smoothstep(0, 0.35, _onboarding.launch_alpha) if _onboarding.dims_note else 1.0


func _paint_footer_fx(canvas: Drawing) -> void:
	if _onboarding and _onboarding.sheet and note_lines()[0] == Onboarding.NOTE:
		_onboarding.stamp(canvas, Onboarding.NOTE_TILE, layout.guide.get_center())
		return
	art.footer_notes(canvas, self, 1.0 if _footer_view_transform_active() else -1.0)


func _paint_footer_view(canvas: CanvasItem) -> void:
	if _footer_bake_rect.has_area():
		canvas.draw_texture_rect(_footer_vp.get_texture(), _footer_bake_rect, false)


func _paint_navigation_view(canvas: CanvasItem) -> void:
	if _nav_bake_rect.has_area():
		canvas.draw_texture_rect(_nav_vp.get_texture(), _nav_bake_rect, false)


func _paint_navigation(canvas: CanvasItem) -> void:
	canvas.draw_set_transform(-_nav_bake_rect.position)
	art.navigation(canvas, self)


func _glint_now_msec() -> int:
	return Time.get_ticks_msec()


func return_glint_active() -> bool:
	return (is_instance_valid(motion) and phase == "result" and motion.result_visible
		and motion.return_enabled and not motion.playing and _interactive() and not _returned
		and not reduced and is_instance_valid(target("Return")) and not target("Return").is_pressed())


func _glint_effective_clock() -> float:
	if not _glint_was_active or _glint_last_msec < 0:
		return _glint_clock
	return _glint_clock + maxi(0, _glint_now_msec() - _glint_last_msec) / 1000.0


func return_glint_sweeping() -> bool:
	return return_glint_active()


func return_glint_alpha() -> float:
	return smoothstep(0.0, GLINT_FADE, _glint_effective_clock())


func _rebuild_return_glint_path() -> void:
	_glint_mesh.rebuild(layout.return)


func _paint_return_glint(canvas: CanvasItem) -> void:
	if return_glint_active():
		_glint_mesh.paint(canvas, _glint_effective_clock())


func _sync_return_glint() -> void:
	if not is_instance_valid(_return_glint) or not is_instance_valid(motion):
		return
	var now := _glint_now_msec()
	var active := return_glint_active()
	if not active:
		_glint_epoch_msec = -1
		_glint_last_msec = now
		_glint_clock = 0.0
		_glint_was_active = false
		_return_glint.visible = false
		return
	if not _glint_was_active or _glint_epoch_msec < 0:
		_glint_epoch_msec = now
		_glint_last_msec = now
		_glint_clock = 0.0
	else:
		_glint_clock += maxi(0, now - _glint_last_msec) / 1000.0
		_glint_last_msec = now
	_glint_was_active = true
	_return_glint.visible = true
	_return_glint.queue_redraw()


func _cache_vp_size(rect: Rect2, physical_scale: Vector2) -> Vector2i:
	return Vector2i(maxi(1, ceili(rect.size.x * physical_scale.x)),
		maxi(1, ceili(rect.size.y * physical_scale.y)))


func _update_local_cache(region: String, rect: Rect2, vp_size: Vector2i) -> void:
	var viewport: SubViewport
	var painter: Drawing
	var view: Drawing
	match region:
		"nav":
			viewport = _nav_vp
			painter = _nav_layer
			view = _nav_view
			_nav_bake_rect = rect
		"goal":
			viewport = _goal_vp
			painter = _goal_layer
			view = _goal_view
			_goal_bake_rect = rect
		"footer":
			viewport = _footer_vp
			painter = _footer_layer
			view = _footer_view
			_footer_bake_rect = rect
	if viewport == null:
		return
	viewport.size = vp_size
	var ratio := Vector2(vp_size) / rect.size
	# Keep the navigation painter visible when both keys sit left of the board.
	var origin := Vector2.ZERO if region == "nav" else -rect.position * ratio
	viewport.canvas_transform = Transform2D(0.0, ratio, 0.0, origin)
	painter.queue_redraw()
	view.queue_redraw()
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	_local_cache_serials[region] += 1
	_disable_local_cache_after_draw(region, int(_local_cache_serials[region]))


func _disable_local_cache_after_draw(region: String, serial: int) -> void:
	var viewport := get("_" + region + "_vp") as SubViewport
	var view := get("_" + region + "_view") as Drawing
	_queue_local_cache_disable(region, serial, viewport, view)


func _button_states() -> Array:
	var states: Array = []
	for key: String in _controls:
		var button := target(key)
		states.append([key, button.visible, button.disabled, button.is_pressed()])
	return states


func _hud_state_key() -> Array:
	var stamp_time := -1.0
	if motion.playing and motion.result_visible and motion.time < motion.seal_contact_at() + 0.16:
		stamp_time = motion.time
	var hud_alpha := 1.0 if _footer_view_transform_active() else motion.hud_alpha()
	# Edit counts belong to the goal and note layers. The footer still owns
	# the hint label and button states, including the first and last undo.
	var editing := phase == "edit"
	return [layout.view, layout.compact, attempt.level.id, phase, trial_tick, _paused,
		arrivals().size(), 0 if editing else attempt.tracks.size(), budget_shortfall(),
		hint_label() if editing else "",
		fail_fx.elapsed if phase == "failure" else 0.0,
		ambient if phase == "failure" else 0.0,
		reject_flash if reject_flash > 0.0 else 0.0,
		_button_states(), _continue_result, _returned,
		hud_alpha, motion.result_visible, motion.receipt_offset(),
		motion.seal_visible(), motion.return_alpha(), motion.skip_alpha(),
		motion.return_sheen_strength(), stamp_time]


func _goal_state_key() -> Array:
	return [layout.view, layout.compact, layout.goal, attempt.level.id, phase, arrivals(), reduced,
		fail_fx.elapsed if phase == "failure" else 0.0,
		ambient if phase == "failure" else 0.0,
		reject_flash if reject_flash > 0.0 else 0.0]


func _settled_backdrop_active() -> bool:
	return phase == "result" and not motion.playing and not reduced and motion._dusk > 0.0001


func _sync_settled_backdrop(active: bool, physical_scale: Vector2) -> void:
	_settled_backdrop_view.visible = active
	_ceremony_fg.visible = not active
	_board_dynamic.visible = not active
	if not active:
		if _settled_backdrop_vp.size != Vector2i.ONE or not _settled_backdrop_key.is_empty():
			_settled_backdrop_serial += 1
			_settled_backdrop_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
			_settled_backdrop_vp.size = Vector2i.ONE
			_settled_backdrop_key.clear()
		return
	_underlay.visible = false
	motion.sync_underlay(_settled_underlay, layout.view)
	var view: Vector2 = layout.view
	var vp_size := Vector2i(maxi(1, ceili(view.x * physical_scale.x * 0.5)),
		maxi(1, ceili(view.y * physical_scale.y * 0.5)))
	var key := [view, vp_size, motion.tier, motion.time, motion._dusk]
	if _settled_backdrop_key == key:
		return
	_settled_backdrop_key = key
	_settled_backdrop_vp.size = vp_size
	var ratio := Vector2(vp_size) / view
	_settled_backdrop_vp.canvas_transform = Transform2D(0.0, ratio, 0.0, Vector2.ZERO)
	_settled_underlay.size = view
	_settled_ceremony.size = view
	_settled_ceremony.queue_redraw()
	_settled_backdrop_view.queue_redraw()
	_settled_backdrop_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	_settled_backdrop_serial += 1
	_disable_settled_backdrop_after_draw(_settled_backdrop_serial)


func _disable_settled_backdrop_after_draw(serial: int) -> void:
	_queue_local_cache_disable("settled_backdrop", serial, _settled_backdrop_vp, _settled_backdrop_view)


func _added_tracks(next_key: Array) -> Dictionary:
	# Only a completed bake with the changed cells already absent can be reused.
	if not _append_on_settle or track_feedback > 0.0 or _board_static_key.is_empty() \
			or _local_cache_pending.has("board_static") or next_key[5]:
		return {}
	var previous: Dictionary = _board_static_key[3]
	var unchanged := next_key.duplicate()
	unchanged[3] = previous
	# At natural settlement the replacement flag falls, but the backing
	# surface, stable masks and all other key fields must still match.
	unchanged[4] = _board_static_key[4]
	if unchanged != _board_static_key:
		return {}
	var remaining := previous.duplicate()
	var added := {}
	var tracks: Dictionary = next_key[3]
	for key: String in tracks:
		if remaining.has(key):
			if remaining[key] != tracks[key]:
				return {}
			remaining.erase(key)
			continue
		# AA ends overlap at a joint. Appending an endpoint that used to
		# precede its stable neighbour would reverse their blend order (C35).
		if not remaining.is_empty():
			var xy := key.split(",")
			var cell := Vector2i(int(xy[0]), int(xy[1]))
			for d in 4:
				if (int(tracks[key]) & (1 << d)) and remaining.has(Model._key(cell + Model.STEPS[d])):
					return {}
		added[key] = tracks[key]
	return added if remaining.is_empty() else {}


func _redraw() -> void:
	if attempt == null or layout.is_empty() or not is_visible_in_tree():
		return
	var tracks_hash := hash(attempt.tracks)
	var rail_mask_key := [attempt.level.id, tracks_hash]
	if _rail_mask_key != rail_mask_key:
		_rail_mask_key = rail_mask_key
		_rail_mask_cache.clear()
	motion.sync_underlay(_underlay, layout.view)
	var zoom := motion.board_scale()
	var center: Vector2 = layout.well.get_center()
	_board_stage.scale = Vector2.ONE * zoom
	_board_stage.position = center * (1.0 - zoom) + Vector2(0, motion.board_lift()) + motion.shake_offset()
	var background_key := [layout.view, layout.compact]
	if _background_key != background_key:
		_background_key = background_key
		_background.queue_redraw()
	var effects_key := [layout.view, layout.compact, ambient, motion.electrify()]
	if _effects_key != effects_key:
		_effects_key = effects_key
		_effects.queue_redraw()
	var bake_rect: Rect2 = layout.well.grow(4.0)
	var physical_scale := _cap_cache_physical_scale(Text.physical_transform(_canvas).get_scale().abs())
	var settled_backdrop := _settled_backdrop_active()
	_sync_settled_backdrop(settled_backdrop, physical_scale)
	var vp_size := Vector2i(maxi(1, ceili(bake_rect.size.x * physical_scale.x)),
		maxi(1, ceili(bake_rect.size.y * physical_scale.y)))
	var settled_static := phase == "result" and not motion.playing and motion.result_visible and motion.return_enabled
	# During the fade the dynamic layer owns the changed cells. Pure additions
	# therefore leave the static layer untouched until they settle.
	var stable := attempt.tracks
	var replacing := false
	if track_feedback > 0.0:
		stable = stable.duplicate()
		for key in _changed_track_keys:
			stable.erase(key)
			replacing = replacing or track_before.has(key)
	var static_key := [attempt.level.id, layout.grid, layout.cell, stable,
		replacing, settled_static, bake_rect, vp_size, art.dynamic_atlas_serial() if settled_static else 0]
	if _board_static_key != static_key:
		_static_additions = _added_tracks(static_key)
		_board_static_vp.render_target_clear_mode = (SubViewport.CLEAR_MODE_ALWAYS
			if _static_additions.is_empty() else SubViewport.CLEAR_MODE_NEVER)
		_board_static_key = static_key
		_board_static_key[3] = stable.duplicate()
		_board_static_bake_rect = bake_rect
		_board_static_vp.size = vp_size
		var ratio := Vector2(vp_size) / bake_rect.size
		_board_static_vp.canvas_transform = Transform2D(0.0, ratio, 0.0, -bake_rect.position * ratio)
		_board_static.queue_redraw()
		_board_static_view.queue_redraw()
		_board_static_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		_board_static_bake_serial += 1
		_disable_static_cache_after_draw(_board_static_bake_serial)
	if not settled_backdrop:
		_board_dynamic.queue_redraw()
	var ceremony_key := [layout.view, motion.playing, motion._natural_finish,
		motion.time if motion.playing else 0.0,
		motion._ambient if motion._natural_finish else 0.0,
		motion._reduced, motion._suspended]
	if not settled_backdrop and _ceremony_key != ceremony_key:
		_ceremony_key = ceremony_key
		_ceremony_fg.queue_redraw()
	var hud_alpha := motion.hud_alpha()
	var goal_rect: Rect2 = layout.goal.grow(6.0)
	var goal_vp_size := _cache_vp_size(goal_rect, physical_scale)
	var goal_key := _goal_state_key() + [goal_vp_size]
	_goal_view.visible = hud_alpha > 0.001
	_goal_view.modulate.a = hud_alpha
	_goal_view.position = Vector2(0.0, -36.0 * (1.0 - hud_alpha))
	_goal_fx.visible = _goal_view.visible
	_goal_fx.modulate.a = hud_alpha
	_goal_fx.position = _goal_view.position
	var goal_fx_key := [layout.view, layout.compact, layout.goal, attempt.level.id,
		attempt.level.title, attempt.level.get("trialLabel", ""), arrivals().size(), reduced,
		attempt.tracks.size(), budget_shortfall(), reject_flash if budget_shortfall() > 0.0 else 0.0,
		intro_elapsed if intro_active else INTRO_DURATION]
	if _goal_fx_key != goal_fx_key:
		_goal_fx_key = goal_fx_key
		_goal_fx.queue_redraw()
	if _goal_key != goal_key:
		_goal_key = goal_key
		_update_local_cache("goal", goal_rect, goal_vp_size)

	var footer_rect: Rect2 = layout.tray
	for rect: Rect2 in [layout.guide, layout.receipt, layout.return, layout.skip]:
		footer_rect = footer_rect.merge(rect)
	footer_rect.size.y += 24.0
	footer_rect = footer_rect.grow(6.0)
	var footer_vp_size := _cache_vp_size(footer_rect, physical_scale)
	var footer_key := _hud_state_key() + [footer_rect, footer_vp_size]
	var footer_gpu_transform := _footer_view_transform_active()
	_footer_view.position = Vector2(0.0, 36.0 * (1.0 - hud_alpha)) if footer_gpu_transform else Vector2.ZERO
	_footer_view.modulate.a = hud_alpha if footer_gpu_transform else 1.0
	_footer_view.visible = not (hud_alpha <= 0.001 and not motion.result_visible
		and phase != "pending_save" and motion.skip_alpha() <= 0.001)
	_footer_fx.position = _footer_view.position
	_footer_fx.modulate.a = _footer_view.modulate.a
	_footer_fx.visible = _footer_view.visible and (phase in ["edit", "failure", "run"] or (motion.playing and motion.time < .24))
	var footer_fx_key := [layout.view, layout.compact, layout.guide, phase, note_lines(), hint_layer,
		reduced, fail_fx.elapsed if phase == "failure" else 0.0]
	if _footer_fx_key != footer_fx_key:
		_footer_fx_key = footer_fx_key
		_footer_fx.queue_redraw()
	if _footer_key != footer_key:
		_footer_key = footer_key
		_update_local_cache("footer", footer_rect, footer_vp_size)

	var nav_rect := Nav.visual_rect(_controls.Back).merge(Nav.visual_rect(_controls.Settings))
	nav_rect = nav_rect.merge(_controls.Back.get_rect()).merge(_controls.Settings.get_rect()).grow(4.0)
	var nav_vp_size := _cache_vp_size(nav_rect, physical_scale)
	var nav_key := [layout.view, layout.compact, nav_rect, nav_vp_size,
		_controls.Back.is_pressed(), _controls.Settings.is_pressed()]
	if _nav_key != nav_key:
		_nav_key = nav_key
		_update_local_cache("nav", nav_rect, nav_vp_size)
	_rebuild_return_glint_path()
	_sync_return_glint()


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


func _interactive() -> bool:
	# Boot owns _active. A standalone board also receives the two OS signals independently.
	return _active and _gesture_focused and not _gesture_paused and is_visible_in_tree()


func _sync_process(guide_delta := 0.0) -> void:
	_sync_onboarding(guide_delta)
	set_process(_interactive() and (_has_board_motion() or dizzy_ambient_active() or return_glint_active()))


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	var editing := phase in ["edit", "failure"]
	var disabled := not _interactive()
	for key in ["Back", "Settings"]:
		target(key).visible = true
		target(key).disabled = disabled or _returned or (phase == "result" and not motion.return_enabled)
	for key in ["Undo", "Hint", "Trial"]:
		target(key).visible = editing
		target(key).disabled = disabled or (key == "Undo" and attempt.history.is_empty())
	target("HintClose").visible = editing and (_hint_note_visible() if attempt.gesture_enabled() else hint_can_deepen())
	target("HintClose").disabled = disabled
	_place_hit("Hint", hint_action_rect(false))
	_place_hit("HintClose", hint_action_rect(true))
	target("Hint").accessibility_name = hint_label()
	target("Trial").accessibility_name = "返回改轨" if phase == "failure" else "试运行"
	var actions := review_actions()
	for i in 3:
		var button := target("Review%d" % i)
		button.visible = phase == "run" and (i != 1 or _paused)
		button.disabled = disabled
		if button.visible:
			_place_hit("Review%d" % i, layout.actions[i])
			button.accessibility_name = actions[i]
	target("Skip").visible = motion.skip_enabled
	target("Skip").disabled = disabled
	target("Return").visible = motion.return_enabled or phase == "pending_save"
	target("Return").disabled = disabled or _returned
	target("Return").accessibility_name = return_label()
	_update_lamp()
	_redraw()
	_sync_process()


func _process(delta: float) -> void:
	if not _interactive() or attempt == null:
		return
	_sync_return_glint()
	var guide_delta := maxf(0, delta - (INTRO_DURATION - intro_elapsed))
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
	if track_feedback <= 0.0 and not _changed_track_keys.is_empty():
		_changed_track_keys.clear()
	reject_flash = maxf(0.0, reject_flash - delta / 0.36)
	if _feedback_time > 0.0:
		# Only the part of the expiry frame after the message belongs to the coach.
		if _onboarding and not _feedback.is_empty():
			guide_delta = maxf(0, guide_delta - _feedback_time)
		_feedback_time = maxf(0.0, _feedback_time - delta)
		if _feedback_time == 0.0:
			_feedback = ""
			_instant_error.clear()
			redraw = true
	advance_trial(delta)
	if redraw:
		_redraw()
	if track_feedback <= 0.0:
		_append_on_settle = false
	if _replay_breathing():
		_gesture_lamp_canvas.queue_redraw()
	_sync_process(guide_delta)


func _editable() -> bool:
	return _interactive() and phase in ["edit", "failure"] and not _returned


func _input(event: InputEvent) -> void:
	if _canceling_button_touch:
		return
	# Physical mouse and fingers share ownership, using the same IDs as _pointer.
	# An emulated mouse click belongs to the touch already counted by WebKit.
	var id := NO_POINTER
	if event is InputEventScreenTouch:
		id = event.index
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.device != InputEvent.DEVICE_ID_EMULATION:
			id = -1
		elif _interactive() and not _returned:
			# After suspension an orphan mouse-up must not activate a new touch.
			# WebKit can legitimately finish a paired click before the touch lifts.
			if _touches.has(-1) or _touch_blocked or _pointer != NO_POINTER \
					or (not event.pressed and not _emulated_mouse_down and not _touches.is_empty()):
				get_viewport().set_input_as_handled()
				return
			_emulated_mouse_down = event.pressed and not event.canceled
	# A GUI action can change phase before the physical release arrives.
	if id != NO_POINTER and (not event.pressed or event.canceled):
		# An old device can release after focus returns. It cannot finish a
		# different physical press, even if both hit the same GUI button.
		if not _touches.is_empty() and not _touches.has(id):
			get_viewport().set_input_as_handled()
			return
		if _returned_on_press and _touches.has(id):
			# The return already ran on down. A drag may end without pressed.
			Target.cancel_press(target("Trial"))
			_returned_on_press = false
		_emulated_mouse_down = false
		_touches.erase(id)
		if _touch_blocked and _touches.is_empty():
			_touch_blocked = false
			_sync_process()
	if layout.is_empty() or not _interactive() or _returned:
		return
	if id != NO_POINTER and event.pressed and not event.canceled:
		_touches[id] = null
		if _touch_blocked or _touches.size() > 1 or (_pointer != NO_POINTER and id != _pointer):
			_touch_blocked = true
			_cancel_button_presses()
			cancel_gesture()
			get_viewport().set_input_as_handled()
			return
	if not _editable():
		return
	# _input precedes GUI button signals. Preserve the return button's current
	# visible positions until button_down; every other usable press settles now.
	if (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.pressed:
		if attempt.gesture_enabled():
			# Stop only presentation. Normal grid/GUI dispatch below receives this same press.
			var had_hint := _gesture_paint.visible or not _gesture_copy.is_empty()
			_hint_step.clear()
			_gesture_copy = ""
			_stop_gesture()
			if had_hint:
				_refresh()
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
		if event.pressed and not event.canceled:
			if layout.grid.has_point(logical(event.position)):
				_start_stroke(event.index, logical(event.position))
				get_viewport().set_input_as_handled()
		else:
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
	if _onboarding:
		_onboarding.press(_stroke[0])
	_started_selected = _stroke[0] == selected_cell and _editable_rail(selected_cell)
	_update_preview()


func _editable_rail(cell: Vector2i) -> bool:
	return attempt.tracks.has(Model._key(cell))


func _connected_rail(a: Vector2i, b: Vector2i) -> bool:
	var d := Model.STEPS.find(b - a)
	return d >= 0 and _editable_rail(a) and _editable_rail(b) and (int(attempt.tracks[Model._key(a)]) & (1 << d)) != 0 and (int(attempt.tracks[Model._key(b)]) & (1 << ((d + 2) % 4))) != 0


func _clip_to_grid(point: Vector2) -> Vector2:
	var grid: Rect2 = layout.grid
	# Clip along the drag ray so overshoot into an edge cell still enters it,
	# while lateral drift outside the grid never slides into a neighbour cell.
	var min_p := grid.position + Vector2.ONE * 0.01
	var max_p := grid.end - Vector2.ONE * 0.01
	var delta := point - _stroke_point
	var t := 1.0
	if delta.x < 0.0:
		t = minf(t, (min_p.x - _stroke_point.x) / delta.x)
	elif delta.x > 0.0:
		t = minf(t, (max_p.x - _stroke_point.x) / delta.x)
	if delta.y < 0.0:
		t = minf(t, (min_p.y - _stroke_point.y) / delta.y)
	elif delta.y > 0.0:
		t = minf(t, (max_p.y - _stroke_point.y) / delta.y)
	return (_stroke_point + delta * clampf(t, 0.0, 1.0)).clamp(min_p, max_p)


func _trace_to(point: Vector2) -> void:
	if _pointer == NO_POINTER:
		return
	_stroke_distance = maxf(_stroke_distance, point.distance_to(_stroke_start))
	if _stroke_distance < 8.0 * _minimum_hit.x / 44.0:
		return
	var outside: bool = not layout.grid.has_point(point)
	if outside:
		point = _clip_to_grid(point)
	_dragging = true
	var src: Vector2i = _stroke.back()
	var dst := _cell_at(point)
	var offset: Vector2 = layout.grid.position
	var cell: float = layout.cell
	var rim := 4.0 * _minimum_hit.x / 44.0
	if _ambiguous:
		# Only a return to the last confirmed cell can resume a corner crossing.
		if Rect2(offset + Vector2(src) * cell, Vector2.ONE * cell).grow(-rim).has_point(point):
			_ambiguous = false
			_stroke_point = point
			_update_preview()
		return
	if src == dst:
		_stroke_point = point
		return
	# On a straight drag only the crossed edge needs a margin. A sample just
	# inside the next cell still completes every cell traversed before it.
	var straight := src.x == dst.x or src.y == dst.y
	if straight:
		var inside := point - Vector2((dst - src).sign()) * rim
		var entered := _cell_at(inside)
		if entered == src:
			return
		if entered != dst:
			dst = entered
			point = inside
	# A clipped endpoint always lies on the rim. Check the segment below
	# before accepting any prefix of a diagonal stroke that left the grid.
	elif not outside and not Rect2(offset + Vector2(dst) * cell, Vector2.ONE * cell).grow(-rim).has_point(point):
		return
	var movement := point - _stroke_point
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
			return
		if tx < ty:
			src.x += direction.x
		else:
			src.y += direction.y
		if not straight and not _segment_reaches_core(_stroke_point, point, src):
			_ambiguous = true
			_stroke_result = {"ok": false, "reason": "划到格子中间试试。", "cell": src}
			preview.clear()
			_refresh()
			return
		# Treat a short follow-through into a closed port as ending at the
		# junction. This also covers a release that crossed both cells at once.
		if straight and src == dst and _overruns_junction(_stroke.size() - 1, src):
			var step := Vector2(src - _stroke[-1])
			var past := (point - cell_center(_stroke[-1])).dot(step) - cell * 0.5
			var limit := cell * 0.25
			if past < limit or is_equal_approx(past, limit):
				# Keep the next segment's origin inside the confirmed grid cell.
				point -= step * (past + rim)
				break
		if _stroke.size() == 1 and _started_selected:
			erasing = _connected_rail(_stroke[0], src)
		_add_cell(src)
	_stroke_point = point
	_update_preview()


# A diagonal sample must pass through each intermediate cell, not cut its corner.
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


func _junction_input_key(index: int) -> String:
	if erasing or index < 1:
		return ""
	var key := Model._key(_stroke[index])
	if not attempt.level.junctions.has(key):
		return ""
	var port := Model.STEPS.find(_stroke[index - 1] - _stroke[index])
	return key if Model.NAMES[port] in attempt.level.junctions[key].inputs else ""


func _overruns_junction(index: int, next: Vector2i) -> bool:
	var key := _junction_input_key(index)
	if key.is_empty():
		return false
	var step := next - _stroke[index]
	if step != _stroke[index] - _stroke[index - 1]:
		return false
	return (Model._fixed_mask(attempt.level, key) & (1 << Model.STEPS.find(step))) == 0


func preview_junction() -> String:
	if not _stroke_result.get("changed", false):
		return ""
	return _junction_input_key(_stroke.size() - 1)


func _update_preview() -> void:
	# A drag rewound to its origin changes no cells. A stationary second tap still cuts one.
	var cut := erasing and (not _dragging or _stroke.size() > 1)
	_stroke_result = attempt.preview_stroke(_stroke, cut)
	if not erasing and _stroke_result.code == "fixed":
		var index := _stroke.find(cell_of(_stroke_result.cell))
		if index + 1 < _stroke.size() and _overruns_junction(index, _stroke[index + 1]):
			_stroke_result.code = "junction_overrun"
			_stroke_result.reason = "划过头了，下次在金色圆心松手。"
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
	_trace_to(point)
	if _pointer == NO_POINTER:
		return
	var start := _stroke[0]
	# Repeated drags still explain the car. A tap begun during its bubble
	# can select the silver rail underneath.
	if _onboarding and phase == "edit" and start in Onboarding.CARS and not _editable_rail(selected_cell) \
			and not _stroke_result.get("changed", false):
		if _dragging or start != _onboarding.car or not _editable_rail(start):
			_feedback = ""
			_feedback_time = 0.0
			_onboarding.explain(start)
			cancel_gesture()
			return
		_onboarding.clear_car()
	if not _dragging:
		if _started_selected:
			# Below the threshold, brushing a neighbouring cell still removes only
			# the selected starting cell, never the neighbour.
			erasing = true
			_stroke.assign([start])
			_update_preview()
		elif layout.grid.has_point(point) and _cell_at(point) == start:
			selected_cell = start if _editable_rail(start) else Vector2i(-1, -1)
			if phase == "edit":
				_feedback = ""
				_feedback_time = 0.0
			cancel_gesture()
			return
		else:
			cancel_gesture()
			return
	elif _stroke.size() == 1 and not _ambiguous:
		cancel_gesture()
		return
	if _stroke_result.get("ok", false):
		var before := attempt.tracks.duplicate()
		var result := attempt.apply_stroke(_stroke, erasing)
		if result.get("changed", false):
			track_before = before
			_on_edit(not erasing)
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
	_feedback_time = 1.8 if phase == "failure" or _rejected_shortfall > 0 or _onboarding != null else 0.0
	var point: Variant = result.get("cell")
	_instant_error = [point] if point != null and (point is Vector2i or (point is Array and point.size() == 2)) else []
	reject_flash = 1.0
	_play_sound("convoy_reject")
	_refresh()


func _cancel_button_presses() -> void:
	_emulated_mouse_down = false
	_returned_on_press = false
	for button: Button in _controls.values():
		Target.cancel_press(button)
	# A disabled button misses touch-up and keeps its internal touch index.
	# Release GUI capture before disabling it, without lifting the real finger.
	for id: int in _touches:
		if _touches[id] == null:
			continue
		_touches[id] = null
		var cancel := InputEventScreenTouch.new()
		cancel.index = id
		cancel.canceled = true
		cancel.position = Vector2(-10000, -10000)
		_canceling_button_touch = true
		get_viewport().push_input(cancel, true)
		_canceling_button_touch = false


func _reset_touch_state() -> void:
	_emulated_mouse_down = false
	_returned_on_press = false
	_touches.clear()
	_touch_blocked = false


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
	var old_id := attempt.attempt_id
	if attempt.undo():
		if attempt.completed:
			begin(attempt, false)
			_play_sound("convoy_lay_rail")
			return
		if _onboarding and attempt.attempt_id != old_id and _guide_restarts.has(attempt.attempt_id):
			_onboarding.restore_steps(_guide_restarts[attempt.attempt_id])
			_guide_restarts.erase(attempt.attempt_id)
		cancel_gesture()
		phase = "edit"
		track_before = old
		_on_edit()
		_play_sound("convoy_lay_rail")
		_refresh()


func _on_edit(laid := false) -> void:
	if _onboarding:
		_onboarding.check_route(attempt, laid)
	_settle_intro()
	fail_fx.clear()
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = ""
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
	_route_light_serial += 1
	_feedback = ""
	_instant_error.clear()
	# An interrupted edit may have exactly the same stable cells as its
	# predecessor. Invalidate even in that case, including undo followed by redo.
	_append_on_settle = laid and track_feedback <= 0.0 and not _local_cache_pending.has("board_static")
	if track_feedback > 0.0:
		_board_static_key.clear()
	_changed_track_keys.clear()
	for key: String in track_before:
		if not attempt.tracks.has(key):
			_append_on_settle = false
		if int(track_before[key]) != int(attempt.tracks.get(key, 0)):
			_changed_track_keys[key] = true
	for key: String in attempt.tracks:
		if int(attempt.tracks[key]) != int(track_before.get(key, 0)):
			_changed_track_keys[key] = true
	track_feedback = 0.0 if reduced else 1.0
	_update_invitation()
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
	# Cutting marks belong to a tap selection, not to a new rail being drawn.
	if not _editable_rail(selected_cell) or (_pointer != NO_POINTER and (not _started_selected or _dragging)):
		return seams
	var mask := 0
	for d in 4:
		if _connected_rail(selected_cell, selected_cell + Model.STEPS[d]):
			mask |= 1 << d
	if mask:
		seams[Model._key(selected_cell)] = mask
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
	if _rail_mask_cache.has(cell):
		return int(_rail_mask_cache[cell])
	var index := "%d,%d" % [cell.x, cell.y]
	var mask := 0
	if not attempt.level.junctions.has(index):
		mask = int(attempt.level.get("stops", {}).get(index, attempt.level.fixed.get(index, attempt.tracks.get(index, 0))))
	_rail_mask_cache[cell] = mask
	return mask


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
	if _onboarding:
		_onboarding.launched = true
	_settle_intro()
	fail_fx.clear()
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = ""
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
	var started := Time.get_ticks_usec()
	_trial = attempt.trial()
	var resolved := Time.get_ticks_usec()
	_route_light_serial += 1
	phase = "run"
	_ui_click()
	trial_tick = 0
	_clock = 0.0
	_paused = false
	_refresh()
	if _trial.get("status") == "success":
		if WechatPlatform.is_wechat():
			WechatPlatform.report("station_action", {"action": "convoy_trial", "resolveMs": (resolved - started) / 1000.0,
				"setupMs": (Time.get_ticks_usec() - resolved) / 1000.0})
		_prewarm_ceremony_resources.call_deferred()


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
			art.prepare_failure(self)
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
	# Retire playback actions, but keep their physical owners until release.
	_cancel_button_presses()
	_stop_audio()
	if attempt.completion_receipt().is_empty():
		phase = "pending_save"
		motion.stop()
	else:
		phase = "result"
		var tier := "C" if not attempt.first_clear else ("B" if attempt.level.ceremony_tier == "grand" else "A")
		motion.start(tier, _trial.get("arrivals", attempt.level.order), reduced or restored)
		progress_changed.emit()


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
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = ""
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
	_route_light_serial += 1
	_clock = 0.0
	trial_tick = 0
	_paused = false
	_refresh()


func diagnosis_marks() -> Array:
	if _pointer != NO_POINTER and not _stroke_result.get("ok", true):
		var cell: Variant = _stroke_result.get("cell")
		if cell is Vector2i or (cell is Array and cell.size() == 2):
			return [cell]
	if phase == "edit" and _pointer == NO_POINTER and reject_flash > 0.0:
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
	if attempt != null and attempt.gesture_enabled():
		return false
	return _hint_retry_layer > 0 or (hint_layer in [1, 2] and not _hint_close_next)


func hint_action_rect(close: bool) -> Rect2:
	var box: Rect2 = layout.actions[1]
	if attempt != null and attempt.gesture_enabled():
		if close:
			var width := minf(56.0, box.size.x)
			return Rect2(Vector2(layout.guide.end.x - width, layout.guide.get_center().y), Vector2(width, 0)).grow_individual(0, _minimum_hit.y * 0.5, 0, _minimum_hit.y * 0.5)
		return box
	if hint_can_deepen():
		var gap := 8.0 * _minimum_hit.x / 44.0
		box.size.x = (box.size.x - gap) * 0.5
		if close:
			box.position.x += box.size.x + gap
	return box


func hint_label() -> String:
	if attempt != null and attempt.gesture_enabled():
		return "提示"
	if _hint_retry_layer > 0:
		return "重试"
	if _hint_close_next or hint_layer >= 3:
		return "收起"
	if hint_layer == 0 and attempt.playtest_hints_enabled():
		return "提示%d" % attempt.playtest_hints_remaining()
	return "继续" if hint_layer > 0 else "提示"


func _open_hint() -> void:
	if _onboarding:
		_onboarding.clear_car()
	_settle_intro()
	_rejected_shortfall = 0
	fail_fx.settle()
	if phase not in ["edit", "failure"]:
		return
	cancel_gesture()
	if attempt.gesture_enabled():
		_ui_click()
		_request_gesture_hint()
	elif _hint_close_next or hint_layer >= 3:
		_close_hint()
	else:
		_show_hint(_hint_retry_layer if _hint_retry_layer > 0 else hint_layer + 1)


func _close_hint() -> void:
	if attempt != null and attempt.gesture_enabled():
		if not _hint_note_visible() and not _gesture_paint.visible:
			return
		_ui_click()
		_stop_gesture()
		_hint_step.clear()
		_gesture_copy = ""
		_refresh()
		return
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


func _hint_note_visible() -> bool:
	return attempt != null and attempt.gesture_enabled() and not _gesture_copy.is_empty() and phase in ["edit", "failure"]


func _gesture_state() -> String:
	return _gesture_lamp


func _hint_lamp_center() -> Vector2:
	return art.hint_lamp_center(self)


func _hint_lamp_rect() -> Rect2:
	var extent := Vector2(13.5, 16.5) if layout.compact else Vector2(17, 20)
	return Rect2(_hint_lamp_center() - extent * 0.5, extent)


func _gesture_bubble_rect() -> Rect2:
	return GestureMark.inline_bubble_rect(_gesture_lamp, target("Hint")._core)


# A single draw changes at most two masks, a single erasure at most
# three. Only consult the repair path for boards that close to the witness.
func _last_hint_segment() -> bool:
	if attempt.playtest_hints_enabled():
		return false
	var goal: Dictionary = attempt.level.hintTracks
	var differences := 0
	for key in goal:
		if goal[key] != attempt.tracks.get(key):
			differences += 1
			if differences > 3:
				return false
	for key in attempt.tracks:
		if not goal.has(key):
			differences += 1
			if differences > 3:
				return false
	return differences > 0 and Attempt.HintSolver.repair(attempt.level, attempt.tracks).actions.size() == 1


func _update_lamp() -> void:
	if not is_instance_valid(_gesture_lamp_canvas) or attempt == null:
		return
	var hint := target("Hint") as HintTarget
	var previous := _gesture_lamp
	var state := attempt.gesture_status() if attempt.gesture_enabled() else {}
	_gesture_lamp = str(state.get("state", ""))
	_gesture_free = int(state.get("free_remaining", 0))
	match _gesture_lamp:
		"pending":
			if state.get("phase", "") == "earned":
				_gesture_lamp = "claim"
			elif _hint_channel.enabled():
				_gesture_lamp = "waiting"
			else:
				_gesture_lamp = "unavailable"
		"exhausted": _gesture_lamp = "empty"
		"share", "video":
			if not _hint_channel.available(_gesture_lamp):
				_gesture_lamp = "unavailable"
	if _gesture_lamp == "replay" and (previous != "replay" or _replay_breath_started < 0):
		_replay_breath_started = Time.get_ticks_msec()
	_channel_poll.sync(str(state.get("request_id", "")), _gesture_lamp == "waiting" and _interactive())
	var names := {"free": "还可免费查看%d步" % _gesture_free, "replay": "免费再看一遍当前动作", "share": "自愿分享，返回后可查看一步",
		"video": "看完一段短片可得一次指引", "empty": "本局提示已用完", "claim": "已有一次指引，点提示查看",
		"waiting": "正在等待返回", "unavailable": "暂时无法查看新指引"}
	if state.get("state") == "pending" and _gesture_lamp == "unavailable":
		names.unavailable = "上次指引暂时无法领取"
	elif _gesture_lamp in ["free", "share", "video"] and _last_hint_segment():
		_gesture_lamp = "unavailable"
		names.unavailable = "只剩最后一段，自己试试"
	hint.accessibility_name = "提示，" + str(names[_gesture_lamp]) if names.has(_gesture_lamp) else hint_label()
	hint.accessibility_description = _gesture_copy
	hint.set_paper(_gesture_bubble_rect())
	_gesture_lamp_canvas.visible = hint.visible and not _gesture_lamp.is_empty()
	_gesture_lamp_canvas.queue_redraw()


func _lamp_tint() -> Color:
	match _gesture_lamp:
		"empty", "unavailable": return Color("#655d51")
		"share", "video", "waiting": return Color("#cbb698")
		"claim": return Color("#dbbd8e")
		"replay":
			if not reduced:
				var phase := minf(maxi(0, Time.get_ticks_msec() - _replay_breath_started) * 0.003, 6.0 * PI)
				return Color.WHITE.lerp(Color("#e2c597"), 0.5 + 0.5 * sin(phase))
	return Color.WHITE


func _replay_breathing() -> bool:
	return (not reduced and not _gesture_played and _gesture_lamp == "replay" and is_instance_valid(_gesture_lamp_canvas)
		and _gesture_lamp_canvas.visible and Time.get_ticks_msec() - _replay_breath_started < 6300)


func _draw_gesture_lamp(_canvas: CanvasItem) -> void:
	if attempt == null or _gesture_lamp.is_empty() or not target("Hint").visible:
		return
	if _onboarding and _onboarding.sheet and _gesture_lamp == "free" and _gesture_free == 1:
		_onboarding.stamp(_gesture_lamp_canvas, Onboarding.LAMP, target("Hint")._core.get_center())
		return
	var lamp := _hint_lamp_center()
	art.lantern(_gesture_lamp_canvas, lamp, _lamp_tint(), layout.compact)
	GestureMark.draw_toolbar_mark(_gesture_lamp_canvas, _gesture_lamp, lamp, _gesture_bubble_rect(), 1.0,
		_gesture_free, art.hint_label_rect(self))


func _gesture_finished() -> void:
	_gesture_played = true
	_sync_process()


func _gesture_drawing() -> void:
	if _gesture_first_frame.is_empty() or not _gesture_paint.is_visible_in_tree():
		return
	var id := _gesture_first_frame
	_gesture_first_frame = ""
	if not attempt.gesture_mark_presented(id):
		_gesture_feedback("上次指引待领取")
		_refresh()


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED: _gesture_paused = true
		NOTIFICATION_APPLICATION_RESUMED: _gesture_paused = false
		NOTIFICATION_APPLICATION_FOCUS_OUT: _gesture_focused = false
		NOTIFICATION_APPLICATION_FOCUS_IN: _gesture_focused = true
	if what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT]:
		if is_instance_valid(_channel_poll):
			_channel_poll.stop()
		_stop_gesture()
		if is_node_ready():
			_cancel_button_presses()
			motion.set_suspended(true)
			cancel_gesture()
			_reset_touch_state()
			_refresh()
			_sync_process()
	if what in [NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN] and is_node_ready():
		motion.set_suspended(not _interactive())
		_sync_hint_channel()
		_refresh()


func _gesture_spec(action: Dictionary) -> Dictionary:
	var cells: Array = action.get("cells", [])
	if cells.is_empty() or layout.is_empty():
		return {}
	var erase := bool(action.get("erase", false))
	var change := Model.apply_stroke(attempt.level, attempt.tracks, cells, erase)
	if not change.ok or not change.changed:
		return {}
	var centers: Array[Vector2] = []
	var masks: Array[int] = []
	for value in cells:
		var cell := cell_of(value)
		centers.append(cell_center(cell))
		var key := Model._key(cell)
		masks.append(int((attempt.tracks if erase else change.tracks).get(key, Model._fixed_mask(attempt.level, key))))
	return {"kind": "erase" if erase else "draw", "cells": cells.duplicate(true), "centers": centers,
		"masks": masks, "cell": float(layout.cell), "grid": layout.grid, "art": art,
		"selected": erase and selected_cell == cell_of(cells[0])}


func _gesture_can_present(action: Dictionary) -> bool:
	return (_interactive()
		and phase in ["edit", "failure"] and GesturePaint.can_present(_gesture_spec(action)))


func _start_gesture_paint() -> void:
	if _hint_step.is_empty() or not _interactive():
		return
	_gesture_played = false
	var spec := _gesture_spec(_hint_step)
	if not _gesture_paint.start(spec, reduced):
		_gesture_feedback("稍后再点提示看这步")
	_refresh()
	_sync_process()


func _stop_gesture() -> void:
	_gesture_first_frame = ""
	_gesture_played = true
	if is_instance_valid(_gesture_paint):
		_gesture_paint.stop()
	if is_instance_valid(_channel_poll) and _gesture_lamp != "waiting":
		_channel_poll.stop()
	if is_node_ready() and attempt != null:
		_sync_process()


func _gesture_feedback(message: String) -> void:
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = message


func _handle_gesture(result: Dictionary) -> void:
	match str(result.get("state", "blocked")):
		"authorized", "replay":
			_stop_gesture()
			_hint_step = result.get("action", {}).duplicate(true)
			_gesture_copy = ""
			_gesture_first_frame = str(result.get("request_id", "")) if result.get("state") == "authorized" or result.get("awaiting_first_frame", false) else ""
			_start_gesture_paint()
		"pending":
			if result.get("phase", "") == "earned":
				_gesture_feedback("上次指引待领取")
		"confirm", "waiting":
			_gesture_feedback("")
		_:
			match str(result.get("reason", "")):
				"ready": _gesture_feedback("路线已排好，点试运行试试")
				"finish": _gesture_feedback("只剩最后一段，自己试试")
				"diverged": _gesture_feedback("当前路线分叉较大，可撤销或局部清空后重排")
				"off_route": _gesture_feedback("暂时没有可验证的下一步")
				"exhausted": _gesture_feedback("本局提示已用完")
				"save_failed": _gesture_feedback("暂时无法保存，请重试")
				"ownership": _gesture_feedback("存档已变化，请重进本关")
				"layout": _gesture_feedback("稍后再点提示看这步")
				"attempt": _gesture_feedback("请重进本关再看指引")
				_: _gesture_feedback("这次指引暂无法领取")
	_refresh()


func _sync_channel_configuration() -> void:
	if attempt == null:
		return
	var commercial: bool = _hint_channel.enabled() and not attempt.playtest_hints_enabled()
	attempt.share_hints_enabled = commercial and _hint_channel.configured("share")
	attempt.video_hints_enabled = commercial and _hint_channel.configured("video")


func _request_gesture_hint() -> void:
	_sync_channel_configuration()
	var pending: Dictionary = attempt.gesture.get("pending", {})
	if not pending.is_empty() and pending.get("phase", "") != "earned":
		if not _hint_channel.enabled():
			_gesture_feedback("上次指引暂时无法领取")
			_refresh()
			return
		_sync_hint_channel()
		if attempt.gesture.get("pending", {}).get("phase", "") != "earned":
			return
	var status := attempt.gesture_status()
	if status.state in ["share", "video"]:
		var channel: String = status.state
		var order := attempt.confirm_gesture(channel, _gesture_can_present, _hint_channel.available(channel))
		_handle_gesture(order)
		if order.get("state") == "waiting":
			_apply_hint_receipt(channel, order.request_id, _hint_channel.start(channel, order.request_id))
		return
	var step := attempt.request_gesture(_gesture_can_present)
	HintChannel.acknowledge_claim(_hint_channel, status, step)
	_handle_gesture(step)


func _sync_hint_channel() -> void:
	if attempt == null or not _interactive() or not _hint_channel.enabled():
		return
	var pending: Dictionary = attempt.gesture.get("pending", {})
	if pending.is_empty() or pending.get("phase", "") != "waiting":
		return
	_apply_hint_receipt(str(pending.channel), str(pending.id), _hint_channel.result(str(pending.channel), str(pending.id)))


func _apply_hint_receipt(channel: String, id: String, outcome: String) -> void:
	var receipt := _channel_poll.resolve(attempt, _hint_channel, channel, id, outcome)
	if receipt.is_empty():
		return
	if receipt.get("state") == "blocked" or receipt.has("reason"):
		if receipt.get("reason") == "save_failed":
			_gesture_feedback("暂未保存，稍后再点「提示」查看。")
			_refresh()
		else:
			_handle_gesture(receipt)
		return
	if receipt.get("state") == "pending" and receipt.get("phase", "") == "earned":
		_gesture_feedback("已得一次指引，点「提示」查看。")
	else:
		_gesture_feedback("这次指引暂无法领取")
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
		if _stroke_result.get("code") == "junction_overrun":
			return ["划过头了，退回金色圆心再松手。", ""]
		return [_stroke_result.get("reason", "这里接不上啦。"), "退到上一格中间，继续划。" if _ambiguous else "往回划就能退回刚才那笔。"]
	var used := preview.size() - attempt.tracks.size()
	if _stroke.size() < 2:
		return ["沿格子横着或竖着划。", ""]
	if erasing:
		var remaining := "。" if attempt.level.budget == null else "，还剩%d条。" % (int(attempt.level.budget) - preview.size())
		return ["松手就能收回%d条轨道%s" % [-used, remaining], ""]
	if not _stroke_result.get("changed", false):
		return ["这段已有轨道，可以接着划。", ""]
	if not preview_junction().is_empty():
		var cost := "" if attempt.level.budget == null else "这笔用%d条，松手后还剩%d条。" % [used, int(attempt.level.budget) - preview.size()]
		return ["接上汇口了，松手铺好。", cost]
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
	if attempt.gesture_enabled() and _hint_note_visible():
		return [_gesture_copy, ""]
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
	if _onboarding:
		return [Onboarding.NOTE, ""]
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
	var old_id := attempt.attempt_id
	if attempt.restart():
		# Restart itself is undoable. Keep only the retired steps in memory,
		# never in the attempt's serialized history or in the viewport cache.
		if _onboarding:
			_guide_restarts[old_id] = _onboarding.retired_steps()
			if _guide_restarts.size() > Attempt.HISTORY_LIMIT:
				_guide_restarts.erase(_guide_restarts.keys()[0])
		begin(attempt, _teaches_c01(attempt))


func request_user_back() -> void:
	if not _interactive() or _returned:
		return
	_user_activation = true
	request_back()
	_user_activation = false


func request_back() -> void:
	_settle_intro()
	if phase in ["result", "pending_save"]:
		request_return()
	elif _active and not _returned:
		_returned = true
		fail_fx.clear()
		_ui_click()
		_stop_gesture()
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
	_sync_return_glint()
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
	return (_interactive() and not reduced and phase == "failure" and fail_fx.has_dizzy_stars() and not fail_fx.is_animating()
		and ambient < DIZZY_IDLE_DURATION)


func _has_board_motion() -> bool:
	return (intro_active or fail_fx.is_animating() or _pointer != NO_POINTER or (phase == "run" and not _paused)
		or motion.playing or arrive_glow > 0 or reject_flash > 0 or track_feedback > 0 or _feedback_time > 0
		or _gesture_paint.is_processing() or _replay_breathing() or (_onboarding != null and _onboarding.moving))


func wechat_has_motion() -> bool:
	return _interactive() and (_has_board_motion() or not _channel_poll.is_stopped())


func next_level() -> int:
	return CompletionAction.next_level(int(attempt.level.id), _route_catalog.data.levels.size())
