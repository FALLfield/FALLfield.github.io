(function(){oe={u_mat:4,u_lev:5,u_scale:1,u_speed:1,u_from:1,u_wipe:1},H=`
float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,be=`precision highp float;
attribute vec2 a_pos;
uniform vec2 u_res;
uniform float u_time, u_scale, u_speed;
varying vec4 v_wash;
varying vec4 v_warp;
${H}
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
}`,me=`precision highp float;
uniform vec2 u_res, u_mouse;
uniform highp sampler2D u_flow;
uniform vec2 u_decode;
uniform float u_live;
uniform float u_dpr, u_dark, u_mat, u_lev, u_from, u_wipe, u_time, u_speed, u_hover;
varying vec4 v_wash;
varying vec4 v_warp;
const vec2 strokePitch = vec2(3.4, 4.0);
const float stipplePitch = 1.45;
${H}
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
}`,t=document.getElementById("bg-canvas"),r=document.documentElement;function K(){r.classList.remove("has-webgl"),r.classList.add("no-webgl"),window.__bg={ok:!1,redraw:function(){},useFragment:function(){return!1},setTime:function(){},getTime:function(){return 0},setTheme:function(){},setMouse:function(){},pushSwipe:function(){},clearTrail:function(){},setOccluded:function(){},getTrailCount:function(){return 0},pause:function(){},resume:function(){}}}if(!t){K();return}q=!1;try{navigator.deviceMemory&&navigator.deviceMemory<=2&&(q=!0)}catch{}if(G={alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!0},e=t.getContext("webgl",G)||t.getContext("experimental-webgl",G),!e){K();return}function z(t,n){var s=e.createShader(t);return e.shaderSource(s,n),e.compileShader(s),e.getShaderParameter(s,e.COMPILE_STATUS)?s:(console.error(e.getShaderInfoLog(s)),null)}J=z(e.VERTEX_SHADER,be);function se(t,n){var o,i=z(e.FRAGMENT_SHADER,t||me);return!!J&&!!i&&(o=e.createProgram(),e.attachShader(o,J),e.attachShader(o,i),e.bindAttribLocation(o,0,"a_pos"),e.linkProgram(o),e.deleteShader(i),e.getProgramParameter(o,e.LINK_STATUS)?(e.useProgram(o),_&&e.deleteProgram(_),_=o,D=n||oe,s={},["u_res","u_dpr","u_time","u_dark","u_mouse","u_hover","u_flow","u_decode","u_live"].concat(Object.keys(D)).forEach(function(t){s[t]=e.getUniformLocation(_,t)}),!0):(e.deleteProgram(o),!1))}if(!se()){K();return}function Oe(t,n){for(var s,o,c=[],r=[],a=t+1,i=0;i<=n;i++)for(o=0;o<=t;o++)c.push(2*o/t-1,2*i/n-1),o<t&&i<n&&(s=i*a+o,r.push(s,s+1,s+a,s+1,s+a+1,s+a));return e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array(c),e.STATIC_DRAW),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(r),e.STATIC_DRAW),r.length}ge=Oe(96,64),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);var oe,H,be,me,e,t,s,r,g,_,D,q,ae,x,Y,G,Q,J,ge,fe,I,B,te,pe,he,de,le,ee,ce,c,l,d,u,h,f,p,b,y,w,C,L,P,ue,M=r.getAttribute("data-theme")==="light"?0:1,N=0,m=0,Z=performance.now(),F=!0,R=0,X=0,i=0,E=!1,a=!1,ie=matchMedia("(prefers-reduced-motion: reduce)"),S=1,$=e.getExtension("OES_texture_half_float"),ye=$&&e.getExtension("OES_texture_half_float_linear");function O(t,n,s){var o=e.createTexture(),i=e.createFramebuffer();return e.bindTexture(e.TEXTURE_2D,o),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,t,n,0,e.RGBA,s,null),e.bindFramebuffer(e.FRAMEBUFFER,i),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,o,0),{tex:o,fbo:i}}function re(t){e.deleteTexture(t.tex),e.deleteFramebuffer(t.fbo)}g=e.UNSIGNED_BYTE,ye&&(e.getExtension("EXT_color_buffer_half_float"),ae=O(2,2,$.HALF_FLOAT_OES),e.checkFramebufferStatus(e.FRAMEBUFFER)===e.FRAMEBUFFER_COMPLETE&&(g=$.HALF_FLOAT_OES),re(ae)),Q=g===e.UNSIGNED_BYTE,x=Q?128/255:0,Y=Q?96:1,fe=e.getParameter(e.ARRAY_BUFFER_BINDING),I=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,I),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),B=z(e.VERTEX_SHADER,`attribute vec2 a_pos;
varying highp vec2 uv;
void main(){ uv = .5 + .5*a_pos; gl_Position = vec4(a_pos,0.,1.); }`);function j(t){var s,o=z(e.FRAGMENT_SHADER,`precision highp float;
varying vec2 uv;
uniform highp sampler2D src, aux;
uniform vec2 dx, dy, impulse;
uniform vec4 path;
uniform float dt;
const float zero = ${x.toFixed(10)}, scale = ${Y.toFixed(1)};
vec2 vel(vec2 x) { return (texture2D(src,x).rg - zero) * scale; }
vec4 state(vec2 u, vec2 c) { return vec4(zero + u / scale, c); }
float readP(vec2 x) { return (texture2D(aux,x).r - zero) * scale; }
void main(){
  vec2 L = uv-dx, R = uv+dx, B = uv-dy, T = uv+dy;
  vec2 h = dx+dy;
  vec2 u = vel(uv), c = texture2D(src,uv).ba;
  ${t}
}`),n=e.createProgram();return e.attachShader(n,B),e.attachShader(n,o),e.bindAttribLocation(n,0,"a_pos"),e.linkProgram(n),e.deleteShader(o),e.useProgram(n),e.uniform1i(e.getUniformLocation(n,"aux"),1),s={program:n},["dx","dy","dt","path","impulse"].forEach(function(t){s[t]=e.getUniformLocation(n,t)}),s}te=j(`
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
    gl_FragColor = state(u,max(c, impulse.x * vec2(bow,.75*pile)));`),pe=j(`
    float w = .5 * (vel(R).y-vel(L).y - vel(T).x+vel(B).x);
    gl_FragColor = vec4(zero + w/scale,0.,0.,1.);`),he=j(`
    vec2 g = vec2(abs(readP(R))-abs(readP(L)), abs(readP(T))-abs(readP(B)));
    vec2 N = g * inversesqrt(dot(g,g)+.0001);
    u += dt * 3.4 * readP(uv) * vec2(N.y,-N.x);
    gl_FragColor = state(u,c);`),de=j(`
    gl_FragColor = state(vel(uv - h*dt*u) * exp(-2.3*dt), c);`),le=j(`
    float div = .5*(vel(R).x-vel(L).x + vel(T).y-vel(B).y);
    gl_FragColor = vec4(zero, zero+div/scale,0.,1.);`),ee=j(`
    vec2 pd = texture2D(aux,uv).rg;
    float sum = readP(L)+readP(R)+readP(B)+readP(T);
    gl_FragColor = vec4(zero + .25*(sum/scale - (pd.y-zero)),pd.y,0.,1.);`),ce=j(`
    u -= .5*vec2(readP(R)-readP(L), readP(T)-readP(B));
    c = texture2D(src, uv - h*dt*u).ba;
    c = max(vec2(0.), c*exp(-.84*dt) - .54*dt);
    gl_FragColor = state(u,c);`),e.deleteShader(B),e.useProgram(_),u=[],c=0;function o(){d=p=null,f=b=0}function A(){u.length=c=i=0,o()}function we(){return c}function U(e,t,n,s,o,i){if(o<=0||e===n&&t===s)return;u.push([e,t,n,s,Math.min(1,o),i]),u.length>32&&u.shift(),c=Math.min(16,c+1)}function v(n,s,o,i){e.useProgram(n.program),e.bindFramebuffer(e.FRAMEBUFFER,s.fbo),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,l.tex),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,C.tex),e.uniform2f(n.dx,1/w,0),e.uniform2f(n.dy,0,1/L),n.dt&&e.uniform1f(n.dt,o),i&&(e.uniform4f(n.path,i[0],i[1],i[2],i[3]),e.uniform2f(n.impulse,i[4],i[5]*w*S/t.width)),e.drawArrays(e.TRIANGLES,0,3),s===h?(h=l,l=s):(y=C,C=s)}function _e(n){if(!u.length&&(!i||!n))return;e.disable(e.DITHER),e.viewport(0,0,w,L),e.bindBuffer(e.ARRAY_BUFFER,I),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),i||(e.bindFramebuffer(e.FRAMEBUFFER,l.fbo),e.clearColor(x,x,0,0),e.clear(e.COLOR_BUFFER_BIT)),u.forEach(function(e){v(te,h,n,e),i=Math.max(i,e[4])}),u.length=0,v(pe,y,n),v(he,h,n),v(de,h,n),v(le,y,n);for(var s=0;s<10;s++)v(ee,y,n);v(ce,h,n),i=Math.max(0,i*Math.exp(-.84*n)-.54*n),i||(c=0),e.enable(e.DITHER),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,t.width,t.height),e.bindBuffer(e.ARRAY_BUFFER,fe),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.useProgram(_)}function W(){return r.getAttribute("data-motion")!=="off"&&!ie.matches}function T(e){return!!(e&&e.closest&&e.closest(".hero-ascii, .term-bar, .term-out, .hud, .rotary, dialog"))}function ve(){o();var n,s,r,c,d,i=Math.max(1,t.clientWidth),a=Math.max(1,t.clientHeight);S=Math.min(window.devicePixelRatio||1,2,(34e5/(i*a))**.5),r=Math.max(1,Math.round(i*S)),c=Math.max(1,Math.round(a*S)),(t.width!==r||t.height!==c)&&(t.width=r,t.height=c),d=q||i<640?96:160,n=Math.max(8,Math.round(d*i/Math.max(i,a))),s=Math.max(8,Math.round(d*a/Math.max(i,a))),(w!==n||L!==s)&&(l&&[l,h,C,y].forEach(re),A(),w=n,L=s,l=O(n,s,g),h=O(n,s,g),C=O(n,s,g),y=O(n,s,g),e.bindFramebuffer(e.FRAMEBUFFER,null)),e.viewport(0,0,t.width,t.height)}function n(n){_e(n||0),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,l.tex),e.uniform2f(s.u_decode,x,Y),e.uniform1f(s.u_live,i>0?1:0),e.uniform2f(s.u_res,t.width,t.height),e.uniform1f(s.u_dpr,S),e.uniform1f(s.u_time,N),e.uniform1f(s.u_dark,M),e.uniform2f(s.u_mouse,R,X),s.u_hover&&e.uniform1f(s.u_hover,i);for(var o in D)e.uniform1f(s[o],D[o]);e.drawElements(e.TRIANGLES,ge,e.UNSIGNED_SHORT,0)}function je(e){if(m=0,!F&&(!a||c>0)){var t=Math.max(0,Math.min(.05,(e-Z)/1e3));Z=e,a||(N+=t),n(t),(!a||c>0)&&(m=requestAnimationFrame(je))}}function V(){F=!0,m&&cancelAnimationFrame(m),m=0}function k(){if(!W()){V(),A(),n();return}if(document.hidden)return;F=!1,Z=performance.now(),!m&&(!a||c>0)&&(m=requestAnimationFrame(je))}ue=new MutationObserver(function(){a=!!document.querySelector("dialog[open]"),o(),!a&&!F&&k()}),document.querySelectorAll("dialog").forEach(function(e){ue.observe(e,{attributes:!0,attributeFilter:["open"]})}),window.addEventListener("resize",function(){ve(),n()}),document.addEventListener("visibilitychange",function(){o(),document.hidden?V():k()});function ne(e){if(v=e.pointerType==="touch",!W()||a||E||T(e.target)||v&&(!e.isPrimary||e.target.closest?.("a, button, input, textarea, select")||T(document.elementFromPoint(e.clientX,e.clientY)))){o();return}var s,i,r,c,l,u,h,m,p,v,j=Math.max(1,window.innerWidth),g=Math.max(1,window.innerHeight),n=e.clientX/j,t=1-e.clientY/g;if(R=n*2-1,X=t*2-1,i=performance.now(),!d||e.type==="pointerdown"){f=b=0,d=[n,t],P=i;return}if(r=(n-d[0])*j,c=(t-d[1])*g,s=Math.hypot(r,c),s<1.5)return;l=i-P,P=i,s<=280?(u=Math.max(2,Math.min(90,l)),h=Math.min(1/u,1.4/s),m=!f&&!b||l>90?1:1-Math.exp(-u/42),f+=(r*h-f)*m,b+=(c*h-b)*m,p=Math.min(1,Math.hypot(f,b)/.75),U(d[0],d[1],n,t,p**.5,32+14*p)):f=b=0,d=[n,t]}document.addEventListener("pointerdown",function(e){e.pointerType==="touch"&&ne(e)},{passive:!0}),document.addEventListener("pointermove",ne,{passive:!0}),document.addEventListener("pointerup",function(e){e.pointerType==="touch"&&o()},{passive:!0}),r.addEventListener("pointerenter",o),r.addEventListener("pointerleave",o),document.addEventListener("pointercancel",o),document.addEventListener("pointerover",function(e){(T(e.target)||T(e.relatedTarget))&&o()}),window.addEventListener("blur",o),r.classList.remove("no-webgl"),r.classList.add("has-webgl"),window.__bg={ok:!0,setTime:function(e){N=e,n()},getTime:function(){return N},useFragment:se,redraw:function(){n()},setTheme:function(e){var t=e?1:0;M!==t&&window.__bg.onTheme&&window.__bg.onTheme(M,t),M=t,n()},setMouse:function(e,t,s){var o,i,c,l,r=s===0[0]?1:Math.max(0,Math.min(1,s));if(r<=0){A(),n();return}if(E||a)return;R=e,X=t,o=e*.5+.5,i=t*.5+.5,p&&(c=o-p[0],l=i-p[1],Math.hypot(c*window.innerWidth,l*window.innerHeight)>=2&&U(p[0],p[1],o,i,r,36)),p=[o,i],n()},pushSwipe:function(e,t,s,o,i){if(E||a)return;U(e*.5+.5,t*.5+.5,s*.5+.5,o*.5+.5,i===0[0]?.92:i,36),n()},clearTrail:function(){A(),n()},setOccluded:function(e){E!==!!e&&o(),E=!!e},getTrailCount:we,pause:function(){V(),W()||A(),n()},resume:k},ie.addEventListener("change",k),ve(),n(),k()})()