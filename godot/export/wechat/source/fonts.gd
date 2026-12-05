extends RefCounted
class_name WechatFonts
## Raw resources carry font bytes only. Every drawable face and fallback belongs
## to its scene/painter; no static Font or raster atlas survives station teardown.

const JOURNAL := preload("res://assets/star-journal.ttf")


static func create(source: FontFile) -> FontFile:
	var face := source.duplicate() as FontFile
	face.fallbacks = []
	face.allow_system_fallback = false
	if source != JOURNAL:
		var fallback := JOURNAL.duplicate() as FontFile
		fallback.fallbacks = []
		fallback.allow_system_fallback = false
		face.fallbacks = [fallback]
	return face


static func for_canvas(canvas: CanvasItem, source: FontFile) -> FontFile:
	var key := ("_wechat_font_%d" % source.get_instance_id()).replace("-", "n")
	if not canvas.has_meta(key):
		canvas.set_meta(key, create(source))
	return canvas.get_meta(key) as FontFile
