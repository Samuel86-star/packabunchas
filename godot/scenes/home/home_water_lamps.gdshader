shader_type canvas_item;
render_mode unshaded, blend_premul_alpha;

uniform float strength = 0.0;

float lens(vec2 point, vec2 radius) {
	float distance_from_center = length(point / radius);
	return distance_from_center < 0.48 ? mix(1.0, 0.35, distance_from_center / 0.48)
		: max(0.0, 0.35 * (1.0 - distance_from_center) / 0.52);
}

void fragment() {
	vec2 point = (UV - vec2(0.5)) * vec2(76.0, 60.0);
	vec3 first = vec3(255, 179, 79) / 255.0 * lens(point, vec2(38, 30)) * 0.55 * strength;
	vec3 second = vec3(255, 229, 153) / 255.0 * lens(point, vec2(12, 13)) * 0.64 * strength;
	// Combine the original two light sources before one premultiplied blend.
	// Alpha carries their strongest channel so bright backgrounds retain detail.
	vec3 light = vec3(1.0) - (vec3(1.0) - first) * (vec3(1.0) - second);
	float opacity = max(light.r, max(light.g, light.b));
	COLOR = vec4(light, opacity);
}
