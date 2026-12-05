extends SceneTree
## Run against both godot/ and the prepared WeChat project (same script path).
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")

class ProbeBoard extends "res://scenes/starport-convoy/convoy_board.gd":
	var redraws := 0
	func _redraw() -> void:
		redraws += 1
		super._redraw()

var failures: Array[String] = []

func _initialize() -> void:
	_run.call_deferred()

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)

func _run() -> void:
	# A staged export may also have the full-game QA autoload. This focused
	# SceneTree test owns its board and does not start that separate walkthrough.
	var walkthrough := root.get_node_or_null("WechatQA")
	if walkthrough != null:
		walkthrough.free()
	var board := ProbeBoard.new()
	root.add_child(board)
	board.set_sound_enabled(false)
	board.size = Vector2(390, 844)
	board.begin(Attempt.open("", 1), false)
	board.fit(Rect2(0, 0, 390, 810))
	board.set_process(false)
	board.redraws = 0
	for i in 40:
		board._process(.125)
	check(not board.wechat_has_motion(), "Settled editing does not request active pacing")
	if WechatPlatform.is_wechat():
		check(board.redraws == 0 and board.ambient == 0, "WeChat thinking holds the painted workshop")
	else:
		check(board.redraws == 40 and board.ambient > 0, "Native workshop keeps its ambient animation")
	board._start_stroke(0, board.cell_center(Vector2i(0, 0)))
	check(board.wechat_has_motion() and board.redraws > 0, "A touch immediately invalidates the board and wakes pacing")
	board.cancel_gesture()
	board.phase = "run"
	board._paused = true
	board.redraws = 0
	board._process(.125)
	check(not board.wechat_has_motion() and board._clock == 0, "Paused trial neither advances time nor requests active pacing")
	if WechatPlatform.is_wechat():
		check(board.redraws == 0, "Paused WeChat trial does not redraw")
	board._review_action(2)
	board._process(.125)
	check(board.wechat_has_motion() and board._clock > 0 and board.redraws > 0, "Resume advances the trial and paints it")
	board.phase = "failure"
	board.fail_fx.start(board.attempt.level, {"error": {"code": "collision", "boats": ["a"]}, "frames": []}, false)
	board.fail_fx.settle()
	board.ambient = 0.0 # Match the real failure handoff, which starts a fresh idle clock.
	var ambient := board.ambient
	board.redraws = 0
	board._process(.125)
	check(board.dizzy_ambient_active() and board.ambient > ambient and board.redraws > 0, "Settled collision keeps its meaningful orbiting stars")
	for tick in 50:
		board._process(.125)
	check(not board.dizzy_ambient_active() and not board.is_processing(), "Dizzy stars stop after three finite idle orbits")
	board.fail_fx.clear()
	board.phase = "result"
	board.motion.start("A", ["a"], false)
	check(board.motion.playing and board.motion.is_processing() and board.wechat_has_motion(), "First-clear ceremony starts normally")
	board.motion._process(10.0)
	check(not board.motion.playing and board.motion.return_enabled and board.motion.result_visible, "Natural completion exposes its receipt and exit")
	check(board.motion.is_processing() != WechatPlatform.is_wechat(), "Only native keeps the decorative result afterglow ticking")
	board.queue_free()
	await process_frame
	if failures.is_empty():
		print("PASS convoy idle: thinking, touch, pause/resume, collision feedback and ceremony completion")
	quit(0 if failures.is_empty() else 1)
