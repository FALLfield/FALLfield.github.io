(() => {
'use strict';
const screen = document.querySelector('canvas'), display = screen.getContext('2d');
const W=1080,H=1920, TAU=2*Math.PI, {sin,cos,abs,pow,floor,exp}=Math;
const target=parseFloat(new URLSearchParams(location.search).get('t'));
const fixed=Number.isFinite(target)&&target>=0 ? target :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
const cache=[];
let g, seed, scene, valid=false, running=false, start, pulse=-10, mx=0, my=0;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function layer(w=W,h=H){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el.getContext('2d',{willReadFrequently:true});
}
function grad(x,y,X,Y,...stops){
  const f=g.createLinearGradient(x,y,X,Y);
  stops.forEach((c,i)=>f.addColorStop(i/(stops.length-1),c));
  return f;
}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function draw(p,c,s,w=1){
  if(typeof p==='string')p=new Path2D(p);
  if(c){g.fillStyle=c;g.fill(p,'evenodd')}
  if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke(p)}
}
function ellipse(x,y,r,h=r){
  const p=new Path2D();p.ellipse(x,y,r,h,0,0,TAU);return p;
}
function disc(x,y,r,c,s,w){draw(ellipse(x,y,r),c,s,w)}
function line(x,y,X,Y,s,w){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=s;g.lineWidth=w;g.stroke()}
function shifted(p,x,y){const q=new Path2D();q.addPath(p,new DOMMatrix().translate(x,y));return q}
function grain(amount,ceramic=false){
  const {width:w,height:h}=g.canvas,im=g.getImageData(0,0,w,h),d=im.data;
  for(let k=0;k<d.length;k+=4){
    if(!d[k+3])continue;
    let z=(rand()+rand()-1)*amount;
    if(ceramic && rand()<.05)z+=rand()<.52?-54:70;
    d[k]+=z;d[k+1]+=z;d[k+2]+=z;
  }
  g.putImageData(im,0,0);
}

// Longitudinal fibres, arching growth rings and local interruptions at knots.
function timber(w,h,pitch){
  const ctx=layer(w,h),im=ctx.createImageData(w,h),d=im.data;
  const fibre=Float32Array.from({length:w*3},()=>rand()+rand()-1);
  const bands=Array.from({length:Math.ceil(w/pitch)+1},()=>({
    tint:rand()*32-15, knot:rand()*h, offset:.24+rand()*.5, phase:rand()*9
  }));
  for(let y=0;y<h;y++){
    const a=sin(y*.008),b=sin(y*.021),c=sin(y*.064);
    for(let x=0;x<w;x++){
      const n=floor(x/pitch),pl=bands[n],u=(x/pitch-n),v=(y-pl.knot)/pitch;
      const du=u-pl.offset, rr=du*du*23+v*v*1.7;
      const warp=1/(1+rr*3),f=pl.phase;
      const s=x+pitch*(du*warp*.86+.018*sin(y/pitch*1.8+f+u*3))+
        (1.7*a+.55*b+.22*c)*sin(x*.027+f)+.32*rand();
      const ring=Math.sqrt((du+.012*a)**2*1.7+.027*(v+.7)**2+.007);
      const t=ring*pitch*.36+1.3*sin(s*.07)+.6*a+.18*b+f;
      const fl=s+w,ix=floor(fl),fr=fl-ix;
      const streak=(fibre[ix]*(1-fr)+fibre[ix+1]*fr);
      const vein=.5+.5*cos(t+.16*sin(3*t)+.26*rand());
      const dark=pow(vein,10)*(18+26*(.5+.5*sin(t*.19+f)));
      let l=pl.tint+9*sin(s*.09+f)+4*sin(s*.37)+streak*27+
        6*sin(t*.29)-dark-74*warp*warp+18*(rand()+rand()-1);
      if(u*pitch<1.6)l-=35;
      if((1-u)*pitch<1.2)l+=21;
      const k=(y*w+x)*4;
      d[k]=181+l;d[k+1]=99+l*.83;d[k+2]=50+l*.64;d[k+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
  return ctx.canvas;
}
function stone(x,y,w,h){
  rect(x,y,w,h,grad(x,y,x+w,y,'#a99e8f','#e8dfcd','#c2b6a4'));
  for(let i=0;i<w*h/40;i++)rect(x+rand()*w,y+rand()*h,rand()*3,rand()*2,'#31211732');
}
function hall(act){
  const far=act===0, dx=far?235:443, dy=far?365:610, base=far?1534:2100;
  rect(0,0,W,H,grad(0,0,0,H,'#b5d4de','#405668','#10242f','#7998a9'));
  // Reflections of structural bays and recessed ceiling panels.
  for(let i=-2;i<7;i++){
    const x=60+i*dx;
    rect(x,0,dx,base,grad(x,0,x+dx,0,'#142731c9','#213b4980','#56869b44','#081523a0'));
    rect(x+38,0,14,base,'#c9e4f323');
    rect(x+54,0,6,base,'#0b172376');
    for(let j=-1;j<5;j++){
      const y=(far?184:394)+j*dy;
      rect(x,y,dx,dy,rand()<.5?'#06223342':'#bddaff0f');
      for(let k=0;k<7;k++)rect(x,y+15+k*7,dx,3,'#0b141b50');
      rect(x+9,y+64,dx-20,4,'#10171eb3');
      rect(x+10,y+68,dx-20,1,'#a1987d');
      if(rand()<.57)rect(x+42,y+71,dx*.46,3,'#ffcd80bb');
      draw(ellipse(x+dx*.68,y+96,6,2.2),'#ffffea');
    }
  }
  for(let i=0;i<9;i++){
    let x=rand()*W;
    rect(x,0,3,base,'#abc3da29');
    rect(x+6,0,rand()*24,base,'#090f1a22');
  }
  draw('M-80 600L1200 -126V32L-80 770Z','#e6f9ff46');
  draw('M-80 815L1200 77V96L-80 838Z','#aec6d566');
  if(far){
    // Stone arcade and dark recessed transom over a paved forecourt.
    rect(0,1462,W,98,'#12181a');
    rect(0,1556,W,364,grad(0,1556,0,H,'#827a6e','#dfd6c5','#bcad9a'));
    for(let y=1563;y<H;y+=18+(y-1556)*.12)line(0,y,W,y,'#483c3077',1.6);
    for(let x=-900;x<2100;x+=142)line(x,1556,x+(x-540)*1.6,H,'#37291e88',1.6);
    draw('M0 1560H910L630 1730H0Z','#0c1b2980');
    for(const x of [-68,1010]){
      stone(x,0,128,1571);
      rect(x,0,128,1571,grad(x,0,x+128,0,'#fffad766','#746b5c18','#1a2227bb'));
    }
  }
}
function reflection({id},light){
  const far=id===0, dx=far?235:443, dy=far?365:610, base=far?1462:2000;
  g.save();g.beginPath();g.rect(far?60:0,0,far?950:W,base);g.clip();
  g.save();g.transform(1,-.56+.065*my,0,1,0,(far?460:655)+light*165);
  rect(0,-285,W,246,grad(0,-285,0,-39,'#c6eaffaa','#e1feffe0','#fffdf4d6'));
  rect(0,-29,W,13,'#f8fdffb9');
  rect(0,406,W,74,'#c8ecff66');rect(0,493,W,8,'#c8ecff99');
  for(let x=51;x<W;x+=162)rect(x, -285,9,246,'#18304177');
  g.restore();
  for(let y=far?184:394;y<base;y+=dy){
    rect(0,y,W,17,'#080f16');rect(0,y,W,2,'#8a9ea3');rect(0,y+12,W,1.5,'#41535d');
  }
  for(let x=60;x<W;x+=dx){
    rect(x-7,0,22,base,grad(x-7,0,x+15,0,'#58656a','#10181f','#01060d','#263139'));
    rect(x-5,0,1.5,base,'#9db3bc');
  }
  g.restore();
  if(id===2){
    rect(0,0,192,H,grad(0,0,192,0,'#fffbe7','#fffce8a0','#fffbdf00'));
    rect(0,0,192,560,grad(0,0,0,560,'#fffbeddd','#fff8e400'));
  }
  if(!far)return;
  draw('M84 1509H1004L1070 1650H6Z','#f6ecd4');
  draw('M85 1515H993L1048 1637H26Z','#b3a795');
  for(const [x,y,w] of [[62,1566,184],[405,1613,206],[815,1579,188]]){
    const end=x+(1637-y)*(3.3+light);
    draw(`M${x} ${y}h${w}L${end+w} 1637H${end}Z`,'#15212baa');
  }
  rect(6,1650,1064,84,grad(6,1650,1064,1650,'#c9ba9f','#9c8d78','#756553'));
  rect(6,1650,1064,4,'#fff8e2');rect(6,1734,1064,12,'#362c22');
  for(let x=246;x<1080;x+=369)line(x,1654,x,1734,'#47372a',1.3);
  g.drawImage(scene.aggregate.canvas,0,1510);
  draw('M0 1745H1080V1915L808 1794H0Z','#1c253150');
  draw('M0 1822L247 1920H413L151 1822Z','#19253266');
}

// Each plank is cut through. The last path in each set describes its mortises.
const crown=[
'M80 122 Q78 93 91 91 L168 90 C193 90 193 76 170 73 L120 73 Q96 72 100 48 C108 6 137 3 161 4 Q197 3 202 20 Q209 44 238 44 Q262 45 260 70 L260 105',
'M80 122 L80 74 Q80 54 108 50 Q133 47 135 22 Q135 4 165 2 L184 2 Q202 3 202 28 L199 72 Q198 94 219 85 Q229 82 228 43 Q228 25 248 37 Q262 44 260 105',
'M80 122 C72 34 106 30 146 32 L181 33 Q195 33 197 15 C201 -5 246 -4 253 16 Q265 36 246 43 L209 56 Q190 66 210 73 L245 76 Q261 76 260 105'
];
const trunk=`Q322 106 321 129 L320 160 Q317 178 296 178 L248 178 Q226 182 242 195 L284 200
Q310 202 307 232 C303 255 276 260 281 278 Q339 269 333 307 L331 368 Q329 388 297 389
L257 386 C228 384 225 399 252 404 Q294 409 294 440 Q293 463 270 469
Q245 474 258 488 C278 504 334 474 331 532 L328 573 Q327 590 307 594 L209 606
C191 610 193 624 213 625 L264 625 Q287 626 286 658 L282 760 C282 796 337 773 335 825
L331 898 Q330 934 305 937 L246 935 C214 936 207 950 234 955 Q291 962 291 997
L287 1022 Q284 1040 263 1044 Q228 1050 222 1066 Q221 1084 262 1084 Q312 1083 311 1114
L310 1157 Q308 1179 280 1181 Q243 1184 242 1223 L240 1320 L50 1320
L54 1187 C56 1150 8 1168 7 1134 L4 1066 Q4 1044 23 1043 L102 1042 C123 1042 126 1027 104 1023
L37 1018 Q9 1015 13 988 C13 944 82 962 81 926 C79 903 24 912 23 875
L21 821 Q21 802 35 794 C53 787 53 765 31 764 Q-2 768 3 725 L6 669 Q8 647 36 647 L91 646
C126 642 123 626 90 626 C20 626 34 594 29 553 Q26 513 53 509 Q87 504 80 482 Q77 472 49 469
Q6 467 10 440 L13 339 Q15 315 56 314 C111 311 115 295 78 288 Q44 287 43 265
Q42 245 56 242 C77 234 82 217 48 217 Q7 215 7 192 L8 148 Q8 122 37 122 Z`;
const windows=`M175 116 Q170 98 202 97 L231 97 Q224 131 190 131 Q179 131 175 116Z
M94 148 Q100 135 122 139 Q148 144 145 161 Q138 181 92 172Z
M215 242 C241 208 277 218 269 237 Q263 263 214 262Z
M237 304 C242 333 236 370 217 366 Q197 363 209 325Z
M80 399 Q121 372 148 384 Q171 401 139 412 L94 423 Q78 423 80 399Z
M174 500 Q183 462 227 467 Q242 496 203 507Z
M148 624 C145 565 188 549 188 574 C188 602 171 653 148 624Z
M67 702 Q70 667 100 671 Q118 674 117 701 L116 778 C115 851 66 854 67 817Z
M176 708 Q178 680 247 683 Q251 711 217 717Z
M203 897 Q195 834 222 811 C257 780 274 815 260 858 Q249 893 203 897Z
M98 946 C118 908 144 909 166 914 Q161 950 98 946Z
M160 1040 Q154 1001 213 997 Q234 1024 201 1037Z
M74 1131 Q72 1082 111 1080 Q144 1081 137 1111 Q129 1139 74 1131Z
M184 1186 Q168 1135 205 1125 Q229 1123 218 1168Z`;
const joins=`M41 217 C80 216 119 204 158 180 L204 171 Q221 170 249 194 M157 181 L157 253
Q157 284 182 294 L209 307 Q233 318 247 347 L298 389 M10 444 L64 448 C121 450 130 466 204 431 L250 398
M122 453 C146 471 128 521 137 548 L160 581 M46 642 Q92 690 161 660 L224 611
M164 659 L163 810 Q160 846 129 868 L59 898 M163 801 Q205 770 283 754
M60 1040 Q134 1048 143 1012 C162 932 203 963 239 943 M143 1012 L168 1090 Q174 1123 157 1151 L51 1213 M158 1150 L254 1191`;
const pins=[[91,119],[249,97],[309,124],[307,166],[23,137],[22,202],[90,205],[173,186],[294,213],[287,259],[57,276],[26,333],[317,289],[319,370],[251,364],[260,418],[24,448],[53,435],[41,543],[52,605],[121,604],[317,520],[311,578],[156,685],[23,665],[20,735],[272,644],[268,749],[34,866],[54,816],[320,811],[316,918],[179,798],[31,991],[274,1008],[19,1058],[22,1126],[295,1101],[297,1161],[70,1207],[220,1222],[62,1308],[228,1308]];
const macro=`M247 -70 L1330 -70 L1330 2150 L164 2150
C130 1774 399 1607 284 1375 C218 1248 75 1334 85 1134 Q89 1081 150 1074 L366 1060
C463 1051 446 953 371 957 L276 958 C154 964 258 787 169 609 C85 447 99 367 191 352
L367 323 C476 305 477 217 398 216 L250 209 Q182 201 218 80Z
M621 273 C602 174 712 108 809 127 Q788 267 621 273Z
M818 655 C803 587 914 481 1118 492 L1116 786 Q957 779 880 884 Q831 902 825 847Z
M421 1513 Q410 1394 465 1338 Q589 1229 728 1295 C687 1464 602 1508 421 1513Z
M870 1856 Q853 1710 1120 1666 L1115 1801 Q964 1901 870 1856Z`;
const macroJoin=`M111 370 C349 366 574 265 691 377 Q724 409 755 499 L836 610
M267 964 C469 952 621 1085 746 1064 Q810 1054 908 943 L1111 917
M730 1064 L751 1249 Q756 1319 701 1367 M315 1524 Q467 1563 585 1620 Q700 1664 848 1537 L1120 1415`;
function bolt(x,y,r){
  disc(x+r*.2,y+r*.28,r*1.08,'#2c0f09a6');
  disc(x,y,r,grad(x-r,y-r,x+r,y+r,'#fff2b0','#d99262','#82432c','#c67a4e'),'#723421',r*.07);
  disc(x,y,r*.62,'#66311d');
  disc(x+r*.07,y+r*.1,r*.54,grad(x,y-r*.45,x,y+r*.6,'#fff2c6','#dc9463','#742918'));
  disc(x,y,r*.22,'#4a2418');
  line(x-r*.34,y+r*.19,x+r*.36,y-r*.21,'#24100e',r*.11);
}
function panel(id,variant,matrix,dx,dy){
  const close=id===2;
  const local=new Path2D(close?macro:crown[variant]+trunk+windows);
  const cut=new Path2D();cut.addPath(local,matrix);
  const depth=Math.ceil(Math.hypot(dx,dy)/2);
  g.lineJoin='round';
  for(let k=depth;k>=0;k--){
    const a=k/depth;
    const col=a>.95?'#4d1b0f':a>.91?'#fb9557':a>.86?'#80271a':a>.17?
      grad(0,0,0,H,'#66100c','#cb3118','#350405','#9f170c','#eb4620','#400504','#b32b12'):
      a>.14?'#4b1307':a>.05?'#e77d37':'#ffb35d';
    draw(shifted(cut,dx*a,dy*a),col);
  }
  // Occlusion along the inside of the deep cuts.
  g.save();
  const sides=new Path2D();sides.rect(-400,-100,W+800,H+300);sides.addPath(cut);
  g.clip(sides,'evenodd');
  g.globalCompositeOperation='source-atop';
  // A dark bevel against the veneer falls away to a thin strip of reflected light.
  for(let i=1;i<=8;i++)draw(shifted(cut,dx*i/10,dy*i/10),'#18000219');
  if(close){
    for(let i=0;i<6700;i++){
      let x=rand()*W,y=rand()*H;
      line(x,y,x+rand()*14,y-3,rand()<.5?'#ffab7822':'#31060039',.4+rand());
    }
  }
  g.restore();
  const box=id?[0,0,W,H]:[floor(matrix.e)+(matrix.a<0?-320:0),0,358,1640];
  g.save();g.clip(cut,'evenodd');
  g.drawImage(timber(box[2],box[3],close?246:id===1?146:46),box[0],box[1]);
  rect(0,0,W,H,grad(0,0,W,H,'#ffbe6845','#e9903430','#44140344','#24101399'));
  g.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f);
  const seam=new Path2D(close?macroJoin:joins),u=close?6:1;
  draw(shifted(seam,0,u),null,'#f6b26e',u*2.1);
  draw(seam,null,'#30130c',u*2.2);
  draw(seam,null,'#110708',u);
  const rivets=close?[[193,410],[276,157],[490,288],[717,365],[757,579],[890,450],[872,932],[957,980],[730,1113],[158,1160],[303,1292],[370,1511],[636,1578],[885,1454],[371,1649],[589,1676]]:pins;
  rivets.forEach(([x,y])=>bolt(x,y,close?20:3.5));
  g.restore();
  draw(cut,null,'#54200c',close?5:1.4);
  draw(shifted(cut,1,1.3),null,'#ffc075ac',close?3:1);
  return cut;
}

const milk='#f6e5c5',ink='#10243a',blue='#164268',jade='#559a92',rust='#ac4123',gold='#dfa147';
function star(n,r,R,angle=0){
  const p=new Path2D();
  for(let i=0;i<n*2;i++){
    const a=TAU*i/(2*n)+angle,l=i%2?r:R;
    p.lineTo(l*sin(a),-l*cos(a));
  }
  p.closePath();return p;
}
function turn(n,fn){
  g.save();for(let i=0;i<n;i++){fn(i);g.rotate(TAU/n)}g.restore();
}
function relief(p,c,border=ink,w=1.5){
  draw(shifted(p,1.6,2.9),'#481d1690','#43180466',1.8);
  draw(shifted(p,-.5,-1.3),milk,milk,1.8);
  draw(p,c,border,w);
}
function disk(){
  const p=new Path2D();
  for(let i=0;i<160;i++){
    const a=TAU*i/160,r=99+1.05*sin(a*3+.5)+.55*cos(11*a)+.3*rand();
    p.lineTo(r*cos(a),r*sin(a));
  }
  p.closePath();return p;
}
const shield='M-70 -91 Q-55 -88 -36 -98 L-5 -113 Q4 -117 12 -111 L48 -94 L76 -91 L73 -38 Q74 -17 60 -11 L59 39 Q52 79 1 115 Q-48 89 -58 40 L-61 -11 Q-74 -18 -72 -39Z';
const pot='M-60 -86 Q-67 -73 -56 -67 L-45 -64 Q-37 -42 -74 -16 C-124 28 -74 67 -43 75 L-45 87 L45 87 L43 75 C95 51 111 11 70 -19 Q38 -43 46 -64 Q69 -67 61 -86Z';
function astrolabe(){
  for(const [r,w] of [[95,1.4],[92,.7],[88,2.8],[76,1.5],[73,.7]])disc(0,0,r,null,ink,w);
  turn(12,i=>{
    const c=i%3===0?rust:ink;
    draw('M-8 -81 L0 -86 L8 -81 L0 -78Z',c);
    disc(11,-81,1.6,ink);disc(-11,-81,1.6,ink);
    draw('M15 -84 L21 -75 L26 -81',null,blue,1.5);
  });
  draw('M-45 -53 A70 70 0 1 1 -65 26 C-8 49 22 -11 -45 -53Z',ink);
  draw('M-39 -48 C10 -7 -8 47 -62 30',null,rust,1.6);
  for(let i=0;i<51;i++){
    let a=rand()*TAU,r=36+rand()*29,x=cos(a)*r,y=sin(a)*r;
    if((x+43)**2+(y+10)**2<48**2)continue;
    disc(x,y,rand()*1.15+.28,milk);
  }
  g.save();g.rotate(-.55);
  draw(ellipse(0,0,70,23),null,gold,1.6);
  draw(ellipse(0,0,57,38),null,jade,1);
  disc(63,10,4.9,rust,milk,1.6);
  disc(-60,-12,3.8,blue,milk,1.2);g.restore();
  g.save();g.rotate(.22);
  turn(8,i=>{
    const len=i%2?41:66;
    draw(`M-8 -10 L0 -${len} L8 -10Z`,milk,ink,1.1);
    draw(`M0 -10 L0 -${len-3} L7 -10Z`,i%2?gold:rust);
  });
  g.restore();
  relief(ellipse(0,0,18),gold);
  disc(0,0,12,ink);disc(0,0,8,rust,milk,1.1);
  for(const [x,y,r] of [[-48,-17,10],[32,-38,6],[16,54,6],[-32,44,4]]){
    g.save();g.translate(x,y);draw(star(4,r*.24,r),x===-48?blue:milk);g.restore();
  }
}
function paint(type,base){
  const dark=base===milk?ink:milk;
  if(type===0){astrolabe();return}
  if(type===1){
    turn(8,i=>{
      relief(new Path2D('M0 -103 L21 -49 L0 -21 L-21 -49Z'),i%2?jade:milk);
      draw('M0 -95 L0 -31 L-14 -50Z',i%2?ink:rust);
      draw('M0 -81 L9 -49 L0 -40',null,ink,1.4);
    });
    disc(0,0,30,milk,ink,3);draw(star(8,13,26),ink);disc(0,0,10,gold);return;
  }
  if(type===2){
    for(const y of [-76,-64,-42,-36,-21,52,62,76])line(-110,y,110,y,dark,3);
    for(let i=-4;i<=4;i++){
      const x=i*36;
      g.save();g.translate(x,15);
      relief(new Path2D('M-18 0L0 -34L18 0L0 34Z'),i%2?rust:blue);
      draw('M0 -23 L11 0 L0 23 L-11 0Z',milk);
      draw('M0 -14 L6 0 L0 14 L-6 0Z',jade);
      g.restore();disc(x,-52,6,rust);
    }
    return;
  }
  if(type===3||type===4){
    g.save();g.scale(.89,.91);draw(shield,null,dark,3);g.scale(.91,.92);draw(shield,null,dark,1.3);g.restore();
    g.translate(0,-28);
    if(type===3){
      relief(ellipse(0,0,43),ink,milk);
      draw('M-20 -28 A34 34 0 1 1 -27 22 Q10 8 -20 -28Z',gold);
      draw(star(4,4,17),milk);
      for(let i=-2;i<=2;i++){
        let y=103-Math.abs(i)*16;
        line(i*14,48,i*14,y,dark,2.4);disc(i*14,y,4,milk);
      }
    }else{
      relief(star(6,20,47),rust);
      disc(0,0,13,ink,milk,2);
      for(let i=0;i<4;i++)draw(shifted(new Path2D('M-40 40L0 68L40 40'),0,16*i),null,i%2?jade:ink,6);
    }
    return;
  }
  disc(0,0,92,null,dark,3);disc(0,0,85,null,dark,1.6);
  if(type===5){
    g.rotate(.5);
    for(let i=-1;i<=1;i+=2){
      relief(ellipse(i*24,0,47),i===1?blue:rust,milk);
      disc(i*24,0,34,null,milk,2);
    }
    draw(ellipse(0,0,78,20),null,gold,4);disc(0,0,10,milk);return;
  }
  if(type===6){
    for(let i=0;i<6;i++){
      let arc=new Path2D();arc.arc(-14,11,14+i*13,-3.38,.8);
      draw(arc,null,[ink,rust,ink,jade,ink,rust][i],7);
    }
    relief(ellipse(-14,11,15),gold);draw('M-76 27 H-24 L8 66Z',blue);return;
  }
  turn(8,i=>{
    relief(new Path2D('M-15 -44 Q-12 -67 0 -79 Q17 -61 15 -44 L0 -18Z'),i%2?milk:jade);
    draw('M0 -28 L-7 -57 L0 -68 L7 -57Z',ink);
  });disc(0,0,23,rust,milk,2);draw(star(6,6,17),milk);
}
// Pigment applied over a slightly irregular clay blank, under a crazed glaze.
function fired(type,r,base){
  const old=g,size=Math.ceil(r*2.5);
  g=layer(size,size);g.translate(size/2,size/2);g.scale(size/240,size/240);
  g.lineJoin='round';
  const p=type===1?star(8,56,111):type===2?new Path2D(pot):[3,4].includes(type)?new Path2D(shield):disk();
  draw(p,base);
  g.save();g.clip(p);
  paint(type,base);
  g.restore();
  g.save();g.clip(p);
  rect(-120,-120,240,240,grad(-89,-62,69,84,'#fff6de4a','#fff5c700','#85430d1c','#48210a59'));
  for(let i=0;i<210;i++){
    const x=rand()*200-100,y=rand()*200-100;
    disc(x,y,.08+rand()**5*1.1,rand()<.5?'#512a1863':'#fffcdf91');
  }
  if(r>110){
    for(let i=0;i<29;i++){
      let x=rand()*210-105,y=rand()*210-105;
      const crack=new Path2D();crack.moveTo(x,y);
      for(let j=0;j<8;j++)crack.lineTo(x+=rand()*6-1.8,y+=rand()*7-2);
      draw(crack,null,'#55372145',.23);
    }
    // Broken mullion highlights in the glaze.
    g.rotate(-.32);
    for(let i=0;i<3;i++)rect(-64+i*12,-95,10,139,grad(0,-95,0,44,'#fbffff00','#ebffff4c','#e6ffff00'));
    g.rotate(.32);
  }
  draw(p,null,'#44200f77',6);draw(p,null,'#ffedc5',2.6);
  draw(shifted(p,1.4,2),null,'#fffcddaa',1.1);
  g.restore();
  grain(29,true);
  const face=g.canvas;g=old;
  return {p,face};
}

const plaques=[
  [148,57,38,1],[249,146,40,2],[55,172,33,3],[147,251,54,0],
  [288,323,33,7],[60,367,32,6],[191,411,32,4],[109,531,45,5],[278,540,31,1],
  [67,588,19,2],[245,661,28,3],[154,753,31,6],[268,780,28,4],[78,861,35,1],
  [170,897,28,2],[266,903,24,5],[66,993,25,4],[245,999,37,7],[163,1078,29,1],
  [46,1100,25,3],[265,1134,29,6],[134,1190,42,0],[193,1276,22,4]
];
function mount(id,cut,x,y,r,type,angle){
  const close=id===2, sx=close?.73:id===1?.98:1,sy=id===1?.91:1;
  const base=[milk,milk,milk,jade,milk,jade,milk,rust][type];
  const {p,face}=fired(type,r,base);
  const matrix=new DOMMatrix([sx*r/100,close?-.15*r/100:0,close?.06*r/100:0,sy*r/100,x,y]).rotate(angle);
  const shape=new Path2D();shape.addPath(p,matrix);
  const dx=close?-r*.125:-r*.06,dy=close?r*.01:r*.12;
  const inside=g;
  g=scene.objects;
  for(let k=Math.ceil(Math.hypot(dx,dy));k>0;k--){
    const a=k/Math.ceil(Math.hypot(dx,dy));
    const c=grad(x,y-r,x,y+r,'#fffae5','#ffeccc','#c78f64','#74422b','#472312');
    draw(shifted(shape,dx*a,dy*a),a>.93?'#683822':a>.87?'#f6c38b':c);
  }
  g.save();g.setTransform(matrix);g.drawImage(face,-120,-120,240,240);g.restore();
  if(close){
    g.save();g.clip(shape);
    const flare=g.createRadialGradient(x+r*.41,y-r*.59,0,x+r*.41,y-r*.59,r*.46);
    flare.addColorStop(0,'#fffdfa7c');flare.addColorStop(1,'#fffdfa00');
    rect(x-r,y-r,r*2,r*2,flare);
    for(let i=0;i<r*r*.15;i++){
      const u=rand()-.5,v=rand()-.5;
      const a=pow(1-abs(u)*2,3);
      g.globalAlpha=a*rand();
      rect(x+r*(.42+u*.24),y+r*(v*1.45-.25),rand()*2,rand()*2.7,'#fffffc');
    }
    g.restore();
  }
  g=inside;
  scene.mounts.push({x,y,r,shape,cut});
}
function build(id){
  seed=94821+id;
  scene={id,back:layer(),wood:layer(),objects:layer(),mounts:[]};
  g=scene.back;hall(id);grain(11);
  if(!id){
    g=scene.aggregate=layer(W,230);
    for(let i=0;i<32000;i++){
      const x=rand()*W,y=rand()*226;
      if(y<133 && (x<91-y*.55||x>996+y*.47))continue;
      rect(x,y,y<133?rand()*5:rand()*8,rand()*2.8,rand()>.52?'#190d0732':'#fff5ce47');
    }
  }
  g=scene.wood;
  if(id===2){
    const cut=panel(id,0,new DOMMatrix(),-143,47);
    mount(id,cut,878,231,165,3,3);
    mount(id,cut,557,806,375,0,-9);
    mount(id,cut,850,1424,201,4,4);
  }else{
    const towers=id===0?[
      [0,.91,-.029,.87,36,404],[2,-.92,-.016,.95,1042,308],[1,1.04,0,1.075,367,174]
    ]:[[1,3.08,-.11,2.99,27,150]];
    for(const [v,s,b,h,x,y] of towers){
      const m=new DOMMatrix([s,b,id?-.068:0,h,x,y]);
      const cut=panel(id,v,m,id?-29:-14,id?51:17);
      plaques.forEach(([u,z,r,t],i)=>{
        if(id && i>8)return;
        const pos=m.transformPoint({x:u,y:z});
        const type=v===1?t: (v===0?
          [2,4,6,1,5,3,7,0,4,3,2,1,6,4,7,0,6,2,3,5,7,1,4]:
          [4,6,0,3,2,7,1,6,5,3,2,4,7,5,1,0,3,6,2,7,3,4,0])[i];
        mount(id,cut,pos.x,pos.y,r*Math.abs(s),type,rand()*15-7.5);
      });
    }
  }
  grain(9);
  if(id>0){g=scene.objects;grain(12,true)}
}
function lightPass(time){
  const {id,back,wood,objects,mounts}=scene;
  const dt=time-pulse,flash=dt<1.15?sin(Math.PI*dt/1.15)**2:0;
  const sun=.46*sin(time*TAU/12)+mx*.7+.65*flash;
  const close=id===2;
  g.drawImage(back.canvas,0,0);reflection(scene,sun);
  g.drawImage(wood.canvas,0,0);
  // Moving occluder above the courtyard.
  g.save();g.transform(1,-.56+.065*my,0,1,0,sun*175);
  rect(-5,-1800,W+10,2310,'#07162947');
  rect(-5,545,W+10,23,'#0d233535');
  rect(-5,1850,W+10,1400,'#0b1a2945');
  g.restore();
  for(const {x,y,r,cut,shape} of mounts){
    const tx=(close?-.63:.42)*r+sun*r*.28,ty=(close?.43:.55)*r+my*r*.21;
    g.save();g.clip(cut,'evenodd');
    draw(shifted(shape,tx*1.02,ty*1.04),'#16080857');
    draw(shifted(shape,tx,ty),'#2007029c');
    g.restore();
    const ax=close?(r>300?-r*.924:-r*.96):-r*.77,ay=close?r*.14:r*.38;
    disc(x+ax,y+ay,r*.085,'#330d0b');
    line(x+ax,y+ay,x,y,'#400e09',r*.12);
    line(x+ax,y+ay-r*.04,x,y-r*.04,'#b14628',r*.035);
  }
  g.drawImage(objects.canvas,0,0);
  for(const {x,y,r,shape} of mounts){
    g.save();g.clip(shape);
    const p=x+r*(.53+sun*.27);
    rect(x-r,y-r,r*2,r*2,grad(p-r*.14,y,p+r*.14,y-r*.045,'#ffffff00',
      'rgba(255,255,238,'+(.14+flash*.39)+')','#ffffff00'));
    g.restore();
  }
}
const frame=layer();
function render(t){
  const phase=Math.max(0,t)%12,id=floor(phase/4);
  if(!cache[id]){build(id);cache[id]=scene}
  scene=cache[id];
  g=frame;lightPass(t);
  const z=1.016+.012*sin((phase-1.5)*.75);
  display.setTransform(screen.width/W*z,0,0,screen.height/H*z,
    screen.width*(1-z)/2,screen.height*(1-z)/2);
  display.drawImage(frame.canvas,0,0);
}
let last=-Infinity;
function tick(now){
  // A queued frame may precede the observer notification when an iframe collapses.
  if(!(innerWidth>0 && innerHeight>0 && screen.clientWidth>0 && screen.clientHeight>0))valid=false;
  if(valid&&now-last>=1000/30){
    render((now-start)/1000);
    last=now;
  }
  requestAnimationFrame(tick);
}
function resize(){
  const w=screen.clientWidth,h=screen.clientHeight;
  if(!(innerWidth>0&&innerHeight>0)||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0){valid=false;return}
  const dpr=Math.min(window.devicePixelRatio||1,W/w);
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if(valid&&screen.width===width&&screen.height===height)return;
  valid=true;screen.width=width;screen.height=height;
  start??=performance.now();
  render(fixed??(performance.now()-start)/1000);
  if(!running&&fixed===null){running=true;requestAnimationFrame(tick)}
}
screen.addEventListener('pointermove',e=>{
  if(!valid||fixed!==null)return;
  const b=screen.getBoundingClientRect();
  mx=2*(e.clientX-b.left)/b.width-1;my=2*(e.clientY-b.top)/b.height-1;
});
screen.addEventListener('click',()=>{if(valid&&fixed===null)pulse=(performance.now()-start)/1000});
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined'){
  const watch=new ResizeObserver(resize);
  watch.observe(screen);watch.observe(document.documentElement);
}
resize();
})();
