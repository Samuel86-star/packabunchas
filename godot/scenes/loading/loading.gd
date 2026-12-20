extends Control

signal retry_requested
signal home_requested
signal cancel_accepted
signal arrival_finished
signal direct_arrival_finished

const TouchTarget := preload("res://shared/touch_target.gd")
const COPY := {"loading": "正在进入船坞", "failed": "船坞暂未载入", "first_level_failed": "首关暂未载入", "retrying": "正在重试"}
# A full bar takes at most the normal cold dwell, capped by actual readiness.
const PROGRESS_SPEED := 1.0 / 0.70

@onready var _motion: AnimationPlayer = $Motion
@onready var _surround: TextureRect = $Overlay/Surround
@onready var _needle: Node2D = $Overlay/Compass/Needle
@onready var _state: Label = $Overlay/Status
@onready var _track: ColorRect = $Overlay/ProgressTrack
@onready var _retry: Button = $Overlay/Retry
@onready var _home: Button = $Overlay/Home
@onready var _disabled_face: TextureRect = $Overlay/Retry/DisabledFace
@onready var _note: Label = $Overlay/Note

var _paused_animation := ""
var _suspended := false
var _input_suspended := false
var _immediate_progress := false
var _ready_progress := 0.0
var _displayed_progress := 0.0
var _fallback_bulkhead := false


func _ready() -> void:
	_surround.draw.connect(_draw_fallback_bulkhead)
	_retry.gui_input.connect(_on_action_gui_input.bind(_retry))
	_retry.pressed.connect(func():
		if not _suspended and not _input_suspended:
			retry_requested.emit())
	_home.gui_input.connect(_on_action_gui_input.bind(_home))
	_home.pressed.connect(func():
		if not _suspended and not _input_suspended:
			home_requested.emit())
	_motion.animation_finished.connect(func(animation_name: StringName):
		if animation_name == &"arrive":
			arrival_finished.emit()
		elif animation_name == &"arrive_direct":
			direct_arrival_finished.emit())
	_show_state("loading")


func _on_action_gui_input(event: InputEvent, button: BaseButton) -> void:
	if _suspended or _input_suspended:
		if event is InputEventScreenTouch and not event.pressed and event.is_canceled():
			return
		if (event is InputEventScreenTouch or event is InputEventMouseButton) and event.pressed:
			button.accept_event()
		TouchTarget.cancel_press(button)
		return
	TouchTarget.disarm_cancelled_release(event, button)


func set_input_suspended(blocked: bool) -> void:
	_input_suspended = blocked
	if blocked:
		cancel_presses()


func begin_wait(reduced: bool, follow_readiness := false) -> void:
	_set_fallback_bulkhead(false)
	_reset_failure_actions()
	_immediate_progress = reduced or follow_readiness
	# Unequal content margins lower the centered text by half their difference;
	# the texture and the button's input rectangle stay exactly in place.
	var pressed := _retry.get_theme_stylebox("pressed") as StyleBoxTexture
	pressed.content_margin_top = 0.0 if reduced else 3.0
	if not reduced:
		_motion.play(&"wait")


func show_failure() -> void:
	_motion.pause()
	_paused_animation = ""
	_set_fallback_bulkhead(true)
	_reset_failure_actions()
	_show_state("failed")


func show_first_level_failure() -> void:
	_motion.pause()
	_paused_animation = ""
	_set_fallback_bulkhead(true)
	_show_state("failed")
	_state.text = COPY["first_level_failed"]
	_note.text = "尚未进入首关，可重试或回港"
	_retry.text = "重试"
	_retry.offset_left = 82.0
	_retry.offset_right = 332.0
	_home.show()
	_home.disabled = false


func cancel() -> void:
	cancel_presses()
	cancel_accepted.emit()


func cancel_presses() -> void:
	TouchTarget.cancel_press(_retry)
	TouchTarget.cancel_press(_home)


func _reset_failure_actions() -> void:
	cancel_presses()
	_note.text = "重试会保留游玩进度"
	_retry.text = "重新加载"
	_retry.offset_left = 179.0
	_retry.offset_right = 541.0
	_home.hide()
	_home.disabled = true


func begin_retry(reduced: bool) -> void:
	_set_fallback_bulkhead(true)
	_reset_failure_actions()
	_immediate_progress = true
	_show_state("retrying")
	if not reduced:
		var angle := _needle.rotation_degrees
		var retry := _motion.get_animation(&"retry")
		retry.track_set_key_value(0, 0, angle)
		retry.track_set_key_value(0, 1, maxf(-6.0, angle - 12.0))
		_motion.play(&"retry")
		_motion.seek(0.0, true)


func finish_arrival(direct := false, window_view: TextureRect = null) -> void:
	# Hold the existing bridge inside the porthole until the bulkhead itself fades.
	if direct and window_view != null:
		$WindowView.texture = window_view.texture
		$WindowView.position = window_view.position
		$WindowView.size = window_view.size
		$WindowView.show()
	_set_fallback_bulkhead(false)
	cancel_presses()
	_retry.disabled = true
	_disabled_face.visible = true
	_motion.play(&"arrive_direct" if direct else &"arrive")
	_motion.seek(0.0, true)


func set_progress(fraction: float) -> void:
	_ready_progress = clampf(fraction, 0.0, 1.0)
	if _immediate_progress and not _suspended:
		_displayed_progress = _ready_progress
		_render_progress()


func advance_progress(delta: float) -> void:
	if _suspended:
		return
	_displayed_progress = move_toward(_displayed_progress, _ready_progress, maxf(delta, 0.0) * PROGRESS_SPEED)
	# The resource owner retains ready resources across retries; this clamp also
	# ensures a corrected readiness report can never display unready progress.
	_displayed_progress = minf(_displayed_progress, _ready_progress)
	_render_progress()


func displayed_progress() -> float:
	return _displayed_progress


func progress_complete() -> bool:
	return _displayed_progress >= 1.0


func _render_progress() -> void:
	(_track.material as ShaderMaterial).set_shader_parameter(&"progress", _displayed_progress)


func suspend(paused: bool) -> void:
	_suspended = paused
	if paused:
		cancel_presses()
	if paused and _motion.is_playing():
		_paused_animation = _motion.current_animation
		_motion.pause()
	elif not paused and not _paused_animation.is_empty():
		_motion.play(_paused_animation)
		_paused_animation = ""


func _set_fallback_bulkhead(active: bool) -> void:
	if _fallback_bulkhead == active:
		return
	_fallback_bulkhead = active
	if is_instance_valid(_surround):
		_surround.queue_redraw()


func _draw_fallback_bulkhead() -> void:
	# Formal WeChat exports strip surround.png; paint a calm matching bulkhead behind failure controls.
	if not _fallback_bulkhead or _surround.texture != null:
		return
	var width := _surround.size.x
	var height := _surround.size.y
	var panel_top := 718.0 + 176.0
	var fade_top := 632.0 + 176.0
	var steps := 14
	for step in steps:
		var t0 := float(step) / steps
		var t1 := float(step + 1) / steps
		var y0 := lerpf(fade_top, panel_top, t0)
		var y1 := lerpf(fade_top, panel_top, t1)
		var alpha := t1 * t1 * 0.96
		_surround.draw_rect(Rect2(0.0, y0, width, y1 - y0 + 0.5), Color(0.086, 0.212, 0.216, alpha))
	_surround.draw_rect(Rect2(0.0, panel_top, width, height - panel_top), Color(0.086, 0.212, 0.216, 0.97))
	_surround.draw_line(Vector2(0.0, panel_top), Vector2(width, panel_top), Color(0.76, 0.60, 0.36, 0.55), 2.5)
	_surround.draw_line(Vector2(0.0, panel_top + 2.5), Vector2(width, panel_top + 2.5), Color(0.03, 0.08, 0.08, 0.72), 2.0)
	var lower_seam := 1206.0 + 176.0
	_surround.draw_line(Vector2(0.0, lower_seam), Vector2(width, lower_seam), Color(0.03, 0.08, 0.08, 0.65), 2.0)
	_surround.draw_line(Vector2(0.0, lower_seam + 2.0), Vector2(width, lower_seam + 2.0), Color(0.76, 0.60, 0.36, 0.35), 1.5)


func _show_state(phase: String) -> void:
	var waiting := phase == "loading"
	_state.text = COPY[phase]
	_track.visible = waiting
	_retry.visible = not waiting
	_retry.disabled = phase != "failed"
	_disabled_face.visible = _retry.disabled
	_note.visible = not waiting
