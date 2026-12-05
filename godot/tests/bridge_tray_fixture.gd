extends RefCounted
## Legal setup and pointer gestures shared by native captures and board checks.
const BridgeProjection := preload("res://scenes/bridge-workshop/bridge_projection.gd")


static func face_point(board: Control, id: String, on_tray: bool, normal := Vector3i.ZERO) -> Vector2:
	var faces: Array = board.art.tray_faces(board,board.page) if on_tray else board.art.board_faces(board,board.camera())
	for face: Dictionary in faces:
		if face.id != id or (normal != Vector3i.ZERO and face.normal != normal):
			continue
		var points: PackedVector2Array = face.points
		var at := (points[0]+points[2])*0.5
		var hit := BridgeProjection.hit(faces,at)
		if hit.get("id","") == id and (normal == Vector3i.ZERO or hit.normal == normal):
			return at
	return Vector2.INF


static func tap(board: Control, at: Vector2) -> void:
	board._pointer_down(at,-1)
	board._pointer_up(at)


static func flip_on_board(board: Control, id: String, count: int) -> bool:
	# Find one placement legal before and after every real +X face tap.
	var turns: Array[int] = [int(board.attempt.turns[id])]
	for step in count:
		turns.append(board.attempt.rotated_turn(id,"X",1,turns[-1]))
	var pose := Vector3i(-1,-1,-1)
	for x in 3:
		for y in 3:
			var possible := Vector3i(x,y,0)
			var valid := true
			for turn in turns:
				valid = valid and board.attempt.candidate(id,possible,turn).ok
			if valid:
				pose = possible
	if pose.x < 0 or not board.attempt.place(id,pose):
		return false
	board._select("")
	board._refresh()
	for step in count:
		var at := face_point(board,id,false,Vector3i(1,0,0))
		if at == Vector2.INF:
			return false
		tap(board,at)
		if int(board.attempt.turns[id]) != turns[step+1]:
			return false
	return true


static func return_to_tray(board: Control, id: String) -> bool:
	var at := face_point(board,id,false)
	if at == Vector2.INF:
		return false
	board._pointer_down(at,-1)
	board._pointer_move(at+Vector2(0,12))
	board._pointer_move(board.layout.tray.get_center())
	board._pointer_up(board.layout.tray.get_center())
	return not board.attempt.poses.has(id) and board.held_id.is_empty()


static func select_tray(board: Control, id: String) -> bool:
	var ids: Array = board.tray_ids(board.page)
	if id not in ids:
		return false
	tap(board,board.tray_slot(ids.find(id),ids.size()).get_center())
	return board.selected == id


static func drop_pending(board: Control, id: String, pose: Vector3i) -> bool:
	var at := face_point(board,id,true)
	if at == Vector2.INF:
		return false
	board._pointer_down(at,-1)
	board._pointer_move(at-Vector2(0,25))
	if board.held_id != id:
		board.cancel_gesture()
		return false
	board.change_layer(pose.z)
	var destination: Vector2 = board.camera().project(Vector3(pose)+Vector3(board._grab.grab))
	board._pointer_move(destination)
	board._pointer_up(destination)
	return board.attempt.poses.get(id,Vector3i(-1,-1,-1)) == pose


