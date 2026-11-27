shader_type canvas_item;
render_mode unshaded;

void fragment() {
	vec4 paper = texture(TEXTURE, UV);
	vec2 fiber = TEXTURE_PIXEL_SIZE * 5.0;
	vec3 surrounding = (texture(TEXTURE, UV + vec2(fiber.x, 0.0)).rgb
		+ texture(TEXTURE, UV - vec2(fiber.x, 0.0)).rgb
		+ texture(TEXTURE, UV + vec2(0.0, fiber.y)).rgb
		+ texture(TEXTURE, UV - vec2(0.0, fiber.y)).rgb) * 0.25;
	float stamp = min(0.0, dot(paper.rgb - surrounding, vec3(0.213, 0.715, 0.072)));
	vec2 margin = min(UV, vec2(1.0) - UV);
	float recess = 1.0 - smoothstep(0.0, 0.16, min(margin.x, margin.y));
	vec3 caramel = paper.rgb * vec3(0.96, 0.89, 0.78);
	caramel -= vec3(0.16, 0.13, 0.095) * recess;
	caramel -= vec3(0.042, 0.041, 0.025) * UV.y;
	COLOR = vec4(caramel + stamp * 0.62, paper.a);
}
