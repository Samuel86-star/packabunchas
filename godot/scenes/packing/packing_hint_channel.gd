extends RefCounted


# Each board owns its timer. Repainting a waiting lamp must not retry a refused write.
class ReceiptPoll extends Timer:
	var _blocked_id := ""

	func _init() -> void:
		one_shot = true
		wait_time = 0.5

	func reset() -> void:
		stop()
		_blocked_id = ""

	func sync(id: String, active: bool) -> void:
		if not active or id.is_empty() or id == _blocked_id:
			stop()
		elif is_stopped():
			start()

	func resolve(attempt: RefCounted, host: RefCounted, channel: String, id: String, outcome: String) -> Dictionary:
		var pending: Dictionary = attempt.gesture.pending
		if pending.get("id") != id or pending.get("channel") != channel or pending.get("phase") != "waiting":
			return {}
		if outcome == "waiting":
			_blocked_id = ""
			sync(id, true)
			return {}
		stop()
		var result := outcome if earned(channel, outcome) else "failure"
		var receipt: Dictionary = attempt.resolve_gesture_request(id, result, true)
		if receipt.get("state") == "blocked" or receipt.has("reason"):
			_blocked_id = id
		elif outcome not in ["missing", "unavailable"]:
			host.ack(channel, id)
		return receipt

	static func earned(channel: String, outcome: String) -> bool:
		return (channel == "share" and outcome == "share_return") or (channel == "video" and outcome == "video_complete")


static func acknowledge_claim(host: RefCounted, before: Dictionary, step: Dictionary) -> void:
	# A crash can leave a durable earned credit and an unacknowledged SDK receipt.
	if before.get("phase") != "earned" or step.get("state") != "authorized" \
			or before.get("request_id") != step.get("request_id") or before.get("channel") not in ["share", "video"]:
		return
	if ReceiptPoll.earned(before.channel, host.result(before.channel, before.request_id)):
		host.ack(before.channel, before.request_id)


func enabled() -> bool:
	return WechatPlatform.is_wechat()


func configured(channel: String) -> bool:
	var host: Variant = WechatPlatform.host()
	return host != null and bool(host.hintChannelConfigured(channel))


func available(channel: String) -> bool:
	var host: Variant = WechatPlatform.host()
	return host != null and bool(host.hintChannelAvailable(channel))


func start(channel: String, id: String) -> String:
	var host: Variant = WechatPlatform.host()
	return str(host.startHintChannel(channel, id)) if host != null else "unavailable"


func result(channel: String, id: String) -> String:
	var host: Variant = WechatPlatform.host()
	# A disconnected bridge cannot tell whether the SDK has already rewarded this order.
	return str(host.hintChannelResult(channel, id)) if host != null else "waiting"


func ack(channel: String, id: String) -> void:
	var host: Variant = WechatPlatform.host()
	if host != null:
		host.ackHintChannel(channel, id)
