extends Node

var _boot: Control
var _api: JavaScriptObject
var _page := ""
var _busy := true
var _skiff := false
var _memory_at := 0
var _memory_enabled := false


func _init(boot: Control, api: JavaScriptObject) -> void:
	_boot = boot
	_api = api
	_memory_enabled = _boot.get_tree().root.has_node("WechatQA")


func _evaluate() -> Array:
	if _boot._modal_open:
		return ["still", false, false]
	var page := "ambient"
	var transitioning: bool = _boot.phase_name() != "home" or _boot._route_transition != null or _boot._wechat_is_travelling()
	var skiff := false
	# A journey scan can overlap a trip. Other ambient pages (e.g. a return
	# glint) must never be counted as Home animation.
	if not transitioning and not _boot._on_packing and _boot._station_route == null and not _boot.reduced_motion \
			and _boot._focused and not _boot._paused and is_instance_valid(_boot._home):
		var motion = _boot._home.motion
		skiff = is_instance_valid(motion) and motion.skiff_in_motion()
	var busy := transitioning
	busy = busy or _boot._wechat_motion_loading
	if _boot._folded and not busy:
		return ["still", false, false]
	# The previous board is still on screen while the next board's textures
	# are being prepared. Its static picture must not throttle this work to idle sleep.
	busy = busy or (_boot._packing_continuing and not _boot._paused and _boot._focused and not _boot._modal_open)
	# Only an active Home may keep the gate awake for its read-only journey scan.
	var home_scanning: bool = _boot._journey != null and _boot._journey_summaries.size() < _boot.HomeJourney.STATIONS.size() \
		and not _boot._on_packing and _boot._station_route == null and not _boot._paused and _boot._focused
	busy = busy or home_scanning or (_boot._return_active and _boot._focused and not _boot._paused)
	if not busy:
		var album: Control = _boot._chart_album
		if is_instance_valid(album) and album.is_visible_in_tree():
			var activity: Dictionary = album.wechat_activity()
			busy = activity.busy
			if not activity.ambient:
				page = "clock" if activity.clock else "still"
		else:
			var board_visible := false
			for board: Control in [_boot._packing_board, _boot._signal_board, _boot._chart_board, _boot._bridge_board, _boot._convoy_board]:
				if is_instance_valid(board) and board.is_visible_in_tree():
					board_visible = true
					page = "still"
					if board == _boot._convoy_board:
						if board.dizzy_ambient_active():
							page = "breathing"
						elif board.return_glint_active():
							page = "ambient"
					elif (board == _boot._signal_board or board == _boot._chart_board) and board.return_glint_active():
						page = "ambient"
					busy = board.wechat_has_motion()
					break
			if page == "ambient" and not board_visible:
				var route: Control = _boot._packing_route if _boot._on_packing else _boot._station_route
				if is_instance_valid(route):
					page = "breathing" if route.ambient_motion_active() else "still"
					busy = route.is_visible_in_tree() and route.wechat_has_motion()
				elif _boot.reduced_motion:
					page = "still"
				else:
					page = "ambient" if skiff else "breathing"
	return [page, busy, skiff]


func _process(_delta: float) -> void:
	var activity := _evaluate()
	var page: String = activity[0]
	var busy: bool = activity[1]
	var skiff: bool = activity[2]
	if page != _page or busy != _busy or skiff != _skiff:
		_page = page
		_busy = busy
		_skiff = skiff
		_api.setFrameActivity(page, busy, skiff)
	if not _memory_enabled:
		return
	var now := Time.get_ticks_msec()
	if now >= _memory_at:
		_memory_at = now + 1000
		_api.setRenderMemory(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED),
			Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED))
