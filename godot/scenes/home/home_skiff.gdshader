shader_type canvas_item;
render_mode unshaded;

uniform sampler2D cargo_texture : source_color, filter_linear, repeat_disable;
uniform sampler2D empty_texture : source_color, filter_linear, repeat_disable;
uniform sampler2D water_mask : filter_linear, repeat_disable;
uniform sampler2D return_mask : filter_linear, repeat_disable;
uniform vec2 course_center;
uniform float course_scale = 1.0;
uniform float hull_bob = 0.0;
uniform float hull_angle = 0.0;
uniform bool returning = false;
uniform float track_time = 0.0;
varying vec2 stage_position;

void vertex() {
	stage_position = VERTEX;
}

vec2 rotate_point(vec2 p, float angle) {
	float c = cos(angle);
	float s = sin(angle);
	return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float pulse(float t, float start, float peak, float end) {
	return smoothstep(start, peak, t) * (1.0 - smoothstep(peak, end, t));
}

// Premultiplied intermediates reproduce Canvas source-over stacking.
vec4 over(vec4 below, vec4 above) {
	return vec4(above.rgb * above.a + below.rgb * (1.0 - above.a), above.a + below.a * (1.0 - above.a));
}

vec4 glow(vec2 p, vec2 center, vec2 radii, vec3 color, float opacity, float angle) {
	float d = length(rotate_point(p - center, -angle) / radii);
	float falloff = d < 0.48 ? mix(1.0, 0.35, d / 0.48) : mix(0.35, 0.0, (d - 0.48) / 0.52);
	return vec4(color / 255.0, opacity * max(0.0, falloff));
}

float cargo_line_distance(vec2 p) {
	vec2 a = vec2(-84.0, 10.0);
	vec2 b = vec2(-67.0, 5.0);
	vec2 c = vec2(-44.0, 4.0);
	float result = 1000.0;
	vec2 previous = a;
	for (int i = 1; i <= 16; i++) {
		float u = float(i) / 16.0;
		vec2 next = (1.0 - u) * (1.0 - u) * a + 2.0 * (1.0 - u) * u * b + u * u * c;
		vec2 edge = next - previous;
		float v = clamp(dot(p - previous, edge) / dot(edge, edge), 0.0, 1.0);
		result = min(result, length(p - previous - v * edge));
		previous = next;
	}
	return result;
}

void fragment() {
	vec4 canvas_tint = COLOR;
	vec2 p = stage_position - course_center;
	vec4 painted = vec4(0.0);
	if (returning) {
		float wake = pulse(track_time, 6.05, 8.8, 14.9);
		vec2 w = rotate_point(p, -(radians(32.0) - hull_angle)) / course_scale;
		painted = over(painted, glow(w, vec2(2.0, 4.0), vec2(39.0, 7.0), vec3(20.0, 67.0, 89.0), 0.40, 0.0));
		painted = over(painted, glow(w, vec2(47.0, -4.0), vec2(27.0, 3.0), vec3(156.0, 216.0, 229.0), 0.68 * wake, -0.18));
		painted = over(painted, glow(w, vec2(50.0, 7.0), vec2(25.0, 3.3), vec3(196.0, 229.0, 236.0), 0.82 * wake, 0.19));
	} else {
		float wake = pulse(track_time, 5.5, 8.4, 13.85);
		painted = over(painted, glow(p, vec2(0.0, 1.0), vec2(46.0, 6.0), vec3(20.0, 67.0, 89.0), 0.45, 0.15));
		painted = over(painted, glow(p, vec2(-55.0, -5.0), vec2(28.0, 3.1), vec3(153.0, 211.0, 225.0), 0.78 * wake, 0.22));
		painted = over(painted, glow(p, vec2(-59.0, 5.0), vec2(26.0, 3.4), vec3(178.0, 222.0, 227.0), 0.79 * wake, -0.10));
		float along = clamp((p.x + 84.0) / 40.0, 0.0, 1.0);
		float intensity = along < 0.67 ? mix(0.0, 0.82, along / 0.67) : mix(0.82, 0.26, (along - 0.67) / 0.33);
		float distance_to_line = cargo_line_distance(p);
		float aa = max(fwidth(distance_to_line), 0.01);
		float coverage = 1.0 - smoothstep(1.3 - aa * 0.5, 1.3 + aa * 0.5, distance_to_line);
		painted = over(painted, vec4(vec3(199.0, 231.0, 234.0) / 255.0, coverage * intensity * wake));
	}
	// Undo the stage conversion, course scale and hull rotation, in that order.
	vec2 local = p / vec2(942.0 / 720.0, -1670.0 / 1280.0) / course_scale;
	local.y -= hull_bob;
	local = rotate_point(local, -hull_angle);
	vec2 dimensions = returning ? vec2(79.0, 58.0) : vec2(86.0, 40.0);
	float attachment_y = returning ? 10.8 : 17.45;
	vec2 uv = vec2(0.5 + local.x / dimensions.x, 0.5 - (local.y - attachment_y) / dimensions.y);
	if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
		vec4 hull = returning ? texture(empty_texture, uv) : texture(cargo_texture, uv);
		painted = over(painted, hull);
	}
	float mask = 0.0;
	if (returning) {
		float shadow = 0.56 * smoothstep(12.6, 14.3, track_time);
		painted.rgb = mix(painted.rgb, vec3(24.0, 43.0, 69.0) / 255.0 * painted.a, shadow);
		vec2 mask_uv = (stage_position / vec2(942.0 / 720.0, 1670.0 / 1280.0) - vec2(250.0, 545.0)) / vec2(430.0, 390.0);
		if (all(greaterThanEqual(mask_uv, vec2(0.0))) && all(lessThanEqual(mask_uv, vec2(1.0)))) {
			mask = texture(return_mask, mask_uv).a;
		}
	} else {
		mask = texture(water_mask, stage_position / vec2(942.0, 1670.0)).a;
	}
	COLOR = vec4(painted.rgb / max(painted.a, 0.00001), painted.a * mask) * canvas_tint;
}
