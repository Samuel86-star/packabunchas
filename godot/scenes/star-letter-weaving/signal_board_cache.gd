extends RefCounted
## One frame connection for the five Signal caches. The board owns content
## and scene order. Only this object arms, stops and releases the viewports.

class Layer:
	var viewport: SubViewport
	var painter: Control
	var view: Control
	var window_local: bool


var _layers: Dictionary[String, Layer] = {}
var _frame: Signal
var _tick: Callable
var _generation := 0
var released := true
var serials: Dictionary[String, int] = {}
# Positive counts are frames left. Zero waits for visibility without ticking.
var pending: Dictionary[String, int] = {}


func _init(tree: SceneTree) -> void:
	_frame = tree.process_frame
	_tick = _advance_frame.bind(_generation)


func register(region: String, viewport: SubViewport, painter: Control, view: Control, window_local := false) -> void:
	var layer := Layer.new()
	layer.viewport = viewport
	layer.painter = painter
	layer.view = view
	layer.window_local = window_local
	_layers[region] = layer
	serials[region] = 0


func begin() -> void:
	_cancel_pending()
	released = false


func bake(region: String, rect: Rect2, vp_size: Vector2i) -> void:
	if released or not rect.has_area():
		return
	var layer := _layers[region]
	_disconnect_waiter(layer.view)
	var viewport := layer.viewport
	viewport.size = vp_size
	var ratio := Vector2(vp_size) / rect.size
	# Window painters already subtract their origin. Board-space painters
	# need rect.end for Compatibility's own-rect culling.
	viewport.canvas_transform = Transform2D(0.0, ratio, 0.0,
		Vector2.ZERO if layer.window_local else -rect.position * ratio)
	layer.painter.size = rect.size if layer.window_local else rect.end
	layer.painter.queue_redraw()
	layer.view.queue_redraw()
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	serials[region] += 1
	_wait_for_draw(region)


func _wait_for_draw(region: String) -> void:
	pending[region] = 2
	if not _frame.is_connected(_tick):
		_frame.connect(_tick)


func _advance_frame(generation: int) -> void:
	# process_frame may already be delivering a snapshot of the old connections.
	if generation != _generation:
		return
	var ticking := false
	for region: String in pending.keys():
		if pending[region] == 0:
			continue
		pending[region] -= 1
		if pending[region] > 0:
			ticking = true
			continue
		var layer := _layers[region]
		if not layer.view.is_visible_in_tree():
			layer.view.visibility_changed.connect(_wake_visible)
			continue
		layer.viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		pending.erase(region)
	if not ticking:
		_frame.disconnect(_tick)


func _wake_visible() -> void:
	for region: String in pending:
		var view := _layers[region].view
		if pending[region] == 0 and view.is_visible_in_tree():
			_disconnect_waiter(view)
			_wait_for_draw(region)


func _disconnect_waiter(view: Control) -> void:
	if view.visibility_changed.is_connected(_wake_visible):
		view.visibility_changed.disconnect(_wake_visible)


func _cancel_pending() -> void:
	if _frame.is_connected(_tick):
		_frame.disconnect(_tick)
	_generation += 1
	_tick = _advance_frame.bind(_generation)
	for region: String in pending:
		var layer := _layers[region]
		if is_instance_valid(layer.view):
			_disconnect_waiter(layer.view)
		if is_instance_valid(layer.viewport):
			layer.viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	pending.clear()


func release() -> void:
	released = true
	_cancel_pending()
	for region: String in _layers:
		var layer := _layers[region]
		for canvas: Control in [layer.view, layer.painter]:
			if is_instance_valid(canvas):
				RenderingServer.canvas_item_clear(canvas.get_canvas_item())
		if is_instance_valid(layer.viewport):
			layer.viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
			layer.viewport.size = Vector2i.ONE
