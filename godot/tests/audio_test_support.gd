extends RefCounted


## Capture before stop() if the test stops its players before teardown.
static func playbacks(owner: Node) -> Array[WeakRef]:
	var playing: Array[WeakRef] = []
	for player: AudioStreamPlayer in owner.find_children("*", "AudioStreamPlayer", true, false):
		if player.has_stream_playback():
			playing.append(weakref(player.get_stream_playback()))
	return playing


## Queueing a scene for deletion stops its players. The mixer can still hold the
## playback until its next update, even after the node has left the tree.
static func free_and_wait(owner: Node, stopped: Array[WeakRef] = []) -> bool:
	var tree := owner.get_tree()
	var playing := playbacks(owner)
	playing.append_array(stopped)
	owner.queue_free()
	await tree.process_frame
	var deadline := Time.get_ticks_msec() + 2000
	for playback in playing:
		while playback.get_ref() != null:
			if Time.get_ticks_msec() >= deadline:
				return false
			await tree.process_frame
	return true
