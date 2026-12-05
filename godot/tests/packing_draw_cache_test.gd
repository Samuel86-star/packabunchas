extends SceneTree

const DrawCache := preload("res://scenes/packing/packing_draw_cache.gd")
var cache: RefCounted
var view: SubViewport
var layer: Node2D
var offset := 0.0
var tint := Color.RED
var paints := 0
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func settle() -> void:
	layer.queue_redraw()
	await process_frame
	await RenderingServer.frame_post_draw


func paint(canvas: CanvasItem) -> void:
	paints += 1
	canvas.draw_rect(Rect2(10 + offset, 10, 18, 18), tint)
	canvas.draw_rect(Rect2(10, 35, 18, 18), Color(1, 0, 0, 0.5))


func _run() -> void:
	if DisplayServer.get_name() == "headless":
		print("SKIP: packing_draw_cache_test requires a real renderer (run without --headless)")
		quit(0)
		return
	cache = DrawCache.new()
	view = SubViewport.new()
	layer = Node2D.new()
	view.size = Vector2i(240, 180)
	view.disable_3d = true
	view.transparent_bg = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	view.add_child(layer)
	layer.draw.connect(func():
		layer.draw_rect(Rect2(0, 0, 160, 120), Color.BLACK)
		cache.draw_to(layer, Rect2(4, 4, 80, 60), [offset, tint], paint))
	await settle()
	check(paints == 1, "First draw rasterizes once")
	check(view.get_texture().get_image().get_pixel(15, 15).r > 0.99, "First visible frame contains the cached content")
	check(absf(view.get_texture().get_image().get_pixel(15, 40).r - 0.5) < 0.02, "Translucent edges composite only once")
	await settle()
	check(paints == 1, "Continuous parent redraw reuses unchanged content")
	offset = 30
	await settle()
	var output := view.get_texture().get_image()
	check(paints == 2 and output.get_pixel(15, 15).r < 0.01 and output.get_pixel(45, 15).r > 0.99,
		"Moving content erases the old position without a trail")
	tint = Color.BLUE
	await settle()
	check(paints == 3 and view.get_texture().get_image().get_pixel(45, 15).b > 0.99,
		"A changed visible state invalidates the cached pixels")
	layer.scale = Vector2.ONE * 1.5
	await settle()
	check(paints == 4 and cache.viewport.size == Vector2i(120, 90), "Display scale rerasterizes at physical pixel density")
	var released: WeakRef = weakref(cache.viewport)
	layer.hide()
	cache.release()
	await process_frame
	await RenderingServer.frame_post_draw
	await process_frame
	check(cache.viewport == null and released.get_ref() == null, "Inactive layers release their GPU target")
	layer.show()
	await settle()
	check(paints == 5 and view.get_texture().get_image().get_pixel(68, 23).b > 0.99,
		"Resuming rebuilds the current state instead of stale pixels")
	cache.release()
	view.queue_free()
	await process_frame
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: packing cache reuse, move/state invalidation, pixel density, release and resume")
	quit(0 if failures.is_empty() else 1)
