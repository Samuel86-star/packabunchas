shader_type canvas_item;
render_mode unshaded, blend_disabled;

uniform sampler2D screen_texture : hint_screen_texture, repeat_disable, filter_nearest;
uniform float strength = 0.0;

float lens(vec2 point, vec2 radius) {
	float distance_from_center = length(point / radius);
	return distance_from_center < 0.48 ? mix(1.0, 0.35, distance_from_center / 0.48)
		: max(0.0, 0.35 * (1.0 - distance_from_center) / 0.52);
}

void fragment() {
	vec2 point = (UV - vec2(0.5)) * vec2(76.0, 60.0);
	vec3 result = texture(screen_texture, SCREEN_UV).rgb;
	result += (vec3(1.0) - result) * vec3(255, 179, 79) / 255.0 * lens(point, vec2(38, 30)) * 0.55 * strength;
	result += (vec3(1.0) - result) * vec3(255, 229, 153) / 255.0 * lens(point, vec2(12, 13)) * 0.64 * strength;
	COLOR = vec4(result, 1.0);
}
