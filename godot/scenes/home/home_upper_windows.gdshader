shader_type canvas_item;
render_mode unshaded;

// Local, transparent accents over the approved art, before SceneCopy. No
// screen texture or TIME: a zero strength cannot alter the underlying pixel.
uniform float strength : hint_range(0.0, 1.0) = 0.0;
uniform bool chart = false;

float segment(vec2 p, vec2 a, vec2 b) {
	vec2 line = b - a;
	return length(p - a - line * clamp(dot(p - a, line) / dot(line, line), 0.0, 1.0));
}

float pane(vec2 p) {
	// Perspective-fitted LEFT window glass. Keep the outer wood, central
	// mullions and thin crossbars clear instead of laying a halo on the wall.
	float x = (p.x - 47.0) / 29.0;
	float y = (p.y - (384.0 - 12.0 * x)) / (30.0 + 6.0 * x);
	float edge = smoothstep(0.015, 0.07, x) * (1.0 - smoothstep(0.93, 0.98, x));
	edge *= smoothstep(0.03, 0.09, y) * (1.0 - smoothstep(0.91, 0.97, y));
	float columns = min(min(abs(x - 0.18), abs(x - 0.41)), abs(x - 0.67));
	float bars = min(min(abs(y - 0.25), abs(y - 0.51)), abs(y - 0.77));
	return edge * smoothstep(0.025, 0.055, columns) * smoothstep(0.02, 0.045, bars);
}

void fragment() {
	vec3 tint;
	float light;
	if (!chart) {
		vec2 p = vec2(45.0, 370.0) + UV * vec2(33.0, 47.0);
		float book_glow = exp(-dot((p - vec2(62.0, 399.0)) / vec2(20.0, 24.0),
			(p - vec2(62.0, 399.0)) / vec2(20.0, 24.0)));
		light = pane(p) * book_glow * 0.15;
		tint = vec3(1.0, 0.84, 0.44);
	} else {
		vec2 p = vec2(497.0, 365.0) + UV * vec2(124.0, 47.0);
		// Trace only the six original stars and their existing constellation.
		vec2 a = vec2(508.5, 390.5);
		vec2 b = vec2(515.5, 377.5);
		vec2 c = vec2(533.0, 380.5);
		vec2 d = vec2(549.5, 370.5);
		vec2 e = vec2(565.0, 382.0);
		vec2 f = vec2(535.5, 400.0);
		float line_distance = min(min(segment(p, a, b), segment(p, b, c)), segment(p, c, d));
		line_distance = min(line_distance, min(segment(p, d, e), segment(p, e, f)));
		line_distance = min(line_distance, min(segment(p, f, a), segment(p, c, f)));
		float star_distance = min(min(min(length(p-a), length(p-b)), min(length(p-c), length(p-d))), min(length(p-e), length(p-f)));
		float arch = (1.0 - smoothstep(0.94, 1.0, length((p - vec2(559.0, 389.0)) / vec2(61.0, 44.0))))
			* (1.0 - smoothstep(406.0, 410.0, p.y));
		light = arch * (0.11 * exp(-line_distance * line_distance / 1.2)
			+ 0.13 * exp(-star_distance * star_distance / 7.0));
		tint = vec3(0.48, 0.86, 0.89);
	}
	COLOR = vec4(tint, light * strength);
}
