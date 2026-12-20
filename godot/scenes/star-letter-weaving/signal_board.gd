extends "res://scenes/star-letter-weaving/signal_board_view.gd"

signal back_requested(receipt: Dictionary)
signal continue_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal read_audio_cue(cue: StringName)
signal ui_click_requested

const Target := preload("res://shared/touch_target.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const HintTarget := preload("res://scenes/packing/packing_hint_target.gd")
const PENDING_UNAVAILABLE_COPY := "上次指引暂时无法领取"
const EXHAUSTED_COPY := Attempt.HINTS_EXHAUSTED
const HintChannel := preload("res://scenes/packing/packing_hint_channel.gd")
const SignalGesturePaint := preload("res://scenes/star-letter-weaving/signal_gesture_paint.gd")
const READ_CUES := {
	&"seam_chime": [preload("res://assets/signal-play/seam_chime.wav"), -7.0],
	&"gather_breath": [preload("res://assets/signal-play/gather_breath.wav"), -12.0],
	&"seal_resonance": [preload("res://assets/signal-play/seal_resonance.wav"), -5.0],
	&"paper_foley": [preload("res://assets/signal-play/paper_foley.wav"), -9.0],
}
const READ_PREWARM_KEYS := ["read_glow", "read_star_compass", "read_star_ring", "star_envelope_back",
	"star_envelope_front", "star_envelope_flap", "star_envelope_seal", "letter_blank",
	"read_night_vignette", "read_ink_band", "return_teal_idle", "return_teal_pressed"]
const LEATHER_LANTERN := Rect2(224, 240, 64, 91)
var LEATHER := load("res://assets/packing-play/leather.png") as Texture2D
const PITCH := 8.0


var _handoff_tag_key: Array = []
var _handoff_chrome_key: Array = []
var _result_submitted := false
var _return_glint: LetterReturnGlint
var _read_players: Dictionary = {}
var _safe := Rect2()
var _native_capsule := Rect2()
var _fit_key: Array = []
var _local_seam_cache_key: Array = []
var _local_seam_cache_value := false
var _read_prewarm_generation := 0
var _read_prewarm_running := false
var _read_prewarm_after := -1
var _unit := 1.0
var _sound_enabled := true

var _press := Vector2.ZERO
var _pointer := -2
var _extra_touches: Dictionary = {}
var _refresh_pending := false
var _drop_update_pending := false
var _pending_drop_point := Vector2.ZERO
var _drop_cell := Vector2i.ZERO
var _edge_hold := 0.0
var _edge_direction := Vector2.ZERO
var _anchor_pointer := Vector2.ZERO
var _anchor_cell := Vector2i.ZERO
var _pan_from := Vector2.ZERO
var _locate_tween: Tween
@onready var _gesture_paint := SignalGesturePaint.new()
var _gesture_free := 0
var _gesture_first_frame := ""
@onready var _gesture_page_pause := Timer.new()
var _gesture_play_page := -1
var _gesture_focused := true
var _gesture_paused := false
var _replay_breath_started := -1
var _hint_channel = HintChannel.new()
@onready var _channel_poll := HintChannel.ReceiptPoll.new()

@onready var _ambient: AnimationPlayer = $AmbientMotion
@onready var _fx: AnimationPlayer = $FeedbackMotion
@onready var _tab_fx: AnimationPlayer = $TabMotion


func _ready() -> void:
	_route_catalog = load("res://assets/stations/signal.tres") as JSON
	_emblem = load("res://assets/signal-play/envelope-emblem.jpg") as Texture2D
	_read_stars = load("res://assets/signal-play/read-night-stars.jpg") as Texture2D
	_layer = Control.new()
	_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer)
	_background = _painter(_layer, _paint_background)
	_lights = _painter(_layer, _paint_lights)
	_transparent_cache_material = CanvasItemMaterial.new()
	_transparent_cache_material.blend_mode = CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA
	_chrome_vp = _make_cache_viewport()
	_chrome_view = _transparent_cache_view(_paint_chrome_view)
	_base = _painter(_chrome_vp, _paint_base)
	_paper_window = _make_window()
	_paper_static_vp = _make_cache_viewport()
	_paper_static_view = _transparent_cache_view(_paint_paper_static_view, _paper_window)
	_paper_static_layer = _painter(_paper_static_vp, _paint_paper_static)
	_paper_paint = _painter(_paper_window, _paint_paper)
	_tray_window = _make_window()
	_tray_static_vp = _make_cache_viewport()
	_tray_static_view = _transparent_cache_view(_paint_tray_static_view, _tray_window)
	_tray_static_layer = _painter(_tray_static_vp, _paint_tray_static)
	_tray_page_faces = _painter(_tray_window, _paint_page_faces)
	_tray_page_faces.hide()
	_tray_paint = _painter(_tray_window, _paint_tray)
	_header_vp = _make_cache_viewport()
	_header_view = _transparent_cache_view(_paint_header_view)
	_header_layer = _painter(_header_vp, _paint_header)
	_footer_vp = _make_cache_viewport()
	_footer_view = _transparent_cache_view(_paint_footer_view)
	_footer_layer = _painter(_footer_vp, _paint_footer)
	_cache.register("chrome", _chrome_vp, _base, _chrome_view)
	_cache.register("paper_static", _paper_static_vp, _paper_static_layer, _paper_static_view, true)
	_cache.register("tray_static", _tray_static_vp, _tray_static_layer, _tray_static_view, true)
	_cache.register("header", _header_vp, _header_layer, _header_view)
	_cache.register("footer", _footer_vp, _footer_layer, _footer_view)
	_front = _painter(_layer, _paint_front)
	_layer.add_child(_gesture_lamp_canvas)
	_gesture_lamp_canvas.draw.connect(_draw_gesture_lamp)
	_gesture_page_pause.one_shot = true
	_gesture_page_pause.wait_time = 0.35
	add_child(_gesture_page_pause)
	_gesture_page_pause.timeout.connect(_start_gesture_paint)
	_layer.add_child(_gesture_paint)
	_gesture_paint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gesture_paint.draw.connect(_gesture_drawing)
	_channel_poll.timeout.connect(_sync_hint_channel)
	add_child(_channel_poll)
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
	_return_glint = LetterReturnGlint.new()
	_return_glint.name = "LetterReturnGlint"
	_return_glint.eligibility = return_glint_active
	_layer.add_child(_return_glint)
	_handoff_tag = _painter(_layer, _paint_handoff_tag)
	_handoff_header = _transparent_cache_view(_paint_handoff_header)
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
	_target("Read", "译读", func(): _read(true))
	_letter = _target("Collect", "继续", request_continue)
	_letter.button_down.connect(_sync_return_glint)
	_letter.button_up.connect(_sync_return_glint)
	_target("SkipRead", "跳过演出", _skip_read)
	_target("CloseHint", "收起提示", _dismiss_hint)
	_locate = _target("Locate", "", locate_problem)
	_fx.animation_finished.connect(_read_finished)
	# The button receives inherited visibility after its ancestors.
	_letter.visibility_changed.connect(_sync_return_glint)
	visibility_changed.connect(_board_visibility_changed)
	hide()


func _target(key: String, label: String, activate: Callable) -> Button:
	var button := HintTarget.new(label) if key == "Hint" else Target.new(label)
	_layer.add_child(button)
	button.name = key
	button.pressed.connect(func():
		if not is_level_handoff_active():
			activate.call())
	button.button_down.connect(_front.queue_redraw)
	button.button_down.connect(_story_result.queue_redraw)
	button.button_down.connect(_interrupt_read_wait)
	button.button_down.connect(_sync_static_caches)
	button.button_up.connect(_front.queue_redraw)
	button.button_up.connect(_story_result.queue_redraw)
	button.button_up.connect(_sync_static_caches)
	_targets[key] = button
	return button


func release_cache_viewports(release_textures := false) -> void:
	_cancel_level_handoff()
	_handoff_tray_pending = false
	_read_prewarm_generation += 1
	_read_prewarm_running = false
	if is_instance_valid(_tray_page_faces):
		_page_face_ids.clear()
		RenderingServer.canvas_item_clear(_tray_page_faces.get_canvas_item())
	_refresh_pending = false
	_board_generation += 1
	_cache.release()
	_chrome_cache_key.clear()
	_paper_static_cache_key.clear()
	_tray_static_cache_key.clear()
	_header_cache_key.clear()
	_footer_cache_key.clear()
	_chrome_bake_rect = Rect2()
	_paper_static_bake_rect = Rect2()
	_tray_static_bake_rect = Rect2()
	_header_bake_rect = Rect2()
	_footer_bake_rect = Rect2()
	if release_textures:
		_art._textures.clear()
		_art._symbol_atlas = null
		_art._symbol_regions.clear()
		_emblem = null
		_read_stars = null
		if _ceremony.has_method("_clear_particle_texture_batch"):
			_ceremony._clear_particle_texture_batch()


func _read_prewarm_allowed(generation: int, session: Attempt) -> bool:
	return (is_inside_tree() and not is_queued_for_deletion() and is_visible_in_tree() and _active
		and generation == _read_prewarm_generation and attempt == session and _reading == &"")


func _finish_read_prewarm(generation: int) -> void:
	if generation == _read_prewarm_generation:
		_read_prewarm_running = false


func _schedule_read_prewarm() -> void:
	if not (is_inside_tree() and is_visible_in_tree() and _active and attempt != null
			and not _cache.released and not is_level_handoff_active() and _reading == &"" and not _read_prewarm_running):
		return
	var missing := false
	for key: String in READ_PREWARM_KEYS:
		if not _art._textures.has(key):
			missing = true
			break
	if not missing:
		return
	_read_prewarm_generation += 1
	_read_prewarm_running = true
	_prewarm_read_ceremony.call_deferred(_read_prewarm_generation, attempt)


func _prewarm_read_ceremony(generation: int, session: Attempt) -> void:
	if generation != _read_prewarm_generation:
		return
	await get_tree().process_frame
	await get_tree().process_frame
	if not _read_prewarm_allowed(generation, session):
		_finish_read_prewarm(generation)
		return
	if WechatPlatform.is_wechat() and not _reduced and DisplayServer.get_name() != "headless":
		# The additive light material links separate rect, mesh and line programs.
		# Use the live material, with one offscreen primitive per draw.
		var viewport := _make_cache_viewport()
		viewport.size = Vector2i(2, 2)
		for step in 3:
			if not _read_prewarm_allowed(generation, session) or _reduced:
				break
			var light := Control.new()
			light.size = Vector2(2, 2)
			light.material = _seam_lights.material
			light.draw.connect(_paint_read_prewarm.bind(light, step))
			viewport.add_child(light)
			viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
			await RenderingServer.frame_post_draw
			light.queue_free()
		viewport.queue_free()
	var reads := {}
	for key: String in READ_PREWARM_KEYS:
		# A single decode can block a drag. Resume the same list after release,
		# rechecking ownership if a handoff or pause happened while waiting.
		while (_pointer != -2 or not _extra_touches.is_empty() or Engine.get_process_frames() <= _read_prewarm_after) \
				and _read_prewarm_allowed(generation, session):
			await get_tree().process_frame
		if not _read_prewarm_allowed(generation, session):
			_finish_read_prewarm(generation)
			return
		if not _art._textures.has(key):
			var started := Time.get_ticks_usec()
			_art.image(key)
			reads[key] = (Time.get_ticks_usec() - started) / 1000.0
		await get_tree().process_frame
	if WechatPlatform.is_wechat() and _read_prewarm_allowed(generation, session) and not reads.is_empty():
		WechatPlatform.report("signal_read_prewarm", {"level": session.level.localId, "reads": reads})
	_finish_read_prewarm(generation)


func _paint_read_prewarm(canvas: Control, step: int) -> void:
	match step:
		0:
			canvas.draw_rect(Rect2(0, 0, 2, 2), Color.WHITE)
		1:
			canvas.draw_colored_polygon(PackedVector2Array([Vector2.ZERO, Vector2(2, 0), Vector2(0, 2)]), Color.WHITE)
		2:
			canvas.draw_multiline(PackedVector2Array([Vector2(0, 1), Vector2(2, 1)]), Color.WHITE, 2.0, true)


func begin(session: Attempt) -> void:
	if _handoff != null and (not _handoff.opening or _handoff.target != session):
		_cancel_level_handoff()
	_cancel_gesture()
	_stop_gesture()
	_extra_touches.clear()
	_fx.stop()
	_tab_fx.stop()
	if _locate_tween:
		_locate_tween.kill()
		_locate_tween = null
	_pulse_elapsed = 1.0
	_pickup_elapsed = 1.0
	_last_new_edges.clear()
	if is_instance_valid(_return_glint):
		_return_glint.sync(false, _return_glint.get_rect())
	if _page_tween:
		_page_tween.kill()
		_page_tween = null
	_read_prewarm_generation += 1
	_read_prewarm_running = false
	_channel_poll.reset()
	# Do not carry hidden waiters or a deferred tray bake into another session.
	_cache.begin()
	_chrome_cache_key.clear()
	_handoff_tray_pending = false
	attempt = session
	attempt.begin_hint_entry()
	_onboarding.begin(attempt, self)
	attempt.share_hints_enabled = _hint_channel.configured("share")
	attempt.video_hints_enabled = _hint_channel.configured("video")
	_continue_result = true
	_result_submitted = false
	_auto_read_elapsed = -1.0
	_last_placed = ""
	_fit_key = []
	_board_generation += 1
	_report = attempt.inspect()
	var pending := attempt.letter_pending or (attempt.cleared and not attempt.receipt_consumed)
	_reading = &"letter" if pending else &""
	_result = {"report": _report} if pending else {}
	_page_shift = 0
	page = 0
	selected = ""
	_diagnostic = {}
	_hint_step.clear()
	_gesture_copy = ""
	_gesture_conflicts.clear()
	_gesture_suspects.clear()
	_sweep.clear()
	_return_flight.clear()
	_camera = Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))
	_edge_pan_active = false
	_sync_edges()
	show()
	_update_ambient()
	_refresh()
	_schedule_read_prewarm()


func fit(safe: Rect2) -> void:
	if not safe.has_area():
		return
	var css_scale := WechatPlatform.logical_scale(get_viewport_rect().size)
	# The stage re-broadcasts an unchanged safe area on focus and settings passes.
	# A fully identical layout input must not redraw the board again.
	var key: Array = [safe, size, css_scale, attempt, str(attempt.level.id) if attempt != null else "", _native_capsule,
		_gesture_copy]
	if key == _fit_key:
		if _handoff_tray_pending and not is_level_handoff_active():
			_update_actions()
			_sync_static_caches()
		return
	# A release in a different coordinate space must not place a card.
	if _pointer != -2 and (safe != _safe or not size.is_equal_approx(_board_bounds.size * _unit)):
		_cancel_gesture()
	_safe = safe
	var column := PortraitLayout.needs_column(size, safe, css_scale)
	_compact = column or size.y / maxf(1.0, safe.size.x) < 2.0
	var reference_width := 320.0 if _compact else 390.0
	_unit = safe.size.x / reference_width
	if column:
		# Keep all four starter cards visible at the unchanged grid scale.
		_unit = minf(_unit, safe.size.y / 568.0)
	_fit_key = key
	_layer.position = safe.position
	_layer.scale = Vector2.ONE * _unit
	_layer.size = safe.size / _unit
	var layer_scale := _layer.get_global_transform_with_canvas().get_scale().abs()
	if not WechatPlatform.is_wechat():
		layer_scale *= get_viewport().get_stretch_transform().get_scale().abs()
	_paper_minimum_hit = Vector2(44, 44) * css_scale / layer_scale
	_board_bounds = Rect2(-safe.position / _unit, size / _unit)
	var x := 20.0 if _compact else 12.0
	var w := reference_width - x * 2
	if column:
		x = (_layer.size.x - w) * 0.5
	var nav_unit := Nav.local_unit(_back, safe)
	if column:
		nav_unit = minf(nav_unit, 1.0)
	var nav_y := maxf(22.0 if _compact else 28.0, Nav.HIT_SIZE * nav_unit * 0.5)
	Nav.place(_back, _menu, 0.0, nav_y, nav_unit, _native_capsule)
	# On wide tablets WeChat already puts navigation above the play area.
	# Keep Locate in that row and give the spare height to the paper.
	_raised_title = not column and PortraitLayout.is_wide_portrait(size) and _menu.position.y < 0.0
	var title_y := 47.0 if _compact else 64.0
	var locate := Rect2(x + 105, 3, 98, 44)
	if _raised_title:
		locate.position.y = _menu.position.y
		locate.size.y = maxf(26.0, _paper_minimum_hit.y)
		title_y = maxf(2.0, locate.end.y + 0.5)
	_locate.place(locate)
	_lights.position = Vector2(-8, -9) if _raised_title else Vector2.ZERO
	var device_inset := maxf(0.0, (size.y - safe.end.y) / _unit)
	var below := maxf(7.0, (36.0 if _compact else 41.0) - device_inset)
	if column:
		below = 12.0
	var bottom := safe.size.y / _unit - below
	var top_footer := bottom - (54.0 if _compact else 64.0)
	footer = Rect2(x, top_footer, w, bottom - top_footer)
	var tray_height := 106.0 if _compact else 138.0
	tray = Rect2(x, top_footer - tray_height - (6.0 if _compact else 8.0), w, tray_height)
	_title = Rect2(x, title_y, w, 45.0 if _compact else 70.0)
	paper = Rect2(x, _title.end.y + 7, w, maxf(44.0, tray.position.y - _title.end.y - 13))
	_page_dots = Rect2()
	_tray_content = Rect2(tray.position + Vector2(9, 24 if _compact else 26),
		Vector2(tray.size.x - 18, 59 if _compact else 87))
	_help = _title.grow(-1)
	if _compact:
		_help = Rect2(x, _title.position.y - 3, w, 54)
	_place_window(_paper_window, Rect2(paper.position + Vector2(3, 3), paper.size - Vector2(6, 19)))
	_place_window(_story_window, paper.grow(-3))
	_place_window(_ink_window, _imprint_frame(_letter_rect()))
	_place_window(_tray_window, _tray_content)
	var gap := 8.0
	var button_width := (footer.size.x - 24.0 - gap * 2) / 3.0
	var tool_height := maxf(44, footer.size.y - 10)
	for i in 3:
		_targets[["Undo", "Hint", "Read"][i]].place(Rect2(footer.position.x + 12 + i * (button_width + gap),
			footer.get_center().y - tool_height * 0.5, button_width, tool_height),
			_paper_minimum_hit if column else Vector2.ZERO)
	_letter.place(_letter_action_rect())
	var skip_y := minf(footer.end.y + 8.0, _layer.size.y - 25.0)
	_targets.SkipRead.place(Rect2(footer.get_center().x - 51, skip_y - 22, 102, 44))
	_targets.CloseHint.place(Rect2(_help.end.x - 54, _help.get_center().y - 26, 52, 52))
	_refresh()
	if _gesture_paint.visible:
		_gesture_paint.queue_redraw()
	_apply_level_handoff()


func set_native_capsule(bounds: Rect2) -> void:
	if _native_capsule == bounds:
		return
	_native_capsule = bounds
	if attempt != null and _safe.has_area():
		fit(_safe)


func set_active(enabled: bool) -> void:
	if _active == enabled:
		return
	_active = enabled
	if not enabled and is_level_handoff_active() and not _handoff.opening:
		_finish_level_handoff()
		_active = false
	if not enabled:
		_stop_gesture()
		_read_prewarm_generation += 1
		_read_prewarm_running = false
		_interrupt_read_wait()
		_extra_touches.clear()
		_cancel_gesture()
		_settle_motion()
	else:
		_sync_hint_channel()
	_update_ambient()
	_update_actions()
	_sync_static_caches()
	if enabled:
		_schedule_read_prewarm()
	_sync_process()


func set_sound_enabled(enabled: bool) -> void:
	_sound_enabled = enabled
	if not enabled:
		for player in _read_players.values():
			player.stop()


func _click() -> void:
	if _active and _sound_enabled:
		ui_click_requested.emit()


func set_reduced_motion(enabled: bool) -> void:
	if is_level_handoff_active() and not _handoff.opening and enabled != _reduced:
		_finish_level_handoff()
	_reduced = enabled
	if enabled:
		_settle_motion()
	_update_ambient()
	_refresh()


func _update_ambient() -> void:
	if not is_level_handoff_active() and not _reduced and _active and is_visible_in_tree() and _reading != &"letter":
		if not _ambient.is_playing():
			_ambient.play(&"ambient_lamp")
	else:
		if _ambient.is_playing():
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
	if is_level_handoff_active():
		if _active and is_visible_in_tree():
			_advance_level_handoff(delta)
		return
	if not _active or attempt == null:
		return
	_onboarding.sync(self, delta)
	var card_changed := _advance_card_motion(delta)
	var camera_changed := _advance_edge_pan(delta)
	_advance_read_wait(delta)
	if _pulse_elapsed <= 0.46:
		_pulse_elapsed += delta
		_paper_paint.queue_redraw()
		if _pulse_elapsed > 0.46 and _reading != &"success":
			# The moving clips were dynamic; bake their settled state once at the boundary.
			# During success the ceremony owns the paper and all five caches stay fixed.
			_sync_static_caches()
	if _gesture == &"drag" and _pickup_elapsed < 0.10:
		_pickup_elapsed += delta
		_front.queue_redraw()
	if _replay_breathing():
		_gesture_lamp_canvas.queue_redraw()
	if (_gesture_paint.visible or not _gesture_page_pause.is_stopped()) and _gesture_play_page >= 0:
		if _gesture_play_page != page or (_gesture == &"page"):
			_stop_gesture()
	if card_changed and _sweep.is_empty() and _return_flight.is_empty():
		# Landing restores hit targets and removes the dynamic card exclusion.
		_refresh()
	elif card_changed or camera_changed:
		if _sweep.get("tray", false):
			# Turning changes projected widths, but not the actions or hint state.
			_place_tray()
		_refresh_interaction()
	_sync_process()


func _interrupt_read_wait(cancel_auto := true) -> void:
	if _auto_read_elapsed >= 0.0:
		_auto_read_elapsed = -1.0 if cancel_auto else 0.0
	_front.queue_redraw()
	_paper_paint.queue_redraw()
	_sync_static_caches()


func _advance_read_wait(delta: float) -> void:
	if is_level_handoff_active():
		return
	if (_reading != &"" or _pointer != -2 or not _extra_touches.is_empty() or not _sweep.is_empty()
			or not _return_flight.is_empty() or (_page_tween != null and _page_tween.is_running())):
		return
	if _auto_read_elapsed >= 0.0:
		_auto_read_elapsed += delta
		if _auto_read_elapsed >= AUTO_READ_WAIT:
			_auto_read_elapsed = -1.0
			if _report.ok:
				_read()
				return # _read refreshes the final state once.
		_front.queue_redraw()
		_paper_paint.queue_redraw()
		_sync_static_caches()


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


func _queue_refresh() -> void:
	if _refresh_pending:
		return
	_refresh_pending = true
	_flush_refresh.call_deferred(_board_generation)


func _flush_refresh(generation := -1) -> void:
	if generation != -1 and generation != _board_generation:
		return
	if _refresh_pending:
		if _gesture == &"page":
			_refresh_pending = false
			_refresh_tray_scroll()
		elif _gesture in [&"drag", &"pan"]:
			_refresh_interaction()
		else:
			_refresh()


func _sync_process() -> void:
	set_process(_active and is_visible_in_tree() and _gesture_focused and not _gesture_paused
		and (is_level_handoff_active() or _has_board_motion()))


func _refresh() -> void:
	if not is_instance_valid(_base) or attempt == null or _cache.released:
		return
	_refresh_pending = false
	if _drop_update_pending:
		_update_drop(_pending_drop_point)
	_turn_view_offset = 0.0
	# At seven cards only two candidates remain. Use the extra space for
	# the diagnosis instead of shrinking the longer text between the studs.
	var chip := Vector2(116, 16) if _compact else Vector2(132, 21)
	if attempt.state.poses.size() == 7 and not _report.get("ok", false):
		var width := _art.ink_width(_tray_label_text(), 10 if _compact else 14, _art.text_raster(_base), true)
		chip.x = maxf(chip.x, ceilf(width) + 28)
	_tray_label = Rect2(Vector2(tray.get_center().x - chip.x * 0.5, tray.position.y - 7), chip)
	_place_tray()
	_place_turn()
	_update_actions()
	_sync_static_caches()
	for canvas in [_background, _lights, _paper_paint, _tray_paint, _front, _story_paper,
		_seam_lights, _release_lights, _story_result, _burst_lights, _ink_light]:
		canvas.queue_redraw()
	_apply_level_handoff()
	_onboarding.sync(self, 0.0)
	_sync_process()


func _refresh_interaction() -> void:
	# Only card/paper movement reaches this path. State changes still
	# call _refresh(), so layout, hit targets and action semantics stay authoritative.
	_refresh_pending = false
	if _drop_update_pending:
		_update_drop(_pending_drop_point)
	_sync_static_caches()
	_paper_paint.queue_redraw()
	_tray_paint.queue_redraw()
	_front.queue_redraw()
	_onboarding.sync(self, 0.0)
	_sync_process()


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
	_targets.CloseHint.visible = _active and not reading_letter and _hint_note_visible()
	_locate.visible = _active and not reading_letter and not _diagnostic_target().is_empty()
	if _locate.visible:
		_locate.accessibility_name = "看分组" if _diagnostic.kind == "groups" else "看接缝"
	_letter.visible = _active and _reading == &"letter"
	_letter.accessibility_name = return_label()
	_update_skip_target()
	_back.disabled = not _active or _reading == &"success"
	_menu.visible = _active and not reading_letter
	_menu.disabled = not _active or reading_letter
	if _reading == &"letter" and _ambient.is_playing():
		_update_ambient()
	if is_level_handoff_active():
		for button: Button in _targets.values():
			button.disabled = true
	_update_lamp()
	_sync_return_glint()


func _gesture_state() -> String:
	return _gesture_lamp


func _hint_lamp_center() -> Vector2:
	var box: Rect2 = _targets.Hint._core
	var font_size := 13 if box.size.y < 50 else 15
	var label_width := _art.ink_width("提示", font_size, _art.text_raster(_footer_layer), true)
	return box.get_center() - Vector2((label_width + GesturePaint.INLINE_GAP) * 0.5, 0) + GesturePaint.INLINE_OFFSET


func _hint_label_rect() -> Rect2:
	var box: Rect2 = _targets.Hint._core
	var lamp := _hint_lamp_center()
	if _targets.Hint.is_pressed():
		lamp.y += 1
	return _art.hint_label_rect(_footer_layer, box, lamp)


func _gesture_bubble_rect() -> Rect2:
	return GesturePaint.inline_bubble_rect(_gesture_lamp, _targets.Hint._core, EXHAUSTED_COPY)


func _update_lamp() -> void:
	if not is_instance_valid(_gesture_lamp_canvas) or attempt == null:
		return
	var hint := _targets.Hint as HintTarget
	var previous := _gesture_lamp
	var state := attempt.gesture_status()
	_gesture_lamp = str(state.state) if state.enabled else ""
	_gesture_free = int(state.free_remaining) if state.enabled else 0
	match _gesture_lamp:
		"pending":
			if state.phase == "earned":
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
	_channel_poll.sync(str(state.get("request_id", "")), _gesture_lamp == "waiting" and _active and _gesture_focused and not _gesture_paused)
	# A pending receipt still polls, but a solved board offers no new gesture.
	if _report.ok:
		_gesture_lamp = "ready"
	var names := {"free": "还可免费查看一步", "replay": "免费再看一遍当前动作", "share": "自愿分享，返回后可查看一步",
		"video": "看完一段短片可得一次指引", "empty": EXHAUSTED_COPY, "claim": "已有一次指引，点提示查看",
		"waiting": "正在等待返回", "unavailable": "暂时无法查看新指引", "ready": READ_READY_COPY}
	if state.state == "pending":
		names.unavailable = PENDING_UNAVAILABLE_COPY
	hint.accessibility_name = "提示，" + str(names[_gesture_lamp]) if names.has(_gesture_lamp) else "提示"
	hint.accessibility_description = _gesture_copy if _hint_note_visible() else ""
	hint.set_paper(_gesture_bubble_rect())
	_gesture_lamp_canvas.visible = hint.visible and not _gesture_lamp.is_empty()
	_gesture_lamp_canvas.queue_redraw()


func _lamp_tint() -> Color:
	match _gesture_lamp:
		"empty", "unavailable": return Color("#655d51")
		"share", "video", "waiting": return Color("#cbb698")
		"claim": return Color("#dbbd8e")
		"replay":
			if not _reduced:
				var phase := minf(maxi(0, Time.get_ticks_msec() - _replay_breath_started) * 0.003, 6.0 * PI)
				return Color.WHITE.lerp(Color("#e2c597"), 0.5 + 0.5 * sin(phase))
	return Color.WHITE


func _draw_gesture_lamp() -> void:
	if attempt == null or _gesture_lamp.is_empty():
		return
	var lamp := _hint_lamp_center()
	if _targets.Hint.is_pressed():
		lamp.y += 1
	_gesture_lamp_canvas.draw_texture_rect_region(LEATHER, Rect2(lamp - Vector2(6.75, 8.25), Vector2(13.5, 16.5)),
		LEATHER_LANTERN, _lamp_tint())
	GesturePaint.draw_toolbar_mark(_gesture_lamp_canvas, _gesture_lamp, lamp, _gesture_bubble_rect(), 1.0,
		_gesture_free, _hint_label_rect(), EXHAUSTED_COPY)


func _replay_breathing() -> bool:
	return (not _reduced and _gesture_lamp == "replay" and _gesture_lamp_canvas.visible
		and Time.get_ticks_msec() - _replay_breath_started < 6300)


func _stop_gesture() -> void:
	_gesture_first_frame = ""
	_gesture_play_page = -1
	if is_instance_valid(_gesture_page_pause):
		_gesture_page_pause.stop()
	if is_instance_valid(_gesture_paint):
		_gesture_paint.stop()


func _gesture_drawing() -> void:
	if _gesture_first_frame.is_empty() or not _gesture_paint.is_visible_in_tree():
		return
	var id := _gesture_first_frame
	_gesture_first_frame = ""
	if not attempt.gesture_mark_presented(id):
		_gesture_feedback("上次指引待领取")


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
		_cancel_gesture()
		_onboarding.sync(self, 0.0)
		_sync_process()
	if what in [NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN]:
		_sync_hint_channel()
		_refresh()


func _request_gesture_hint() -> void:
	var pending: Dictionary = attempt.gesture.pending
	if not pending.is_empty() and pending.phase != "earned":
		if not _hint_channel.enabled():
			_gesture_feedback(PENDING_UNAVAILABLE_COPY)
			_refresh()
			return
		_sync_hint_channel()
		if attempt.gesture.pending.get("phase") != "earned":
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
	if attempt == null or not _active or not _gesture_focused or _gesture_paused or not _hint_channel.enabled():
		return
	var pending: Dictionary = attempt.gesture.pending
	if pending.is_empty() or pending.phase != "waiting":
		return
	_apply_hint_receipt(pending.channel, pending.id, _hint_channel.result(pending.channel, pending.id))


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
	if receipt.get("state") == "pending" and receipt.get("phase") == "earned":
		if not _report.ok:
			_gesture_feedback("已得一次指引，点「提示」查看。")
		elif _hint_note_visible():
			_gesture_feedback(_header_subtitle())
	else:
		_gesture_feedback("这次指引暂时无法领取")
	_refresh()


func _handle_gesture(result: Dictionary) -> void:
	match str(result.get("state", "blocked")):
		"authorized", "replay":
			_stop_gesture()
			_hint_step = result.action.duplicate(true)
			_gesture_copy = ""
			_gesture_conflicts.clear()
			_gesture_suspects.clear()
			_diagnostic = {}
			_gesture_first_frame = str(result.get("request_id", "")) if result.get("state") == "authorized" or result.get("awaiting_first_frame", false) else ""
			_prepare_gesture()
		"pending":
			if result.get("phase") == "earned":
				_gesture_feedback("上次指引待领取")
		_:
			match str(result.get("reason", "")):
				"off_route": _gesture_feedback("先撤销或取回外侧卡", result.get("conflicts", []), result.get("suspects", []))
				"budget": _gesture_feedback("稍后再点提示看这步")
				"finish": _gesture_feedback("只剩最后一步，自己试试", result.get("conflicts", []), result.get("suspects", []))
				"exhausted": _gesture_feedback(EXHAUSTED_COPY)
				"save_failed": _gesture_feedback("暂时记不住这一步，稍后再试")
				"ownership": _gesture_feedback("暂时无法保存指引")
				"layout": _gesture_feedback("稍后再点提示看这步")
				"attempt": _gesture_feedback("请重进本关再看指引")
				_: _gesture_feedback("这次指引暂时无法领取")
	_refresh()


func _gesture_feedback(message: String, conflicts: Array = [], suspects: Array = []) -> void:
	_stop_gesture()
	_hint_step.clear()
	_diagnostic = {}
	_gesture_copy = message
	_gesture_conflicts = conflicts.duplicate(true)
	_gesture_suspects.assign(suspects)


func _select_gesture_control() -> void:
	var id := _gesture_action_id(_hint_step)
	selected = id if _hint_step.get("type") == "rotate" or (_hint_step.get("type") == "opening_pair" and int(_hint_step.placements[1].get("turns", 0)) > 0) else ""


func _prepare_gesture() -> void:
	if _hint_step.is_empty():
		return
	_select_gesture_control()
	var target_page := _gesture_target_page(_hint_step)
	if target_page >= 0 and (target_page != page or not is_zero_approx(_page_shift)):
		_gesture_play_page = target_page
		_settle_page(target_page)
		_gesture_page_pause.start()
		return
	_refresh()
	_frame_gesture_target()
	_start_gesture_paint()


func _start_gesture_paint() -> void:
	if _hint_step.is_empty() or not _active or not _gesture_focused or _gesture_paused:
		return
	if _gesture_play_page >= 0 and (_gesture_play_page != page or not is_zero_approx(_page_shift)):
		_stop_gesture()
		return
	_select_gesture_control()
	_refresh()
	if not _gesture_paint.start(_hint_step, _reduced, _gesture_spec):
		_gesture_feedback("稍后再点提示看这步")
	_sync_process()


func _gesture_can_present(action: Dictionary) -> bool:
	if not _active or not is_visible_in_tree() or not _gesture_focused or _gesture_paused:
		return false
	return SignalGesturePaint.can_present(_gesture_spec(action, true))


func _frame_gesture_target() -> void:
	# Tray rotations use the fixed tray controls, independent of the paper camera.
	if _hint_step.get("type") == "rotate" and not attempt.state.poses.has(_hint_step.id):
		return
	var spec := _gesture_spec(_hint_step)
	var targets: Array = []
	match str(_hint_step.get("type", "")):
		"place": targets.append(spec.target_rect)
		"rotate", "return": targets.append(spec.source_rect)
		"opening_pair":
			targets.append(spec.first.target_rect)
			targets.append(spec.second.target_rect)
	if targets.is_empty():
		return
	var bounds: Rect2 = targets[0]
	for index in range(1, targets.size()):
		bounds = bounds.merge(targets[index])
	var pane := _paper_window.get_rect().grow(-5)
	if not pane.encloses(bounds):
		_camera += (bounds.get_center() - pane.get_center()) / _cell()
		_refresh()


func return_glint_active() -> bool:
	return (is_inside_tree() and is_visible_in_tree() and can_process() and _active and not _reduced
		and not is_level_handoff_active() and _reading == &"letter" and not _result_submitted and is_instance_valid(_letter)
		and _letter.is_visible_in_tree() and not _letter.disabled and not _letter.is_pressed())


func _sync_return_glint() -> void:
	if is_instance_valid(_return_glint) and is_instance_valid(_letter):
		_return_glint.sync(return_glint_active(), _letter.get_rect())


func _input(event: InputEvent) -> void:
	if is_level_handoff_active() and is_visible_in_tree():
		get_viewport().set_input_as_handled()
		return
	if _active and ((event is InputEventScreenTouch) or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.pressed:
		_onboarding.note_input(self)
		_stop_gesture()
	if not _active or not event is InputEventScreenTouch:
		return
	if event.pressed and _pointer >= 0 and event.index != _pointer:
		_extra_touches[_pointer] = true
		_extra_touches[event.index] = true
		_cancel_gesture()
	elif not event.pressed:
		_extra_touches.erase(event.index)


func _gui_input(event: InputEvent) -> void:
	if is_level_handoff_active():
		accept_event()
		return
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
			if event.canceled:
				_cancel_gesture()
			elif event.pressed:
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
	if is_level_handoff_active():
		return
	if _pointer != -2 or _reading in [&"success", &"letter"] or (_hint_note_visible() and _help.has_point(point)):
		return
	_onboarding.note_input(self)
	# A press can still be a tap to deselect. Wait for a real edit gesture
	# before disarming the automatic read of an already connected board.
	_interrupt_read_wait(false)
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
	var previous := _gesture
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
			if WechatPlatform.is_wechat():
				WechatPlatform.report("signal_interaction", {"phase": "start", "name": "drag", "level": attempt.level.localId})
			_pickup_elapsed = 0.0
			selected = _grab_id
			_pulse_elapsed = 1.0
		else:
			_gesture = &"idle_pending"
		if _gesture in [&"drag", &"pan", &"page"]:
			# Pause the read countdown during view/tray motion; committed edits clear it.
			_interrupt_read_wait(false)
	match _gesture:
		&"pan": _camera = _pan_from - shift / _cell()
		&"page":
			var current := _page_offsets[page]
			var next := _page_offsets[mini(page + 1, page_count - 1)]
			var prior := _page_offsets[maxi(page - 1, 0)]
			var follow := clampf(shift.x, current - next, current - prior)
			if previous == _gesture and follow == _page_shift:
				return
			_page_shift = follow
		&"drag":
			_drag_at = point
			_pending_drop_point = point
			_drop_update_pending = true
	if previous != _gesture:
		_refresh()
	else:
		_queue_refresh()


func _update_drop(point: Vector2) -> void:
	_drop_update_pending = false
	var extent := _shape_dimensions(int(attempt.state.turns[_grab_id])) * _cell()
	var grid := ((point - extent * _grab_ratio - _origin()) / _cell()).round()
	if _anchored_drop and point.distance_to(_anchor_pointer) >= PITCH:
		_anchored_drop = false
	if _anchored_drop:
		grid = Vector2(_anchor_cell)
	_drop_cell = Vector2i(grid)
	_drop_rect = Rect2(_origin() + grid * _cell(), extent)
	var pose := {"x": _drop_cell.x, "y": _drop_cell.y, "r": int(attempt.state.turns[_grab_id])}
	var window := _paper_window.get_rect()
	var fits: bool = window.has_point(point) and attempt.fits(_grab_id, pose)
	if not _anchored_drop and window.has_point(point) and not window.encloses(_drop_rect) and _local_seam_matches(fits):
		_anchored_drop = true
		_anchor_pointer = point
		_anchor_cell = _drop_cell
	_drop_show = window.has_point(point) and window.encloses(_drop_rect)
	_drop_valid = _drop_show and fits


func _local_seam_matches(fits: bool) -> bool:
	# Drag previews re-ask the same question every refresh. The answer only
	# changes with the card, target cell, turn, fits input or committed board.
	var turn := int(attempt.state.turns[_grab_id])
	var key: Array = [_grab_id, _drop_cell, turn, fits, _board_generation]
	if key == _local_seam_cache_key:
		return _local_seam_cache_value
	var matched := false
	if fits:
		var pose := {"x": _drop_cell.x, "y": _drop_cell.y, "r": turn}
		var layout := attempt.state.duplicate(true)
		layout.poses[_grab_id] = pose
		var has_match := false
		var conflict := false
		for edge in attempt.inspect(layout).edges:
			if _grab_id in [edge.a, edge.b]:
				if not edge.ok:
					conflict = true
					break
				has_match = true
		matched = has_match and not conflict
	_local_seam_cache_key = key
	_local_seam_cache_value = matched
	return matched


func _advance_edge_pan(delta: float) -> bool:
	# Only reveal more sheet under the held card. Never inspect a solution or
	# move a card for the player; the final displayed grid target owns the drop.
	var was_active := _edge_pan_active
	_edge_pan_active = false
	var direction := Vector2.ZERO
	var window := _paper_window.get_rect()
	if _gesture == &"drag" and _anchored_drop:
		# A real local seam already identifies the player's intended drop.
		# Keep that world cell while revealing its clipped card, even on release
		# without a second move event. A deliberate pointer move releases the anchor.
		var shift := Vector2.ZERO
		var inset := window.grow(-2)
		inset.size.y -= 8.0 if _compact else 20.0 # Keep the paper's operation caption clear.
		for axis in 2:
			if _drop_rect.position[axis] < inset.position[axis]:
				shift[axis] = _drop_rect.position[axis] - inset.position[axis]
			elif _drop_rect.end[axis] > inset.end[axis]:
				shift[axis] = _drop_rect.end[axis] - inset.end[axis]
		if shift.length() < 0.1:
			return was_active
		_camera += shift / _cell() * minf(1.0, delta * 12.0)
		_edge_pan_active = true
		_update_drop(_drag_at)
		return true
	if _gesture == &"drag" and window.has_point(_drag_at):
		var margin := _cell() * 1.6
		for axis in 2:
			if _drag_at[axis] < window.position[axis] + margin:
				direction[axis] = -1
			elif _drag_at[axis] > window.end[axis] - margin:
				direction[axis] = 1
	if direction == Vector2.ZERO or direction != _edge_direction:
		_edge_hold = 0.0
	_edge_direction = direction
	if direction == Vector2.ZERO:
		return was_active
	_edge_hold += delta
	if _edge_hold < 0.25:
		return was_active
	_camera += direction.normalized() * minf(delta, 0.05) * 4.0
	_edge_pan_active = true
	_update_drop(_drag_at)
	return true


func _release_pointer(point: Vector2) -> void:
	# Input can arrive before process_frame. Let the drop paint
	# before starting another synchronous texture decode.
	if _read_prewarm_running:
		_read_prewarm_after = Engine.get_process_frames() + 1
	_flush_refresh()
	# A release can arrive beyond the last move event. Submit only the
	# last displayed legal target, after validating it again on release.
	var motion := _gesture
	var id := _grab_id
	var turn := _pressed_turn and turn_hit.has_point(point) and point.distance_to(_press) < PITCH
	var from := _drag_at
	var valid := _drop_valid and _paper_window.get_rect().has_point(point)
	_pointer = -2
	_gesture = &""
	_edge_pan_active = false
	_pressed_turn = false
	_drop_show = false
	match motion:
		&"drag":
			_finish_drop(id, point, from, valid)
			_persist_camera()
			if WechatPlatform.is_wechat():
				WechatPlatform.report("signal_interaction", {"phase": "end", "name": "drag"})
		&"pan": _persist_camera()
		&"page":
			var direction := point.x - _press.x
			var destination := page
			if absf(direction) >= 28:
				destination = clampi(page + (1 if direction < 0 else -1), 0, page_count - 1)
			_settle_page(destination)
		_:
			if turn:
				_rotate()
			elif motion == &"card_pending" and point.distance_to(_press) < PITCH:
				var released_id := _paper_at(point) if attempt.state.poses.has(id) else _slot_at(point)
				if not id.is_empty() and released_id == id:
					if selected != id:
						_click()
					_select(id)
			elif motion == &"paper_pending" and point.distance_to(_press) < PITCH:
				_select("")
				_dismiss_hint()
	_grab_id = ""
	_anchored_drop = false
	if motion == &"page":
		_onboarding.sync(self, 0.0)
		if _onboarding.eligible or not _onboarding.cause.is_empty() or not _onboarding.pending.is_empty():
			_front.queue_redraw()
		_sync_process()
	else:
		_refresh()


func _cancel_drag_sample() -> void:
	if _gesture == &"drag" and WechatPlatform.is_wechat():
		WechatPlatform.report("signal_interaction", {"phase": "end", "name": "drag", "reason": "cancelled"})


func _cancel_gesture() -> void:
	_cancel_drag_sample()
	var was_paging := _gesture == &"page"
	_pointer = -2
	_gesture = &""
	_edge_pan_active = false
	_pressed_turn = false
	_grab_id = ""
	_page_shift = 0
	_drop_show = false
	_refresh_pending = false
	_drop_update_pending = false
	_edge_hold = 0.0
	_edge_direction = Vector2.ZERO
	_edge_pan_active = false
	_anchored_drop = false
	if attempt != null:
		_camera = Vector2(float(attempt.state.camera.x), float(attempt.state.camera.y))
		if was_paging and _active:
			_refresh()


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


func _settle_page(destination: int) -> void:
	var released_at := clampf(_page_offsets[page] - _page_shift, 0.0, _page_offsets.back())
	page = destination
	var previous := _page_offsets[page] - released_at
	_page_shift = 0.0
	if not _reduced and not is_zero_approx(previous):
		_page_shift = previous
		_page_tween = create_tween()
		_page_tween.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT).tween_method(
			func(value: float):
				if _page_shift != value:
					_page_shift = value
					_refresh_tray_scroll(), previous, 0.0, 0.16)
		_page_tween.finished.connect(func():
			_page_tween = null
			_refresh_tray_scroll()
			_sync_static_caches()
			_sync_process())
	_refresh_tray_scroll()
	_sync_static_caches()
	_sync_process()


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
	var was_on_paper: bool = attempt.state.poses.has(id)
	var answer := false
	var returning: bool = was_on_paper and tray.has_point(point)
	if returning:
		answer = attempt.act({"type": "return", "id": id})
	elif legal:
		answer = attempt.act({"type": "place", "id": id, "x": _drop_cell.x, "y": _drop_cell.y})
	if answer:
		_update_after_move(id)
		if returning:
			selected = ""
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
	if not answer and not (legal and source == _drop_rect) and paper.has_point(point):
		var pose := {"x": _drop_cell.x, "y": _drop_cell.y, "r": int(attempt.state.turns[id])}
		var overlaps := _overlap_cells(id, pose)
		if not overlaps.is_empty():
			_onboarding.show_overlap(self, overlaps)
		elif not _paper_window.get_rect().encloses(_drop_rect):
			_onboarding.show_edge_clip(self, _drop_rect)


func _update_after_move(id: String, paper_changed := true) -> void:
	_board_generation += 1
	_onboarding.clear_causal(self)
	var previous := _edges.duplicate(true)
	_report = attempt.inspect()
	_edges = _report.edges
	_diagnostic = {}
	_gesture_copy = ""
	_gesture_conflicts.clear()
	_gesture_suspects.clear()
	_stop_gesture()
	_last_new_edges = []
	_recheck_hint()
	if not id.is_empty() and attempt.state.poses.has(id):
		_last_placed = id
		_inspect_landing(id, previous)
	_onboarding.sync_after_move(self)
	if paper_changed and _onboarding.cause.is_empty():
		_onboarding.note_seventh(self, false)
	if paper_changed:
		_auto_read_elapsed = 0.0 if _report.ok else -1.0


func _sync_edges() -> void:
	_edges = _report.edges


func _inspect_landing(id: String, previous: Array) -> void:
	var touching := false
	var own_good: Array = []
	var own_bad: Array = []
	for edge in _edges:
		if id not in [edge.a, edge.b]:
			continue
		touching = true
		if edge.ok:
			own_good.append(edge)
			if not previous.any(func(other: Dictionary): return _edge_key(other) == _edge_key(edge)):
				_last_new_edges.append(edge)
		else:
			own_bad.append(edge)
	if not touching:
		if attempt.state.poses.size() >= 2:
			_onboarding.show_isolated(self, id)
	elif not own_bad.is_empty():
		var edge: Dictionary = own_bad[0]
		var side: bool = not own_good.is_empty() and edge.contacts.size() == 2 \
			and edge.contacts.any(func(contact: Dictionary): return not contact.match)
		_onboarding.show_landing(self, id, edge, side)
	if not _last_new_edges.is_empty():
		_onboarding.note_seam(self)
		if not _reduced:
			_pulse_elapsed = 0.0


func _overlap_cells(id: String, pose: Dictionary) -> Array:
	var occupied := {}
	for other in attempt.state.poses:
		if other == id:
			continue
		for cell in attempt.cells(other):
			occupied[Vector2i(cell.x, cell.y)] = true
	var result: Array = []
	for cell in attempt.shape(id, int(pose.r)):
		var point := Vector2i(int(cell.x) + int(pose.x), int(cell.y) + int(pose.y))
		if occupied.has(point):
			result.append(point)
	return result


func _rotate() -> void:
	if is_level_handoff_active():
		return
	if selected.is_empty():
		return
	var id := selected
	var in_tray: bool = not attempt.state.poses.has(id)
	_interrupt_read_wait(not in_tray)
	var old_turn := int(attempt.state.turns[id])
	var initial := paper_rect(id) if not in_tray else Rect2(tray_slots.get(id, Rect2()))
	var face := initial.size - Vector2(0, 11 if _compact else 13) if in_tray else initial.size
	if not attempt.act({"type": "rotate", "id": id}):
		if not in_tray:
			var target_pose: Dictionary = attempt.state.poses[id].duplicate()
			target_pose.r = posmod(old_turn + 1, 4)
			_onboarding.show_blocked_rotation(self, id, target_pose, _overlap_cells(id, target_pose))
		if not _reduced and not in_tray:
			_sweep = {"id": id, "tray": false, "blocked": true, "turn": old_turn, "face": face,
				"start": initial, "time": 0.0, "duration": 0.14}
		return
	_onboarding.note_rotation(self, id)
	if not _reduced:
		_sweep = {"id": id, "tray": in_tray, "blocked": false, "turn": old_turn, "face": face,
			"start": initial, "time": 0.0, "duration": 0.17}
	_click()
	_update_after_move(id, not in_tray)


func _undo() -> void:
	if is_level_handoff_active():
		return
	var poses_before: Dictionary = attempt.state.poses
	if attempt.undo():
		_click()
		_cancel_gesture()
		_select("")
		var restored := ""
		for id in attempt.state.poses:
			if attempt.state.poses[id] != poses_before.get(id, {}):
				restored = id
				break
		_update_after_move(restored, poses_before != attempt.state.poses)
		_refresh()


func _show_hint() -> void:
	if is_level_handoff_active():
		return
	_click()
	if _report.ok:
		_gesture_feedback(_header_subtitle())
		# A refused checkpoint stops polling. Retry only the existing order,
		# without claiming the reward or starting another request.
		if attempt.gesture.pending.get("phase") == "waiting":
			_sync_hint_channel()
		_refresh()
		return
	_request_gesture_hint()


func _recheck_hint() -> void:
	if not _hint_step.is_empty() and attempt.gesture_status().state != "replay":
		_stop_gesture()
		_hint_step.clear()


func _dismiss_hint() -> void:
	if is_level_handoff_active():
		return
	if not _hint_note_visible() and not _gesture_paint.visible and _gesture_page_pause.is_stopped():
		return
	_click()
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = ""
	_gesture_conflicts.clear()
	_gesture_suspects.clear()
	fit(_safe)


func _read(user_initiated := false) -> void:
	if is_level_handoff_active():
		return
	if _reading != &"":
		return
	_read_prewarm_generation += 1
	_read_prewarm_running = false
	_stop_gesture()
	# Clear the countdown without painting the pre-read tools a final time.
	_auto_read_elapsed = -1.0
	var timings := {"action": "signal_read", "level": attempt.level.localId}
	var started := Time.get_ticks_usec()
	_result = attempt.read(timings)
	var resolved := Time.get_ticks_usec()
	# Successful animated reading owns its four dedicated cues.
	if user_initiated and (_result.kind != &"success" or _reduced):
		_click()
	_diagnostic = {} if _result.kind == &"success" else _result
	selected = ""
	if _result.kind == &"success":
		_sweep.clear()
		_return_flight.clear()
		_reading = &"letter" if _reduced else &"success"
		fit(_safe)
		var fitted := Time.get_ticks_usec()
		progress_changed.emit()
		var notified := Time.get_ticks_usec()
		if not _reduced:
			_ceremony.begin(attempt, _result.report, _last_placed)
			_place_window(_ink_window, _imprint_frame(_letter_rect()))
			_fx.play(&"read_success" if _result.firstClear else &"read_replay")
			_fx.advance(0.0)
		timings.layoutMs = (fitted - resolved) / 1000.0
		timings.progressMs = (notified - fitted) / 1000.0
		timings.ceremonyMs = (Time.get_ticks_usec() - notified) / 1000.0
	elif not _reduced:
		_reading = &"failure"
		_fx.play(&"read_fail")
		_fx.advance(0.0)
	var refreshing := Time.get_ticks_usec()
	_refresh()
	if WechatPlatform.is_wechat() and _result.kind == &"success":
		var prepared := Time.get_ticks_usec()
		timings.refreshMs = (prepared - refreshing) / 1000.0
		timings.resolveMs = (resolved - started) / 1000.0
		timings.setupMs = (prepared - resolved) / 1000.0
		timings.saved = _result.saved
		WechatPlatform.report("station_action", timings)
		if DisplayServer.get_name() != "headless":
			var generation := _read_prewarm_generation
			await RenderingServer.frame_post_draw
			if generation == _read_prewarm_generation and _active and is_visible_in_tree() and _reading in [&"success", &"letter"]:
				var drawn := Time.get_ticks_usec()
				WechatPlatform.report("signal_read_painted", {"level": attempt.level.localId,
					"toDrawMs": (drawn - prepared) / 1000.0, "firstFrameMs": (drawn - started) / 1000.0})


func _cue_read(cue: StringName) -> void:
	if _reading == &"success" and _active and _sound_enabled and not _reduced:
		_read_players[cue].play()
		read_audio_cue.emit(cue)


func _skip_read() -> void:
	if _reading == &"success":
		_click()
		_settle_motion()


func _read_finished(_clip: StringName) -> void:
	if _reading in [&"success", &"failure"]:
		_reading = &"letter" if _reading == &"success" else &""
		_refresh()


func _letter_action_rect() -> Rect2:
	var area := _letter_rect()
	var extent := Vector2(206, 44) if _compact else Vector2(234, 46)
	return Rect2(area.get_center().x - extent.x * 0.5, area.end.y + (15.0 if _compact else 18.0),
		extent.x, extent.y)


func _diagnostic_target() -> Dictionary:
	var contacts: Array = _diagnostic.get("contacts", [])
	if not contacts.is_empty():
		return contacts[0].a
	var groups: Array = _diagnostic.get("report", {}).get("groups", [])
	if _diagnostic.get("kind") == &"groups" and not groups.is_empty() and not groups.back().is_empty():
		return attempt.state.poses[groups.back().front()]
	return {}


func locate_problem() -> void:
	if is_level_handoff_active():
		return
	var target := _diagnostic_target()
	if target.is_empty() or _gesture == &"drag":
		return
	_click()
	var desired := _pose_point(target) + Vector2(1, 1)
	desired.y -= (paper.size.y * 0.5 - _paper_top_inset) / _cell()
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
	if is_level_handoff_active():
		return
	_continue_result = false
	_finish_result()


func request_continue() -> void:
	if is_level_handoff_active():
		return
	if _reading != &"letter":
		return
	_finish_result()


func _finish_result() -> void:
	if attempt == null or not _active or _result_submitted:
		return
	_click()
	# A close can be durable while receipt consumption still needs retrying.
	var pending := attempt.letter_pending or _reading == &"letter"
	var receipt := attempt.close_letter() if pending else {}
	if pending and receipt.is_empty():
		_refresh()
		return
	_result_submitted = true
	_sync_return_glint()
	if _continue_result and pending:
		continue_requested.emit(receipt)
	else:
		back_requested.emit(receipt)


func receipt_save_failed() -> void:
	_result_submitted = false
	_reading = &"letter"
	_refresh()


func request_back() -> void:
	if is_level_handoff_active():
		return
	if _reading == &"success":
		_skip_read()
	else:
		_exit_board()


func _has_board_motion() -> bool:
	return (_auto_read_elapsed >= 0.0
		or _pointer != -2 or _fx.is_playing() or _tab_fx.is_playing()
		or _pulse_elapsed <= 0.46
		or not _sweep.is_empty() or not _return_flight.is_empty()
		or (_page_tween != null and _page_tween.is_running()) or (_locate_tween != null and _locate_tween.is_running())
		or _gesture_paint.is_processing() or not _gesture_page_pause.is_stopped() or not _channel_poll.is_stopped() or _replay_breathing()
		or _onboarding.clock_running(self))


func wechat_has_motion() -> bool:
	if not _gesture_focused or _gesture_paused:
		return false
	return is_level_handoff_active() or _read_prewarm_running or _has_board_motion()


func start_level_handoff(next_attempt: Attempt, open_next: Callable) -> bool:
	if (is_level_handoff_active() or not _active or not is_visible_in_tree()
			or _reading != &"letter" or next_attempt == null or next_attempt == attempt
			or not open_next.is_valid()):
		return false
	_handoff = LevelHandoff.new(next_attempt, open_next, _reduced)
	_handoff_tag_key.clear()
	_handoff_chrome_key.clear()
	_read_prewarm_generation += 1
	_read_prewarm_running = false
	_cancel_gesture()
	_stop_gesture()
	_extra_touches.clear()
	_auto_read_elapsed = -1.0
	_fx.stop()
	_tab_fx.stop()
	_pulse_elapsed = 1.0
	_update_ambient()
	_update_actions()
	_story_result.queue_redraw()
	_apply_level_handoff()
	_sync_process()
	return true


func _open_handoff_target() -> bool:
	var current := _handoff
	if current.swapped:
		return true
	var opened := current.open()
	# The callback may have hidden the board or started a different exchange.
	if _handoff != current:
		return false
	if not opened or attempt != current.target:
		_cancel_level_handoff()
		return false
	_apply_level_handoff()
	return true


func _advance_level_handoff(delta: float) -> void:
	if _handoff.opening:
		return
	var previous := _handoff.elapsed
	_handoff.elapsed += maxf(0.0, delta)
	if previous < LevelHandoff.PRESS_END and _handoff.elapsed >= LevelHandoff.PRESS_END and not _handoff.swapped:
		_story_result.queue_redraw()
	if not _handoff.swapped and _handoff.elapsed >= _handoff.swap_at:
		if not _open_handoff_target():
			return
	if _handoff_tray_pending and _handoff.elapsed >= LevelHandoff.TRAY_BAKE:
		_sync_static_caches()
	if _handoff.elapsed >= _handoff.duration:
		_finish_level_handoff()
	else:
		_apply_level_handoff()


func _finish_level_handoff() -> void:
	if not is_level_handoff_active() or _handoff.opening:
		return
	if not _open_handoff_target():
		return
	_cancel_level_handoff()
	_update_ambient()
	_update_actions()
	_sync_static_caches()
	_schedule_read_prewarm()
	_sync_process()


func _cancel_level_handoff() -> void:
	if not is_level_handoff_active():
		return
	_handoff = null
	_gesture_lamp_canvas.modulate = Color.WHITE
	_gesture_lamp_canvas.position = Vector2.ZERO
	for canvas: Control in [_story_result, _front, _chrome_view, _header_view,
			_paper_static_view, _paper_paint, _tray_static_view, _tray_paint, _footer_view]:
		if is_instance_valid(canvas):
			canvas.modulate = Color.WHITE
			canvas.position = Vector2.ZERO
	for canvas: Control in [_handoff_tag, _handoff_header]:
		if is_instance_valid(canvas):
			RenderingServer.canvas_item_clear(canvas.get_canvas_item())
	if is_instance_valid(_chrome_view):
		_chrome_view.queue_redraw()
		_header_view.queue_redraw()
	_sync_process()


func _board_visibility_changed() -> void:
	# Hiding belongs to navigation, so it invalidates the uncalled open action.
	# Background suspension instead uses set_active(false), which settles first.
	if not is_visible_in_tree():
		_cancel_level_handoff()
	elif _handoff_tray_pending:
		_update_actions()
		_sync_static_caches()
	_update_ambient()
	_sync_process()


func _apply_level_handoff() -> void:
	if not is_level_handoff_active() or not is_instance_valid(_handoff_tag):
		return
	var t := _handoff.elapsed
	if not _handoff.swapped:
		var fade := 1.0 - smoothstep(0.0 if _handoff.short else LevelHandoff.PRESS_END, _handoff.swap_at, t)
		_story_result.modulate = Color(1, 1, 1, fade)
		_story_result.position.y = 0.0 if _handoff.short else 14.0 * (1.0 - fade)
		var heading := 1.0 - smoothstep(0.0 if _handoff.short else 0.09, 0.06 if _handoff.short else 0.22, t)
		_header_view.modulate = Color(heading, heading, heading, heading)
		_chrome_view.modulate = Color(heading, heading, heading, heading)
		_front.modulate.a = fade
	else:
		var surface := _handoff.reveal(0.66, 0.87)
		var candidates := _handoff.reveal(0.73, 0.95)
		var heading := _handoff.reveal(0.85, 0.95)
		# A destination may already own an unsigned letter. Preserve that state,
		# and reveal its paper/CTA/night with the destination rather than at swap.
		var pending := _reading == &"letter"
		_story_result.modulate = Color(1, 1, 1, surface if pending else 1.0)
		_story_result.position.y = 8.0 * (1.0 - surface) if pending and not _handoff.short else 0.0
		_front.modulate = Color(1, 1, 1, surface if pending else 1.0)
		_chrome_view.modulate = Color.WHITE
		for view: Control in [_paper_static_view, _tray_static_view, _footer_view, _header_view]:
			var amount := surface if view == _paper_static_view else (heading if view == _header_view else candidates)
			view.modulate = Color(amount, amount, amount, amount)
			view.position.y = 0.0 if _handoff.short or view == _header_view else 8.0 * (1.0 - amount)
		for view: CanvasItem in [_paper_paint, _tray_paint, _gesture_lamp_canvas]:
			var amount := surface if view == _paper_paint else candidates
			view.modulate.a = amount
			view.position.y = 0.0 if _handoff.short else 8.0 * (1.0 - amount)
		var chrome_key: Array = [surface, candidates, heading, _chrome_bake_rect, page]
		if chrome_key != _handoff_chrome_key:
			_handoff_chrome_key = chrome_key
			_chrome_view.queue_redraw()
	# The .32–.62 pause retains drawing commands, including measured glyphs.
	var tag_key: Array = [_handoff.swapped, _handoff.short, _handoff_tag_rect(),
		smoothstep(0.20, 0.32, t), smoothstep(0.70, 0.75, t), smoothstep(0.76, 0.84, t),
		smoothstep(0.85, 0.95, t), Nav.visual_rect(_back), Nav.visual_rect(_menu)]
	if tag_key != _handoff_tag_key:
		_handoff_tag_key = tag_key
		_handoff_tag.queue_redraw()
		_handoff_header.queue_redraw()


func _exit_tree() -> void:
	_cancel_drag_sample()
	release_cache_viewports(true)
