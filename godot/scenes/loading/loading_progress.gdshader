shader_type canvas_item;

uniform float progress : hint_range(0.0, 1.0) = 0.0;

float rounded_box(vec2 point, vec2 half_size, float radius) {
	vec2 edge = abs(point) - half_size + radius;
	return length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - radius;
}

float plate_edge(vec2 point, vec2 half_size, float chamfer) {
	vec2 edge = abs(point) - half_size;
	return max(max(edge.x, edge.y), (edge.x + edge.y + chamfer) * 0.7071);
}

float coverage(float distance_to_edge, float feather) {
	return 1.0 - smoothstep(-feather, feather, distance_to_edge);
}

void fragment() {
	vec2 point = (UV - vec2(0.5)) * vec2(434.0, 56.0);
	float body_edge = plate_edge(point, vec2(210.0, 24.0), 15.0);
	float shadow_edge = plate_edge(point - vec2(0.0, 2.0), vec2(212.0, 26.0), 15.0);
	float body = coverage(body_edge, 0.8);
	float seat = coverage(plate_edge(point, vec2(206.0, 20.0), 13.0), 0.9);
	float shadow = 0.52 * coverage(shadow_edge, 2.3);
	float lit = smoothstep(-25.0, 26.0, point.y);
	float grain = sin(point.x * 2.6 + point.y * 1.3) * 0.014;

	vec3 copper = mix(vec3(0.74, 0.54, 0.30), vec3(0.30, 0.19, 0.11), lit);
	vec3 housing = mix(vec3(0.37, 0.30, 0.22), vec3(0.55, 0.39, 0.24), lit) + grain;
	vec3 ink = mix(copper, housing, seat);
	float rim_face = coverage(rounded_box(point, vec2(187.0, 15.0), 12.0), 0.8);
	float well = coverage(rounded_box(point, vec2(184.0, 12.0), 10.0), 0.8);
	vec3 inner_rim = mix(vec3(0.30, 0.20, 0.12), vec3(0.74, 0.53, 0.30), lit);
	ink = mix(ink, inner_rim, rim_face);
	ink = mix(ink, mix(vec3(0.095, 0.082, 0.063), vec3(0.17, 0.13, 0.083), lit), well);

	vec2 screw = vec2(abs(point.x) - 196.5, point.y);
	float head = coverage(length(screw) - 3.5, 0.7);
	vec3 screw_brass = mix(vec3(0.84, 0.67, 0.41), vec3(0.34, 0.22, 0.13),
		smoothstep(-3.0, 2.0, screw.y));
	ink = mix(ink, screw_brass, head);

	const float half_well = 181.0;
	float amp = clamp(progress, 0.0, 1.0) * half_well;
	if (amp > 0.0) {
		vec2 fill_point = point - vec2(amp - half_well, 0.0);
		float gold_shape = coverage(rounded_box(fill_point,
			vec2(amp, 9.0), min(amp, 8.0)), 0.85);
		float leaf = smoothstep(-9.0, 10.0, point.y);
		vec3 amber = mix(vec3(0.99, 0.78, 0.43), vec3(0.68, 0.34, 0.12), leaf);
		float sheen = smoothstep(-9.0, -5.0, point.y) * (1.0 - smoothstep(-4.0, 2.0, point.y));
		ink = mix(ink, amber + sheen * vec3(0.075, 0.064, 0.043), gold_shape * well);
	}

	COLOR = vec4(mix(vec3(0.06, 0.075, 0.065), ink, body), max(body, shadow) * COLOR.a);
}
