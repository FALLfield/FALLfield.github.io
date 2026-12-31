(() => {
'use strict';
const W = 1080, H = 1920, tau = Math.PI * 2;
const {sin, cos, abs, min, max, floor, hypot} = Math;
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const plate = () => {
  const sheet = document.createElement('canvas');
  sheet.width = W;
  sheet.height = H;
  return sheet.getContext('2d');
};
let seed;
function rand() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}
const vary = a => (rand() * 2 - 1) * a;
const pick = a => a[floor(rand() * a.length)];
const mix = (a,b,k) => [a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k];
const distance = (a,b) => hypot(a[0]-b[0],a[1]-b[1]);
const pigments = {
  r:'c9220e e73914 b7170c f14b13 da210e e23210',
  m:'9e1012 a71910 7d1417 c12a17 971720',
  p:'c90924 e21932 dc0e28 ce1528 e52025 c51622',
  o:'fc8d15 fc6314 f9ac1b df470c',
  y:'ffda14 ffd900 ffc00c ffee46 f5bc05',
  w:'f3ecdc fff8e5 e8dfcf faf5e6 f5eddd',
  s:'d3a870 e7bd88 e8ceb1 db9a6b',
  n:'0c1e2c 101d27 071827 192b38 0c273c',
  b:'123e76 12538c 082f62 112767 081e4f 08437b',
  c:'1587ad 1b65aa 0c5e9a 1685ad 0d549c',
  g:'14826a 065c51 2c8e69 187d65 0fa07a',
  t:'2abda7 008e94 148e9f 4cc7b1 27ac99',
  l:'95a632 688030 6f8e3e a8b64d 485f2b',
  i:'5998c7 478ac2 78b7da 356da7 538cba'
};
let act, pieces, mortar;
function path(points) {
  const shape = new Path2D();
  for (const [x,y] of points) shape.lineTo(x,y);
  shape.closePath();
  return shape;
}
// Lay a bed of mortar before cutting the tesserae. Later courses can cover earlier ones.
function bed(points, width=3) {
  if (act===2) return;
  const shape=path(points);
  mortar.fill(shape);
  mortar.lineWidth=width;
  mortar.stroke(shape);
  pieces.push({points, base:true});
}
function shard(poly, color, gap, rib=null) {
  const [x,y]=poly.reduce(([a,b],[u,v])=>[a+u/poly.length,b+v/poly.length],[0,0]);
  const size=poly.reduce((d,p)=>d+distance(p,[x,y])/poly.length,0);
  const inset = min(.28, gap/size);
  const v=poly.map(p=>mix(p,[x,y],inset*(1+vary(.22))));
  const points=[];
  v.forEach((p,j)=>{
    const next=v[(j+1)%v.length], prev=v[(j+v.length-1)%v.length];
    const chip = color==='p' ? .055 : rand()<.62 ? .035+rand()*.215 : .009;
    points.push(mix(p,prev,chip),mix(p,next,chip*(.35+rand())));
    if (rand()<.48) points.push(mix(mix(p,next,.5+vary(.19)),[x,y],vary(.045)));
  });
  const rgb=pick(pigments[color].split(' ')).match(/../g).map(h=>parseInt(h,16));
  const roll=vary(1), tilt=vary(1);
  pieces.push({points,x,y,size,rgb,color,rib,roll,tilt,
    gloss: color==='w'?.32:color==='p'?1.4:1, phase:rand()*tau});
}
// The same perturbed knots belong to both neighbouring cuts.
function band(map, start,end,low,high,n,rows,paint,split=.23,jitter=.28) {
  const grid=Array.from({length:rows+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
    const u=(i+(i&&i<n?vary(jitter):0))/n;
    const v=(j+(j&&j<rows?vary(jitter):0))/rows;
    return map(start+(end-start)*u, low+(high-low)*v);
  }));
  for(let j=0;j<rows;j++) for(let i=0;i<n;i++) {
    const p=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
    bed(p);
    const material=k=>typeof paint==='function'?paint(i,j,k):pick(paint);
    const gap = [1.14,2.75,4.4][act];
    if (rand()<split) {
      if ((i+j)%2) p.push(p.shift());
      shard([p[0],p[1],p[2]],material(0),gap);
      shard([p[2],p[3],p[0]],material(1),gap);
    } else shard(p,material(-1),gap);
  }
}
function diamond(map,a,b,lo,hi,sky,inside) {
  const m=(a+b)/2, h=(lo+hi)/2;
  const p=[map(a,h),map(m,lo),map(b,h),map(m,hi)];
  const corners=[map(a,lo),map(b,lo),map(b,hi),map(a,hi)];
  const gap=act?2.4:1.2;
  bed(corners);
  const center=map(m,h);
  const core=p.map(v=>mix(center,v,.45));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    shard([p[i],corners[i],p[j]],pick(sky),gap);
    shard([p[i],p[j],core[j],core[i]],pick(inside),gap);
  }
  shard(core,pick('wy'),gap);
}
function compass(x,y,r,phase,solar) {
  const polar=(u,v)=>[x+r*v*cos(phase+tau*u),y+r*v*sin(phase+tau*u)];
  const ring=(a,b,n,rows,p,s,j)=>band(polar,0,1,a,b,n,rows,p,s,j);
  bed(Array.from({length:80},(_,i)=>polar(i/80,1)),act?14:7);
  ring(.947,1,solar?80:48,1,solar?'wws':'pppro',0,.12);
  ring(.816,.93,64,2,solar?'mmrror':'nbbci',.28);
  ring(.77,.813,48,1,solar?'yyo':'wwws',0);
  ring(.15,.76,40,5,solar?'nrmmr':'nnbb',.43,.31);
  for(let i=0;i<8;i++){
    const u=i/8, side=1/16;
    const tip=polar(u,.756), left=polar(u-side,.355), right=polar(u+side,.355);
    const root=polar(u,.17), mid=polar(u,.42);
    const accent=polar(u+side,.665);
    const wing=[right,polar(u+.027,.558),accent,polar(u+.098,.558)];
    bed(wing); shard(wing,solar?'w':'t',act?3.5:1.9);
    bed([tip,left,root,right],act?9:5);
    for(const [edge,col] of [[left,solar?'y':'w'],[right,solar?'o':i%2?'i':'y']]){
      const joint=mix(tip,edge,.63+vary(.13));
      const gap=act?3:1.45;
      shard([tip,joint,mid],col,gap);
      shard([mid,joint,edge,root],col,gap);
    }
  }
  ring(.105,.204,14,1,solar?'yny':'gyy',0,.13);
  const gem=Array.from({length:9},(_,i)=>polar(i/9,.105));
  bed(gem);
  shard(gem,solar?'y':'p',2);
}
function wings() {
  for(const sign of [-1,1]){
    const map=(x,h)=>[540+x*(1+.022*sin(h/12+sign)+.023*sin(h/24)),960+sign*(h*(1-.20*(x/470)**2)+
        78*sin(Math.PI*abs(x)/470)*min(h/150,1))];
    const stripe=(w,a,b,rows,colors,s=.27,step=19)=>band(map,-w,w,a,b,
      Math.round(2*w/step),rows,colors,s);
    stripe(317,0,61,3,'mroo');
    stripe(377,61,78,1,'yyo',0);
    stripe(422,78,151,3,'rrrom',.4);
    stripe(453,151,172,1,'wwws',.05);
    stripe(480,172,231,3,'ccbbnt');
    stripe(449,231,248,1,'pppr',0);
    stripe(434,248,266,1,'w',0);
    stripe(429,266,379,5,'nbbbcc',.28);
    for(let i=-3;i<=3;i++) diamond(map,i*120-57,i*120+57,274,369,'nb',i%2?'yt':'yy');
    stripe(436,379,395,1,'wws',0);
    stripe(447,395,417,1,'r',0);
    stripe(393,417,489,3,'ttggll');
    stripe(369,489,505,1,'w',0);
    chevrons(map,350,505,600,30);
    stripe(330,600,620,1,'oory');
    stripe(282,620,685,3,'bbctt');
    stripe(215,685,706,1,'ws',0);
    stripe(185,706,762,3,'rmro');
    stripe(124,762,789,1,'mooy');
    stripe(72,789,820,2,'bct');
    compass(540,960+sign*599,112,Math.PI/8,false);
  }
  compass(540,960,279,-Math.PI/2,true);
}
// Slanted courses reverse direction where the arrows meet.
function chevrons(map,width,lo,hi,count) {
  const cols=Array.from({length:count+1},(_,i)=>{
    const step=2*width/count, x=-width+i*step;
    return [0,.5,1].map((t,j)=>map(x+(i&&i<count?step*(j===1?.65:-.24)+vary(step*.21):0),
      lo+(hi-lo)*(t+(j===1?vary(.09):0))));
  });
  for(let i=0;i<count;i++) for(let j=0;j<2;j++){
    const p=[cols[i][j],cols[i+1][j],cols[i+1][j+1],cols[i][j+1]];
    const gap=act?2.86:1.23, color=i%2?'wwwws':'rrrmr';
    bed(p);
    if(rand()<.53){
      if(rand()<.5) p.push(p.shift());
      shard([p[0],p[1],p[2]],pick(color),gap);
      shard([p[2],p[3],p[0]],pick(color),gap);
    } else shard(p,pick(color),gap);
  }
}
function current() {
  const wave=(u,v)=>[540+u,v-.34*u-110*sin(u/228+v/490-.6)];
  const course=(a,b,height,cols,p,s,j)=>band(wave,-720,720,a,b,cols,height,p,s,j);
  for(const offset of [-560,435,1430]){
    const strip=(a,b,...args)=>course(a+offset,b+offset,...args);
    strip(0,50,1,29,'pppr',0,.1);
    strip(61,229,3,26,'bbntcg',.32,.33);
    for(let i=-3;i<=3;i++) diamond(wave,i*204-100,i*204+100,offset+74,offset+217,'nb','ggtll');
    strip(240,278,1,22,'wws',.11);
    chevrons(wave,720,285+offset,504+offset,28);
    strip(511,548,1,26,'rro',0);
    strip(560,606,1,23,'wwsw',.1);
    strip(616,855,4,24,'bbbncc',.37,.28);
    strip(862,903,1,31,'pyppp',0,.13);
    strip(913,995,2,29,'tgggl',.36);
  }
  compass(401,1040,335,-.26,false);
  compass(968,75,220,.29,true);
  compass(956,1860,230,.35,true);
}
function knot() {
  // Opposing rails follow the swell over and under the rosette.
  const world=(u,v)=>[540+1.105*u+.434*v,960-.434*u+1.105*v];
  const swell=(u,v)=>world(u,v-Math.sign(v)*.0003*u*u*min(1,abs(v)/395));
  for(const s of [-1,1]){
    const row=(a,b,n,rows,p,split,j)=>band(swell,-1080,1080,s*a,s*b,n,rows,p,split,j);
    row(445,534,25,1,(i)=>i%11===5?'o':'p',0,.075);
    row(566,667,25,1,'pppm',0,.09);
    row(689,779,22,1,'glgty',.17,.17);
    row(800,1150,12,2,'iiibct',.29,.24);
    row(1160,1450,14,2,'ywlg',.25,.25);
    const joints=[0,.59,1.15,1.93,2.52,Math.PI];
    for(let i=0;i<5;i++){
      const a=.048+joints[i], b=.048+joints[i+1];
      const edge=(u,r)=>world(s*r*cos(u),s*r*sin(u));
      const left=300+vary(16), right=299+vary(15);
      const p=[edge(a,132+vary(7)),edge(a,left*.83),edge(a+.094,left),edge(b-.145,right),
        edge(b-.02,right*.93),edge(b,132+vary(9))];
      shard(p,'w',5);
    }
    const block=(points,color,rib=null)=>shard(points.map(([u,v])=>swell(u*s,v*s)),color,5,rib);
    block([[-91,317],[133,312],[241,418],[-108,422]],'i',-.22);
    block([[-112,309],[-137,418],[-366,416],[-261,209]],'b',-.22);
    block([[-279,192],[-408,418],[-546,418],[-472,190],[-324,86]],'i',-.22);
    block([[-574,417],[-478,165],[-513,26],[-778,125],[-752,416]],'i',-.22);
    block([[170,291],[225,246],[299,257],[317,406],[264,413]],'y');
    block([[241,232],[299,122],[351,152],[313,239]],'y');
    block([[318,100],[331,45],[410,68],[377,179]],'y');
    block([[358,196],[461,113],[476,254],[339,316]],'l');
    block([[346,336],[477,275],[510,418],[340,407]],'g');
    block([[445,88],[528,26],[678,39],[571,395],[522,376]],'c',.17);
    block([[597,415],[708,72],[830,35],[836,416]],'i',.17);
    block([[-336,65],[-442,165],[-503,13],[-335,4]],'g');
    block([[-767,4],[-550,7],[-726,89]],'t');
    block([[351,6],[521,5],[436,67]],'g');
  }
  const gem=Array.from({length:11},(_,i)=>world(cos(i*tau/11)*126,sin(i*tau/11)*126));
  shard(gem,'w',5);
}
// Rasterise a polygon index, keeping exact cuts even for nested medallions.
function label(ids,points,id) {
  let top=H,bottom=0;
  for(const [,y] of points){top=min(top,y);bottom=max(bottom,y)}
  const hits=[];
  for(let y=max(0,Math.ceil(top));y<min(H,bottom);y++){
    hits.length=0;
    for(let i=0;i<points.length;i++){
      const a=points[i], b=points[(i+1)%points.length];
      if((a[1]>y)!==(b[1]>y)) hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    hits.sort((a,b)=>a-b);
    for(let j=1;j<hits.length;j+=2){
      const a=max(0,Math.ceil(hits[j-1])), b=min(W,Math.ceil(hits[j]));
      if(b>a) ids.fill(id,y*W+a,y*W+b);
    }
  }
}
// Two chamfer passes estimate the distance to each fresh fracture.
function relief(ids) {
  const d=new Float32Array(W*H);
  for(let i=0;i<ids.length;i++){
    if(!ids[i]) continue;
    d[i]=(ids[i]!==ids[i-1]||ids[i]!==ids[i-W])?.5:
      min(d[i-1]+1,d[i-W]+1,d[i-W-1]+1.414,d[i-W+1]+1.414);
  }
  for(let i=d.length-1;i>=0;i--){
    if(!ids[i]) continue;
    d[i]=(ids[i]!==ids[i+1]||ids[i]!==ids[i+W])?.5:
      min(d[i],d[i+1]+1,d[i+W]+1,d[i+W-1]+1.414,d[i+W+1]+1.414);
  }
  return d;
}
function grainField() {
  const field=new Float32Array(65536);
  for(let j=0;j<field.length;j++) field[j]=vary(1);
  return (x,y)=>{
    const ix=floor(x),iy=floor(y), a=x-ix,b=y-iy;
    const p=(ix+iy*251)&65535;
    return (field[p]*(1-a)+field[(p+1)&65535]*a)*(1-b)+
      (field[(p+251)&65535]*(1-a)+field[(p+252)&65535]*a)*b;
  };
}
function bake(index) {
  act=index; seed=71183+index*3723;
  mortar=plate();
  mortar.fillStyle=mortar.strokeStyle='#21191a';
  mortar.lineJoin='round';
  pieces=[null];
  [wings,current,knot][index]();
  const faces=plate(), wall=plate(), shade=plate(), ids=new Uint16Array(W*H);
  pieces.forEach((piece,i)=>{
    if(piece) label(ids,piece.points,piece.base?0:i);
  });
  const d=relief(ids),noise=grainField();
  const front=faces.createImageData(W,H), back=wall.createImageData(W,H);
  const pixels=front.data, base=back.data;
  const macro=index===2;
  for(let y=0,i=0;y<H;y++) for(let x=0;x<W;x++,i++){
    const pos=i*4, grain=vary(1), grit=noise(x*.23,y*.23);
    const haze=noise(x*.037,y*.037), cloud=noise(x*.006,y*.006);
    const speckle=(grain*4+grit*4+haze*3+cloud*3)*(macro?1.55:1);
    const margin=macro?1:min(1,x/62,(W-x)/62);
    const tone=(macro?210:246)+margin*(speckle-(x/W+y/H-.93)*(macro?22:9));
    base[pos]=tone; base[pos+1]=tone-5; base[pos+2]=tone-(macro?9:17); base[pos+3]=255;
    const p=pieces[ids[i]];
    if(!p) continue;
    const u=x-p.x,v=y-p.y;
    const red=p.color==='p', white=p.color==='w';
    const deep=d[i], bevel=min(macro?12:4,p.size*.12)*(red?1.7:.82);
    const edge=max(0,1-deep/bevel);
    const step=macro&&y>=3&&y<H-3?3:1;
    const ang=y===0||y===H-1?0:((d[i+step]-d[i-step])*.32+
      (d[i+step*W]-d[i-step*W])*.39)/step;
    const rim=max(0,1-deep/3.7);
    const glint=ang+.24*grit+.13*grain;
    const slope=(p.roll*u+p.tilt*v)/p.size;
    let light=.99+p.roll*(white?.062:.14)+slope*.095+.038*haze+.025*cloud;
    let sheen=grain*5+grit*4+edge*(glint*95-21);
    if (macro) {
      const beam=sin((x-y*.55)*.011+.42);
      light+=.093*beam+.036*cloud-.06;
      sheen+=rim*(ang*76+26)+max(0,beam-.85)*112;
      if(!white) {
        light+=.052*noise(x*.12,y*.12);
        sheen+=max(0,.25-abs(slope-.43))**2*466;
      }
      if(white){
        light-=.058+.084*cos(v*.03+u*.01+p.phase);
        sheen+=edge*glint*53+(edge>.24?13*grain:0);
        light+=.055*ang*edge-.055*cos(.028*u-.016*v);
      }
      if(red){
        light-=.07+.11*sin(v*.052+p.phase);
        sheen+=edge*edge*64+max(0,.5-slope)*10;
        const line=abs(deep-4-.6*grit);
        sheen+=max(0,1-line*.3)*max(0,ang)*220;
      }
      if(p.rib!==null || p.color==='i'){
        const axis=p.rib??-.33;
        const h=u*cos(axis)+v*sin(axis), k=-u*sin(axis)+v*cos(axis);
        const ribs=k*.48+.1*grit+.27*haze;
        const stripe=sin(ribs);
        const crease=max(0,cos(ribs+.98));
        light+=.098*stripe+.042*sin(h*.5)+.037*grit;
        sheen+=crease**12*(36+20*haze)+9*grain+9*grit+
          max(0,cos(h*.047+k*.017+p.phase))**6*45;
      }
      if(!white) sheen+=max(0,grain+grit-1.22)*156;
    }
    if(!white){
      const caustic=max(0,1-abs(deep-bevel*.92)/(bevel*.48));
      sheen+=caustic*(10+21*ang)+max(0,glint-.49)*edge*185;
      if(index===1) {
        sheen+=max(0,grain+grit-1.07)*123;
        light+=.064*grit+.045*grain+.044*sin((x-y)*.018);
      }
    }
    pixels[pos]=p.rgb[0]*light+sheen;
    pixels[pos+1]=p.rgb[1]*light+sheen;
    pixels[pos+2]=p.rgb[2]*light+sheen;
    pixels[pos+3]=255;
  }
  // Extrude cut edges down and away from the viewer into the plaster.
  if(macro) {
    for(let i=10*W;i<ids.length;i++){
      if(ids[i]) continue;
      for(let k=1;k<=9;k++) {
        const j=i-k*W-floor(k*.44);
        if(!ids[j]) continue;
        const p=pieces[ids[j]];
        const shade=.39+.019*k+.12*noise((i%W)*.091,floor(i/W)*.083)+vary(.05);
        for(let c=0;c<3;c++) pixels[i*4+c]=p.rgb[c]*shade+12;
        pixels[i*4+3]=248;
        break;
      }
    }
  }
  wall.putImageData(back,0,0);
  faces.putImageData(front,0,0);
  if(index===1){
    wall.fillStyle="#21191a"; wall.fillRect(0,0,W,H);
  }
  if(index===0){
    wall.shadowOffsetX=8; wall.shadowOffsetY=17; wall.shadowBlur=25;
    wall.shadowColor='#4625126e';
    wall.drawImage(mortar.canvas,0,0);
  }
  if(!macro) wall.drawImage(mortar.canvas,0,0);
  // Cache the cast shadow separately so the grazing light can steer it.
  for(let j=0;j<(macro?12:4);j++){
    shade.globalAlpha=macro?.15:.32;
    shade.drawImage(faces.canvas,j*(macro?2:1),j*(macro?3:1));
  }
  shade.globalCompositeOperation='source-in';
  shade.globalAlpha=1;
  shade.fillStyle=macro?'#281314':'#080709';
  shade.fillRect(0,0,W,H);
  if(macro){
    const blurred=plate();
    blurred.filter='blur(6px)';
    blurred.drawImage(shade.canvas,0,0);
    shade.globalCompositeOperation='source-over';
    shade.clearRect(0,0,W,H);
    shade.drawImage(blurred.canvas,0,0);
    shade.globalAlpha=.46;
    shade.drawImage(blurred.canvas,12,27);
  }
  const chips=[];
  pieces.forEach((p,i)=>{
    if(!p||p.base||ids[Math.round(p.y)*W+Math.round(p.x)]!==i) return;
    p.shape=path(p.points);
    const left=p.points.reduce((a,b)=>a[0]+a[1]<b[0]+b[1]?a:b);
    p.spark=mix(left,[p.x,p.y],.13);
    chips.push(p);
  });
  if(macro) {
    // A fired cobalt wave on the unbroken heart of the knot.
    faces.save();
    faces.translate(540,960);
    faces.globalCompositeOperation="multiply";
    faces.globalAlpha=.88;
    faces.rotate(-.28);
    faces.scale(1.14,1.14);
    faces.fillStyle='#17365ddd';
    const crest=new Path2D('M-87 5 Q-63 38 -31 -14 C-3 -69 62 -37 56 -3 Q32 -31 17 -6 Q8 23 80 12 Q26 68 -17 32 Q-64 64 -87 5');
    faces.fill(crest);
    faces.lineWidth=3.4;
    faces.strokeStyle='#274561';
    faces.stroke(new Path2D('M-74 39 Q-54 62 -16 43 Q31 72 72 33 M-61 60 Q-48 67 -15 55 Q21 76 47 60'));
    faces.globalCompositeOperation='source-over';
    faces.fillStyle='#eedfc5';
    faces.fill(new Path2D('M-59 28 Q-44 27 -19 -10 Q-35 31 -59 28 M-3 3 Q2 30 47 26 Q2 39 -3 3'));
    faces.fillStyle='#b16a12';
    faces.beginPath(); faces.arc(-24,-54,16,0,tau); faces.fill();
    faces.restore();
  }
  pieces=null; mortar=null;
  return {wall:wall.canvas,shade:shade.canvas,faces:faces.canvas,chips};
}

const cache=[], light={x:0,y:0,active:false};
let wave=null;
function render(t) {
  const scene=floor(t/4)%3;
  const {wall,shade,faces,chips}=cache[scene]??=bake(scene);
  const lx=light.active?light.x:540+654*sin(t*1.53-1.9);
  const ly=light.active?light.y:780+470*sin(t*.91);
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  ctx.drawImage(wall,0,0);
  const depth=[1.5,3,8][scene];
  ctx.drawImage(shade,depth*(1-lx/640),depth*(1.2-ly/1120));
  ctx.drawImage(faces,0,0);
  ctx.fillStyle='#fffce3';
  for(const p of chips){
    const dx=p.x-lx,dy=p.y-ly;
    const hit=max(0,1-(dx*dx+dy*dy)/590000);
    const angle=dx*.004+dy*.002+p.roll*2+p.tilt*.8;
    let gleam=max(0,1-abs(angle)*2.5)*hit*p.gloss;
    if(wave){
      const a=p.x-wave.x,b=p.y-wave.y;
      const reach=hypot(a,b+68*sin(a*.009));
      gleam+=max(0,1-abs(reach-1250*(t-wave.t))/115);
    }
    if(gleam<.02) continue;
    ctx.globalAlpha=min(.42,.35*gleam);
    ctx.fill(p.shape);
    ctx.globalAlpha=min(1,gleam*2);
    const [x,y]=p.spark;
    const k=min(8,p.size*.085);
    ctx.beginPath();ctx.ellipse(x,y,k*1.9,k*.52,-.46,0,tau);ctx.fill();
  }
  ctx.globalAlpha=1;
  if(wave&&t-wave.t>2) wave=null;
}
const seek=parseFloat(new URLSearchParams(location.search).get('t'));
const fixed=Number.isFinite(seek)&&seek>=0?seek:
  matchMedia('(prefers-reduced-motion: reduce)').matches?1.5:null;
let started=false,visible=false,origin=0;
const seconds=()=>fixed??((performance.now()-origin)/1000);
function tick(){
  // A frame can precede the resize notification when an iframe collapses.
  if(visible&&window.innerWidth>0&&window.innerHeight>0&&canvas.clientWidth>0&&canvas.clientHeight>0) render(seconds());
  requestAnimationFrame(tick);
}
function resize(){
  const {width,height}=canvas.getBoundingClientRect();
  visible=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0;
  if(!visible) return;
  const ratio=min(devicePixelRatio||1,W/width);
  const w=Math.ceil(width*ratio),h=Math.ceil(height*ratio);
  if(canvas.width!==w) canvas.width=w;
  if(canvas.height!==h) canvas.height=h;
  if(!started){
    origin=performance.now();
    started=true;
    if(fixed===null) requestAnimationFrame(tick);
  }
  render(seconds());
}
function point(event){
  const box=canvas.getBoundingClientRect();
  if(!visible||fixed!==null||!box.width||!box.height) return;
  light.x=(event.clientX-box.left)*W/box.width;
  light.y=(event.clientY-box.top)*H/box.height;
  light.active=true;
}
canvas.addEventListener('pointermove',point);
canvas.addEventListener('pointerleave',()=>light.active=false);
canvas.addEventListener('click',event=>{
  if(!visible||fixed!==null) return;
  point(event);
  wave={x:light.x,y:light.y,t:seconds()};
});
window.addEventListener('resize',resize);
if(typeof ResizeObserver !== 'undefined'){
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
resize();
})();
