// All coordinates on the master negative are in thousandths of its width.
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const clamp = x => Math.min(1, Math.max(0, x));
const lattice = Float32Array.from({length: 65536}, generator(13089));
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = (i + j * 257) & 65535;
  x -= i;
  y -= j;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  return (1-y) * ((1-x)*lattice[a] + x*lattice[(a+1)&65535])
       + y * ((1-x)*lattice[(a+257)&65535] + x*lattice[(a+258)&65535]) - .5;
}

function viaduct() {
  const g = sheet(1200, 2250);
  g.scale(1.2, 1.2);
  function path(d, value, stroke = 0) {
    g.fillStyle = g.strokeStyle = 'rgb(' + value + ',0,0)';
    if (stroke) {
      g.lineWidth = stroke;
      g.stroke(new Path2D(d));
    } else g.fill(new Path2D(d));
  }
  // Two offset intrados expose the thickness of the concrete vault.
  path('M-20 419 L1020 -64 V1550 H795 L755 717 C737 153 273 301 274 769 L267 1490 H75 L112 860 Q95 600 -20 840Z', 157);
  path('M-20 373 L1020 -92 V1520 H953 L924 598 Q912 246 854 504 L897 1550 H705 L710 720 C720 118 170 382 187 805 L176 1490 H39 L78 863 Q89 586 -20 772Z', 249);
  path('M-20 400 L1020 -65 V-55 L-20 408Z', 109);
  path('M-20 349 L1020 -119 V-112 L-20 355Z', 229);
  for (let i = 0; i < 39; i++) {
    const x = i * 26;
    path(`M${x} ${340-.45*x} v42`, 231, 2);
  }
  path('M-10 1320 L184 1240 V1380 L710 1245 V1100 L1020 991 V1465 L-10 1518Z', 203);
  path('M-10 1422 L1020 1270 V1352 L-10 1474Z', 250);
  // Project annular treads in depth order within each turn.
  const turn = 46;
  function point(i, radius, dy) {
    const a = i * 2*Math.PI/turn;
    const r = radius * (1 + i*.004);
    return [483 + Math.cos(a)*r, 632 + i*10.3 + Math.sin(a)*r*.19 + dy];
  }
  path('M469 648 H497 L508 1430 H456Z', 250);
  path('M650 620 L793 604 V640 L650 653Z', 248);
  path('M650 577 L793 562', 239, 3);
  for (let x=650;x<793;x+=14) path(`M${x} ${577-(x-650)*.105} v48`, 226, 2);
  for (let k = 0; k < 3; k++) {
    for (let j = turn-1; j >= 0; j--) {
      const i = k*turn+j-23;
      if (i < 0 || i > 78) continue;
      const p = (a,r,h=0) => point(a,r,h).join(' ');
      path(`M${p(i,18)} L${p(i,174)} L${p(i+1,174,-10)} L${p(i+1,18,-10)}Z`, 118);
      path(`M${p(i,18)} L${p(i,174)} L${p(i,174,13)} L${p(i,18,23)}Z`, 251);
      path(`M${p(i,174)} L${p(i+1,174,-10)} L${p(i+1,174,18)} L${p(i,174,18)}Z`, 227);
      path(`M${p(i,174,-56)} L${p(i+1,174,-56)}`, 240, 3.4);
      path(`M${p(i,174)} L${p(i,174,-56)}`, 220, 2.1);
    }
  }
  return g.getImageData(0,0,1200,2250).data;
}

const inks = [[11,30,39],[15,58,59],[32,34,37],[58,42,39],[21,44,63],[26,79,75]];
const reds = [[161,59,29],[181,72,33],[129,46,26],[192,85,46]];
let negative;
function transfer(act, col, row, w) {
  if (!act && !negative) negative = viaduct();
  const h = w*1.5, g = sheet(w,h), image = g.createImageData(w,h);
  const rand = generator(8593 + col*3919 + row*803 + act*48395);
  const ink = inks[Math.floor(rand()*inks.length)], rust = reds[Math.floor(rand()*4)];
  const paper = [252, 241+rand()*9, 214+rand()*22];
  const exposure = .76+rand()*.36, offset = rand()*180;
  const ox = (rand()-.5)*8, oy = (rand()-.5)*13;
  const warm = rand()<.46, horizon = .77+rand()*.28;
  const cx = .18+rand()*.64, radius = .2+rand()*.41;
  const scar = rand()*.65+.2, slope = rand()*.84-.42;
  for (let j=0, n=0; j<h; j++) {
    const v = j/w;
    for (let i=0; i<w; i++) {
      const u = i/w, a = u+offset, b = v+offset;
      const grain = rand()+rand()+rand()-1.5;
      const fine = noise(a*83,b*83), mid = noise(a*27,b*27);
      const bloom = noise(a*5,b*5)+.52*noise(a*12,b*12)+.32*mid+.19*fine+.08*grain;
      const wash = noise(a*2,b*2)+bloom*.5;
      const tear = .008*bloom+.005*mid+.003*grain;
      const edge = Math.min(u,1-u,v,1.5-v);
      const crease = Math.abs(u-scar+(v-.7)*slope+.017*bloom+.031*noise(a*4,b*4));
      let color = ink, density = 0;
      if (!act) {
        const x = (col+u)*125+ox+tear*175, y = (row+v/1.5)*187.5+oy+bloom*2;
        const ripple = noise(x*.009,y*.15)+.45*noise(x*.05,y*.36);
        const water = y>1450+ripple*16;
        const sx = Math.floor((x+(water? ripple*105:0))*1.2);
        const sy = Math.floor((water? 2900-y*1.01+ripple*85:y)*1.2);
        const mask = negative[4*(Math.max(0,Math.min(1199,sx))+1200*Math.max(0,Math.min(2249,sy)))]/255;
        const sun = Math.hypot(x-401,y-720);
        if (mask>.2) {
          density = mask+.13*wash+.06*bloom;
          if (mask<.7) color = inks[5];
          if (water) density *= .79+.62*ripple;
        } else if (sun<148 || Math.abs(sun-161)<1.8) {
          density = .96;
          color = rust;
        } else {
          const salt = y-1220-100*noise(x*.006,7)-45*bloom;
          density = .10 + .19*wash+.15*bloom + (salt>0?.28+.35*ripple:0);
          if (y<440) density += .15-y*.0003;
          if (water && x<550 && x>270) color = rust;
        }
      } else if (act===1) {
        const y = v-horizon;
        const dist = Math.hypot(u-cx,y+.09)-radius;
        const bank = y+.18*noise(a*4,offset)+.095*bloom;
        const brine = noise(a*3,b*38)+.55*noise(a*12,b*105);
        color = warm ? rust : inks[col%2 ? 4 : 5];
        density = .065-y*.87+.54*wash+.25*bloom;
        if (dist<0) {
          density = .75+.43*wash+.12*bloom;
          color = warm ? inks[4] : rust;
        }
        if (Math.abs(dist)<.014+tear || Math.abs(dist-.042)<.003) density = .01;
        if (bank>-.065) {
          color = warm ? inks[4] : rust;
          density = .39+.34*wash+.41*brine;
          if (bank<-.048) density = .83;
        }
        if (y>tear) {
          color = y<.055 || y>.31+brine*.22 ? ink : warm ? rust : inks[5];
          density = .56+.58*brine+.43*wash;
          if (y<.012 || Math.abs(y-.163+.065*brine)<.024) density = .02;
        }
      } else {
        const wave = v-.79-.26*Math.sin((col+u)*4.8+row*2.4)-.11*bloom-.075*wash;
        color = wave<0 ? inks[col%3===1 ? 4 : 5] : rust;
        density = .24+Math.abs(wave)*.96+.43*wash+.29*bloom;
        if (Math.abs(wave)<.11) density *= .13;
        if (Math.abs(wave+.14)<.023) density += .37;
        if (v>1.31+.16*wash+.1*bloom) { color = ink; density += .19; }
      }
      // Tide lines, damaged emulsion, bare cotton, edge pooling.
      density *= exposure;
      density += .09*mid+.09*fine+.083*grain;
      if (Math.abs(bloom-.31)<.034) density += .147;
      if (bloom>.36) density -= (bloom-.36)*1.66;
      if (crease<.004 && mid<.14) density -= .28;
      if (crease<.0016) density += .49;
      if (edge<.025+tear) density += .21;
      if (edge<.009+tear*2.3+.028*Math.max(0,wash) || grain+fine>(act ? 1.18 : .98)) density *= .13;
      const d = clamp(density);
      const fibers = grain*18+fine*15+mid*9;
      for (let k=0;k<3;k++) image.data[n++] = paper[k]*(1-d)+color[k]*d+fibers;
      image.data[n++] = 255;
    }
  }
  g.putImageData(image,0,0);
  // Trapped air and hairline splits in the dried film.
  g.scale(w/150,w/150);
  for (let i=0;i<83;i++) {
    g.beginPath();
    g.arc(rand()*150,rand()*225,rand()**5*3+.18,0,6.29);
    g.strokeStyle = i%3?'#fff5da68':'#2c160e68';
    g.lineWidth = .6;
    g.stroke();
  }
  for (let i=0;i<6;i++) {
    let x = rand()*150, y = rand()<.5 ? 0 : 225;
    const dx = rand()*2-1, dy = y ? -1 : 1;
    g.beginPath();
    g.moveTo(x,y);
    const length = 9+rand()**3*96;
    for (let j=0;j<length;j++) g.lineTo(x+=dx+rand()-.5,y+=dy*rand());
    g.strokeStyle = '#251a13aa';
    g.lineWidth = .58;
    g.stroke();
    g.save();
    g.translate(.7,0);
    g.strokeStyle = '#fff4d87f';
    g.stroke();
    g.restore();
  }
  if (act===1) {
    g.translate(75+ox*2,18+oy);
    g.rotate(ox*.12);
    g.fillStyle = '#17110e';
    g.fillRect(-1,-3,2,9);
    g.fillRect(-2,-3,4,3);
    g.fillStyle = '#fff8db';
    g.fillRect(-1,-3,1,1);
  }
  return g.canvas;
}
