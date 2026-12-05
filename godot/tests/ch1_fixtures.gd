extends RefCounted

static func normalize(value: Variant) -> Variant:
	if value is float and value == floor(value):
		return int(value)
	if value is Array:
		return value.map(normalize)
	if value is Dictionary:
		var result := {}
		for key in value:
			result[key] = normalize(value[key])
		return result
	return value


static func data(station: String) -> Dictionary:
	return normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-%s.json" % station)))


static func audit(station: String, number: int) -> Dictionary:
	for entry in data(station).levels:
		if int(entry.id) == number:
			return entry
	return {}
