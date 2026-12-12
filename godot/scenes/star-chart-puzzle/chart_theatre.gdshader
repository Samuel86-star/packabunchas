shader_type canvas_item;
render_mode unshaded;

float noise_hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float cloud(vec2 p) {
	vec2 i = floor(p);
	vec2 f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
	return mix(mix(noise_hash(i), noise_hash(i + vec2(1.0, 0.0)), f.x),
		mix(noise_hash(i + vec2(0.0, 1.0)), noise_hash(i + vec2(1.0)), f.x), f.y);
}

float stars(vec2 uv, vec2 grid_size, float cutoff, float seed) {
	vec2 grid = uv * grid_size;
	vec2 cell = floor(grid) + seed;
	float id = noise_hash(cell);
	vec2 at = vec2(0.20 + noise_hash(cell + 2.0) * 0.60, 0.20 + noise_hash(cell + 4.0) * 0.60);
	vec2 offset = (fract(grid) - at) / vec2(1.0, 1.12);
	float shimmer = 0.69 + 0.31 * sin(TIME * (1.6 + id * 2.4) + id * 112.0);
	float distance = length(offset);
	float core = 1.0 - smoothstep(0.017, 0.12, distance);
	float halo = (1.0 - smoothstep(0.045, 0.21, distance)) * 0.26;
	return (core + halo) * shimmer * smoothstep(cutoff, 1.0, id);
}

void fragment() {
	vec2 uv = SCREEN_UV;
	float darkness = COLOR.a;
	float rim = smoothstep(0.12, 0.68, length((uv - vec2(0.50, 0.45)) * vec2(1.08, 1.16)));
	vec2 p = uv * vec2(5.5, 8.5);
	float vapour = cloud(p + cloud(p * 1.7)) * 0.72 + cloud(p * 2.7 + 18.0) * 0.28;
	float mist = smoothstep(0.24, 0.78, vapour) * (0.74 - rim * 0.32);
	vec3 cobalt = mix(vec3(0.016, 0.036, 0.067), vec3(0.005, 0.014, 0.032), rim);
	vec3 nebula = mix(cobalt, vec3(0.081, 0.185, 0.189), mist * 0.74);
	float glow = stars(uv, vec2(25.0, 44.0), 0.77, 13.0)
		+ 0.46 * stars(uv, vec2(52.0, 86.0), 0.83, 33.0);
	COLOR = vec4(mix(nebula, vec3(0.98, 0.74, 0.43), clamp(glow, 0.0, 0.86)),
		darkness * mix(0.644444, 1.0, rim));
}
