'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha:false});
const query = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(query) && query >= 0 ? query :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;

const {PI, sin, cos, abs, hypot, floor, ceil, min, max} = Math;
const tau = PI * 2;
let state;
function rand() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 4294967296;
}
const signed = () => rand()*2-1;
const Y='#ffe62a', B='#1049bc', P='#ff469e', G='#029f73', T='#74c5ee',
      K='#211e1d', W='#fff5e3', R='#cc3228', L='#7dbe4c', O='#ff663a';

function surface(w,h) {
  const el = document.createElement('canvas');
  el.width = ceil(w*2);
  el.height = ceil(h*2);
  const c = el.getContext('2d');
  c.scale(2,2);
  return c;
}
function path(points) {
  const p = new Path2D();
  for(let i=0;i<points.length;i+=2) p.lineTo(points[i],points[i+1]);
  p.closePath();
  return p;
}
function disk(x,y,w,h=w,n=23,phase=0) {
  const a=[];
  for(let i=0;i<n;i++){
    const t=phase+i*tau/n, r=1+signed()*.042;
    a.push(x+w*r*cos(t),y+h*r*sin(t));
  }
  return a;
}
// 先留剪刀转折，再沿纸边分段撕出纤维。
function torn(a,s) {
  const b=[];
  function edge(x,y,u,v) {
    const d=hypot(u-x,v-y);
    if(d<1.35){ b.push(x,y); return; }
    const h=(.40+rand()*.20), k=signed()*min(.155*d, .36*Math.sqrt(d),2.6)*s/d;
    edge(x,y, x+(u-x)*h-(v-y)*k,y+(v-y)*h+(u-x)*k);
    edge(x+(u-x)*h-(v-y)*k,y+(v-y)*h+(u-x)*k,u,v);
  }
  for(let i=0;i<a.length;i+=2) edge(a[i],a[i+1],a[(i+2)%a.length],a[(i+3)%a.length]);
  return b;
}
function spot(c,x,y,r) {
  c.beginPath();
  c.arc(x,y,r,0,tau);
  c.fill();
}
function mark(c,x,y,a,b,w) {
  c.beginPath();
  c.moveTo(x,y); c.lineTo(a,b);
  c.lineWidth=w; c.stroke();
}

let grain;
function fibers() {
  const c=surface(320,320);
  for(const [size,strength] of [[18,12],[6,13],[2,21],[.5,48]]){
    const layer=surface(160/size,160/size);
    const {width,height}=layer.canvas;
    const im=layer.createImageData(width,height);
    for(let i=0;i<im.data.length;i+=4) {
      const q=signed();
      im.data[i]=im.data[i+1]=im.data[i+2]=q>0?255:0;
      im.data[i+3]=abs(q)*strength;
    }
    layer.putImageData(im,0,0);
    c.drawImage(layer.canvas,0,0,320,320);
  }
  for(let i=0;i<6400;i++){
    const x=rand()*320,y=rand()*320;
    c.strokeStyle=rand()<.5?'#fff6dc36':'#34231322';
    mark(c,x,y,x+signed()*3.2,y+signed()*1.9,.15+rand()*.5);
  }
  return c.canvas;
}
// 折痕的明暗边在折点处收尖。
function crease(c,x,y,dir,len,depth) {
  const points=[x,y];
  for(let i=0;i<6;i++){
    dir+=signed()*.46;
    x+=cos(dir)*len/6; y+=sin(dir)*len/6;
    points.push(x,y);
    if(depth && rand()<.34) crease(c,x,y,dir+signed()*1.8,len*.5,depth-1);
  }
  const w=rand()*2.8+.4;
  for(const k of [4,1,.32]){
    for(const sign of [-1,1]){
      const a=points.slice();
      for(let i=10;i>0;i-=2) {
        const u=points[i+2]-points[i-2],v=points[i+3]-points[i-1];
        const r=sign*k*w*sin(i*PI/12)/hypot(u,v);
        a.push(points[i]+v*r,points[i+1]-u*r);
      }
      c.fillStyle=sign<0?'#460707':'#ffedcd';
      c.globalAlpha=(sign<0?.093:.063)/Math.sqrt(k);
      c.fill(path(a));
    }
  }
  c.globalAlpha=1;
}
function stock(color) {
  const c=surface(496,900);
  c.fillStyle=color; c.fillRect(0,0,496,900);
  if(color===R){
    for(let i=0;i<105;i++) crease(c,rand()*496,rand()*900,rand()*tau,40+rand()*145,2);
  } else {
    for(let i=0;i<16;i++) crease(c,rand()*496,rand()*900,rand()*tau,20+rand()*85,1);
  }
  c.fillStyle=c.createPattern(grain,'repeat');
  c.globalAlpha=color===R?.57:.31;
  c.scale(.5,.5); c.fillRect(0,0,992,1800);
  return c.canvas;
}

function print(c,kind,w,h) {
  const dark=kind==='tar'||kind==='dots'||kind==='dash';
  c.fillStyle=c.strokeStyle=dark?W:K;
  if(['tar','spray','ink'].includes(kind)) {
    const area=w*h;
    if(kind!=='spray'){
      for(let i=0;i<area/2200+3;i++){
        const x=rand()*w,y=rand()*h,theta=rand()*tau;
        const u=cos(theta)*w*.56,v=sin(theta)*h*.56;
        const thick=rand()**3*8+.22;
        c.fill(path([x-u,y-v,x+.48*v*.05,y-.48*u*.05,x+u,y+v,x+.48*v*.05+thick,y-.48*u*.05+thick]));
        for(let j=0;j<18;j++){
          const d=rand()**3*thick*2;
          mark(c,x-u+d,y-v,x+u+d+signed()*3,y+v+d,rand()*.54+.12);
        }
      }
    }
    for(let i=0;i<area/13;i++){
      const r=.22+rand()**6*(kind==='spray'?.98:1.6);
      spot(c,rand()*w,rand()*h,r);
    }
    for(let i=0;i<area/(kind==='spray'?1800:860);i++){
      const x=rand()*w,y=rand()*h,r=1+rand()**2*(kind==='spray'?2.2:7);
      c.fill(path(disk(x,y,r,r*.9,11)));
      for(let j=0;j<48;j++) {
        const d=rand()**2*r*7,t=rand()*tau;
        spot(c,x+d*cos(t),y+d*sin(t),r*rand()**3*.32+.1);
      }
    }
    return;
  }
  c.translate(w/2,h/2);
  c.rotate(kind==='stripe'?-.62:.12+rand()*.58);
  const l=hypot(w,h)/2;
  const step={dots:10,dash:9,mesh:3.3,stripe:7,tone:2.5,check:12}[kind];
  for(let i=-ceil(l/step);i<=ceil(l/step);i++){
    const x=i*step;
    if(kind==='mesh'||kind==='stripe'){
      mark(c,x,-l,x+signed()*1.4,l,kind==='mesh'?1:3.35);
      if(kind==='mesh') mark(c,-l,x,l,x+signed(),1.2);
    } else for(let j=-ceil(l/step);j<=ceil(l/step);j++){
      const y=j*step;
      if(kind==='check') {
        if((i+j)%2) c.fillRect(x,y,step+.1,step+.1);
      } else if(kind==='dash'){
        mark(c,x,y,x+signed()*4,y+4,1.55);
      } else spot(c,x+(j%2)*step*.5,y,step*(.37+signed()*.014));
    }
  }
}
let layers, group, variant=0;
function paper(color,points,kind='',rough=1,brush=false) {
  const xs=points.filter((_,i)=>!(i%2)),ys=points.filter((_,i)=>i%2);
  const x=floor(min(...xs))-11, y=floor(min(...ys))-11;
  const w=ceil(max(...xs))-x+11,h=ceil(max(...ys))-y+11;
  const c=surface(w,h);
  const a=points.map((n,i)=>n-(i%2?y:x));
  const cut=path(torn(a,rough));
  if(!brush && rough>.56){
    c.save();
    c.translate(signed()*rough*1.8,rand()*rough*1.6);
    c.fillStyle=W; c.fill(path(torn(a,rough*1.08)));
    c.restore();
  }
  c.fillStyle=color; c.fill(cut);
  c.save();
  c.clip(cut);
  if(kind) {
    c.save(); print(c,kind,w,h); c.restore();
  }
  c.globalAlpha=brush?.48:.55;
  c.fillStyle=c.createPattern(grain,'repeat');
  c.scale(.5,.5); c.translate(-rand()*200,-rand()*200);
  c.fillRect(0,0,w*2+200,h*2+200);
  c.restore();
  let shade;
  if(!brush){
    const shadow=surface(w,h);
    shadow.drawImage(c.canvas,0,0,w,h);
    shadow.globalCompositeOperation="source-in";
    shadow.fillStyle="#230d08"; shadow.fillRect(0,0,w,h);
    shade=shadow.canvas;
  }
  layers.push({x:x+w/2,y:y+h/2,w,h,image:c.canvas,shade,
    group,brush,phase:rand()*tau,depth:.25+.75*rand()});
}
const dot=(color,x,y,r,h=r,kind='',s=1)=>paper(color,disk(x,y,r,h),kind,s);
function arc(color,x,y,r,inner,start,end,kind='',s=1) {
  const a=[], b=[];
  const n=ceil(abs(end-start)*6);
  for(let i=0;i<=n;i++){
    const t=start+(end-start)*i/n;
    a.push(x+cos(t)*r,y+sin(t)*r);
    b.unshift(x+cos(t)*inner,y+sin(t)*inner);
  }
  paper(color,a.concat(b),kind,s);
}
// 依次采样笔锋左右两侧，笔压和偏摆分开变化。
function line(color,w,p,angular=false) {
  const a=[], b=[];
  let phase=rand()*tau;
  for(let i=0;i<p.length-2;i+=2){
    const n=ceil(hypot(p[i+2]-p[i],p[i+3]-p[i+1])/3)+2;
    function sample(t,j){
      const x=p[i+j],y=p[i+j+2];
      if(angular) return x+(y-x)*t;
      const u=p[i+j-2]??x,v=p[i+j+4]??y;
      return x+t*.5*((y-u)+t*((2*u-5*x+4*y-v)+t*(3*(x-y)+v-u)));
    }
    for(let j=0;j<n;j++){
      const t=j/n, x=sample(t,0),y=sample(t,1);
      const u=sample(t+.01,0)-x, v=sample(t+.01,1)-y;
      const norm=max(.0001,hypot(u,v));
      phase+=.32;
      const swing=sin(phase*.7)*.62+signed()*.51;
      const radius=w*(.5+sin(phase)*.078+signed()*.055)*
        min(1,i===0?.12+j*.18:1,i===p.length-4?(n-j)*.15:1);
      a.push(x+(swing+radius)*v/norm,y-(swing+radius)*u/norm);
      b.unshift(x+(swing-radius)*v/norm,y-(swing-radius)*u/norm);
    }
  }
  paper(color,a.concat(b),'',min(1.1,w*.12),true);
}

// 偏心轮塔
function* tower(){
  group=0;
  paper(K,[151,728,176,686,162,846,313,843,345,741,376,625,410,788,465,840,454,892,82,889,84,830,137,827],'tar');
  paper(P,[80,832,215,822,202,898,79,902,60,862], '',1.45);
  paper(W,[287,640,392,629,405,765,358,773,355,842,331,840],'mesh');
  paper(B,[104,808,147,609,193,630,201,737,171,837,98,849]);
  paper(Y,[127,660,204,586,372,588,438,806,403,851,337,843,322,747,301,713,256,712,226,748,207,867,140,858,175,720], '',1.45);
  yield;
  paper(W,[355,674,392,675,441,798,386,842,368,821,395,786],'spray');
  paper(R,[351,692,377,698,406,777,380,803,372,762]);
  paper(G,[87,844,160,792,173,825,146,855,105,855]);
  paper(W,[203,835,269,828,310,863,436,841,442,897,231,901],'ink',1.3);
  paper(B,[258,870,344,849,361,893,247,897]);
  line(K,6,[109,821,121,746,156,726,193,743,193,801,175,881,224,869,279,855]);
  line(T,11,[411,874,450,851,455,774,427,757,394,791,356,806,318,758]);

  yield; group=1;
  paper(B,[132,113,246,84,234,333,167,415,103,401,137,309,101,262]);
  paper(T,[60,160,103,150,119,178,105,216,137,254,130,309,96,314,68,253,52,212],'',1.55);
  paper(W,[116,89,209,87,211,55,359,58,369,118,417,166,396,228,348,252,349,308,256,365,170,318,169,241,115,230],'spray',1.38);
  paper(G,[122,88,178,92,181,157,156,196,119,192]);
  paper(K,[203,49,247,53,238,97,205,93],'dash',.6);
  paper(P,[117,276,183,286,187,247,262,202,324,225,313,343,248,356,190,320,126,341]);
  paper(W,[321,97,439,62,461,87,429,112,487,136,467,182,381,149],'mesh');
  paper(K,[433,195,465,209,437,253,481,275,455,306,388,255],'tar');
  line(K,8,[45,236,91,187,144,199,162,238,126,261,99,234,149,144,210,131,235,161,217,190,194,196]);
  yield; group=2;
  const cog=[];
  for(let i=0;i<11;i++){
    for(const [f,r] of [[0,94],[.05,120],[.54,121],[.56,93]]){
      const t=tau*(i+f)/11+.17;
      cog.push(317+cos(t)*r,181+sin(t)*r);
    }
  }
  paper(Y,cog,'',1.17);
  dot(R,321,176,73,76);
  dot(W,311,173,61,62,'spray',.72);
  // 同心印版套色错开一小段
  for(let i=0;i<8;i++) arc(K,310,174,54-i*5,51.4-i*5,0,tau,'',.24);
  yield;
  const plate=layers.at(-1);
  for(const band of layers.slice(-8)){ band.depth=plate.depth; band.phase=plate.phase; }
  dot(B,307,173,17);
  line(T,9,[160,90,183,72,253,83,301,115,365,118,401,93,430,100,437,159,419,198]);
  paper(B,[271,263,363,235,395,268,382,376,302,404,297,309]);
  paper(W,[317,286,388,259,408,304,403,372,335,398],'check',1.2);
  paper(G,[419,238,448,215,463,243,438,349,486,334,476,387,405,401,401,361]);
  line(K,9,[258,293,246,238,277,216,300,239,331,252,352,291,380,334,456,318,478,273]);
  line(Y,8,[129,380,146,309,237,298,248,283,215,259,192,268,201,354,281,382]);

  yield; group=3;
  paper(W,[74,405,135,333,231,358,285,324,399,356,463,452,437,586,364,660,201,647,87,571],'ink',1.4);
  paper(K,[125,411,228,367,348,378,397,338,446,413,431,536,341,613,211,618,185,561,132,563],'tar',1.3);
  paper(Y,[52,396,187,347,203,392,158,411,186,446,93,481,51,457]);
  paper(W,[89,390,132,369,153,417,101,439],'stripe');
  yield;
  paper(P,[388,348,461,317,483,370,438,413,480,439,466,497,414,481,371,419],'',1.6);
  paper(R,[143,447,263,398,296,465,247,566,176,544]);
  line(T,12,[86,544,102,506,187,500,205,424,238,388,293,359,337,384,329,407,266,424,248,474,293,505,416,507,426,551]);
  paper(B,[52,504,106,476,119,525,157,525,173,580,102,619,62,580]);
  paper(G,[107,570,154,514,241,562,265,649,181,651,154,601,122,609]);
  yield; group=4;
  arc(P,265,489,121,64,1.36,5.56,'',1.44);
  arc(W,265,489,119,79,2.16,3.47,'tone',1.3);
  paper(Y,[235,469,356,407,395,435,345,480,259,534,211,537]);
  paper(B,[228,542,315,494,325,545,286,594,222,583]);
  paper(W,[303,536,349,506,414,532,458,591,413,663,293,636],'spray',1.6);
  dot(K,384,588,55,49,'dots');
  paper(T,[391,591,434,554,466,603,427,649,402,627]);
  paper(P,[67,629,133,604,167,676,119,697,110,657,74,675]);
  paper(K,[114,637,263,597,341,615,369,656,214,664,125,682],'dash');
  paper(Y,[153,619,187,605,210,630,178,662,149,652]);
  yield;
  line(K,11,[185,303,161,337,182,374,224,377,254,340,290,350,304,397,270,447,211,465,171,491,176,539,225,571,303,541,351,475,383,465,438,520,485,524]);
  line(Y,8,[345,732,332,668,289,645,291,585,326,550,382,562,423,523,408,485,377,471,358,413,388,380]);
  line(T,7,[86,686,76,637,94,587,157,589,197,647,249,672,228,717,200,726,178,703]);
  line(P,11,[253,657,344,624,378,651,373,711,339,740,314,712,327,674,446,652]);
  line(K,2.1,[42,534,67,564,141,531,128,488,119,503,136,568,105,626,62,601,64,541,103,511]);
  yield;
  paper(W,[415,369,461,347,441,370,456,379,418,396],"spray",1.4);
  paper(G,[266,386,305,365,350,370,354,388,325,379,284,401]);
  line(B,6,[98,363,145,347,183,376,213,403,249,374,254,358]);
  line(K,1.7,[290,467,323,454,322,470,276,504,254,504,284,478,333,452]);
  line(W,4,[191,617,196,657,183,705,143,744,140,788]);
  line(G,8,[344,647,389,676,417,718,454,723,466,686,450,652]);
}

// 斜轴爆开的纸轮
function* burst(){
  group=0;
  paper(B,[72,118,210,215,264,399,193,414,127,288,138,245,87,233]);
  paper(W,[112,91,192,147,232,257,278,310,231,344,135,229],'ink',1.55);
  paper(Y,[99,89,153,72,134,175,183,204,209,284,149,238,88,172]);
  paper(P,[187,249,166,152,234,58,254,90,218,171,263,279],'',1.7);
  paper(G,[260,253,294,92,354,134,320,285]);
  paper(K,[306,268,366,115,452,84,382,243,411,272,322,378],'tar',1.46);
  paper(T,[362,301,408,184,483,168,447,253,380,314]);
  yield;
  line(P,10,[65,226,60,111,187,135,256,203,295,54,435,83,389,175,355,180],true);
  yield; group=1;
  paper(P,[258,401,363,273,484,253,492,331,427,341,453,401,337,421]);
  paper(W,[270,514,312,482,459,641,410,674,425,730,351,693],'ink',1.5);
  paper(B,[252,549,327,504,404,593,455,700,402,750,382,703,338,715]);
  paper(Y,[248,574,312,583,365,709,461,802,433,882,369,858,325,774,322,714,268,684],'',1.6);
  paper(P,[206,634,271,617,256,795,309,816,280,891,194,880,207,767,159,710]);
  paper(K,[212,704,268,655,293,753,263,827,201,857,215,803],'tar');
  yield;
  paper(G,[73,772,171,672,204,729,156,803,108,899,61,879]);
  line(T,12,[99,870,122,804,158,776,227,810,243,864,302,892,374,806,358,736,338,698]);
  yield; group=2;
  paper(Y,[52,694,107,583,184,521,238,565,178,646,127,662,107,731]);
  paper(W,[59,555,85,463,182,425,196,497,111,551,79,616],'mesh',1.5);
  paper(T,[77,387,39,342,59,264,217,382,240,429,53,451]);
  paper(K,[70,298,211,355,187,422,130,393,88,422],'tar',1.5);
  yield;
  dot(K,268,449,178,192,'tar',1.7);
  dot(K,266,446,118,141);
  arc(B,265,456,199,139,-.56,1.53,'',1.5);
  arc(Y,252,432,174,115,2.64,4.73,'',1.4);
  arc(W,266,449,165,124,.15,1.18,'spray');
  arc(P,261,449,147,93,1.64,3.25,'',1.55);
  arc(G,259,438,123,91,3.97,5.29);
  yield; group=3;
  paper(W,[154,566,202,474,335,354,403,329,384,385,264,464,251,516,191,588],'stripe');
  paper(O,[198,565,282,422,388,365,340,435,327,488,265,572]);
  dot(Y,273,457,52,58);
  dot(K,274,459,32,36,'tar');
  paper(W,[369,412,461,393,494,490,407,498,381,471],'ink');
  paper(T,[411,441,465,425,478,489,421,556,407,500]);
  paper(P,[347,575,455,551,490,577,471,648,406,617,371,632]);
  yield;
  line(Y,10,[91,854,74,691,195,629,132,596,54,490,125,470,230,544,373,540,446,469,410,316,308,220,431,147,473,185],true);
  line(P,12,[46,393,105,337,197,381,267,239,338,204,289,404,370,453,475,394,430,531,305,608,325,722,455,829,421,895],true);
  yield;
  line(T,7,[75,164,76,240,199,302,204,373,156,440,191,484,238,449,276,368,350,314,410,338,484,291]);
  line(K,6,[87,335,153,369,146,455,96,474,82,445,133,349,181,330,226,268,196,204]);
  line(G,9,[126,662,187,692,288,627,308,596,289,575,251,621,269,690,367,745,376,802]);
  paper(W,[211,730,233,703,250,699,229,804,209,824],"spray",1.45);
  paper(O,[110,258,93,221,83,198,81,149,92,205,136,244]);
  paper(W,[447,556,476,581,449,591,398,580],"tone");
  line(O,5,[319,844,352,852,402,839,410,808,380,772,354,737]);
  line(W,3,[395,105,327,177,332,213,364,233,401,205,454,201]);
}

// 九种相互咬合的剪影，分别在各自的小版面内排纸。
function* gallery(){
  const ochre='#f4cc39', navy='#233c73', jade='#45935a', coral='#ce4b36',
    rose='#d882a4', sky='#54aecc', orange='#e28846';
  group=0;
  paper(K,[1,10,99,3,122,45,92,92,54,99,43,157,5,156],'dash');
  paper(ochre,[35,18,87,5,62,69,108,68,80,121,20,133,48,70,19,61]);
  paper(rose,[6,145,87,100,120,189,120,220,5,224]);
  paper(W,[45,133,89,127,94,183,82,224,6,224,50,192],'tone');
  arc(navy,88,140,43,22,-2.11,1.3);
  paper(jade,[8,170,38,158,47,186,0,205]);
  line(K,3,[17,83,9,121,34,173,82,187,113,218]);
  yield; group=1;
  paper(ochre,[6,8,90,3,120,45,105,86,58,101,62,141,4,123]);
  paper(K,[75,23,119,44,119,179,90,216,51,207,87,163],'dots');
  paper(navy,[32,61,68,45,79,85,51,160,12,147]);
  dot(W,53,54,27,26,'mesh');
  paper(coral,[13,164,60,125,97,158,82,209,118,213,113,229,3,225]);
  paper(jade,[6,180,34,158,66,172,39,175,43,210]);
  line(sky,6,[114,93,75,117,73,141,100,166,72,186]);
  yield; group=2;
  paper(rose,[4,5,99,8,113,42,54,115,12,87]);
  paper(navy,[73,8,119,5,112,73,73,96,52,73]);
  paper(W,[29,31,86,43,38,134,21,107],'spray');
  paper(jade,[0,213,32,117,103,109,92,191,123,222]);
  paper(K,[31,121,80,82,112,128,84,216,15,201],'dots');
  arc(ochre,70,117,49,28,3.6,6.89);
  line(rose,5,[9,202,43,222,115,210]);
  yield; group=3;
  paper(navy,[4,2,114,10,122,112,83,144,10,106]);
  paper(W,[36,11,115,26,105,75,32,123],'stripe');
  arc(coral,64,71,58,24,1.32,5.84);
  paper(ochre,[19,99,69,84,87,157,118,175,103,226,18,226]);
  paper(sky,[3,159,47,123,76,145,26,196,1,189]);
  paper(K,[87,142,111,120,101,225,61,214],'tar');
  line(K,3,[40,41,26,67,76,107,59,133,37,158,34,222]);
  yield; group=4;
  paper(K,[11,53,34,5,103,8,121,46,111,96,61,121,3,93],'tar');
  dot(jade,65,60,47,48);
  dot(rose,65,60,34,35);
  dot(ochre,66,59,25,24);
  dot(navy,66,59,14,16);
  paper(navy,[21,100,111,126,101,195,117,228,4,222,17,175]);
  paper(rose,[14,102,50,115,46,161,14,186,2,159]);
  paper(W,[87,151,111,147,109,225,75,224],'check');
  arc(ochre,53,176,47,27,-.44,2.89);
  yield; group=5;
  paper(W,[8,4,120,15,114,119,18,133],'ink');
  paper(jade,[4,34,92,8,48,95,18,103]);
  paper(rose,[66,39,117,74,69,98,95,146,64,177,33,140]);
  paper(coral,[44,83,86,68,90,95,53,135]);
  paper(K,[9,150,47,119,98,137,120,217,96,222,76,179,50,184,40,224,3,224],'dash');
  paper(ochre,[3,139,11,116,110,102,115,133]);
  arc(jade,74,211,49,24,3.29,6.5);
  line(navy,3,[91,34,63,62,81,116,39,150,21,192]);
  yield; group=6;
  paper(K,[23,13,102,3,116,69,84,144,16,116,1,71],'dots');
  paper(sky,[31,39,60,18,70,73,116,60,109,101,20,119]);
  paper(W,[13,112,71,82,102,121,116,220,19,224,1,188],'mesh');
  paper(coral,[10,127,45,120,57,195,15,211]);
  paper(navy,[47,194,112,146,123,175,112,223,62,224]);
  line(ochre,8,[10,53,85,29,98,69,50,121,74,166,60,214],true);
  yield; group=7;
  paper(W,[8,3,102,22,118,74,92,125,120,219,6,223,29,116],'tone');
  paper(navy,[3,24,62,40,30,98,4,93]);
  paper(orange,[44,8,104,17,88,130,50,103,72,66]);
  paper(jade,[33,59,59,105,45,147,86,192,6,186]);
  paper(K,[53,147,113,101,118,174,86,215,54,195],'tar');
  arc(rose,69,131,55,35,2.18,5.73);
  paper(ochre,[1,204,59,189,105,215,100,225,11,221]);
  yield; group=8;
  paper(coral,[6,49,50,3,98,18,123,73,84,116,5,90]);
  paper(ochre,[15,31,40,10,34,73,81,88,39,130]);
  paper(navy,[49,79,91,25,113,76,83,62,71,111]);
  paper(K,[8,111,106,99,119,163,108,212,60,193,5,229],'tar');
  paper(W,[49,98,89,108,101,218,73,220,68,145,20,153],'stripe');
  arc(orange,42,189,40,23,2.47,6.67);
  line(sky,6,[1,93,112,120,94,174,72,163,88,145,110,183,106,224]);
  group=0; line(orange,4,[91,35,113,51,89,84,67,108,53,151]);
  group=1; paper(W,[14,181,56,166,65,182,28,202],"stripe",.67);
  group=2; line(K,2,[24,16,36,55,61,83,91,73,105,53]);
  group=3; paper(rose,[28,164,58,144,52,179,39,212,29,201]);
  group=4; line(sky,3,[103,76,106,124,71,137,49,167,83,190]);
  group=5; paper(W,[32,22,73,14,51,35,30,48],"tone");
  group=6; paper(ochre,[39,165,64,155,88,193,56,206]);
  group=7; line(navy,3,[112,181,70,166,43,181,39,204,59,218]);
}

let current, pending, scene=-1, width=0,height=0, start, rafStarted=false;
let mouseX=0,mouseY=0;
// 只保留当前幕和一份待装版的纸层，分批剪出下一幕。
function* assemble(id){
  state=1967+variant*8731+id*731;
  grain ||= fibers();
  state=1732+id;
  const base=id===1 ? null : stock(id===0?R:'#232124');
  yield;
  state=9736+variant*9357;
  layers=[];
  yield* [tower,gallery,burst][id]();
  return {base,layers};
}
function prepare(id){
  if(pending?.id!==id) pending={id,work:assemble(id)};
  if(!pending.ready) pending.ready=pending.work.next().value;
  return pending.ready;
}
function draw(t) {
  const id=floor(t/4), local=t-id*4;
  if(scene!==id) {
    do { current=prepare(id); } while(!current);
    pending=null;
    scene=id;
  }
  const {base,layers}=current;
  const scale=min(width/540,height/960);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='white'; ctx.fillRect(0,0,width,height);
  ctx.setTransform(scale,0,0,scale,(width-540*scale)/2,(height-960*scale)/2);
  ctx.save();
  if(base){
    ctx.drawImage(base,22,30,496,900);
    ctx.beginPath(); ctx.rect(22,30,496,900); ctx.clip();
  }
  const tick=floor(local*9), beat=tick/9, grid=id===1;
  const pose=id===0?13/9:2;
  const cut=max(0,(beat-3.55)*2.25,(.34-beat)*2.94);
  const direction=beat>2?1:-1;
  for(const layer of layers) {
    const {image,shade,x,y,w,h,group:g,phase,depth,brush}=layer;
    const step=beat-pose;
    const sway=(sin(step*4+phase)-sin(phase))*depth;
    const kick=sin(step*3+g*1.62)-sin(g*1.62);
    const drift=cos(step*6+phase)-cos(phase);
    const jump=grid?max(0,cos(step*3.15-g*.7))**7:0;
    const turn=grid && depth>.6 ? 1-jump*.34:1;
    const lift=depth*(grid?2:6);
    const dx=(grid?1.7:4)*sway+mouseX*lift+kick*(grid?1:3)
             +direction*cut**2*cos(g*5+phase*.15)*125;
    const dy=(grid?1:3)*drift*depth+mouseY*lift-jump*9
             +direction*cut**2*sin(g*5+phase*.15)*125;
    ctx.save();
    if(grid) ctx.translate(35+(g%3)*174,70+floor(g/3)*294);
    ctx.translate(x+dx,y+dy);
    ctx.rotate(sway*.045+kick*.012+variant*.033*cos(phase)+cut*direction*.21);
    ctx.scale(turn,1);
    if(!brush){
      ctx.globalAlpha=.24;
      ctx.drawImage(shade,-w/2+.85+mouseX*depth,-h/2+1.25+mouseY*depth,w,h);
      ctx.globalAlpha=1;
    }
    ctx.drawImage(image,-w/2,-h/2,w,h);
    ctx.restore();
  }
  ctx.restore();
}
let lastTick=-1, dirty=false;
function animate(){
  const t=max(0,(performance.now()-start)/1000)%12;
  const tick=floor(t*9);
  if(width && height) {
    if(tick!==lastTick || dirty) {
      draw(t);
      dirty=false;
      lastTick=tick;
    } else if(t%4>.35) {
      prepare((scene+1)%3);
    }
  }
  requestAnimationFrame(animate);
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0){
    width=height=0;
    return;
  }
  const dpr=min(3,devicePixelRatio||1);
  const a=ceil(w*dpr),b=ceil(h*dpr);
  if(width===a && height===b) return;
  canvas.width=width=a; canvas.height=height=b;
  draw((still??(start===undefined?0:(performance.now()-start)/1000))%12);
  if(still===null && !rafStarted){
    start=performance.now();
    rafStarted=true;
    requestAnimationFrame(animate);
  }
}
function shuffle(){
  if(still!==null) return;
  variant=(variant+1)%4;
  pending=null;
  scene=-1; dirty=true;
}
canvas.addEventListener('pointermove',e=>{
  if(still!==null||!width||!height) return;
  mouseX=e.clientX/canvas.clientWidth*2-1;
  mouseY=e.clientY/canvas.clientHeight*2-1;
  dirty=true;
});
canvas.addEventListener('pointerleave',()=>{mouseX=mouseY=0; dirty=true;});
canvas.addEventListener('click',shuffle);
window.addEventListener('keydown',e=>{
  if(e.code==='Space' && !e.repeat){ e.preventDefault(); shuffle(); }
});
window.addEventListener('resize',resize);
if(typeof ResizeObserver !== 'undefined'){
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.documentElement);
}
resize();
