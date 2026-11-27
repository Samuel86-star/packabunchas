shader_type canvas_item;
render_mode unshaded, blend_disabled;

uniform sampler2D stage_image : hint_screen_texture, filter_nearest, repeat_disable;
varying vec2 place;

void vertex() {
	place = VERTEX + vec2(0.0, -176.0);
}

float area(vec2 point, vec2 center, vec2 extent) {
	return 1.0 - smoothstep(0.15, 1.0, length((point - center) / extent));
}

void fragment() {
	vec3 source = texture(stage_image, SCREEN_UV).rgb;
	float lightness = dot(source, vec3(0.2126, 0.7152, 0.0722));
	float blue = smoothstep(0.03, 0.30, source.b - source.r);
	float warm = smoothstep(0.06, 0.40, source.r - source.b);
	float foliage = smoothstep(0.08, 0.35, source.g - source.b)
		* (1.0 - smoothstep(0.015, 0.20, source.r - source.g));
	float sky = blue * (1.0 - smoothstep(255.0, 424.0, place.y));
	float stone = max(area(place, vec2(356.0, 536.0), vec2(432.0, 224.0)),
		area(place, vec2(319.0, 1270.0), vec2(535.0, 214.0)));
	float roof = max(area(place, vec2(134.0, 313.0), vec2(210.0, 116.0)),
		area(place, vec2(558.0, 278.0), vec2(208.0, 151.0)));
	roof = max(roof, area(place, vec2(187.0, 789.0), vec2(274.0, 134.0)));
	roof = max(roof, area(place, vec2(650.0, 886.0), vec2(218.0, 124.0)));
	float water = blue * smoothstep(582.0, 755.0, place.y);
	float harbor_light = area(place, vec2(214.0, 965.0), vec2(183.0, 139.0));
	harbor_light = max(harbor_light, area(place, vec2(592.0, 1035.0), vec2(142.0, 113.0)) * 0.62);
	float candle = warm * smoothstep(0.63, 0.92, lightness);
	float preserve = clamp(max(candle * 0.85, harbor_light * 0.57), 0.0, 1.0);
	float light_reduction = (0.062 + 0.17 * sky + 0.10 * stone + 0.045 * roof
		+ 0.12 * foliage + 0.03 * water) * (1.0 - 0.88 * preserve);
	float desaturation = (0.034 + 0.115 * sky + 0.10 * foliage + 0.045 * stone + 0.045 * water)
		* (1.0 - 0.75 * preserve);
	vec3 ambient = mix(source, vec3(lightness), desaturation) * (1.0 - light_reduction);
	ambient += vec3(-0.014, -0.004, 0.016) * (stone + sky * 0.30) * (1.0 - preserve);
	COLOR = vec4(ambient, 1.0);
}
