extends RefCounted

const DEFAULTS := {&"sound": true, &"music": true, &"reduced_motion": false}
const SECTION := "preferences"

var _path: String
var _file := ConfigFile.new()
var _read_only := false
var _values := DEFAULTS.duplicate()


func _init(path: String) -> void:
	_path = path
	var result := _file.load(path)
	if result != OK:
		_read_only = result != ERR_FILE_NOT_FOUND
		return
	for key in DEFAULTS:
		var fallback: bool = _values[&"sound"] if key == &"music" else DEFAULTS[key]
		var stored = _file.get_value(SECTION, key, null) if _file.has_section_key(SECTION, key) else null
		if stored != null and not stored is bool:
			_read_only = true
		_values[key] = stored if stored is bool else fallback


func enabled(key: StringName) -> bool:
	return _values[key]


func toggle(key: StringName) -> bool:
	_values[key] = not _values[key]
	if _read_only:
		return false
	for preference in _values:
		_file.set_value(SECTION, preference, _values[preference])
	# Leave the prior preferences intact if writing or replacing the file fails.
	var temp := _path + ".tmp"
	if _file.save(temp) == OK and DirAccess.rename_absolute(temp, _path) == OK:
		return true
	if FileAccess.file_exists(temp):
		DirAccess.remove_absolute(temp)
	return false
