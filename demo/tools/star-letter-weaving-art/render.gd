extends SceneTree
# Static art composition: no SignalBoard, player session, input, or save access.
const Art := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const EMBLEM := preload("res://assets/signal-play/envelope-emblem.jpg")
const BACK := preload("res://assets/packing-route/back.png")
const SETTINGS := preload("res://assets/settings.png")
var output := "art/concepts/star-letter-weaving/s01"

class Sheet extends Control:
	var art = Art.new()
	var compact := true
	var selected := ""
	var teaching := false
	var level: Dictionary
	func cells(id: String) -> Array:
		var result := []
		for i in 6:
			result.append({"x": i % 2, "y": floori(i / 2.0), "v": level.deck[id][i]})
		return result
	func _draw() -> void:
		var w := 320.0 if compact else 390.0
		var h := 568.0 if compact else 844.0
		var tray := Rect2(20,352,280,115) if compact else Rect2(12,588,366,143)
		var paper := Rect2(20,99,280,247) if compact else Rect2(12,141,366,441)
		var title := Rect2(20,47,280,45) if compact else Rect2(12,64,366,70)
		var footer := Rect2(20,473,280,54) if compact else Rect2(12,739,366,64)
		art.wood(self,Rect2(0,0,w,h))
		art.lamp(self, Rect2(w-65, -12, 62,62) if compact else Rect2(w-92,-17,87,87),title.position.y,0)
		draw_texture_rect(BACK,Rect2(22,9,29,29) if compact else Rect2(16,15,34,34),false)
		draw_texture_rect(SETTINGS,Rect2(60,9,29,29) if compact else Rect2(62,15,34,34),false)
		art.paper(self,title)
		var badge_size := 31.0 if compact else 47.0
		var badge := Rect2(title.position+Vector2(7.3,(title.size.y-badge_size)/2),Vector2.ONE*badge_size)
		Dialog.rounded(self,badge,Color("#906639"),Color("#9a6f43"),5,true)
		draw_texture_rect(EMBLEM,badge.grow(-1),false)
		var left := badge.end.x+(8 if compact else 10)
		var split := title.position.x+title.size.x*(0.66 if compact else 0.69)
		var cy := title.get_center().y
		var ts := 15 if compact else 22
		var ds := 10 if compact else 13
		while ts>9 and art.ink_width("S01 · 两对图案，一道缝",ts,2,true)>split-left-5: ts-=1
		art.ink(self,"S01 · 两对图案，一道缝",Vector2(left,cy-(ds+(3 if compact else 5))*0.5),ts,Art.INK,false,true)
		var detail_y := cy+(ts+(3 if compact else 5))*0.5
		if teaching:
			var tag := Rect2(left,detail_y-(5.5 if compact else 7),24 if compact else 31,11 if compact else 14)
			Dialog.rounded(self,tag,Color("#446352"),Color("#58745e"),3)
			art.ink(self,"上手",tag.get_center(),8 if compact else 10,Art.CREAM,true,true)
			art.ink(self,"把 E 拖到虚线框",Vector2(tag.end.x+5,detail_y),11 if compact else 14,Art.INK,false)
		else:
			art.ink(self,"九选七，接成一份星讯",Vector2(left,detail_y),ds,Art.HEADER_DETAIL,false)
		draw_line(Vector2(split,title.position.y+8),Vector2(split,title.end.y-8),Color("#a27d5559"),0.75,true)
		var count_x := (split+title.end.x-(57 if teaching else 8))*0.5
		if teaching: art.ink(self,"收起",Vector2(title.end.x-28,cy),10 if compact else 12)
		art.ink(self,"已接入",Vector2(count_x,cy-(21 if compact else 28)*0.5),10 if compact else 12)
		art.ink(self,"4 / 7",Vector2(count_x,cy+(12 if compact else 15)*0.5),19 if compact else 25,Art.INK,true,true)
		art.paper(self,paper,true)
		var cell := 16.0 if compact else 23.8
		var origin := Vector2(w/2-cell,paper.position.y+12)
		if teaching:
			var pane := Control.new()
			pane.position=paper.position+Vector2(3,3)
			pane.size=paper.size-Vector2(6,19)
			pane.clip_contents=true
			add_child(pane)
			var local_origin := origin-pane.position-Vector2(0,32 if compact else 0)
			pane.draw.connect(func(): _main_cards(pane,local_origin,cell,true))
			pane.queue_redraw()
		else:
			_main_cards(self,origin,cell,false)
		art.caption(self,"拖空白处，移动纸面",Vector2(w/2,paper.end.y-(11.8 if compact else 20)),9 if compact else 11)
		art.tray(self,tray)
		var plaque := Rect2(Vector2(w/2-(58 if compact else 66),tray.position.y-7),Vector2(116,16) if compact else Vector2(132,21))
		art.tray_label(self,"待选纸卡 · 5 张",plaque,compact)
		if compact:
			for i in 2:
				draw_circle(Vector2(264+i*12,366),3,Art.INK if i==0 else Color("#b99a70"),true,-1,true)
		var ids := ["A","D","E","F","G"]
		for i in (4 if compact else 5):
			var box := Rect2(44+i*52,376,44,59) if compact else Rect2(31.5+i*67,614,59,87)
			art.card(self,box.get_center(),box.size,2,cells(ids[i]),Color.WHITE,0,1,Vector2.ZERO,12 if compact else 16)
			art.card_number(self,ids[i],Vector2(box.get_center().x,box.end.y-(7.4 if compact else 9.3)),10 if compact else 12)
			if selected==ids[i]:
				Dialog.rounded(self,box.grow(0.5),Color.TRANSPARENT,Art.TEAL,4)
				art.turn(self,Rect2(box.get_center().x-10,box.position.y-10,20,11) if compact else Rect2(box.get_center().x-14,box.position.y-14,28,16),false,1)
		# Draw an actual slice of the neighboring G card, rather than a placeholder edge.
		if compact:
			var peek := Control.new()
			peek.position=Vector2(267,376)
			peek.size=Vector2(24,59)
			peek.clip_contents=true
			add_child(peek)
			peek.draw.connect(func(): art.card(peek,Vector2(22,29.5),Vector2(44,59),2,cells("G"),Color.WHITE,0,1,Vector2.ZERO,12))
			peek.queue_redraw()
		art.ink(self,"- 向上拖卡，横滑翻页 -" if compact else "- 向上拖卡 -",Vector2(w/2,tray.position.y+(96 if compact else 126)),12,Art.HEADER_DETAIL)
		art.patch(self,"leather-base",footer,28)
		var gap := 7.0
		var bw := (footer.size.x-16-2*gap)/3
		for i in 3:
			art.tool(self,["撤销","提示","译读"][i],i,Rect2(footer.position+Vector2(8+i*(bw+gap),5),Vector2(bw,footer.size.y-10)),false,i==0)

	func _main_cards(canvas: CanvasItem, origin: Vector2, cell: float, show_target: bool) -> void:
		for id in level.initialPoses:
			var pose: Dictionary = level.initialPoses[id]
			var box := Rect2(origin+Vector2(pose.x,pose.y)*cell,Vector2(2,3)*cell)
			art.card(canvas,box.get_center(),box.size,2,cells(id))
			art.card_number(canvas,id,box.position+Vector2(-6,7),9 if compact else 11)
		for seam in [3,6,9]:
			for x in [0.5,1.5]: art.clip(canvas,origin+Vector2(x,seam)*cell,cell,false,Vector2.ZERO)
		if show_target:
			var box := Rect2(origin+Vector2(0,12)*cell,Vector2(2,3)*cell)
			var pts := [box.position,Vector2(box.end.x,box.position.y),box.end,Vector2(box.position.x,box.end.y)]
			for i in 4: canvas.draw_dashed_line(pts[i],pts[(i+1)%4],Art.TEAL,1,3,true)

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	if not OS.get_cmdline_user_args().is_empty(): output=OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(output)
	var images := {}
	for width in [320,390]:
		for state in ["normal","A","D","E","F","teaching"]:
			if width==390 and state not in ["normal","E","teaching"]: continue
			var view := SubViewport.new()
			view.size=Vector2i(width,568 if width==320 else 844)*2
			view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var sheet := Sheet.new()
			sheet.compact=width==320
			sheet.selected=state if state in ["A","D","E","F"] else ""
			sheet.teaching=state=="teaching"
			sheet.level=load("res://assets/signal-play/levels.tres").data.levels[0]
			sheet.scale=Vector2.ONE*2
			view.add_child(sheet)
			await process_frame
			await process_frame
			RenderingServer.force_draw(false)
			var image := view.get_texture().get_image()
			images[str(width)+state]=image
			if state=="E": image.save_png(output.path_join("s01-%dx%d@2x.png" % [width,568 if width==320 else 844]))
			if state=="teaching": image.save_png(output.path_join("s01-first-teaching-%dx%d@2x.png" % [width,568 if width==320 else 844]))
			view.queue_free()
			await process_frame
	var states := Image.create(1920,1136,false,Image.FORMAT_RGBA8)
	for i in 3: states.blit_rect(images["320"+["normal","E","F"][i]],Rect2i(0,0,640,1136),Vector2i(i*640,0))
	states.save_png(output.path_join("s01-selection-states@2x.png"))
	var anchors := Image.create(2240,264,false,Image.FORMAT_RGBA8)
	for i in 4: anchors.blit_rect(images["320"+["A","D","E","F"][i]],Rect2i(40,684,560,264),Vector2i(i*560,0))
	anchors.save_png(output.path_join("s01-tray-turn-anchors@2x.png"))
	print("PASS: static art composition; no gameplay scene or save opened")
	quit()
