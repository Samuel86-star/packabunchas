shader_type canvas_item;
render_mode unshaded;
uniform vec2 canvas_size = vec2(390., 844.);
uniform vec2 center = vec2(195., 348.);
uniform float clock = 0.;
uniform float strength = 0.;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void fragment() {
 vec2 p = UV * canvas_size;
 float rim = smoothstep(canvas_size.x * .12, canvas_size.x * .70, length(p - center));
 vec2 grid = UV * canvas_size / 22.;
 vec2 cell = floor(grid);
 float id = hash(cell);
 vec2 offset = fract(grid) - vec2(.2 + hash(cell + 2.) * .6, .2 + hash(cell + 4.) * .6);
 float stars = (1. - smoothstep(.01, .075, length(offset))) * step(.82, id);
 stars *= .7 + .3 * sin(clock * (1.6 + id) + id * 112.);
 vec3 ink = mix(vec3(.060, .150, .153), vec3(.018, .060, .066), rim);
 COLOR = vec4(mix(ink, vec3(.94, .71, .37), stars * .82), strength * mix(.28, .78, rim));
}
