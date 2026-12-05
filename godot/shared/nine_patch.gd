extends RefCounted
## Explicit source and destination margins keep each approved skin's corners.
## Callers own texture choice, cap scale, layout, and live text.

const CHART_SKINS := preload("res://assets/chart-play/art.tres")
static var _chart_regions: Dictionary = _read_chart_margins()


static func _read_chart_margins() -> Dictionary:
	var regions := {}
	for asset: Dictionary in CHART_SKINS.data.ui.assets:
		if asset.has("sliceLTRB"):
			var cuts: Array = asset.sliceLTRB
			regions[asset.id] = Vector4(cuts[0], cuts[1], cuts[2], cuts[3])
	return regions


static func chart_margins(key: String) -> Vector4:
	assert(_chart_regions.has(key), "Missing approved nine-patch cuts: " + key)
	return _chart_regions.get(key, Vector4.ZERO)


static func scaled(canvas: CanvasItem, texture: Texture2D, box: Rect2,
		margins: Vector4, cap: float, tint := Color.WHITE, region := Rect2()) -> void:
	if region.has_area():
		var trimmed_end := texture.get_size() - region.end
		margins -= Vector4(region.position.x, region.position.y, trimmed_end.x, trimmed_end.y)
	var fit := cap * minf(1.0, minf(box.size.x / maxf(1.0, cap * (margins.x + margins.z) + 1),
		box.size.y / maxf(1.0, cap * (margins.y + margins.w) + 1)))
	paint(canvas, texture, box, margins, margins * fit, tint, region)


static func paint(canvas: CanvasItem, texture: Texture2D, box: Rect2,
		source_margins: Vector4, target_margins: Vector4, tint := Color.WHITE, region := Rect2()) -> void:
	if not region.has_area():
		region = Rect2(Vector2.ZERO, texture.get_size())
	var pixels := region.size
	var xs := [0.0, source_margins.x, pixels.x - source_margins.z, pixels.x]
	var ys := [0.0, source_margins.y, pixels.y - source_margins.w, pixels.y]
	var dx := [0.0, target_margins.x, box.size.x - target_margins.z, box.size.x]
	var dy := [0.0, target_margins.y, box.size.y - target_margins.w, box.size.y]
	for row in 3:
		for column in 3:
			var source := Rect2(xs[column], ys[row], xs[column + 1] - xs[column], ys[row + 1] - ys[row])
			source.position += region.position
			var destination := Rect2(box.position + Vector2(dx[column], dy[row]),
				Vector2(dx[column + 1] - dx[column], dy[row + 1] - dy[row]))
			if destination.has_area():
				canvas.draw_texture_rect_region(texture, destination, source, tint, false, true)
