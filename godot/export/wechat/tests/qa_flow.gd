extends Node

# This autoload is installed only in the Chromium acceptance build.
const HomeJourney := preload("res://app/home_journey.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
var boot: Control
signal _wait_finished
var _wait_callback: JavaScriptObject


func _next_frame() -> void:
	if OS.has_feature("web"):
		WechatPlatform.host().wakeQA()
	await get_tree().process_frame


func _wait(seconds: float) -> void:
	if not OS.has_feature("web"):
		await get_tree().create_timer(seconds).timeout
		return
	if _wait_callback == null:
		_wait_callback = JavaScriptBridge.create_callback(func(_args): _wait_finished.emit())
	WechatPlatform.host().waitQA(seconds * 1000.0, _wait_callback)
	await _wait_finished


func _ready() -> void:
	_run.call_deferred()


func _check(ok: bool, detail: String) -> bool:
	if not ok:
		WechatPlatform.report("qa_failed", {"detail": detail})
		push_error(detail)
	return ok


func _run() -> void:
	# Script-only export checks install the same autoload without creating a main scene.
	while get_tree().current_scene == null:
		await _next_frame()
	await _next_frame()
	boot = get_tree().current_scene
	while boot.phase_name() != "home":
		await _next_frame()
	# Cancel while Home is still loading its dynamic layers.
	boot._open_station(&"packing")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	var restore_deadline := Time.get_ticks_msec() + 15000
	while boot._wechat_is_travelling() or not is_instance_valid(boot._home.motion):
		if not _check(Time.get_ticks_msec() < restore_deadline, "cancelled cold entry did not restore lobby motion"):
			return
		await _next_frame()
	if not _check(not boot._modal_open and boot._stage.visible and not boot._on_packing, "cancelled entry left an overlay or route"):
		return
	WechatPlatform.report("qa_user_path", {"path": OS.get_user_data_dir()})
	if FileAccess.file_exists("user://packing-v2.cfg"):
		while boot._journey_summaries.size() < HomeJourney.STATIONS.size():
			if not _check(Time.get_ticks_msec() < restore_deadline, "cold Home did not finish scanning the five stations"):
				return
			await _next_frame()
		var summaries := {}
		for station: StringName in HomeJourney.STATIONS:
			summaries[str(station)] = boot._journey_summaries[station]
		for pair in [[&"packing", boot.packing_save_path], [&"signal", boot.signal_save_path], [&"chart", boot.chart_save_dir], [&"bridge", boot.bridge_save_path], [&"convoy", boot.convoy_save_path]]:
			if not _check(HomeJourney.scan_station(pair[0], pair[1]).cleared_count == 1, "cold restart lost " + str(pair[0])):
				return
		if not _check(summaries.packing.active == 0 and summaries.packing.next == 2 and summaries.packing.saved == 0, "P01 must stay cleared without saving P02 rotations"):
			return
		WechatPlatform.report("qa_restored", summaries)
		# Re-open an acknowledged painting through the real route after a cold launch.
		boot._open_station(&"chart")
		while boot._wechat_is_travelling():
			await _next_frame()
		boot._open_chart_album()
		while boot._wechat_is_travelling():
			await _next_frame()
		var gallery = boot._chart_album
		if not _check(is_instance_valid(gallery) and gallery.visible and gallery.target("AlbumReturn") == null
				and gallery.target("Back").is_visible_in_tree(), "J01 album must open with one return"):
			return
		# Leaving before draw must not attribute the next preview to this visit.
		gallery._open_card(1, true)
		gallery.target("Back").pressed.emit()
		gallery._open_card(1, true)
		await _next_frame()
		await _next_frame()
		if not _check(gallery._selected_picture != null and gallery._selected_picture.resource_path.ends_with("/chart-play/j01.png")
				and gallery._textures.is_empty(), "J01 did not switch from thumbnails to the original"):
			return
		if WechatPlatform.host().qaImages == true and not await _exercise_chart_images(gallery):
			return
		gallery.target("Back").pressed.emit()
		if not _check(gallery.page == &"album" and not gallery._keys_art.visible, "Back did not restore the album"):
			return
		gallery.target("Back").pressed.emit()
		if not _check(boot._station_route.visible and not gallery.visible, "Back did not restore the route"):
			return
		boot._show_station_level(1)
		while boot._wechat_is_travelling():
			await _next_frame()
		var replay = boot._chart_board.attempt
		if not _check(replay.receipt_consumed and not replay.completed and replay.persisted_clear, "J01 did not reopen for replay"):
			return
		WechatPlatform.report("qa_chart_replay_start", {"revision": replay._revision})
		if not _check(replay.select(replay.page_pieces()[0]) and replay.rotate() and replay.save_ok, "Replay edit failed"):
			return
		if not _check(WechatPlatform.flush_saves(), "Flush after memory-only replay failed"):
			return
		WechatPlatform.report("qa_chart_replay_checked", {"revision": replay._revision})
		return
	await _snapshot("home-actors")
	boot._open_settings()
	if not _check(boot._modal_open, "Home settings is unavailable"):
		return
	boot._toggle_preference(&"sound")
	boot._toggle_preference(&"sound")
	boot._close_panel()
	# Exercise the dynamically shared Chart/Signal assets before either station
	# is mounted. Loading those stations first can mask missing shared art.
	for station: StringName in [&"bridge", &"convoy", &"chart", &"signal", &"packing"]:
		boot._open_station(station)
		var deadline := Time.get_ticks_msec() + 15000
		while (not boot._on_packing and boot._station_route == null) or boot._route_transition != null or boot._wechat_is_travelling():
			if not _check(Time.get_ticks_msec() < deadline, "station timed out: " + station):
				return
			await _next_frame()
		if not _check(not is_instance_valid(boot._home.motion), "lobby animation retained inside " + station):
			return
		var route: Control = boot._packing_route if station == &"packing" else boot._station_route
		if not _nav_axis(route._back, route._menu, str(station) + "-route"):
			return
		if station == &"bridge":
			await _snapshot("bridge-route-glyphs")
		else:
			# A QA timer can wake a sleeping page once. Require sustained motion
			# after the initial interaction tail without requesting more frames.
			await _snapshot(str(station) + "-route")
			var start := Engine.get_process_frames()
			var phase: float = route._bank_phase
			await _wait(0.85)
			if not _check(Engine.get_process_frames() - start > 2 and route._bank_phase != phase
					and route._focus_motion.is_playing() and not route.wechat_has_motion(),
					"Idle route stopped or kept interaction pacing: " + station):
				return
			await _snapshot(str(station) + "-route-idle")
		boot._open_packing_menu() if station == &"packing" else boot._open_station_menu()
		boot._show_station_guide(station)
		if not _check(is_instance_valid(boot._station_guide) and boot._station_guide.visible, "guide failed: " + station):
			return
		boot._close_panel()
		if station == &"packing":
			boot._show_packing_level(1)
		else:
			boot._show_station_level(1)
		while boot._wechat_is_travelling():
			await _next_frame()
		var board: Control = boot.get("_" + station + "_board")
		var back: Button = null
		var gear: Button = null
		match station:
			&"signal":
				back = board._back
				gear = board._menu
			&"packing":
				back = board._targets.Back
				gear = board._targets.Menu
			_:
				back = board.target("Back")
				gear = board.target("Settings")
		if not _nav_axis(back, gear, str(station) + "-board"):
			return
		if station in [&"packing", &"bridge", &"convoy"] and not _touch_bounds(board, str(station) + "-opening"):
			return
		await _snapshot(str(station) + "-board")
		if station == &"signal":
			# Switching to the late sample cancels the current session's read report.
			# Keep S01 active until its first prewarm has finished.
			var prewarm_deadline := Time.get_ticks_msec() + 5000
			while board._read_prewarm_running:
				if not _check(Time.get_ticks_msec() < prewarm_deadline, "S01 read prewarm did not finish"):
					return
				await _next_frame()
		if station != &"chart" and not await _late_board(station, board):
			return
		if station == &"signal" and not await _exercise_signal_hints(board):
			return
		if station == &"signal" and WechatPlatform.host().qaShareHints == true and not await _exercise_share_hint(board):
			return
		if station == &"signal" and not await _exercise_signal_tray(board):
			return
		if station == &"signal" and not await _exercise_signal_s06_auto_read(board):
			return
		if station != &"packing" and str(WechatPlatform.host().qaBench).split(",").has(str(station)):
			if not await _profile_drag(str(station), board):
				return
		await _wait(2.0)
		var solved := await _solve(station)
		if not _check(solved, "failed to complete and continue from " + station):
			return
		if station == &"packing":
			await _profile_packing_rotation()
		else:
			if not _check(board.visible and not boot._station_route.visible
					and board.attempt == boot.get("_" + station + "_attempts").get(2),
					"result must open level 2 directly: " + station):
				return
			if station == &"chart":
				# Let the first frame of J02 paint before this driver leaves the board.
				await RenderingServer.frame_post_draw
			board.request_back()
			if not _check(boot._station_route.visible, "explicit Back must open the route: " + station):
				return
		boot._leave_packing() if station == &"packing" else boot._leave_station_route()
		while boot._route_transition != null or boot._wechat_is_travelling():
			await _next_frame()
		await _next_frame()
		await _next_frame()
		if not _check(not is_instance_valid(boot.get("_" + station + "_board")), "station board retained: " + station):
			return
		if not _check(is_instance_valid(boot._home.motion), "lobby animation did not restore after " + station):
			return
		await _wait(0.25)
		var retained: Array[Dictionary] = []
		for folder: String in ["packing-play", "packing-route", "signal-play", "chart-play", "bridge-play", "convoy-play"]:
			for entry in DirAccess.get_files_at("res://assets/" + folder):
				var path := "res://assets/" + folder + "/" + entry.trim_suffix(".import")
				if not path.get_extension() in ["png", "jpg"] or not ResourceLoader.has_cached(path):
					continue
				var texture := ResourceLoader.get_cached_ref(path) as Texture2D
				if texture != null and texture.get_width() * texture.get_height() * 4 > 2_000_000:
					retained.append({"asset": path, "bytes": texture.get_width() * texture.get_height() * 4})
		WechatPlatform.report("qa_return_gpu", {"station": str(station), "largest": retained})
		WechatPlatform.scene_memory("return_settled:" + station)
		WechatPlatform.report("qa_station_pass", {"station": str(station)})
	WechatPlatform.report("qa_complete")


# These in-memory attempts exercise the mounted production board without
# altering the five first-clear saves used by the cold-start scenario.
func _late_board(station: StringName, board: Control) -> bool:
	var original = board.attempt
	var number: int = {"packing": 30, "signal": 20, "bridge": 22, "convoy": 27}[station]
	var sample = original.get_script().new("", number) if station == &"packing" else original.get_script().open("", number)
	if station == &"convoy":
		for preview: int in [7, 19]:
			board.begin(original.get_script().open("", preview))
			await _next_frame()
			await _snapshot("convoy-late-%02d" % preview)
	await _begin_sample(station, board, sample)
	await _next_frame()
	if station == &"convoy":
		var cell: Vector2 = board._canvas.get_global_transform_with_canvas().get_scale().abs() * float(board.layout.cell)
		var css := cell / WechatPlatform.logical_scale(boot.get_viewport_rect().size)
		if not _check(sample.level.budget == 16 and css.x >= 43.99 and css.y >= 43.99, "C27 budget and CSS grid " + str(css)):
			return false
	elif station == &"signal":
		if not _check(board._targets.Hint.is_visible_in_tree() and not board._targets.Hint.disabled
				and not board.footer.intersects(board._paper_window.get_rect()), "S20 lamp must be accessible outside the active paper"):
			return false
	elif station == &"packing":
		board._toggle_lock(1)
		if not _check(sample.held_cabin == 1, "P30 right clutch"):
			return false
	elif station == &"bridge":
		if not _check(sample.level.hintScope == "initial-state-only" and sample.candidate("B", Vector3i.ZERO).reason == "thick" and not sample.place("B", Vector3i.ZERO), "B22 upright rod and hint scope"):
			return false
	await _snapshot("%s-late-%02d" % [station, number])
	WechatPlatform.report("qa_late_board", {"station": str(station), "level": number})
	await _begin_sample(station, board, original)
	return true


func _begin_sample(station: StringName, board: Control, attempt: RefCounted) -> void:
	if station == &"packing":
		board.hide()
		board.wechat_begin_fabric(attempt)
		while not board.wechat_step_fabric():
			await _next_frame()
	board.begin(attempt)
	if station == &"packing":
		board.fit(board._safe, board._unit)
		board.show()


func _snapshot(name: String) -> void:
	WechatPlatform.report("qa_snapshot", {"name": name})
	await _wait(0.35)


func _exercise_chart_images(gallery: Control) -> bool:
	if not _check(not WechatPlatform.can_save_wallpaper() and gallery.target("SaveWallpaper") == null
			and gallery.target("RetrySave") == null, "WeChat must not expose wallpaper writes"):
		return false
	await gallery.save_wallpaper()
	if not _check(gallery._modal == &"" and gallery.last_save_result.is_empty() and not gallery._saving,
			"Unsupported save must not open a receipt"):
		return false
	var share: Button = gallery.target("SharePostcard")
	if not _touch_bounds(gallery, "chart-preview", ["Back", "ToggleClock", "ToggleCaption", "SharePostcard"]):
		return false
	if not _check(share.is_visible_in_tree() and not share.disabled and share.size.y >= 44
			and share.accessibility_name == "分享明信片"
			and is_equal_approx(share.get_rect().get_center().x, gallery._view.x * 0.5)
			and gallery.target("PreviewReturn") == null and gallery.target("Back").is_visible_in_tree()
			and not share.get_rect().intersects(gallery.target("ToggleClock").get_rect())
			and not share.get_rect().intersects(gallery.target("ToggleCaption").get_rect()),
			"Preview needs one Back and a centered postcard action clear of both tags"):
		return false
	await _snapshot("chart-share-only")
	share.pressed.emit()
	if not _check(gallery._modal == &"postcard" and gallery.target("ConfirmShare").accessibility_name == "分享明信片",
			"The share button must open the postcard dialog before sending any image"):
		return false
	var close: Button = gallery.target("CancelShare")
	var box: Rect2 = close.get_rect()
	var sheet: Rect2 = gallery._sheet
	if not _touch_bounds(gallery, "chart-postcard", ["CancelShare", "ConfirmShare"]):
		return false
	if not _check(sheet.encloses(box) and box.end.y <= sheet.position.y + gallery._postcard_header
			and box.end.x >= sheet.end.x - 5, "Close must sit in the upper right of the postcard header"):
		return false
	close.pressed.emit()
	if not _check(gallery._modal == &"" and gallery.page == &"preview" and not gallery._sharing,
			"Closing the postcard must restore the preview without sharing"):
		return false
	share.pressed.emit()
	await _snapshot("chart-share-preview")
	gallery.target("ConfirmShare").pressed.emit()
	gallery.fit(gallery._safe)
	if not _check(gallery.target("ConfirmShare").disabled, "Resize re-enabled a pending share"):
		return false
	gallery._share()
	var deadline := Time.get_ticks_msec() + 5000
	while gallery._modal == &"postcard" and Time.get_ticks_msec() < deadline:
		await _next_frame()
	if not _check(gallery._modal == &"receipt" and not gallery._save_confirmed and gallery._receipt_title == "明信片已备好",
			"Postcard must acknowledge opening without a save stamp"):
		return false
	gallery.request_back()
	return true


func _exercise_share_hint(board: Control) -> bool:
	var original = board.attempt
	var sample = original.get_script().open(boot.signal_save_path, 2)
	board.begin(sample)
	await _next_frame()
	board._request_gesture_hint()
	# Moving before the actual first draw would bank the interrupted free hint.
	await _snapshot("signal-share-free")
	if not _check(sample.gesture.total_used == 1 and sample.gesture.authorization.get("presented", false)
			and sample._apply_gesture_action(board._hint_step), "S02 free hint was not presented"):
		return false
	board._update_after_move(str(board._hint_step.get("id", "")))
	board._refresh()
	if not _check(board._gesture_state() == "share", "S02 expected share, got " + board._gesture_state()):
		return false
	board._request_gesture_hint()
	if not _check(sample.gesture.pending.get("phase") == "waiting", "Share did not persist a request"):
		return false
	await _wait(0.45)
	if not _check(sample.gesture.pending.get("phase") == "earned" and sample.gesture.total_used == 1,
			"Return did not bank exactly one credit"):
		return false
	await _snapshot("signal-share-claim")
	board._request_gesture_hint()
	if not _check(sample.gesture.pending.is_empty() and sample.gesture.share_used == 1 and sample.gesture.total_used == 2,
			"Second tap did not redeem the original share credit"):
		return false
	WechatPlatform.report("qa_share_claimed")
	board.begin(original)
	return true


func _exercise_signal_hints(board: Control) -> bool:
	var window: Rect2 = board._paper_window.get_rect()
	var paper: Rect2 = board.paper
	var initial: Dictionary = board.attempt.state.duplicate(true)
	var step := {}
	for play in 2:
		var lamp: Button = board._targets.Hint
		_tap_signal(board, lamp.get_global_transform_with_canvas() * (lamp.size * .5))
		if not board._gesture_page_pause.is_stopped():
			await board._gesture_page_pause.timeout
		await _next_frame()
		if not _check(board._gesture_paint.visible and not board._hint_step.is_empty()
				and board.attempt.gesture.total_used == 1, "S01 gesture and replay share one charge"):
			return false
		if play == 0:
			step = board._hint_step.duplicate(true)
			await _snapshot("signal-hint-gesture")
		if not _check(board._hint_step == step and board.paper == paper and board.attempt.state == initial
				and board._paper_window.get_rect() == window, "S01 gesture changed the board or paper"):
			return false
		_tap_signal(board, board._layer.get_global_transform_with_canvas() * (paper.position + Vector2(8, 8)))
		if not _check(not board._gesture_paint.visible, "Touching the board must stop S01 playback"):
			return false
	return true


func _tap_signal(board: Control, point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = point
		event.pressed = pressed
		board.get_viewport().push_input(event, true)


func _exercise_signal_tray(board: Control) -> bool:
	var original = board.attempt
	board.begin(original.get_script().open("", 2))
	var first: Rect2 = board.tray_slots.B
	var margin: float = first.position.x - board.tray.position.x
	await _snapshot("signal-tray-first")
	var from: Vector2 = board.tray.get_center()
	for i in range(1, board.page_count):
		board._press_pointer(from, 0)
		board._move_pointer(from - Vector2(80, 0))
		board._release_pointer(from - Vector2(80, 0))
		await _wait(0.2)
	if not _check(board.tray_slots.has("I") and is_equal_approx(board.tray.end.x - board.tray_slots.I.end.x, margin),
			"signal tray last card must align with the opening margin"):
		return false
	await _snapshot("signal-tray-last")
	board.begin(original)
	return true


func _exercise_signal_s06_auto_read(board: Control) -> bool:
	var original = board.attempt
	var a = original.get_script().open("", 6)
	var actions: Array = a.level.hintActions
	for action in actions.slice(0, actions.size() - 1):
		if not _check(a.act(a._native_action(action)), "S06 solution prefix failed"):
			return false
	var landing: Dictionary = a._native_action(actions.back())
	a.act({"type": "pan", "dx": landing.x, "dy": 0})
	board.begin(a)
	var card: Vector2 = board.tray_slots[landing.id].get_center()
	var target: Vector2 = board._origin() + (Vector2(landing.x, landing.y) + Vector2(1.5, 1)) * board._cell()
	board._press_pointer(card, 0)
	board._move_pointer(card - Vector2(0, 18))
	await _next_frame()
	await _next_frame()
	board._move_pointer(target)
	await _next_frame()
	board._release_pointer(target)
	if not _check(a.inspect().ok and not a.letter_pending, "S06 last drop did not make the seven-card solution"):
		return false
	var blank: Vector2 = board.paper.end - Vector2(18, 36)
	board._press_pointer(blank, 0)
	board._release_pointer(blank)
	var until := Time.get_ticks_msec() + 3500
	while not a.letter_pending and Time.get_ticks_msec() < until:
		await _next_frame()
	if not _check(a.letter_pending and a.persisted_clear and not a.completion_id.is_empty(),
			"S06 did not auto-read after the final drop and tap"):
		return false
	if board._reading == &"success":
		await board.get_node("FeedbackMotion").animation_finished
	if not _check(board._reading == &"letter", "S06 ceremony did not open the letter by itself"):
		return false
	await _snapshot("signal-s06-auto-letter")
	board.begin(original)
	return true


func _nav_axis(back: Button, gear: Button, surface: String) -> bool:
	var view := boot.get_viewport_rect().size
	var scale := WechatPlatform.logical_scale(view)
	var capsule := WechatPlatform.capsule(view)
	var top := WechatPlatform.raw_top(view)
	var axis := top + 22.0 * scale.y if capsule.position.y < top else capsule.get_center().y
	var centers: Array[float] = []
	for key in [back, gear]:
		var parent := key.get_parent() as CanvasItem
		var to_view := parent.get_global_transform_with_canvas()
		var center := to_view * Nav.visual_center(key)
		var hit: Vector2 = to_view * key.get_rect().position
		var extent: Vector2 = to_view.basis_xform(key.size) / scale
		centers.append(center.y / scale.y)
		if not _check(absf(center.y - axis) / scale.y < 0.05 and extent.distance_to(Vector2(44, 44)) < 0.1
				and hit.y >= top - 0.05 and key.get_rect().has_point(Nav.visual_center(key)), "navigation hit geometry " + surface):
			return false
	WechatPlatform.report("qa_nav_axis", {"surface": surface, "capsuleY": capsule.get_center().y / scale.y, "centers": centers})
	return true


func _touch_bounds(board: Control, state_name: String, required: Array = []) -> bool:
	var view := boot.get_viewport_rect().size
	var scale := WechatPlatform.logical_scale(view)
	var safe := WechatPlatform.safe_area(view)
	var boxes := {}
	var measured := {}
	for button: Button in board.find_children("*", "Button", true, false):
		if not button.is_visible_in_tree() or button.disabled:
			continue
		var box := button.get_global_transform_with_canvas() * Rect2(Vector2.ZERO, button.size)
		var key := str(button.name)
		var extent := box.size / scale
		if not _check(extent.x >= 43.99 and extent.y >= 43.99, "%s %s has %.2f × %.2f CSS px" % [state_name, key, extent.x, extent.y]):
			return false
		if key not in ["Back", "Menu", "Settings"] and not _check(safe.grow(0.1).encloses(box), state_name + " outside safe area: " + key):
			return false
		for other: String in boxes:
			if not _check(not box.grow(-0.02).intersects(boxes[other]), state_name + " overlapping controls: " + key + "/" + other):
				return false
		boxes[key] = box
		measured[key] = [extent.x, extent.y]
	for key in required:
		if not _check(boxes.has(key), state_name + " expected enabled " + str(key)):
			return false
	WechatPlatform.report("qa_touch_bounds", {"state":state_name, "buttons":measured})
	return true


func _profile_packing_rotation() -> void:
	boot._show_packing_level(2)
	while boot._wechat_is_travelling():
		await _next_frame()
	var board: Control = boot._packing_board
	await _snapshot("packing-p02")
	var paints := [0]
	board.draw.connect(func(): paints[0] += 1)
	await _wait(1.0)
	WechatPlatform.report("qa_packing_idle", {"boardDrawsPerSecond": paints[0]})
	var input_ms: Array[float] = []
	var presented_ms: Array[float] = []
	for step in 4:
		await _next_frame()
		# Select a pocket partner and exercise its local rotation control.
		var selected := -1
		for index in board.attempt.poses.size():
			if board._piece_visible(index) and board.attempt.poses[index].x < 0 and board._rotatable(index):
				selected = index
				break
		if not _check(selected >= 0, "no visible rotatable pocket partner"):
			return
		board.selected = selected
		board._update_tools()
		if not _check(board._targets.Rotate.visible and not board._targets.Rotate.disabled,
				"selected pocket partner has no enabled rotation control"):
			return
		var started := Time.get_ticks_usec()
		var pose: Vector3i = board.attempt.poses[selected]
		board._rotate()
		input_ms.append((Time.get_ticks_usec() - started) / 1000.0)
		if not _check(board.attempt.poses[selected].z == (pose.z + 1) % 4, "rotation did not take effect"):
			return
		await RenderingServer.frame_post_draw
		presented_ms.append((Time.get_ticks_usec() - started) / 1000.0)
		await _wait(0.35)
	WechatPlatform.report("qa_packing_rotation", {"inputMs": input_ms, "presentedMs": presented_ms})
	await boot._return_to_packing_route()


func _solve(station: StringName) -> bool:
	var actions: Dictionary = load("res://wechat/ch1-qa.tres").data
	match station:
		&"packing":
			var a = boot._packing_attempt
			for action: Dictionary in actions.packing[0].witness:
				var i: int = a.level.pieces.map(func(piece): return piece.id).find(action.id)
				if not a.move(i, Vector3i(action.x, action.y, a.poses[i].z)):
					return false
				if a.history.size() == 1:
					boot._packing_board.selected = i
					boot._packing_board._update_tools()
					if not _check(not boot._packing_board._targets.Rotate.visible, "P01 must hide rotation until P02"):
						return false
					if not _touch_bounds(boot._packing_board, "packing-selected", ["Undo", "Hint"]):
						return false
			if not a.is_full() or not a.cleared:
				return false
			boot._update_packing_progress()
			boot._packing_board._start_takeoff(true)
			await _wait(0.3)
			await _snapshot("packing-all-aboard")
			var handoff_deadline := Time.get_ticks_msec() + 15000
			while boot._packing_board._taking_off or boot._wechat_is_travelling():
				if not _check(Time.get_ticks_msec() < handoff_deadline, "packing automatic continuation timed out"):
					return false
				await _next_frame()
			if not _check(boot._packing_board.visible and not boot._packing_route.visible
					and int(boot._packing_board.attempt.level.id) == 2,
					"packing takeoff must automatically enter P02 without a second result click"):
				return false
			await boot._return_to_packing_route()
			return boot._packing_route.visible and a.save_ok
		&"signal":
			var board: Control = boot._signal_board
			var a = board.attempt
			for action in actions.signal[0].witness:
				if action.type != "read" and not a.act({"type": "place", "id": action.id, "x": int(action.x), "y": int(action.y)}):
					return false
			_reject_next_save(a)
			board._read()
			await _wait(0.3)
			if _faults() != null:
				board._skip_read()
				if not _check(not a.persisted_clear and not a.save_ok and a.letter_pending and not a.restart(), "unconfirmed signal clear allows restart"):
					return false
				var identity: String = a.completion_id
				_reject_next_save(a)
				board._letter.pressed.emit()
				if not _check(board.visible and a.letter_pending and not a.persisted_clear and a.completion_id == identity, "failed signal letter close lost the pending result"):
					return false
				if not await _exercise_receipt_retry(station, board, board._letter, identity):
					return false
			else:
				board._skip_read()
				if not _check(board._letter.is_visible_in_tree() and not board._letter.disabled, "signal result is actionable"):
					return false
				board._letter.pressed.emit()
				if not await _wait_for_signal_handoff(board):
					return false
			return a.cleared and a.receipt_consumed and a.save_ok
		&"chart":
			var board: Control = boot._chart_board
			if not _check(board.target("Wallpaper").accessibility_name == "预览壁纸", "Chart result must offer a preview"):
				return false
			var a = board.attempt
			var origin: Vector2 = board.slot_point(a.page_pieces()[0])
			board._pointer_down(origin, 0)
			board._pointer_move(origin - Vector2(0, 18))
			await _next_frame()
			await _next_frame()
			board._cancel_gesture()
			await _next_frame()
			# Re-grab, switch, then place. Keep real saves and the final refusal below.
			var ids: Array = a.page_pieces()
			var before: Array = a.placed.duplicate()
			for id: String in [ids[0], ids[1]]:
				await _next_frame()
				origin = board.slot_point(id)
				board._pointer_down(origin, 0)
				board._pointer_move(origin - Vector2(0, 18))
				await _next_frame()
				board._pointer_move(origin - Vector2(0, 24))
				await _next_frame()
				board._pointer_up(origin, 0)
				await _wait(0.35)
				if not _check(a.selected == id and a.placed == before, "outside drop changed the chart"):
					return false
			var chosen: String = ids[1]
			while a.turns[chosen] != 0:
				a.rotate()
			await _next_frame()
			origin = board.slot_point(chosen)
			var drop: Vector2 = board.cell_center(board.piece_cell(chosen)) + Vector2(0, board.drag_lift())
			board._pointer_down(origin, 0)
			board._pointer_move(origin - Vector2(0, 18))
			await _next_frame()
			board._pointer_move(drop)
			await _next_frame()
			board._pointer_up(drop, 0)
			await _wait(0.35)
			if not _check(chosen in a.placed and a.save_ok, "chart placement lost after re-grab"):
				return false
			while not a.candidates().is_empty():
				a.change_page(1)
				var id: String = a.page_pieces()[0]
				a.select(id)
				while a.turns[id] != 0:
					a.rotate()
				var piece: Dictionary = a.piece(id)
				if a.candidates().size() == 1 and _faults() != null:
					_faults().rejectNext(a._path.trim_prefix("user://"))
				if not a.release_piece(id, int(piece.row), int(piece.col)).ok:
					return false
			board.motion.settle()
			board._refresh()
			if _faults() != null:
				var identity: String = a.completion_id
				if not _check(not a.persisted_clear and board.completion_pending_save() and not a.restart(), "chart lost its unconfirmed clear"):
					return false
				if not await _exercise_receipt_retry(station, board, board.target("Return"), identity):
					return false
			else:
				board.target("Return").pressed.emit()
			return a.cleared and a.receipt_consumed and a.save_ok
		&"bridge":
			var board: Control = boot._bridge_board
			var a = board.attempt
			var piece: String = board.tray_ids(0)[0]
			board._select(piece)
			board.rotate_selected(Vector3i.RIGHT)
			await _wait(0.25)
			board._refresh()
			if not _touch_bounds(board, "bridge-turned", ["Undo", "Rotate", "Straighten"]):
				return false
			board.undo()
			for action in actions.bridge[0].witness:
				match action.type:
					"place": a.place(action.id, Vector3i(action.x, action.y, action.z))
					"rotate": a.rotate(action.id, action.axis)
					"return": a.return_piece(action.id)
					"trial":
						board._refresh()
						await _snapshot("bridge-ready-to-trial")
						_reject_next_save(a)
						board.trial()
			if _faults() != null:
				var identity: String = a.completion_id
				if not _check(not a.persisted_clear and board.completion_pending_save() and not board.motion.playing, "bridge unconfirmed result"):
					return false
				if not _touch_bounds(board, "bridge-pending", ["RetrySave"]):
					return false
				await _snapshot("bridge-pending")
				board.target("RetrySave").pressed.emit()
				if not _check(a.persisted_clear and a.completion_id == identity, "bridge retry lost its first clear"):
					return false
				if not await _wait_for_return(board):
					return false
				_reject_next_save(a)
				board.target("Return").pressed.emit()
				if not _check(board.visible and not board.restart_allowed() and not a.receipt_consumed and not a.save_ok, "bridge consumption refusal must preserve its saved result"):
					return false
				board.target("Settings").pressed.emit()
				var restart: Button = boot._settings._actions[&"restart"]
				if not _check(boot._settings.visible and not restart.is_visible_in_tree(), "pending bridge restart was offered"):
					return false
				boot._close_panel()
				if not _touch_bounds(board, "bridge-receipt-pending", ["Return"]):
					return false
				board.target("Return").pressed.emit()
			else:
				if not await _wait_for_return(board):
					return false
				board.target("Return").pressed.emit()
			return a.cleared and a.receipt_consumed and a.save_ok
		&"convoy":
			var board: Control = boot._convoy_board
			var a = board.attempt
			for edit in actions.convoy[0].routes:
				if not a.apply_stroke(edit.cells, edit.get("erase", false)).ok:
					return false
			board._refresh()
			if not _touch_bounds(board, "convoy-edited", ["Undo", "Trial"]):
				return false
			board.trial()
			_reject_next_save(a)
			board.advance_trial(80.0)
			if _faults() != null:
				var identity: String = a.completion_id
				if not _check(board.phase == "pending_save" and not a.persisted_clear and not board.motion.playing, "convoy unconfirmed result"):
					return false
				if not _check(not a.restart() and a.completion_id == identity and not a.persisted_clear, "unconfirmed convoy clear allows restart"):
					return false
				if not _touch_bounds(board, "convoy-pending", ["Return"]):
					return false
				await _snapshot("convoy-pending")
				board.target("Return").pressed.emit()
				if not _check(board.phase == "result" and a.persisted_clear and a.completion_id == identity, "convoy retry lost its first clear"):
					return false
				if not await _wait_for_return(board):
					return false
				if not await _exercise_receipt_retry(station, board, board.target("Return"), identity):
					return false
			else:
				if not await _wait_for_return(board):
					return false
				board.target("Return").pressed.emit()
			return a.cleared and a.receipt_consumed and a.save_ok
	return false


func _wait_for_signal_handoff(board: Control) -> bool:
	var deadline := Time.get_ticks_msec() + 15000
	while board.is_level_handoff_active():
		if not _check(Time.get_ticks_msec() < deadline, "signal handoff did not release its input gate"):
			return false
		await _next_frame()
	return true


func _exercise_receipt_retry(station: StringName, board: Control, button: Button, identity: String) -> bool:
	var a = board.attempt
	if not _check(button.is_visible_in_tree() and not button.disabled, str(station) + " has no enabled result button"):
		return false
	_faults().rejectReceipt(a._path.trim_prefix("user://"), "consumed" if station == &"convoy" else "receipt_consumed")
	button.pressed.emit()
	if not _check(board.visible and not boot._station_route.visible and a.persisted_clear and not a.receipt_consumed and not a.save_ok, str(station) + " failed signature must remain on the result"):
		return false
	var stored := FileAccess.get_file_as_bytes(a._path)
	var revision: int = a._revision
	if not _check(not a.restart() and a.completion_id == identity and FileAccess.get_file_as_bytes(a._path) == stored, str(station) + " unsigned result can be replaced"):
		return false
	if station == &"chart":
		await _wait(0.65)
		if not _check(board.result_reveal(true) == 1.0 and board.return_glint_active()
				and board.target("Back").visible and not board._targets.has("RouteReturn")
				and not button.get_rect().intersects(board.target("Postcard").get_rect())
				and not button.get_rect().intersects(board.target("Wallpaper").get_rect()),
				"Chart result needs one clear Continue action and top-left Back"):
			return false
	await _snapshot(str(station) + "-receipt-refused")
	if not _check(button.is_visible_in_tree() and not button.disabled, str(station) + " has no enabled signature retry"):
		return false
	button.pressed.emit()
	if station == &"signal" and not await _wait_for_signal_handoff(board):
		return false
	if not _check(board.visible and board.attempt != a and not boot._station_route.visible and a.save_ok and a.receipt_consumed
			and a.completion_id == identity and a._revision == revision + 1, str(station) + " retry must commit the original signature exactly once"):
		return false
	if not _check(not a.consume_receipt(identity), str(station) + " consumed the same receipt twice"):
		return false
	WechatPlatform.report("qa_receipt_retried", {"station": str(station)})
	return true


func _wait_for_return(board: Control) -> bool:
	var button: Button = board.target("Return")
	var deadline := Time.get_ticks_msec() + 15000
	while not button.is_visible_in_tree() or button.disabled:
		if not _check(Time.get_ticks_msec() < deadline, "confirmed result never enabled Return"):
			return false
		if board.motion.skip_enabled:
			board.motion.skip()
		await _next_frame()
	return true


# Only the simulated WeChat filesystem provides this fault-injection hook.
func _faults() -> JavaScriptObject:
	return JavaScriptBridge.get_interface("WechatQAFiles") if OS.has_feature("web") else null


func _reject_next_save(attempt: RefCounted) -> void:
	var fixture := _faults()
	if fixture != null:
		fixture.rejectNext(attempt._path.get_file())


func _profile_drag(station: String, board: Control) -> bool:
	WechatPlatform.report("qa_bench_start", {"phase": station + "-idle"})
	await _wait(10.5)
	var from: Vector2
	var to: Vector2
	match station:
		"signal":
			var first: String = board.tray_slots.keys()[0]
			from = board._layer.position + board.tray_slots[first].get_center() * board._unit
			to = board._layer.position + board.paper.get_center() * board._unit
		"chart":
			var first: String = board.attempt.page_pieces()[0]
			from = board.viewport_point(board.slot_point(first))
			to = board.viewport_point(board.layout.board.get_center())
		"bridge":
			var box: Rect2 = board.tray_slot(0, board.tray_ids(board.page).size())
			from = board.canvas_point(box.get_center() - Vector2(0, box.size.y * 0.16))
			to = board.canvas_point(board.layout.well.get_center())
		"convoy":
			var first: Vector2 = board.layout.grid.position + Vector2.ONE * float(board.layout.cell) * 0.5
			from = board.canvas_point(first)
			to = board.canvas_point(first + Vector2(2, 0) * float(board.layout.cell))
	if station in ["bridge", "convoy"]:
		return await _profile_board_gesture(station, board, board.logical(from), board.logical(to))
	var scale := WechatPlatform.logical_scale(boot.get_viewport_rect().size)
	WechatPlatform.report("qa_bench_start", {"phase": station + "-drag", "x": from.x / scale.x,
		"y": from.y / scale.y, "dx": to.x / scale.x, "dy": to.y / scale.y})
	await _wait(3.0)
	if not _check(board._pointer != -2, "no live touch reached %s (%s)" % [station, board._pointer]):
		return false
	await _wait(8.2)
	return _check(board._pointer < 0, "touch did not cancel in " + station)



func _profile_board_gesture(station: String, board: Control, from: Vector2, to: Vector2) -> bool:
	# Keep these gestures deterministic in Chromium. The simulated host's touch
	# path for the other stations and the WeChat gate are covered separately.
	if station == "bridge":
		board._pointer_down(from, 0)
	else:
		board._start_stroke(0, from)
	if not _check(board._pointer == 0, "could not start performance gesture: " + station):
		return false
	WechatPlatform.report("qa_bench_start", {"phase": station + "-drag", "input": "board-gesture"})
	var started := Time.get_ticks_msec()
	while Time.get_ticks_msec() - started < 10600:
		var elapsed := Time.get_ticks_msec() - started
		var cursor := from.lerp(to, 0.5 - 0.5 * cos(elapsed / 300.0))
		if station == "bridge":
			board._pointer_move(cursor)
		else:
			board._trace_to(cursor)
		await _next_frame()
	board.cancel_gesture()
	return true
