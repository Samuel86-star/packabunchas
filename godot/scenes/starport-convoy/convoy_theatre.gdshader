shader_type canvas_item;
// This pass stores straight RGBA for a single compositing operation within the board's draw list.
render_mode unshaded;
uniform vec2 logical_size = vec2(390.0, 844.0);
uniform float clock = 0.0;
uniform float dusk = 0.0;
uniform float sky = 0.0;
uniform float age = -1.0;
uniform bool replay = false;

float hash(vec2 p) {return fract(sin(dot(p, vec2(27.17, 91.7))) * 43758.54);}
float gaussian(float x) {return exp(-x*x);}

void fragment() {
	bool shockwave = age >= 0.0 && age < 0.72;
	if (dusk <= 0.0001 && sky <= 0.0001 && !shockwave) {
		COLOR = vec4(0.0);
	} else {
	vec2 p = UV * logical_size;
	vec2 margins = abs(UV - vec2(.5)) * 2.;
	float vignetting = smoothstep(.24, .97, max(margins.x, margins.y));
	float ink_alpha = dusk * mix(.333, 1.0, vignetting);
	vec3 ink = mix(vec3(.045,.10,.15), vec3(.025,.046,.085), vignetting);
	vec2 cells = p / (26.0 * (logical_size.x / 390.));
	vec2 cell = floor(cells);
	vec2 star = fract(cells) - (.18 + .64*vec2(hash(cell+3.), hash(cell+8.)));
	float cell_hash = hash(cell);
	float twinkle = .64 + .36*sin(clock*1.7 + cell_hash*99.);
	float dot_light = step(.74, cell_hash) * (1.-smoothstep(.014,.065,length(star))) * twinkle;
	ink = mix(ink, vec3(.92,.72,.41), dot_light);
	if (sky > 0.0001) {
		// The miniature viaduct has its own deep sky, covering the yard cobbles
		// before the guide lamps light. The irregular horizon dissolves into dusk.
		float horizon = .245 + .018*sin(UV.x*5.7+1.1) + .012*cos(UV.x*13.3);
		float sky_veil = sky * (1.-smoothstep(horizon-.04,horizon+.075,UV.y));
		float milky_lane = gaussian((UV.y-.08-.055*sin(4.*UV.x))/.06);
		vec3 night = mix(vec3(.025,.048,.111), vec3(.10,.21,.29), milky_lane*.63);
		night += vec3(.25,.31,.36) * milky_lane * (.06 + .04*sin(UV.x*18.));
		float star_radius = length(star * vec2(1.,1.15));
		float fixed_star = step(.62,cell_hash) * (1.-smoothstep(.009,.056,star_radius));
		night = mix(night,vec3(.91,.84,.64),max(dot_light,fixed_star)*.85);
		ink = mix(ink, night, sky_veil);
		ink_alpha = mix(ink_alpha, .985, sky_veil);
	}
	float light_alpha = 0.;
	vec3 tint = vec3(0.);
	if (shockwave) {
		vec2 delta = p - vec2(.5, .615) * logical_size;
		float extent = length(vec2(.54, .63) * logical_size);
		float r = length(delta);
		float unit_px = logical_size.x / 390.;
		float life = 1.0 - smoothstep(.39, .72, age);
		float theta = atan(delta.y, delta.x + 0.00001);
		float radius = (15. + max(age,0.)*extent*1.91) * unit_px;
		float dist = (r-radius)/unit_px;
		float gold = (.75*gaussian(dist/3.4)+.21*gaussian(dist/12.)) * (.74+.26*cos(theta-age*4.));
		float jade_dist = (r-radius*.79+6.*unit_px)/unit_px;
		float jade = replay ? 0. : (.72*gaussian(jade_dist/4.)+.18*gaussian(jade_dist/12.));
		float rays = replay ? 0. : pow(max(0.,cos(8.*theta+age*.75)), 6.) * smoothstep(12.,48.,r/unit_px) * (1.-smoothstep(.53,1.,r/extent)) * .46;
		float diagonal = dot(p,vec2(.866,.5))/dot(logical_size,vec2(.866,.5));
		float sweep = gaussian((diagonal - (-.12 + age*2.30))/.095)*.34;
		float energy = gold+jade+rays+sweep;
		tint = mix(vec3(.98,.77,.43), vec3(.44,.83,.68), jade/max(.001,energy));
		light_alpha = min(.78,energy*life);
	}
	float alpha = light_alpha + ink_alpha * (1.-light_alpha);
	vec3 rgb = (tint*light_alpha + ink*ink_alpha*(1.-light_alpha))/max(.0001,alpha);
	COLOR = vec4(rgb,alpha);
	}
}
