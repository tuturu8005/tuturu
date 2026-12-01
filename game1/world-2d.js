import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };

let glCanvas, gl, glProgram, uLocs = {}, glReady = false;

const VERT_SRC = `attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}`;

const FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes, uCam;
uniform float uTime, uTide, uDayPhase;

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.0,a=0.5;
  for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(17.1,31.4);a*=0.5;}
  return v;
}
float getTerrainHeight(vec2 wp){
  float shore=435.0-uTide*75.0+sin(wp.x*0.0045)*26.0+cos(wp.x*0.011)*12.0;
  float h=(wp.y-shore)/140.0;
  vec2 dRock=(wp-vec2(1190.0,325.0))/vec2(230.0,130.0);
  float rockMask=smoothstep(1.15,0.25,length(dRock));
  h+=rockMask*((fbm(wp*0.022)*0.85+fbm(wp*0.065)*0.35)*1.45-0.15);
  return h;
}
void main(){
  vec2 wp=vec2(vUv.x*uRes.x,(1.0-vUv.y)*uRes.y)+uCam;
  float h=getTerrainHeight(wp),grain=fbm(wp*0.08),micro=noise(wp*0.45);
  vec3 deepSea=vec3(0.02,0.24,0.45),shallowSea=vec3(0.08,0.62,0.78),sunTint=vec3(1.0,0.98,0.92);
  if(uDayPhase>0.5&&uDayPhase<1.5){deepSea=vec3(0.18,0.12,0.28);shallowSea=vec3(0.75,0.34,0.22);sunTint=vec3(1.0,0.68,0.42);}
  else if(uDayPhase>=1.5){deepSea=vec3(0.02,0.06,0.14);shallowSea=vec3(0.05,0.18,0.32);sunTint=vec3(0.45,0.58,0.85);}

  vec3 col;
  if(h<0.0){
    float depth=clamp(-h*0.85,0.0,1.0);
    float w1=fbm(wp*0.018+vec2(uTime*0.35,uTime*0.22));
    float w2=fbm(wp*0.042-vec2(uTime*0.28,-uTime*0.4));
    float wave=(w1+w2)*0.5;
    col=mix(shallowSea,deepSea,depth)+(wave-0.5)*0.14;
    col+=sunTint*smoothstep(0.74,0.86,wave+sin(wp.x*0.05+uTime*2.5)*0.06)*(1.0-depth*0.5)*0.55;
    float sd=-h,fw=sin(sd*28.0-uTime*3.6+w1*6.0);
    float fm=smoothstep(0.14,0.0,sd)*smoothstep(0.15,0.75,fw+(1.0-sd*6.0)*0.45);
    col=mix(col,vec3(0.96,0.99,1.0),clamp(fm,0.0,0.92));
  }else{
    vec3 g=mix(vec3(0.76,0.63,0.42),vec3(0.94,0.84,0.60),smoothstep(0.0,0.16,h))+(micro-0.5)*0.07+(grain-0.5)*0.08;
    float ra=smoothstep(920.0,1040.0,wp.x)*smoothstep(510.0,410.0,wp.y);
    if(ra>0.01){
      float crack=abs(fbm(wp*0.045)-0.5)*2.0,ridge=smoothstep(0.08,0.55,h);
      vec3 rc=mix(vec3(0.16,0.19,0.24),vec3(0.36,0.40,0.46),ridge*0.75+grain*0.35)*(0.78+0.35*smoothstep(0.05,0.25,crack));
      rc=mix(rc,vec3(0.18,0.42,0.22),smoothstep(0.68,0.82,fbm(wp*0.03+4.2))*ridge*0.65);
      g=mix(g,rc,ra*smoothstep(0.01,0.14,h));
    }
    float he=575.0+sin(wp.x*0.012)*14.0+(grain-0.5)*18.0;
    float hm=smoothstep(he-8.0,he+8.0,wp.y);
    vec3 rg=vec3(0.20,0.58,0.30)*(0.85+0.35*fbm(wp*0.05))+(micro-0.5)*0.05;
    float cs=smoothstep(he-10.0,he,wp.y)*(1.0-smoothstep(he,he+12.0,wp.y));
    col=mix(g,rg,hm)*(1.0-cs*0.28);
  }
  gl_FragColor=vec4(col*sunTint,1.0);
}`;

const TREES = [{ x: 130, y: 615 }, { x: 430, y: 640 }, { x: 760, y: 618 }, { x: 1120, y: 645 }, { x: 1390, y: 622 }];

export function initWorld2D(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext("2d");
  glCanvas = document.createElement("canvas");
  gl = glCanvas.getContext("webgl");
  if (gl) {
    const comp = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
    glProgram = gl.createProgram();
    gl.attachShader(glProgram, comp(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(glProgram, comp(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(glProgram);
    gl.useProgram(glProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(glProgram, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    ["uRes", "uCam", "uTime", "uTide", "uDayPhase"].forEach((n) => { uLocs[n] = gl.getUniformLocation(glProgram, n); });
    glReady = true;
  }
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (glCanvas) { glCanvas.width = canvas.clientWidth; glCanvas.height = canvas.clientHeight; gl.viewport(0, 0, glCanvas.width, glCanvas.height); }
  };
  resize();
  window.addEventListener("resize", resize);
}

export function getZoneAt(x, y) {
  if (x <= 390 && y <= 460) return { name: "부둣가 선착장", canFish: y <= 390 };
  if (x >= 960 && y <= 460) return { name: "바위치기 갯바위", canFish: y <= 425 };
  return { name: "서해 모래해변", canFish: y <= 435 };
}

export function isWalkable(x, y) {
  if (x < 45 || x > WORLD.width - 45 || y > WORLD.height - 40) return false;
  if (x >= 115 && x <= 345 && y >= 175 && y <= 470) return true;
  if (x >= 980 && x <= 1380 && y >= 220 && y <= 455) return true;
  return y >= 415;
}

export function renderTerrainBase(c, timeSec, env, camX, camY) {
  if (glReady) {
    gl.useProgram(glProgram);
    gl.uniform2f(uLocs.uRes, glCanvas.width, glCanvas.height);
    gl.uniform2f(uLocs.uCam, camX, camY);
    gl.uniform1f(uLocs.uTime, timeSec);
    gl.uniform1f(uLocs.uTide, env.tideLevel);
    gl.uniform1f(uLocs.uDayPhase, env.isNight ? 2.0 : (env.timeLabel === "서해 노을" ? 1.0 : 0.0));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    c.save(); c.translate(camX, camY); c.drawImage(glCanvas, 0, 0, canvas.clientWidth, canvas.clientHeight); c.restore();
  }
  const px = 110, py = 165, pw = 240, ph = 310, plankH = ph / 20;
  c.fillStyle = "rgba(7,19,38,0.42)";
  c.fillRect(px + 12 + Math.sin(timeSec * 2) * 2, py + 16, pw, ph);
  for (let i = 0; i < 20; i++) {
    const y = py + i * plankH;
    c.fillStyle = i % 3 === 0 ? "#7c3f1d" : (i % 2 === 0 ? "#924b24" : "#6b3416");
    c.fillRect(px, y, pw, plankH - 1.5);
    c.fillStyle = "#291509";
    c.fillRect(px + 12, y + 5, 3, 3); c.fillRect(px + pw - 15, y + 5, 3, 3);
  }
}

export function getWorldDrawables() {
  const list = [{ sortY: 205, draw: (c) => drawLighthouse(c, 155, 195) }];
  TREES.forEach((tr) => list.push({ sortY: tr.y, draw: (c) => drawTree(c, tr.x, tr.y) }));
  return list;
}

function drawLighthouse(c, x, y) {
  ["#dc2626", "#f8fafc", "#dc2626", "#f8fafc"].forEach((col, i) => {
    const w = 32 - i * 3, by = y - i * 24;
    c.fillStyle = col; c.fillRect(x - w / 2, by - 24, w, 24);
  });
  c.fillStyle = "#fef08a"; c.fillRect(x - 9, y - 112, 18, 14);
  c.fillStyle = "#b91c1c"; c.beginPath(); c.moveTo(x - 14, y - 112); c.lineTo(x + 14, y - 112); c.lineTo(x, y - 128); c.fill();
}

function drawTree(c, x, y) {
  c.fillStyle = "#5c2d16"; c.fillRect(x - 7, y - 34, 14, 34);
  [{ dx: -16, dy: -44, r: 21, col: "#14532d" }, { dx: 16, dy: -44, r: 21, col: "#14532d" }, { dx: 0, dy: -56, r: 25, col: "#16a34a" }]
    .forEach((l) => { c.fillStyle = l.col; c.beginPath(); c.arc(x + l.dx, y + l.dy, l.r, 0, Math.PI * 2); c.fill(); });
}
