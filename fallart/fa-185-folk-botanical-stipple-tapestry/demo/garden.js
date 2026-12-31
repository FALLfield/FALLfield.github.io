(() => {
'use strict';
const canvas = document.querySelector('canvas');
const screen = canvas.getContext('2d', {alpha:false});
const seek = parseFloat(new URLSearchParams(location.search).get('t'));
const still = seek >= 0 && Number.isFinite(seek) ? seek :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
const rad = Math.PI / 180;
const {sin, cos, PI} = Math;
const ink = '#0b0c0d', navy = '#101f32', gilt = '#f3c36a';
let c = screen, now = 0, impulse = -10, breeze = 0, light = 0;
let targetX = 0, targetY = 0, cursorX = 0, cursorY = 0;
function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function sheet(w,h) {
  const a = document.createElement('canvas');
  a.width = w; a.height = h;
  return a;
}
function at(x,y,angle,sx,sy,fn) {
  c.save();
  c.translate(x,y); c.rotate(angle * rad); c.scale(sx,sy);
  fn();
  c.restore();
}
function mirror(fn) {
  for (const side of [-1,1]) at(0,0,0,side,1,fn);
}
function path(shape,fill,edge,width=1) {
  const p = typeof shape === 'string' ? new Path2D(shape) : shape;
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
  return p;
}
function dot(x,y,r,color) {
  c.fillStyle = color;
  c.beginPath(); c.arc(x,y,r,0,PI*2); c.fill();
}
function ramp(y,h,colors) {
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
  return g;
}
// Keep the engraved plates separate from the paper so their fibres stay put.
const plates = new Map();
function stamp(name,x,y,w,h,paint) {
  if (!plates.has(name)) {
    const a = sheet(w*3,h*3), previous = c;
    c = a.getContext('2d');
    c.scale(3,3); c.translate(-x,-y);
    paint();
    c = previous;
    plates.set(name,a);
  }
  c.drawImage(plates.get(name),x,y,w,h);
}
function grain() {
  const w = 1080, h = 1920, rnd = randomStream(81371);
  const a = sheet(w,h), ctx = a.getContext('2d');
  const image = ctx.createImageData(w,h), pixels = image.data;
  const values = new Float32Array(w*h);
  for (const [dx,dy,power] of [[83,72,7],[21,16,9],[7,5,14],[3,2,23],[1,1,41]]) {
    const cols = Math.ceil(w/dx)+1, rows = Math.ceil(h/dy)+1;
    const grid = Float32Array.from({length:cols*rows},()=> (rnd()-.5)*power);
    for (let y=0; y<h; y++) {
      const row = Math.floor(y/dy)*cols, v = y%dy/dy;
      for (let x=0; x<w; x++) {
        const k = row+Math.floor(x/dx), u = x%dx/dx;
        values[y*w+x] += (grid[k]*(1-u)+grid[k+1]*u)*(1-v)
          +(grid[k+cols]*(1-u)+grid[k+cols+1]*u)*v;
      }
    }
  }
  for (let i=0;i<values.length;i++) {
    const n = values[i] + (rnd()<.02 ? (rnd()-.5)*115 : 0);
    pixels[4*i] = n>0 ? 255 : 27;
    pixels[4*i+1] = n>0 ? 243 : 11;
    pixels[4*i+2] = n>0 ? 212 : 4;
    pixels[4*i+3] = Math.abs(n)*(n>0 ? 1.02 : 1.73);
  }
  ctx.putImageData(image,0,0);
  for(let i=0;i<27000;i++) {
    const x=rnd()*w, y=rnd()*h, angle=rnd()*PI, len=2+12*rnd()**3;
    ctx.strokeStyle = i%2 ? '#ffeec329' : '#270c012b';
    ctx.lineWidth = .3+rnd()*.9;
    ctx.beginPath(); ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+len*cos(angle+.2)*.6,y+len*sin(angle+.2)*.6,
                         x+len*cos(angle),y+len*sin(angle));
    ctx.stroke();
  }
  return a;
}
function wave(distance) {
  const u = (now-impulse-distance*.00155)/.83;
  return u>0 && u<1 ? sin(PI*u)*(.66+sin(3*PI*u+.4)*.65) : 0;
}

// The two sides of a petal share a cubic spine. Each cut follows one
// interpolated streamline, then runs into a pointed or scalloped lip.
function petal(length,width,bend,colors,lip=.2,count=18,edge='#30190988') {
  const h=length, w=width, b=bend, y=h*(1-lip);
  const p = new Path2D();
  p.moveTo(0,0);
  p.bezierCurveTo(-w*.52,h*.16,b*.45-w*.64,h*.63,b-w*.39,y);
  if(lip>=.34) {
    p.bezierCurveTo(b-w*.28,h*.82,b-w*.10,h*.85,b,h);
      p.bezierCurveTo(b+w*.10,h*.85,b+w*.28,h*.82,b+w*.39,y);
  } else {
    p.bezierCurveTo(b-w*.3,h*(1+lip*.14),b-w*.1,h*(1-lip*.24),b,h);
    p.bezierCurveTo(b+w*.1,h*(1-lip*.24),b+w*.3,h*(1+lip*.14),b+w*.39,y);
  }
  p.bezierCurveTo(b*.45+w*.64,h*.63,w*.52,h*.16,0,0);
  path(p,ramp(0,h,colors),edge,.7);
  c.save(); c.clip(p);
  for (let i=1;i<count;i++) {
    const f=2*i/count-1, jitter=sin(i*27.42);
    const q = new Path2D();
    q.moveTo(f*2,0);
    q.bezierCurveTo(f*w*.54,h*.24,b*.61+f*w*.64,h*.73,b*1.1+w*f*.32,h*1.035);
    c.setLineDash([h*(.48+.11*jitter),.5+(1+jitter)*3]);
    path(q,null,i%3===0?'#fff3b866':i%3===1?'#210e225e':'#ffe9bc36',.44+.18*jitter);
  }
  c.restore();
}
function fern(x,y,angle,size,type=0) {
  const pal=type ? ['#263c32','#64734a','#b7ab75'] : ['#183834','#547064','#acc0a2'];
  at(x,y,angle,size,size,()=>{
    stamp('fern'+type,-27,-108,54,113,()=>{
      const p = new Path2D();
      p.moveTo(0,0);
      for (let j=0;j<5;j++) {
        const y=-j*16, w=[16,22,24,21,15][j];
        p.bezierCurveTo(w*.38,y-11,w*1.04,y-8,w,y-27);
        p.bezierCurveTo(w*.73,y-28,8,y-19,5,y-16);
      }
      p.bezierCurveTo(5,-87,5,-94,0,-105);
      p.bezierCurveTo(-5,-94,-5,-87,-5,-80);
      for (let j=4;j>=0;j--) {
        const y=-j*16,w=[16,22,24,21,15][j];
        p.bezierCurveTo(-8,y-19,-w*.73,y-28,-w,y-27);
        p.bezierCurveTo(-w*1.04,y-8,-w*.38,y-11,j?-5:0,y);
      }
      path(p,ramp(0,-116,pal),'#121813',.85);
      c.save(); c.clip(p);
      c.fillStyle='#10261957'; c.fillRect(-26,-106,26,110);
      for(let s of [-1,1]) for(let i=0;i<5;i++) for(let k=-4;k<=4;k++) {
        const y=-i*16, w=[16,22,24,21,15][i]*s;
        path(`M0 ${y-4+k*2} Q${w*.7} ${y-11+k*1.4} ${w} ${y-27+k*1.4}`,null,
          k%2?'#e6e1a94f':'#0e251f68',.5);
      }
      c.restore();
    });
    path('M0 1 L0 -102',null,`rgba(243,231,171,${.43+light*.28})`,1.05);
  });
}
function marigold(x,y,angle,size,index,fixed=false) {
  const bloom = wave(Math.hypot(x,480-y));
  at(x,y,angle+(fixed?0:breeze*4),size*(1+.085*bloom),size,()=>{
    stamp('marigold'+index,-58,-92,116,106,()=>{
      const gold=['#86271a','#dd731c','#f7ae31','#ffe3a0'];
      const rust=['#78221c','#be3b17','#ed7432','#ffca76'];
      for(let i of [-2,2,-1,1,0]) {
        at(0,0,180+i*21,1,1,()=>{
          petal(82-i*i*3.7,38,i*1.2,(index+i)%2?rust:gold,index?.36:.2,19);
        });
      }
      for(let i of [-1,1,0]) at(0,2,180+i*29,1,1,()=>{
        petal(i?53:64,31,0,i?gold:['#aa3219','#ed851e','#ffe4a5'],.25,14);
      });
      mirror(()=>{
        at(0,3,122,1,1,()=>petal(33,15,-4,['#183e36','#869263'],.42,8));
      });
      at(0,7,180,1,1,()=>petal(29,17,0,['#203a33','#728966'],.45,9));
    });
  });
}
function bouquet(lower) {
  mirror(()=>{
    const sway = breeze*2;
    const stems = [
      'M232 444 Q157 408 175 349 C182 318 240 210 175 116',
      'M182 303 Q146 220 92 191 Q58 171 69 81',
      'M189 251 Q211 218 220 214',
      'M176 144 Q119 136 110 76',
      'M179 323 Q180 286 134 257',
      'M183 331 Q205 292 218 301',
      'M82 185 Q52 156 26 168',
      'M232 444 Q241 416 226 377',
    ];
    for(const s of stems) path(s,null,'#556342',4.8);
    for(const args of [
      [180,132,-32,.98,1],[186,169,41,.79],[185,202,-46,.89],
      [137,221,-8,.7,1],[121,204,-70,.86],[88,182,-24,.74],
      [71,118,20,.94,1],[67,113,-40,.79],[176,309,-52,.88],
      [184,337,36,1.05,1],[197,267,64,.62],[206,403,27,.84],
      [124,151,-53,.57],[160,267,4,.67,1],[220,368,9,.66],
      [178,326,-66,.63,1],[178,388,-50,.69],[182,390,25,.61,1],[114,218,-63,.71,1],[212,321,21,.73],[226,444,24,.62,1],[34,170,-9,.64,1]
    ]) fern(args[0],args[1],args[2]+sway,...args.slice(3));
    marigold(175,120,40,1.14,lower);
    marigold(110,87,-16,.65,1-lower);
    marigold(73,159,48,.74,lower);
    marigold(199,219,68,.68,1);
    marigold(129,241,-52,.82,1-lower);
    marigold(197,315,48,.71,lower);
    marigold(224,391,-9,.56,1);
    marigold(32,186,-13,.49,1);
    marigold(233,446,12,.34,0);
  });
  path('M0 101 Q0 145 0 151',null,'#586546',4);
  mirror(()=>{
    path('M0 148 Q23 154 62 138',null,'#586546',3.5);
    fern(0,150,58,.68);
    fern(11,168,7,.56,1);
  });
  marigold(0,106,0,.96,0,true);
}
function quill() {
  stamp('quill',-43,-251,86,255,()=>{
    const outline='M0 0 C-4 -92 -37 -139 -38 -195 Q-40 -222 0 -246 Q40 -222 38 -195 C37 -139 4 -92 0 0Z';
    path(outline,navy,ink,4);
    path(outline,null,'#dbab67',1.7);
    mirror(()=>{
      path('M0 -36 C-4 -107 -36 -151 -34 -201 Q-33 -220 0 -240 L0 -221 C-55 -199 -1 -137 0 -36',
        '#d46a3b');
      path('M0 -33 C-5 -91 -32 -159 -32 -191 Q-23 -170 0 -166Z',
        ramp(-40,-140,['#21334b','#487277','#c6c6a0','#fff1ca']));
      for(let j=0;j<15;j++) {
        const u=j/15;
        path(`M0 -43 C${-6*u} -104 ${-29*u} -143 ${-31*u} ${-163-21*u}`,
          null,j%2?'#15263ecd':'#ffe5a193',.82);
      }
      for(let j=0;j<7;j++)
        path(`M0 ${-223-j*2.5} Q${-31-j*2} -214 ${-26-j} -191`,null,'#ffdd987a',.62);
    });
    path('M0 -151 Q-58 -192 0 -228 Q58 -192 0 -151Z','#15394a',gilt,1.6);
    path('M0 -158 Q-43 -190 0 -220 Q43 -190 0 -158Z','#578681','#e4deab',1);
    path('M0 -165 Q-34 -193 0 -210 Q34 -193 0 -165Z','#e7bd73');
    dot(0,-190,12,navy); dot(0,-192,6,'#c94829'); dot(0,-194,2.7,'#ffda70');
    path('M0 -9 L-1.3 -156 L0 -173 L1.3 -156Z',gilt);
    for(let j=0;j<5;j++) dot(0,-133-j*5,1.5,'#fff2cc');
  });
}
function pendant() {
  stamp('drop',-16,-2,32,76,()=>{
    path('M0 0V32',null,gilt,1.7);
    dot(0,11,4,'#e69641'); dot(0,20,2.6,'#eddb9c');
    path('M0 25 Q25 57 0 71 Q-25 57 0 25Z','#c84924','#f4bb66',1.6);
    path('M0 32 Q12 56 0 65 Q-12 56 0 32Z','#f3a837');
    path('M0 38 V64',null,navy,1.4);
  });
}
function crown() {
  bouquet(0);
  at(0,960,0,1,-1,()=>bouquet(1));
  mirror(()=>{
    path('M178 627 Q148 660 89 677 Q43 694 32 779',null,'#636c45',4);
    fern(119,668,-20,.68,1);
    fern(86,679,-31,.66);
    fern(46,704,68,.86,1);
    marigold(119,668,-28,.62,1);
    marigold(51,702,-35,.47,0);
  });
  at(0,462,0,1,1,()=>{
    mirror(()=>{
      for(let i=0;i<3;i++) {
        const x=183-40*i,y=26+51*i;
        path(`M${x} -41V${y+2}`,null,gilt,1.6);
        at(x,y,breeze*3,.87,.87,pendant);
      }
    });
    for(let j of [-5,5,-4,4,-3,3,-2,2,-1,1,0]) {
      const scale=1-.0031*j*j + .042*wave(126+Math.abs(j)*26);
      at(0,0,j*(15.65+.2*breeze+.45*wave(110)),scale,scale,quill);
    }
    path('M0 170V187',null,gilt,1.7);
    at(0,185,0,1,1,pendant);
    for(let i of [-3,3,-2,2,-1,1,0]) {
      const h=196-i*i*5.6;
      at(0,-13,i*(19.4+.52*breeze+1.1*wave(h)),1+.04*wave(h),1,()=>{
        stamp('lobe'+Math.abs(i),-41,-4,82,211,()=>{
          petal(h,78,0,['#131b2c','#142741','#203e52','#c5804b'],.35,30,ink);
          petal(h-8,69,0,['#131d30','#50616a','#f6e5bd','#f4bc68'],.38,27,navy);
          petal(h-39,53,0,['#130f23','#19384d','#d3512e','#fb9940'],.35,18,navy);
          petal(h-60,34,0,['#142e42','#264159','#17354b'],.45,14);
          dot(0,h-84,5,gilt);
          dot(0,h-83,2.4,'#922819');
        });
      });
    }
    for(let k=0;k<2;k++) {
      at(0,0,0,1+wave(90-25*k)*.09,1+wave(90-25*k)*.09,()=>{
        stamp('disc'+k,-120,-120,240,240,()=>{
          for(let j=0;j<18;j++) at(0,0,20*j+10*k,1,1,()=>{
            petal(k?83:112,k?25:32,0,k?['#7f1b19','#da4420','#ffc455']:['#182333','#267074','#ffda8a'],.42,12,navy);
          });
        });
      });
    }
    dot(0,0,54,navy); dot(0,0,50,gilt); dot(0,0,47,'#9d2d1c');
    for(let j=0;j<36;j++) at(0,0,j*10,1,1,()=>{
      path('M0 16L-2 38L2 38Z','#ffb52c');
      dot(0,42,1.6,'#ffdf91');
    });
    dot(0,0,24,navy); dot(0,0,20,'#f08129'); dot(0,0,16,'#ffca4b');
    for(let j=0;j<19;j++) dot(Math.sqrt(j)*3*cos(2.4*j),Math.sqrt(j)*3*sin(2.4*j),1.45,'#9d3617');
  });
}
// Fold each blade along the same cubic used for its pale veins.
function sword(x,y,dx,h,w,lean) {
  at(x,y,0,1,1,()=>{
    const rib = f => `M0 0 C${dx*.88+lean+w*f} ${-.22*h} ${dx*.65+lean+w*f} ${-.74*h} ${dx} ${-h}`;
    for(const side of [-1,1]) {
      const shape=rib(side)+`C${dx*.65+lean} ${-.74*h} ${dx*.88+lean} ${-.22*h} 0 0`;
      path(shape,side===1?ramp(0,-h,['#1b302c','#28473e','#3f6053']):ramp(0,-h,['#415c46','#799268','#9eb68b','#c0cd95']));
      for(let j=1;j<10;j++) path(rib(side*j/10),null,
        side===1?'#94b48431':j%2?'#ffffc766':'#334c3c59',.73);
    }
    path(rib(0),null,`rgba(237,228,155,${.42+.3*light})`,1.25);
  });
}
function arch(shape,color,w) {
  path(shape,null,'#182116',w+1.7);
  path(shape,null,color,w);
  path(shape,null,'#efbb5561',w*.48);
  path(shape,null,'#3f280e54',.8);
}
function leaves() {
  mirror(()=>{
    sword(65,897,153,841,65,14);
    sword(7,900,82,856,57,-30);
    sword(99,906,134,566,46,23);
    sword(29,898,77,525,50,-10);
    sword(15,913,217,279,46,48);
    sword(6,504,23,455,27,-20);
    sword(16,901,14,339,30,-15);
  });
}
function bell(x,y,s,tilt) {
  const dist=Math.hypot(x,480-y);
  const swell=wave(dist), swing=tilt*(1+breeze*.62)+3*breeze;
  at(x,y,0,s,s,()=>{
    stamp('bud',-22,-74,44,87,()=>{
      path('M0 -48 C-6 -47 -20 -37 -18 -13 Q-18 4 0 9 Q18 4 18 -13 C20 -37 6 -47 0 -48',
        ramp(-72,81,['#ac7a2b','#d6a93f','#936122','#513914']));
      for(let i=-5;i<=5;i++) path(`M${i*.5} -42 C${i} -38 ${6*i} -18 0 5`,null,'#edd07761',.7);
    });
  });
  at(x,y,swing,s*(1+.07*swell),s,()=>{
    for(let i=-1;i<=1;i++){
      const y=i?123:131;
      path(`M0 83 L${i*17} ${y}`,null,gilt,1.4);
      dot(i*17,y,3.45,'#eca32e');
    }
    for(let j of [-2,2,-1,1,0]){
      const k=Math.abs(j), h=[120,111,96][k];
      at(0,0,-j*(10+2.7*wave(dist+24*k)),Math.sign(j)||1,1,()=>{
        stamp('azure'+k,-34,-3,89,130,()=>{
          const blues=[
            ['#060f32','#0d3080','#104eae','#287acd','#76bcd8'],
            ['#050e26','#071f5a','#0c378c','#1554a7','#4c8dc6'],
            ['#081430','#0b3588','#1358bb','#367cca','#87c8df']
          ];
          petal(h,[53,57,49][k],k*12,blues[k],.38,24,'#07132feb');
          path(`M0 6 Q${k*2+7} ${h*.62} ${k*12} ${h-3}`,null,'#74bbfe75',.95);
        });
      });
    }
    stamp('sepals',-51,-18,102,55,()=>{
      for(let j of [-2,2,-1,1,0]) at(0,-10,j*31,1,1,()=>{
        petal(42+Math.abs(j)*3,20,0,['#493017','#a66d18','#fed567'],.44,9,'#453117');
      });
      dot(0,-6,6,'#f4c15d');
    });
  });
}
function bluebells() {
  const sway=4*breeze;
  c.lineCap='round';
  leaves();
  mirror(()=>{
    const outer=151+sway;
    arch(`M0 900 C172 949 215 819 210 662 L210 184 C209 32 65 22 49 160
      C35 300 70 382 71 432 L71 476`,'#8c6b2b',11);
    arch('M0 210 C0 151 79 116 107 196 Q120 238 116 410','#b3832e',9);
    arch(`M0 908 C136 923 118 732 117 616 L116 410
      C116 295 195 312 ${193+sway} 454`,'#bd8633',12);
    arch(`M0 890 C-7 758 33 465 4 314 C-58 -4 ${outer} -8 ${outer} 154`,'#cca34d',13);
    arch(`M0 897 C157 944 233 689 173 638 Q${145+sway} 614 ${145+sway} 694`,'#d09d3c',12);
    arch('M0 899 C98 858 106 633 26 630 Q0 631 0 706 L0 744','#9f7931',12);
  });
  for (const [x,y,s,tilt] of [[151+sway,154,1.09,4],[193+sway,454,.88,-4],[71,492,.85,3],[145+sway,713,1.12,-4]]) {
    mirror(()=>bell(x,y,s,tilt));
  }
  bell(0,224,1.2,0);
  bell(0,759,.89,0);
  mirror(()=>{
    at(0,896,-72,1,1,()=>petal(56,20,4,['#502f10','#c48421','#ffe6a3'],.39,10));
    at(0,896,-112,1,1,()=>petal(39,17,-4,['#633a12','#d9a441','#ffe6a3'],.39,8));
  });
  dot(0,896,8,'#502f10'); dot(0,896,5,gilt);
  c.lineCap='butt';
}
// Wide contour cuts follow the lobes, including the concave notches.
function acanthus(shape,scale=1) {
  const p = new Path2D(shape);
  c.save(); c.clip(p);
  path(p,'#191d0c');
  for(let j=13;j>=1;j--) {
    const u=(14-j)/13;
    const pigment = `rgb(${24+64*u},${30+53*u},${10+6*u})`;
    path(p,null,pigment,j*7*scale);
    path(p,null,j%2?'#fdbf433c':'#11140870',(j*7-.99)*scale);
    path(p,null,pigment,(j*7-2.3)*scale);
  }
  c.restore();
  path(p,null,'#30320f',1.6);
}
function vine(shape,w) {
  for(let i=w;i>0;i-=2)
    path(shape,null,i===w?'#191f0d':i%4===0?'#646020':'#414215',i);
}
function frame() {
  mirror(()=>{
    acanthus(`M-1 34 C52 36 78 29 132 35 C183 40 215 26 231 36
      C252 45 235 112 242 166 C248 212 232 248 242 309
      Q249 350 235 399 C224 389 234 327 213 316
      C196 306 200 347 188 331 C164 303 211 243 189 224
      C170 207 181 274 159 255 C136 236 181 165 155 156
      C139 151 145 204 123 194 C99 183 138 123 117 118
      C99 113 104 161 83 146 C61 131 96 97 60 82
      Q19 68 -1 59Z`);
  });
  vine('M0 144 C1 75 -103 47 -155 94 C-233 165 -191 313 -139 365 Q-111 384 -111 438',20);
  vine('M0 144 C-5 65 125 43 169 116 C217 193 130 310 166 370 Q190 412 137 457 Q113 476 116 537',20);
  acanthus(`M-141 344 Q-159 335 -155 299 C-149 261 -191 235 -170 204
    C-152 184 -151 235 -135 225 Q-123 215 -141 181
    C-157 146 -128 140 -130 161 Q-128 186 -115 176
    C-96 152 -139 124 -110 106 Q-96 100 -89 116
    C-84 153 -51 140 -67 193 C-76 220 -86 184 -93 204
    C-102 219 -60 219 -83 263 C-98 285 -99 237 -111 254
    C-121 268 -100 299 -141 344Z`,.68);
  acanthus(`M143 394 C109 358 130 287 115 296 Q106 301 103 322
    C78 318 88 268 105 243 C122 216 103 206 93 233
    Q83 253 77 238 C62 205 94 159 123 135 C150 168 127 214 137 220
    C150 224 145 173 162 194 C176 216 137 256 151 278
    C167 286 166 243 177 260 C190 288 151 319 159 358 Q156 382 143 394Z`,.72);
  acanthus(`M-241 385 C-216 384 -227 447 -212 449 C-196 445 -214 406 -191 399
    C-169 406 -190 467 -174 472 Q-161 477 -159 444
    C-143 435 -138 464 -147 487 C-161 516 -196 533 -197 577
    Q-220 606 -231 678 C-254 653 -234 612 -241 567
    Q-249 502 -241 385Z`,.8);
  acanthus(`M239 362 C251 451 232 489 241 554 Q249 626 235 672
    Q225 655 221 612 C218 563 166 556 186 505 Q198 485 201 514
    Q211 537 212 505 C209 473 194 444 207 425 Q220 413 219 448
    C237 473 217 391 239 362Z`,.7);
  acanthus(`M-235 680 C-205 737 -225 788 -203 781 C-178 773 -210 716 -187 689
    C-154 702 -168 793 -144 780 C-129 772 -151 704 -120 700
    C-98 733 -110 782 -91 786 C-69 787 -91 711 -65 702
    C-46 734 -58 787 -36 792 Q-17 795 -21 754
    C10 759 -22 825 63 848 C133 869 195 841 216 813
    C225 846 161 885 82 885 C-34 883 -98 836 -140 865
    C-141 881 -51 862 -8 901 C-67 928 -114 901 -167 917
    Q-250 934 -241 877 C-232 796 -250 754 -235 704Z`);
  acanthus(`M239 709 C251 755 232 815 244 870 Q254 932 205 923
    C145 912 120 932 38 918 Q-4 910 -6 893
    C127 888 199 913 226 811 Q228 738 239 709Z`,.64);
  acanthus(`M211 824 C143 851 92 848 55 819 Q34 808 39 769
    C70 774 67 798 84 792 C94 788 77 770 91 759
    C114 760 105 799 123 801 C144 802 130 778 154 777
    C167 779 148 816 211 824Z`,.63);
  vine('M134 459 C83 487 34 440 4 491 C-45 578 43 729 -62 814 Q-134 859 -211 822',16);
}
function scalePetal(j) {
  const n=Math.abs(j), b=n*12, h=86-n*5, w=43+n;
  stamp('flame'+n,-31,-6,112,100,()=>{
    const p = new Path2D();
    p.moveTo(-w*.42,-4);
    p.bezierCurveTo(-w*.57,32,b-w*.94,h-26,b-w*.49,h-9);
    p.bezierCurveTo(b-w*.24,h+3,b+w*.42,h+5,b+w*.62,h-13);
    p.bezierCurveTo(b+w*.21,h-21,w*.46,30,-w*.02,-4);
    p.closePath();
    path(p,ramp(0,h,['#510b0b','#7c0b09','#b01104','#e23608','#ff8004','#ffcf18']), '#69100a',1.3);
    c.save(); c.clip(p);
    for(let i=-13;i<=13;i++) {
      const f=i/26, x=w*f;
      const cut = new Path2D();
      cut.moveTo(x,0);
      cut.bezierCurveTo(x,43,b*.48+x*1.1,h-12,b+1.62*x,h+6);
      c.setLineDash([27+9*sin(i*13),.8+cos(i*8)*.62]);
      path(cut,null,i%2?'#70100588':'#ffe55468',.38+(1+sin(i*11))*.26);
    }
    c.restore();
  });
}
function lantern(x,y,s,tilt) {
  const dist=Math.hypot(x,480-y);
  at(x,y,tilt+1.5*breeze,s,s,()=>{
    path('M-51 43 Q-84 123 -109 205 Q0 278 109 205 Q84 123 51 43Z','#790c08');
    for(let k=3;k>=0;k--) {
      const n=2+k%2;
      const open=wave(dist+45*k);
      at(0,58+45*k,0,(.69+.098*k)*(1+.065*open),1+.032*open,()=>{
        for(let j of (n===3?[-3,3,-2,2,-1,1,0]:[-2,2,-1,1,0])) {
          at(j*(n===3?31:41),-j*j*1.85,-j*(1.3+open*2),j<0?-1:1,1,()=>scalePetal(j));
        }
      });
    }
    stamp('hood',-96,-32,192,145,()=>{
      for(let i of [-2,2,-1,1,0]) {
        at(0,-23,-i*14,Math.sign(i)||1,1,()=>{
          petal(123-Math.abs(i)*7,52,Math.abs(i)*11,['#52521d','#303615','#17230f','#29330e','#656318'],.25,21,'#1e240a');
        });
      }
    });
  });
}
function fire() {
  stamp('frame',-260,15,520,925,frame);
  mirror(()=>{
    path('M4 45 C88 52 201 21 222 58 Q238 82 231 284',null,
      `rgba(211,182,65,${.32+.26*light})`,1.5);
  });
  lantern(-117,410,.86,-2);
  lantern(119,520,.89,3);
  lantern(-2,132,.985,-3);
}
let texture;
function draw(time) {
  now=time;
  const act=Math.floor(time%12/4);
  breeze=.23*sin(time*2.3)+cursorX*.91+cursorY*.32;
  light=cos(time*3.2)+.37*cursorY;
  c.setTransform(canvas.width/540,0,0,canvas.height/960,canvas.width/2,0);
  c.fillStyle=act===2?'#e9ca91':ink;
  c.fillRect(-270,0,540,960);
  if(act===2) {
    stamp('specks',-270,0,540,960,()=>{
      const rnd=randomStream(4711);
      for(let i=0;i<4600;i++) {
        const x=rnd()*540-270,y=rnd()*960,r=.2+rnd()**7*1.25;
        dot(x,y,r*1.7,'#88361012');
        dot(x,y,r,'#8c3b1424'); dot(x+.1,y-.2,r*.48,'#73301055');
      }
    });
  }
  [crown,bluebells,fire][act]();
  texture ||= grain();
  c.drawImage(texture,-270,0,540,960);
}
let ready=false, running=false, start, last=-100;
function animate(ms) {
  requestAnimationFrame(animate);
  if(!ready || ms-last<30) return;
  // An animation frame may precede the observer callback on collapse.
  const bounds=canvas.getBoundingClientRect();
  if(!hasArea(bounds)) {ready=false; return;}
  last=ms;
  cursorX+=(targetX-cursorX)*.19;
  cursorY+=(targetY-cursorY)*.19;
  draw(Math.max(0,(ms-start)/1000));
}
function hasArea({width,height}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0;
}
function resize() {
  const {width,height}=canvas.getBoundingClientRect();
  if(!hasArea({width,height})) {
    ready=false;
    return;
  }
  const dpr=Math.min(3,window.devicePixelRatio||1);
  const w=Math.round(width*dpr), h=Math.round(height*dpr);
  if(!w||!h||!Number.isFinite(w+h)) {ready=false; return;}
  if(ready && w===canvas.width && h===canvas.height) return;
  canvas.width=w; canvas.height=h;
  ready=true;
  draw(still ?? now);
  if(still===null && !running) {
    running=true; start=performance.now();
    requestAnimationFrame(animate);
  }
}
if(still===null) {
  canvas.addEventListener('pointermove',e=>{
    const r=canvas.getBoundingClientRect();
    if(!ready||!r.width||!r.height) return;
    targetX=(e.clientX-r.left)/r.width*2-1;
    targetY=(e.clientY-r.top)/r.height*2-1;
  });
  canvas.addEventListener('pointerleave',()=>{targetX=targetY=0;});
  canvas.addEventListener('click',()=>{impulse=now;});
}
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined') {
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
resize();
})();
