extends Control

signal phase_changed(next: String)
signal resource_requested(key: String)
signal chart_returned(receipt: Dictionary)
signal bridge_returned(receipt: Dictionary)
signal convoy_returned(receipt: Dictionary)

const PortraitLayout := preload("res://shared/portrait_layout.gd")
const Preferences := preload("res://shared/preferences.gd")
const HomeJourney := preload("res://app/home_journey.gd")
const PACKING_ROUTE := "res://scenes/packing/packing_route.tscn"
const STATION_ROUTE := "res://scenes/route/station_route.tscn"
const STATION_GUIDE := "res://scenes/guides/station_guide.tscn"
const PACKING_BOARD := "res://scenes/packing/packing_board.tscn"
const PackingAttempt := preload("res://scenes/packing/packing_attempt.gd")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const SIGNAL_BOARD := "res://scenes/star-letter-weaving/signal_board.tscn"
const SIGNAL_LEVEL := "res://assets/signal-play/s01.tres"
const ChartAttempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const CHART_BOARD := "res://scenes/star-chart-puzzle/chart_board.tscn"
const CHART_CATALOG := "res://assets/chart-play/catalog.tres"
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
var packing_save_path := "user://packing-p01.cfg"
var signal_save_path := "user://signal-s01.cfg"
var bridge_save_path := "user://bridge-workshop"
var convoy_save_path := "user://starport-convoy"
var chart_save_dir := "user://star-chart-puzzle"
var _native_capsule := Rect2()
var meteor_seed := 0
var resource_paths: Dictionary[String, String] = {
	"dock": "res://assets/dock.png",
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
var _forced_reduction := false
var _quit_on_back := true
var _modal_open := false
var _packing_route: Control
var _station_route: Control
var _station_guide: Control
var _signal_board: Control
var _signal_attempt: SignalAttempt
var _chart_board: Control
var _chart_attempt: ChartAttempt
var _chart_attempts: Dictionary = {}
var _chart_catalog: Dictionary = {}
var _chart_return_consumed: Dictionary = {}
var _bridge_board: Control
var _bridge_attempts: Dictionary = {}
var _convoy_board: Control
var _convoy_attempts: Dictionary = {}
var _packing_board: Control
var _packing_attempt: PackingAttempt
var _packing_cleared := PackedInt32Array()
var _packing_resume_id := 0
var _packing_return := PackingReturn.NONE
var _route_transition: Tween
var _music_fade: Tween
var _current_music: AudioStreamPlayer
var _on_packing := false
var _quit_from_home := true

@onready var _stage: Control = $Stage
@onready var _backdrop: TextureRect = $Stage/Backdrop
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
	if is_instance_valid(_chart_board):
		_chart_board.fit(safe)
	if is_instance_valid(_bridge_board):
		_bridge_board.fit(safe)
	if is_instance_valid(_convoy_board):
		_convoy_board.fit(safe)
	if is_instance_valid(_station_guide) and _station_guide.visible:
		_fit_station_guide(safe)


func phase_name() -> String:
	return LABELS[_phase]


func retry() -> void:
	if _phase != Phase.FAILED or _paused or not _focused:
		return
	_set_phase(Phase.RETRYING)
	_loading.begin_retry(reduced_motion)
	_request_missing()


func _start() -> void:
	_loading.begin_wait(reduced_motion)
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
			if (resource is Texture2D if key == "dock" else resource is PackedScene):
				_resources[key] = resource
				if key == "dock":
					_backdrop.texture = resource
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
	_loading.set_progress(float(_resources.size()) / resource_paths.size())
	if _phase == Phase.LOADING and not reduced_motion:
		_cold_elapsed += delta
		_loading.advance_progress(delta)
		if _cold_elapsed < COLD_DWELL or not _loading.progress_complete():
			return
	if ready:
		_arrive()


func _fail() -> void:
	_loading.show_failure()
	_set_phase(Phase.FAILED)


func _arrive() -> void:
	var scene := _resources["home"] as PackedScene
	_home = scene.instantiate()
	_home.hide()
	_stage.add_child(_home)
	_home.prepare_motion(_stage, _backdrop, reduced_motion, meteor_seed)
	_home.settings_requested.connect(_open_settings)
	_home.station_requested.connect(_open_station)
	var settings_scene := _resources["settings"] as PackedScene
	_settings = settings_scene.instantiate()
	add_child(_settings)
	_settings.dismiss_requested.connect(_close_panel)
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


func _place_home_menu(safe: Rect2) -> void:
	var pixel := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	# Keep the phone-size minimum and scale the corner inset along with the icon
	# when the same scene is displayed in a larger desktop or HiDPI viewport.
	var menu_unit := maxf(pixel, PortraitLayout.DESIGN.x * _stage.scale.x / 390.0)
	var local_unit := menu_unit / _stage.scale.x
	_home.place_menu((Vector2(maxf(_stage.position.x, safe.position.x) + 34.0 * menu_unit,
		safe.position.y + 30.0 * menu_unit) - _stage.position) / _stage.scale, 34.0 * local_unit, 44.0 * local_unit)


func _place_settings(safe: Rect2) -> void:
	var unit := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	if OS.get_name() in ["Android", "iOS"]:
		unit = maxf(unit, safe.size.x / 390.0)
	_settings.fit(safe, unit)


## Host bridge coordinates in this client viewport. Native controls stay outside the canvas.
func set_native_capsule(bounds: Rect2) -> void:
	_native_capsule = bounds
	if is_instance_valid(_chart_board):
		_chart_board.set_native_capsule(bounds)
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
	if _phase != Phase.HOME or _route_transition != null or _modal_open or _paused or not _focused or _on_packing or _station_route != null:
		return
	_play_home_click()
	_quit_from_home = get_tree().quit_on_go_back
	_change_route(_enter_station.bind(route), _notice_unavailable.bind(route))


func _enter_station(route: StringName) -> void:
	if route == &"packing":
		_open_packing()
	else:
		_open_station_route(route)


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
		_open_signal_attempt()
		_sync_signal_route()
	elif key == &"chart":
		_open_chart_attempts()
		_sync_chart_route()
	elif key == &"bridge":
		_sync_bridge_route()
	elif key == &"convoy":
		_sync_convoy_route()
	_station_route.back_requested.connect(_leave_station_route)
	_station_route.menu_requested.connect(_open_station_menu)
	_station_route.level_requested.connect(_show_station_level)
	_place_station(PortraitLayout.safe_area(size))
	_stage.hide()
	_station_route.open(reduced_motion)
	_sync_home_activity()
	return true


func _place_station(safe: Rect2) -> void:
	_station_route.fit(safe, _route_unit(safe))


func _leave_station_route() -> void:
	_change_route(_close_station_route)


func _close_station_route() -> void:
	var closed := _station_route
	_refresh_journey_station(closed.station_key)
	_station_route = null
	remove_child(closed)
	closed.queue_free()
	_stage.show()
	_sync_home_activity()


func _show_station_level(id: int) -> void:
	if _route_transition != null:
		return
	if _station_route.station_key == &"convoy":
		if _station_route.level_state(id) in [&"current", &"complete"]:
			_open_convoy_board(id)
		return
	if _station_route.station_key == &"bridge":
		if _station_route.level_state(id) in [&"current", &"complete"] and _open_bridge_board(id):
			return
		return
	if _station_route.station_key == &"chart":
		if _station_route.level_state(id) not in [&"current", &"complete"]:
			return
		if _open_chart_board(id):
			return
	if _station_route.station_key == &"signal" and id == 1 and _open_signal_board():
		return
	if _begin_modal():
		_settings.open_notice("第 %d 关" % id, "盘面正在准备")
		_place_settings(PortraitLayout.safe_area(size))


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
		if attempt.cleared:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_progress(cleared, resume_id)


func _open_convoy_board(id: int) -> void:
	if not _convoy_attempts.has(id):
		return
	if not is_instance_valid(_convoy_board):
		var scene := load(CONVOY_BOARD) as PackedScene
		if scene == null:
			return
		_convoy_board = scene.instantiate()
		_convoy_board.hide()
		add_child(_convoy_board)
		move_child(_convoy_board, _settings.get_index())
		_convoy_board.back_requested.connect(_return_to_convoy_route)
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


func _return_to_convoy_route(receipt: Dictionary) -> void:
	if not _convoy_is_open() or _station_route == null:
		return
	var attempt: ConvoyAttempt = _convoy_board.attempt
	_convoy_board.hide()
	_sync_convoy_route()
	_station_route.show()
	_sync_home_activity()
	if not receipt.is_empty() and receipt == attempt.completion_receipt() and attempt.consume_receipt(str(receipt.completionId)):
		_station_route.focus_current()
		_station_route.celebrate_convoy_return(receipt)
		convoy_returned.emit(receipt)


func _convoy_is_open() -> bool:
	return is_instance_valid(_convoy_board) and _convoy_board.visible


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
		if attempt.cleared:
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
	return true


func _open_bridge_rules() -> void:
	if _begin_modal():
		_show_station_guide(&"bridge")


func _return_to_bridge_route(receipt: Dictionary) -> void:
	if not is_instance_valid(_bridge_board) or not _bridge_board.visible or _station_route == null:
		return
	var attempt: BridgeAttempt = _bridge_board.attempt
	_bridge_board.hide()
	_sync_bridge_route()
	_station_route.show()
	_sync_home_activity()
	if receipt.is_empty() or receipt != attempt.completion_receipt():
		return
	if attempt.consume_receipt(str(receipt.completionId)):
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
	for puzzle: Dictionary in _chart_catalog.puzzles.values():
		var id := str(puzzle.id).trim_prefix("J").to_int()
		var attempt := ChartAttempt.new()
		var path := chart_save_dir.path_join("j%02d.cfg" % id) if not chart_save_dir.is_empty() else ""
		attempt.configure(puzzle, "jigsaw:%02d" % id, path)
		attempt.verified_play_saved.connect(_record_home_play.bind(&"chart", id))
		_chart_attempts[id] = attempt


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
		if attempt.cleared:
			cleared.append(id)
		elif attempt.started and resume_id == 0:
			resume_id = id
	_station_route.set_chart_progress(available, cleared, resume_id)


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
	_station_route.hide()
	_chart_board.set_reduced_motion(reduced_motion)
	_chart_board.set_sound_enabled(_preferences.enabled(&"sound"))
	_chart_board.begin(_chart_attempt, _chart_catalog.get("finishMarks", {}))
	_chart_board.fit(PortraitLayout.safe_area(size))
	_chart_board.set_native_capsule(_native_capsule)
	_chart_board.show()
	_sync_home_activity()
	return true


func _return_to_chart_route(receipt: Dictionary) -> void:
	if _chart_board == null or not _chart_board.visible or _station_route == null:
		return
	_chart_board.hide()
	_sync_chart_route()
	_station_route.show()
	var result := _chart_attempt.completion_receipt()
	var new_receipt := false
	if not receipt.is_empty() and receipt == result:
		var completion_id := str(result.completionId)
		new_receipt = not _chart_return_consumed.has(completion_id) and not _chart_attempt.receipt_consumed
		_chart_return_consumed[completion_id] = true
		_chart_attempt.consume_receipt(completion_id)
		if new_receipt and result.firstClear:
			_station_route.focus_current()
	_sync_home_activity()
	if new_receipt:
		chart_returned.emit(result)


func _open_signal_attempt() -> void:
	if _signal_attempt != null:
		return
	var catalog := load(SIGNAL_LEVEL) as JSON
	if catalog != null:
		_signal_attempt = SignalAttempt.new(signal_save_path, catalog.data)
		_signal_attempt.verified_play_saved.connect(_record_home_play.bind(&"signal", 1))


func _sync_signal_route() -> void:
	if _signal_attempt == null or _station_route == null or _station_route.station_key != &"signal":
		return
	var cleared := PackedInt32Array([1]) if _signal_attempt.cleared else PackedInt32Array()
	_station_route.set_progress(cleared, 1 if _signal_attempt.started and not _signal_attempt.cleared else 0)


func _open_signal_board() -> bool:
	if _signal_attempt == null:
		return false
	if _signal_board == null:
		var scene := load(SIGNAL_BOARD) as PackedScene
		if scene == null:
			return false
		_signal_board = scene.instantiate() as Control
		add_child(_signal_board)
		move_child(_signal_board, _settings.get_index())
		_signal_board.back_requested.connect(_return_to_signal_route)
		_signal_board.menu_requested.connect(_open_station_menu)
		_signal_board.progress_changed.connect(_sync_signal_route)
	if _signal_attempt.cleared and not _signal_attempt.letter_pending and _signal_attempt.inspect().ok:
		if _signal_attempt.receipt_consumed:
			_signal_attempt.restart()
		else:
			# A quit between closing the letter and confirming arrival must reopen it.
			_signal_attempt.read()
	_station_route.hide()
	_signal_board.set_reduced_motion(reduced_motion)
	_signal_board.begin(_signal_attempt)
	_signal_board.fit(PortraitLayout.safe_area(size))
	_sync_home_activity()
	return true


func _return_to_signal_route(receipt: Dictionary) -> void:
	_signal_board.hide()
	_sync_signal_route()
	_station_route.show()
	if not receipt.is_empty() and receipt.get("firstClear", false):
		_station_route.focus_current()
	_sync_home_activity()
	if receipt.get("firstClear", false) and _signal_attempt.consume_receipt(str(receipt.completionId)):
		_station_route.celebrate_signal_return(receipt)


func _open_packing() -> bool:
	if _packing_route == null:
		var scene := load(PACKING_ROUTE) as PackedScene
		if scene == null:
			return false
		var route := scene.instantiate() as Control
		route.hide()
		add_child(route)
		route.load_route()
		_packing_route = route
		move_child(_packing_route, _settings.get_index())
		_packing_route.back_requested.connect(_leave_packing)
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


func _place_packing(safe: Rect2) -> void:
	var unit := _route_unit(safe)
	_packing_route.fit(safe, unit)
	if is_instance_valid(_packing_board):
		_packing_board.fit(safe, unit)


func _route_unit(safe: Rect2) -> float:
	var pixel := 1.0 / get_viewport().get_stretch_transform().get_scale().x
	return maxf(pixel, safe.size.x / 390.0)


func _leave_packing() -> void:
	_change_route(_close_packing)


func _close_packing() -> void:
	_refresh_journey_station(&"packing")
	_on_packing = false
	_packing_route.hide()
	_stage.show()
	_sync_home_activity()


func _show_packing_level(id: int) -> void:
	if _route_transition != null:
		return
	var state: StringName = _packing_route.level_state(id)
	if state == &"current" or state == &"complete":
		_show_packing_board(id, state == &"complete")


func _show_packing_board(id: int, replay: bool) -> void:
	_packing_return = PackingReturn.NONE
	if _packing_board == null:
		var scene := load(PACKING_BOARD) as PackedScene
		_packing_board = scene.instantiate() as Control
		add_child(_packing_board)
		move_child(_packing_board, _settings.get_index())
		_packing_board.set_reduced_motion(reduced_motion)
		_packing_board.menu_requested.connect(_open_packing_menu)
		_packing_board.back_requested.connect(_return_to_packing_route)
		_packing_board.progress_changed.connect(_update_packing_progress)
	var begin_board := _packing_attempt == null or int(_packing_attempt.level.id) != id
	if begin_board:
		_packing_attempt = PackingAttempt.new(packing_save_path, id)
		_packing_attempt.verified_play_saved.connect(_record_home_play.bind(&"packing", id))
	if replay:
		# The route also retains clears confirmed during this session if a save failed.
		_packing_attempt.cleared = true
		if _packing_attempt.is_full():
			_packing_attempt.restart()
			begin_board = true
	if begin_board:
		_packing_board.begin(_packing_attempt)
		_place_packing(PortraitLayout.safe_area(size))
	if replay:
		_packing_board.show_replay_notice()
	_packing_route.hide()
	_packing_board.show()
	_sync_home_activity()


func _return_to_packing_route() -> void:
	if not _packing_board.visible:
		return
	var completed := _packing_return
	_packing_return = PackingReturn.NONE
	_packing_board.hide()
	_packing_board.cancel_takeoff()
	_packing_route.show()
	_sync_home_activity()
	if completed != PackingReturn.NONE:
		_packing_route.celebrate_return(int(_packing_attempt.level.id), completed == PackingReturn.FIRST_CLEAR)


func _update_packing_progress() -> void:
	if _packing_attempt != null:
		var id := int(_packing_attempt.level.id)
		if _packing_attempt.cleared:
			var first_clear := id not in _packing_cleared
			if first_clear:
				_packing_cleared.append(id)
			if _packing_board.visible and _packing_attempt.is_full() and _packing_return == PackingReturn.NONE:
				_packing_return = PackingReturn.FIRST_CLEAR if first_clear else PackingReturn.REPLAY
			if _packing_resume_id == id:
				_packing_resume_id = 0
		elif _packing_attempt.started:
			_packing_resume_id = id
	_packing_route.set_progress(_packing_cleared, _packing_resume_id)


func _open_packing_menu() -> void:
	if _begin_modal():
		_show_packing_menu()


func _show_packing_menu() -> void:
	if _packing_route.visible:
		_settings.open_route(_preference_values(), _forced_reduction)
	else:
		_settings.open_packing(_preference_values(), _forced_reduction)
	_place_settings(PortraitLayout.safe_area(size))


func _open_station_menu() -> void:
	if _begin_modal():
		_show_station_menu()


func _show_station_menu() -> void:
	if is_instance_valid(_chart_board) and _chart_board.visible:
		_settings.open_chart(_preference_values(), _forced_reduction)
	elif is_instance_valid(_bridge_board) and _bridge_board.visible:
		_settings.open_packing(_preference_values(), _forced_reduction)
	else:
		_settings.open_route(_preference_values(), _forced_reduction)
	_place_settings(PortraitLayout.safe_area(size))


func _show_station_guide(key: StringName) -> void:
	if _station_guide == null:
		var scene := load(STATION_GUIDE) as PackedScene
		if scene != null:
			_station_guide = scene.instantiate()
			add_child(_station_guide)
			_station_guide.dismiss_requested.connect(_close_panel)
	var safe := PortraitLayout.safe_area(size)
	if _station_guide != null and _station_guide.open_guide(key):
		_settings.hide()
		_fit_station_guide(safe)
	else:
		_settings.open_notice("玩法说明", "说明暂未载入")
		_place_settings(safe)


func _fit_station_guide(safe: Rect2) -> void:
	# The bridge editing menu uses a compact resume icon. Its full-page
	# guide has an independent leather footer rather than inheriting that width.
	var bridge_in_play := is_instance_valid(_bridge_board) and _bridge_board.visible
	_station_guide.fit(safe, _route_unit(safe), _settings.return_game_width(), bridge_in_play or _convoy_is_open())


func _game_menu_action(action: StringName) -> void:
	if _station_route != null:
		if _convoy_is_open():
			match action:
				&"rules": _show_station_guide(&"convoy")
				&"resume": _close_panel()
				&"restart":
					_convoy_board.restart()
					_close_panel()
			return
		if is_instance_valid(_bridge_board) and _bridge_board.visible:
			match action:
				&"rules": _show_station_guide(&"bridge")
				&"resume": _close_panel()
				&"restart":
					_bridge_board.restart()
					_close_panel()
			return
		if is_instance_valid(_chart_board) and _chart_board.visible:
			match action:
				&"rules": _show_station_guide(&"chart")
				&"resume": _close_panel()
				&"restart":
					_settings.open_chart_restart(str(_chart_attempt.puzzle.id), _chart_attempt.placed.size(),
						_chart_attempt.puzzle.pieces.size())
					_place_settings(PortraitLayout.safe_area(size))
				&"restart_cancel": _show_station_menu()
				&"restart_confirm":
					_close_panel()
					_chart_board.restart()
			return
		match action:
			&"rules": _show_station_guide(_station_route.station_key)
			&"resume": _close_panel()
		return
	match action:
		&"resume":
			_close_panel()
		&"rules":
			if _packing_route.visible or int(_packing_attempt.level.id) != 1:
				_show_station_guide(&"packing")
			else:
				_packing_board.show_rules()
				_close_panel()
		&"restart":
			if _packing_route.visible:
				return
			_settings.open_restart(int(_packing_attempt.level.id), _packing_attempt.placed_count(),
				_packing_attempt.poses.size())
			_place_settings(PortraitLayout.safe_area(size))
		&"restart_cancel":
			_show_packing_menu()
		&"restart_confirm":
			if _packing_route.visible:
				return
			_packing_board.restart()
			_close_panel()


func _back_from_packing() -> void:
	if is_instance_valid(_packing_board) and _packing_board.visible:
		_return_to_packing_route()
	else:
		_leave_packing()


func _input(_event: InputEvent) -> void:
	if _route_transition != null:
		get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
	if (_on_packing or _station_route != null) and not _modal_open and event.is_action_pressed(&"ui_cancel"):
		get_viewport().set_input_as_handled()
		_back_from_route()


func _back_from_route() -> void:
	if _convoy_is_open():
		_convoy_board.request_back()
	elif is_instance_valid(_bridge_board) and _bridge_board.visible:
		_bridge_board.request_back()
	elif is_instance_valid(_chart_board) and _chart_board.visible:
		_chart_board.request_back()
	elif is_instance_valid(_signal_board) and _signal_board.visible:
		_signal_board.request_back()
	elif _station_route != null:
		_leave_station_route()
	else:
		_back_from_packing()


func _begin_modal() -> bool:
	if _phase != Phase.HOME or _route_transition != null or _modal_open or _paused or not _focused:
		return false
	_quit_on_back = get_tree().quit_on_go_back
	get_tree().quit_on_go_back = false
	_modal_open = true
	_sync_home_activity()
	return true


func _close_panel() -> void:
	_settings.hide()
	if is_instance_valid(_station_guide) and _station_guide.visible:
		_station_guide.close()
	_modal_open = false
	get_tree().quit_on_go_back = _quit_on_back
	_sync_home_activity()


func _exit_tree() -> void:
	if _route_transition != null or _on_packing or _station_route != null:
		get_tree().quit_on_go_back = _quit_from_home
	elif _modal_open:
		get_tree().quit_on_go_back = _quit_on_back


func _apply_preferences() -> void:
	reduced_motion = _forced_reduction or _preferences.enabled(&"reduced_motion")
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"Music"), not _preferences.enabled(&"music"))
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"SFX"), not _preferences.enabled(&"sound"))
	if is_instance_valid(_home):
		_home.motion.set_reduced(reduced_motion)
	if is_instance_valid(_packing_route):
		_packing_route.set_reduced_motion(reduced_motion)
	if is_instance_valid(_packing_board):
		_packing_board.set_reduced_motion(reduced_motion)
	if is_instance_valid(_station_route):
		_station_route.set_reduced_motion(reduced_motion)
	if is_instance_valid(_signal_board):
		_signal_board.set_reduced_motion(reduced_motion)
	if is_instance_valid(_chart_board):
		_chart_board.set_reduced_motion(reduced_motion)
		_chart_board.set_sound_enabled(_preferences.enabled(&"sound"))
	if is_instance_valid(_bridge_board):
		_bridge_board.set_reduced_motion(reduced_motion)
		_bridge_board.set_sound_enabled(_preferences.enabled(&"sound"))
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


func _sync_home_activity() -> void:
	var suspended := _paused or not _focused or _modal_open or _route_transition != null
	var on_route := _on_packing or _station_route != null
	_home.set_interaction(not suspended and not on_route)
	_home.motion.suspend(suspended or on_route)
	if is_instance_valid(_packing_route):
		_packing_route.set_active(_on_packing and _packing_route.visible and not suspended)
	if is_instance_valid(_station_route):
		_station_route.set_active(_station_route.visible and not suspended)
	if is_instance_valid(_signal_board):
		_signal_board.set_active(_signal_board.visible and not suspended)
	if is_instance_valid(_chart_board):
		_chart_board.set_active(_chart_board.visible and not suspended)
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


func _play_home_click() -> void:
	if _preferences.enabled(&"sound"):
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
	if _journey != null:
		_journey.record_play(station, level)
		_journey_dirty[station] = true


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
		return
	var paths := {
		&"packing": packing_save_path, &"signal": signal_save_path, &"chart": chart_save_dir,
		&"bridge": bridge_save_path, &"convoy": convoy_save_path,
	}
	_journey_summaries[station] = HomeJourney.scan_station(station, paths[station])
	if _journey_summaries.size() == HomeJourney.STATIONS.size():
		var focus := _journey.resolve(_journey_summaries)
		_home.set_focus(focus.station, 0 if focus.kind == "recommend" else focus.level)


func _show_home() -> void:
	_stage.remove_child(_loading)
	_loading.queue_free()
	_loading = null
	if not journey_save_path.is_empty():
		_journey = HomeJourney.new(journey_save_path)
		_home.set_focus(&"")
		_scan_home_journey.call_deferred()
	_home.show()
	_sync_home_activity()
	_home.motion.start()
	_set_phase(Phase.HOME)
	_sync_music()


func _set_phase(next: Phase) -> void:
	_phase = next
	phase_changed.emit(phase_name())


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_GO_BACK_REQUEST:
			if _route_transition != null:
				return
			if _modal_open:
				if is_instance_valid(_station_guide) and _station_guide.visible:
					_close_panel()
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
	if is_instance_valid(_home) and is_instance_valid(_home.motion):
		_sync_home_activity()
