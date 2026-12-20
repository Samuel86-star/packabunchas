extends SceneTree
## Actual production scenes at logical phone sizes, rendered at 2x.
## Output and all attempt files are isolated under the supplied /tmp directory.
## No arguments: exercise 320/390 experience states (headless skips PNG explicitly).
## GPU: Godot --path godot --script res://tests/capture_chart.gd -- /tmp/chart-320 320 --experience
## Omit --experience to retain the full route, representative boards and 30 results.
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Board := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Route := preload("res://scenes/route/station_route.tscn")
const Guide := preload("res://scenes/guides/station_guide.tscn")
const SIZES := {"320": Vector2i(320,568), "390": Vector2i(390,844), "430": Vector2i(430,932)}
const REPRESENTATIVES := [1,8,11,24,29,30]
const DIFFICULTY_REPRESENTATIVES := [3,6,15,17,29]
var output := ""
var logical := Vector2i()
var view: SubViewport
var board: Control
var catalog: Dictionary
var failures: Array[String] = []
var measurements := {}

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)
		printerr("FAIL: ",label)

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var automatic := args.is_empty()
	if not automatic and (args.size() < 2 or args.size() > 3 or not args[0].begins_with("/tmp/") or not SIZES.has(args[1])
		or (args.size() == 3 and args[2] not in ["--reference-only", "--experience", "--tray", "--difficulty"])):
		printerr("capture_chart.gd -- /tmp/output <320|390|430> [--reference-only|--experience|--tray|--difficulty]")
		quit(1)
		return
	catalog = (load("res://assets/chart-play/catalog.tres") as JSON).data
	check(catalog.puzzles.size() == 30,"Production catalog contains all 30 charts")
	for number in range(1,31):
		check(ResourceLoader.exists("res://assets/chart-play/j%02d.png" % number),"Imported chart texture J%02d" % number)
	if DisplayServer.get_name() == "headless":
		print("HEADLESS: running actual chart states and geometry assertions; PNG capture skipped (no graphical renderer).")
	var sizes: Array = ["320", "390"] if automatic else [args[1]]
	var base := "/tmp/chart-experience-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()] if automatic else str(args[0])
	for size_key: String in sizes:
		output = base.path_join(size_key) if automatic else base
		logical = SIZES[size_key]
		measurements = {}
		DirAccess.make_dir_recursive_absolute(output)
		await _capture_size(automatic or "--reference-only" in args or "--experience" in args or "--tray" in args or "--difficulty" in args)
		await _finish()
	print("Chart capture output: ", base)
	quit(0 if failures.is_empty() else 1)


func _capture_size(experience_only: bool) -> void:
	view = SubViewport.new()
	view.size = logical * 2
	view.size_2d_override = logical
	view.size_2d_override_stretch = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = null
	if not experience_only:
		await _route()
	board = Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = logical
	if "--difficulty" in OS.get_cmdline_user_args():
		await _difficulty_states()
		return
	if "--tray" in OS.get_cmdline_user_args():
		await _tray_states()
		return
	await _j07_reference()
	await _j21_recommendation()
	await _entry_frames()
	if experience_only:
		return
	for number in REPRESENTATIVES:
		_open(number)
		await _shot("j%02d-opening" % number)
		board._hide_teaching()
		await _capture_gesture("j%02d" % number)
		await _capture_gesture("j%02d-replay" % number)
		_tap(Vector2(2, 2))
		check(not board._gesture_paint.visible, "Touch stops the gesture before paging")
		board._turn_page(board.attempt.page_count())
		board._select(board.attempt.page_pieces().back())
		await _shot("j%02d-tray-last" % number)
		board.toggle_reference()
		await _shot("j%02d-reference" % number)
		board.toggle_reference()
	_open(4)
	var guide := Guide.instantiate()
	view.add_child(guide)
	guide.set_anchors_preset(Control.PRESET_TOP_LEFT)
	guide.size = logical
	check(guide.open_guide(&"chart"),"Chart guide opens")
	guide.fit(_safe(),_route_unit(),214 if logical.x == 320 else 238)
	check(guide._illustrations[0].get_size() == Vector2(1024,1536),"Guide reads new J04 RGB portrait")
	await _shot("guide-j04")
	guide.queue_free()
	await process_frame
	# Run each real board through successful release, then sample its actual
	# AnimationPlayer and verify the existing result/return contract.
	for number in range(1,31):
		_open(number)
		_solve()
		check(board.attempt.completed and board.attempt.persisted_clear,"J%02d persisted solve" % number)
		check(board.motion.tier == "A","J%02d generic first-clear ceremony" % number)
		board.set_reduced_motion(false)
		board.motion.begin("A")
		board.motion.sample_finish(1.27)
		await _shot("j%02d-celebration" % number)
		board.motion.sample_finish(board.motion.duration)
		check(board.target("Back").visible and board.target("Return").visible == (number < 30)
				and board.motion.can_return(),"J%02d completion exit" % number)
		await _shot("j%02d-complete" % number)
		board.set_reduced_motion(true)
		check(board.motion.settled and not board.motion.playing,"J%02d reduced motion settles" % number)

func _finish() -> void:
	var report := FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify({"host":"Godot 4.7.2 native client, not a physical mobile device","pngCaptured":DisplayServer.get_name() != "headless","logical":[logical.x,logical.y],"renderScale":2,"safeBottom":34,"states":measurements,"failures":failures},"  "))
	view.queue_free()
	await process_frame
	print("Chart native capture ",logical,": ",measurements.size()," states, ",failures.size()," failures")
	board = null


func _difficulty_states() -> void:
	for number in DIFFICULTY_REPRESENTATIVES:
		_open(number)
		await _shot("j%02d-opening" % number)
		var rotated: Array = board.attempt.puzzle.pieces.filter(func(piece):
			return piece.id not in board.attempt.placed and int(piece.initialTurn) != 0)
		check(not rotated.is_empty(), "J%02d has authored light rotation" % number)
		if rotated.is_empty():
			continue
		var id: String = rotated[0].id
		var index: int = board.attempt.candidates().find(id)
		board._turn_page(floori(index / 3.0) + 1)
		board._select(id)
		await _shot("j%02d-selected" % number)
		for turn in posmod(-int(board.attempt.turns[id]), 4):
			board._rotate()
		await _shot("j%02d-upright" % number)
		_drop(id, board.piece_cell(id))
		check(id in board.attempt.placed, "J%02d real drag accepts corrected orientation" % number)
		await _shot("j%02d-placed" % number)

func _j07_reference() -> void:
	_open(7)
	await _shot("j07-idle")
	board._hide_teaching()
	var lighthouse := "J07-r0c1"
	board._select(lighthouse)
	board._rotate()
	_drop(lighthouse, board.piece_cell(lighthouse))
	var shell := "J07-r2c0"
	board._select(shell)
	check(board.attempt.placed.size() == 2 and board.attempt.selected == shell
		and board.attempt.turns[shell] == 3, "J07 approved 2/9 shell selection at 270 degrees")
	check(board.tray_note_alpha == 1 and board.tray_guidance_visible(), "Selected shell has no static guidance beneath its rotation knob")
	await _shot("j07-shell-selected")
	var state: Dictionary = board.attempt._board()
	board.toggle_reference()
	await _shot("j07-shell-reference")
	board.toggle_reference()
	check(board.attempt._board() == state and not board.attempt.assisted, "J07 reference is free and preserves context")
	# Reproduce the two look-alike shores before any concrete answer is requested.
	board._turn_page(2)
	var shore := "J07-r1c0"
	board._select(shore)
	_drop(shore, board.piece_cell("J07-r1c2"))
	check(board.note == "换个位置试试" and board.attempt.placed.size() == 2, "Wrong shore gives slot feedback and preserves progress")
	await _shot("j07-shore-comparison")
	_drop(shore, board.piece_cell(shore))
	check(board.attempt.placed.size() == 3 and not board.attempt.assisted, "Player may place the shore after the failed placement without marking assistance")
	check(board.attempt.undo(), "Domain snapshot restoration remains available to the isolated capture fixture")
	board._refresh()
	board._turn_page(1)
	board._select(shell)
	await _capture_gesture("j07-shell")
	check(board.hint_selected == shell and board._hint_step.get("turns") == 1,
		"J07 gestures point to the selected shell and the real rotation control")
	_tap(board.target("Rotate").get_global_rect().get_center())
	check(not board._gesture_paint.visible and board.attempt.turns[shell] == 0,
		"Player rotation stops playback and turns the shell upright")
	await _capture_gesture("j07-shell-upright")
	check(board.hint_selected == shell and board._hint_step.get("turns") == 0,
		"Replay skips the completed turn")

func _j21_recommendation() -> void:
	_open(21)
	board._turn_page(6)
	check(board.attempt.page == 6 and board.attempt.selected.is_empty(), "J21 starts recommendation review from its sixth tray page")
	await _shot("j21-sixth-page")
	await _capture_gesture("j21-cross-page")
	check(board.attempt.page == 6 and board._display_page() != 6 and not board.hint_selected.is_empty()
		and board.attempt.selected.is_empty(), "J21 moves only the displayed tray to the recommended piece")


func _capture_gesture(label: String) -> void:
	var before: Dictionary = board.attempt._board()
	_tap(board.target("Hint").get_global_rect().get_center())
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	await _shot(label + "-gesture")
	check(board._gesture_paint.visible and not board._hint_step.is_empty()
		and board.attempt.gesture.total_used == 1 and board.attempt._board() == before,
		label + " shows a verified gesture without playing for the player or charging twice")


func _tap(point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _entry_frames() -> void:
	board.set_reduced_motion(false)
	var path := output.path_join("entry-%d-%d.cfg" % [OS.get_process_id(), Time.get_ticks_usec()])
	board.begin(Attempt.new(path, catalog.puzzles.J07, "jigsaw:07"), catalog.finishMarks)
	board.fit(_safe())
	board.set_active(true)
	# _shot refreshes the board and may turn processing back on. Only the
	# manual samples below should advance entry while waiting for the GPU.
	var previous_mode: int = board.process_mode
	board.process_mode = Node.PROCESS_MODE_DISABLED
	var previous := 0.0
	for moment in [0.0, 0.25, 0.75, 0.81, 0.87, 0.96, 1.05]:
		board._advance_entry(moment - previous)
		previous = moment
		check(is_equal_approx(board.entry_time, moment), "Natural entry samples the actual presentation clock")
		if moment == 0.81:
			check(board.entry_seam_alpha > 0.95, "Mid-flash lights the interior cuts")
		if moment == 0.96:
			check(board.entry_anchor_alpha > 0.95 and board.entry_reference_glow > 0.95 and board.entry_picture_alpha < 0.6,
				"Both reference cues and the preset anchor catch the light while the rest fades")
		await _shot("j07-entry-%04d" % roundi(moment * 1000))
	check(board.entry_time >= 1.05 and board.entry_picture_alpha == 0,
		"Natural entry ends with unobscured puzzle geometry at 1.05 seconds")
	board.process_mode = previous_mode


func _drop(id: String, cell: Vector2i) -> void:
	var source: Vector2 = board.slot_point(id)
	var target: Vector2 = board.cell_center(cell) + Vector2(0, board.drag_lift())
	board._pointer_down(source, 0)
	board._pointer_move(source - Vector2(0, 18))
	board._pointer_move(target)
	board._pointer_up(target, 0)


func _safe() -> Rect2:
	return Rect2(0,0,logical.x,logical.y-34)

func _route_unit() -> float:
	# Same fit contract as Boot._route_unit, including the native pixel scale.
	return maxf(1.0/view.get_stretch_transform().get_scale().x,logical.x/390.0)

func _open(number: int) -> void:
	var id := "J%02d" % number
	var file := output.path_join("save-%d-%s-%d.cfg" % [OS.get_process_id(),id,Time.get_ticks_usec()])
	board.begin(Attempt.new(file,catalog.puzzles[id],"jigsaw:%02d" % number),catalog.finishMarks)
	board.fit(_safe())
	board.set_active(true)
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	check(board.layout.piece_unit == (41 if logical.x == 320 else 62),id+" tray piece scale")
	check(board.viewport_point(board.layout.bar.end).y <= _safe().end.y+0.01,id+" safe footer")
	check(board.layout.goal.end.y+6 <= board.layout.board_outer.position.y,id+" hint clears board")
	check(is_equal_approx(board.layout.board.size.x/board.layout.board.size.y,float(board.attempt.puzzle.cols)/board.attempt.puzzle.rows),id+" square cells")

func _solve() -> void:
	board._hide_teaching()
	board._hide_note()
	board._turn_page(1)
	for step in 30:
		if board.attempt.completed:
			return
		var id: String = board.attempt.page_pieces()[0]
		board._select(id)
		for turn in posmod(-int(board.attempt.turns[id]),4):
			board._rotate()
		_drop(id, board.piece_cell(id))
		check(id in board.attempt.placed,"Real board release "+id)
		if id not in board.attempt.placed:
			return

func _route() -> void:
	var route := Route.instantiate()
	view.add_child(route)
	route.set_anchors_preset(Control.PRESET_TOP_LEFT)
	route.size = logical
	route.load_station(&"chart",load("res://assets/stations/chart.tres"))
	route.fit(_safe(),_route_unit())
	route.set_chart_progress(PackedInt32Array(range(1,31)),PackedInt32Array(),0)
	route.open(true)
	route.set_active(true)
	check(route.level_count() == 30,"30 route nodes")
	await _shot("route-first")
	for focus in [25,27,30]:
		route._scroll_to(route._world_y(focus)-route._focus_y())
		await _shot("route-j%02d" % focus)
	route.queue_free()
	await process_frame

func _shot(label: String) -> void:
	if board != null:
		board._refresh()
	await process_frame
	# Flush CanvasItem draw callbacks before reading the newly requested state.
	await process_frame
	var graphical := DisplayServer.get_name() != "headless"
	if graphical:
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var picture := view.get_texture().get_image()
		check(picture != null and picture.get_size() == logical*2 and picture.save_png(output.path_join(label+".png")) == OK,"Capture "+label)
	measurements[label] = {"image":label+".png" if graphical else "", "pngCaptured":graphical}
	if board != null:
		var tray: Rect2 = board.layout.tray
		var start: Vector2 = board.viewport_point(tray.position) * 2
		var end: Vector2 = board.viewport_point(tray.end) * 2
		var paper: Rect2 = Rect2(tray.position+Vector2(12,8),tray.size-Vector2(24,16))
		measurements[label]["trayPixelLTRB"] = [start.x,start.y,end.x,end.y]
		measurements[label]["paperLogicalCenterY"] = paper.get_center().y
		measurements[label]["actionCopy"] = board.tray_action_copy()
		measurements[label].merge({"level":board.attempt.puzzle.id,"cell":board.layout.cell,"board":str(board.layout.board),"title":board.attempt.puzzle.title,"completed":board.attempt.completed,"tier":board.motion.tier,"placed":board.attempt.placed.size(),"total":board.attempt.puzzle.pieces.size(),"page":board.attempt.page,"selected":board.attempt.selected,"turns":board.attempt.turns.duplicate(),"reference":board.overlays > 0,"hint":board.attempt.hint.duplicate(true),"assisted":board.attempt.assisted,"hintReveals":board.attempt.hint_reveal_count,"entryTime":board.entry_time,"entryPictureAlpha":board.entry_picture_alpha,"trayNoteAlpha":board.tray_note_alpha,"hintRegion":str(board.attempt.hint_region()),"recommendation":board.attempt.hint_recommended()})

func _tray_states() -> void:
	_open(21)
	await _shot("j21-multipage-first")
	board._turn_page(2)
	await _shot("j21-multipage-second")
	_open(29)
	await _shot("j29-seven-pages")
	var before: int = board.attempt.page
	var start: Vector2 = board.layout.tray.get_center()
	board._pointer_down(start,0)
	board._pointer_move(start-Vector2(65,0))
	board._pointer_up(start-Vector2(65,0),0)
	check(board.attempt.page==before+1,"actual horizontal swipe advances one page")
	await _shot("j29-swiped")
	for i in 3:
		board._select(board.attempt.page_pieces()[i])
		await _shot("j29-selected-%d" % i)
	board._turn_page(7)
	board._select(board.attempt.page_pieces().back())
	await _shot("j29-last-selected")
	_open(7)
	for i in 3:
		board._select(board.attempt.page_pieces()[i])
		await _shot("j07-selected-%d" % i)
	_open(1)
	await _shot("j01-teaching")
	board._hide_teaching()
	for step in 30:
		if board.attempt.completed:
			break
		var id: String = board.attempt.page_pieces()[0]
		var remaining: int = board.attempt.candidates().size()
		if remaining<=3:
			await _shot("single-page-%d" % remaining)
		board._select(id)
		if remaining<=3:
			await _shot("single-page-%d-selected" % remaining)
		for turn in posmod(-int(board.attempt.turns[id]),4):
			board._rotate()
		_drop(id,board.piece_cell(id))
		check(id in board.attempt.placed,"real release retains body grab offset")
	await _shot("empty-completed")
	check(board.tray_action_copy().is_empty(),"empty candidates hide action line")
