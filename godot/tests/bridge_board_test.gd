extends SceneTree

const Boot := preload("res://app/boot.tscn")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Layout := preload("res://scenes/bridge-workshop/bridge_layout.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const HomeTest := preload("res://tests/home_interaction_test.gd")

var _errors: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _expect(condition: bool, description: String) -> void:
	if not condition:
		_errors.append(description)


func _run() -> void:
	for size in [Vector2i(320,568),Vector2i(390,844)]:
		await _check_phone(size)
	for failure in _errors:
		printerr("FAIL: ",failure)
	if _errors.is_empty():
		print("PASS: bridge Home/map B01–B04, picking/drop/orbit/slider/turn/undo/guide, paging, completion guard and receipt")
	quit(0 if _errors.is_empty() else 1)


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
	var home: Control = boot.get_node("Stage/Home")
	_tap(view,home.get_global_transform() * Vector2(351,570))
	var route: Control = boot.get_node_or_null("StationRoute")
	if route == null:
		_expect(false,"Home station 3 should open the bridge map")
		view.queue_free()
		return
	_expect(route.level_state(1) == &"current" and route.level_state(2) == &"locked","B02 starts locked")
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
	_check_pixel_clearance(board,pixels.x)
	_check_route_badges(board)
	_check_tray_letter_fades(board,safe_bottom > 0)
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
	_expect(board.tray_letter_alpha("B") == (0.0 if safe_bottom else 1.0)
		and board.tray_letter_alpha("A") == 1.0,"Reduced motion only hides the selected compact tray letter")
	var rotate: Rect2 = board.rotate_rect()
	_expect(rotate.size == Vector2(44,44) and rotate.position.y - tray.end.y >= 8
		and board.layout.tools[0].position.y - rotate.end.y >= (8 if safe_bottom else 12),"Rotation clearances")
	_tap_target(view,board,"Rotate")
	# B01's upright domino is invariant under a vertical rotation. Exercise a
	# differing orientation by tapping an actual tray side instead.
	if not board.is_turned():
		var sides: Array = board.art.tray_faces(board,0)
		for face: Dictionary in sides:
			if face.normal.z != 0:
				continue
			var points: PackedVector2Array = face.points
			_tap(view,board.canvas_point((points[0]+points[2])*0.5))
			if board.is_turned():
				break
	_expect(board.is_turned() and board.target("Straighten").visible,"A side turns along its actual normal")
	_tap_target(view,board,"Straighten")
	_expect(not board.is_turned(),"Straighten restores the authored orientation")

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
	for expected in [2,3]:
		_tap_target(view,board,"HintMore")
		_expect(board.hint == expected,"Hint can advance on demand")
	_tap_target(view,board,"Settings")
	var menu: Control = boot.get_node("SettingsPanel")
	_expect(menu.visible and not board.editable(),"Shared menu blocks board")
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
	_tap_target(view,board,"Back")
	_expect(route.visible and receipts.is_empty(),"Ordinary return emits no receipt")

	for number in range(1,5):
		_tap(view,route.level_center(number))
		board.fit(safe)
		_expect(board.visible and board.attempt.level.id == "bridge:%02d" % number,"Enter each sequential level")
		_check_hint_panels(board)
		for action: Dictionary in board.attempt.level.witness:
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
		_tap_target(view,board,"Return")
		_expect(route.visible and receipts.size() == number and receipts[-1].firstClear,
			"Completed board emits exactly one first-clear receipt")
		board.request_return()
		_expect(receipts.size() == number,"Repeated return cannot dispatch again")
	_expect(route.level_state(5) == &"locked","B05 is outside the playable slice")
	var restored: Attempt = Attempt.open(boot.bridge_save_path,4)
	_expect(restored.completed and restored.receipt_consumed,"Cold open preserves clear and consumed receipt")

	_tap(view,route.level_center(4))
	board.fit(safe)
	_expect(board.editable() and board.attempt.cleared and not board.attempt.completed,
		"Acknowledged clear can be replayed")
	var attempt: Attempt = board.attempt
	var b_slot: Rect2 = board.tray_slot(1,3)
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
	for extra in ["D","E","F"]:
		attempt.level.pieces[extra] = attempt.level.pieces.A
		attempt.orientations[extra] = attempt.orientations.A
		attempt.turns[extra] = 0
	var tray_center: Vector2 = board.canvas_point(board.layout.tray.get_center())
	_drag(view,tray_center,tray_center-Vector2(76,0))
	_expect(board.page_count() == 2 and board.page == 1 and board.tray_ids(1) == ["D","E","F"],
		"Six-piece tray swipes to the next three slots")
	view.queue_free()
	await process_frame
	for n in range(1,5):
		DirAccess.remove_absolute(id + ".slice.b%02d.cfg" % n)
	DirAccess.remove_absolute(id + ".prefs")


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


func _check_tray_letter_fades(board: Control, compact: bool) -> void:
	board.set_reduced_motion(false)
	board._select("B")
	var tweens: Dictionary = board.get("_tweens")
	var fade: Tween = tweens["tray-letter-B"]
	fade.pause()
	fade.custom_step(0.05)
	var midway: float = board.tray_letter_alpha("B")
	_expect((midway > 0.0 and midway < 1.0) if compact else midway == 1.0,
		"Only the compact selection fades and it has an intermediate alpha")
	fade.custom_step(0.05)
	_expect(is_equal_approx(board.tray_letter_alpha("B"),0.0 if compact else 1.0)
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
	for stage in [1,2,3]:
		board.hint = stage
		var hint: Dictionary = board.art.hint_layout(board)
		var box: Rect2 = hint.box
		var plaque: Rect2 = board.layout.plaque
		var action: Rect2 = hint.action_plate
		_expect(plaque.position.y-box.end.y >= 6 and hint.text_left-box.position.x >= 28
			and box.end.x-action.end.x >= 28 and hint.text_left+hint.text_width+8 <= action.position.x,
			"Hint text, action and plaque reserve distinct padded areas")
		_expect(hint.lines.size()*hint.row_gap+12 <= box.size.y+0.01,"Hint uses the measured row height")
		if stage == 3 and not board.layout.compact and str(board.attempt.level.id) == "bridge:01":
			_expect(hint.lines == PackedStringArray(["把 B 对准下层第 3 列、第 2 行"]),
				"390 B01 step three fits in one measured line")
		for line: String in hint.lines:
			var ink := CanvasText.width(board.art.get("_font"),line,hint.point_size,2.0)
			_expect(ink <= hint.text_width+0.01,"Measured hint wrapping keeps each line inside its column")
	board.hint = 0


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
