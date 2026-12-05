extends RefCounted


static func next_level(current: int, last: int) -> int:
	return current + 1 if current > 0 and current < last else 0


static func label(next: int) -> String:
	return "继续第%d关" % next if next > 0 else "返回航线"
