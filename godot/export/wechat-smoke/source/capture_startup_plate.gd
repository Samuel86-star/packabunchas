extends SceneTree
## Offline capture. Keep the approved progress rail empty and omit the live status.

func _initialize() -> void:
	_capture.call_deferred()


func _capture() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(720, 1656)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var stage := Node2D.new()
	stage.position.y = 176
	view.add_child(stage)
	var backdrop := TextureRect.new()
	backdrop.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	backdrop.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	backdrop.position.y = -176
	backdrop.size = Vector2(view.size)
	backdrop.texture = load("res://assets/dock.png")
	stage.add_child(backdrop)
	var copy := BackBufferCopy.new()
	copy.copy_mode = BackBufferCopy.COPY_MODE_VIEWPORT
	stage.add_child(copy)
	var light := ColorRect.new()
	var lighting := ShaderMaterial.new()
	lighting.shader = load("res://assets/lobby-lighting.gdshader")
	light.material = lighting
	light.position.y = -176
	light.size = Vector2(view.size)
	stage.add_child(light)
	var loading: Control = load("res://scenes/loading/loading.tscn").instantiate()
	stage.add_child(loading)
	loading.get_node("Overlay/Status").hide()
	await RenderingServer.frame_post_draw
	var error := view.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0])
	quit(0 if error == OK else 1)
