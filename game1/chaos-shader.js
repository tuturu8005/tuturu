let gl, prog, uTime, uChaos, uDim;

const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }`;
const FS = `
precision mediump float;
uniform float t; uniform float chaos; uniform float dim;
void main(){
  vec2 uv = (gl_FragCoord.xy / vec2(420.0, 780.0)) - 0.5;
  float r = length(uv);
  float a = atan(uv.y, uv.x) + sin(r * (8.0 + chaos * 14.0) - t * (2.0 + chaos * 5.0)) * (0.4 + chaos * 1.2);
  vec2 p = vec2(cos(a), sin(a)) * r;
  float v = sin(p.x * 18.0 + t * 3.0) * cos(p.y * 18.0 - t * 2.5);
  float hole = smoothstep(0.06 + chaos * 0.12, 0.45, r);
  vec3 c1 = mix(vec3(0.02, 0.15, 0.35), vec3(0.45, 0.04, 0.55), dim / 3.0);
  vec3 c2 = mix(vec3(0.05, 0.55, 0.85), vec3(0.95, 0.15, 0.45), chaos);
  vec3 col = mix(c1, c2, v * 0.5 + 0.5) * hole;
  col += vec3(0.9, 0.3, 1.0) * (1.0 - hole) * chaos * 0.8;
  gl_FragColor = vec4(col, 1.0);
}`;

export function initChaosShader(canvas) {
  gl = canvas.getContext("webgl");
  if (!gl) return;
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
  };
  prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  uTime = gl.getUniformLocation(prog, "t");
  uChaos = gl.getUniformLocation(prog, "chaos");
  uDim = gl.getUniformLocation(prog, "dim");
}

export function renderShader(t, chaosLevel, dimIndex) {
  if (!gl) return;
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.uniform1f(uTime, t);
  gl.uniform1f(uChaos, Math.min(1.0, chaosLevel));
  gl.uniform1f(uDim, dimIndex);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
