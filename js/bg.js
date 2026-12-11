/* Ink clouds, inspired by Propagande's Codrops Ink Shader. Broad washes drift
   on a mesh; the engraving is printed in screen space at display resolution. */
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
uniform vec2 u_res, u_mouse;
uniform float u_time, u_scale, u_speed;
varying vec4 v_wash;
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
  vec2 p = (a_pos * 0.5 * u_res / u_res.y + u_mouse * 0.055) * u_scale;
  float t = u_time * u_speed * 0.045;
  vec2 drift = vec2(0.34, -0.19) * t;
  vec2 warp = vec2(fbm5(p * 1.75 + drift + 8.1), fbm5(p * 1.95 - drift + 2.6));
  vec2 q = p + (warp - 0.5) * 0.92;
  vec2 strata = vec2(q.x + q.y * 0.28, q.y - q.x * 0.42);
  float banks = cellular(strata * vec2(1.32, 2.25) + vec2(0.37, 0.52), t);
  float folds = cellular(strata * vec2(2.34, 4.12) + 4.8 - drift * 0.24, -t * 0.68);
  float sediment = fbm5(strata * vec2(2.4, 4.8) + drift + 7.2);
  float field = 0.51 * banks + 0.19 * folds + 0.30 * sediment;
  float inkMask = smoothstep(0.22, 0.76, vnoise(q * 2.4 + drift + 1.2));
  float grainMask = smoothstep(0.26, 0.77, vnoise(p * 2.8 - drift * 0.7 + 5.9));
  v_wash = vec4(field, inkMask, grainMask, warp.x - warp.y);
}`;
  var FRAG = `precision highp float;
uniform vec2 u_res;
uniform float u_dpr, u_dark, u_mat, u_lev, u_from, u_wipe;
varying vec4 v_wash;
const vec2 strokePitch = vec2(3.4, 4.0);
const float stipplePitch = 1.45;
${noiseHash}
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
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 paper = gl_FragCoord.xy / u_dpr;
  vec2 stipple = paper / stipplePitch;
  float fiber = hash21(floor(gl_FragCoord.xy)) - 0.5;
  // Broad ink banks surround a softer wash, with a second deposit along their flanks.
  float bank = smoothstep(0.40, 0.88, v_wash.x);
  float rim = 1.0 - smoothstep(0.012, 0.105, abs(v_wash.x - 0.55));
  float field = 0.05 + bank * 0.77 + rim * 0.21 + v_wash.w * 0.13;

  // Both pitches are in CSS pixels. The crossing strokes open up towards the left.
  float strokeA = (paper.x + 0.32 * paper.y) / strokePitch.x + 2.6 * v_wash.x;
  float curve = 0.85 + 0.42 * uv.x;
  float strokeB = (uv.y - 0.70) * (u_res.y / u_dpr) * curve / strokePitch.y;
  float cutA = engraving(strokeA, 1.0 / (strokePitch.x * u_dpr));
  float slopeB = 0.42 * (uv.y - 0.70) * u_res.y / u_res.x;
  float cutB = engraving(strokeB, max(curve, abs(slopeB)) / (strokePitch.y * u_dpr));
  float engraved = mix(cutA, cutB, v_wash.z * 0.35) * (1.0 + fiber * 0.20);
  float inkMask = v_wash.y * smoothstep(0.20, 0.57, field);
  float tone = field + engraved * inkMask * 0.11;

  float grainMask = v_wash.z * (0.30 + 0.70 * max(bank, rim));
  float grainFactor = 1.0 + 0.16 * fiber;
  float grain = (field + 0.13) * grainFactor - 0.10;
  tone += grainMask * (mix(grain, printedGrain(stipple, grain), 0.09) - field);
  float dark = u_dark;
  if (u_wipe < 1.0) {
    float sweep = 2.0 * u_wipe - uv.x * 0.5 - (1.0 - uv.y) * 0.2;
    dark = mix(u_from, u_dark, step(bayer(stipple, 8.0) + 0.002, sweep));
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
    ["u_res", "u_dpr", "u_time", "u_dark", "u_mouse"].concat(Object.keys(extraUniforms)).forEach(function (name) {
      locations[name] = gl.getUniformLocation(prog, name);
    });
    return true;
  }
  if (!useFragment()) { fail(); return; }
  // Share cloud and mask samples between adjacent triangles; grain stays per fragment.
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
  var mx = 0, my = 0, tx = 0, ty = 0;
  var parallax = true;
  var dpr = 1;

  function motionAllowed() {
    if (root.getAttribute("data-motion") === "off") return false;
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    } catch (e) {}
    return true;
  }
  function parallaxAllowed() {
    if (!motionAllowed()) return false;
    try {
      if (window.matchMedia("(pointer: coarse)").matches) return false;
    } catch (e) {}
    return parallax;
  }

  function size() {
    var width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    // Allow 2x paper on small displays and bound fragment work on large Retina screens.
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3400000 / (width * height)));
    var w = Math.max(1, Math.round(width * dpr));
    var h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    gl.uniform2f(locations.u_res, canvas.width, canvas.height);
    gl.uniform1f(locations.u_dpr, dpr);
    gl.uniform1f(locations.u_time, timeVal);
    gl.uniform1f(locations.u_dark, darkVal);
    gl.uniform2f(locations.u_mouse, mx, my);
    for (var name in extraUniforms) gl.uniform1f(locations[name], extraUniforms[name]);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
  }
  function loop(now) {
    raf = 0;
    if (!paused) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      timeVal += dt;
      if (parallaxAllowed()) {
        var follow = 1 - Math.exp(-dt / 0.9);
        mx += (tx - mx) * follow;
        my += (ty - my) * follow;
      }
      draw();
      raf = requestAnimationFrame(loop);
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
      draw();
      return;
    }
    if (document.hidden) return;
    paused = false;
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  window.addEventListener("resize", function () { size(); draw(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else play();
  });
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") {
      parallax = false;
      tx = ty = 0;
      return;
    }
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (!parallaxAllowed()) return;
    tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    ty = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  }, { passive: true });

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
    setMouse: function (x, y) { mx = tx = x; my = ty = y; draw(); },
    pause: function () { stop(); draw(); },
    resume: play
  };
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", play);
  size();
  draw();
  play();
})();
