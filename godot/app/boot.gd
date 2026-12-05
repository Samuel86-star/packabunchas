extends Control

signal phase_changed(next: String)
signal resource_requested(key: String)
signal chart_returned(receipt: Dictionary)
signal bridge_returned(receipt: Dictionary)
signal convoy_returned(receipt: Dictionary)

const CompletionAction := preload("res://shared/completion_action.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const Preferences := preload("res://shared/preferences.gd")
const HomeJourney := preload("res://app/home_journey.gd")
const PACKING_ROUTE := "res://scenes/packing/packing_route.tscn"
const STATION_ROUTE := "res://scenes/route/station_route.tscn"
const STATION_GUIDE := "res://scenes/guides/station_guide.tscn"
const PACKING_BOARD := "res://scenes/packing/packing_board.tscn"
# Give the overlay a frame between expensive reads. Cheap cache hits and small
# atlases can share a frame on faster devices.
const PACKING_LOAD_SLICE_USEC := 4000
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
const ROUTE_HALF_FADE := 0.11
const MUSIC_FADE := 0.24
const VOYAGE_DB := -7.0
const ORBIT_DB := -9.5
const LABELS := [&"loading", &"failed", &"retrying", &"arriving", &"home"]
enum Phase { LOADING, FAILED, RETRYING, ARRIVING, HOME }
enum PackingReturn { NONE, FIRST_CLEAR, REPLAY }

@export var reduced_motion := false
var preferences_path := "user://preferences.cfg"
var journey_save_path := "user://home-journey.cfg"
var packing_save_path := "user://packing-v2.cfg"
var signal_save_path := "user://signal-weaving"
var bridge_save_path := "user://bridge-workshop"
var convoy_save_path := "user://starport-convoy"
var chart_save_dir := "user://star-chart-puzzle"
var _native_capsule := Rect2()
var meteor_seed := 0
var resource_paths: Dictionary[String, String] = {
	"dock": "res://assets/dock.png",
	"lobby_grade": "res://scenes/home/baked/lobby-grade-premult.png",
	"home": "res://scenes/home/home.tscn",
	"settings": "res://scenes/settings/settings.tscn",
}
var _in_flight: Dictionary[String, String] = {}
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
var _forced_reduction := false
var _quit_on_back := true
var _modal_open := false
var _packing_route: Control
var _station_route: Control
var _station_guide: Control
var _signal_board: Control
var _signal_attempts: Dictionary = {}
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
var _packing_board: Control
var _packing_attempt: PackingAttempt
var _packing_cleared := PackedInt32Array()
var _packing_resume_id := 0
var _packing_return := PackingReturn.NONE
var _packing_continuing := false
var _packing_auto_advanced := false
var _route_transition: Tween
var _music_fade: Tween
var _current_music: AudioStreamPlayer
var _on_packing := false
var _quit_from_home := true
var _wechat_plate: Control
var _wechat_transition: Control
var _wechat_motion_loading := false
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
	_forced_reduction = reduced_motion or "--reduce-motion" in OS.get_cmdline_user_args()
	_preferences = Preferences.new(preferences_path)
	_apply_preferences()
	(_voyage.stream as AudioStreamMP3).loop = true
	(_orbit.stream as AudioStreamMP3).loop = true
	resized.connect(_place_stage)
	if WechatPlatform.is_wechat():
		_wechat_plate = load("res://wechat/boot_plate.gd").new()
		add_child(_wechat_plate)
		WechatPlatform.prepare_boot(self)
	_place_stage()
	_loading.retry_requested.connect(retry)
	_loading.arrival_finished.connect(_show_home)
	# Allow the title and frame to draw before processing resource results.
	set_process(false)
	_start.call_deferred()


func _place_stage() -> void:
	var safe := PortraitLayout.safe_area(size)
	var fit := PortraitLayout.fit(size, safe)
	_stage.scale = fit.get_scale()
	_stage.position = fit.origin
	if is_instance_valid(_wechat_plate):
		_wechat_plate.fit_to_boot(self, Rect2(fit.origin + _backdrop.position * _stage.scale, _backdrop.size * _stage.scale))
	if is_instance_valid(_home):
		_place_home_menu(safe)
	if is_instance_valid(_settings):
		_place_settings(safe)
	if is_instance_valid(_packing_route):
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


func phase_name() -> String:
	return LABELS[_phase]


func retry() -> void:
	if _phase != Phase.FAILED or _paused or not _focused:
		return
	_play_home_click()
	if is_instance_valid(_wechat_plate):
		_wechat_plate.show()
	_set_phase(Phase.RETRYING)
	_loading.begin_retry(reduced_motion)
	_request_missing()


func _start() -> void:
	if WechatPlatform.is_wechat() and DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		WechatPlatform.report("loading_frame_drawn")
		await get_tree().process_frame
	# WeChat already displayed its host loading plate. Follow actual readiness
	# here instead of adding a second 0.70-second progress-bar dwell.
	_loading.begin_wait(reduced_motion, WechatPlatform.is_wechat())
	_loading.suspend(_paused or not _focused)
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
		if not ResourceLoader.exists(source) or ResourceLoader.load_threaded_request(source) != OK:
			failed = true
		else:
			_in_flight[key] = source
	if failed:
		_fail()


func _process(delta: float) -> void:
	if _paused or not _focused or _phase >= Phase.ARRIVING:
		return
	var failed := false
	for key in _in_flight.keys():
		var path: String = _in_flight[key]
		var status := ResourceLoader.load_threaded_get_status(path)
		if status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		_in_flight.erase(key)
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
	if is_instance_valid(_wechat_plate):
		_wechat_plate.hide()
	_loading.show_failure()
	_set_phase(Phase.FAILED)


func _arrive() -> void:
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
	var settings_scene := _resources["settings"] as PackedScene
	_settings = settings_scene.instantiate()
	add_child(_settings)
	_settings.dismiss_requested.connect(_dismiss_panel)
	_settings.preference_requested.connect(_toggle_preference)
	_settings.menu_action_requested.connect(_game_menu_action)
	var safe := PortraitLayout.safe_area(size)
	_place_home_menu(safe)
	_place_settings(safe)
	set_process(false)
	if reduced_motion:
		_show_home()
	else:
		_set_phase(Phase.ARRIVING)
		_loading.finish_arrival()
		if is_instance_valid(_wechat_plate):
			_wechat_plate.fade()


func _home_motion_path() -> String:
	return HOME_MOTION_REDUCED if reduced_motion else HOME_MOTION


func _attach_native_home_motion() -> void:
	_home.motion_scene = load(_home_motion_path()) as PackedScene
	_home.prepare_motion(_stage, _backdrop, reduced_motion, meteor_seed)


func _place_home_menu(safe: Rect2) -> void:
	var pixel := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	# Keep the phone-size minimum and scale the corner inset along with the icon
	# when the same scene is displayed in a larger desktop or HiDPI viewport.
	var menu_unit := maxf(pixel, PortraitLayout.DESIGN.x * _stage.scale.x / 390.0)
	var local_unit := menu_unit / _stage.scale.x
	if _native_capsule.has_area():
		var css := WechatPlatform.logical_scale(size).x
		local_unit = css / _stage.scale.x
		var center := Vector2(safe.position.x + 38.0 * css, _native_capsule.get_center().y)
		_home.place_menu((center - _stage.position) / _stage.scale, 34.0 * local_unit, 44.0 * local_unit)
		return
	_home.place_menu((Vector2(maxf(_stage.position.x, safe.position.x) + 34.0 * menu_unit,
		safe.position.y + 30.0 * menu_unit) - _stage.position) / _stage.scale, 34.0 * local_unit, 44.0 * local_unit)


func _place_settings(safe: Rect2) -> void:
	_settings.z_index = 110
	var unit := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	if OS.get_name() in ["Android", "iOS"] or WechatPlatform.host() != null:
		unit = maxf(unit, safe.size.x / 390.0)
	_settings.fit(safe, unit)


## Host bridge coordinates in this client viewport. Native controls stay outside the canvas.
func set_native_capsule(bounds: Rect2) -> void:
	_native_capsule = bounds
	if is_instance_valid(_station_route) and _station_route.station_key == &"chart":
		_station_route.set_album_capsule(bounds)
	if is_instance_valid(_chart_board):
		_chart_board.set_native_capsule(bounds)
	if is_instance_valid(_chart_album):
		_chart_album.set_native_capsule(bounds)
	if is_instance_valid(_bridge_board):
		_bridge_board.set_native_capsule(bounds)
	if is_instance_valid(_convoy_board):
		_convoy_board.set_native_capsule(bounds)


func _open_settings() -> void:
	if _begin_modal():
		_play_home_click()
		_settings.open_settings(_preference_values(), _forced_reduction)
		_place_settings(PortraitLayout.safe_area(size))


func _open_station(route: StringName) -> void:
	if _phase != Phase.HOME or _route_transition != null or _modal_open or _paused or not _focused or _on_packing or _station_route != null or _wechat_is_travelling():
		return
	_play_home_click()
	_quit_from_home = get_tree().quit_on_go_back
	if WechatPlatform.is_wechat():
		_wechat_open_station(route)
		return
	_change_route(_enter_station.bind(route), _notice_unavailable.bind(route))


func _wechat_open_station(route: StringName) -> void:
	if not await _wechat_begin_travel("正在前往 · " + STATION_LABELS[route]):
		return
	var mounted := false
	if not _wechat_transition.cancelled:
		mounted = await WechatPlatform.mount(route)
	if not await _wechat_wait_until_ready():
		return
	var cancelled: bool = _wechat_transition.cancelled
	var entered := false
	if not cancelled and mounted:
		_wechat_transition.mark_target_loading()
		if not await _wechat_next_paint():
			return
		_drop_wechat_home_motion()
		if not await _wechat_next_frame():
			return
		if route == &"packing":
			entered = await _wechat_enter_packing_route()
		else:
			entered = _enter_station(route)
	if not await _wechat_finish_travel("station:" + str(route)):
		return
	if entered and route == &"packing" and _board_visible(_packing_route):
		WechatPlatform.prefetch(&"packing-board")
	if not entered and _phase == Phase.HOME and not _on_packing and _station_route == null:
		_load_wechat_motion(false)
		if not cancelled and await _wechat_wait_until_ready():
			_notice_unavailable(route)


func _enter_station(route: StringName) -> bool:
	if route == &"packing":
		return _open_packing()
	return _open_station_route(route)


func _notice_unavailable(route: StringName) -> void:
	if not _on_packing and _station_route == null and _begin_modal():
		_settings.open_notice(STATION_LABELS[route], "航线暂未载入")
		_place_settings(PortraitLayout.safe_area(size))


func _change_route(change: Callable, after := Callable()) -> void:
	if _route_transition != null or _modal_open or _paused or not _focused:
		return
	if reduced_motion:
		change.call()
		_finish_route_change(after)
		return
	get_tree().quit_on_go_back = false
	_shade.show()
	_route_transition = create_tween().set_trans(Tween.TRANS_SINE)
	_route_transition.tween_property(_shade, "color:a", 1.0, ROUTE_HALF_FADE).set_ease(Tween.EASE_OUT)
	_route_transition.tween_callback(change)
	_route_transition.tween_property(_shade, "color:a", 0.0, ROUTE_HALF_FADE).set_ease(Tween.EASE_IN)
	_route_transition.tween_callback(_finish_route_change.bind(after))
	_sync_home_activity()


func _finish_route_change(after: Callable) -> void:
	_route_transition = null
	get_tree().quit_on_go_back = _quit_from_home if not _on_packing and _station_route == null else false
	_sync_home_activity()
	_shade.hide()
	if after.is_valid():
		after.call()


func _open_station_route(key: StringName) -> bool:
	var scene := load(STATION_ROUTE) as PackedScene
	var catalog := load("res://assets/stations/%s.tres" % key) as JSON
	if scene == null or catalog == null:
		return false
	_station_route = scene.instantiate()
	_station_route.hide()
	add_child(_station_route)
	move_child(_station_route, _settings.get_index())
	_station_route.load_station(key, catalog)
	if key == &"signal":
		_sync_signal_route()
	elif key == &"chart":
		_open_chart_attempts()
		_sync_chart_route()
		_station_route.album_requested.connect(_open_chart_album)
		_station_route.set_album_capsule(_native_capsule)
	elif key == &"bridge":
		_sync_bridge_route()
	elif key == &"convoy":
		_sync_convoy_route()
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
	var closed := _station_route
	if is_instance_valid(_chart_album):
		_chart_album.queue_free()
		_chart_album = null
	_chart_from_album = false
	_refresh_journey_station(closed.station_key)
	_station_route = null
	remove_child(closed)
	closed.queue_free()
	if WechatPlatform.is_wechat():
		_release_wechat_station()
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
	var station: StringName = route.station_key
	if not await _wechat_begin_travel("正在进入 · 第 %d 关" % id) or not await _wechat_wait_until_ready():
		return
	if not _wechat_transition.cancelled:
		_wechat_transition.mark_target_loading()
		if not await _wechat_next_paint():
			return
		if is_instance_valid(route) and route == _station_route and route.is_visible_in_tree() \
				and not route.is_queued_for_deletion() and route.station_key == station:
			_enter_station_level(id)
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


func _sync_convoy_route() -> void:
	if _station_route == null or _station_route.station_key != &"convoy":
		return
	var cleared := PackedInt32Array()
	var resume_id := 0
	for id in range(1, ConvoyAttempt.levels().size() + 1):
		if not _convoy_attempts.has(id):
			var opened: ConvoyAttempt = ConvoyAttempt.open(convoy_save_path, id)
			opened.verified_play_saved.connect(_record_home_play.bind(&"convoy", id))
			_convoy_attempts[id] = opened
		var attempt: ConvoyAttempt = _convoy_attempts[id]
		if attempt.route_cleared:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_progress(cleared, resume_id)


func _open_convoy_board(id: int) -> bool:
	if not _convoy_attempts.has(id):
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
	var attempt: ConvoyAttempt = _convoy_attempts[id]
	if attempt.completed and attempt.receipt_consumed:
		attempt.restart()
	_station_route.hide()
	_convoy_board.set_reduced_motion(reduced_motion)
	_convoy_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_convoy_board.begin(attempt)
	_convoy_board.fit(PortraitLayout.safe_area(size))
	_convoy_board.set_native_capsule(_native_capsule)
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
	else:
		if attempt.receipt_consumed or receipt != attempt.completion_receipt():
			return
		if not attempt.consume_receipt(str(receipt.completionId)):
			_convoy_board.receipt_save_failed()
			return
	_sync_convoy_route()
	if advance and _open_following_station_level(receipt):
		return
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
	var count := BridgeAttempt.levels().size()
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


func _open_chart_attempts() -> void:
	if not _chart_catalog.is_empty():
		return
	var catalog := load(CHART_CATALOG) as JSON
	if catalog == null:
		return
	_chart_catalog = catalog.data
	var latest_finished_write := 0
	for puzzle: Dictionary in _chart_catalog.puzzles.values():
		var id := str(puzzle.id).trim_prefix("J").to_int()
		var attempt := ChartAttempt.new()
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


func _sync_chart_route() -> void:
	if _station_route == null or _station_route.station_key != &"chart":
		return
	var available := PackedInt32Array()
	var cleared := PackedInt32Array()
	var resume_id := 0
	var ids := _chart_attempts.keys()
	ids.sort()
	for id: int in ids:
		var attempt: ChartAttempt = _chart_attempts[id]
		available.append(id)
		if attempt.persisted_clear:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_chart_progress(available, cleared, resume_id, _chart_album_cover_id)


func _prepare_chart_album() -> void:
	if _chart_album == null:
		_chart_album = load(CHART_ALBUM).new()
		_chart_album.name = "ChartAlbum"
		add_child(_chart_album)
		_chart_album.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_chart_album.closed.connect(_close_chart_album)
		_chart_album.level_requested.connect(_play_chart_from_album)
	if is_instance_valid(_chart_board) and _chart_album.get_index() < _chart_board.get_index():
		move_child(_chart_album, _chart_board.get_index())
	elif _chart_album.get_index() > _settings.get_index():
		move_child(_chart_album, _settings.get_index())
	_chart_album.set_native_capsule(_native_capsule)
	_chart_album.set_reduced_motion(reduced_motion)
	_chart_album.configure(_chart_catalog, _station_route.confirmed_chart_levels())
	_chart_album.fit(PortraitLayout.safe_area(size))


func _open_chart_album() -> void:
	if not _board_visible(_station_route) or _station_route.station_key != &"chart":
		return
	_play_home_click()
	_prepare_chart_album()
	_station_route.hide()
	_chart_album.show_album()
	_sync_home_activity()


func _open_chart_keepsake(postcard: bool) -> void:
	if not _board_visible(_chart_board) or _board_visible(_chart_album) or not _chart_board.motion.settled:
		return
	if _chart_attempt.completion_receipt().is_empty():
		return
	var id := str(_chart_attempt.puzzle.id).trim_prefix("J").to_int()
	_prepare_chart_album()
	_chart_board.hide()
	_chart_board_covered = true
	if postcard:
		_chart_album.show_postcard_from_result(id)
	else:
		_chart_album.show_preview(id, &"result")
	_sync_home_activity()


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
		_chart_attempt.restart()
	if is_instance_valid(_chart_album):
		_chart_album.hide()
	_station_route.hide()
	_chart_board.set_reduced_motion(reduced_motion)
	_chart_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_chart_board.begin(_chart_attempt, _chart_catalog.get("finishMarks", {}),
		_chart_attempts[1].persisted_clear and _chart_attempts[2].persisted_clear)
	_chart_board.set_album_origin(_chart_from_album)
	_chart_board.fit(PortraitLayout.safe_area(size))
	_chart_board.set_native_capsule(_native_capsule)
	_chart_board.show()
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_chart_board, "chart")
	return true


func _return_to_chart_route(receipt: Dictionary, advance := false) -> void:
	WechatPlatform.flush_saves()
	if not _board_visible(_chart_board) or _board_visible(_chart_album) or _station_route == null:
		return
	if receipt.is_empty():
		if advance or not _chart_attempt.can_restart():
			return
	else:
		if _chart_attempt.receipt_consumed or receipt != _chart_attempt.completion_receipt():
			return
		if not _chart_attempt.consume_receipt(str(receipt.completionId)):
			_chart_board.receipt_save_failed()
			return
		_chart_album_cover_id = str(_chart_attempt.puzzle.id).trim_prefix("J").to_int()
	_sync_chart_route()
	if advance and _open_following_station_level(receipt):
		return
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


func _sync_signal_route() -> void:
	if _station_route == null or _station_route.station_key != &"signal":
		return
	var cleared := PackedInt32Array()
	var resume_id := 0
	for id in range(1, SignalAttempt.levels().size() + 1):
		if not _signal_attempts.has(id):
			var opened: SignalAttempt = SignalAttempt.open(signal_save_path, id)
			opened.verified_play_saved.connect(_record_home_play.bind(&"signal", id))
			_signal_attempts[id] = opened
		var attempt: SignalAttempt = _signal_attempts[id]
		if attempt.persisted_clear:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_progress(cleared, resume_id)


func _open_signal_board(id: int) -> bool:
	if not _signal_attempts.has(id):
		return false
	var attempt: SignalAttempt = _signal_attempts[id]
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
		_signal_board.progress_changed.connect(_sync_signal_route)
	if attempt.receipt_consumed and not attempt.letter_pending and attempt.inspect().ok:
		attempt.restart()
	_station_route.hide()
	_signal_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_signal_board.set_reduced_motion(reduced_motion)
	_signal_board.begin(attempt)
	_signal_board.fit(PortraitLayout.safe_area(size))
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		_sample_wechat_station.call_deferred(_signal_board, "signal")
	return true


func _return_to_signal_route(receipt: Dictionary, advance := false) -> void:
	if not _board_visible(_signal_board) or _station_route == null or _station_route.station_key != &"signal":
		return
	WechatPlatform.flush_saves()
	var attempt: SignalAttempt = _signal_board.attempt
	if receipt.is_empty():
		if advance or attempt.letter_pending or (attempt.cleared and not attempt.receipt_consumed):
			return
	else:
		if receipt != attempt.return_receipt():
			return
		if receipt.firstClear and not attempt.consume_receipt(str(receipt.completionId)):
			_signal_board.receipt_save_failed()
			return
	_sync_signal_route()
	if advance and _open_following_station_level(receipt):
		return
	_signal_board.hide()
	_station_route.show()
	_sync_home_activity()
	if receipt.get("firstClear", false):
		_station_route.focus_current()
		_station_route.celebrate_signal_return(receipt)


func _open_packing() -> bool:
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
		var progress := PackingAttempt.read_progress(packing_save_path)
		_packing_cleared = progress.cleared
		_packing_resume_id = progress.resume_id
		_update_packing_progress()
	_place_packing(PortraitLayout.safe_area(size))
	_on_packing = true
	_stage.hide()
	_packing_route.open(reduced_motion)
	_sync_home_activity()
	return true


func _wechat_enter_packing_route() -> bool:
	# map.tres references its entire painted tile and its decoration layers.
	# Read them across frames while the cover is up, then let the real map
	# resolve the same cached resources during construction.
	var paths: Array[String] = []
	var known := {}
	_wechat_motion_dependencies("res://assets/packing-route/map.tres", known, paths)
	_wechat_motion_dependencies(PACKING_ROUTE, known, paths)
	var retained: Array[Resource] = []
	var slice_start := Time.get_ticks_usec()
	var total_us := 0
	var longest_us := 0
	for path in paths:
		var at := Time.get_ticks_usec()
		retained.append(load(path))
		var elapsed := Time.get_ticks_usec() - at
		total_us += elapsed
		longest_us = maxi(longest_us, elapsed)
		if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
			if not await _wechat_next_frame() or not await _wechat_wait_until_ready():
				return false
			slice_start = Time.get_ticks_usec()
	var setup_at := Time.get_ticks_msec()
	var opened := _enter_station(&"packing")
	WechatPlatform.report("packing_route_prepare", {"reads": paths.size(), "textureMs": total_us / 1000.0,
		"maxReadMs": longest_us / 1000.0, "setupMs": Time.get_ticks_msec() - setup_at})
	return opened


func _place_packing(safe: Rect2) -> void:
	var unit := _route_unit(safe)
	_packing_route.fit(safe, unit)
	if is_instance_valid(_packing_board):
		_packing_board.fit(safe, unit)


func _route_unit(safe: Rect2) -> float:
	var pixel := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	return maxf(pixel, safe.size.x / 390.0)


func _leave_packing() -> void:
	if WechatPlatform.is_wechat():
		_wechat_return_home(_close_packing)
		return
	_change_route(_close_packing)


func _close_packing() -> void:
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
	if not await _wechat_begin_travel("正在进入 · 第 %d 关" % id) or not await _wechat_wait_until_ready():
		return
	var mounted := false
	if not _wechat_transition.cancelled:
		mounted = await WechatPlatform.mount(&"packing-board")
	if not await _wechat_wait_until_ready():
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
	return _on_packing and is_instance_valid(_packing_route) and _packing_route.get_instance_id() == route_id \
		and (_packing_route.is_visible_in_tree() or (continuing and _board_visible(_packing_board))) \
		and not _packing_route.is_queued_for_deletion()


func _show_packing_board(id: int, replay: bool, continuing := false) -> void:
	var route_id := _packing_route.get_instance_id()
	var fresh_view := _packing_board == null
	if fresh_view:
		if WechatPlatform.is_wechat():
			if not await _wechat_prepare_packing_board(route_id):
				return
			# These scripts are independent cold-load costs. Holding them until
			# the PackedScene loads keeps Godot from parsing them in one frame.
			var dependencies: Array[Resource] = []
			var reads := {}
			var scene_ms := 0
			var slice_start := Time.get_ticks_usec()
			for path in ["res://scenes/packing/packing_board_art.gd", "res://scenes/packing/packing_gesture_paint.gd",
					"res://scenes/packing/packing_takeoff_art.gd"]:
				var started := Time.get_ticks_msec()
				dependencies.append(load(path))
				var duration := Time.get_ticks_msec() - started
				reads[path.get_file()] = duration
				scene_ms += duration
				if Time.get_ticks_usec() - slice_start >= PACKING_LOAD_SLICE_USEC:
					if not await _wechat_next_frame() or not await _wechat_wait_until_ready() or not _wechat_packing_route_active(route_id):
						return
					slice_start = Time.get_ticks_usec()
			var scene_at := Time.get_ticks_msec()
			var scene := load(PACKING_BOARD) as PackedScene
			var remaining := Time.get_ticks_msec() - scene_at
			reads["boardSceneMs"] = remaining
			scene_ms += remaining
			if scene == null or not await _wechat_next_frame() or not await _wechat_wait_until_ready() or not _wechat_packing_route_active(route_id):
				return
			var attach_at := Time.get_ticks_msec()
			var board := scene.instantiate() as Control
			board.hide()
			add_child(board)
			WechatPlatform.report("packing_scene_attach", {"sceneMs": scene_ms, "reads": reads,
				"attachMs": Time.get_ticks_msec() - attach_at})
			if not await _wechat_next_frame() or not _wechat_packing_route_active(route_id):
				board.queue_free()
				return
			_packing_board = board
		else:
			var scene := load(PACKING_BOARD) as PackedScene
			_packing_board = scene.instantiate() as Control
			add_child(_packing_board)
		move_child(_packing_board, _settings.get_index())
		_packing_board.set_sound_enabled(_preferences.enabled(&"sound"))
		_packing_board.set_reduced_motion(reduced_motion)
		_packing_board.ui_click_requested.connect(_play_home_click)
		_packing_board.menu_requested.connect(_open_packing_menu)
		_packing_board.back_requested.connect(_return_to_packing_route)
		_packing_board.continue_requested.connect(_continue_packing_level)
		_packing_board.progress_changed.connect(_update_packing_progress)
	var next_attempt := _packing_attempt
	var begin_board := next_attempt == null or int(next_attempt.level.id) != id
	if begin_board:
		next_attempt = PackingAttempt.new(packing_save_path, id)
		next_attempt.verified_play_saved.connect(_record_home_play.bind(&"packing", id))
	if replay:
		if next_attempt.is_full():
			next_attempt.restart()
			begin_board = true
	if begin_board or fresh_view:
		if WechatPlatform.is_wechat():
			var warm_started := Time.get_ticks_msec()
			var atlas_hits: int = _packing_board.wechat_begin_fabric(next_attempt, continuing)
			var longest := 0
			var yields := 0
			var slice_start := Time.get_ticks_usec()
			var longest_slice := 0
			while true:
				var step_at := Time.get_ticks_msec()
				var ready: bool = _packing_board.wechat_step_fabric()
				longest = maxi(longest, Time.get_ticks_msec() - step_at)
				var slice_us := Time.get_ticks_usec() - slice_start
				longest_slice = maxi(longest_slice, slice_us)
				if ready:
					break
				if slice_us < PACKING_LOAD_SLICE_USEC:
					continue
				yields += 1
				if not await _wechat_next_frame() or not await _wechat_wait_until_ready() \
						or not _wechat_packing_route_active(route_id, continuing):
					return
				slice_start = Time.get_ticks_usec()
			WechatPlatform.report("packing_orientation_warm", {"durationMs": Time.get_ticks_msec() - warm_started,
				"maxStepMs": longest, "maxSliceMs": longest_slice / 1000.0, "reusedAtlases": atlas_hits, "yieldedFrames": yields})
			if not await _wechat_wait_until_ready() or not _wechat_packing_route_active(route_id, continuing):
				return
		_packing_attempt = next_attempt
		_packing_board.begin(_packing_attempt)
		if WechatPlatform.is_wechat() and continuing:
			# The old reduced-motion frame may still draw its partners while warming.
			# Prune those atlases only after the board switches, without yielding.
			_packing_board.wechat_begin_fabric(next_attempt)
		_place_packing(PortraitLayout.safe_area(size))
	if replay:
		_packing_board.show_replay_notice()
	_packing_return = PackingReturn.NONE
	_packing_auto_advanced = continuing
	_packing_route.hide()
	_packing_board.show()
	_sync_home_activity()
	if WechatPlatform.is_wechat():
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
	var route_id := _packing_route.get_instance_id()
	var started := Time.get_ticks_msec()
	# This station and board are already mounted. Keep the departed/faded frame
	# visible while warming new partner poses; never insert a travel/loading page.
	if not WechatPlatform.flush_saves():
		WechatPlatform.report("packing_continue_save_failed", {"level": int(source.level.id)})
		_packing_board.cancel_takeoff()
		return
	if not await _wechat_wait_until_ready():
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
		"durationMs": Time.get_ticks_msec() - started, "covered": false})


func _return_to_packing_route() -> void:
	if _packing_continuing:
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
	_packing_route.show()
	_sync_home_activity()
	if completed != PackingReturn.NONE:
		_packing_route.celebrate_return(int(_packing_attempt.level.id), completed == PackingReturn.FIRST_CLEAR)
	elif auto_advanced:
		_packing_route.focus_current()


func _wechat_return_to_packing_route() -> void:
	if not _board_visible(_packing_board) or _wechat_is_travelling():
		return
	if not await _wechat_begin_travel("正在返回 · 船舱航线", false):
		return
	_wechat_transition.mark_target_loading()
	WechatPlatform.flush_saves()
	if not await _wechat_next_frame():
		return
	var completed := _packing_return
	var level := int(_packing_attempt.level.id)
	_packing_return = PackingReturn.NONE
	var auto_advanced := _packing_auto_advanced
	_packing_auto_advanced = false
	_packing_board.hide()
	_packing_board.cancel_takeoff()
	var parked_atlas_bytes: int = _packing_board.wechat_park_fabric()
	_packing_board.queue_free()
	_packing_board = null
	if not await _wechat_next_frame():
		return
	if not await _wechat_next_frame():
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
		elif _packing_attempt.started:
			_packing_resume_id = id
	_packing_route.set_progress(_packing_cleared, _packing_resume_id)


func _open_packing_menu() -> void:
	if _begin_modal():
		_play_home_click()
		_show_packing_menu()


func _show_packing_menu() -> void:
	if _packing_route.visible:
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


func _game_menu_action(action: StringName) -> void:
	if not _modal_open or _paused or not _focused or not _settings.action_available(action):
		return
	match action:
		&"resume":
			_close_panel()
		&"rules":
			if _on_packing and _board_visible(_packing_board) and int(_packing_attempt.level.id) == 1:
				_packing_board.show_rules()
				_close_panel()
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


func _input(_event: InputEvent) -> void:
	if _route_transition != null:
		get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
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
	if _phase != Phase.HOME or _route_transition != null or _modal_open or _packing_continuing or _paused or not _focused:
		return false
	_quit_on_back = get_tree().quit_on_go_back
	get_tree().quit_on_go_back = false
	_modal_open = true
	_sync_home_activity()
	return true


func _dismiss_panel() -> void:
	if _modal_open and not _paused and _focused:
		_play_home_click()
		_close_panel()


func _close_panel() -> void:
	_settings.hide()
	if is_instance_valid(_station_guide) and _station_guide.visible:
		_station_guide.close()
	_modal_open = false
	get_tree().quit_on_go_back = _quit_on_back
	_sync_home_activity()


func _exit_tree() -> void:
	if _wechat_is_travelling():
		_wechat_transition.hide()
		_wechat_transition.transitioning = false
		get_tree().quit_on_go_back = _quit_from_home
	elif _route_transition != null or _on_packing or _station_route != null:
		get_tree().quit_on_go_back = _quit_from_home
	elif _modal_open:
		get_tree().quit_on_go_back = _quit_on_back


func _apply_preferences() -> void:
	reduced_motion = _forced_reduction or _preferences.enabled(&"reduced_motion")
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"Music"), not _preferences.enabled(&"music"))
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"SFX"), not _preferences.enabled(&"sound"))
	WechatPlatform.set_audio_preference("Music", _preferences.enabled(&"music"))
	WechatPlatform.set_audio_preference("SFX", _preferences.enabled(&"sound"))
	if is_instance_valid(_home):
		_home.set_reduced_feedback(reduced_motion)
		if is_instance_valid(_home.motion):
			if not reduced_motion and _home.motion.get_node_or_null("Sky") == null:
				if WechatPlatform.is_wechat():
					_drop_wechat_home_motion()
					_load_wechat_motion.call_deferred(false)
				else:
					_home.motion.queue_free()
					_home.motion = null
					_attach_native_home_motion()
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
	var suspended := _paused or not _focused or _modal_open or _packing_continuing or _route_transition != null or _wechat_is_travelling()
	var on_route := _on_packing or _station_route != null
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
	var suspended := _paused or not _focused
	_voyage.stream_paused = suspended
	_orbit.stream_paused = suspended
	if suspended:
		_home_click.stop()
	for tween in [_route_transition, _music_fade]:
		if tween == null:
			continue
		if suspended:
			tween.pause()
		else:
			tween.play()


func _record_home_play(station: StringName, level: int) -> void:
	if _journey == null:
		return
	_journey.record_play(station, level)
	var attempt := _home_attempt(station, level)
	if attempt == null:
		_journey_dirty[station] = true
	else:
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
	for station: StringName in HomeJourney.STATIONS:
		await get_tree().process_frame
		while is_inside_tree() and (_paused or not _focused):
			await get_tree().process_frame
		if not is_inside_tree():
			return
		if not _journey_summaries.has(station):
			_refresh_journey_station(station)


func _refresh_journey_station(station: StringName) -> void:
	if _journey == null:
		return
	var dirty := _journey_dirty.erase(station)
	if _journey_summaries.has(station) and not dirty:
		if _journey_pending.has(station):
			var pending: Dictionary = _journey_pending[station]
			_journey_pending.erase(station)
			var summary := _journey.apply_attempt(station, pending.level, pending.attempt)
			if not summary.is_empty():
				_journey_summaries[station] = summary
				var resolved := _journey.resolve(_journey_summaries)
				_home.set_journey(resolved.stations, resolved.recommended)
			else:
				_journey_dirty[station] = true
		if not _journey_dirty.has(station):
			return
	var paths := {
		&"packing": packing_save_path, &"signal": signal_save_path, &"chart": chart_save_dir,
		&"bridge": bridge_save_path, &"convoy": convoy_save_path,
	}
	_journey_pending.erase(station)
	_journey_summaries[station] = _journey.scan_current(station, paths[station])
	var journey := _journey.resolve(_journey_summaries)
	_home.set_journey(journey.stations, journey.recommended)


func _show_home() -> void:
	_stage.remove_child(_loading)
	_loading.queue_free()
	_loading = null
	if not journey_save_path.is_empty():
		_journey = HomeJourney.new(journey_save_path)
		_home.set_journey({}, false)
		_scan_home_journey.call_deferred()
	_home.show()
	_sync_home_activity()
	if WechatPlatform.is_wechat():
		if is_instance_valid(_wechat_plate):
			_wechat_plate.queue_free()
			_wechat_plate = null
		_load_wechat_motion.call_deferred()
	else:
		_home.motion.start()
	_set_phase(Phase.HOME)
	_sync_music()


func _set_phase(next: Phase) -> void:
	_phase = next
	phase_changed.emit(phase_name())


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_GO_BACK_REQUEST:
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
		_sync_media_pause()
	if is_instance_valid(_loading):
		_loading.suspend(_paused or not _focused)
	if is_instance_valid(_home):
		_sync_home_activity()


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
	if not await _wechat_next_frame():
		return
	close_station.call()
	if not await _wechat_next_frame():
		return
	if not await _wechat_next_frame():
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
	_wechat_transition.begin(copy, reduced_motion, cancellable)
	get_tree().quit_on_go_back = false
	_sync_home_activity()
	if not await _wechat_next_paint():
		return false
	WechatPlatform.report("travel_cover_painted", {"destination": copy})
	return true


func _wechat_wait_until_ready() -> bool:
	while is_inside_tree() and not is_queued_for_deletion() and (_modal_open or _paused or not _focused):
		await get_tree().process_frame
	return is_inside_tree() and not is_queued_for_deletion()


func _wechat_finish_travel(destination: String) -> bool:
	if not await _wechat_next_paint():
		return false
	WechatPlatform.report("travel_target_painted", {"destination": destination, "covered": _wechat_transition.visible})
	await _wechat_transition.finish(reduced_motion)
	if not is_inside_tree() or is_queued_for_deletion():
		return false
	_finish_route_change(Callable())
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
	return await _wechat_next_frame()


func _wechat_next_frame() -> bool:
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


func _load_wechat_motion(initial := true, allow_during_travel := false) -> void:
	if not is_inside_tree() or is_queued_for_deletion() or _wechat_motion_loading or is_instance_valid(_home.motion):
		return
	_wechat_motion_loading = true
	if initial:
		if DisplayServer.get_name() != "headless":
			_home.queue_redraw()
			await RenderingServer.frame_post_draw
		if not is_inside_tree() or is_queued_for_deletion():
			_wechat_motion_loading = false
			return
		WechatPlatform.report("loading_to_home")
		WechatPlatform.ready()
	if not await _wechat_next_frame():
		_wechat_motion_loading = false
		return
	var paths: Array[String] = []
	var motion_path := _home_motion_path()
	_wechat_motion_dependencies(motion_path, {}, paths)
	var retained: Array[Resource] = []
	var read_us := 0
	var slowest_us := 0
	var slowest_path := ""
	for path in paths:
		if not await _wechat_wait_until_ready():
			_wechat_motion_loading = false
			return
		if (not allow_during_travel and _wechat_is_travelling()) or _on_packing or _station_route != null:
			_wechat_motion_loading = false
			return
		var started := Time.get_ticks_usec()
		retained.append(load(path))
		var elapsed_us := Time.get_ticks_usec() - started
		read_us += elapsed_us
		if elapsed_us > slowest_us:
			slowest_us = elapsed_us
			slowest_path = path
		if not await _wechat_next_frame():
			_wechat_motion_loading = false
			return
	_wechat_motion_loading = false
	if (not allow_during_travel and _wechat_is_travelling()) or _on_packing or _station_route != null:
		return
	var last := Time.get_ticks_usec()
	_home.motion_scene = load(motion_path) as PackedScene
	var scene_us := Time.get_ticks_usec() - last
	read_us += scene_us
	var attach_started := Time.get_ticks_usec()
	_home.prepare_motion(_stage, _backdrop, reduced_motion, meteor_seed)
	_home.motion.start()
	_sync_home_activity()
	WechatPlatform.report("home_motion_attached", {"durationMs": read_us / 1000.0,
		"sceneLoadMs": scene_us / 1000.0, "attachMs": (Time.get_ticks_usec() - attach_started) / 1000.0,
		"slowestReadMs": slowest_us / 1000.0, "slowestResource": slowest_path})
	if await _wechat_next_frame():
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


func _release_wechat_station() -> void:
	if not _wechat_packing_textures.is_empty():
		var art := load("res://scenes/packing/packing_board_art.gd") as GDScript
		art.release_wechat_fabric_cache()
		var released := _wechat_packing_textures.size()
		_wechat_packing_textures.clear()
		WechatPlatform.report("packing_station_cache_released", {"textures": released})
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
			if not await _wechat_next_frame() or not await _wechat_wait_until_ready() or not _wechat_packing_route_active(route_id):
				return false
			slice_start = Time.get_ticks_usec()
	_wechat_packing_textures = textures
	steps["totalDecodeMs"] = total
	WechatPlatform.report("packing_scene_preload", steps)
	return true


func _sample_wechat_station(board: Control, station: String) -> void:
	if not await _wechat_next_frame() or not is_instance_valid(board) or not board.visible:
		return
	WechatPlatform.report("station_playable", {"station": station})
	WechatPlatform.scene_memory(station)
	var started := Time.get_ticks_msec()
	var frames := 0
	while Time.get_ticks_msec() - started < 2000:
		if not await _wechat_next_frame() or not is_instance_valid(board) or not board.visible:
			return
		frames += 1
	WechatPlatform.report("station_fps", {"station": station, "fps": 1000.0 * frames / (Time.get_ticks_msec() - started)})
