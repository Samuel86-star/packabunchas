extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")
const Boot := preload("res://app/boot.tscn")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Layout := preload("res://scenes/bridge-workshop/bridge_layout.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const BridgeProjection := preload("res://scenes/bridge-workshop/bridge_projection.gd")
const TrayFixture := preload("res://tests/bridge_tray_fixture.gd")
const HomeTest := preload("res://tests/home_interaction_test.gd")

var _errors: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _expect(condition: bool, description: String) -> void:
	if not condition:
		_errors.append(description)


func _run() -> void:
	await _check_live_hint_states()
	await _check_trial_handoff()
	await _check_click_feedback()
	for size in [Vector2i(320,568),Vector2i(390,844)]:
		await _check_phone(size)
	for failure in _errors:
		printerr("FAIL: ",failure)
	if _errors.is_empty():
		print("PASS: retained bridge internal map B01–B06, picking/drop/orbit/slider/turn/undo/guide, live hints, trial handoff, paging, completion guard and receipt")
	quit(0 if _errors.is_empty() else 1)


func _check_live_hint_states() -> void:
	var host := SubViewport.new()
	host.size = Vector2i(390, 844)
	root.add_child(host)
	var board := preload("res://scenes/bridge-workshop/bridge_board.gd").new()
	host.add_child(board)
	board.size = Vector2(390,844)
	board.fit(Rect2(0,0,390,844))
	board.set_reduced_motion(true)
	board.begin(Attempt.open("",3))
	board.show_hint()
	_expect(not board.attempt.assisted and board.hint == 1 and board.hint_piece_id() != "",
		"A fresh first-layer hint focuses a live piece without assistance")
	board.next_hint()
	_expect(board.hint == 2 and board.attempt.assisted,"A fresh concrete move records assistance")
	board.begin(Attempt.open("",3))
	_expect(board.attempt.place("A",Vector3i.ZERO),"Prepare B03 partial dead-end")
	board.show_hint()
	_expect(board.hint_data.kind == "adjust" and board.hint_piece_id() == "A" and not board.attempt.assisted,
		"Live first layer identifies the installed blocker and remains free")
	board.next_hint()
	_expect(board.attempt.assisted and board.art._hint_copy(board) == "先移开 A，再看下一步",
		"Effective second layer explains which installed part to move")
	_expect(board.art.hint_ghost_faces(board,board.camera()).is_empty(),"Adjust guidance never invents a placement ghost")
	board.undo()
	_expect(board.hint == 0 and board.hint_data.is_empty(),"Undo clears a live blocker instruction")
	board.begin(Attempt.open("",3))
	_expect(board.attempt.place("B",Vector3i(0,1,0),0),"Prepare the green B03 lower-channel blocker")
	board.show_hint()
	_expect(board.hint_data.kind == "adjust" and board.hint_data.reason == "blocked_lower"
		and board.hint_target_layer() == 0 and not board.attempt.assisted
		and board.art._hint_copy(board) == "B 挡住空路 · 切下层查看",
		"An actual lower-channel obstruction explains and highlights the correct viewing layer")
	board.next_hint()
	_expect(board.art._hint_copy(board) == "先移开 B，再看下一步" and board.attempt.assisted,
		"Second layer identifies the green obstruction without resetting the board")
	board.begin(Attempt.open("",1))
	for action: Dictionary in Fixtures.audit("bridge",1).witness:
		match action.type:
			"place": board.attempt.place(action.id,Vector3i(action.x,action.y,action.z))
			"rotate": board.attempt.rotate(action.id,action.axis)
	board.show_hint()
	_expect(board.trial_hint_focus() and board.art._hint_copy(board) == "两路已通 · 点试跑即可过关",
		"Solved board directs attention to trial")
	board.next_hint()
	_expect(not board.attempt.assisted,"A trial reminder reveals no move and does not mark assistance")
	board.show_hint()
	_expect(not board.trial_hint_focus(),"Closing hints clears trial attention")
	for size in [Vector2(296,29),Vector2(350,43),Vector2(296,38),Vector2(350,60)]:
		var box := Rect2(Vector2.ZERO,size)
		var net: Rect2 = board.art.feedback_net(box)
		var scale: float = board.art.feedback_scale(box)
		_expect(is_equal_approx(scale,minf(size.y/120.0,0.5))
			and is_equal_approx(net.position.x,56.0*scale+6.0)
			and is_equal_approx(size.x-net.end.x,net.position.x),
			"Both pin endcaps and text padding use the same proportional scale")
	board.queue_free()
	host.queue_free()
	await process_frame


func _check_trial_handoff() -> void:
	var host := SubViewport.new()
	host.size = Vector2i(320, 568)
	root.add_child(host)
	var board := preload("res://scenes/bridge-workshop/bridge_board.gd").new()
	host.add_child(board)
	board.size = Vector2(320,568)
	board.fit(Rect2(0,0,320,534))
	board.set_process(false)
	board.set_sound_enabled(false)
	for reduced in [false, true]:
		board.set_reduced_motion(reduced)
		board.begin(Attempt.open("",1))
		_expect(TrayFixture.drop_pending(board,"B",Vector3i(2,1,0)), "Drop the final B01 piece onto the connected span")
		var deadline := 0.15 if reduced else 0.45
		var moves := board.attempt.history.size()
		board._process(deadline - 0.001)
		_expect(board.assembly_time >= 0.0 and board.editable() and board.attempt.report == null
			and board.attempt.history.size() == moves, "Coupling is read-only before its deadline")
		board._process(0.002)
		board._process(1.0)
		_expect(board.attempt.completed and board.attempt.history.size() == moves+1
			and board.attempt.history.back().action.type == "trial", "Auto trial commits exactly once")
	for interruption in ["board_press","tool_press","undo","restart","layer","background","back","manual_trial"]:
		board.begin(Attempt.open("",1))
		_expect(TrayFixture.drop_pending(board,"B",Vector3i(2,1,0)), "Arm B01 for " + interruption)
		board._process(0.10)
		match interruption:
			"board_press":
				var point: Vector2 = board.layout.well.get_center()
				board._pointer_down(point,-1)
				board._pointer_up(point)
			"tool_press": board.target("Settings").button_down.emit()
			"undo": board.undo()
			"restart": board.restart()
			"layer": board.change_layer(1)
			"background":
				board.set_active(false)
				board.set_active(true)
			"back": board.request_back()
			"manual_trial": board.trial()
		var moves := board.attempt.history.size()
		board._process(1.0)
		_expect(board.assembly_time < 0.0 and board.attempt.completed == (interruption == "manual_trial")
			and board.attempt.history.size() == moves, "Cancel pending auto trial on " + interruption)
	board.begin(Attempt.open("",1))
	_expect(TrayFixture.drop_pending(board,"B",Vector3i(1,0,0)), "Drop all parts with both roads blocked")
	board._process(1.0)
	_expect(board.trial_guided and board.editable() and board.attempt.report == null
		and board.target("Trial").visible and not board.target("Trial").disabled, "Blocked full board stays editable and guides to Trial")
	board.trial()
	_expect(board.attempt.report != null and not board.attempt.report.ok, "Manual trial diagnoses the blocked board")
	board.undo()
	board.undo()
	_expect(not board.trial_guided and board.attempt.report == null,"Undo of the last placement clears the guided trial")
	var saved: Attempt = Attempt.open("",1)
	saved.place("B",Vector3i(2,1,0))
	board.begin(saved)
	board._process(1.0)
	_expect(saved.report == null and board.assembly_time < 0.0, "Opening a full saved board cannot implicitly start a trial")
	board.queue_free()
	host.queue_free()
	await process_frame


func _check_phone(pixels: Vector2i) -> void:
	var view := SubViewport.new()
	view.size = pixels
	root.add_child(view)
	var boot := Boot.instantiate()
	var id := "/tmp/bridge-board-%d-%d" % [OS.get_process_id(),pixels.x]
	boot.journey_save_path = ""
	boot.preferences_path = id + ".prefs"
	boot.bridge_save_path = id + ".slice"
	boot.packing_save_path = ""
	boot.signal_save_path = ""
	boot.chart_save_dir = ""
	boot.reduced_motion = true
	view.add_child(boot)
	var deadline := Time.get_ticks_msec()+9000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	if boot.phase_name() != "home":
		_expect(false,"Boot should reach Home")
		view.queue_free()
		return
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_expect(boot._enter_station(&"bridge"), "Internal fixture opens retained bridge without a Home entrance")
	var route: Control = boot.get_node_or_null("StationRoute")
	if route == null:
		_expect(false,"Internal fixture should open the retained bridge map")
		view.queue_free()
		return
	_expect(route.level_state(1) == &"current" and route.level_state(2) == &"locked","B02 starts locked")
	var menu: Control = boot.get_node("SettingsPanel")
	_tap(view,route.get_node("Menu").get_global_rect().get_center())
	_expect(menu.visible and not menu.action_available(&"restart"),"Bridge map opens its own menu")
	var map_card: Rect2 = menu.get_node("Card").get_global_rect()
	_tap(view,menu.get_node("Card/resume").get_global_rect().get_center())
	_expect(route.visible and not menu.visible,"Resume returns to the bridge map")
	_tap(view,route.level_center(1))
	var board: Control = boot.get_node_or_null("BridgeBoard")
	if board == null:
		_expect(false,"Map should enter B01")
		view.queue_free()
		return
	var safe_bottom := 34 if pixels.x == 320 else 0
	var safe := Rect2(Vector2.ZERO,Vector2(pixels)-Vector2(0,safe_bottom))
	board.fit(safe)
	_expect(board.layout.bar.end.y <= safe.end.y,"Tool bar respects safe bottom")
	# WeChat reserves the capsule row above content as well as the gesture area.
	var host_safe := Rect2(0,100,pixels.x,pixels.y-134)
	board.fit(host_safe)
	for key in ["Undo","Hint","Trial"]:
		var bounds: Rect2 = board.target(key).get_global_rect()
		_expect(host_safe.grow(0.01).encloses(bounds),"WeChat top inset keeps the complete " + key + " target inside the safe area at " + str(pixels.x))
		_expect(bounds.size.y >= 44.0 - 0.01,"Scaled toolbar keeps a 44 px touch height")
	_expect(board.canvas_point(board.layout.bar.end).y <= host_safe.end.y + 0.01,
		"WeChat top inset keeps the leather toolbar above the gesture area")
	board.fit(safe)
	_check_pixel_clearance(board,pixels.x)
	_check_route_badges(board)
	_check_tray_letter_fades(board)
	var receipts: Array[Dictionary] = []
	boot.bridge_returned.connect(func(receipt: Dictionary): receipts.append(receipt))
	var history: int = board.attempt.history.size()
	var track: Rect2 = board.layout.track
	_tap(view,board.canvas_point(Vector2(track.end.x,track.get_center().y)))
	_expect(is_equal_approx(board.view_layer,-1.0) and board.drop_layer == 0
		and board.attempt.history.size() == history,"Observation does not change the placement layer or history")
	var original: float = board.yaw
	var blank: Vector2 = board.canvas_point(Vector2(board.layout.well.end.x-28,board.layout.well.end.y-82))
	_drag(view,blank,blank+Vector2(-60,12))
	_expect(not is_equal_approx(board.yaw,original) and board.pitch > 0.18,"Empty slate drag orbits")
	_tap(view,board.canvas_point(track.position+Vector2(0,track.size.y/2)))
	var tray: Rect2 = board.tray_slot(0,1)
	_tap(view,board.canvas_point(tray.get_center()))
	_expect(board.selected == "B" and board.target("Rotate").visible and not board.target("Straighten").visible,
		"Single tray piece selects and shows the riding knob")
	_expect(board.tray_letter_alpha("B") == 0.0 and board.tray_letter_alpha("A") == 1.0,
		"Reduced motion hides only the selected letter at both phone sizes")
	var rotate: Rect2 = board.rotate_rect()
	var body: Rect2 = board.art._face_bounds(board.art.tray_faces(board,0))
	_expect(rotate.size == Vector2(44,44) and not rotate.intersects(tray)
		and board.layout.tools[0].position.y - rotate.end.y >= 8,"Rotation clearances")
	_expect(is_equal_approx(body.get_center().y,board.layout.tray_body_y)
		and board.tray_caption_alpha() == 0.0,"Selection keeps body center and hides the instruction")
	_tap_target(view,board,"Rotate")
	var side := TrayFixture.face_point(board,"B",true,Vector3i(1,0,0))
	_expect(side != Vector2.INF,"The tray exposes a real side face")
	if side != Vector2.INF:
		_tap(view,board.canvas_point(side))
	_expect(not board.is_turned() and not board.target("Straighten").visible,
		"Both button and selected tray side keep invariant B01 in the Z orbit")

	var from: Vector2 = board.canvas_point(tray.get_center())
	HomeTest.mouse(view,from,true)
	_move(view,from-Vector2(0,22))
	_expect(board.held_id == "B","Dragging above the tray picks up the piece")
	if board.held_id == "B":
		var grab: Vector3 = board.get("_grab").grab
		var at: Vector2 = board.camera().project(Vector3(2,1,0)+grab)
		_move(view,board.canvas_point(at))
		HomeTest.mouse(view,board.canvas_point(at),false)
	_expect(board.attempt.poses.get("B") == Vector3i(2,1,0),"Dragging to a projected valid cell commits the exact pose")
	_tap_target(view,board,"Undo")
	_expect(not board.attempt.poses.has("B"),"Undo restores dragged piece to tray")
	board.attempt.place("B",Vector3i(1,0,0))
	board.trial()
	_expect(board.feedback == "上层断 · 下层堵 · 构件齐","Blocked routes report independently of the installed count")
	board.undo()
	board.undo()
	_tap_target(view,board,"Hint")
	for expected in [2,0]:
		_tap_target(view,board,"HintMore")
		_expect(board.hint == expected,"Hint can advance on demand")
	_tap_target(view,board,"Settings")
	_expect(menu.visible and not board.editable(),"Shared menu blocks board")
	_expect(menu.action_available(&"restart") and map_card.is_equal_approx(menu.get_node("Card").get_global_rect()),
		"Editable bridge board exposes restart in a menu the same size and position as the map menu")
	boot._game_menu_action(&"rules")
	var guide: Control = boot.get_node("StationGuide")
	_expect(guide.visible and guide.page_count() == 3,"Three-step guide opens from the shared menu")
	var card: Control = guide.get_node("Card")
	var guide_return: Button = card.get_node("Return")
	for page in 3:
		_expect(guide.current_page == page and guide_return.size.x >= card.size.x*0.82
			and absf(guide_return.get_rect().get_center().x-card.size.x*0.5) <= 0.01,
			"Every bridge guide page uses the card-width centered footer")
		if page < 2:
			var center := card.get_global_rect().get_center()
			_drag(view,center,center-Vector2(90,0))
	_tap(view,guide_return.get_global_rect().get_center())
	_expect(not guide.visible and board.editable(),"Full leather footer returns to the same board")
	_tap_target(view,board,"Settings")
	_tap(view,menu.get_node("Card/rules").get_global_rect().get_center())
	var board_back: Vector2 = board.target("Back").get_global_rect().get_center()
	_expect(guide.visible and not card.get_global_rect().has_point(board_back),"Board Back is behind the guide backdrop")
	_tap(view,board_back)
	_expect(not guide.visible and board.editable() and not route.visible,
		"Closing the guide above Back keeps the current bridge board")
	if guide.visible:
		_tap(view,guide_return.get_global_rect().get_center())
	_tap_target(view,board,"Back")
	_expect(route.visible and receipts.is_empty(),"Ordinary return emits no receipt")

	for number in range(1,7):
		_tap(view,route.level_center(number))
		board.fit(safe)
		_expect(board.visible and board.attempt.level.id == "bridge:%02d" % number,"Enter each sequential level")
		_check_hint_panels(board)
		for action: Dictionary in Fixtures.audit("bridge", number).witness:
			match action.type:
				"rotate": board.attempt.rotate(action.id,action.axis)
				"place": board.attempt.place(action.id,Vector3i(action.x,action.y,action.z))
		if number == 4:
			_check_board_clearance(board)
		board.set_reduced_motion(false)
		board.motion.set_process(false)
		board.trial()
		var target := board.target("Return") as Button
		_expect(not target.visible or target.disabled,"Return hidden during opening")
		board.motion.sample(0.5)
		board._refresh()
		var skip := board.target("Skip") as Button
		var bar: Rect2 = board.layout.bar
		_expect(skip.visible and bar.encloses(skip.get_rect())
			and is_equal_approx(skip.get_rect().get_center().x,float(pixels.x)*0.5),
			"Skip uses the bottom toolbar safe area after 150 ms")
		_tap_target(view,board,"Skip")
		board.motion._process(0.149)
		board._refresh()
		_tap_target(view,board,"Return")
		_expect(target.disabled and receipts.size() == number-1,"Skip guard still blocks touch at 149 ms")
		board.motion._process(0.001)
		board._refresh()
		_expect(not target.disabled,"Skip guard enables receipt at 150 ms")
		_tap_target(view,board,"Back")
		_expect(route.visible and receipts.size() == number and receipts[-1].firstClear,
			"Completed board emits exactly one first-clear receipt")
		board.request_return()
		_expect(receipts.size() == number,"Repeated return cannot dispatch again")
	_expect(route.get("_levels").size() == Attempt.levels().size() and route.level_state(7) == &"current",
		"Six clears unlock B07 in the expanded catalog")
	var restored: Attempt = Attempt.open(boot.bridge_save_path,4)
	_expect(restored.completed and restored.receipt_consumed,"Cold open preserves clear and consumed receipt")

	route._scroll_to(route._world_y(4) - route._focus_y())
	_tap(view,route.level_center(4))
	board.fit(safe)
	_expect(board.editable() and board.attempt.cleared and not board.attempt.completed,
		"Acknowledged clear can be replayed")
	var attempt: Attempt = board.attempt
	var b_slot: Rect2 = board.tray_slot(1,2)
	var finger: Vector2 = board.canvas_point(b_slot.get_center())
	var two := finger - Vector2(0,25)
	_touch(view,0,finger,true)
	_touch_move(view,0,two)
	var initial_turn: int = attempt.turns.B
	_expect(board.held_id == "B","Primary touch grabs B from the authored slot")
	if board.held_id == "B":
		var second := two + Vector2(32,0)
		_touch(view,1,second,true)
		_touch_move(view,1,second+Vector2(0,60))
		_expect(board.held_turn != initial_turn and attempt.turns.B == initial_turn,
			"Second finger can preview a different turn before the placement commits")
		_touch(view,1,second,false)
	_touch(view,0,two,false,true)
	_expect(board.held_id.is_empty() and attempt.turns.B == initial_turn,
		"Cancelled primary touch leaves the authored orientation intact")
	for extra in ["C","D","E","F"]:
		attempt.level.pieces[extra] = attempt.level.pieces.A
		attempt.orientations[extra] = attempt.orientations.A
		attempt.turns[extra] = 0
	var tray_center: Vector2 = board.canvas_point(board.layout.tray.get_center())
	_drag(view,tray_center,tray_center-Vector2(76,0))
	_expect(board.page_count() == 2 and board.page == 1 and board.tray_ids(1) == ["D","E","F"],
		"Six-piece tray swipes to the next three slots")
	_expect(board.art.tray_caption(board) == "- 把构件拖到工作台上，横滑翻页 -","The last page retains its swipe instruction")
	_check_tray_rotation_contract(view,board,safe)
	_check_catalog_tray_shapes(board,safe)
	_expect(await AudioTest.free_and_wait(view), "Bridge audio drains after leaving the board")
	for n in range(1,7):
		DirAccess.remove_absolute(id + ".slice.b%02d.cfg" % n)
	DirAccess.remove_absolute(id + ".prefs")


func _check_catalog_tray_shapes(board: Control, safe: Rect2) -> void:
	var checked := 0
	for number in range(1,Attempt.levels().size()+1):
		var session: Attempt = Attempt.open("",number)
		session.poses.clear() # Include pieces that start installed and can later return.
		board.begin(session)
		board.fit(safe)
		var paper := Layout.tray_paper(board.layout)
		var caption: Rect2 = board.art.tray_caption_rect(board)
		for id: String in board.pending():
			for turn in session.orientations[id].size():
				session.turns[id] = turn
				var faces: Array[Dictionary] = []
				for face: Dictionary in board.art.tray_faces(board,0):
					if face.id == id:
						faces.append(face)
				var body: Rect2 = board.art._face_bounds(faces)
				var label := "B%02d %s turn %d" % [number,id,turn]
				_expect(body.has_area() and paper.encloses(body),label+" has a fully visible silhouette")
				_expect(absf(body.get_center().y-float(board.layout.tray_body_y)) < 0.01,
					label+" follows the fixed tray body midline")
				_expect(body.end.y < caption.position.y,label+" clears the persistent caption")
				if board.layout.compact:
					_expect(body.size.y >= 34.5 and body.size.y <= 35.5,
						label+" keeps the complete small-screen silhouette 34.5–35.5 px high")
				checked += 1
	_expect(checked == 865,"The catalog silhouette check visits all 865 piece/orientation combinations")
	print("Bridge tray silhouettes at ",safe.size.x," px: ",checked)


func _check_pixel_clearance(board: Control, width: int) -> void:
	var layout: Dictionary = board.layout
	var left := 12.0 if width == 320 else 20.0
	var right := width-left
	for key in ["goal","well","feedback","tray","bar"]:
		var box: Rect2 = layout[key]
		_expect(box.position.x == left and box.end.x == right,"Five containers share both exterior axes")
	var rim := Layout.well_rim(layout)
	var track: Rect2 = layout.track
	var s: float = 13.0 if layout.compact else 14.0
	var ear_half := Layout.instrument_width(layout)*0.5-rim*0.5
	var font: Font = board.art.get("_font")
	for title in ["整体","上层","下层"]:
		var glyph := CanvasText.ink_bounds(font,title,21).size/2.0
		_expect(Layout.TRACK_RISE+Layout.TRACK_LABEL_OFFSET-s/2-glyph.y/2 >= 4.0,
			"Observation thumb clears all three visible label tops")
		_expect(ear_half-track.size.x/2-glyph.x/2 >= 10.0,
			"Observation endpoint labels clear the brass ear")
	var plaque: Rect2 = layout.plaque
	var net: Rect2 = board.art.plaque_net(plaque)
	var badge := CanvasText.ink_bounds(font,"待装构件 · 3件",21 if width == 320 else 25).size/2.0
	_expect(net.size.x-badge.x >= 8.0,"Plaque text stays inside both pin edges")


func _check_route_badges(board: Control) -> void:
	var yaw: float = board.yaw
	var pitch: float = board.pitch
	var area := Layout.route_badge_area(board.layout)
	var down: Rect2 = board.layout.down
	var up: Rect2 = board.layout.up
	var landing := down.merge(up).grow_individual(38,0,0,0)
	var valid := true
	for angle in range(0,360,5):
		for tilt: float in [0.18,0.505,1.0]:
			board.yaw = deg_to_rad(angle)
			board.pitch = tilt
			var camera = board.camera()
			var faces: Array[Dictionary] = board.art.board_faces(board,camera)
			var badges: Array[Dictionary] = board.art.route_badges(board,camera,faces)
			if badges.size() != 2:
				valid = false
				continue
			var a: Rect2 = badges[0].box
			var b: Rect2 = badges[1].box
			valid = valid and not a.intersects(b)
			for badge in badges:
				var box: Rect2 = badge.box
				var route_point := Vector3(0,1.5,2) if badge.upper else Vector3(1.5,3,0)
				valid = valid and area.encloses(box) and not landing.intersects(box)
				valid = valid and camera.project(route_point).is_equal_approx(badge.anchor)
				var points := PackedVector2Array([box.position,Vector2(box.end.x,box.position.y),
					box.end,Vector2(box.position.x,box.end.y)])
				for face in faces:
					valid = valid and Geometry2D.intersect_polygons(points,face.points).is_empty()
	board.yaw = yaw
	board.pitch = pitch
	_expect(valid,"Both projected route badges stay clear of brass, controls, and pick faces through the orbit")
	_expect(is_equal_approx(board.art.route_badge_alpha(0.0,true),0.85)
		and is_equal_approx(board.art.route_badge_alpha(1.0,true),0.98)
		and is_equal_approx(board.art.route_badge_alpha(1.0,false),0.32)
		and is_equal_approx(board.art.route_badge_alpha(-1.0,false),0.98)
		and is_equal_approx(board.art.route_badge_alpha(-1.0,true),0.32),"Route badge opacity follows the observed layer")


func _check_tray_letter_fades(board: Control) -> void:
	board.set_reduced_motion(false)
	board._select("B")
	var tweens: Dictionary = board.get("_tweens")
	var fade: Tween = tweens["tray-letter-B"]
	fade.pause()
	fade.custom_step(0.05)
	var midway: float = board.tray_letter_alpha("B")
	_expect(midway > 0.0 and midway < 1.0,
		"Selection has an intermediate letter alpha at both sizes")
	fade.custom_step(0.05)
	_expect(is_equal_approx(board.tray_letter_alpha("B"),0.0)
		and board.tray_letter_alpha("C") == 1.0,"The selected letter reaches its target in 0.10 s")
	board._select("")
	fade = tweens["tray-letter-B"]
	fade.pause()
	fade.custom_step(0.025)
	_expect(board.tray_letter_alpha("B") > 0.0,"Deselecting starts to restore the letter immediately")
	fade.custom_step(0.075)
	board.set_reduced_motion(true)
	_expect(is_equal_approx(board.tray_letter_alpha("B"),1.0),"The released letter is fully visible")


func _check_hint_panels(board: Control) -> void:
	board.clear_hint()
	var assisted_before: bool = board.attempt.assisted
	board.show_hint()
	_expect(board.hint == 1 and board.attempt.assisted == assisted_before,"First-layer diagnosis preserves assistance status")
	_expect(board.hint_data.kind in ["place","adjust","ready_trial"],"Current first-six boards provide live guidance")
	for stage in [1,2]:
		if stage == 2:
			board.next_hint()
		var hint: Dictionary = board.art.hint_layout(board)
		var box: Rect2 = hint.box
		var plaque: Rect2 = board.layout.plaque
		var action: Rect2 = hint.action_plate
		var net: Rect2 = board.art.feedback_net(box)
		_expect(plaque.position.y-box.end.y >= 6 and hint.text_left >= net.position.x
			and action.end.x <= net.end.x and hint.text_left+hint.text_width+8 <= action.position.x,
			"Hint text, action and plaque reserve distinct areas beyond the proportional pin caps")
		_expect(hint.lines.size()*hint.row_gap+12 <= box.size.y+0.01,"Hint uses the measured row height")
		for line: String in hint.lines:
			var ink := CanvasText.width(board.art.get("_font"),line,hint.point_size,2.0)
			_expect(ink <= hint.text_width+0.01,"Measured hint wrapping keeps each line inside its column")
		if stage == 2 and board.hint_data.kind == "place":
			_expect(board.attempt.assisted and not board.art.hint_ghost_faces(board,board.camera()).is_empty(),
				"Effective second layer records assistance and draws actual voxel faces")
			var id: String = board.hint_piece_id()
			_expect(id in board.tray_ids(board.page),"Hint brings its pending piece onto the visible tray page")
			var step: Dictionary = board.hint_data.duplicate(true)
			_expect(board.attempt.place(id,step.pose,step.turn),"Concrete guidance is a legal current-board placement")
			board._changed()
			_expect(board.hint == 0 and board.hint_data.is_empty()
				and board.art.hint_ghost_faces(board,board.camera()).is_empty(),"A valid edit clears text, focus and ghost")
			board.undo()
	board.clear_hint()
	board.show_hint()
	board.next_hint()
	board.next_hint()
	_expect(board.hint == 0 and board.hint_data.is_empty(),"Two-layer hint closes without a third stage")
	board.show_hint()
	board.show_hint()
	_expect(board.hint == 0,"Toolbar hint toggles the open drawer closed")
	# Unknown/budget-limited results and a ready-to-trial reminder disclose no move.
	board.attempt.assisted = false
	board.hint = 1
	board.hint_data = {"kind":"unknown"}
	var stable: float = board.hint_focus_strength()
	board.ambient += 0.9
	_expect(is_equal_approx(board.hint_focus_strength(),stable),"Reduced motion keeps all hint focus marks steady")
	board.clear_hint()


func _check_board_clearance(board: Control) -> void:
	var track: Rect2 = board.layout.track
	var glyph_bottom := track.get_center().y+Layout.TRACK_LABEL_OFFSET+6.5
	for turn in 16:
		board.yaw = turn*TAU/16
		for elevation in [0.18,0.505,1.0]:
			board.pitch = elevation
			var camera = board.camera()
			for face: Dictionary in board.art.board_faces(board,camera):
				for point: Vector2 in face.points:
					_expect(point.y >= glyph_bottom+8.0,
						"Full B04 bridge remains 8 px from observation labels through every angle")
	board.yaw = PI/4
	board.pitch = 0.505


func _tap_target(view: SubViewport, board: Control, key: String) -> void:
	_tap(view,board.target(key).get_global_rect().get_center())


func _tap(view: SubViewport, point: Vector2) -> void:
	HomeTest.mouse(view,point,true)
	HomeTest.mouse(view,point,false)


func _move(view: SubViewport, point: Vector2) -> void:
	var event := InputEventMouseMotion.new()
	event.position = point
	event.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(event,true)


func _drag(view: SubViewport, from: Vector2, to: Vector2) -> void:
	HomeTest.mouse(view,from,true)
	_move(view,to)
	HomeTest.mouse(view,to,false)


func _touch(view: SubViewport, index: int, point: Vector2, pressed: bool, canceled := false) -> void:
	var event := InputEventScreenTouch.new()
	event.index = index
	event.position = point
	event.pressed = pressed
	event.canceled = canceled
	view.push_input(event,true)


func _touch_move(view: SubViewport, index: int, point: Vector2) -> void:
	var event := InputEventScreenDrag.new()
	event.index = index
	event.position = point
	view.push_input(event,true)


func _check_click_feedback() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390,844)
	root.add_child(view)
	var board: Control = load("res://scenes/bridge-workshop/bridge_board.tscn").instantiate()
	view.add_child(board)
	board.set_reduced_motion(true)
	board.begin(Attempt.open("",1))
	board.fit(Rect2(0,0,390,844))
	var clicks: Array = []
	var cues: Array = []
	board.ui_click_requested.connect(func(): clicks.append(true))
	board.motion.cue_played.connect(func(id: String): cues.append(id))
	for on_tray in [true,false]:
		board.begin(Attempt.open("",1))
		if not on_tray:
			board.attempt.place("B",Vector3i(2,1,0))
		var edge := _piece_edge(board,on_tray,"B")
		_expect(edge.size() == 2,"Find a visible outer piece edge for cancellation")
		if edge.size() != 2:
			continue
		var history: int = board.attempt.history.size()
		var turns: Dictionary = board.attempt.turns.duplicate()
		_drag(view,board.canvas_point(edge[0]),board.canvas_point(edge[1]))
		_expect(board.selected.is_empty() and board.attempt.history.size() == history and board.attempt.turns == turns
			and clicks.is_empty() and cues.is_empty(),"Short movement outside the same piece cancels selection/rotation silently")
		HomeTest.mouse(view,board.canvas_point(edge[0]),true)
		var canceled := InputEventMouseButton.new()
		canceled.button_index = MOUSE_BUTTON_LEFT
		canceled.position = board.canvas_point(edge[0])
		canceled.canceled = true
		view.push_input(canceled,true)
		_expect(board.selected.is_empty() and board.attempt.history.size() == history and board.attempt.turns == turns
			and clicks.is_empty() and cues.is_empty(),"Canceled real mouse release never selects or rotates a piece")
	board.begin(Attempt.open("",1))
	_tap_target(view,board,"Hint")
	_expect(clicks.size() == 1 and board.hint == 1,"Hint activation requests one common click")
	var hint_point: Vector2 = board.target("Hint").get_global_rect().get_center()
	_drag(view,hint_point,Vector2(389,0))
	_expect(clicks.size() == 1,"Dragging outside cancels the button silently")
	_tap_target(view,board,"HintMore")
	_expect(clicks.size() == 2 and board.hint == 2,"Next hint requests one click")
	_tap_target(view,board,"Upper")
	_tap_target(view,board,"Upper")
	_expect(cues == ["bridge_layer"] and clicks.size() == 2,"Changed layer keeps only its dedicated sound even with reduced motion")
	_tap_target(view,board,"Undo")
	_expect(clicks.size() == 2,"Disabled empty undo is silent")
	board.set_sound_enabled(false)
	_tap_target(view,board,"Hint")
	_tap_target(view,board,"Lower")
	_expect(clicks.size() == 2 and cues.size() == 1,"Mute suppresses both generic and dedicated feedback")
	board.set_sound_enabled(true)
	board.set_active(false)
	board.target("Hint").pressed.emit()
	_expect(clicks.size() == 2,"Covered board rejects even a stale button activation")
	board.set_active(true)
	board.begin(Attempt.open("",1))
	var tray: Rect2 = board.tray_slot(0,1)
	_tap(view,board.canvas_point(tray.get_center()))
	_expect(clicks.size() == 3,"Selecting a tray piece requests one click")
	_tap_target(view,board,"Rotate")
	_expect(clicks.size() == 3 and cues.size() == 1,"Invariant rotation produces no false success sound")
	board.attempt.place("B",Vector3i(2,1,0))
	board._refresh()
	_tap_target(view,board,"Undo")
	_expect(clicks.size() == 4,"Successful undo requests one click")
	board.begin(Attempt.open("",1))
	board.request_back()
	_expect(clicks.size() == 4,"Programmatic return remains silent")
	board.begin(Attempt.open("",1))
	_tap_target(view,board,"Back")
	board.target("Back").pressed.emit()
	_expect(clicks.size() == 5,"User return clicks once and repeated return is silent")
	board.begin(Attempt.open("",1))
	board.set_reduced_motion(false)
	board.motion.set_process(false)
	var before := cues.size()
	_tap_target(view,board,"Trial")
	_expect(clicks.size() == 5 and cues.size() == before + 1 and cues.back() == "bridge_truck_go", "Trial uses the existing immediate vehicle cue without generic stacking")
	board.target("Hint").pressed.emit()
	_expect(clicks.size() == 5,"Theatre blocks hidden edit controls")
	board.motion.stop()
	board.set_reduced_motion(true)
	board._refresh()
	_tap_target(view,board,"Trial")
	_expect(clicks.size() == 6,"Reduced trial still acknowledges the user once")
	board.begin(Attempt.open("",1))
	var finger: Vector2 = board.canvas_point(board.tray_slot(0,1).get_center())
	_touch(view,0,finger,true)
	_touch_move(view,0,finger-Vector2(0,25))
	var layer_point: Vector2 = board.target("Upper").get_global_rect().get_center()
	before = cues.size()
	_touch(view,1,layer_point,true)
	_expect(board.drop_layer == 0 and cues.size() == before,"Secondary layer press waits for release")
	_touch_move(view,1,Vector2(389,0))
	_touch(view,1,Vector2(389,0),false)
	_expect(board.drop_layer == 0 and cues.size() == before,"Dragging secondary layer touch out cancels silently")
	_touch(view,1,layer_point,true)
	_touch(view,1,layer_point,false,true)
	_expect(board.drop_layer == 0 and cues.size() == before,"System-canceled secondary layer touch stays silent")
	_touch(view,1,layer_point,true)
	_touch(view,1,layer_point,false)
	_expect(board.drop_layer == 1 and cues.size() == before + 1,"Confirmed secondary layer touch emits only one dedicated cue")
	_touch(view,0,finger-Vector2(0,25),false,true)
	var path := "/tmp/bridge-click-%d" % OS.get_process_id()
	var a: Attempt = Attempt.open(path,1)
	for action: Dictionary in Fixtures.audit("bridge",1).witness:
		match action.type:
			"place": a.place(action.id,Vector3i(action.x,action.y,action.z))
			"rotate": a.rotate(action.id,action.axis)
	board.begin(a)
	DirAccess.make_dir_absolute(a._path+".tmp")
	_tap_target(view,board,"Trial")
	_expect(clicks.size() == 7 and board.completion_pending_save(),"Rejected completion save acknowledges user without ceremony")
	_tap_target(view,board,"RetrySave")
	_expect(clicks.size() == 8,"Refused save retry acknowledges one user attempt")
	DirAccess.remove_absolute(a._path+".tmp")
	board.set_reduced_motion(false)
	before = cues.size()
	_tap_target(view,board,"RetrySave")
	_expect(clicks.size() == 8 and cues.size() == before + 1,"Successful save retry uses immediate ceremony cue without stacking")
	board.motion._process(0.2)
	board._refresh()
	_tap_target(view,board,"Skip")
	_expect(clicks.size() == 9,"Successful skip clicks once")
	_tap_target(view,board,"Return")
	_expect(clicks.size() == 9,"Skip guard blocks premature return silently")
	board.motion._process(0.151)
	board._refresh()
	_tap_target(view,board,"Return")
	board.target("Return").pressed.emit()
	_expect(clicks.size() == 10,"Settled result return clicks once")
	board.receipt_save_failed()
	_tap_target(view,board,"Return")
	_expect(clicks.size() == 11,"Refused receipt return remains retryable with one click")
	DirAccess.remove_absolute(a._path)
	_expect(await AudioTest.free_and_wait(view), "Bridge audio drains after leaving the board")


func _piece_edge(board: Control, on_tray: bool, id: String) -> Array[Vector2]:
	var faces: Array = board.art.tray_faces(board,0) if on_tray else board.art.board_faces(board,board.camera())
	for face: Dictionary in faces:
		if face.id != id or (not on_tray and face.normal.z != 0):
			continue
		var points: PackedVector2Array = face.points
		var center := Vector2.ZERO
		for point in points:
			center += point / points.size()
		for i in points.size():
			var middle := (points[i] + points[(i+1)%points.size()]) * 0.5
			var outward := (middle-center).normalized() * 2.0
			var inside := middle-outward
			var outside := middle+outward
			if BridgeProjection.hit(faces,inside).get("id","") == id and BridgeProjection.hit(faces,outside).get("id","") != id:
				return [inside,outside]
	return []


func _check_tray_rotation_contract(view: SubViewport, board: Control, safe: Rect2) -> void:
	board.begin(Attempt.open("",2))
	board.fit(safe)
	board.set_reduced_motion(true)
	var id: String = board.pending()[0]
	var initial: int = board.attempt.turns[id]
	var side := TrayFixture.face_point(board,id,true,Vector3i(1,0,0))
	_expect(side != Vector2.INF,"B02 exposes a tray side for real input")
	if side != Vector2.INF:
		_tap(view,board.canvas_point(side))
		_expect(board.selected == id and board.attempt.turns[id] == initial,"First side tap only selects")
	for step in 5:
		var next: int = board.attempt.rotated_turn(id,"Z")
		if step % 2 == 0:
			_tap_target(view,board,"Rotate")
		else:
			side = TrayFixture.face_point(board,id,true,Vector3i(1,0,0))
			_expect(side != Vector2.INF,"Rotated tray side stays selectable")
			if side != Vector2.INF:
				_tap(view,board.canvas_point(side))
		_expect(board.attempt.turns[id] == next and not board.is_turned()
			and not board.target("Straighten").visible,"Repeated tray side and button taps share fixed Z and retain the single knob")
	for piece in ["A","B","C"]:
		board.begin(Attempt.open("",29))
		board.fit(safe)
		TrayFixture.select_tray(board,piece)
		for quarter in 4:
			_expect(not board.is_turned() and not board.target("Straighten").visible,
				"B29 %s authored Z orbit %d remains a single knob" % [piece,quarter])
			_tap_target(view,board,"Rotate")
	for entry in [{"id":"A","count":1},{"id":"A","count":2},{"id":"B","count":1},{"id":"C","count":1}]:
		board.begin(Attempt.open("",29))
		board.fit(safe)
		id = entry.id
		_expect(TrayFixture.flip_on_board(board,id,entry.count),"B29 %s can legally flip +X on the workbench %d times" % [id,entry.count])
		_expect(TrayFixture.return_to_tray(board,id),"Flipped %s returns through the real pointer drag" % id)
		_expect(TrayFixture.select_tray(board,id),"Returned piece remains selectable")
		var expanded: bool = id != "A" or entry.count == 2
		_expect(board.is_turned() == expanded and board.target("Straighten").visible == expanded,
			"B29 A needs two +X turns; B and C need one")
		_check_rotation_geometry(board,id,expanded)
		if not expanded:
			continue
		var turned: int = board.attempt.turns[id]
		var anchor: Rect2 = board.rotate_rect()
		_tap_target(view,board,"Straighten")
		_expect(board.selected == id and board.attempt.turns[id] == board.attempt.level.initial.turns[id]
			and not board.is_turned() and board.split_alpha == 0.0 and board.rotate_rect() == anchor,
			"Straighten restores exact authored turn, selection, and fixed main target")
		_tap_target(view,board,"Undo")
		_expect(board.attempt.turns[id] == turned and not board.attempt.poses.has(id),"Undo restores the returned flipped orientation")
		TrayFixture.select_tray(board,id)
		var finger: Vector2 = board.canvas_point(board.tray_slot(board.pending().find(id),board.pending().size()).get_center())
		HomeTest.mouse(view,finger,true)
		_move(view,finger-Vector2(0,25))
		_expect(board.held_id == id and not board.target("Rotate").visible and not board.target("Straighten").visible
			and board.tray_letter_alpha(id) == 0.0 and board.tray_caption_alpha() == 1.0,
			"Lifting hides the capsule and letter while restoring the caption")
		_expect(board.pending().size() == 3,"Held tray piece remains counted before placement")
		_move(view,finger)
		HomeTest.mouse(view,finger,false)
		_expect(board.held_id.is_empty() and board.tray_letter_alpha(id) == 1.0,
			"Returning a lifted piece to its slot restores its letter")
		for neighbor in ["A","B","C"]:
			_expect(board.tray_letter_alpha(neighbor) == 1.0,"All letters are restored after returning to slot")
	board.begin(Attempt.open("",29))
	board.fit(safe)
	_expect(TrayFixture.flip_on_board(board,"C",1) and TrayFixture.return_to_tray(board,"C"),"Prepare a legal flipped C for transition sampling")
	board.set_reduced_motion(false)
	TrayFixture.select_tray(board,"C")
	var anchor: Rect2 = board.rotate_rect()
	_step_tray_tweens(board,0.05)
	_expect(board.rotate_alpha > 0.0 and board.rotate_alpha < 1.0
		and board.split_alpha > 0.0 and board.split_alpha < 1.0
		and board.tray_caption_alpha() > 0.0 and board.tray_caption_alpha() < 1.0,
		"Normal motion exposes intermediate capsule, split and caption opacity")
	_expect(board.rotate_rect() == anchor,"Opening the split keeps the main target fixed")
	_step_tray_tweens(board,0.3)
	_expect(board.rotate_alpha == 1.0 and board.split_alpha == 1.0
		and board.tray_caption_alpha() == 0.0,"Selection transition reaches the full split state")
	_tap_target(view,board,"Straighten")
	_step_tray_tweens(board,0.05)
	_expect(board.split_alpha > 0.0 and board.split_alpha < 1.0 and board.rotate_rect() == anchor,
		"Straighten collapses the secondary cell without shifting the main target")
	_step_tray_tweens(board,0.3)
	_expect(board.split_alpha == 0.0 and board.rotate_alpha == 1.0 and board.selected == "C",
		"Collapse ends in the selected single knob state")
	board._select("")
	_step_tray_tweens(board,0.3)
	_expect(board.tray_caption_alpha() == 1.0 and board.tray_letter_alpha("C") == 1.0,
		"Deselect restores the instruction and letter")
	board.set_reduced_motion(true)


func _step_tray_tweens(board: Control, seconds: float) -> void:
	var tweens: Dictionary = board.get("_tweens")
	for tween: Tween in tweens.values():
		if tween.is_valid():
			tween.pause()
			tween.custom_step(seconds)
	board._refresh()


func _check_rotation_geometry(board: Control, id: String, expanded: bool) -> void:
	var main: Rect2 = board.rotate_rect()
	var extra: Rect2 = board.straighten_rect()
	var ids: Array = board.pending()
	var slot: Rect2 = board.tray_slot(ids.find(id),ids.size())
	_expect(main.size == Vector2(44,44) and is_equal_approx(main.get_center().x,slot.get_center().x),
		"Main target remains 44 square under the selected component axis")
	_expect(board.target("Undo").position.y-main.end.y >= 7.99,"Capsule leaves at least 8 px to the toolbar target")
	_expect(not main.intersects(slot),"Grab region ends before the capsule touch region")
	for key in (["Rotate","Straighten"] if expanded else ["Rotate"]):
		var hit: Rect2 = board.target(key).get_rect()
		_expect(hit.is_equal_approx(main if key == "Rotate" else extra),
			"Actual %s target matches its advertised capsule cell" % key)
		_expect(hit.position.x >= board.layout.tray.position.x and hit.end.x <= board.layout.tray.end.x,
			"%s/%s hit remains inside both horizontal tray edges" % [id,key])
		for toolbar in ["Undo","Hint","Trial"]:
			var tool: Rect2 = board.target(toolbar).get_rect()
			_expect(tool.position.y-hit.end.y >= 7.99 and not hit.intersects(tool),
				"%s/%s keeps 8 px clearance from the complete %s target" % [id,key,toolbar])
	if expanded:
		_expect(extra.size == Vector2(48,44) and extra.position.y == main.position.y
			and (extra.end.x == main.position.x if id == "C" else extra.position.x == main.end.x),
			"C expands left; A and B expand right with adjacent full-size targets")
	_expect(board.tray_letter_alpha(id) == 0.0 and board.tray_caption_alpha() == 0.0,
		"Both phone sizes hide selected lettering and tray instruction")
	for neighbor in ids:
		if neighbor != id:
			_expect(board.tray_letter_alpha(neighbor) == 1.0,"Neighboring component letters remain visible")
	for neighbor in ids:
		var faces: Array[Dictionary] = []
		for face: Dictionary in board.art.tray_faces(board,0):
			if face.id == neighbor:
				faces.append(face)
		var body: Rect2 = board.art._face_bounds(faces)
		_expect(is_equal_approx(body.get_center().y,board.layout.tray_body_y),"All body silhouettes retain the shared midline")
		if board.layout.compact:
			_expect(body.size.y >= 34.5 and body.size.y <= 35.5 and main.position.y-body.end.y >= 3.0,
				"Compact silhouette stays legible at 35 px and clears the capsule by 3 px")
