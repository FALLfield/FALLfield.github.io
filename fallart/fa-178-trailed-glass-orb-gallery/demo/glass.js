(() => {
'use strict';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d',{alpha:false});
const {sin,cos,sqrt,PI,abs,floor,exp,min,max}=Math, tau=2*PI;
const query=parseFloat(new URLSearchParams(location.search).get('t'));
const still=Number.isFinite(query)&&query>=0 ? query :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
let W=0,H=0,film,start,rafStarted=false,lx=0,ly=0,aimX=0,aimY=0,pulse=-10;
const clamp=x=>min(1,max(0,x));
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function surface(n) {
  const el=document.createElement('canvas');
  el.width=el.height=n;
  return el.getContext('2d');
}
function grad(g,colors) {
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}
function oval(d,x,y,w,h,col,a=0) {
  d.fillStyle=col;
  d.beginPath(); d.ellipse(x,y,w,h,a,0,tau); d.fill();
}
function line(d,x,y,u,v,width,col) {
  d.strokeStyle=col; d.lineWidth=width;
  d.beginPath(); d.moveTo(x,y); d.lineTo(u,v); d.stroke();
}
function poly(points,col) {
  c.fillStyle=col;
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath(); c.fill();
}
function glint(d,x,y,r,intensity=1) {
  d.save(); d.globalAlpha*=intensity;
  const g=grad(d.createRadialGradient(x,y,0,x,y,r),['#fff','#fffb','#fff4','#fff1','#fff0']);
  oval(d,x,y,r,r,g);
  oval(d,x,y,r*.24,r*.175,'white',.35);
  d.restore();
}

// Glass cane colours, from the transparent ground to the opaque inclusions.
const cane=[
  '061041 002d99 0055eb 0692bd eee9d9 ff5538 901421',
  '3b0639 921253 fe5222 ffa51a ffe096 db3079 600743',
  '003443 026875 00cbb3 6de5bf fff7cb 175cae 1d1f61',
  '68132b b23242 ff8173 ffa88d fff4e7 ffce1b e94327',
  '180c43 3f148c 6c38e9 ba9cf8 fef4ff d3389b 361772',
  '441737 cc5221 ff9310 ffd81d fff9be f40e32 b90f56',
  '24456b 558ad4 8cc4fa cbe9ee fffadc fb7557 f54f74',
  '032327 00663c 1dad34 89da31 fffDB6 f7b812 ed5521',
  '0c0e21 141530 23334e 3b8da1 cffefe 7f9cd2 233576',
  '552456 964487 eb88bf f3bada fffada e5422f 941d42',
  '283f58 8a97a6 b6d4dc e2f8fa fffefa e5b377 3c666b',
  '4c040d 9b0820 f53516 ff562c fff3a9 6c0448 300821'
];
const wires=['33ffc0','ffbe00','ff503e','97eeff','ff97bb','5734be','c4ff47','17377d','fff4db','18b8ee'];
const rgb=h=>[0,2,4].map(k=>parseInt(h.slice(k,k+2),16));
const dice=random(5341), map=Float32Array.from({length:65536},()=>dice());
const hash=(x,y)=>map[(x+257*y)&65535];
function noise(x,y) {
  const i=floor(x), j=floor(y);
  let a=x-i,b=y-j;
  a*=a*(3-2*a); b*=b*(3-2*b);
  return ((1-a)*hash(i,j)+a*hash(i+1,j))*(1-b)+((1-a)*hash(i,j+1)+a*hash(i+1,j+1))*b;
}
function bubble(d,x,y,r) {
  const g=grad(d.createRadialGradient(x-r*.13,y-r*.18,0,x,y,r*1.1),
    ['#fffffd08','#ffffff0a','#220a3714','#2e083f35','#fff9ce99','#340620b3']);
  oval(d,x,y,r,r,g);
  for(const [rad,a,b,w,color] of [[.98,0,tau,.033,'#1206279e'],[.9,3.5,5,.057,'#fff9'],[.76,.6,2.3,.033,'#fff9dbbb']]) {
    d.beginPath(); d.arc(x,y,r*rad,a,b);
    d.lineWidth=w*r; d.strokeStyle=color; d.stroke();
  }
  oval(d,x-.39*r,y-.6*r,r*.19,r*.095,'#ffffffeb',-.52);
  glint(d,x+r*.33,y+r*.75,r*.29);
}
function* marble(n,id,palette) {
  const d=surface(n), im=d.createImageData(n,n), px=im.data, rng=random(218+id);
  const [dark,blue,mid,sea,milk,rust,red]=cane[palette].split(' ').map(rgb);
  // A cut through a folded bundle. Each entry marks a change of glass along the section.
  const stops=[[0,dark],[.085,blue],[.11,sea],[.12,blue],[.28,mid],[.365,dark],
    [.38,milk],[.4,sea],[.425,blue],[.49,sea],[.55,milk],[.575,milk],[.6,rust],
    [.68,red],[.703,rust],[.72,milk],[.745,blue],[.85,mid],[.955,blue],[1,dark]];
  const ramp=[];
  for(let j=0,i=0;j<2048;j++) {
    const f=j/2048;
    while(stops[i+1][0]<f)i++;
    const [a,u]=stops[i], [b,v]=stops[i+1];
    ramp.push(u.map((k,l)=>k+(v[l]-k)*(f-a)/(b-a)));
  }
  const s=id*17.3+15, angle=id ? id*1.85-.62 : -.37, ca=cos(angle), sa=sin(angle);
  const freq=id===1?1.12:id===0?1.55:.52+.39*(id%4), thick=id===1?.08:.29;
  for(let j=0;j<n;j++) {
    if(j%16===0)yield;
    for(let i=0;i<n;i++) {
      const x=(2*i+1)/n-1,y=(2*j+1)/n-1,r2=x*x+y*y;
      if(r2>1)continue;
      const z=sqrt(1-r2), l=1.37-.61*z;
      const u=(x*ca-y*sa)*l, v=(y*ca+x*sa)*l;
      const a=noise(2*u+s,v*2), b=noise(4*u,4*v+s);
      const h=v+.21*sin(3*u+2.4*v+s)+.46*(a-.5)+.1*(b-.5);
      const k=h+.18*sin(h*6+2*u+s)+.029*noise(9*u,14*h+s);
      const f=k*freq+.06*sin(13*h+4*u+s)+.016*noise(24*u,52*h);
      const base=ramp[floor(2048*f)&2047];
      // Stretched frit cells, with a meniscus and narrow dark line around each inclusion.
      const U=u*7+2*a,V=23*h+3*b, X=floor(U), Y=floor(V);
      let best=10,chip=0;
      for(let row=Y-1;row<=Y+1;row++)for(let col=X-1;col<=X+1;col++){
        const p=col+id*37,q=row+57;
        const dx=U-col-.12-.76*hash(p,q),dy=V-row-.12-.76*hash(p+83,q);
        const dist=dx*dx+dy*dy;
        if(dist<best){best=dist;chip=hash(p,q+129)}
      }
      const inclusion=chip<.27?rust:chip<.5?sea:chip<.73?mid:milk;
      const edge=thick*(.3+chip)-best;
      const weight=clamp(edge*17)*clamp((a+.55*b-.48)*2.8)*.88;
      const stria=.033*sin(407*f+3*b)+.017*sin(676*h+5*a);
      const shade=(.86+.22*z+stria+.12*(a-.5))*(1-.26*exp(-abs(edge)*45)*weight);
      const foil=(abs(f*1.7-Math.round(f*1.7))<.032 && noise(111*u,125*v)>.55)||rng()<.0015;
      const off=4*(j*n+i), grit=(rng()-.5)*6;
      for(let m=0;m<3;m++) {
        const value=(base[m]+(inclusion[m]-base[m])*weight)*shade+grit;
        px[off+m]=foil?[255,192+45*b,75+70*a][m]:value;
      }
      px[off+3]=255;
    }
  }
  d.putImageData(im,0,0);
  d.translate(n/2,n/2); d.scale(n/2,n/2);
  for(let i=0;i<(id<2?360:16);i++) {
    const a=rng()*tau,r=sqrt(rng())*.96;
    bubble(d,r*cos(a),r*sin(a),.001+rng()**6*.013);
  }
  if(id===1)for(const [x,y,r] of [[.33,-.43,.167],[.53,-.39,.052],[.11,-.43,.029],[-.21,.14,.115],[-.32,.045,.03],[.31,.55,.063]])bubble(d,x,y,r);
  return d.canvas;
}

// Wind the glass on a spherical mandrel. The last turn folds back into a clasp.
function paths(id) {
  const curves=[];
  const turns=id===0 ? [[-.43,-.45,.32],[-.43,.23,.32],[1.14,.26,-.43],[-.43,.69,.32]] :
    id===1 ? [[.35,-.52,-.26],[.35,.17,-.26],[-.96,-.12,.35],[.35,.58,-.26]] :
    [[id*.83,-.43,sin(id)*.48],[id*.83,.25,sin(id)*.48],[id*.83+1.38,.08,cos(id)*.49]];
  turns.forEach(([rot,lat,tilt],j)=>{
    const points=[], count=id<2?440:120;
    for(let i=0;i<=count;i++) {
      const a=i*tau/count, winding=sin(a*2+j+id);
      const fold=exp(-((a-2.5)**2)/.065), phase=14*(a-2.5);
      const clasp=(j<2?fold*(j?1:-1):0);
      const b=lat+.045*winding+.012*sin(5*a+id+j)+clasp*.081*cos(phase);
      const R=1.023+j*.008+.009*cos(5*a+id)+.027*abs(clasp)*(1+sin(phase));
      const u=cos(b)*cos(a),v=sin(b),w=cos(b)*sin(a);
      const y=v*cos(tilt)-w*sin(tilt);
      const r=(id<2?.056:.044+.022*(.5+.5*sin(id*4)))*(1+.065*sin(4*a+id)+.029*cos(9*a+j)+.17*abs(clasp));
      points.push({x:R*(u*cos(rot)-y*sin(rot)),y:R*(u*sin(rot)+y*cos(rot)),z:R*(v*sin(tilt)+w*cos(tilt)),r});
    }
    curves.push(points);
  });
  return curves;
}

// Orthographic ray intersections with swept circular cross sections.
// Keep the front hit and the signed transverse coordinate for the spun filaments.
function* trails(n,curves,color) {
  const d=surface(n), im=d.createImageData(n,n), px=im.data;
  const depth=new Float32Array(n*n).fill(-2), width=new Float32Array(n*n);
  const light=new Float32Array(n*n), side=new Float32Array(n*n);
  const S=n/2.4;
  for(const curve of curves)for(let i=1;i<curve.length;i++) {
    if(i%64===0)yield;
    const p=curve[i-1], q=curve[i], X=n/2+p.x*S, Y=n/2+p.y*S;
    const dx=(q.x-p.x)*S,dy=(q.y-p.y)*S,dz=(q.z-p.z)*S,r=p.r*S;
    const len=sqrt(dx*dx+dy*dy), len2=len*len+dz*dz;
    const x0=max(0,floor(X+min(0,dx)-r)),x1=min(n,X+max(0,dx)+r+1);
    const y0=max(0,floor(Y+min(0,dy)-r)),y1=min(n,Y+max(0,dy)+r+1);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++) {
      const u=x+.5-X,v=y+.5-Y, dot=u*dx+v*dy, cross=(v*dx-u*dy)/len;
      const t=clamp((dot+dz*len*sqrt(max(0,(r*r-cross*cross)/len2)))/(len*len));
      const h2=r*r-(u-dx*t)**2-(v-dy*t)**2;
      if(h2<=0)continue;
      const h=sqrt(h2), z=p.z+(dz*t+h)/S,k=y*n+x;
      if(z<=depth[k])continue;
      if((x+.5-n/2)**2+(y+.5-n/2)**2<S*S*(1-max(0,z)**2))continue;
      depth[k]=z;
      width[k]=cross/r;
      light[k]=(.84*h-.32*(u-dx*t)-.44*(v-dy*t))/r;
      side[k]=h/r;
    }
  }
  const base=rgb(color);
  for(let k=0;k<n*n;k++) {
    if(k%65536===0)yield;
    if(depth[k]<=-2)continue;
    const a=width[k], b=side[k], z=depth[k], l=light[k];
    const f=a+.026*sin(13*z+5*a)+.008*sin(33*z+8*a);
    const fibre=1-.32*exp(-abs(f-.55)*85)-.21*exp(-abs(f+.37)*130)
      -.28*exp(-abs(f+.72)*68)-.25*exp(-abs(f-.8)*95)+.033*sin(f*55+z*4);
    const body=(.43+.5*clamp(l*1.6)+.11*b)*fibre*(.72+.28*clamp(z*3+.2))
      *(1-.34*exp(-abs(f+.79)*44)-.27*exp(-abs(f-.35)*79));
    const shine=.065*clamp(l)+.27*exp(-abs(f+.55)*21)+.44*exp(-abs(f-.67)*90)
      +.31*exp(-abs(f+.86)*75)+.27*exp(-abs(f-.29)*55)
      +.54*clamp(l)**190+.58*(1-b)**5;
    for(let m=0;m<3;m++)px[4*k+m]=base[m]*body+shine*(255-base[m]*body*.6);
    px[4*k+3]=255;
  }
  d.putImageData(im,0,0);
  return d.canvas;
}
const series=[
  [0,0],[1,1],
  [2,6],[11,8],[4,3],[3,1],[7,0],[0,2],[6,5],
  [10,8],[0,9],[5,4],[11,1],[9,0],[6,2],[8,3],
  [7,1],[2,2],[5,7],[4,6],[3,9],[0,8],[1,5]
];
const cache=[],jobs=[];
function* bake(id) {
  const [palette,wire]=series[id], large=id<2;
  const curves=paths(id), tone='#'+cane[palette].split(' ')[2];
  const adjacent=id===11||id===13;
  const core=yield* marble(large?1024:adjacent?336:160,id,palette);
  const tubes=yield* trails(large?1320:adjacent?400:200,curves,wires[wire]);
  const fronts=curves.map(curve=>{
    const path=new Path2D();
    for(const p of curve)if(p.z>0)path.lineTo(p.x,p.y);else path.moveTo(p.x,p.y);
    return path;
  });
  cache[id]={core,tubes,curves,fronts,tone};
}
// Serve a seek synchronously. During playback prepare the next camera in small slices.
function specimen(id) {
  if(!cache[id]) {
    const job=jobs[id]??=bake(id);
    while(!job.next().done) { /* drain */ }
  }
  return cache[id];
}
let next=1;
function prepare() {
  const deadline=performance.now()+3;
  while(next<series.length && performance.now()<deadline){
    if(next===12||cache[next]){next++;continue}
    const job=jobs[next]??=bake(next);
    if(job.next().done)next++;
  }
}
function optics(big,t) {
  const x=-.32+lx*.24+.045*sin(t*1.5), y=-.47+ly*.21+.023*cos(t*1.6);
  const g=c.createRadialGradient(x,y,.03,x*.24,y*.24,1.2);
  [[0,'#ecf6ff60'],[.34,'#c0deff1d'],[.6,'#07174522'],[.79,'#05072a94'],[1,'#15245508']]
    .forEach(([v,color])=>g.addColorStop(v,color));
  oval(c,0,0,1,1,g);
  const edge=c.createRadialGradient(0,0,.78,0,0,1);
  [[0,'#fff0'],[.48,'#eefaff20'],[.68,'#daeaff6e'],[.71,'#40519166'],[.78,'#04183f6b'],
    [.92,'#c7edff64'],[.95,'#fff9'],[1,'#030d30aa']].forEach(([v,color])=>edge.addColorStop(v,color));
  oval(c,0,0,1,1,edge);
  c.save();
  c.translate(x,y);c.rotate(-.43+lx*.25);
  for(let j=0;j<2;j++)for(let i=-1;i<2;i++) {
    const X=i*.15,Y=j*.124;
    c.fillStyle=j?'#f9ffff33':'#f9ffff60';
    c.beginPath();
    c.moveTo(X,Y+.1*X*X);c.lineTo(X+.141,Y+.1*(X+.141)**2);
    c.lineTo(X+.122,Y+.112);c.lineTo(X-.012,Y+.112);c.fill();
  }
  c.restore();
  for(const [a,b,r] of [[.16,.19,.076],[-.058,.16,.041],[.37,.25,.046],[.028,.18,.023],[-.18,.077,.021]]) {
    glint(c,x+a,y+b,big?r:r*2.1);
  }
  if(big) {
    for(const [rad,from,to,weight,col] of [[.89,-1.09,-.19,.045,'#ffffff42'],[.915,-.92,-.07,.006,'#ffffffbd'],
      [.955,2.64,3.86,.019,'#fffd'],[.937,2.75,3.68,.004,'white'],[.868,.37,1.58,.012,'#bef6ff7a']]){
      c.beginPath(); c.arc(0,0,rad,from+lx*.1,to+lx*.1);c.lineWidth=weight;c.strokeStyle=col;c.stroke();
    }
  }
}
function orb(x,y,r,id,t,age) {
  const {core,tubes,curves,fronts,tone}=specimen(id),big=id<2;
  c.save();c.translate(x,y);c.scale(r,r);
  c.save(); c.rotate((big?.145:.09)*sin(t*.93+id));
  c.drawImage(core,-1,-1,2,2); c.restore();
  c.save(); c.beginPath();c.arc(0,0,1,0,tau);c.clip();
  c.save(); c.rotate(.026*sin(1.45*t+id));c.translate(.036-lx*.05,.067-ly*.038);
  for(const path of fronts) {
    c.lineWidth=.13;c.strokeStyle='#0908214a';c.stroke(path);
    c.lineWidth=.105;c.strokeStyle='#03092b48';c.stroke(path);
    c.lineWidth=.024;c.strokeStyle=tone+'59';c.stroke(path);
  }
  c.restore();
  optics(big,t);
  if(age>=0 && age<1.3) {
    c.strokeStyle='rgba(255,255,255,'+(.6*(1-age/1.3))+')';
    for(let j=0;j<3;j++) {
      c.beginPath();c.arc(.07,.02,max(0,age*1.44-j*.085),0,tau);
      c.lineWidth=.016/(1+j);c.stroke();
    }
  }
  c.restore();
  c.save(); c.rotate(.026*sin(1.45*t+id));
  c.drawImage(tubes,-1.2,-1.2,2.4,2.4);
  curves.forEach((curve,j)=>{
    const a=.28+.155*sin(t*1.5+j*4+id)+lx*.05;
    const p=curve[floor(a*curve.length)];
    glint(c,p.x,p.y,big?.036:.081);
    if(age>=0&&age<1.3)for(let m=0;m<22;m++){
      const k=floor(((age/1.3+j*.18+1-m*.004)%1)*(curve.length-1)),p=curve[k];
      if(p.z>0||p.x*p.x+p.y*p.y>1)glint(c,p.x,p.y,.105*(1-m/23),1-age/1.3);
    }
  });
  c.restore();c.restore();
}

function room(t) {
  const x=W*(.35+lx*.22)+W*.07*sin(t*.7);
  c.fillStyle=grad(c.createRadialGradient(x,H*.38,0,x,H*.46,max(H,W)*.78),
    ['#ffffff','#f7f8fd','#e0e3e9','#c4c9d1','#a9aeba']);
  c.fillRect(0,0,W,H);
  for(const u of [.115,.897]){
    line(c,W*u,0,W*u,H,2,'#17274609');
    line(c,W*u+2,0,W*u+2,H,2,'#ffffff55');
  }
}
// Concentrated light at the cusps of the refracted rays.
function caustic(x,y,r,angle,tone,t) {
  c.save(); c.translate(x,y);c.rotate(angle);c.scale(r,r*.42);
  const rand=random(72+parseInt(tone.slice(1),16));
  oval(c,0,0,1,.72,grad(c.createRadialGradient(0,0,0,0,0,1),[tone+'70',tone+'37',tone+'00']));
  for(let j=0;j<28;j++){
    const offset=.07*sin(t+j)+.48*rand(), a=rand()*tau, twist=rand()*.7;
    c.beginPath();
    for(let i=0;i<=50;i++){
      const q=a+i*.043, p=-2*q+t*.17+twist+.27*sin(q*4+twist);
      c.lineTo((1-offset)*cos(q)+.28*cos(p),(.8-offset)*sin(q)-.3*sin(p));
    }
    c.strokeStyle=j%3===0?tone+'65':'#ffffff9b';
    c.lineWidth=.003+rand()**3*.031;c.stroke();
  }
  c.restore();
}
function plinth(x,y,r,t,tone) {
  const top=y-r*.4,front=y+.41*r,left=x-r*1.11,right=x+r*1.11;
  const back=x-.86*r, end=x+.86*r;
  const g=grad(c.createLinearGradient(0,top,0,front),['#8595a456','#f7faff77','#d0dbe3ac','#ffffffcf']);
  poly([[back,top],[end,top],[right,front],[left,front]],g);
  for(const [u,v,a,b] of [[back,top,end,top],[back,top,left,front],[end,top,right,front]]) {
    line(c,u,v,a,b,r*.018,'#697c8377');line(c,u,v+r*.012,a,b+r*.012,r*.006,'#fff');
  }
  c.fillStyle=grad(c.createLinearGradient(left,0,right,0),['#60748a68','#eef7ffd0','#acbbcb70','#fff9','#798d9b77']);
  c.fillRect(left,front,right-left,H);
  for(const a of [left,right,back,end]){
    line(c,a,front,a,H,6,'#58728254');line(c,a+4,front,a+4,H,3,'#fff9');
  }
  for(const [v,w,col] of [[0,.025,'#57697190'],[.007,.007,'white'],[.047,.024,'#8caaada6'],[.059,.006,'white'],[.065,.004,'#526168']])
    line(c,left,front+r*v,right,front+r*v,w*r,col);
  const sx=x+(.23-lx*.29)*r;
  oval(c,sx,y,.75*r,.19*r,'#18234645',-.06);
  oval(c,x,y,r*.62,r*.139,grad(c.createRadialGradient(x,y,0,x,y,r*.63),['#0f172dce','#32487850','#21568300']));
  caustic(sx,y+.05*r,r*.55,-.08,tone,t);
  caustic(x-r*.38+lx*.16*r,y+.043*r,r*.32,.11,'#13c9ce',t);
  const {core,tubes}=specimen(t<4?0:1);
  c.save();
  c.beginPath();c.rect(left,y,right-left,front-y);c.clip();
  c.translate(x,y);c.scale(r,-r*.61);c.globalAlpha=.22;
  c.save();c.translate(0,-1);c.rotate(.145*sin(t*.93+(t<4?0:1)));c.drawImage(core,-1,-1,2,2);c.restore();
  c.drawImage(tubes,-1.2,-2.2,2.4,2.4);c.restore();
  const neck=grad(c.createLinearGradient(x-r*.24,0,x+r*.24,0),['#23334c80','#fff',tone+'b0','#12152c83',tone+'7a','white','#516173']);
  c.fillStyle=neck;c.fillRect(x-r*.24,y-.16*r,.48*r,r*.16);
  oval(c,x,y,r*.24,r*.024,neck);
}
function heroRadius(t,id) {
  return min(W*(id?.502:.435),H*(id?.437:.395))*(1+.034*sin((t-1.5)*1.5));
}
function closeup(t,age) {
  const id=t<4?0:1;
  const r=heroRadius(t,id);
  const x=W*.5,y=H*.49-.025*r;
  const tone=id?'#ff7e06':'#145dff';
  const sx=x+r*(.55-lx*.53+.12*cos(t*1.3)),sy=y+r*(.43-ly*.24);
  oval(c,sx,sy,r*.99,r*1.18,'#24293723',-.32);
  oval(c,sx+r*.055,sy,r*.97,r*1.16,'#28334a12',-.32);
  plinth(x,y+1.06*r,r,t,tone);
  orb(x,y,r,id,t,age);
}

// Light from two ceiling spots passes through each shelf onto the plaster.
function floorboards(y) {
  const rand=random(724),size=max(W/12,H/32);
  c.save(); c.beginPath();c.rect(0,y,W,H-y);c.clip();
  c.translate(W*.5,y);c.transform(1,0,-.36,.52,0,0);
  for(let j=0;j<(H-y)*2/size+1;j++) for(let i=-8;i<14;i++){
    const x=i*size,z=j*size;
    c.save();c.translate(x+size/2,z+size/2);
    if((i+j)%2)c.rotate(PI/2);
    c.translate(-size/2,-size/2);
    for(let k=0;k<3;k++) {
      const top=k*size/3;
      c.fillStyle='hsl('+(17+rand()*10)+' 43% '+(36+rand()*17)+'%)';
      c.fillRect(0,top,size+.5,size/3+.5);
      for(let b=0;b<12;b++) {
        const v=top+rand()*size/3;
        line(c,0,v,size,v+rand()*1.7,.6+rand()*1.4,b%2?'#30130819':'#ffdfaa18');
      }
      line(c,0,top,size,top,.7,'#361c1744');
    }
    c.restore();
  }
  c.restore();
  c.fillStyle=grad(c.createLinearGradient(0,y,0,H),['#210e164d','#f9dfd738','#ffe0cc09']);
  c.fillRect(0,y,W,H-y);
  for(const [v,col] of [[-9,'#fff'],[-5,'#adb0b4'],[-2,'#49454a']])line(c,0,y+v,W,y+v,4,col);
}
const joints=[.042,.307,.693,.958];
function shelf(y,unit) {
  const depth=unit*.34;
  for(let i=0;i<3;i++) {
    const l=W*joints[i],r=W*(joints[i+1]-.004);
    const a=l+(W*.5-l)*.048,b=r+(W*.5-r)*.048;
    poly([[a,y-depth],[b,y-depth],[r,y],[l,y]],'#d1f0ec3d');
    for(const [x,v,u,w] of [[a,y-depth,b,y-depth],[a,y-depth,l,y],[b,y-depth,r,y]]){
      line(c,x,v,u,w,unit*.021,'#39585288');line(c,x,v-1,u,w-1,unit*.008,'#fff');
    }
    for(const x of [l+unit*.12,r-unit*.12]) {
      c.fillStyle='#546163';c.fillRect(x-unit*.039,y-unit*.048,unit*.078,unit*.104);
      line(c,x,y-unit*.041,x,y+unit*.04,unit*.025,'#fff');
    }
    for(const [offset,w,col] of [[0,.049,'#153934'],[-.013,.015,'#67ddbd'],[.003,.008,'#bafff1'],[.027,.01,'white']]){
      line(c,l,y+unit*offset,r,y+unit*offset,unit*w,col);
    }
    poly([[l,y],[l+unit*.68,y],[l+unit*.35,y+.052*unit],[l,y+.052*unit]],'#ffffff71');
  }
}
function gallery(t,age) {
  const unit=min(W*.13,H*.254),r=unit*.405;
  const step=min(H*.239,W*.315),floorY=H*.891;
  const spots=[];
  for(let row=0;row<3;row++)for(let col=0;col<7;col++){
    const id=row===1&&col===3?1:2+row*7+col, x=W*.5+(col-3)*W*.128;
    const y=H*.472+(row-1)*step;
    spots.push({id,x,y,r:r*(1+.068*sin(id*7.7))});
  }
  const focus=spots[10],u=clamp((t-7.74)/.97),travel=u*u*(3-2*u);
  const zoom=(heroRadius(t,1)/focus.r)**(1-travel);
  c.save();
  c.translate(W*.5,(H*.49-.025*heroRadius(t,1))*(1-travel)+(focus.y-focus.r*1.07)*travel);
  c.scale(zoom,zoom);c.translate(-focus.x,-focus.y+focus.r*1.07);
  floorboards(floorY);
  c.save();c.beginPath();c.rect(0,0,W,floorY-10);c.clip();
  for(const {id,x,y,r} of spots) {
    const {tone}=specimen(id);
    const dx=r*(.53-lx*.83+.29*cos(t*1.6+id*.29));
    const dy=r*(2.03-ly*.54+.12*sin(t*1.7));
    const a=-.25+.32*lx+sin(id)*.18;
    oval(c,x+dx,y+dy,r*.99,r*(1.62+.23*sin(id)),'#30333d26',a);
    c.save();c.translate(x+dx,y+dy);c.rotate(a);c.scale(r,1.61*r);
    c.globalAlpha=.09;c.drawImage(specimen(id).tubes,-1.2,-1.2,2.4,2.4);c.restore();
    oval(c,x-.7*dx,y+dy*.82,r*1.04,r*1.52,'#3b435011',-a);
    caustic(x+dx,y+dy*1.07,r*(.68+.2*cos(id)),a+id*1.2,tone,t+id);
  }
  c.restore();
  for(const {id,x,r} of spots){
    if(id>=16){
      c.save();c.globalAlpha=.18;
      c.translate(x,floorY+H*.085);c.scale(r*.88,-H*.075);
      c.drawImage(specimen(id).core,-1,-1,2,2);c.restore();
    }
  }
  for(let i=0;i<3;i++){
    for(const u of [joints[i],joints[i+1]-.004]) {
      line(c,u*W,0,u*W,H*.472+step,1.3,'#50546174');
      line(c,u*W+1.5,0,u*W+1.5,H*.472+step,1.1,'#fffd');
    }
    const y=H*.472+(i-1)*step;
    line(c,W*.062,y+unit*.55,W*.956,y+unit*.55,unit*.04,'#4c525929');
    shelf(y,unit);
  }
  for(const {id,x,y,r} of spots) {
    oval(c,x,y-.059*unit,r*.86,r*.132,'#0a292a52');
    c.save();c.globalAlpha=.39;
    c.translate(x,y-unit*.08);c.scale(r,-r*.036);
    c.drawImage(specimen(id).core,-1,-2,2,2);c.restore();
    orb(x,y-r*1.07,r,id,t,age);
  }
  c.restore();
}
function draw(time) {
  const t=time%12;
  room(t);
  if(t<7.74)closeup(t,time-pulse);
  else gallery(t,time-pulse);
  c.globalAlpha=.042;c.globalCompositeOperation='overlay';c.fillStyle=film;c.fillRect(0,0,W,H);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
function visible() {
  return W>0&&H>0&&innerWidth>0&&innerHeight>0&&canvas.clientWidth>0&&canvas.clientHeight>0;
}
function frame(now) {
  if(visible()) {
    lx+=(aimX-lx)*.16;ly+=(aimY-ly)*.16;
    draw(max(0,(now-start)/1000));
    if(next<series.length)prepare();
  }
  requestAnimationFrame(frame);
}
function resize() {
  const {width:w,height:h}=canvas.getBoundingClientRect();
  if(![w,h,innerWidth,innerHeight].every(v=>Number.isFinite(v)&&v>0)){
    W=H=0;
    return;
  }
  const scale=min(devicePixelRatio,2,2400/max(w,h));
  const width=Math.ceil(w*scale),height=Math.ceil(h*scale);
  if(W===width&&H===height)return;
  W=canvas.width=width;H=canvas.height=height;
  if(!film){
    const d=surface(197), im=d.createImageData(197,197),rand=random(157);
    for(let i=0;i<im.data.length;i+=4){
      im.data[i]=im.data[i+1]=im.data[i+2]=rand()*255;
      im.data[i+3]=255;
    }
    d.putImageData(im,0,0);film=c.createPattern(d.canvas,'repeat');
  }
  draw(still??(start===undefined?0:(performance.now()-start)/1000));
  start??=performance.now();
  if(still===null&&!rafStarted){rafStarted=true;requestAnimationFrame(frame)}
}
window.addEventListener('resize',resize);
if(typeof ResizeObserver !== 'undefined'){
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
canvas.addEventListener('pointermove',e=>{
  if(!visible())return;
  aimX=e.clientX/innerWidth*2-1;aimY=e.clientY/innerHeight*2-1;
  if(still!==null){lx=aimX;ly=aimY;draw(still)}
});
function fire() {
  if(!visible())return;
  pulse=still===null?(performance.now()-start)/1000:still-.32;
  if(still!==null)draw(still);
}
canvas.addEventListener('click',fire);
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();fire()}});
resize();
})();
