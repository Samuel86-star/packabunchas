extends "res://tests/packing_gesture_board_test.gd"

# Host receipts outlive a board/Attempt; ack removes only evidence already
# durably accepted by the attempt. All launches below use the real Hint input.
class FakeChannel extends RefCounted:
	var permitted := true
	var channels := ["share", "video"]
	var launch_result := "waiting"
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
		receipts[id] = launch_result
		return launch_result

	func result(_channel: String, id: String) -> String:
		return str(receipts.get(id, "missing"))

	func ack(_channel: String, id: String) -> void:
		acknowledgements.append(id)
		receipts.erase(id)


func _run() -> void:
	fixture_root = "/private/tmp/packing-hint-channel-%d" % OS.get_process_id()
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture_root)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		safe_bottom = 34
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		board._touch_paging = true
		await _channel_ladder(view, board)
		await _channel_configuration(view, board)
		await _native_pending(view, board)
		await _channel_immediate_return(view, board)
		await _channel_rejections(view, board)
		await _channel_guards(view, board)
		await _channel_cold_restore(view, board)
		await _channel_receipt_write_failure(view, board)
		view.queue_free()
		await process_frame
	for name in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(name))
	DirAccess.remove_absolute(fixture_root)
	if failures.is_empty():
		print("PASS: real Hint input directly launches host share/video, fresh-tap claims, cancel/failure gates, off-route/disabled gates, cold restore and durable receipt acknowledgement at 320/390 safe34")
	quit(0 if failures.is_empty() else 1)


func _share_ready(view: SubViewport, board: Control, host: FakeChannel, expected := "share") -> RefCounted:
	board._hint_channel = host
	var state := _begin(view, board, 8)
	_button(view, board, "Hint")
	await process_frame
	RenderingServer.force_draw(false)
	_drag(view, _grab(board, board._hint_target()), board._slot_area.get_center())
	_finish_feedback(board)
	_layout(board, expected)
	check(host.launches.is_empty(), "The free gesture never starts a host channel")
	return state


func _launch(view: SubViewport, board: Control, state: RefCounted, host: FakeChannel, channel: String) -> String:
	var count := host.launches.size()
	var before := _geometry(state)
	_button(view, board, "Hint")
	check(host.launches.size() == count + 1 and host.launches.back().channel == channel, "One Hint tap directly starts host " + channel)
	check(board.find_child("GestureConfirm", true, false) == null, "Host " + channel + " never opens a second-confirm or simulated SDK panel")
	check(state.gesture_status().state == "pending" and state.gesture_status().phase == "waiting", "Host launch first persists the waiting request")
	check(_geometry(state) == before and board._hint_step.is_empty() and not board._gesture_paint.visible, "Host launch reveals no move and changes no puzzle geometry")
	var id: String = state.gesture_status().request_id
	for repetition in 3:
		_button(view, board, "Hint")
		board._sync_hint_channel()
	check(host.launches.size() == count + 1 and state.gesture_status().request_id == id, "Repeated pending taps retain one request and never launch the channel twice")
	return id


func _receive(board: Control, state: RefCounted, host: FakeChannel, id: String, outcome: String) -> void:
	var used: int = state.gesture_status().total_used
	if not host.acknowledgements.has(id):
		host.receipts[id] = outcome
	board._sync_hint_channel()
	_layout(board, "claim")
	check(state.gesture_status().phase == "earned" and state.gesture_status().request_id == id, "Eligible host return banks the same request as one claimable credit")
	check(state.gesture_status().total_used == used and not board._gesture_paint.visible and board._hint_step.is_empty(), "A host receipt does not consume the credit or reveal a gesture")
	for repetition in 3:
		board._sync_hint_channel()
	check(host.acknowledgements.count(id) == 1, "A durable host receipt is acknowledged exactly once")
	check(state.gesture_status().total_used == used, "Polling an accepted receipt cannot duplicate a credit or spend it")


func _claim(view: SubViewport, board: Control, state: RefCounted, host: FakeChannel) -> void:
	var launches := host.launches.size()
	var used: int = state.gesture_status().total_used
	_button(view, board, "Hint")
	_layout(board, "replay")
	check(state.gesture_status().total_used == used + 1 and board._gesture_paint.visible, "Only a distinct later Hint tap consumes one banked credit and plays")
	check(host.launches.size() == launches and board.find_child("GestureConfirm", true, false) == null, "Claim never relaunches a host channel or confirmation")
	await process_frame
	RenderingServer.force_draw(false)


func _channel_ladder(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var state := await _share_ready(view, board, host)
	var id := _launch(view, board, state, host, "share")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	host.receipts[id] = "share_return"
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_receive(board, state, host, id, "share_return")
	await _shot(view, "host-share-earned")
	await _claim(view, board, state, host)
	await _shot(view, "host-share-claimed")
	_button(view, board, "TurnLeft")
	_finish_feedback(board)
	_layout(board, "video")
	id = _launch(view, board, state, host, "video")
	_receive(board, state, host, id, "video_complete")
	await _shot(view, "host-video-earned")
	await _claim(view, board, state, host)
	await _shot(view, "host-video-claimed")
	check(state.gesture.total_used == 3 and state.gesture.share_used == 1 and state.gesture.video_used == 1, "The ladder consumes exactly one free, one share and one video gesture")
	var step: Dictionary = state.level.hintActions[2]
	_place(view, board, board._hint_target(), Vector2i(step.x, step.y))
	_layout(board, "empty")


func _channel_configuration(view: SubViewport, board: Control) -> void:
	for channels in [[], ["share"], ["video"]]:
		var host := FakeChannel.new()
		host.channels = channels
		var expected := "empty" if channels.is_empty() else str(channels[0])
		var state := await _share_ready(view, board, host, expected)
		var saved := _bytes(state)
		if channels.is_empty():
			_button(view, board, "Hint")
			check(host.launches.is_empty() and _bytes(state) == saved, "Unconfigured WeChat has no commercial order")
			continue
		var id := _launch(view, board, state, host, expected)
		_receive(board, state, host, id, "share_return" if expected == "share" else "video_complete")
		await _claim(view, board, state, host)
		_button(view, board, "TurnLeft")
		_finish_feedback(board)
		_layout(board, "empty")
		var cold := CountAttempt.new(state._path, 8)
		board.begin(cold)
		_layout(board, "empty")
		check(cold.gesture.total_used == 2 and cold.gesture[expected + "_used"] == 1 and not cold._read_only,
			"A single configured channel supplies one P08 hint and survives cold restoration")
		_button(view, board, "Hint")
		check(host.launches.size() == 1, "No disabled channel or duplicate video launches")
	var video_only := FakeChannel.new()
	video_only.channels = ["video"]
	board._hint_channel = video_only
	var short_level := _begin(view, board, 2)
	_button(view, board, "Hint")
	await process_frame
	RenderingServer.force_draw(false)
	_button(view, board, "Rotate")
	_finish_feedback(board)
	_layout(board, "empty")
	_button(view, board, "Hint")
	check(video_only.launches.is_empty() and short_level.gesture.total_used == 1, "P02 has no video slot even when video is configured")


func _channel_rejections(view: SubViewport, board: Control) -> void:
	for channel in ["share", "video"]:
		for outcome in ["cancel", "failed", "unavailable", "missing"]:
			var host := FakeChannel.new()
			var state := await _tier_ready(view, board, host, channel)
			var used: int = state.gesture.total_used
			var id := _launch(view, board, state, host, channel)
			host.receipts[id] = outcome
			board._sync_hint_channel()
			_layout(board, channel)
			check(state.gesture.pending.is_empty() and state.gesture.total_used == used, channel + " " + outcome + " grants and consumes no credit")
			check(not board._gesture_paint.visible and board._hint_step.is_empty() and board.find_child("GestureConfirm", true, false) == null, "Rejected host receipt reveals no gesture or second-confirm panel")
			var launches := host.launches.size()
			board._sync_hint_channel()
			check(host.launches.size() == launches, "Rejected channel is not automatically relaunched")


func _channel_immediate_return(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var state := await _share_ready(view, board, host)
	host.launch_result = "share_return"
	_button(view, board, "Hint")
	check(host.launches.size() == 1 and state.gesture_status().phase == "earned", "A synchronous eligible host result banks one credit")
	check(state.gesture.total_used == 1 and not board._gesture_paint.visible and board._hint_step.is_empty(), "The launch tap cannot also consume its synchronous reward")
	check(board.find_child("GestureConfirm", true, false) == null, "A synchronous host result never falls back to a simulated dialog")
	await _claim(view, board, state, host)


func _native_pending(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var state := await _share_ready(view, board, host)
	var id := _launch(view, board, state, host, "share")
	board._hint_channel = preload("res://scenes/packing/packing_hint_channel.gd").new()
	board.begin(CountAttempt.new(state._path, 8))
	_layout(board, "empty")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(saved == _bytes(state) and board.attempt.gesture.pending.id == id,
		"A native cold start cannot reward or discard a waiting channel order")
	board._hint_channel = host
	host.channels = []
	board.begin(CountAttempt.new(state._path, 8))
	_receive(board, board.attempt, host, id, "share_return")
	board._hint_channel = preload("res://scenes/packing/packing_hint_channel.gd").new()
	board.begin(CountAttempt.new(state._path, 8))
	_layout(board, "claim")
	_button(view, board, "Hint")
	_layout(board, "replay")
	check(board.attempt.gesture.total_used == 2 and board.attempt.gesture.share_used == 1 and host.launches.size() == 1,
		"A previously earned credit is delivered once even when neither channel is configured")


func _channel_guards(view: SubViewport, board: Control) -> void:
	for channel in ["share", "video"]:
		for guard in ["disabled", "off_route", "save_failed"]:
			var host := FakeChannel.new()
			var state := await _tier_ready(view, board, host, channel)
			var launches := host.launches.size()
			if guard == "disabled":
				host.permitted = false
			elif guard == "off_route":
				_tap(view, _grab(board, board._pocket_slots.back()))
				_button(view, board, "Rotate")
				_finish_feedback(board)
				state.force_timeout = true
			else:
				check(DirAccess.make_dir_absolute(state._path + ".tmp") == OK, "Block only the fixture's request save")
			var before := _geometry(state)
			var saved := _bytes(state)
			_button(view, board, "Hint")
			check(host.launches.size() == launches and state.gesture.pending.is_empty(), channel + " " + guard + " cannot start a host channel or create a credit")
			check(_geometry(state) == before and _bytes(state) == saved and board.find_child("GestureConfirm", true, false) == null, guard + " preserves the puzzle and does not open confirmation")
			if guard == "save_failed":
				DirAccess.remove_absolute(state._path + ".tmp")


func _tier_ready(view: SubViewport, board: Control, host: FakeChannel, channel: String) -> RefCounted:
	var state := await _share_ready(view, board, host)
	if channel == "video":
		var share := _launch(view, board, state, host, "share")
		_receive(board, state, host, share, "share_return")
		await _claim(view, board, state, host)
		_button(view, board, "TurnLeft")
		_finish_feedback(board)
	return state


func _channel_cold_restore(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var state := await _share_ready(view, board, host)
	var id := _launch(view, board, state, host, "share")
	host.receipts[id] = "share_return"
	host.channels = [] # Completed receipts remain redeemable after a configuration change.
	var restored := CountAttempt.new(state._path, 8)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)), 1.0)
	board.set_active(true)
	board._sync_hint_channel()
	check(restored.gesture_status().phase == "earned" and restored.gesture_status().request_id == id, "Cold restoration reconciles the existing host receipt")
	check(host.launches.size() == 1 and not board._gesture_paint.visible, "Cold restoration neither relaunches host nor automatically plays")
	# Restore a second time after acknowledgement: credit now belongs to the save.
	restored = CountAttempt.new(state._path, 8)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)), 1.0)
	board.set_active(true)
	board._sync_hint_channel()
	check(restored.gesture_status().phase == "earned" and host.launches.size() == 1, "An acknowledged credit survives a second cold restoration")
	await _claim(view, board, restored, host)


func _channel_receipt_write_failure(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var state := await _share_ready(view, board, host)
	var id := _launch(view, board, state, host, "share")
	check(DirAccess.make_dir_absolute(state._path + ".tmp") == OK, "Block only the fixture's receipt save")
	host.receipts[id] = "share_return"
	board._sync_hint_channel()
	check(not host.acknowledgements.has(id) and host.receipts.has(id), "A failed receipt save cannot discard host evidence")
	board._update_tools()
	check(board._channel_poll.is_stopped(), "A normal refresh cannot resume a refused receipt")
	check(not board._gesture_paint.visible and state.gesture.total_used == 1, "Failed persistence never autoplays or consumes the pending credit")
	DirAccess.remove_absolute(state._path + ".tmp")
	if view.size.x == 390:
		board.set_active(false)
		board.set_active(true)
		check(state.gesture_status().phase == "earned" and host.acknowledgements.count(id) == 1,
			"Resuming explicitly retries the refused receipt after storage recovers")
	var restored := CountAttempt.new(state._path, 8)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)), 1.0)
	board.set_active(true)
	board._sync_hint_channel()
	check(restored.gesture_status().phase == "earned" and host.acknowledgements.count(id) == 1, "Cold recovery preserves the retried credit")
	check(host.launches.size() == 1, "Receipt recovery never launches a replacement host request")
	await _claim(view, board, restored, host)
