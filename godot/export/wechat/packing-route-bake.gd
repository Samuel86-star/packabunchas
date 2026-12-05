extends SceneTree

# Offline source generator. Run in a prepared project with an output PNG path.
# Native rail paint is captured at 2×; no image generation runs in the client.
const RailBatch := preload("res://scenes/packing/packing_route_batch.gd")
const CELL := Vector2i(166, 274)
var _batches: Array = []

func _initialize() -> void:
	call_deferred("_bake")

func _bake() -> void:
	var view := SubViewport.new()
	view.size = CELL * Vector2i(2, 8)
	view.transparent_bg = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var canvas := Node2D.new()
	view.add_child(canvas)
	for width in [320.0, 330.0, 340.0, 350.0, 360.0, 370.0, 380.0, 390.0]:
		for reached in [false, true]:
			var batch := RailBatch.new()
			var a := Vector2(12, 12)
			var b := a + Vector2(width * 0.15, roundf(1847.0 * width / 768.0) * 0.12)
			var bend := Vector2(0, (b.y - a.y) * 0.49)
			var spine := PackedVector2Array()
			for i in 17:
				spine.append(a.bezier_interpolate(a + bend, b - bend, b, i / 16.0))
			batch.stroke(Transform2D(0, Vector2(0, 1)) * spine, Color("#44302585"), 17.1)
			batch.stroke(spine, Color("#af825a" if reached else "#746e66"), 15.2)
			batch.stroke(spine, Color("#876145" if reached else "#605b55"), 11.1)
			batch.stroke(spine, Color("#674937" if reached else "#494641"), 5.55)
			for side in [-1, 1]:
				var edge := Transform2D(0, Vector2(side * 4.65, 0)) * spine
				batch.stroke(edge, Color("#c29764" if reached else "#74726b"), 2.4)
				batch.stroke(edge, Color("#e3bb85" if reached else "#918b80"), 0.72)
			_batches.append(batch)
	canvas.draw.connect(func():
		for i in _batches.size():
			var batch: RefCounted = _batches[i]
			canvas.draw_set_transform(Vector2((i % 2) * CELL.x, (i / 2) * CELL.y), 0, Vector2.ONE * 2)
			RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), batch.indices, batch.points, batch.colors))
	await process_frame
	RenderingServer.force_draw(false)
	var result := view.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0])
	print("Rail atlas bake: ", result)
	quit(result)
