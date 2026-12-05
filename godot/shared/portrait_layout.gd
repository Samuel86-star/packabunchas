extends RefCounted

const DESIGN := Vector2(720.0, 1280.0)
const FIRST_STATION_Y := 197.0
const LAST_STATION_Y := 1160.0


static func fit(view: Vector2, safe: Rect2) -> Transform2D:
	var factor := minf(safe.size.x / DESIGN.x, view.y / DESIGN.y)
	var station_top := safe.position.y + 60.0
	var station_bottom := safe.end.y - 8.0
	factor = minf(factor, (station_bottom - station_top) / (LAST_STATION_Y - FIRST_STATION_Y))
	var left := safe.get_center().x - DESIGN.x * factor / 2.0
	var top := clampf((view.y - DESIGN.y * factor) * 0.43,
		station_top - FIRST_STATION_Y * factor, station_bottom - LAST_STATION_Y * factor)
	return Transform2D(Vector2(factor, 0.0), Vector2(0.0, factor), Vector2(left, top))


static func safe_area(view: Vector2) -> Rect2:
	if WechatPlatform.host() != null:
		return WechatPlatform.safe_area(view)
	if OS.get_name() == "Android" or OS.get_name() == "iOS":
		var pixels := DisplayServer.window_get_size()
		var usable := DisplayServer.get_display_safe_area()
		if usable.has_area() and pixels.x > 0 and pixels.y > 0:
			var factor := view / Vector2(pixels)
			return Rect2(Vector2(usable.position) * factor, Vector2(usable.size) * factor).intersection(Rect2(Vector2.ZERO, view))
	return Rect2(Vector2.ZERO, view)
