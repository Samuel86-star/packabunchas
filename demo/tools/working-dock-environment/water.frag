#version 300 es
precision highp float;

uniform sampler2D uBase;
uniform sampler2D uMask;
uniform sampler2D uForeground;
uniform sampler2D uReflection;
uniform sampler2D uGlints;
uniform vec2 uSize;
uniform float uTime;
uniform float uMotion;
uniform float uWork;
uniform float uTransit;
uniform float uTransitX;
in vec2 vUV;
out vec4 fragment;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x), local.y);
}

void main() {
  vec2 pixel = vUV * uSize;
  float time = uTime * uMotion;
  vec2 jitter = vec2(
    sin(pixel.y * 0.071 + time * 0.8) + sin(pixel.x * 0.028 - time * 0.57) * 0.45,
    sin(pixel.x * 0.045 + time * 0.65) * 0.35
  ) * 2.2 * uMotion;

  vec3 water = texture(uBase, vUV + jitter * 0.13 / uSize).rgb;
  vec4 reflection = texture(uReflection, vUV + jitter / uSize);
  water = mix(water, reflection.rgb, reflection.a);

  // Each short reflection fragment brightens independently in place.
  float phase = noise(pixel * vec2(0.026, 0.09)) * 6.2831853;
  float shimmer = pow(0.5 + 0.5 * sin(time * 1.22 + phase), 2.0);
  vec4 glint = texture(uGlints, vUV + jitter * 0.55 / uSize);
  water = mix(water, glint.rgb, glint.a * (0.1 + 0.85 * shimmer) * (0.25 + 0.75 * uMotion));
  float reflectedLight = noise(pixel * vec2(0.012, 0.032) + vec2(time * 0.065, -time * 0.04));
  water *= 0.9 + reflectedLight * 0.2;
  // The task lamp warms only its near-bank reflection, within the water mask.
  vec2 pool=(pixel-vec2(450.0,490.0))/vec2(115.0,160.0);
  float taskPool=exp(-dot(pool,pool)*1.8);
  water+=vec3(0.20,0.105,0.025)*taskPool*uWork*(0.25+0.75*shimmer);
  if(uTransit>0.0){
    float across=(pixel.x-uTransitX)/530.0;
    float reflectedSun=exp(-across*across)*(0.12+glint.a*(0.35+1.1*shimmer));
    water+=vec3(0.38,0.30,0.16)*uTransit*reflectedSun;
  }

  vec4 foreground = texture(uForeground, vUV);
  float opening = texture(uMask, vUV).a;
  fragment = vec4(mix(water, foreground.rgb, foreground.a), max(opening, foreground.a));
}
