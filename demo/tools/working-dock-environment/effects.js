const directory = new URL('../../../assets/art/journal-source/home/handmade/working-dock/environment/', import.meta.url);
const vertex = `#version 300 es
  in vec2 aPosition;
  out vec2 vUV;
  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
    vUV = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  }`;

async function loadImage(name) {
  const image = new Image();
  const url = new URL(name, directory);
  url.searchParams.set('revision', 'continuous-sky');
  image.src = url.href;
  await image.decode();
  return image;
}

function shader(gl, type, source) {
  const result = gl.createShader(type);
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(result));
  }
  return result;
}

export async function createEffect(canvas, kind) {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, preserveDrawingBuffer: true});
  if (!gl) throw new Error('当前预览环境无法创建 WebGL2');
  const response = await fetch(new URL(`${kind}.frag`, import.meta.url), {cache: 'no-store'});
  if (!response.ok) throw new Error(`无法加载 ${kind} shader`);
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, await response.text()));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const resources = kind === 'sky'
    ? {uBase: 'sky-depth.png', uMask: 'sky-openings.png', uForeground: 'sky-foreground.png', uPlanets: 'sky-planets.png'}
    : {uBase: 'water-base.png', uMask: 'water-openings.png', uForeground: 'water-foreground.png', uReflection: 'water-reflections.png', uGlints: 'water-glints.png'};
  const loaded = await Promise.all(Object.entries(resources).map(async ([uniform, file]) => [uniform, await loadImage(file)]));
  loaded.forEach(([uniform, image], index) => {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, uniform), index);
  });
  const time = gl.getUniformLocation(program, 'uTime');
  const motion = gl.getUniformLocation(program, 'uMotion');
  const stars = gl.getUniformLocation(program, 'uStars');
  const gain = gl.getUniformLocation(program, 'uStarGain');
  const flightDepth = gl.getUniformLocation(program, 'uFlightDepth');
  const tail = gl.getUniformLocation(program, 'uTailGain');
  const separatePlanets=gl.getUniformLocation(program,'uSeparatePlanets');
  const work = gl.getUniformLocation(program, 'uWork');
  const transit = gl.getUniformLocation(program, 'uTransit');
  const transitX = gl.getUniformLocation(program, 'uTransitX');
  gl.uniform2f(gl.getUniformLocation(program, 'uSize'), 941, kind === 'sky' ? 535 : 792);
  return {
    draw(seconds, moving,style={}) {
      gl.uniform1i(separatePlanets,style.separatePlanets?1:0);
      gl.uniform1f(flightDepth,style.flightDepth??0);
      gl.uniform1f(stars,style.stars??46);gl.uniform1f(gain,style.starGain??1.05);gl.uniform1f(tail,style.tailGain??1);gl.uniform1f(work,style.work??0);
      gl.uniform1f(transit,style.transit??0);gl.uniform1f(transitX,style.transitX??470);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(time, seconds);
      gl.uniform1f(motion, moving ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    renderer: gl.getParameter(gl.RENDERER),
  };
}
