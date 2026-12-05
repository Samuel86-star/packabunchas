extends SceneTree
## Run in an isolated prepared WeChat export, which contains the real atlases.
const Board := preload("res://scenes/packing/packing_board.tscn")
const Art := preload("res://scenes/packing/packing_board_art.gd")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, detail: String) -> void:
	if not ok:
		failures.append(detail)


func drain() -> void:
	while not Art.step_wechat_fabric_warm():
		pass


func _run() -> void:
	var board: Control = Board.instantiate()
	root.add_child(board)
	board.show()
	if not ResourceLoader.exists("res://assets/packing-play/partners/manifest.tres"):
		check(not board.has_method("_wechat_warm_next_step"), "Native source also has no idle decode scheduler")
		print("SKIP: baked-atlas transition checks require an isolated prepared WeChat export")
		board.free()
		quit(int(not failures.is_empty()))
		return
	var total := 0
	for id in range(1, 30):
		Art.release_wechat_fabric_cache()
		var current := Attempt.new("", id)
		var next := Attempt.new("", id + 1)
		Art.begin_wechat_fabric_warm(current)
		drain()
		var current_names := Art._fabrics.keys()
		board.begin(current)
		board.fit(Rect2(Vector2.ZERO, board.size), 1.0)
		board.set_active(true)
		check(not board.has_method("_wechat_warm_next_step") and not board.has_method("_wechat_can_warm_next"),
			"Static boards expose no idle decode scheduler")
		Art.begin_wechat_fabric_warm(next, true)
		total += Art._partner_queue.size()
		drain()
		check(Art._fabrics.has_all(current_names), "Transition loading retains every current orientation")
		Art.begin_wechat_fabric_warm(next)
		check(Art._partner_queue.is_empty(), "First frame and every later rotation are fully resident")
		check(Art.park_wechat_fabric() <= Art.RETURN_CACHE_BYTES, "Route return restores the original cache ceiling")
		board.set_active(false)
	# Instant completion retains the complete synchronous transition fallback.
	Art.release_wechat_fabric_cache()
	Art.begin_wechat_fabric_warm(Attempt.new("", 12))
	check(not Art._partner_queue.is_empty(), "Cold continuation retains complete synchronous fallback")
	drain()
	var final := Attempt.new("", 30)
	Art.begin_wechat_fabric_warm(final)
	drain()
	board.begin(final)
	board.set_active(true)
	check(not board.has_method("_wechat_warm_next_step"), "Final board also has no idle successor work")
	board.queue_free()
	await process_frame
	Art.release_wechat_fabric_cache()
	for failure in failures:
		print("FAIL: ", failure)
	print("TRANSITION_WARM_TOTAL atlases=%d failures=%d" % [total, failures.size()])
	quit(int(not failures.is_empty()))
