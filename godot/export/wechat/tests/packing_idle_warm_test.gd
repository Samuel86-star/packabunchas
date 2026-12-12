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
		var expected := Art._partner_queue.duplicate()
		Art.begin_wechat_takeoff_warm(id + 1)
		check(Art._partner_queue.size() == expected.size() and expected.all(func(key): return key in Art._partner_queue),
			"P%02d bake predicts exactly the missing next-board poses" % id)
		for index in range(1, Art._partner_queue.size()):
			check(Art._atlas_bytes(Art._partner_queue[index - 1]) <= Art._atlas_bytes(Art._partner_queue[index]),
				"Ignition prepares small atlases first")
		if id == 5:
			# Enter the frame loop first. The initial deferred call and first
			# process_frame both report frame zero.
			await process_frame
			board.takeoff_time = 0.8
			check(Art._partner_cursor == 0, "Static board cannot decode a successor")
			board._taking_off = true
			board.takeoff_time = 0.6
			board.hide()
			board.takeoff_time = 0.8
			board.show()
			board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			board.takeoff_time = 0.8
			board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			check(Art._partner_cursor == 0, "No read before sealing, hidden or paused")
			board.takeoff_time = 0.8
			board.takeoff_time = 0.81
			check(Art._partner_cursor == 1 and Art._fabrics.has_all(current_names), "One pose per warm step, retaining old art")
			await process_frame
			board.takeoff_time = 0.85
			check(Art._partner_cursor == 1, "Intervening frame stays free of reads")
			while Engine.get_process_frames() < board._takeoff_warm_frame:
				await process_frame
			board._takeoff_max_read_ms = 45
			board.takeoff_time = 0.9
			check(Art._partner_cursor == 2, "Second read after the clean frame")
			for frame in 3:
				await process_frame
				board.takeoff_time = 0.95
				check(Art._partner_cursor == 2, "A slow read leaves three animation frames free")
			await process_frame
			board.takeoff_time = 1.2
			check(Art._partner_cursor == 2, "No reads during lift")
			board._grand_takeoff = true
			board.takeoff_time = 1.92
			check(Art._partner_cursor == 2, "Grand takeoff keeps the sky pan free of reads")
			board._grand_takeoff = false
			board.takeoff_time = 1.88
			check(Art._partner_cursor == 2, "Let the departure sweep reach its peak first")
			board.takeoff_time = 1.92
			check(Art._partner_cursor == 3, "A remaining pose fits behind the fading light")
			for frame in 4:
				await process_frame
			board.takeoff_time = 1.98
			check(Art._partner_cursor == 3, "A slow decode cannot start at the handoff boundary")
			board.cancel_takeoff()
			Art.begin_wechat_fabric_warm(next, true)
			check(Art._partner_queue.size() == expected.size() - 3, "Partial handoff only loads remaining poses")
		drain()
		check(Art._fabrics.has_all(current_names), "Transition loading retains every current orientation")
		var before := Art._fabrics.duplicate()
		var carry := Art.commit_wechat_fabric(id + 1, id + 2 if id < 29 else 0)
		var extra := 0
		for name: String in Art._fabrics:
			check(before.get(name) == Art._fabrics[name], "Commit adds no textures")
			var levels: Array = Art._partner_manifest[name].levels
			if float(id + 1) not in levels:
				check(float(id + 2) in levels and name in current_names, "Only immediately reusable poses may survive")
				var atlas: Texture2D = Art._fabrics[name][0].atlas
				extra += atlas.get_width() * atlas.get_height() * 4
		check(extra == carry and extra <= Art.RETURN_CACHE_BYTES, "Bounded carry matches actual decoded bytes")
		if id == 9:
			check(carry > 0 and Art.begin_wechat_takeoff_warm(11) < 14, "P10 reuses P09 poses for P11")
		if id == 29:
			check(carry == 0, "P30 retains no speculative poses")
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
	board._taking_off = true
	board.takeoff_time = 0.8
	check(board._takeoff_warmed == 0, "No successor for the final board")
	board.cancel_takeoff()
	check(not board.has_method("_wechat_warm_next_step"), "Final board also has no idle successor work")
	board.queue_free()
	await process_frame
	Art.release_wechat_fabric_cache()
	for failure in failures:
		print("FAIL: ", failure)
	print("TRANSITION_WARM_TOTAL atlases=%d failures=%d" % [total, failures.size()])
	quit(int(not failures.is_empty()))
