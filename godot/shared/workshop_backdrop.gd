extends RefCounted

const PortraitLayout := preload("res://shared/portrait_layout.gd")


## The workshop fills the tablet independently of the board and its hit targets.
static func fit_layer(layer: Control, screen: Vector2, board: Control) -> void:
	var origin := board.position
	var zoom := board.scale
	if PortraitLayout.height_limited(screen):
		zoom = Vector2.ONE * maxf(screen.x / board.size.x, screen.y / board.size.y)
		origin = (screen - board.size * zoom) * 0.5
	# Bridge nests the backdrop in the board. Convoy draws it alongside the board.
	if layer.get_parent() == board:
		origin = (origin - board.position) / board.scale
		zoom /= board.scale
	layer.size = board.size
	layer.position = origin
	layer.scale = zoom


## Water, lamp and painting share coordinates in the 1440 × 3116 master.
## Each layer can be imported at a different resolution.
static func region(reference: Rect2, texture: Texture2D) -> Rect2:
	var scale := texture.get_size() / Vector2(1440, 3116)
	return Rect2(reference.position * scale, reference.size * scale)
