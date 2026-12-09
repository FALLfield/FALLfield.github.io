/* Pixel clouds. The drifting fBM and ordered dither share a pixel grid with
   smooth cellular ink, engraved strokes and a six-stop mineral gradient. */
(function () {
  var defaults = { u_mat: 4, u_lev: 5, u_scale: 1, u_speed: 1, u_from: 1, u_wipe: 1 };
  var FRAG = `precision highp float;
uniform vec2 u_res, u_mouse;
uniform float u_time, u_dark, u_mat, u_lev, u_scale, u_speed, u_from, u_wipe;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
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
    p *= 2.02;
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
vec3 mineral(float v, float dark) {
  vec3 a, b, c, d, e, f;
  if (dark > 0.5) {
    a = vec3(5,10,14);  b = vec3(8,22,32);  c = vec3(13,37,49);
    d = vec3(19,56,68); e = vec3(28,74,81); f = vec3(40,92,99);
  } else {
    a = vec3(238,243,242); b = vec3(220,235,233); c = vec3(193,220,224);
    d = vec3(168,204,212); e = vec3(155,192,201); f = vec3(143,180,194);
  }
  vec3 color = mix(a, b, smoothstep(0.0, 0.24, v));
  color = mix(color, c, smoothstep(0.24, 0.48, v));
  color = mix(color, d, smoothstep(0.48, 0.68, v));
  color = mix(color, e, smoothstep(0.68, 0.85, v));
  return mix(color, f, smoothstep(0.85, 1.0, v)) / 255.0;
}
void main() {
  vec2 gid = floor(gl_FragCoord.xy);
  vec2 p = (gl_FragCoord.xy / u_res.y + u_mouse * 0.16) * u_scale;
  float t = u_time * 0.055 * u_speed;
  float inkMask = vnoise(p * 1.26 + vec2(4.8 + t * 0.23, 2.6));
  float grainMask = vnoise(p * 1.83 + vec2(7.1, 8.4 - t * 0.28));
  float cloud = fbm5(p * 1.55 + vec2(t * 0.95, t * 0.40));
  cloud = mix(cloud, fbm5(p * 2.85 + vec2(-t * 0.58, t * 0.70) + 17.2), 0.32);
  vec2 warp = vec2(inkMask, cloud) * 1.4;
  float ink = cellular(p * vec2(2.5, 3.2) + warp, t * 0.68);
  float field = clamp(0.43 + (cloud - 0.47) * 1.6 + (ink - 0.55) * 0.31
                      + (inkMask - 0.5) * 0.18, 0.0, 1.0);

  // Ordered terraces carry the silhouette. Only mid-tones carry the print texture.
  float rank = bayer(gid, u_mat);
  float terrace = floor(field * u_lev + rank) / u_lev;
  float tone = mix(field, terrace, 0.52);
  float middle = 4.0 * field * (1.0 - field);
  float stroke = fract(dot(gid, vec2(0.14, 0.21)) + inkMask * 5.0 + cloud * 2.0);
  float hatch = smoothstep(0.64, 0.93, stroke) - 0.2;
  tone += middle * (hatch * inkMask * 0.047 + (hash21(gid) - 0.5) * grainMask * 0.045);
  float dark = u_dark;
  if (u_wipe < 1.0) {
    vec2 uv = gl_FragCoord.xy / u_res;
    float sweep = 2.0 * u_wipe - uv.x * 0.5 - (1.0 - uv.y) * 0.2;
    dark = mix(u_from, u_dark, step(bayer(gid, 8.0) + 0.002, sweep));
  }
  gl_FragColor = vec4(mineral(tone, dark), 1.0);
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

  var gl = canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true })
        || canvas.getContext("experimental-webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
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
  var vs = compile(gl.VERTEX_SHADER, "attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos,0.0,1.0); }");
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
    ["u_res", "u_time", "u_dark", "u_mouse"].concat(Object.keys(extraUniforms)).forEach(function (name) {
      locations[name] = gl.getUniformLocation(prog, name);
    });
    return true;
  }
  if (!useFragment()) { fail(); return; }
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var darkVal = root.getAttribute("data-theme") === "light" ? 0 : 1;
  var timeVal = 0;
  var raf = 0;
  var last = performance.now();
  var paused = true;
  var mx = 0, my = 0, tx = 0, ty = 0;
  var parallax = true;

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
    // One fragment per visible tile. CSS scales the buffer with nearest-neighbour sampling.
    var tile = Math.max(3, Math.min(canvas.clientWidth, canvas.clientHeight) / 180);
    var w = Math.max(1, Math.round(canvas.clientWidth / tile));
    var h = Math.max(1, Math.round(canvas.clientHeight / tile));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    gl.uniform2f(locations.u_res, canvas.width, canvas.height);
    gl.uniform1f(locations.u_time, timeVal);
    gl.uniform1f(locations.u_dark, darkVal);
    gl.uniform2f(locations.u_mouse, mx, my);
    for (var name in extraUniforms) gl.uniform1f(locations[name], extraUniforms[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
