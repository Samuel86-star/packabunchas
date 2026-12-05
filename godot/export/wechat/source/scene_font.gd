extends FontVariation
## Initialize before an outer FontVariation reads this face. PackedScene then
## replaces the unused template face with a fresh scene-owned base/fallback pair.
@export var source_font: FontFile:
	set(value):
		source_font = value
		if value != null:
			base_font = WechatFonts.create(value)


func _setup_local_to_scene() -> void:
	base_font = WechatFonts.create(source_font)
