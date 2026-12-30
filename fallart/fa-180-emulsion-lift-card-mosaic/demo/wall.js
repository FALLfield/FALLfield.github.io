'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha:false});
const seek = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(seek) && seek>=0 ? seek :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
const pointer = {x:-9, y:-9};
let pulse, ready = false, rafStarted = false, origin, time = still ?? 0;
const sets = [[],[],[]];

for (let act=0;act<3;act++) {
  const rand = generator(8192+act);
  const cols = [8,6,10][act], rows = [10,8,8][act];
  for (let c=cols-1;c>=0;c--) {
    for (let r=0;r<rows;r++) {
      if (act===2 && Math.abs(r-3.5)>1.5+c*.36) continue;
      sets[act].push({act,c,r,phase:rand()*6.28, twist:rand()-.5, shift:rand()-.5,
        size:act===2 ? Math.round(198/(1+c*.21))*2 : act===1 ? 190 : 144});
    }
  }
}
function develop(card) {
  return card.photo ??= transfer(card.act,card.c,card.r,card.size);
}

function response(x,y,radius) {
  const near = clamp(1-Math.hypot(x-pointer.x,y-pointer.y)/radius);
  let kick=0, stain=0;
  if (pulse) {
    const d = Math.hypot(x-pulse.x,y-pulse.y)/radius;
    const age = time-pulse.t-.38*d;
    if (age>=0 && age<1.55) {
      kick = Math.sin(age*9)*Math.exp(-age*2.6)*clamp(1-d*.59);
      stain = clamp(1-d*.52)*Math.sin(Math.min(1,age*3)*Math.PI)*.61;
    }
  }
  return {near,kick,stain};
}

function front(card,t) {
  const {act,c,r,twist,shift,phase} = card;
  const step = act ? 1/6 : 1/8;
  const x = (c+.5+shift*.027)*step, y = (r+.5+twist*.018)*step*1.5;
  const {near,kick,stain} = response(x,y,step*2);
  const wind = Math.sin(t*3.14+phase*.3+c*.88+r*.55);
  const wave = Math.exp(-(((t%4)*5-c*.68-r-2)**2)*.33);
  const lift = .009+wind*.007+near*.16+wave*.074;
  const w = step*(act?.938:.969), h = w*1.5;
  ctx.save();
  ctx.translate(x+kick*w*twist,y+kick*h*shift*.48);
  ctx.rotate(twist*.055+wave*.018*wind+kick*.21+near*.046*wind);
  ctx.scale(w,h);
  ctx.translate(-.5,-.5);
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.lineTo(1,0);
  ctx.lineTo(1+lift*(.94+near*(x-pointer.x)*6),1+lift*.46);
  ctx.lineTo(lift*.58,1+lift*.25);
  ctx.fillStyle = '#28221bbd';
  ctx.fill();
  const photo = develop(card);
  const strips = lift>.017 ? 20 : 1;
  ctx.beginPath();
  const nick = .013+phase*.003;
  ctx.moveTo(nick,0);
  ctx.lineTo(.98,.003);
  ctx.lineTo(1,nick);
  ctx.quadraticCurveTo(1+shift*.012,.55,1+lift*.55,.992);
  ctx.lineTo(.988+lift*.55,1);
  ctx.lineTo(nick+lift*.5,1);
  ctx.lineTo(lift*.51,.986);
  ctx.quadraticCurveTo(twist*.011,.47,0,nick);
  ctx.closePath();
  ctx.clip();
  for (let j=0;j<strips;j++) {
    const v = j/strips, bend = lift*v*v;
    ctx.drawImage(photo,0,v*photo.height,photo.width,photo.height/strips,
      bend*.55,v-bend*.24,1,1/strips+.002);
    if (stain || bend || wave>.02) {
      ctx.fillStyle = stain ? `rgba(187,61,17,${stain})` : `rgba(255,243,206,${bend+wave*.097})`;
      ctx.fillRect(bend*.55,v-bend*.24,1,1/strips+.002);
    }
  }
  ctx.restore();
}

// Horizontal sections remain straight across a bent sheet. Project their ends
// onto the wall for the cast shadow, then onto the camera for the printed face.
function side(card,t) {
  const {c,r,phase,twist,shift} = card;
  const depth = k => 1/(1+k*.31);
  const left = depth(c), right = depth(c+.92);
  const x = .05+1.25*(1-left), w = 1.25*(left-right);
  const y = r-4+.06+twist*.02, h = .92;
  const {near,kick,stain} = response(x+w*.55,.79+(y+.44)*left*.94,.45*left);
  const flutter = Math.sin(phase+2.8*t+c*.55);
  const curl = .096+.057*shift+.021*flutter+.082*near+.09*kick;
  const count = Math.ceil(65*left);
  function section(v, shadow) {
    const z = curl*v**3 + .028*Math.sin(v*6+phase)*Math.sin(v*3.14)+.012;
    const rise = y+v*h-curl*v**4*.48+kick*.19*v;
    const dx = shadow ? -z*(.30+.19*Math.sin(t*2)+near*.64) : z;
    const dy = shadow ? z*.48 : 0;
    return [x+left*dx,.79+left*(rise*.94+dy),
      x+w+right*dx,.79+right*(rise*.94+dy+twist*v*v*.078)];
  }
  function outline(shadow) {
    ctx.beginPath();
    for (let i=0;i<=count;i++) {
      const [a,b] = section(i/count,shadow);
      ctx.lineTo(a,b);
    }
    for (let i=count;i>=0;i--) {
      const [,,a,b] = section(i/count,shadow);
      ctx.lineTo(a,b);
    }
    ctx.closePath();
  }
  outline(true);
  ctx.fillStyle = '#252222bb';
  ctx.fill();
  outline(false);
  ctx.strokeStyle = '#493920';
  ctx.lineWidth = .005*left;
  ctx.stroke();
  // A narrow grazing reflection follows the crosswise buckle.
  ctx.save();
  ctx.clip();
  const photo = develop(card);
  let prev = section(0,false);
  for (let i=0;i<count;i++) {
    const v = (i+1)/count, next = section(v,false);
    const [a,b,d,e] = prev;
    ctx.save();
    ctx.transform(d-a,e-b,next[0]-a,next[1]-b, a,b);
    ctx.drawImage(photo,0,i*photo.height/count,photo.width,photo.height/count,0,0,1,1.115);
    const shade = .145*Math.sin(phase+v*6)+curl*v**3*1.76-.045
      -.24*Math.exp(-(((v-.69-.16*shift)*12)**2));
    ctx.fillStyle = stain ? `rgba(165,49,14,${stain})` :
      shade<0 ? `rgba(255,250,225,${-shade})` : `rgba(16,14,11,${shade})`;
    ctx.fillRect(0,0,1,1.08);
    ctx.restore();
    prev = next;
  }
  const glint = ctx.createLinearGradient(x,0,x+w,.021*left);
  const ridge = .44+.22*Math.sin(phase+t*1.4)+.22*near;
  glint.addColorStop(0,'#210f0744');
  glint.addColorStop(ridge*.66,'#fff2c911');
  glint.addColorStop(ridge,'#fffbe765');
  glint.addColorStop(ridge+.14,'#fff2c900');
  glint.addColorStop(1,'#2916084f');
  ctx.fillStyle = glint;
  ctx.fill();
  ctx.restore();
  const [a,b,d,e] = section(.103,false);
  ctx.save();
  ctx.translate((a+d)/2,(b+e)/2);
  ctx.scale(left,left);
  ctx.rotate(.09*y);
  ctx.fillStyle = '#160f09a8';
  ctx.beginPath();
  ctx.moveTo(-.018,.051);
  ctx.lineTo(.002,-.006);
  ctx.lineTo(.004,.005);
  ctx.fill();
  ctx.fillStyle = '#100f0c';
  ctx.fillRect(0,-.004,.048,.008);
  ctx.beginPath();
  ctx.ellipse(.048,0,.0048,.009,0,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle = '#ebdec5';
  ctx.fillRect(.047,-.006,.002,.005);
  ctx.restore();
}

function draw() {
  if (!ready) return;
  const t = time%12, act = Math.floor(t/4), local = t%4;
  const height = [1.875,2,1.78][act];
  const W = canvas.width, H = canvas.height;
  const zoom = act===2 ? 1.07+.035*Math.sin(local*1.57) : .978+.014*Math.sin(local*1.57);
  const scale = Math.min(W,H/height)*zoom;
  const tx = (W-scale)/2, ty = (H-scale*height)/2;
  canvas.view = {scale,tx,ty};
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle = '#fbfaf3';
  ctx.fillRect(0,0,W,H);
  ctx.setTransform(scale,0,0,scale,tx,ty);
  for (const card of sets[act]) {
    if (act===2) side(card,t);
    else front(card,t);
  }
}

function tick(now) {
  if (ready && innerWidth>0 && innerHeight>0) {
    time = Math.max(0,now-origin)/1000;
    draw();
    // Prepare the next negative one print at a time between cuts.
    const next = sets[(Math.floor(time/4)+1)%3].find(card=>!card.photo);
    if (next) develop(next);
  }
  requestAnimationFrame(tick);
}

function resize() {
  const {width,height} = canvas.getBoundingClientRect();
  if (![innerWidth,innerHeight,width,height].every(n=>Number.isFinite(n) && n>0)) {
    ready = false;
    return;
  }
  const ratio = Math.min(2,devicePixelRatio);
  const w = Math.ceil(width*ratio), h = Math.ceil(height*ratio);
  if (ready && canvas.width===w && canvas.height===h) return;
  canvas.width = w;
  canvas.height = h;
  ready = true;
  draw();
  if (!rafStarted && still===null) {
    rafStarted = true;
    origin = performance.now();
    requestAnimationFrame(tick);
  }
}

function move(event) {
  if (!ready) return;
  const {scale,tx,ty} = canvas.view;
  pointer.x = (event.clientX*canvas.width/canvas.clientWidth-tx)/scale;
  pointer.y = (event.clientY*canvas.height/canvas.clientHeight-ty)/scale;
  if (still!==null) draw();
}
canvas.addEventListener('pointermove',move);
canvas.addEventListener('pointerleave',()=>{
  pointer.x = pointer.y = -9;
  if (still!==null) draw();
});
canvas.addEventListener('pointerdown',event=>{
  move(event);
  pulse = {...pointer,t:time-(still===null ? 0 : .26)};
  if (still!==null) draw();
});
window.addEventListener('resize',resize);
if (typeof ResizeObserver !== 'undefined') {
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
resize();
