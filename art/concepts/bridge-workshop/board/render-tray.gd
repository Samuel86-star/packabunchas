extends SceneTree
## Static component sheet. Only the tray painter is drawn on the artboard.
const Board := preload("res://scenes/bridge-workshop/bridge_board.tscn")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const FONT := preload("res://assets/star-journal.ttf")
const CANYON := preload("res://assets/bridge-play/bridge_canyon_workshop.png")

class TrayPanel extends Control:
	var model: Control
	func _draw() -> void:
		var shift := Vector2(0,15-model.layout.tray.position.y)
		var source := Rect2(0,CANYON.get_height()*0.6,CANYON.get_width(),size.y*CANYON.get_width()/size.x)
		draw_texture_rect_region(CANYON,Rect2(Vector2.ZERO,size),source)
		model.art._tray(self,model,shift,1.0)

func _initialize() -> void:
	call_deferred("_render")

func _label(parent: Node, copy: String, at: Vector2, points: int) -> void:
	var label := Label.new()
	label.text = copy
	label.position = at
	label.z_index = 2
	label.add_theme_font_override("font",FONT)
	label.add_theme_font_size_override("font_size",points)
	label.add_theme_color_override("font_color",Color("#543d2c"))
	parent.add_child(label)

func _render() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		printerr("Supply a PNG output path")
		quit(1)
		return
	var surface := SubViewport.new()
	var sheet_size := Vector2i(778,947)
	surface.size = sheet_size*2
	surface.size_2d_override = sheet_size
	surface.size_2d_override_stretch = true
	surface.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(surface)
	var paper := ColorRect.new()
	paper.size = sheet_size
	paper.color = Color("#f5eee1")
	surface.add_child(paper)
	_label(paper,"陨石立交　待装构件",Vector2(20,10),23)
	_label(paper,"320 × 568",Vector2(20,50),15)
	_label(paper,"390 × 844",Vector2(366,50),15)
	var states := ["B01 · 单件","B03 · 两件","B01 · 选中 B","容量示例 · 六件中的第二页"]
	for row in states.size():
		var y := 83+row*215
		_label(paper,states[row],Vector2(20,y),14)
		for width in [320,390]:
			var phone := Vector2(width,568 if width==320 else 844)
			var model: Control = Board.instantiate()
			model.hide()
			paper.add_child(model)
			model.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
			model.size = phone
			var session = Attempt.open("",3 if row in [1,3] else 1)
			model.begin(session)
			model.fit(Rect2(Vector2.ZERO,phone-Vector2(0,34 if width==320 else 0)))
			model.set_reduced_motion(true)
			if row==2:
				model._select("B")
			if row==3:
				for id in ["C","D","E","F"]:
					session.level.pieces[id] = session.level.pieces.A
					session.orientations[id] = session.orientations.A
					session.turns[id] = 0
				model.page = 1
			var panel := TrayPanel.new()
			panel.model = model
			panel.z_index = 1
			panel.position = Vector2(20 if width==320 else 366,y+27)
			panel.size = Vector2(width,model.layout.tray.size.y+26)
			paper.add_child(panel)
	for frame in 4:
		await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var picture := surface.get_texture().get_image()
	if picture.get_pixel(320,340).is_equal_approx(paper.color):
		printerr("Static tray layers were not drawn")
		quit(1)
		return
	var result := picture.save_png(args[0])
	surface.queue_free()
	await process_frame
	quit(0 if result==OK else 1)
