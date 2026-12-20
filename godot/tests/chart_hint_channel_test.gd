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
	var file := ConfigFile.new()
	check(file.load(a._path) == OK and not file.get_value(Attempt.SECTION, "gesture").pending.has("before")
		and file.get_value(Attempt.SECTION, "attempt").board == a._initial_board()
		and file.get_value(Attempt.SECTION, "attempt").history.is_empty(), "Waiting requests omit the live board and undo history")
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
	_session_credit()
	await _board_ladders()
	if failures.is_empty():
		print("PASS: chart channel ladder, four configurations, cold receipt recovery and durable request ordering")
	quit(0 if failures.is_empty() else 1)


func _ladder() -> void:
	var host := FakeChannel.new()
	var a = fresh(host, "ladder")
	free_step(a)
	check(a.gesture_status().state == "share", "One free step reaches share")
	var id := launch(a, host, "share")
	receive(a, host, id, "share_return")
	claim(a, host)
	for index in 2:
		check(a.gesture_status().state == "video", "Remaining IAA tier stays available")
		id = launch(a, host, "video")
		receive(a, host, id, "video_complete")
		claim(a, host)
	check(a.gesture.total_used == 4 and a.gesture.free_used == 1 and a.gesture.share_used == 1 and a.gesture.video_used == 2,
		"J21 charges F=1 S=1 V=2 exactly")
	check(a.gesture_status().state == "exhausted", "Local simulator runs out of channels for this entry")


func _configurations() -> void:
	for channels in [[], ["share"], ["video"], ["share", "video"]]:
		var host := FakeChannel.new()
		host.channels = channels
		var a = fresh(host, "config")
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
		var id := launch(a, host, "share")
		var result: Dictionary = a.resolve_gesture_request(id, outcome, true)
		check(a.gesture.pending.is_empty() and a.gesture.total_used == 1 and a.gesture.authorization.get("completed") == true,
			outcome + " grants no credit")
		check(result.get("state") == "share", "Rejected request leaves the original tier available")
	var host := FakeChannel.new()
	var a = fresh(host, "cold")
	free_step(a)
	var id := launch(a, host, "share")
	host.receipts[id] = "share_return"
	var file := ConfigFile.new()
	check(file.load(a._path) == OK, "Load a real waiting request")
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
	var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	record.board = a._board()
	record.history = a.history.duplicate(true)
	ledger.version = 1
	ledger.authorization.before = a.history.back().board.duplicate(true)
	ledger.authorization.after = a._board()
	ledger.pending.before = a._board()
	file.set_value(Attempt.SECTION, "attempt", record)
	file.set_value(Attempt.SECTION, "gesture", ledger)
	check(file.save(a._path) == OK, "Seed the prior waiting format with its real opening")
	var original := FileAccess.get_file_as_bytes(a._path)
	var cold = Attempt.new(a._path, catalog.J21, catalog.J21.key)
	cold.share_hints_enabled = true
	cold.video_hints_enabled = true
	check(cold.gesture_status().state == "pending" and cold.gesture_status().phase == "waiting"
		and not cold.gesture.pending.has("before") and FileAccess.get_file_as_bytes(a._path) == original,
		"Cold restore keeps the original waiting request")
	var earned: Dictionary = cold.resolve_gesture_request(id, "share_return", true)
	check(earned.get("phase") == "earned" and cold.gesture.authorization.is_empty() and cold.gesture.total_used == 1
		and cold._board() == a._initial_board() and cold.history.is_empty(), "Cold receipt banks credit without restoring the prior board")
	check(file.load(a._path) == OK and file.get_value(Attempt.SECTION, "gesture").version == Attempt.GESTURE_VERSION
		and not file.get_value(Attempt.SECTION, "gesture").pending.has("before")
		and file.get_value(Attempt.SECTION, "attempt").board == a._initial_board()
		and file.get_value(Attempt.SECTION, "attempt").history.is_empty(), "Receipt migrates the ledger without old moves")
	check(host.launches.size() == 1, "Cold recovery never relaunches")
	claim(cold, host)
	check(cold.gesture.total_used == 2 and cold.gesture.share_used == 1, "Cold claim spends the original credit once")


func _request_write_refusal() -> void:
	var host := FakeChannel.new()
	var a = fresh(host, "request-refusal")
	free_step(a)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var result: Dictionary = a.confirm_gesture("share", true, true)
	check(result.get("state") == "blocked" and result.get("reason") == "save_failed", "Commercial request refusal rolls back")
	check(a.gesture.pending.is_empty() and host.launches.is_empty(), "Refused request never launches SDK")
	DirAccess.remove_absolute(a._path + ".tmp")


func _session_credit() -> void:
	var host := FakeChannel.new()
	var a = fresh(host, "session-credit")
	free_step(a)
	var id := launch(a, host, "share")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var result: Dictionary = a.resolve_gesture_request(id, "share_return")
	check(result.get("reason") == "save_failed" and result.phase == "earned", "Unmirrored receipt remains in memory on refusal")
	a.discard_session()
	check(a._board() == a._initial_board() and a.history.is_empty() and a.gesture.pending.get("id") == id
		and a.gesture.pending.phase == "earned" and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Leaving the board preserves the unsaved earned credit without a write")
	DirAccess.remove_absolute(a._path + ".tmp")
	claim(a, host)
	check(a.gesture.total_used == 2 and a.gesture.share_used == 1 and host.launches.size() == 1,
		"Claim after repair uses the original request exactly once")
	a.discard_session()
	var known: String = a.gesture.grants.values()[0].piece
	a.change_page(floori(a.candidates().find(known) / 3.0) + 1)
	a.select(known)
	check(a.gesture_status().state == "replay" and a.request_gesture().state == "replay"
		and a.gesture.total_used == 2, "Selecting a known piece never offers a paid channel")
	a.discard_session()
	check(a.gesture_status().state == "share" and a.gesture.pending.is_empty(),
		"Leaving an interrupted replay does not generate a new credit")
	a.share_hints_enabled = false
	var next := launch(a, host, "video")
	receive(a, host, next, "video_complete")
	var pending_target: String = a.gesture.pending.action.id
	place(a, pending_target)
	a.change_page(floori(a.candidates().find(known) / 3.0) + 1)
	a.select(known)
	claim(a, host)
	check(a.gesture.video_used == 1 and a.gesture.total_used == 3
		and a.gesture.authorization.action.id not in [known, pending_target],
		"A video claim after reset chooses an unrevealed piece even if its target was placed")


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
			check(board._gesture_state() == "free" and board._gesture_free == 1, "Board opens with one free mark")
			await _board_shot(view, board, "free-one")
			await _board_hint(view, board)
			check(a.gesture.total_used == 1 and board._gesture_paint.visible, "Board free authorization plays")
			await _board_shot(view, board, "replay-1")
			_board_place(board, a)
			check(board._gesture_state() == "share" and board.target("Hint").accessibility_name == "提示，自愿分享，返回后可查看一步",
				"Board reaches voluntary share tier after one free step")
			await _board_shot(view, board, "share-tier")
			for outcome in ["missing", "unavailable"]:
				_button(view, board, "Hint")
				var rejected := str(a.gesture.pending.get("id", ""))
				host.receipts[rejected] = outcome
				board._sync_hint_channel()
				check(not rejected.is_empty() and a.gesture.pending.is_empty() and a.gesture.total_used == 1,
					outcome + " clears the request without credit")
				check(board._channel_poll.is_stopped(), "Rejected order stops polling")
			var launches := host.launches.size()
			_button(view, board, "Hint")
			check(host.launches.size() == launches + 1 and host.launches.back().channel == "share", "Board launches share once")
			check(a.gesture.pending.get("phase") == "waiting" and not board._gesture_paint.visible, "Share request waits without revealing")
			var id := str(a.gesture.pending.get("id", ""))
			check(board._channel_poll.one_shot and board._channel_poll.wait_time == 0.5, "One-shot half-second receipt checks")
			board._hint_channel = preload("res://scenes/packing/packing_hint_channel.gd").new()
			board._refresh()
			board._request_gesture_hint()
			check(board._gesture_state() == "unavailable" and board._gesture_copy == "上次指引暂时无法领取"
				and a.gesture.pending.id == id, "Offline waiting request remains recoverable")
			board._hint_channel = host
			board._refresh()
			if inset == 0:
				await _board_receive(view, board, a, host, id, "share_return")
			else:
				host.receipts[id] = "share_return"
				DirAccess.make_dir_absolute(a._path + ".tmp")
				board._sync_hint_channel()
				check(board._gesture_copy == "暂未保存，稍后再点「提示」查看。", "Failed receipt save shows explicit retry copy")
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
			if inset != 0:
				check(board._gesture_state() == "share", "An inherited credit leaves this entry's own share available")
				_button(view, board, "Hint")
				id = a.gesture.pending.id
				await _board_receive(view, board, a, host, id, "share_return")
				await _board_claim(view, board, a, host)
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
			check(board._gesture_state() == "empty" and board.target("Hint").accessibility_name == "提示，本局提示已用完", "No new hint left in this entry")
			await _board_shot(view, board, "empty")
			board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			board.restart()
			check(a.gesture_status().state == "exhausted", "Background and menu restart never replenish shares")
			a.discard_session()
			board.begin(a)
			check(a.gesture_status().state == "share", "Re-entering a cached chart opens only a new share")
			for piece_id in a.candidates().duplicate().slice(0, -1):
				place(a, piece_id)
			board._refresh()
			check(board.target("Hint").accessibility_name == "提示，只剩最后一片，试试看",
				"Final piece does not advertise sharing")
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
	check(not board._gesture_paint.visible and board._gesture_copy == "已得一次指引，点「提示」查看。", "Board shows earned-hint note")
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
