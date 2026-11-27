shader_type canvas_item;
render_mode unshaded;

uniform float amber = 0.0;
uniform float sweep = -1.0;
uniform float inset = 1.0;
uniform float press : hint_range(0.0, 1.0) = 0.0;

const vec2 EDGE_DIRECTIONS[4] = {vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(0.0, -1.0), vec2(0.0, 1.0)};

varying float press_alpha;

void vertex() {
	press_alpha = COLOR.a;
}

void fragment() {
	vec4 original = texture(TEXTURE, UV);
	vec2 step = TEXTURE_PIXEL_SIZE;
	float rim = 1.0;
	float thin = 1.0;
	float face = 1.0;
	for (int i = 0; i < 4; i++) {
		vec2 offset = EDGE_DIRECTIONS[i] * step * inset;
		rim = min(rim, texture(TEXTURE, UV + offset * 3.8).a);
		thin = min(thin, texture(TEXTURE, UV + offset * 7.2).a);
		face = min(face, texture(TEXTURE, UV + offset * 11.5).a);
	}
	float gradient = smoothstep(0.17, 0.85, UV.y);
	float texture_value = dot(original.rgb, vec3(0.28, 0.61, 0.11));
	vec3 dark_brass = mix(vec3(0.43, 0.32, 0.20), vec3(0.24, 0.19, 0.14), gradient);
	vec3 face_brass = mix(vec3(0.67, 0.54, 0.36), vec3(0.46, 0.32, 0.20), gradient);
	face_brass += (texture_value - 0.55) * 0.15;
	vec3 inner_bevel = mix(vec3(0.59, 0.46, 0.31), vec3(0.79, 0.64, 0.44), gradient);
	vec3 porcelain = mix(vec3(0.949, 0.863, 0.686), vec3(0.789, 0.667, 0.47), gradient);
	vec3 amber_face = mix(vec3(1.0, 0.807, 0.430), vec3(0.87, 0.510, 0.187), gradient);
	vec3 field = mix(porcelain, amber_face, amber) + (texture_value - 0.70) * 0.33;
	field = mix(field, field * 0.53, 1.0 - smoothstep(0.21, 0.48, texture_value));
	face_brass = mix(face_brass,
		mix(vec3(0.76, 0.48, 0.23), vec3(0.45, 0.27, 0.13), gradient), amber * 0.6);
	vec3 metal = mix(dark_brass, face_brass, rim);
	metal = mix(metal, inner_bevel, thin);
	metal = mix(metal, field, face);
	metal += (vec3(1.0) - metal) * vec3(0.12, 0.08, 0.044) * press * face;
	float anchor = (1.0 - smoothstep(0.05, 0.26, UV.y)) * (1.0 - face);
	metal = mix(metal, original.rgb * vec3(0.94, 0.89, 0.83), anchor * 0.88);
	if (sweep >= 0.0) {
		float ray = 1.0 - smoothstep(0.01, 0.12,
			abs(UV.x + (UV.y - 0.5) * 0.15 - mix(-0.18, 0.97, sweep)));
		metal += (vec3(1.0) - metal) * vec3(0.40, 0.27, 0.15) * ray * face;
	}
	vec2 shadow_offset = step * vec2(1.5, 6.0);
	float shadow = texture(TEXTURE, UV - shadow_offset).a * 0.25;
	shadow += texture(TEXTURE, UV - shadow_offset - step * vec2(4.0, 4.0)).a * 0.13;
	shadow += texture(TEXTURE, UV - shadow_offset - step * vec2(-4.0, 4.0)).a * 0.13;
	float opacity = original.a + (1.0 - original.a) * shadow;
	vec3 color = mix(vec3(0.14, 0.085, 0.048), metal, original.a / max(0.001, opacity));
	COLOR = vec4(color, opacity * press_alpha);
}
