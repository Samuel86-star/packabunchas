extends Node

func _init() -> void:
	# Main::start instantiates autoloads before loading the project's main scene.
	print('WECHAT_SMOKE {"event":"smoke_project_entered","payload":{}}')
