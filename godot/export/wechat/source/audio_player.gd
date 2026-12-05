extends Node
class_name WechatAudioPlayer

signal finished
@export var audio_path := ""
@export var loop := false
@export var bus := &"Master"
@export var pitch_scale := 1.0
@export var volume_db := 0.0:
	set(value):
		volume_db = value
		_update()
var volume_linear: float:
	get:
		return db_to_linear(volume_db)
	set(value):
		volume_db = linear_to_db(maxf(value, 0.0001))
var stream_paused := false:
	set(value):
		stream_paused = value
		_update()
var playing := false
var _callback: JavaScriptObject

func play(from_position := 0.0) -> void:
	if audio_path.is_empty():
		return
	stop()
	playing = true
	var api := WechatPlatform.host()
	if api == null:
		return
	_callback = JavaScriptBridge.create_callback(func(_args: Array):
		playing = false
		finished.emit())
	api.playAudio(str(get_instance_id()), audio_path, str(bus), volume_linear,
		pitch_scale, from_position, loop, stream_paused, _callback)

func stop() -> void:
	playing = false
	var api := WechatPlatform.host()
	if api != null:
		api.stopAudio(str(get_instance_id()))

func _update() -> void:
	if not playing:
		return
	var api := WechatPlatform.host()
	if api != null:
		api.updateAudio(str(get_instance_id()), volume_linear, stream_paused)

func _exit_tree() -> void:
	stop()
