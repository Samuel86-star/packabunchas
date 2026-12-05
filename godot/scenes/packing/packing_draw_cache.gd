extends RefCounted
## One bounded, pixel-aligned render target for a board layer. It retains the
## exact draw commands' result until the caller's visible state changes.

const CanvasText := preload("res://shared/canvas_text.gd")
const STRAIGHT_ALPHA := preload("res://scenes/packing/packing_cache_resolve.gdshader")
var viewport: SubViewport
var _resolved: SubViewport
var _canvas: Node2D
var _key: Array = []
var _paint: Callable


func invalidate() -> void:
	_key.clear()


func release() -> void:
	if is_instance_valid(viewport):
		viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		_canvas.draw.disconnect(_draw)
		viewport.queue_free()
	if is_instance_valid(_resolved):
		_resolved.render_target_update_mode = SubViewport.UPDATE_DISABLED
		_resolved.queue_free()
	viewport = null
	_resolved = null
	_canvas = null
	_paint = Callable()
	invalidate()


func _draw() -> void:
	_paint.call(_canvas)


func draw_to(target: CanvasItem, bounds: Rect2, state: Array, paint: Callable) -> void:
	var physical := CanvasText.physical_transform(target)
	var pixels := physical * bounds
	pixels = Rect2(pixels.position.floor(), pixels.end.ceil() - pixels.position.floor())
	var key: Array = [pixels, physical, state]
	if viewport == null:
		viewport = SubViewport.new()
		viewport.disable_3d = true
		viewport.transparent_bg = true
		viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		target.add_child(viewport)
		_canvas = Node2D.new()
		viewport.add_child(_canvas)
		_canvas.draw.connect(_draw)
		# SubViewport pixels are premultiplied; the board's normal texture
		# commands expect straight alpha. Resolve only on a dirty update so
		# translucent/antialiased edges are not multiplied a second time.
		_resolved = SubViewport.new()
		_resolved.disable_3d = true
		_resolved.transparent_bg = true
		_resolved.render_target_update_mode = SubViewport.UPDATE_DISABLED
		target.add_child(_resolved)
		var image := Sprite2D.new()
		image.centered = false
		image.texture = viewport.get_texture()
		image.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		var material := ShaderMaterial.new()
		material.shader = STRAIGHT_ALPHA
		image.material = material
		_resolved.add_child(image)
	if key != _key:
		_key = key.duplicate(true)
		_paint = paint
		viewport.size = Vector2i(pixels.size)
		_resolved.size = viewport.size
		_canvas.transform = Transform2D(physical.x, physical.y, physical.origin - pixels.position)
		_canvas.queue_redraw()
		viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
		_resolved.render_target_update_mode = SubViewport.UPDATE_ONCE
	target.draw_texture_rect(_resolved.get_texture(), physical.affine_inverse() * pixels, false)
