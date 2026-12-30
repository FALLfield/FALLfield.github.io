(() => {
'use strict';
const canvas = document.querySelector('canvas');
const screen = canvas.getContext('2d', {alpha:false});
const {abs, sin, cos, sqrt, floor, PI, min, max, exp, pow} = Math;
const tau = PI * 2;
const clamp = t => min(1,max(0,t));
const smooth = a => (a=clamp(a),a*a*(3-2*a));
function random(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
}
const rng = random(76);
const field = Float32Array.from({length:65536},()=>rng()*2-1);
function noise(x,y) {
  let i=floor(x), j=floor(y), u=smooth(x-i), v=smooth(y-j);
  let a=(j&255)<<8, b=((j+1)&255)<<8, l=i&255, r=(i+1)&255;
  return (field[a+l]*(1-u)+field[a+r]*u)*(1-v)+(field[b+l]*(1-u)+field[b+r]*u)*v;
}
function layer(w,h) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function raster(w,h,shader) {
  const c=layer(w,h), pixels=c.createImageData(w,h), data=pixels.data;
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=4) {
    shader(x,y,data,i);
  }
  c.putImageData(pixels,0,0);
  return c.canvas;
}
function ramp(g,colors) {
  colors.forEach((c,i)=>Array.isArray(c)?g.addColorStop(...c):g.addColorStop(i/(colors.length-1),c));
  return g;
}
function line(c,x,y,X,Y,...colors) {
  return ramp(c.createLinearGradient(x,y,X,Y),colors);
}
function fill(c,style,x,y,w,h) {
  c.fillStyle=style; c.fillRect(x,y,w,h);
}
function path(points) {
  const p=new Path2D();
  points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));
  p.closePath();
  return p;
}
function shape(c,p,color) { c.fillStyle=color; c.fill(p); }
function circle(x,y,r) {
  const p=new Path2D(); p.arc(x,y,r,0,tau); return p;
}
function edge(c,p,width,color) { c.strokeStyle=color; c.lineWidth=width; c.stroke(p); }
function glow(c,x,y,w,h,color) {
  c.save(); c.translate(x,y); c.scale(w,h);
  fill(c,ramp(c.createRadialGradient(0,0,0,0,0,1),[color,'transparent']),-1,-1,2,2);
  c.restore();
}
const maps=new Map();
function cached(key,build) {
  if(!maps.has(key)) maps.set(key,build());
  return maps.get(key);
}

// A single board has long fibres, arched growth rings and short open pores.
function timber() {
  const rand=random(908);
  return raster(1280,1680,(x,y,d,i)=>{
    const bend=14*noise(x*.005,y*.0012)+3*noise(x*.02,y*.003)+.7*noise(x*.07,y*.01);
    const u=x+bend+8*sin(y*.0021);
    const a=((u+140)%530)-265, b=y-550+230*sin(x*.004);
    const radius=sqrt(a*a+.038*b*b+230);
    const ring=radius*.17+2.7*noise(u*.012,y*.003)+.3*noise(u*.08,y*.018);
    const v=u+3.7*sin(ring*.67)+.6*noise(u*.25,y*.13);
    const pore=noise(v*.44,y*.082);
    const fibre=noise(v*.73,y*.013);
    const grain=29*noise(u*.008,y*.0009)+14*noise(u*.038,y*.002)
      +13*noise(v*.143,y*.007)+17*fibre + 18*pore
      -54*clamp((pore+.25*fibre-.38)*2.1)
      +9*sin(ring)-18*pow(.5+.5*cos(ring),10)+24*(rand()-.5);
    d[i]=d[i+1]=d[i+2]=128+grain; d[i+3]=255;
  });
}
function grit() {
  const rand=random(35);
  return raster(512,512,(x,y,d,i)=>{
    const f=rand()+rand()-1;
    d[i]=d[i+1]=d[i+2]=128+f*92+40*noise(x*.34,y*.54)+14*noise(x*.067,y*.07);
    d[i+3]=255;
  });
}
function rough(c,opacity,x,y,w,h) {
  c.save(); c.globalCompositeOperation='overlay'; c.globalAlpha=opacity;
  fill(c,c.createPattern(cached('grit',grit),'repeat'),x,y,w,h);
  c.restore();
}
const fabric=[
  [[34,0,5],[109,0,13],[210,5,32],[255,45,61],[255,171,161]],
  [[73,21,6],[165,54,8],[242,104,22],[255,161,77],[255,224,178]],
  [[19,2,41],[51,5,98],[92,16,165],[153,65,217],[238,181,255]]
];
function rgb(d,i,colors,t) {
  const k=clamp(t)*(colors.length-1.0001), a=floor(k), f=k-a;
  for(let j=0;j<3;j++) d[i+j]=colors[a][j]*(1-f)+colors[a+1][j]*f;
  d[i+3]=255;
}

// Trace each vertical cut through a rounded cushion. The yarn wraps over its lip.
const R=430, H=900, eye=450, radius=174, wing=224, depth=220;
function* weave(shot,m,tilt) {
  const rand=random(812), factor=shot===1?2:1.35;
  const w=Math.ceil(876*factor), h=Math.ceil(610*factor);
  const c=layer(w,h), img=c.createImageData(w,h), d=img.data;
  const light=fabric[m], rise=shot===0?165:183;
  for(let X=0;X<w;X++) {
    if(X%72===0) yield;
    const x=X/factor-438, u=x/R, su=sqrt(max(0,1-u*u));
    if(abs(x)>R+2) continue;
    const wide=sqrt(max(0,R*R-x*x));
    const top=-rise-tilt*wide*.76-12*su+102*(1-su)**2;
    const end=wide*tilt+2;
    const turn=top+1.31*wide*tilt;
    const arcY=max(top+4,turn);
    for(let Y=max(0,floor((top+386)*factor));Y<min(h,(end+392)*factor);Y++){
      const y=Y/factor-390;
      const bend=clamp((y-arcY)/(end-arcY));
      const edgeDist=min(y-top,end-y,(R-abs(x))*.9);
      const t=clamp((y-top)/(end-top));
      const wrap=clamp((t-.06)*1.37);
      const a=x+.09*x*wrap+.12*x*wrap*wrap+1.8*noise(x*.032,y*.021);
      const b=y-tilt*wide*.88+14*u*u+24*(1-sqrt(1-u*u*.99))*wrap+14*sqrt(bend);
      const warp=a*.155+noise(x*.052,y*.049)*.21;
      const weft=b*.175+noise(x*.098,y*.087)*.23;
      const stitch=cos(PI*warp)*cos(PI*weft);
      const thread=.045*sin(tau*warp+.6*sin(PI*weft))+.046*cos(tau*weft+.9*cos(PI*warp))
        +.078*stitch+.068*noise(warp, weft);
      const fuzz=rand()+rand()-1;
      if(edgeDist+fuzz*2.8<0) continue;
      const nap=thread+.164*fuzz+.035*noise(x*.06,y*.1)+.027*sin(weft*5*PI+warp);
      let tone=shot===0
        ?.035+.73*pow(1-bend,2.1)+.16*u*u+.18*smooth((t-.83)*6)+.14*exp(-((u-.55)**2)*9)*(1-t)
        :.3+.45*(1-sqrt(bend))-.13*u+.09*u*u+.06*sin(7*u+2*t);
      tone+=.11*exp(-max(0,edgeDist)*.19)+.028*noise(x*.017,y*.032);
      rgb(d,(Y*w+X)*4,light,tone+nap*(shot===0?.45+.83*tone:1));
    }
  }
  c.putImageData(img,0,0);
  return c.canvas;
}

// Ripples and swept coloured striae use different correlation lengths.
function ripple() {
  const rand=random(333);
  return raster(840,840,(x,y,d,i)=>{
    const p=x*.027, q=y*.022;
    const a=p+1.5*noise(p*.32,q*.21)+.29*noise(q,p);
    const b=q+.84*noise(q*.46,p*.31)+.18*noise(p*2,q);
    const fold=3*a+b*2+6*noise(a*.4,b*.32)+noise(a*2,b*1.3);
    const w=noise(a*3,b*2);
    const v=132+42*noise(a*.55,b*.31)+42*sin(fold)+16*sin(fold*2.2)
      +48*pow(.5+.5*cos(fold*1.83),13)+26*w+17*noise(x*.32,y*.25)
      +21*(rand()-.5)+(rand()>.994?rand()*190-115:0);
    d[i]=d[i+1]=d[i+2]=v; d[i+3]=255;
  });
}
const palettes=[
  [['#ffe2ae','#fff9df','#e78d43'],['#930017','#ff172a','#fa4110'],['#ff6800','#ffbe1e','#fff09a'],['#51001e','#b10022','#ed001d']],
  [['#a8bab2','#fffefa','#ffeed1'],['#cb4600','#ffa10a','#ffe787'],['#004633','#00aa6e','#ade64a'],['#f96807','#ffc43d','#ffedc4']],
  [['#adb8ef','#faffff','#dcf6ff'],['#28087e','#7411cb','#eb99ff'],['#000f70','#164dff','#74dfff'],['#360d74','#bc58ef','#ffc8f9']]
];
function glass(m) {
  const c=layer(840,840), rand=random(12);
  c.translate(420,420); c.scale(2.32,2.32); c.clip(circle(0,0,radius));
  const panes=[];
  function tile(p,k) {
    const a=rand()*tau, r=75+65*rand(), x=cos(a)*r,y=sin(a)*r;
    panes.push({p,paint:line(c,-x,-y,x,y,...palettes[m][k])});
  }
  function polar(r,a) { return [r*cos(a),r*sin(a)]; }
  tile(circle(0,0,179),0);
  if(m===0) {
    for(let i=0;i<12;i++) {
      const a=i*PI/6, b=a+PI/12, f=polar(i%2?126:169,a);
      const l=polar(84,a-PI/12), r=polar(84,b);
      tile(path([l,polar(206,a-PI/12),polar(206,b),r]),i%3?0:2);
      tile(path([l,f,r,[0,0]]),i%2?2:1);
    }
    tile(circle(0,0,91),2);
    tile(circle(0,0,75),1);
    tile(circle(-17,-7,55),3);
  } else if(m===1) {
    for(let i=0;i<8;i++) {
      const a=i*PI/4,b=a+PI/4;
      const l=polar(82,a), r=polar(82,b), tip=polar(i%2?144:172,(a+b)/2);
      tile(path([l,polar(210,a),polar(210,b),r]),i%3===1?2:0);
      tile(path([l,tip,r]),i%2?2:3);
      tile(path([l,r,[0,0]]),i%2?1:3);
    }
    tile(path([[0,-112],[63,0],[0,112],[-63,0]]),1);
    tile(path([[0,-112],[63,0],[0,112],[22,0]]),3);
    tile(path([[-63,0],[0,112],[0,38]]),2);
  } else {
    for(let i=0;i<12;i++) {
      const a=i*PI/6, b=a+PI/6;
      tile(path([[0,0],polar(210,a),polar(210,b)]),0);
      const p=new Path2D();
      p.moveTo(0,0); p.lineTo(...polar(102,a));
      p.bezierCurveTo(...polar(169,a),...polar(169,b),...polar(102,b));
      p.closePath(); tile(p,i%2?1:2);
      tile(path([polar(102,a),polar(62,(a+b)/2),polar(102,b),[0,0]]),i%2?3:0);
    }
    tile(circle(0,0,43),1); tile(circle(0,0,26),2);
  }
  c.lineJoin='round';
  for(const {p,paint} of panes) {
    shape(c,p,paint);
    c.save(); c.translate(.65,1);
    edge(c,p,7,'#17090568'); c.restore();
    edge(c,p,5.3,'#0c090b');
    c.save(); c.translate(-.55,-.55);
    edge(c,p,2.25,'#565559'); c.restore();
    edge(c,p,1.3,'#1d1a1d');
  }
  c.save(); c.globalCompositeOperation='overlay';
  c.drawImage(cached('ripple',ripple),-181,-181,362,362);
  c.restore();
  for(let i=0;i<750;i++){
    const x=342*rand()-171,y=342*rand()-171,r=.14+rand()**6*.84;
    shape(c,circle(x,y,r),'#21131959');
    shape(c,circle(x+.22,y+.24,r*.7),'#fffde5ab');
  }

  edge(c,circle(0,0,radius),10,'#130d0e');
  return c.canvas;
}
function glassMap(m) {return cached('glass'+m,()=>glass(m));}
function aperture(c,shot,m) {
  c.save(); c.translate(0,-eye);
  const hole=circle(0,0,radius+9);
  edge(c,hole,7,'#18070670');
  edge(c,hole,4,line(c,-125,-135,110,130,'#180905','#4a2113','#efb082'));
  shape(c,hole,line(c,0,-180,0,185,'#130903','#7e442b','#ffcb91'));
  c.clip(hole);
  const offset=[-10,-5,0][shot];
  c.drawImage(glassMap(m),offset-181,-185,362,362);
  edge(c,circle(offset,-4,radius-2),3,line(c,-120,-120,120,120,'#ffedd6','#1a1516','#ffeabf'));
  c.restore();
}

const cameras=[
  {angle:.51,tilt:.354,x:457,y:1212,scale:.943},
  {angle:.218,tilt:.104,x:537,y:1826,scale:1.64},
  {angle:0,tilt:.092,x:540,y:1600,scale:1.132}
];
function view(shot) {
  const {angle,tilt,x,y,scale}=cameras[shot];
  const A=cos(angle), B=sin(angle), C=sqrt(1-tilt*tilt);
  return {A,B,C,tilt,x,y,scale,point:(u,z,h=0)=>[A*u+B*z,tilt*(A*z-B*u)-h*C]};
}
// Spread the next shot's fabric across frames, keeping a single animation clock.
const looms=new Map();
function pillow(shot,m,finish) {
  const key=shot*3+m;
  if(!looms.has(key)) looms.set(key,weave(shot,m,cameras[shot].tilt));
  const loom=looms.get(key);
  let part;
  do { part=loom.next(); } while(finish&&!part.done);
  if(part.done) looms.delete(key);
  return part.value;
}
const boards=[
  ['#743115','#be6432','#f09e52','#ffca83'],
  ['#29120a','#67341d','#99542c','#bd8566'],
  ['#20100c','#542c1e','#7c492f','#a67757']
];
function buildFrame(shot,m,cloth=pillow(shot,m,true)) {
  const {A,B,C,tilt,point}=view(shot);
  const factor=shot===1?2:1.32, c=layer(900*factor,1440*factor);
  c.scale(factor,factor); c.translate(450,1280);
  const oak=cached('timber',timber), [dark,mid,lit,pale]=boards[m];
  function panel(x,z,w,side,kind,grainStart) {
    c.save();
    c.transform(side?B:A,side?tilt*A:-tilt*B,0,C,...point(x,z));
    const left=-.55, top=-H-1;
    let colors;
    if(kind==='core') colors=[dark,mid,lit,mid,dark];
    if(kind==='outside') colors=shot===0?[pale,'#fff2c5',pale,lit]:[lit,pale,mid];
    if(kind==='inside') colors=['#100502',mid,lit,mid];
    if(kind==='edge') colors=[lit,pale,lit,mid];
    fill(c,line(c,0,0,w,0,...colors),left,top,w+1.1,H+1);
    c.save(); c.globalCompositeOperation='overlay'; c.globalAlpha=shot===0?.93:1;
    c.drawImage(oak,grainStart,0,w*1.68,1680,left,top,w+1.1,H+1);
    c.restore();
    fill(c,line(c,0,-H,0,0,'#0c0101e0',[.26,'#11010046'],[.63,'#2c000000'],[.91,'#41140617'],'#17050389'),0,top,w,H+1);
    if(kind==='outside' && shot===0) {
      shape(c,path([[0,-H],[w,-H],[w,-H*.31]]),'#532004b8');
    }
    if(kind==='core') {
      fill(c,line(c,0,0,w,0,'#170501ba',[.12,'#1a000020'],[.72,'transparent'],'#140400c9'),0,-H,w,H);
      c.save(); c.translate(wing,0); aperture(c,shot,m); c.restore();
    }
    if(kind==='edge') {
      fill(c,'#fff2bc8a',0,-H,1.25,H);
      fill(c,'#11060360',w-1.4,-H,1.4,H);
      for(const y of [-790,-126]){
        fill(c,'#14050065',8,y,37,17);
        c.globalAlpha=.63;
        fill(c,mid,9,y+1,35,15);
        c.globalAlpha=1;
        fill(c,'#ffc89973',9,y+16,36,1);
      }
    }
    fill(c,'#1a08066b',0,-3,w,3);
    c.restore();
  }
  panel(-wing,0,2*wing,false,'core',295);
  panel(wing,0,depth,true,'inside',722);
  panel(wing,depth,54,false,'edge',695);
  if(B>0) panel(-wing-54,-depth,depth*2,true,'outside',112);
  panel(-wing-54,depth,54,false,'edge',182);
  c.translate(0,-H*C);
  const r=425;
  c.save();
  const rim=new Path2D();
  rim.ellipse(0,0,r,r*tilt,0,0,PI);
  rim.ellipse(0,-42,r,r*tilt,0,PI,0,true);
  rim.closePath();
  shape(c,rim,line(c,-r,0,r,0,pale,dark,mid,dark,lit));
  c.clip(rim);
  c.save(); c.globalCompositeOperation='overlay'; c.rotate(1.95);
  c.drawImage(oak,-450,-750,900,1500); c.restore();
  edge(c,rim,5,line(c,-r,0,r,0,'#fffbce','#f6be8f8a','#381209'));
  const seam=new Path2D();
  seam.ellipse(0,-38,r,r*tilt,0,0,PI);
  edge(c,seam,12,'#1e02038a');
  c.restore();
  c.drawImage(cloth,-438,-429,876,610);
  return c.canvas;
}

function room(shot) {
  const c=layer(2160,2180);
  c.translate(540,130);
  if(shot===0) {
    fill(c,line(c,70,945,1270,1900,'#ffedc8','#ffeac4','#fbdba2','#d49a60'),-540,-130,2160,2180);
    c.save();
    c.transform(1,.154,-.072,1,0,655);
    fill(c,line(c,-200,-600,1020,-220,'#7d3d27','#e69868','#9d5535','#612d1f'),-750,-1200,2780,1200);
    // A slatted oak screen breaks the lit wall into narrow intervals.
    fill(c,'#432017',-520,-950,945,790);
    for(let x=-520;x<426;x+=28){
      fill(c,line(c,x,0,x+24,0,'#ffc58b','#b96c45','#9a4f2c','#522113'),x,-950,22,790);
    }
    fill(c,line(c,423,0,502,0,'#f9b87f','#7c3920','#ad5e39'),423,-1000,79,850);
    fill(c,line(c,0,-171,0,-139,'#603020','#f0a970','#a95836','#763922'),-640,-173,2650,36);
    fill(c,line(c,0,-138,0,0,'#ab6441','#8f482c','#441e15','#220c08'),-650,-138,2690,138);
    fill(c,'#230c098a',-650,0,2640,16);
    fill(c,line(c,0,0,0,100,'#34100ace','#6c2f1240','transparent'),-650,0,2640,107);
    fill(c,line(c,0,-640,0,0,'#faac8133','#3a080840'),-650,-940,2700,940);
    c.restore();
    shape(c,path([[-540,266],[1619,1040],[1620,-130],[-540,-130]]),'#30120f38');
    shape(c,path([[-540,346],[1620,1110],[1620,1260],[-540,506]]),'#4d1b116b');
    shape(c,path([[-540,1400],[1620,2200],[-540,2200]]),'#7c321637');
    glow(c,124,1213,790,530,'#fffece95');
    rough(c,.16,-540,-130,2160,2180);
    c.save(); c.transform(1,.154,0,.76,0,675);
    rough(c,.54,-540,0,2160,2100);
    c.restore();
  } else {
    fill(c,line(c,0,80,1250,1400,'#fffdfa','#f8f6f0','#e8e3dd','#d0cbc6'),-540,-130,2160,2180);
    fill(c,line(c,20,1230,1230,1660,'#fffefa','#f3efeb','#dad4d0'),-540,1360,2160,730);
    glow(c,950,1060,470,670,'#493c3535');
    rough(c,.31,-540,-130,2160,2180);
  }
  return c.canvas;
}
function source(shot,m) {
  return cached('beam'+shot+m,()=>{
    const c=layer(580,580);
    c.translate(290,290); c.scale(1.25,1.25);
    c.filter='blur(16px) brightness(150%) saturate(200%)';
    c.drawImage(glassMap(m),-190,-190,380,380);
    c.filter='blur(3px) brightness(142%) saturate(200%)';
    c.globalAlpha=.84;
    c.drawImage(glassMap(m),-181,-181,362,362);
    c.filter='none';
    c.globalCompositeOperation='source-atop'; c.globalAlpha=.13;
    c.drawImage(glassMap(m),-181,-181,362,362);
    return c.canvas;
  });
}
function cast(c,shot,m,cam,dx,dy) {
  const {A,B,tilt,point}=cam;
  c.save();
  if(shot===0) {
    const mask=new Path2D();
    function shadow(x,z,w,d) {
      const p=point(x,z), q=point(x+w,z+d);
      mask.addPath(path([p,q,[q[0]+dx*H,q[1]+dy*H],[p[0]+dx*H,p[1]+dy*H]]));
    }
    shadow(-wing-54,0,(wing+54)*2,0);
    for(const x of [-wing-54,wing]){
      for(const z of [-depth,depth]) shadow(x,z,54,0);
      for(const u of [x,x+54]) {
        if(B*dy>A*tilt*dx) shadow(u,-depth,0,depth*2);
        else shadow(u,depth,0,-depth*2);
      }
    }
    // The entire crown occludes light from its base to the lip.
    for(let i=0;i<=8;i++){
      const h=H+i*23;
      const r=R-i*i*1.15;
      const p=new Path2D();
      p.ellipse(dx*h,dy*h,r,r*tilt,0,0,tau);
      mask.addPath(p);
    }
    c.shadowColor='#30160ef0'; c.shadowBlur=9;
    shape(c,mask,line(c,-60,0,635,585,'#290b05','#301209','#1e0c08','#311813'));
    c.shadowBlur=0;
    c.save();
    c.transform(A,-B*tilt,-dx,-dy,eye*dx,eye*dy);
    c.globalCompositeOperation='screen';
    c.drawImage(source(shot,m),-232,-232,464,464);
    c.restore();
  } else {
    c.save(); c.transform(1,0,.98+dx,.25,0,0);
    glow(c,35,0,490,320,'#26130891');
    c.restore();
    glow(c,dx*220,36,375,64,'#55383152');
    if(shot===2){
      c.save(); c.globalAlpha=.18;
      c.transform(.86,0,-dx,-dy,eye*dx,eye*dy);
      c.drawImage(source(shot,m),-232,-232,464,464);
      c.restore();
    }
  }
  glow(c,0,0,405,141,shot===0?'#1a0705ee':'#1a0906b3');
  for(const x of [-251,251]){
    const [X,Y]=point(x,0);
    c.save(); c.translate(X,Y);
    c.rotate(Math.atan2(A*tilt,B));
    glow(c,0,0,depth*Math.hypot(A*tilt,B)*1.5,56,'#110603ce');
    c.restore();
    const [u,v]=point(x,depth);
    glow(c,u,v,52,10,'#150503ac');
  }
  c.restore();
}

let sunX=0,sunY=0,swap=0;
function stage(c,shot,t) {
  const m=(shot+swap)%3, cam=view(shot);
  const {x,y,scale,tilt,point,A,B,C}=cam;
  const swing=sin((t-1.5)*1.22), lift=sin((t-1.5)*1.52);
  const dx=shot===0?(.756+.115*swing+.31*sunX)*(1+.14*sunY):.28*swing+.45*sunX;
  const dy=shot===0?.727+.095*lift+.23*sunY:.19+.045*lift+.09*sunY;
  const zoom=1+[.036,.077,.036][shot]*sin((t-2)*.94);
  c.save();
  c.translate(540,950); c.scale(zoom,zoom); c.translate(-540,-950);
  const bg=cached('room'+shot,()=>room(shot));
  const pad=max(1080,.5*canvas.width/c.getTransform().a);
  const height=max(1090,.5*canvas.height/c.getTransform().a+10);
  c.drawImage(bg,540-pad,960-height,pad*2,height*2);
  c.translate(x,y); c.scale(scale,scale);
  cast(c,shot,m,cam,dx,dy);
  c.drawImage(cached('frame'+shot+m,()=>buildFrame(shot,m)),-450,-1280,900,1440);
  const shift=110*(swing+sunX);
  c.save();
  c.transform(A,-tilt*B,0,C,...point(0,0,eye));
  c.clip(circle(0,0,radius));
  c.beginPath(); c.rect(-wing+B*depth/A,-radius,2*wing,2*radius); c.clip();
  c.globalCompositeOperation='screen';
  const u=shift*1.72-93;
  fill(c,line(c,u-115,-50,u+112,35,'transparent','#fff8d606','#ffffff58','#fff4c00b','transparent'),-190,-190,380,380);
  glow(c,-102+shift*.4,126+lift*25,76,44,'#fff8d873');
  c.restore();
  c.globalCompositeOperation='lighter';
  const colors=['#ff4819','#ffa41b','#614fff'];
  for(const side of [-1,1]){
    c.save();
    c.transform(A,-B*tilt,0,C,...point(side*(wing+2),side===1?depth*.65:depth,eye-91+lift*70+sunY*82));
    const bright=clamp(.54+side*(.36*swing+.31*sunX));
    c.globalAlpha=bright*(shot===0?.42:.58);
    glow(c,0,0,shot===0?61:41,158,colors[m]);
    glow(c,4,-31,24,66,['#ffdf88','#aaffb4','#f2adff'][m]);
    c.restore();
  }
  c.restore();
}
const query=parseFloat(new URLSearchParams(location.search).get('t'));
const fixed=Number.isFinite(query)&&query>=0 ? query :
  matchMedia('(prefers-reduced-motion: reduce)').matches?1.5:null;
let start, rafStarted=false, ready=false, painted=false;
function draw(time) {
  const t=time%12, shot=floor(t/4), local=t%4;
  const w=canvas.width,h=canvas.height;
  const s=min(h/1920,w/1050);
  screen.setTransform(s,0,0,s,w/2-540*s,h/2-960*s);

  stage(screen,shot,local);
  if(local>3.62){
    screen.save();
    const fraction=smooth((local-3.62)/.38);
    const r=Math.hypot(w,h)/s*.51*fraction;
    screen.clip(circle(540,960,r));
    stage(screen,(shot+1)%3,local-4);
    screen.restore();
  }
  rough(screen,.225,540-w/(2*s),960-h/(2*s),w/s,h/s);
}
function animate(now) {
  if(ready) {
    const time=max(0,(now-start)/1000);
    draw(time);
    const next=(floor(time/4)+1)%3, m=(next+swap)%3;
    const key='frame'+next+m;
    if(!maps.has(key)) {
      if(!maps.has('room'+next)) cached('room'+next,()=>room(next));
      else {
        const cloth=pillow(next,m,false);
        if(cloth) maps.set(key,buildFrame(next,m,cloth));
      }
    }
  }
  requestAnimationFrame(animate);
}
function size() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  ready=Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0;
  if(!ready) return;
  const ratio=min(2,devicePixelRatio||1);
  const W=Math.round(w*ratio), L=Math.round(h*ratio);
  if(painted&&canvas.width===W&&canvas.height===L) return;
  painted=true;
  canvas.width=W; canvas.height=L;
  draw(fixed??(start===undefined?0:(performance.now()-start)/1000));
  if(!rafStarted&&fixed===null) {
    rafStarted=true;
    start=performance.now();
    requestAnimationFrame(animate);
  }
}
function cycle() {
  swap=(swap+1)%3;
  if(ready&&fixed!==null) draw(fixed);
}
canvas.addEventListener('pointermove',event=>{
  if(!ready) return;
  sunX=2*event.clientX/canvas.clientWidth-1;
  sunY=2*event.clientY/canvas.clientHeight-1;
  if(fixed!==null) draw(fixed);
});
canvas.addEventListener('click',cycle);
window.addEventListener('keydown',event=>{
  if(event.code==='Space'&&!event.repeat) {event.preventDefault();cycle();}
});
window.addEventListener('resize',size);
if(typeof ResizeObserver !== 'undefined'){
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
size();
})();
