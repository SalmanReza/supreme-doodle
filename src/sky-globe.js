/* The astrolabe's sun and moon, drawn as spheres.
   The pictures are NASA's (SDO/HMI photosphere, LRO near side). A WebGL disc
   solves the sphere: the sun gets its limb darkening back, and the moon is lit
   by a directional sun so the terminator is the real one. Sizes stay with the
   caller (angular diameter). If WebGL is missing, the pictures stay as they are. */

/** Unit light direction in view space. +Z faces the camera (full moon).
    `toSunDeg` is the SVG angle of the sun from the moon (y grows downward). */
export function moonLightDir(illumination, toSunDeg) {
  const k = Math.max(0, Math.min(1, Number(illumination) || 0));
  const i = Math.acos(Math.max(-1, Math.min(1, 2 * k - 1)));
  const a = (Number(toSunDeg) || 0) * Math.PI / 180;
  const s = Math.sin(i);
  return [s * Math.cos(a), -s * Math.sin(a), Math.cos(i)];
}

const VERT = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FRAG = `precision mediump float; varying vec2 vUv; uniform sampler2D uTex; uniform vec3 uLight; uniform float uSun;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) { gl_FragColor = vec4(0.0); return; }
  float z = sqrt(max(0.0, 1.0 - r2));
  vec3 n = vec3(p, z);
  vec4 tex = texture2D(uTex, vUv);
  vec3 albedo = tex.rgb;
  vec3 color;
  if (uSun > 0.5) {
    if (tex.a < 0.05) albedo = vec3(1.0, 0.72, 0.28);
    color = albedo * (0.40 + 0.60 * z);
  } else {
    if (tex.a < 0.05) albedo = vec3(0.45, 0.45, 0.42);
    float ndl = dot(n, uLight);
    float phase = smoothstep(-0.02, 0.12, ndl);
    color = albedo * (0.045 + 0.955 * phase);
  }
  float seat = smoothstep(0.78, 0.995, r2);
  color *= 1.0 - seat * 0.32;
  float aa = smoothstep(1.0, 0.975, r2);
  gl_FragColor = vec4(color, aa);
}`;

let gl = null;
let prog = null;
let buf = null;
let sunTex = null;
let moonTex = null;
let failed = false;
let boot = null;
const cache = { sun: '', moonKey: '', moon: '' };
let job = null;

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
  return sh;
}

function upload(img) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}

function ensure() {
  if (failed) return Promise.reject(new Error('webgl'));
  if (gl && sunTex && moonTex) return Promise.resolve();
  if (!boot) {
    boot = (async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2048;
      canvas.height = 2048;
      gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error('webgl');
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const base = document.baseURI || '';
      const [sunImg, moonImg] = await Promise.all([
        loadImage(new URL('sky/sun.png', base).href),
        loadImage(new URL('sky/moon.png', base).href)
      ]);
      sunTex = upload(sunImg);
      moonTex = upload(moonImg);
    })().catch(err => { failed = true; gl = null; throw err; });
  }
  return boot;
}

function draw(kind, illumination, toSunDeg) {
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, kind === 'sun' ? sunTex : moonTex);
  const light = kind === 'sun' ? [0, 0, 1] : moonLightDir(illumination, toSunDeg);
  gl.uniform3f(gl.getUniformLocation(prog, 'uLight'), light[0], light[1], light[2]);
  gl.uniform1f(gl.getUniformLocation(prog, 'uSun'), kind === 'sun' ? 1 : 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  return gl.canvas.toDataURL('image/png');
}

function setHref(img, url) {
  if (!img) return;
  img.setAttribute('href', url);
  img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', url);
}

/** One sphere as a PNG data URL. Used by the plate and by checks. */
export async function renderSkyGlobe(kind, illumination = 1, toSunDeg = 0) {
  await ensure();
  return draw(kind, illumination, toSunDeg);
}

/** Paint the sun and the moon images. Safe to call every frame: it only redraws
    when the moon's phase or the direction to the sun has moved. */
export function paintSkyGlobes(sunEl, moonEl, illumination, toSunDeg) {
  if (failed || typeof document === 'undefined') return;
  const key = `${Number(illumination).toFixed(2)}|${Math.round(Number(toSunDeg) || 0)}`;
  const sunImg = sunEl?.querySelector?.('.si-sun-photo');
  const moonImg = moonEl?.querySelector?.('.si-moon-photo');
  if (cache.sun && sunImg && sunImg.dataset.globe !== 'sun') {
    setHref(sunImg, cache.sun);
    sunImg.dataset.globe = 'sun';
  }
  if (cache.moon && cache.moonKey === key && moonImg && moonImg.dataset.globe !== key) {
    setHref(moonImg, cache.moon);
    moonImg.dataset.globe = key;
    moonEl?.querySelector?.('.si-moon-shade')?.setAttribute('opacity', '0');
  }
  if (cache.sun && cache.moonKey === key) return;
  if (job) return;
  job = ensure().then(() => {
    if (!cache.sun) cache.sun = draw('sun', 1, 0);
    if (cache.moonKey !== key) {
      cache.moonKey = key;
      cache.moon = draw('moon', illumination, toSunDeg);
    }
    if (sunImg && cache.sun) { setHref(sunImg, cache.sun); sunImg.dataset.globe = 'sun'; }
    if (moonImg && cache.moon) {
      setHref(moonImg, cache.moon);
      moonImg.dataset.globe = key;
      moonEl?.querySelector?.('.si-moon-shade')?.setAttribute('opacity', '0');
    }
  }).catch(() => { failed = true; }).finally(() => { job = null; });
}
