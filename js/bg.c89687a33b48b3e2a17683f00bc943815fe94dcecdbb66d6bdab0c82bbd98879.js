/* Ink clouds, inspired by Propagande's Codrops Ink Shader. Broad washes drift
   on a mesh; the engraving is printed in screen space at display resolution.
   Pointer sweeps part the mist organically in a projected 2D flow. */
(function () {
  var defaults = { u_mat: 4, u_lev: 5, u_scale: 1, u_speed: 1, u_from: 1, u_wipe: 1 };
  var noiseHash = `
float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`;
  var VERT = `precision highp float;
attribute vec2 a_pos;
uniform vec2 u_res;
uniform float u_time, u_scale, u_speed;
varying vec4 v_wash;
varying vec4 v_warp;
${noiseHash}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), u.x),
             mix(hash21(i + vec2(0,1)), hash21(i + 1.0), u.x), u.y);
}
float fbm5(vec2 p) {
  float sum = 0.0, amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * vnoise(p);
    p = mat2(1.62, 1.21, -1.21, 1.62) * p + vec2(3.7, 1.4);
    amplitude *= 0.5;
  }
  return sum;
}
// Each point stays inside its cell. A rounded minimum softens the joins.
float cellular(vec2 p, float t) {
  vec2 id = floor(p), local = fract(p);
  float nearest = 2.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      float phase = 6.2832 * hash21(id + offset);
      vec2 point = 0.5 + 0.36 * sin(vec2(phase + t, 2.7 * phase - t * 0.72));
      vec2 delta = offset + point - local;
      float d = dot(delta, delta);
      float blend = max(0.13 - abs(nearest - d), 0.0);
      nearest = min(nearest, d) - blend * blend / 0.52;
    }
  }
  return 1.0 - smoothstep(0.02, 0.72, nearest);
}
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  vec2 pRaw = a_pos * 0.5 * u_res / u_res.y;
  vec2 p = pRaw * u_scale;
  float t = u_time * u_speed * 0.125;
  vec2 drift = vec2(0.38, -0.21) * t;
  vec2 counter = vec2(-0.26, 0.17) * t * 0.86;
  vec2 warp = vec2(fbm5(p * 1.72 + drift + 8.1), fbm5(p * 1.92 - drift * 0.9 + 2.6));
  vec2 secWarp = vec2(vnoise(p * 1.24 + counter + 4.3), vnoise(p * 1.34 - counter * 0.82 + 1.9)) - 0.5;
  vec2 q = p + (warp - 0.5) * 1.02 + secWarp * 0.28;

  vec2 strata = vec2(q.x + q.y * 0.28, q.y - q.x * 0.42);
  float banks = cellular(strata * vec2(1.32, 2.25) + vec2(0.37, 0.52) + drift * 0.18, t);
  float folds = cellular(strata * vec2(2.34, 4.12) + 4.8 + counter * 0.42, -t * 0.90);
  float sediment = fbm5(strata * vec2(2.4, 4.8) + drift * 1.16 + secWarp * 0.34 + 7.2);
  float field = 0.49 * banks + 0.22 * folds + 0.29 * sediment;
  float inkMask = smoothstep(0.20, 0.76, vnoise(q * 2.4 + drift + 1.2));
  float grainMask = smoothstep(0.24, 0.77, vnoise(p * 2.8 - drift * 0.72 + counter * 0.38 + 5.9));
  v_wash = vec4(field, inkMask, grainMask, warp.x - warp.y + secWarp.x * 0.35);
  v_warp = vec4(warp, secWarp);
}`;
  var FRAG = `precision highp float;
uniform vec2 u_res, u_mouse;
uniform highp sampler2D u_flow;
uniform vec2 u_decode;
uniform float u_live;
uniform float u_dpr, u_dark, u_mat, u_lev, u_from, u_wipe, u_time, u_speed, u_hover;
varying vec4 v_wash;
varying vec4 v_warp;
const vec2 strokePitch = vec2(3.4, 4.0);
const float stipplePitch = 1.45;
${noiseHash}
float vnoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), u.x),
             mix(hash21(i + vec2(0,1)), hash21(i + 1.0), u.x), u.y);
}
float bayer2(vec2 p) {
  vec2 bits = mod(floor(p), 2.0);
  return mod(2.0 * bits.x + 3.0 * bits.y, 4.0);
}
float bayer(vec2 p, float size) {
  float rank = bayer2(p) * 0.25;
  if (size >= 4.0) rank += bayer2(p * 0.5) / 16.0;
  if (size >= 8.0) rank += bayer2(p * 0.25) / 64.0;
  return rank;
}
// Integrate the printed cells across a fragment where it straddles a grid line.
float printedGrain(vec2 grid, float grain) {
  float footprint = 1.0 / (stipplePitch * u_dpr);
  vec2 lower = grid - 0.5 * footprint;
  vec2 cell = floor(lower);
  vec2 blend = clamp((fract(lower) + footprint - 1.0) / footprint, 0.0, 1.0);
  vec4 ranks = vec4(bayer(cell, u_mat), bayer(cell + vec2(1,0), u_mat),
                    bayer(cell + vec2(0,1), u_mat), bayer(cell + 1.0, u_mat));
  vec4 levels = floor(grain * u_lev + ranks) / u_lev;
  return mix(mix(levels.x, levels.y, blend.x), mix(levels.z, levels.w, blend.x), blend.y);
}
// The second harmonic sharpens a fine cut only where the buffer can resolve it.
float engraving(float phase, float cyclesPerPixel) {
  float wave = cos(6.2831853 * fract(phase));
  vec2 gain = 1.0 - smoothstep(vec2(0.28), vec2(0.5), cyclesPerPixel * vec2(1,2));
  return 0.44 * gain.x * wave + 0.14 * gain.y * (2.0 * wave * wave - 1.0);
}
vec3 mineral(float v, float dark) {
  vec3 a, b, c, d, e, f;
  if (dark > 0.5) {
    a = vec3(4,9,14);   b = vec3(8,20,33);   c = vec3(12,35,49);
    d = vec3(19,54,66); e = vec3(29,75,88);  f = vec3(46,102,112);
  } else {
    a = vec3(243,245,243); b = vec3(226,236,234); c = vec3(199,223,225);
    d = vec3(168,203,212); e = vec3(141,181,196); f = vec3(119,160,179);
  }
  vec3 color = mix(a, b, smoothstep(0.0, 0.24, v));
  color = mix(color, c, smoothstep(0.24, 0.48, v));
  color = mix(color, d, smoothstep(0.48, 0.68, v));
  color = mix(color, e, smoothstep(0.68, 0.85, v));
  return mix(color, f, smoothstep(0.85, 1.0, v)) / 255.0;
}
void mistTrail(vec2 paper, vec2 resCss, out float partAmt, out float pileAmt, out vec2 pushVec) {
  partAmt = 0.0;
  pileAmt = 0.0;
  pushVec = vec2(0.0);
  if (paper.x >= u_live * resCss.x) return;
  vec2 uv = paper / resCss;
  vec4 sampleFlow = texture2D(u_flow,uv);
  if (max(sampleFlow.b,sampleFlow.a) <= 0.0) return;
  vec2 velocity = (sampleFlow.rg - u_decode.x) * u_decode.y;
  vec2 flow = v_warp.xy + u_time * u_speed * vec2(.09,-.07);
  vec2 eddy = vec2(vnoise2(paper*.017 + flow),vnoise2(paper*.023 - flow)) - .5;
  vec2 mist = texture2D(u_flow, uv + (eddy*19. + v_warp.zw*12.)/resCss).ba;
  mist *= smoothstep(0.,.09,max(sampleFlow.b,sampleFlow.a));
  partAmt = mist.x;
  pileAmt = mist.y * (.73 + .53*eddy.x);
  pushVec = velocity * (partAmt + pileAmt) / (21. + length(velocity));
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 resCss = u_res / u_dpr;
  vec2 paper = gl_FragCoord.xy / u_dpr;
  vec2 stipple = paper / stipplePitch;
  float fiber = hash21(floor(gl_FragCoord.xy)) - 0.5;
  float washField = v_wash.x;
  float partAmt, pileAmt;
  vec2 pushVec;
  mistTrail(paper, resCss, partAmt, pileAmt, pushVec);

  float dark = u_dark;
  if (u_wipe < 1.0) {
    float sweep = 2.0 * u_wipe - uv.x * 0.5 - (1.0 - uv.y) * 0.2;
    dark = mix(u_from, u_dark, step(bayer(stipple, 8.0) + 0.002, sweep));
  }

  // Physically open the cloud strata along the trail and gather subtle wisps at its flanks.
  float advectedMist = 0.0;
  if (partAmt > 0.0) {
    vec2 flow = vec2(0.063, -0.047) * u_time * u_speed + v_warp.xy;
    vec2 coarse = paper * 0.0085 + flow;
    vec2 fine = paper * 0.017 - flow * 0.8;
    advectedMist = 0.64 * (vnoise2(coarse - pushVec * 1.20) - vnoise2(coarse))
                 + 0.36 * (vnoise2(fine - pushVec * 1.45) - vnoise2(fine));
  }
  float fieldShift = -partAmt * mix(0.123, 0.078, dark) + advectedMist * 0.10
                   + pileAmt * mix(0.134, 0.163, dark);
  float washX = clamp(washField + fieldShift, 0.0, 1.0);

  // Broad ink banks surround a softer wash, with a second deposit along their flanks.
  float bank = smoothstep(0.40, 0.88, washX);
  float rim = 1.0 - smoothstep(0.012, 0.105, abs(washX - 0.55));
  float field = 0.05 + bank * 0.77 + rim * 0.21 + v_wash.w * 0.13;

  // Anchor the fine engraving to the undisturbed wash. A smaller deflection
  // lets a broad gust part the cloud without drawing a hard line at its rim.
  float strokeA = (paper.x + 0.32 * paper.y) / strokePitch.x + 2.6 * washField
                + 0.40 * fieldShift - pushVec.x * 0.34;
  float curve = 0.85 + 0.42 * uv.x;
  float strokeB = (uv.y - 0.70) * resCss.y * curve / strokePitch.y + pushVec.y * 0.38;
  float cutA = engraving(strokeA, 1.0 / (strokePitch.x * u_dpr));
  float slopeB = 0.42 * (uv.y - 0.70) * u_res.y / u_res.x;
  float cutB = engraving(strokeB, max(curve, abs(slopeB)) / (strokePitch.y * u_dpr));
  float engraved = mix(cutA, cutB, v_wash.z * 0.35) * (1.0 + fiber * 0.20);
  float inkMask = v_wash.y * smoothstep(0.20, 0.57, field);
  float tone = field + engraved * inkMask * 0.11;

  float grainMask = v_wash.z * (0.30 + 0.70 * max(bank, rim));
  float grainFactor = 1.0 + 0.16 * fiber;
  float grain = (field + 0.13) * grainFactor - 0.10;
  float printLevel = printedGrain(stipple, grain);
  tone += grainMask * (mix(grain, printLevel, 0.09) - field);

  // Subtle same-ramp atmospheric clearing inside the parted wake + wispy flank buildup.
  tone += -partAmt * mix(0.088, 0.035, dark) + pileAmt * mix(0.112, 0.105, dark);
  if (partAmt > 0.0) {
    // A soft lower envelope preserves the print through thin, dark strata.
    float floorTone = mix(0.11, 0.255, dark) + washField * 0.065
                    + 0.052 * engraved + 0.032 * fiber + advectedMist * 0.09;
    float gap = tone - floorTone;
    tone += partAmt * 0.5 * (sqrt(gap * gap + 0.005) - gap);
    tone += partAmt * (0.026 * engraved + 0.012 * fiber);
  }

  // Keep the warm prompt on a quieter wash; reserve glacial peaks for the lower page.
  float fromTop = (u_res.y - gl_FragCoord.y) / u_dpr;
  float limit = mix(0.77, mix(0.895, 1.0, dark), smoothstep(76.0, 220.0, fromTop));
  tone = clamp(tone, 0.0, 1.0) * limit;
  vec3 tint = mix(vec3(9,-1,-8), vec3(3,4,-10), dark) / 255.0;
  vec3 color = mineral(tone, dark) + tint * v_wash.w * (4.0 * tone * (1.0 - tone));
  gl_FragColor = vec4(color, 1.0);
}`;
  var canvas = document.getElementById("bg-canvas");
  var root = document.documentElement;

  function fail() {
    root.classList.remove("has-webgl");
    root.classList.add("no-webgl");
    window.__bg = {
      ok: false,
      redraw: function () {},
      useFragment: function () { return false; },
      setTime: function () {},
      getTime: function () { return 0; },
      setTheme: function () {},
      setMouse: function () {},
      pushSwipe: function () {},
      clearTrail: function () {},
      setOccluded: function () {},
      getTrailCount: function () { return 0; },
      pause: function () {},
      resume: function () {}
    };
  }

  if (!canvas) { fail(); return; }

  var lowPower = false;
  try {
    if (navigator.deviceMemory && navigator.deviceMemory <= 2) lowPower = true;
  } catch (e) {}


  var options = { alpha: false, depth: false, antialias: false, preserveDrawingBuffer: true };
  var gl = canvas.getContext("webgl", options) || canvas.getContext("experimental-webgl", options);
  if (!gl) { fail(); return; }

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT);
  var prog, locations, extraUniforms;
  function useFragment(source, values) {
    var fs = compile(gl.FRAGMENT_SHADER, source || FRAG);
    if (!vs || !fs) return false;
    var next = gl.createProgram();
    gl.attachShader(next, vs);
    gl.attachShader(next, fs);
    gl.bindAttribLocation(next, 0, "a_pos");
    gl.linkProgram(next);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(next, gl.LINK_STATUS)) {
      gl.deleteProgram(next);
      return false;
    }
    gl.useProgram(next);
    if (prog) gl.deleteProgram(prog);
    prog = next;
    extraUniforms = values || defaults;
    locations = {};
    ["u_res", "u_dpr", "u_time", "u_dark", "u_mouse", "u_hover", "u_flow", "u_decode", "u_live"].concat(Object.keys(extraUniforms)).forEach(function (name) {
      locations[name] = gl.getUniformLocation(prog, name);
    });
    return true;
  }
  if (!useFragment()) { fail(); return; }

  function bindWashMesh(cols, rows) {
    var positions = [], indices = [], stride = cols + 1;
    for (var y = 0; y <= rows; y++) {
      for (var x = 0; x <= cols; x++) {
        positions.push(2 * x / cols - 1, 2 * y / rows - 1);
        if (x < cols && y < rows) {
          var i = y * stride + x;
          indices.push(i, i + 1, i + stride, i + 1, i + stride + 1, i + stride);
        }
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return indices.length;
  }
  var indexCount = bindWashMesh(96, 64);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  var darkVal = root.getAttribute("data-theme") === "light" ? 0 : 1;
  var timeVal = 0;
  var raf = 0;
  var last = performance.now();
  var paused = true;
  var mx = 0, my = 0;
  var energy = 0;
  var occludedManual = false;
  var modalOpen = false;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var dpr = 1;

  // One cell is the unit of length, one second the unit of time. RG stores
  // velocity, BA carries clearing and deposited mist. The other pair holds
  // curl, then pressure and divergence. Use a representable zero on RGBA8.
  var half = gl.getExtension("OES_texture_half_float");
  var linear = half && gl.getExtension("OES_texture_half_float_linear");
  function surface(w, h, type) {
    var t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { tex: t, fbo: f };
  }
  function dispose(s) {
    gl.deleteTexture(s.tex);
    gl.deleteFramebuffer(s.fbo);
  }
  var type = gl.UNSIGNED_BYTE;
  if (linear) {
    gl.getExtension("EXT_color_buffer_half_float");
    var test = surface(2, 2, half.HALF_FLOAT_OES);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) type = half.HALF_FLOAT_OES;
    dispose(test);
  }
  var packed = type === gl.UNSIGNED_BYTE;
  var offset = packed ? 128 / 255 : 0, units = packed ? 96 : 1;
  var mesh = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  var triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  var quad = compile(gl.VERTEX_SHADER, `attribute vec2 a_pos;
varying highp vec2 uv;
void main(){ uv = .5 + .5*a_pos; gl_Position = vec4(a_pos,0.,1.); }`);
  function kernel(body) {
    var fs = compile(gl.FRAGMENT_SHADER, `precision highp float;
varying vec2 uv;
uniform highp sampler2D src, aux;
uniform vec2 dx, dy, impulse;
uniform vec4 path;
uniform float dt;
const float zero = ${offset.toFixed(10)}, scale = ${units.toFixed(1)};
vec2 vel(vec2 x) { return (texture2D(src,x).rg - zero) * scale; }
vec4 state(vec2 u, vec2 c) { return vec4(zero + u / scale, c); }
float readP(vec2 x) { return (texture2D(aux,x).r - zero) * scale; }
void main(){
  vec2 L = uv-dx, R = uv+dx, B = uv-dy, T = uv+dy;
  vec2 h = dx+dy;
  vec2 u = vel(uv), c = texture2D(src,uv).ba;
  ${body}
}`);
    var p = gl.createProgram();
    gl.attachShader(p, quad);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, "a_pos");
    gl.linkProgram(p);
    gl.deleteShader(fs);
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, "aux"), 1);
    var k = { program: p };
    ["dx","dy","dt","path","impulse"].forEach(function (key) {
      k[key] = gl.getUniformLocation(p, key);
    });
    return k;
  }
  // Sweep the Gaussian over each pointer interval analytically. This covers
  // even a long substep without gaps or stacking deposits at event boundaries.
  var splat = kernel(`
    vec2 d = (path.zw-path.xy)/h, a = (uv-path.xy)/h;
    float len = max(.001,length(d));
    vec2 tangent = d/len, n = vec2(-tangent.y,tangent.x);
    float side = dot(a,n)/impulse.y;
    float end = dot(a,tangent);
    float tip = (end-clamp(end,0.,len))/impulse.y;
    float bow = exp(-side*side - 1.7*tip*tip);
    float pile = exp(-5.5*(abs(side)-1.13)*(abs(side)-1.13) - 3.*tip*tip);
    vec2 force = tangent + n * side * 1.4;
    u += force * bow * min(15., 5.*len) * impulse.x;
    u *= inversesqrt(1. + dot(u,u)/1600.);
    gl_FragColor = state(u,max(c, impulse.x * vec2(bow,.75*pile)));`);
  var curl = kernel(`
    float w = .5 * (vel(R).y-vel(L).y - vel(T).x+vel(B).x);
    gl_FragColor = vec4(zero + w/scale,0.,0.,1.);`);
  var confine = kernel(`
    vec2 g = vec2(abs(readP(R))-abs(readP(L)), abs(readP(T))-abs(readP(B)));
    vec2 N = g * inversesqrt(dot(g,g)+.0001);
    u += dt * 3.4 * readP(uv) * vec2(N.y,-N.x);
    gl_FragColor = state(u,c);`);
  var transport = kernel(`
    gl_FragColor = state(vel(uv - h*dt*u) * exp(-2.3*dt), c);`);
  var divergence = kernel(`
    float div = .5*(vel(R).x-vel(L).x + vel(T).y-vel(B).y);
    gl_FragColor = vec4(zero, zero+div/scale,0.,1.);`);
  var jacobi = kernel(`
    vec2 pd = texture2D(aux,uv).rg;
    float sum = readP(L)+readP(R)+readP(B)+readP(T);
    gl_FragColor = vec4(zero + .25*(sum/scale - (pd.y-zero)),pd.y,0.,1.);`);
  // The projected velocity is local. Use it immediately to backtrace the
  // passive scalars, avoiding a separate gradient-subtraction render target.
  var project = kernel(`
    u -= .5*vec2(readP(R)-readP(L), readP(T)-readP(B));
    c = texture2D(src, uv - h*dt*u).ba;
    c = max(vec2(0.), c*exp(-.84*dt) - .54*dt);
    gl_FragColor = state(u,c);`);
  gl.deleteShader(quad);
  gl.useProgram(prog);

  var nx, ny, flow, spare, pressure, scratch;
  var prevUv, prevSetNdc, lastMove, vx, vy;
  var pending = [], samples = 0;
  function resetPointer() {
    prevUv = prevSetNdc = null;
    vx = vy = 0;
  }
  function clearTrail() {
    pending.length = samples = energy = 0;
    resetPointer();
  }
  // Retain the old 16-sample diagnostic range for the Lab.
  function activeTrailCount() { return samples; }
  function inject(x0,y0,x1,y1,s,w) {
    if (s <= 0 || (x0 === x1 && y0 === y1)) return;
    pending.push([x0,y0,x1,y1,Math.min(1,s),w]);
    if (pending.length > 32) pending.shift();
    samples = Math.min(16,samples+1);
  }
  function run(k, dest, dt, stroke) {
    gl.useProgram(k.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest.fbo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, flow.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pressure.tex);
    gl.uniform2f(k.dx,1/nx,0);
    gl.uniform2f(k.dy,0,1/ny);
    if (k.dt) gl.uniform1f(k.dt,dt);
    if (stroke) {
      gl.uniform4f(k.path,stroke[0],stroke[1],stroke[2],stroke[3]);
      gl.uniform2f(k.impulse,stroke[4],stroke[5]*nx*dpr/canvas.width);
    }
    gl.drawArrays(gl.TRIANGLES,0,3);
    if (dest === spare) { spare = flow; flow = dest; }
    else { scratch = pressure; pressure = dest; }
  }
  function simulate(dt) {
    if (!pending.length && (!energy || !dt)) return;
    gl.disable(gl.DITHER);
    gl.viewport(0,0,nx,ny);
    gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    if (!energy) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,flow.fbo);
      gl.clearColor(offset,offset,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    pending.forEach(function (stroke) {
      run(splat,spare,dt,stroke);
      energy = Math.max(energy,stroke[4]);
    });
    pending.length = 0;
    run(curl,scratch,dt);
    run(confine,spare,dt);
    run(transport,spare,dt);
    run(divergence,scratch,dt);
    for (var j=0;j<10;j++) run(jacobi,scratch,dt);
    run(project,spare,dt);
    // Bilinear advection cannot raise the scalar maximum. Decay its
    // upper bound on the CPU so sleep needs no synchronous GPU readback.
    energy = Math.max(0,energy*Math.exp(-.84*dt)-.54*dt);
    if (!energy) samples = 0;
    gl.enable(gl.DITHER);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.useProgram(prog);
  }

  function motionAllowed() {
    return root.getAttribute("data-motion") !== "off" && !reduced.matches;
  }
  function isOccludedTarget(target) {
    return !!(target && target.closest && target.closest(".hero-ascii, .term-bar, .term-out, .hud, .rotary, dialog"));
  }
  function size() {
    resetPointer();
    var width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3400000 / (width * height)));
    var w = Math.max(1, Math.round(width * dpr));
    var h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var grid = lowPower || width < 640 ? 96 : 160;
    var x = Math.max(8,Math.round(grid*width/Math.max(width,height)));
    var y = Math.max(8,Math.round(grid*height/Math.max(width,height)));
    if (nx !== x || ny !== y) {
      if (flow) [flow,spare,pressure,scratch].forEach(dispose);
      clearTrail();
      nx = x;
      ny = y;
      flow = surface(x,y,type);
      spare = surface(x,y,type);
      pressure = surface(x,y,type);
      scratch = surface(x,y,type);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw(dt) {
    simulate(dt || 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,flow.tex);
    gl.uniform2f(locations.u_decode,offset,units);
    gl.uniform1f(locations.u_live,energy > 0 ? 1 : 0);
    gl.uniform2f(locations.u_res, canvas.width, canvas.height);
    gl.uniform1f(locations.u_dpr, dpr);
    gl.uniform1f(locations.u_time, timeVal);
    gl.uniform1f(locations.u_dark, darkVal);
    gl.uniform2f(locations.u_mouse, mx, my);
    if (locations.u_hover) gl.uniform1f(locations.u_hover, energy);
    for (var name in extraUniforms) gl.uniform1f(locations[name], extraUniforms[name]);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
  }
  function loop(now) {
    raf = 0;
    if (!paused && (!modalOpen || samples > 0)) {
      var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      // Freeze the wash behind a modal. Existing wakes may finish fading,
      // then the GPU sleeps until the last dialog closes.
      if (!modalOpen) timeVal += dt;
      draw(dt);
      if (!modalOpen || samples > 0) raf = requestAnimationFrame(loop);
    }
  }
  function stop() {
    paused = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function play() {
    if (!motionAllowed()) {
      stop();
      clearTrail();
      draw();
      return;
    }
    if (document.hidden) return;
    paused = false;
    last = performance.now();
    if (!raf && (!modalOpen || samples > 0)) raf = requestAnimationFrame(loop);
  }

  // Opening with the keyboard doesn't generate pointerover. Invalidate both
  // input paths even if the pointer never crossed the modal or its backdrop.
  var dialogs = new MutationObserver(function () {
    modalOpen = !!document.querySelector("dialog[open]");
    resetPointer();
    if (!modalOpen && !paused) play();
  });
  document.querySelectorAll("dialog").forEach(function (dialog) {
    dialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  });
  window.addEventListener("resize", function () { size(); draw(); });
  document.addEventListener("visibilitychange", function () {
    resetPointer();
    if (document.hidden) stop();
    else play();
  });
  function tracePointer(e) {
    var touch = e.pointerType === "touch";
    if (!motionAllowed() || modalOpen || occludedManual || isOccludedTarget(e.target) ||
        (touch && (!e.isPrimary || e.target.closest?.("a, button, input, textarea, select") ||
          isOccludedTarget(document.elementFromPoint(e.clientX, e.clientY))))) {
      resetPointer();
      return;
    }
    var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    var u = e.clientX / w;
    var v = 1.0 - e.clientY / h;
    mx = u * 2.0 - 1.0;
    my = v * 2.0 - 1.0;
    var now = performance.now();
    if (!prevUv || e.type === "pointerdown") {
      vx = vy = 0;
      prevUv = [u, v];
      lastMove = now;
      return;
    }
    var dx = (u - prevUv[0]) * w, dy = (v - prevUv[1]) * h;
    var dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;
    var elapsed = now - lastMove;
    lastMove = now;
    if (dist <= 280) {
      var ms = Math.max(2,Math.min(90,elapsed));
      var rate = Math.min(1/ms,1.4/dist);
      var alpha = (!vx && !vy) || elapsed > 90 ? 1 : 1-Math.exp(-ms/42);
      vx += (dx*rate-vx)*alpha;
      vy += (dy*rate-vy)*alpha;
      var gain = Math.min(1,Math.hypot(vx,vy)/.75);
      inject(prevUv[0],prevUv[1],u,v,Math.sqrt(gain),32+14*gain);
    } else vx = vy = 0;
    prevUv = [u, v];
  }
  // A touch has no prior hover sample. Seed it on contact so a short swipe
  // registers before native scrolling takes over. A tap alone leaves no mark.
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "touch") tracePointer(e);
  }, { passive: true });
  document.addEventListener("pointermove", tracePointer, { passive: true });
  document.addEventListener("pointerup", function (e) {
    if (e.pointerType === "touch") resetPointer();
  }, { passive: true });
  // Losing a line of sight invalidates velocity, never the fading wake.
  root.addEventListener("pointerenter", resetPointer);
  root.addEventListener("pointerleave", resetPointer);
  document.addEventListener("pointercancel", resetPointer);
  document.addEventListener("pointerover", function (e) {
    if (isOccludedTarget(e.target) || isOccludedTarget(e.relatedTarget)) resetPointer();
  });
  window.addEventListener("blur", resetPointer);

  root.classList.remove("no-webgl");
  root.classList.add("has-webgl");
  window.__bg = {
    ok: true,
    setTime: function (t) { timeVal = t; draw(); },
    getTime: function () { return timeVal; },
    useFragment: useFragment,
    redraw: function () { draw(); },
    setTheme: function (d) {
      var next = d ? 1 : 0;
      if (darkVal !== next && window.__bg.onTheme) window.__bg.onTheme(darkVal, next);
      darkVal = next;
      draw();
    },
    // Preserves API compatibility without ever pinning a stationary dot under the pointer.
    setMouse: function (x, y, strength) {
      var s = strength === undefined ? 1 : Math.max(0, Math.min(1, strength));
      if (s <= 0) {
        clearTrail();
        draw();
        return;
      }
      if (occludedManual || modalOpen) return;
      mx = x;
      my = y;
      var u = x * 0.5 + 0.5;
      var v = y * 0.5 + 0.5;
      if (prevSetNdc) {
        var du = u - prevSetNdc[0];
        var dv = v - prevSetNdc[1];
        if (Math.hypot(du * window.innerWidth, dv * window.innerHeight) >= 2.0) {
          inject(prevSetNdc[0], prevSetNdc[1], u, v, s, 36.0);
        }
      }
      prevSetNdc = [u, v];
      draw();
    },
    pushSwipe: function (x0, y0, x1, y1, strength) {
      if (occludedManual || modalOpen) return;
      inject(x0 * 0.5 + 0.5, y0 * 0.5 + 0.5, x1 * 0.5 + 0.5, y1 * 0.5 + 0.5, strength === undefined ? 0.92 : strength, 36.0);
      draw();
    },
    clearTrail: function () {
      clearTrail();
      draw();
    },
    setOccluded: function (flag) {
      if (occludedManual !== !!flag) resetPointer();
      occludedManual = !!flag;
    },
    getTrailCount: activeTrailCount,
    pause: function () { stop(); if (!motionAllowed()) clearTrail(); draw(); },
    resume: play
  };
  reduced.addEventListener("change", play);
  size();
  draw();
  play();
})();
