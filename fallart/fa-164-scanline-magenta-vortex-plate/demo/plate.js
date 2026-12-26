'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha: false});
const W = canvas.width, H = canvas.height, N = W * H;
const image = ctx.createImageData(W, H);
const pixels = new Uint32Array(image.data.buffer);
const paper = new Uint32Array(N);
const plate = new Uint8Array(N);
const fiber = new Int8Array(N);
const PINK = 1, BLACK = 2;
const {sin, cos, PI, abs, min, max, sqrt, floor, round} = Math;
const TAU = PI * 2;
let phase = 0, pitch = 0, kick = -1;

// Coordinate noise keeps paper fibers and imperfections fixed to the sheet.
function noise(n) {
  n = Math.imul(n ^ n >>> 16, 0x7feb352d);
  n = Math.imul(n ^ n >>> 15, 0x846ca68b);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
function span(y, l, r, ink) {
  if (y < 0 || y >= H) return;
  const start = max(0, round(l)), end = min(W, round(r));
  if (start < end) plate.fill(ink, y*W + start, y*W + end);
}
function block(x, y, w, h, ink) {
  for (let i = round(y); i < round(y+h); i++) span(i, x, x+w, ink);
}

// Draw a tapered strip by crossing its two edges with integer scan lines.
const left = new Int32Array(H), right = new Int32Array(H);
function edge(x, y, X, Y) {
  if (y > Y) return edge(X, Y, x, y);
  const slope = (X-x)/(Y-y);
  for (let j = max(0, Math.ceil(y)); j < min(H,Y); j++) {
    const p = round(x + slope*(j-y));
    left[j] = min(left[j], p);
    right[j] = max(right[j], p);
  }
}
function ribbon(steps, ink, path) {
  let a,b,c,d;
  for (let i=0; i<=steps; i++) {
    const [x,y,u,v] = path(i/steps, i);
    if (i) {
      const lo = max(0, Math.ceil(min(y,v,b,d))), hi = min(H, Math.ceil(max(y,v,b,d)));
      if (hi <= lo) { a=x; b=y; c=u; d=v; continue; }
      left.fill(W,lo,hi);
      right.fill(0,lo,hi);
      edge(a,b,x,y); edge(x,y,u,v); edge(u,v,c,d); edge(c,d,a,b);
      for (let j=lo; j<hi; j++) span(j,left[j],right[j],ink);
    }
    a=x; b=y; c=u; d=v;
  }
}

// Quantise one side of each orbit more coarsely than the other.
function rim(cx, cy, rx, ry, tilt, ink, start, sweep) {
  for (let k=0; k<3; k++) {
    const step = [24,12,6][k];
    ribbon(650,ink,t=>{
      const a = start + t*sweep;
      const u = rx*cos(a) + tilt*sin(a), v = ry*sin(a);
      const r = 1.16 - k*.051 + .016*sin(4*a);
      const w = (.06 - k*.018)*min(1,8*t,9-9*t);
      return [step*round((cx+u*r)/step),step*round((cy+v*r)/step),
              cx+u*(r-w),cy+v*(r-w)];
    });
  }
}

function wheel(cx,cy,rx,ry,tilt,turn,spin,count,ink,seed) {
  // Two eccentric families of blades sweep through each other. Fine cuts
  // interrupt the wider leading edges as they return to the centre.
  for (let k=0; k<3; k++) {
    const n = [count,count-2,18][k];
    const scale = [1,.83,.98][k];
    const bend = [3.45,4.55,3.06][k];
    for (let j=0;j<n;j++) {
      const id = j+seed+100*k;
      const angle = TAU*(j+.26*noise(id))/n + spin*(k ? .73 : 1);
      const width = [.78,.36,.17][k] * (.52+.91*noise(id+150)) * TAU/n;
      const end = 1-.11*noise(id+320);
      ribbon(152,k===2 ? 0 : ink,(t,i)=>{
        const r = .018 + t*end;
        const a = angle + turn*bend*(r + .07*sin(5*r+angle))*(1+.12*pitch);
        const w = width*(.72+.34*sin(8*r+2*angle)+.22*cos(17*r+angle)) *
          min(1, (1-t)*9) * (.88+.24*noise(id*173+i));
        function point(b) {
          const s = b+.58*sin(b+2*r+spin*.3)+.12*sin(3*b-r*5);
          const R = r*scale*(1+.034*sin(3*s+angle)+.013*sin(s*6+spin));
          const dx = R*cos(s)+[.15,-.32,.24][k]*(1-r)*cos(spin+r*4);
          const dy = R*sin(s)+[.19,-.34,.12][k]*(1-r)*sin(spin+r*4);
          return [cx+rx*dx+tilt*dy,cy+ry*dy];
        }
        const [x,y]=point(a), [u,v]=point(a+w);
        return [x,y,u,v];
      });
    }
  }
}

function vortex(t) {
  const s = t*1.3 + phase;
  const n = 24 + round(5*pitch);
  rim(464,591,511,506,-114,PINK,2.9,2.88);
  rim(591,1301,513,490,-160,BLACK,.12,3.32);
  wheel(459,624,524,573,-96,1,s,n,PINK,31);
  wheel(643,1259,541,552,-128,-1,-s*.87+phase*.45,n+3,BLACK,71);
}

function stock() {
  // A faint impression on the reverse.
  wheel(666,838,586,694,150,1,3.8,17,BLACK,32);
  for (let i=0; i<N; i++) {
    const f = noise(i);
    const m = round((f-.5)*8 + (noise(i >> 2)-.5)*3) - (plate[i] ? 6 : 0);
    paper[i] = 0xffe6eff3 + 0x010101*m;
    fiber[i] = f < .06 ? -1 : f > .94 ? 1 : 0;
  }
}
function transfer(scene) {
  for (let y=0; y<H; y++) {
    let shift = scene ? 0 : round((noise(y>>1)-.5)*4 + (noise(y>>3)-.5)*3);
    if (kick>=0) shift += round((noise((y>>5)+kick*72)-.5)*(380-55*kick));
    for (let x=0,i=y*W; x<W; x++,i++) {
      const u = x + shift + (scene ? 0 : fiber[i]*3);
      const c = (u<0 || u>=W) ? 0 : plate[y*W+u];
      pixels[i] = c===PINK ? 0xff7512f0 : c===BLACK ? 0xff0d0a0a : paper[i];
    }
  }
  ctx.putImageData(image,0,0);
}

function draw(seconds) {
  plate.fill(0);
  const scene = floor(seconds/4);
  [vortex, sections, matrix][scene](seconds%4);
  transfer(scene);
}
// Project each ring of a folded surface onto one line of the print.
// Adjacent samples pile up at the folds and open into dashes at the lip.
function sections(t) {
  const clock = t*2.4;
  const shear = 60 + phase*46;
  function cut(cx,cy,rx,ry,mode,ink) {
    const offset = floor(clock*3) + 67*mode;
    for (let row=0; row<2*ry; row+=4) {
      const h = row/ry - 1;
      const y = cy - ry + row;
      const S = sqrt(1-h*h);
      const z = h*(4.9+pitch*1.6);
      const a = clock + 2*mode;
      const rnd = noise((row>>2) + mode*163);
      const slip = (.15+abs(h))*shear*((noise((row>>5)+offset)-.5)*1.3 + rnd-.5);
      const r = [S*(.65+.34*cos(z+sin(a))), S*(.76-.24*cos(z+.7*sin(a))),
                 S*(.78+.22*cos(2*z+a)), S*.84][mode];
      const x = cx + slip + rx*[.46*sin(.81*z+a*.41),.14*sin(1.5*z+a*.3),
                            .28*cos(z*.6-a), .1*cos(z)][mode];
      const teeth = 42 + round(pitch*14);
      for (let j=0; j<teeth; j++) {
        const b = TAU*j/teeth + .25*a + .17*z + 1.8*Math.atan(8*h);
        const wave = sin(b*2 + z*1.7 + a);
        const d = cos(b)*(.71+.27*wave) + .23*sin(3*b-z) + .21*cos(z+2*b);
        const pinch = mode===2 ? .64+.36*cos(z) : .24+.76*min(1,abs(2*h));
        const px = x + rx*r*d*pinch;
        const q = noise(j*37 + (row>>3)+mode*127);
        const wide = (.58+.42*sin(b+z))**3;
        const w = 2 + r*rx*(.04+.23*wide)*(.1+q*1.4)*pinch**2;
        if (q < .08+.14*abs(h)) continue;
        const spot = sin(b+z*.71+a*.25) > .74;
        block(px-w*.5,y,w,1+floor(q*3),spot ? 3-ink : ink);
      }
      // Splintered outer ends of the scan drift farther than the folds.
      if (rnd>.75) {
        const d = noise(row+711);
        const X = x + (d>.5 ? 1 : -1)*rx*(r*.73+d*.55);
        block(X-80*d,y,14+182*noise(row+22)**4,1+floor(3*d),ink);
      }
    }
  }
  cut(392,313,400,276,0,BLACK);
  cut(813,446,139,194,3,PINK);
  cut(550,935,448,314,1,PINK);
  cut(517,1583,420,282,2,BLACK);
}

// Integrate a varying interval on each axis so neighbouring rows compress
// together while the dot edges remain on the unwarped pixel grid.
function positions(length,base,a) {
  const out = [];
  for (let u=0; u<length;) {
    const f = sin(u*.015+a);
    const step = base*(1+.52*f+.23*cos(u*.031-a));
    out.push([u,step]);
    u+=step;
  }
  return out;
}
function matrix(t) {
  const a = t*1.3+1.25;
  const cols = positions(W,32+pitch*9,a);
  const rows = positions(872,25+pitch*8,-a*.83);
  for (const [y,h] of rows) {
    for (const [x,w] of cols) {
      const delta = sin(x*.012+a) + cos(y*.014+.5*a);
      const m = sin(x*.005-y*.009+phase+a*.63);
      if (delta>1.52) continue;
      const hole = abs(delta+.35*m) < .32;
      const width = max(2,round(w*(hole ? .66 : .46)));
      const height = max(2,round(h*(m>.69 ? .69 : .41)));
      block(x-width/2,y-height/2,width,height,hole ? PINK : BLACK);
    }
  }

  const start = 953, end = 1870;
  block(0,start,W,end-start,BLACK);
  for (let y=start; y<end; y++) {
    const u = (y-start)/(end-start);
    const v = u*2-1;
    const radius = sqrt(1-v*v);
    const scan = Math.acos(v)*(84+pitch*16);
    const i = floor(scan);
    const step = noise(i);
    const shift = (step-.5)*(phase*64+89) + (noise(y)-.5)*18;
    const x = 351 + 87*sin(a+v*1.8) + shift;
    const r = radius*(310+42*cos(4*v+a));
    const seam = x+r*.71;
    const fringe = x-r*(.69+.12*sin(a+u*5));
    const slit = x+r*(1.09+.09*sin(a+u*6));
    const s = scan-i;
    if (s<.055+.17*(1-radius)) span(y,0,W,0);
    span(y,x-r,fringe+step*39,0);
    span(y,fringe+54,seam,BLACK);
    if (s<.12+.22*cos(u*6+a)) span(y,0,seam-step*62,0);
    if (s<.39) span(y,fringe+52,seam*.45+fringe*.55,0);
    span(y,seam,slit,BLACK);
    if (s<.73) span(y,seam-60*step,slit+28*(noise(y>>2)-.5),PINK);
    if (s<.105) span(y,slit-54*step,W,0);
    if (s>.96) span(y,seam-90*step,W,PINK);
  }
}

stock();
// Each plate is a function of absolute time, so frozen views can be drawn directly.
const query = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(query) && query>=0 ? query :
  matchMedia('(prefers-reduced-motion: reduce)').matches ?
    Number(document.documentElement.dataset.reducedMotionT) : null;
if (still !== null) {
  draw(still%12);
} else {
  let last = -1, pulse = -1000;
  const start = performance.now();
  function play(now) {
    const frame = max(0, floor((now-start)*18/1000));
    if (frame !== last) {
      last = frame;
      kick = now-pulse < 300 ? max(0,floor((now-pulse)/50)) : -1;
      draw((frame%216)/18);
    }
    requestAnimationFrame(play);
  }
  canvas.addEventListener('pointermove', e=>{
    const rect = canvas.getBoundingClientRect();
    phase = max(-1,min(1,2*(e.clientX-rect.left)/rect.width - 1));
    pitch = max(-1,min(1,2*(e.clientY-rect.top)/rect.height - 1));
  });
  canvas.addEventListener('click', ()=>pulse=performance.now());
  addEventListener('keydown', e=>{
    if (e.code==='Space' && !e.repeat) {
      e.preventDefault();
      pulse=performance.now();
    }
  });
  requestAnimationFrame(play);
}
