extends RefCounted
class_name WechatPlatform

static var _in_flight_pack_callbacks: Array = []

class PendingPack:
	signal finished
	signal received
	var path := ""
	var done := false

	func receive(args: Array) -> void:
		if not done:
			path = str(args[0]) if not args.is_empty() else ""
			done = true
			finished.emit()
		received.emit()

	func cancel() -> void:
		if done:
			return
		path = ""
		done = true
		finished.emit()

	func wait(cancel_source: Object = null) -> bool:
		var connected := false
		if cancel_source != null and is_instance_valid(cancel_source) and cancel_source.has_signal("cancel_accepted"):
			cancel_source.connect("cancel_accepted", cancel)
			connected = true
			if cancel_source.get("cancelled") == true:
				cancel()
		if not done:
			await finished
		if connected and is_instance_valid(cancel_source) and cancel_source.is_connected("cancel_accepted", cancel):
			cancel_source.disconnect("cancel_accepted", cancel)
		var cancelled: bool = cancel_source != null and (not is_instance_valid(cancel_source) or cancel_source.get("cancelled") == true)
		return not cancelled and not path.is_empty()


static func _track_pack_callback(pending: PendingPack, callback: Variant) -> void:
	var entry: Array = [pending, callback]
	_in_flight_pack_callbacks.append(entry)
	pending.received.connect(func() -> void:
		_in_flight_pack_callbacks.erase(entry), CONNECT_ONE_SHOT)


static func is_wechat() -> bool:
	return true


static func host() -> JavaScriptObject:
	return JavaScriptBridge.get_interface("WechatSmoke") if OS.has_feature("web") else null


static func report(event: String, payload := {}) -> void:
	var api := host()
	if api != null:
		api.report(event, JSON.stringify(payload))
	else:
		print("WECHAT_STAGE1B ", event, " ", JSON.stringify(payload))


static func window_data() -> Dictionary:
	var api := host()
	if api == null:
		return {}
	var value: Variant = JSON.parse_string(api.getWindowInfoJson())
	return value if value is Dictionary else {}


static func safe_area(view: Vector2) -> Rect2:
	var info := window_data()
	var safe: Variant = info.get("adjustedSafeArea")
	if not safe is Dictionary:
		return Rect2(Vector2.ZERO, view)
	var scale := view / Vector2(info.windowWidth, info.windowHeight)
	return Rect2(Vector2(safe.left, safe.top) * scale, Vector2(safe.width, safe.height) * scale)


static func capsule(view: Vector2) -> Rect2:
	var info := window_data()
	var rect: Variant = info.get("menuButtonRect")
	if not rect is Dictionary:
		return Rect2()
	var scale := view / Vector2(info.windowWidth, info.windowHeight)
	return Rect2(Vector2(rect.left, rect.top) * scale,
		Vector2(rect.right - rect.left, rect.bottom - rect.top) * scale)


static func logical_scale(view: Vector2) -> Vector2:
	var info := window_data()
	return view / Vector2(info.windowWidth, info.windowHeight) if not info.is_empty() else Vector2.ONE


static func raw_top(view: Vector2) -> float:
	var info := window_data()
	var safe: Variant = info.get("safeArea")
	return float(safe.top) * view.y / float(info.windowHeight) if safe is Dictionary else 0.0


static func mount(station: StringName, cancel_source: Object = null) -> bool:
	var api := host()
	if api == null:
		return true
	if api.isStationMounted(str(station)):
		return true
	var started := Time.get_ticks_msec()
	var pending := PendingPack.new()
	var callback := JavaScriptBridge.create_callback(pending.receive)
	_track_pack_callback(pending, callback)
	api.requestStationPack(str(station), callback)
	var completed := await pending.wait(cancel_source)
	var success := completed and ProjectSettings.load_resource_pack(pending.path, false)
	if success:
		api.markStationMounted(str(station))
	report("station_pack_mounted", {"station": str(station), "ok": success, "durationMs": Time.get_ticks_msec() - started})
	return success


static func prefetch(station: StringName) -> void:
	var api := host()
	if api != null:
		# Download only: no resource pack mount or texture decode before selection.
		api.prefetchStationPack(str(station))


static func rename(source: String, destination: String, checkpoint := true) -> Error:
	return _rename(source, destination, checkpoint, null)


static func rename_encoded(source: String, destination: String, checkpoint := true, encoded := "") -> Error:
	return _rename(source, destination, checkpoint, encoded)


static func _rename(source: String, destination: String, checkpoint: bool, encoded: Variant) -> Error:
	var api := host()
	if api == null or not destination.begins_with("user://"):
		return DirAccess.rename_absolute(source, destination)
	if not FileAccess.file_exists(source):
		return ERR_FILE_NOT_FOUND
	var had_previous := FileAccess.file_exists(destination)
	var previous := FileAccess.get_file_as_bytes(destination) if had_previous else PackedByteArray()
	var succeeded := DirAccess.rename_absolute(source, destination)
	if succeeded != OK:
		return succeeded
	var payload: String = encoded if encoded is String else Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(destination))
	if api.commitSave(destination.trim_prefix("user://"), payload, checkpoint):
		return OK
	if not had_previous:
		DirAccess.remove_absolute(destination)
	else:
		var restored := FileAccess.open(destination, FileAccess.WRITE)
		if restored != null:
			restored.store_buffer(previous)
			restored.close()
	return ERR_CANT_CREATE


static func flush_saves() -> bool:
	var api := host()
	return api == null or bool(api.flushSaves())


static func scene_memory(stage: String) -> void:
	report("scene_render_memory", {"stage": stage, "textureBytes": Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED),
		"bufferBytes": Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED),
		"videoBytes": Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)})


static func prepare_boot(boot: Control) -> void:
	var api := host()
	if api == null:
		return
	# Let the host pace frames. Keep Godot's unchanged-frame draw skip without its in-frame sleep.
	OS.low_processor_usage_mode = true
	OS.low_processor_usage_mode_sleep_usec = 0
	Engine.max_fps = 0
	boot.add_child(load("res://wechat/frame_activity.gd").new(boot, api))
	boot.set_native_capsule(capsule(boot.size))
	boot.resized.connect(func(): boot.set_native_capsule(capsule(boot.size)))
	var callback := JavaScriptBridge.create_callback(_receive.bind(boot))
	api.subscribe(callback, false)
	boot.tree_exiting.connect(func(): api.unsubscribe(callback))


static func _receive(args: Array, boot: Control) -> void:
	if args.is_empty() or not is_instance_valid(boot):
		return
	var event: Variant = JSON.parse_string(args[0])
	if not event is Dictionary:
		return
	match event.event:
		"window_resize":
			boot.set_native_capsule(capsule(boot.size))
			boot._place_stage()
		"lifecycle_hide":
			boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		"lifecycle_show":
			boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)


static func set_audio_preference(bus: String, enabled: bool) -> void:
	var api := host()
	if api != null:
		api.setAudioPreference(bus, enabled)


static func ready() -> void:
	var api := host()
	if api != null:
		api.setSceneReady()
	scene_memory("home")


static func can_save_wallpaper() -> bool:
	return false


static func save_wallpaper_jpg(_jpg_bytes: PackedByteArray, _filename: String) -> Dictionary:
	# Slice 2 intentionally does not pretend a virtual-filesystem write is Photos access.
	# Replace with wx.saveImageToPhotosAlbum and verified permission/cancel callbacks.
	# Low-end iOS peak memory and background/resume handling still need device testing.
	return {"ok": false, "status": "failed", "retryable": false, "path": "", "error": "微信相册保存尚未接入，请返回预览。"}


static func share_postcard(_payload: Dictionary) -> Dictionary:
	# A future wx.shareAppMessage bridge must not claim recipient delivery.
	return {"ok": false, "status": "unavailable", "path": "", "error": "微信明信片分享尚未接入。"}
