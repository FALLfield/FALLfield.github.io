'use strict';
const W=1080, H=1920, tau=2*Math.PI, {sin,cos,abs,pow,exp}=Math;
const canvas=document.querySelector('canvas'), output=canvas.getContext('2d',{alpha:false});
function sheet(w=W,h=H){
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d',{willReadFrequently:true});
}
const plate=sheet(), cache=new Map();
let g=plate, seed=165;
function layer(name,make){
  if(!cache.has(name)){
    const previous=g; g=sheet();
    make(); cache.set(name,g.canvas); g=previous;
  }
  return cache.get(name);
}
function rand(a=1){ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return a*seed/4294967296 }
const dev=a=>rand(a*2)-a, sat=x=>Math.max(0,Math.min(x,1)), mix=(a,b,t)=>a+(b-a)*t;
const gray=Array.from({length:256},(_,i)=>'rgb('+i+','+i+','+i+')');
const color=v=>typeof v==='number'?gray[Math.min(255,Math.max(0,v|0))]:v;
function mark(p,fill,ink,width=1){
  if(fill!=null){g.fillStyle=color(fill);g.fill(p)}
  if(ink!=null){g.lineWidth=width;g.strokeStyle=color(ink);g.stroke(p)}
  return p;
}
function path(d,...style){ return mark(new Path2D(d),...style) }
function poly(points,...style){
  const p=new Path2D();
  for(const [x,y] of points)p.lineTo(x,y);
  p.closePath(); return mark(p,...style);
}
function oval(x,y,a,b,...style){
  const p=new Path2D(); p.ellipse(x,y,a,b,0,0,tau); return mark(p,...style);
}
function line(x,y,X,Y,v,w=1){
  g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y);
  g.strokeStyle=color(v); g.lineWidth=w; g.stroke();
}
function box(x,y,w,h,v){ g.fillStyle=color(v); g.fillRect(x,y,w,h) }
function bands(x,y,X,Y,stops){
  const grad=g.createLinearGradient(x,y,X,Y);
  stops.forEach((v,i)=>grad.addColorStop(i/(stops.length-1),color(v)));
  return grad;
}
function hatch(p,x,y,w,h,dx,step,v,width=1){
  g.save();g.clip(p);
  for(let i=x-abs(dx);i<x+w+abs(dx);i+=step+dev(step*.28))
    line(i,y,i+dx+dev(4),y+h,v,width*(1+dev(.48)));
  g.restore();
}

// A fixed field of paper fibres and ink pinpoints. The middle tones take the most dots.
const lattice=Float32Array.from({length:65536},()=>dev(1));
function noise(x,y){
  const i=Math.floor(x), j=Math.floor(y), k=(i+256*j)&65535;
  let u=x-i,v=y-j; u*=u*(3-2*u);v*=v*(3-2*v);
  return mix(mix(lattice[k],lattice[(k+1)&65535],u),
             mix(lattice[(k+256)&65535],lattice[(k+257)&65535],u),v);
}
function turbulence(x,y){
  let s=0;
  for(let a=.6;a>.012;a*=.56){
    s+=a*noise(x,y);
    const nx=1.86*x-.93*y;
    y=.93*x+1.86*y; x=nx;
  }
  return s;
}
const grain=new Int8Array(W*H), teeth=new Int8Array(W*H);
for(let i=0;i<grain.length;i++){
  const x=i%W,y=(i/W)|0;
  grain[i]=dev(17)+dev(13)+noise(x*.32,y*.39)*14+noise(x*.11,y*.08)*7;
  if(rand()<.19){
    const a=rand()<.59?-1:1;
    teeth[i]=a*(74+rand(50));
    teeth[i+1]=a*rand(85);teeth[i+W]=a*rand(78);
  }
}
const palette=new Uint32Array(512);
for(let i=0;i<512;i++){
  const f=(i%256)/255, mid=4*f*(1-f), warm=i>255;
  const r=11+225*f-mid*(warm?-20:10), b=16+218*f+mid*(warm?-18:8);
  palette[i]=0xff000000|(b<<16)|((13+226*f)<<8)|r;
}
function print(){
  const frame=plate.getImageData(0,0,W,H), bytes=frame.data, pixels=new Uint32Array(bytes.buffer);
  for(let i=0;i<pixels.length;i++){
    const v=bytes[i*4], tint=bytes[i*4+2]<v-3?256:0;
    const weight=1-abs(v-128)/132;
    const value=v+grain[i]*(.39+.77*weight)+teeth[i]*(.085+.69*weight);
    pixels[i]=palette[tint+(value<=0?0:value>=255?255:value|0)];
  }
  output.putImageData(frame,0,0);
}

// Warped layers of graphite. The broken edge is also the mask that cuts the sun shafts.
function sky(scene,cloud){
  const field=g.createImageData(W,H), data=field.data;
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
    const u=x/300,v=y/193;
    const n=turbulence(u+.45*noise(v,u),v+.5*noise(u,v+10));
    let a=1,l;
    if(scene===0){
      const d=(y-472+.40*(x-770)-.00110*(x-770)**2)/245+n*.89;
      if(cloud){
        a=sat(.7-32*d);
        l=12+28*n+36*exp(d*2)+192*exp(-abs(d)*23)+39*turbulence(u*2,v*3);
      }else{
        l=45+80*exp(-abs(y-1120)/410)+47*n+49*noise(u*.6,v*.85);
      }
    }else if(scene===1){
      l=34+134*exp(-((x-540)**2/195000+(y-819)**2/242000))
        +82*exp(-abs(y-1350)/160)+32*n+20*turbulence(u*.64,v*2.8);
    }else{
      l=11+34*n+78*exp(-abs(y-1180+80*n)/210)+16*turbulence(u,v*2.6);
    }
    const i=(y*W+x)*4;
    for(const k of [i,i+4,i+W*4,i+W*4+4]){
      data[k]=data[k+1]=data[k+2]=l;data[k+3]=255*a;
    }
  }
  g.putImageData(field,0,0);
}
function sun(t,x,y){
  seed=431;
  const slope=.63+.115*sin(t*1.1)+x*.29, shift=55*sin(t*.82)+y*130;
  g.save();g.translate(937,65+shift);
  const white=bands(0,115,0,1400,[255,250,233,'#e4e9e5b8','#d5d9d400']);
  function shaft(a,b,strength){
    g.globalAlpha=strength;
    poly([[0,0],[-a*1750,1750],[-b*1750,1750]],white);
  }
  shaft(slope-.54,slope+.73,.24);
  for(const [a,b,f] of [[-.49,-.474,.65],[-.41,-.34,.6],[-.31,-.18,.78],[-.15,-.12,.43],[-.09,.21,.88],[.26,.33,.78],[.46,.49,.47],[.56,.69,.28]]){
    shaft(slope+a,slope+b,f);
    for(let i=0;i<35;i++){
      const v=slope+mix(a,b,rand())+dev(.043);
      shaft(v,v+.002+rand(.02),rand(.22));
    }
  }
  g.restore();
  g.drawImage(layer('rim',()=>sky(0,true)),0,shift-206);
}
function sweep(t,x){
  seed=755;
  const angle=.39*sin(t*1.55-1.8)+x*.55;
  for(const side of [-1,1]){
    g.save();g.translate(715,810);g.rotate(angle);g.scale(side,1);
    const beam=bands(0,0,990,0,[255,209,151,72]);
    for(const spread of [.34,.235,.18]){
      g.globalAlpha=spread===.235?.72:.28;
      poly([[0,-12],[1100,-spread*1100],[1100,spread*1100],[0,12]],beam);
    }
    for(let i=0;i<100;i++){
      const a=dev(255);g.globalAlpha=rand(.4);
      line(0,a*.04,1100,a,beam,rand(3));
    }
    g.restore();
  }
}
function star(x,y,k){
  g.save();g.translate(x,y);g.scale(k,k);
  seed=28;
  for(let i=0;i<48;i++){
    g.rotate(tau/48);
    const l=i%12===0?185:i%6===0?93:12+rand(55);
    g.globalAlpha=i%6===0?1:rand(.72);
    poly([[0,-5],[l,0],[0,5]],255);
  }
  g.globalAlpha=1;oval(0,0,16,16,'#fff9e2');g.restore();
}

// The gallery and courses follow the same shallow elliptical perspective.
function tower(night){
  seed=728;
  g.save();g.translate(night?715:360,night?810:579);
  if(night)g.scale(-.8,.8);
  const metal=bands(-144,0,144,0,[45,9,6,30,94,16,117]);
  const rim=night?235:172;
  function ring(y,r,h,v){
    const p=path(`M${-r} ${y} q${r} -19 ${r*2} 0 v${h} q${-r} -19 ${-r*2} 0Z`,v,2,2);
    hatch(p,-r,y-10,r*2,h+12,-5,4,6,.9);
    path(`M${-r} ${y} q${r} -19 ${r*2} 0`,null,rim,1.7);
  }
  function project(t,y){
    const w=91+(y-174)*.091;
    return [w*sin(t),y+(y-825)*.017*cos(t)];
  }
  poly([[-91,168],[91,168],[146,755],[-146,755]],7,1,5);
  for(let row=0;row<47;row++){
    const y=170+row*12.5;
    for(let a=-1.57;a<1.57;){
      const b=Math.min(a+.14+rand(.21),1.57), f=(a+b)/2;
      const light=sat(sin(f+.31)*1.13)*sat((y-184)/78);
      let v=(16+light*193+dev(16)+noise(a*5,y*.02)*17);
      if(night)v=v*.22+114*pow(sat(f/1.57),8);
      const p=poly([project(a,y),project(b,y),project(b,y+12.6),project(a,y+12.6)],v,2,1.4);
      const [x0,y0]=project(a,y),[x1,y1]=project(b,y);
      line(x0,y0+1,x1,y1+1,v+rand(65),1.2);
      hatch(p,x0,y0-1,x1-x0,16,-7,v>100?5:3,6,v>100?.6:1);
      if(v<100)hatch(p,x0,y0-1,x1-x0,16,9,5,v+32,.7);
      a=b;
    }
  }
  line(92,175,144,746,239,3);
  for(const [x,y,h] of [[15,254,59],[-34,400,62],[34,546,66],[-11,678,97]]){
    g.save();g.translate(x,y);
    if(y>650)g.scale(1.75,1);
    const arch='M-14 '+h+' V0 A14 16 0 0 1 14 0 V'+h+'Z';
    path(arch,0,4,16);path(arch,1,night?92:181,9);
    for(let i=0;i<=8;i++){
      const a=i*Math.PI/8;
      line(9*cos(a),-11*sin(a),20*cos(a),-22*sin(a),0,1.7);
    }
    for(let j=2;j<h;j+=10)line(-20,j,20,j,3,1);
    box(-10,0,20,h,0);box(-8,3,13,h-6,night?130:75);
    line(-3,0,-3,h,2,3);
    for(let j=10;j<h;j+=14)line(-10,j,10,j,1,3);
    box(-24,h,48,8,1);line(-24,h,24,h,210,2);
    g.restore();
  }
  ring(657,142,14,metal);ring(671,146,7,metal);
  ring(710,155,32,metal);
  ring(177,101,18,metal);
  for(let i=-6;i<=6;i++){
    const a=i*.24,x=sin(a);
    poly([[x*142-9,128],[x*142+10,128],[x*99+6,179],[x*99-8,179]],metal,1,3);
    line(x*142+8,132,x*99+5,177,116,2);
  }
  box(-93,20,186,111,metal);
  for(let i=-90;i<93;i+=8)line(i,38,i,125,6,3);
  ring(37,100,11,metal);
  ring(118,157,16,metal);ring(133,150,8,metal);
  for(let i=-10;i<=10;i++){
    const a=i*.154, x=153*sin(a), y=52-10*cos(a);
    line(x,y,x,y+66,2,5);line(x+1.5,y,x+1.5,y+66,rim,1.2);
    if(i%2===0)oval(x,y,4,5,9,142,1);
  }
  for(const y of [53,84,116])ring(y,157,5,8);
  box(-88,-62,176,96,bands(-88,0,88,0,[52,179,244,189,68]));
  for(let y=-53;y<35;y+=6)oval(0,y,42-abs(y)*.21,5,221,59,1);
  for(const x of [-88,-62,-23,23,62,88]){
    line(x,-62,x,35,1,7);line(x+2,-62,x+2,35,161,1.5);
  }
  ring(-59,102,12,metal);
  const dome=path('M-106 -60 Q-49 -86 -22 -135 L22 -135 Q49 -86 106 -60 Q0 -79 -106 -60',metal,1,4);
  hatch(dome,-108,-138,216,80,-60,4,3,1.4);
  for(let x=-96;x<100;x+=24)path(`M${x} -65 Q${x*.45} -106 ${x*.18} -136`,null,144,1.4);
  ring(-136,25,12,metal);oval(0,-149,12,14,13,176,2);
  poly([[-4,-154],[0,-216],[4,-154]],3,138,1);
  g.restore();
}

// Split the faces into broken stone columns. Each facet gets its own pen direction.
function fracture(a,b,amp){
  if(Math.hypot(a[0]-b[0],a[1]-b[1])<9)return [a];
  const mid=[(a[0]+b[0])/2+dev(amp),(a[1]+b[1])/2+dev(amp)];
  return [...fracture(a,mid,amp*.57),...fracture(mid,b,amp*.57)];
}
function reef(night){
  seed=146;
  g.save();
  if(night){g.translate(1080,0);g.scale(-1,1)}
  const shift=night?78:0;
  g.translate(0,shift);
  function rock(x,y,w,h,l,v){
    const a=[x,y],b=[x+w*.5,y-rand(w*.33)],c=[x+w,y+dev(w*.19)];
    const d=[x+w+l,y+h],e=[x+w*.4+l,y+h],f=[x+l,y+h];
    const left=fracture(a,f,w*.18),ridge=fracture(b,e,w*.12),right=fracture(c,d,w*.16);
    const top=fracture(a,b,w*.08),lip=fracture(b,c,w*.1);
    const side=poly([...top,...ridge,e,f,...left.reverse()],v*.17,1,4);
    const face=poly([...lip,...right,d,e,...ridge.reverse()],v,4,3);
    hatch(face,x-120,y-w,2*w+220,h+w,l-24,4,1,1.55);
    hatch(side,x-120,y-w,2*w+220,h+w,l+94,5,v*.53,.95);
    hatch(face,x-120,y-w,2*w+220,h+w,l+100,6,3,.83);
    g.save();g.clip(face);
    for(let i=0;i<24;i++){
      const x0=x+rand(w), y0=y-w*.4+rand(h);
      line(x0,y0,x0+l*.28+dev(12),y0+rand(h*.72),rand()<.8?1:v*1.6,rand(6));
    }
    g.restore();
    for(const rim of [lip,right,ridge]){
      for(let i=1;i<rim.length;i++)
        line(...rim[i-1],...rim[i],rand()<.28?32:rand(190)+65,rand(2.9));
    }
  }
  poly([[-10,1390],[250,1294],[498,1294],[658,1480],[818,1670],[-10,1740]],2);
  for(const [x,y,w,h,l] of [[-60,1370,218,340,-100],[128,1320,142,440,-150],[225,1300,182,424,-92],[414,1305,121,388,-42],[491,1344,83,340,79],[568,1402,62,298,64],[640,1499,71,211,46]]){
    rock(x,y,w,h,l,night?51:136);
  }
  for(let i=0;i<50;i++){
    const x=rand(815)-100,w=22+rand(90);
    const y=1340+i*5+Math.max(0,x-445)*.65+dev(35);
    rock(x,y,w,Math.max(100,1730-y),-64+rand(142),rand(night?74:131));
  }
  g.restore();
}

// Turned metal with engraved seams and alternating polished and pitted surfaces.
function lamp(){
  seed=404;
  g.save();g.translate(540,0);
  const steel=w=>bands(-w,0,w,0,[4,47,9,21,5,12,57,101,26,7,46]);
  function stud(x,y,r){
    oval(x,y,r+2,r+2,2,114,1);
    oval(x,y,r,r,steel(220));oval(x+r*.25,y-r*.46,r*.5,r*.26,210);
  }
  function tube(d,w){
    path(d,null,3,w+4);
    path(d,null,steel(340),w);
    g.save();g.translate(w*.27,-1);path(d,null,152,w*.12);g.restore();
  }
  function band(y,w,h){
    const arc=`M${-w} ${y} q${w} 32 ${2*w} 0`;
    const p=path(arc+` v${h} q${-w} 32 -${2*w} 0Z`,steel(w),0,5);
    hatch(p,-w,y,w*2,h+18,-17,3.6,0,1.5);
    hatch(p,-w,y,w*2,h+18,31,5,28,1);
    path(arc,null,195,2.5);
    path(`M${-w} ${y+h-3} q${w} 32 ${2*w} 0`,null,80,2);
  }
  for(let i=-1;i<4;i++){
    const w=i%2===0?27:8;
    const p=new Path2D();p.roundRect(-w,63*i-12,2*w,85,w);
    mark(p,null,2,21);mark(p,null,steel(33),15);
    g.save();g.translate(5,0);mark(p,null,148,2);g.restore();
  }
  tube('M-267 618 C-315 441 -200 274 0 239 C200 274 315 441 267 618',21);
  tube('M-255 618 C-298 441 -186 286 0 253 C186 286 298 441 255 618',4);
  oval(0,339,115,16,7,122,2);
  oval(0,337,97,10,1,42,2);
  band(339,115,23);band(363,104,103);
  for(let i=-5;i<=5;i++){
    const x=96*sin(i*.27),y=396+12*cos(i*.27);
    const r=new Path2D();r.roundRect(x-6,y,11,43,5);mark(r,0,90,1);
  }
  band(453,128,13);
  const cap=path('M-261 566 Q-239 482 -126 466 Q0 477 126 466 Q239 482 261 566Z',steel(261),0,4);
  hatch(cap,-262,456,524,135,-55,3,2,1.6);
  hatch(cap,-262,456,524,135,62,6,6,1.5);
  for(let i=-7;i<=7;i++){
    const f=sin(i*.22);
    path(`M${124*f} 468 Q${223*f} 491 ${259*f} 568`,null,148,1.6);
  }
  band(553,278,17);band(573,258,71);band(635,264,13);
  for(let i=-6;i<=6;i++)stud(sin(i*.24)*245,604+16*cos(i*.24),7);
  for(const dir of [-1,1]){
    g.save();g.scale(dir,1);
    tube('M254 606 Q312 609 312 687 L312 1084 Q311 1145 246 1159',22);
    stud(264,606,17);
    tube('M235 649 Q253 689 254 906 L254 1142',9);
    g.restore();
  }
  // Fresnel rings above and below a convex central bull's-eye.
  for(let i=0;i<29;i++){
    const y=647+i*17, f=abs(i-14)/14,w=219+20*(1-f);
    const glass=bands(-w,0,w,0,[25,134,62,176,197,235,252,245,225,161,85,164,27]);
    const p=path(`M${-w} ${y} q${w} 36 ${2*w} 0 l6 9 -6 9 q${-w} 36 ${-2*w} 0 l-6 -9Z`,glass,6,2);
    hatch(p,-w,y,w*2,40,-16,4,112,.8);
    path(`M${-w-4} ${y+6} q${w+4} 36 ${2*w+8} 0`,null,244,3);
    path(`M${-w} ${y+14} q${w} 36 ${2*w} 0`,null,15,1.4+f*3);
  }
  const lens=path('M-223 810 Q0 840 223 810 Q286 907 223 994 Q0 1024 -223 994 Q-286 907 -223 810Z',
    bands(-250,0,250,0,[17,152,82,186,237,'#fff3d2','#ffffed','#fff3d2',231,154,78,157,14]),3,4);
  hatch(lens,-260,800,520,230,18,3.5,'#03050636',1);
  for(let i=-21;i<=21;i++){
    const x=11*i;
    line(x,835,x+dev(2),990,abs(i)<10?247:147,rand(2));
  }
  for(const x of [-186,-170,146,189])line(x,685,x,1110,'#ffffffaa',x===-186?13:4);
  band(1132,255,17);band(1152,273,70);
  for(let i=-6;i<=6;i++)stud(sin(i*.24)*259,1184+16*cos(i*.24),8);
  band(1220,285,15); band(1239,267,13);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    tube('M125 622 Q162 911 126 1194',14);
    stud(125,622,11);stud(126,1194,11);
    g.restore();
  }
  for(const y of [779,1017]){
    tube(`M-311 ${y} Q0 ${y+63} 311 ${y}`,8);
  }
  g.restore();
}

function distant(scene){
  seed=236;
  for(let i=0;i<3;i++){
    const horizon=scene===1?1378:1450;
    const edge=[];
    for(let x=0;x<=W;x+=2){
      const y=horizon-12+(40+i*23)*turbulence(x/189,i*19.5)-pow(abs(x-540)/550,3)*(180-i*51);
      edge.push([x,y]);
    }
    poly([...edge,[W,1510],[0,1510]],scene===2?22-i*8:103-34*i);
  }
}
function tide(scene,t,power){
  const calm=scene===1,night=scene===2,horizon=calm?1378:1450;
  seed=901;
  box(0,horizon,W,H-horizon,bands(0,horizon,0,H,night?[49,9,2]:[128,35,12,2]));
  for(let i=0;i<8300;i++){
    const z=rand(),x=rand(1180)-60;
    const y=horizon+z*z*(H-horizon),speed=t*2+x*.04+z*19;
    const shimmer=sin(speed*.28+rand(tau));
    const w=rand(38*z+8)*(1+shimmer*.28);
    const center=calm?540:night?334:808;
    const reflected=abs(x-center+dev(28+z*112)+noise(y*.034,t*.6)*55)<(calm?42:100)+z*66;
    const intensity=rand();
    const v=reflected && shimmer>-.32 ? intensity*185+134 : intensity*115*(1-z*.7);
    line(x,y,x+w,y+dev(3*z),(i%3?v:1)*(calm?power:1),.5+rand(1.5+3*z*z)+(reflected&&calm?2:0));
  }
}
function surf(night,t){
  seed=983;
  const start=night?1530:1600;
  for(let i=0;i<13;i++){
    const z=i/12,h=8+z*34+(night?22:0), y=start+z*(H-start);
    const phase=rand(40)+t*(.57+z*.6),freq=.006+rand(.006);
    const direction=rand(40);
    function swell(x){
      const a=x*freq+phase;
      return y+h*(.65*sin(a)+.37*sin(a*2.2+direction)+.93*noise(x/138+phase,i)+.21*turbulence(a*3,i));
    }
    const crest=[];
    for(let x=-2;x<W+5;x+=3)crest.push([x,swell(x)+dev(2)]);
    poly([...crest,[W,H+100],[0,H+100]],bands(0,y-h,0,y+h,[night?113:90,26,1]),2,2);
    for(let j=0;j<340;j++){
      const x=rand(W), l=rand(87)+6,dy=rand(40);
      line(x,swell(x)+dy,x+l,swell(x+l)+dy+dev(3),rand()<.64?1:rand(125),rand(2.4));
    }
    for(let j=0;j<550;j++){
      const x=rand(W),a=swell(x), f=sat((y-a)/h+.14);
      const visible=rand()<f;
      const l=rand(35),d=dev(6),ragged=dev(3),foam=150+rand(106),w=rand(4);
      const dx=rand(13),dy=rand()*rand(65),size=rand(4);
      if(!visible)continue;
      line(x,a+d,x+l,swell(x+l)+d+ragged,foam,w);
      box(x+dx+dy*.47,a-dy,size,size,228);
    }
  }
}
function rain(t){
  seed=181;
  g.globalAlpha=.45;
  for(let i=0;i<3800;i++){
    const y=(rand(1960)+t*742)%1960-75, x=(rand(1200)+1200-t*274)%1200;
    const h=rand(58);
    line(x,y,x-h*.37,y+h,rand(195),.4+rand(.9));
  }
  g.globalAlpha=1;
}

let pointerX=0,pointerY=0;
function render(time){
  const scene=Math.floor(time/4)%3,t=time%4,night=scene===2;
  const power=1+.1*cos(4*t)-.32*pointerY;
  const shift=night?pointerY*123+t*11:0;
  g.drawImage(layer('sky'+scene,()=>sky(scene,false)),0,shift-180,W,H+360);
  if(scene===0)sun(t,pointerX,pointerY);
  if(night)sweep(t,pointerX);
  g.drawImage(layer('shore'+scene,()=>distant(scene)),0,0);
  tide(scene,t,power);
  if(scene===1){
    g.save();
    g.translate(540,0);g.rotate(.028*sin(t*1.6)+.035*pointerX);g.translate(-540,0);
    g.drawImage(layer('lantern',lamp),0,0);
    g.globalAlpha=sat(.55*power);
    poly([[432,916],[527,899],[540,774],[552,899],[647,916],[552,933],[540,1055],[527,933]],'#fff5dd');
    g.globalAlpha=sat(power-.5);
    oval(540,916,38*power,76*power,'#fff9e9');
    g.globalAlpha=sat(1-power);
    path('M320 651 Q540 690 760 651 L796 912 L764 1134 Q540 1161 316 1134 L284 912Z',2);
    g.restore();
  }else{
    g.drawImage(layer('stack'+scene,()=>{tower(night);reef(night)}),0,0);
    surf(night,t);
    if(night)rain(t);
    star(night?715:360,night?810:579,.83+.22*cos(4*t));
  }
  print();
}
const target=parseFloat(new URLSearchParams(location.search).get('t'));
const frozen=Number.isFinite(target)&&target>=0?target:
  matchMedia('(prefers-reduced-motion: reduce)').matches?1.5:null;
let time=frozen??0, start=performance.now(), last=-100;
function animate(now){
  if(now-last>=50){
    time=((now-start)/1000+12)%12;
    render(time);last=now;
  }
  requestAnimationFrame(animate);
}
if(frozen===null)requestAnimationFrame(animate);
else render(time);
function next(){
  time=(Math.floor(time/4)*4+5.5)%12;
  start=performance.now()-time*1000;
  render(time);
}
canvas.addEventListener('pointermove',e=>{
  const r=canvas.getBoundingClientRect();
  pointerX=2*sat((e.clientX-r.left)/r.width)-1;
  pointerY=2*sat((e.clientY-r.top)/r.height)-1;
  if(frozen!==null)render(time);
});
canvas.addEventListener('click',next);
addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat){e.preventDefault();next()}
});
