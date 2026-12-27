/* Ink clouds, inspired by Propagande's Codrops Ink Shader. Broad washes drift
   on a mesh; the engraving is printed in screen space at display resolution.
   Pointer sweeps part the mist organically via a zero-lag velocity trail. */
(function () {
  var defaults = { u_mat: 4, u_lev: 5, u_scale: 1, u_speed: 1, u_from: 1, u_wipe: 1 };
  var TRAIL_N = 16;
  var TRAIL_LIFE = 1.85;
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
uniform vec4 u_trailBounds;
uniform float u_dpr, u_dark, u_mat, u_lev, u_from, u_wipe, u_time, u_speed, u_hover;
uniform vec4 u_trailPos[${TRAIL_N}];
uniform vec4 u_trailMeta[${TRAIL_N}];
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
  // The union of the live capsules is usually a small part of the screen.
  // Skip both turbulence samples and the entire loop everywhere else.
  if (any(lessThan(paper, u_trailBounds.xy)) || any(greaterThan(paper, u_trailBounds.zw))) return;
  vec2 warp = v_warp.xy;
  vec2 secWarp = v_warp.zw;
  float tFlow = u_time * u_speed * 0.14;
  float nA = vnoise2(paper * 0.017 + warp * 1.85 + vec2(tFlow, -tFlow * 0.72)) - 0.5;
  float nB = vnoise2(paper * 0.041 - secWarp * 2.1 + vec2(-tFlow * 0.85, tFlow * 0.52)) - 0.5;
  float nC = vnoise2(paper * 0.084 + vec2(nA, nB) * 1.7 + tFlow) - 0.5;
  vec2 ragWarp = (warp - 0.5) * 34.0 + secWarp * 23.0
               + vec2(nA, nB) * 34.0 + vec2(nB, -nA) * 22.0 + nC * 9.0;
  // Adjacent segments share the same rolling cloud field at each join.
  float edgeJit = vnoise2(paper * 0.026 + ragWarp * 0.036 - tFlow) - 0.5;
  float thickness = 0.98 + nA * 0.5 - nB * 0.26 + nC * 0.16;
  float tufts = smoothstep(0.14, 0.83, vnoise2(paper * 0.021 + warp * 2.1
                         + vec2(nB, nC) * 0.75 - tFlow * 1.3));
  float curl = nB * 0.64 + nC * 0.36;
  // Blend every overlapping stroke. Switching to a single nearest segment
  // would create a hard seam between fresh and older, wider gusts.
  for (int i = 0; i < ${TRAIL_N}; i++) {
    vec4 meta = u_trailMeta[i];
    float age = meta.x;
    float str = meta.y;
    // Age zero is a freshly drawn stroke, including a paused Lab preview.
    if (str <= 0.005 || age >= 1.0) continue;
    vec4 seg = u_trailPos[i];
    vec2 ab = (seg.zw - seg.xy) * resCss;
    vec2 ap = paper - seg.xy * resCss;
    float len2 = max(0.25, dot(ab, ab));
    float h = clamp(dot(ap, ab) / len2, 0.0, 1.0);
    vec2 rel = ap - ab * h;
    float width = meta.w * (1.0 + 1.15 * sqrt(age));
    float rUnwarped = length(rel) / width;
    if (rUnwarped >= 3.2) continue;
    // Fade to zero with zero slope before either cull, even where turbulence
    // pulls a dense patch of mist back across the unwarped boundary.
    float outerWin = 1.0 - smoothstep(1.35, 3.05, rUnwarped);
    float env = str * (1.0 - smoothstep(0.0, 1.0, age)) * (1.0 - 0.28 * age);
    vec2 dir = ab * inversesqrt(len2);
    vec2 nrm = vec2(-dir.y, dir.x);
    // Ease the tangent residual into each end of the projected segment.
    float end = dot(rel, dir);
    rel -= dir * end * (1.0 - smoothstep(0.0, width * 0.20, abs(end)));
    vec2 warped = (rel + ragWarp * (0.68 + 0.48 * age)) / (width * thickness)
                + nrm * edgeJit * 0.55;
    float side = dot(warped, nrm);
    float lateral = side / (0.42 + abs(side));
    float flankOff = (sqrt(side * side + 0.004) - 0.88 - 0.28 * edgeJit) / 0.48;
    float segPart = exp(-dot(warped, warped) / 1.25) * outerWin * env;
    float segPile = exp(-flankOff * flankOff) * outerWin * env * (0.20 + 0.80 * tufts);
    partAmt = 1.0 - (1.0 - partAmt) * (1.0 - segPart * 0.72);
    pileAmt = 1.0 - (1.0 - pileAmt) * (1.0 - segPile * 0.58);
    pushVec += (nrm * lateral * 1.32 + dir * (0.28 + curl * 0.62)) * (0.43 * segPart);
  }
  pushVec /= 1.0 + 0.65 * length(pushVec);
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
                + 0.40 * fieldShift - pushVec.x * 0.55;
  float curve = 0.85 + 0.42 * uv.x;
  float strokeB = (uv.y - 0.70) * resCss.y * curve / strokePitch.y + pushVec.y * 0.80;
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
  if (lowPower) { fail(); return; }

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
    ["u_res", "u_dpr", "u_time", "u_dark", "u_mouse", "u_hover", "u_trailPos", "u_trailMeta", "u_trailBounds"].concat(Object.keys(extraUniforms)).forEach(function (name) {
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
  var hover = 0;
  var occludedManual = false;
  var modalOpen = false;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var dpr = 1;

  // Ring buffer of active mist-parting trail segments.
  var trailPosBuf = new Float32Array(TRAIL_N * 4);
  var trailMetaBuf = new Float32Array(TRAIL_N * 4);
  var trailHead = 0;
  var trailSeed = 0.17;
  var prevUv = null;
  var activeSlot = -1;
  var lastMove = 0;
  var turnLimit = Math.cos(Math.PI / 5);
  var prevSetNdc = null;
  for (var initI = 0; initI < TRAIL_N; initI++) {
    trailMetaBuf[initI * 4] = 1.0; // expired
    trailMetaBuf[initI * 4 + 1] = 0.0; // strength 0
    trailMetaBuf[initI * 4 + 3] = 34.0;
  }

  function motionAllowed() {
    return root.getAttribute("data-motion") !== "off" && !reduced.matches;
  }
  function isOccludedTarget(target) {
    return !!(target && target.closest && target.closest(".hero-ascii, .term-bar, .term-out, .hud, .rotary, dialog"));
  }
  function pushSegmentUv(x0, y0, x1, y1, strength, widthPx) {
    activeSlot = -1;
    var i = trailHead * 4;
    trailPosBuf[i] = x0;
    trailPosBuf[i + 1] = y0;
    trailPosBuf[i + 2] = x1;
    trailPosBuf[i + 3] = y1;
    trailSeed = (trailSeed + 0.6180339887) % 1.0;
    trailMetaBuf[i] = 0.0;
    trailMetaBuf[i + 1] = Math.max(0, Math.min(1, strength));
    trailMetaBuf[i + 2] = trailSeed;
    trailMetaBuf[i + 3] = widthPx || 34.0;
    trailHead = (trailHead + 1) % TRAIL_N;
    hover = Math.max(hover, strength);
    return i;
  }
  function resetPointer() {
    activeSlot = -1;
    prevUv = null;
    prevSetNdc = null;
  }
  function clearTrail() {
    for (var i = 0; i < TRAIL_N; i++) {
      trailMetaBuf[i * 4] = 1.0;
      trailMetaBuf[i * 4 + 1] = 0.0;
    }
    hover = 0;
    resetPointer();
  }
  function activeTrailCount() {
    var n = 0;
    for (var i = 0; i < TRAIL_N; i++) {
      if (trailMetaBuf[i * 4] < 1.0 && trailMetaBuf[i * 4 + 1] > 0.005) n++;
    }
    return n;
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
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function uploadBounds() {
    var w = canvas.width / dpr, h = canvas.height / dpr;
    var left = w, bottom = h, right = -1, top = -1;
    for (var i = 0; i < trailMetaBuf.length; i += 4) {
      var age = trailMetaBuf[i];
      if (age >= 1 || trailMetaBuf[i + 1] <= 0.005) continue;
      // Enclose both the 3.05-wide feather and the 3.2 fragment cutoff.
      var pad = trailMetaBuf[i + 3] * (1 + 1.15 * Math.sqrt(age)) * 3.35 + 2;
      var ax = trailPosBuf[i] * w, ay = trailPosBuf[i + 1] * h;
      var bx = trailPosBuf[i + 2] * w, by = trailPosBuf[i + 3] * h;
      left = Math.min(left, ax - pad, bx - pad);
      bottom = Math.min(bottom, ay - pad, by - pad);
      right = Math.max(right, ax + pad, bx + pad);
      top = Math.max(top, ay + pad, by + pad);
    }
    gl.uniform4f(locations.u_trailBounds, left, bottom, right, top);
    return right >= left;
  }
  function draw() {
    gl.uniform2f(locations.u_res, canvas.width, canvas.height);
    gl.uniform1f(locations.u_dpr, dpr);
    gl.uniform1f(locations.u_time, timeVal);
    gl.uniform1f(locations.u_dark, darkVal);
    gl.uniform2f(locations.u_mouse, mx, my);
    if (locations.u_hover) gl.uniform1f(locations.u_hover, hover);
    if (!locations.u_trailBounds || uploadBounds()) {
      if (locations.u_trailPos) gl.uniform4fv(locations.u_trailPos, trailPosBuf);
      if (locations.u_trailMeta) gl.uniform4fv(locations.u_trailMeta, trailMetaBuf);
    }
    for (var name in extraUniforms) gl.uniform1f(locations[name], extraUniforms[name]);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
  }
  function loop(now) {
    raf = 0;
    if (!paused && (!modalOpen || hover > 0)) {
      var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      // Freeze the wash behind a modal. Existing wakes may finish fading,
      // then the GPU sleeps until the last dialog closes.
      if (!modalOpen) timeVal += dt;
      if (hover > 0) {
        var maxStr = 0;
        for (var i = 0; i < TRAIL_N; i++) {
          var o = i * 4;
          if (trailMetaBuf[o] < 1.0) {
            trailMetaBuf[o] = Math.min(1.0, trailMetaBuf[o] + dt / TRAIL_LIFE);
            if (trailMetaBuf[o] >= 1.0) trailMetaBuf[o + 1] = 0.0;
            else maxStr = Math.max(maxStr, trailMetaBuf[o + 1] * (1.0 - trailMetaBuf[o]));
          }
        }
        hover = maxStr;
      }
      draw();
      if (!modalOpen || hover > 0) raf = requestAnimationFrame(loop);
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
    if (!raf && (!modalOpen || hover > 0)) raf = requestAnimationFrame(loop);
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
      prevUv = [u, v];
      lastMove = now;
      return;
    }
    var dx = (u - prevUv[0]) * w, dy = (v - prevUv[1]) * h;
    var dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;
    var elapsed = now - lastMove;
    lastMove = now;
    if (dist > 280) {
      activeSlot = -1;
      prevUv = [u, v];
      return;
    }
    // Sample by distance, independent of pointer event frequency. Compare
    // the incoming tangent with the live chord before moving its endpoint.
    var speed = dist / Math.max(1, Math.min(90, elapsed));
    var gain = Math.max(0, Math.min(1, (speed - 0.025) / 0.72));
    gain = gain * gain * (3 - 2 * gain);
    var strength = Math.sqrt(gain);
    var width = 28 + 14 * gain;
    var i = activeSlot;
    if (i >= 0 && elapsed <= 90 && trailMetaBuf[i] < 0.10) {
      var sx = (prevUv[0] - trailPosBuf[i]) * w;
      var sy = (prevUv[1] - trailPosBuf[i + 1]) * h;
      var len = Math.hypot(sx, sy);
      if (Math.hypot(sx + dx, sy + dy) >= 28 ||
          (len >= 12 && sx * dx + sy * dy <= turnLimit * len * dist)) i = -1;
    } else i = -1;
    if (strength <= 0.005) {
      activeSlot = -1;
    } else if (i < 0) {
      activeSlot = pushSegmentUv(prevUv[0], prevUv[1], u, v, strength, width);
    } else {
      trailPosBuf[i + 2] = u;
      trailPosBuf[i + 3] = v;
      trailMetaBuf[i] = 0;
      trailMetaBuf[i + 1] = strength;
      trailMetaBuf[i + 3] = width;
      hover = Math.max(hover, strength);
    }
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
    redraw: draw,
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
          pushSegmentUv(prevSetNdc[0], prevSetNdc[1], u, v, s, 36.0);
        }
      }
      prevSetNdc = [u, v];
      draw();
    },
    pushSwipe: function (x0, y0, x1, y1, strength) {
      if (occludedManual || modalOpen) return;
      pushSegmentUv(x0 * 0.5 + 0.5, y0 * 0.5 + 0.5, x1 * 0.5 + 0.5, y1 * 0.5 + 0.5, strength === undefined ? 0.92 : strength, 36.0);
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
