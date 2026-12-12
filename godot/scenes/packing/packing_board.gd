extends Control

signal back_requested
signal continue_requested
signal menu_requested
signal progress_changed
signal ui_click_requested

const TouchTarget := preload("res://shared/touch_target.gd")
const HintTarget := preload("res://scenes/packing/packing_hint_target.gd")
const HintChannel := preload("res://scenes/packing/packing_hint_channel.gd")
const GesturePaint := preload("res://scenes/packing/packing_gesture_paint.gd")
const DrawCache := preload("res://scenes/packing/packing_draw_cache.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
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
const REPLAY_BREATH_MS := 6300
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
var _blocked_after_release: Array[Vector2i] = []
var _turn_press := -1
var _turn_preview: Dictionary = {}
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
var _bay_clips: Array[Control] = []
var _bay_canvases: Array[Node2D] = []
var takeoff_time := 0.0:
	set(value):
		takeoff_time = value
		_sync_takeoff_doors()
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
		queue_redraw()
		for canvas in _bay_canvases:
			canvas.queue_redraw()

@onready var _feedback_motion: AnimationPlayer = $FeedbackMotion
@onready var _ambient_motion: AnimationPlayer = $AmbientMotion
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
	_add_key(&"Rotate", "旋转", _rotate)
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
	_gesture_paint.finished.connect(_sync_ambient)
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
	_ui_click()
	if _taking_off:
		_hold_takeoff_for_handoff()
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
	_grid_cache.invalidate()
	for cache in _turn_caches:
		cache.invalidate()
	_stop_gesture()
	cancel_takeoff()
	_replay_notice.stop()
	_cancel_drag()
	_cancel_turn()
	_cancel_page_motion()
	_clear_feedback()
	_clear_notice()
	_channel_poll.reset()
	attempt = state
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


func show_replay_notice() -> void:
	_replay_notice.start(2.5)
	queue_redraw()


func fit(safe: Rect2, unit: float) -> void:
	_stop_gesture()
	_cancel_drag()
	_cancel_turn()
	_cancel_page_motion()
	_clear_feedback()
	_safe = safe
	_unit = unit
	_hint_layout_cache.clear()
	var panel_w := minf(safe.size.x - 28 * unit, 366 * unit)
	var left := safe.get_center().x - panel_w / 2.0
	var compact := size.y / maxf(size.x, 1.0) < 2.05 if _uses_cabin_layout() else safe.size.y < 700 * unit
	var top := safe.position.y + 11 * unit
	if _uses_cabin_layout() and not compact:
		top = safe.position.y + 24 * unit
	NavKeys.place(_targets[&"Back"], _targets[&"Menu"], safe.position.x, top + 22.0 * unit, unit, _native_capsule)
	var goal_height := (44 if compact else 58) if _uses_cabin_layout() else (45 if compact else 56)
	_goal = Rect2(left, top + (49 if _uses_cabin_layout() and compact else 50) * unit, panel_w, goal_height * unit)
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
	_sync_takeoff_doors()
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
		# The approved phone row keeps its centre in the whole paper. Rotation
		# sits above the selected body; the instruction keeps the lower band.
		# Compact paper reserves the top-centred knob without moving its body off
		# the paper midpoint or shrinking the partner/grid to avoid the plaque.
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


func _pocket_instruction() -> String:
	if attempt == null or attempt.is_full():
		return ""
	return "- 拖伙伴登船，横滑翻页 -" if _touch_paging and _page_count() > 1 else "- 拖伙伴登船 -"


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
		_sfx.stop()
	mouse_filter = Control.MOUSE_FILTER_STOP if enabled else Control.MOUSE_FILTER_IGNORE
	_update_tools()


func set_reduced_motion(enabled: bool) -> void:
	if _reduced != enabled:
		_reduced = enabled
		_stop_gesture()
		_clear_feedback()
		_cancel_page_motion()
		if _taking_off and not _completion_handoff:
			_play_takeoff()
		_sync_ambient()
		_update_tools()


func show_rules() -> void:
	_stop_gesture()
	showing_rules = true
	_hint = false
	_hint_level = 0
	_hint_layout_cache.clear()
	_replay_breath_started = -1
	_update_tools()


func restart() -> void:
	_stop_gesture()
	cancel_takeoff()
	_cancel_drag()
	_clear_feedback()
	_clear_notice()
	_cancel_turn()
	_cancel_page_motion()
	attempt.restart()
	_page = 0
	selected = -1
	showing_rules = false
	_hint = false
	_hint_level = 0
	progress_changed.emit()
	_update_tools()


func _start_takeoff(first_clear: bool) -> void:
	if not _active or _taking_off or attempt == null or not attempt.is_full() or not attempt.persisted_clear:
		return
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


func _sync_takeoff_doors() -> void:
	if not is_instance_valid(_takeoff_art):
		return
	var sliding := _taking_off and not _reduced and takeoff_time > TakeoffArt.CLOSE_AT and takeoff_time < TakeoffArt.SEAL_AT
	_takeoff_art.visible = sliding
	if sliding:
		_takeoff_art.show_sliding_doors(_grid.grow(0.25), takeoff_time, _unit)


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
	var height := maxf(_unit, _slot_area.end.y - _slot_area.position.y)
	var pocket_cell := minf(36.0 * _unit, minf((_pocket_slot_width() - 8.0 * _unit) / extent.x, height / extent.y))
	if _touch_paging:
		var silhouette_height := (48.0 if size.y / size.x < 2.05 else 56.0) * _unit
		pocket_cell = minf(pocket_cell, silhouette_height / maxf(extent.x, extent.y))
	return pocket_cell


func _pocket_row_y() -> float:
	return Art.pocket_paper_bounds(_pocket).get_center().y if _touch_paging else _slot_area.get_center().y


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


func _rotatable(index: int) -> bool:
	return (index >= 0 and not attempt.level.pieces[index].get("heavy", false)
		and not attempt.level.pieces[index].get("locked", false))


func _place_rotate_control() -> void:
	var button := _targets[&"Rotate"]
	var layout := _rotate_layout(selected)
	button.visible = not layout.is_empty()
	button.disabled = layout.is_empty()
	if button.visible:
		_rotate_anchor = layout.anchor
		button.place(layout.hit)
		button.visual_bounds = layout.face
	# Never move a control between its press and release, including cabin preview.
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
	# First move only a colliding key, retaining its full label and width.
	var moved_all := true
	for key in keys:
		var control := _targets[key]
		if not control.get_rect().intersects(hit):
			continue
		var original := control.visual_bounds
		var placed := false
		for x in [_safe.position.x, hit.end.x + gap, hit.position.x - gap - control.size.x, _safe.end.x - control.size.x]:
			var candidate := Rect2(Vector2(x, control.position.y), control.size)
			if not _safe.encloses(candidate) or candidate.intersects(hit.grow(gap)):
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
	var left_slots := maxi(0, floori((hit.position.x - gap - _safe.position.x + gap) / (side + gap)))
	var right_slots := maxi(0, floori((_safe.end.x - hit.end.x - gap + gap) / (side + gap)))
	var left_count := clampi(keys.size() / 2, maxi(0, keys.size() - right_slots), mini(keys.size(), left_slots))
	for i in keys.size():
		var x := _safe.position.x + i * (side + gap) if i < left_count else _safe.end.x - (keys.size() - i) * side - (keys.size() - i - 1) * gap
		var original: Rect2 = _cabin_control_bounds[keys[i]]
		_targets[keys[i]].place(Rect2(x, original.get_center().y - side * 0.5, side, side), _minimum_hit)


func _rotate_layout(index: int, view_page := -1) -> Dictionary:
	if (attempt == null or not _active or attempt.is_full() or _drag >= 0 or _page_track
			or _turn_press >= 0 or not is_zero_approx(_page_shift) or not _rotatable(index)
			or not _piece_visible(index, view_page) or _feedback == Feedback.TURN):
		return {}
	var body := piece_bounds(index)
	# One anchor in both locations: the horizontal centre of the occupied bounds.
	# The full hit area stays above the body; board cells may sit under this local
	# control, but moving it onto a side rail breaks its ownership and reach.
	var half := maxf(22.0 * _unit, maxf(_minimum_hit.x, _minimum_hit.y) * 0.5)
	var anchor := Vector2(body.get_center().x, body.position.y)
	var center := anchor - Vector2(0, half + 2.0 * _unit)
	var hit := Rect2(center - Vector2.ONE * half, Vector2.ONE * half * 2.0)
	# Keep the painted disk close to the body, inside the lower part of the
	# larger touch target. Its centre is still an actual clickable point.
	var face := Rect2(Vector2(anchor.x - 15.0 * _unit, hit.end.y - 30.0 * _unit), Vector2.ONE * 30.0 * _unit)
	return {"hit": hit, "face": face, "anchor": anchor}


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
	var previous := attempt.poses.duplicate()
	var held := attempt.held_cabin
	if attempt.undo():
		_stop_gesture()
		_hint = false
		_hint_level = 0
		_clear_notice()
		if held != attempt.held_cabin:
			_begin_feedback(Feedback.LOCK, -1)
			_locked_side = attempt.held_cabin if attempt.held_cabin >= 0 else held
			_notice = "已撤销 · 恢复" + _lock_label()
		else:
			for index in previous.size():
				if previous[index] != attempt.poses[index]:
					_begin_feedback(Feedback.SETTLED, index)
					break
		progress_changed.emit()
	_update_tools()


func _rotate() -> void:
	if not _targets[&"Rotate"].visible or _targets[&"Rotate"].disabled:
		return
	_clear_notice()
	var pose := attempt.poses[selected]
	var previous := attempt.poses.duplicate()
	pose.z = (pose.z + 1) % 4
	if pose.x >= 0 and not attempt.can_move(selected, pose):
		_ui_click()
		_reject(selected, piece_bounds(selected), attempt.blocked_cells(selected, pose))
		_update_tools()
	else:
		_commit(selected, pose, previous if _uses_cabin_layout() else [])


func _gesture_state() -> String:
	return _gesture_lamp


func _gesture_bubble_rect() -> Rect2:
	var lamp := _targets[&"Hint"].visual_bounds.get_center() - Vector2(0, 9) * _unit
	return GesturePaint.bubble_rect(_gesture_lamp, lamp, _unit, _safe.end.x - 5 * _unit)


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
				_gesture_lamp = "empty"
		"exhausted": _gesture_lamp = "empty"
		"share", "video":
			if not _hint_channel.available(_gesture_lamp):
				_gesture_lamp = "unavailable"
	if _gesture_lamp == "replay" and (previous_lamp != "replay" or _replay_breath_started < 0):
		_replay_breath_started = Time.get_ticks_msec()
	_channel_poll.sync(str(state.get("request_id", "")), _gesture_lamp == "waiting" and _active and _gesture_focused and not _gesture_paused)
	var names := {"free": "还可免费查看一步", "replay": "免费再看一遍当前动作", "share": "可自愿分享解锁一步",
		"video": "看完一段短片可得一次指引", "empty": "本关新指引已用完", "claim": "已有一次指引，点提示查看", "waiting": "正在等待返回",
		"unavailable": "暂时无法查看新指引"}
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
		and (watching or _replay_breathing()))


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
	GesturePaint.draw_toolbar_mark(_gesture_lamp_canvas, _gesture_lamp, lamp, _gesture_bubble_rect(), _unit, _gesture_free)


func _process(_delta: float) -> void:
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
	return GesturePaint.can_present(_gesture_spec(action, _gesture_target_page(action)))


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
			spec.kind = "rotate"
			var layout := _rotate_layout(index, view_page)
			if not layout.is_empty():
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
					_gesture_feedback("只剩最后一步，自己放进去试试" if result.get("remaining", 0) == 1 else "最后几步，自己试试。")
				"exhausted": _gesture_feedback("本关额度用完")
				"ownership": _gesture_feedback("暂时无法保存指引。请稍后再试。")
				"unavailable": _gesture_feedback("这次指引暂时无法领取。")
				"layout": _gesture_feedback("稍后再点「提示」看这步。")
				_: _gesture_feedback("暂未保存。稍后再点「提示」看一步。")
	_update_tools()


func _request_gesture_hint() -> void:
	var pending: Dictionary = attempt.gesture.pending
	if pending.get("phase") == "waiting":
		if not _hint_channel.enabled():
			_gesture_feedback("本关额度用完")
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
		_handle_gesture(receipt)
		return
	if receipt.get("phase") == "earned":
		_handle_gesture(receipt)
	else:
		_gesture_feedback("短片未看完。" if channel == "video" and outcome == "cancel" else "这次指引暂时无法领取。")
		_update_tools()


func _show_hint() -> void:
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
		progress_changed.emit()
		if full:
			_start_takeoff(first_clear)
		_update_tools()
		return true
	_update_tools()
	return false


func _cancel_drag(restore_selection := true) -> void:
	if _moving:
		WechatPlatform.report("packing_interaction", {"phase": "end", "name": "drag"})
	if restore_selection and _drag >= 0 and selected == _drag:
		selected = _press_selected
	_drag = -1
	_moving = false
	_drag_preview_dirty = false
	_drag_preview_rect = Rect2()
	_drag_blocked.clear()
	_drag_edges.clear()
	queue_redraw()


func _clear_feedback() -> void:
	_feedback_motion.stop()
	_feedback = Feedback.NONE
	_feedback_piece = -1
	_blocked_after_release.clear()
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


func _clear_notice() -> void:
	_notice = ""
	_notice_detail = ""
	_notice_edges.clear()


func _cancel_turn() -> void:
	_turn_press = -1
	_turn_preview.clear()
	queue_redraw()


func _lock_label() -> String:
	if attempt.held_cabin < 0:
		return "两舱反向联动"
	return "左舱锁定" if attempt.held_cabin == 0 else "右舱锁定"


func _toggle_lock(side: int) -> void:
	if not _active or _drag >= 0 or _turn_press >= 0 or not attempt.hold_cabin(side):
		return
	_ui_click()
	_stop_gesture()
	_hint = false
	_hint_level = 0
	_clear_notice()
	_notice = _lock_label()
	_notice_detail = "可动伙伴仍可进出" if attempt.held_cabin >= 0 else ""
	_begin_feedback(Feedback.LOCK, -1)
	_locked_side = side
	progress_changed.emit()
	_update_tools()


func _turn(side: int) -> void:
	if not _active or _drag >= 0 or attempt.is_full() or side == attempt.held_cabin:
		return
	_ui_click()
	_clear_notice()
	var status := attempt.cabin_turn_status(side)
	var before := attempt.poses.duplicate()
	if status.allowed and attempt.turn_cabin(side):
		_stop_gesture()
		_hint = false
		_hint_level = 0
		_begin_feedback(Feedback.TURN, -1)
		if not _reduced:
			_motion_groups = status.groups
			_motion_before = before
		progress_changed.emit()
	elif side != attempt.held_cabin:
		_set_turn_block(status, side)
	_update_tools()


func _set_turn_block(status: Dictionary, side: int) -> void:
	var bay_name := "船舱" if attempt.cabins.size() == 1 else ("左舱" if side == 0 else "右舱")
	_notice = bay_name + "暂时无法旋转"
	var bays: Array[int] = []
	for group in status.groups:
		bays.append(int(group.index))
	for index in status.blocked:
		for edge in _crossing_edges(int(index), attempt.poses[index], bays):
			if edge not in _notice_edges:
				_notice_edges.append(edge)
	_notice_detail = "伙伴跨过了标记的转区边界" if not _notice_edges.is_empty() else "转动后的格位受阻"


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
		_stop_gesture()
	if not _active or not event is InputEventScreenTouch:
		return
	if event.pressed:
		_touches[event.index] = true
		if _touches.size() > 1:
			_cancel_drag()
			_cancel_turn()
			_cancel_page_motion()
			_update_tools()
	else:
		_touches.erase(event.index)


func _gui_input(event: InputEvent) -> void:
	if not _active or attempt.is_full():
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
	_clear_feedback()
	_clear_notice()
	_cancel_page_motion()
	for side in attempt.cabins.size():
		var button := _targets[TURN_KEYS[side]]
		if not button.disabled and button.get_rect().has_point(point):
			_turn_press = side
			_turn_preview = attempt.cabin_turn_status(side)
			if not _turn_preview.allowed:
				_set_turn_block(_turn_preview, side)
			_update_tools()
			return
	_press = point
	var index := _pick_partner(point, touch)
	if index >= 0:
		var bounds := piece_bounds(index)
		_press_selected = selected
		selected = index
		_drag = index
		_touch_drag = touch
		_grip = (point - bounds.position) / bounds.size
		_update_tools()
		return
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
			return index if movable else -1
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
		WechatPlatform.report("packing_interaction", {"phase": "start", "name": "drag", "level": int(attempt.level.id)})
	_drag_preview_dirty = true
	queue_redraw()


func _pointer_up(point: Vector2) -> void:
	if _turn_press >= 0:
		var side := _turn_press
		var inside := _turn_accepts(side, point)
		_cancel_turn()
		if inside:
			_turn(side)
		else:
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
			var crossings := _drag_edges.duplicate()
			if _commit(_drag, pose) and not crossings.is_empty() and not attempt.is_full():
				_notice_edges.assign(crossings)
				_notice = "已放置"
				_notice_detail = "跨过转区边界，暂时无法转舱"
		else:
			_reject(_drag, _drag_bounds(), blocked)
	elif (_slot_area if _uses_cabin_layout() else _pocket).has_point(_cursor):
		if _commit(_drag, Vector3i(-1, -1, attempt.poses[_drag].z)) and not _piece_visible(_drag):
			var slot := _pocket_slots.find(_drag)
			_notice = "已回候船口袋 · 第 %d 页" % (floori(float(slot) / POCKET_PAGE_SIZE) + 1)
	else:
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
				_paint_partner(_drag_bounds(), _drag, false, true)
			else:
				_rule_outline(preview.grow(-2 * _unit), Color("#ffe4a5"))
		else:
			_paint_partner(_drag_bounds(), _drag, true, not conflicts.is_empty())
	if _uses_cabin_layout():
		_paint_turn_preview()
		_paint_edges(_drag_edges if not _drag_edges.is_empty() else _notice_edges)
	_paint_feedback(conflicts)
	_paint_note(preview.has_area(), not conflicts.is_empty())
	if not _taking_off:
		_paint_tools()
	_paint_rotate_control()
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
		_takeoff_art.paint_doors(self, _grid.grow(0.25), elapsed, _unit)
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
			attempt.level.pieces[index], index == selected, 1.0 if sliding else 0.72)
		if not sliding and direction > 0:
			break
		previous_peek = not sliding and direction < 0


func _paint_live_partner(index: int, placement := Transform2D.IDENTITY) -> void:
	var bounds := piece_bounds(index)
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
		var turn_space := placement * Transform2D(PI * 0.5 * feedback_progress, center)
		draw_set_transform_matrix(turn_space)
		Art.draw_partner(self, -extent * 0.5, attempt.shape(index, prior.z),
			extent.x / _piece_extent_for(index, prior.z).x, attempt.level.pieces[index], highlighted, 1.0,
			int(attempt.level.id) == 1, turn_space)
		draw_set_transform_matrix(placement)
		return
	if _uses_cabin_layout() and attempt.poses[index].x < 0:
		bounds.position.x += _page_shift
	var happy := _taking_off and (not _reduced or not _grand_takeoff)
	var partner_transform := placement
	if happy and not _reduced:
		var jump := TakeoffArt.cheer_pose(takeoff_time - _boarding_order.find(index) * 0.03)
		var pivot := bounds.get_center()
		var origin := Vector2(0, (1.0 - jump.x) * pivot.y + jump.y * _unit)
		partner_transform = placement * Transform2D(Vector2.RIGHT, Vector2(0, jump.x), origin)
		draw_set_transform_matrix(partner_transform)
	_paint_partner(bounds, index, highlighted, false, partner_transform, happy)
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
				piece, index == selected, 1.0 - reveal, false, placement)
			canvas.draw_set_transform(Vector2.ZERO)
			if reveal > 0.0:
				Art.draw_partner(canvas, placed, attempt.shape(index, final.z), _cell(),
					piece, index == selected, reveal)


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
		var pressed := side == _turn_press
		if WechatPlatform.is_wechat() and _active:
			_turn_caches[side].draw_to(self, turn.visual_bounds.grow(9 * _unit),
				[locked, projected, direction, pressed, _compact_cabin_controls, turn.accessibility_name],
				_paint_turn_dial_to.bind(turn, locked, projected, direction, pressed))
		else:
			_paint_turn_dial_to(self, turn, locked, projected, direction, pressed)
		if attempt.level.get("clutch", false):
			_paint_lock_plate(_targets[LOCK_KEYS[side]].visual_bounds, side, locked)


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
		var label := "转舱" if attempt.cabins.size() == 1 else ("左舱" if button == _targets[TURN_KEYS[0]] else "右舱")
		_text(label, plate.get_center() + Vector2(0, 12) * _unit, 11, glyph, null, false, canvas)
		return
	_text(button.accessibility_name, label_center, 14, glyph, null, false, canvas)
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


func _shape_outline(index: int, pose: Vector3i, color: Color) -> void:
	var shape := attempt.shape(index, pose.z)
	var base := _grid.position + Vector2(pose.x, pose.y) * _cell()
	var neighbors := [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]
	for point in shape:
		var tl := base + Vector2(point) * _cell()
		var corners := [tl, tl + Vector2(_cell(), 0), tl + Vector2.ONE * _cell(), tl + Vector2(0, _cell())]
		for i in neighbors.size():
			if point + neighbors[i] not in shape:
				draw_dashed_line(corners[i], corners[(i + 1) % 4], color, 1.6 * _unit, 4 * _unit, true, true)


func _paint_edges(edges: Array[Vector4i]) -> void:
	for edge in edges:
		var a := _grid.position + Vector2(edge.x, edge.y) * _cell()
		var b := _grid.position + Vector2(edge.z, edge.w) * _cell()
		draw_line(a, b, Color("#512e29"), 4.2 * _unit, true)
		draw_dashed_line(a, b, Color("#ffad85"), 2.4 * _unit, 4.0 * _unit, true, true)


func _paint_goal() -> void:
	if _note == _goal and (showing_rules or _hint_note_visible() or not _notice.is_empty() or not _blocked_after_release.is_empty()):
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
	if _uses_cabin_layout() and _note.size.y < 23 * _unit:
		if not _blocked_after_release.is_empty() or (_trying_board() and not _drop_preview().has_area()):
			subtitle = "此处放不下"
		elif _hint_note_visible():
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
		and _notice.is_empty() and _blocked_after_release.is_empty() and not bool(attempt.level.get("clutch", false)))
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
	var board_size := Vector2i(attempt.level.width, attempt.level.height)
	for cell in conflicts:
		var inside := cell.clamp(Vector2i.ZERO, board_size - Vector2i.ONE)
		var size_px := _cell()
		var rect := Rect2(_grid.position + Vector2(inside) * size_px, Vector2.ONE * size_px)
		if cell == inside:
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
		placement := Transform2D.IDENTITY, happy := false) -> void:
	var pose := attempt.poses[index]
	var cell := rect.size.x / _piece_extent(index).x
	Art.draw_partner(self, rect.position, attempt.shape(index, pose.z), cell, attempt.level.pieces[index],
		highlighted, 0.53 if preview else 1.0, int(attempt.level.id) == 1, placement, happy)


func _paint_note(valid_placement: bool, blocked: bool) -> void:
	if _uses_cabin_layout():
		_paint_cabin_note(valid_placement, blocked)
		return
	if not showing_rules and not _hint and not attempt.is_full() and not blocked:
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
	else:
		_text("此处放不下", _note.get_center(), 15)


func _paint_cabin_note(valid_placement: bool, blocked: bool) -> void:
	if attempt.is_full():
		if not attempt.persisted_clear:
			draw_texture_rect(PAPER, _note, false)
			_text("全员就位 · 请重试保存", _note.get_center(), 13)
		return
	var title := _notice
	var detail := _notice_detail
	if blocked:
		title = "此处放不下"
		detail = ""
	elif valid_placement and not _drag_edges.is_empty():
		title = "可以放在这里"
		detail = "落位后暂时无法转过标记的舱"
		if attempt.held_cabin == 0 and attempt.cabins.size() == 2:
			detail = "落位后右舱暂时无法旋转"
		elif attempt.held_cabin == 1:
			detail = "落位后左舱暂时无法旋转"
	elif not _turn_preview.is_empty() and _turn_preview.allowed:
		title = "左舱顺转 · 右舱逆转" if _turn_preview.groups.size() > 1 else "本舱顺转 · 松手确认"
		if _turn_preview.groups.size() > 1 and _turn_press == 1:
			title = "左舱逆转 · 右舱顺转"
	elif _hint:
		if _hint_note_visible():
			_paint_hint_note()
		return
	elif showing_rules:
		draw_texture_rect(PAPER, _note, false)
		var center := _note.get_center() - Vector2(29 * _unit, 0)
		_text("拖进空格，松手登船", center - Vector2(0, 7.5 * _unit), 13)
		_text("点选伙伴，再点它正上方的转向钮", center + Vector2(0, 7.5 * _unit), 11)
		_text("收起", _targets[&"Collapse"].visual_bounds.get_center(), 13)
		return
	elif title.is_empty() and _gesture_lamp == "claim":
		title = "上次指引待领取"
	elif title.is_empty() and attempt.level.get("clutch", false):
		title = _lock_label()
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


func _paint_rotate_control() -> void:
	var button := _targets[&"Rotate"]
	if not button.visible:
		return
	var at := button.visual_bounds.get_center()
	var link := _rotate_anchor - at
	var radius := 15.0 * _unit
	draw_line(at + link.normalized() * radius, _rotate_anchor,
		Color("#d6ac75"), 1.5 * _unit, true)
	_draw_disk(at + Vector2(0, 2) * _unit, radius, Color("#512d1980"), true, -1, true)
	_draw_disk(at, radius, Color("#d2a36b") if button.is_pressed() else Color("#b58d59"), true, -1, true)
	_draw_disk(at, 13.5 * _unit, Color("#263d37") if button.is_pressed() else Color("#354d46"), true, -1, true)
	_paint_tool_icon(at, true, false)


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
	if WechatPlatform.is_wechat():
		Art.release_wechat_textures()


func wechat_has_motion() -> bool:
	return _taking_off or _drag >= 0 or _page_track or _turn_press >= 0 or _feedback_motion.is_playing() \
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
