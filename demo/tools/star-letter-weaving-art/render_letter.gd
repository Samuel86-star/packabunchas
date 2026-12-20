extends SceneTree
# Static art composition: no SignalBoard, player session, input, or save access.
const Art := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const EMBLEM := preload("res://assets/signal-play/envelope-emblem.jpg")
const BACK := preload("res://assets/packing-route/back.png")
const NinePatch := preload("res://shared/nine_patch.gd")
const BUTTON := preload("res://assets/chart-play/return_teal_idle.png")
class Sheet extends Control:
	var art = Art.new()
	var compact := true
	var level: Dictionary
	func cells(id: String) -> Array:
		var result := []
		for i in 6:
			result.append({"x": i % 2, "y": floori(i / 2.0), "v": level.deck[id][i]})
		return result
	func _draw() -> void:
		var w := 320.0 if compact else 390.0
		var h := 568.0 if compact else 844.0
		var title := Rect2(20,47,280,45) if compact else Rect2(12,64,366,70)
		art.wood(self,Rect2(0,0,w,h))
		art.lamp(self, Rect2(w-65, -12, 62,62) if compact else Rect2(w-92,-17,87,87),title.position.y,0)
		draw_texture_rect(BACK,Rect2(22,9,29,29) if compact else Rect2(16,15,34,34),false)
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
		art.ink(self,"九选七，接成一份星讯",Vector2(left,detail_y),ds,Art.HEADER_DETAIL,false)
		draw_line(Vector2(split,title.position.y+8),Vector2(split,title.end.y-8),Color("#a27d5559"),0.75,true)
		var count_x := (split+title.end.x-8)*0.5
		art.ink(self,"已接入",Vector2(count_x,cy-(21 if compact else 28)*0.5),10 if compact else 12)
		art.ink(self,"7 / 7",Vector2(count_x,cy+(12 if compact else 15)*0.5),19 if compact else 25,Art.INK,true,true)
		draw_rect(Rect2(0, 0, w, h), Color("#09252b55"))
		var paper := Rect2(20, 98, 280, 373) if compact else Rect2(22, 215, 346, 444)
		var button := Rect2(57, 486, 206, 44) if compact else Rect2(78, 677, 234, 46)
		var cx := paper.get_center().x
		var top := paper.position.y
		art.read_shadow(self, paper, 1.0)
		draw_texture_rect(art.image("letter_blank"), paper, false)
		Dialog.rounded(self, paper.grow(-7), Color.TRANSPARENT, Color("#9b613680"), 6)
		draw_texture_rect(art.image("star_envelope_seal"), Rect2(cx-21, top+13, 42, 42), false)
		art.ink(self, "译读完成", Vector2(cx, top+62), 12, Art.TEAL, true, true)
		art.ink(self, "守望台来信", Vector2(cx, top+88), 22, Art.INK, true, true)
		art.ink(self, "两枚相同的印记在纸边相遇。", Vector2(cx, top+122), 12 if compact else 14)
		art.ink(self, "失散的讯号已接上，守望台亮起灯。", Vector2(cx, top+142), 12 if compact else 14)
		var frame := Rect2(cx-59, top+158, 118, paper.size.y-178)
		Dialog.rounded(self, frame, Color("#f1cb95"), Color("#b58656"), 6)
		for row in range(8, int(frame.size.y)-6, 8):
			for col in range(8, int(frame.size.x)-6, 8):
				draw_circle(frame.position+Vector2(col,row), 0.5, Color("#98724744"))
		var pitch := minf(12, (frame.size.y-18)/21.0)
		var start := frame.get_center() - Vector2(0, pitch*10.5)
		var poses: Dictionary = level.initialPoses.duplicate()
		for action in level.hintActions:
			poses[action.id] = action
		for id in poses:
			var pose: Dictionary = poses[id]
			var center := start + Vector2(pose.x, pose.y + 1.5)*pitch
			art.card(self, center, Vector2(2,3)*pitch, 2, cells(id), Color(0.98,0.89,0.74))
		for seam in range(3,21,3):
			for col in [-0.5,0.5]:
				art.clip(self, start+Vector2(col,seam)*pitch, pitch, false, Vector2.ZERO)
		NinePatch.scaled(self, BUTTON, button, NinePatch.chart_margins("return_teal_idle"), 0.5, Color("#e1d3b7"))
		var button_y := button.get_center().y
		var label := "继续第2关"
		var gx := cx - (art.ink_width(label, 15, 2, true)+4)*0.5
		draw_polyline(PackedVector2Array([Vector2(gx-4,button_y-5),Vector2(gx+4,button_y),Vector2(gx-4,button_y+5),Vector2(gx-4,button_y-5)]), Art.CREAM, 1.5, true)
		art.ink(self, label, Vector2(cx+9,button_y), 15, Art.CREAM, true, true)
		# One quiet moment of the clockwise rim light, shown on the upper edge.
		var light := button.position + Vector2(button.size.x*0.54,2)
		for i in 32:
			draw_line(light+Vector2(i,0),light+Vector2(i+1,0),Color(1,0.90,0.68,0.61*sin(PI*i/32.0)),2,true)

func _initialize() -> void:
	call_deferred("_render")

func _render() -> void:
	var output := OS.get_cmdline_user_args()[0]
	for width in [320,390]:
		var viewport := SubViewport.new()
		viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		viewport.size = Vector2i(width,568 if width==320 else 844)*2
		root.add_child(viewport)
		var sheet := Sheet.new()
		sheet.compact = width==320
		sheet.level = load("res://assets/signal-play/levels.tres").data.levels[0]
		sheet.scale = Vector2.ONE*2
		viewport.add_child(sheet)
		await process_frame
		await process_frame
		RenderingServer.force_draw(false)
		var path := output.path_join("godot-letter-%d.png" % width)
		if viewport.get_texture().get_image().save_png(path) != OK:
			quit(1)
			return
		viewport.queue_free()
		await process_frame
	quit()
