extends SceneTree

const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Solver := preload("res://scenes/starport-convoy/convoy_hint_solver.gd")
var failures: Array[String] = []
var fixture := "/tmp/convoy-hint-channel-%d" % OS.get_process_id()
var capture := ""
var view: SubViewport
var board: Control
var context := "setup"


class FakeChannel extends RefCounted:
	var permitted := true
	var channels: Array = ["share", "video"]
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


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", context, ": ", message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var args := OS.get_cmdline_user_args()
	if args.size() == 3 and args[0] == "--cold-worker":
		_cold_worker(args[1], args[2])
		return
	for arg in args:
		if arg.begins_with("--capture="):
			capture = arg.trim_prefix("--capture=")
			DirAccess.make_dir_recursive_absolute(capture)
	view = SubViewport.new()
	view.size = Vector2i(320, 568)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	board.begin(Attempt.open("", 1), false)
	board.fit(Rect2(0, 0, 320, 534))
	await process_frame
	await _configurations()
	_cold_restore()
	_cancellation_and_native_pending()
	_refusal_and_guards()
	await _immediate_return()
	await _capture_review()
	if failures.is_empty():
		print("PASS: convoy four channel configurations, direct launch, delayed claim, cancellation, refusal and cold recovery")
	quit(0 if failures.is_empty() else 1)


func _tap_hint() -> void:
	var point: Vector2 = board.canvas_point(board.target("Hint")._core.get_center())
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _begin(label: String, host: FakeChannel, number := 5):
	var a = Attempt.open(fixture.path_join(label), number)
	board._hint_channel = host
	# Host protocol tests are deterministic foreground fixtures; OS window focus
	# interruptions are covered separately by convoy_gesture_board_test.gd.
	board._gesture_focused = true
	board._gesture_paused = false
	board.begin(a, false)
	board.fit(Rect2(0, 0, view.size.x, view.size.y - 34))
	board.set_active(true)
	return a


func _layout(expected: String) -> void:
	board._refresh()
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	if expected in ["share", "empty"]:
		var copy := "自愿分享，返回后可查看一步" if expected == "share" else "本局提示已用完"
		check(board.target("Hint").accessibility_name == "提示，" + copy, "Hint describes the current entry")
	check(board._gesture_lamp == expected, "Expected lamp %s, got %s; status=%s ledger=%s flags=%s/%s" % [expected, board._gesture_lamp, board.attempt.gesture_status(), board.attempt.gesture, board.attempt.share_hints_enabled, board.attempt.video_hints_enabled])


func _perform_authorized(a) -> void:
	var action: Dictionary = a.gesture.get("authorization", {}).get("action", {})
	check(not action.is_empty(), "Authorized action exists")
	if action.is_empty():
		return
	check(a.gesture_mark_presented(a.gesture.authorization.id), "Presented before player execution")
	check(a.apply_stroke(action.cells, action.erase).changed, "Player executes action")
	board._on_edit()


func _free_one(a) -> void:
	_tap_hint()
	check(board._gesture_paint.visible and a.gesture.total_used == 1, "Real Hint grants one free action")
	_perform_authorized(a)


func _launch(channel: String) -> String:
	var host := board._hint_channel as FakeChannel
	var count := host.launches.size()
	var used: int = board.attempt.gesture.total_used
	_tap_hint()
	check(host.launches.size() == count + 1 and host.launches.back().channel == channel, "One Hint launches " + channel)
	check(board.attempt.gesture_status().state == "pending" and board.attempt.gesture_status().phase == "waiting", "Request persists before SDK")
	check(board.attempt.gesture.total_used == used and not board._gesture_paint.visible and board._hint_step.is_empty(), "Launch never reveals or charges")
	if host.launches.size() != count + 1:
		return ""
	var id := str(host.launches.back().id)
	for repetition in 3:
		_tap_hint()
		board._sync_hint_channel()
	check(host.launches.size() == count + 1 and board.attempt.gesture.pending.get("id", "") == id, "Repeated pending taps never relaunch")
	return id


func _receive(channel: String, id: String, outcome: String) -> void:
	var host := board._hint_channel as FakeChannel
	var used: int = board.attempt.gesture.total_used
	host.receipts[id] = outcome
	board._sync_hint_channel()
	check(board.attempt.gesture_status().phase == "earned" and board.attempt.gesture_status().request_id == id, "Eligible receipt banks original request")
	check(board.attempt.gesture.total_used == used and not board._gesture_paint.visible and board._gesture_copy == "已得一次指引，点「提示」查看。", "Receipt banks earned-hint copy without autoplay")
	for repetition in 3:
		board._sync_hint_channel()
	check(host.acknowledgements.count(id) == 1, "Durable receipt is acknowledged once")


func _claim(a, expected_used: int) -> void:
	var launches: int = (board._hint_channel as FakeChannel).launches.size()
	_tap_hint()
	check(a.gesture.total_used == expected_used and board._gesture_paint.visible, "A later Hint claims and plays")
	check((board._hint_channel as FakeChannel).launches.size() == launches, "Claim never relaunches")


func _replay_opening(a, id: String) -> void:
	check(a.tracks == a.level.initial and a.history.is_empty() and not a.undo(),
		"Cold channel recovery begins on the initial layout")
	_claim(a, 1)
	check(a.gesture.pending.get("id") == id and a.gesture.authorization.get("id") != id
		and a.gesture.share_used == 0, "Replaying a known opening keeps the earned order banked")
	_perform_authorized(a)


func _configurations() -> void:
	for channels in [[], ["share"], ["video"], ["share", "video"]]:
		context = "config:" + "-".join(channels)
		var host := FakeChannel.new()
		host.channels = channels
		var a = _begin("config-" + "-".join(channels), host)
		_free_one(a)
		var expected := "empty" if channels.is_empty() else str(channels[0])
		_layout(expected)
		if channels.is_empty():
			_tap_hint()
			check(host.launches.is_empty() and a.gesture.total_used == 1, "Unconfigured host has no commercial order")
			continue
		var channel := str(channels[0])
		var id := _launch(channel)
		_receive(channel, id, "share_return" if channel == "share" else "video_complete")
		await _shot("claimable-" + channel)
		_claim(a, 2)
		_perform_authorized(a)
		if channel == "share" and "video" in channels:
			_layout("video")
			id = _launch("video")
			_receive("video", id, "video_complete")
			_claim(a, 3)
			_perform_authorized(a)
		_layout("empty")
		check(a.gesture.total_used == (3 if channels.size() == 2 else 2), "Disabled channels never transfer quota")
		if channel == "share":
			board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			board.restart()
			_layout("empty")
			a.discard_session()
			board.begin(a, false)
			_layout("share")


func _cold_restore() -> void:
	context = "cold-restore"
	var host := FakeChannel.new()
	var a = _begin("cold", host)
	_free_one(a)
	var id := _launch("share")
	host.receipts[id] = "share_return"
	check(a.confirmed.tracks == a.level.initial and a.confirmed.history.is_empty()
		and not a.confirmed.gesture.pending.has("action") and not a.confirmed.gesture.pending.has("before"),
		"A channel request carries its order evidence without the interrupted board")
	a = _begin("cold", host)
	board._sync_hint_channel()
	_layout("claim")
	check(host.launches.size() == 1 and not board._gesture_paint.visible, "Cold restore reconciles without launch or autoplay")
	_replay_opening(a, id)
	_claim(a, 2)
	check(host.acknowledgements.count(id) == 1, "Restored receipt acknowledged once")
	board._sync_hint_channel()
	check(a.gesture.total_used == 2, "Late duplicate cannot grant again")


func _cold_worker(base: String, id: String) -> void:
	var a = Attempt.open(base, 5)
	check(a.gesture.pending.get("id", "") == id and a.gesture.pending.get("phase", "") == "waiting", "Separate process restores the original waiting request")
	check(a.tracks == a.level.initial and a.history.is_empty() and a.gesture.total_used == 1,
		"Separate process retains only the paid steps and pending order")
	check(a.resolve_gesture_request(id, "share_return", true).get("phase") == "earned", "Separate process accepts the keyed host result")
	var action: Dictionary = a.gesture_preflight().action
	check(a.apply_stroke(action.cells, action.erase).changed, "Player can rebuild the opening before claiming")
	check(a.claim_gesture().get("request_id") == id and a.gesture.total_used == 2
		and a.claim_gesture().get("reason") == "not_earned", "Separate process claims exactly once")
	quit(0 if failures.is_empty() else 1)


func _cancellation_and_native_pending() -> void:
	context = "cancel-and-native"
	var host := FakeChannel.new()
	var a = _begin("cold-process", host)
	_free_one(a)
	var id := _launch("share")
	var output: Array = []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"),
		"--log-file", fixture.path_join("cold-process.log"), "--script", "res://tests/convoy_hint_channel_test.gd", "--",
		"--cold-worker", fixture.path_join("cold-process"), id], output, true)
	check(code == 0, "Independent cold process completes original request: %s" % output)

	host = FakeChannel.new()
	a = _begin("cancel", host)
	_free_one(a)
	id = _launch("share")
	host.receipts[id] = "cancel"
	board._sync_hint_channel()
	check(a.gesture.pending.is_empty() and a.gesture.total_used == 1 and not board._gesture_paint.visible, "Share cancellation grants nothing")
	var count := host.launches.size()
	_tap_hint()
	check(host.launches.size() == count + 1 and host.launches.back().id != id, "A later explicit tap creates a fresh request")
	var retry: String = host.launches.back().id
	host.receipts[retry] = "share_return"
	board._sync_hint_channel()
	_claim(a, 2)
	_perform_authorized(a)
	var video := _launch("video")
	host.receipts[video] = "cancel"
	board._sync_hint_channel()
	check(a.gesture.total_used == 2 and a.gesture.pending.is_empty() and not board._gesture_paint.visible, "Video interruption grants nothing and preserves the earned share action")

	host = FakeChannel.new()
	a = _begin("native-pending", host)
	_free_one(a)
	id = _launch("share")
	board._hint_channel = preload("res://scenes/packing/packing_hint_channel.gd").new()
	board.begin(Attempt.open(fixture.path_join("native-pending"), 5), false)
	board.fit(Rect2(0, 0, 320, 534))
	_layout("unavailable")
	_tap_hint()
	check(board._gesture_copy == "上次指引暂时无法领取", "Offline pending credit is not exhausted")
	check(board.attempt.gesture.pending.get("id", "") == id and board.attempt.gesture.pending.get("phase", "") == "waiting" and board.attempt.gesture.total_used == 1,
		"Native cold start neither rewards nor discards a waiting host order")

	for outcome in ["missing", "unavailable"]:
		host = FakeChannel.new()
		a = _begin("rejected-" + outcome, host)
		_free_one(a)
		id = _launch("share")
		host.receipts[id] = outcome
		board._sync_hint_channel()
		check(a.gesture.pending.is_empty() and a.gesture.total_used == 1 and board._channel_poll.is_stopped(),
			"Terminal " + outcome + " clears the order without spending")
	host = FakeChannel.new()
	a = _begin("lost-ack", host)
	_free_one(a)
	id = _launch("share")
	host.receipts[id] = "share_return"
	a.resolve_gesture_request(id, "share_return", true)
	a = _begin("lost-ack", host)
	_replay_opening(a, id)
	check(host.receipts.has(id) and not host.acknowledgements.has(id), "A known replay cannot acknowledge a different order")
	_claim(a, 2)
	check(host.acknowledgements.count(id) == 1 and not host.receipts.has(id), "Cold claim retires only the original receipt")


func _refusal_and_guards() -> void:
	context = "refusal"
	var host := FakeChannel.new()
	var a = _begin("refusal", host)
	_free_one(a)
	var id := _launch("share")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	host.receipts[id] = "share_return"
	board._sync_hint_channel()
	check(board._gesture_copy == "暂未保存，稍后再点「提示」查看。", "Failed receipt save shows explicit retry copy")
	check(not host.acknowledgements.has(id) and host.receipts.has(id) and a.gesture.pending.get("phase") == "waiting", "Failed receipt write retains host evidence and waiting order")
	board._refresh()
	check(board._channel_poll.one_shot and board._channel_poll.wait_time == 0.5 and board._channel_poll.is_stopped(),
		"Refused write stays stopped after ordinary refresh")
	DirAccess.remove_absolute(a._path + ".tmp")
	board._sync_hint_channel()
	check(a.gesture.pending.get("phase") == "earned" and host.acknowledgements.count(id) == 1, "Recovered storage accepts original receipt")
	_claim(a, 2)

	host = FakeChannel.new()
	a = _begin("lost-owner", host)
	_free_one(a)
	id = _launch("share")
	host.receipts[id] = "share_return"
	var external := FileAccess.open(a._path, FileAccess.WRITE)
	external.store_string("external")
	external.close()
	board._sync_hint_channel()
	check(board._gesture_copy == "存档已变化，请重进本关", "Lost ownership shows explicit reload copy")
	board._refresh()
	check(board._channel_poll.is_stopped() and host.acknowledgements.is_empty() and a.gesture.pending.get("id") == id
		and FileAccess.get_file_as_string(a._path) == "external", "Lost ownership stops polling without ack or overwrite")

	for guard in ["unavailable", "save_failed", "finish"]:
		context = "guard:" + guard
		host = FakeChannel.new()
		a = _begin("guard-" + guard, host)
		_free_one(a)
		if guard == "unavailable":
			host.permitted = false
		elif guard == "save_failed":
			DirAccess.make_dir_absolute(a._path + ".tmp")
		else:
			var path := Solver.repair(a.level, a.tracks)
			while path.get("actions", []).size() > 1:
				var action: Dictionary = path.actions[0]
				a.apply_stroke(action.cells, action.erase)
				path = Solver.repair(a.level, a.tracks)
			board._on_edit()
			_layout("unavailable")
			check(board.target("Hint").accessibility_name == "提示，只剩最后一段，自己试试",
				"Last segment never advertises sharing")
		var before: Dictionary = a._record()
		_tap_hint()
		check(host.launches.is_empty() and a.gesture.pending.is_empty() and a._record() == before, guard + " guard cannot launch or write")
		if guard == "save_failed":
			DirAccess.remove_absolute(a._path + ".tmp")

	context = "guard:diverged"
	host = FakeChannel.new()
	a = _begin("guard-diverged", host, 22)
	var fallback: Dictionary = a.gesture_preflight()
	a.apply_stroke(fallback.action.cells, fallback.action.erase)
	board._on_edit()
	var before: Dictionary = a._record()
	_tap_hint()
	check(host.launches.is_empty() and a._record() == before and board._gesture_copy == "当前路线分叉较大，可撤销或局部清空后重排", "Bulldozer fuse is free and never launches")


func _immediate_return() -> void:
	context = "immediate"
	var host := FakeChannel.new()
	host.launch_result = "share_return"
	var a = _begin("immediate", host)
	_free_one(a)
	_tap_hint()
	check(host.launches.size() == 1 and a.gesture.pending.get("phase") == "earned" and a.gesture.total_used == 1 and not board._gesture_paint.visible, "Synchronous return cannot be claimed by the same tap")
	_claim(a, 2)
	await _shot("immediate-claimed")


func _capture_review() -> void:
	if capture.is_empty():
		return
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		for bottom in [0, 34]:
			context = "capture:%d:%d" % [pixels.x, bottom]
			view.size = pixels
			board.size = Vector2(pixels)
			await process_frame
			var host := FakeChannel.new()
			var a = _begin("capture-%d-%d" % [pixels.x, bottom], host)
			board.fit(Rect2(0, 0, pixels.x, pixels.y - bottom))
			_free_one(a)
			_layout("share")
			await _shot("share-%d-safe%d" % [pixels.x, bottom])
			var id := _launch("share")
			_receive("share", id, "share_return")
			_layout("claim")
			await _shot("claim-%d-safe%d" % [pixels.x, bottom])
			_claim(a, 2)
			await _shot("replay-%d-safe%d" % [pixels.x, bottom])
			_perform_authorized(a)
			_layout("video")
			await _shot("video-%d-safe%d" % [pixels.x, bottom])


func _shot(label: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	# The window can lose focus between saving a frame and the following
	# synthetic tap. This fixture models a returned, foreground host.
	if not board._gesture_focused:
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null and image.save_png(capture.path_join(label + ".png")) == OK, "Capture " + label)
