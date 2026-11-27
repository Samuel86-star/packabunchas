extends SceneTree
## Native renderer capture with phone logical coordinates and actual 2× pixels.

const Scene := preload("res://scenes/bridge-workshop/bridge_board.tscn")
const Boot := preload("res://app/boot.tscn")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const MediaTime := [0.40, 1.15, 1.65, 2.05]

var _view: SubViewport
var _board: Control
var _logical: Vector2i
var _destination: String
var _bottom: float
var _cues: Array[Dictionary] = []


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() < 2:
		printerr("Expected output directory and phone width")
		quit(1)
		return
	_destination = args[0]
	_logical = Vector2i(320,568) if args[1] == "320" else Vector2i(390,844)
	_bottom = 34.0 if _logical.x == 320 else 0.0
	DirAccess.make_dir_recursive_absolute(_destination)
	_view = SubViewport.new()
	_view.size = _logical * 2
	_view.size_2d_override = _logical
	_view.size_2d_override_stretch = true
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(_view)
	var preview := TextureRect.new()
	preview.texture = _view.get_texture()
	preview.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	preview.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	preview.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(preview)
	preview.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_board = Scene.instantiate()
	_view.add_child(_board)
	_board.motion.set_process(false)
	_board.motion.cue_played.connect(func(id: String):
		_cues.append({"id":id, "time":_board.motion.time}))
	if "--diagnosis-only" in args:
		await _diagnosis()
		quit()
		return
	if "--motion-only" in args:
		for level in [1,4]:
			await _record(level)
		quit()
		return
	if "--peak-only" in args:
		_open(4)
		for step: Dictionary in _board.attempt.level.witness:
			if step.type == "place":
				_board.attempt.place(step.id,Vector3i(step.x,step.y,step.z))
		_board.trial()
		for at in [1.90,2.05,2.20]:
			_board.motion.sample(at)
			await _shot("b04-peak-%0.2f" % at)
		quit()
		return
	await _alignment_mask()
	if "--alignment-only" in args:
		quit()
		return
	_open(1)
	await _shot("b01-first-teaching")
	_open(4)
	await _shot("b04-opening")
	_board.drop_layer = 1
	await _shot("b04-drop-upper")
	_board.drop_layer = 0
	if "--smoke" in args:
		quit()
		return
	_board._select("B")
	await create_timer(0.16).timeout
	await _shot("b04-rotate")
	_board.rotate_selected(Vector3i(0,0,1))
	await create_timer(0.20).timeout
	await _shot("b04-straighten")
	_board._select("")
	await create_timer(0.12).timeout
	await _shot("b04-deselected")
	_board.view_layer = 1.0
	await _shot("b04-upper-route")
	_board.view_layer = -1.0
	await _shot("b04-lower-insets")
	_board.view_layer = 0.0
	var fixture: Attempt = _board.attempt
	for id in ["D","E","F"]:
		fixture.level.pieces[id] = fixture.level.pieces.A.duplicate(true)
		fixture.orientations[id] = fixture.orientations.A
		fixture.turns[id] = 0
		fixture.level.initial.turns[id] = 0
	_board._select("")
	await _shot("b04-paged-tray")
	_swipe_tray()
	await create_timer(0.22).timeout
	if _board.page != 1:
		printerr("Tray gesture did not activate page 2")
		quit(1)
		return
	await _shot("b04-paged-tray-second")
	_open(4)
	_place_witness()
	await _shot("b04-loaded-full")
	_open(4)
	fixture = _board.attempt
	fixture.place("A",Vector3i(1,0,0))
	await _shot("b04-two-pending")
	for index in 4:
		_board.yaw = PI/4 + index * PI/2
		_board.held_id = "B"
		_board.held_turn = 0
		_board.held_pose = Vector3i(0,0,0)
		_board.lift_scale = 1.0
		_board.set("_latest",_board.camera().project(Vector3(0.5,0.5,0.5)))
		_board.candidate = fixture.candidate("B",_board.held_pose,0)
		await _shot("b04-conflict-%03d" % (index*90))
	_board.cancel_gesture()
	_open(1)
	_board.show_hint()
	for level in 3:
		await _shot("b01-hint-%d" % (level+1))
		_board.next_hint()
	await _diagnosis()
	await _menus()
	if "--still-only" in args:
		quit()
		return
	for level in [1,4]:
		await _record(level)
	quit()


func _alignment_mask() -> void:
	_open(4)
	_view.transparent_bg = true
	_board.get("_background").hide()
	await _shot("alignment-mask")
	_board.get("_background").show()
	_view.transparent_bg = false


func _diagnosis() -> void:
	_open(1)
	_board.attempt.place("B",Vector3i(1,0,0))
	_board.trial()
	for sample in [0.45,1.45,1.70]:
		_board.motion.sample(sample)
		await _shot("failure-%05.2f" % sample)

func _open(level: int) -> void:
	_board.begin(Attempt.open("",level))
	_board.fit(Rect2(Vector2.ZERO,Vector2(_logical)-Vector2(0,_bottom)))


func _mouse(point: Vector2, pressed: bool) -> void:
	var event := InputEventMouseButton.new()
	event.position = _board.canvas_point(point)
	event.button_index = MOUSE_BUTTON_LEFT
	event.pressed = pressed
	_view.push_input(event,true)


func _swipe_tray() -> void:
	var from: Vector2 = _board.layout.tray.get_center()
	_mouse(from,true)
	var motion := InputEventMouseMotion.new()
	motion.position = _board.canvas_point(from-Vector2(80,0))
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	_view.push_input(motion,true)
	_mouse(from-Vector2(80,0),false)


func _menus() -> void:
	_board.hide()
	var boot := Boot.instantiate()
	boot.reduced_motion = true
	boot.journey_save_path = ""
	boot.preferences_path = _destination.path_join("isolated-prefs.cfg")
	boot.bridge_save_path = ""
	boot.packing_save_path = ""
	boot.signal_save_path = ""
	boot.chart_save_dir = ""
	_view.add_child(boot)
	var deadline := Time.get_ticks_msec()+10000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	if boot.phase_name() != "home":
		printerr("Could not reach Home for the menu capture")
		boot.queue_free()
		_board.show()
		return
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	boot._open_station(&"bridge")
	boot._show_station_level(1)
	var live: Control = boot.get_node("BridgeBoard")
	live.fit(Rect2(Vector2.ZERO,Vector2(_logical)-Vector2(0,_bottom)))
	boot._open_station_menu()
	await _shot("b01-settings")
	boot._game_menu_action(&"rules")
	var guide: Control = boot.get_node("StationGuide")
	for i in 3:
		await _shot("b01-rules-%d" % (i+1))
		if i < 2:
			var card: Control = guide.get_node("Card")
			var point := card.position + card.size * card.scale * 0.5
			guide._swipe(-1,true,point)
			guide._swipe(-1,false,point-Vector2(90,0))
	boot.queue_free()
	_board.show()
	await process_frame


func _place_witness() -> void:
	for step: Dictionary in _board.attempt.level.witness:
		if step.type == "place":
			_board.attempt.place(step.id,Vector3i(step.x,step.y,step.z))


func _record(level: int) -> void:
	_open(level)
	_place_witness()
	var motion: Node = _board.motion
	_cues.clear()
	_board.trial()
	if not _board.attempt.completed:
		printerr("Witness could not finish bridge level ", level)
		quit(1)
		return
	var prefix := "b%02d" % level
	var dir := _destination.path_join(prefix+"-frames")
	DirAccess.make_dir_recursive_absolute(dir)
	var frames := ceili((float(motion.duration)+0.28)*30)
	for index in frames:
		if index > 0:
			motion._process(1.0/30.0)
		await _shot(prefix+"-frames/%05d" % index)
	FileAccess.open(_destination.path_join(prefix+"-cues.json"),FileAccess.WRITE).store_string(JSON.stringify(_cues))
	var peak: Array = MediaTime.duplicate()
	peak.append_array([motion.seal_time(), motion.duration])
	for i in peak.size():
		motion.sample(peak[i])
		await _shot(prefix+"-key-%d" % (i+1))
	motion.sample(motion.seal_time()-0.080)
	await _shot(prefix+"-stamp-start")
	motion.sample(motion.climax_time()+0.13)
	await _shot(prefix+"-burst-sweep")


func _shot(label: String) -> void:
	_board._refresh()
	await process_frame
	RenderingServer.force_draw(false)
	var img := _view.get_texture().get_image()
	if img == null or img.get_size() != _logical * 2 or img.save_png(_destination.path_join(label+".png")) != OK:
		printerr("Could not save 2× viewport ", label)
		quit(1)
