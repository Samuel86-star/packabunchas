extends RefCounted
class_name WechatAdBridge

signal finished
var _result: Dictionary = {}
var _callback: JavaScriptObject


static func request_mock(mode: String) -> Dictionary:
	return await WechatAdBridge.new()._request(mode)


func _request(mode: String) -> Dictionary:
	var api := WechatPlatform.host()
	if api == null or mode not in ["completed", "cancelled", "failed", "timeout"]:
		return {"status": "unavailable", "rewardGranted": false, "mock": true}
	_result.clear()
	_callback = JavaScriptBridge.create_callback(_receive)
	api.requestReward(mode, _callback)
	if _result.is_empty():
		await finished
	_callback = null
	return _result.duplicate()


func _receive(args: Array) -> void:
	var parsed: Variant = JSON.parse_string(str(args[0])) if not args.is_empty() else null
	_result = parsed if parsed is Dictionary else {"status": "failed", "rewardGranted": false, "mock": true}
	finished.emit()
