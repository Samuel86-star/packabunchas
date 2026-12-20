extends SceneTree

const Fixtures := preload("res://tests/ch1_fixtures.gd")
const PATHS := {"bridge":"bridge-workshop/bridge", "signal":"star-letter-weaving/signal", "chart":"star-chart-puzzle/chart", "convoy":"starport-convoy/convoy"}
var failures: Array[String] = []
var capture := ""
var directory := "/tmp/four-station-completion-%d" % OS.get_process_id()

func _initialize() -> void:
	call_deferred("_run")

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)

func _run() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture-dir="):
			capture = arg.trim_prefix("--capture-dir=")
	DirAccess.make_dir_recursive_absolute(directory)
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	for pixels in [Vector2i(320,568),Vector2i(390,844)]:
		for station in PATHS:
			var view := SubViewport.new()
			view.size = pixels
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var board = load("res://scenes/%s_board.tscn" % PATHS[station]).instantiate()
			view.add_child(board)
			board.set_anchors_preset(Control.PRESET_TOP_LEFT)
			board.size = pixels
			board.set_reduced_motion(true)
			board.set_sound_enabled(false)
			var continued: Array = []
			var returned: Array = []
			board.continue_requested.connect(func(receipt: Dictionary): continued.append(receipt))
			board.back_requested.connect(func(receipt: Dictionary): returned.append(receipt))
			var last: int = 60 if station == "convoy" else 30
			var samples := [1,29,30,31,35,36,37,41,42,43,48,49,54,55,59,60] if station == "convoy" else [1,29,30]
			for number in samples:
				var tag := "%s-%d-%d" % [station,number,pixels.x]
				_open(board,station,number,tag)
				board.fit(Rect2(0,0,pixels.x,pixels.y-34))
				board.set_active(true)
				_complete(board,station,number)
				await process_frame
				var primary: Button = board._targets.Collect if station == "signal" else board.target("Return")
				var expected := "返回航线" if number == last else "继续第%d关" % (number+1)
				check(board.return_label() == expected and primary.accessibility_name == expected,tag+" visible/accessibility label")
				var single_exit: bool = station == "chart" and number == last
				check(primary.visible == (not single_exit) and not primary.disabled,tag+" primary only for a distinct action")
				var back: Button = board._back if station == "signal" else board.target("Back")
				check(back.visible and not back.disabled,tag+" explicit route exit remains accessible")
				if not capture.is_empty():
					if station == "chart":
						for frame in 3:
							await process_frame
						board.result_elapsed = 0.08
						board._redraw()
						await process_frame
						check(board.result_reveal(true) == 1.0 and (number == last or board.next_picture_preview() != null),
							tag+" capture includes the settled primary action")
					RenderingServer.force_draw(false)
					RenderingServer.force_sync()
					check(view.get_texture().get_image().save_png(capture.path_join(tag+".png")) == OK,tag+" screenshot")
				var before := continued.size()
				if not single_exit:
					_tap(view,primary)
					check(continued.size() == before+1 and returned.is_empty(),tag+" actual primary emits continue only")
					primary.pressed.emit()
					check(continued.size() == before+1,tag+" duplicate submission blocked")
					board.receipt_save_failed()
					_tap(view,primary)
					check(continued.size() == before+2 and returned.is_empty(),tag+" rejected continue retries same intent")
					board.receipt_save_failed()
				var before_back := continued.size()
				var painting: Texture2D = board.art.picture if station == "chart" else null
				_tap(view,back)
				check(returned.size() == 1,tag+" explicit back emits route return")
				board.receipt_save_failed()
				check(board.return_label() == "返回航线",tag+" failed explicit return keeps return label")
				if station == "chart":
					check(painting != null and board.art.picture == painting,tag+" failed return keeps the painting for retry")
					check(not primary.visible and back.visible,tag+" rejected Back cannot create a second identical exit")
					RenderingServer.force_draw(false)
				_tap(view,back if station == "chart" else primary)
				check(returned.size() == 2 and continued.size() == before_back,tag+" retry preserves return intent")
				returned.clear()
			view.queue_free()
			await process_frame
	print("PASS: four stations primary/back touch routing, next-level/last-level labels and failed-intent retries at 320/390" if failures.is_empty() else "FAIL: four station completion")
	quit(0 if failures.is_empty() else 1)

func _open(board, station: String, number: int, tag: String) -> void:
	var path := directory.path_join(tag)
	var attempt_script = load("res://scenes/%s_attempt.gd" % PATHS[station])
	if station == "chart":
		var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data
		board.begin(attempt_script.new(path,catalog.puzzles["J%02d" % number],"jigsaw:%02d" % number),catalog.finishMarks)
	else:
		board.begin(attempt_script.open(path,number))

func _complete(board, station: String, number: int) -> void:
	var a = board.attempt
	match station:
		"bridge":
			for action in Fixtures.audit(station,number).witness:
				match action.type:
					"place": check(a.place(action.id,Vector3i(action.x,action.y,action.z)),"Bridge solution")
					"rotate": check(a.rotate(action.id,action.axis),"Bridge turn")
					"return": check(a.return_piece(action.id),"Bridge return piece")
			board.trial()
		"signal":
			for action in Fixtures.audit(station,number).witness:
				if action.type != "read":
					check(a.act(a._native_action(action)),"Signal solution")
			board._read(true)
		"chart":
			while not a.completed:
				var id: String = a.page_pieces()[0]
				a.select(id)
				while a.turns[id] != 0:
					a.rotate()
				var piece: Dictionary = a.piece(id)
				a.release_piece(id,piece.row,piece.col)
			board.motion.settle()
			board._refresh()
		"convoy":
			for operation in Fixtures.audit(station,number).routes:
				check(a.apply_stroke(operation.cells,operation.get("erase",false)).ok,"Convoy solution")
			board.trial()
			board.advance_trial(100)

func _tap(view: Viewport, button: Button) -> void:
	for pressed in [true,false]:
		var event := InputEventScreenTouch.new()
		event.position = button.get_global_rect().get_center()
		event.index = 0
		event.pressed = pressed
		view.push_input(event,true)
