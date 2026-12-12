extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Board := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
var failures: Array[String] = []
var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
var fixture := "/tmp/chart-hint-channel-%d" % OS.get_process_id()
var serial := 0
var capture := ""
var safe_bottom := 0


class FakeChannel extends RefCounted:
	var permitted := true
	var channels: Array = ["share", "video"]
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
		if id not in acknowledgements:
			acknowledgements.append(id)
		receipts.erase(id)


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func fresh(host: FakeChannel, label: String):
	serial += 1
	var path := fixture.path_join("case%d-%s.cfg" % [serial, label])
	var a = Attempt.new(path, catalog.J21, catalog.J21.key)
	a.share_hints_enabled = host.configured("share")
	a.video_hints_enabled = host.configured("video")
	return a


func place(a, id: String) -> void:
	a.change_page(floori(a.candidates().find(id) / 3.0) + 1)
	check(a.select(id), "Select " + id)
	while a.turns[id] != 0:
		check(a.rotate(), "Rotate " + id)
	var target: Dictionary = a.piece(id)
	check(a.release_piece(id, int(target.row), int(target.col)).ok, "Place " + id)


func free_step(a) -> void:
	var result: Dictionary = a.request_gesture()
	check(result.get("state") == "authorized", "Free step authorizes")
	if result.get("state") == "authorized":
		check(a.gesture_mark_presented(str(result.request_id)), "Free first frame confirms")
		place(a, str(result.action.id))


func launch(a, host: FakeChannel, channel: String) -> String:
	var before := FileAccess.get_file_as_bytes(a._path)
	var used: int = a.gesture.total_used
	var authorization_before: Dictionary = a.gesture.authorization.duplicate(true)
	var launches_before := host.launches.size()
	var result: Dictionary = a.request_gesture()
	check(result.get("state") == "confirm" and result.get("channel") == channel, "Commercial preflight selects " + channel)
	result = a.confirm_gesture(channel, true, host.available(channel))
	check(result.get("state") == "waiting", "Request persists before host launch")
	var id := str(result.get("request_id", ""))
	check(id.begins_with("chart-gesture:%s:" % catalog.J21.key), "Request uses chart identity and serial")
	check(FileAccess.get_file_as_bytes(a._path) != before and a.gesture.pending.get("phase") == "waiting",
		"Waiting request reaches disk before SDK")
	check(host.start(channel, id) == "waiting", "Host accepts original request")
	check(host.launches.size() == launches_before + 1 and a.gesture.total_used == used and a.gesture.authorization == authorization_before,
		"Launch reveals nothing and consumes nothing")
	for repetition in 3:
		var repeated: Dictionary = a.request_gesture()
		check(repeated.get("state") == "pending" and repeated.get("request_id") == id, "Repeated tap retains original request")
	check(host.launches.size() == launches_before + 1, "Pending taps never relaunch SDK")
	return id


func receive(a, host: FakeChannel, id: String, outcome: String) -> void:
	var used: int = a.gesture.total_used
	var authorization_before: Dictionary = a.gesture.authorization.duplicate(true)
	host.receipts[id] = outcome
	var result: Dictionary = a.resolve_gesture_request(id, outcome, true)
	check(result.get("state") == "pending" and result.get("phase") == "earned", "Receipt banks one earned credit")
	check(a.gesture.total_used == used and a.gesture.authorization == authorization_before, "Receipt neither consumes nor autoplays")
	var again: Dictionary = a.resolve_gesture_request(id, outcome, true)
	check(again.get("phase") == "earned" and a.gesture.total_used == used, "Duplicate receipt is idempotent")
	host.ack("", id)
	check(host.acknowledgements.count(id) == 1, "Receipt is acknowledged once")


func claim(a, host: FakeChannel) -> void:
	var used: int = a.gesture.total_used
	var launches := host.launches.size()
	var result: Dictionary = a.claim_gesture()
	check(result.get("state") == "authorized" and a.gesture.total_used == used + 1,
		"Only a later claim spends the earned credit")
	check(host.launches.size() == launches, "Claim never relaunches SDK")
	if result.get("state") == "authorized":
		check(a.gesture_mark_presented(str(result.request_id)), "Claim first frame confirms")
		place(a, str(result.action.id))


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
	elif args.size() == 1 and args[0].begins_with("--capture="):
		capture = args[0].trim_prefix("--capture=")
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture)
	var board = Board.instantiate()
	root.add_child(board)
	check(board.has_method("_request_gesture_hint"), "Chart board dispatches hint channels through the shared host")
	check(board.has_method("_sync_hint_channel"), "Chart board reconciles durable host receipts")
	board.free()
	if not failures.is_empty():
		quit(1)
		return
	_ladder()
	_configurations()
	_rejection_and_cold_restore()
	_request_write_refusal()
	await _board_ladders()
	if failures.is_empty():
		print("PASS: chart channel ladder, four configurations, cold receipt recovery and durable request ordering")
	quit(0 if failures.is_empty() else 1)


func _ladder() -> void:
	var host := FakeChannel.new()
	var a = fresh(host, "ladder")
	free_step(a)
	free_step(a)
	check(a.gesture_status().state == "share", "Two free steps reach share")
	var id := launch(a, host, "share")
	receive(a, host, id, "share_return")
	claim(a, host)
	for index in 2:
		check(a.gesture_status().state == "video", "Remaining IAA tier stays available")
		id = launch(a, host, "video")
		receive(a, host, id, "video_complete")
		claim(a, host)
	check(a.gesture.total_used == 5 and a.gesture.free_used == 2 and a.gesture.share_used == 1 and a.gesture.video_used == 2,
		"J21 charges F=2 S=1 V=2 exactly")
	check(a.gesture_status().state == "exhausted", "Completed ladder reaches N=5 cap")


func _configurations() -> void:
	for channels in [[], ["share"], ["video"], ["share", "video"]]:
		var host := FakeChannel.new()
		host.channels = channels
		var a = fresh(host, "config")
		free_step(a)
		free_step(a)
		if channels.is_empty():
			var bytes := FileAccess.get_file_as_bytes(a._path)
			var blocked: Dictionary = a.request_gesture()
			check(blocked.get("state") == "blocked" and host.launches.is_empty(), "Disabled channels create no request")
			check(FileAccess.get_file_as_bytes(a._path) == bytes, "Disabled channels do not write")
			continue
		var expected := "share" if "share" in channels else "video"
		var id := launch(a, host, expected)
		receive(a, host, id, "share_return" if expected == "share" else "video_complete")
		claim(a, host)
		while a.gesture_status().state == "video":
			id = launch(a, host, "video")
			receive(a, host, id, "video_complete")
			claim(a, host)
		check(a.gesture_status().state == "exhausted", "Disabled slots never transfer to another channel")
		check(a.gesture.share_used == (1 if "share" in channels else 0), "Share use matches configuration")
		check(a.gesture.video_used == (2 if "video" in channels else 0), "Video use matches configured V without transferred slots")


func _rejection_and_cold_restore() -> void:
	for outcome in ["cancel", "failed"]:
		var host := FakeChannel.new()
		var a = fresh(host, "reject")
		free_step(a)
		free_step(a)
		var id := launch(a, host, "share")
		var result: Dictionary = a.resolve_gesture_request(id, outcome, true)
		check(a.gesture.pending.is_empty() and a.gesture.total_used == 2 and a.gesture.authorization.get("completed") == true,
			outcome + " grants no credit")
		check(result.get("state") == "share", "Rejected request leaves the original tier available")
	var host := FakeChannel.new()
	var a = fresh(host, "cold")
	free_step(a)
	free_step(a)
	var id := launch(a, host, "share")
	host.receipts[id] = "share_return"
	var cold = Attempt.new(a._path, catalog.J21, catalog.J21.key)
	cold.share_hints_enabled = true
	cold.video_hints_enabled = true
	check(cold.gesture_status().state == "pending" and cold.gesture_status().phase == "waiting",
		"Cold restore keeps the original waiting request")
	var earned: Dictionary = cold.resolve_gesture_request(id, "share_return", true)
	check(earned.get("phase") == "earned" and cold.gesture.authorization.get("completed") == true, "Cold receipt only banks credit")
	check(host.launches.size() == 1, "Cold recovery never relaunches")
	claim(cold, host)
	check(cold.gesture.total_used == 3 and cold.gesture.share_used == 1, "Cold claim spends the original credit once")


func _request_write_refusal() -> void:
	var host := FakeChannel.new()
	var a = fresh(host, "request-refusal")
	free_step(a)
	free_step(a)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var result: Dictionary = a.confirm_gesture("share", true, true)
	check(result.get("state") == "blocked" and result.get("reason") == "save_failed", "Commercial request refusal rolls back")
	check(a.gesture.pending.is_empty() and host.launches.is_empty(), "Refused request never launches SDK")
	DirAccess.remove_absolute(a._path + ".tmp")


func _board_ladders() -> void:
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for inset in [0, 34]:
			safe_bottom = inset
			var view := SubViewport.new()
			view.size = dimensions * 2
			view.size_2d_override = dimensions
			view.size_2d_override_stretch = true
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var board = Board.instantiate()
			view.add_child(board)
			board.set_anchors_preset(Control.PRESET_TOP_LEFT)
			board.size = dimensions
			board.set_sound_enabled(false)
			var host := FakeChannel.new()
			board._hint_channel = host
			serial += 1
			var a = Attempt.new(fixture.path_join("board%d.cfg" % serial), catalog.J21, catalog.J21.key)
			board.begin(a)
			board.fit(Rect2(Vector2.ZERO, Vector2(dimensions) - Vector2(0, safe_bottom)))
			board.set_active(true)
			board.set_reduced_motion(true)
			board.teaching = false
			board._refresh()
			check(board._gesture_state() == "free" and board._gesture_free == 2, "Board opens with two free marks")
			await _board_shot(view, board, "free-two")
			for index in 2:
				await _board_hint(view, board)
				check(a.gesture.total_used == index + 1 and board._gesture_paint.visible, "Board free authorization plays")
				await _board_shot(view, board, "replay-%d" % (index + 1))
				_board_place(board, a)
				if index == 0:
					check(board._gesture_state() == "free" and board._gesture_free == 1, "Second free mark remains")
					await _board_shot(view, board, "free-one")
			check(board._gesture_state() == "share", "Board reaches share tier")
			for outcome in ["missing", "unavailable"]:
				_button(view, board, "Hint")
				var rejected := str(a.gesture.pending.get("id", ""))
				host.receipts[rejected] = outcome
				board._sync_hint_channel()
				check(not rejected.is_empty() and a.gesture.pending.is_empty() and a.gesture.total_used == 2,
					outcome + " clears the request without credit")
				check(board._channel_poll.is_stopped(), "Rejected order stops polling")
			await _board_shot(view, board, "share-tier")
			var launches := host.launches.size()
			_button(view, board, "Hint")
			check(host.launches.size() == launches + 1 and host.launches.back().channel == "share", "Board launches share once")
			check(a.gesture.pending.get("phase") == "waiting" and not board._gesture_paint.visible, "Share request waits without revealing")
			var id := str(a.gesture.pending.get("id", ""))
			check(board._channel_poll.one_shot and board._channel_poll.wait_time == 0.5, "One-shot half-second receipt checks")
			if inset == 0:
				await _board_receive(view, board, a, host, id, "share_return")
			else:
				host.receipts[id] = "share_return"
				DirAccess.make_dir_absolute(a._path + ".tmp")
				board._sync_hint_channel()
				board._refresh()
				check(board._channel_poll.is_stopped() and host.receipts.has(id), "Refused receipt remains suspended")
				DirAccess.remove_absolute(a._path + ".tmp")
				a.resolve_gesture_request(id, "share_return", true)
				a = Attempt.new(a._path, catalog.J21, catalog.J21.key)
				board.begin(a)
				board._refresh()
				check(a.gesture_status().phase == "earned" and host.receipts.has(id), "Crash before ack retains earned credit")
			await _board_shot(view, board, "claim-share")
			await _board_claim(view, board, a, host)
			check(host.acknowledgements.count(id) == 1 and not host.receipts.has(id), "Cold or live claim retires one receipt")
			_board_place(board, a)
			for index in 2:
				check(board._gesture_state() == "video", "Board reaches video tier")
				await _board_shot(view, board, "video-tier-%d" % index)
				launches = host.launches.size()
				_button(view, board, "Hint")
				check(host.launches.size() == launches + 1 and host.launches.back().channel == "video", "Board launches video once")
				id = str(a.gesture.pending.get("id", ""))
				await _board_receive(view, board, a, host, id, "video_complete")
				await _board_claim(view, board, a, host)
				_board_place(board, a)
			check(board._gesture_state() == "empty", "Board extinguishes after its cap")
			await _board_shot(view, board, "empty")
			view.queue_free()
			await process_frame


func _board_hint(view: SubViewport, board: Control) -> void:
	_button(view, board, "Hint")
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	for frame in 90:
		if board._gesture_paint.visible or not board._gesture_copy.is_empty():
			break
		await process_frame
	# Visibility changes before the canvas draw signal confirms the first frame.
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(board.attempt.gesture.authorization.get("presented", false), "Hint frame was confirmed before placing")


func _button(view: Viewport, board: Control, key: String) -> void:
	var at: Vector2 = board.target(key).get_global_rect().get_center()
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = at
		event.index = 0
		event.pressed = pressed
		view.push_input(event, true)


func _board_place(board: Control, a) -> void:
	board._stop_gesture()
	board._clear_display_context(false)
	place(a, str(board._hint_step.get("id", "")))
	board._refresh()


func _board_receive(view: SubViewport, board: Control, a, host: FakeChannel, id: String, outcome: String) -> void:
	var used: int = a.gesture.total_used
	host.receipts[id] = outcome
	board._sync_hint_channel()
	check(a.gesture.pending.get("phase") == "earned" and a.gesture.total_used == used, "Board banks receipt without autoplay")
	check(not board._gesture_paint.visible and board._gesture_copy == "上次指引待领取", "Board shows pending-claim note")
	for repetition in 3:
		board._sync_hint_channel()
	check(host.acknowledgements.count(id) == 1, "Board receipt acknowledgement is idempotent")


func _board_claim(view: SubViewport, board: Control, a, host: FakeChannel) -> void:
	var used: int = a.gesture.total_used
	var launches := host.launches.size()
	await _board_hint(view, board)
	check(a.gesture.total_used == used + 1 and board._gesture_paint.visible, "Next Hint tap claims and plays")
	check(host.launches.size() == launches, "Board claim never relaunches")


func _board_shot(view: SubViewport, board: Control, label: String) -> void:
	if capture.is_empty() or DisplayServer.get_name() == "headless":
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var path := capture.path_join("%s-%d-safe%d.png" % [label, view.size_2d_override.x, safe_bottom])
	check(view.get_texture().get_image().save_png(path) == OK, "Capture " + path)
