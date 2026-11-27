extends RefCounted
## World coordinates and picking share this orthographic camera.
const FACE_CORNERS := [
	[Vector3(0,0,1), Vector3(1,0,1), Vector3(1,1,1), Vector3(0,1,1)],
	[Vector3(1,0,0), Vector3(1,1,0), Vector3(1,1,1), Vector3(1,0,1)],
	[Vector3(0,1,0), Vector3(1,1,0), Vector3(1,1,1), Vector3(0,1,1)],
]
const NORMALS := [Vector3i(0,0,1), Vector3i(1,0,0), Vector3i(0,1,0)]

var origin: Vector2
var yaw: float
var pitch: float
var unit: Vector2
var rise: float
var pivot: Vector3


func _init(center: Vector2, heading: float, elevation: float, scale_xy: Vector2, scale_z: float,
		world_pivot := Vector3(1.5, 1.5, 0.0)) -> void:
	origin = center
	yaw = heading
	pitch = elevation
	unit = scale_xy
	rise = scale_z
	pivot = world_pivot


func project(at: Vector3) -> Vector2:
	var delta := at - pivot
	var side := Vector2(cos(yaw), -sin(yaw))
	var front := Vector2(sin(yaw), cos(yaw))
	var plane := Vector2(delta.x, delta.y)
	return origin + Vector2(plane.dot(side) * unit.x, plane.dot(front) * unit.y * pitch - delta.z * rise)


func unproject(at: Vector2, z: float) -> Vector3:
	var delta := at - origin
	var side := Vector2(cos(yaw), -sin(yaw))
	var front := Vector2(sin(yaw), cos(yaw))
	var plane := side * delta.x / unit.x + front * (delta.y + (z - pivot.z) * rise) / (unit.y * pitch)
	return Vector3(plane.x + pivot.x, plane.y + pivot.y, z)


func depth(at: Vector3) -> float:
	var front := sin(yaw) * at.x + cos(yaw) * at.y
	return front + at.z * unit.y * pitch / rise


func quad(corners: Array) -> PackedVector2Array:
	var shape := PackedVector2Array()
	for at: Vector3 in corners:
		shape.append(project(at))
	return shape


func faces(cells: Array, id: String, alpha := 1.0, shift := Vector3.ZERO,
		rotation := Basis.IDENTITY) -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	var towards := Vector3(sin(yaw),cos(yaw),unit.y*pitch/rise)
	for cell: Vector3i in cells:
		for side in 3:
			for sign_value in [-1,1]:
				var normal: Vector3i = NORMALS[side] * sign_value
				if cell + normal in cells:
					continue
				var surface := rotation * Vector3(normal)
				if surface.dot(towards) <= 0.0001:
					continue
				var delta := Vector3(normal) if sign_value < 0 else Vector3.ZERO
				var corners: Array[Vector3] = []
				for corner: Vector3 in FACE_CORNERS[side]:
					corners.append(rotation * (Vector3(cell) + corner + delta) + shift)
				result.append({"id":id,"cell":cell,"normal":normal,"side":side,
					"points":quad(corners),"world":corners,"depth":depth((corners[0]+corners[2])*0.5),
					"alpha":alpha})
	return result


static func normalized_shift(cells: Array, rotation: Basis) -> Vector3:
	var minimum := Vector3(INF,INF,INF)
	for cell: Vector3i in cells:
		for x in 2:
			for y in 2:
				for z in 2:
					minimum = minimum.min(rotation * Vector3(cell + Vector3i(x,y,z)))
	return -minimum if not cells.is_empty() else Vector3.ZERO


static func hit(faces_at: Array[Dictionary], point: Vector2) -> Dictionary:
	for index in range(faces_at.size() - 1, -1, -1):
		var face := faces_at[index]
		var points: PackedVector2Array = face.points
		if not Geometry2D.is_point_in_polygon(point, points):
			continue
		var plane := Transform2D(points[1] - points[0], points[3] - points[0], points[0])
		if absf(plane.determinant()) < 0.0001:
			continue
		var uv := plane.affine_inverse() * point
		var world: Array = face.world
		return {"id": face.id, "normal": face.normal,
			"grab": world[0] + (world[1] - world[0]) * uv.x + (world[3] - world[0]) * uv.y}
	return {}


static func order(faces_at: Array) -> void:
	faces_at.sort_custom(func(a: Dictionary, b: Dictionary): return a.depth < b.depth)
