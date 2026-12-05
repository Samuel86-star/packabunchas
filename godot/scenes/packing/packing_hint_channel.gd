extends RefCounted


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
