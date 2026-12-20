extends SceneTree
## Native scene contract and optional 2x captures; empty paths never touch player saves.
const Board = preload("res://scenes/packing/packing_board.tscn")
const Attempt = preload("res://scenes/packing/packing_attempt.gd")
const Art = preload("res://scenes/packing/packing_board_art.gd")
const Support = preload("res://tests/packing_test_support.gd")
const AudioTest = preload("res://tests/audio_test_support.gd")
const InputTest = preload("res://tests/home_interaction_test.gd")
var failures: Array[String] = []
var records: Array = []
var output := ""
var view: SubViewport
var board: Control
var logical: Vector2i
var reference_openings: Dictionary = {}
func _initialize() -> void: call_deferred("_run")
func check(ok: bool, label: String) -> void:
	if not ok: failures.append(label)
func open(state) -> void:
	board.begin(state)
	board.fit(Rect2(Vector2.ZERO, Vector2(logical)-Vector2(0,34)), logical.x / 390.0)
	board.set_active(true)
	board.set_reduced_motion(true)
func audit(label: String) -> void:
	var paper: Rect2 = Art.pocket_paper_bounds(board._pocket)
	var footer: Rect2 = board._pocket_footer()
	var grid: Rect2 = Art.layout(board._safe, board._unit, board.attempt.level, board._goal,
		board._tools, logical.y / float(logical.x) < 2.05).grid
	check(board._grid.is_equal_approx(grid), label+": existing board cells preserved")
	check(board._pocket.position.y > board._grid.end.y, label+": tray clears board")
	var compact := logical.y/float(logical.x)<2.05
	var expected_height: float = (184.0 if compact else 190.0)*board._unit
	check(absf(board._pocket.size.y-expected_height)<0.01,label+": pocket height follows layout unit")
	var actual_share: float = board._pocket.size.y/logical.y
	var baseline_share := ((184.0 if compact else 190.0)*(320.0 if compact else 390.0)/390.0)/(568.0 if compact else 844.0)
	check(absf(actual_share-baseline_share)<0.001,label+": pocket keeps the approved screen share")
	var expected_clip := Rect2(paper.position+Vector2(2,0)*board._unit,paper.size-Vector2(4,0)*board._unit)
	check(board._pocket_clip.position.is_equal_approx(expected_clip.position) and board._pocket_clip.size.is_equal_approx(expected_clip.size),label+": pocket clip follows final paper")
	check(board._slot_area.is_equal_approx(paper),label+": slot area follows final paper")
	if not board.attempt.is_full():
		check(paper.encloses(footer), label+": full instruction ink stays on paper")
		check(absf(footer.get_center().x-paper.get_center().x)<0.01,label+": hyphen group centered")
	for dot: Vector2 in board._pocket_dots():
		var ring := Rect2(dot-Vector2.ONE*3.5*board._unit,Vector2.ONE*7*board._unit)
		check(paper.grow(-7*board._unit).encloses(ring),label+": complete page ring inset")
		check(not Art.pocket_plaque_bounds(board._pocket).grow(6*board._unit).intersects(ring),label+": page ring clears plaque")
	var bodies := []
	var slot_centers: Array[float] = []
	var plaque := Art.pocket_plaque_bounds(board._pocket)
	var row_center: float = (plaque.end.y + paper.end.y) * 0.5 + board._unit
	for i in board._pocket_ids:
		if board.attempt.poses[i].x >= 0: continue
		var body: Rect2 = board.piece_bounds(i)
		check(absf(body.get_center().y-row_center)<0.01,label+": common row between knob and instruction")
		var extent: Vector2 = board._piece_extent(i)
		var cell: float = body.size.x / extent.x
		check(is_equal_approx(cell,body.size.y/extent.y),label+": square cells in every orientation")
		check(body.size.x<=paper.size.x/3-16*board._unit+0.01,label+": three slots clear each other and page peeks")
		if maxf(extent.x,extent.y) in [2.0,3.0,4.0]:
			check(maxf(body.size.x,body.size.y)>=60*board._unit-0.01,label+": short and long partners use available paper")
		if extent.x==3 and extent.y==1:
			check(cell>=24*board._unit,label+": horizontal strips use the full slot width")
		bodies.append({"piece":i,"rect":str(body),"size":body.size,"centerY":body.get_center().y})
		if board._piece_visible(i):
			slot_centers.append(body.get_center().x)
			check(not footer.grow(maxf(8,8*board._unit)).intersects(body),label+": body clears instruction")
	slot_centers.sort()
	var slot_width: float = paper.size.x / board.POCKET_PAGE_SIZE
	var first_center: float = paper.position.x+(paper.size.x-slot_width*slot_centers.size())/2+slot_width/2
	for i in slot_centers.size():
		check(absf(slot_centers[i]-(first_center+i*slot_width))<0.01,label+": current page group centered in fixed paper thirds: got="+str(slot_centers[i])+" expected="+str(first_center+i*slot_width)+" centers="+str(slot_centers)+" paper="+str(paper))
	if label=="p09-opening":
		var key := "compact" if compact else "long"
		if not reference_openings.has(key):
			reference_openings[key]={"unit":board._unit,"sizes":bodies.map(func(item):return item.size),
				"gap":board._pocket.position.y-board._grid.end.y}
		var reference: Dictionary = reference_openings[key]
		var factor: float = board._unit/reference.unit
		for i in bodies.size():
			var expected: Vector2 = reference.sizes[i]*factor
			check(bodies[i].size.is_equal_approx(expected),label+": partner bounds scale with layout unit")
		var expected_gap: float = reference.gap*factor
		check(absf(board._pocket.position.y-board._grid.end.y-expected_gap)<=maxf(2*board._unit,expected_gap*0.1),label+": ramp gap stays near the approved proportion")
	var rotate: Button = board.get_node("Rotate")
	if board._piece_visible(board.selected) and board.attempt.poses[board.selected].x < 0:
		var ordinary: bool = not board.attempt.level.pieces[board.selected].get("heavy", false)
		var formal_p01: bool = int(board.attempt.level.id) == 1 and board.attempt.level == Attempt.CATALOG.data.boards[0]
		var rotation_expected: bool = ordinary and not formal_p01
		check(rotate.visible == rotation_expected and rotate.disabled != rotation_expected,label+": ordinary waiting partners retain rotation except signed P01")
		if rotate.visible:
			check(rotate.visual_bounds.position.y>=plaque.end.y+3.9*board._unit,label+": disk leaves a gap below plaque")
			for dot in board._pocket_dots():
				check(not rotate.visual_bounds.grow(3.5*board._unit).has_point(dot),label+": knob clears page dots")
			check(rotate.size.x>=44*board._unit-0.0001 and rotate.size.y>=44*board._unit-0.0001,label+": full scaled rotation target")
			check(not footer.grow(maxf(8,8*board._unit)).intersects(rotate.get_rect()),label+": rotation clears full instruction")
			check(not board._grid.intersects(rotate.get_rect()),label+": rotation clears board")
			for key in ["Undo","Hint"]:
				check(not rotate.get_rect().intersects(board.get_node(key).get_rect()),label+": rotation clears "+key)
	records.append({"label":label,"size":[logical.x,logical.y],"paper":str(paper),"paperCenterY":paper.get_center().y,
		"frame":str(board._pocket),"footer":str(footer),"dots":str(board._pocket_dots()),"bodies":bodies,
		"grid":str(board._grid),"pocketGap":board._pocket.position.y-board._grid.end.y,
		"rotation":str(rotate.get_rect()) if rotate.visible else "hidden"})
func shot(label: String) -> void:
	audit(label)
	if output.is_empty(): return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null and image.get_size()==logical*2,label+": native 2x capture")
	if image:
		var file := "%s-%d.png"%[label,logical.x] if logical.x<720 else "%s-%dx%d.png"%[label,logical.x,logical.y]
		image.save_png(output.path_join(file))

func check_strip_rotation() -> void:
	open(Attempt.new("",5))
	board.set_reduced_motion(false)
	board.selected=2
	board._update_tools()
	var knob: Button=board.get_node("Rotate")
	var plaque := Art.pocket_plaque_bounds(board._pocket)
	for step in 4:
		var old: Rect2=board.piece_bounds(2)
		var at: Vector2=knob.visual_bounds.get_center()
		InputTest.mouse(view,at,true)
		InputTest.mouse(view,at,false)
		check(board.attempt.history.size()==step+1,"each strip click commits one turn")
		var next: Rect2=board.piece_bounds(2)
		for progress in [0.0,0.25,0.5,0.75,0.95]:
			board.feedback_progress=progress
			var disk: Rect2=knob.visual_bounds
			var extent: Vector2=board._pocket_turn_size(2)
			var painted:=Transform2D(PI*progress/2,next.get_center())*Rect2(-extent*0.5,extent)
			if progress==0.0:
				check(absf(disk.end.y+2*board._unit-old.position.y)<0.01,"knob starts above the previous pose")
			check(disk.position.y>plaque.end.y and knob.get_rect().encloses(disk),"rotating strip keeps a visible, reachable knob")
			check(disk.end.y<painted.position.y and painted.end.y<board._pocket_footer().position.y,"turning strip clears knob and footer")
		board.get_node("FeedbackMotion").advance(1.0)
		check(absf(knob.visual_bounds.end.y+2*board._unit-next.position.y)<0.01,"knob settles above the new pose")

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		output=args[0];DirAccess.make_dir_recursive_absolute(output)
	for dimensions in [Vector2i(320,568),Vector2i(390,844),Vector2i(720,1280),Vector2i(720,1560)]:
		logical=dimensions
		view=SubViewport.new();view.size=logical*2;view.size_2d_override=logical
		view.size_2d_override_stretch=true;view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
		root.add_child(view);board=Board.instantiate();view.add_child(board)
		check_strip_rotation()
		for id in range(1,31):
			open(Attempt.new("",id))
			audit("p%02d-opening"%id)
			for piece in board._pocket_ids:
				if board.attempt.poses[piece].x >= 0: continue
				board._page=board._pocket_slots.find(piece)/3
				for turn in 4:
					board.attempt.poses[piece].z=turn
					board.selected=piece;board._update_tools();audit("p%02d-piece%d-turn%d"%[id,piece,turn])
		for id in [1,9]:
			open(Attempt.new("",id));await shot("p%02d-opening"%id)
			board.selected=board._pocket_ids[1];board._update_tools();await shot("p%02d-selected"%id)
			if id != 1: board._rotate()
			board._clear_feedback();await shot("p%02d-after-rotate-request"%id)
			board._show_hint();await shot("p%02d-hint"%id)
		open(Support.legacy(8));await shot("legacy-p08-opening")
		board.selected=1;board._update_tools();await shot("legacy-p08-selected")
		board._turn_page(1);await shot("legacy-p08-page2")
		board.selected=3;board._update_tools();await shot("legacy-p08-page2-selected")
		var save_path := "/tmp/packing-candidate-empty-%d-%d.cfg" % [OS.get_process_id(), logical.x]
		open(Attempt.new(save_path,1))
		for step in Support.cases()[0].witness: check(Support.apply(board.attempt,step),"witness for empty pocket")
		board._update_tools();check(board._pocket_instruction().is_empty() and board._pocket_dots().is_empty(),"empty tray has no instructions or dots")
		await shot("p01-empty")
		check(board.attempt.persisted_clear,"empty pocket capture follows a durable completion")
		DirAccess.remove_absolute(save_path)
		open(Attempt.new("",9))
		await shot("p09-pointer-unified")
		check(board._pocket_instruction().contains("横滑翻页"),"mouse and touch share swipe guidance")
		check(not board.get_node("NextPage").visible and not board.get_node("PrevPage").visible,"unified paging hides desktop arrows")
		var first: int = board._pocket_ids[0]
		var bounds: Rect2 = board.piece_bounds(first)
		var point: Vector2 = bounds.position + (Vector2(board.attempt.shape(first,0)[0]) + Vector2.ONE*0.5) * bounds.size.x / board._piece_extent(first).x
		for pressed in [true,false]:
			var touch := InputEventScreenTouch.new()
			touch.position=point;touch.pressed=pressed;view.push_input(touch,true)
		check(board.selected==first,"touch selects in the unified layout")
		await process_frame
		check(board.selected==first,"unified paging preserves selection without a desktop reflow")
		var start := Vector2(board._pocket.get_center().x,board._pocket_footer().position.y-12*board._unit)
		var finish := start-Vector2(72,0)
		InputTest.mouse(view,start,true)
		var drag := InputEventMouseMotion.new()
		drag.position=finish;drag.relative=finish-start;drag.button_mask=MOUSE_BUTTON_MASK_LEFT
		view.push_input(drag,true)
		InputTest.mouse(view,finish,false)
		check(board._page==1,"mouse drag turns the same dotted page")
		await create_timer(0.24).timeout
		await shot("p09-pointer-page2")
		check(await AudioTest.free_and_wait(view), "Mixer releases tray rotation audio at " + str(logical))
	if not output.is_empty():
		var f=FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
		f.store_string(JSON.stringify({"host":"Godot 4.7.2 native","safeBottom":34,"states":records,"failures":failures},"  "))
	for failure in failures: printerr("FAIL ",failure)
	print("Packing candidate trays: ",records.size()," states, ",failures.size()," failures")
	quit(0 if failures.is_empty() else 1)
