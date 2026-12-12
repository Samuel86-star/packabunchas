extends "res://tests/signal_gesture_board_test.gd"

class FakeChannel extends RefCounted:
	var permitted := true
	var channels := ["share", "video"]
	var launches: Array[Dictionary] = []
	var receipts: Dictionary = {}
	var acknowledgements: Array[String] = []

	func enabled() -> bool:
		return true
	func configured(channel: String) -> bool:
		return channel in channels
	func available(channel: String) -> bool:
		return configured(channel) and permitted
	func start(channel: String, id: String) -> String:
		launches.append({"channel": channel, "id": id})
		receipts[id] = "waiting"
		return "waiting"
	func result(_channel: String, id: String) -> String:
		return str(receipts.get(id, "missing"))
	func ack(_channel: String, id: String) -> void:
		acknowledgements.append(id)
		receipts.erase(id)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
	elif args.size() == 1 and args[0].begins_with("--capture="):
		capture = args[0].trim_prefix("--capture=")
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	fixture_root = "/tmp/signal-hint-channel-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(fixture_root)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		safe_bottom = 34
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := Board.instantiate()
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = dimensions
		board.set_sound_enabled(false)
		await _ladder(view, board)
		await _configurations(view, board)
		await _rejections(view, board)
		await _guards(view, board)
		await _cold_restore(view, board)
		view.queue_free()
		await process_frame
	for file in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(file))
	DirAccess.remove_absolute(fixture_root)
	if failures.is_empty():
		print("PASS: signal host four configurations, share/video ladder, rejection and preflight gates, cold receipt recovery and next-tap claim")
	quit(0 if failures.is_empty() else 1)


func _ready_share(view: SubViewport, board: Control, host: FakeChannel, expected := "share"):
	board._hint_channel = host
	var a = _begin(view, board, 2)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(host.launches.is_empty(), "Free gesture never launches host")
	_apply(board, a)
	check(board._gesture_state() == expected, "Next lamp tier is " + expected)
	if board.has_method("_footer_button_rect"):
		check(board._footer_button_rect(board._targets.Hint) == board._targets.Hint._core, "Channel tier cannot stretch the Hint leather")
	return a


func _apply(board: Control, a) -> void:
	check(a._apply_gesture_action(board._hint_step), "Player executes authorized action")
	board._update_after_move(_gesture_id(board))
	board._refresh()


func _gesture_id(board: Control) -> String:
	return str(board._hint_step.get("id", ""))


func _launch(view: Viewport, board: Control, a, host: FakeChannel, channel: String) -> String:
	var count := host.launches.size()
	var before: Dictionary = a.state.duplicate(true)
	_button(view, board, "Hint")
	check(host.launches.size() == count + 1 and host.launches.back().channel == channel, "One Hint tap launches " + channel)
	check(a.gesture_status().state == "pending" and a.gesture_status().phase == "waiting", "Host launch first persists waiting request")
	check(a.state == before and not board._gesture_paint.visible, "Host launch reveals nothing and edits no cards")
	var id: String = a.gesture_status().request_id
	for repetition in 3:
		_button(view, board, "Hint")
		board._sync_hint_channel()
	check(host.launches.size() == count + 1 and a.gesture_status().request_id == id, "Repeated pending taps never relaunch")
	return id


func _receive(board: Control, a, host: FakeChannel, id: String, outcome: String) -> void:
	var used: int = a.gesture.total_used
	host.receipts[id] = outcome
	board._sync_hint_channel()
	check(a.gesture_status().phase == "earned" and a.gesture_status().request_id == id, "Eligible receipt banks one original credit")
	check(a.gesture.total_used == used and not board._gesture_paint.visible, "Receipt does not consume or autoplay")
	for repetition in 3:
		board._sync_hint_channel()
	check(host.acknowledgements.count(id) == 1 and a.gesture.total_used == used, "Receipt acknowledgement is idempotent")


func _claim(view: Viewport, board: Control, a, host: FakeChannel) -> void:
	var launches := host.launches.size()
	var used: int = a.gesture.total_used
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(a.gesture.total_used == used + 1 and board._gesture_paint.visible, "Only a later Hint tap claims and plays")
	check(host.launches.size() == launches, "Claim never relaunches host")


func _ladder(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var a = await _ready_share(view, board, host)
	await _shot(view, "share-tier")
	var id := _launch(view, board, a, host, "share")
	_receive(board, a, host, id, "share_return")
	_check_badge(board)
	await _shot(view, "claim-tier")
	await _claim(view, board, a, host)
	_apply(board, a)
	check(board._gesture_state() == "video", "Share step advances to video")
	_check_badge(board)
	await _shot(view, "video-tier")
	id = _launch(view, board, a, host, "video")
	_receive(board, a, host, id, "video_complete")
	await _claim(view, board, a, host)
	check(a.gesture.total_used == 3 and a.gesture.share_used == 1 and a.gesture.video_used == 1, "Ladder charges one of each channel")
	_apply(board, a)
	check(board._gesture_state() == "empty", "Completed ladder extinguishes lamp")


func _configurations(view: SubViewport, board: Control) -> void:
	for channels in [[], ["share"], ["video"]]:
		var host := FakeChannel.new()
		host.channels = channels
		var expected := "empty" if channels.is_empty() else str(channels[0])
		var a = await _ready_share(view, board, host, expected)
		if channels.is_empty():
			var bytes := FileAccess.get_file_as_bytes(a._path)
			_button(view, board, "Hint")
			check(host.launches.is_empty() and FileAccess.get_file_as_bytes(a._path) == bytes, "Unconfigured host creates no order")
			continue
		var id := _launch(view, board, a, host, expected)
		_receive(board, a, host, id, "share_return" if expected == "share" else "video_complete")
		await _claim(view, board, a, host)
		_apply(board, a)
		check(board._gesture_state() == "empty", "Disabled channel does not transfer its slot")


func _rejections(view: SubViewport, board: Control) -> void:
	for channel in ["share", "video"]:
		for outcome in ["cancel", "failed", "missing", "unavailable"]:
			var host := FakeChannel.new()
			var a = await _tier_ready(view, board, host, channel)
			var used: int = a.gesture.total_used
			var id := _launch(view, board, a, host, channel)
			host.receipts[id] = outcome
			board._sync_hint_channel()
			check(a.gesture.pending.is_empty() and a.gesture.total_used == used, channel + " " + outcome + " grants no credit")
			check(not board._gesture_paint.visible, "Rejected receipt reveals no gesture")


func _tier_ready(view: SubViewport, board: Control, host: FakeChannel, channel: String):
	var a = await _ready_share(view, board, host)
	if channel == "video":
		var share := _launch(view, board, a, host, "share")
		_receive(board, a, host, share, "share_return")
		await _claim(view, board, a, host)
		_apply(board, a)
	return a


func _guards(view: SubViewport, board: Control) -> void:
	for guard in ["off_route", "finish", "save_failed"]:
		var host := FakeChannel.new()
		var a = await _ready_share(view, board, host)
		if guard == "off_route":
			check(a.act({"type": "place", "id": "G", "x": 100, "y": 100}), "Move beyond the verified route")
			board._refresh()
		elif guard == "finish":
			for index in 4:
				var continuation: Dictionary = a._gesture_solver().solve()
				check(a._apply_gesture_action(continuation.path[0]), "Advance toward protected ending")
			board._refresh()
		else:
			DirAccess.make_dir_absolute(a._path + ".tmp")
		var bytes := FileAccess.get_file_as_bytes(a._path)
		_button(view, board, "Hint")
		check(host.launches.is_empty() and a.gesture.pending.is_empty(), guard + " cannot launch or create request")
		check(FileAccess.get_file_as_bytes(a._path) == bytes, guard + " preserves save bytes")
		if guard == "save_failed":
			DirAccess.remove_absolute(a._path + ".tmp")


func _cold_restore(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var a = await _ready_share(view, board, host)
	var id := _launch(view, board, a, host, "share")
	host.receipts[id] = "share_return"
	host.channels = []
	var restored = Attempt.new(a._path, a.level)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	board._sync_hint_channel()
	check(restored.gesture_status().phase == "earned" and restored.gesture_status().request_id == id, "Cold restore reconciles original receipt")
	check(host.launches.size() == 1 and not board._gesture_paint.visible, "Cold restore neither relaunches nor autoplays")
	await _claim(view, board, restored, host)
	check(restored.gesture.total_used == 2 and restored.gesture.share_used == 1, "Cold claim spends original credit once")

	host = FakeChannel.new()
	a = await _ready_share(view, board, host)
	id = _launch(view, board, a, host, "share")
	check(board._channel_poll.one_shot and board._channel_poll.wait_time == 0.5, "One-shot half-second receipt checks")
	await create_timer(0.6).timeout
	check(not board._channel_poll.is_stopped(), "Waiting reschedules the next query")
	host.receipts[id] = "share_return"
	DirAccess.make_dir_absolute(a._path + ".tmp")
	board._sync_hint_channel()
	var writes: int = a.gesture_write_count
	board._refresh()
	await create_timer(0.6).timeout
	check(board._channel_poll.is_stopped() and a.gesture_write_count == writes and host.receipts.has(id),
		"Failed checkpoint stays stopped through refresh and retains the receipt")
	DirAccess.remove_absolute(a._path + ".tmp")
	# Simulate a crash after recording earned credit but before sending the host ack.
	check(a.resolve_gesture_request(id, "share_return", true).get("phase") == "earned", "Persist credit before interruption")
	restored = Attempt.new(a._path, a.level)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	_button(view, board, "Hint")
	check(host.receipts.has(id) and restored.gesture_status().phase == "earned", "A failed claim cannot retire the receipt")
	DirAccess.remove_absolute(a._path + ".tmp")
	await _claim(view, board, restored, host)
	check(host.acknowledgements.count(id) == 1 and not host.receipts.has(id), "Durable cold claim repairs a missed ack")
