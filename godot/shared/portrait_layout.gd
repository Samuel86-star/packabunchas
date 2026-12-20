extends RefCounted

const DESIGN := Vector2(720.0, 1280.0)
const FIRST_STATION_Y := 197.0
const LAST_STATION_Y := 1160.0


static func needs_column(view: Vector2, safe: Rect2, pixel: Vector2) -> bool:
	return view.x > 0.0 and view.y > 0.0 and (view.y < 1.30 * view.x \
		or (view.y < 1.75 * view.x and safe.size.y < 680.0 * pixel.y))


static func needs_unfold(window: Vector2) -> bool:
	# Logical window units, independent of device pixel ratio and render scale.
	return window.x > 0 and window.y > 0 and maxf(window.x, window.y) < 480.0 \
		and minf(window.x, window.y) >= 0.8 * maxf(window.x, window.y)


static func height_limited(view: Vector2) -> bool:
	# Keep the authored 320 × 568 phone layout, including its pixel rounding.
	return view.x > 0.0 and view.y > 0.0 and view.y < 1.75 * view.x


static func is_wide_portrait(view: Vector2) -> bool:
	return height_limited(view) and view.y > view.x


static func fit(view: Vector2, safe: Rect2) -> Transform2D:
	if height_limited(view):
		if view.y < 1.30 * view.x and safe.has_area():
			# Fit the whole interactive height, including the lowest station.
			var scale := minf(safe.size.x / DESIGN.x, safe.size.y / (LAST_STATION_Y - FIRST_STATION_Y))
			var origin := safe.get_center() - Vector2(360, (FIRST_STATION_Y + LAST_STATION_Y) * 0.5) * scale
			return Transform2D(Vector2(scale, 0), Vector2(0, scale), origin)
		# Match plateViewport in startup-screen.js. Crop sky and foreground,
		# protecting the highest tag (298) and the retry note (1165) where possible.
		var zoom := view.x / DESIGN.x
		var offset := minf((view.y - DESIGN.y * zoom) * 0.43, safe.end.y - 1173.0 * zoom)
		offset = maxf(offset, safe.position.y - 286.0 * zoom)
		return Transform2D(Vector2(zoom, 0), Vector2(0, zoom), Vector2(0, offset))
	var factor := minf(safe.size.x / DESIGN.x, view.y / DESIGN.y)
	var station_top := safe.position.y + 60.0
	var station_bottom := safe.end.y - 8.0
	factor = minf(factor, (station_bottom - station_top) / (LAST_STATION_Y - FIRST_STATION_Y))
	var left := safe.get_center().x - DESIGN.x * factor / 2.0
	var top := clampf((view.y - DESIGN.y * factor) * 0.43,
		station_top - FIRST_STATION_Y * factor, station_bottom - LAST_STATION_Y * factor)
	return Transform2D(Vector2(factor, 0.0), Vector2(0.0, factor), Vector2(left, top))


static func draw_sides(canvas: Control, center: Rect2, texture: Texture2D) -> void:
	if texture == null or center.position.x <= 0.5 or canvas.size.y >= 1.30 * canvas.size.x:
		return
	# Continue the metal surround, sampling only the unlettered sides of the plate.
	var source := texture.get_size()
	for right in [false, true]:
		var left := center.end.x if right else 0.0
		var width := canvas.size.x - left if right else center.position.x
		var sample := Rect2(Vector2(0.82 if right else 0.0, 0.55) * source, Vector2(0.18, 0.35) * source)
		canvas.draw_texture_rect_region(texture, Rect2(left, 0, width, canvas.size.y), sample)
		var seam := left if right else width
		canvas.draw_line(Vector2(seam, 0), Vector2(seam, canvas.size.y), Color("#b08c55"), 2.0)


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
