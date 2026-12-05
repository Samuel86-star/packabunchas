extends RefCounted

signal host_event(event: String, payload: Dictionary)
signal reward_finished(result: Dictionary)

var save_path := "user://wechat-smoke-preferences.json"
var _host: JavaScriptObject
var _subscription: JavaScriptObject
var _reward_callback: JavaScriptObject
var _finished: Dictionary = {}


func connect_host() -> void:
	if OS.has_feature("web"):
		_host = JavaScriptBridge.get_interface("WechatSmoke")
		if _host != null:
			_subscription = JavaScriptBridge.create_callback(_on_host_event)
			_reward_callback = JavaScriptBridge.create_callback(_on_reward)
			_host.subscribe(_subscription)
	report("bridge_connected", {"host": _host != null, "platform": OS.get_name()})


func window_info() -> Dictionary:
	return _parse(_host.getWindowInfoJson()) if _host != null else {}


func startup_rect() -> Rect2:
	if _host == null:
		return Rect2()
	var ratios: Variant = JSON.parse_string(_host.getStartupRectJson())
	if ratios is Array and ratios.size() == 4:
		return Rect2(float(ratios[0]), float(ratios[1]), float(ratios[2]), float(ratios[3]))
	return Rect2()


func read_preferences() -> Variant:
	var raw: Variant = _host.readSave("preferences-v1") if _host != null else null
	if _host == null and FileAccess.file_exists(save_path):
		raw = FileAccess.get_file_as_string(save_path)
	if raw == null:
		return null
	# Malformed JSON must remain distinguishable from an absent record.
	var parser := JSON.new()
	var parsed: Variant = parser.data if raw is String and parser.parse(raw) == OK else null
	return parsed if parsed != null else {"invalid": true}


func write_preferences(values: Dictionary) -> bool:
	var raw := JSON.stringify(values)
	if _host != null:
		return bool(_host.writeSave("preferences-v1", raw))
	var file := FileAccess.open(save_path + ".tmp", FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(raw)
	file.close()
	return DirAccess.rename_absolute(save_path + ".tmp", save_path) == OK


func report(event: String, payload: Dictionary = {}) -> void:
	print("WECHAT_SMOKE ", JSON.stringify({"event": event, "payload": payload}))
	if _host != null:
		_host.report(event, JSON.stringify(payload))


func scene_ready() -> void:
	if _host != null:
		_host.setSceneReady()


func audio_state() -> Dictionary:
	return _parse(_host.getAudioStateJson()) if _host != null else {"state": "native", "audibleVerified": false}


func set_audio_active(active: bool) -> bool:
	return bool(_host.setAudioActive(active)) if _host != null else false


func request_reward(mode: String) -> void:
	if _host != null:
		_host.requestReward(mode, _reward_callback)
	else:
		# Native execution verifies only the scene. It never simulates host success.
		reward_finished.emit({"requestId": "native-unavailable", "mode": mode,
			"status": "unavailable", "rewardGranted": false})


func _on_host_event(arguments: Array) -> void:
	if arguments.is_empty():
		return
	var data := _parse(arguments[0])
	var payload: Variant = data.get("payload", {})
	if payload is Dictionary:
		host_event.emit(str(data.get("event", "")), payload)


func _on_reward(arguments: Array) -> void:
	if arguments.is_empty():
		return
	var result := _parse(arguments[0])
	var id := str(result.get("requestId", ""))
	var status := str(result.get("status", ""))
	if id.is_empty() or status not in ["completed", "cancelled", "failed", "timeout"]:
		report("reward_invalid_callback", {})
		return
	if _finished.has(id):
		report("reward_duplicate_ignored", {"requestId": id})
		return
	_finished[id] = true
	# This is a transport smoke test; no real progression or currency is granted.
	report("reward_terminal", result)
	reward_finished.emit(result)


func _parse(raw: Variant) -> Dictionary:
	var parser := JSON.new()
	var value: Variant = parser.data if raw is String and parser.parse(raw) == OK else null
	return value if value is Dictionary else {}
