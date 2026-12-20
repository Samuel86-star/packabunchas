extends Control

signal phase_changed(next: String)
signal resource_requested(key: String)
signal onboarding_fact_recorded(fact: StringName, saved: bool)
signal chart_returned(receipt: Dictionary)
signal bridge_returned(receipt: Dictionary)
signal convoy_returned(receipt: Dictionary)

const CompletionAction := preload("res://shared/completion_action.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const Preferences := preload("res://shared/preferences.gd")
const RouteTransition := preload("res://app/route_transition.gd")
const HomeJourney := preload("res://app/home_journey.gd")
const OnboardingState := preload("res://app/onboarding_state.gd")
const PACKING_ROUTE := "res://scenes/packing/packing_route.tscn"
const STATION_ROUTE := "res://scenes/route/station_route.tscn"
const STATION_GUIDE := "res://scenes/guides/station_guide.tscn"
const PACKING_BOARD := "res://scenes/packing/packing_board.tscn"
# Give the overlay a frame between expensive reads. Cheap cache hits and small
# atlases can share a frame on faster devices.
const PACKING_LOAD_SLICE_USEC := 4000
# The route has many small decoration textures. Share up to half a 60 Hz frame
# under its cover, keeping scripts and interactive board handoffs on 4 ms.
const ROUTE_TEXTURE_SLICE_USEC := 8000
const PackingAttempt := preload("res://scenes/packing/packing_attempt.gd")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const SIGNAL_BOARD := "res://scenes/star-letter-weaving/signal_board.tscn"
const ChartAttempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const CHART_BOARD := "res://scenes/star-chart-puzzle/chart_board.tscn"
const CHART_ALBUM := "res://scenes/star-chart-puzzle/chart_album.gd"
const CHART_CATALOG := "res://assets/chart-play/catalog.tres"
const HOME_MOTION := "res://scenes/home/home_motion.tscn"
const HOME_MOTION_REDUCED := "res://scenes/home/home_motion_reduced.tscn"
const BridgeAttempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const BRIDGE_BOARD := "res://scenes/bridge-workshop/bridge_board.tscn"
const ConvoyAttempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const CONVOY_BOARD := "res://scenes/starport-convoy/convoy_board.tscn"
const STATION_LABELS := {&"signal": "星讯编织", &"chart": "拼合星图", &"bridge": "陨石立交", &"packing": "船舱拼装", &"convoy": "星港编队"}
const TIMEOUT := 10.0
const COLD_DWELL := 0.70
const MUSIC_FADE := 0.24
const VOYAGE_DB := -7.0
const ORBIT_DB := -9.5
const LABELS := [&"loading", &"failed", &"retrying", &"arriving", &"home"]
enum Phase { LOADING, FAILED, RETRYING, ARRIVING, HOME }
enum PackingReturn { NONE, FIRST_CLEAR, REPLAY }


class WechatStationSample:
	extends Node
	var board: Control
	var station: String
	var clock := Callable()
	var started := -1
	var previous_active := -1
	var active_frames := 0
	var active_elapsed := 0
	var done := false
	var last_report: Dictionary = {}

	func _init(target: Control, id: String) -> void:
		board = target
		station = id
		# Run after the board so entering still is reported on this very frame.
		process_priority = 1000

	func _ready() -> void:
		started = _now()

	func _now() -> int:
		return int(clock.call()) if clock.is_valid() else Time.get_ticks_msec()

	func _process(_delta: float) -> void:
		if done:
			return
		if not is_instance_valid(board) or not board.visible:
			done = true
			queue_free()
			return
		var now := _now()
		if started < 0:
			started = now
		if not board.wechat_has_motion():
			_finish(true)
			return
		if previous_active >= 0:
			active_elapsed += maxi(0, now - previous_active)
		active_frames += 1
		previous_active = now
		if now - started >= 2000:
			_finish(false)

	func _finish(sleeping: bool) -> void:
		done = true
		var intervals := maxi(0, active_frames - 1)
		var active_fps: Variant = 1000.0 * intervals / active_elapsed if active_elapsed > 0 else null
		last_report = {"station": station, "fps": active_fps, "activeFps": active_fps,
			"sampleMs": maxi(0, _now() - started), "activeFrames": active_frames,
			"activeIntervals": intervals, "activeElapsedMs": active_elapsed,
			"sleeping": sleeping, "mode": "still" if sleeping else "active"}
		WechatPlatform.report("station_fps", last_report)
		set_process(false)
		queue_free()


@export var reduced_motion := false
var preferences_path := "user://preferences.cfg"
var journey_save_path := "user://home-journey.cfg"
var packing_save_path := "user://packing-v2.cfg"
var signal_save_path := "user://signal-weaving"
var bridge_save_path := "user://bridge-workshop"
var convoy_save_path := "user://starport-convoy"
var chart_save_dir := "user://star-chart-puzzle"
# Custom save fixtures must explicitly opt into first-visit inspection. Blank
# roots preserve the established returning-player fixtures and never read user://.
var onboarding_history_root := ""
var onboarding_save_path := "user://onboarding.cfg"
var _onboarding: OnboardingState
var _entry_direct := false
var _startup_blocked := false
var _startup_block_error := ""
var _packing_direct := false
var _direct_dock_cue_shown := false
var _direct_preparing := false
var _direct_loading := false
var _direct_failure := false
var _direct_playable := false
var _direct_marking := false
var _direct_request_id := 0
var _direct_guide_request_id := 0
var _direct_elapsed := 0.0
var _home_selection := &""
var _autonomous_marking := false
var _autonomous_request_id := 0
var _onboarding_retrying := false
var _onboarding_retry_left := 3
var _native_capsule := Rect2()
var meteor_seed := 0
var resource_paths: Dictionary[String, String] = {
	"dock": "res://assets/dock.png",
	"lobby_grade": "res://scenes/home/baked/lobby-grade-premult.png",
	"home": "res://scenes/home/home.tscn",
	"settings": "res://scenes/settings/settings.tscn",
}
var _in_flight: Dictionary[String, String] = {}
var _settings_script: Script
var _resources: Dictionary[String, Resource] = {}
var _phase := Phase.LOADING
var _elapsed := 0.0
var _cold_elapsed := 0.0
var _paused := false
var _focused := true
var _home: Control
var _settings: Control
var _preferences: Preferences
var _journey: HomeJourney
var _journey_summaries: Dictionary = {}
var _journey_dirty: Dictionary = {}
var _journey_pending: Dictionary = {}
var _journey_scan_tokens: Dictionary = {}
var _forced_reduction := false
var _quit_on_back := true
var _modal_open := false
var _packing_route: Control
var _station_route: Control
var _station_guide: Control
var _signal_board: Control
var _signal_attempts: Dictionary = {}
var _signal_map_progress: Dictionary = {}
var _chart_board: Control
var _chart_album: Control
var _chart_from_album := false
var _chart_board_covered := false
var _chart_album_cover_id := 0
var _chart_attempt: ChartAttempt
var _chart_attempts: Dictionary = {}
var _chart_catalog: Dictionary = {}
var _bridge_board: Control
var _bridge_attempts: Dictionary = {}
var _convoy_board: Control
var _convoy_attempts: Dictionary = {}
# Read-only map evidence from safely released attempts; never a playable state.
var _convoy_released_progress: Dictionary = {}
var _convoy_release_token := 0
var _convoy_release_pending := false
var _convoy_release_keep_id := 0
var _packing_board: Control
var _packing_attempt: PackingAttempt
var _packing_cleared := PackedInt32Array()
var _packing_resume_id := 0
var _packing_return := PackingReturn.NONE
var _packing_continuing := false
var _packing_auto_advanced := false
var _route_transition: RouteTransition
var _music_fade: Tween
var _current_music: AudioStreamPlayer
var _on_packing := false
var _quit_from_home := true
var _go_back_claimed := false
var _wechat_plate: Control
var _surround: Texture2D
var _fold_prompt: Control
var _fold_font: Font
var _folded := false
var _active_touches: Dictionary[int, bool] = {}
var _synthesizing_touch_cancel := false
var _wechat_transition: Control
var _wechat_motion_loading := false
var _motion_generation := 0
var _travel_generation := 0
var _direct_travel := -1
var _manual_packing_return := false
var _return_active := false
var _return_locked := false
var _return_time := 0.0
var return_progress := 0.0:
	set(value):
		return_progress = value
		if _return_active:
			_sample_first_return(value * 0.46)

@onready var _first_return: AnimationPlayer = $FirstReturn
var _journey_busy_frame := -1
var _station_sample: Node
var _wechat_packing_textures: Dictionary[String, Texture2D] = {}

@onready var _stage: Control = $Stage
@onready var _backdrop: TextureRect = $Stage/Backdrop
@onready var _lobby_grade: TextureRect = $Stage/LobbyGrade
@onready var _loading = $Stage/Loading
@onready var _shade: ColorRect = $RouteTransition/Shade
@onready var _voyage: AudioStreamPlayer = $VoyageMusic
@onready var _orbit: AudioStreamPlayer = $OrbitMusic
@onready var _home_click: AudioStreamPlayer = $HomeClick


func _ready() -> void:
	_quit_from_home = get_tree().quit_on_go_back
	_go_back_claimed = false
	_forced_reduction = reduced_motion or "--reduce-motion" in OS.get_cmdline_user_args()
	_preferences = Preferences.new(preferences_path)
	_apply_preferences()
	_configure_onboarding()
	(_voyage.stream as AudioStreamMP3).loop = true
	(_orbit.stream as AudioStreamMP3).loop = true
	resized.connect(_place_stage)
	if WechatPlatform.is_wechat():
		_wechat_plate = load("res://wechat/boot_plate.gd").new()
		add_child(_wechat_plate)
		_surround = _wechat_plate.plate_texture()
		WechatPlatform.prepare_boot(self)
	else:
		_surround = _loading.get_node("Overlay/Surround").texture
	_place_stage()
	_loading.retry_requested.connect(retry)
	_loading.home_requested.connect(_on_loading_home_requested)
	_loading.arrival_finished.connect(_arrival_finished)
	_first_return.animation_finished.connect(_finish_first_return)
	# Allow the title and frame to draw before processing resource results.
	set_process(false)
	_start.call_deferred()


func _default_save_suite() -> bool:
	return preferences_path == "user://preferences.cfg" and journey_save_path == "user://home-journey.cfg" \
		and packing_save_path == "user://packing-v2.cfg" and signal_save_path == "user://signal-weaving" \
		and bridge_save_path == "user://bridge-workshop" and convoy_save_path == "user://starport-convoy" \
		and chart_save_dir == "user://star-chart-puzzle"


func _configure_onboarding() -> void:
	_entry_direct = false
	_startup_blocked = false
	_startup_block_error = ""
	if onboarding_history_root.is_empty() and _default_save_suite():
		onboarding_history_root = "user://"
	if onboarding_history_root.is_empty():
		_onboarding = OnboardingState.new("")
		return
	if onboarding_save_path == "user://onboarding.cfg" and onboarding_history_root != "user://":
		onboarding_save_path = onboarding_history_root.path_join("onboarding.cfg")
	_onboarding = OnboardingState.new(onboarding_save_path)
	var inspection := OnboardingState.inspect_root(onboarding_history_root)
	_entry_direct = inspection.decision == "direct"
	_startup_blocked = inspection.decision == "blocked"
	_startup_block_error = inspection.error


func _place_stage() -> void:
	if size.x <= 0 or size.y <= 0:
		return
	var safe := PortraitLayout.safe_area(size)
	var fold_changed := _update_fold_prompt()
	var fit := PortraitLayout.fit(size, safe)
	_apply_home_camera(fit)
	queue_redraw()
	if is_instance_valid(_wechat_plate):
		_wechat_plate.fit_to_boot(self, Rect2(fit.origin + _backdrop.position * _stage.scale, _backdrop.size * _stage.scale))
	if is_instance_valid(_home):
		_place_home_menu(safe)
	if is_instance_valid(_settings):
		_place_settings(safe)
	if not _folded:
		if is_instance_valid(_packing_route) or is_instance_valid(_packing_board):
			_place_packing(safe)
		if is_instance_valid(_station_route):
			_place_station(safe)
		if is_instance_valid(_signal_board):
			_signal_board.fit(safe)
		if is_instance_valid(_chart_album) and _chart_album.visible:
			_chart_album.fit(safe)
		if is_instance_valid(_chart_board):
			_chart_board.fit(safe)
		if is_instance_valid(_bridge_board):
			_bridge_board.fit(safe)
		if is_instance_valid(_convoy_board):
			_convoy_board.fit(safe)
		if is_instance_valid(_station_guide) and _station_guide.visible:
			_fit_station_guide(safe)
		if _wechat_is_travelling():
			_wechat_transition._fit()
	if fold_changed and is_node_ready():
		if _folded:
			_cancel_active_touches()
		if is_instance_valid(_loading):
			_loading.set_input_suspended(_folded or _paused or not _focused)
		if is_instance_valid(_settings):
			_settings.set_suspended(_folded or _paused or not _focused)
		_sync_home_activity()
		if not _folded:
			_maybe_mark_direct_visible()


func _draw() -> void:
	PortraitLayout.draw_sides(self, Rect2(_stage.position, _stage.size * _stage.scale), _surround)


func _update_fold_prompt() -> bool:
	var small := PortraitLayout.needs_unfold(size / WechatPlatform.logical_scale(size))
	if small:
		if _fold_prompt == null:
			_fold_prompt = Control.new()
			# Keep the exported font atlas alive after the draw callback returns.
			_fold_font = preload("res://assets/star-journal.ttf")
			_fold_prompt.name = "FoldPrompt"
			$RouteTransition.add_child(_fold_prompt)
			_fold_prompt.draw.connect(_draw_fold_prompt)
		_fold_prompt.size = size
		_fold_prompt.queue_redraw()
	if small == _folded:
		return false
	_folded = small
	_fold_prompt.visible = small
	_sync_media_pause()
	WechatPlatform.report("fold_prompt", {"visible": small})
	return true


func _draw_fold_prompt() -> void:
	var safe := PortraitLayout.safe_area(size)
	var center := safe.get_center()
	var unit := minf(safe.size.x / 327.0, safe.size.y / 235.0)
	var ink := Color("#ffe4b2")
	var brass := Color("#c89e61")
	var canvas := _fold_prompt
	canvas.draw_rect(Rect2(Vector2.ZERO, size), Color("#133536"))
	if _surround != null:
		canvas.draw_texture_rect_region(_surround, Rect2(Vector2.ZERO, size),
			Rect2(Vector2(0, 0.55) * _surround.get_size(), Vector2(0.18, 0.235) * _surround.get_size()))
	var hinge := center - Vector2(0, 42) * unit
	for direction in [-1, 1]:
		var edge := Vector2(32 * direction, -8) * unit
		var half := Vector2(0, 22) * unit
		canvas.draw_polyline(PackedVector2Array([hinge - half, hinge - half + edge,
			hinge + half + edge, hinge + half, hinge - half]), brass, 2.0 * unit, true)
	var text := preload("res://shared/canvas_text.gd")
	text.draw(canvas, _fold_font, "请展开手机", center + Vector2(0, 14) * unit, 25 * unit, ink)
	text.draw(canvas, _fold_font, "在内屏继续游戏", center + Vector2(0, 52) * unit, 16 * unit, ink)


func phase_name() -> String:
	return LABELS[_phase]


func retry() -> void:
	if _phase != Phase.FAILED or _paused or not _focused or _folded:
		return
	_play_home_click()
	if _startup_blocked:
		_configure_onboarding()
		if _startup_blocked:
			_hide_wechat_plate()
			_loading.show_failure()
			return
	_backdrop.show()
	_lobby_grade.show()
	_reveal_wechat_plate()
	_set_phase(Phase.RETRYING)
	_loading.begin_retry(reduced_motion)
	_request_missing()
	set_process(true)


func _start() -> void:
	if WechatPlatform.is_wechat() and DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		WechatPlatform.report("loading_frame_drawn")
		await get_tree().process_frame
	# WeChat already displayed its host loading plate. Follow actual readiness
	# here instead of adding a second 0.70-second progress-bar dwell.
	_loading.begin_wait(reduced_motion, WechatPlatform.is_wechat())
	_loading.suspend(_paused or not _focused)
	_loading.set_input_suspended(_folded or _paused or not _focused)
	if _startup_blocked:
		_fail()
		return
	_request_missing()
	set_process(true)


func _request_missing() -> void:
	_elapsed = 0.0
	var failed := false
	for key in resource_paths:
		if _resources.has(key) or _in_flight.has(key):
			continue
		var source := resource_paths[key]
		resource_requested.emit(key)
		if key == "settings":
			# Godot 4.7.2 leaves five RefCounteds when the worker first resolves this script's
			# texture preloads. Warm it alongside the other requests, after the loading plate.
			_settings_script = load("res://scenes/settings/settings.gd")
			if _settings_script == null:
				failed = true
				continue
		if not ResourceLoader.exists(source) or ResourceLoader.load_threaded_request(source) != OK:
			if key == "settings":
				_settings_script = null
			failed = true
		else:
			_in_flight[key] = source
	if failed:
		_fail()


func _process(delta: float) -> void:
	if _direct_loading:
		if _paused or not _focused:
			return
		_direct_elapsed += delta
		if _direct_elapsed >= TIMEOUT:
			_fail_direct(_direct_request_id)
		return
	if _paused or not _focused or _phase >= Phase.ARRIVING:
		return
	var failed := false
	for key in _in_flight.keys():
		var path: String = _in_flight[key]
		var status := ResourceLoader.load_threaded_get_status(path)
		if status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		_in_flight.erase(key)
		if key == "settings":
			_settings_script = null
		if status == ResourceLoader.THREAD_LOAD_LOADED:
			var resource := ResourceLoader.load_threaded_get(path)
			if (resource is Texture2D if key in ["dock", "lobby_grade"] else resource is PackedScene):
				_resources[key] = resource
				if key == "dock":
					_backdrop.texture = resource
				elif key == "lobby_grade":
					_lobby_grade.texture = resource
				continue
		failed = true
	if _phase == Phase.FAILED:
		return
	var ready := _resources.size() == resource_paths.size()
	if not ready:
		_elapsed += delta
	if failed or (not ready and _elapsed >= TIMEOUT):
		_fail()
		return
	var fraction := float(_resources.size()) / resource_paths.size()
	_loading.set_progress(fraction)
	if is_instance_valid(_wechat_plate):
		_wechat_plate.progress(fraction)
	if _phase == Phase.LOADING and not reduced_motion:
		_cold_elapsed += delta
		_loading.advance_progress(delta)
		var cold_dwell := 0.0 if WechatPlatform.is_wechat() else COLD_DWELL
		if _cold_elapsed < cold_dwell or not _loading.progress_complete():
			return
	if ready:
		_arrive()


func _fail() -> void:
	_hide_wechat_plate()
	_backdrop.show()
	_lobby_grade.show()
	_loading.show_failure()
	_set_phase(Phase.FAILED)
	_sync_go_back_policy()


func _reveal_wechat_plate() -> void:
	if not is_instance_valid(_wechat_plate):
		return
	if _wechat_plate.has_method("reveal"):
		_wechat_plate.reveal()
	else:
		_wechat_plate.modulate.a = 1.0
		_wechat_plate.show()


func _hide_wechat_plate() -> void:
	if not is_instance_valid(_wechat_plate):
		return
	if _wechat_plate.has_method("dismiss"):
		_wechat_plate.dismiss()
	else:
		_wechat_plate.hide()


func _release_wechat_plate() -> void:
	if not is_instance_valid(_wechat_plate):
		return
	_hide_wechat_plate()
	if _wechat_plate.get_parent() != null:
		_wechat_plate.get_parent().remove_child(_wechat_plate)
	_wechat_plate.queue_free()
	_wechat_plate = null


func _wechat_plate_occluding() -> bool:
	if not is_instance_valid(_wechat_plate):
		return false
	if _wechat_plate.has_method("is_occluding"):
		return _wechat_plate.is_occluding()
	return _wechat_plate.visible and _wechat_plate.modulate.a > 0.01


func _direct_board_unoccluded() -> bool:
	return not is_instance_valid(_loading) and not _wechat_plate_occluding() and not _stage.visible


func _arrive() -> void:
	if _entry_direct:
		_arrive_direct()
		return
	_prepare_home()
	_prepare_settings()
	set_process(false)
	if reduced_motion:
		_show_home()
	else:
		_set_phase(Phase.ARRIVING)
		_loading.finish_arrival()
		if is_instance_valid(_wechat_plate):
			_wechat_plate.fade()


func _prepare_home() -> void:
	if is_instance_valid(_home):
		return
	var scene := _resources["home"] as PackedScene
	_home = scene.instantiate()
	_home.hide()
	_stage.add_child(_home)
	_home.set_reduced_feedback(reduced_motion)
	if not WechatPlatform.is_wechat():
		_attach_native_home_motion()
	_home.settings_requested.connect(_open_settings)
	_home.station_requested.connect(func(route: StringName):
		if route not in _home.HIDDEN_ROUTES:
			_open_station(route))
	var safe := PortraitLayout.safe_area(size)
	_place_home_menu(safe)


func _prepare_settings() -> void:
	if is_instance_valid(_settings):
		return
	var settings_scene := _resources["settings"] as PackedScene
	_settings = settings_scene.instantiate()
	add_child(_settings)
	_settings.dismiss_requested.connect(_dismiss_panel)
	_settings.preference_requested.connect(_toggle_preference)
	_settings.menu_action_requested.connect(_game_menu_action)
	_place_settings(PortraitLayout.safe_area(size))


func _arrive_direct() -> void:
	_direct_request_id += 1
	var request := _direct_request_id
	_direct_preparing = true
	_direct_loading = true
	_direct_failure = false
	_direct_playable = false
	_direct_elapsed = 0.0
	_packing_direct = true
	_on_packing = true
	_sync_go_back_policy()
	_prepare_settings()
	var mounted := true
	if WechatPlatform.is_wechat():
		mounted = await WechatPlatform.mount(&"packing-board", _loading)
	if request != _direct_request_id or not is_inside_tree():
		return
	if mounted:
		await _show_packing_board(1, false)
	if request != _direct_request_id or not is_inside_tree():
		return
	if not mounted or not _board_visible(_packing_board) or _packing_attempt == null or int(_packing_attempt.level.id) != 1:
		_fail_direct(request)
		return
	_direct_loading = false
	set_process(false)
	if reduced_motion or _folded:
		_finish_direct_arrival(request)
	else:
		# Reveal the prepared P01 directly beneath the dissolving bulkhead without flashing the dock.
		_backdrop.hide()
		_lobby_grade.hide()
		_set_phase(Phase.ARRIVING)
		_packing_board.begin_first_arrival()
		_loading.direct_arrival_finished.connect(_finish_direct_arrival.bind(request), CONNECT_ONE_SHOT)
		_loading.finish_arrival(true, null if WechatPlatform.is_wechat() else _backdrop)
		if is_instance_valid(_wechat_plate):
			_wechat_plate.fade(true)
		_sync_home_activity()


func _arrival_finished() -> void:
	if _phase == Phase.ARRIVING and not _packing_direct and not _direct_preparing:
		_show_home()


func _release_loading() -> void:
	if not is_instance_valid(_loading):
		return
	if _loading.get_parent() != null:
		_loading.get_parent().remove_child(_loading)
	_loading.queue_free()
	_loading = null


func _finish_direct_arrival(request: int) -> void:
	if request != _direct_request_id or not _direct_preparing or not _packing_direct or not _board_visible(_packing_board):
		return
	_direct_loading = false
	_direct_preparing = false
	_direct_failure = false
	_release_loading()
	_release_wechat_plate()
	_stage.hide()
	_set_phase(Phase.HOME)
	_sync_go_back_policy()
	_sync_home_activity()
	_sync_music()
	if WechatPlatform.is_wechat():
		WechatPlatform.ready()
		_sample_wechat_station.call_deferred(_packing_board, "packing")
	_maybe_mark_direct_visible()


func _maybe_mark_direct_visible() -> void:
	if _packing_direct and not _folded and _focused and not _paused and not _modal_open \
			and not _direct_preparing and not _direct_playable and _phase == Phase.HOME \
			and _board_visible(_packing_board) and _packing_board._active and _direct_board_unoccluded():
		_mark_direct_when_visible(_direct_request_id)


func _mark_direct_when_visible(request: int) -> void:
	if _direct_marking or not _packing_direct or _onboarding == null or _direct_playable:
		return
	_direct_marking = true
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	else:
		await get_tree().process_frame
	if request == _direct_request_id and _packing_direct and not _direct_preparing and not _direct_playable \
			and _phase == Phase.HOME and _board_visible(_packing_board) and _packing_board._active \
			and _direct_board_unoccluded() and not _folded and _focused and not _paused \
			and not _modal_open and not _wechat_is_travelling():
		if not _onboarding.direct_p01_shown:
			var saved := _onboarding.mark_direct_shown()
			onboarding_fact_recorded.emit(&"direct_p01_shown", saved)
			WechatPlatform.report("onboarding_p01_playable", {"saved": saved})
			if saved:
				_onboarding_retry_left = 3
			else:
				_queue_onboarding_retry()
		_direct_playable = true
	_direct_marking = false


func _fail_direct(request: int) -> void:
	if request != _direct_request_id:
		return
	_direct_request_id += 1
	_direct_loading = false
	_direct_preparing = false
	_direct_failure = true
	_direct_playable = false
	_on_packing = false
	_hide_wechat_plate()
	if is_instance_valid(_loading):
		_loading.cancel()
	if is_instance_valid(_packing_board):
		_packing_board.cancel_first_arrival()
		_packing_board.cancel_takeoff()
		_packing_board.set_active(false)
		_packing_board.hide()
	_backdrop.show()
	_lobby_grade.show()
	_stage.show()
	if is_instance_valid(_loading):
		_loading.show_first_level_failure()
	_set_phase(Phase.FAILED)
	_sync_go_back_policy()
	_sync_home_activity()


func _on_loading_home_requested() -> void:
	if _phase != Phase.FAILED or _paused or not _focused or _folded:
		return
	_play_home_click()
	_return_direct_failure_home()


func _return_direct_failure_home() -> void:
	if not _direct_preparing and not _direct_failure:
		return
	_direct_request_id += 1
	if is_instance_valid(_loading):
		_loading.cancel()
	if is_instance_valid(_packing_board):
		_packing_board.cancel_first_arrival()
		_packing_board.set_active(false)
		_packing_board.hide()
	_entry_direct = false
	_direct_failure = false
	_direct_preparing = false
	_direct_loading = false
	_on_packing = false
	_show_home()


func _home_motion_path() -> String:
	return HOME_MOTION_REDUCED if reduced_motion else HOME_MOTION


func _attach_native_home_motion() -> void:
	_home.motion_scene = load(_home_motion_path()) as PackedScene
	_home.prepare_motion(_stage, _backdrop, reduced_motion, meteor_seed)


func _place_home_menu(safe: Rect2) -> void:
	var menu_unit := _route_unit(safe)
	var local_unit := menu_unit / _stage.scale.x
	if _native_capsule.has_area():
		var css := WechatPlatform.logical_scale(size).x
		local_unit = css / _stage.scale.x
		var center := Vector2(safe.position.x + NavKeys.FIRST_CENTER_X * css, _native_capsule.get_center().y)
		_home.place_menu((center - _stage.position) / _stage.scale,
			NavKeys.VISUAL_SIZE * local_unit, NavKeys.HIT_SIZE * local_unit, _native_capsule)
		return
	_home.place_menu((Vector2(maxf(PortraitLayout.fit(size, safe).origin.x, safe.position.x) + NavKeys.FIRST_CENTER_X * menu_unit,
		safe.position.y + 30.0 * menu_unit) - _stage.position) / _stage.scale,
		NavKeys.VISUAL_SIZE * local_unit, NavKeys.HIT_SIZE * local_unit, _native_capsule)


func _place_settings(safe: Rect2) -> void:
	_settings.z_index = 110
	var unit := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	if OS.get_name() in ["Android", "iOS"] or WechatPlatform.host() != null:
		unit = maxf(unit, safe.size.x / 390.0)
	_settings.fit(safe, unit)


## Host bridge coordinates in this client viewport. Native controls stay outside the canvas.
func set_native_capsule(bounds: Rect2) -> void:
	_native_capsule = bounds
	var safe := PortraitLayout.safe_area(size)
	if is_instance_valid(_home):
		_place_home_menu(safe)
	if is_instance_valid(_packing_route):
		_packing_route.set_native_capsule(bounds)
	if is_instance_valid(_station_route):
		_station_route.set_native_capsule(bounds)
	if is_instance_valid(_packing_board):
		_packing_board.set_native_capsule(bounds)
	if is_instance_valid(_signal_board):
		_signal_board.set_native_capsule(bounds)
	if is_instance_valid(_chart_board):
		_chart_board.set_native_capsule(bounds)
	if is_instance_valid(_chart_album):
		_chart_album.set_native_capsule(bounds)
	if is_instance_valid(_bridge_board):
		_bridge_board.set_native_capsule(bounds)
	if is_instance_valid(_convoy_board):
		_convoy_board.set_native_capsule(bounds)
	if is_instance_valid(_wechat_transition):
		_wechat_transition.set_native_capsule(bounds)


func _open_settings() -> void:
	if _begin_modal():
		_play_home_click()
		_settings.open_settings(_preference_values(), _forced_reduction)
		_place_settings(PortraitLayout.safe_area(size))


func _open_station(route: StringName) -> void:
	if _return_locked or _folded or _phase != Phase.HOME or _route_transition != null or _modal_open or _paused or not _focused or _on_packing or _station_route != null or _wechat_is_travelling():
		return
	_finish_first_return()
	_convoy_release_token += 1
	_convoy_release_pending = false
	_home_selection = route
	_autonomous_request_id += 1
	_play_home_click()
	if not _go_back_claimed:
		_quit_from_home = get_tree().quit_on_go_back
	if WechatPlatform.is_wechat():
		_wechat_open_station(route)
		return
	var after := _notice_unavailable.bind(route)
	if route == &"convoy":
		_change_route(_enter_station.bind(route, true), after, _wechat_open_convoy_attempts)
	else:
		_change_route(_enter_station.bind(route), after)


func _wechat_open_station(route: StringName) -> void:
	if not await _wechat_begin_travel("正在前往 · " + STATION_LABELS[route]):
		return
	_stage.hide()
	var mounted := false
	if not _wechat_transition.cancelled:
		mounted = await WechatPlatform.mount(route, _wechat_transition)
	if not await _wait_until_ready():
		return
	var cancelled: bool = _wechat_transition.cancelled
	var entered := false
	if not cancelled and mounted:
		_wechat_transition.mark_target_loading()
		if not await _wechat_next_paint():
			return
		_drop_wechat_home_motion()
		if not await _next_frame():
			return
		if route == &"packing":
			entered = await _wechat_enter_packing_route()
		else:
			entered = await _wechat_enter_station_route(route)
	if not entered:
		_stage.show()
	if not await _wechat_finish_travel("station:" + str(route)):
		return
	if entered and route == &"packing" and _board_visible(_packing_route):
		WechatPlatform.prefetch(&"packing-board")
	if not entered and _phase == Phase.HOME and not _on_packing and _station_route == null:
		_load_wechat_motion(false)
		if not cancelled and await _wait_until_ready():
			_notice_unavailable(route)


func _enter_station(route: StringName, progress_prepared := false) -> bool:
	_convoy_release_token += 1
	_convoy_release_pending = false
	if route == &"packing":
		return _open_packing()
	return _open_station_route(route, progress_prepared)


func _notice_unavailable(route: StringName) -> void:
	if not _on_packing and _station_route == null and _begin_modal():
		_settings.open_notice(STATION_LABELS[route], "航线暂未载入")
		_place_settings(PortraitLayout.safe_area(size))


func _change_route(change: Callable, after := Callable(), prepare := Callable()) -> void:
	if _route_transition != null or _modal_open or _paused or not _focused or _wechat_is_travelling():
		return
	# Claim input before a synchronous reduced-motion cut can emit another request.
	var transition := RouteTransition.new()
	_route_transition = transition
	_sync_go_back_policy()
	_sync_home_activity()
	await transition.run(_shade, reduced_motion, change, prepare)
	if _route_transition != transition or not is_inside_tree() or is_queued_for_deletion():
		return
	_route_transition = null
	_restore_route_input()
	_shade.hide()
	if after.is_valid():
		after.call()


func _boot_claims_go_back() -> bool:
	return _direct_preparing or _direct_failure or _on_packing or _station_route != null \
		or _modal_open or _return_locked or _route_transition != null or _wechat_is_travelling()


func _sync_go_back_policy() -> void:
	if not is_inside_tree():
		return
	if _boot_claims_go_back():
		if not _go_back_claimed:
			_quit_from_home = get_tree().quit_on_go_back
			_go_back_claimed = true
		get_tree().quit_on_go_back = false
	elif _go_back_claimed:
		_go_back_claimed = false
		get_tree().quit_on_go_back = _quit_from_home


func _restore_route_input() -> void:
	if not is_inside_tree() or is_queued_for_deletion() or _route_transition != null or _wechat_is_travelling() or _modal_open:
		return
	_sync_go_back_policy()
	_sync_home_activity()


func _open_station_route(key: StringName, progress_prepared := false) -> bool:
	var scene := load(STATION_ROUTE) as PackedScene
	var catalog := load("res://assets/stations/%s.tres" % key) as JSON
	if scene == null or catalog == null:
		return false
	_station_route = scene.instantiate()
	_station_route.hide()
	add_child(_station_route)
	move_child(_station_route, _settings.get_index())
	_station_route.load_station(key, catalog)
	_station_route.set_native_capsule(_native_capsule)
	if key == &"signal":
		_sync_signal_route(not progress_prepared)
	elif key == &"chart":
		_open_chart_attempts()
		_sync_chart_route()
		_station_route.album_requested.connect(_open_chart_album)
		_station_route.set_album_capsule(_native_capsule)
		# Keep album preparation off the WeChat route. Reduced motion can
		# defer this work to the next touch, including a drag or Back.
		if not WechatPlatform.is_wechat():
			_prewarm_chart_album.call_deferred()
	elif key == &"bridge":
		_sync_bridge_route()
	elif key == &"convoy":
		_sync_convoy_route(not progress_prepared)
	_station_route.back_requested.connect(_leave_active_route)
	_station_route.menu_requested.connect(_open_station_menu)
	_station_route.level_activated.connect(_on_route_level_activated)
	_station_route.level_requested.connect(_show_station_level)
	_place_station(PortraitLayout.safe_area(size))
	_stage.hide()
	_station_route.open(reduced_motion)
	_sync_home_activity()
	return true


func _place_station(safe: Rect2) -> void:
	_station_route.fit(safe, _route_unit(safe))


func _leave_active_route() -> void:
	if _route_transition != null or _modal_open or _wechat_is_travelling() or _paused or not _focused:
		return
	if _board_visible(_station_route):
		_play_home_click()
		_leave_station_route()
	elif _board_visible(_packing_route):
		_play_home_click()
		_leave_packing()


func _leave_station_route() -> void:
	if WechatPlatform.is_wechat():
		_wechat_return_home(_close_station_route)
		return
	_change_route(_close_station_route)


func _close_station_route() -> void:
	_autonomous_request_id += 1
	_home_selection = &""
	var closed := _station_route
	if is_instance_valid(_chart_album):
		_chart_album.queue_free()
		_chart_album = null
	_chart_from_album = false
	_refresh_journey_station(closed.station_key)
	_station_route = null
	remove_child(closed)
	closed.queue_free()
	if closed.station_key == &"convoy":
		_convoy_release_keep_id = 0
		if is_instance_valid(_convoy_board) and (_convoy_board.phase in ["run", "failure", "pending_save"] or _convoy_board._hint_retry_layer > 0):
			_convoy_release_keep_id = int(_convoy_board.attempt.level.id)
	if WechatPlatform.is_wechat():
		_release_wechat_station(closed.station_key)
	if closed.station_key == &"convoy":
		_convoy_release_token += 1
		_convoy_release_pending = true
		if not WechatPlatform.is_wechat():
			_release_convoy_attempts.call_deferred(_convoy_release_token)
	_stage.show()
	_sync_home_activity()


func _show_station_level(id: int) -> void:
	if _route_transition != null or _modal_open or _wechat_is_travelling():
		return
	if WechatPlatform.is_wechat():
		_wechat_show_station_level(id)
		return
	_enter_station_level(id)


func _wechat_show_station_level(id: int) -> void:
	var route := _station_route
	if not _board_visible(route) or route.level_state(id) not in [&"current", &"complete"]:
		return
	if not await _wechat_begin_travel("正在进入 · 第 %d 关" % id) or not await _wait_until_ready():
		return
	if is_instance_valid(route) and route == _station_route and not route.is_queued_for_deletion():
		route.hide()
	var entered := false
	var retained: Array[Resource] = []
	if not _wechat_transition.cancelled:
		_wechat_transition.mark_target_loading()
		if not await _wechat_next_paint():
			return
		if is_instance_valid(route) and route == _station_route and not route.is_queued_for_deletion():
			var station: StringName = route.station_key
			var reads := {}
			var started := Time.get_ticks_msec()
			var ready := await _wechat_prepare_station_board(station, id, retained, reads)
			if ready and is_instance_valid(route) and route == _station_route \
					and not route.is_queued_for_deletion():
				var prepared := Time.get_ticks_msec()
				entered = _enter_station_level(id)
				WechatPlatform.report("station_board_prepare", {"station": str(station), "level": id,
					"prepareMs": prepared - started, "enterMs": Time.get_ticks_msec() - prepared,
					"reads": reads, "entered": entered})
	if not entered and is_instance_valid(route) and route == _station_route and not route.is_queued_for_deletion():
		route.show()
	await _wechat_finish_travel("level:%d" % id)


func _enter_station_level(id: int) -> bool:
	if _route_transition != null or _station_route == null:
		return false
	if _station_route.level_state(id) not in [&"current", &"complete"]:
		return false
	match _station_route.station_key:
		&"convoy":
			return _open_convoy_board(id)
		&"bridge":
			return _open_bridge_board(id)
		&"signal":
			return _open_signal_board(id)
		&"chart":
			if _open_chart_board(id):
				return true
	if _begin_modal():
		_settings.open_notice("第 %d 关" % id, "盘面正在准备")
		_place_settings(PortraitLayout.safe_area(size))
	return false


func _open_following_station_level(receipt: Dictionary) -> bool:
	# The receipt belongs to the board just completed, including on a replay.
	var current := str(receipt.levelId).get_slice(":", 1).to_int()
	var next := CompletionAction.next_level(current, _station_route.level_count())
	return next > 0 and _enter_station_level(next)


func _convoy_route_record(id: int, revalidate := true) -> Dictionary:
	if not _convoy_attempts.has(id):
		var known: Dictionary = _convoy_released_progress.get(id, {})
		var path := convoy_save_path + ".c%02d.cfg" % id
		# An untouched slot has no progress. Never turn absence into trusted
		# evidence: recheck at map boundaries and fully open on selection.
		# Previously released or live records keep their normal ownership path.
		if known.is_empty() and (not revalidate or convoy_save_path.is_empty() or not FileAccess.file_exists(path)):
			return {"cleared": false, "started": false}
		if known.get("path", "") == path:
			if not revalidate:
				return known # The current map visit already verified this record.
			var digest := FileAccess.get_sha256(path) if FileAccess.file_exists(path) else ""
			if not digest.is_empty() and digest == known.get("sha256", ""):
				return known
		_open_convoy_attempt(id)
	var attempt: ConvoyAttempt = _convoy_attempts[id]
	return {"cleared": attempt.route_cleared, "started": attempt.started}


func _open_convoy_attempt(id: int) -> ConvoyAttempt:
	if not _convoy_attempts.has(id):
		# Always reconstruct the selected board through the complete save and
		# recovery validator, even when the map just reused an identical digest.
		_convoy_released_progress.erase(id)
		var opened: ConvoyAttempt = ConvoyAttempt.open(convoy_save_path, id)
		opened.verified_play_saved.connect(_record_home_play.bind(&"convoy", id))
		_convoy_attempts[id] = opened
	return _convoy_attempts[id]


func _sync_convoy_route(revalidate := false) -> void:
	if _station_route == null or _station_route.station_key != &"convoy":
		return
	var cleared := PackedInt32Array()
	for id in range(1, _station_route.level_count() + 1):
		var record := _convoy_route_record(id, revalidate)
		if record.cleared:
			cleared.append(id)
	_station_route.set_progress(cleared, 0)


func _wechat_open_convoy_attempts() -> bool:
	var count: int = ConvoyAttempt.level_count()
	if not await _next_load_slice():
		return false
	var slice_start := Time.get_ticks_usec()
	for id in range(1, count + 1):
		var known := {}
		if _journey != null and not _convoy_attempts.has(id) and not _convoy_released_progress.has(id):
			known = _journey.map_progress(&"convoy", id, convoy_save_path + ".c%02d.cfg" % id)
		if known.is_empty():
			_convoy_route_record(id)
		else:
			_convoy_released_progress[id] = known
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	return true


func _release_convoy_attempts(token: int, covered := false) -> void:
	# Only this departure owns this sweep. Entry invalidates it before loading
	# any station, so an older coroutine cannot erase a newly adopted attempt.
	if not await _next_frame():
		return
	var ids := _convoy_attempts.keys()
	var slice_start := Time.get_ticks_usec()
	for id: int in ids:
		while is_inside_tree() and not is_queued_for_deletion() and token == _convoy_release_token \
				and (_paused or not _focused or (not covered and _route_transition != null)):
			await get_tree().process_frame
			slice_start = Time.get_ticks_usec()
		if not is_inside_tree() or is_queued_for_deletion() or token != _convoy_release_token \
				or _on_packing or _station_route != null:
			return
		_release_convoy_attempt(id)
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_frame():
				return
			slice_start = Time.get_ticks_usec()
	if token == _convoy_release_token:
		_convoy_release_pending = false


func _release_convoy_attempt(id: int) -> void:
	if id == _convoy_release_keep_id:
		return
	var attempt: ConvoyAttempt = _convoy_attempts.get(id)
	if attempt == null or not attempt.can_release():
		return
	if is_instance_valid(_convoy_board) and _convoy_board.attempt == attempt:
		if _convoy_board.phase in ["run", "failure", "pending_save"] or _convoy_board._hint_retry_layer > 0:
			return
		_convoy_board.release_cache_viewports(true)
		_convoy_board.queue_free()
		_convoy_board = null
	var snapshot := HomeJourney.map_snapshot(attempt, attempt.route_cleared)
	if not snapshot.is_empty():
		_convoy_released_progress[id] = snapshot
	# No yield separates the ownership/record check from releasing this object.
	_convoy_attempts.erase(id)


func _open_convoy_board(id: int) -> bool:
	if _station_route == null or _station_route.station_key != &"convoy" or id < 1 or id > _station_route.level_count():
		return false
	var attempt := _open_convoy_attempt(id)
	# An external writer may change a released save after the map appeared.
	# Rebuild progress with the freshly validated attempt before entering it.
	_sync_convoy_route(true)
	if _station_route.level_state(id) not in [&"current", &"complete"]:
		return false
	if not is_instance_valid(_convoy_board):
		var scene := load(CONVOY_BOARD) as PackedScene
		if scene == null:
			return false
		_convoy_board = scene.instantiate()
		_convoy_board.hide()
		add_child(_convoy_board)
		_convoy_board.set_active(false) # The route or travel cover still owns input.
		move_child(_convoy_board, _settings.get_index())
		_convoy_board.back_requested.connect(_return_to_convoy_route)
		_convoy_board.continue_requested.connect(_return_to_convoy_route.bind(true))
		_convoy_board.ui_click_requested.connect(_play_home_click)
		_convoy_board.menu_requested.connect(_open_station_menu)
		_convoy_board.progress_changed.connect(_sync_convoy_route)
	if attempt.completed and attempt.receipt_consumed:
		attempt.begin_replay()
	_station_route.hide()
	_convoy_board._capsule = _native_capsule
	_convoy_board._safe = PortraitLayout.safe_area(size)
	_convoy_board.set_reduced_motion(reduced_motion)
	_convoy_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_convoy_board.begin(attempt)
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_convoy_board, "convoy")
	return true


func _return_to_convoy_route(receipt: Dictionary, advance := false) -> void:
	WechatPlatform.flush_saves()
	if not _convoy_is_open() or _station_route == null:
		return
	var attempt: ConvoyAttempt = _convoy_board.attempt
	if receipt.is_empty():
		if advance or not attempt.can_restart():
			return
		attempt.discard_session()
	else:
		if attempt.receipt_consumed or receipt != attempt.completion_receipt():
			return
		if not attempt.consume_receipt(str(receipt.completionId)):
			_convoy_board.receipt_save_failed()
			return
	_sync_convoy_route()
	if advance and _open_following_station_level(receipt):
		return
	_sync_convoy_route(true)
	_convoy_board.hide()
	_station_route.show()
	_sync_home_activity()
	if not receipt.is_empty():
		_station_route.focus_current()
		_station_route.celebrate_convoy_return(receipt)
		convoy_returned.emit(receipt)


func _convoy_is_open() -> bool:
	return is_instance_valid(_convoy_board) and _convoy_board.visible


func _convoy_restart_allowed() -> bool:
	return _convoy_is_open() and _convoy_board.phase in ["edit", "run", "failure"] and _convoy_board.attempt.restart_available()


func _sync_bridge_route() -> void:
	if _station_route == null or _station_route.station_key != &"bridge":
		return
	var cleared := PackedInt32Array()
	var resume_id := 0
	var count: int = _station_route.level_count()
	for id in range(1, count + 1):
		if not _bridge_attempts.has(id):
			var opened: BridgeAttempt = BridgeAttempt.open(bridge_save_path, id)
			opened.verified_play_saved.connect(_record_home_play.bind(&"bridge", id))
			_bridge_attempts[id] = opened
		var attempt: BridgeAttempt = _bridge_attempts[id]
		if attempt.persisted_clear:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_bridge_progress(cleared, resume_id, count)


func _wechat_open_bridge_attempts() -> bool:
	var levels: Array = BridgeAttempt.levels()
	if not await _next_load_slice():
		return false
	var slice_start := Time.get_ticks_usec()
	for id in range(1, levels.size() + 1):
		if not _bridge_attempts.has(id):
			var opened: BridgeAttempt = BridgeAttempt.open(bridge_save_path, id)
			opened.verified_play_saved.connect(_record_home_play.bind(&"bridge", id))
			_bridge_attempts[id] = opened
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	return true


func _open_bridge_board(id: int) -> bool:
	if not _bridge_attempts.has(id):
		return false
	if _bridge_board == null:
		var scene := load(BRIDGE_BOARD) as PackedScene
		if scene == null:
			return false
		_bridge_board = scene.instantiate() as Control
		add_child(_bridge_board)
		move_child(_bridge_board, _settings.get_index())
		_bridge_board.back_requested.connect(_return_to_bridge_route)
		_bridge_board.continue_requested.connect(_return_to_bridge_route.bind(true))
		_bridge_board.ui_click_requested.connect(_play_home_click)
		_bridge_board.menu_requested.connect(_open_station_menu)
		_bridge_board.rules_requested.connect(_open_bridge_rules)
		_bridge_board.progress_changed.connect(_sync_bridge_route)
	var attempt: BridgeAttempt = _bridge_attempts[id]
	if attempt.completed and attempt.receipt_consumed:
		attempt.restart()
	_station_route.hide()
	_bridge_board.set_reduced_motion(reduced_motion)
	_bridge_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_bridge_board.begin(attempt)
	_bridge_board.fit(PortraitLayout.safe_area(size))
	_bridge_board.set_native_capsule(_native_capsule)
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_bridge_board, "bridge")
	return true


func _open_bridge_rules() -> void:
	if _begin_modal():
		_play_home_click()
		_show_station_guide(&"bridge")


func _return_to_bridge_route(receipt: Dictionary, advance := false) -> void:
	WechatPlatform.flush_saves()
	if not is_instance_valid(_bridge_board) or not _bridge_board.visible or _station_route == null:
		return
	var attempt: BridgeAttempt = _bridge_board.attempt
	if receipt.is_empty():
		if advance or not _bridge_board.restart_allowed():
			return
	else:
		if attempt.receipt_consumed or receipt != attempt.completion_receipt():
			return
		if not attempt.consume_receipt(str(receipt.completionId)):
			_bridge_board.receipt_save_failed()
			return
	_sync_bridge_route()
	if advance and _open_following_station_level(receipt):
		return
	_bridge_board.hide()
	_station_route.show()
	_sync_home_activity()
	if not receipt.is_empty():
		_station_route.focus_current()
		_station_route.celebrate_bridge_return(receipt)
		bridge_returned.emit(receipt)


func _open_chart_attempt(puzzle: Dictionary, latest_finished_write: int) -> int:
	var id := str(puzzle.id).trim_prefix("J").to_int()
	var attempt: ChartAttempt = ChartAttempt.new()
	var path := chart_save_dir.path_join("j%02d.cfg" % id) if not chart_save_dir.is_empty() else ""
	attempt.configure(puzzle, "jigsaw:%02d" % id, path)
	attempt.verified_play_saved.connect(_record_home_play.bind(&"chart", id))
	_chart_attempts[id] = attempt
	# Older saves have no completion timestamp. Only a verified, finished
	# board can supply a cold-start cover. Ignore later edits to unfinished replays.
	if not attempt.completion_receipt().is_empty() and FileAccess.file_exists(attempt._path):
		var written := FileAccess.get_modified_time(attempt._path)
		if written > latest_finished_write or (written == latest_finished_write and id > _chart_album_cover_id):
			latest_finished_write = written
			_chart_album_cover_id = id
	return latest_finished_write


func _open_chart_attempts() -> void:
	if not _chart_catalog.is_empty():
		return
	var catalog := load(CHART_CATALOG) as JSON
	if catalog == null:
		return
	_chart_catalog = catalog.data
	var latest_finished_write := 0
	for puzzle: Dictionary in _chart_catalog.puzzles.values():
		latest_finished_write = _open_chart_attempt(puzzle, latest_finished_write)


func _wechat_open_chart_attempts() -> bool:
	if not _chart_catalog.is_empty():
		return true
	var catalog := load(CHART_CATALOG) as JSON
	if catalog == null:
		return false
	var catalog_data: Dictionary = catalog.data
	if not await _next_load_slice():
		return false
	_chart_attempts.clear()
	_chart_album_cover_id = 0
	var latest_finished_write := 0
	var slice_start := Time.get_ticks_usec()
	for puzzle: Dictionary in catalog_data.puzzles.values():
		latest_finished_write = _open_chart_attempt(puzzle, latest_finished_write)
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	_chart_catalog = catalog_data
	return true


func _sync_chart_route() -> void:
	if _station_route == null or _station_route.station_key != &"chart":
		return
	var available := PackedInt32Array()
	var cleared := PackedInt32Array()
	var ids := _chart_attempts.keys()
	ids.sort()
	for id: int in ids:
		var attempt: ChartAttempt = _chart_attempts[id]
		available.append(id)
		if attempt.persisted_clear:
			cleared.append(id)
	_station_route.set_chart_progress(available, cleared, 0, _chart_album_cover_id)


func _prepare_chart_album() -> void:
	if _chart_album == null:
		_chart_album = load(CHART_ALBUM).new()
		_chart_album.name = "ChartAlbum"
		add_child(_chart_album)
		_chart_album.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_chart_album.closed.connect(_close_chart_album)
		_chart_album.level_requested.connect(_play_chart_from_album)
		_chart_album.menu_requested.connect(_open_station_menu)
	if is_instance_valid(_chart_board) and _chart_album.get_index() < _chart_board.get_index():
		move_child(_chart_album, _chart_board.get_index())
	elif _chart_album.get_index() > _settings.get_index():
		move_child(_chart_album, _settings.get_index())
	_chart_album.set_native_capsule(_native_capsule)
	_chart_album.set_reduced_motion(reduced_motion)
	_chart_album.configure(_chart_catalog, _station_route.confirmed_chart_levels())
	var safe := PortraitLayout.safe_area(size)
	if _chart_album.visible:
		_chart_album.fit(safe)
	else:
		_chart_album._safe = safe


func _prewarm_chart_album() -> void:
	while is_inside_tree() and _wechat_is_travelling():
		await get_tree().process_frame
	if not is_inside_tree():
		return
	var route := _station_route
	await get_tree().process_frame
	await get_tree().process_frame
	if not is_inside_tree() or not is_instance_valid(route) or route != _station_route \
			or route.station_key != &"chart" or not route.is_visible_in_tree() or _chart_album != null:
		return
	_prepare_chart_album()
	var album := _chart_album
	var step := 0
	while true:
		await get_tree().process_frame
		if not is_inside_tree() or not is_instance_valid(route) or route != _station_route \
				or not is_instance_valid(album) or album != _chart_album or album.visible \
				or not route.is_visible_in_tree():
			return
		if not album.prewarm_step(step):
			return
		step += 1


func _open_chart_album() -> void:
	if _wechat_is_travelling() or not _board_visible(_station_route) or _station_route.station_key != &"chart":
		return
	_play_home_click()
	_show_chart_collection(&"album")


func _open_chart_keepsake(postcard: bool) -> void:
	if _wechat_is_travelling() or not _board_visible(_chart_board) or _board_visible(_chart_album) or not _chart_board.motion.settled:
		return
	if _chart_attempt.completion_receipt().is_empty():
		return
	_show_chart_collection(&"postcard" if postcard else &"preview")


func _show_chart_collection(page: StringName) -> void:
	var cold := WechatPlatform.is_wechat() and _chart_album == null
	if cold:
		var route := _station_route
		var origin := route if page == &"album" else _chart_board
		if not await _wechat_begin_travel("正在前往 · 航线画册") or not await _wait_until_ready():
			return
		var prepared := await _wechat_prepare_chart_album(route)
		if not prepared or not _board_visible(origin) or origin.is_queued_for_deletion():
			await _wechat_finish_travel("chart:cancelled")
			return
	else:
		_prepare_chart_album()
	if page == &"album":
		_station_route.hide()
		_chart_album.show_album()
	else:
		var id := str(_chart_attempt.puzzle.id).trim_prefix("J").to_int()
		_chart_board.hide()
		_chart_board.release_picture_references()
		_chart_board_covered = true
		if page == &"postcard":
			_chart_album.show_postcard_from_result(id)
		else:
			_chart_album.show_preview(id, &"result")
	_sync_home_activity()
	if cold:
		await _wechat_finish_travel("chart:" + str(page))


func _wechat_prepare_chart_album(route: Control) -> bool:
	if not is_instance_valid(route) or route != _station_route or _wechat_transition.cancelled:
		return false
	var started := Time.get_ticks_msec()
	var retained: Array[Resource] = []
	var reads := {}
	var scripts: Array[String] = ["res://scenes/star-chart-puzzle/chart_art.gd",
		"res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd",
		"res://scenes/star-chart-puzzle/chart_wallpaper.gd", CHART_ALBUM]
	if not await _wechat_retain_resources(scripts, retained, reads) or not is_instance_valid(route) \
			or route != _station_route or route.is_queued_for_deletion():
		return false
	_wechat_transition.mark_target_loading()
	var setup := Time.get_ticks_msec()
	_prepare_chart_album()
	var setup_ms := Time.get_ticks_msec() - setup
	var steps: Array[int] = []
	while true:
		if not await _next_load_slice() or not is_instance_valid(route) or route != _station_route \
				or route.is_queued_for_deletion() or not is_instance_valid(_chart_album):
			return false
		var at := Time.get_ticks_msec()
		var more: bool = _chart_album.prewarm_step(steps.size())
		steps.append(Time.get_ticks_msec() - at)
		if not more:
			break
	WechatPlatform.report("chart_album_prepare", {"reads": reads, "setupMs": setup_ms,
		"stepsMs": steps, "durationMs": Time.get_ticks_msec() - started})
	return true


func _play_chart_from_album(id: int) -> void:
	if not _board_visible(_chart_album) or _chart_album.page != &"album" or _station_route.level_state(id) != &"current":
		return
	_play_home_click()
	_chart_from_album = true
	if not _open_chart_board(id):
		_chart_from_album = false


func _close_chart_album() -> void:
	if _chart_board_covered:
		if is_instance_valid(_chart_board):
			_chart_board.show()
			_chart_board.restore_picture()
		_chart_board_covered = false
	elif not _board_visible(_chart_board):
		_station_route.show()
	_sync_home_activity()


func _open_chart_board(id: int) -> bool:
	if not _chart_attempts.has(id):
		return false
	if _chart_board == null:
		var scene := load(CHART_BOARD) as PackedScene
		if scene == null:
			return false
		_chart_board = scene.instantiate() as Control
		add_child(_chart_board)
		move_child(_chart_board, _settings.get_index())
		_chart_board.back_requested.connect(_return_to_chart_route)
		_chart_board.continue_requested.connect(_return_to_chart_route.bind(true))
		_chart_board.wallpaper_requested.connect(_open_chart_keepsake.bind(false))
		_chart_board.postcard_requested.connect(_open_chart_keepsake.bind(true))
		_chart_board.ui_click_requested.connect(_play_home_click)
		_chart_board.menu_requested.connect(_open_station_menu)
		_chart_board.progress_changed.connect(_sync_chart_route)
	if not chart_save_dir.is_empty():
		var error := DirAccess.make_dir_recursive_absolute(chart_save_dir)
		if error != OK:
			push_warning("Chart save directory unavailable: %s" % error_string(error))
	_chart_attempt = _chart_attempts[id]
	# Reopen an unacknowledged completion as its stable result; an acknowledged
	# complete board begins a replay while retaining its confirmed clear.
	if _chart_attempt.completed and _chart_attempt.receipt_consumed:
		_chart_attempt.obscured = false
		_chart_attempt.drag_active = false
		_chart_attempt.begin_replay()
	if is_instance_valid(_chart_album):
		_chart_album.hide()
	_station_route.hide()
	_chart_board._effective = PortraitLayout.safe_area(size)
	_chart_board.native_capsule = _native_capsule
	_chart_board.set_reduced_motion(reduced_motion)
	_chart_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_chart_board.begin(_chart_attempt, _chart_catalog.get("finishMarks", {}),
		_chart_attempts[1].persisted_clear and _chart_attempts[2].persisted_clear)
	_chart_board.set_album_origin(_chart_from_album)
	_chart_board.show()
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_chart_board, "chart")
	return true


func _return_to_chart_route(receipt: Dictionary, advance := false) -> void:
	var started := Time.get_ticks_usec()
	WechatPlatform.flush_saves()
	if not _board_visible(_chart_board) or _board_visible(_chart_album) or _station_route == null:
		return
	if receipt.is_empty():
		if advance or not _chart_attempt.can_restart():
			return
		_chart_attempt.discard_session()
	else:
		if _chart_attempt.receipt_consumed or receipt != _chart_attempt.completion_receipt():
			return
		if not _chart_attempt.consume_receipt(str(receipt.completionId)):
			_chart_board.receipt_save_failed()
			return
		_chart_album_cover_id = str(_chart_attempt.puzzle.id).trim_prefix("J").to_int()
	_sync_chart_route()
	if advance and _open_following_station_level(receipt):
		if WechatPlatform.is_wechat():
			var opened := Time.get_ticks_usec()
			var current := _chart_attempt
			if DisplayServer.get_name() != "headless":
				await RenderingServer.frame_post_draw
			if current == _chart_attempt and _board_visible(_chart_board):
				WechatPlatform.report("chart_next_painted", {"level": current.puzzle.id,
					"openMs": (opened - started) / 1000.0,
					"firstFrameMs": (Time.get_ticks_usec() - started) / 1000.0})
		return
	_chart_board.release_picture_references()
	_chart_board.hide()
	var return_to_album := _chart_from_album and not advance
	_chart_from_album = false
	if return_to_album:
		_prepare_chart_album()
		_chart_album.show_album()
	else:
		_station_route.show()
	_sync_home_activity()
	if not receipt.is_empty():
		if receipt.firstClear and not return_to_album:
			_station_route.focus_current()
		chart_returned.emit(receipt)


func _open_signal_attempt(id: int) -> SignalAttempt:
	if not _signal_attempts.has(id):
		_signal_map_progress.erase(id)
		var opened: SignalAttempt = SignalAttempt.open(signal_save_path, id)
		opened.verified_play_saved.connect(_record_home_play.bind(&"signal", id))
		_signal_attempts[id] = opened
	return _signal_attempts[id]


func _scan_signal_attempt(id: int, from_home := false) -> void:
	# A missing file is only a map observation. Keep live attempts (including
	# unconfirmed writes), and let open() validate even a zero-byte file.
	var check_summary := from_home or _signal_map_progress.has(id)
	_signal_map_progress.erase(id)
	if _signal_attempts.has(id) or signal_save_path.is_empty():
		return
	var path: String = SignalAttempt.save_path(signal_save_path, id)
	if check_summary and _journey != null:
		var known := _journey.map_progress(&"signal", id, path)
		if not known.is_empty():
			_signal_map_progress[id] = known
			return
	if FileAccess.file_exists(path):
		_open_signal_attempt(id)


func _sync_signal_route(scan_files := true) -> void:
	if _station_route == null or _station_route.station_key != &"signal":
		return
	var cleared := PackedInt32Array()
	for id in range(1, _station_route.level_count() + 1):
		if scan_files:
			_scan_signal_attempt(id)
		var attempt: SignalAttempt = _signal_attempts.get(id)
		var known: Dictionary = _signal_map_progress.get(id, {})
		var complete: bool = attempt.persisted_clear if attempt != null else known.get("cleared", false)
		if complete:
			cleared.append(id)
	_station_route.set_progress(cleared, 0)


func _wechat_open_signal_attempts() -> bool:
	var count: int = SignalAttempt.level_count()
	if not await _next_load_slice():
		return false
	var slice_start := Time.get_ticks_usec()
	for id in range(1, count + 1):
		_scan_signal_attempt(id, true)
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	return true


func _open_signal_board(id: int) -> bool:
	if _station_route == null or _station_route.station_key != &"signal" or id < 1 or id > _station_route.level_count():
		return false
	# A prerequisite can change after the map was painted. Check it before
	# opening a replay (which may write) or adopting the next board.
	if not _signal_map_progress.is_empty():
		_sync_signal_route()
		if _station_route.level_state(id) not in [&"current", &"complete"]:
			return false
	var attempt := _open_signal_attempt(id)
	if _signal_board == null:
		var scene := load(SIGNAL_BOARD) as PackedScene
		if scene == null:
			return false
		_signal_board = scene.instantiate() as Control
		add_child(_signal_board)
		move_child(_signal_board, _settings.get_index())
		_signal_board.back_requested.connect(_return_to_signal_route)
		_signal_board.continue_requested.connect(_return_to_signal_route.bind(true))
		_signal_board.ui_click_requested.connect(_play_home_click)
		_signal_board.menu_requested.connect(_open_station_menu)
		_signal_board.progress_changed.connect(_sync_signal_route.bind(false))
	if attempt.receipt_consumed and not attempt.letter_pending and attempt.inspect().ok:
		attempt.restart()
	_station_route.hide()
	_signal_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_signal_board.set_reduced_motion(reduced_motion)
	_signal_board.set_native_capsule(_native_capsule)
	_signal_board.begin(attempt)
	_signal_board.fit(PortraitLayout.safe_area(size))
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_signal_board, "signal")
	return true


func _return_to_signal_route(receipt: Dictionary, advance := false) -> void:
	if not _board_visible(_signal_board) or _station_route == null or _station_route.station_key != &"signal":
		return
	if _signal_board.is_level_handoff_active():
		return
	WechatPlatform.flush_saves()
	var attempt: SignalAttempt = _signal_board.attempt
	if receipt.is_empty():
		if advance or attempt.letter_pending or (attempt.cleared and not attempt.receipt_consumed):
			return
		attempt.discard_session()
	else:
		if receipt != attempt.return_receipt():
			return
		if receipt.firstClear and not attempt.consume_receipt(str(receipt.completionId)):
			_signal_board.receipt_save_failed()
			return
	_sync_signal_route()
	if advance:
		var next: int = _signal_board.next_level()
		if next > 0 and _station_route.level_state(next) in [&"current", &"complete"]:
			var target := _open_signal_attempt(next)
			var open_next := _finish_signal_handoff.bind(_signal_board, _station_route, attempt, target, receipt)
			if _signal_board.start_level_handoff(target, open_next):
				return
	_show_signal_route_after_result(receipt)


func _finish_signal_handoff(board: Control, route: Control, previous: SignalAttempt,
		target: SignalAttempt, receipt: Dictionary) -> bool:
	if board != _signal_board or route != _station_route or not _board_visible(board) \
			or board.attempt != previous or not is_instance_valid(route) or route.station_key != &"signal":
		return false
	# Opening a replay can restart it. Check the exact session before any write.
	var next: int = board.next_level()
	if _signal_attempts.get(next) == target and _enter_station_level(next):
		return true
	_show_signal_route_after_result(receipt)
	return false


func _show_signal_route_after_result(receipt: Dictionary) -> void:
	_signal_board.hide()
	_station_route.show()
	_sync_home_activity()
	_signal_board.release_cache_viewports(false)
	if receipt.get("firstClear", false):
		_station_route.focus_current()
		_station_route.celebrate_signal_return(receipt)


func _open_packing() -> bool:
	_packing_direct = false
	_entry_direct = false
	if _packing_route == null:
		var scene := load(PACKING_ROUTE) as PackedScene
		if scene == null:
			return false
		var route := scene.instantiate() as Control
		route.hide()
		add_child(route)
		if not route.load_route():
			remove_child(route)
			route.queue_free()
			return false
		_packing_route = route
		move_child(_packing_route, _settings.get_index())
		_packing_route.back_requested.connect(_leave_active_route)
		_packing_route.level_activated.connect(_on_route_level_activated)
		_packing_route.level_requested.connect(_show_packing_level)
		_packing_route.menu_requested.connect(_open_packing_menu)
		var progress: Dictionary = PackingAttempt.read_progress(packing_save_path)
		_packing_cleared = progress.cleared
		_packing_resume_id = progress.resume_id
		_update_packing_progress()
		_packing_route.set_native_capsule(_native_capsule)
	_place_packing(PortraitLayout.safe_area(size))
	_on_packing = true
	_stage.hide()
	_packing_route.open(reduced_motion)
	_sync_home_activity()
	return true


func _wechat_enter_packing_route() -> bool:
	# Resolve the scene's script chain separately from its painted layers.
	# Retain these only until the actual route has taken ownership.
	var paths: Array[String] = [HomeJourney.ATTEMPT_PATHS[&"packing"],
		"res://scenes/route/route_map.gd", "res://scenes/packing/packing_route.gd"]
	var known := {}
	_wechat_motion_dependencies("res://assets/packing-route/map.tres", known, paths)
	_wechat_motion_dependencies(PACKING_ROUTE, known, paths)
	var rails := "res://wechat/packing-route-rails.png"
	if ResourceLoader.exists(rails):
		paths.append(rails)
	paths.append("res://assets/packing-route/map.tres")
	paths.append(PACKING_ROUTE)
	var retained: Array[Resource] = []
	var slice_start := Time.get_ticks_usec()
	var total_us := 0
	var longest_us := 0
	var reads := {}
	var texture_count := 0
	var max_slice := 0
	for path in paths:
		var at := Time.get_ticks_usec()
		var resource := load(path)
		if resource == null:
			return false
		retained.append(resource)
		var elapsed := Time.get_ticks_usec() - at
		reads[path.get_file()] = elapsed / 1000.0
		if resource is Texture2D:
			texture_count += 1
			total_us += elapsed
			longest_us = maxi(longest_us, elapsed)
		var slice_us := Time.get_ticks_usec() - slice_start
		max_slice = maxi(max_slice, slice_us)
		if slice_us >= (ROUTE_TEXTURE_SLICE_USEC if resource is Texture2D else PACKING_LOAD_SLICE_USEC):
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	var setup_at := Time.get_ticks_msec()
	var opened := _enter_station(&"packing")
	WechatPlatform.report("packing_route_prepare", {"reads": paths.size(), "textureMs": total_us / 1000.0,
		"attemptMs": reads["packing_attempt.gd"], "resources": reads, "textures": texture_count,
		"maxSliceMs": max_slice / 1000.0,
		"maxReadMs": longest_us / 1000.0, "setupMs": Time.get_ticks_msec() - setup_at})
	return opened


func _wechat_station_route_paths(route: StringName) -> Array[String]:
	var catalog_path := "res://assets/stations/%s.tres" % route
	var paths: Array[String] = [HomeJourney.ATTEMPT_PATHS[route]]
	var known := {}
	_wechat_motion_dependencies(STATION_ROUTE, known, paths)
	_wechat_motion_dependencies(catalog_path, known, paths)
	paths.append(STATION_ROUTE)
	paths.append(catalog_path)
	return paths


# Order the expensive preload() leaves before their consumers. Keep paths
# dynamic: a board must never pull its station pack into the startup scene.
func _wechat_board_scripts(station: StringName) -> Array[String]:
	var scripts: Array[String] = ["res://shared/gesture_paint.gd"]
	if station == &"packing":
		scripts.append_array(["res://scenes/packing/packing_board_art.gd", "res://scenes/packing/packing_gesture_paint.gd"])
		scripts.append_array(["res://scenes/packing/packing_takeoff_art.gd", "res://scenes/packing/packing_board.gd"])
		return scripts
	scripts.append("res://scenes/packing/packing_hint_channel.gd")
	match station:
		&"convoy":
			scripts.append_array(["res://scenes/starport-convoy/convoy_paint.gd", "res://scenes/starport-convoy/convoy_ceremony.gd",
				"res://scenes/starport-convoy/convoy_gesture_paint.gd", "res://scenes/starport-convoy/convoy_obstruction.gd",
				"res://scenes/starport-convoy/convoy_board.gd"])
		&"signal":
			scripts.append_array(["res://scenes/star-letter-weaving/signal_board_art.gd", "res://scenes/star-letter-weaving/signal_read_ceremony.gd",
				"res://scenes/star-letter-weaving/signal_board_cache.gd", "res://scenes/star-letter-weaving/signal_level_handoff.gd",
				"res://scenes/star-letter-weaving/signal_gesture_paint.gd",
				"res://scenes/star-letter-weaving/signal_board_view.gd",
				"res://scenes/star-letter-weaving/signal_board.gd"])
		&"chart":
			scripts.append_array(["res://scenes/star-chart-puzzle/chart_art.gd", "res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd",
				"res://scenes/star-chart-puzzle/chart_board_paint.gd", "res://scenes/star-chart-puzzle/chart_ceremony.gd",
				"res://scenes/star-chart-puzzle/chart_gesture_paint.gd", "res://scenes/star-chart-puzzle/chart_board.gd"])
		_:
			return []
	return scripts


func _wechat_station_board_paths(station: StringName, id: int) -> Array[String]:
	var scene_path := ""
	if (station == &"chart" and is_instance_valid(_chart_board)) or (station == &"signal" and is_instance_valid(_signal_board)) \
			or (station == &"bridge" and is_instance_valid(_bridge_board)) or (station == &"convoy" and is_instance_valid(_convoy_board)):
		return []
	var candidates: Array[String] = []
	if station == &"chart":
		scene_path = CHART_BOARD
		for key in ["observatory_desk_clean", "chart_empty_well", "chart_brass_frame", "goal_paper_card",
			"tray_linen_inlay", "tray_box_frame", "tray_plaque_brass", "lamp_body", "desk_lamp_glow", "lamp_wick",
			"paper_small_button", "return_teal_idle", "rotate_enamel_idle", "rotate_enamel_pressed"]:
			candidates.append("res://assets/chart-play/" + key + ".png")
	elif station == &"signal":
		scene_path = SIGNAL_BOARD
		candidates.assign(["res://assets/signal-play/envelope-emblem.jpg", "res://assets/signal-play/read-night-stars.jpg"])
		for key in ["workbench_clean", "signal_card_face", "symbol-0-moon", "symbol-1-sun", "symbol-2-star",
			"symbol-3-waves", "symbol-4-leaf", "symbol-5-diamond", "tool-undo", "tool-hint", "tool-read"]:
			candidates.append("res://assets/signal-play/" + key + ".png")
	elif station == &"bridge":
		scene_path = BRIDGE_BOARD
		for key in ["bridge_canyon_workshop", "canal_water_shimmer", "bridge_lantern_glow", "bridge_emblem",
			"bridge_pass_seal", "bridge_skiff_iso", "bridge_steam_puff", "feedback_paper", "observation_rail", "observation_thumb"]:
			candidates.append("res://assets/bridge-play/" + key + ".png")
		for key in ["goal_paper_card", "tray_box_frame", "tray_linen_inlay", "tray_plaque_brass", "paper_small_button",
			"return_teal_idle", "return_teal_pressed", "chart_star_glow", "chart_sparkle", "chart_sheen_sweep"]:
			candidates.append("res://assets/chart-play/" + key + ".png")
		for key in ["leather-base", "leather-tool", "leather-tool-pressed", "leather-tool-disabled", "tool-undo", "tool-hint"]:
			candidates.append("res://assets/signal-play/" + key + ".png")
	elif station == &"convoy":
		scene_path = CONVOY_BOARD
		for key in ["convoy_yard_workshop@2x", "convoy_water_shimmer@2x", "convoy_lantern_glow@2x",
			"convoy_board_stone@2x", "convoy_crate@2x", "convoy_exit_gate@2x"]:
			candidates.append("res://assets/convoy-play/" + key + ".png")
		for identity in ["mint", "coral", "nebula"]:
			candidates.append("res://assets/convoy-play/convoy_cart_%s@2x.png" % identity)
		candidates.assign(candidates + [
			"res://assets/chart-play/goal_paper_card.png", "res://assets/chart-play/return_teal_idle.png",
			"res://assets/signal-play/leather-base.png", "res://assets/signal-play/leather-tool-disabled.png",
			"res://assets/signal-play/tool-undo.png", "res://assets/signal-play/tool-hint.png"])
		# Normal entry keeps no result sprites. A pending receipt goes directly
		# to the ceremony, so keep its reads under the travel cover.
		var attempt: ConvoyAttempt = _convoy_attempts.get(id)
		if (attempt != null and attempt.completed and not attempt.receipt_consumed) or _convoy_released_progress.has(id):
			candidates.append_array(["res://assets/convoy-play/convoy_dispatch_track@2x.png",
				"res://assets/convoy-play/convoy_dispatch_seal@2x.png", "res://assets/chart-play/chart_star_glow.png",
				"res://assets/chart-play/chart_sparkle.png", "res://assets/bridge-play/bridge_steam_puff.png"])
			for identity in ["mint", "coral", "nebula"]:
				candidates.append("res://assets/convoy-play/convoy_cart_%s_happy@2x.png" % identity)
	else:
		return []
	var paths: Array[String] = []
	var known := {}
	_wechat_motion_dependencies(scene_path, known, paths)
	for path: String in candidates:
		if not known.has(path) and ResourceLoader.exists(path):
			known[path] = true
			paths.append(path)
	paths.append_array(_wechat_board_scripts(station))
	paths.append(scene_path)
	return paths


# The caller keeps the resources alive until the route or board takes over.
# An already warm board has no paths, which is a successful preparation.
func _wechat_retain_resources(paths: Array[String], retained: Array[Resource], reads: Dictionary) -> bool:
	var slice_start := Time.get_ticks_usec()
	for path: String in paths:
		if _wechat_transition.cancelled:
			return false
		var started := Time.get_ticks_msec()
		var resource := load(path)
		var duration := Time.get_ticks_msec() - started
		if path.get_extension() in ["gd", "tscn", "tres"]:
			reads[path.get_file()] = duration
		else:
			reads["textureMs"] = int(reads.get("textureMs", 0)) + duration
			reads["maxTextureMs"] = maxi(int(reads.get("maxTextureMs", 0)), duration)
		if resource != null:
			retained.append(resource)
		elif path.ends_with(".gd") or path.ends_with(".tscn"):
			return false
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice():
				return false
			slice_start = Time.get_ticks_usec()
	return not _wechat_transition.cancelled


func _wechat_prepare_station_board(station: StringName, id: int, retained: Array[Resource], reads: Dictionary) -> bool:
	if not await _wechat_retain_resources(_wechat_station_board_paths(station, id), retained, reads):
		return false
	if station == &"chart" and _chart_attempts.has(id):
		var puzzle: Dictionary = _chart_attempts[id].puzzle
		var picture_path := "res://assets/chart-play/" + str(puzzle.get("image", ""))
		if not puzzle.is_empty() and ResourceLoader.exists(picture_path):
			if not await _next_load_slice() or _wechat_transition.cancelled:
				return false
			var started := Time.get_ticks_msec()
			retained.append(load(picture_path))
			reads["pictureMs"] = Time.get_ticks_msec() - started
			return await _next_load_slice() and not _wechat_transition.cancelled
	return true


func _wechat_enter_station_route(route: StringName) -> bool:
	var retained: Array[Resource] = []
	var reads := {}
	var started := Time.get_ticks_msec()
	if not await _wechat_retain_resources(_wechat_station_route_paths(route), retained, reads):
		return false
	var loaded := Time.get_ticks_msec()
	if route == &"chart":
		if not await _wechat_open_chart_attempts():
			return false
		if _chart_album_cover_id > 0:
			# Decode the visible keepsake cover in its own covered frame. The route
			# retains the same cached resource when _refresh_album_cover() runs.
			if not await _next_load_slice():
				return false
			var puzzle: Dictionary = _chart_catalog.puzzles.get("J%02d" % _chart_album_cover_id, {})
			if not puzzle.is_empty():
				retained.append(load("res://assets/chart-play/" + str(puzzle.image)))
				if not await _next_load_slice():
					return false
	if route == &"signal":
		if not await _wechat_open_signal_attempts():
			return false
	if route == &"bridge":
		if not await _wechat_open_bridge_attempts():
			return false
	if route == &"convoy":
		if not await _wechat_open_convoy_attempts():
			return false
	var prepared := Time.get_ticks_msec()
	var entered := _enter_station(route, route in [&"convoy", &"signal"])
	var timing := {"station": str(route), "reads": reads, "loadMs": loaded - started,
		"progressMs": prepared - loaded, "setupMs": Time.get_ticks_msec() - prepared, "entered": entered}
	if route == &"convoy":
		timing.liveAttempts = _convoy_attempts.size()
		timing.mapSummaries = _convoy_released_progress.size()
	elif route == &"signal":
		timing.liveAttempts = _signal_attempts.size()
		timing.mapSummaries = _signal_map_progress.size()
	WechatPlatform.report("station_route_prepare", timing)
	return entered


func _place_packing(safe: Rect2) -> void:
	var unit := _route_unit(safe)
	if is_instance_valid(_packing_route):
		_packing_route.fit(safe, unit)
	if is_instance_valid(_packing_board):
		_packing_board.fit(safe, unit)


func _route_unit(safe: Rect2) -> float:
	return NavKeys.route_unit(self, safe)


func _leave_packing() -> void:
	if WechatPlatform.is_wechat():
		_wechat_return_home(_close_packing)
		return
	_change_route(_close_packing)


func _close_packing() -> void:
	_autonomous_request_id += 1
	_home_selection = &""
	_refresh_journey_station(&"packing")
	_on_packing = false
	_packing_auto_advanced = false
	if WechatPlatform.is_wechat():
		_release_wechat_station()
	else:
		_packing_route.hide()
	_stage.show()
	_sync_home_activity()


func _show_packing_level(id: int) -> void:
	if _route_transition != null or _modal_open or _wechat_is_travelling():
		return
	_packing_direct = false
	if WechatPlatform.is_wechat():
		_wechat_show_packing_level(id)
		return
	var state: StringName = _packing_route.level_state(id)
	if state == &"current" or state == &"complete":
		_show_packing_board(id, state == &"complete")


func _wechat_show_packing_level(id: int) -> void:
	if not _board_visible(_packing_route) or _packing_route.level_state(id) not in [&"current", &"complete"]:
		return
	var route_id := _packing_route.get_instance_id()
	if not await _wechat_begin_travel("正在进入 · 第 %d 关" % id) or not await _wait_until_ready():
		return
	var mounted := false
	if not _wechat_transition.cancelled:
		mounted = await WechatPlatform.mount(&"packing-board", _wechat_transition)
	if not await _wait_until_ready():
		return
	var cancelled: bool = _wechat_transition.cancelled
	if mounted and not cancelled:
		_wechat_transition.mark_target_loading()
		if not await _wechat_next_paint():
			return
		if _wechat_packing_route_active(route_id):
			var state: StringName = _packing_route.level_state(id)
			if state == &"current" or state == &"complete":
				await _show_packing_board(id, state == &"complete")
	var destination := "level:%d" % id if _board_visible(_packing_board) else "station:packing"
	if not await _wechat_finish_travel(destination):
		return
	if not mounted and not cancelled and _wechat_packing_route_active(route_id) and _begin_modal():
		_settings.open_notice("第 %d 关" % id, "盘面载入失败，可重新选关。")
		_place_settings(PortraitLayout.safe_area(size))


func _wechat_packing_route_active(route_id: int, continuing := false) -> bool:
	if _packing_direct:
		return _on_packing and route_id == _direct_request_id and not is_queued_for_deletion()
	return _on_packing and is_instance_valid(_packing_route) and _packing_route.get_instance_id() == route_id \
		and (_packing_route.is_visible_in_tree() or (continuing and _board_visible(_packing_board))) \
		and not _packing_route.is_queued_for_deletion()


func _show_packing_board(id: int, replay: bool, continuing := false) -> void:
	if not _on_packing or (not _packing_direct and not is_instance_valid(_packing_route)):
		return
	var route_id := _direct_request_id if _packing_direct else _packing_route.get_instance_id()
	if _packing_board == null:
		if WechatPlatform.is_wechat():
			if not await _wechat_prepare_packing_board(route_id):
				return
			# These scripts are independent cold-load costs. Holding them until
			# the PackedScene loads keeps Godot from parsing them in one frame.
			var dependencies: Array[Resource] = []
			var reads := {}
			var scene_ms := 0
			var slice_start := Time.get_ticks_usec()
			for path in _wechat_board_scripts(&"packing"):
				var started := Time.get_ticks_msec()
				var script := load(path)
				if script == null:
					return
				dependencies.append(script)
				var duration := Time.get_ticks_msec() - started
				reads[path.get_file()] = duration
				scene_ms += duration
				if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
					if not await _next_load_slice() or not _wechat_packing_route_active(route_id):
						return
					slice_start = Time.get_ticks_usec()
			var scene_at := Time.get_ticks_msec()
			var scene := load(PACKING_BOARD) as PackedScene
			var remaining := Time.get_ticks_msec() - scene_at
			reads["boardSceneMs"] = remaining
			scene_ms += remaining
			# The controller already yielded on a cold load. Only give the
			# remaining scene its own frame if it actually spent the budget.
			if scene == null:
				return
			if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC and not await _next_load_slice():
				return
			if not _wechat_packing_route_active(route_id):
				return
			var attach_at := Time.get_ticks_msec()
			var board := scene.instantiate() as Control
			board.hide()
			add_child(board)
			WechatPlatform.report("packing_scene_attach", {"sceneMs": scene_ms, "reads": reads,
				"attachMs": Time.get_ticks_msec() - attach_at})
			if not await _next_frame() or not _wechat_packing_route_active(route_id):
				board.queue_free()
				return
			_packing_board = board
		else:
			var scene := load(PACKING_BOARD) as PackedScene
			if scene == null:
				return
			_packing_board = scene.instantiate() as Control
			add_child(_packing_board)
		if _packing_direct:
			# The startup layer must cover the prepared board until input handoff.
			move_child(_packing_board, _stage.get_index())
		else:
			move_child(_packing_board, _settings.get_index())
		_packing_board.set_sound_enabled(_preferences.enabled(&"sound"))
		_packing_board.set_reduced_motion(reduced_motion)
		_packing_board.ui_click_requested.connect(_play_home_click)
		_packing_board.menu_requested.connect(_open_packing_menu)
		_packing_board.manual_return_requested.connect(func(): _manual_packing_return = _packing_direct)
		_packing_board.dock_cue_shown.connect(func(): _direct_dock_cue_shown = true)
		_packing_board.back_requested.connect(_return_to_packing_route)
		_packing_board.continue_requested.connect(_continue_packing_level)
		_packing_board.progress_changed.connect(_update_packing_progress)
		_packing_board.set_native_capsule(_native_capsule)
	var attempt_started := Time.get_ticks_usec()
	var next_attempt := _packing_attempt
	if next_attempt == null or int(next_attempt.level.id) != id:
		next_attempt = PackingAttempt.new(packing_save_path, id, null,
			_packing_attempt if continuing and WechatPlatform.is_wechat() else null)
		next_attempt.verified_play_saved.connect(_record_home_play.bind(&"packing", id))
	if WechatPlatform.is_wechat():
		var warm_started := Time.get_ticks_usec()
		var atlas_hits: int = _packing_board.wechat_begin_fabric(next_attempt, continuing)
		var pending: int = _packing_board.wechat_pending_fabric()
		var queued := Time.get_ticks_usec()
		var longest := 0
		var yields := 0
		# Never stack an expensive save validation and the first decode.
		# An already warm board can still commit without an extra frame.
		var split_start := pending > 0 and queued - attempt_started >= PACKING_LOAD_SLICE_USEC
		if split_start:
			if not await _next_load_slice() or not _wechat_packing_route_active(route_id, continuing):
				return
			yields += 1
		var slice_start := Time.get_ticks_usec()
		var longest_slice := 0
		var ready := pending == 0
		while not ready:
			var step_at := Time.get_ticks_usec()
			ready = _packing_board.wechat_step_fabric()
			longest = maxi(longest, Time.get_ticks_usec() - step_at)
			var slice_us := Time.get_ticks_usec() - slice_start
			longest_slice = maxi(longest_slice, slice_us)
			if ready or slice_us < PACKING_LOAD_SLICE_USEC:
				continue
			yields += 1
			if not await _next_load_slice() \
					or not _wechat_packing_route_active(route_id, continuing):
				return
			slice_start = Time.get_ticks_usec()
		WechatPlatform.report("packing_orientation_warm", {"durationMs": (Time.get_ticks_usec() - warm_started) / 1000.0,
			"attemptMs": (warm_started - attempt_started) / 1000.0, "queueMs": (queued - warm_started) / 1000.0,
			"pendingAtlases": pending, "splitStart": split_start, "maxStepMs": longest / 1000.0,
			"maxSliceMs": longest_slice / 1000.0, "reusedAtlases": atlas_hits, "yieldedFrames": yields})
		if not await _wait_until_ready() or not _wechat_packing_route_active(route_id, continuing):
			return
	# Capture the source receipt before beginning the destination resets it.
	var from_first_p03 := _packing_direct and continuing and id == 4 and _packing_attempt != null \
			and int(_packing_attempt.level.id) == 3 and _packing_return == PackingReturn.FIRST_CLEAR
	_packing_attempt = next_attempt
	_packing_board.begin(_packing_attempt)
	_packing_board.set_direct_dock(_packing_direct, from_first_p03, _direct_dock_cue_shown)
	if WechatPlatform.is_wechat() and continuing:
		# The old reduced-motion frame may still draw its partners while warming.
		# Prune those atlases only after the board switches, without yielding.
		var carried: int = _packing_board.wechat_commit_fabric()
		if carried > 0:
			WechatPlatform.report("packing_atlas_carried", {"level": id, "textureBytes": carried})
	_place_packing(PortraitLayout.safe_area(size))
	if replay:
		_packing_board.show_replay_notice()
	_packing_return = PackingReturn.NONE
	_packing_auto_advanced = continuing
	if is_instance_valid(_packing_route):
		_packing_route.hide()
	_on_packing = true
	_packing_board.show()
	_sync_home_activity()
	if WechatPlatform.is_wechat() and not _direct_preparing:
		_sample_wechat_station.call_deferred(_packing_board, "packing")


func _continue_packing_level() -> void:
	if _packing_continuing or not _board_visible(_packing_board) or _route_transition != null or _modal_open \
			or _wechat_is_travelling() or _paused or not _focused:
		return
	if not _packing_attempt.is_full() or not _packing_attempt.persisted_clear:
		return
	var next: int = _packing_board.next_level()
	if next == 0:
		_return_to_packing_route()
		return
	_update_packing_progress()
	_packing_continuing = true
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		await _wechat_continue_packing_level(next)
	else:
		_show_packing_board(next, next in _packing_cleared, true)
	_packing_continuing = false
	if is_inside_tree() and not is_queued_for_deletion():
		_sync_home_activity()


func _wechat_continue_packing_level(id: int) -> void:
	var source := _packing_attempt
	var route_id := _direct_request_id if _packing_direct else _packing_route.get_instance_id()
	var started := Time.get_ticks_usec()
	# This station and board are already mounted. Keep the departed/faded frame
	# visible while warming new partner poses; never insert a travel/loading page.
	if not WechatPlatform.flush_saves():
		WechatPlatform.report("packing_continue_save_failed", {"level": int(source.level.id)})
		_packing_board.cancel_takeoff()
		_packing_board.wechat_begin_fabric(source)
		return
	var flush_us := Time.get_ticks_usec() - started
	if flush_us >= PACKING_LOAD_SLICE_USEC and not await _next_load_slice():
		return
	if not await _wait_until_ready():
		return
	if _wechat_packing_route_active(route_id, true) and _packing_attempt == source:
		await _show_packing_board(id, id in _packing_cleared, true)
	if not is_inside_tree() or is_queued_for_deletion() or _packing_attempt == source:
		return
	# Do not wait an extra process frame after drawing: the board is now still,
	# so the host may pace that frame at its idle rate while input stays locked.
	_packing_board.queue_redraw()
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	if not is_inside_tree() or is_queued_for_deletion():
		return
	WechatPlatform.report("packing_next_painted", {"level": id,
		"durationMs": (Time.get_ticks_usec() - started) / 1000.0, "flushMs": flush_us / 1000.0, "covered": false})


func _return_to_packing_route() -> void:
	var manual := _manual_packing_return
	_manual_packing_return = false
	if _packing_continuing:
		return
	if _packing_direct:
		_return_direct_home(manual)
		return
	if WechatPlatform.is_wechat():
		await _wechat_return_to_packing_route()
		return
	if not _packing_board.visible:
		return
	var completed := _packing_return
	_packing_return = PackingReturn.NONE
	var auto_advanced := _packing_auto_advanced
	_packing_auto_advanced = false
	_packing_board.hide()
	_packing_board.cancel_takeoff()
	_packing_attempt.discard_session()
	_packing_route.show()
	_sync_home_activity()
	if completed != PackingReturn.NONE:
		_packing_route.celebrate_return(int(_packing_attempt.level.id), completed == PackingReturn.FIRST_CLEAR)
	elif auto_advanced:
		_packing_route.focus_current()


func _return_direct_home(manual := false) -> void:
	if not _board_visible(_packing_board) or _route_transition != null or _modal_open or _wechat_is_travelling() or _return_locked:
		return
	_packing_board.cancel_first_arrival()
	if WechatPlatform.is_wechat():
		_wechat_return_direct_home(manual)
	elif manual and not reduced_motion:
		_return_locked = true
		_sync_home_activity()
		_close_direct_home()
		_begin_first_return(false)
	else:
		_change_route(_close_direct_home)


func _retire_direct_board() -> void:
	if is_instance_valid(_packing_board):
		_packing_board.hide()
		_packing_board.cancel_takeoff()
	if _packing_attempt != null:
		_packing_attempt.discard_session()


func _close_direct_home() -> void:
	# Native keeps the actual, inactive source under Stage until fully covered.
	if not _return_locked:
		_retire_direct_board()
	_packing_continuing = false
	_packing_auto_advanced = false
	_on_packing = false
	if WechatPlatform.is_wechat() and is_instance_valid(_packing_board):
		_packing_board.queue_free()
		_packing_board = null
	_show_home()


func _begin_first_return(covered: bool) -> void:
	_return_active = true
	_return_locked = true
	_first_return.play(&"first_return")
	_first_return.seek(0.08 if covered else 0.0, true)
	_sync_home_activity()


func _apply_home_camera(fit: Transform2D) -> void:
	var zoom := 1.0
	if _return_active:
		zoom += 0.08 * (1.0 - smoothstep(0.08, 0.32, _return_time))
	_stage.scale = fit.get_scale() * zoom
	_stage.position = fit.origin - _stage.size * Vector2(0.35, 0.71) * fit.get_scale() * (zoom - 1.0)


func _sample_first_return(t: float) -> void:
	_return_time = t
	if _return_locked:
		var safe := PortraitLayout.safe_area(size)
		_apply_home_camera(PortraitLayout.fit(size, safe))
		_place_home_menu(safe)
		if _wechat_is_travelling():
			_wechat_transition.reveal_home(smoothstep(0.08, 0.30, t))
		elif _board_visible(_packing_board):
			# Water and window shaders replace opaque pixels, ignoring parent alpha.
			# Blend the dock first, then start the live layers over a solid base.
			_home.motion.visible = t >= 0.26
			_stage.modulate = Color(1.0, 0.92, 0.82, 0.0).lerp(Color.WHITE, smoothstep(0.06, 0.26, t))
			if t >= 0.26:
				_retire_direct_board()
	var packing := 0.94 * smoothstep(0.24, 0.32, t) + 0.06 * smoothstep(0.32, 0.38, t)
	var others := 0.80 * smoothstep(0.26, 0.32, t) + 0.20 * smoothstep(0.32, 0.46, t)
	_home.set_return_reveal(packing, others)
	if _return_locked and t >= 0.32:
		_return_locked = false
		_restore_route_input()


func _finish_first_return(_animation := &"") -> void:
	if not _return_active:
		return
	_first_return.stop(true)
	_sample_first_return(0.46)
	_return_active = false


func _wechat_return_direct_home(manual := false) -> void:
	var travel := _travel_generation + 1
	_direct_travel = travel
	if not await _wechat_begin_travel("正在返回 · 大厅", false) or not _owns_direct_travel(travel):
		return
	_wechat_transition.mark_target_loading()
	WechatPlatform.flush_saves()
	if not await _next_frame() or not _owns_direct_travel(travel):
		return
	_close_direct_home()
	var request := _direct_request_id
	for frame in 2:
		if not await _next_frame() or not _owns_direct_travel(travel):
			return
	if not manual:
		await _load_wechat_motion(false, true)
		if _owns_direct_travel(travel):
			await _wechat_finish_travel("return:home")
		return
	# A loader may yield or return early when another load owns the slot.
	# Bound the foreground wait independently of the loader's coroutine.
	_load_wechat_motion(false, true)
	var elapsed := 0.0
	while _return_target_valid(request, travel):
		if not _paused and _focused and not _folded:
			if not _wechat_motion_loading and is_instance_valid(_home.motion):
				break
			elapsed += get_process_delta_time()
			if elapsed >= TIMEOUT:
				_invalidate_motion_load()
				WechatPlatform.report("home_motion_timeout")
				break
		if not await _next_frame():
			return
	if not _return_target_valid(request, travel) or not await _wechat_next_paint() or not _return_target_valid(request, travel):
		if _owns_direct_travel(travel):
			_invalidate_motion_load()
			_wechat_transition.reveal_home(1.0)
			_restore_route_input()
		return
	WechatPlatform.report("travel_target_painted", {"destination": "return:home", "covered": _wechat_transition.visible})
	if not _wechat_motion_loading and is_instance_valid(_home.motion) and not reduced_motion:
		_begin_first_return(true)
	else:
		_wechat_transition.reveal_home(1.0)
		_restore_route_input()


func _owns_direct_travel(travel: int) -> bool:
	return travel == _travel_generation and _wechat_is_travelling()


func _return_target_valid(request: int, travel: int) -> bool:
	return _owns_direct_travel(travel) and request == _direct_request_id and _stage.visible \
		and is_instance_valid(_home) and _home.visible and not _on_packing and _station_route == null


func _wechat_return_to_packing_route() -> void:
	if not _board_visible(_packing_board) or _wechat_is_travelling():
		return
	if not await _wechat_begin_travel("正在返回 · 船舱航线", false):
		return
	_wechat_transition.mark_target_loading()
	WechatPlatform.flush_saves()
	if not await _next_frame():
		return
	var completed := _packing_return
	var level := int(_packing_attempt.level.id)
	_packing_return = PackingReturn.NONE
	var auto_advanced := _packing_auto_advanced
	_packing_auto_advanced = false
	_packing_board.hide()
	_packing_board.cancel_takeoff()
	var parked_atlas_bytes: int = _packing_board.wechat_park_fabric()
	_packing_attempt.discard_session()
	_packing_board.queue_free()
	_packing_board = null
	if not await _next_frame():
		return
	if not await _next_frame():
		return
	_packing_route.show()
	if completed == PackingReturn.NONE and auto_advanced:
		_packing_route.focus_current()
	if not await _wechat_finish_travel("return:packing"):
		return
	WechatPlatform.scene_memory("packing_return_route")
	WechatPlatform.report("packing_atlas_parked", {"textureBytes": parked_atlas_bytes})
	if completed != PackingReturn.NONE and _on_packing and _packing_route.visible:
		_packing_route.celebrate_return(level, completed == PackingReturn.FIRST_CLEAR)


func _update_packing_progress() -> void:
	if _packing_attempt != null:
		var id := int(_packing_attempt.level.id)
		if _packing_attempt.persisted_clear:
			var first_clear := id not in _packing_cleared
			if first_clear:
				_packing_cleared.append(id)
			if _board_visible(_packing_board) and _packing_attempt.is_full() and _packing_return == PackingReturn.NONE:
				_packing_return = PackingReturn.FIRST_CLEAR if first_clear else PackingReturn.REPLAY
			if _packing_resume_id == id:
				_packing_resume_id = 0
	if is_instance_valid(_packing_route):
		_packing_route.set_progress(_packing_cleared, _packing_resume_id)


func _open_packing_menu() -> void:
	if _begin_modal():
		_play_home_click()
		_show_packing_menu()


func _show_packing_menu() -> void:
	if is_instance_valid(_packing_route) and _packing_route.visible:
		_settings.open_route(_preference_values(), _forced_reduction)
	else:
		_settings.open_board(_preference_values(), _forced_reduction)
	_place_settings(PortraitLayout.safe_area(size))


func _open_station_menu() -> void:
	if _begin_modal():
		_play_home_click()
		_show_station_menu()


func _show_station_menu() -> void:
	if ((_board_visible(_chart_board) and _chart_board.restart_allowed())
		or (_board_visible(_bridge_board) and _bridge_board.restart_allowed())
		or _convoy_restart_allowed()):
		_settings.open_board(_preference_values(), _forced_reduction)
	else:
		_settings.open_route(_preference_values(), _forced_reduction)
	_place_settings(PortraitLayout.safe_area(size))


func _show_station_guide(key: StringName) -> void:
	if _station_guide == null:
		var scene := load(STATION_GUIDE) as PackedScene
		if scene != null:
			_station_guide = scene.instantiate()
			add_child(_station_guide)
			_station_guide.page_turned.connect(_play_home_click.bind(preload("res://assets/chart-play/chart_page.wav")))
			_station_guide.dismiss_requested.connect(_dismiss_panel)
	var safe := PortraitLayout.safe_area(size)
	if _station_guide != null and _station_guide.open_guide(key):
		_settings.hide()
		_fit_station_guide(safe)
	else:
		_settings.open_notice("玩法说明", "说明暂未载入")
		_place_settings(safe)


func _fit_station_guide(safe: Rect2) -> void:
	# The bridge and convoy guides have their own full-width leather footer.
	var bridge_in_play := is_instance_valid(_bridge_board) and _bridge_board.visible
	_station_guide.fit(safe, _route_unit(safe), _settings.return_game_width(), bridge_in_play or _convoy_is_open())


func _open_direct_packing_guide() -> void:
	_direct_guide_request_id += 1
	var request := _direct_guide_request_id
	var attempt := _packing_attempt
	var mounted := await WechatPlatform.mount(&"packing")
	if request != _direct_guide_request_id or attempt != _packing_attempt or not _modal_open \
			or not _board_visible(_packing_board) or not is_inside_tree():
		return
	if mounted:
		_show_station_guide(&"packing")
	else:
		_settings.open_notice("玩法说明", "说明暂未载入")
		_place_settings(PortraitLayout.safe_area(size))
	_play_home_click()


func _game_menu_action(action: StringName) -> void:
	if not _modal_open or _paused or not _focused or _folded or not _settings.action_available(action):
		return
	if action != &"rules":
		_direct_guide_request_id += 1
	match action:
		&"resume":
			_close_panel()
		&"rules":
			if _on_packing and _board_visible(_packing_board) and int(_packing_attempt.level.id) == 1:
				_packing_board.show_rules()
				_close_panel()
			elif _packing_direct and WechatPlatform.is_wechat():
				await _open_direct_packing_guide()
				return
			else:
				_show_station_guide(&"packing" if _on_packing else _station_route.station_key)
		&"restart":
			if _board_visible(_packing_board):
				_settings.open_restart(int(_packing_attempt.level.id), _packing_attempt.placed_count(), _packing_attempt.poses.size())
				_place_settings(PortraitLayout.safe_area(size))
			elif _board_visible(_chart_board) and _chart_board.restart_allowed():
				_settings.open_chart_restart(str(_chart_attempt.puzzle.id), _chart_attempt.placed.size(), _chart_attempt.puzzle.pieces.size())
				_place_settings(PortraitLayout.safe_area(size))
			elif _board_visible(_bridge_board) and _bridge_board.restart_allowed():
				_bridge_board.restart()
				_close_panel()
			elif _convoy_restart_allowed():
				_convoy_board.restart()
				_close_panel()
			else:
				return
		&"restart_cancel":
			if _on_packing:
				_show_packing_menu()
			else:
				_show_station_menu()
		&"restart_confirm":
			if _board_visible(_packing_board):
				_packing_board.restart()
			elif _board_visible(_chart_board) and _chart_board.restart_allowed():
				_chart_board.restart()
			else:
				return
			_close_panel()
		_:
			return
	_play_home_click()


func _back_from_packing() -> void:
	if _board_visible(_packing_board):
		_packing_board.request_back()
	else:
		_leave_active_route()


func _input(event: InputEvent) -> void:
	if _synthesizing_touch_cancel:
		return
	if _folded or _paused or not _focused or _return_locked or _route_transition != null:
		get_viewport().set_input_as_handled()
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_active_touches[event.index] = true
		else:
			_active_touches.erase(event.index)


func _cancel_active_touches() -> void:
	if not is_node_ready() or _active_touches.is_empty():
		_active_touches.clear()
		return
	var viewport := get_viewport()
	if viewport == null:
		_active_touches.clear()
		return
	var indices := _active_touches.keys()
	_active_touches.clear()
	_synthesizing_touch_cancel = true
	for index: int in indices:
		# Release BaseButton touch_index and Viewport touch_focus so a later finger works on its first tap.
		var cancel := InputEventScreenTouch.new()
		cancel.index = index
		cancel.pressed = false
		cancel.canceled = true
		cancel.position = Vector2(-10000.0, -10000.0)
		viewport.push_input(cancel, true)
	_synthesizing_touch_cancel = false


func _unhandled_input(event: InputEvent) -> void:
	if _folded or _paused or not _focused:
		return
	if (_direct_preparing or _direct_failure) and event.is_action_pressed(&"ui_cancel"):
		get_viewport().set_input_as_handled()
		_return_direct_failure_home()
		return
	if (_on_packing or _station_route != null) and not _modal_open and event.is_action_pressed(&"ui_cancel"):
		get_viewport().set_input_as_handled()
		_back_from_route()


func _back_from_route() -> void:
	if _board_visible(_chart_album):
		_chart_album.request_back()
	elif _convoy_is_open():
		_convoy_board.request_user_back()
	elif is_instance_valid(_bridge_board) and _bridge_board.visible:
		_bridge_board.request_user_back()
	elif is_instance_valid(_chart_board) and _chart_board.visible:
		_chart_board.request_back()
	elif is_instance_valid(_signal_board) and _signal_board.visible:
		_signal_board.request_back()
	elif _station_route != null:
		_leave_active_route()
	else:
		_back_from_packing()


func _begin_modal() -> bool:
	if _return_locked or _folded or _phase != Phase.HOME or _route_transition != null or _modal_open or _packing_continuing or _paused or not _focused:
		return false
	_finish_first_return()
	_modal_open = true
	_sync_go_back_policy()
	_sync_home_activity()
	return true


func _dismiss_panel() -> void:
	if _modal_open and not _paused and _focused and not _folded:
		_play_home_click()
		_close_panel()


func _close_panel() -> void:
	_direct_guide_request_id += 1
	_settings.hide()
	if is_instance_valid(_station_guide) and _station_guide.visible:
		_station_guide.close()
	_modal_open = false
	_sync_go_back_policy()
	_sync_home_activity()


func _restore_after_return() -> void:
	if not is_inside_tree() or is_queued_for_deletion():
		return
	if _board_visible(_packing_board):
		_retire_direct_board()
	if is_instance_valid(_home.motion):
		_home.motion.show()
	_home.set_return_reveal()
	_place_stage()
	_restore_route_input()


func _exit_tree() -> void:
	if _owns_direct_travel(_direct_travel):
		_travel_generation += 1
		_invalidate_motion_load()
		if not _return_active:
			tree_entered.connect(_restore_route_input, CONNECT_ONE_SHOT | CONNECT_DEFERRED)
	if _return_active:
		# Descendants are already detached. Defer viewport-dependent layout.
		_first_return.stop(true)
		_return_active = false
		_return_locked = false
		_stage.modulate = Color.WHITE
		tree_entered.connect(_restore_after_return, CONNECT_ONE_SHOT | CONNECT_DEFERRED)
	if _wechat_is_travelling():
		_wechat_transition.hide()
		_wechat_transition.transitioning = false
	elif _route_transition != null:
		var retired := _route_transition
		_route_transition = null
		retired.cancel()
		_shade.hide()
		_shade.color.a = 0.0
		# A detached Boot may be attached again without another _ready().
		tree_entered.connect(_restore_route_input, CONNECT_ONE_SHOT | CONNECT_DEFERRED)
	if _go_back_claimed:
		_go_back_claimed = false
		get_tree().quit_on_go_back = _quit_from_home


func _apply_preferences() -> void:
	reduced_motion = _forced_reduction or _preferences.enabled(&"reduced_motion")
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"Music"), not _preferences.enabled(&"music"))
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"SFX"), not _preferences.enabled(&"sound"))
	WechatPlatform.set_audio_preference("Music", _preferences.enabled(&"music"))
	WechatPlatform.set_audio_preference("SFX", _preferences.enabled(&"sound"))
	if is_instance_valid(_home):
		_home.set_reduced_feedback(reduced_motion)
		if is_instance_valid(_home.motion):
			if (not reduced_motion and _home.motion.get_node_or_null("Sky") == null) or (not WechatPlatform.is_wechat() and reduced_motion and _home.motion.get_node_or_null("Sky") != null):
				if WechatPlatform.is_wechat():
					_drop_wechat_home_motion()
					_load_wechat_motion.call_deferred(false)
				else:
					var elapsed: float = _home.motion.elapsed
					_home.motion.get_parent().remove_child(_home.motion)
					_home.motion.queue_free()
					_home.motion = null
					_attach_native_home_motion()
					_home.motion.seek(elapsed)
					_home.motion.start()
					_sync_home_activity()
			else:
				_home.motion.set_reduced(reduced_motion)
	if is_instance_valid(_packing_route):
		_packing_route.set_reduced_motion(reduced_motion)
	if is_instance_valid(_packing_board):
		_packing_board.set_reduced_motion(reduced_motion)
		_packing_board.set_sound_enabled(_preferences.enabled(&"sound"))
	if is_instance_valid(_station_route):
		_station_route.set_reduced_motion(reduced_motion)
	if is_instance_valid(_signal_board):
		_signal_board.set_reduced_motion(reduced_motion)
		_signal_board.set_sound_enabled(_preferences.enabled(&"sound"))
	if is_instance_valid(_chart_board):
		_chart_board.set_reduced_motion(reduced_motion)
		_chart_board.set_sound_enabled(_preferences.enabled(&"sound"))
	if is_instance_valid(_bridge_board):
		_bridge_board.set_reduced_motion(reduced_motion)
		_bridge_board.set_sound_enabled(_preferences.enabled(&"sound"))
	if is_instance_valid(_chart_album):
		_chart_album.set_reduced_motion(reduced_motion)
	if is_instance_valid(_convoy_board):
		_convoy_board.set_reduced_motion(reduced_motion)
		_convoy_board.set_sound_enabled(_preferences.enabled(&"sound"))


func _preference_values() -> Array[bool]:
	return [_preferences.enabled(&"music"), _preferences.enabled(&"sound"), reduced_motion]


func _toggle_preference(key: StringName) -> void:
	if _paused or not _focused or _folded:
		return
	if key == &"reduced_motion" and _forced_reduction:
		return
	var saved := _preferences.toggle(key)
	_apply_preferences()
	_settings.update_values(_preference_values(), not saved)
	if key == &"sound" and not _preferences.enabled(&"sound"):
		_home_click.stop()
	elif _modal_open and _settings.visible:
		_play_home_click()


func _sync_home_activity() -> void:
	var lifecycle_suspended := _folded or _paused or not _focused
	if _return_active:
		_first_return.speed_scale = 0.0 if lifecycle_suspended else 1.0
	if is_instance_valid(_packing_board):
		_packing_board.suspend_first_arrival(lifecycle_suspended or _modal_open)
	if _direct_preparing and _phase == Phase.ARRIVING:
		if is_instance_valid(_loading):
			_loading.suspend(lifecycle_suspended)
		if is_instance_valid(_wechat_plate):
			_wechat_plate.suspend(lifecycle_suspended)
	if lifecycle_suspended or _return_locked or _route_transition != null:
		_cancel_active_touches()
	if is_instance_valid(_settings):
		_settings.set_suspended(lifecycle_suspended)
	if is_instance_valid(_loading):
		_loading.set_input_suspended(lifecycle_suspended)
	var suspended := lifecycle_suspended or _return_locked or _modal_open or _packing_continuing or _direct_preparing or _route_transition != null or _wechat_is_travelling()
	var on_route := _on_packing or _station_route != null
	if is_instance_valid(_home):
		_home.set_interaction(not suspended and not on_route)
		if is_instance_valid(_home.motion):
			_home.motion.suspend(suspended or on_route)
	if is_instance_valid(_packing_route):
		_packing_route.set_active(_on_packing and _packing_route.visible and not suspended)
	if is_instance_valid(_station_route):
		_station_route.set_active(_station_route.visible and not suspended)
	if is_instance_valid(_signal_board):
		_signal_board.set_active(_signal_board.visible and not suspended)
	if is_instance_valid(_chart_board):
		_chart_board.set_active(_chart_board.visible and not _board_visible(_chart_album) and not suspended)
	if is_instance_valid(_chart_album):
		_chart_album.process_mode = Node.PROCESS_MODE_DISABLED if suspended else Node.PROCESS_MODE_INHERIT
	if is_instance_valid(_bridge_board):
		_bridge_board.set_active(_bridge_board.visible and not suspended)
	if is_instance_valid(_convoy_board):
		_convoy_board.set_active(_convoy_board.visible and not suspended)
	if is_instance_valid(_packing_board):
		_packing_board.set_active(_on_packing and _packing_board.visible and not suspended)
	_sync_music()
	_mark_autonomous_if_ready(suspended)
	if not suspended:
		_maybe_mark_direct_visible()


func _mark_autonomous_if_ready(suspended: bool) -> void:
	if _autonomous_marking or _home_selection == &"" or _onboarding == null or onboarding_history_root.is_empty() \
			or onboarding_save_path.is_empty() or _phase != Phase.HOME or suspended:
		return
	var station := _autonomous_station()
	if station != _home_selection:
		return
	_autonomous_marking = true
	var request := _autonomous_request_id
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	else:
		await get_tree().process_frame
	var suspended_now := _folded or _paused or not _focused or _modal_open or _packing_continuing or _direct_preparing \
		or _route_transition != null or _wechat_is_travelling()
	if request == _autonomous_request_id and _home_selection == station and _autonomous_station() == station \
			and _phase == Phase.HOME and not suspended_now:
		_home_selection = &""
		var saved := _onboarding.mark_station_entered()
		onboarding_fact_recorded.emit(&"station_entered", saved)
		WechatPlatform.report("onboarding_station_playable", {"station": str(station), "saved": saved})
		if saved:
			_onboarding_retry_left = 3
		else:
			_queue_onboarding_retry()
	_autonomous_marking = false


func _autonomous_station() -> StringName:
	if _on_packing and _board_visible(_packing_board) and _packing_board._active \
			and (not is_instance_valid(_packing_route) or not _packing_route.visible):
		return &"packing"
	if not is_instance_valid(_station_route) or _station_route.visible:
		return &""
	match _station_route.station_key:
		&"signal":
			if _board_visible(_signal_board) and _signal_board._active:
				return &"signal"
		&"chart":
			if _board_visible(_chart_board) and _chart_board._active and not _board_visible(_chart_album):
				return &"chart"
		&"bridge":
			if _board_visible(_bridge_board) and _bridge_board._active:
				return &"bridge"
		&"convoy":
			if _board_visible(_convoy_board) and _convoy_board._active:
				return &"convoy"
	return &""


func _onboarding_needs_retry() -> bool:
	return _onboarding != null and ((_onboarding.direct_p01_shown and not _onboarding.persisted_direct_p01_shown) \
		or (_onboarding.station_entered and not _onboarding.persisted_station_entered))


func _queue_onboarding_retry() -> void:
	if _onboarding_retrying or _onboarding_retry_left <= 0 or not _onboarding_needs_retry():
		return
	_onboarding_retrying = true
	while _onboarding_retry_left > 0 and _onboarding_needs_retry():
		_onboarding_retry_left -= 1
		await WechatPlatform.wait_for_onboarding_retry(get_tree(), 0.25)
		while is_inside_tree() and (_paused or not _focused):
			await get_tree().process_frame
		if not is_inside_tree() or not _onboarding_needs_retry():
			break
		if _onboarding.retry_write():
			_onboarding_retry_left = 3
			break
	_onboarding_retrying = false


func _sync_music() -> void:
	if _phase != Phase.HOME:
		return
	var on_board := _board_visible(_packing_board) or _board_visible(_signal_board) \
		or _board_visible(_chart_board) or _board_visible(_bridge_board) or _board_visible(_convoy_board)
	var target := _orbit if on_board else _voyage
	if target == _current_music:
		return
	if _music_fade != null:
		_music_fade.kill()
	var outgoing := _current_music
	_current_music = target
	var target_db := ORBIT_DB if on_board else VOYAGE_DB
	if outgoing == null:
		target.volume_db = target_db
		target.play()
		return
	if not target.playing:
		target.volume_linear = 0.0
		target.play()
	_music_fade = create_tween().set_parallel(true).set_trans(Tween.TRANS_SINE)
	_music_fade.tween_property(target, "volume_linear", db_to_linear(target_db), MUSIC_FADE)
	_music_fade.tween_property(outgoing, "volume_linear", 0.0, MUSIC_FADE)
	_music_fade.chain().tween_callback(_finish_music_fade.bind(outgoing))
	_sync_media_pause()


func _board_visible(board: Control) -> bool:
	return is_instance_valid(board) and board.visible


func _finish_music_fade(outgoing: AudioStreamPlayer) -> void:
	outgoing.stop()
	_music_fade = null


func _on_route_level_activated(_id: int) -> void:
	if _route_transition != null or _modal_open or _wechat_is_travelling():
		return
	_play_home_click()


func _play_home_click(cue := preload("res://assets/chart-play/chart_select.wav")) -> void:
	if _preferences.enabled(&"sound") and not _paused and _focused:
		_home_click.stream = cue
		_home_click.play()


func _sync_media_pause() -> void:
	var suspended := _folded or _paused or not _focused
	_voyage.stream_paused = suspended
	_orbit.stream_paused = suspended
	if suspended:
		_home_click.stop()
	if _route_transition != null:
		_route_transition.suspend(suspended)
	if _music_fade != null and _music_fade.is_valid():
		if suspended:
			_music_fade.pause()
		else:
			_music_fade.play()


func _record_home_play(station: StringName, level: int) -> void:
	if _journey == null and not journey_save_path.is_empty():
		_journey = HomeJourney.new(journey_save_path)
	if _journey == null:
		return
	# A suspended scan must never publish an older view after this save.
	_journey_scan_tokens[station] = int(_journey_scan_tokens.get(station, 0)) + 1
	_journey.record_play(station, level)
	var attempt := _home_attempt(station, level)
	if attempt == null:
		_journey_dirty[station] = true
	else:
		if _journey_pending.has(station) and _journey_pending[station].level != level:
			_journey_dirty[station] = true
		# Home is covered while a board is open. Merge the latest state on return,
		# so an intervening Undo is reflected without rescanning the other 29 saves.
		_journey_pending[station] = {"level": level, "attempt": attempt}


func _home_attempt(station: StringName, level: int) -> RefCounted:
	match station:
		&"packing":
			return _packing_attempt if _packing_attempt != null and int(_packing_attempt.level.id) == level else null
		&"chart":
			return _chart_attempts.get(level)
		&"bridge":
			return _bridge_attempts.get(level)
		&"convoy":
			return _convoy_attempts.get(level)
		&"signal":
			return _signal_attempts.get(level)
	return null


func _scan_home_journey() -> void:
	var wait_frame := true
	for station: StringName in HomeJourney.STATIONS:
		# A deferred first scan can run between detach and reattachment.
		if not is_inside_tree():
			await tree_entered
		if wait_frame:
			await get_tree().process_frame
		while is_inside_tree() and (_paused or not _focused or _modal_open or _on_packing or _station_route != null or _route_transition != null or _wechat_is_travelling()):
			await get_tree().process_frame
		if not is_inside_tree() or is_queued_for_deletion():
			return
		var frame := Engine.get_process_frames()
		if not _journey_summaries.has(station):
			await _scan_journey_station(station)
		# A sliced scan already yielded after its final expensive record.
		# Start the next catalog now, instead of stacking the last station
		# against the motion scene attach. Keep cheap scans one per frame.
		wait_frame = not WechatPlatform.is_wechat() or frame == Engine.get_process_frames()


func _publish_home_journey() -> void:
	var resolved := _journey.resolve(_journey_summaries)
	_home.set_journey(resolved.stations, resolved.recommended, resolved.unplayed)


func _refresh_journey_station(station: StringName) -> void:
	if _journey == null:
		return
	# Only a published full scan can clear a multi-level invalidation.
	if _journey_summaries.has(station) and not _journey_dirty.has(station):
		if _journey_pending.has(station):
			var pending: Dictionary = _journey_pending[station]
			_journey_pending.erase(station)
			var summary := _journey.apply_attempt(station, pending.level, pending.attempt)
			if not summary.is_empty():
				_journey_summaries[station] = summary
				_publish_home_journey()
			else:
				_journey_dirty[station] = true
		if not _journey_dirty.has(station):
			return
	_scan_journey_station(station)


func _scan_journey_station(station: StringName) -> void:
	if _journey == null:
		return
	var token := int(_journey_scan_tokens.get(station, 0)) + 1
	_journey_scan_tokens[station] = token
	# A different station can publish while this refresh is suspended.
	if _journey_summaries.has(station):
		_journey_summaries[station].scanning = true
		_publish_home_journey()
	var paths := {
		&"packing": packing_save_path, &"signal": signal_save_path, &"chart": chart_save_dir,
		&"bridge": bridge_save_path, &"convoy": convoy_save_path,
	}
	var started := Time.get_ticks_usec()
	var slice := {"start": started, "active": 0, "begin": -1, "peak": 0, "yields": 0}
	var timing := {}
	var summary := await _journey.scan_current_sliced(station, paths[station],
		_journey_scan_checkpoint.bind(station, token, slice), timing)
	if summary.is_empty() or not is_inside_tree() or is_queued_for_deletion() or _journey_scan_tokens.get(station) != token:
		return
	_journey_pending.erase(station)
	_journey_dirty.erase(station)
	_journey_summaries[station] = summary
	_publish_home_journey()
	if WechatPlatform.is_wechat():
		var now := Time.get_ticks_usec()
		var last := now - int(slice.start)
		timing.merge({"station": str(station), "durationMs": (now - started) / 1000.0,
			"beginMs": int(slice.begin) / 1000.0, "activeMs": (int(slice.active) + last) / 1000.0,
			"maxSliceMs": maxi(slice.peak, last) / 1000.0, "yieldedFrames": slice.yields})
		WechatPlatform.report("home_journey_scan", timing)


func _journey_scan_checkpoint(station: StringName, token: int, slice: Dictionary) -> bool:
	if not is_inside_tree() or is_queued_for_deletion() or _journey_scan_tokens.get(station) != token:
		return false
	var elapsed := Time.get_ticks_usec() - int(slice.start)
	if slice.begin < 0:
		slice.begin = elapsed
	if elapsed >= PACKING_LOAD_SLICE_USEC:
		slice.active += elapsed
		slice.peak = maxi(slice.peak, elapsed)
		slice.yields += 1
		# Defer at most one upload per station, even when the first expensive
		# read follows a cheap catalog lookup.
		if slice.yields == 1:
			_journey_busy_frame = Engine.get_process_frames()
		await get_tree().process_frame
		if not is_inside_tree() or is_queued_for_deletion():
			return false
		# Pausing retains the next unread record; a save or a newer scan cancels it.
		while _paused or not _focused or _modal_open or _on_packing or _station_route != null or _route_transition != null or _wechat_is_travelling():
			if _journey_scan_tokens.get(station) != token:
				return false
			await get_tree().process_frame
			if not is_inside_tree() or is_queued_for_deletion():
				return false
		slice.start = Time.get_ticks_usec()
	return _journey_scan_tokens.get(station) == token


func _show_home() -> void:
	_autonomous_request_id += 1
	_direct_guide_request_id += 1
	var prime_packing := _packing_direct or _direct_preparing or _direct_failure
	_direct_request_id += 1
	_entry_direct = false
	_direct_preparing = false
	_direct_loading = false
	_direct_failure = false
	_direct_playable = false
	_on_packing = false
	_release_loading()
	_prepare_home()
	_prepare_settings()
	if _journey == null and not journey_save_path.is_empty():
		_journey = HomeJourney.new(journey_save_path)
	if _journey != null:
		if prime_packing and not _journey_summaries.has(&"packing"):
			_journey_summaries[&"packing"] = _journey.scan_current(&"packing", packing_save_path)
		if prime_packing:
			_publish_home_journey()
		else:
			_home.set_journey({}, false)
		_scan_home_journey.call_deferred()
	_backdrop.show()
	_lobby_grade.show()
	_stage.show()
	_home.show()
	_packing_direct = false
	_home_selection = &""
	if WechatPlatform.is_wechat():
		_release_wechat_plate()
		if not _wechat_is_travelling():
			_load_wechat_motion.call_deferred()
	else:
		_home.motion.start()
	_set_phase(Phase.HOME)
	_sync_go_back_policy()
	_sync_home_activity()
	_sync_music()


func _set_phase(next: Phase) -> void:
	_phase = next
	phase_changed.emit(phase_name())


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_GO_BACK_REQUEST:
			if _return_locked or _folded or _paused or not _focused:
				return
			if _direct_preparing or _direct_failure:
				_return_direct_failure_home()
				return
			if _wechat_is_travelling() and not _modal_open:
				_wechat_transition.request_cancel()
				return
			if _route_transition != null:
				return
			if _modal_open:
				if is_instance_valid(_station_guide) and _station_guide.visible:
					_dismiss_panel()
				else:
					_settings.request_back()
			elif _on_packing or _station_route != null:
				_back_from_route()
			return
		NOTIFICATION_APPLICATION_PAUSED:
			_paused = true
		NOTIFICATION_APPLICATION_RESUMED:
			_paused = false
		NOTIFICATION_APPLICATION_FOCUS_OUT:
			_focused = false
		NOTIFICATION_APPLICATION_FOCUS_IN:
			_focused = true
		_:
			return
	if is_node_ready():
		if _paused or not _focused:
			_cancel_active_touches()
		_sync_media_pause()
	if is_instance_valid(_loading):
		_loading.suspend(_paused or not _focused)
		_loading.set_input_suspended(_folded or _paused or not _focused)
	if is_instance_valid(_settings):
		_settings.set_suspended(_folded or _paused or not _focused)
	if is_instance_valid(_wechat_plate) and _wechat_plate.has_method("suspend"):
		_wechat_plate.suspend(_paused or not _focused)
	_sync_home_activity()
	if _focused and not _paused and _onboarding_needs_retry():
		_queue_onboarding_retry()
	_maybe_mark_direct_visible()


func _wechat_is_travelling() -> bool:
	return is_instance_valid(_wechat_transition) and _wechat_transition.transitioning


func _wechat_return_home(close_station: Callable) -> void:
	if _route_transition != null or _modal_open or _wechat_is_travelling():
		return
	if not _on_packing and _station_route == null:
		return
	if not await _wechat_begin_travel("正在返回 · 大厅", false):
		return
	_wechat_transition.mark_target_loading()
	WechatPlatform.flush_saves()
	if not await _next_frame():
		return
	close_station.call()
	if _convoy_release_pending:
		# Keep the existing travel cover supplying frames until cleanup settles.
		await _release_convoy_attempts(_convoy_release_token, true)
	if not await _next_frame():
		return
	if not await _next_frame():
		return
	await _load_wechat_motion(false, true)
	if not await _wechat_finish_travel("return:home"):
		return
	WechatPlatform.scene_memory("return_home")


func _wechat_begin_travel(copy: String, cancellable := true) -> bool:
	if _wechat_transition == null:
		_wechat_transition = load("res://wechat/transition.gd").new()
		add_child(_wechat_transition)
		_wechat_transition.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_wechat_transition.settings_requested.connect(_open_settings)
		_wechat_transition.cancel_accepted.connect(_play_home_click)
		_wechat_transition.set_native_capsule(_native_capsule)
	if _owns_direct_travel(_direct_travel):
		_invalidate_motion_load()
	_travel_generation += 1
	_wechat_transition.begin(copy, reduced_motion, cancellable)
	_sync_go_back_policy()
	_sync_home_activity()
	if not await _wechat_next_paint():
		return false
	WechatPlatform.report("travel_cover_painted", {"destination": copy})
	return true


# Both native convoy and WeChat yield at the end of a load slice. Do not
# resume a retired request if Boot left and rejoined the tree in this frame.
func _next_load_slice() -> bool:
	var request := _route_transition
	return await _next_frame() and request == _route_transition and await _wait_until_ready()


func _wait_until_ready() -> bool:
	var request := _route_transition
	while is_inside_tree() and not is_queued_for_deletion() and (_modal_open or _paused or not _focused):
		await get_tree().process_frame
		if request != _route_transition:
			return false
	return is_inside_tree() and not is_queued_for_deletion()


func _wechat_finish_travel(destination: String) -> bool:
	if not await _wechat_next_paint():
		return false
	WechatPlatform.report("travel_target_painted", {"destination": destination, "covered": _wechat_transition.visible})
	await _wechat_transition.finish(reduced_motion)
	if not is_inside_tree() or is_queued_for_deletion():
		return false
	_restore_route_input()
	return true


func _wechat_next_paint() -> bool:
	if not is_inside_tree() or is_queued_for_deletion():
		return false
	if is_instance_valid(_wechat_transition) and _wechat_transition.visible:
		_wechat_transition.queue_redraw()
	else:
		queue_redraw()
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	return await _next_frame()


func _next_frame() -> bool:
	if not is_inside_tree() or is_queued_for_deletion():
		return false
	await get_tree().process_frame
	return is_inside_tree() and not is_queued_for_deletion()


func _drop_wechat_home_motion() -> void:
	if is_instance_valid(_home.motion):
		_home.motion.suspend(true)
		_home.motion.queue_free()
		_home.motion = null
	_home.motion_scene = null


func _can_load_home_motion(allow_during_travel: bool) -> bool:
	return await _wait_until_ready() and (allow_during_travel or not _wechat_is_travelling()) and not _on_packing and _station_route == null


func _invalidate_motion_load() -> void:
	_motion_generation += 1
	_wechat_motion_loading = false


func _release_motion_load(generation: int) -> void:
	if generation == _motion_generation:
		_wechat_motion_loading = false


func _load_wechat_motion(initial := true, allow_during_travel := false) -> void:
	if not is_inside_tree() or is_queued_for_deletion() or _wechat_motion_loading or is_instance_valid(_home.motion):
		return
	_wechat_motion_loading = true
	var generation := _motion_generation
	if initial:
		if DisplayServer.get_name() != "headless":
			_home.queue_redraw()
			await RenderingServer.frame_post_draw
		if not is_inside_tree() or is_queued_for_deletion():
			_release_motion_load(generation)
			return
		WechatPlatform.report("loading_to_home")
		WechatPlatform.ready()
	if not await _next_frame():
		_release_motion_load(generation)
		return
	var load_started := Time.get_ticks_usec()
	var paths: Array[String] = []
	var motion_path := _home_motion_path()
	_wechat_motion_dependencies(motion_path, {}, paths)
	var retained: Array[Resource] = []
	var read_us := 0
	var slowest_us := 0
	var slowest_path := ""
	var batches := 0
	var batch_size := 0
	var batch_started := load_started
	var scan_frames := 0
	for path in paths:
		while _journey_busy_frame == Engine.get_process_frames():
			scan_frames += 1
			if not await _next_frame():
				_release_motion_load(generation)
				return
			batch_started = Time.get_ticks_usec()
		if not await _can_load_home_motion(allow_during_travel):
			_release_motion_load(generation)
			return
		if generation != _motion_generation:
			return
		var started := Time.get_ticks_usec()
		retained.append(load(path))
		var elapsed_us := Time.get_ticks_usec() - started
		read_us += elapsed_us
		if elapsed_us > slowest_us:
			slowest_us = elapsed_us
			slowest_path = path
		# Limit both synchronous reads and the uploads submitted together.
		batch_size += 1
		if batch_size == 2 or retained.size() == paths.size() or Time.get_ticks_usec() - batch_started >= PACKING_LOAD_SLICE_USEC:
			batches += 1
			if not await _next_frame():
				_release_motion_load(generation)
				return
			batch_size = 0
			batch_started = Time.get_ticks_usec()
	if not await _can_load_home_motion(allow_during_travel):
		_release_motion_load(generation)
		return
	var last := Time.get_ticks_usec()
	var scene := load(motion_path) as PackedScene
	var scene_us := Time.get_ticks_usec() - last
	read_us += scene_us
	# Recheck navigation after yielding. A cancelled load must not publish a scene.
	if scene_us >= PACKING_LOAD_SLICE_USEC and not await _next_frame():
		_release_motion_load(generation)
		return
	var can_attach := await _can_load_home_motion(allow_during_travel)
	_release_motion_load(generation)
	if generation != _motion_generation or not can_attach or scene == null:
		return
	var attach_started := Time.get_ticks_usec()
	_home.motion_scene = scene
	_home.prepare_motion(_stage, _backdrop, reduced_motion, meteor_seed)
	_home.motion.start()
	_sync_home_activity()
	WechatPlatform.report("home_motion_attached", {"durationMs": read_us / 1000.0,
		"wallMs": (Time.get_ticks_usec() - load_started) / 1000.0, "textures": paths.size(), "batches": batches, "scanFrames": scan_frames,
		"sceneLoadMs": scene_us / 1000.0, "attachMs": (Time.get_ticks_usec() - attach_started) / 1000.0,
		"slowestReadMs": slowest_us / 1000.0, "slowestResource": slowest_path})
	if await _next_frame():
		WechatPlatform.scene_memory("home_motion")


func _wechat_motion_dependencies(path: String, visited: Dictionary, textures: Array[String]) -> void:
	for dependency in ResourceLoader.get_dependencies(path):
		var resource := dependency.split("::")[-1]
		if not resource.begins_with("res://") or visited.has(resource):
			continue
		visited[resource] = true
		if resource.ends_with(".tscn"):
			_wechat_motion_dependencies(resource, visited, textures)
		elif resource.get_extension() in ["png", "jpg", "webp"]:
			textures.append(resource)


func _release_wechat_station(station: StringName = &"") -> void:
	if station == &"chart" and ResourceLoader.has_cached("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd"):
		var mount := load("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd") as GDScript
		mount.release_wechat_cache()
	if not _wechat_packing_textures.is_empty():
		var art := load("res://scenes/packing/packing_board_art.gd") as GDScript
		art.release_wechat_fabric_cache()
		var released := _wechat_packing_textures.size()
		_wechat_packing_textures.clear()
		WechatPlatform.report("packing_station_cache_released", {"textures": released})
	if is_instance_valid(_signal_board):
		_signal_board.release_cache_viewports(true)
	if is_instance_valid(_convoy_board):
		_convoy_board.release_cache_viewports(true)
	for node: Control in [_packing_route, _packing_board, _signal_board, _chart_board, _bridge_board, _convoy_board, _station_guide]:
		if is_instance_valid(node):
			node.queue_free()
	_packing_route = null
	_packing_board = null
	_signal_board = null
	_chart_board = null
	_bridge_board = null
	_convoy_board = null
	_station_guide = null


func _wechat_prepare_packing_board(route_id: int) -> bool:
	if not _wechat_packing_textures.is_empty():
		WechatPlatform.report("packing_scene_preload", {"reusedTextures": _wechat_packing_textures.size(), "totalDecodeMs": 0})
		return true
	var paths: Array[String] = [
		"res://assets/packing-play/hangar.png", "res://assets/packing-play/hangar-hull.png",
		"res://assets/packing-play/paper.png", "res://assets/packing-play/leather.png",
		"res://assets/packing-play/wide-shell.png", "res://assets/packing-play/pocket.png",
		"res://assets/packing-play/steam_puff.png", "res://assets/packing-play/ship_distant_single.png",
		"res://assets/packing-play/ship_distant_wide.png"
	]
	var known := {}
	for path: String in paths:
		known[path] = true
	_wechat_motion_dependencies(PACKING_BOARD, known, paths)
	var textures: Dictionary[String, Texture2D] = {}
	var steps := {}
	var total := 0
	var slice_start := Time.get_ticks_usec()
	for path: String in paths:
		var started := Time.get_ticks_msec()
		var texture := load(path) as Texture2D
		if texture != null:
			textures[path] = texture
		var duration := Time.get_ticks_msec() - started
		steps[path.get_file()] = duration
		total += duration
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _next_load_slice() or not _wechat_packing_route_active(route_id):
				return false
			slice_start = Time.get_ticks_usec()
	_wechat_packing_textures = textures
	steps["totalDecodeMs"] = total
	WechatPlatform.report("packing_scene_preload", steps)
	return true


func _sample_wechat_station(board: Control, station: String) -> void:
	if not await _next_frame() or not is_instance_valid(board) or not board.visible:
		return
	WechatPlatform.report("station_playable", {"station": station})
	WechatPlatform.scene_memory(station)
	if is_instance_valid(_station_sample):
		_station_sample.queue_free()
	_station_sample = WechatStationSample.new(board, station)
	add_child(_station_sample)
