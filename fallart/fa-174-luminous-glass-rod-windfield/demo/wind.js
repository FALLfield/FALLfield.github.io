'use strict';
const canvas = document.querySelector('canvas');
const screenCtx = canvas.getContext('2d', {alpha:false});
const layer = document.createElement('canvas');
const c = layer.getContext('2d', {alpha:false});
const seek = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(seek) && seek >= 0 ? seek :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
const {sin, cos, PI, hypot, abs, exp} = Math;
const tau = PI*2;
const colors = [[1,.866,.625],[.61,.845,1],[1,.54,.172]];
let palette = 0, aimX = 0, aimY = 0, windX = 0, windY = 0;
let width, height, scale, film, rafStarted = false, start;
function rng(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
}
function gradient(x,y,X,Y,stops) {
  const g = c.createLinearGradient(x,y,X,Y);
  stops.forEach(([at,col])=>g.addColorStop(at,col));
  return g;
}
function light(l,base=0) {
  const [r,g,b] = colors[palette];
  return 'rgb('+Math.round(base+l*r)+','+Math.round(base+l*g)+','+Math.round(base*1.05+l*b)+')';
}
function stroke(path,color,size) {
  c.lineWidth=size;
  c.strokeStyle=color;
  c.stroke(path);
}
function line(x,y,X,Y,color,size) {
  const p=new Path2D();
  p.moveTo(x,y);
  p.lineTo(X,Y);
  stroke(p,color,size);
}
// 端点、弓高、外径。交叉顺序从暗部到前景。
const weave = [
  [-410,500,1150,-170,-100,13],[-120,180,1210,800,-164,14],
  [450,-250,1310,445,113,15],[-150,990,840,197,-94,16],
  [105,2110,1180,1090,-85,14],[-200,1410,880,1780,152,15],
  [-170,1160,1330,675,156,14],[610,2180,1260,1510,39,16],
  [840,-210,1240,720,37,18],[-250,820,1010,-220,128,17],
  [80,920,1320,240,120,17],[-150,1630,1060,540,-155,16],
  [-210,2000,1250,1470,-82,17],[-10,2200,940,1395,116,17],
  [-110,530,870,1300,86,17],[300,550,1050,1580,145,20],
  [-300,-10,700,540,-95,21],[168,636,1410,-95,-154,21],
  [-200,1180,1220,820,189,19],[-110,1740,730,860,70,21],
  [180,1630,1370,1060,-131,19],[190,1250,979,2110,118,20],
  [200,-140,1200,653,126,24],[-170,364,1110,920,-261,24],
  [-50,810,820,-200,-57,23],[-120,1100,780,1800,96,24],
  [20,2100,1260,1300,171,26],[-250,1500,932,582,142,26],
  [382,275,1260,1140,-157,27],[-260,78,670,-90,105,24],
  [-290,975,670,430,-115,29],[600,2230,1260,1390,37,29],
  [-420,412,800,1140,-126,24],
  [-300,1820,380,2130,70,30]
];
const random=rng(5713);
const fall = Array.from({length:26},(_,i)=>{
  const u=random(), x=210+u*805, y=340+random()*570+690*sin(PI*u);
  return [x+random()*610-80,-300,x-130,y,(random()-.38)*220,10+i*.37];
});
fall.push([630,-80,235,1370,-68,21],[1070,-150,373,1610,88,22],
  [1180,155,530,1780,212,22],[502,-95,490,742,39,24]);

function clampRing(w,level) {
  const a=.78*w, h=.57*w;
  const metal=gradient(0,-h,0,h,[[0,'#100d0a'],[.07,'#907d65'],[.13,'#392b21'],
    [.28,'#17130f'],[.48,'#080808'],[.69,'#281e16'],[.85,'#100f0c'],[.94,'#bca888'],[1,'#191611']]);
  c.fillStyle=metal;
  c.fillRect(-a,-h,2*a,2*h);
  for(const sign of [-1,1]) {
    c.fillStyle='#090807';
    c.fillRect(sign*a-.055*w,-h,.11*w,2*h);
    c.fillStyle=metal;
    c.fillRect(sign*(a+.085*w)-.04*w,-h,.08*w,2*h);
    c.fillStyle=light(level*187+61,32);
    c.beginPath();
    c.roundRect(-.56*w,sign*.271*w-.145*w,1.12*w,.29*w,.13*w);
    c.fill();
  }
}

// 在弦坐标中用同心圆弧绘制管壁。局部横轴与接环处的切线重合。
function rod(spec,i,t,vertical) {
  let [x,y,X,Y,bend,w]=spec;
  const seed=5.73*i, swing=sin(tau*t/6+seed);
  x+=5*swing+windX*w*.4;
  X+=w*(.56*swing+windX*1.6);
  Y+=w*(.4*cos(tau*t/4+seed)+windY);
  const len=hypot(X-x,Y-y), sign=Math.sign(bend);
  const r=len*len/(8*abs(bend))+abs(bend)/2;
  const half=2*Math.atan(2*abs(bend)/len), mid=sign*PI/2;
  const a=mid+sign*half, b=mid-sign*half;
  const path=(offset)=>{
    const p=new Path2D();
    p.arc(0,bend-sign*r,r+offset,a,b,sign>0);
    return p;
  };
  const depth=Math.min(1,.35+i*.032);
  const pitch=vertical?455:506;
  const joints=[];
  for(let s=(.25+.26*sin(seed))*pitch+90;s<2*half*r-68;s+=pitch) {
    const angle=a-sign*s/r;
    const dx=r*cos(angle), dy=bend-sign*r+r*sin(angle);
    const px=(x+X)/2+(dx*(X-x)-dy*(Y-y))/len;
    const py=(y+Y)/2+(dy*(X-x)+dx*(Y-y))/len;
    const phase=vertical?py/1090+px*(.36+windX*.6)/1000:
      px/1290+py*(.67+windY*.72)/1200;
    const pulse=.5+.5*cos(tau*(phase-t/3-.14*windX)+1.42*sin(seed));
    joints.push({dx,dy,angle,energy:depth*(.18+1.14*pulse**2.65)});
    line(px,py,px+(vertical?0:py*.12),-120,vertical?'#ac906355':'#00000050',vertical?.97:.93);
  }
  c.save();
  c.translate((x+X)/2,(y+Y)/2);
  c.rotate(Math.atan2(Y-y,X-x));
  c.lineCap='round';
  const main=path(0);
  const glass=c.createLinearGradient(-len/2,0,len/2,0);
  const fire=c.createLinearGradient(-len/2,0,len/2,0);
  const edge=c.createLinearGradient(-len/2,0,len/2,0);
  const shine=c.createLinearGradient(-len/2,0,len/2,0);
  for(let n=0;n<=40;n++) {
    const u=n/40, d=len*(u-.5);
    let power=0;
    for(const j of joints) power+=j.energy*exp(-abs(j.dx-d)/(vertical?193:148));
    const glint=(.5+.5*cos(11*u+seed+t*PI/3))**3;
    const silver=(.33+glint)*depth;
    glass.addColorStop(u,light(power*219+depth*19,16+depth*26+silver*13));
    fire.addColorStop(u,light(power*310+depth*22,12+depth*30));
    edge.addColorStop(u,light(73*depth+175*power,37+silver*82));
    shine.addColorStop(u,light(36*depth+175*power,35+silver*168));
  }
  stroke(main,'#00000054',w+2.5);
  c.globalAlpha=.8;
  stroke(main,edge,w);
  c.globalAlpha=.88;
  stroke(main,glass,w*.855);
  stroke(main,fire,w*.62);
  c.globalAlpha=1;
  c.lineCap='butt';
  stroke(path(-.29*w),'#120e0928',w*.088);
  stroke(path(.165*w),'#fff7dc22',w*.095);
  stroke(path(.40*w),shine,w*.064);
  stroke(path(-.47*w),shine,w*.039);
  stroke(path(-.14*w),'#130e0b1d',w*.044);
  for(const angle of [a,b]) {
    const xx=r*cos(angle), yy=bend-sign*r+r*sin(angle);
    const cap=c.createRadialGradient(xx-w*.18,yy-w*.16,0,xx,yy,w*.5);
    cap.addColorStop(0,'#fff5c93d');
    cap.addColorStop(.57,'#281c1112');
    cap.addColorStop(.81,'#170b0755');
    cap.addColorStop(.95,'#f5e9c15a');
    cap.addColorStop(1,'#f5e9c100');
    c.fillStyle=cap;
    c.beginPath();
    c.arc(xx,yy,w*.5,0,tau);
    c.fill();
  }
  for(const j of joints) {
    c.save();
    c.translate(j.dx,j.dy);
    c.rotate(j.angle-sign*PI/2);
    clampRing(w,depth*.51+j.energy);
    c.restore();
  }
  c.restore();
}

function vault() {
  const shade=c.createRadialGradient(570,1120,0,570,1120,1210);
  shade.addColorStop(0,'#494137');
  shade.addColorStop(.49,'#231f1c');
  shade.addColorStop(1,'#050606');
  c.fillStyle=shade;
  c.fillRect(-1800,-2000,4800,6000);
  for(let i=0;i<13;i++) {
    const y=471-i*66;
    const arch=new Path2D();
    arch.ellipse(540,y+515,790+i*56,515+i*6,0,PI,tau);
    stroke(arch,'#080807',64);
    stroke(arch,gradient(-110,0,1240,0,[[0,'#100f0e'],[.38,'#35312c'],[.7,'#141415'],[1,'#29251f']]),53);
    stroke(arch,'#00000088',45);
    stroke(arch,'#96857555',1);
  }
  const floor=gradient(0,1590,0,1920,[[0,'#0b0a09'],[1,'#171614']]);
  c.fillStyle=floor;
  c.fillRect(-1800,1590,4800,2000);
  line(-1800,1590,2200,1590,'#77634775',1.6);
}
function swell(t) {
  vault();
  const rand=rng(42335);
  for(let i=0;i<218;i++) {
    const z=i/218, u=rand(), span=.175+.319*rand();
    const left=u*(1-span), right=left+span, phase=rand()*tau;
    const shift=rand()-.5, drift=rand()-.5;
    const wave=q=>{
      const p=q-.5;
      return 1035-473*p+shift*134+
        (144+drift*110)*sin(q*7.5+2.35+shift*1.56+.15*sin(t*PI/2+phase))+
        (33+windY*24)*sin(q*10+phase-t*PI/3)+windX*85*p;
    };
    const x=32+left*1016, X=32+right*1016;
    const y=wave(left), Y=wave(right);
    const center=wave((left+right)/2);
    const w=1.37+z*2.97;
    const energy=(.5+.5*cos(tau*(left*1.34-t/2+shift*.48+windX*.29)+drift*1.55))**3;
    const level=(.43+.57*z)*(.29+energy);
    const px=(x+X)/2;
    line(px,315+rand()*100,px,center,'#c0a78219',.73);
    const p=new Path2D();
    p.moveTo(x,y);
    p.quadraticCurveTo(px,2*center-(y+Y)/2,X,Y);
    const g=gradient(x,0,X,0,[[0,light(28*z,21)],[.25,light(165*level,32+36*z)],
      [.49,light(312*level,61+43*z)],[.7,light(243*level,42+29*z)],[1,light(30*z,23)]]);
    c.lineCap='round';
    stroke(p,'#09060366',w+1.3);
    stroke(p,g,w);
    stroke(p,'#fff7ed66',w*.26);
    c.save();
    c.translate(px,center);
    c.rotate(Math.atan2(Y-y,X-x));
    c.fillStyle='#0c0b0b';
    c.fillRect(-w,-w*.7,w*2,w*1.4);
    c.fillStyle=light(level*280,98);
    c.fillRect(-w*.53,-w*.35,w*1.06,w*.7);
    c.restore();
  }
}
function scene(act,t,opacity) {
  c.setTransform(1,0,0,1,0,0);
  c.fillStyle='#0a0908';
  c.fillRect(0,0,width,height);
  c.translate(width/2,height/2);
  const fit=act===2?Math.min(width/1080,height/1240):scale;
  c.scale(fit,fit);
  c.translate(-540,-960);
  if(act===2) swell(t);
  else {
    const field=c.createRadialGradient(530,950,50,530,950,1220);
    field.addColorStop(0,act?'#201f1d':'#1a1713');
    field.addColorStop(1,'#090909');
    c.fillStyle=field;
    c.fillRect(-1800,-2000,4800,6000);
    c.translate(22*sin(t*PI/6)+windX*17,31*cos(t*PI/6)+windY*27);
    (act?fall:weave).forEach((spec,i)=>rod(spec,i,t,act));
  }
  screenCtx.globalAlpha=opacity;
  screenCtx.drawImage(layer,0,0);
}
function draw(seconds) {
  const t=seconds%12, act=Math.floor(t/4), fade=(t%4-3.48)/.52;
  scene(act,t,1);
  if(fade>0) scene((act+1)%3,t,fade*fade*(3-2*fade));
  screenCtx.globalAlpha=.074;
  screenCtx.globalCompositeOperation='overlay';
  screenCtx.fillStyle=film;
  screenCtx.fillRect(0,0,width,height);
  screenCtx.globalCompositeOperation='source-over';
}
function frame(now) {
  if(width && height) {
    windX+=(aimX-windX)*.1;
    windY+=(aimY-windY)*.1;
    draw(Math.max(0,now-start)/1000);
  }
  requestAnimationFrame(frame);
}
function resize() {
  const {width:w,height:h}=canvas.getBoundingClientRect();
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0) {
    width=height=0;
    return;
  }
  const ratio=Math.min(devicePixelRatio,2,2400/Math.max(w,h));
  const W=Math.ceil(w*ratio), H=Math.ceil(h*ratio);
  if(W===width && H===height) return;
  width=canvas.width=layer.width=W;
  height=canvas.height=layer.height=H;
  scale=Math.max(W/1080,H/1920);
  if(!film) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=193;
    const ctx=tile.getContext('2d'), noise=ctx.createImageData(193,193), rand=rng(91);
    for(let i=0;i<noise.data.length;i+=4) {
      noise.data[i]=noise.data[i+1]=noise.data[i+2]=rand()*255;
      noise.data[i+3]=255;
    }
    ctx.putImageData(noise,0,0);
    film=screenCtx.createPattern(tile,'repeat');
  }
  start ??= performance.now();
  draw(still ?? (performance.now()-start)/1000);
  if(still===null && !rafStarted) {
    rafStarted=true;
    requestAnimationFrame(frame);
  }
}
window.addEventListener('resize',resize);
if(typeof ResizeObserver !== 'undefined') {
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
canvas.addEventListener('pointermove',e=>{
  aimX=e.clientX/innerWidth*2-1;
  aimY=e.clientY/innerHeight*2-1;
});
function change() {
  palette=(palette+1)%colors.length;
  if(still!==null && width && height) draw(still);
}
canvas.addEventListener('click',change);
window.addEventListener('keydown',e=>{
  if(e.code==='Space' && !e.repeat) {
    e.preventDefault();
    change();
  }
});
resize();
