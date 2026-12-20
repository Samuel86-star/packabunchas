extends "res://tests/signal_gesture_board_test.gd"

class FakeChannel extends RefCounted:
	var permitted := true
	var online := true
	var channels := ["share", "video"]
	var launches: Array[Dictionary] = []
	var receipts: Dictionary = {}
	var acknowledgements: Array[String] = []

	func enabled() -> bool:
		return online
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
		for refuse_write in [false, true]:
			await _solved_with_pending_hint(view, board, refuse_write)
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
	check(a.gesture.total_used == used and not board._gesture_paint.visible and board._gesture_copy == "已得一次指引，点「提示」查看。", "Receipt banks earned-hint copy without autoplay")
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
	check(board._targets.Hint.accessibility_name == "提示，自愿分享，返回后可查看一步", "Share explains return without requiring a recipient")
	await _shot(view, "share-tier")
	var id := _launch(view, board, a, host, "share")
	var saved := FileAccess.get_file_as_bytes(a._path)
	host.online = false
	_button(view, board, "Hint")
	check(board._gesture_state() == "unavailable" and board._gesture_copy == "上次指引暂时无法领取"
		and board._targets.Hint.accessibility_name == "提示，上次指引暂时无法领取"
		and board._targets.Hint.accessibility_description == board._gesture_copy,
		"Pending receipt with disconnected host remains distinguishable from exhaustion")
	check(FileAccess.get_file_as_bytes(a._path) == saved and a.gesture.pending.id == id and host.launches.size() == 1,
		"Offline Hint preserves the original order without spending or relaunching")
	host.online = true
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
	saved = FileAccess.get_file_as_bytes(a._path)
	_button(view, board, "Hint")
	check(board._gesture_state() == "empty" and board._gesture_copy == "本局提示已用完"
		and board.GesturePaint.bubble_text(board._gesture_state(), board.EXHAUSTED_COPY) == board._gesture_copy
		and board._targets.Hint.accessibility_name == "提示，本局提示已用完"
		and FileAccess.get_file_as_bytes(a._path) == saved, "Completed ladder reports exhaustion without charging")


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
		if expected == "share":
			board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			board.set_active(false)
			board.set_active(true)
			_button(view, board, "Hint")
			check(host.launches.size() == 1 and board._gesture_copy == "本局提示已用完",
				"Pause and settings never renew the share-only allowance")
			await _shot(view, "share-spent")
			check(a.discard_session(), "Leave an unfinished S02")
			board.begin(a)
			check(board._gesture_state() == "share" and a.gesture.free_used == 1, "Map re-entry renews only sharing on a cached Attempt")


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
			for index in 5:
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


func _solved_with_pending_hint(view: SubViewport, board: Control, refuse_write: bool) -> void:
	var host := FakeChannel.new()
	var a = await _ready_share(view, board, host)
	var id := _launch(view, board, a, host, "share")
	for action in a._gesture_solver().solve().path:
		check(a._apply_gesture_action(action), "Finish S02 while the host is still waiting")
	board._update_after_move("")
	board._refresh()
	check(a.inspect().ok and board._gesture_state() == "ready" and not board._gesture_bubble_rect().has_area(),
		"On a legal seven-card board the lamp no longer advertises a new action")
	if refuse_write:
		_button(view, board, "Hint")
		check(DirAccess.make_dir_absolute(a._path + ".tmp") == OK, "Block the late receipt checkpoint")
	host.receipts[id] = "share_return"
	board._sync_hint_channel()
	if refuse_write:
		_button(view, board, "Hint")
		check(board._gesture_copy == "暂未保存，稍后再点「提示」查看。" and host.receipts.has(id)
			and host.acknowledgements.is_empty() and a.gesture.pending.get("phase") == "waiting",
			"On a solved board a refused receipt remains retryable and unacknowledged")
		check(DirAccess.remove_absolute(a._path + ".tmp") == OK, "Restore receipt storage")
		_button(view, board, "Hint")
		check(board._gesture_copy == "七张已连成，点译读开信", "Successful retry restores the read prompt")
	else:
		check(not board._hint_note_visible(), "A late reward does not obscure the solved header")
	check(host.acknowledgements.count(id) == 1 and a.gesture.pending.get("phase") == "earned",
		"Late reward is banked exactly once, including after a refused save")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	_button(view, board, "Hint")
	check(board._gesture_copy == "七张已连成，点译读开信" and host.launches.size() == 1 and host.acknowledgements.count(id) == 1
		and a.gesture.pending.get("id") == id and a.gesture.share_used == 0 and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Solved Hint never consumes a banked credit or launches a channel")
	_button(view, board, "Undo")
	check(board._gesture_state() == "claim" and board._gesture_copy.is_empty(),
		"Undo restores the earned lamp and clears the read reminder")


func _revisit_rotation(view: SubViewport, board: Control, a, host: FakeChannel, free_id: String, order_id: String) -> void:
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var launches := host.launches.size()
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._gesture_paint.visible and board._hint_step.get("type") == "rotate" and board._hint_step.get("id") == "F"
		and a.gesture.authorization.get("id") == free_id and a.gesture.authorization.get("presented") == true
		and a.gesture.total_used == 1 and a.gesture.share_used == 0 and host.launches.size() == launches
		and a.gesture.pending.get("id", "") == order_id and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Cold S02 rotation reuses the free grant without launching or consuming a different order")
	_apply(board, a)


func _cold_restore(view: SubViewport, board: Control) -> void:
	var host := FakeChannel.new()
	var a = await _ready_share(view, board, host)
	var restored = Attempt.new(a._path, a.level)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	await _revisit_rotation(view, board, restored, host, a.gesture.authorization.id, "")
	a = restored
	var id := _launch(view, board, a, host, "share")
	host.receipts[id] = "share_return"
	host.channels = []
	restored = Attempt.new(a._path, a.level)
	board.begin(restored)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	board._sync_hint_channel()
	check(restored.gesture_status().phase == "earned" and restored.gesture_status().request_id == id, "Cold restore reconciles original receipt")
	check(host.launches.size() == 1 and not board._gesture_paint.visible, "Cold restore neither relaunches nor autoplays")
	await _revisit_rotation(view, board, restored, host, a.gesture.authorization.id, id)
	await _claim(view, board, restored, host)
	check(restored.gesture.total_used == 2 and restored.gesture.share_used == 1 and restored.gesture.pending.is_empty()
		and restored.gesture.authorization.get("id") == id and board._hint_step.get("type") == "place"
		and board._hint_step.get("id") == "F", "Cold claim spends original credit once on placing F")

	host = FakeChannel.new()
	a = await _ready_share(view, board, host)
	id = _launch(view, board, a, host, "share")
	check(board._channel_poll.one_shot and board._channel_poll.wait_time == 0.5, "One-shot half-second receipt checks")
	await create_timer(0.6).timeout
	check(not board._channel_poll.is_stopped(), "Waiting reschedules the next query")
	host.receipts[id] = "share_return"
	DirAccess.make_dir_absolute(a._path + ".tmp")
	board._sync_hint_channel()
	check(board._gesture_copy == "暂未保存，稍后再点「提示」查看。", "Failed receipt save shows explicit retry copy")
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
	await _revisit_rotation(view, board, restored, host, a.gesture.authorization.id, id)
	check(host.receipts.has(id), "Review cannot acknowledge a different earned order")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	_button(view, board, "Hint")
	check(host.receipts.has(id) and restored.gesture_status().phase == "earned", "A failed claim cannot retire the receipt")
	DirAccess.remove_absolute(a._path + ".tmp")
	await _claim(view, board, restored, host)
	check(host.acknowledgements.count(id) == 1 and not host.receipts.has(id), "Durable cold claim repairs a missed ack")
