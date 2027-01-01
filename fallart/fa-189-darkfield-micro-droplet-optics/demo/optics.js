(() => {
'use strict';
const canvas = document.querySelector('canvas');
const screen = canvas.getContext('2d', {alpha:false});
const W=1080, H=1920, {PI, sin, cos, abs, sqrt, exp, floor, max, min, pow} = Math;
const clamp = x => max(0,min(1,x));
const fract = x => x-floor(x);
const smooth = x => clamp(x)**2*(3-2*clamp(x));
const bell = x => exp(-x*x);
function random(seed) {
  return () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
}
function layer(w=W,h=H) {
  const a=document.createElement('canvas');
  a.width=w; a.height=h;
  return a.getContext('2d');
}
function stops(g,colors) {
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}
const linear=(c,x,y,u,v,...cols)=>stops(c.createLinearGradient(x,y,u,v),cols);
const radial=(c,x,y,r,...cols)=>stops(c.createRadialGradient(x,y,0,x,y,r),cols);
function oval(c,x,y,w,h,color,angle=0) {
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*PI);
  c.fillStyle=color; c.fill();
}
function stroke(c,path,color,width) {
  c.lineWidth=width; c.strokeStyle=color; c.stroke(path);
}
function line(c,x,y,u,v,color,width) {
  const p=new Path2D(); p.moveTo(x,y);p.lineTo(u,v);stroke(c,p,color,width);
}
function grain(c,strength) {
  const rng=random(112);
  const im=c.getImageData(0,0,c.canvas.width,c.canvas.height);
  const px=im.data;
  for(let i=0;i<px.length;i+=4) {
    const n=(rng()+rng()-1)*strength;
    px[i]+=n;px[i+1]+=n;px[i+2]+=n;
  }
  c.putImageData(im,0,0);
}

// Render strip lights, fine copper tracks and the inverted horizon in the
// curved surface once. The optical axis shifts from port to port.
const lenses=new Map();
function lens(view) {
  const c=layer(224,224),im=c.createImageData(224,224),rng=random(931);
  const data=im.data;
  for(let i=0;i<data.length;i+=4){
    const x=(i/4%224-111.5)/111,y=(floor(i/896)-111.5)/111;
    const d=Math.hypot(x,y);
    if(d>1)continue;
    const z=sqrt(1-d*d);
    const a=Math.atan2(y,x)+view*.14;
    const u=x+.15*view*z;
    const v=y+.15*u*u+.07*view*x+.018*sin(7*x);
    const stripe=pow(.5+.5*cos(90*u/(z+.42)+4*y),5);
    const amber=bell((d-.85)/.12)*(.7+.26*sin(3*a)+.16*cos(9*a))
      +bell((v-.51)/.15)*(.55+.42*stripe)+.6*bell((v+.69)/.14)*stripe;
    const edge=bell((d-.983)/.016)*(.52+.5*sin(5*a));
    const plane=.78*bell((v-.31)/.09)*bell((u+.01)/.58);
    const arc=bell((d-.803-.028*sin(7*a))/.045)*bell((a-1.81)/.66)
      +.89*bell((d-.947)/.016)*bell((a-1.36)/1.12);
    const panel=bell((d-.81)/.079)*bell((a+2.21)/.45)
      +bell((d-.88)/.028)*bell((a+.54)/.49);
    const hot=1.3*arc+panel*1.62+plane*.42+edge*.81;
    const n=(rng()+rng()-1)*9;
    const fade=.28+.42*d*cos(5*a+2*d);
    data[i]=9+207*amber+hot*273+fade*24+n;
    data[i+1]=3+96*amber+hot*232+plane*44+n;
    data[i+2]=5+6*amber+hot*152+plane*68+edge*66+n;
    data[i+3]=clamp((1-d)*111)*255;
  }
  c.putImageData(im,0,0);
  return c.canvas;
}
function bead(c,x,y,r,h,light=1) {
  const index=Math.round((x-540)/243);
  if(!lenses.has(index))lenses.set(index,lens(index*.45));
  c.save();c.translate(x,y);c.scale(r,h);
  c.rotate(.09*sin(y*.019+x));
  c.drawImage(lenses.get(index),-1,-1,2,2);
  c.globalAlpha*=light;
  oval(c,-.53,-.57,.155,.055,'#fff',-.69);
  oval(c,-.38,-.59,.042,.031,'#fff6cf');
  oval(c,.52,.6,.105,.027,'#fff7b8',-.69);
  oval(c,.63,.49,.031,.027,'#fff');
  oval(c,-.89,.04,.019,.18,'#ffb223',-.08);
  c.restore();
}
const nozzles=[54,297,540,783,1026];
function* printingBed() {
  const c=layer(),rng=random(704);
  c.fillStyle=linear(c,0,0,0,1180,'#040308','#06050a','#0b0910','#14111d','#39364a','#989ebc','#f5f9ff');
  c.fillRect(0,0,W,H);
  // Receding copper tracks, brushed steel and recessed ports.
  c.fillStyle=linear(c,0,0,0,490,'#1b1922','#050508','#0b090e','#060307','#281305','#0a0607');
  c.fillRect(0,0,W,484);
  for(let i=-95;i<=95;i++) {
    const x=540+i*10;
    line(c,x,354,540+i*6.9,484, i%7 ? '#e77c1855':'#ff971999',i%7?2:4);
  }
  for(let i=0;i<1400;i++){
    const x=rng()*W,y=rng()*362;
    line(c,x,y,x+rng()*640,y+2,rng()<.6?'#00000636':'#f0dbff09',rng()*1.5);
  }
  for(const y of [57,64,219,228,338,352,449,477]) {
    c.fillStyle=linear(c,0,y,0,y+7,'#010004','#ac948d66','#201913');
    c.fillRect(0,y,W,6);
  }
  for(let i=0;i<310;i++) {
    const x=rng()*W,y=80+290*sqrt(rng()),r=2+pow(rng(),4)*26;
    const water=linear(c,x,y-r,x,y+r,'#49322b','#100d16','#080811','#282232','#bfafc7');
    oval(c,x,y,r,r*.96,water);
    oval(c,x-r*.23,y+r*.79,r*.35,r*.06,'#fff2f9aa',.3);
  }
  nozzles.forEach((x,i)=>{
    const y=334;
    for(const [r,cols] of [
      [151,['#070409','#060509','#2a1f27','#08070c','#c06514']],
      [132,['#000003','#514452','#ecdfee','#352739','#09060b','#080306','#451701','#ffb134']],
      [103,['#0b090c','#010108','#221315','#c57115','#180504']],
      [81,['#efdfdf','#4b3241','#10080b','#060509','#b96e12']],
      [71,['#030104','#000003','#060104']]
    ]) {
      const h=r*.66;
      oval(c,x,y,r,h,linear(c,x-6,y-h,x+6,y+h,...cols));
    }
    for(let j=0;j<45;j++){
      const a=rng()*PI*2, r=83+rng()*54;
      oval(c,x+r*cos(a),y+r*.65*sin(a),rng()*2,1,'#fff5db5a');
    }
  });
  // Short crossed fibres lie in the paper plane, foreshortened towards the horizon.
  c.fillStyle=linear(c,0,1100,0,1920,'#edf3ff00','#e3e8f8','#c8cfe2','#a8b1ce','#8994b0');
  c.fillRect(0,1100,W,820);
  for(let i=0;i<81000;i++) {
    const z=rng(),y=1120+z*810,x=rng()*(W+90)-45;
    const dx=(3+48*rng())*(.4+z),dy=(rng()-.5)*dx*(.18+z);
    c.globalAlpha=(.02+.21*z)*rng();
    const p=new Path2D();
    p.moveTo(x,y);p.quadraticCurveTo(x+dx*.5,y+dy*.5+rng()*5-2,x+dx,y+dy);
    stroke(c,p,rng()<.51?'#fffffe':'#192841',.4+2*z*rng());
  }
  c.globalAlpha=1;
  grain(c,15);
  return c.canvas;
}
function print(c,bed,t,fx,fy) {
  c.drawImage(bed,0,0);
  const feed=t*4;
  for(let k=0;k<=14;k++) {
    const u=k+fract(feed),z=u/13;
    const y=1248+27*u+2.1*u*u;
    for(let j=-5;j<=5;j++) {
      const x=540+j*121.5*(1+.42*z);
      const m=k-floor(feed),rng=random(818+m*397+j*673);
      const size=.52+.48*cos((m+j)*.79)**2;
      if(abs(j)%2 && (m+j)%3)continue;
      const r=(41+21*z)*size*(.94+.06*sin(t*11+j+m))*smooth(u*1.65);
      if(r<.1)continue;
      c.save();c.translate(x,y);c.scale(r,r*(.26+.15*z));
      oval(c,0,0,1.12,1.13,'#71332024');
      const p=new Path2D();
      for(let n=0;n<74;n++) {
        const a=2*PI*n/74,l=.947+rng()*.096;
        p.lineTo(l*cos(a),l*sin(a));
      }
      c.fillStyle=radial(c,-.19,.07,1.1,'#090617f2','#170e1dec','#271523ed','#411d17e6','#422f2b54');
      c.fill(p);
      oval(c,-.2,-.66,.39,.048,'#ffdead75',-.14);
      c.restore();
    }
  }
  nozzles.forEach((x,i)=>{
    const phase=fract((t-1.5)*4+[.63,.16,.94,.43,.77][i]);
    const focus=bell((x-W*fx)/305);
    const h=57+25*cos(phase*PI*2)+17*focus;
    const y=344+h*.66;
    bead(c,x,y,68+11*focus,h,.63+.37*focus);
    for(let j=0;j<2;j++){
      const q=(phase+j)/2;
      const end=1248, v=q**1.18;
      const b=y+h*.54+(end-y-h*.54)*v;
      const sharpness=focus*bell((q-fy)/.26);
      const r=(19+9*focus)*(1+.19*sharpness)*(1-.18*q);
      c.globalAlpha=.79+.21*sharpness;
      const tail=min(b-y-h*.72,28+320*bell((q-.25)/.18)+22*(1+sin(i*6+q*21)));
      if(tail<0){c.globalAlpha=1;continue;}
      const jet=new Path2D();
      const neck=tail>=b-y-h*.73?7:1;
      jet.moveTo(x-neck,b-tail);
      jet.bezierCurveTo(x-5,b-tail*.68,x-1,b-r*1.6,x-r*.8,b-r*.62);
      jet.lineTo(x+r*.8,b-r*.62);
      jet.bezierCurveTo(x+1,b-r*1.6,x+4,b-tail*.66,x+neck,b-tail);
      c.fillStyle=linear(c,x-5,b,x+5,b,'#fa8c0b','#ffdf89','#150506','#070305','#ac4a02');
      c.fill(jet);
      bead(c,x,b,r,r*(1.02+.32*bell((q-.23)/.18)));
      if(b-tail>y+h+22) {
        bead(c,x+1,b-tail-10,5,8);
        bead(c,x-1,b-tail-29,2,3);
      }
      c.globalAlpha=1;
    }
    const hit=fract(phase+.045);
    if(hit<.56) {
      const v=hit/.56;
      c.globalAlpha=1-v;
      oval(c,x,1248,16+36*v,5+6*v,'#21121d');
      const spray=random(1829+i);
      for(let j=0;j<25;j++){
        const a=2*PI*j/25,dx=cos(a)*(24+v*77);
        const yy=1248+sin(a)*9-4*v*(1-v)*(6+61*spray());
        if(j%3===0){
          const root=x+dx*.54;
          const p=new Path2D();
          p.moveTo(root-7,1248);
          p.quadraticCurveTo(root+2,1243,x+dx,yy);
          p.quadraticCurveTo(root+5,1243,root+9,1248);
          c.fillStyle='#652809';c.fill(p);
        }
        const size=1+spray()*4;
        bead(c,x+dx,yy,size,size*1.2);
      }
      c.globalAlpha=1;
    }
  });
}

// Each fibre keeps its centreline so the travelling discharge follows every bend.
function spark(c,x,y,r,white) {
  c.save();c.translate(x,y);
  oval(c,0,0,r*4,r*4,radial(c,0,0,r*4,'#249cffc9','#005eff36','#0038ff09','#001eff00'));
  for(let i=0;i<4;i++){
    c.rotate(PI/4);
    const l=r*(i%2?1.97:3.94);
    const p=new Path2D();
    p.moveTo(-l,0);p.lineTo(0,-r*.19);p.lineTo(l,0);p.lineTo(0,r*.19);
    c.fillStyle=white?'#e1ffffca':'#28ceff99';c.fill(p);
  }
  oval(c,0,0,r*.52,r*.71,white?'#fff':'#31dfff');
  c.restore();
}
function* forest() {
  const c=layer(),rng=random(239),trees=[];
  c.fillStyle='#000209';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';c.lineCap='round';
  function branch(x,y,angle,len,w,power,depth) {
    const p=new Path2D();
    p.moveTo(x,y);
    for(let i=0;i<17;i++){
      angle=angle*.96+(rng()-.5)*.88;
      x+=len/17*sin(angle);y-=len/17*cos(angle);
      p.lineTo(x,y);
      if(rng()<.41)oval(c,x,y,rng()*1.9,.5+rng(), 'rgba(43,167,255,'+power*rng()+')');
      if(depth>0 && (i===5 || i===12)){
        branch(x,y,angle+(rng()<.5?1:-1)*(.5+rng()),len*(.35+.35*rng()),w*.69,power*.72,depth-1);
      }
    }
    stroke(c,p,'rgba(0,91,255,'+power*.32+')',w*2.5);
    stroke(c,p,'rgba(24,175,255,'+power+')',w);
    if(rng()<.15 && power>.15)spark(c,x,y,1+rng()*2,false);
  }
  for(let i=0;i<720;i++){
    if(i%48===0)yield;
    branch(rng()*W,rng()*H,6*rng()-3,45+rng()*245,.5+rng(),.025+.17*rng(),2);
  }
  for(let i=0;i<96;i++) {
    if(i%2===0)yield;
    const x0=rng()*1210-65;
    const x1=x0+(540-x0)*.16+(rng()-.5)*310;
    const y1=130+rng()*1260+125*cos(x1*.006);
    const a=rng()*6.28,b=rng()*6.28;
    const power=.08+.8*pow(rng(),2.4);
    const points=[],trunk=new Path2D();
    for(let j=0;j<=170;j++){
      const u=j/170;
      const x=x0+(x1-x0)*u+58*sin(a+u*4)+11*cos(u*13+b)+3*sin(36*u+b)+rng()*2;
      const y=1950-(1950-y1)*u;
      points.push([x,y]);trunk.lineTo(x,y);
      if(rng()<.035)branch(x,y,(rng()-.5)*2.2,90+170*rng(),.8,power*.59,2);
    }
    const [x,y]=points[170],r=7+11*rng();
    stroke(c,trunk,'rgba(0,54,255,'+power*.23+')',9);
    stroke(c,trunk,'rgba(0,116,255,'+power*.62+')',3.5);
    stroke(c,trunk,'rgba(47,198,255,'+power+')',1.6);
    for(let j=0;j<10;j++){
      const angle=(rng()-.5)*4.6;
      branch(x,y,angle,90+190*rng(),1.05+rng(),power*(.44+.52*rng()),3);
    }
    c.save();c.translate(x,y);c.rotate((rng()-.5)*.76);c.scale(r,r);
    const soma=new Path2D('M-.05 4 Q0 1 -1 .38 Q-.5 -.1 -2 -2 Q-.14 -.4 .12 -3.4 Q.18 -.3 2.4 -1.6 Q.8 0 1.8 .66 Q.1 .12 -.05 4');
    c.fillStyle='rgba(0,126,255,'+power+')';c.fill(soma);
    c.restore();
    if(power>.51)spark(c,x,y,r*.79,power>.79);
    trees.push({x,y,points,offset:rng(),power,r});
  }
  for(let i=0;i<87000;i++){
    if(i%6000===0)yield;
    c.fillStyle='rgba(40,153,255,'+pow(rng(),4)*.63+')';
    c.fillRect(rng()*W,rng()*H,rng()*1.9,rng()*2.8);
  }
  return {base:c.canvas,trees};
}
function discharge(c,{base,trees},t,fx,fy) {
  c.drawImage(base,0,0);
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  for(const {x,y,points,offset,power,r} of trees){
    const focus=bell((x-fx*W)/230)*bell((y-fy*H)/650);
    const phase=fract(.81*t+offset)*1.74;
    if(phase>1.28 || power+focus<.47)continue;
    const head=min(170,floor(phase*170));
    c.globalAlpha=clamp(power*.65+focus)*clamp((1.28-phase)/.28);
    for(let k=5;k>=0;k--){
      const p=new Path2D();
      for(let j=max(0,head-k*5-5);j<=head-k*5;j++)p.lineTo(...points[j]);
      stroke(c,p,'#009fff52',6);
      stroke(c,p,'#abffff',2.5-.37*k);
    }
    if(phase>=1)spark(c,x,y,r*(.91+focus*.41),true);
    else spark(c,...points[head],3+focus*4,true);
  }
  c.restore();
}

// Local coordinates follow a curved axis. The circular section narrows to a
// stalk with a cubic tangent match, letting each rib continue through the neck.
function* capsule(radius,amber) {
  const w=2*radius+6,h=6*radius,mid=w/2;
  const c=layer(w,h),gleam=layer(w,h),rng=random(amber?46:28);
  const image=c.createImageData(w,h),mask=gleam.createImageData(w,h);
  const px=image.data,light=mask.data;
  for(let j=0;j<h;j++) {
    if(j%48===0)yield;
    const v=(j-mid)/radius;
    if(v<=-1)continue;
    const stem=smooth((v-.7)/.7);
    const axis=stem*(.086*sin(v*2.7)+.035*cos(v*5.8))+.009*sin(v*9);
    let width=sqrt(max(0,1-v*v));
    if(v>.77){
      const s=clamp((v-.77)/.5);
      width=.638-.45*smooth(s)-.604*s*(1-s)**2+stem*(.013*cos(v*8)+.016*sin(v*3.2));
    }
    for(let i=max(0,floor(mid+(axis-width)*radius)-2);i<min(w,mid+(axis+width)*radius+2);i++) {
      const index=(i+w*j)*4;
      const u=((i-mid)/radius-axis)/width;
      if(abs(u)>1)continue;
      const z=sqrt(1-u*u),x=u*width;
      const noise=(rng()+rng()-1);
      const theta=Math.asin(u)+.113*sin(v*2.8)+.011*sin(14*v+u*6)
        +.004*sin(24*v+5*u)+.003*cos(81*v+14*u)+.0015*noise;
      const a=theta*53+sin(theta*6.3)*1.3+sin(14*theta+v*3)*.4;
      const rib=smooth((v+.55+.09*sin(theta*23)+.08*cos(theta*12))/.33);
      const spec=pow(.5+.5*cos(a),6);
      const vein=pow(.5+.5*cos(a+.98),12);
      const fine=pow(.5+.5*sin(3*a+sin(v*31+u*9)),8);
      const facets=rib*(.56+.44*sin(theta*14+5*v+sin(v*9+u*11)));
      const shadow=rib*(.48+.52*sin(a))*(.25+.21*sin(theta*7+v*2));
      const thickness=z*width;
      const rim=bell((z-.29)/.13)*(.32+.5*stem)+bell((z-.1)/.038)*.41;
      const fire=(.2+.8*bell((x+.35)/.72))*bell((v+.09)/.82);
      const transmit=stem*(.36+.46*z+.12*sin(v*7+u*3));
      const lit=(fire*(.45+.84*thickness)+transmit)*(1-shadow);
      const caustic=bell((z-.57+.1*sin(4*v))/.13)*(.52+.48*cos(6*v+u*4));
      const band=bell((v+.78+.45*x-.12*x*x)/.28)*smooth((thickness-.02)*4);
      const strip=bell((v+.85+.44*x)/.048)*bell((x+.11)/.32);
      const shine=(spec*.58+vein*.37+fine*.15)*facets*(.46+.53*stem+.46*caustic);
      const glass=stem*bell((abs(u)-.73)/.17)*(.46+.32*cos(a*1.2+v*4)+.19*sin(v*13));
      const reflection=band*.62+strip*.34+shine+rim*.84+glass*.65;
      const fleck=noise*(10+16*stem+21*shine);
      const red=17+lit*145+caustic*52+stem*51;
      const green=4+lit**2*(amber?77:13)+caustic*24+stem*47;
      const blue=13+17*(1-fire)+caustic*7;
      const inner=smooth(z*5);
      px[index]=inner*(red*(1-reflection*.67)+reflection*224-rim*102-glass*72)+fleck;
      px[index+1]=inner*(green*(1-reflection*.7)+reflection*240)+rim*42+fleck;
      px[index+2]=inner*(blue+reflection*235)+rim*71+glass*49+fleck;
      px[index+3]=255*clamp((1-abs(u))*width*radius);
      light[index]=205;light[index+1]=238;light[index+2]=255;
      light[index+3]=255*shine;
    }
  }
  c.putImageData(image,0,0);gleam.putImageData(mask,0,0);
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<4400;i++){
    const x=rng()*w,y=rng()*radius*2.08,r=.42+pow(rng(),7)*3.6;
    oval(c,x,y,r,r,'#27001447');
    oval(c,x-r*.23,y-r*.41,.58*r,.33*r,'#fffce975',-.46);
  }
  return {body:c.canvas,ribs:gleam.canvas,mid};
}
function* transmission() {
  const c=layer();
  c.fillStyle=radial(c,618,990,1270,'#00caf1','#00b4e6','#0089c1');
  c.fillRect(0,0,W,H);grain(c,6);
  return {base:c.canvas,small:yield* capsule(303,true),large:yield* capsule(389,false),sweep:layer(784,2334)};
}
function project(c,{base,small,large,sweep},t,fx,fy) {
  c.drawImage(base,0,0);
  function cast({body,ribs,mid},x,y,a,delay) {
    const angle=a+.026*sin(2.9*t+delay)+.13*(fx-.5);
    c.save();c.translate(x-65*(fx-.5)+14*cos(t*2+delay),y+38*(fy-.5)+6*sin(t*2+delay));
    c.rotate(angle);c.translate(-mid,-mid);
    c.drawImage(body,0,0);
    const pos=fract(t*.41+delay)*2100-270;
    sweep.globalCompositeOperation='copy';
    sweep.drawImage(ribs,0,0);
    sweep.globalCompositeOperation='source-in';
    sweep.fillStyle=linear(sweep,0,pos-260,135,pos+260,'#fff0','#fff','#fff0');
    sweep.fillRect(0,0,body.width,body.height);
    c.globalCompositeOperation='lighter';
    c.drawImage(sweep.canvas,0,0);
    c.restore();
  }
  cast(small,149,241,.29,.38);
  cast(large,676,906,.59,0);
}

const seek=parseFloat(new URLSearchParams(location.search).get('t'));
const fixed=Number.isFinite(seek) && seek>=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const still=fixed || reduced;
const scenes=[[printingBed,print],[forest,discharge],[transmission,project]];
// Build the next field in small batches during playback. A seek or an early
// click completes the requested field synchronously, in the same seed order.
const cache=[],jobs=[];
function prepareScene(index) {
  if(cache[index])return true;
  jobs[index] ??= scenes[index][0]();
  const step=jobs[index].next();
  if(step.done)cache[index]=step.value;
  return step.done;
}
let fx=.5,fy=.5,start,ready=false,running=false;
let offset=0;
function render(now) {
  const t=fixed?seek%12:reduced?1.5:(max(0,now-start)/1000+offset)%12;
  const index=floor(t/4);
  while(!prepareScene(index)) { /* finish before presenting */ }
  scenes[index][1](screen,cache[index],t,fx,fy);
  if(!still && index<2)prepareScene(index+1);
}
function frame(now) {
  if(ready)render(now);
  requestAnimationFrame(frame);
}
function resize() {
  const {width,height}=canvas.getBoundingClientRect();
  const wasReady=ready;
  ready=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0;
  if(!ready)return;
  const scale=min(1.5,width*devicePixelRatio/W,height*devicePixelRatio/H);
  const w=Math.round(W*scale),h=Math.round(H*scale);
  if(!(w>0&&h>0)){ready=false;return;}
  if(wasReady && canvas.width===w && canvas.height===h)return;
  canvas.width=w;canvas.height=h;
  screen.setTransform(w/W,0,0,h/H,0,0);
  start ??= performance.now();
  render(performance.now());
  if(!still && !running){running=true;requestAnimationFrame(frame);}
}
canvas.addEventListener('pointermove',e=>{
  if(still||!ready)return;
  const box=canvas.getBoundingClientRect();
  fx=clamp((e.clientX-box.left)/box.width);fy=clamp((e.clientY-box.top)/box.height);
});
canvas.addEventListener('click',()=>{
  if(still||!ready)return;
  const now=performance.now();
  offset=(floor(((now-start)/1000+offset)/4)+1)*4%12;
  start=now;
});
window.addEventListener('resize',resize);
if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(resize);
  observer.observe(document.documentElement);
  observer.observe(canvas);
}
resize();
})();
