extends SceneTree
## Thin isolated host around the unchanged production scene.
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var board: Control
var level: Dictionary
var output := ""
var failures: Array = []
var cases: Array = []
var logical: Vector2i
var menu: PopupMenu

class Keys extends Node:
	var restart: Callable
	func _input(event: InputEvent) -> void:
		if event is InputEventKey and event.pressed and not event.echo:
			if event.keycode == KEY_ESCAPE:
				get_tree().quit()
			elif event.keycode == KEY_R:
				restart.call()

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var isolation: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://isolation.json"))
	if OS.get_user_data_dir() != isolation.directory or FileAccess.get_file_as_string("user://.open-trial-owner") != isolation.owner:
		printerr("Refusing to start without isolated user data: ", OS.get_user_data_dir())
		quit(1)
		return
	var args := OS.get_cmdline_user_args()
	logical = Vector2i(320,568) if args[0] == "320" else Vector2i(390,844)
	root.size = logical
	root.content_scale_size = logical
	root.title = "开放试题 · R 重开 · Esc 退出"
	level = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://trial.json")))
	board = Scene.instantiate()
	root.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.back_requested.connect(func(_receipt): quit())
	board.continue_requested.connect(func(_receipt): quit())
	var keys := Keys.new()
	keys.restart = _restart
	root.add_child(keys)
	menu = PopupMenu.new()
	menu.add_item("重新开始（R）", 0)
	menu.add_item("退出试玩（Esc）", 1)
	menu.id_pressed.connect(func(id): _restart() if id == 0 else quit())
	root.add_child(menu)
	board.menu_requested.connect(func(): menu.popup_centered())
	root.size_changed.connect(_fit)
	_restart()
	if "--verify" in args:
		output = args[args.find("--verify")+1]
		board.set_sound_enabled(false)
		await _verify()

func _fit() -> void:
	board.size = Vector2(root.size)
	board.fit(Rect2(Vector2.ZERO,Vector2(root.size)))

func _restart() -> void:
	board.begin(Attempt.open_fixture(level))
	board.set("_continue_result", false)
	_fit()
	if not output.is_empty():
		board.set_process(false)
		board.set_reduced_motion(true)

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)
		printerr("FAIL: ", label)

func _button(key: String) -> void:
	var button: Button = board.target(key)
	check(button.visible and not button.disabled, "Usable control " + key)
	var at := button.get_global_rect().get_center()
	var move := InputEventMouseMotion.new()
	move.position = at
	root.push_input(move, true)
	for down in [true,false]:
		var click := InputEventMouseButton.new()
		click.position = at
		click.button_index = MOUSE_BUTTON_LEFT
		click.pressed = down
		root.push_input(click,true)

func _stroke(path: Array) -> void:
	var expected: Dictionary = board.attempt.preview_stroke(path)
	check(expected.ok, "Legal authored stroke")
	var last: Vector2
	for i in path.size():
		var at: Vector2 = board.canvas_point(board.cell_center(board.cell_of(path[i])))
		if i == 0:
			var press := InputEventScreenTouch.new()
			press.position = at
			press.pressed = true
			root.push_input(press,true)
		else:
			var drag := InputEventScreenDrag.new()
			drag.position = at
			drag.relative = at-last
			root.push_input(drag,true)
		last = at
	var release := InputEventScreenTouch.new()
	release.position = last
	release.pressed = false
	root.push_input(release,true)
	check(board.attempt.tracks == expected.tracks, "Native drag commits expected track")

func _shot(label: String) -> void:
	if board.phase == "failure":
		board._process(1.5)
	board._refresh()
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(root.get_texture().get_image().save_png(output.path_join(label+".png")) == OK, "Screenshot " + label)
	for stop_key: String in level.get("stops", {}):
		var at: Vector2 = board.canvas_point(board.cell_center(Vector2i(int(stop_key.get_slice(",",0)), int(stop_key.get_slice(",",1)))))
		var size: float = board.canvas_point(board.layout.grid.position+Vector2(board.layout.cell,0)).x-board.canvas_point(board.layout.grid.position).x
		var crop := Rect2i(Vector2i(at-Vector2.ONE*size*1.5), Vector2i.ONE*int(size*3))
		root.get_texture().get_image().get_region(crop).save_png(output.path_join(label+"-stop.png"))

func _verify() -> void:
	var audit: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://audit.json")))
	_restart()
	await process_frame
	var isolation: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://isolation.json"))
	check(OS.get_user_data_dir() == isolation.directory and FileAccess.get_file_as_string("user://.open-trial-owner") == isolation.owner, "User data is isolated")
	check(board.attempt.get("_path").is_empty(), "No player save path")
	check(board.hint_layer == 0 and board.hint_cells.is_empty(), "No default visible hints or answer tracks")
	var viewport := Rect2(Vector2.ZERO,Vector2(logical))
	for y in int(level.h):
		for x in int(level.w):
			var start: Vector2 = board.canvas_point(board.layout.grid.position+Vector2(x,y)*float(board.layout.cell))
			var end: Vector2 = board.canvas_point(board.layout.grid.position+Vector2(x+1,y+1)*float(board.layout.cell))
			check(viewport.encloses(Rect2(start,end-start)), "Grid inside viewport")
			check((end-start).x >= 43.99, "Cell target at least 44px")
	await _shot("opening")
	if not board.attempt.level.hintTracks.is_empty():
		for layer in [1,2,3]:
			_button("Hint")
			check(board.hint_layer == layer, "Requested hint depth " + str(layer))
			check(not board.get("_hint_text").is_empty(), "Hint has readable text")
			if layer == 3:
				check(not board.hint_cells.is_empty() and board.attempt.assisted, "Concrete hint marks local edit as assisted")
			await _shot("hint-"+str(layer))
		_button("Hint")
		check(board.hint_layer == 0, "Hints close without changing tracks")
		_restart()
	_stroke(audit.solution[0])
	check(not board.attempt.history.is_empty(), "Stroke enters undo history")
	_button("Undo")
	check(board.attempt.tracks == level.initial, "Undo restores initial tracks")
	for sample_index in audit.counterexamples.size():
		var sample: Dictionary = audit.counterexamples[sample_index]
		var sample_id := str(sample.get("id", "case-%02d" % (sample_index+1)))
		var expected_tick := int(sample.get("tick", sample.get("expectTick", -1)))
		_restart()
		for path in sample.paths:
			_stroke(path)
		var before: Dictionary = board.attempt.tracks.duplicate(true)
		_button("Trial")
		check(board.phase == "run", "Native Trial button starts playback")
		board.advance_trial(120)
		check(board.phase == "failure", "Counterexample fails")
		var run: Dictionary = board.attempt.last_trial
		check(run.error.code == sample.expect, "Expected native counterexample code")
		check(int(run.error.tick) == expected_tick, "Expected native counterexample tick")
		check(board.trial_tick == expected_tick-1, "Playback keeps last legal frame")
		cases.append({"case":sample_id,"result":run.error.code,"tick":run.error.tick})
		await _shot("failure-"+sample_id)
		_button("Trial")
		check(board.phase == "edit" and board.attempt.tracks == before, "Return to edit preserves tracks")
		_button("Undo")
		check(board.phase == "edit" and board.attempt.tracks != before, "Failure remains undoable")
		if sample.has("recoveryPaths"):
			while not board.attempt.history.is_empty():
				_button("Undo")
			check(board.attempt.tracks == level.initial, "Recovery undo returns to initial")
			for path in sample.recoveryPaths:
				_stroke(path)
			_button("Trial")
			board.advance_trial(120)
			check(board.phase == "result" and board.attempt.completed, "Counterexample recovery succeeds")
			cases[-1]["recovery"] = board.attempt.last_trial.status
			await _shot("recovery-"+sample_id)
	_restart()
	for path in audit.solution:
		_stroke(path)
	await _shot("connected")
	_button("Trial")
	if not level.get("stops", {}).is_empty():
		var waited := false
		while board.phase == "run" and not waited:
			for stop_key: String in level.stops:
				if board.stop_waiting(stop_key):
					waited = true
					await _shot("waiting")
					break
			if not waited:
				board._advance_one()
		check(waited, "Witness reaches visible occupied stop")
	board.advance_trial(120)
	check(board.phase == "result" and board.attempt.completed, "Native witness completes")
	check(board.motion.return_enabled, "Completion provides exit")
	var arrivals: Array = []
	for frame: Dictionary in board.attempt.last_trial.frames:
		for id in frame.arrivals:
			if not arrivals.any(func(entry): return entry.id == id):
				arrivals.append({"id":id,"tick":frame.tick})
	await _shot("completed")
	var retry_key := InputEventKey.new()
	retry_key.keycode = KEY_R
	retry_key.pressed = true
	root.push_input(retry_key,true)
	check(board.phase == "edit" and board.attempt.tracks == level.initial, "Fresh retry after completion")
	_button("Back")
	check(board.get("_returned"), "Native Back closes isolated attempt")
	var source_hashes := {}
	for source in ["convoy_board.gd","convoy_attempt.gd","convoy_model.gd","convoy_replay.gd","convoy_layout.gd","convoy_paint.gd"]:
		source_hashes[source] = FileAccess.get_sha256("res://scenes/starport-convoy/"+source)
	var report := {"cellPixels":board.canvas_point(board.layout.grid.position+Vector2(board.layout.cell,0)).x-board.canvas_point(board.layout.grid.position).x,"host":Engine.get_version_info().string,"size":[logical.x,logical.y],"level":level.id,"fixtureSha256":isolation.fixtureSha256,"nativeSourceSha256":source_hashes,"failures":failures,"witnessArrivals":arrivals,"counterexamples":cases,"savePath":board.attempt.get("_path"),"isolatedUserData":OS.get_user_data_dir()}
	var file := FileAccess.open(output.path_join("report.json"),FileAccess.WRITE)
	file.store_string(JSON.stringify(report,"  "))
	file.close()
	print("Native open trial ", level.id, " at ", logical, ": ", failures.size(), " failures")
	quit(0 if failures.is_empty() else 1)
