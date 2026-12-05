extends SceneTree
## Full-catalog native capture. Audit actions are test-only and never ship in levels.
const CanvasText := preload("res://shared/canvas_text.gd")
const Scene := preload("res://scenes/bridge-workshop/bridge_board.tscn")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const TrayFixture := preload("res://tests/bridge_tray_fixture.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var view: SubViewport
var board: Control
var logical: Vector2i
var output := ""
var failures := []
var measurements := {}
var safe_bottom := 34

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)

func _open(a) -> void:
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO,Vector2(logical)-Vector2(0,safe_bottom)))
	board.set_reduced_motion(true)
	board.motion.finish_entrance()
	board._refresh()

func _actions(actions: Array, finish := true) -> void:
	for action in actions:
		match action.type:
			"place": check(board.attempt.place(action.id,Vector3i(action.x,action.y,action.z)),"capture place")
			"rotate": check(board.attempt.rotate(action.id,action.axis),"capture rotate")
			"return": check(board.attempt.return_piece(action.id),"capture return")
			"trial":
				if finish:
					board.trial()
	board._refresh()

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() < 2 or args[1] not in ["320","390","430"]:
		printerr("capture_bridge.gd -- <output> <320|390|430>")
		quit(1)
		return
	output = args[0]
	logical = {"320":Vector2i(320,568),"390":Vector2i(390,844),"430":Vector2i(430,932)}[args[1]]
	DirAccess.make_dir_recursive_absolute(output)
	view = SubViewport.new()
	view.size = logical*2
	view.size_2d_override = logical
	view.size_2d_override_stretch = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Scene.instantiate()
	view.add_child(board)
	if "experience" in args:
		safe_bottom = 34 if logical.x == 320 else 0
		await _experience()
		var report := FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
		report.store_string(JSON.stringify({"host":"Godot 4.7.2 native","logical":[logical.x,logical.y],
			"raster":[logical.x*2,logical.y*2],"safeBottom":safe_bottom,"mode":"experience",
			"states":measurements,"failures":failures},"  "))
		for failure in failures:
			printerr("FAIL ",failure)
		print("Bridge experience ",logical,": ",failures.size()," failures")
		view.queue_free()
		await process_frame
		quit(0 if failures.is_empty() else 1)
		return
	if "trays" in args:
		safe_bottom = 34 if logical.x == 320 else 0
		await _candidate_trays()
		for failure in failures:
			printerr("FAIL ",failure)
		var report := FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
		report.store_string(JSON.stringify({"host":"Godot 4.7.2 native","logical":[logical.x,logical.y],"safeBottom":safe_bottom,"states":measurements,"failures":failures},"  "))
		print("Bridge candidate trays ",logical,": ",failures.size()," failures")
		view.queue_free()
		await process_frame
		quit(0 if failures.is_empty() else 1)
		return
	for number in range(1,31):
		_open(Attempt.open("",number))
		_check_layout(number)
	for number in [7,10,13,16,17,18,19,20,22,24,26,29,30]:
		_open(Attempt.open("",number))
		await _shot("b%02d-opening" % number)
		board.show_hint()
		await _shot("b%02d-hint-diagnosis" % number)
		board.next_hint()
		await _shot("b%02d-hint-step" % number)
		board.clear_hint()
		_actions(Fixtures.audit("bridge", number).witness)
		check(board.attempt.completed and board.motion.receipt_enabled,"Completed witness result")
		await _shot("b%02d-result" % number)
	_open(Attempt.open("",5))
	board._select("B")
	board.rotate_selected(Vector3i(0,0,1))
	board.show_hint()
	board.next_hint()
	check(board.hint_data.kind in ["place","adjust"],"Modified board provides current guidance")
	await _shot("b05-hint-changed")
	var b05 := _prepare_straighten(5,"B")
	check(b05.prepared,"B05 has a legally committed non-planar orientation")
	await _shot("b05-flipped-returned")
	if b05.prepared:
		board.target("Straighten").pressed.emit()
	check(not board.is_turned() and board.selected == "B"
		and board.attempt.turns.B == board.attempt.level.initial.turns.B,"B05 UI restores authored initial turn")
	await _shot("b05-straightened")
	_open(Attempt.open("",22))
	await _shot("b22-upright")
	check(board.attempt.candidate("B",Vector3i(1,1,0)).reason == "thick","B22 upright thick")
	_actions(Fixtures.audit("bridge",22).witness)
	await _shot("b22-flipped-result")
	# The animation contract is separately sampled at 5 ms in bridge_motion_test.
	_open(Attempt.open("",1))
	board.set_reduced_motion(false)
	board.motion.set_process(false)
	_actions(Fixtures.audit("bridge", 1).witness)
	for time in [0.4,1.15,1.65,2.05,2.75]:
		board.motion.sample(time)
		await _shot("b01-motion-%0.2f" % time)
	var missing := output.path_join("missing-%d" % OS.get_process_id())
	_open(Attempt.open(missing.path_join("attempt"),1))
	_actions(Fixtures.audit("bridge", 1).witness)
	var identity: String = board.attempt.completion_id
	board.request_return()
	check(not board.get("_returned") and not board.attempt.persisted_clear
		and not board.motion.playing and not board.motion.receipt_visible
		and board.target("RetrySave").visible,"Failed completion stays pending without a success ceremony")
	await _shot("b01-save-failed")
	DirAccess.make_dir_recursive_absolute(missing)
	board.target("RetrySave").pressed.emit()
	check(not board.get("_returned") and board.attempt.persisted_clear
		and board.attempt.completion_id == identity and board.motion.tier == "A",
		"Confirmed retry keeps the completion and enters its first-clear result")
	await _shot("b01-save-retried")
	board.request_return()
	check(board.get("_returned"),"Confirmed completion can return")
	var report := FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify({"host":"Godot 4.7.2 native","logical":[logical.x,logical.y],"safeBottom":34,"states":measurements,"failures":failures},"  "))
	for failure in failures:
		printerr("FAIL ",failure)
	print("Bridge native capture ",logical,": ",failures.size()," failures")
	view.queue_free()
	await process_frame
	quit(0 if failures.is_empty() else 1)

func _experience() -> void:
	# Freeze all sampled clocks. These are real native draws of an isolated attempt.
	board.set_process(false)
	board.set_sound_enabled(false)
	board.entrance_in_headless = true
	_open(Attempt.open("",3))
	await _shot("experience-01-feedback-idle")
	check(TrayFixture.drop_pending(board,"B",Vector3i(0,1,0)),"Real pointer commits green B03 lower-channel obstruction")
	_press_tool("Hint")
	check(board.hint == 1 and board.hint_data.kind == "adjust"
		and board.hint_data.reason == "blocked_lower" and not board.attempt.assisted,
		"B03 first layer diagnoses actual lower obstruction for free")
	_check_targets("b03-blocked-hint-1")
	await _shot("experience-02-b03-blocked-hint-1")
	_press_tool("HintMore")
	check(board.hint == 2 and board.attempt.assisted,"Concrete unblock instruction marks assistance")
	_check_targets("b03-blocked-hint-2")
	await _shot("experience-03-b03-blocked-hint-2")
	check(TrayFixture.return_to_tray(board,"B"),"Actual drag removes the blocking B")
	check(board.hint == 0 and board.hint_data.is_empty(),"Successful removal clears stale instruction")
	var step: Dictionary = board.attempt.live_hint()
	check(step.kind == "place","Cleared board has a legal next move")
	if step.kind == "place":
		check(board.attempt.place(step.id,step.pose,step.turn),"Solver action establishes solvable partial B03")
		board._changed(true)
	_press_tool("Hint")
	check(board.hint_data.kind == "place" and board.pending().size() == 1,"Solvable 1/2 board offers the remaining piece")
	await _shot("experience-04-b03-partial-hint-1")
	board.change_layer(1 - board.hint_target_layer())
	_press_tool("HintMore")
	check(not board.art.hint_ghost_faces(board,board.camera()).is_empty(),"Second layer displays real 3D voxel ghost")
	_check_targets("b03-partial-hint-2")
	await _shot("experience-05-b03-partial-gold-ghost")
	_open(Attempt.open("",3))
	check(TrayFixture.drop_pending(board,"B",Vector3i(0,1,0)),"Prepare actual blocked full-board handoff")
	var installed := false
	# Prefer the current orientation so the last commit travels through real input.
	var current: int = board.attempt.turns.A
	var turns: Array[int] = [current]
	for turn in board.attempt.orientations.A.size():
		if turn != current:
			turns.append(turn)
	for turn in turns:
		for z in 2:
			for y in 3:
				for x in 3:
					if not installed and board.attempt.candidate("A",Vector3i(x,y,z),turn).ok:
						if turn == current:
							installed = TrayFixture.drop_pending(board,"A",Vector3i(x,y,z))
						else:
							installed = board.attempt.place("A",Vector3i(x,y,z),turn)
							board._changed(true)
	check(installed,"A legal second piece fills the still-blocked board")
	board.set_reduced_motion(false)
	board.ambient = 0.45
	board.assembly_time = 0.18
	check(board.pending().is_empty() and board.trial_guided and not board.attempt.diagnose().ok,
		"All pieces installed but route blocked activates guided trial without recording a trial")
	await _shot("experience-06-b03-full-blocked-trial-focus")
	board.set_reduced_motion(false)
	board.begin(Attempt.open("",29))
	board.fit(Rect2(Vector2.ZERO,Vector2(logical)-Vector2(0,safe_bottom)))
	for seconds in [0.22,0.31,0.42]:
		board.motion.sample_entrance(seconds)
		check(board.motion.entrance_playing,"B29 sampled midway through new-level entrance")
		await _shot("experience-07-b29-entrance-%.2f" % seconds)
	board.motion.finish_entrance()
	await _shot("experience-08-b29-entrance-settled")
	board.set_reduced_motion(true)
	board.begin(Attempt.open("",29))
	board.motion.sample_entrance(0.075)
	check(is_equal_approx(board.motion.entrance_duration,0.15)
		and is_zero_approx(board.motion.entrance_goal_shift),"Reduced entrance has no travel")
	await _shot("experience-09-b29-entrance-reduced")
	# Continue across a genuine finished receipt into a level with a preinstalled piece.
	_open(Attempt.open("",1))
	_actions(Fixtures.audit("bridge",1).witness)
	board.set_reduced_motion(false)
	board.continue_requested.connect(func(_receipt: Dictionary): board.begin(Attempt.open("",2)),CONNECT_ONE_SHOT)
	board.request_continue()
	board.motion.sample_entrance(0.06)
	check(board.motion.entrance_receipt_alpha > 0 and board.motion.entrance_alpha == 0.0 and not board.target("Return").visible,
		"Previous receipt fades without an active action in the next level")
	await _shot("experience-10-b02-outgoing-receipt")
	board.motion.sample_entrance(0.17)
	check(board.motion.entrance_preset_lift > 0 and not board.attempt.poses.is_empty(),
		"B02 preinstalled piece settles as the upper route lights")
	await _shot("experience-11-b02-preset-settling")


func _press_tool(key: String) -> void:
	var at: Vector2 = board.target(key).get_global_rect().get_center()
	var motion := InputEventMouseMotion.new()
	motion.position = at
	view.push_input(motion,true)
	for pressed in [true,false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = at
		event.pressed = pressed
		view.push_input(event,true)


func _candidate_trays() -> void:
	await _rotation_trays()
	_open(Attempt.open("",1))
	await _shot("b01-single")
	board._select("B")
	await _shot("b01-selected")
	var b01 := _prepare_straighten(1,"B")
	check(b01.prepared,"B01 turn comes from a legal workbench operation")
	await _shot("b01-turned")
	if b01.prepared:
		board.target("Straighten").pressed.emit()
	# Reopen the authored board before applying its full completion witness.
	_open(Attempt.open("",1))
	_actions(Fixtures.audit("bridge",1).witness,false)
	board._select("")
	check(board.pending().is_empty(),"B01 witness empties the tray")
	await _shot("b01-empty")
	_open(Attempt.open("",3))
	var resting := await _shot("b03-pair")
	await _check_drag_over_editor(resting)
	# Six pieces are a capacity fixture; all production levels currently fit one page.
	for id in ["C","D","E","F"]:
		board.attempt.level.pieces[id] = board.attempt.level.pieces.A
		board.attempt.orientations[id] = board.attempt.orientations.A
		board.attempt.turns[id] = 0
	check(board.page_count()==2,"Capacity fixture reaches two pages")
	await _shot("capacity-first")
	board.page = 1
	await _shot("capacity-last")
	board._select("E")
	await _shot("capacity-selected")


func _check_drag_over_editor(resting: Image) -> void:
	var grab := TrayFixture.face_point(board,"B",true,Vector3i(0,0,1))
	check(grab != Vector2.INF,"B03 exposes a top face to grab")
	if grab == Vector2.INF:
		return
	board._pointer_down(grab,-1)
	for surface in ["plaque","feedback"]:
		var box: Rect2 = board.layout[surface]
		var at := box.get_center()+Vector2(box.size.x*0.18,0)
		board._pointer_move(at)
		check(board.held_id == "B" and board.pending().size() == 2,"Uncommitted B03 drag across "+surface)
		var dragged := await _shot("b03-drag-"+surface)
		# Sample a 21×21 native patch inside the opaque HUD. The sandy held
		# face can match individual paper fibres even while it covers the ink.
		var pixel := Vector2i(board.canvas_point(at)*2)
		var changed := 0
		for y in range(pixel.y-10,pixel.y+11):
			for x in range(pixel.x-10,pixel.x+11):
				var idle := resting.get_pixel(x,y)
				var held := dragged.get_pixel(x,y)
				if maxf(absf(held.r-idle.r),maxf(absf(held.g-idle.g),absf(held.b-idle.b))) > 0.03:
					changed += 1
		measurements["b03-drag-"+surface]["foregroundPixels"] = changed
		check(changed >= 294,"Held B is visible in front of "+surface+" (%d/441 pixels)" % changed)
	board._pointer_move(grab)
	board._pointer_up(grab)
	check(board.held_id.is_empty() and not board.attempt.poses.has("B"),"B03 returns to its tray slot")


func _shot(label: String) -> Image:
	board._refresh()
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var picture := view.get_texture().get_image()
	check(picture != null and picture.get_size() == logical*2 and picture.save_png(output.path_join(label+".png")) == OK,"Native image "+label)
	var bar: Rect2 = board.layout.bar
	for key in ["Back","Settings","Undo","Hint","Trial"]:
		var target: Button = board.target(key)
		check(target.size.x >= 44 and target.size.y >= 44,"44px target "+key)
	check(board.canvas_point(bar.end).y <= logical.y-safe_bottom+0.01,"Safe-area bottom toolbar")
	measurements[label] = {"level":board.attempt.level.id,"completed":board.attempt.completed,"hint":board.hint,"title":board.attempt.level.title,"selected":board.selected,"held":board.held_id,"pending":board.pending(),"turns":board.attempt.turns.duplicate(),"poses":str(board.attempt.poses),"turned":board.is_turned(),"rotate":str(board.rotate_rect()),"straighten":str(board.straighten_rect()),"captionAlpha":board.tray_caption_alpha(),"rotateAlpha":board.rotate_alpha,"splitAlpha":board.split_alpha}
	if label.begins_with("experience-"):
		var state: Dictionary = measurements[label]
		state["hintData"] = str(board.hint_data)
		state["hintCopy"] = board.art._hint_copy(board) if board.hint > 0 else ""
		state["assisted"] = board.attempt.assisted
		state["dropLayer"] = board.drop_layer
		state["viewLayer"] = board.view_layer
		state["diagnosis"] = str(board.attempt.diagnose())
		state["trialGuided"] = board.trial_guided
		state["assemblyTime"] = board.assembly_time
		state["entranceTime"] = board.motion.entrance_time
		state["entranceDuration"] = board.motion.entrance_duration
		state["entrancePlaying"] = board.motion.entrance_playing
		state["hintGhostFaces"] = board.art.hint_ghost_faces(board,board.camera()).size()
		state["feedbackBox"] = str(board.art.hint_layout(board).box if board.hint else board.layout.feedback)
	if label.begins_with("rotation-"):
		var state: Dictionary = measurements[label]
		state["letterAlpha"] = {}
		state["bodyBounds"] = {}
		var faces: Array = board.art.tray_faces(board,board.page)
		for id: String in board.pending():
			state.letterAlpha[id] = board.tray_letter_alpha(id)
			var piece: Array[Dictionary] = []
			for face: Dictionary in faces:
				if face.id == id:
					piece.append(face)
			if not piece.is_empty():
				var bounds: Rect2 = board.art._face_bounds(piece)
				state.bodyBounds[id] = [bounds.position.x,bounds.position.y,bounds.size.x,bounds.size.y]
		if board.target("Rotate").visible:
			var hit: Rect2 = board.target("Rotate").get_rect()
			state["footerGaps"] = {}
			for key in ["Undo","Hint","Trial"]:
				var gap: float = board.target(key).position.y-hit.end.y
				state.footerGaps[key] = gap
				check(gap >= 8.0,label+" clearance to "+key)
	return picture


func _check_layout(number: int) -> void:
	var goal: Dictionary = board.art.goal_layout(board,board.layout.goal)
	var font: Font = board.art.get("_font")
	var title_width := CanvasText.width(font,goal.copy,goal.heading_size,2.0)
	check(title_width <= goal.available+0.01,"B%02d title clears installation count" % number)
	check(goal.heading_size >= 9.0,"B%02d title remains legible" % number)
	check(board.teaching == (number == 1 or number >= 19),"B%02d teaching gate" % number)
	board.show_hint()
	for stage in [1,2]:
		if stage == 2:
			board.next_hint()
		board._refresh()
		var panel: Dictionary = board.art.hint_layout(board)
		check(panel.lines.size()*panel.row_gap+12 <= panel.box.size.y+0.01,
			"B%02d hint %d height" % [number,stage])
		check(panel.box.end.y+6 <= board.layout.plaque.position.y+0.01,
			"B%02d hint %d clears tray plaque" % [number,stage])
		for line in panel.lines:
			check(CanvasText.width(font,line,panel.point_size,2.0) <= panel.text_width+0.01,
				"B%02d hint %d line width" % [number,stage])
		if stage == 2:
			check(board.hint_data.kind in ["place","adjust","ready_trial"],
				"B%02d uses current-board concrete guidance" % number)
		_check_targets("b%02d-hint-%d" % [number,stage])
	board.clear_hint()
	for id: String in board.attempt.level.initial.turns:
		if int(board.attempt.level.initial.turns[id]) == 0:
			continue
		var prepared := _prepare_straighten(number,id)
		measurements["b%02d-%s-straighten" % [number,id]] = prepared
		if not prepared.exists:
			# E.g. a three-cell bar can only leave its horizontal Z orbit by
			# becoming three cells high, which cannot be committed on this board.
			check(not board.is_turned() and not board.target("Straighten").visible,
				"B%02d/%s has no legally committable non-planar orientation" % [number,id])
			continue
		check(prepared.prepared,"B%02d/%s reaches a non-planar state through legal board taps" % [number,id])
		if not prepared.prepared:
			continue
		_check_targets("b%02d-selected-%s" % [number,id])
		board.target("Straighten").pressed.emit()
		check(not board.is_turned() and board.selected == id
			and board.attempt.turns[id] == board.attempt.level.initial.turns[id],
			"B%02d/%s UI restores initial orientation" % [number,id])
	measurements["b%02d-layout" % number] = {"titleWidth":title_width,"titleAvailable":goal.available,"titleSize":goal.heading_size}


func _check_targets(state: String) -> void:
	var active: Array[Button] = []
	for button: Button in board._targets.values():
		if not button.visible or button.disabled:
			continue
		var bounds := button.get_global_rect()
		check(bounds.size.x >= 43.99 and bounds.size.y >= 43.99,"44 CSS px "+state+" "+button.name)
		check(Rect2(Vector2.ZERO,Vector2(logical)).encloses(bounds),"Visible target "+state+" "+button.name)
		for other in active:
			check(not bounds.intersects(other.get_global_rect()),"No overlap "+state+" "+button.name+"/"+other.name)
		active.append(button)


func _rotation_trays() -> void:
	_open(Attempt.open("",29))
	await _shot("rotation-01-b29-opening")
	_open(Attempt.open("",2))
	var id: String = board.pending()[0]
	check(TrayFixture.select_tray(board,id),"B02 select")
	board.target("Rotate").pressed.emit()
	check(not board.is_turned() and not board.target("Straighten").visible,"B02 planar rotation keeps a single knob")
	await _shot("rotation-02-b02-planar")
	for entry in [{"id":"B","count":1,"label":"03"},{"id":"A","count":2,"label":"04"},{"id":"C","count":1,"label":"05"}]:
		_open(Attempt.open("",29))
		check(TrayFixture.flip_on_board(board,entry.id,entry.count),"B29 "+entry.id+" legal workbench +X flip")
		check(TrayFixture.return_to_tray(board,entry.id),"B29 "+entry.id+" real return drag")
		check(TrayFixture.select_tray(board,entry.id) and board.is_turned(),"B29 "+entry.id+" selected outside planar orbit")
		await _shot("rotation-%s-b29-%s-flipped" % [entry.label,entry.id.to_lower()])
	await _pressed_capsule("Rotate","rotation-05-b29-c-main-pressed")
	await _pressed_capsule("Straighten","rotation-05-b29-c-straighten-pressed")
	var slot: Rect2 = board.tray_slot(2,3)
	board._pointer_down(slot.get_center(),-1)
	board._pointer_move(slot.get_center()-Vector2(0,48))
	board._pointer_move(board.camera().project(Vector3(1,1,0)+Vector3(board._grab.grab)))
	check(board.held_id == "C" and board.pending().size() == 3,"C lifted before any committed placement")
	check(board.candidate.ok,"Lifted C is visible over a legal workbench cell")
	check(not board.target("Rotate").visible and board.tray_letter_alpha("C") == 0.0,"Lifted C hides controls and letter")
	await _shot("rotation-06-b29-c-lifted")
	board.cancel_gesture()
	# Preserve the old capture label, now with a genuine non-planar orientation.
	_open(Attempt.open("",4))
	var captured := false
	for candidate: String in board.pending():
		_open(Attempt.open("",4))
		if TrayFixture.flip_on_board(board,candidate,1) and TrayFixture.return_to_tray(board,candidate):
			TrayFixture.select_tray(board,candidate)
			if board.is_turned():
				captured = true
				break
	check(captured,"B04 straighten state comes from a legal workbench flip")
	await _shot("b04-straighten")


func _pressed_capsule(key: String, label: String) -> void:
	var button: Button = board.target(key)
	var at := button.get_global_rect().get_center()
	var before: Dictionary = board.attempt.turns.duplicate()
	var history: int = board.attempt.history.size()
	var motion := InputEventMouseMotion.new()
	motion.position = at
	view.push_input(motion,true)
	var press := InputEventMouseButton.new()
	press.button_index = MOUSE_BUTTON_LEFT
	press.position = at
	press.pressed = true
	view.push_input(press,true)
	check(button.is_pressed(),"Real GUI press reaches "+key)
	await _shot(label)
	# Leave the button before releasing so the capture does not commit a turn.
	motion = InputEventMouseMotion.new()
	motion.position = Vector2(-10,-10)
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion,true)
	var release := InputEventMouseButton.new()
	release.button_index = MOUSE_BUTTON_LEFT
	release.position = Vector2(-10,-10)
	release.canceled = true
	view.push_input(release,true)
	check(not button.is_pressed() and board.attempt.turns == before
		and board.attempt.history.size() == history and board.selected == "C",
		"Canceled GUI release preserves C's flipped selection after "+key)


func _prepare_straighten(number: int, id: String) -> Dictionary:
	_open(Attempt.open("",number))
	# Removing installed neighbors is a legal committed setup action, not a
	# replacement of poses or turns. The selected piece will also return by drag.
	for installed: String in board.attempt.poses.keys():
		check(board.attempt.return_piece(installed),"Clear workbench for orientation capture")
	board._refresh()
	var a: Attempt = board.attempt
	var initial: int = a.turns[id]
	var planar: Array[int] = []
	var turn := initial
	for quarter in 4:
		planar.append(turn)
		turn = a.rotated_turn(id,"Z",1,turn)
	var legal: Array[int] = []
	var nonplanar := false
	for candidate in a.orientations[id].size():
		if a.candidate(id,Vector3i.ZERO,candidate).ok:
			legal.append(candidate)
			nonplanar = nonplanar or candidate not in planar
	if not nonplanar:
		TrayFixture.select_tray(board,id)
		return {"exists":false,"prepared":false,"reason":"No non-planar orientation fits the 3×3×2 board"}
	# Find a sequence whose every intermediate board state can be committed.
	var paths := {initial: []}
	var queue: Array[int] = [initial]
	var target := -1
	while not queue.is_empty():
		var current: int = queue.pop_front()
		if current not in planar:
			target = current
			break
		for axis in ["X","Y","Z"]:
			var next := a.rotated_turn(id,axis,1,current)
			if next in legal and not paths.has(next):
				paths[next] = paths[current]+[axis]
				queue.append(next)
	if target < 0 or initial not in legal or not a.place(id,Vector3i.ZERO):
		return {"exists":true,"prepared":false,"reason":"No legal workbench tap sequence found"}
	board._refresh()
	for axis: String in paths[target]:
		var normal := Vector3i(1,0,0) if axis == "X" else (Vector3i(0,1,0) if axis == "Y" else Vector3i(0,0,1))
		var at := TrayFixture.face_point(board,id,false,normal)
		var expected := a.rotated_turn(id,axis)
		if at == Vector2.INF:
			return {"exists":true,"prepared":false,"reason":"Required workbench face is not pickable"}
		TrayFixture.tap(board,at)
		if int(a.turns[id]) != expected:
			return {"exists":true,"prepared":false,"reason":"Workbench face tap did not commit expected rotation"}
	var returned := TrayFixture.return_to_tray(board,id)
	var selected := TrayFixture.select_tray(board,id)
	return {"exists":true,"prepared":returned and selected and board.is_turned()
		and board.target("Straighten").visible,"axes":paths[target],"turn":a.turns[id]}
