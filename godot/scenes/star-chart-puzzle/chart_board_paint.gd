extends RefCounted
## Presentation of the approved art, independent of input and save mutations.

const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const EDGE := Color("#655847")
const VEIL := Color(0.058, 0.094, 0.11, 0.62)
const RUST := Color("#b85642")

var _screen: Control
var _a: Art


func _init(screen: Control) -> void:
	_screen = screen
	_a = _screen.art


func lamp(canvas: CanvasItem) -> void:
	if _screen.layout.is_empty():
		return
	var boxes := _lamp_boxes()
	var body: Rect2 = boxes[0]
	var glow: Rect2 = boxes[1]
	var capsule: Rect2 = boxes[2]
	var opacity: float = _screen.motion.lamp_alpha() + 0.04
	if capsule.has_area() and capsule.intersects(glow):
		var overlap := glow.intersection(capsule)
		_light_region(canvas, glow, Rect2(glow.position, Vector2(glow.size.x, overlap.position.y - glow.position.y)), opacity)
		_light_region(canvas, glow, Rect2(glow.position.x, overlap.end.y, glow.size.x, glow.end.y - overlap.end.y), opacity)
		_light_region(canvas, glow, Rect2(glow.position.x, overlap.position.y, overlap.position.x - glow.position.x, overlap.size.y), opacity)
		_light_region(canvas, glow, Rect2(overlap.end.x, overlap.position.y, glow.end.x - overlap.end.x, overlap.size.y), opacity)
	else:
		_light_region(canvas, glow, glow, opacity)
	_a.plate(canvas, "lamp_body", body)
	# Park at the approved static lamp brightness, with the wick following the same curve.
	_a.plate(canvas, "lamp_wick", body, 1.0, Color(1, 1, 1, opacity))


func _lamp_boxes() -> Array[Rect2]:
	var pos: Dictionary = _a.background.lamp.placementLogical[
		"320x568" if _screen.layout.compact else "390x844"]
	var capsule: Rect2 = _screen.local_capsule()
	var width := float(pos.visibleWidthLogical)
	var k := width / float(_a.background.lamp.bodyAndWickTexelSize[0])
	var end: float = capsule.position.x - float(pos.capsuleClearanceLogical) if capsule.has_area() else float(_screen.layout.view.x) - float(pos.rightInsetLogical)
	var body := Rect2(end - width, float(pos.topLogical), width, float(_a.background.lamp.bodyAndWickTexelSize[1]) * k)
	var socket := Vector2(_a.background.lamp.socketNormalized[0], _a.background.lamp.socketNormalized[1])
	var attach := Vector2(_a.background.lamp.woodLightSocketPx[0], _a.background.lamp.woodLightSocketPx[1])
	var light := _a.texture("desk_lamp_glow")
	var spread := Vector2(1.18, 1.10) * k
	var glow := Rect2(body.position + body.size * socket - attach * spread, Vector2(light.get_size()) * spread)
	return [body, glow, capsule]


func _light_region(canvas: CanvasItem, glow: Rect2, region: Rect2, alpha: float) -> void:
	var dst := glow.intersection(region)
	if not dst.has_area():
		return
	var light := _a.texture("desk_lamp_glow")
	var ratio := Vector2(light.get_size()) / glow.size
	var source := Rect2((dst.position - glow.position) * ratio, dst.size * ratio)
	canvas.draw_texture_rect_region(light, dst, source, Color(1,1,1,alpha), false, true)


func draw(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var attempt = _screen.attempt
	var opacity: float = _screen.motion.edit_alpha() if attempt.completed else 1.0
	if opacity > 0.001:
		_tray(canvas, opacity, 36 * (1 - opacity))
		_tools(canvas, opacity, 36 * (1 - opacity))
	if attempt.completed:
		_result(canvas)
	if not attempt.completed or _screen.motion.goal_alpha() >= 1.0:
		_goal(canvas)
	if not attempt.completed:
		_navigation(canvas)
	if not _screen.travel.is_empty() and _screen.travel.kind != "settle":
		var f: Dictionary = _screen.travel
		_a.piece(canvas, f.id, f.center, f.unit, f.angle, 1.0, EDGE, 1.1, Rect2(), true)
	if not _screen.drag_id.is_empty():
		var id: String = _screen.drag_id
		var at: Vector2 = _screen.drag_center
		var angle := PI * 0.5 * float(attempt.turns[id])
		var top: float = _screen.layout.goal.end.y + 1
		var clip := Rect2(0, top, _screen.layout.view.x, _screen.layout.view.y - top)
		var crosses: bool = at.y - _screen.drag_unit * 0.72 < top
		var tray: Rect2 = _screen.layout.tray
		if not tray.has_point(at):
			_a.piece(canvas,id,at,_screen.drag_unit,angle,1.0,EDGE,1.0,clip if crosses else Rect2(),
				true,_screen.drag_shadow_drop())
	if _screen.overlays > 0:
		_reference(canvas, _screen.overlays)


func ceremony_goal(canvas: CanvasItem) -> void:
	if _screen.attempt != null and _screen.attempt.completed and not _screen.layout.is_empty():
		var alpha: float = _screen.motion.goal_alpha()
		if alpha > 0.0 and alpha < 1.0:
			_goal(canvas)


func ceremony_nav(canvas: CanvasItem) -> void:
	if _screen.attempt != null and _screen.attempt.completed and not _screen.layout.is_empty():
		_navigation(canvas)


func _navigation(canvas: CanvasItem) -> void:
	NavKeys.paint(canvas, _screen.target("Back"), _screen.target("Settings"), 1.0, 38.0)


func _goal(canvas: CanvasItem) -> void:
	var l: Dictionary = _screen.layout
	var attempt = _screen.attempt
	var box: Rect2 = l.goal
	var thumb: Rect2 = l.thumb
	_a.shadow(canvas,box,8,.56,2)
	_a.plate(canvas,"goal_paper_card",box,0.5)
	var glow: Rect2 = _lamp_boxes()[1]
	_light_region(canvas,glow,Rect2(box.position,Vector2(box.size.x,2)),.40)
	_light_region(canvas,glow,Rect2(box.end.x-2,box.position.y+2,2,box.size.y-2),.32)
	var hint: bool = _screen.hint_expanded()
	var answer: Dictionary = attempt.hint_answer()
	var teaching: bool = _screen.teaching
	if hint and not answer.is_empty():
		_a.plate(canvas,"paper_small_button",thumb,.37)
		_a.piece(canvas,answer.id,thumb.position+thumb.size*Vector2(.5,.39),24 if l.compact else 27,0.0)
		_a.ink(canvas,"0°",Rect2(thumb.position.x,thumb.end.y-12,thumb.size.x,11),9,Color("#264e48"))
	else:
		var src := Vector2(_a.picture.get_size())
		var square := minf(src.x, src.y)
		var area := Rect2((src-Vector2.ONE*square)*Vector2(.62,.30),Vector2.ONE*square)
		canvas.draw_texture_rect_region(_a.picture, thumb.grow(-2), area, Color.WHITE, false, true)
		_frame(canvas,thumb,2)
		var badge_height := 15.0 if l.compact else 16.0
		var plaque := Rect2(thumb.position.x+1,thumb.end.y-badge_height-1,thumb.size.x-2,badge_height)
		_a.plate(canvas,"return_teal_idle",plaque,.135)
		_a.ink(canvas,"查看",plaque,11,Color("#fff1d6"),false,false,true)
	var left := thumb.end.x + 8
	var count_w := (46.0 if l.compact else 56.0) if teaching or hint else (56.0 if l.compact else 68.0)
	var count_x := box.end.x - count_w - 7
	if teaching or _screen.hint_action_visible():
		count_x = l.teach_skip.position.x-count_w-5
	elif hint:
		count_x = l.teach_hide.position.x-count_w-5
	canvas.draw_line(Vector2(count_x-2,box.position.y+8),Vector2(count_x-2,box.end.y-8),Color("#c3a77d"),0.6,true)
	var room := count_x - left - 7
	var copy_box := Rect2(left, box.position.y, room, box.size.y)
	var count_box := Rect2(count_x, box.position.y, count_w, box.size.y)
	_a.ink_stack(canvas, count_box, [
		{"copy": "已拼合", "size": 9 if l.compact else 10, "color": Art.MUTED, "count": true},
		{"copy": "%d/%d" % [attempt.placed.size(), attempt.puzzle.pieces.size()],
			"size": 20 if l.compact else 25, "color": Art.INK, "count": true},
	], 3.0)
	if teaching:
		var body_size := 10.5 if l.compact else 12.0
		_a.ink_stack(canvas, copy_box, [
			{"copy": "拼合星图", "size": 15 if l.compact else 17, "color": Art.INK, "strong": true},
			{"copy": "拖一片进图框", "size": body_size, "color": Art.MUTED},
			{"copy": "放错回原位", "size": body_size, "color": Art.MUTED},
		], 3.0, true)
		_paper_button(canvas,l.teach_skip,"跳过","SkipTeaching")
		_paper_button(canvas,l.teach_hide,"收起","HideNote")
	elif hint:
		_hint(canvas,box,left,room,answer)
	else:
		var title := "第%d关 · %s" % [int(attempt.puzzle.globalNo),str(attempt.puzzle.title)]
		_a.ink_stack(canvas, copy_box, [
			{"copy": title, "size": 15 if l.compact else 17, "color": Art.INK, "strong": true},
			{"copy": "拼合星图", "size": 11 if l.compact else 12, "color": Art.MUTED},
		], 5.0, true)


func _hint(canvas: CanvasItem, box: Rect2, x: float, width: float, answer: Dictionary) -> void:
	var attempt = _screen.attempt
	var l: Dictionary = _screen.layout
	var level: int = attempt.hint.layer
	var copy := ""
	var title := ["观察","关系","具体一步"][level-1] as String
	var at: float = box.position.y + (1.0 - _screen.hint_phase) * 2.0
	var alpha: float = _screen.hint_phase
	if level < 3:
		var p: Dictionary = attempt.piece(attempt.hint.target)
		copy = str(p.clues[level-1])
	elif not answer.is_empty():
		copy = "朝向已正确" if answer.remainingTurns == 0 else "顺转 %d 次" % answer.remainingTurns
	else:
		copy = "目标在第 %d 页" % attempt.hint_page() if attempt.hint_page() != attempt.page else "可主动显示一步"
	_a.ink(canvas,"第%d层 · %s" % [level,title],Rect2(x,at+5,width,18),13 if l.compact else 15,Color(Color("#275955"),alpha),true)
	var lines := _wrap(canvas,copy,width,9.5 if l.compact else 11.0)
	var center_y := 31 if lines.size() == 1 else 24
	for i in lines.size():
		_a.ink(canvas,lines[i],Rect2(x,at+center_y+i*11,width,11),9.5 if l.compact else 11,
			Color(Art.INK,alpha),true)
	if _screen.hint_action_visible():
		_paper_button(canvas,l.teach_skip,_screen.hint_action_copy(),"HintAction")
	_paper_button(canvas,l.teach_hide,"收起","HideNote")


func _wrap(canvas: CanvasItem, copy: String, width: float, size: float) -> Array[String]:
	if _a.ink_width(canvas,copy,size)<=width:
		return [copy]
	var stop := copy.length()-1
	while stop>1 and _a.ink_width(canvas,copy.left(stop),size)>width:
		stop-=1
	return [copy.left(stop),copy.substr(stop)]


func _paper_button(canvas: CanvasItem, box: Rect2, label: String, key: String, alpha := 1.0) -> void:
	var down: bool = _screen.target(key).is_pressed()
	var shade := .90 if down else 1.0
	var moved := Rect2(box.position+Vector2(0,1 if down else 0),box.size)
	_a.plate(canvas,"paper_small_button",moved,.4,Color(shade,shade,shade,alpha))
	_a.ink(canvas,label,moved,12,Color(Art.INK,alpha))


func _frame(canvas: CanvasItem, box: Rect2, rim: float) -> void:
	_a.frame(canvas,box,rim)


func curtain(canvas: CanvasItem) -> void:
	var amount: float = _screen.motion.stage_alpha()
	if amount <= 0.0 or _screen.layout.is_empty():
		return
	var view: Vector2 = _screen.layout.view
	canvas.draw_rect(Rect2(-view, view * 3.0), Color(1, 1, 1, amount))


func _stage() -> Rect2:
	var l: Dictionary = _screen.layout
	var top: float = l.menu.end.y + 2.0
	return Rect2(0, top, l.view.x, l.view.y - l.safe_bottom - top)


func instruments(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and _screen.motion.playing:
		_screen.motion.paint_instruments(canvas, _posed(_screen.layout.board_outer), _stage())


func burst_light(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and _screen.motion.playing:
		_screen.motion.paint_burst_light(canvas, _posed(_screen.layout.board_outer).get_center(), _stage())


func dust(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and _screen.motion.theatre_active():
		var l: Dictionary = _screen.layout
		_screen.motion.paint_front(canvas, _posed(l.board_outer), _posed(l.board), _stage(), _screen.finish_marks)


func _posed(box: Rect2) -> Rect2:
	var frame: Rect2 = _screen.layout.board_outer
	var pivot := frame.get_center()
	var focus: float = _screen.motion.frame_focus()
	var stage := _stage()
	var optical_center := Vector2(stage.get_center().x, stage.position.y + stage.size.y * 0.45)
	var center := pivot.lerp(optical_center, focus) + Vector2(_screen.motion.frame_offset())
	var scale: float = _screen.motion.frame_scale()
	return Rect2(center + (box.position - pivot) * scale, box.size * scale)


func frame_shadow(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty():
		var lift: float = _screen.motion.frame_focus()
		_a.shadow(canvas, _posed(_screen.layout.board_outer), 7, 0.82 - lift * 0.24, 3 + roundi(6.0 * lift))


func board(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var a = _screen.attempt
	var l: Dictionary = _screen.layout
	var box := _posed(l.board)
	var outer := _posed(l.board_outer)
	var unit: float = float(l.cell) * _screen.motion.frame_scale()
	var last: Vector2i = _screen.last_cell
	if a.completed and _screen.motion.clean_picture_visible():
		var light: float = _screen.motion.picture_light()
		canvas.draw_texture_rect(_a.picture, box, false, Color(light, light, light))
		if _screen.motion.playing and last.x >= 0:
			_seams(canvas, box, unit, last, false)
	else:
		for p in a.puzzle.pieces:
			var id: String = p.id
			var coord := Vector2(float(p.col) + 0.5, float(p.row) + 0.5)
			var at := box.position + coord * unit
			if id not in a.placed:
				var pts := _a.trace(id,at,unit)
				Art.line(canvas,_a.trace(id,at+Vector2(.65,.85),unit),Color(.32,.14,.055,.21),3.5)
				Art.line(canvas,_a.trace(id,at+Vector2(.70,1.10),unit),Color(1,.78,.47,.58),1.1)
				Art.line(canvas,pts,Color(.30,.13,.055,.72),1.45)
			elif a.completed and Vector2i(int(p.col), int(p.row)) == last:
				var side: float = unit * _screen.motion.last_piece_scale()
				_a.piece(canvas, id, at, side, 0.0, 1.0, EDGE, .65, box if side > unit else Rect2())
			elif _screen.travel.get("id","") == id and _screen.travel.get("kind","") == "settle":
				_a.piece(canvas,id,at,_screen.travel.unit,0.0,1.0,EDGE,.65,
					box if _screen.travel.unit>unit else Rect2())
			else:
				_a.piece(canvas,id,at,unit,0.0,1.0,Color(.33,.18,.09,.60),.65)
	if a.completed:
		_screen.motion.paint_picture(canvas, box, _screen.finish_marks)
	elif last.x>=0 and _screen.snap_alpha>0:
		_shared_seam_glow(canvas,last,unit,_screen.snap_alpha)
	if not _screen.fixed_flash.is_empty() and _screen.fixed_alpha>0:
		var id: String = _screen.fixed_flash
		Art.line(canvas,_a.trace(id,_screen.cell_center(_screen.piece_cell(id)),unit),Color(Art.GOLD,.18*_screen.fixed_alpha),2)
	var result: Dictionary = a.hint_answer()
	if not result.is_empty():
		Art.dash(canvas,_a.trace(result.id,_screen.cell_center(Vector2i(result.col,result.row)),unit),
			Color(Art.HINT,_screen.hint_marks_alpha),true)
	if not _screen.drag_id.is_empty() and _screen.preview.x>=0:
		var hint := Color(.40,.35,.28,.74*_screen.preview_alpha)
		var placed_at: Vector2 = _screen.cell_center(_screen.preview)
		# One neutral outline for any candidate cell, including occupied and wrong turns.
		for p in a.puzzle.pieces:
			if Vector2i(int(p.col),int(p.row)) == _screen.preview:
				Art.dash(canvas,_a.trace(p.id,placed_at,unit),hint)
				break
	if _screen.rejected_alpha>0 and _screen.rejected_cell.x>=0:
		var id: String = a.selected
		if not id.is_empty():
			Art.dash(canvas,_a.trace(id,_screen.cell_center(_screen.rejected_cell),unit),Color(RUST,.65*_screen.rejected_alpha))
	_frame(canvas,outer,box.position.x-outer.position.x)
	# The lamp catches the top-right bevel while the paper remains matte.
	var rim: float = box.position.x - outer.position.x
	var gleam := Rect2(outer.end.x - minf(118, outer.size.x * .55), outer.position.y,
		minf(118, outer.size.x * .55), rim)
	canvas.draw_texture_rect(_a.texture("chart_route_ribbon"), gleam, false, Color(1, .88, .61, .27))
	if a.completed and _screen.motion.playing:
		_screen.motion.paint_trim(canvas, outer, _stage())


func weld(canvas: CanvasItem) -> void:
	if _screen.layout.is_empty() or not _screen.motion.playing or not _screen.motion.clean_picture_visible():
		return
	var last: Vector2i = _screen.last_cell
	if last.x < 0:
		return
	_seams(canvas, _posed(_screen.layout.board), _screen.layout.cell * _screen.motion.frame_scale(), last, true)


func _seams(canvas: CanvasItem, box: Rect2, unit: float, last: Vector2i, light: bool) -> void:
	var puzzle: Dictionary = _screen.attempt.puzzle
	for piece in puzzle.pieces:
		var cell := Vector2i(int(piece.col), int(piece.row))
		for edge in [1, 2]:
			var next := cell + (Vector2i.RIGHT if edge == 1 else Vector2i.DOWN)
			if next.x >= int(puzzle.cols) or next.y >= int(puzzle.rows):
				continue
			var a := absi(cell.x - last.x) + absi(cell.y - last.y)
			var b := absi(next.x - last.x) + absi(next.y - last.y)
			var t: float = _screen.motion.weld_phase(mini(a, b))
			if t >= 1.0 or (light and t < 0.0):
				continue
			var at := box.position + (Vector2(cell) + Vector2.ONE * 0.5) * unit
			var points := _a.seam(piece.id, edge, at, unit)
			if not light:
				canvas.draw_polyline(points, Color(.24, .11, .046, .39 * (1.0 - smoothstep(0.25, 1.0, t))), 1.2, true)
				continue
			var heat := smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.29, 0.92, t))
			var clip := box.grow(-9)
			for i in points.size():
				points[i] = points[i].clamp(clip.position, clip.end)
			canvas.draw_polyline(points, Color(1.0, .43, .09, .34 * heat), 16.0, true)
			canvas.draw_polyline(points, Color(1.0, .57, .19, .26 * heat), 8.0, true)
			var from := clampi(floori((t * 1.32 - 0.42) * points.size()), 0, points.size() - 2)
			var to := clampi(ceili((t * 1.32 + 0.35) * points.size()), from + 2, points.size())
			canvas.draw_polyline(points.slice(from, to), Color(1.0, .87, .56, .87 * heat), 3.5, true)


func _shared_seam_glow(canvas: CanvasItem, cell: Vector2i, unit: float, alpha: float) -> void:
	var a = _screen.attempt
	var id := ""
	for known in a.placed:
		if _screen.piece_cell(known)==cell:
			id=known
			break
	if id.is_empty():
		return
	var at: Vector2 = _screen.cell_center(cell)
	var pts := _a.trace(id,at,unit)
	for i in pts.size():
		var p := pts[i]
		var q := pts[(i+1)%pts.size()]
		var direction := (p+q)*.5-at
		var neighbor := Vector2i(signi(roundi(direction.x)),0) if absf(direction.x)>absf(direction.y) else Vector2i(0,signi(roundi(direction.y)))
		for known in a.placed:
			if _screen.piece_cell(known)==cell+neighbor:
				canvas.draw_line(p,q,Color(Art.GOLD,.38*alpha),2,true)
				break


func _tray(canvas: CanvasItem, opacity: float, down: float) -> void:
	var l: Dictionary = _screen.layout
	var a = _screen.attempt
	var shift := Vector2(0,down)
	var box := _move(l.tray,shift)
	var color := Color(1,1,1,opacity)
	var clip := Rect2(box.position+Vector2(12,8),box.size-Vector2(24,16))
	_a.shadow(canvas,box,11,.66*opacity,2)
	_a.plate(canvas,"tray_linen_inlay",box,.5,color)
	var answer: Dictionary = a.hint_answer()
	var slide: float = _screen.tray_shift
	if absf(slide)>.05:
		for page in range(maxi(1,a.page-1),mini(a.page_count(),a.page+1)+1):
			var ids: Array[String] = a.page_pieces(page)
			for i in ids.size():
				var at: Vector2 = l.slots[i].get_center()+shift+Vector2(slide+(page-a.page)*box.size.x,0)
				if at.x>clip.position.x-l.piece_unit and at.x<clip.end.x+l.piece_unit:
					_a.piece(canvas,ids[i],at,l.piece_unit,PI*.5*float(a.turns[ids[i]]),opacity,
						EDGE,.65,clip)
	else:
		for peek in _screen.peeks():
			var band := _move(peek.rect,shift).intersection(clip)
			var x := band.end.x-.56*float(l.piece_unit) if peek.direction<0 else band.position.x+.56*float(l.piece_unit)
			_a.piece(canvas,peek.id,Vector2(x,band.get_center().y),l.piece_unit,PI*.5*float(a.turns[peek.id]),
				.53*opacity,EDGE,.6,band)
		var ids: Array[String] = a.page_pieces()
		for i in ids.size():
			var id := ids[i]
			var at: Vector2 = l.slots[i].get_center()+shift
			var returning: bool = _screen.travel.get("id","")==id and _screen.travel.get("kind","")!="settle"
			if _screen.drag_id==id or returning:
				canvas.draw_colored_polygon(_a.trace(id,at,l.piece_unit,PI*.5*float(a.turns[id])),Color(.42,.31,.22,.18*opacity))
				continue
			var rotating: bool = _screen.spin_id==id
			var angle: float = _screen.spin_angle if rotating else PI*.5*float(a.turns[id])
			var side: float = float(l.piece_unit)*(_screen.spin_scale if rotating else 1.0)
			var is_moving: bool = _screen.moved_tray.has(id)
			if is_moving:
				var motion: Dictionary = _screen.moved_tray[id]
				at=motion.start.lerp(at,motion.t)
			var selected: bool = id==a.selected
			var hinted: bool = answer.get("id","")==id
			var edge := Art.COPPER if selected and not hinted else EDGE
			if selected and not hinted:
				Art.line(canvas,_a.trace(id,at,side,angle),Color(Art.GOLD,.45*opacity),4.0)
			_a.piece(canvas,id,at,side,angle,opacity,edge,2.0 if selected and not hinted else .75,
				clip if is_moving else Rect2(),true)
			if hinted:
				Art.dash(canvas,_a.trace(id,at,side,angle),Color(Art.HINT,_screen.hint_marks_alpha),true)
	if not _screen.drag_id.is_empty() and box.has_point(_screen.drag_center):
		var id: String = _screen.drag_id
		_a.piece(canvas,id,_screen.drag_center,_screen.drag_unit,PI*.5*float(a.turns[id]),opacity,EDGE,1.0,
			clip,true,_screen.drag_shadow_drop())
	_a.plate(canvas,"tray_box_frame",box,.5,color)
	_dots(canvas,shift,opacity)
	var plaque := _move(l.plaque,shift)
	_a.shadow(canvas,plaque,4,.43*opacity,1)
	_a.plate(canvas,"tray_plaque_brass",plaque,.4 if l.compact else .5,color)
	_a.ink(canvas,"待拼 %d 片" % a.candidates().size(),plaque,11 if l.compact else 13,Color(Art.INK,opacity))
	var selection: int = _screen.slot(a.selected)
	var note: String = _screen.note
	if not a.completed:
		if not note.is_empty() or selection < 0 or _screen.tray_note_alpha > 0:
			var note_box := _move(l.note, shift)
			var quiet := note.is_empty()
			var note_alpha := opacity
			if quiet:
				note = "看图案与边缘 · 横滑切换" if a.page_count() > 1 else "看图案与边缘"
				if selection >= 0:
					note_alpha *= _screen.tray_note_alpha
			elif selection >= 0:
				note_box = Rect2(l.slots[(selection + 1) % 3].get_center().x - 35, note_box.position.y, 70, note_box.size.y)
			var ink := _a.ink(canvas, note, note_box, 10 if l.compact else 12, Color(Art.MUTED, note_alpha))
			if quiet and ink.has_area():
				var y := ink.get_center().y
				var left := Vector2(ink.position.x - 7.5, y)
				var right := Vector2(ink.end.x + 7.5, y)
				var tint := Color(Color("#8B6741"), 0.45 * note_alpha)
				canvas.draw_line(left - Vector2(18, 0), left, tint, 0.9, true)
				canvas.draw_line(right, right + Vector2(18, 0), tint, 0.9, true)
		if absf(slide) < .05 and _screen.drag_id.is_empty():
			if _screen.rotate_departure >= 0 and _screen.rotate_departure != selection and _screen.rotate_departure_alpha > 0:
				_rotate_knob(canvas, _screen.rotate_departure, 0, 0, _screen.rotate_departure_alpha)
			if selection >= 0 and _screen.travel.get("id","") != a.selected:
				_rotate_knob(canvas, selection, _screen.motion.rotation_offset(),
					_screen.pressed_depth.get("Rotate", 0.0), _screen.motion.rotation_alpha())


func _rotate_knob(canvas: CanvasItem, slot: int, offset: float, pressed: float, alpha: float) -> void:
	var l: Dictionary = _screen.layout
	var center: Vector2 = l.rotates[slot].get_center() + Vector2(0, offset + pressed)
	var extent := Vector2.ONE * float(l.rotate_d)
	var box := Rect2(center - extent * 0.5, extent)
	var shade := 1.0 - pressed * 0.10
	_a.plate(canvas, "rotate_enamel_idle", box, 1, Color(shade, shade, shade, alpha))
	if pressed > 0:
		_a.plate(canvas, "rotate_enamel_pressed", box, 1, Color(shade, shade, shade, alpha * pressed))


func _dots(canvas: CanvasItem, shift: Vector2, opacity: float) -> void:
	var a = _screen.attempt
	var l: Dictionary = _screen.layout
	var dots := Layout.dots(l,a.page_count())
	var radius := 2.35 if l.compact else 2.65
	for i in dots.size():
		var at := dots[i]+shift
		var current: bool = i==a.page-1
		canvas.draw_circle(at,radius,Color(Color("#926238"),opacity),true,-1,true)
		canvas.draw_circle(at,radius-.5,Color(Color("#254b48" if current else "#e2b680"),opacity),true,-1,true)
		if current:
			canvas.draw_circle(at+Vector2(-.7,-.85),.62,Color(Art.GOLD,opacity),true,-1,true)


func _tools(canvas: CanvasItem, opacity: float, down: float) -> void:
	var l: Dictionary = _screen.layout
	var shift := Vector2(0,down)
	var box := _move(l.bar,shift)
	var tint := Color(1,1,1,opacity)
	_a.shadow(canvas,box,10,.7*opacity,2)
	_a.plate(canvas,"leather-base",box,.4,tint,Art.SIGNAL,[28,28,28,28])
	for key in ["Undo","Hint"]:
		var lower: String = key.to_lower()
		var rect := _move(l[lower],shift)
		var on: float = _screen.undo_alpha if key == "Undo" else 1.0
		var pressed: float = _screen.pressed_depth.get(key, 0.0)
		rect.position.y += pressed
		var shade := .85 * (1.0 - pressed * .10)
		_a.plate(canvas,"leather-tool-disabled",rect,.30,Color(shade,shade,shade,opacity),Art.SIGNAL,[30,30,30,30])
		_a.plate(canvas,"leather-tool",rect,.30,Color(shade,shade,shade,opacity * on),Art.SIGNAL,[30,30,30,30])
		if pressed > 0:
			_a.plate(canvas,"leather-tool-pressed",rect,.30,Color(shade,shade,shade,opacity * pressed),Art.SIGNAL,[30,30,30,30])
		_a.group(canvas,"撤销" if key=="Undo" else "提示",rect,14 if l.compact else 16,
			Color(Color("#c4b7a6").lerp(Art.IVORY,on),opacity),"tool-"+lower,Color(1,1,1,opacity*lerpf(.65,1,on)))


func _reference(canvas: CanvasItem, alpha: float) -> void:
	var l: Dictionary = _screen.layout
	var full := Vector2(l.view)
	canvas.draw_rect(Rect2(-full,3.0*full),Color(VEIL,VEIL.a*alpha))
	var card: Rect2 = l.reference
	var ratio := .94+.06*alpha
	var scaled := Rect2(card.get_center() - card.size*ratio*.5,card.size*ratio)
	_a.shadow(canvas,scaled,10,.85*alpha,3)
	_a.plate(canvas,"reference_frame",scaled,.5,Color(1,1,1,alpha))
	var head := Rect2(scaled.position.x,scaled.position.y+12,scaled.size.x,34)
	_a.ink(canvas,"查看全图",head,19 if l.compact else 22,Color(Art.INK,alpha))
	_paper_button(canvas,_screen.close_reference_rect(),"收起","CloseReference",alpha)
	var inset := Rect2(scaled.position+Vector2(16,58),scaled.size-Vector2(32,104))
	var native := Vector2(_a.picture.get_size())
	var k := minf(inset.size.x/native.x,inset.size.y/native.y)
	var art := Rect2((inset.get_center()-native*k/2).floor(),(native*k).floor())
	_a.shadow(canvas,art.grow(5),4,.52*alpha,2)
	canvas.draw_texture_rect(_a.picture,art,false,Color(1,1,1,alpha))
	_a.plate(canvas,"chart_brass_frame",art.grow(5),5.0/14.0,Color(1,1,1,alpha))
	_a.ink(canvas,"免费 · 不限次数",Rect2(scaled.position.x+12,scaled.end.y-36,scaled.size.x-24,24),
		11 if l.compact else 13,Color(Art.MUTED,alpha))


func _result(canvas: CanvasItem) -> void:
	var l: Dictionary = _screen.layout
	var a = _screen.attempt
	var motion = _screen.motion
	var skip: float = motion.skip_alpha()
	if skip > 0.0:
		_paper_button(canvas, l.skip, "跳过", "Skip", skip * 0.86)
	var alpha: float = motion.card_alpha()
	if alpha<=0:
		return
	var base: Rect2 = l.receipt
	var scale: float = motion.card_scale()
	var card := Rect2(base.get_center() - base.size * scale * 0.5, base.size * scale)
	card.position.y += motion.card_impact()
	_a.shadow(canvas,card,9,.72*alpha,2)
	_a.plate(canvas,"complete_card",card,.5,Color(1,1,1,alpha))
	_a.ink(canvas,"航图已点亮",Rect2(card.position+Vector2(40,12),Vector2(card.size.x-80,29)),
		22 if l.compact else 25,Color(Art.INK,alpha))
	canvas.draw_line(Vector2(card.get_center().x-21,card.position.y+46),
		Vector2(card.get_center().x+21,card.position.y+46),Color(.58,.38,.19,.57*alpha),.65,true)
	var copy := "%s · 已拼合 %d/%d" % [str(a.puzzle.title),a.placed.size(),a.puzzle.pieces.size()]
	_a.ink(canvas,copy,Rect2(card.position+Vector2(42,50),Vector2(card.size.x-84,22)),12 if l.compact else 14,
		Color(Art.MUTED,alpha))
	var button_alpha: float = motion.return_alpha()
	var pressed: bool = _screen.target("Return").is_pressed()
	var box: Rect2 = l["return"]
	var seal_size := 48.0 if l.compact else 58.0
	if button_alpha <= 0.0:
		motion.paint_seal(canvas, card, box, _stage(), seal_size)
		return
	box.position.y+=1 if pressed else 0
	_a.shadow(canvas,box,10,.74*button_alpha,2)
	_a.plate(canvas,"return_teal_pressed" if pressed else "return_teal_idle",box,.5,Color(1,1,1,button_alpha))
	motion.paint_seal(canvas, card, box, _stage(), seal_size)
	_a.ink(canvas,"返回航线",box,16 if l.compact else 17,Color(Art.IVORY,button_alpha))


static func _move(box: Rect2, offset: Vector2) -> Rect2:
	return Rect2(box.position+offset,box.size)
