extends Control

signal manual_return_requested
signal back_requested
signal continue_requested
signal menu_requested
signal progress_changed
signal ui_click_requested
signal dock_cue_shown

const EXHAUSTED_COPY := "本局提示已用完"
const TouchTarget := preload("res://shared/touch_target.gd")
const HintTarget := preload("res://scenes/packing/packing_hint_target.gd")
const HintChannel := preload("res://scenes/packing/packing_hint_channel.gd")
const GesturePaint := preload("res://scenes/packing/packing_gesture_paint.gd")
const DrawCache := preload("res://scenes/packing/packing_draw_cache.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const CompletionAction := preload("res://shared/completion_action.gd")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Art := preload("res://scenes/packing/packing_board_art.gd")
const TakeoffArt := preload("res://scenes/packing/packing_takeoff_art.gd")
var HANGAR := load("res://assets/packing-play/hangar.png") as Texture2D
var SHELL := load("res://assets/packing-play/hangar-hull.png") as Texture2D
var PAPER := load("res://assets/packing-play/paper.png") as Texture2D
var LEATHER := load("res://assets/packing-play/leather.png") as Texture2D
const FONT := preload("res://assets/star-journal.ttf")
const DISPLAY := preload("res://assets/storybook-display.ttf")
const SETTLE: AudioStream = preload("res://assets/packing-play/cloth.wav")
const FULL: AudioStream = preload("res://assets/packing-play/level-complete.mp3")
const TAKEOFF_SCORE: AudioStream = preload("res://assets/packing-play/takeoff.wav")
const SWEEP_PEAK := 1.91
const SWEEP_END := 2.0
const INK := Color("#463324")
const CREAM := Color("#fff0d0")
# pk-leather-button crops from demo/assets/packing/manifest.json.
const LEATHER_BASE := Rect2(0, 0, 512, 155)
const LEATHER_PRIMARY := Rect2(0, 160, 512, 75)
const LEATHER_LANTERN := Rect2(224, 240, 64, 91)
const TOOL_KEYS := [&"Undo", &"Hint"]
const TURN_KEYS := [&"TurnLeft", &"TurnRight"]
const LOCK_KEYS := [&"LockLeft", &"LockRight"]
const POCKET_PAGE_SIZE := 3
const POCKET_KNOB_BAND := 36.0 # 30px disk, 2px link, 4px above the disk.
const POCKET_FOOTER_BAND := 34.0
const REPLAY_BREATH_MS := 6300
const DOCK_REGULAR_WAIT := 0.8
const DOCK_IDLE_WAIT := 8.0
const DOCK_CUE_DURATION := 2.5
const CABIN_INTRO_PHASE1_WAIT := 0.6
const CABIN_INTRO_PHASE2_WAIT := 6.0
const CABIN_INTRO_FADE_IN := 0.22
const CABIN_INTRO_FADE_OUT := 0.15
const CABIN_INTRO_BREATH_CYCLE := 2.4
const CABIN_INTRO_HAND_CYCLE := 2.2
const CABIN_INTRO_COPY := "按住试试，看看谁会转"
const P13_INTRO_COPY := "左右舱可分别按住转动"
const P19_INTRO_COPY := "按住试试，两舱会反向联动"
const P25_INTRO_COPY := "点锁扣定住一舱，另一舱单转"
const RULE_TIP_DURATION := 1.8
const RULE_TIP_FADE_IN := 0.14
const RULE_TIP_FADE_OUT := 0.35
const LOCK_FLASH_DURATION := 0.45
const HEAVY_TIP_DELAY := 0.60
const RAIL_TIP_COPY := "已固定，只能随舱转"
const HEAVY_TIP_COPY := "不能自转，进框随舱转"
const HEAVY_IN_BAY_TIP_COPY := "不能自转，可拖动或随舱转"
const HEAVY_OUT_BAY_TIP_COPY := "不能自转，可拖进框随舱转"
const TURN_BLOCK_CROSS_COPY := "有伙伴跨线，暂时转不了"
const TURN_BLOCK_OOB_COPY := "转过去没有空位"
const LOCK_ON_LEFT_COPY := "已锁左舱，伙伴仍可进出"
const LOCK_ON_RIGHT_COPY := "已锁右舱，伙伴仍可进出"
const LOCK_OFF_COPY := "已解锁，两舱恢复联动"
const LOCKED_TURN_LEFT_COPY := "左舱已锁定，先解锁再转"
const LOCKED_TURN_RIGHT_COPY := "右舱已锁定，先解锁再转"
const PICKUP_DURATION := 0.10
const PICKUP_LIFT := 3.0
const GRID_INK := Color("#d8e4cf7a")
const PREVIEW_GRID_INK := Color("#d8e4cf20")
const HULL_UPPER := 377.0 / 1176.0
const HULL_LOWER := 974.0 / 1176.0
const HULL_OPENING_WIDTH := 0.636
enum Feedback { NONE, SETTLED, BLOCKED, FULL, TURN, LOCK, ROTATE }

var attempt: Attempt
var selected := -1
var showing_rules := false
var _hint := false
var _hint_level := 0
var _hint_step: Dictionary = {}
var _hint_layout_cache: Dictionary = {}
var _hint_save_blocked := false
var _gesture_paint := GesturePaint.new()
var _grid_cache := DrawCache.new()
var _turn_caches := [DrawCache.new(), DrawCache.new()]
var _hint_channel = HintChannel.new()
@onready var _channel_poll := HintChannel.ReceiptPoll.new()
var _gesture_lamp := ""
var _replay_breath_started := -1
var _gesture_free := 0
var _gesture_lamp_canvas := Node2D.new()
var _gesture_copy := ""
var _gesture_first_frame := ""
var _gesture_page_pause := Timer.new()
var _gesture_play_page := -1
var _gesture_focused := true
var _gesture_paused := false
var _active := false
var _sound_enabled := true
var _targets: Dictionary[StringName, TouchTarget] = {}
var _safe := Rect2()
var _native_capsule := Rect2()
var _direct_dock := false
var _dock_cue_spent := false
var _dock_regular := false
var _dock_rejections := 0
var _dock_cue_wait := -1.0
var _dock_cue_left := 0.0
var _dock_bubble := Rect2()
var _shell := Rect2()
var _opening := Rect2()
var _goal := Rect2()
var _replay_toast := Rect2()
var _grid := Rect2()
var _side_panels: Array[Dictionary] = []
var _pocket := Rect2()
var _note := Rect2()
var _tools := Rect2()
var _edit_tools := Rect2()
var _rotate_anchor := Vector2.ZERO
var _rotate_enabled := false
var _rotate_press: Dictionary = {}
var _rotation_conflicts: Array[Vector2i] = []
var _cabin_control_bounds: Dictionary = {}
var _compact_cabin_controls := false
var _unit := 1.0
var _minimum_hit := Vector2(44, 44)
var _drag := -1
var _press := Vector2.ZERO
var _press_selected := -1
var _touch_drag := false
var _cursor := Vector2.ZERO
var _grip := Vector2.ZERO
var _moving := false
var _pickup_piece := -1
var _pickup_progress := 0.0:
	set(value):
		value = clampf(value, 0.0, 1.0)
		if _pickup_progress == value:
			return
		_pickup_progress = value
		_sync_pickup_offset()
var _pickup_offset := Vector2.ZERO
var _pickup_tween: Tween
var _constraint_piece := -1
var _constraint_tween: Tween
var _constraint_progress := 1.0:
	set(value):
		_constraint_progress = value
		queue_redraw()
var _sfx := AudioStreamPlayer.new()
var _takeoff_audio := AudioStreamPlayer.new()
var _replay_notice := Timer.new()
var _reduced := false
var _taking_off := false
var _completion_handoff := false
var _grand_takeoff := false
var _takeoff_warm_frame := 0
var _takeoff_warmed := 0
var _takeoff_tail_reads := 0
var _takeoff_max_read_ms := 0
var _boarding_order: Array[int] = []
var _feedback := Feedback.NONE
var _feedback_piece := -1
var _return_from := Rect2()
var _blocked_left := 0.0
var _blocked_after_release: Array[Vector2i] = []
var _turn_press := -1
var _turn_preview: Dictionary = {}
var _cabin_intro_mode: StringName = &""
var _show_cabin_intro := false
var _cabin_intro_phase := 0
var _cabin_intro_elapsed := 0.0
var _cabin_intro_phase_time := 0.0
var _cabin_intro_fade := 0.0
var _cabin_intro_hand_retired := false
var _cabin_intro_blocked := false
var _rule_tip_piece := -1
var _rule_tip_control: StringName = &""
var _rule_tip_flash_control: StringName = &""
var _rule_tip_flash_left := 0.0
var _rule_tip_copy := ""
var _rule_tip_delay := 0.0
var _rule_tip_left := 0.0
var _motion_groups: Array = []
var _motion_before: Array[Vector3i] = []
var _locked_side := -1
var _drag_edges: Array[Vector4i] = []
var _drag_preview_dirty := false
var _drag_preview_rect := Rect2()
var _drag_blocked: Array[Vector2i] = []
var _notice_edges: Array[Vector4i] = []
var _notice := ""
var _notice_detail := ""
var _pocket_ids: Array[int] = []
var _pocket_slots: Array[int] = []
var _page := 0
var _page_track := false
var _page_press := Vector2.ZERO
var _page_area := Rect2()
var _slot_area := Rect2()
var _page_shift := 0.0
var _page_animation: Tween
# Touch and mouse share dots, peeks, swipes and the compact partner scale.
var _touch_paging := true
var _pocket_clip := Control.new()
var _pocket_canvas := Node2D.new()
var _touches: Dictionary[int, bool] = {}
var _touch_owner := -1
var _bay_clips: Array[Control] = []
var _bay_canvases: Array[Node2D] = []
var first_arrival_active := false
var first_arrival_time := 0.0
var _arrival_taken := false
var _arrival_doors := Vector3.ZERO:
	set(value):
		_arrival_doors = value
		_sync_doors()
var _arrival_lift := Vector3.ZERO:
	set(value):
		_arrival_lift = value
		queue_redraw()
var takeoff_time := 0.0:
	set(value):
		takeoff_time = value
		_sync_doors()
		if _taking_off and value >= TakeoffArt.SEAL_AT:
			if value < TakeoffArt.LIFT_AT:
				_warm_during_takeoff()
			elif not _grand_takeoff and value >= SWEEP_PEAK and _takeoff_warmed > 0:
				# The ship has left. Budget the slowest observed decode plus a
				# frame for the fading sweep. Never delay a skip to finish a read.
				if SWEEP_END - value > _takeoff_max_read_ms / 1000.0 + 1.0 / 60.0:
					_warm_during_takeoff()
		queue_redraw()
var ambient_left := 0.0:
	set(value):
		ambient_left = value
		queue_redraw()
var ambient_right := 0.0:
	set(value):
		ambient_right = value
		queue_redraw()
var feedback_progress := 1.0:
	set(value):
		feedback_progress = value
		if _feedback == Feedback.ROTATE and selected == _feedback_piece and not _motion_before.is_empty() \
				and _motion_before[selected].x < 0 and not _targets[&"Rotate"].is_pressed():
			_place_rotate_control()
		queue_redraw()
		for canvas in _bay_canvases:
			canvas.queue_redraw()

@onready var _feedback_motion: AnimationPlayer = $FeedbackMotion
@onready var _ambient_motion: AnimationPlayer = $AmbientMotion
@onready var _arrival_motion: AnimationPlayer = $FirstArrivalMotion
@onready var _takeoff_motion: AnimationPlayer = $TakeoffMotion
@onready var _takeoff_art: TakeoffArt = $TakeoffArt
@onready var _contact_shadow := _make_contact_shadow()
@onready var _warm_light := _make_warm_light()


func _ready() -> void:
	if WechatPlatform.is_wechat():
		Art.load_wechat_textures()
	_feedback_motion.animation_finished.connect(func(_clip: StringName):
		_clear_feedback()
		_update_tools())
	_takeoff_motion.animation_finished.connect(func(_clip: StringName):
		if _taking_off:
			_finish_takeoff())
	_arrival_motion.animation_finished.connect(func(_clip: StringName): cancel_first_arrival())
	_takeoff_art.light = _warm_light
	_sfx.name = "BoardSFX"
	_sfx.bus = &"SFX"
	_sfx.volume_db = -8
	add_child(_sfx)
	_takeoff_audio.name = "TakeoffAudio"
	_takeoff_audio.bus = &"SFX"
	_takeoff_audio.volume_db = -8
	_takeoff_audio.stream = TAKEOFF_SCORE
	add_child(_takeoff_audio)
	_replay_notice.name = "ReplayNotice"
	_replay_notice.one_shot = true
	_replay_notice.timeout.connect(queue_redraw)
	add_child(_replay_notice)
	_add_key(&"Back", "返回航线", request_back)
	_add_key(&"Menu", "设置", func(): menu_requested.emit())
	_add_key(&"Return", "返回航线", _completion_action)
	_add_key(&"RetrySave", "重试保存", _retry_save)
	_add_key(&"Undo", "撤销", _undo)
	_add_key(&"Rotate", "旋转", _release_rotate)
	_targets[&"Rotate"].button_down.connect(func(): _rotate_press = _rotation_context())
	_targets[&"Rotate"].button_up.connect(_end_rotate_press)
	_add_key(&"Hint", "提示", _show_hint)
	_add_key(&"Collapse", "收起", func():
		_stop_gesture()
		_hint = false
		_hint_level = 0
		showing_rules = false
		_update_tools())
	for side in 2:
		_add_key(TURN_KEYS[side], "左舱旋转" if side == 0 else "右舱旋转", _turn.bind(side))
		# The board owns press/preview/cancel while a keyboard activation still uses the button.
		_targets[TURN_KEYS[side]].mouse_filter = Control.MOUSE_FILTER_IGNORE
		_add_key(LOCK_KEYS[side], "左舱锁扣" if side == 0 else "右舱锁扣", _toggle_lock.bind(side))
		_targets[LOCK_KEYS[side]].button_up.connect(_place_rotate_control)
		var clip := Control.new()
		clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
		clip.clip_contents = true
		add_child(clip)
		var canvas := Node2D.new()
		clip.add_child(canvas)
		canvas.draw.connect(_paint_turn_bay.bind(side, canvas))
		_bay_clips.append(clip)
		_bay_canvases.append(canvas)
	_add_key(&"PrevPage", "上一页", _turn_page.bind(-1))
	_add_key(&"NextPage", "下一页", _turn_page.bind(1))
	_pocket_clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pocket_clip.clip_contents = true
	add_child(_pocket_clip)
	_pocket_clip.add_child(_pocket_canvas)
	_pocket_canvas.draw.connect(_paint_paged_partners)
	add_child(_gesture_lamp_canvas)
	_gesture_lamp_canvas.draw.connect(_draw_gesture_lamp)
	_gesture_page_pause.one_shot = true
	_gesture_page_pause.wait_time = 0.4
	add_child(_gesture_page_pause)
	_gesture_page_pause.timeout.connect(_start_gesture_paint)
	add_child(_gesture_paint)
	_gesture_paint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gesture_paint.draw.connect(_gesture_drawing)
	_gesture_paint.visibility_changed.connect(_sync_gesture_playback)
	_gesture_paint.finished.connect(func():
		_sync_ambient()
		_sync_gesture_playback()
		queue_redraw())
	_channel_poll.timeout.connect(_sync_hint_channel)
	add_child(_channel_poll)
	set_active(false)


func _add_key(key: StringName, label: String, action: Callable) -> void:
	var button: TouchTarget = HintTarget.new(label) if key == &"Hint" else TouchTarget.new(label)
	button.name = key
	add_child(button)
	button.pressed.connect(func():
		if not _active or not button.is_visible_in_tree() or button.disabled:
			return
		_interrupt_dock_cue()
		if key in [&"Undo", &"Hint", &"Collapse"]:
			_ui_click()
		action.call())
	button.draw.connect(queue_redraw)
	_targets[key] = button


func _ui_click() -> void:
	if _active and _sound_enabled:
		ui_click_requested.emit()


func request_back() -> void:
	if not _active or not is_visible_in_tree() or _completion_handoff:
		return
	_reset_pickup()
	_ui_click()
	if _taking_off:
		_hold_takeoff_for_handoff()
	manual_return_requested.emit()
	back_requested.emit()


func next_level() -> int:
	if attempt == null:
		return 0
	var catalog := load("res://assets/packing-route/catalog.tres") as JSON
	return CompletionAction.next_level(int(attempt.level.id), catalog.data.boards.size())


func _completion_action() -> void:
	if not _active or not is_visible_in_tree() or attempt == null or not attempt.is_full() or _completion_handoff:
		return
	_ui_click()
	if _taking_off:
		_finish_takeoff()
		return
	if not attempt.persisted_clear:
		back_requested.emit()
		return
	# A restored full board has no running takeoff; retain this explicit fallback.
	_completion_handoff = true
	if next_level() > 0:
		continue_requested.emit()
	else:
		back_requested.emit()


func _finish_takeoff() -> void:
	if not _taking_off or _completion_handoff:
		return
	if attempt == null or not attempt.is_full() or not attempt.persisted_clear:
		cancel_takeoff()
		_update_tools()
		return
	_hold_takeoff_for_handoff()
	if next_level() > 0:
		continue_requested.emit()
	else:
		back_requested.emit()


func _hold_takeoff_for_handoff() -> void:
	if not _taking_off or _completion_handoff:
		return
	_completion_handoff = true
	var terminal_time := _takeoff_motion.current_animation_length
	_takeoff_motion.stop()
	_takeoff_audio.stop()
	# Keep the departed/faded terminal frame under asynchronous host transitions.
	takeoff_time = terminal_time
	if _takeoff_warmed > 0:
		WechatPlatform.report("packing_takeoff_warm", {"level": int(attempt.level.id),
			"atlases": _takeoff_warmed, "tailAtlases": _takeoff_tail_reads, "maxStepMs": _takeoff_max_read_ms})
	_update_tools()


func set_sound_enabled(value: bool) -> void:
	_sound_enabled = value
	if not value:
		_sfx.stop()
		_takeoff_audio.stop()


func begin(state: Attempt) -> void:
	set_direct_dock(false, false, false)
	_cancel_control_presses()
	cancel_first_arrival()
	_grid_cache.invalidate()
	for cache in _turn_caches:
		cache.invalidate()
	_stop_gesture()
	cancel_takeoff()
	_replay_notice.stop()
	_cancel_drag()
	_touches.clear()
	_cancel_turn()
	_cancel_page_motion()
	_clear_feedback()
	_clear_notice()
	_channel_poll.reset()
	attempt = state
	_reset_cabin_intro()
	_clear_rule_tip()
	attempt.share_hints_enabled = _hint_channel.configured("share")
	attempt.video_hints_enabled = _hint_channel.configured("video")
	_pocket_ids.clear()
	for index in state.poses.size():
		if not state.level.pieces[index].get("locked", false):
			_pocket_ids.append(index)
	_page = 0
	selected = -1
	showing_rules = false
	_hint = false
	_hint_level = 0
	_hint_layout_cache.clear()
	_replay_breath_started = -1
	_update_tools()


# Boot owns the single allowance across automatic continuations. The board
# owns only this level's qualifying releases and foreground time.
func set_direct_dock(active: bool, regular: bool, spent: bool) -> void:
	_direct_dock = active
	_targets[&"Back"].accessibility_name = "回暖光船坞" if active else "返回航线"
	_dock_cue_spent = spent
	_dock_regular = active and regular and not spent and attempt != null and int(attempt.level.id) == 4
	_dock_rejections = 0
	_dock_cue_wait = DOCK_REGULAR_WAIT if _dock_regular else -1.0
	_dock_cue_left = 0.0
	_sync_gesture_playback()
	queue_redraw()


func _interrupt_dock_cue(clear_streak := false) -> void:
	if not _direct_dock:
		return
	if clear_streak:
		_dock_rejections = 0
	if _dock_cue_left > 0.0:
		_dock_cue_left = 0.0
		queue_redraw()
	_dock_cue_wait = DOCK_REGULAR_WAIT if _dock_regular else (DOCK_IDLE_WAIT if _dock_rejections >= 3 else -1.0)
	_sync_gesture_playback()


func _dock_rejected() -> void:
	if not _direct_dock or _dock_cue_spent or int(attempt.level.id) < 2:
		return
	_dock_rejections = mini(3, _dock_rejections + 1)
	_interrupt_dock_cue()


func _dock_clock_running() -> bool:
	return (_dock_cue_wait >= 0.0 or _dock_cue_left > 0.0) and _active and _gesture_focused \
		and not _gesture_paused and not showing_rules and not _taking_off and not attempt.is_full() \
		and not _gesture_paint.visible and _gesture_page_pause.is_stopped() and is_visible_in_tree() \
		and _dock_bubble.has_area()


func _dock_ready() -> bool:
	return _dock_clock_running() and _drag < 0 and _turn_press < 0 and not _page_track \
		and is_zero_approx(_page_shift) and _touches.is_empty() and _rotate_press.is_empty() \
		and _replay_notice.is_stopped()


func _advance_dock_cue(delta: float) -> void:
	if not _dock_ready():
		return
	if _dock_cue_wait >= 0.0:
		_dock_cue_wait = maxf(0.0, _dock_cue_wait - delta)
		if _dock_cue_wait == 0.0:
			_clear_blocked_feedback()
			queue_redraw() # Charge only when the bubble actually draws.
	elif _dock_cue_left > 0.0:
		_dock_cue_left = maxf(0.0, _dock_cue_left - delta)
		if _dock_cue_left == 0.0:
			_sync_gesture_playback()
		queue_redraw()


func _cabin_intro_has_phase2() -> bool:
	return _cabin_intro_mode == &"p03_turn" or _cabin_intro_mode == &"p19_gears"


func _cabin_intro_copy() -> String:
	match _cabin_intro_mode:
		&"p03_turn": return CABIN_INTRO_COPY
		&"p13_dual": return P13_INTRO_COPY
		&"p19_gears": return P19_INTRO_COPY
		&"p25_clutch": return P25_INTRO_COPY
	return ""


func _cabin_intro_primary_key() -> StringName:
	return LOCK_KEYS[0] if _cabin_intro_mode == &"p25_clutch" else TURN_KEYS[0]


func _reset_cabin_intro() -> void:
	_cabin_intro_mode = _formal_intro_mode()
	_show_cabin_intro = not _cabin_intro_mode.is_empty()
	_cabin_intro_phase = 0
	_cabin_intro_elapsed = 0.0
	_cabin_intro_phase_time = 0.0
	_cabin_intro_fade = 0.0
	_cabin_intro_hand_retired = not _cabin_intro_has_phase2()


func _dismiss_cabin_intro() -> void:
	if not _show_cabin_intro:
		return
	_show_cabin_intro = false
	_cabin_intro_phase = 0
	_cabin_intro_fade = 0.0
	_sync_gesture_playback()


func _retire_cabin_intro_hand() -> void:
	if not _show_cabin_intro:
		return
	_cabin_intro_hand_retired = true
	if _cabin_intro_phase > 1:
		_cabin_intro_phase = 1
		_cabin_intro_phase_time = 0.0
	_sync_gesture_playback()
	queue_redraw()


func _on_cabin_intro_rejected() -> void:
	if not _show_cabin_intro or _cabin_intro_hand_retired or _cabin_intro_phase >= 2:
		return
	_cabin_intro_phase = 2
	_cabin_intro_phase_time = 0.0
	if _reduced:
		_cabin_intro_fade = 1.0
	_sync_gesture_playback()
	queue_redraw()


func _cabin_intro_suppressed() -> bool:
	return (not _show_cabin_intro or attempt == null or attempt.is_full() or not _active
		or not _gesture_focused or _gesture_paused or showing_rules or _taking_off
		or _gesture_paint.visible or not _gesture_page_pause.is_stopped()
		or _hint_note_visible() or _dock_cue_left > 0.0 or _feedback == Feedback.BLOCKED
		or _cabin_intro_blocked or not is_visible_in_tree() or not _rule_tip_control.is_empty()
		or not _targets[_cabin_intro_primary_key()].visible)


func _cabin_intro_ready_for_timer() -> bool:
	return (not _cabin_intro_suppressed() and _turn_press < 0 and _drag < 0
		and not _page_track and _touches.is_empty())


func _cabin_intro_clock_running() -> bool:
	if _cabin_intro_suppressed():
		return false
	if _turn_press >= 0:
		return not _reduced and _cabin_intro_fade > 0.0
	if _reduced:
		return _cabin_intro_phase == 0 or (_cabin_intro_phase == 1 and not _cabin_intro_hand_retired)
	return true


func _advance_cabin_intro(delta: float) -> void:
	if _cabin_intro_suppressed():
		if _cabin_intro_fade > 0.0:
			_cabin_intro_fade = 0.0
			queue_redraw()
		return
	if _turn_press >= 0:
		var next_fade := 0.0 if _reduced else maxf(0.0, _cabin_intro_fade - delta / CABIN_INTRO_FADE_OUT)
		if not is_equal_approx(next_fade, _cabin_intro_fade):
			_cabin_intro_fade = next_fade
			queue_redraw()
		if _cabin_intro_fade <= 0.0:
			_sync_gesture_playback()
		return
	if _cabin_intro_ready_for_timer():
		_cabin_intro_elapsed += delta
		if _cabin_intro_phase == 0 and _cabin_intro_elapsed >= CABIN_INTRO_PHASE1_WAIT:
			_cabin_intro_phase = 1
			_cabin_intro_phase_time = 0.0
			if _reduced:
				_cabin_intro_fade = 1.0
		if _cabin_intro_phase == 1 and not _cabin_intro_hand_retired and _cabin_intro_elapsed >= CABIN_INTRO_PHASE2_WAIT:
			_cabin_intro_phase = 2
			_cabin_intro_phase_time = 0.0
			if _reduced:
				_cabin_intro_fade = 1.0
	if _cabin_intro_phase > 0:
		_cabin_intro_phase_time += delta
		_cabin_intro_fade = 1.0 if _reduced else minf(1.0, _cabin_intro_fade + delta / CABIN_INTRO_FADE_IN)
		queue_redraw()
		if _reduced and not _cabin_intro_clock_running():
			_sync_gesture_playback()


func _heavy_tip_copy(index: int) -> String:
	var pose := attempt.poses[index]
	if pose.x < 0:
		return HEAVY_TIP_COPY
	var shape := attempt.shape(index, pose.z)
	for side in attempt.cabins.size():
		var bay := attempt.cabins[side]
		var enclosed := true
		for cell in shape:
			if not bay.has_point(Vector2i(pose.x, pose.y) + cell):
				enclosed = false
				break
		if enclosed:
			return "这边已锁住，伙伴还能挪动" if side == attempt.held_cabin else HEAVY_IN_BAY_TIP_COPY
	return HEAVY_OUT_BAY_TIP_COPY


func _show_rule_tip(index: int, copy: String, delay := 0.0) -> void:
	if attempt == null or attempt.cabins.is_empty() or copy.is_empty():
		return
	_rule_tip_piece = index
	_rule_tip_control = &""
	_rule_tip_flash_control = &""
	_rule_tip_flash_left = 0.0
	_rule_tip_copy = copy
	_rule_tip_delay = maxf(0.0, delay)
	_rule_tip_left = RULE_TIP_DURATION
	_sync_gesture_playback()
	queue_redraw()


func _show_control_tip(key: StringName, copy: String, flash_key: StringName = &"") -> void:
	if attempt == null or attempt.cabins.is_empty() or copy.is_empty() or not _targets.has(key) or not _targets[key].visible:
		return
	_rule_tip_piece = -1
	_rule_tip_control = key
	_rule_tip_flash_control = flash_key
	_rule_tip_flash_left = LOCK_FLASH_DURATION if not flash_key.is_empty() else 0.0
	_rule_tip_copy = copy
	_rule_tip_delay = 0.0
	_rule_tip_left = RULE_TIP_DURATION
	_sync_gesture_playback()
	queue_redraw()


func _clear_rule_tip() -> void:
	if _rule_tip_piece < 0 and _rule_tip_control.is_empty() and _rule_tip_flash_control.is_empty() \
			and _rule_tip_left <= 0.0 and _rule_tip_delay <= 0.0 and _rule_tip_flash_left <= 0.0:
		return
	_rule_tip_piece = -1
	_rule_tip_control = &""
	_rule_tip_flash_control = &""
	_rule_tip_flash_left = 0.0
	_rule_tip_copy = ""
	_notice_edges.clear()
	_rule_tip_delay = 0.0
	_rule_tip_left = 0.0
	_sync_gesture_playback()
	queue_redraw()


func _rule_tip_suppressed() -> bool:
	if (_rule_tip_left <= 0.0 or attempt == null or attempt.is_full()
			or not _active or not _gesture_focused or _gesture_paused or showing_rules or _taking_off
			or _gesture_paint.visible or not _gesture_page_pause.is_stopped() or not is_visible_in_tree()):
		return true
	if not _rule_tip_control.is_empty():
		return not _targets.has(_rule_tip_control) or not _targets[_rule_tip_control].visible
	return _rule_tip_piece < 0 or not _piece_visible(_rule_tip_piece)


func _rule_tip_clock_running() -> bool:
	return not _rule_tip_suppressed()


func _advance_rule_tip(delta: float) -> void:
	if _rule_tip_suppressed():
		return
	if _rule_tip_delay > 0.0:
		var remain := delta - _rule_tip_delay
		_rule_tip_delay = maxf(0.0, _rule_tip_delay - delta)
		if _rule_tip_delay > 0.0:
			return
		queue_redraw()
		if remain <= 0.0:
			return
		delta = remain
	if _rule_tip_flash_left > 0.0:
		var prev_flash := _rule_tip_flash_left
		_rule_tip_flash_left = maxf(0.0, _rule_tip_flash_left - delta)
		if not _reduced or (_rule_tip_flash_left == 0.0 and prev_flash > 0.0):
			queue_redraw()
	var prev := _rule_tip_left
	_rule_tip_left = maxf(0.0, _rule_tip_left - delta)
	if _rule_tip_left <= 0.0:
		_clear_rule_tip()
	elif (not _reduced and (RULE_TIP_DURATION - prev < RULE_TIP_FADE_IN or RULE_TIP_DURATION - _rule_tip_left <= RULE_TIP_FADE_IN)) \
			or prev <= RULE_TIP_FADE_OUT or _rule_tip_left <= RULE_TIP_FADE_OUT:
		queue_redraw()


func show_replay_notice() -> void:
	_replay_notice.start(2.5)
	queue_redraw()


func fit(safe: Rect2, unit: float) -> void:
	_cancel_control_presses()
	_stop_gesture()
	_cancel_drag()
	_touches.clear()
	_cancel_turn()
	_cancel_page_motion()
	_clear_feedback()
	_safe = safe
	# Keep the hangar and navigation full width. Size the entire play area
	# from the usable height before allocating space for the hull and doors.
	if PortraitLayout.height_limited(size) and safe.has_area():
		var width := minf(safe.size.x, safe.size.y * 320.0 / 568.0)
		safe = Rect2(safe.get_center().x - width * 0.5, safe.position.y, width, safe.size.y)
		unit = minf(unit, width / 390.0)
	_unit = unit
	_hint_layout_cache.clear()
	var panel_w := minf(safe.size.x - 28 * unit, 366 * unit)
	var left := safe.get_center().x - panel_w / 2.0
	var compact := size.y / maxf(size.x, 1.0) < 2.05 if _uses_cabin_layout() else safe.size.y < 700 * unit
	var top := safe.position.y + 11 * unit
	if _uses_cabin_layout() and not compact:
		top = safe.position.y + 24 * unit
	NavKeys.place(_targets[&"Back"], _targets[&"Menu"], _safe.position.x, top + 22.0 * unit, unit, _native_capsule)
	var goal_height := (44 if compact else 58) if _uses_cabin_layout() else (45 if compact else 56)
	_goal = Rect2(left, top + (49 if _uses_cabin_layout() and compact else 50) * unit, panel_w, goal_height * unit)
	_dock_bubble = _dock_cue_rect()
	var toast_left := _targets[&"Menu"].get_rect().end.x + 10.0 * unit
	var toast_right := safe.end.x - 16.0 * unit
	var toast_width := clampf(toast_right - toast_left, 0.0, 176.0 * unit)
	_replay_toast = Rect2((toast_left + toast_right - toast_width) * 0.5, top + 7.5 * unit, toast_width, 29.0 * unit)
	var tools_y := safe.end.y - (70 if _uses_cabin_layout() else 72) * unit
	_tools = Rect2(left, tools_y, panel_w, (52 if _uses_cabin_layout() and compact else 54) * unit)
	var edit_width := minf(panel_w, (216.0 if compact else 224.0) * unit)
	_edit_tools = Rect2(safe.get_center().x - edit_width * 0.5, tools_y, edit_width, _tools.size.y)
	_minimum_hit = 44.0 * WechatPlatform.logical_scale(size)
	var key_width := floorf((edit_width - 10.0 * unit) / TOOL_KEYS.size())
	for i in TOOL_KEYS.size():
		var key_left := _edit_tools.get_center().x + (i - TOOL_KEYS.size() * 0.5) * key_width
		var key_right := key_left + key_width
		_targets[TOOL_KEYS[i]].place(Rect2(key_left, tools_y, key_right - key_left, _edit_tools.size.y), _minimum_hit)
	var pocket_height := (100 if compact else 172) * unit
	_pocket = Rect2(left, tools_y - pocket_height - 11 * unit, panel_w, pocket_height)
	var note_w := minf(safe.size.x - 24 * unit, 338 * unit)
	var shell_top := _goal.end.y + 8 * unit
	var shell_room := maxf(1.0, _pocket.position.y - 77 * unit - shell_top)
	var upper_ratio := 0.126 if compact else 0.20
	var lower_ratio := 0.087 if compact else 0.112
	var shell_w := minf(minf(safe.size.x - 12 * unit, 384 * unit), shell_room / (upper_ratio + lower_ratio + 0.38))
	var upper := shell_w * upper_ratio
	var lower := shell_w * lower_ratio
	var opening_h := minf(shell_w * 0.52, shell_room - upper - lower)
	var shell_h := upper + opening_h + lower
	var shell_y := shell_top + minf((shell_room - shell_h) * 0.18, 16 * unit)
	_shell = Rect2(safe.get_center().x - shell_w / 2, shell_y, shell_w, shell_h)
	var opening_w := shell_w * HULL_OPENING_WIDTH
	_opening = Rect2(safe.get_center().x - opening_w / 2, shell_y + upper, opening_w, opening_h)
	var grid_side := minf(_opening.size.x, _opening.size.y) - 2 * unit
	_grid = Rect2(_opening.get_center() - Vector2.ONE * grid_side / 2, Vector2.ONE * grid_side)
	_note = Rect2(safe.get_center().x - note_w / 2, floorf(_shell.end.y + 8 * unit), note_w, 56 * unit)
	if _uses_cabin_layout():
		var bearings := Art.layout(safe, unit, attempt.level, _goal, _tools, compact)
		_shell = bearings.shell
		_opening = bearings.opening
		_grid = bearings.grid
		_side_panels = Art.side_panels(_shell, _opening, _grid, not attempt.cabins.is_empty())
		_pocket = bearings.pocket
		_note = bearings.note
		_place_cabin_controls(float(bearings.controls_y))
		_place_pocket_controls()
	for side in 2:
		var visible_bay := side < attempt.cabins.size() if attempt != null else false
		_bay_clips[side].visible = visible_bay
		if visible_bay:
			var bay := attempt.cabins[side]
			_bay_clips[side].position = _grid.position + Vector2(bay.position) * _cell()
			_bay_clips[side].size = Vector2(bay.size) * _cell()
	_targets[&"Collapse"].place(Rect2(_note.end.x - 58 * unit, _note.get_center().y - 22 * unit, 56 * unit, 44 * unit), _minimum_hit)
	if WechatPlatform.is_wechat():
		_wechat_resize_cell_stamp()
		_grid_cache.release()
		for cache in _turn_caches:
			cache.release()
	_sync_doors()
	_update_tools()
	queue_redraw()


func set_native_capsule(bounds: Rect2) -> void:
	if _native_capsule == bounds:
		return
	_native_capsule = bounds
	if attempt != null and _safe.has_area():
		fit(_safe, _unit)


func _uses_cabin_layout() -> bool:
	return attempt != null


func _place_cabin_controls(top: float) -> void:
	var lock_w := 60.0 * _unit
	var gap := 8.0 * _unit
	var w := minf(92.0 * _unit, (_goal.size.x - gap) * 0.5 - lock_w - gap)
	if attempt.cabins.size() == 1:
		w = 100.0 * _unit
	var height := 34.0 * _unit
	var y := top + (44.0 * _unit - height) * 0.5
	for side in 2:
		var edge := _goal.position.x if side == 0 else _goal.end.x
		if attempt.cabins.size() == 1:
			edge = clampf(_grid.position.x, _goal.position.x, _goal.get_center().x - w - 20.0 * _unit)
		var turn_x := edge if side == 0 else edge - w
		var lock_x := turn_x + w + gap if side == 0 else turn_x - lock_w - gap
		var turn := _targets[TURN_KEYS[side]]
		turn.accessibility_name = "转船舱" if attempt.cabins.size() == 1 else ("转左舱" if side == 0 else "转右舱")
		turn.place(Rect2(turn_x, y, w, height), _minimum_hit)
		_targets[LOCK_KEYS[side]].place(Rect2(lock_x, top, lock_w, 44.0 * _unit), _minimum_hit)
		_cabin_control_bounds[TURN_KEYS[side]] = turn.visual_bounds
		_cabin_control_bounds[LOCK_KEYS[side]] = _targets[LOCK_KEYS[side]].visual_bounds


func _place_pocket_controls() -> void:
	var paged := _pocket_ids.size() > POCKET_PAGE_SIZE
	var inset := (49.0 if paged else 14.0) * _unit
	var footer := (43.0 if _pocket.size.y >= 160.0 * _unit else 35.0) if paged else 15.0
	var turn_reach := maxf(44.0 * _unit, _minimum_hit.y) + 4.0 * _unit
	var tools_top := _targets[&"Undo"].get_rect().position.y
	var clearance := tools_top - (_pocket.end.y - footer * _unit)
	var lift := minf(maxf(0, turn_reach - clearance), maxf(0, _pocket.position.y - _note.position.y - 37 * _unit))
	_pocket.position.y -= lift
	_note.size.y = minf(_note.size.y, maxf(0, _pocket.position.y - _note.position.y - 5 * _unit))
	var top := _pocket.position.y + 25.0 * _unit
	var floor_y := minf(_pocket.end.y - footer * _unit, tools_top - turn_reach)
	# The three columns span the whole light paper, so drops use that same width.
	var paper := Art.pocket_paper_bounds(_pocket)
	_slot_area = Rect2(paper.position.x, top, paper.size.x, floor_y - top)
	_page_area = Rect2(_pocket.position.x + inset, floor_y + 2.0 * _unit,
		_pocket.size.x - 2.0 * inset, 22.0 * _unit)
	if _touch_paging:
		# Preserve the whole paper as a drop target. The row inside it reserves
		# space for both the rotation disk and the instruction.
		var height := (184.0 if size.y / size.x < 2.05 else 190.0) * _unit
		height = minf(height, tools_top - 6 * _unit - _grid.end.y - 5 * _unit)
		_pocket = Rect2(_pocket.position.x, tools_top - 6 * _unit - height, _pocket.size.x, height)
		var paper_row := Art.pocket_paper_bounds(_pocket)
		_slot_area = Rect2(paper_row.position, paper_row.size)
		_page_area = Rect2(paper_row.position.x, paper_row.end.y - 30 * _unit, paper_row.size.x, 24 * _unit)
		# Reclaim only the unplayable ramp. Never change the grid or its cells.
		_shell.size.y = minf(_shell.size.y, _pocket.position.y - 5 * _unit - _shell.position.y)
		var note_top := _shell.end.y + 5 * _unit
		var room := _pocket.position.y - note_top - 5 * _unit
		_note = Rect2(_note.position.x, note_top, _note.size.x, minf(44 * _unit, room))
		if _note.size.y < 30 * _unit:
			_note = _goal
		paper = paper_row
	_pocket_clip.position = paper.position + Vector2(2, 0) * _unit
	_pocket_clip.size = paper.size - Vector2(4, 0) * _unit
	var half := Vector2.ONE * 22.0 * _unit
	_targets[&"PrevPage"].place(Rect2(Vector2(_pocket.position.x + 22.0 * _unit, _slot_area.get_center().y) - half, half * 2.0), _minimum_hit)
	_targets[&"NextPage"].place(Rect2(Vector2(_pocket.end.x - 22.0 * _unit, _slot_area.get_center().y) - half, half * 2.0), _minimum_hit)


func _formal_intro_mode() -> StringName:
	# Display order differs from localId and saveId. Check only when starting a round.
	if attempt == null:
		return &""
	var boards: Array = Attempt.CATALOG.data.boards
	var id := int(attempt.level.id)
	if id == 3 and boards.size() > 2 and attempt.level == boards[2]:
		return &"p03_turn"
	if id == 13 and boards.size() > 12 and attempt.level == boards[12]:
		return &"p13_dual"
	if id == 19 and boards.size() > 18 and attempt.level == boards[18]:
		return &"p19_gears"
	if id == 25 and boards.size() > 24 and attempt.level == boards[24]:
		return &"p25_clutch"
	return &""


func _pocket_instruction() -> String:
	if attempt == null or attempt.is_full():
		return ""
	var paged := _touch_paging and _page_count() > 1
	return "- 拖伙伴登船，横滑翻页 -" if paged else "- 拖伙伴登船 -"


func _pocket_footer() -> Rect2:
	var paper := Art.pocket_paper_bounds(_pocket)
	var copy := _pocket_instruction()
	var pixels := maxi(24, roundi(12 * _unit * 2))
	var ink := CanvasText.ink_bounds(FONT, copy, pixels)
	var extent := ink.size / 2
	return Rect2(Vector2(paper.get_center().x - extent.x * 0.5, paper.end.y - 8 * _unit - extent.y), extent)


func _pocket_dots() -> Array[Vector2]:
	var dots: Array[Vector2] = []
	if not _touch_paging or _page_count() < 2 or attempt.is_full():
		return dots
	var paper := Art.pocket_paper_bounds(_pocket)
	# The complete 7px outer circle clears the side rim, rivet and plaque.
	for i in _page_count():
		dots.append(Vector2(paper.end.x - (14 + (_page_count() - 1 - i) * 14) * _unit,
			paper.position.y + 14 * _unit))
	return dots


func _pocket_text(copy: String, center: Vector2, font_size: float, color: Color) -> void:
	var pixels := maxi(24, roundi(font_size * _unit * 2))
	var ink := CanvasText.ink_bounds(FONT, copy, pixels)
	draw_set_transform(center, 0, Vector2.ONE * 0.5)
	draw_string(FONT, -ink.get_center(), copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, color)
	draw_set_transform(Vector2.ZERO)


func set_active(enabled: bool) -> void:
	if _taking_off and _active != enabled:
		_takeoff_audio.stream_paused = not enabled
		if enabled and not _completion_handoff:
			_takeoff_motion.play(_takeoff_motion.assigned_animation)
		elif not enabled:
			_takeoff_motion.pause()
	var resuming := enabled and not _active
	_active = enabled
	if resuming:
		_sync_hint_channel()
	if not enabled:
		_interrupt_dock_cue()
		_cancel_control_presses()
		_grid_cache.release()
		for cache in _turn_caches:
			cache.release()
		_stop_gesture()
		_replay_notice.stop()
		_cancel_drag()
		_cancel_turn()
		_cancel_page_motion()
		_clear_notice()
		_touches.clear()
		_clear_feedback()
		_clear_rule_tip()
		_sfx.stop()
	mouse_filter = Control.MOUSE_FILTER_STOP if enabled else Control.MOUSE_FILTER_IGNORE
	_update_tools()


func set_reduced_motion(enabled: bool) -> void:
	if _reduced != enabled:
		var held := _drag
		var held_progress := _pickup_progress
		_reduced = enabled
		if enabled:
			cancel_first_arrival()
		_stop_gesture()
		_clear_feedback()
		if held >= 0:
			_pickup_piece = held
			_pickup_progress = 1.0 if enabled else held_progress
			_sync_pickup_offset()
		_cancel_page_motion()
		if _taking_off and not _completion_handoff:
			_play_takeoff()
		_sync_ambient()
		_update_tools()


func show_rules() -> void:
	_clear_blocked_feedback()
	_interrupt_dock_cue(true)
	cancel_first_arrival()
	_stop_gesture()
	_clear_constraint()
	_clear_rule_tip()
	_reset_pickup()
	showing_rules = true
	_hint = false
	_hint_level = 0
	_hint_layout_cache.clear()
	_replay_breath_started = -1
	_update_tools()


func restart() -> void:
	_interrupt_dock_cue(true)
	_cancel_control_presses()
	cancel_first_arrival()
	_stop_gesture()
	cancel_takeoff()
	_cancel_drag()
	_touches.clear()
	_clear_feedback()
	_clear_notice()
	_cancel_turn()
	_cancel_page_motion()
	attempt.restart()
	_reset_cabin_intro()
	_clear_rule_tip()
	_page = 0
	selected = -1
	showing_rules = false
	_hint = false
	_hint_level = 0
	_update_tools()


func _start_takeoff(first_clear: bool) -> void:
	if not _active or _taking_off or attempt == null or not attempt.is_full() or not attempt.persisted_clear:
		return
	_reset_pickup()
	_clear_rule_tip()
	cancel_first_arrival()
	_taking_off = true
	_grand_takeoff = first_clear and attempt.level.get("takeoff_tier", "standard") == "grand"
	if _grand_takeoff:
		_takeoff_art.prepare_grand()
	_boarding_order.clear()
	# Scan backward to use the most recent boarding when a partner went back to the pocket.
	for step in range(attempt.history.size() - 1, -1, -1):
		for index in attempt.poses.size():
			if attempt.history[step][index].x < 0 and index not in _boarding_order:
				_boarding_order.append(index)
	for index in range(attempt.poses.size() - 1, -1, -1):
		if index not in _boarding_order:
			_boarding_order.append(index)
	_boarding_order.reverse()
	_play_takeoff()
	_update_tools()


func _play_takeoff() -> void:
	_takeoff_motion.stop()
	_takeoff_audio.stop()
	takeoff_time = 0.0
	var clip := &"grand" if _grand_takeoff else &"takeoff"
	if _reduced:
		clip = &"reduced_grand" if _grand_takeoff else &"reduced"
	elif _sound_enabled:
		_takeoff_audio.play()
		_takeoff_audio.stream_paused = not _active
	_takeoff_motion.play(clip)
	_takeoff_motion.advance(0.0)
	if not _active:
		_takeoff_motion.pause()


func _warm_during_takeoff() -> void:
	# Leave a clean frame between reads. A skip or slow device leaves the rest for handoff.
	if not WechatPlatform.is_wechat() or _reduced or _completion_handoff or not _active \
			or _gesture_paused or not _gesture_focused or not is_visible_in_tree():
		return
	var frame := Engine.get_process_frames()
	if _takeoff_warm_frame < 0 or frame < _takeoff_warm_frame:
		return
	if _takeoff_warm_frame == 0:
		var next := next_level()
		if next == 0 or Art.begin_wechat_takeoff_warm(next) == 0:
			_takeoff_warm_frame = -1
			return
	var started := Time.get_ticks_msec()
	var done := Art.step_wechat_fabric_warm()
	_takeoff_max_read_ms = maxi(_takeoff_max_read_ms, Time.get_ticks_msec() - started)
	_takeoff_warmed += 1
	if takeoff_time >= SWEEP_PEAK:
		_takeoff_tail_reads += 1
	# At the host's 60 Hz active rate a 45 ms read costs three frames. Give
	# that many frames back to the animation before attempting another one.
	var clean_frames := maxi(1, ceili(_takeoff_max_read_ms * 60.0 / 1000.0))
	_takeoff_warm_frame = -1 if done else frame + 1 + clean_frames


func cancel_takeoff() -> void:
	_completion_handoff = false
	_takeoff_warm_frame = 0
	_takeoff_warmed = 0
	_takeoff_tail_reads = 0
	_takeoff_max_read_ms = 0
	if _taking_off:
		_taking_off = false
		_takeoff_motion.stop()
		_takeoff_audio.stop()
		takeoff_time = 0.0


func begin_first_arrival() -> void:
	if _reduced or _taking_off or first_arrival_active or not _p01_rotation_hidden():
		return
	first_arrival_active = true
	_arrival_taken = false
	_arrival_motion.speed_scale = 1.0
	_arrival_motion.play(&"first_arrival")
	_arrival_motion.advance(0.0)


func suspend_first_arrival(blocked: bool) -> void:
	# Input remains disabled under the loading layer even while the doors animate.
	if not first_arrival_active:
		return
	if blocked:
		_arrival_motion.pause()
	elif not _arrival_motion.is_playing():
		_arrival_motion.play()


func cancel_first_arrival() -> void:
	if not first_arrival_active:
		return
	first_arrival_active = false
	_arrival_motion.stop()
	_sync_doors()
	queue_redraw()


func _sync_doors() -> void:
	if not is_instance_valid(_takeoff_art):
		return
	if first_arrival_active:
		_takeoff_art.visible = _arrival_doors.x > 0.0
		if _takeoff_art.visible:
			_takeoff_art.show_sliding_doors(_grid.grow(0.25), _arrival_doors, _unit)
		return
	var sliding := _taking_off and not _reduced and takeoff_time > TakeoffArt.CLOSE_AT and takeoff_time < TakeoffArt.SEAL_AT
	_takeoff_art.visible = sliding
	if sliding:
		_takeoff_art.show_sliding_doors(_grid.grow(0.25), TakeoffArt.takeoff_doors(takeoff_time), _unit)


func cell_center(cell: Vector2i) -> Vector2:
	return _grid.position + (Vector2(cell) + Vector2(0.5, 0.5)) * _cell()


func piece_bounds(index: int) -> Rect2:
	var pose := attempt.poses[index]
	var extent := _piece_extent(index)
	if pose.x >= 0:
		return Rect2(_grid.position + Vector2(pose.x, pose.y) * _cell(), extent * _cell())
	if _uses_cabin_layout():
		var slot := _pocket_slots.find(index)
		if slot < 0:
			return Rect2()
		var pocket_cell := _pocket_cell(extent)
		var center := Vector2(_pocket_slot_x(_pocket_slots, slot), _pocket_row_y())
		return Rect2(center - extent * pocket_cell * 0.5, extent * pocket_cell)
	var slot := _pocket.position + _pocket.size * Vector2(0.28 + index * 0.44, 0.56)
	var slot_cell := minf(50 * _unit, (_pocket.size.y - 22 * _unit) * 0.5)
	var floor_y := _edit_tools.position.y - 46.0 * _unit
	slot_cell = minf(slot_cell, maxf(_unit, floor_y - _pocket.position.y - 22 * _unit) * 0.5)
	slot.y = minf(slot.y, floor_y - extent.y * slot_cell * 0.5)
	return Rect2(slot - extent * slot_cell * 0.5, extent * slot_cell)


func _pocket_slot_width() -> float:
	return Art.pocket_paper_bounds(_pocket).size.x / float(POCKET_PAGE_SIZE)


func _pocket_cell(extent: Vector2) -> float:
	if not _touch_paging:
		var width := _pocket_slot_width() - 8.0 * _unit
		return minf(36.0 * _unit, minf(width / extent.x, maxf(_unit, _slot_area.size.y) / extent.y))
	# Leave room for page peeks on the outside and for the shadow in each
	# gutter. A horizontal bar may use the third's width, not just its height.
	var height := _pocket_row_height()
	var width := minf(_pocket_slot_width() - 16.0 * _unit, height * 1.16)
	return minf(31.0 * _unit, minf(width / extent.x, height / extent.y))


func _pocket_row_height() -> float:
	# Fixed bands keep the row still when the instruction changes on selection.
	var space := _slot_area.end.y - Art.pocket_plaque_bounds(_pocket).end.y
	return maxf(_unit, space - (POCKET_KNOB_BAND + POCKET_FOOTER_BAND) * _unit)


func _pocket_row_y() -> float:
	if not _touch_paging:
		return _slot_area.get_center().y
	return _slot_area.end.y - POCKET_FOOTER_BAND * _unit - _pocket_row_height() * 0.5


func _pocket_turn_size(index: int) -> Vector2:
	# Fit the rotating rectangle, including its diagonal, to the same slot.
	# Both drawing and the live knob use this pre-rotation size.
	var prior := _piece_extent_for(index, _motion_before[index].z)
	var cell := lerpf(_pocket_cell(prior), _pocket_cell(_piece_extent(index)), feedback_progress)
	var angle := PI * 0.5 * feedback_progress
	var projected := prior * cos(angle) + Vector2(prior.y, prior.x) * sin(angle)
	var limit := minf((_pocket_slot_width() - 16.0 * _unit) / projected.x, _pocket_row_height() / projected.y)
	return prior * minf(cell, limit)


## Every page keeps three fixed columns on the light paper. A page with fewer
## waiting partners centres that group; `slots` already holds the refilled order.
func _pocket_slot_x(slots: Array[int], slot: int) -> float:
	var paper := Art.pocket_paper_bounds(_pocket)
	var width := _pocket_slot_width()
	var first := slot - slot % POCKET_PAGE_SIZE
	var occupied := 0
	var position := -1
	for candidate in range(first, mini(first + POCKET_PAGE_SIZE, slots.size())):
		if slots[candidate] < 0:
			continue
		if candidate == slot:
			position = occupied
		occupied += 1
	if position < 0:
		return paper.get_center().x
	return paper.position.x + (paper.size.x - width * occupied) * 0.5 + (position + 0.5) * width


func _piece_extent(index: int) -> Vector2:
	return _piece_extent_for(index, attempt.poses[index].z)


func _piece_extent_for(index: int, rotation: int) -> Vector2:
	var extent := Vector2i.ONE
	for point in attempt.shape(index, rotation):
		extent = extent.max(point + Vector2i.ONE)
	return Vector2(extent)


func _cell() -> float:
	return _grid.size.x / float(attempt.level.width)


func _hint_note_visible() -> bool:
	return _hint and (_gesture_lamp.is_empty() or not _gesture_copy.is_empty())


func _update_tools() -> void:
	if _targets.is_empty():
		return
	for target in _targets.values():
		target.disabled = not _active
	if attempt != null:
		_sync_pocket()
		var full := attempt.is_full()
		# P19 turns are linked. P13 can still teach with either independent cabin.
		_cabin_intro_blocked = (_show_cabin_intro and _cabin_intro_mode in [&"p13_dual", &"p19_gears"]
			and not attempt.cabin_turn_status(0).allowed
			and (_cabin_intro_mode == &"p19_gears" or not attempt.cabin_turn_status(1).allowed))
		for key in TOOL_KEYS:
			_targets[key].visible = not full
		_targets[&"Undo"].disabled = not _active or attempt.history.is_empty()
		var exit := _targets[&"Return"]
		var inset := maxf(0.0, (_tools.size.x - 156.0 * _unit) * 0.5) if _taking_off else 0.0
		exit.place(_tools.grow_individual(-inset, 0, -inset, 0), _minimum_hit)
		exit.visible = full
		var retry := _targets[&"RetrySave"]
		retry.visible = full and not attempt.persisted_clear
		if retry.visible:
			var half := (_tools.size.x - 8 * _unit) * 0.5
			retry.place(Rect2(_tools.position, Vector2(half, _tools.size.y)), _minimum_hit)
			exit.place(Rect2(_tools.position + Vector2(half + 8 * _unit, 0), Vector2(half, _tools.size.y)), _minimum_hit)
		exit.accessibility_name = "跳过起飞" if _taking_off else CompletionAction.label(next_level() if attempt.persisted_clear else 0)
	_targets[&"Collapse"].visible = (showing_rules or _hint_note_visible()) and attempt != null and not attempt.is_full()
	for side in 2:
		var available := attempt != null and side < attempt.cabins.size() and not attempt.is_full()
		_targets[TURN_KEYS[side]].visible = available
		_targets[TURN_KEYS[side]].disabled = not _active or not available or attempt.held_cabin == side
		_targets[LOCK_KEYS[side]].visible = available and attempt.level.get("clutch", false)
	for key in [&"PrevPage", &"NextPage"]:
		_targets[key].visible = not _touch_paging and _uses_cabin_layout() and _page_count() > 1 and not attempt.is_full()
	_targets[&"PrevPage"].disabled = not _active or _page == 0 or _drag >= 0
	_targets[&"NextPage"].disabled = not _active or _page >= _page_count() - 1 or _drag >= 0
	_update_lamp()
	_place_rotate_control()
	_pocket_canvas.queue_redraw()
	_sync_ambient()
	queue_redraw()


func _clockwise_pose(index: int) -> Vector3i:
	var pose := attempt.poses[index]
	return Vector3i(pose.x, pose.y, (pose.z + 1) % 4)


func _rotatable(index: int) -> bool:
	return index >= 0 and attempt.can_move(index, _clockwise_pose(index))


func _p01_rotation_hidden() -> bool:
	# UI-only teaching exception. The formal catalog identity keeps legacy fixtures
	# and every later level on the existing legal-rotation contract.
	return attempt != null and int(attempt.level.id) == 1 and attempt.level == Attempt.CATALOG.data.boards[0]


func _place_rotate_control() -> void:
	var button := _targets[&"Rotate"]
	# Keep both the knob and the surrounding keys at their pressed positions.
	if button.is_pressed():
		if _rotate_press != _rotation_context():
			_rotate_press.clear()
		return
	if _targets[LOCK_KEYS[0]].is_pressed() or _targets[LOCK_KEYS[1]].is_pressed():
		return
	var layout := _rotate_layout(selected)
	_rotate_enabled = layout.get("enabled", false)
	if not _rotation_conflicts.is_empty() and (_constraint_piece != selected or _rotate_enabled or layout.is_empty()):
		_clear_constraint()
	button.visible = not layout.is_empty()
	button.disabled = layout.is_empty()
	if button.visible:
		button.accessibility_name = "旋转" if _rotate_enabled else "查看旋转受阻位置"
		_rotate_anchor = layout.anchor
		button.place(layout.hit)
		button.visual_bounds = layout.face
	if _drag < 0 and _turn_press < 0:
		_reserve_rotate_clearance(layout.get("hit", Rect2()))


func _reserve_rotate_clearance(hit: Rect2) -> void:
	_compact_cabin_controls = false
	var keys: Array[StringName] = []
	for key in [TURN_KEYS[0], LOCK_KEYS[0], LOCK_KEYS[1], TURN_KEYS[1]]:
		if _cabin_control_bounds.has(key):
			_targets[key].place(_cabin_control_bounds[key], _minimum_hit)
		if _targets[key].visible:
			keys.append(key)
	if not hit.has_area() or not keys.any(func(key): return _targets[key].get_rect().intersects(hit)):
		return
	var gap := maxf(8.0 * _unit, 8.0)
	# A tablet has extra floor beside the ship. Keep displaced cabin keys inset
	# from both screen edges, including when a fractional scale rounds the hit box.
	var bounds := _safe
	if PortraitLayout.height_limited(size):
		bounds = bounds.grow_individual(-gap, 0, -gap, 0)
	# First move only a colliding key, retaining its full label and width.
	var moved_all := true
	for key in keys:
		var control := _targets[key]
		if not control.get_rect().intersects(hit):
			continue
		var original := control.visual_bounds
		var placed := false
		for x in [bounds.position.x, hit.end.x + gap, hit.position.x - gap - control.size.x, bounds.end.x - control.size.x]:
			var candidate := Rect2(Vector2(x, control.position.y), control.size)
			if not bounds.encloses(candidate) or candidate.intersects(hit.grow(gap)):
				continue
			if keys.any(func(other): return other != key and candidate.intersects(_targets[other].get_rect().grow(gap))):
				continue
			control.place(Rect2(candidate.get_center() - original.size * 0.5, original.size), _minimum_hit)
			placed = true
			break
		if not placed:
			moved_all = false
			break
	if moved_all:
		return
	# A four-key clutch row has no spare 44px slot. Keep its order and semantics,
	# using compact labelled keys in the two free spans beside the partner knob.
	_compact_cabin_controls = true
	var side := maxf(44.0 * _unit, maxf(_minimum_hit.x, _minimum_hit.y))
	var left_slots := maxi(0, floori((hit.position.x - bounds.position.x) / (side + gap)))
	var right_slots := maxi(0, floori((bounds.end.x - hit.end.x) / (side + gap)))
	var left_count := clampi(keys.size() / 2, maxi(0, keys.size() - right_slots), mini(keys.size(), left_slots))
	for i in keys.size():
		var x := bounds.position.x + i * (side + gap) if i < left_count else bounds.end.x - (keys.size() - i) * side - (keys.size() - i - 1) * gap
		var original: Rect2 = _cabin_control_bounds[keys[i]]
		_targets[keys[i]].place(Rect2(x, original.get_center().y - side * 0.5, side, side), _minimum_hit)


func _rotate_layout(index: int, view_page := -1) -> Dictionary:
	if (attempt == null or not _active or attempt.is_full() or _drag >= 0 or _page_track
			or _turn_press >= 0 or not is_zero_approx(_page_shift) or _p01_rotation_hidden()
			or not _piece_visible(index, view_page) or _feedback == Feedback.TURN):
		return {}
	var piece: Dictionary = attempt.level.pieces[index]
	if piece.get("locked", false) or piece.get("heavy", false):
		return {}
	var body := piece_bounds(index)
	# One anchor in both locations: the horizontal centre of the occupied bounds.
	# The full hit area stays above the body; board cells may sit under this local
	# control, but moving it onto a side rail breaks its ownership and reach.
	var half := maxf(22.0 * _unit, maxf(_minimum_hit.x, _minimum_hit.y) * 0.5)
	var anchor := Vector2(body.get_center().x, body.position.y)
	if _feedback == Feedback.ROTATE and _feedback_piece == index and feedback_progress < 1.0 \
			and attempt.poses[index].x < 0 and not _motion_before.is_empty():
		var angle := PI * 0.5 * feedback_progress
		var extent := _pocket_turn_size(index)
		anchor.y = body.get_center().y - 0.5 * (extent.x * sin(angle) + extent.y * cos(angle))
	var center := anchor - Vector2(0, half + 2.0 * _unit)
	var hit := Rect2(center - Vector2.ONE * half, Vector2.ONE * half * 2.0)
	# Keep the painted disk close to the body, inside the lower part of the
	# larger touch target. Its centre is still an actual clickable point.
	var face := Rect2(Vector2(anchor.x - 15.0 * _unit, hit.end.y - 30.0 * _unit), Vector2.ONE * 30.0 * _unit)
	return {"hit": hit, "face": face, "anchor": anchor, "enabled": _rotatable(index)}


func _page_count() -> int:
	return maxi(1, ceili(float(_pocket_slots.size()) / POCKET_PAGE_SIZE))


func _pocket_layout(returning := -1) -> Array[int]:
	var slots := _pocket_ids.duplicate()
	for slot in slots.size():
		if slots[slot] != returning and attempt.poses[slots[slot]].x >= 0:
			slots[slot] = -1
	# Keep each waiting partner in place unless an earlier page has a vacancy.
	for slot in slots.size():
		if slots[slot] >= 0:
			continue
		var next_page := slot - slot % POCKET_PAGE_SIZE + POCKET_PAGE_SIZE
		for source in range(next_page, slots.size()):
			if slots[source] >= 0:
				slots[slot] = slots[source]
				slots[source] = -1
				break
	while not slots.is_empty() and slots.back() < 0:
		slots.pop_back()
	return slots


func _sync_pocket() -> void:
	_pocket_slots = _pocket_layout()
	if _page >= _page_count():
		_page = _page_count() - 1
		_cancel_page_motion()
	if selected >= 0 and not _piece_visible(selected):
		selected = -1


func _piece_visible(index: int, view_page := -1) -> bool:
	if index < 0 or index >= attempt.poses.size():
		return false
	if not _uses_cabin_layout() or attempt.poses[index].x >= 0:
		return true
	var page := _page if view_page < 0 else view_page
	var slot := _pocket_slots.find(index)
	return slot >= page * POCKET_PAGE_SIZE and slot < (page + 1) * POCKET_PAGE_SIZE


func _sync_ambient() -> void:
	if not _active or _reduced or attempt == null or attempt.is_full():
		_ambient_motion.stop()
		ambient_left = 0.0
		ambient_right = 0.0
	elif showing_rules or _hint_note_visible() or _gesture_paint.visible or not _gesture_page_pause.is_stopped() or _drag >= 0 or _turn_press >= 0 or _page_track:
		_ambient_motion.pause()
	elif WechatPlatform.is_wechat():
		_ambient_motion.pause()
	elif not _ambient_motion.is_playing():
		_ambient_motion.play(&"ambient_idle")


func _undo() -> void:
	_clear_constraint()
	_clear_rule_tip()
	var previous := attempt.poses.duplicate()
	var held := attempt.held_cabin
	if attempt.undo():
		_interrupt_dock_cue(true)
		_stop_gesture()
		_hint = false
		_hint_level = 0
		_clear_notice()
		if held != attempt.held_cabin:
			_begin_feedback(Feedback.LOCK, -1)
			_locked_side = attempt.held_cabin if attempt.held_cabin >= 0 else held
			var restored := "两舱联动" if attempt.held_cabin < 0 else ("锁定左舱" if _locked_side == 0 else "锁定右舱")
			_show_control_tip(LOCK_KEYS[_locked_side], "已撤销 · 恢复" + restored)
		else:
			for index in previous.size():
				if previous[index] != attempt.poses[index]:
					_begin_feedback(Feedback.SETTLED, index)
					break
	_update_tools()


func _cancel_control_presses() -> void:
	_rotate_press.clear()
	for button in _targets.values():
		TouchTarget.cancel_press(button)


func _rotation_context() -> Dictionary:
	return {"index": selected, "geometry": attempt._gesture_geometry()}


func _end_rotate_press() -> void:
	_rotate_press.clear()
	_place_rotate_control()


func _release_rotate() -> void:
	if _rotate_press == _rotation_context():
		_rotate()


func _rotate() -> void:
	var layout := _rotate_layout(selected)
	if layout.is_empty() or not _targets[&"Rotate"].visible or _targets[&"Rotate"].disabled:
		return
	_clear_notice()
	var pose := _clockwise_pose(selected)
	if not layout.enabled:
		_dock_rejected()
		_clear_feedback()
		_rotation_conflicts = attempt.blocked_cells(selected, pose)
		_show_constraint(selected, 0.45)
		return
	_commit(selected, pose, attempt.poses.duplicate() if _uses_cabin_layout() else [])


func _gesture_state() -> String:
	return _gesture_lamp


func _gesture_bubble_rect() -> Rect2:
	var lamp := _targets[&"Hint"].visual_bounds.get_center() - Vector2(0, 9) * _unit
	return GesturePaint.bubble_rect(_gesture_lamp, lamp, _unit, _safe.end.x - 5 * _unit, EXHAUSTED_COPY)


func _update_lamp() -> void:
	var hint := _targets[&"Hint"] as HintTarget
	var previous_lamp := _gesture_lamp
	var state := attempt.gesture_status() if attempt != null and attempt.gesture_enabled() else {}
	_gesture_lamp = str(state.get("state", ""))
	_gesture_free = int(state.get("free_remaining", 0))
	match _gesture_lamp:
		"pending":
			if state.phase == "earned":
				_gesture_lamp = "claim"
			elif _hint_channel.enabled():
				_gesture_lamp = "waiting"
			else:
				# A waiting order is not an earned credit. Retain it for its host.
				_gesture_lamp = "unavailable"
		"exhausted": _gesture_lamp = "empty"
		"share", "video":
			if not _hint_channel.available(_gesture_lamp):
				_gesture_lamp = "unavailable"
	if _gesture_lamp == "replay" and (previous_lamp != "replay" or _replay_breath_started < 0):
		_replay_breath_started = Time.get_ticks_msec()
	_channel_poll.sync(str(state.get("request_id", "")), _gesture_lamp == "waiting" and _active and _gesture_focused and not _gesture_paused)
	var names := {"free": "还可免费查看一步", "replay": "免费再看一遍当前动作", "share": "自愿分享，返回后可查看一步",
		"video": "看完一段短片可得一次指引", "empty": EXHAUSTED_COPY, "claim": "已有一次指引，点提示查看", "waiting": "正在等待返回",
		"unavailable": "暂时无法查看新指引"}
	if state.get("phase") == "waiting":
		names.unavailable = "上次指引暂时无法领取"
	hint.accessibility_name = "提示，" + str(names[_gesture_lamp]) if names.has(_gesture_lamp) else "提示"
	hint.accessibility_description = _gesture_copy if _hint and not _gesture_lamp.is_empty() else ""
	if _hint and not _gesture_lamp.is_empty():
		match str(_hint_step.get("type", "")):
			"rotate": hint.accessibility_description = "点描边伙伴正上方的转向钮"
			"place":
				hint.accessibility_description = "把伙伴 %s 放到船舱第 %d 行第 %d 格。" % [
					_hint_step.id, int(_hint_step.y) + 1, int(_hint_step.x) + 1]
			"return": hint.accessibility_description = "把伙伴 %s 拖回候船口袋。%s" % [_hint_step.id, _gesture_copy]
			"holdCabin", "hold": hint.accessibility_description = _gesture_copy
			"turnCabin", "turn": hint.accessibility_description = "点船舱边框上的「%s」。" % _targets[TURN_KEYS[int(_hint_step.index)]].accessibility_name
	hint.set_paper(_gesture_bubble_rect())
	_gesture_lamp_canvas.visible = hint.visible and not _gesture_lamp.is_empty()
	_gesture_lamp_canvas.queue_redraw()
	_sync_gesture_playback()


func _replay_breathing() -> bool:
	return (not _reduced and _gesture_lamp == "replay" and _gesture_lamp_canvas.visible
		and Time.get_ticks_msec() - _replay_breath_started < REPLAY_BREATH_MS)


func _sync_gesture_playback() -> void:
	var watching := _gesture_paint.visible or not _gesture_page_pause.is_stopped()
	set_process(_active and _gesture_focused and not _gesture_paused
		and (_blocked_left > 0.0 or watching or _replay_breathing() or _dock_clock_running() or _cabin_intro_clock_running() or _rule_tip_clock_running()))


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
	var hint := _targets[&"Hint"]
	var lamp := hint.visual_bounds.get_center() - Vector2(0, 9) * _unit
	if hint.is_pressed() and not hint.disabled:
		lamp.y += 1.5 * _unit
	_gesture_lamp_canvas.draw_texture_rect_region(LEATHER, Rect2(lamp - Vector2(7, 10) * _unit,
		Vector2(14, 20) * _unit), LEATHER_LANTERN, _lamp_tint())
	GesturePaint.draw_toolbar_mark(_gesture_lamp_canvas, _gesture_lamp, lamp, _gesture_bubble_rect(),
		_unit, _gesture_free, Rect2(), EXHAUSTED_COPY)


func _process(delta: float) -> void:
	if _blocked_left > 0.0:
		_blocked_left = maxf(0.0, _blocked_left - delta)
		if _blocked_left == 0.0:
			_clear_blocked_feedback()
	_advance_dock_cue(delta)
	_advance_cabin_intro(delta)
	_advance_rule_tip(delta)
	if _gesture_paint.visible or not _gesture_page_pause.is_stopped():
		var target := _hint_target()
		if _gesture_play_page != _page or not is_zero_approx(_page_shift) or (target >= 0 and not _piece_visible(target)):
			_stop_gesture()
		elif not _gesture_page_pause.is_stopped() and not _reduced:
			queue_redraw()
	if not _reduced and _gesture_lamp == "replay":
		_gesture_lamp_canvas.queue_redraw()
		if not _replay_breathing():
			_sync_gesture_playback()


func _stop_gesture() -> void:
	_gesture_first_frame = ""
	_gesture_play_page = -1
	if not _gesture_page_pause.is_stopped():
		_gesture_page_pause.stop()
		_sync_gesture_playback()
		queue_redraw()
	if _gesture_paint.visible:
		_gesture_paint.stop()
		_sync_ambient()


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED: _gesture_paused = true
		NOTIFICATION_APPLICATION_RESUMED: _gesture_paused = false
		NOTIFICATION_APPLICATION_FOCUS_OUT: _gesture_focused = false
		NOTIFICATION_APPLICATION_FOCUS_IN: _gesture_focused = true
		_: return
	if is_node_ready():
		if _gesture_paused or not _gesture_focused:
			_clear_blocked_feedback()
			_interrupt_dock_cue()
			_clear_rule_tip()
			_cancel_control_presses()
			_cancel_turn()
			_cancel_drag()
			_reset_pickup()
			_touches.clear()
			_channel_poll.stop()
			_stop_gesture()
		else:
			_sync_hint_channel()
		_update_tools()


func _gesture_drawing() -> void:
	if _gesture_first_frame.is_empty() or not _gesture_paint.is_visible_in_tree():
		return
	var id := _gesture_first_frame
	_gesture_first_frame = ""
	if not attempt.gesture_mark_presented(id):
		_gesture_feedback("上次指引待领取")
		selected = -1
		_update_tools()


func _gesture_can_present(action: Dictionary) -> bool:
	if (not _active or not is_visible_in_tree() or not _gesture_focused or _gesture_paused
			or _taking_off or _drag >= 0 or _page_track or not is_zero_approx(_page_shift)):
		return false
	var spec := _gesture_spec(action, _gesture_target_page(action))
	if action.get("type") == "rotate" and spec.get("enabled", false) != true:
		return false
	return GesturePaint.can_present(spec)


func _gesture_target_page(action: Dictionary) -> int:
	var index := _gesture_piece(action)
	if index >= 0:
		var slot := _pocket_slots.find(index)
		if slot >= 0:
			return floori(float(slot) / POCKET_PAGE_SIZE)
	return _page


func _gesture_cabin_spec(action: Dictionary) -> Dictionary:
	var side := int(action.get("index", -1))
	if side < 0 or side >= attempt.cabins.size():
		return {}
	var holding: bool = action.type in ["holdCabin", "hold"]
	var control := _targets[LOCK_KEYS[side] if holding else TURN_KEYS[side]]
	if not control.visible or not _safe.encloses(control.get_rect()):
		return {}
	if holding:
		return {"kind": "holdCabin", "unit": _unit, "control_rect": control.visual_bounds}
	var status := attempt.cabin_turn_status(side)
	if not status.allowed:
		return {}
	var groups: Array[Dictionary] = []
	for group: Dictionary in status.groups:
		var bay := attempt.cabins[int(group.index)]
		var cabin := Rect2(_grid.position + Vector2(bay.position) * _cell(), Vector2(bay.size) * _cell())
		var parts: Array[Dictionary] = []
		for i: int in group.carried:
			parts.append({"rect": piece_bounds(i), "cells": attempt.shape(i, attempt.poses[i].z),
				"pigment": Art._pigment(attempt.level.pieces[i], false)})
		groups.append({"rect": cabin, "turns": 1 if group.turns == 1 else -1, "parts": parts})
	return {"kind": "turnCabin", "unit": _unit, "control_rect": control.visual_bounds, "cabin_groups": groups}


func _gesture_spec(action: Dictionary, view_page := -1) -> Dictionary:
	var kind := str(action.get("type", ""))
	if kind in ["turnCabin", "turn", "holdCabin", "hold"]:
		return _gesture_cabin_spec(action)
	var index := _gesture_piece(action)
	if index < 0 or not _piece_visible(index, view_page):
		return {}
	var source := piece_bounds(index)
	if not source.has_area() or not _safe.encloses(source):
		return {}
	var spec := {"unit": _unit, "source_rect": source, "cells": attempt.shape(index, attempt.poses[index].z),
		"pigment": Art._pigment(attempt.level.pieces[index], int(attempt.level.id) == 1)}
	match kind:
		"place":
			spec.kind = "placement"
			spec.target_rect = Rect2(_grid.position + Vector2(action.x, action.y) * _cell(), _piece_extent(index) * _cell())
		"return":
			spec.kind = "remove"
			spec.pocket_rect = _slot_area
			spec.target_rect = _gesture_return_destination(index)
		"rotate":
			var layout := _rotate_layout(index, view_page)
			if layout.get("enabled", false) != true:
				return {}
			spec.kind = "rotate"
			spec.enabled = layout.enabled
			spec.control_rect = layout.face
	return spec


# Returning accepts the entire pocket, including the gaps between occupied slots.
# A full visible page may gain a new page only after the player actually drops.
# The paper shadow shows the slot the partner takes in the refilled, centred page.
func _gesture_return_destination(index: int) -> Rect2:
	var layout := _pocket_layout(index)
	var page_first := _page * POCKET_PAGE_SIZE
	var final_slot := clampi(layout.find(index), page_first, page_first + POCKET_PAGE_SIZE - 1)
	var extent := _piece_extent(index)
	var cell := _pocket_cell(extent)
	var center := Vector2(_pocket_slot_x(layout, final_slot), _pocket_row_y())
	return Rect2(center - extent * cell * 0.5, extent * cell)


func _start_gesture_paint() -> void:
	if _gesture_play_page == _page and _gesture_can_present(_hint_step):
		if _gesture_paint.start(_gesture_spec(_hint_step), _reduced):
			_sync_ambient()
			queue_redraw()
			return
	_gesture_feedback("稍后再点「提示」看这步。")
	_update_tools()


func _gesture_cause(action: Dictionary) -> String:
	match str(action.type):
		"holdCabin", "hold":
			var side := "左舱" if int(action.index) == 0 else "右舱"
			return "松开%s，两舱就能一起转。" % side if attempt.held_cabin == int(action.index) else "锁住%s，另一舱可以单独转。" % side
		"return":
			var index := _gesture_piece(action)
			for side in attempt.cabins.size():
				if index in attempt.cabin_turn_status(side).blocked:
					return "先回袋，给转舱让位"
			return "先回袋，给伙伴腾出空位。"
	return ""


func _gesture_feedback(message: String) -> void:
	_stop_gesture()
	_hint = true
	_hint_level = 0
	_hint_step = {}
	_gesture_copy = message
	showing_rules = false


func _handle_gesture(result: Dictionary) -> void:
	match str(result.state):
		"authorized", "replay":
			_stop_gesture()
			_hint_step = result.action
			_hint = true
			showing_rules = false
			_hint_level = 3
			var target_page := _gesture_target_page(_hint_step)
			var changed_page := target_page != _page
			_page = target_page
			_gesture_play_page = target_page
			selected = _gesture_piece(_hint_step) if _hint_step.type == "rotate" else -1
			_gesture_copy = _gesture_cause(_hint_step)
			# Recheck ownership on the first drawn frame, including after a page
			# change. Presented grants only read their receipt on replay.
			_gesture_first_frame = result.request_id
			_clear_notice()
			if changed_page:
				_gesture_page_pause.start()
			_update_tools()
			if not changed_page:
				_start_gesture_paint()
			return
		"confirm", "waiting", "pending":
			_gesture_feedback("")
			_hint = false
			if result.has("reason"):
				_gesture_feedback("上次指引待领取")
			elif result.get("phase", "") == "earned":
				_gesture_feedback("已得一次指引，点「提示」查看。")
		"blocked":
			match str(result.reason):
				"off_route":
					_gesture_feedback("可撤销回开局，再看具体一步。" if attempt.undo_reaches_opening()
						else "撤销已不到开局。可到设置→重玩本关。")
				"finish":
					_gesture_feedback("还差最后一步")
				"exhausted": _gesture_feedback(EXHAUSTED_COPY)
				"ownership": _gesture_feedback("暂时无法保存指引。请稍后再试。")
				"unavailable": _gesture_feedback("这次指引暂时无法领取。")
				"layout": _gesture_feedback("稍后再点「提示」看这步。")
				_: _gesture_feedback("暂未保存。稍后再点「提示」看一步。")
	_update_tools()


func _request_gesture_hint() -> void:
	var pending: Dictionary = attempt.gesture.pending
	if pending.get("phase") == "waiting":
		if not _hint_channel.enabled():
			_gesture_feedback("上次指引暂时无法领取")
			_update_tools()
			return
		_sync_hint_channel()
		# This tap may claim a just-arrived receipt. It must never start the
		# channel a second time, even if reconciliation has cleared the order.
		if attempt.gesture.pending.get("phase") != "earned":
			return
	var status := attempt.gesture_status()
	if status.state in ["share", "video"]:
		var channel := str(status.state)
		var order := attempt.confirm_gesture(channel, _gesture_can_present, _hint_channel.available(channel))
		_handle_gesture(order)
		if order.state != "waiting":
			return
		_apply_hint_receipt(channel, order.request_id, _hint_channel.start(channel, order.request_id))
		return
	var step := attempt.request_gesture(_gesture_can_present)
	HintChannel.acknowledge_claim(_hint_channel, status, step)
	_handle_gesture(step)


func _sync_hint_channel() -> void:
	if attempt == null or not _active or not _gesture_focused or _gesture_paused or not _hint_channel.enabled():
		return
	var pending: Dictionary = attempt.gesture.pending
	if pending.get("phase") != "waiting":
		return
	_apply_hint_receipt(pending.channel, pending.id, _hint_channel.result(pending.channel, pending.id))


func _apply_hint_receipt(channel: String, id: String, outcome: String) -> void:
	var receipt := _channel_poll.resolve(attempt, _hint_channel, channel, id, outcome)
	if receipt.is_empty():
		return
	if receipt.get("state") == "blocked" or receipt.has("reason"):
		if receipt.get("reason") == "save_failed":
			_gesture_feedback("暂未保存，稍后再点「提示」查看。")
			_update_tools()
		else:
			_handle_gesture(receipt)
		return
	if receipt.get("phase") == "earned":
		_handle_gesture(receipt)
	else:
		_gesture_feedback("短片未看完。" if channel == "video" and outcome == "cancel" else "这次指引暂时无法领取。")
		_update_tools()


func _show_hint() -> void:
	_clear_blocked_feedback()
	_interrupt_dock_cue(true)
	cancel_first_arrival()
	_clear_constraint()
	_clear_rule_tip()
	_reset_pickup()
	if attempt.gesture_enabled():
		if _active and _gesture_focused and not _gesture_paused:
			_request_gesture_hint()
		return
	if not (_hint_level == 3 and _hint_save_blocked):
		_hint_level = (_hint_level + 1) % 4
	_hint = _hint_level > 0
	_hint_save_blocked = false
	_hint_step = {}
	showing_rules = false
	if _hint_level == 3:
		var candidate := attempt.verified_hint()
		if not candidate.is_empty():
			if attempt.record_hint(3):
				_hint_step = candidate
			else:
				_hint_save_blocked = true
		var index := _hint_target()
		if index >= 0:
			_sync_pocket()
			var slot := _pocket_slots.find(index)
			if slot >= 0:
				_cancel_page_motion()
				_page = slot / POCKET_PAGE_SIZE
			selected = index
	elif _hint:
		attempt.record_hint(_hint_level)
	_update_tools()


func _hint_target() -> int:
	return _gesture_piece(_hint_step)


func _gesture_piece(action: Dictionary) -> int:
	for i in attempt.level.pieces.size():
		if attempt.level.pieces[i].id == action.get("id", ""):
			return i
	return -1


func _hint_step_available() -> bool:
	return not attempt.verified_hint().is_empty()


func _hint_message() -> String:
	if attempt.gesture_enabled():
		return _gesture_copy
	if _hint_level < 3:
		return str(attempt.level.get("hints", {}).get("L%d" % _hint_level, "先观察空位与伙伴的形状。"))
	if _hint_save_blocked:
		return "暂未保存。稍后再点「提示」看一步。"
	if _hint_step.is_empty():
		return ("可撤销回开局，再看具体一步。" if attempt.undo_reaches_opening()
			else "撤销已不到开局。可到设置→重玩本关。")
	match str(_hint_step.get("type", "")):
		"turnCabin", "turn":
			return "点描边的转舱钮，让舱内伙伴一起转动。"
		"holdCabin", "hold":
			return "点描边的锁扣，解锁这侧船舱。" if attempt.held_cabin == int(_hint_step.index) else "点描边的锁扣，锁住这侧船舱。"
		"return": return "将描边的伙伴拖回候船口袋。"
		"rotate": return "选中描边的伙伴，点它正上方的转向钮。"
		"place": return "将描边的伙伴放到船舱内的虚线位置。"
	return "先观察空位与伙伴的形状。"


func _retry_save() -> void:
	var first_clear := not attempt.persisted_clear
	if attempt.retry_save():
		progress_changed.emit()
		_start_takeoff(first_clear)
	if not _takeoff_audio.playing:
		_ui_click()
	_update_tools()


func _commit(index: int, pose: Vector3i, previous_rotation: Array[Vector3i] = []) -> bool:
	var first_clear := not attempt.persisted_clear
	if attempt.move(index, pose):
		_clear_rule_tip()
		_clear_notice()
		_interrupt_dock_cue(true)
		_stop_gesture()
		_hint = false
		_hint_level = 0
		var full := attempt.is_full()
		if full:
			showing_rules = false
		var feedback := Feedback.FULL if full else (Feedback.ROTATE if not previous_rotation.is_empty() else Feedback.SETTLED)
		_begin_feedback(feedback, index)
		if feedback == Feedback.ROTATE and not _reduced:
			_motion_before = previous_rotation
		if _sound_enabled and (not full or _reduced) and not AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")):
			_sfx.stream = FULL if full else SETTLE
			_sfx.play()
		if full:
			progress_changed.emit()
			_start_takeoff(first_clear)
		_update_tools()
		return true
	_update_tools()
	return false


func _sync_pickup_offset() -> void:
	var next := Vector2(0.0, -PICKUP_LIFT * _unit * _pickup_progress) if not _reduced else Vector2.ZERO
	if _pickup_offset == next:
		return
	_pickup_offset = next
	queue_redraw()


func _stop_pickup_tween() -> void:
	if _pickup_tween != null:
		_pickup_tween.kill()
		_pickup_tween = null


func _begin_pickup(index: int) -> void:
	_stop_pickup_tween()
	if _pickup_piece != index:
		_pickup_progress = 0.0
	_pickup_piece = index
	if first_arrival_active and not _arrival_taken:
		# Transfer the current pose once. Further taps own only the normal pickup.
		_pickup_progress = _arrival_lift[index]
		_arrival_taken = true
		_arrival_motion.speed_scale = maxf(1.0, (_arrival_motion.current_animation_length - first_arrival_time) / 0.08)
	if _reduced:
		_pickup_progress = 1.0
	else:
		var duration := PICKUP_DURATION * (1.0 - _pickup_progress)
		if duration > 0.0001:
			_pickup_tween = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
			_pickup_tween.tween_property(self, "_pickup_progress", 1.0, duration)
	_sync_pickup_offset()
	queue_redraw()


func _pause_pickup() -> void:
	# Once the real drag threshold fires, the current lift becomes a constant
	# visual offset. It never chases the finger or changes the drop geometry.
	_stop_pickup_tween()


func _release_pickup() -> void:
	_stop_pickup_tween()
	if _pickup_piece < 0:
		return
	if _reduced or is_zero_approx(_pickup_progress):
		_reset_pickup()
		return
	var piece := _pickup_piece
	_pickup_tween = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	_pickup_tween.tween_property(self, "_pickup_progress", 0.0, PICKUP_DURATION * _pickup_progress)
	_pickup_tween.tween_callback(func():
		if _pickup_piece == piece and is_zero_approx(_pickup_progress):
			_pickup_piece = -1
			_pickup_tween = null
			queue_redraw())


func _reset_pickup() -> void:
	_stop_pickup_tween()
	_pickup_progress = 0.0
	_pickup_piece = -1
	_sync_pickup_offset()
	queue_redraw()


func _cancel_drag(restore_selection := true) -> void:
	_touch_owner = -1
	if restore_selection:
		_clear_constraint()
	if _moving:
		WechatPlatform.report("packing_interaction", {"phase": "end", "name": "drag"})
	if restore_selection and _drag >= 0 and selected == _drag:
		selected = _press_selected
	_drag = -1
	_moving = false
	_release_pickup()
	_drag_preview_dirty = false
	_drag_preview_rect = Rect2()
	_drag_blocked.clear()
	_drag_edges.clear()
	queue_redraw()


func _clear_constraint() -> void:
	if _constraint_tween != null:
		_rotation_conflicts.clear()
		_constraint_tween.kill()
		_constraint_tween = null
		_constraint_piece = -1
		_constraint_progress = 1.0


func _show_constraint(index: int, duration: float) -> void:
	# This response can overlap pickup and release. It owns no input or moves.
	_constraint_piece = index
	_constraint_progress = 0.0
	_constraint_tween = create_tween()
	_constraint_tween.tween_property(self, "_constraint_progress", 1.0, duration)
	_constraint_tween.finished.connect(_clear_constraint)


func _constraint_shift() -> float:
	if _reduced:
		return 0.0
	var phase := minf(_constraint_progress * 1.6, 1.0)
	return 2.0 * _unit * sin(TAU * phase) * (1.0 - 0.5 * phase)


func _clear_feedback(preserve_pickup := false) -> void:
	_clear_constraint()
	if preserve_pickup:
		_pause_pickup()
	else:
		_reset_pickup()
	_feedback_motion.stop()
	_feedback = Feedback.NONE
	_feedback_piece = -1
	_blocked_after_release.clear()
	_blocked_left = 0.0
	_motion_before.clear()
	_motion_groups.clear()
	_locked_side = -1
	feedback_progress = 1.0


func _begin_feedback(kind: Feedback, index: int) -> void:
	_clear_feedback()
	if _reduced and kind != Feedback.BLOCKED:
		return
	_feedback = kind
	_feedback_piece = index
	if _reduced:
		return
	var clip: StringName = {
		Feedback.SETTLED: &"settle", Feedback.BLOCKED: &"return", Feedback.FULL: &"full",
		Feedback.TURN: &"turn", Feedback.LOCK: &"lock", Feedback.ROTATE: &"rotate",
	}[kind]
	_feedback_motion.play(clip)
	_feedback_motion.advance(0.0)


func _reject(index: int, from: Rect2, blocked: Array[Vector2i]) -> void:
	_begin_feedback(Feedback.BLOCKED, index)
	_return_from = from
	_blocked_after_release.assign(blocked)
	if _reduced:
		_blocked_left = 0.5
		_sync_gesture_playback()


func _clear_blocked_feedback() -> void:
	if _feedback == Feedback.BLOCKED:
		_clear_feedback()
		_sync_gesture_playback()
		queue_redraw()


func _clear_notice() -> void:
	_notice = ""
	_notice_detail = ""
	_notice_edges.clear()


func _cancel_turn(keep_block := false) -> void:
	if not keep_block and _turn_press >= 0 and not _turn_preview.allowed:
		_clear_rule_tip()
	_turn_press = -1
	_turn_preview.clear()
	queue_redraw()


func _toggle_lock(side: int) -> void:
	if not _active or _drag >= 0 or _turn_press >= 0 or not attempt.hold_cabin(side):
		return
	_interrupt_dock_cue(true)
	_clear_rule_tip()
	if _cabin_intro_mode == &"p25_clutch":
		_dismiss_cabin_intro()
	_ui_click()
	_stop_gesture()
	_hint = false
	_hint_level = 0
	_clear_notice()
	var copy := LOCK_OFF_COPY if attempt.held_cabin < 0 else (LOCK_ON_LEFT_COPY if attempt.held_cabin == 0 else LOCK_ON_RIGHT_COPY)
	_show_control_tip(LOCK_KEYS[side], copy)
	_begin_feedback(Feedback.LOCK, -1)
	_locked_side = side
	_update_tools()


func _turn(side: int) -> void:
	if not _active or _drag >= 0 or attempt.is_full() or side == attempt.held_cabin:
		return
	_ui_click()
	_clear_notice()
	var status := attempt.cabin_turn_status(side)
	var before := attempt.poses.duplicate()
	if status.allowed and attempt.turn_cabin(side):
		_interrupt_dock_cue(true)
		_clear_rule_tip()
		if _cabin_intro_mode != &"p25_clutch":
			_dismiss_cabin_intro()
		_stop_gesture()
		_hint = false
		_hint_level = 0
		_begin_feedback(Feedback.TURN, -1)
		if not _reduced:
			_motion_groups = status.groups
			_motion_before = before
	elif side != attempt.held_cabin:
		_set_turn_block(status, side)
	_update_tools()


func _set_turn_block(status: Dictionary, side: int) -> void:
	var bays: Array[int] = []
	for group in status.groups:
		bays.append(int(group.index))
	for index in status.blocked:
		for edge in _crossing_edges(int(index), attempt.poses[index], bays):
			if edge not in _notice_edges:
				_notice_edges.append(edge)
	_show_control_tip(TURN_KEYS[side], TURN_BLOCK_CROSS_COPY if not _notice_edges.is_empty() else TURN_BLOCK_OOB_COPY)


func _crossing_edges(index: int, pose: Vector3i, bays: Array[int]) -> Array[Vector4i]:
	var cells: Array[Vector2i] = []
	for local in attempt.shape(index, pose.z):
		cells.append(local + Vector2i(pose.x, pose.y))
	var edges: Array[Vector4i] = []
	for bay_id in bays:
		var bay := attempt.cabins[bay_id]
		for cell in cells:
			if cell + Vector2i.RIGHT in cells and bay.has_point(cell) != bay.has_point(cell + Vector2i.RIGHT):
				var x := cell.x + 1
				edges.append(Vector4i(x, cell.y, x, cell.y + 1))
			if cell + Vector2i.DOWN in cells and bay.has_point(cell) != bay.has_point(cell + Vector2i.DOWN):
				var y := cell.y + 1
				edges.append(Vector4i(cell.x, y, cell.x + 1, y))
	return edges


func _sync_drag_preview() -> void:
	if not _drag_preview_dirty:
		return
	_drag_preview_dirty = false
	_drag_preview_rect = Rect2()
	_drag_blocked.clear()
	_drag_edges.clear()
	if _drag < 0 or not _trying_board():
		return
	var pose := _board_candidate()
	_drag_blocked = attempt.blocked_cells(_drag, pose)
	if _drag_blocked.is_empty():
		_drag_preview_rect = Rect2(_grid.position + Vector2(pose.x, pose.y) * _cell(), _piece_extent(_drag) * _cell())
	if (attempt.cabins.is_empty() or not _drag_preview_rect.has_area()
			or (attempt.placed_count() == attempt.poses.size() - 1 and attempt.poses[_drag].x < 0)):
		return
	var active_bays: Array[int] = []
	for i in attempt.cabins.size():
		if i != attempt.held_cabin:
			active_bays.append(i)
	_drag_edges = _crossing_edges(_drag, pose, active_bays)


func _cancel_page_motion() -> void:
	if _page_animation != null:
		_page_animation.kill()
		_page_animation = null
	_page_shift = 0.0
	_page_track = false
	_pocket_canvas.queue_redraw()


func _turn_page(direction: int) -> void:
	var target := clampi(_page + direction, 0, _page_count() - 1)
	if not _active or _drag >= 0 or _turn_press >= 0 or target == _page:
		return
	_interrupt_dock_cue(true)
	_reset_pickup()
	_stop_gesture()
	_ui_click()
	var offset := _page_shift
	_cancel_page_motion()
	_clear_notice()
	_page = target
	if not _reduced:
		var stride := _pocket_clip.size.x if _touch_paging else 11.0 * _unit
		_page_shift = offset + stride * direction
		_settle_page()
	_update_tools()


func _settle_page() -> void:
	_page_animation = create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_page_animation.tween_method(func(x: float):
		_page_shift = x
		_pocket_canvas.queue_redraw()
		queue_redraw(), _page_shift, 0.0, 0.19)
	_page_animation.tween_callback(_update_tools)


func _input(event: InputEvent) -> void:
	if _active and (event is InputEventScreenTouch or event is InputEventMouseButton) and event.pressed:
		_clear_blocked_feedback()
		_interrupt_dock_cue()
		_clear_constraint()
		_stop_gesture()
	if not _active or not event is InputEventScreenTouch:
		return
	if event.pressed:
		# A release is erased from the set before GUI dispatch. If a new press
		# arrives in that same batch, its owner is free to be replaced safely.
		if _touch_owner >= 0 and not _touches.has(_touch_owner):
			_touch_owner = -1
		if _touch_owner < 0:
			_touch_owner = event.index
		_touches[event.index] = true
		if _touches.size() > 1:
			_cancel_control_presses()
			_cancel_drag()
			_cancel_turn()
			_cancel_page_motion()
			_update_tools()
			get_viewport().set_input_as_handled()
	else:
		_touches.erase(event.index)
		# Keep ownership through _gui_input's release handling. The deferred
		# cleanup runs after dispatch, not as a timer or an input delay.
		call_deferred("_release_touch_owner", event.index)


func _release_touch_owner(index: int) -> void:
	if _touch_owner == index and not _touches.has(index):
		_touch_owner = -1


func _gui_input(event: InputEvent) -> void:
	if not _active or attempt.is_full():
		return
	if (event is InputEventScreenTouch or event is InputEventScreenDrag) and event.index != _touch_owner:
		accept_event()
		return
	if (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.is_canceled():
		_cancel_drag()
		_cancel_turn()
		_cancel_page_motion()
		_update_tools()
		accept_event()
		return
	if event is InputEventScreenTouch:
		if _touches.size() <= 1:
			if event.pressed:
				_pointer_down(event.position, true)
			else:
				_pointer_up(event.position)
		accept_event()
	elif event is InputEventScreenDrag and _touches.size() <= 1:
		_pointer_move(event.position)
		accept_event()
	elif event.device != InputEvent.DEVICE_ID_EMULATION:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_pointer_down(event.position)
			else:
				_pointer_up(event.position)
			accept_event()
		elif event is InputEventMouseMotion and (_drag >= 0 or _turn_press >= 0 or _page_track):
			_pointer_move(event.position)
			accept_event()


func _pointer_down(point: Vector2, touch := false) -> void:
	_clear_notice()
	_clear_rule_tip()
	_cancel_page_motion()
	for side in attempt.cabins.size():
		var button := _targets[TURN_KEYS[side]]
		if not button.visible or not button.get_rect().has_point(point):
			continue
		if button.disabled and attempt.held_cabin != side:
			continue
		_clear_feedback()
		_turn_press = side
		_turn_preview = attempt.cabin_turn_status(side)
		if attempt.held_cabin == side:
			_show_control_tip(TURN_KEYS[side], LOCKED_TURN_LEFT_COPY if side == 0 else LOCKED_TURN_RIGHT_COPY, LOCK_KEYS[side])
		elif not _turn_preview.allowed:
			_set_turn_block(_turn_preview, side)
		_update_tools()
		return
	_press = point
	var index := _pick_partner(point, touch)
	if index >= 0:
		# Preserve a same-partner return pose. A different partner or a blank
		# target still clears it completely before any new visual state begins.
		_clear_feedback(index == _pickup_piece)
		var piece: Dictionary = attempt.level.pieces[index]
		if piece.get("locked", false):
			selected = -1
			_show_constraint(index, 0.26)
			_show_rule_tip(index, RAIL_TIP_COPY)
			_update_tools()
			return
		var bounds := piece_bounds(index)
		_press_selected = selected
		selected = index
		_drag = index
		_touch_drag = touch
		_grip = (point - bounds.position) / bounds.size
		_begin_pickup(index)
		if piece.get("heavy", false):
			_show_constraint(index, HEAVY_TIP_DELAY)
			_show_rule_tip(index, _heavy_tip_copy(index), HEAVY_TIP_DELAY)
		_update_tools()
		return
	_clear_feedback()
	var swipe_area := _pocket.grow_individual(-9 * _unit, -25 * _unit, -9 * _unit, -8 * _unit) \
		if _touch_paging else _page_area
	if _page_count() > 1 and swipe_area.has_point(point):
		_page_track = true
		_page_press = point
	else:
		selected = -1
	_update_tools()


func _pick_partner(point: Vector2, touch: bool) -> int:
	var candidates: Array[Dictionary] = []
	var pocket_press := _pocket.has_point(point)
	for index in attempt.poses.size():
		if not _piece_visible(index):
			continue
		var bounds := piece_bounds(index)
		var cell := bounds.size.x / _piece_extent(index).x
		if cell <= 0.0:
			continue
		var pose := attempt.poses[index]
		var shape := attempt.shape(index, pose.z)
		var movable: bool = not attempt.level.pieces[index].get("locked", false)
		if bounds.has_point(point) and Vector2i(((point - bounds.position) / cell).floor()) in shape:
			# A direct hit on a rail must never pick a nearby movable piece.
			return index
		if touch and movable and pocket_press == (pose.x < 0):
			candidates.append({"index": index, "bounds": bounds, "cell": cell, "shape": shape})
	if candidates.is_empty():
		return -1
	var nearby := -1
	var distance := INF
	var minimum := _minimum_hit.x
	for candidate in candidates:
		var cell: float = candidate.cell
		var bounds: Rect2 = candidate.bounds
		var reach := maxf(12.0 * _unit, (minimum - cell) * 0.5)
		if not bounds.grow(reach).has_point(point):
			continue
		for square: Vector2i in candidate.shape:
			var tile := Rect2(bounds.position + Vector2(square) * cell, Vector2.ONE * cell)
			if tile.grow(reach).has_point(point):
				var squared := tile.get_center().distance_squared_to(point)
				if squared < distance:
					nearby = candidate.index
					distance = squared
	return nearby


func _pointer_move(point: Vector2) -> void:
	if _turn_press >= 0:
		if not _turn_accepts(_turn_press, point):
			if _turn_preview.allowed:
				_retire_cabin_intro_hand()
			_cancel_turn()
			_clear_notice()
			_update_tools()
		return
	if _page_track:
		if not _reduced:
			var change := point - _page_press
			var stride := _pocket_clip.size.x if _touch_paging else 11.0 * _unit
			var left := -stride if _page < _page_count() - 1 else 0.0
			var right := stride if _page > 0 else 0.0
			var slide := change.x if _touch_paging else change.x * 0.33
			_page_shift = clampf(slide, left, right) if absf(change.x) > absf(change.y) else 0.0
			_pocket_canvas.queue_redraw()
			queue_redraw()
		return
	if _drag < 0:
		return
	_cursor = point
	if not _moving and _cursor.distance_to(_press) > (3.0 if _touch_drag else 5.0) * _unit:
		_moving = true
		_clear_constraint()
		_clear_rule_tip()
		_pause_pickup()
		WechatPlatform.report("packing_interaction", {"phase": "start", "name": "drag", "level": int(attempt.level.id)})
	# Doors are a clipped child above the board. Clear them before the first
	# frame where they could hide the real drag or its snap preview.
	if first_arrival_active and _moving and (_trying_board() or _drag_bounds().intersects(_grid)):
		cancel_first_arrival()
	_drag_preview_dirty = true
	queue_redraw()


func _pointer_up(point: Vector2) -> void:
	if _turn_press >= 0:
		var side := _turn_press
		var inside := _turn_accepts(side, point)
		var allowed: bool = _turn_preview.allowed
		_cancel_turn(inside)
		if inside:
			if allowed:
				_turn(side)
			elif side != attempt.held_cabin:
				_ui_click() # The cause was already shown on press.
		elif allowed:
			_retire_cabin_intro_hand()
			_clear_notice()
	elif _page_track:
		var distance := point - _page_press
		_page_track = false
		if absf(distance.x) >= 20 * _unit and absf(distance.x) > absf(distance.y):
			_turn_page(1 if distance.x < 0 else -1)
		elif not is_zero_approx(_page_shift):
			_settle_page()
		elif distance.length() < 5 * _unit:
			selected = -1
	elif _drag >= 0:
		if _moving:
			_release_drag()
		elif point.distance_to(_press) < 5.0 * _unit and _pick_partner(point, _touch_drag) == _drag:
			if selected != _press_selected:
				_ui_click()
		else:
			selected = _press_selected
		_cancel_drag(false)
	_update_tools()


func _turn_accepts(side: int, point: Vector2) -> bool:
	return (not _grid.has_point(point) and Rect2(Vector2.ZERO, size).has_point(point)
		and _targets[TURN_KEYS[side]].get_rect().grow(4 * _unit).has_point(point))


func _drop_cell(point: Vector2) -> Vector2i:
	return Vector2i(((point - _grid.position) / _cell() - _grip * _piece_extent(_drag)).round())


func _trying_board() -> bool:
	return _moving and _grid.grow(10 * _unit).has_point(_cursor)


func _board_candidate() -> Vector3i:
	var cell := _drop_cell(_cursor)
	return Vector3i(cell.x, cell.y, attempt.poses[_drag].z)


func _drag_bounds() -> Rect2:
	var extent := _piece_extent(_drag) * _cell()
	return Rect2(_cursor - extent * _grip, extent)


func _release_drag() -> void:
	_sync_drag_preview()
	if _trying_board():
		var pose := _board_candidate()
		var blocked := _drag_blocked
		if blocked.is_empty():
			_commit(_drag, pose)
		else:
			_on_cabin_intro_rejected()
			if not attempt.level.pieces[_drag].get("heavy", false):
				_dock_rejected()
			_reject(_drag, _drag_bounds(), blocked)
	elif (_slot_area if _uses_cabin_layout() else _pocket).has_point(_cursor):
		if _commit(_drag, Vector3i(-1, -1, attempt.poses[_drag].z)) and not _piece_visible(_drag):
			var slot := _pocket_slots.find(_drag)
			_notice = "已回候船口袋 · 第 %d 页" % (floori(float(slot) / POCKET_PAGE_SIZE) + 1)
	else:
		if _drag_bounds().intersects(_grid):
			_on_cabin_intro_rejected()
		_reject(_drag, _drag_bounds(), [])


func _drop_preview() -> Rect2:
	_sync_drag_preview()
	return _drag_preview_rect


func _draw() -> void:
	if attempt == null or _grid.size.x <= 0.0:
		return
	_sync_drag_preview()
	var scale_to_cover := maxf(size.x / HANGAR.get_width(), size.y / HANGAR.get_height())
	var scene_size := HANGAR.get_size() * scale_to_cover
	var background := Rect2((size - scene_size) / 2, scene_size)
	if _taking_off and not _reduced:
		_paint_takeoff(background)
		return
	draw_texture_rect(HANGAR, background, false)
	if not _taking_off:
		_paint_nav()
	_paint_goal()
	_paint_cabin()
	var preview := _drop_preview()
	_paint_grid(preview.has_area())
	if _gesture_lamp.is_empty() and _hint and _hint_level == 3 and not _hint_step.is_empty():
		var target := _hint_target()
		if _hint_step.get("type") == "place" and target >= 0:
			_shape_outline(target, Vector3i(_hint_step.x, _hint_step.y, attempt.poses[target].z), Color("#ffe0a4"))
	_paint_ambient()
	_paint_cabin_controls()
	var conflicts: Array[Vector2i] = _blocked_after_release
	if _trying_board() and not preview.has_area():
		conflicts = _drag_blocked
	_paint_pocket()
	for index in attempt.poses.size():
		var page_is_sliding := _touch_paging and not is_zero_approx(_page_shift) and attempt.poses[index].x < 0
		if not page_is_sliding and _piece_visible(index) and (index != _drag or not _moving):
			_paint_live_partner(index)
	_paint_cabin_intro()
	if not _gesture_page_pause.is_stopped():
		var target := _hint_target()
		if target >= 0 and _piece_visible(target) and is_zero_approx(_page_shift):
			var pulse := 0.7 if _reduced else sin(PI * _gesture_page_pause.time_left / _gesture_page_pause.wait_time)
			GesturePaint.draw_source_pulse(self, piece_bounds(target), attempt.shape(target, attempt.poses[target].z), _unit, pulse)
	if _moving:
		if showing_rules and attempt.poses[_drag].x < 0:
			_rule_outline(piece_bounds(_drag).grow(-2 * _unit), Color("#805a39ad"))
		if preview.has_area():
			_paint_partner(preview, _drag, false, true)
			if _uses_cabin_layout():
				_shape_outline(_drag, _board_candidate(), Color("#ffe4a5"))
				_paint_partner(_drag_bounds(), _drag, false, true, Transform2D.IDENTITY, false, true)
			else:
				_rule_outline(preview.grow(-2 * _unit), Color("#ffe4a5"))
		else:
			_paint_partner(_drag_bounds(), _drag, true, not conflicts.is_empty(), Transform2D.IDENTITY, false, true)
	if _uses_cabin_layout():
		_paint_turn_preview()
		_paint_edges(_drag_edges if not _drag_edges.is_empty() else _notice_edges)
	_paint_feedback(conflicts)
	_paint_note(preview.has_area(), not conflicts.is_empty())
	if not _taking_off:
		_paint_tools()
	_paint_rotate_control()
	_paint_constraint()
	_paint_rule_tip()
	_paint_hint_focus()
	if not _replay_notice.is_stopped() and not attempt.is_full() and _replay_toast.has_area():
		_paint_capsule(_replay_toast, Color("#243b38df"), Color("#b99669ba"))
		_text("已通关 · 重玩中", _replay_toast.get_center(), 13, CREAM)
	if _taking_off:
		var fade_from := 0.0 if _grand_takeoff else 0.3
		draw_rect(Rect2(Vector2.ZERO, size), Color("#17262a", 0.73 * smoothstep(fade_from, fade_from + 0.2, takeoff_time)))
		_paint_nav()
		_paint_tools()


func _hint_focus_bounds() -> Rect2:
	if not _gesture_lamp.is_empty() or not _hint or _hint_level != 3 or _hint_step.is_empty():
		return Rect2()
	match str(_hint_step.get("type", "")):
		"turnCabin", "turn": return _targets[TURN_KEYS[int(_hint_step.index)]].visual_bounds.grow(3 * _unit)
		"holdCabin", "hold": return _targets[LOCK_KEYS[int(_hint_step.index)]].visual_bounds.grow(3 * _unit)
	var index := _hint_target()
	if index >= 0 and _piece_visible(index):
		return piece_bounds(index).grow(3 * _unit)
	return Rect2()


func _paint_hint_focus() -> void:
	var bounds := _hint_focus_bounds()
	if not bounds.has_area():
		return
	var index := _hint_target()
	if index < 0:
		_rule_outline(bounds, Color("#ffe0a4"))
	elif not (_moving and _drag == index):
		var body := piece_bounds(index)
		Art.draw_hint_contour(self, body.position, attempt.shape(index, attempt.poses[index].z),
			body.size.x / _piece_extent(index).x, _unit)


func _paint_takeoff(background: Rect2) -> void:
	var elapsed := takeoff_time
	var push := 0.03 * (1.0 - cos(PI * clampf(inverse_lerp(0.4, 0.75, elapsed), 0.0, 1.0))) * 0.5
	background = Rect2(background.position - background.size * push * 0.5, background.size * (1.0 + push))
	var tilt := 17.0 * _unit * pow(clampf(inverse_lerp(TakeoffArt.LIFT_AT, TakeoffArt.EXIT_AT, elapsed), 0.0, 1.0), 3.0)
	background.position.y += tilt
	var pan := 0.0
	if _grand_takeoff and elapsed > TakeoffArt.EXIT_AT:
		var t := clampf(inverse_lerp(TakeoffArt.EXIT_AT, 2.15, elapsed), 0.0, 1.0)
		pan = 1.0 - pow(1.0 - t, 3.0)
		background.position.y += size.y * 0.77 * pan
		_takeoff_art.paint_sky(self, size)
	var hangar_alpha := 1.0 - smoothstep(1.91, 2.15, elapsed) if _grand_takeoff else 1.0
	if hangar_alpha > 0.0:
		_paint_takeoff_hangar(background, hangar_alpha, pan)
	if elapsed <= TakeoffArt.EXIT_AT:
		_paint_departing_ship(background)
	elif _grand_takeoff:
		_takeoff_art.paint_breakout(self, size, elapsed, not attempt.cabins.is_empty(), _unit)
	else:
		var sweep := smoothstep(TakeoffArt.EXIT_AT, SWEEP_PEAK, elapsed) * (1.0 - smoothstep(SWEEP_PEAK, SWEEP_END, elapsed))
		_draw_light(Vector2(size.x * 0.5, _goal.end.y + 20.0 * _unit),
			Vector2(size.x * 0.83, 37 * _unit), Color("#f7c478", 0.24 * sweep))
	var pocket_exit := smoothstep(TakeoffArt.CLOSE_AT, 0.62, elapsed)
	if pocket_exit < 1.0:
		_paint_pocket(pocket_exit)
		if elapsed < TakeoffArt.CLOSE_AT:
			_paint_note(false, false)
	_paint_nav()
	if pan < 0.76:
		_paint_goal()
	_paint_tools()


func _paint_takeoff_hangar(background: Rect2, alpha: float, pan: float) -> void:
	var tint := Color(1, 1, 1, alpha)
	if pan <= 0.0:
		draw_texture_rect(HANGAR, background, false, tint)
		return
	# Feather only the leading matte edge as the roof moves down into the sky shot.
	var feather := 70.0 * _unit
	var rip := feather / background.size.y
	var left := background.position
	var right := Vector2(background.end.x, left.y)
	var strip := PackedVector2Array([left, right, right + Vector2(0, feather), left + Vector2(0, feather)])
	var uv := PackedVector2Array([Vector2.ZERO, Vector2.RIGHT, Vector2(1, rip), Vector2(0, rip)])
	var clear := Color(1, 1, 1, 0)
	draw_polygon(strip, PackedColorArray([clear, clear, tint, tint]), uv, HANGAR)
	var body := background.grow_individual(0, -feather, 0, 0)
	var cut := HANGAR.get_height() * rip
	var source := Rect2(0, cut, HANGAR.get_width(), HANGAR.get_height() - cut)
	draw_texture_rect_region(HANGAR, body, source, tint, false, false)


func _paint_departing_ship(background: Rect2) -> void:
	var elapsed := takeoff_time
	var lift := TakeoffArt.lift_distance(elapsed, _shell.end.y + 115.0 * _unit)
	_paint_contact_shadow(1.0 - smoothstep(0.0, 180.0 * _unit, lift))
	var lip := 19.0 * _unit if not attempt.cabins.is_empty() else 34.0 * _shell.size.x / Art.HULL_SOURCE.x
	var motor_center := Vector2(_shell.get_center().x, _opening.end.y + lip)
	var motor_gap := 0.286 * _shell.size.x
	var pavement := Vector2(motor_center.x, _shell.end.y + 14.0 * _unit)
	var glow := TakeoffArt.engine_power(elapsed) * (0.92 + 0.08 * sin(elapsed * 41.0))
	glow *= 1.0 - smoothstep(30.0 * _unit, 190.0 * _unit, lift)
	if glow > 0.0:
		_draw_light(pavement, Vector2(_shell.size.x * 1.18, 105 * _unit), Color("#ee9b54", 0.72 * glow))
		for side in [-1.0, 1.0]:
			var ground := pavement + Vector2(side * motor_gap, -3.0 * _unit)
			_draw_light(ground, Vector2(107, 44) * _unit, Color("#ffd294", 0.56 * glow))
			_draw_light(Vector2(ground.x + side * 39.0 * _unit, _opening.get_center().y),
				Vector2(80, 134) * _unit, Color("#f6b66a", 0.35 * glow))
		_draw_light(Vector2(pavement.x, _shell.position.y + 23.0 * _unit), Vector2(_shell.size.x, 68 * _unit),
			Color("#edac72", 0.26 * glow))
	_takeoff_art.paint_vapor(self, pavement, motor_center, motor_gap, elapsed, _unit)
	var shell := _shell
	var fold := smoothstep(0.48, 0.68, elapsed)
	shell.size.y -= maxf(0.0, _shell.end.y - motor_center.y - 2.0 * _unit) * fold
	var placement := TakeoffArt.ship_pose(elapsed, lift, _shell.get_center(), _unit)
	draw_set_transform_matrix(placement)
	_takeoff_art.paint_exhaust(self, motor_center, motor_gap, elapsed, _unit)
	_paint_ship(shell)
	if elapsed < TakeoffArt.SEAL_AT:
		_paint_grid()
		for index in attempt.poses.size():
			_paint_live_partner(index, placement)
		_takeoff_art.paint_cheer(self, _grid, elapsed, _unit)
	else:
		_takeoff_art.paint_doors(self, _grid.grow(0.25), TakeoffArt.takeoff_doors(elapsed), _unit)
	draw_set_transform(Vector2.ZERO)
	if lift > 0.0:
		_paint_takeoff_occlusion(background)


func _paint_takeoff_occlusion(background: Rect2) -> void:
	# Repaint the same hangar crop above the exit and feather it into the flight area.
	# Do this before painting the HUD so the ship cannot appear between its controls.
	var cut := _goal.end.y
	var top := Rect2(0, 0, size.x, cut)
	var texels := HANGAR.get_size() / background.size
	var source := Rect2((top.position - background.position) * texels, top.size * texels)
	draw_texture_rect_region(HANGAR, top, source, Color.WHITE, false, false)
	var fade_end := cut + 28.0 * _unit
	var strip := PackedVector2Array([Vector2(0, cut), Vector2(size.x, cut),
		Vector2(size.x, fade_end), Vector2(0, fade_end)])
	var uv := PackedVector2Array()
	for point in strip:
		uv.append((point - background.position) / background.size)
	var clear := Color(1, 1, 1, 0)
	draw_polygon(strip, PackedColorArray([Color.WHITE, Color.WHITE, clear, clear]), uv, HANGAR)


func _paint_pocket(progress := 0.0) -> void:
	var offset := Vector2(0, 20.0 * _unit * progress)
	var box := Rect2(_pocket.position + offset, _pocket.size)
	var alpha := 1.0 - progress
	Art.draw_pocket(self, box, Color(1, 1, 1, alpha))
	_pocket_text("候船口袋 · %d 位" % (attempt.poses.size() - attempt.placed_count()),
		Art.pocket_plaque_bounds(box).get_center(), 14, Color(INK, alpha))
	if not attempt.is_full() and _touch_paging:
		_pocket_text(_pocket_instruction(), _pocket_footer().get_center() + offset, 12, Color("#79583f", alpha))
	if _uses_cabin_layout() and attempt.is_full():
		_text("全员就位", _slot_area.get_center() + offset, 21, Color(INK, alpha), DISPLAY)
	elif _uses_cabin_layout() and _page_count() > 1:
		if _touch_paging:
			var dots := _pocket_dots()
			for i in dots.size():
				var at := dots[i] + offset
				var current := i == _page
				_draw_disk(at, 3.0 * _unit, Color("#805832"), current, -1 if current else _unit, true)
			return
		_text("%d / %d" % [_page + 1, _page_count()], _page_area.get_center(), 12)
		for direction in [-1, 1]:
			var button := _targets[&"PrevPage" if direction < 0 else &"NextPage"]
			var at := button.get_rect().get_center()
			var color := Color("#94724e") if button.disabled else Color("#6a4329")
			_draw_disk(at, 11 * _unit, Color("#d2a677") if button.disabled else Color("#f1c991"),
				true, -1.0, true)
			draw_polyline(PackedVector2Array([at + Vector2(-direction * 2.5, -4) * _unit,
				at + Vector2(direction * 2, 0) * _unit, at + Vector2(-direction * 2.5, 4) * _unit]),
				color, 1.5 * _unit, true)


func _paint_paged_partners() -> void:
	if attempt == null or not _touch_paging or _page_count() < 2:
		return
	var sliding := not is_zero_approx(_page_shift)
	var origin := _pocket_clip.position
	var previous_peek := false
	for slot in _pocket_slots.size():
		var index := _pocket_slots[slot]
		var direction := floori(float(slot) / POCKET_PAGE_SIZE) - _page
		if index < 0 or abs(direction) > 1 or (direction == 0 and not sliding):
			continue
		if not sliding and direction < 0 and previous_peek:
			continue
		var bounds := piece_bounds(index)
		var at := bounds.position - origin
		if sliding:
			at.x += direction * _pocket_clip.size.x + _page_shift
		else:
			var peek := 5.0 * _unit
			at.x = _pocket_clip.size.x - peek if direction > 0 else peek - bounds.size.x
		var turn := attempt.poses[index].z
		Art.draw_partner(_pocket_canvas, at, attempt.shape(index, turn), bounds.size.x / _piece_extent(index).x,
			attempt.level.pieces[index], index == selected, 1.0 if sliding else 0.72,
			false, Transform2D.IDENTITY, false, 0.0, 0.0, turn, true)
		if not sliding and direction > 0:
			break
		previous_peek = not sliding and direction < 0


func _paint_live_partner(index: int, placement := Transform2D.IDENTITY) -> void:
	var bounds := piece_bounds(index)
	if index == _constraint_piece and attempt.level.pieces[index].get("locked", false):
		bounds.position.x += _constraint_shift()
	var highlighted := index == selected and not attempt.is_full()
	if _feedback == Feedback.BLOCKED and index == _feedback_piece and feedback_progress < 1.0:
		bounds = Rect2(_return_from.position.lerp(bounds.position, feedback_progress),
			_return_from.size.lerp(bounds.size, feedback_progress))
	if _feedback == Feedback.TURN and feedback_progress < 1.0:
		for group in _motion_groups:
			if index in group.carried:
				return
	if _feedback == Feedback.ROTATE and feedback_progress < 1.0 and _feedback_piece == index:
		var prior := _motion_before[index]
		var extent := _piece_extent_for(index, prior.z) * (bounds.size.x / _piece_extent(index).x)
		var center := bounds.position + extent.lerp(bounds.size, feedback_progress) * 0.5
		if prior.x < 0:
			center = bounds.get_center()
			extent = _pocket_turn_size(index)
		var turn_space := placement * Transform2D(PI * 0.5 * feedback_progress, center)
		draw_set_transform_matrix(turn_space)
		Art.draw_partner(self, -extent * 0.5, attempt.shape(index, prior.z),
			extent.x / _piece_extent_for(index, prior.z).x, attempt.level.pieces[index], highlighted, 1.0,
			int(attempt.level.id) == 1, turn_space, false, 0.0, 0.0, prior.z, prior.x < 0)
		draw_set_transform_matrix(placement)
		return
	if _uses_cabin_layout() and attempt.poses[index].x < 0:
		bounds.position.x += _page_shift
		if first_arrival_active and not _arrival_taken:
			bounds.position.y -= _arrival_lift[index] * PICKUP_LIFT * _unit
	var happy := _taking_off and (not _reduced or not _grand_takeoff)
	var partner_transform := placement
	if happy and not _reduced:
		var jump := TakeoffArt.cheer_pose(takeoff_time - _boarding_order.find(index) * 0.03)
		var pivot := bounds.get_center()
		var origin := Vector2(0, (1.0 - jump.x) * pivot.y + jump.y * _unit)
		partner_transform = placement * Transform2D(Vector2.RIGHT, Vector2(0, jump.x), origin)
		draw_set_transform_matrix(partner_transform)
	_paint_partner(bounds, index, highlighted, false, partner_transform, happy, index == _pickup_piece)
	draw_set_transform_matrix(placement)


func _paint_turn_bay(side: int, canvas: Node2D) -> void:
	if _feedback != Feedback.TURN or feedback_progress >= 1.0:
		return
	for group in _motion_groups:
		if int(group.index) != side:
			continue
		var bay := attempt.cabins[side]
		var center := Vector2(bay.size) * _cell() * 0.5
		var direction := 1.0 if int(group.turns) == 1 else -1.0
		var reveal := smoothstep(0.86, 1.0, feedback_progress)
		for index: int in group.carried:
			var prior := _motion_before[index]
			var final := attempt.poses[index]
			var at := Vector2(Vector2i(prior.x, prior.y) - bay.position) * _cell()
			var placed := Vector2(Vector2i(final.x, final.y) - bay.position) * _cell()
			var piece: Dictionary = attempt.level.pieces[index]
			var placement := Transform2D(direction * PI * 0.5 * feedback_progress, center)
			canvas.draw_set_transform_matrix(placement)
			Art.draw_partner(canvas, at - center, attempt.shape(index, prior.z), _cell(),
				piece, index == selected, 1.0 - reveal, false, placement, false, 0.0, 0.0, prior.z)
			canvas.draw_set_transform(Vector2.ZERO)
			if reveal > 0.0:
				Art.draw_partner(canvas, placed, attempt.shape(index, final.z), _cell(),
					piece, index == selected, reveal, false, Transform2D.IDENTITY, false, 0.0, 0.0, final.z)


func _paint_ambient() -> void:
	if maxf(ambient_left, ambient_right) <= 0.0:
		return
	if attempt.cabins.is_empty():
		var y := _opening.position.y - 12.0 * _unit
		for side in 2:
			var fraction := 0.129 if side == 0 else 0.87
			var light := ambient_left if side == 0 else ambient_right
			var lamp := Vector2(_shell.position.x + fraction * _shell.size.x, y)
			_draw_light(lamp, Vector2(24, 29) * _unit, Color(1.0, 0.80, 0.43, light))
		_draw_light(Vector2(_shell.position.x + _shell.size.x * 0.74, _shell.end.y - 13 * _unit),
			Vector2(27, 9) * _unit, Color(1.0, 0.81, 0.51, ambient_right * 0.6))
	else:
		for side in 2:
			var x := _shell.position.x + (0.038 if side == 0 else 0.962) * _shell.size.x
			var light := ambient_left if side == 0 else ambient_right
			_draw_light(Vector2(x, _opening.get_center().y), Vector2(18, 32) * _unit,
				Color(1.0, 0.79, 0.44, light))


func _draw_light(at: Vector2, extent: Vector2, color: Color) -> void:
	draw_texture_rect(_warm_light, Rect2(at - extent * 0.5, extent), false, color)


func _paint_cabin_controls() -> void:
	for side in attempt.cabins.size():
		var locked := attempt.held_cabin == side
		var turn := _targets[TURN_KEYS[side]]
		if not turn.visible:
			continue
		var direction := 1.0
		var projected := false
		if not _turn_preview.is_empty() and _turn_preview.allowed:
			for group in _turn_preview.groups:
				if int(group.index) == side:
					direction = 1.0 if int(group.turns) == 1 else -1.0
					projected = true
					break
		var pressed := side == _turn_press and not locked
		if WechatPlatform.is_wechat() and _active:
			_turn_caches[side].draw_to(self, turn.visual_bounds.grow(9 * _unit),
				[locked, projected, direction, pressed, _compact_cabin_controls, turn.accessibility_name],
				_paint_turn_dial_to.bind(turn, locked, projected, direction, pressed))
		else:
			_paint_turn_dial_to(self, turn, locked, projected, direction, pressed)
		if attempt.level.get("clutch", false):
			_paint_lock_plate(_targets[LOCK_KEYS[side]].visual_bounds, side, locked)


func _turn_label(button: TouchTarget) -> String:
	if not _compact_cabin_controls:
		return button.accessibility_name
	return "转舱" if attempt.cabins.size() == 1 else ("左舱" if button == _targets[TURN_KEYS[0]] else "右舱")


func _paint_turn_dial_to(canvas: CanvasItem, button: TouchTarget, locked: bool, projected: bool, direction: float, pressed: bool) -> void:
	var face := Color("#3a4e4b") if locked else Color("#274d4b")
	var rim := Color("#a88c63") if locked else Color("#c99b60")
	var glyph := Color("#b6a78c") if locked else Color("#f7dfac")
	if pressed:
		rim = Color("#edc387")
	if projected:
		glyph = Color("#ffe0a4") if pressed else Color("#c6e8df")
		rim = glyph
	var plate := button.visual_bounds
	if pressed:
		plate.position.y += 1.5 * _unit
	_paint_capsule(Rect2(plate.position + Vector2.DOWN * 2.0 * _unit, plate.size), Color("#583b28"), rim.darkened(0.3), canvas)
	_paint_capsule(plate, face, rim, canvas)
	var at := Vector2(plate.position.x + 17.0 * _unit, plate.get_center().y)
	var label_center := Vector2((at.x + 16.0 * _unit + plate.end.x) * 0.5 - 2.0 * _unit, at.y)
	if _compact_cabin_controls:
		at = plate.get_center() - Vector2(0, 6) * _unit
		_draw_disk(at, 11 * _unit, rim, true, -1, true, canvas)
		_draw_disk(at, 9.5 * _unit, face, true, -1, true, canvas)
		_paint_arrow(at, 6 * _unit, direction, glyph, canvas)
		_text(_turn_label(button), plate.get_center() + Vector2(0, 12) * _unit, 11, glyph, null, false, canvas)
		return
	_text(_turn_label(button), label_center, 14, glyph, null, false, canvas)
	_draw_disk(at + Vector2(0, 2.1) * _unit, 18.2 * _unit, Color("#352719a8"), true, -1, true, canvas)
	_draw_disk(at, 17.5 * _unit, Color("#5d412d"), true, -1, true, canvas)
	_draw_disk(at, 16.6 * _unit, rim, true, -1, true, canvas)
	_draw_disk(at + Vector2(0, 0.8) * _unit, 14.3 * _unit, Color("#203937"), true, -1, true, canvas)
	_draw_disk(at, 13.0 * _unit, face, true, -1, true, canvas)
	canvas.draw_arc(at, 15.7 * _unit, PI * 1.06, PI * 1.92, 20, rim.lightened(0.20), 1.15 * _unit, true)
	canvas.draw_arc(at, 14.6 * _unit, 0.15, PI - 0.15, 20, Color("#322b227b"), 1.1 * _unit, true)
	_paint_arrow(at, 8.5 * _unit, direction, glyph, canvas)


func _paint_lock_plate(box: Rect2, side: int, locked: bool) -> void:
	var plate := Rect2(box.get_center() - Vector2(box.size.x * 0.5, 16 * _unit), Vector2(box.size.x, 32 * _unit))
	var rim := Color("#dda978") if locked else Color("#ad8e63")
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#815134") if locked else Color("#294a49")
	style.border_color = rim
	style.set_corner_radius_all(roundi(7 * _unit))
	style.set_border_width_all(maxi(1, roundi(_unit)))
	style.shadow_size = maxi(1, roundi(3 * _unit))
	style.shadow_color = Color("#2d211ba8")
	style.shadow_offset = Vector2(0, 1.6) * _unit
	draw_style_box(style, plate)
	if _feedback == Feedback.LOCK and _locked_side == side:
		var strength := 1.0 - feedback_progress
		var shine := StyleBoxFlat.new()
		shine.bg_color = Color("#ffe6ae", strength * 0.14)
		shine.border_color = Color("#ffdda2", strength * 0.78)
		shine.set_corner_radius_all(roundi(7 * _unit))
		shine.set_border_width_all(maxi(1, roundi(_unit)))
		shine.shadow_size = maxi(1, roundi(4 * _unit))
		shine.shadow_color = Color("#ffda97", strength * 0.30)
		draw_style_box(shine, plate)
	var upper := plate.position + Vector2(9, 3) * _unit
	draw_line(upper, Vector2(plate.end.x - 9 * _unit, upper.y), Color(rim, 0.52), _unit, true)
	var center := box.get_center()
	_text("左舱" if side == 0 else "右舱", center + Vector2(-7, -6) * _unit, 13, CREAM)
	_text("解锁" if locked else "锁定", center + Vector2(-7, 7) * _unit, 12, CREAM)
	var lock := center + Vector2(17, 1) * _unit
	var shackle := lock + (Vector2(0, -3.1) if locked else Vector2(2.3, -4.2)) * _unit
	var brass := Color("#ead09a")
	draw_arc(shackle, 3.8 * _unit, PI, TAU, 16, brass, 1.6 * _unit, true)
	var hinge := shackle - Vector2(3.8 * _unit, 0)
	draw_line(hinge, Vector2(hinge.x, lock.y), brass, 1.6 * _unit, true)
	if locked:
		var hook := shackle + Vector2(3.8 * _unit, 0)
		draw_line(hook, Vector2(hook.x, lock.y), brass, 1.6 * _unit, true)
	var clasp := Rect2(lock - Vector2(5.3, 1.6) * _unit, Vector2(10.6, 8.4) * _unit)
	_paint_note_inset(clasp, Color("#d9a66a") if locked else Color("#294745"), Color("#e6c28b"))
	_draw_disk(lock + Vector2(0, 2.1) * _unit, _unit, Color("#63442f") if locked else Color("#d5b787"), true, -1, true)


func _paint_arrow(at: Vector2, radius: float, direction: float, color: Color, canvas: CanvasItem = self) -> void:
	var start := -PI * 1.40 * direction
	var end := PI * 0.24 * direction
	canvas.draw_arc(at, radius, start, end, 32, color, 2.0 * _unit, true)
	var tip := at + Vector2.from_angle(end) * radius
	var tangent := Vector2.from_angle(end + PI * 0.5 * direction)
	canvas.draw_colored_polygon(PackedVector2Array([tip + tangent * 2.5 * _unit,
		tip - tangent.rotated(0.60) * 5.5 * _unit, tip - tangent.rotated(-0.60) * 5.5 * _unit]), color)


func _paint_turn_preview() -> void:
	if _turn_preview.is_empty() or not _turn_preview.allowed:
		return
	for group in _turn_preview.groups:
		var side := int(group.index)
		var bay := attempt.cabins[side]
		var frame := Rect2(_grid.position + Vector2(bay.position) * _cell(), Vector2(bay.size) * _cell())
		var color := Color("#ffe0a4") if side == _turn_press else Color("#c6e8df")
		draw_rect(frame.grow(-2 * _unit), color, false, 1.8 * _unit, true)
		for index in group.carried:
			_shape_outline(int(index), _turn_preview.target[index], Color(color, 0.70))


func _control_plate_rect(key: StringName) -> Rect2:
	if not _targets.has(key) or not _targets[key].visible:
		return Rect2()
	var vb: Rect2 = _targets[key].visual_bounds
	if key == LOCK_KEYS[0] or key == LOCK_KEYS[1]:
		return Rect2(vb.get_center() - Vector2(vb.size.x * 0.5, 16.0 * _unit), Vector2(vb.size.x, 32.0 * _unit))
	return vb


func _top_control_bubble_layout(anchor: Rect2, copy: String, tail_dir := "bottom", center_bias := 0.5, tip_offset_x := 0.0) -> Dictionary:
	if not anchor.has_area() or not _goal.has_area() or copy.is_empty():
		return {}
	var compact := size.y / maxf(size.x, 1.0) < 2.05
	var density := CanvasText.raster(self)
	var headroom := maxf(1.0, anchor.position.y - _goal.end.y)
	var tail_h := 0.0 if tail_dir == "none" else clampf(headroom * 0.22, 3.0 * _unit, 6.0 * _unit)
	# Reserve full text clearance on a compact row before allocating space to the tail.
	var min_h := minf(16.0 * _unit, headroom)
	var clearance := maxf(1.0, 3.0 * _unit) if _compact_cabin_controls else 1.0
	if tail_h > 0.0 and headroom < min_h + tail_h + clearance:
		tail_dir = "none"
		tail_h = 0.0
	var bubble_h := clampf(headroom - tail_h - 3.0 * _unit, min_h, 28.0 * _unit)
	var font_size := minf((11.5 if compact else 12.5) * _unit, bubble_h * 0.60)
	var pixels := maxi(16, roundi(font_size * density))
	var ink_bounds := CanvasText.ink_bounds(FONT, copy, pixels)
	var text_w := ink_bounds.size.x / density
	var pad_x := (11.0 if compact else 12.0) * _unit
	var bubble_w := minf(text_w + pad_x * 2.0, _goal.size.x - 4.0 * _unit)
	var gap_top := maxf(0.0, (headroom - bubble_h - tail_h) * (0.5 if tail_dir == "none" else 0.45))
	var bx := clampf(anchor.get_center().x - bubble_w * center_bias,
		_goal.position.x + 2.0 * _unit, _goal.end.x - bubble_w - 2.0 * _unit)
	var by := _goal.end.y + gap_top
	var box := Rect2(bx, by, bubble_w, bubble_h)
	var tip := Vector2(clampf(anchor.get_center().x + tip_offset_x, bx + 16.0 * _unit, bx + bubble_w - 16.0 * _unit),
		minf(anchor.position.y - 1.0, box.end.y + tail_h))
	return {"box": box, "tip": tip, "tail_dir": tail_dir, "pixels": pixels, "density": density, "bounds": ink_bounds, "btn": anchor}


func _paint_control_rim(key: StringName, rim_alpha: float, fill_alpha: float) -> void:
	var plate := _control_plate_rect(key)
	if not plate.has_area():
		return
	var u := _unit
	var rim_rect := plate.grow(1.6 * u)
	var is_lock := key == LOCK_KEYS[0] or key == LOCK_KEYS[1]
	var rim := StyleBoxFlat.new()
	rim.bg_color = Color("#ffe7ad", fill_alpha)
	rim.border_color = Color("#ffe2a0", rim_alpha)
	rim.set_border_width_all(maxi(1, roundi(1.5 * u)))
	rim.set_corner_radius_all(roundi(7.0 * u) if is_lock else roundi(rim_rect.size.y * 0.5))
	draw_style_box(rim, rim_rect)
	if not is_lock and not _compact_cabin_controls:
		var dial_at := Vector2(plate.position.x + 17.0 * u, plate.get_center().y)
		draw_arc(dial_at, 18.6 * u, 0.0, TAU, 44, Color("#ffe2a0", rim_alpha * 0.85), 1.5 * u, true)


func _cabin_intro_layout() -> Dictionary:
	if attempt == null or _cabin_intro_mode.is_empty():
		return {}
	var copy := _cabin_intro_copy()
	if copy.is_empty():
		return {}
	if _cabin_intro_mode in [&"p13_dual", &"p25_clutch"]:
		var keys := LOCK_KEYS if _cabin_intro_mode == &"p25_clutch" else TURN_KEYS
		var left := _control_plate_rect(keys[0])
		var right := _control_plate_rect(keys[1])
		if not left.has_area() or not right.has_area():
			return {}
		return _top_control_bubble_layout(left.merge(right), copy, "none")
	return _top_control_bubble_layout(_control_plate_rect(TURN_KEYS[0]), copy, "bottom", 0.36, 4.0 * _unit)


func _cabin_intro_bubble_rect() -> Rect2:
	var layout := _cabin_intro_layout()
	return layout.get("box", Rect2())


func _paint_cabin_intro() -> void:
	var alpha := (0.0 if _turn_press >= 0 else 1.0) if _reduced else _cabin_intro_fade
	if _cabin_intro_suppressed() or _cabin_intro_phase <= 0 or alpha <= 0.001:
		return
	var layout := _cabin_intro_layout()
	if layout.is_empty():
		return
	var btn: Rect2 = layout.btn
	var box: Rect2 = layout.box
	var tip: Vector2 = layout.tip
	var u := _unit

	# 1) Soft warm-gold breathing rim around the chapter's introduced controls.
	var breath := 0.78 if _reduced else lerpf(0.35, 0.78, 0.5 + 0.5 * sin(TAU * _cabin_intro_phase_time / CABIN_INTRO_BREATH_CYCLE))
	var rim_alpha := (breath if _cabin_intro_phase == 1 else maxf(breath, 0.84)) * alpha
	var fill_alpha := (0.06 if _cabin_intro_phase == 1 else 0.11) * alpha
	var glow_keys: Array[StringName] = [TURN_KEYS[0]]
	if _cabin_intro_mode == &"p13_dual" or _cabin_intro_mode == &"p19_gears":
		glow_keys = [TURN_KEYS[0], TURN_KEYS[1]]
	elif _cabin_intro_mode == &"p25_clutch":
		glow_keys = [LOCK_KEYS[0], LOCK_KEYS[1]]
	for key in glow_keys:
		_paint_control_rim(key, rim_alpha, fill_alpha)

	# 2) Phase 2 hold-and-press hand + 3x3 dashed-bay highlight (deliberately no post-turn ghost).
	if _cabin_intro_phase >= 2 and not _cabin_intro_hand_retired:
		var hand_alpha := 0.94 * alpha
		var press := 0.45
		var lift_y := 0.0
		var zone_alpha := 0.45 * alpha
		if not _reduced:
			var t := fposmod(_cabin_intro_phase_time, CABIN_INTRO_HAND_CYCLE)
			if t < 0.30:
				var p := smoothstep(0.0, 0.30, t)
				press = p * 0.65
				lift_y = lerpf(-4.5, 0.0, p) * u
				hand_alpha = smoothstep(0.0, 0.14, t) * 0.94 * alpha
				zone_alpha = 0.0
			elif t < 0.90:
				press = 0.65
				lift_y = 0.0
				hand_alpha = 0.94 * alpha
				zone_alpha = 0.50 * smoothstep(0.30, 0.42, t) * alpha
			elif t < 1.25:
				var p := smoothstep(0.90, 1.25, t)
				press = (1.0 - p) * 0.65
				lift_y = lerpf(0.0, -4.5, p) * u
				zone_alpha = 0.50 * (1.0 - p) * alpha
				hand_alpha = 0.94 * (1.0 - smoothstep(1.08, 1.25, t)) * alpha
			else:
				hand_alpha = 0.0
				zone_alpha = 0.0
		if zone_alpha > 0.01 and not attempt.cabins.is_empty():
			for bay: Rect2i in attempt.cabins:
				var frame := Rect2(_grid.position + Vector2(bay.position) * _cell(), Vector2(bay.size) * _cell())
				draw_rect(frame.grow(-2.0 * u), Color("#ffe0a4", zone_alpha), false, 1.8 * u, true)
		if hand_alpha > 0.01:
			var tip_pos := Vector2(btn.end.x - 11.5 * u, btn.end.y - 9.0 * u + lift_y)
			if press > 0.25:
				var ring_a := clampf((press - 0.25) / 0.40, 0.0, 1.0) * hand_alpha
				draw_arc(tip_pos, 7.0 * u, 0.0, TAU, 36, Color("#ffe3a6", 0.72 * ring_a), 1.4 * u, true)
				draw_arc(tip_pos, 10.5 * u, 0.0, TAU, 36, Color("#ffe3a6", 0.28 * ring_a), 1.1 * u, true)
			GesturePaint.draw_hand(self, tip_pos, u * 0.84, hand_alpha, press)

	# 3) Handmade warm-paper bubble above the button (gentle 2px settle on fade-in).
	var shift_y := 0.0 if _reduced else (1.0 - alpha) * 2.0 * u
	var draw_box := Rect2(box.position + Vector2(0.0, shift_y), box.size)
	var draw_tip := tip + Vector2(0.0, shift_y)
	_paint_paper_bubble(draw_box, draw_tip, str(layout.tail_dir), _cabin_intro_copy(),
		int(layout.pixels), float(layout.density), layout.bounds, alpha)


func _partner_marker(index: int) -> Dictionary:
	var pose := attempt.poses[index]
	var piece: Dictionary = attempt.level.pieces[index]
	var cells := attempt.shape(index, pose.z)
	var rotation := posmod(pose.z - int(piece.get("initialRotation", 0)), 4)
	return Art._marker_layout(Art._contact_geometry(cells), cells, piece.get("locked", false), rotation)


func _partner_face_area(index: int) -> Rect2:
	var pose := attempt.poses[index]
	var cells := attempt.shape(index, pose.z)
	var piece: Dictionary = attempt.level.pieces[index]
	var locked := bool(piece.get("locked", false))
	var center: Vector2
	var width: float
	if locked or piece.get("heavy", false):
		var marker := _partner_marker(index)
		center = marker.face
		width = minf(43.0, marker.face_width * _cell())
	else:
		var occupied := {}
		for cell in cells:
			occupied[cell] = true
		center = Art._face_position(cells, occupied)
		width = Art._ordinary_face_size(_cell(), Art._face_width(center, occupied))
	var extent := Vector2.ONE * width
	return Rect2(piece_bounds(index).position + center * _cell() - extent * 0.5, extent)


func _rule_tip_layout() -> Dictionary:
	if _rule_tip_suppressed() or not _goal.has_area():
		return {}
	if not _rule_tip_control.is_empty():
		return _top_control_bubble_layout(_control_plate_rect(_rule_tip_control), _rule_tip_copy, "bottom", 0.5)
	var bounds := piece_bounds(_rule_tip_piece)
	if not bounds.has_area():
		return {}
	var u := _unit
	var compact := size.y / maxf(size.x, 1.0) < 2.05
	var density := CanvasText.raster(self)
	var font_size := (11.5 if compact else 12.2) * u
	var pixels := maxi(18, roundi(font_size * density))
	var ink_bounds := CanvasText.ink_bounds(FONT, _rule_tip_copy, pixels)
	var text_w := ink_bounds.size.x / density
	var pad_x := (10.5 if compact else 11.5) * u
	var bubble_h := (23.0 if compact else 27.0) * u
	var bubble_w := minf(text_w + pad_x * 2.0, _goal.size.x - 8.0 * u)
	var tail_h := (5.0 if compact else 6.0) * u
	var in_pocket := attempt.poses[_rule_tip_piece].x < 0

	var box := Rect2()
	var tip := Vector2.ZERO
	var tail_dir := "bottom"

	if in_pocket:
		# Now that the refusal icon has already faded out, sit tightly right above the partner inside/along the pocket rim.
		var paper := Art.pocket_paper_bounds(_pocket)
		var plaque := Art.pocket_plaque_bounds(_pocket)
		var min_x := paper.position.x + 4.0 * u
		var max_x := paper.end.x - bubble_w - 4.0 * u
		var bx := clampf(bounds.get_center().x - bubble_w * 0.5, min_x, max_x)
		var by := bounds.position.y - tail_h - bubble_h - 3.0 * u
		var cand := Rect2(bx, by, bubble_w, bubble_h)
		if cand.intersects(plaque.grow(2.0 * u)):
			# Prefer staying tightly inside the pocket right beneath the plaque when it clears the partner's top.
			var below_plaque_y := plaque.end.y + 2.0 * u
			if below_plaque_y + bubble_h + 3.0 * u <= bounds.position.y + 2.0 * u:
				by = below_plaque_y
				tail_h = clampf(bounds.position.y - (by + bubble_h) - 1.5 * u, 3.0 * u, tail_h)
			else:
				var left_x := plaque.position.x - 3.0 * u - bubble_w
				var right_x := plaque.end.x + 3.0 * u
				if bounds.get_center().x <= plaque.get_center().x and left_x >= min_x - 4.0 * u:
					bx = maxf(_goal.position.x + 4.0 * u, left_x)
				elif bounds.get_center().x > plaque.get_center().x and right_x + bubble_w <= max_x + 4.0 * u:
					bx = minf(_goal.end.x - bubble_w - 4.0 * u, right_x)
				else:
					by = plaque.position.y - tail_h - bubble_h - 3.0 * u
		box = Rect2(bx, by, bubble_w, bubble_h)
		tip = Vector2(clampf(bounds.get_center().x, bx + 14.0 * u, bx + bubble_w - 14.0 * u),
			box.end.y + tail_h)
		tail_dir = "bottom"
	else:
		var avoid: Array[Rect2] = [_goal]
		for key in [TURN_KEYS[0], LOCK_KEYS[0], LOCK_KEYS[1], TURN_KEYS[1]]:
			var btn := _targets[key]
			if btn.visible:
				avoid.append(btn.get_rect().grow(3.0 * u))
		if _show_cabin_intro and _cabin_intro_phase > 0:
			avoid.append(_cabin_intro_bubble_rect().grow(3.0 * u))

		var cand_above := Rect2(
			clampf(bounds.get_center().x - bubble_w * 0.5, _goal.position.x + 4.0 * u, _goal.end.x - bubble_w - 4.0 * u),
			bounds.position.y - tail_h - bubble_h - 4.0 * u,
			bubble_w, bubble_h
		)
		var candidates: Array[Rect2] = [cand_above]
		var directions := ["bottom", "left", "right", "top"]
		var cells := attempt.shape(_rule_tip_piece, attempt.poses[_rule_tip_piece].z)
		var right_y := bounds.get_center().y
		var left_y := right_y
		var min_col := 999
		var max_col := -1
		for c in cells:
			if c.x < min_col:
				min_col = c.x
				left_y = bounds.position.y + (c.y + 0.5) * _cell()
			if c.x > max_col:
				max_col = c.x
				right_y = bounds.position.y + (c.y + 0.5) * _cell()
		var gap := tail_h + 4.0 * u
		var min_y := _grid.position.y + 4.0 * u
		var max_y := _grid.end.y - bubble_h - 4.0 * u
		candidates.append(Rect2(bounds.end.x + gap, clampf(right_y - bubble_h * 0.5, min_y, max_y), bubble_w, bubble_h))
		candidates.append(Rect2(bounds.position.x - gap - bubble_w, clampf(left_y - bubble_h * 0.5, min_y, max_y), bubble_w, bubble_h))
		candidates.append(Rect2(cand_above.position.x, minf(bounds.end.y + gap, _pocket.position.y - bubble_h - 6.0 * u), bubble_w, bubble_h))
		# Slide the paper along an occupied edge only after the four usual positions.
		# Keep the tail inset from the paper corners and aimed at a real cell.
		var last_row := roundi(bounds.size.y / _cell()) - 1
		for c in cells:
			for side in [0, 3]:
				if c.y != (0 if side == 0 else last_row):
					continue
				var edge_x := bounds.position.x + (c.x + 0.5) * _cell()
				for x in [edge_x - 16.0 * u, edge_x + 16.0 * u - bubble_w]:
					var bx := clampf(x, _goal.position.x + 2.0 * u, _goal.end.x - bubble_w - 2.0 * u)
					candidates.append(Rect2(bx, candidates[side].position.y, bubble_w, bubble_h))
					directions.append(directions[side])
		for side in [1, 2]:
			var edge_y := right_y if side == 1 else left_y
			for y in [edge_y + _cell() * 0.5 - 8.0 * u, edge_y - _cell() * 0.5 + 8.0 * u - bubble_h]:
				candidates.append(Rect2(candidates[side].position.x, clampf(y, min_y, max_y), bubble_w, bubble_h))
				directions.append(directions[side])
		if attempt.cabins.size() == 1:
			var turn := _targets[TURN_KEYS[0]].get_rect()
			candidates.append(Rect2(turn.end.x + 4.0 * u, turn.get_center().y - bubble_h * 0.5, bubble_w, bubble_h))
			directions.append("none")
		var details: Array[Rect2] = []
		for index in attempt.poses.size():
			if attempt.poses[index].x < 0:
				continue
			details.append(_partner_face_area(index).grow(2.0 * u))
			var piece: Dictionary = attempt.level.pieces[index]
			if piece.get("heavy", false) and not piece.get("locked", false):
				var center: Vector2 = piece_bounds(index).position + _partner_marker(index).badge * _cell()
				details.append(Rect2(center, Vector2.ZERO).grow(0.30 * _cell() + 2.0 * u))
		# Keep the first valid direction on ties, including on a crowded board.
		var best := INF
		for i in candidates.size():
			var candidate := candidates[i]
			if candidate.position.x < _goal.position.x + 2.0 * u or candidate.end.x > _goal.end.x - 2.0 * u:
				continue
			if avoid.any(func(r: Rect2): return candidate.intersects(r)):
				continue
			var overlap := 0.0
			for detail in details:
				overlap += candidate.intersection(detail).get_area()
			if overlap < best:
				best = overlap
				box = candidate
				tail_dir = directions[i]
				if best == 0.0:
					break
		if best > 0.0:
			# If no arrow fits, tuck the paper next to the nearest clear detail.
			var distance := INF
			var obstacles := details + avoid
			for detail in details:
				for y in [detail.end.y, detail.position.y - bubble_h]:
					if y < _grid.position.y or y + bubble_h > _pocket.position.y - 4.0 * u:
						continue
					for x in [cand_above.position.x, _goal.position.x + 2.0 * u, _goal.end.x - bubble_w - 2.0 * u]:
						var snug := Rect2(x, y, bubble_w, bubble_h)
						var offset := snug.get_center().distance_squared_to(bounds.get_center())
						if offset < distance and not obstacles.any(func(r: Rect2): return snug.intersects(r)):
							distance = offset
							box = snug
							tail_dir = "none"
		if not box.has_area():
			return {}
		var tx := clampf(bounds.get_center().x, box.position.x + 16.0 * u, box.end.x - 16.0 * u)
		if tail_dir in ["bottom", "top"]:
			# A concave partner's bounding-box centre can belong to its neighbour.
			var row := 0 if tail_dir == "bottom" else last_row
			var nearest := INF
			var desired := tx
			for c in cells:
				if c.y != row:
					continue
				var left := bounds.position.x + c.x * _cell()
				var x := clampf(left + _cell() * 0.5, box.position.x + 16.0 * u, box.end.x - 16.0 * u)
				if desired >= left and desired <= left + _cell():
					tx = desired
					nearest = 0.0
					break
				if x >= left and x <= left + _cell() and absf(x - desired) < nearest:
					tx = x
					nearest = absf(x - desired)
			if nearest == INF:
				tail_dir = "none"
		match tail_dir:
			"bottom": tip = Vector2(tx, box.end.y + tail_h)
			"top": tip = Vector2(tx, box.position.y - tail_h)
			"left": tip = Vector2(box.position.x - tail_h, clampf(right_y, box.position.y + 8.0 * u, box.end.y - 8.0 * u))
			"right": tip = Vector2(box.end.x + tail_h, clampf(left_y, box.position.y + 8.0 * u, box.end.y - 8.0 * u))
	return {"box": box, "tip": tip, "tail_dir": tail_dir, "pixels": pixels, "density": density, "bounds": ink_bounds}


func _rule_tip_bubble_rect() -> Rect2:
	var layout := _rule_tip_layout()
	return layout.get("box", Rect2())


func _paint_rule_tip() -> void:
	if _rule_tip_suppressed() or _rule_tip_delay > 0.0 or _moving:
		return
	var layout := _rule_tip_layout()
	if layout.is_empty():
		return
	var fade_in := 1.0 if _reduced else smoothstep(0.0, RULE_TIP_FADE_IN, RULE_TIP_DURATION - _rule_tip_left)
	var fade_out := 1.0 if _rule_tip_left > RULE_TIP_FADE_OUT else smoothstep(0.0, RULE_TIP_FADE_OUT, _rule_tip_left)
	var alpha := minf(fade_in, fade_out)
	if alpha <= 0.001:
		return
	if not _rule_tip_flash_control.is_empty() and _rule_tip_flash_left > 0.0:
		var strength := 0.88 if _reduced else smoothstep(0.0, LOCK_FLASH_DURATION, _rule_tip_flash_left)
		_paint_control_rim(_rule_tip_flash_control, strength, 0.14 * strength)
	_paint_paper_bubble(layout.box, layout.tip, str(layout.tail_dir), _rule_tip_copy,
		int(layout.pixels), float(layout.density), layout.bounds, alpha)


func _paint_paper_bubble(box: Rect2, tip: Vector2, tail_dir: String, copy: String,
		pixels: int, density: float, bounds: Rect2, alpha: float) -> void:
	var u := _unit
	var fill := Color("#f4e4c2", alpha)
	var edge := Color("#9d7546", alpha)
	var ink := Color("#463324", alpha)
	var shadow_col := Color("#23170d", 0.26 * alpha)
	var border_w := maxf(1.1, 1.2 * u)
	var radius := roundi(7.0 * u)
	var half_base := 5.0 * u

	var sh := StyleBoxFlat.new()
	sh.bg_color = shadow_col
	sh.set_corner_radius_all(radius)
	draw_style_box(sh, Rect2(box.position + Vector2(0.0, 1.8 * u), box.size))

	var paper := StyleBoxFlat.new()
	paper.bg_color = fill
	paper.border_color = edge
	paper.set_border_width_all(roundi(border_w))
	paper.set_corner_radius_all(radius)
	draw_style_box(paper, box)

	if tail_dir == "bottom":
		var tx := clampf(tip.x, box.position.x + 14.0 * u, box.end.x - 14.0 * u)
		var seam_y := box.end.y - border_w - 0.6
		draw_colored_polygon(PackedVector2Array([
			Vector2(tx - half_base + 0.6, seam_y),
			Vector2(tx + half_base - 0.6, seam_y),
			tip,
		]), fill)
		draw_polyline(PackedVector2Array([
			Vector2(tx - half_base, box.end.y - border_w * 0.5),
			tip,
			Vector2(tx + half_base, box.end.y - border_w * 0.5),
		]), edge, border_w, true)
	elif tail_dir == "top":
		var tx := clampf(tip.x, box.position.x + 14.0 * u, box.end.x - 14.0 * u)
		var seam_y := box.position.y + border_w + 0.6
		draw_colored_polygon(PackedVector2Array([
			Vector2(tx - half_base + 0.6, seam_y),
			Vector2(tx + half_base - 0.6, seam_y),
			tip,
		]), fill)
		draw_polyline(PackedVector2Array([
			Vector2(tx - half_base, box.position.y + border_w * 0.5),
			tip,
			Vector2(tx + half_base, box.position.y + border_w * 0.5),
		]), edge, border_w, true)
	elif tail_dir == "left":
		var ty := clampf(tip.y, box.position.y + 8.0 * u, box.end.y - 8.0 * u)
		var seam_x := box.position.x + border_w + 0.6
		draw_colored_polygon(PackedVector2Array([
			Vector2(seam_x, ty - half_base + 0.6),
			Vector2(seam_x, ty + half_base - 0.6),
			tip,
		]), fill)
		draw_polyline(PackedVector2Array([
			Vector2(box.position.x + border_w * 0.5, ty - half_base),
			tip,
			Vector2(box.position.x + border_w * 0.5, ty + half_base),
		]), edge, border_w, true)
	elif tail_dir == "right":
		var ty := clampf(tip.y, box.position.y + 8.0 * u, box.end.y - 8.0 * u)
		var seam_x := box.end.x - border_w - 0.6
		draw_colored_polygon(PackedVector2Array([
			Vector2(seam_x, ty - half_base + 0.6),
			Vector2(seam_x, ty + half_base - 0.6),
			tip,
		]), fill)
		draw_polyline(PackedVector2Array([
			Vector2(box.end.x - border_w * 0.5, ty - half_base),
			tip,
			Vector2(box.end.x - border_w * 0.5, ty + half_base),
		]), edge, border_w, true)

	draw_line(
		box.position + Vector2(9.0 * u, 2.2 * u),
		box.position + Vector2(minf(34.0 * u, box.size.x * 0.35), 2.2 * u),
		Color("#fff8e0", 0.58 * alpha),
		0.8 * u,
		true
	)

	draw_set_transform_matrix(Transform2D(0.0, Vector2.ONE / density, 0.0, box.get_center()))
	draw_string(FONT, -bounds.get_center(), copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, ink)
	draw_set_transform_matrix(Transform2D.IDENTITY)


func _shape_outline(index: int, pose: Vector3i, color: Color, width := 1.6) -> void:
	var shape := attempt.shape(index, pose.z)
	var base := _grid.position + Vector2(pose.x, pose.y) * _cell()
	var neighbors := [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]
	for point in shape:
		if point.x + pose.x >= attempt.level.width or point.y + pose.y >= attempt.level.height:
			continue
		var tl := base + Vector2(point) * _cell()
		var corners := [tl, tl + Vector2(_cell(), 0), tl + Vector2.ONE * _cell(), tl + Vector2(0, _cell())]
		for i in neighbors.size():
			if point + neighbors[i] not in shape:
				draw_dashed_line(corners[i], corners[(i + 1) % 4], color, width * _unit, 4 * _unit, true, true)


func _paint_edges(edges: Array[Vector4i]) -> void:
	for edge in edges:
		var a := _grid.position + Vector2(edge.x, edge.y) * _cell()
		var b := _grid.position + Vector2(edge.z, edge.w) * _cell()
		draw_line(a, b, Color("#512e29"), 4.2 * _unit, true)
		draw_dashed_line(a, b, Color("#ffad85"), 2.4 * _unit, 4.0 * _unit, true, true)


func _paint_goal() -> void:
	if _note == _goal and (showing_rules or _hint_note_visible() or not _notice.is_empty()):
		return
	draw_texture_rect(PAPER, _goal, false)
	var top_line := _goal.get_center().y
	var badge_size := minf(_goal.size.y - 13 * _unit, 38 * _unit)
	var badge_extent := Vector2(badge_size, badge_size * SHELL.get_height() / SHELL.get_width())
	var badge_at := Vector2(_goal.position.x + 12 * _unit, top_line - badge_extent.y * 0.5)
	draw_texture_rect(SHELL, Rect2(badge_at, badge_extent), false)
	var title_x := badge_at.x + badge_extent.x + 14 * _unit
	_text("P%02d · 船舱拼装" % int(attempt.level.id), Vector2(title_x, top_line - 10.5 * _unit), 18, INK, DISPLAY, true)
	var subtitle := "让所有伙伴登船"
	if _uses_cabin_layout() and _note.size.y < 23 * _unit and _hint_note_visible():
		subtitle = "先观察空位的形状"
	_text(subtitle, Vector2(title_x, top_line + 11.5 * _unit), 13, INK, FONT, true)
	var divider_x := _goal.end.x - 74 * _unit
	draw_line(Vector2(divider_x, _goal.position.y + 8 * _unit), Vector2(divider_x, _goal.end.y - 8 * _unit),
		Color("#a978516a"), _unit, true)
	var count_center := Vector2(_goal.end.x - 37 * _unit, top_line)
	_text("已登船", count_center - Vector2(0, 11) * _unit, 12)
	_text("%d / %d" % [attempt.placed_count(), attempt.poses.size()],
		count_center + Vector2(0, 8) * _unit, 20, INK, DISPLAY)


func _paint_cabin() -> void:
	var tall := size.y >= 2.05 * size.x and _pocket.position.y - _shell.end.y >= 50.0 * _unit
	var resting := (not _taking_off and not showing_rules and not _hint and _drag < 0 and _turn_press < 0
		and _notice.is_empty() and _blocked_after_release.is_empty())
	_paint_contact_shadow(1.0, 10.0 * _unit if tall and resting else 0.0)
	_paint_ship(_shell)


func _paint_contact_shadow(strength: float, extension: float = 0.0) -> void:
	var foot := Vector2(_shell.get_center().x, _shell.end.y - 1.5 * _unit)
	var extent := Vector2(_shell.size.x * (0.57 + strength * 0.13), 15.0 * _unit + extension)
	foot.y += extension * 0.5
	draw_texture_rect(_contact_shadow, Rect2(foot - extent * 0.5, extent), false, Color(1, 1, 1, strength))
	if extension > 0.0:
		_draw_light(foot + Vector2(0, 4.0) * _unit, Vector2(_shell.size.x * 0.52, 20.0 * _unit),
			Color("#e9ac71", 0.21))


func _paint_ship(shell: Rect2) -> void:
	if _uses_cabin_layout():
		Art.draw_hull(self, shell, _opening, not attempt.cabins.is_empty())
		for panel in _side_panels:
			draw_polygon(panel.points, panel.colors, panel.uv, Art.HULL)
		return
	var src_height := float(SHELL.get_height())
	var src_width := float(SHELL.get_width())
	# Use the same vertical cuts as the P04 renderer. Keep the wings and
	# the fixed equipment visible around P01's square boarding tray.
	var source := [0.0, src_height * HULL_UPPER, src_height * HULL_LOWER, src_height]
	var target := [shell.position.y, _opening.position.y, _opening.end.y, shell.end.y]
	for i in 3:
		draw_texture_rect_region(SHELL,
			Rect2(shell.position.x, target[i], shell.size.x, target[i + 1] - target[i]),
			Rect2(0, source[i], src_width, source[i + 1] - source[i]))
	var left := _opening.position.x + 3 * _unit
	var right := _opening.end.x - 3 * _unit
	var rail_top := _opening.position.y + 4 * _unit
	var rail_h := _opening.size.y - 8 * _unit
	var left_plate := Rect2(left, rail_top, _grid.position.x - left - _unit, rail_h)
	var right_plate := Rect2(_grid.end.x + _unit, rail_top, right - _grid.end.x - _unit, rail_h)
	for plate in [left_plate, right_plate]:
		if plate.size.x > 4 * _unit and plate.size.y > 0:
			_paint_guide_plate(plate)


func _paint_guide_plate(plate: Rect2) -> void:
	draw_rect(plate, Color("#244340"))
	_paint_inner_shade(plate, minf(5.0 * _unit, plate.size.x * 0.39), Color("#12292b", 0.79))
	draw_rect(plate, Color("#84917a55"), false, _unit)
	var left := plate.position + Vector2(2, 3) * _unit
	draw_line(left, Vector2(left.x, plate.end.y - 3 * _unit), Color("#a7a28465"), _unit, true)
	var center := plate.get_center()
	var slot := minf(0.24 * plate.size.y, 22.0 * _unit)
	draw_line(center - Vector2(0, slot), center + Vector2(0, slot), Color("#132b2d"), 1.6 * _unit, true)
	draw_line(center + Vector2(_unit, -slot), center + Vector2(_unit, slot),
		Color("#76918a7a"), _unit, true)
	if plate.size.x >= 10.0 * _unit:
		for y in [plate.position.y + 8 * _unit, plate.end.y - 8 * _unit]:
			var rivet := Vector2(center.x, y)
			_draw_disk(rivet + Vector2(0, 0.6) * _unit, 2.0 * _unit, Color("#122627"), true, -1, true)
			_draw_disk(rivet, 1.45 * _unit, Color("#aa9672"), true, -1, true)


func _make_warm_light() -> GradientTexture2D:
	var glow := Gradient.new()
	glow.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0)])
	var texture := GradientTexture2D.new()
	texture.gradient = glow
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.5, 0.5)
	texture.fill_to = Vector2(1.0, 0.5)
	return texture


func _make_contact_shadow() -> GradientTexture2D:
	var tone := Gradient.new()
	tone.offsets = PackedFloat32Array([0.0, 0.55, 1.0])
	tone.colors = PackedColorArray([Color("#201925b0"), Color("#2a22356e"), Color("#2a223500")])
	var texture := GradientTexture2D.new()
	texture.gradient = tone
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.5, 0.5)
	texture.fill_to = Vector2(1.0, 0.5)
	return texture


func _paint_nav() -> void:
	NavKeys.paint(self, _targets[&"Back"], _targets[&"Menu"])
	if not _direct_dock:
		return
	var back := _targets[&"Back"]
	var face := NavKeys.visual_rect(back)
	var px := face.size.x / NavKeys.VISUAL_SIZE
	# Keep the stitched rim and replace just the inset of the original key.
	_paint_dock_icon(face.get_center(), px, 1.0, back.is_pressed())
	if not _dock_ready():
		return
	if _dock_cue_wait == 0.0:
		_dock_cue_wait = -1.0
		_dock_cue_left = DOCK_CUE_DURATION
		_dock_cue_spent = true
		_dock_regular = false
		_dock_rejections = 0
		dock_cue_shown.emit()
	if _dock_cue_left <= 0.0:
		return
	var elapsed := DOCK_CUE_DURATION - _dock_cue_left
	var alpha := smoothstep(0.0, 0.24, _dock_cue_left)
	if not _reduced:
		alpha *= smoothstep(-0.04, 0.18, elapsed)
		var strength := alpha * sin(PI * elapsed / DOCK_CUE_DURATION)
		var rim := StyleBoxFlat.new()
		rim.bg_color = Color("#ffce6a", strength * 0.06)
		rim.border_color = Color("#ffd083", strength)
		rim.set_corner_radius_all(roundi(8 * px))
		rim.set_border_width_all(maxi(1, roundi(px)))
		rim.shadow_color = Color("#fab253", strength * 0.14)
		rim.shadow_size = roundi(5 * px)
		draw_style_box(rim, face.grow(-px))
		var sweep := lerpf(-15.0, 15.0, smoothstep(0.22, 2.28, elapsed))
		_draw_light(face.get_center() + Vector2.RIGHT * sweep * px, Vector2(29, 43) * px,
			Color("#fff2b3", strength * 0.26))
	var center := _dock_bubble.get_center()
	draw_texture_rect(PAPER, _dock_bubble, false, Color(1, 1, 1, alpha))
	_paint_dock_icon(Vector2(_dock_bubble.position.x + 16 * px, center.y), px * 20.0 / 28.0, alpha)
	var ink := Color("#53331e", alpha)
	var text_at := center + Vector2.RIGHT * 11 * px
	if _dock_bubble.size.y > 30 * px:
		CanvasText.draw(self, FONT, "船坞里还有", text_at - Vector2.DOWN * 8 * px, 12 * px, ink)
		CanvasText.draw(self, FONT, "其他玩法", text_at + Vector2.DOWN * 8 * px, 12 * px, ink)
	else:
		CanvasText.draw(self, FONT, "船坞里还有其他玩法", text_at, 13 * px, ink)


func _dock_cue_rect() -> Rect2:
	var menu := _targets[&"Menu"]
	var face := NavKeys.visual_rect(menu)
	var px := face.size.x / NavKeys.VISUAL_SIZE
	var left := menu.get_rect().end.x + 6 * px
	var right := _safe.end.x - 6 * px
	var capsule := _native_capsule if _native_capsule.has_area() else WechatPlatform.capsule(get_viewport_rect().size)
	if capsule.has_area():
		var local := get_global_transform_with_canvas().affine_inverse() * capsule
		right = minf(right, local.position.x - 4 * px)
	var compact := _safe.size.x < 360 * px or right - left < 160 * px
	var extent := (Vector2(102, 40) if compact else Vector2(160, 28)) * px
	var box := Rect2(left, face.get_center().y - extent.y * 0.5, extent.x, extent.y)
	return box if box.end.x <= right and box.end.y <= _goal.position.y and box.position.y >= 0.0 else Rect2()


func _paint_dock_icon(center: Vector2, px: float, alpha: float, pressed := false) -> void:
	draw_set_transform(center, 0.0, Vector2.ONE * px)
	var inset := StyleBoxFlat.new()
	inset.bg_color = Color("#222b32" if pressed else "#2c363f", alpha)
	inset.set_corner_radius_all(6)
	draw_style_box(inset, Rect2(-13, -13, 26, 26))
	if pressed:
		alpha *= 0.78
	draw_polyline(PackedVector2Array([Vector2(-10, -2), Vector2(0, -10), Vector2(10, -2)]),
		Color("#ffe0ab", alpha), 2.3, true)
	for radius: float in [4.5, 2.7]:
		var door := StyleBoxFlat.new()
		door.bg_color = Color("#f5ae45" if radius == 4.5 else "#ffe7a7", alpha)
		door.corner_radius_top_left = roundi(radius)
		door.corner_radius_top_right = roundi(radius)
		draw_style_box(door, Rect2(-radius, -radius, radius * 2, radius + 4))
	var wave := PackedVector2Array()
	for i in 21:
		wave.append(Vector2(i - 10, 8 + sin(i * PI / 5.0)))
	draw_polyline(wave, Color("#bcded3", alpha), 2.0, true)
	draw_set_transform(Vector2.ZERO)


func _paint_grid(show_preview: bool = false) -> void:
	if WechatPlatform.is_wechat() and _active:
		var candidate := _board_candidate() if show_preview else Vector3i(-1, -1, -1)
		_grid_cache.draw_to(self, _grid.grow(2 * _unit),
			[_drag if show_preview else -1, candidate, attempt.held_cabin], _paint_grid_to.bind(show_preview))
		return
	_paint_grid_to(self, show_preview)


func _paint_grid_to(canvas: CanvasItem, show_preview: bool) -> void:
	canvas.draw_rect(_grid, Color("#234645"))
	_paint_inner_shade(_grid, minf(12.0 * _unit, _cell() * 0.21), Color("#0f2424", 0.51), canvas)
	var preview_cells: Dictionary[Vector2i, bool] = {}
	# P01 and later cabins dim the same edges using the legal preview's occupied cells.
	if show_preview:
		var pose := _board_candidate()
		for point in attempt.shape(_drag, pose.z):
			preview_cells[point + Vector2i(pose.x, pose.y)] = true
	var valid: Dictionary[Vector2i, bool] = {}
	for raw in attempt.level.board:
		var point := Vector2i(raw[0], raw[1])
		valid[point] = true
		var box := Rect2(_grid.position + Vector2(point) * _cell(), Vector2.ONE * _cell())
		if preview_cells.has(point):
			_paint_preview_grid_cell(box, point, preview_cells, canvas)
		else:
			canvas.draw_rect(box, GRID_INK, false, _unit)
	if not _uses_cabin_layout():
		return
	for y in int(attempt.level.height):
		for x in int(attempt.level.width):
			if valid.has(Vector2i(x, y)):
				continue
			var box := Rect2(_grid.position + Vector2(x, y) * _cell(), Vector2.ONE * _cell()).grow(-1.8 * _unit)
			_paint_fixed_cell(box, canvas)
	_draw_bay_frames(canvas, _grid.position)


func _draw_bay_frames(canvas: CanvasItem, origin: Vector2) -> void:
	for side in attempt.cabins.size():
		var bay := attempt.cabins[side]
		var frame := Rect2(origin + Vector2(bay.position) * _cell(),
			Vector2(bay.size) * _cell()).grow(-2.5 * _unit)
		if side == attempt.held_cabin:
			canvas.draw_rect(frame, Color("#b393533b"))
		_rule_outline(frame, Color("#e4bd84") if side == attempt.held_cabin else Color("#b7cebd"), canvas)


func _paint_inner_shade(box: Rect2, depth: float, shade: Color, canvas: CanvasItem = self) -> void:
	var inner := box.grow(-depth)
	var outer_points := [box.position, Vector2(box.end.x, box.position.y),
		box.end, Vector2(box.position.x, box.end.y)]
	var inner_points := [inner.position, Vector2(inner.end.x, inner.position.y),
		inner.end, Vector2(inner.position.x, inner.end.y)]
	var clear := Color(shade, 0.0)
	for side in 4:
		var next := (side + 1) % 4
		canvas.draw_polygon(PackedVector2Array([outer_points[side], outer_points[next], inner_points[next], inner_points[side]]),
			PackedColorArray([shade, shade, clear, clear]))


func _paint_preview_grid_cell(box: Rect2, point: Vector2i, preview_cells: Dictionary[Vector2i, bool], canvas: CanvasItem = self) -> void:
	var corners := [box.position, Vector2(box.end.x, box.position.y), box.end, Vector2(box.position.x, box.end.y)]
	var neighbors := [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]
	for side in 4:
		var ink := PREVIEW_GRID_INK if preview_cells.has(point + neighbors[side]) else GRID_INK
		canvas.draw_line(corners[side], corners[(side + 1) % 4], ink, _unit)


func _paint_fixed_cell(box: Rect2, canvas: CanvasItem = self) -> void:
	if _wechat_cell_stamp != null:
		canvas.draw_texture_rect(_wechat_cell_stamp.get_texture(), Rect2(box.position - Vector2.ONE,
			Vector2(_wechat_cell_stamp.size) / 2.0), false)
		return
	_draw_fixed_cell_to(canvas, box)


func _draw_fixed_cell_to(canvas: CanvasItem, box: Rect2) -> void:
	var plate := StyleBoxFlat.new()
	plate.bg_color = Color("#946942")
	plate.border_color = Color("#563d2c")
	plate.set_border_width_all(maxi(1, roundi(2 * _unit)))
	plate.set_corner_radius_all(maxi(2, roundi(minf(5.0 * _unit, box.size.x * 0.12))))
	canvas.draw_style_box(plate, box)
	var lip := box.position + box.size * Vector2(0.17, 0.14)
	canvas.draw_line(lip, Vector2(box.end.x - box.size.x * 0.17, lip.y), Color("#c99a66"), _unit, true)
	for x in [0.22, 0.78]:
		for y in [0.24, 0.76]:
			var at := box.position + box.size * Vector2(x, y)
			var radius := clampf(box.size.x * 0.056, 0.8 * _unit, 2.3 * _unit)
			canvas.draw_circle(at + Vector2(0, 0.6) * _unit, radius, Color("#5f412d"), true, -1, true)
			canvas.draw_circle(at, radius * 0.77, Color("#dcaf77"), true, -1, true)
	var groove := box.position + box.size * Vector2(0.26, 0.53)
	var groove_end := Vector2(box.end.x - box.size.x * 0.26, groove.y)
	canvas.draw_line(groove, groove_end, Color("#59402e"), 1.5 * _unit, true)
	canvas.draw_line(groove + Vector2(0, 1.0) * _unit, groove_end + Vector2(0, 1.0) * _unit,
		Color("#d0a374"), 0.8 * _unit, true)


func _paint_feedback(conflicts: Array[Vector2i]) -> void:
	var blocked_ink := Color("#e59375")
	# Rotation has its own short-lived conflict ink, never the drag rejection note.
	if not _rotation_conflicts.is_empty():
		var pose := _clockwise_pose(_constraint_piece)
		# Dark backing separates the preview from pale stitching on the original body.
		_shape_outline(_constraint_piece, pose, Color("#55362bb0"), 3.6)
		_shape_outline(_constraint_piece, pose, Color("#fff1cae6"), 1.9)
		blocked_ink = Color("#ff8c6b")
		conflicts = _rotation_conflicts
	var board_size := Vector2i(attempt.level.width, attempt.level.height)
	for cell in conflicts:
		var inside := cell.clamp(Vector2i.ZERO, board_size - Vector2i.ONE)
		var size_px := _cell()
		var rect := Rect2(_grid.position + Vector2(inside) * size_px, Vector2.ONE * size_px)
		if cell == inside:
			if not _rotation_conflicts.is_empty():
				draw_rect(rect.grow(-3 * _unit), Color("#d84c3566"))
			_rule_outline(rect.grow(-3 * _unit), blocked_ink)
		else:
			var dir := Vector2(cell - inside).sign()
			if dir.x != 0:
				var x := rect.get_center().x + dir.x * (size_px / 2.0 - 2 * _unit)
				draw_line(Vector2(x, rect.position.y + 4 * _unit), Vector2(x, rect.end.y - 4 * _unit),
					blocked_ink, 2.5 * _unit, true)
			if dir.y != 0:
				var y := rect.get_center().y + dir.y * (size_px / 2.0 - 2 * _unit)
				draw_line(Vector2(rect.position.x + 4 * _unit, y), Vector2(rect.end.x - 4 * _unit, y),
					blocked_ink, 2.5 * _unit, true)
	var alpha := 1.0 - feedback_progress
	if _feedback == Feedback.SETTLED and alpha > 0.0 and _piece_visible(_feedback_piece):
		var pose := attempt.poses[_feedback_piece]
		if _uses_cabin_layout() and pose.x >= 0:
			_shape_outline(_feedback_piece, pose, Color("#ffe2a5", alpha * 0.92))
		else:
			_rule_outline(piece_bounds(_feedback_piece).grow(-2 * _unit), Color("#ffe2a5", alpha * 0.92))
	elif _feedback == Feedback.FULL and alpha > 0.0:
		if _uses_cabin_layout():
			var frame := _grid.grow(2.5 * _unit)
			draw_rect(frame, Color("#ffdb8a", alpha * 0.75), false, 2.5 * _unit, true)
			var phase := clampf(_feedback_motion.current_animation_position / 0.48, 0.0, 1.0)
			for x in [frame.position.x, frame.end.x]:
				_draw_light(Vector2(x, lerpf(frame.position.y, frame.end.y, phase)), Vector2(13, 42) * _unit,
					Color("#ffe1a1", alpha * 0.65))
		else:
			var y := _opening.end.y + 2 * _unit
			draw_line(Vector2(_grid.position.x, y), Vector2(_grid.end.x, y),
				Color("#ffdb8a", alpha * 0.82), 2.5 * _unit, true)


func _rule_outline(box: Rect2, color: Color, canvas: CanvasItem = self) -> void:
	var corners := [box.position, Vector2(box.end.x, box.position.y), box.end, Vector2(box.position.x, box.end.y)]
	for i in corners.size():
		canvas.draw_dashed_line(corners[i], corners[(i + 1) % corners.size()], color, 1.5 * _unit, 3.5 * _unit, false, true)


func _paint_partner(rect: Rect2, index: int, highlighted: bool, preview := false,
		placement := Transform2D.IDENTITY, happy := false, pickup := false) -> void:
	var pose := attempt.poses[index]
	var cell := rect.size.x / _piece_extent(index).x
	var amount := _pickup_progress if pickup and index == _pickup_piece else 0.0
	Art.draw_partner(self, rect.position, attempt.shape(index, pose.z), cell, attempt.level.pieces[index],
		highlighted, 0.53 if preview else 1.0, int(attempt.level.id) == 1, placement, happy,
		amount, -_pickup_offset.y if amount > 0.0 else 0.0, pose.z, pose.x < 0 and not _moving)


func _paint_note(valid_placement: bool, blocked: bool) -> void:
	if _uses_cabin_layout():
		_paint_cabin_note(valid_placement, blocked)
		return
	if not showing_rules and not _hint and not attempt.is_full():
		return
	draw_texture_rect(PAPER, _note, false)
	if showing_rules:
		_paint_rule_sheet(valid_placement, blocked)
	elif _hint:
		var center := _note.get_center() - Vector2(22, 0) * _unit
		var message := "先试着把一位伙伴横着放进船舱。"
		var lines := message.split("，", true, 1)
		var text_width := (_note.size.x - 61 * _unit)
		var font_size := maxi(10, floori(13 * _unit))
		if lines.size() > 1 or FONT.get_string_size(message, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x > text_width:
			var split := lines[0].length() if lines.size() > 1 else 10
			_text(message.left(split + 1), center - Vector2(0, 8) * _unit, 13)
			_text(message.substr(split + 1), center + Vector2(0, 8) * _unit, 13)
		else:
			_text(message, center, 13)
		_text("收起", _targets[&"Collapse"].visual_bounds.get_center(), 14)
	elif attempt.is_full():
		_text("全员就位", _note.get_center(), 18)


func _paint_cabin_note(_valid_placement: bool, _blocked: bool) -> void:
	if attempt.is_full():
		if not attempt.persisted_clear:
			draw_texture_rect(PAPER, _note, false)
			_text("全员就位 · 请重试保存", _note.get_center(), 13)
		return
	var title := _notice
	var detail := _notice_detail
	if _hint:
		if _hint_note_visible():
			_paint_hint_note()
		return
	elif showing_rules:
		draw_texture_rect(PAPER, _note, false)
		var center := _note.get_center() - Vector2(29 * _unit, 0)
		_text("拖进空格，松手登船", center - Vector2(0, 7.5 * _unit), 13)
		_text("拖动已登船伙伴，继续调整空位" if _p01_rotation_hidden() else "点选伙伴，再点它正上方的转向钮", center + Vector2(0, 7.5 * _unit), 11)
		_text("收起", _targets[&"Collapse"].visual_bounds.get_center(), 13)
		return
	elif title.is_empty() and _gesture_lamp == "claim":
		title = "上次指引待领取"
	if title.is_empty():
		return
	var area := _note
	var room := maxf(_pocket.position.y - 5 * _unit - area.position.y, area.size.y)
	if not detail.is_empty():
		area.size.y = minf(room, 40 * _unit)
	draw_texture_rect(PAPER, area, false)
	if detail.is_empty() or area.size.y < 34 * _unit:
		_text(title, area.get_center(), 13)
	else:
		_text(title, area.get_center() - Vector2(0, 7.5) * _unit, 13)
		_text(detail, area.get_center() + Vector2(0, 7.5) * _unit, 11, Color("#76563d"))


func _cache_hint_layout(key: Array, layout: Dictionary) -> Dictionary:
	if _hint_layout_cache.size() >= 8:
		_hint_layout_cache.erase(_hint_layout_cache.keys().front())
	_hint_layout_cache[key] = layout
	return layout


func _hint_note_layout(message := "") -> Dictionary:
	var content := _note.grow_individual(-11 * _unit, -3 * _unit, -64 * _unit, -3 * _unit)
	if message.is_empty():
		message = _hint_message()
	# Match the actual 2x raster; 12px is preferred and 11px stays readable.
	var smallest := maxi(1, roundi(11 * _unit * 2))
	var preferred := maxi(smallest, roundi(12 * _unit * 2))
	var key := [message, content, _unit, preferred]
	if _hint_layout_cache.has(key):
		return _hint_layout_cache[key]
	var layout := {}
	for pixels in range(preferred, smallest - 1, -1):
		layout = _measure_hint_rows(message, pixels, content)
		if layout.fits:
			return _cache_hint_layout(key, layout)
	# Unexpected copy must not escape the paper or shrink to unreadable type.
	# The production catalog tests require complete text, so this is only a guard.
	var shortened := ""
	for line: Dictionary in layout.lines.slice(0, 2):
		shortened += line.text
	while not shortened.is_empty():
		shortened = shortened.left(-1)
		layout = _measure_hint_rows(shortened + "…", smallest, content)
		if layout.fits:
			return _cache_hint_layout(key, layout)
	return _cache_hint_layout(key, {"pixels": smallest, "lines": [], "content": content, "fits": true})


func _measure_hint_rows(message: String, pixels: int, content: Rect2) -> Dictionary:
	var rows: Array[String] = [""]
	for letter in message:
		var next := rows[-1] + letter
		if not rows[-1].is_empty() and FONT.get_string_size(next, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x / 2 > content.size.x:
			rows.append("")
		rows[-1] += letter
	# Do not leave terminal punctuation alone on the second row.
	if rows.size() == 2 and rows[-1] in ["。", "！", "？", "；"]:
		rows[1] = rows[0].right(2) + rows[1]
		rows[0] = rows[0].left(-2)
	var inks: Array[Rect2] = []
	var height := maxf(0, rows.size() - 1) * 2 * _unit
	var widest := 0.0
	for row in rows:
		var ink := CanvasText.ink_bounds(FONT, row, pixels)
		ink = Rect2(ink.position / 2, ink.size / 2)
		inks.append(ink)
		height += ink.size.y
		widest = maxf(widest, ink.size.x)
	var y := content.get_center().y - height / 2
	var lines: Array[Dictionary] = []
	for i in rows.size():
		var ink := inks[i]
		var baseline := Vector2(content.get_center().x - ink.get_center().x, y - ink.position.y)
		lines.append({"text": rows[i], "baseline": baseline,
			"bounds": Rect2(baseline + ink.position, ink.size)})
		y += ink.size.y + 2 * _unit
	return {"pixels": pixels, "lines": lines, "content": content,
		"fits": rows.size() <= 2 and height <= content.size.y and widest <= content.size.x}


func _paint_hint_note() -> void:
	draw_texture_rect(PAPER, _note, false)
	var close := _targets[&"Collapse"].visual_bounds
	var face := Rect2(close.position.x + 4 * _unit, _note.position.y + 4 * _unit,
		close.size.x - 9 * _unit, _note.size.y - 8 * _unit)
	_paint_note_inset(face, Color("#eed4a8"), Color("#a7865b"))
	_text("收起", face.get_center(), 12)
	var layout := _hint_note_layout()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(0.5, 0.5))
	for line: Dictionary in layout.lines:
		draw_string(FONT, line.baseline * 2, line.text, HORIZONTAL_ALIGNMENT_LEFT, -1, layout.pixels, INK)
	draw_set_transform(Vector2.ZERO)


func _paint_rule_sheet(valid_placement: bool, blocked: bool) -> void:
	var y := _note.get_center().y
	var icon := Vector2(_note.position.x + 29 * _unit, y)
	var brass := Color("#e6c283")
	_paint_note_inset(Rect2(icon - Vector2(18, 17) * _unit, Vector2(36, 34) * _unit),
		Color("#355258"), Color("#a68150"))
	draw_rect(Rect2(icon - Vector2(10, 9) * _unit, Vector2(20, 18) * _unit), brass, false, _unit)
	if valid_placement:
		draw_polyline(PackedVector2Array([icon + Vector2(-6, 0) * _unit,
			icon + Vector2(-2, 4) * _unit, icon + Vector2(7, -5) * _unit]), brass, 1.6 * _unit, true)
	else:
		draw_rect(Rect2(icon - Vector2(8, 3) * _unit, Vector2(11, 5) * _unit), brass, false, _unit)
		draw_polyline(PackedVector2Array([icon + Vector2(5, -5) * _unit,
			icon + Vector2(8, -2) * _unit, icon + Vector2(5, 1) * _unit]), brass, _unit, true)
	var text_x := _note.position.x + 59 * _unit
	_text("玩法说明", Vector2(text_x, y - 16 * _unit), 11, Color("#76563d"), FONT, true)
	var instruction := "此处放不下" if blocked else ("对齐空格，松手就好" if valid_placement else "拖进空格，松手登船")
	_text(instruction,
		Vector2(text_x, y), 14, INK, FONT, true)
	var explanation := "移到空格再松手" if blocked else ("放好后，登船人数增加" if valid_placement else "填满船舱即可出发")
	_text(explanation,
		Vector2(text_x, y + 16 * _unit), 11, Color("#76563d"), FONT, true)
	var close := _targets[&"Collapse"].visual_bounds
	var pressed := _targets[&"Collapse"].is_pressed()
	_paint_note_inset(close, Color("#dabb8d") if pressed else Color("#eed4a8"), Color("#a7865b"))
	var center := close.get_center()
	draw_polyline(PackedVector2Array([center + Vector2(-4, -6) * _unit,
		center + Vector2(0, -10) * _unit, center + Vector2(4, -6) * _unit]), INK, _unit, true)
	_text("收起", center + Vector2(0, 8) * _unit, 14)


func _paint_note_inset(box: Rect2, fill: Color, edge: Color) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = edge
	style.set_border_width_all(maxi(1, roundi(_unit)))
	style.set_corner_radius_all(roundi(6 * _unit))
	draw_style_box(style, box)


func _paint_capsule(box: Rect2, fill: Color, edge: Color, canvas: CanvasItem = self) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = edge
	style.set_border_width_all(maxi(1, roundi(_unit)))
	style.set_corner_radius_all(roundi(box.size.y * 0.5))
	canvas.draw_style_box(style, box)


func _paint_tools() -> void:
	if attempt.is_full():
		var exit := _targets[&"Return"]
		if _taking_off:
			var capsule := exit.visual_bounds.grow_individual(-7 * _unit, -9 * _unit, -7 * _unit, -9 * _unit)
			var fill := Color("#192e2cd9") if exit.is_pressed() else Color("#233936bc")
			_paint_capsule(capsule, fill, Color("#b89b737f"))
			_text(exit.accessibility_name, capsule.get_center(), 14, CREAM)
			return
		if not attempt.persisted_clear:
			for key in [&"RetrySave", &"Return"]:
				var button := _targets[key]
				draw_texture_rect_region(LEATHER, button.visual_bounds, LEATHER_PRIMARY)
				_text(button.accessibility_name, button.visual_bounds.get_center(), 15, CREAM)
			return
		var tint := Color("#d5b99e") if exit.is_pressed() else Color.WHITE
		draw_texture_rect_region(LEATHER, _tools, LEATHER_PRIMARY, tint)
		_text(exit.accessibility_name, _tools.get_center(), 17, CREAM)
		return
	draw_texture_rect_region(LEATHER, _edit_tools, LEATHER_BASE, Color("#d2c9bd"))
	for key in TOOL_KEYS:
		var button := _targets[key]
		var box := button.visual_bounds
		var pressed := button.is_pressed() and not button.disabled
		var center := box.get_center() + Vector2(0, 1.5 * _unit if pressed else 0.0)
		var icon := center - Vector2(0, 9) * _unit
		if button.disabled or pressed:
			var recess := box.grow_individual(-3 * _unit, -4 * _unit, -3 * _unit, -5 * _unit)
			var shade := Color("#33251e44") if button.disabled else Color("#381e1b71")
			var edge := Color("#4b34235a") if button.disabled else Color("#ecb77888")
			_paint_note_inset(recess, shade, edge)
		if key != &"Undo":
			draw_line(box.position + Vector2(0, 10) * _unit,
				Vector2(box.position.x, box.end.y - 10 * _unit), Color("#dfb68d84"), _unit, true)
		var ink := Color("#edcba7") if button.disabled else CREAM
		if key == &"Hint":
			if _gesture_lamp.is_empty():
				draw_texture_rect_region(LEATHER, Rect2(icon - Vector2(7, 10) * _unit,
					Vector2(14, 20) * _unit), LEATHER_LANTERN, Color("#bc9675a6") if button.disabled else Color.WHITE)
			elif pressed:
				_gesture_lamp_canvas.queue_redraw()
		else:
			_paint_tool_icon(icon, false, button.disabled)
		_text("提示" if key == &"Hint" else button.accessibility_name, center + Vector2(0, 12) * _unit, 15, ink)


func _refusal_disk(bounds: Rect2) -> Rect2:
	# Match the knob's 2px gap. At the top row avoid the real cabin keys
	# without moving them or registering another control.
	var center := Vector2(bounds.get_center().x, bounds.position.y - 17.0 * _unit)
	var radius := 15.0 * _unit
	var span := bounds.grow(6.0 * _unit)
	var left := span.position.x
	var best := INF
	var bottom := -INF
	for key in [TURN_KEYS[0], LOCK_KEYS[0], LOCK_KEYS[1], TURN_KEYS[1]]:
		var button := _targets[key]
		if not button.visible:
			continue
		var rect := button.get_rect()
		if rect.end.y <= center.y - radius - PICKUP_LIFT * _unit:
			continue
		bottom = maxf(bottom, rect.end.y)
		var clearance := rect.grow(22.0 * _unit)
		var right := minf(clearance.position.x, span.end.x)
		if left <= right:
			var candidate := clampf(center.x, left, right)
			if absf(candidate - center.x) < absf(best - center.x):
				best = candidate
		left = maxf(left, clearance.end.x)
	if left <= span.end.x and absf(maxf(center.x, left) - center.x) < absf(best - center.x):
		best = maxf(center.x, left)
	if is_finite(best):
		center.x = best
		center.y += _pickup_offset.y
	else:
		# A full clutch row leaves no horizontal gap. Stay on a corner
		# instead of covering the face in a one-cell-wide arm.
		radius = 9.0 * _unit
		center.x = bounds.end.x if center.x < _grid.get_center().x else bounds.position.x
		center.y = bottom + radius + 2.0 * _unit
	return Rect2(center - Vector2.ONE * radius, Vector2.ONE * radius * 2.0)


func _paint_constraint() -> void:
	if _constraint_piece < 0 or not _rotation_conflicts.is_empty() or not _piece_visible(_constraint_piece):
		return
	var bounds := piece_bounds(_constraint_piece)
	var alpha := 1.0 - smoothstep(0.58, 1.0, _constraint_progress)
	var shift := _constraint_shift()
	if attempt.level.pieces[_constraint_piece].get("locked", false):
		var cells := attempt.shape(_constraint_piece, attempt.poses[_constraint_piece].z)
		for corners in Art._contact_geometry(cells).corners:
			var edge := Art._positioned(Art._rounded(corners, 0.045), bounds.position + Vector2(shift, 0), _cell())
			edge.append(edge[0])
			draw_polyline(edge, Color("#ffe5a2", 0.86 * alpha), 1.6 * _unit, true)
		return
	var disk := _refusal_disk(bounds)
	var radius := disk.size.x * 0.5
	var at := disk.get_center() + Vector2(shift, 0)
	Art.draw_no_rotate(self, at, radius, alpha)
	for side in [0.0, PI]:
		draw_arc(at, radius + 4.0 * _unit, side - 0.28, side + 0.28, 10,
			Color("#d99c4d", alpha), 1.8 * _unit, true)


func _paint_rotate_control() -> void:
	var button := _targets[&"Rotate"]
	if not button.visible:
		return
	var at := button.visual_bounds.get_center()
	if not _rotation_conflicts.is_empty():
		at.x += _constraint_shift()
	var link := _rotate_anchor - at
	var radius := 15.0 * _unit
	draw_line(at + link.normalized() * radius, _rotate_anchor,
		Color("#d6ac75"), 1.5 * _unit, true)
	_draw_disk(at + Vector2(0, 2) * _unit, radius, Color("#512d1980"), true, -1, true)
	var rim := Color("#d2a36b") if button.is_pressed() else Color("#b58d59")
	var face := Color("#263d37") if button.is_pressed() else Color("#354d46")
	if not _rotate_enabled:
		rim = Color("#b7afa1")
		face = Color("#565552") if button.is_pressed() else Color("#706e69")
	_draw_disk(at, radius, rim, true, -1, true)
	_draw_disk(at, 13.5 * _unit, face, true, -1, true)
	_paint_tool_icon(at, true, not _rotate_enabled)


func _paint_tool_icon(at: Vector2, rotate: bool, disabled: bool) -> void:
	var paths := [
		[Vector2(-4, -2), Vector2(-2, -5), Vector2(1, -6), Vector2(4, -5), Vector2(6, -2), Vector2(6, 1)],
		[Vector2(3, -0.5), Vector2(6, 2), Vector2(8.5, -1)],
		[Vector2(-7, 1), Vector2(-2, 1), Vector2(-2, 6), Vector2(-7, 6), Vector2(-7, 1)],
	] if rotate else [
		[Vector2(-7, -2), Vector2(2, -2), Vector2(5, -0.8), Vector2(6, 1.6), Vector2(5, 4), Vector2(2, 5), Vector2(-0.5, 5)],
		[Vector2(-3.5, -5.5), Vector2(-7, -2), Vector2(-3.5, 1.5)],
	]
	var copper := Color("#c49a70") if disabled else Color("#f4d398")
	if rotate and disabled:
		copper = Color("#eee7d9")
	for path in paths:
		var points := PackedVector2Array()
		var shadow := PackedVector2Array()
		for point in path:
			points.append(at + point * _unit)
			shadow.append(at + (point + Vector2(0, 1.0)) * _unit)
		draw_polyline(shadow, Color("#543122b3"), 2.8 * _unit, true)
		draw_polyline(points, copper, 1.8 * _unit, true)


func _text(label: String, at: Vector2, font_size: int, color: Color = INK, font: Font = null,
		align_left := false, canvas: CanvasItem = self) -> void:
	if font == null:
		font = FONT
	var pixels := maxi(2, roundi(font_size * _unit * 2))
	var x := 0.0 if align_left else -font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x / 2.0
	var baseline := (font.get_ascent(pixels) - font.get_descent(pixels)) / 2.0
	canvas.draw_set_transform(at, 0.0, Vector2(0.5, 0.5))
	canvas.draw_string(font, Vector2(x, baseline), label, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, color)
	canvas.draw_set_transform(Vector2.ZERO)


func _exit_tree() -> void:
	_clear_constraint()
	_stop_pickup_tween()
	if WechatPlatform.is_wechat():
		Art.release_wechat_textures()


func wechat_has_motion() -> bool:
	return _blocked_left > 0.0 or _dock_clock_running() or _cabin_intro_clock_running() or _rule_tip_clock_running() or _arrival_motion.is_playing() or _taking_off or _drag >= 0 or _page_track or _turn_press >= 0 or _feedback_motion.is_playing() \
		or (_pickup_tween != null and _pickup_tween.is_running()) \
		or _constraint_tween != null \
		or (_page_animation != null and _page_animation.is_running()) or (_gesture_paint.visible and _gesture_paint.is_processing()) \
		or not _gesture_page_pause.is_stopped() or not _channel_poll.is_stopped() or _replay_breathing()


func wechat_begin_fabric(value: RefCounted, keep_current := false) -> int:
	return Art.begin_wechat_fabric_warm(value, keep_current)


func wechat_step_fabric() -> bool:
	return Art.step_wechat_fabric_warm()


func wechat_pending_fabric() -> int:
	return Art._partner_queue.size() - Art._partner_cursor


func wechat_commit_fabric() -> int:
	return Art.commit_wechat_fabric(int(attempt.level.id), next_level())


func wechat_park_fabric() -> int:
	Art.commit_wechat_fabric(int(attempt.level.id), 0)
	return Art.park_wechat_fabric()


var _wechat_cell_stamp: SubViewport
var _wechat_cell_canvas: Node2D
var _wechat_cell_bounds := Vector2.ZERO
var _wechat_cell_unit := 0.0
var _wechat_disk: GradientTexture2D


func _wechat_resize_cell_stamp() -> void:
	if not _uses_cabin_layout() or attempt.level.board.size() == int(attempt.level.width) * int(attempt.level.height):
		return
	var extent := Vector2.ONE * (_cell() - 3.6 * _unit)
	if extent == _wechat_cell_bounds and _unit == _wechat_cell_unit:
		return
	_wechat_cell_bounds = extent
	_wechat_cell_unit = _unit
	if _wechat_cell_stamp == null:
		_wechat_cell_stamp = SubViewport.new()
		_wechat_cell_stamp.disable_3d = true
		_wechat_cell_stamp.transparent_bg = true
		add_child(_wechat_cell_stamp)
		_wechat_cell_canvas = Node2D.new()
		_wechat_cell_canvas.scale = Vector2.ONE * 2.0
		_wechat_cell_stamp.add_child(_wechat_cell_canvas)
		_wechat_cell_canvas.draw.connect(func():
			_draw_fixed_cell_to(_wechat_cell_canvas, Rect2(Vector2.ONE, _wechat_cell_bounds)))
	_wechat_cell_stamp.size = Vector2i((extent * 2.0).ceil()) + Vector2i(4, 4)
	_wechat_cell_canvas.queue_redraw()
	_wechat_cell_stamp.render_target_update_mode = SubViewport.UPDATE_ONCE


func _draw_disk(at: Vector2, radius: float, ink: Color, filled := true, width := -1.0, antialiased := true, canvas: CanvasItem = self) -> void:
	if not filled or not WechatPlatform.is_wechat():
		canvas.draw_circle(at, radius, ink, filled, width, antialiased)
		return
	if _wechat_disk == null:
		var edge := Gradient.new()
		edge.offsets = PackedFloat32Array([0.0, 0.95, 1.0])
		edge.colors = PackedColorArray([Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)])
		_wechat_disk = GradientTexture2D.new()
		_wechat_disk.width = 128
		_wechat_disk.height = 128
		_wechat_disk.gradient = edge
		_wechat_disk.fill = GradientTexture2D.FILL_RADIAL
		_wechat_disk.fill_from = Vector2(0.5, 0.5)
		_wechat_disk.fill_to = Vector2(1.0, 0.5)
	var extent := Vector2.ONE * radius / 0.975
	canvas.draw_texture_rect(_wechat_disk, Rect2(at - extent, extent * 2.0), false, ink)
