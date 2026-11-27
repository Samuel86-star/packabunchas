shader_type canvas_item;
render_mode unshaded, blend_premul_alpha;

uniform vec4 stage_bounds;
uniform vec2 origin;
uniform float beam_angle;
uniform float beam_strength;
// Radius and opacity for each ring, in stage coordinates.
uniform vec2 outer_wave;
uniform vec2 inner_wave;

varying vec2 stage_position;

void vertex() {
	stage_position = VERTEX;
}

vec4 premultiplied_glow(vec3 tint, float opacity) {
	return vec4(tint * opacity, opacity);
}

vec4 over_light(vec4 base, vec4 top) {
	return top + base * (1.0 - top.a);
}

void fragment() {
	vec2 offset = stage_position - origin;
	float radius = length(offset);
	float angle = atan(offset.y, offset.x) - beam_angle;
	float division = TAU / 12.0;
	float beam = floor(angle / division + 0.5);
	float across = abs(angle - beam * division);
	float reach = length(stage_bounds.zw - stage_bounds.xy) * (0.49 + mod(beam, 4.0) * 0.043);
	float width = 0.098 + mod(beam, 3.0) * 0.014;
	float sides = 1.0 - smoothstep(0.008, width, across);
	float ends = smoothstep(8.0, 58.0, radius) * (1.0 - smoothstep(reach * 0.47, reach, radius));
	vec4 radiance = premultiplied_glow(vec3(1.0, 0.76, 0.43), sides * sides * ends * beam_strength * 0.36);

	// A distance field has neither segment joins nor end caps.
	float outer_edge = abs(radius - outer_wave.x);
	float halo = 1.0 - smoothstep(0.65, 5.8, outer_edge);
	float core = 1.0 - smoothstep(0.83, 2.15, outer_edge);
	float inner = 1.0 - smoothstep(0.55, 1.65, abs(radius - inner_wave.x));
	radiance = over_light(radiance, premultiplied_glow(vec3(1.0, 0.61, 0.24), halo * outer_wave.y * 0.67));
	radiance = over_light(radiance, premultiplied_glow(vec3(1.0, 0.91, 0.67), core * outer_wave.y * 0.92));
	radiance = over_light(radiance, premultiplied_glow(vec3(1.0, 0.91, 0.67), inner * inner_wave.y * 0.90));

	vec2 margin = min(stage_position - stage_bounds.xy, stage_bounds.zw - stage_position);
	float edge_fade = smoothstep(0.0, 16.0, margin.x) * smoothstep(0.0, 24.0, margin.y);
	COLOR = radiance * edge_fade;
}
