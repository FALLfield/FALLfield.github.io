(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const screen = canvas.getContext('2d', { alpha: false });
  const W = 1080, H = 1920, PI = Math.PI;
  const { sin, cos, floor, min, max } = Math;
  const clamp = n => min(1, max(0, n));
  const ease = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const target = parseFloat(new URLSearchParams(location.search).get('t'));
  const still = Number.isFinite(target) && target >= 0 ? target :
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
  let ctx, sky, grain, buffer;
  let clock = 0, sun = 0, altitude = 0, pan = 0, tilt = 0;

  function sheet(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function ramp(g, stops) {
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    return g;
  }
  const linear = (x, y, u, v, ...stops) => ramp(ctx.createLinearGradient(x, y, u, v), stops);
  const glow = (x, y, r, ...stops) => ramp(ctx.createRadialGradient(x, y, 0, x, y, r), stops);
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function paint(p, color, width = 0) {
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(p);
    } else {
      ctx.fillStyle = color;
      ctx.fill(p);
    }
    return p;
  }
  function poly(color, ...points) {
    const p = new Path2D();
    for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
    p.closePath();
    return paint(p, color);
  }
  function disc(x, y, r) {
    const p = new Path2D();
    p.arc(x, y, r, 0, PI * 2);
    return p;
  }
  function arch(x, y, r, bottom) {
    const p = new Path2D();
    p.moveTo(x - r, bottom);
    p.arc(x, y, r, PI, 2 * PI);
    p.lineTo(x + r, bottom);
    p.closePath();
    return p;
  }
  function cut(p) {
    ctx.save();
    ctx.clip(p);
  }

  // A fixed height field supplies both cloud density and the silver edge facing the sun.
  function materials() {
    let seed = 186;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const grid = Float32Array.from({ length: 65536 }, rand);
    const at = (x, y) => grid[(x & 255) + ((y & 255) << 8)];
    function noise(x, y) {
      const a = floor(x), b = floor(y), u = ease(x - a), v = ease(y - b);
      return lerp(lerp(at(a, b), at(a + 1, b), u), lerp(at(a, b + 1), at(a + 1, b + 1), u), v);
    }
    sky = sheet(1080, 1200);
    const s = sky.getContext('2d'), pixels = s.createImageData(1080, 1200);
    const field = new Float32Array(1080 * 1200);
    for (let i = 0; i < field.length; ++i) {
      const x = i % 1080, y = floor(i / 1080);
      let u = x / 230, v = y / 160, weight = .51, n = 0;
      for (let j = 0; j < 8; j++) {
        n += (noise(u + 18, v + 51) - .5) * weight;
        weight *= .62;
        const next = 1.75 * u + v;
        v = 1.75 * v - u;
        u = next;
      }
      field[i] = n + .14 * sin(x / 159 + y / 260) + .14 * cos(y / 84 + x / 300) + y / 2000 - .27;
    }
    for (let i = 0; i < field.length; ++i) {
      const h = field[i], y = floor(i / 1080) / 1200;
      const amount = ease(h * 5 + .34);
      const light = clamp(.78 - h * 1.25 + (h - field[max(0, i - 21620)]) * 2.4);
      pixels.data[4 * i] = lerp(6 + 94 * y ** 2, 148 + 110 * light, amount);
      pixels.data[4 * i + 1] = lerp(45 + 140 * y, 181 + 72 * light, amount);
      pixels.data[4 * i + 2] = lerp(137 + 112 * y, 219 + 36 * light, amount);
      pixels.data[4 * i + 3] = 255;
    }
    s.putImageData(pixels, 0, 0);

    const tile = sheet(540, 640), g = tile.getContext('2d'), dust = g.createImageData(540, 640);
    for (let i = 0; i < dust.data.length; i += 4) {
      const x = i / 4 % 540, y = floor(i / 2160);
      const d = (rand() + rand() - 1) * 25 + (noise(x / 3, y / 3) - .5) * 20 +
        (noise(x / 23, y / 23) - .5) * 9 - (rand() < .012 ? 33 : 0);
      dust.data[i] = dust.data[i + 1] = dust.data[i + 2] = d > 0 ? 255 : 0;
      dust.data[i + 3] = Math.abs(d)*.72;
    }
    g.putImageData(dust, 0, 0);
    grain = screen.createPattern(tile, 'repeat');
  }

  // The edge of the opening, its reveal and the projected shadow use separate offsets.
  function recess(x, y, r, base, depth, color, side = false) {
    const lip = arch(x, y, r, base);
    paint(lip, linear(x - r, y, x + r, y - r * .42,
      ...(side ? ['#60243e','#913449','#572035'] : ['#bd4d54','#73253e','#ff9f86'])));
    paint(lip, '#ffdfbc99', .95);
    cut(lip);
    const offset = depth * (side ? -1 : .53);
    const back = arch(x + offset, y - depth * .24, r, base - depth * .28);
    paint(back, color);
    cut(back);
    const shade = new Path2D(lip);
    shade.addPath(arch(x + offset + depth * (1.23 + sun), y + depth * (1.58 + altitude), r, base + depth * 4));
    ctx.fillStyle = side ? '#48133463' : linear(x-r, y, x+r, y-r, '#6813369c','#711632cb','#740f27a8');
    ctx.fill(shade, 'evenodd');
    paint(lip, '#8d2a391c', depth * .81);
    paint(lip, '#6c142723', depth * .34);
    paint(lip, '#fff3c4a8', 1.8);
    paint(back, '#510e2530', depth * .58);
    paint(back, '#580f2a45', depth * .16);
    ctx.restore();
    ctx.restore();
  }

  // Successive rebates in the enamel and rubber gasket surround a single reflected sky.
  function windowPane(x, y, r, base, variant, round = false, low = false) {
    ctx.save();
    ctx.translate(x, y);
    const b = base - y, archAt = (radius, dx = 0, dy = 0) =>
      round ? disc(dx, dy, radius) : arch(dx, dy, radius, b - r + radius);
    const rim = archAt(r);
    paint(rim, '#432039');
    paint(rim, '#ffcdc4', r * .014);
    cut(rim);
    const shift = r * (.035 + .014 * sin(clock * PI / 2 + variant));
    ctx.translate(shift, .03 * r);
    const enamel = linear(-r, -r, r, r, '#b6fff7', '#56e1d3', '#72f1e3', '#259fa5');
    paint(archAt(.984 * r), '#0a6c78');
    paint(archAt(.96 * r), enamel);
    paint(archAt(.883 * r), '#116174', .012 * r);
    paint(archAt(.870 * r), '#c8ffef', .01 * r);
    paint(archAt(.794 * r), '#073246');
    paint(archAt(.781 * r), linear(-r, 0, r, 0, '#078494', '#073946', '#0a4753'));
    const glass = archAt(.736 * r, r * .027, r * .029);
    paint(glass, '#071f35', .042 * r);
    cut(glass);
    const bottom = round ? r : b, size = max(3.8 * r, (bottom + r) * .88);
    box(-r, -r, 2*r, bottom+r, linear(0,-r,0,bottom,'#0e356e','#50b9ed','#163861'));
    const slip = sun * .26 + .11 * sin(variant * 9 + clock * PI / 6);
    ctx.globalAlpha = .91;
    ctx.drawImage(sky, -size * (.52 + .23 * sin(variant * 4) + slip * .31),
      -r - size * (.108 + .09 * cos(variant)), size, 1.12 * size);
    ctx.globalAlpha = 1;
    box(-r, -r, 2*r, bottom+r, linear(0,-r,0,bottom,'#00103970','#049ed309','#002142c4'));
    const reflection = (variant % 3 - 1) * .54 + slip;
    paint(arch(reflection*r, r*1.55, r*.98, bottom+r), '#e6fcff35');
    paint(arch(reflection*r, r*1.55, r*.86, bottom+r), '#071b563a');
    paint(arch(reflection*r, r*1.55, r*.79, bottom+r), '#62fff023', r*.055);
    const line = bottom * (.61 + .1 * sin(variant) + .24 * slip);
    poly('#0617319a', -r,line+r*.6, r,line-r*.6, r,bottom, -r,bottom);
    poly('#cbfaff59', -r,line+r*.6, r,line-r*.6, r,line-r*.57, -r,line+r*.63);
    poly('#f5ffff2c', r*(-.68+slip),-r,r*(-.25+slip),-r,r*(.23+slip),bottom,r*(.12+slip),bottom);
    if (low) {
      paint(glass, linear(0,-r,0,bottom,'#0c1f4588','#03122bed','#081634ee'));
      for (let j=-2; j<3; j++) {
        const dx = r*(.63*j + slip);
        paint(arch(dx,r*.1,.27*r,bottom),'#65a4ae2e');
      }
    }
    paint(glass, '#05102e47', r*.09);
    paint(glass, '#0212287c', r*.028);
    if (round || variant % 3 === 2) {
      const h = round ? 0 : b*.62;
      for (const [dy, col] of [[.044,'#051e31'], [0,enamel], [-.029,'#d4fffa']]) {
        box(-r,h+dy*r,2*r,r*(dy < 0 ? .012 : .065),col);
      }
      if (round) {
        box(-.038*r,-r,.098*r,2*r,'#054059');
        box(-.038*r,-r,.065*r,2*r,enamel);
        box(-.038*r,-r,.012*r,2*r,'#bdfff7');
      }
    }
    ctx.restore();
    if (!round && variant % 3 === 2) {
      for (const h of [b*.17, b*.49, b*.86]) {
        box(.848*r,h,.046*r,.18*r,'#103441');
        box(.845*r,h,.011*r,.17*r,'#b9f2d3');
        box(.854*r,h+r*.04,.028*r,.011*r,'#569698');
      }
    }
    // Direct sunlight stops at the projection of the outer masonry.
    const shadow = new Path2D();
    shadow.rect(-2*r,-2*r,4*r,bottom+4*r);
    shadow.addPath(archAt(r, r*(.078 + sun*.08), r*(.124+altitude*.09)));
    ctx.fillStyle = '#0a173a80';
    ctx.fill(shadow,'evenodd');
    ctx.restore();
    ctx.restore();
    if (!round) {
      poly('#60132e99', x-r,base,x+r,base,x+r+r*(.14+sun*.1),base+r*(.123+altitude*.056),x-r+r*(.14+sun*.1),base+r*(.123+altitude*.056));
      box(x-r,base-r*.043,2*r,r*.061,'#175263');
      box(x-r,base-r*.052,2*r,r*.025,'#a5efdf');
    }
  }

  function scallops(count, w, bottom) {
    const p = new Path2D();
    p.moveTo(0, bottom);
    for (let i = 0; i < count; i++) p.arc((i + .5)*w, 0, w/2, PI, 2*PI);
    p.lineTo(w*count, bottom);
    p.closePath();
    return p;
  }

  function facade(count, w, height, style, side = false) {
    const width = count*w, shape = scallops(count, w, height);
    const colors = side ? ['#d66367','#ad404f','#85374e'] : ['#ffc1a4','#ff987e','#ff887c'];
    const wall = linear(0, -w/2, width*.72, height, ...colors);
    paint(shape, wall);
    cut(shape);
    for (let i=0; i<count; i++) {
      const x = (i+.5)*w, r = w*.35;
      const inner = linear(x-r, -w/2, x+r, height,
        ...(side ? ['#98324f','#cb595b','#ac364f'] : ['#ff957f','#ffb09a','#f5786b']));
      recess(x,0,w*.39,height+w,w*.053,inner,side);
      if (side) continue;
      if (style === 'tower') {
        windowPane(x, w*.136, w*.25, 0, i, true);
        windowPane(x,w*.94,w*.311,height-w*.48,i);
      }
      if (style === 'gallery' || style === 'lower') {
        windowPane(x, w*.14, w*.329,height-w*.35, i+3,false,style==='lower');
      }
      if (style === 'wing') {
        if (i === 1) windowPane(x,w*.1,w*.296,0,4,true);
        else windowPane(x,w*.31,w*.285,height-w*.25,i+1);
      }
    }
    // The neighbouring wing interrupts the sunlight at the foot of the tower.
    const edge = height - w*((style === 'tower' ? 1.33 : .59) + altitude);
    poly(side ? '#490e3845' : '#53113f60', 0,edge,width,edge+width*(.56+sun*.35),
      width,height,0,height);
    ctx.restore();
  }

  function tower(x,y,slant,lean,span,n,height,style,side=false) {
    ctx.save();
    ctx.transform(1,slant,lean,1,x,y);
    facade(n,span/n,height,style,side);
    ctx.restore();
  }

  let holes;
  function fence() {
    ctx.save();
    ctx.transform(1,.078,0,1,-80,1503+tilt*12);
    const w=112, h=182;
    if (!holes) {
      holes = new Path2D();
      for (let row=-6; row<17; ++row) {
        for (let i=0; i<15; ++i) {
          const x=5+i*7.2+(row%2)*3.6, y=row*7.7;
          if (x<3 || x>w-3) continue;
          const z = y+Math.sqrt(55**2-(x-56)**2);
          if (z<5 || z>130) continue;
          const r=2.16*min(1,(132-z)/38);
          holes.moveTo(x+r,y);
          holes.arc(x,y,r,0,PI*2);
        }
      }
    }
    for (let j=0; j<12; ++j) {
      const p = arch(w/2,0,w/2,h);
      paint(p,linear(0,-56,24,h,'#84ede0','#34b9bc','#1397aa'));
      paint(p,'#0e617a',1.5);
      paint(arch(w/2,1,w/2-1,h-2),'#adfff7',1);
      ctx.save();
      ctx.translate(0,1.1);
      paint(holes,'#b0ffff');
      ctx.restore();
      paint(holes,'#053455');
      ctx.translate(w,0);
    }
    ctx.restore();
  }

  function exterior() {
    ctx.drawImage(sky,-105+48*sun,-15,1320,1340);
    ctx.save();
    ctx.translate(16*pan,tilt*13);
    tower(635,328,.57,.022,315,3,1500,'tower',true);
    tower(95,500,-172/540,.022,540,2,668,'tower');
    tower(650,990,.31,.034,305,3,820,'gallery',true);
    tower(-152,1138,-148/802,.034,802,5,402,'gallery');
    tower(-165,1482,-.088,.034,856,5,407,'lower');
    // Return walls continue the cornice around the corner into cool shade.
    tower(-24,897,.45,-.036,174,2,935,'wing',true);
    tower(746,730,-.24,.041,545,2,577,'wing');
    tower(765,1224,-.14,.041,501,3,560,'gallery');
    ctx.restore();
    poly('#fac29f',-100,1632,1200,1740,1200,2000,-100,2000);
    for(let i=-6;i<=6;i++) {
      const x = 520+i*180;
      poly('#ae625d',x,1660,x+1,1660,x+i*77+2,1960,x+i*77,1960);
    }
    ctx.save();
    ctx.transform(1,.078,.51+sun,.42,0,1682+tilt*12);
    ctx.translate(-360,185);
    const shadow = new Path2D();
    for(let i=0;i<17;i++) shadow.arc(i*112,0,56,PI,0,true);
    shadow.lineTo(1900,-225);
    shadow.lineTo(-56,-225);
    shadow.closePath();
    paint(shadow,'#505079');
    box(-50,-200,1990,60,'#292c54');
    ctx.restore();
    fence();
  }

  function detail() {
    box(0,0,W,H,'#a03552');
    ctx.save();
    ctx.translate(32*pan,23*tilt);
    ctx.transform(1,-.435,-.102,1,-64,637);
    box(-500,-1400,1570,3400,linear(65,-680,710,1800,'#ffcfb3','#ffab92','#ff7a70'));
    const bay = 535;
    for (let i=0; i<2; i++) {
      const x = (i+.5)*bay;
      for (let step=0;step<3;step++) {
        const r = 251-step*34;
        recess(x,2*step,r,1247,15-step*1.25,
          linear(x-r,0,x+r,1247,'#ffb598','#ff9985','#f37a70'));
      }
      windowPane(x+5,34,155,1215,i+1);
    }
    ctx.save();
    ctx.translate(-268,1438);
    facade(3,bay,1140,'gallery');
    ctx.restore();
    ctx.restore();

    ctx.save();
    ctx.transform(1,.48,-.102,1,1006+32*pan,171.55+23*tilt);
    box(-1,-1100,900,3400,linear(0,0,365,0,'#b3465a','#8d2c4d','#6c233e'));
    for(let i=0;i<2;i++) recess(151,0,120-i*30,2500,24,'#ac4156',true);
    ctx.restore();
  }

  function mirror(x,y,r,dir) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(.94,1);
    const hole = disc(0,0,r);
    paint(hole,linear(-r,-r,r,r,'#481333','#8c3343','#ff9974','#ffd3a6'));
    paint(hole,'#ffe0c9aa',2);
    cut(hole);
    ctx.translate(-dir*r*.14, r*.065);
    const rim = disc(0,0,r*.92);
    paint(rim,linear(-r,-r,r,r,'#0e2137','#226674','#65e4d8','#c6fff0'));
    paint(rim,'#582432',3);
    paint(disc(0,0,r*.854),'#0d505e',1.6);
    paint(disc(0,0,r*.776),'#044453',r*.053);
    cut(disc(0,0,r*.763));
    ctx.drawImage(sky,-r+sun*r*.23,-r,2*r,2*r);
    paint(disc(0,0,r),linear(-r,-r,r,r,'#152260aa','#a4f8ff66','#ffffffed'));
    paint(arch(r*(.67*dir+sun*.18),r*.19,r*.75,r),'#ffcfafcb');
    paint(arch(r*(.67*dir+sun*.18),r*.19,r*.65,r),'#295d73ba');
    paint(arch(r*(.67*dir+sun*.18),r*.19,r*.58,r),'#061d36d4');
    poly('#fff9dc86',-r,r*.53,r,-r*.54,r,-r*.38,-r,r*.69);
    ctx.restore();
    ctx.restore();
    ctx.restore();
  }

  function rug() {
    box(-1200,0,2400,1500,linear(0,50,0,1020,'#442038','#327586','#74d7c9'));
    const colors=['#631439','#fff1be','#c41e24','#fc9073','#ad1328','#f6d0a0','#0b606b',
      '#63dfcf','#ffe3b5','#8c142c','#df3b21','#f3a876','#49112c','#f6d3a2'];
    const lengths=[7,6,12,5,8,13,7,16,7,9,10,5,6,9];
    ctx.save();
    ctx.scale(.83,1);
    const boundary = (x,w,color) => poly(color,x*.1,120,(x+w)*.1,120,x+w,1200,x,1200);
    boundary(-614,1228,'#66172c');
    boundary(-607,1214,'#ffdfa8');
    let x=-600;
    for(let i=0;i<140;i++) {
      const w=lengths[i%14];
      boundary(x,w+.7,colors[i%14]);
      x+=w;
    }
    for(let y=140;y<1200;y+=max(1.2,y*.003)) {
      box(-y*.51,y,y*1.02,y*.00085,'#240d324a');
      box(-y*.51,y+.9,y*1.02,y*.00055,'#ffe1bd66');
    }
    ctx.restore();
    box(-1200,0,2400,1200,linear(0,95,0,720,'#3e0c2ce8','#6c113654','#ff422400'));
    for (let k of [240,425,760]) {
      const s=k*(.47+sun*.32);
      poly('#46082982',-k,k*.79,k,k-s,k,k*1.12-s,-k,k*1.19);
    }
  }

  // Every pier and the carpet share the same vanishing point at the local origin.
  function hall() {
    const vx = W/2 + 32*pan, vy = 932 + 22*tilt;
    ctx.save();
    ctx.translate(vx,vy);
    const zoom = .89 + .044*(clock-8);
    ctx.scale(zoom,zoom);
    box(-1500,-1500,3000,3000,'#54112b');
    rug();
    box(-180,-380,360,508,glow(0,0,255,'#ff7036','#a41422','#500724'));
    paint(arch(0,-48,74,128),'#52051c');
    paint(arch(0,-40,67,128),glow(0,-17,161,'#ffbd59','#ff4210','#850620'));
    paint(disc(0,-35,31),'#fff6c5');
    for (let i=3; i>=0; i--) {
      ctx.save();
      const scale = [1,.64,.411,.266][i];
      ctx.scale(scale,scale);
      const r = 260, spring = -343, foot = 590;
      const portal = arch(0,spring,r,foot);
      const wall = new Path2D();
      wall.rect(-1100,-1450,2200,1450+foot);
      wall.addPath(portal);
      ctx.save();
      ctx.clip(wall,'evenodd');
      box(-1100,-1450,2200,2360,linear(-610,-490,440,480,
        '#d35756','#ff9073','#ffb393','#ed665a','#c23942'));
      const level = -760 + sun*270 - i*54;
      poly('#8b173a80',-1100,-1450,1100,-1450,1100,level+950,-1100,level-950);
      poly('#9920376e',-1100,140+altitude*220,1100,1360,1100,1600,-1100,1600);
      if (i>0) box(-1100,-1450,2200,2360,'rgba(114,0,21,'+i*.157+')');
      paint(portal,'#92202d1c',23);
      paint(portal,'#ffdfbeba',3);
      box(-1100,foot-62,2200,62,linear(0,foot-62,0,foot,'#5c0c2100','#43091a49'));
      ctx.restore();
      // Barrel soffit and jambs fall away to the next bay.
      cut(portal);
      const behind = arch(0,spring*.84,r*.84,foot+1);
      const soffit = new Path2D(portal);
      soffit.addPath(behind);
      ctx.fillStyle = linear(-r,0,r,0,'#9b2939','#5b0d27','#8c2130','#ff805d');
      ctx.beginPath();
      ctx.rect(-r,-1000,2*r,1000+spring*.84);
      ctx.clip();
      ctx.fill(soffit,'evenodd');
      paint(behind,'#75223974',2);
      ctx.restore();
      for(const dir of [-1,1]) {
        const a=dir*r, b=dir*r*.84;
        poly(linear(a,0,b,0,...(dir<0?['#9b2939','#731124']:['#ff805d','#c44841'])),
          a,spring,b,spring*.84,b,foot*.84,a,foot);
      }
      if (!i) {
        mirror(-406,-178,117,-1);
        mirror(406,28,117,1);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  const scenes = [exterior,detail,hall];
  let px = 0, py = 0, origin = null, ready = false, running = false;
  function render(t) {
    clock = t % 12;
    sun = .31*sin(t*PI/6) + pan*.44;
    altitude = .28*cos(t*PI/6) + tilt*.42;
    const scene = floor(clock/4);
    const fade = ease((clock%4 - 3.36)/.64);
    ctx = screen;
    scenes[scene]();
    if (fade > 0) {
      ctx = buffer;
      scenes[(scene + 1)%3]();
      screen.globalAlpha = fade;
      screen.drawImage(buffer.canvas,0,0,W,H);
      screen.globalAlpha = 1;
    }
    screen.fillStyle = grain;
    screen.fillRect(0,0,W,H);
  }

  function animate(now) {
    if (ready) {
      pan += (px-pan)*.094;
      tilt += (py-tilt)*.094;
      render(max(0,now-origin)/1000);
    }
    requestAnimationFrame(animate);
  }
  function resize() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      ready = false;
      return;
    }
    const scale = min(1, width * devicePixelRatio / W, height * devicePixelRatio / H);
    const w = Math.ceil(W*scale), h = Math.ceil(H*scale);
    if (ready && canvas.width === w && canvas.height === h) return;
    ready = true;
    canvas.width = w;
    canvas.height = h;
    buffer = sheet(w,h).getContext('2d');
    for (const c of [screen,buffer]) c.setTransform(w/W,0,0,h/H,0,0);
    if (!sky) materials();
    const now = performance.now();
    if (origin === null) origin = now;
    render(still ?? (now-origin)/1000);
    if (still === null && !running) {
      running = true;
      requestAnimationFrame(animate);
    }
  }
  canvas.addEventListener('pointermove', e => {
    if (!ready || still !== null) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      px = 2*clamp((e.clientX-rect.left)/rect.width)-1;
      py = 2*clamp((e.clientY-rect.top)/rect.height)-1;
    }
  });
  canvas.addEventListener('pointerleave', () => { px = py = 0; });
  canvas.addEventListener('click', () => {
    if (ready && still === null) origin -= 4000;
  });
  window.addEventListener('resize',resize);
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(document.documentElement);
  }
  resize();
})();
