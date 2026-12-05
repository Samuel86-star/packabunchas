extends RefCounted

## Water, lamp and painting share coordinates in the 1440 × 3116 master.
## Each layer can be imported at a different resolution.
static func region(reference: Rect2, texture: Texture2D) -> Rect2:
	var scale := texture.get_size() / Vector2(1440, 3116)
	return Rect2(reference.position * scale, reference.size * scale)
