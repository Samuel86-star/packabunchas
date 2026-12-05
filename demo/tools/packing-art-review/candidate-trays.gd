extends SceneTree
## Independent editable artboard: no Board scene, Attempt, gameplay or screenshots.
const Art = preload("res://scenes/packing/packing_board_art.gd")
const Text = preload("res://shared/canvas_text.gd")
const FONT = preload("res://assets/star-journal.ttf")
const DISPLAY = preload("res://assets/storybook-display.ttf")
const CATALOG = preload("res://assets/packing-route/catalog.tres")
var records: Array = []
var failures: Array[String] = []
func _initialize() -> void: call_deferred("_run")
func check(ok: bool, message: String) -> void:
	if not ok: failures.append(message)
func _shape(piece: Dictionary) -> Array[Vector2i]:
	var cells: Array[Vector2i] = []
	for raw in piece.cells:
		var point := Vector2i(raw[0], raw[1])
		for turn in int(piece.initialRotation): point = Vector2i(-point.y, point.x)
		cells.append(point)
	var low := cells[0]
	for point in cells: low = low.min(point)
	for i in cells.size(): cells[i] -= low
	return cells
func _ink(copy: String, unit: float, points := 12.0, font: Font = FONT) -> Rect2:
	var ink := Text.ink_bounds(font,copy,maxi(24,roundi(points*unit*2)))
	return Rect2(ink.position/2,ink.size/2)
func _text(canvas: CanvasItem, copy: String, at: Vector2, unit: float, points := 12.0, ink := Color("#493721"), font: Font = FONT) -> void:
	var pixels := maxi(24,roundi(points*unit*2))
	canvas.draw_set_transform(at,0,Vector2.ONE*0.5)
	canvas.draw_string(font,-Text.ink_bounds(font,copy,pixels).get_center(),copy,HORIZONTAL_ALIGNMENT_LEFT,-1,pixels,ink)
	canvas.draw_set_transform(Vector2.ZERO)
func _model(state: Dictionary, viewport: Vector2i, height: float, max_edge: float, top: float) -> Dictionary:
	var unit := viewport.x / 390.0
	var width := viewport.x - 28*unit
	var box := Rect2(14*unit,top,width,height)
	var paper := Art.pocket_paper_bounds(box)
	var level: Dictionary = CATALOG.data.boards[int(state.level)-1]
	var roster: Array = level.pieces.filter(func(p):return not p.get("locked",false))
	var page_count := maxi(1,ceili(state.waiting.size()/3.0))
	var paged := roster.size()>3
	var slot_width := paper.size.x/3.0
	var bodies: Array = []
	for i in roster.size():
		var piece: Dictionary = roster[i]
		if piece.id not in state.waiting: continue
		var cells := _shape(piece)
		var extent := Vector2i.ONE
		for cell in cells: extent=extent.max(cell+Vector2i.ONE)
		var first := i-i%3
		var occupied := 0
		var position := 0
		for candidate in range(first,mini(first+3,roster.size())):
			if roster[candidate].id not in state.waiting: continue
			if candidate==i: position=occupied
			occupied+=1
		var cell_size := minf(36*unit,minf((slot_width-8*unit)/extent.x,max_edge/maxf(extent.x,extent.y)))
		var center := Vector2(paper.position.x+(paper.size.x-slot_width*occupied)/2+(position+0.5)*slot_width,paper.get_center().y)
		bodies.append({"piece":piece,"cells":cells,"cell":cell_size,"page":i/3,
			"rect":Rect2(center-Vector2(extent)*cell_size/2,Vector2(extent)*cell_size)})
	var copy := "" if state.waiting.is_empty() else ("- 拖伙伴登船，横滑翻页 -" if page_count>1 else "- 拖伙伴登船 -")
	var ink := _ink(copy,unit)
	var footer := Rect2(Vector2(paper.get_center().x-ink.size.x/2,paper.end.y-8*unit-ink.size.y),ink.size)
	var dots: Array[Vector2] = []
	if page_count>1:
		for i in page_count: dots.append(Vector2(paper.end.x-(14+(page_count-1-i)*14)*unit,paper.position.y+14*unit))
	var rotation := Rect2()
	var anchor := Vector2.ZERO
	for item in bodies:
		if item.piece.id!=state.get("selected","") or item.page!=state.page or item.piece.get("heavy",false): continue
		var body: Rect2 = item.rect
		anchor = Vector2(body.get_center().x, body.position.y)
		var half := maxf(22.0, 22.0 * unit)
		rotation = Rect2(anchor - Vector2(half, 2 * half + 2 * unit), Vector2.ONE * half * 2)
		check(not rotation.intersects(footer.grow(maxf(8, 8 * unit))), state.key + ": rotation clears instruction")
		check(rotation.has_area(),state.key+": selected rotation fits")
	for item in bodies:
		check(absf(item.rect.get_center().y-paper.get_center().y)<0.001,state.key+": body centre")
	for page in page_count:
		var group: Array = bodies.filter(func(item):return item.page==page)
		var first_center := paper.position.x+(paper.size.x-slot_width*group.size())/2+slot_width/2
		for i in group.size():
			check(absf(group[i].rect.get_center().x-(first_center+i*slot_width))<0.001,state.key+": group centred in paper thirds")
	for dot in dots:
		check(paper.grow(-8).encloses(Rect2(dot-Vector2.ONE*3.5*unit,Vector2.ONE*7*unit)),state.key+": whole page ring inside paper")
	if not copy.is_empty(): check(paper.encloses(footer),state.key+": full instruction fits")
	return {"state":state,"unit":unit,"box":box,"paper":paper,"bodies":bodies,"copy":copy,"footer":footer,"dots":dots,"rotation":rotation,"anchor":anchor}
func _paint(canvas: CanvasItem, data: Dictionary) -> void:
	var u: float = data.unit
	Art.draw_pocket(canvas,data.box)
	_text(canvas,"候船口袋 · %d 位"%data.state.waiting.size(),Art.pocket_plaque_bounds(data.box).get_center(),u,14)
	if data.copy.is_empty():
		_text(canvas,"全员就位",data.paper.get_center(),u,21,Color("#493721"),DISPLAY)
	else:
		_text(canvas,data.copy,data.footer.get_center(),u,12,Color("#79583f"))
	for i in data.dots.size(): canvas.draw_circle(data.dots[i],3*u,Color("#805832"),i==int(data.state.page),-1 if i==int(data.state.page) else u,true)
	for item in data.bodies:
		if item.page!=data.state.page: continue
		Art.draw_partner(canvas,item.rect.position,item.cells,item.cell,item.piece,item.piece.id==data.state.get("selected",""),1.0,int(data.state.level)==1)
	if not data.rotation.has_area(): return
	var at: Vector2 = Vector2(data.anchor.x, data.rotation.end.y - 15 * u)
	var link: Vector2 = data.anchor-at
	canvas.draw_line(at+link.normalized()*15*u,data.anchor,Color("#d6ac75"),1.5*u,true)
	canvas.draw_circle(at+Vector2(0,2)*u,15*u,Color("#512d1980"),true,-1,true)
	canvas.draw_circle(at,15*u,Color("#b58d59"),true,-1,true)
	canvas.draw_circle(at,13.5*u,Color("#354d46"),true,-1,true)
	for path in [[Vector2(-4,-2),Vector2(-2,-5),Vector2(1,-6),Vector2(4,-5),Vector2(6,-2),Vector2(6,1)],
		[Vector2(3,-0.5),Vector2(6,2),Vector2(8.5,-1)],
		[Vector2(-7,1),Vector2(-2,1),Vector2(-2,6),Vector2(-7,6),Vector2(-7,1)]]:
		var points:=PackedVector2Array();var shadow:=PackedVector2Array()
		for p in path: points.append(at+p*u);shadow.append(at+(p+Vector2(0,1))*u)
		canvas.draw_polyline(shadow,Color("#543122b3"),2.8*u,true)
		canvas.draw_polyline(points,Color("#f4d398"),1.8*u,true)
func _peek(canvas: CanvasItem,data: Dictionary,clip: Rect2) -> void:
	var seen := {}
	for item in data.bodies:
		var side: int = item.page-int(data.state.page)
		if side==0 or absi(side)>1 or seen.has(side): continue
		seen[side]=true
		var at: Vector2=item.rect.position-clip.position
		at.x=clip.size.x-5*data.unit if side>0 else 5*data.unit-item.rect.size.x
		Art.draw_partner(canvas,at,item.cells,item.cell,item.piece,false,0.72,int(data.state.level)==1)
func _run() -> void:
	var args := OS.get_cmdline_user_args()
	assert(args.size()==2,"candidate-trays.gd -- <editable-spec.json> <temporary-artboards>")
	var spec: Dictionary=JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	assert(spec.kind=="independent-static-artboard")
	DirAccess.make_dir_recursive_absolute(args[1])
	for k in spec.viewports.size():
		var phone:=Vector2i(spec.viewports[k][0],spec.viewports[k][1])
		for state in spec.states:
			var data:=_model(state,phone,spec.frameHeights[k] * phone.x / 390.0,spec.silhouetteMaxEdges[k] * phone.x / 390.0,spec.paperTopInArtboard)
			var logical:=Vector2i(phone.x,int(ceil(spec.frameHeights[k] * phone.x / 390.0))+32)
			var view:=SubViewport.new();view.size=logical*2;view.size_2d_override=logical;view.size_2d_override_stretch=true
			view.transparent_bg=true;view.render_target_update_mode=SubViewport.UPDATE_ALWAYS;root.add_child(view)
			var canvas:=Node2D.new();view.add_child(canvas);canvas.draw.connect(_paint.bind(canvas,data))
			var clip:=Control.new();clip.position=data.paper.position+Vector2(2,0)*data.unit;clip.size=data.paper.size-Vector2(4,0)*data.unit;clip.clip_contents=true
			view.add_child(clip);var neighbor:=Node2D.new();clip.add_child(neighbor);neighbor.draw.connect(_peek.bind(neighbor,data,clip.get_rect()))
			await process_frame;RenderingServer.force_draw(false);RenderingServer.force_sync()
			var image:=view.get_texture().get_image();var name:="%s-%d.png"%[state.key,phone.x]
			check(image.save_png(args[1].path_join(name))==OK,"export "+name)
			records.append({"file":name,"phone":[phone.x,phone.y],"paper":str(data.paper),"paperCenterY":data.paper.get_center().y,"rotation":str(data.rotation),"caption":state.title})
			view.queue_free();await process_frame
	var report:=FileAccess.open(args[1].path_join("artboards.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify({"kind":spec.kind,"source":"editable spec + production textures and drawing functions; no gameplay scene","frames":records,"failures":failures},"  "))
	for failure in failures:printerr(failure)
	print("Independent packing artboards: ",records.size()," frames, ",failures.size()," failures")
	quit(0 if failures.is_empty() else 1)
