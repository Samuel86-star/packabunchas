shader_type canvas_item;
render_mode unshaded, blend_disabled;

uniform sampler2D dock : source_color, repeat_disable, filter_linear_mipmap;
uniform sampler2D water_mask : repeat_disable, filter_linear;
uniform sampler2D warm_mask : repeat_disable, filter_linear;
uniform float phase = 0.0;
uniform float displacement_blend = 0.0;
uniform float startup_blend = 0.0;
uniform int glow_count = 0;
uniform vec4 glow_rects[39];
uniform vec4 glow_colors[39];
// Conservative ordered candidates for each 32-unit horizontal stage row.
uniform vec2 glow_rows[53];
uniform float reflection_strength[6];
uniform float lamp_strength[5];

varying vec2 stage_position;

void vertex() {
	stage_position = VERTEX;
}

const vec2 STAGE = vec2(942.0, 1670.0);

float lens(vec2 point, vec4 ellipse) {
	vec2 distance_from_center = abs((point - ellipse.xy) / ellipse.zw);
	if (max(distance_from_center.x, distance_from_center.y) >= 1.0) { return 0.0; }
	float radius = length(distance_from_center);
	// Exact three stops of the Canvas radial gradient, not a Gaussian halo.
	return radius < 0.48 ? mix(1.0, 0.35, radius / 0.48) : max(0.0, 0.35 * (1.0 - radius) / 0.52);
}

vec2 dock_uv(vec2 stage_uv) {
	// Source is the full 1440 × 3312 master; the core starts at source Y=352.
	return vec2(stage_uv.x, (352.0 + stage_uv.y * 2560.0) / 3312.0);
}

void fragment() {
	// Godot 4.7.2 retains names of global constant arrays after shader release.
	const vec2 REFLECTION_CENTERS[6] = {vec2(327, 936), vec2(586, 944), vec2(430, 1487), vec2(566, 1519), vec2(686, 1565), vec2(908, 1620)};
	const vec4 LAMPS[5] = {vec4(325, 812, 38, 35), vec4(589, 812, 38, 35), vec4(270, 414, 28, 28), vec4(691, 498, 20, 20), vec4(314, 1251, 26, 26)};
	const vec3 LAMP_COLORS[5] = {vec3(255, 167, 57), vec3(255, 167, 57), vec3(255, 188, 85), vec3(255, 166, 67), vec3(255, 161, 56)};

	vec2 stage_uv = stage_position / STAGE;
	vec2 point = stage_position;
	vec3 result = texture(dock, dock_uv(stage_uv)).rgb;
	float mask_alpha = texture(water_mask, stage_uv).r;
	if (mask_alpha > 0.0 && point.y >= 770.0) {
		// Keep the source painter's 3-unit horizontal bands. Both source and
		// destination are masked, so a displaced bank cannot bleed into water.
		float band_y = 770.0 + floor((point.y - 770.0) / 3.0) * 3.0;
		float reflection_scale = 1.0 + 0.60 * smoothstep(800.0, 1420.0, band_y);
		float dx = (sin(phase * 3.0 + band_y * 0.066) - sin(band_y * 0.066)) * reflection_scale * 2.1;
		vec2 source_uv = stage_uv - vec2(dx / STAGE.x, 0.0);
		float source_alpha = texture(water_mask, source_uv).r;
		if (source_uv.x < 0.0 || source_uv.x > 1.0) { source_alpha = 0.0; }
		result = mix(result, texture(dock, dock_uv(source_uv)).rgb, displacement_blend * mask_alpha * source_alpha);
	}
	if (mask_alpha > 0.0) {
		// Accumulate the source-over light buffer in premultiplied form, then
		// screen it once. This preserves overlaps between individual streaks.
		vec3 water_light = vec3(0.0);
		float warm_alpha = texture(warm_mask, stage_uv).r;
		for (int i = 0; i < 6; i++) {
			vec2 relative = point - REFLECTION_CENTERS[i];
			float row = floor((relative.y + 59.0) / 5.0);
			float dy = -59.0 + row * 5.0;
			if (reflection_strength[i] > 0.0 && abs(relative.x) < 56.0 && row >= 0.0 && row < 24.0
					&& relative.y - dy < 3.0 && sin(dy * 0.68 + phase * 4.0) > -0.26) {
				float alpha = reflection_strength[i] * warm_alpha;
				water_light = vec3(255, 208, 121) / 255.0 * alpha + water_light * (1.0 - alpha);
			}
		}
		vec2 glow_span = glow_rows[clamp(int(floor(point.y / 32.0)), 0, 52)];
		for (int i = int(glow_span.x); i < int(glow_span.y); i++) {
			if (i >= glow_count) { break; }
			float alpha = lens(point, glow_rects[i]) * glow_colors[i].a;
			water_light = glow_colors[i].rgb * alpha + water_light * (1.0 - alpha);
		}
		result += (vec3(1.0) - result) * water_light * mask_alpha * startup_blend;
	}
	for (int i = 0; i < 5; i++) {
		float light = lamp_strength[i];
		vec4 ellipse = LAMPS[i];
		if (light < 0.0) {
			ellipse.zw = vec2(24, 28);
			float alpha = lens(point, ellipse) * -light * 0.55;
			result *= mix(vec3(1.0), vec3(135, 72, 34) / 255.0, alpha);
		} else if (light > 0.0) {
			float alpha = lens(point, ellipse) * light * (i < 2 ? 1.1 : 1.0);
			result += (vec3(1.0) - result) * LAMP_COLORS[i] / 255.0 * alpha;
		}
	}
	COLOR = vec4(result, 1.0);
}
