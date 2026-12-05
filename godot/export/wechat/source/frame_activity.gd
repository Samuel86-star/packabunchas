extends Node

var _boot: Control
var _api: JavaScriptObject
var _page := ""
var _busy := true
var _memory_at := 0
var _memory_enabled := false


func _init(boot: Control, api: JavaScriptObject) -> void:
	_boot = boot
	_api = api
	_memory_enabled = _boot.get_tree().root.has_node("WechatQA")


func _evaluate() -> Array:
	var page := "still" if _boot._modal_open else "ambient"
	var busy: bool = _boot.phase_name() != "home" or _boot._route_transition != null or _boot._wechat_is_travelling()
	busy = busy or _boot._wechat_motion_loading
	# The previous board is still on screen while the next board's textures
	# are being prepared. Its static picture must not throttle this work to idle sleep.
	busy = busy or (_boot._packing_continuing and not _boot._paused and _boot._focused and not _boot._modal_open)
	# A cold reduced Home still needs every process_frame continuation to finish.
	busy = busy or (_boot._journey != null and _boot._journey_summaries.size() < _boot.HomeJourney.STATIONS.size())
	if not busy and not _boot._modal_open:
		var album: Control = _boot._chart_album
		if is_instance_valid(album) and album.is_visible_in_tree():
			var transient: bool = album._elapsed < .28 or album._receipt_age < .28 \
				or album._ink_jobs.values().any(func(tween: Tween): return tween.is_running()) \
				or album._press_jobs.values().any(func(tween: Tween): return tween.is_running())
			# The native scroll view may keep moving after its touch tail. Each actual
			# value change refreshes this short window; stable content then sleeps.
			busy = not album._texture_queue.is_empty() or Time.get_ticks_msec() - album._last_scroll_msec < 200
			if not transient and not album._lamp_player.is_playing():
				page = "clock" if not album._clock_timer.is_stopped() else "still"
		else:
			for board: Control in [_boot._packing_board, _boot._signal_board, _boot._chart_board, _boot._bridge_board, _boot._convoy_board]:
				if is_instance_valid(board) and board.is_visible_in_tree():
					page = "still"
					if board == _boot._convoy_board and board.dizzy_ambient_active():
						page = "breathing"
					busy = board.wechat_has_motion()
					break
			if page == "ambient":
				if _boot._on_packing and is_instance_valid(_boot._packing_route):
					page = "still"
					busy = _boot._packing_route.wechat_has_motion()
				elif is_instance_valid(_boot._station_route) and _boot._station_route.is_visible_in_tree():
					busy = _boot._station_route.wechat_has_motion()
					if _boot.reduced_motion and not busy:
						page = "still"
				elif _boot.reduced_motion:
					page = "still"
				else:
					# No route, board or album is visible: this is normal Home.
					page = "breathing"
	return [page, busy]


func _process(_delta: float) -> void:
	var activity := _evaluate()
	var page: String = activity[0]
	var busy: bool = activity[1]
	if page != _page or busy != _busy:
		_page = page
		_busy = busy
		_api.setFrameActivity(page, busy)
	if not _memory_enabled:
		return
	var now := Time.get_ticks_msec()
	if now >= _memory_at:
		_memory_at = now + 1000
		_api.setRenderMemory(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED),
			Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED))
