extends RefCounted
class_name WechatPlatform
## Default native no-op platform layer. WeChat exports replace this single file
## with `godot/export/wechat/source/platform.gd`, avoiding regex patches.


static func is_wechat() -> bool:
	return false


static func host() -> Variant:
	return null


static func report(_event: String, _payload := {}) -> void:
	pass


static func safe_area(view: Vector2) -> Rect2:
	return Rect2(Vector2.ZERO, view)


static func capsule(_view: Vector2) -> Rect2:
	return Rect2()


static func logical_scale(_view: Vector2) -> Vector2:
	return Vector2.ONE


static func raw_top(_view: Vector2) -> float:
	return 0.0


static func mount(_station: StringName, _cancel_source: Object = null) -> bool:
	return true


static func prefetch(_station: StringName) -> void:
	pass


static func rename(source: String, destination: String, _checkpoint := true) -> Error:
	return DirAccess.rename_absolute(source, destination)


static func rename_encoded(source: String, destination: String, _checkpoint := true, _encoded := "") -> Error:
	return DirAccess.rename_absolute(source, destination)


static func flush_saves() -> bool:
	return true


static func wait_for_onboarding_retry(tree: SceneTree, seconds: float) -> void:
	await tree.create_timer(seconds).timeout


static func scene_memory(_stage: String) -> void:
	pass


static func prepare_boot(_boot: Control) -> void:
	pass


static func set_audio_preference(_bus: String, _enabled: bool) -> void:
	pass


static func ready() -> void:
	pass


static func can_save_wallpaper() -> bool:
	return true


static func save_wallpaper_jpg(jpg_bytes: PackedByteArray, filename: String) -> Dictionary:
	# Native exports are ordinary local files, not a claim of system Photos access.
	if filename.is_empty() or filename != filename.get_file() or not filename.is_valid_filename() \
			or filename.get_extension().to_lower() != "jpg":
		return _wallpaper_failure(ERR_INVALID_PARAMETER)
	if jpg_bytes.is_empty():
		return _wallpaper_failure(ERR_INVALID_DATA)
	var decoded := Image.new()
	if decoded.load_jpg_from_buffer(jpg_bytes) != OK:
		return _wallpaper_failure(ERR_INVALID_DATA)
	decoded = null
	var directory := "user://wallpapers"
	var error := DirAccess.make_dir_recursive_absolute(directory)
	if error != OK:
		return _wallpaper_failure(error)
	var path := directory.path_join(filename)
	var temporary := path + ".tmp"
	var file := FileAccess.open(temporary, FileAccess.WRITE)
	if file == null:
		return _wallpaper_failure(FileAccess.get_open_error())
	file.store_buffer(jpg_bytes)
	file.flush()
	error = file.get_error()
	file.close()
	if error == OK:
		error = DirAccess.rename_absolute(temporary, path)
	if error != OK:
		DirAccess.remove_absolute(temporary)
		return _wallpaper_failure(error)
	return {"ok": true, "status": "saved", "path": ProjectSettings.globalize_path(path), "error": ""}


static func _wallpaper_failure(error: Error) -> Dictionary:
	return {"ok": false, "status": "denied" if error == ERR_UNAUTHORIZED or error == ERR_FILE_NO_PERMISSION else "failed",
		"path": "", "error": error_string(error)}


static func share_postcard(_compose_jpg: Callable) -> Dictionary:
	# The caller displays its own independent postcard. Never report delivery.
	return {"ok": true, "status": "preview", "path": "", "error": "",
		"message": "明信片已备好；此原生版本尚未接入系统分享。"}
