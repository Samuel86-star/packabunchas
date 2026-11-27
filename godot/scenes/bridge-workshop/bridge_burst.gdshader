shader_type canvas_item;
render_mode unshaded;
uniform vec2 canvas_size = vec2(390., 844.);
uniform vec2 center = vec2(195., 348.);
uniform float clock = 0.;
uniform float age = -1.;
uniform float ring_alpha = 0.;
uniform float rays_alpha = 0.;
uniform float safe_bottom = 0.;
uniform bool double_ring = true;
void fragment() {
 vec2 p = UV * canvas_size;
 vec2 v = p - center;
 float r = length(v);
 float angle = atan(v.y, v.x);
 float scale = canvas_size.x / 390.;
 float extent = length(max(center, canvas_size - center));
 float radius = 40. * scale + max(age, 0.) * extent * 2.0;
 // Continuous rims have separate radii and broad travelling highlights, no seams.
 float gold_sweep = .68 + .32 * pow(.5 + .5 * cos(angle - age * 5.0), 3.);
 float jade_sweep = .72 + .28 * pow(.5 + .5 * cos(angle + age * 4.0 + 1.4), 3.);
 float ring = exp(-pow((r - radius) / (3.0 * scale), 2.)) * ring_alpha * gold_sweep;
 ring += exp(-pow((r - radius) / (9.0 * scale), 2.)) * ring_alpha * .12;
 float water_radius = radius * .77 - 6. * scale;
 float water = exp(-pow((r - water_radius) / (3.8 * scale), 2.)) * ring_alpha * jade_sweep;
 water += exp(-pow((r - water_radius) / (10. * scale), 2.)) * ring_alpha * .10;
 if (!double_ring) water = 0.;
 // Eight continuous Gaussian beams, feathered both angularly and at each end.
 float rays = pow(max(0., cos(angle * 8. + clock * .35)), 18.);
 rays *= smoothstep(18. * scale, 42. * scale, r) * (1. - smoothstep(extent * .74, extent, r)) * rays_alpha;
 float edge = smoothstep(0., 24., min(min(p.x, canvas_size.x - p.x), min(p.y, canvas_size.y - safe_bottom - p.y)));
 float alpha = min(.75, ring * .72 + water * .66 + rays * .39) * edge;
 vec3 gold = vec3(.97, .81, .52);
 vec3 teal = vec3(.48, .76, .67);
 COLOR = vec4(mix(gold, teal, water / max(.001, ring + water + rays)), alpha);
}
