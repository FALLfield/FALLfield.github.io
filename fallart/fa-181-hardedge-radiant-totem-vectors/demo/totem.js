'use strict';
const canvas = document.querySelector('canvas');
const c = canvas.getContext('2d', {alpha:false});
const seek = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(seek) && seek >= 0 ? seek :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
const {PI, sin, cos, abs, min, max} = Math;
const ink='#171519', bone='#fff3d6', bronze='#c88f50', sand='#dfbd91',
      blue='#202da8', red='#e53a20', sky='#69d3e4';
let W=0,H=0,w,grain,linen,warp,start,rafStarted=false;
let px=0,py=0,step=0;

function rect(color,x,y,width,height) {
  c.fillStyle=color;
  c.fillRect(x,y,width,height);
}
function path(p) {
  c.beginPath();
  c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath();
}
function poly(color,...p) {
  path(p);
  c.fillStyle=color;
  c.fill();
}
function oval(color,x,y,r,h=r) {
  c.beginPath();
  c.ellipse(x,y,r,h,0,0,PI*2);
  c.fillStyle=color;
  c.fill();
}
function ramp(g,colors) {
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
const linear=(x,y,X,Y,...colors)=>ramp(c.createLinearGradient(x,y,X,Y),colors);
const spot=(x,y,r,...colors)=>ramp(c.createRadialGradient(x,y,0,x,y,r),colors);
function texture(type) {
  const tile=document.createElement('canvas'), n=384;
  tile.width=tile.height=n;
  const ctx=tile.getContext('2d'), data=ctx.createImageData(n,n);
  let seed=181;
  function noise() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296-.5;
  }
  const yarn=Array.from({length:n},noise);
  for(let y=0,i=0;y<n;y++) for(let x=0;x<n;x++,i+=4) {
    let v=noise();
    if(type) {
      const over=(Math.floor(x/type)+Math.floor(y/type))%2;
      v+=.52*sin(2*PI*(over?x:y)/type)+.42*yarn[over?x:y];
    }
    data.data[i]=data.data[i+1]=data.data[i+2]=v>0?255:0;
    data.data[i+3]=abs(v)*(type===6?85:type?24:29);
  }
  ctx.putImageData(data,0,0);
  return c.createPattern(tile,'repeat');
}

// Each kite is cut into eight facets sharing the same pin.
function star(x,y,a,b,colors,turn) {
  const corners=[0,-b,a*.19,-b*.2,a,0,a*.19,b*.2,0,b,-a*.19,b*.2,-a,0,-a*.19,-b*.2,0,-b];
  for(let i=0;i<8;i++) poly(colors[(i+turn)%colors.length],x,y,
    x+corners[i*2],y+corners[i*2+1],x+corners[i*2+2],y+corners[i*2+3]);
}
function eclipse(x,y,r,base,face,offset,angle) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  oval(base,0,0,r);
  c.clip();
  oval(face,0,-offset*r,r);
  c.restore();
}
function chart(t) {
  const drift=sin((t-1.5)*1.57), mid=w/2;
  const focus=881+py*122+drift*43;
  const axis=mid+px*min(w*.13,152);
  const cool=[blue,'#0064cb','#0084d4','#23b6de',sky,'#aadedb','#dcebe1',bone];
  const hot=step%2?blue:red, cold=step%2?red:blue;
  rect(sand,0,0,w,1920);
  c.save();
  c.beginPath(); c.rect(9,9,w-18,1902); c.clip();
  rect(ink,0,0,w,1920);
  rect(bronze,0,0,w,710);
  for(let i=0;i<8;i++){
    rect(cool[7-i],0,9+i*20,w,20);
    rect(cool[7-i],0,533+i*22,w,22);
  }
  rect(ink,0,169,w,364);
  for(const s of [-1,1]) {
    const end=mid+s*mid;
    const x=mid+s*w*.307;
    eclipse(x,351,158,hot,bronze,.38+.22*drift,s*.61);
    for(let i=0;i<10;i++){
      const y=185+i*34;
      poly([ink,blue,'#005eba',sky,bone,bone,sky,'#0085d7',blue,ink][i],
        mid,351,end,y,end,y+27);
    }
    poly(ink,mid,351,end,336,end,366);
    eclipse(x,351,109,bone,ink,.23+.16*drift,s*(1.35+.6*drift));
    poly(bronze,axis,focus,end,710,end,focus+60);
    poly(cold,axis,focus,end,710,end,730+10*drift);
  }
  const facets=[bone,sky,blue,'#0072bc',bone,sand,hot,bronze];
  for(const [y,r,a] of [[108,99,119],[351,144,226],[622,127,185]]) {
    poly(sand,mid,y-r,mid+a,y,mid,y+r,mid-a,y);
    poly(ink,mid,y-r,mid+a*.56,y,mid,y+r,mid-a*.56,y);
    star(mid,y,a,r,facets,step);
  }
  poly(sky,mid-37,710,mid,651,axis,focus);
  poly(bone,mid+37,710,mid,651,axis,focus);
  poly(hot,mid-13,734,mid,710,axis,focus);
  // The seven terminals lie on a flattened arc. Widths alternate with the gold rays.
  const points=[];
  for(let j=-3;j<=3;j++){
    const k=abs(j), s=Math.sign(j);
    const x=mid+s*w*[0,.232,.333,.361][k]+px*42*(1-k/3);
    const y=[1740,1629,1365,1058][k]+cos((t-1.5)*1.57+k)*31+py*36;
    const r=min(w/1080,1.3)*[133,105,108,128][k];
    const a=Math.atan2(y-focus,x-axis), spread=r*(k%2?.82:.34);
    const dx=sin(a)*spread,dy=-cos(a)*spread;
    poly(k%2?bone:bronze,axis,focus,x-dx,y-dy,x+dx,y+dy);
    poly(k%2?bronze:bone,axis,focus,x+dx*.84,y+dy*.84,x+dx,y+dy);
    points.push([x,y,r,a,k]);
  }
  for(const [x,y,r,a,k] of points){
    const primary=k===2?hot:cold;
    oval(k%2?sand:bone,x,y,r);
    eclipse(x,y,r*.945,primary,k===2?cold:hot,.55+.26*drift,a-PI/2);
    if(k===2||k===0) {
      eclipse(x,y,r*.71,primary,k===0?bronze:bone,1.42+.3*drift,a+PI/2);
    } else {
      eclipse(x,y,r*.718,primary,ink,1.42+.25*sin(t*1.57+k),a+PI/2);
    }
  }
  rect(linen,0,0,w,1920);
  for(let i=1;i<=2;i++){
    rect('#130b1029',w*i/3,0,1.5,1920);
    rect('#fff3c922',w*i/3+1.5,0,1,1920);
  }
  c.restore();
}

// Warp and weft stay fixed while the stepped repeats switch register.
const fabrics=new Map();
function tapestry(index) {
  const key=index*4+step;
  if(fabrics.has(key)) return fabrics.get(key);
  const tile=document.createElement('canvas');
  const g=tile.getContext('2d');
  tile.width=480; tile.height=index===1?1460:1152;
  g.fillStyle='#eaddc4'; g.fillRect(0,0,480,tile.height);
  const pitch=[8,11,9][index], n=[10,18,12][index];
  for(let x=0;x<480/pitch;x++) for(let y=0;y<tile.height/pitch;y++) {
    const u=abs((x+.5)%(n*2)-n);
    const v=abs((y+.5+step*3)%(n*2)-n);
    const d=u+v;
    const black=[d%10<2||d<4||d>16,
      d%9<5 !== (max(u,v)<9), abs(u-v)<2||abs(d-n)<2||min(u,v)>9][index];
    if(black){
      g.fillStyle=d%9===4&&index===1?'#563d2b':'#121114';
      g.fillRect(x*pitch,y*pitch,pitch,pitch);
    }
  }
  for(const x of [0,462]){
    g.fillStyle='#211f1f'; g.fillRect(x,0,18,tile.height);
    g.fillStyle='#d3b999'; g.fillRect(x+6,0,4,tile.height);
  }
  // Narrow double picks cross the dark fields, with a short selvage on each end.
  for(let y=0;y<tile.height;y+=7){
    g.fillStyle=y%2?'#2b120d38':'#fff4db4d';
    g.fillRect(0,y,480,2);
  }
  for(let x=0;x<480;x+=10) {
    g.fillStyle='#ffe9d426'; g.fillRect(x,0,2,tile.height);
  }
  for(const y of [0,tile.height-23]) {
    g.fillStyle='#1b191a'; g.fillRect(0,y,480,23);
    for(let x=3;x<480;x+=13) {
      g.fillStyle=x%2?'#efdbb4':'#997455'; g.fillRect(x,y+4,7,15);
    }
  }
  g.fillStyle=warp; g.fillRect(0,0,480,tile.height);
  fabrics.set(key,tile);
  return tile;
}
function textile(x,y,b,h,i) {
  c.save();
  c.translate(x,y);
  rect('#0006',9,14,b,h);
  rect('#0009',5,12,b,h);
  rect('#020206',2,4,b,h);
  c.drawImage(tapestry(i),0,0,b,h);
  rect(linear(0,0,b,0,'#1d0d1233','#fff6dc07','#1b110029'),0,0,b,h);
  for(let j=0;j<b-1;j+=2.2)
    rect(j%5>2?'#ad9d83':'#ebddca',j,h,1.3,5+sin(j*13)*3);
  c.restore();
}
function foot(x,y,b) {
  poly('#b9afa5',x-b,y,x,y-b*.34,x+b,y,x,y+b*.36);
  poly('#8d837d',x-b,y,x,y+b*.36,x,y+b*1.13,x-b,y+b*.75);
  poly('#47413e',x,y+b*.36,x+b,y,x+b,y+b*.75,x,y+b*1.13);
}
// Map a unit square into each face of the hinged panel.
function panel(x,X,y,Y,b,B,right) {
  function paint(color,...uv) {
    const p=[];
    for(let i=0;i<uv.length;i+=2) {
      const u=uv[i],v=uv[i+1];
      p.push(x+(X-x)*u,(y+(Y-y)*u)*(1-v)+(b+(B-b)*u)*v);
    }
    poly(color,...p);
  }
  const dark=right?'#211417':'#180f17', white=right?'#d4ae86':bone;
  paint(right?'#a8160c':'#ef341c',0,0,1,0,1,1,0,1);
  c.save();
  c.clip();
  for(let i=0;i<4;i++) {
    const v=i*.25;
    paint(right?'#821308':'#d42316',0,v,1,v,1,v+.014,0,v+.014);
    const cy=v+.131;
    const reverse=(i+step)%2;
    for(let j=-8;j<=8;j++) {
      const u=.5+(j-.5)/17,U=u+1/17;
      const r=(9-abs(j))*.011;
      const stripe=(col,h)=>paint(col,u,cy-h,U,cy-h,U,cy+h,u,cy+h);
      stripe(reverse?dark:white,r);
      if(abs(j)<7) stripe(reverse?white:dark,r-.025);
      if(abs(j)<4) stripe(right?'#a8160c':'#ed3015',r-.056);
    }
    paint(white,.5,cy-.025,.57,cy,.5,cy+.025,.43,cy);
    for(const s of [0,1]){
      const u=s?.93:.07, d=s?-1:1;
      for(const sign of [-1,1]) for(let j=0;j<3;j++){
        let a=cy+sign*(.042+j*.015);
        paint(white,u,a,u+d*.052*(j+1),a,u+d*.052*(j+1),a+sign*.009,u,a+sign*.009);
      }
    }
  }
  for(let i=0;i<28;i++) paint('#45030719',i/28,0,i/28+.003,0,i/28+.003,1,i/28,1);
  rect(linen,min(x,X),0,abs(X-x),1920);
  paint(linear(x,y,X,B,'#fff19c22','#59081000','#46001445'),0,0,1,0,1,1,0,1);
  c.restore();
}
function darkRoom(t) {
  const shift=sin((t-6)*1.15), angle=shift*.48+px*.78;
  const floor=1290+py*39;
  rect('#07070a',0,0,w,1920);
  const span=w*.508, b=span*.278;
  for(let i=0;i<3;i++) {
    const x=w*.033+i*(span-b)/2-12*angle;
    const h=i===1?837:609, y=floor-h-(i===1?119:161);
    rect(spot(x+b/2,y+60,600,'#81777b48','#53535e00'),0,0,w,floor);
    textile(x,y,b,h,i);
  }
  rect(spot(w*.85,283,710,'#62606460','#211f2600'),0,0,w,floor);
  rect(linear(0,floor,0,1920,'#ab9f94','#675e5b','#393437'),0,floor,w,760);
  rect('#211d23',0,floor,w,4);
  rect('#f1ece382',0,floor+4,w,2);
  for(let i=-2;i<=2;i++) {
    poly('#f3e5d523',w*(.5+i*.225),floor,w*(.49+i*.563),1920,w*(.49+i*.563)+2,1920);
  }
  rect('#44322e33',0,floor+436,w,1.5);
  rect(spot(w*.73,1650,655,'#fdf1e3b0','#cabeae00'),0,floor,w,740);
  for(let i=0;i<3;i++){
    const x=w*.033+i*(span-b)/2-12*angle;
    poly(linear(0,floor+95,0,1860,'#efe3d526','#fff0c900'),x,floor+150,x+b,floor+150,x+b+28,1920,x-41,1920);
  }
  const spread=min(w/1080,1.65);
  const X=w*.78+angle*39*spread, left=X-(221+angle*41)*spread,right=X+(132-angle*44)*spread;
  const y=244+py*28,B=1650+py*23;
  const l=B-82,r=B-59;
  poly('#30242e42',left,l,X,B+43,right,r+30,w+260,r-176,w-76,l-124);
  poly('#150c1475',left,l,X,B+43,right,r+30,right-544,r-178,75,l-135,0,l-73);
  poly('#170c13bd',left,l-20,X,B-36,right,r,X,B+42);
  poly(linear(0,B,0,1920,'#ad160c59','#cf2d1200'),left,l,X,B,right,r,right+19,1920,left-35,1920);
  for(const [u,v] of [[left,l],[right,r],[X,B]]) {
    oval('#200d1255',u,v+31,69,21);
    poly(linear(0,v,0,v+137,'#180e16aa','#27222b00'),u-50,v+37,u+50,v+37,u+50,v+137,u-50,v+137);
  }
  for(const [u,v] of [[left,l],[right,r],[X,B]]) foot(u,v-7,50);
  poly('#bcaea3',left-7,y+120,X-12,y,X-12,y+6,left,y+128);
  poly('#b39988',right,y+92,right+6,y+88,X+20,y+27,X+16,y+36);
  rect('#b7ac9e',left-6,y+118,16,l-y-106);
  rect('#5a5553',right-3,y+90,15,r-y-72);
  const rib=linear(X-10,0,X+11,0,'#201b1d','#8a827d','#ece8e5','#747981','#1a191e');
  rect(rib,X-10,y+38,21,B-y-44);
  for(const v of [.075,.5,.925]) {
    const a=y+(B-y)*v;
    rect(linear(0,a,0,a+21,'#efeeeb','#58606a','#252427'),X-32,a,74,21);
  }
  panel(left,X-12,y+122,y,l-13,B-25,false);
  panel(X+17,right,y+36,y+92,B-26,r-8,true);
  rect('#efe1d4',X-12,y,4,B-y-25);
  rect('#443234',X+13,y+36,5,B-y-62);
  rect('#ede2d1',right,y+92,4,r-y-100);
  for(let j=0;j<9;j++) oval('#393941',X,y+69+j*160,3);
}

const pigments=['#008960','#ffd52a','#153ebb','#ee3216','#141820','#f8e7bf','#de225f'];
// Panel coordinates run upward from the plinth. The stepped shoulders
// determine both the painted outline and the silhouette of the shadow.
const profiles=[
  [0,0,132,0,132,302,89,302,89,365,152,426,152,680,80,610,80,784,0,939],
  [0,0,102,0,102,289,139,328,139,475,62,475,62,551,146,643,146,827,0,990],
  [0,0,146,0,146,378,106,378,106,421,66,421,66,493,135,566,135,745,84,745,84,837,0,946],
  [0,0,144,0,144,249,90,307,90,405,149,468,149,753,94,698,94,865,0,1046]
];
function blade(index,side,fold) {
  const outline=profiles[index], h=outline.at(-1);
  const colors=[[0,1,2,3],[3,2,6,1],[2,0,1,4],[1,3,0,2]][index];
  const [a,b,d,e]=colors.map((_,i)=>pigments[colors[(i+step)%4]]);
  const black=pigments[4], cream=pigments[5];
  c.save();
  c.transform(side*(1+fold*side),-.13*side*fold+.12,0,-1,0,0);
  c.save();
  c.translate(11*side,-6);
  poly(linear(0,0,0,h,'#472e1c','#ba8b54','#805024','#cb9a60','#6b4222'),...outline);
  c.translate(-2*side,1);
  poly('#362214',...outline);
  c.restore();
  poly(a,...outline);
  c.clip();
  rect(d,0,0,154,220);
  poly(b,0,112,154,244,154,387,0,254);
  poly(black,0,244,155,376,155,397,0,265);
  poly(cream,0,265,155,397,155,409,0,277);
  if(index%2) {
    for(let j=0;j<6;j++){
      const x=j*24;
      rect(j%2?cream:black,x,0,24,90+19*j);
      rect(a,x,52+19*j,24,30);
    }
  } else {
    for(const [r,col] of [[119,cream],[107,black],[79,e],[55,a],[34,b]])
      oval(col,0,0,r);
  }
  for(let j=0;j<5;j++) {
    const x=j*30;
    rect(e,x,373+j*31,30,133);
    rect(black,x,421+j*31,30,27);
    rect(cream,x,448+j*31,30,7);
  }
  poly(d,0,486,164,661,164,890,0,h);
  poly(cream,0,499,164,674,164,688,0,513);
  if(index===0||index===3){
    for(let j=0;j<7;j++) {
      const x=j*24;
      rect([b,e,a,black,b,a,cream][j],x,542+j*25,24,209);
    }
  } else {
    for(const [r,col] of [[146,black],[129,cream],[116,b],[89,a],[64,e],[36,black]])
      oval(col,0,782,r);
  }
  poly(b,0,h-210,153,h-57,153,h+20,0,h+20);
  poly(black,0,h-159,63,h-79,0,h);
  poly(a,0,h-134,41,h-79,0,h-24);
  for(let j=0;j<5;j++) rect('#301a1630',j*32,0,1,h);
  rect(linen,0,0,156,h);
  rect(linear(0,0,148,h,'#1f080c24','#fff8c400','#fcf5d412'),0,0,156,h);
  if(side>0) rect('#260b184c',0,0,156,h);
  rect(side>0?'#30111799':'#fff7da75',0,0,2,h);
  c.restore();
}
function gallery(t) {
  const swing=sin((t-10)*1.23), light=.59+px*.51+swing*.24;
  const cx=w/2,cy=1440+py*46,rx=w*.486,ry=309;
  rect('#e5dfd3',0,0,w,1920);
  rect(linear(0,0,w,536,'#b2aa9d','#fffef5','#c0bcb1'),0,0,w,996);
  poly('#d1cac0',0,0,w,0,w,229,0,69);
  poly('#888376',0,69,w,229,w,249,0,82);
  poly('#fffdf7',0,82,w,249,w,307,0,155);
  const panes=w*.497;
  rect(linear(0,200,0,923,'#d4e5eb','#fafff9','#b3cdc9'),0,183,panes,790);
  for(let j=0;j<4;j++){
    const x=j*panes/3;
    rect('#b0bfc0',x-13,177,5,798);
    rect('#99a8a6',x-6,177,8,798);
    rect('#fffdf6',x,177,24,798);
  }
  for(const y of [370,877]) {
    rect('#a5aeaa',0,y,panes,9);
    rect('#fffff6',0,y+9,panes,28);
  }
  rect('#b8b4aa',panes,213,43,793);
  rect('#fffdf7',panes+43,236,79,770);
  poly('#fffdf3b5',panes+122,275,w,730,w,976,w*.91,976,panes+122,526);
  rect('#98908a',0,976,w,18);
  rect('#fffdf2',0,976,w,3);
  poly('#fffdf4',0,124,panes+122,202,panes+122,240,0,168);
  poly('#998f80',0,168,panes+122,240,panes+122,248,0,175);
  poly('#b4b0aa',w*.907,292,w*.907,976,w,976,w,310);
  poly('#d5d1ca',w*.93,296,w*.93,976,w,976,w,310);
  poly('#847e72',w*.645,171,w*.708,180,w*.723,171,w*.664,162);
  oval('#fffef9',w*.685,171,14,4);
  rect(linear(0,994,0,1920,'#cebfac','#efe7d6','#c8b299'),0,994,w,926);
  for(let j=-5;j<5;j++){
    poly('#73655354',cx+j*w*.11,994,cx+j*w*.31,1920,cx+j*w*.31+2,1920);
  }
  for(let j=0;j<4;j++) {
    const x=(j-1)*w*.19;
    poly('#fffff380',x,994,x+w*.14,994,x+w*1.13,1920,x+w*.85,1920);
  }
  const towers=[
    [.387,-160,.80,1], [.602,-188,.65,2],
    [.202,46,1.025,0], [.783,114,1.12,3]
  ].map(([u,v,size,i])=>[u*w+(swing*15+px*27)*v/174,cy+v,size,i]);
  oval('#4a342a57',cx-12,cy+139,rx+30,ry+23);
  oval('#39292390',cx,cy+137,rx,ry);
  const plaster=linear(0,0,w,0,'#c1b49f','#f4e8d3','#ded0b9','#b09c81','#7c6851');
  rect(plaster,cx-rx,cy,rx*2,127);
  oval(plaster,cx,cy+127,rx,ry);
  oval(linear(0,cy-ry,w,cy+ry,'#fff9e4','#f2e4c9','#e2cfad'),cx,cy,rx,ry);
  c.save();
  c.clip();
  for(const [x,y,size,i] of towers) {
    for(const s of [-1,1]) {
      c.save();
      c.transform(s*size,0,light*size,-(.13+py*.13)*size,x,y);
      poly('#51443858',...profiles[i]);
      c.restore();
    }
    oval('#4c302460',x,y+3,146*size,25*size);
  }
  c.restore();
  for(const [x,y,size,i] of towers) {
    c.save();
    c.translate(x,y-32*size);
    c.scale(size*min(1.4,w/1080),size);
    for(const side of [-1,1]) {
      const pos=side*80;
      rect('#32271d',pos-19,-54,42,68);
      poly('#846039',pos-19,35,pos+23,35,pos+34,30,pos+34,-46,pos-19,-46);
      rect('#4b3523',pos-19,-41,42,76);
    }
    const fold=(i%2?.21:-.23)+swing*.055+px*.06;
    blade(i,1,fold);
    blade(i,-1,fold);
    c.restore();
  }
}

const scenes=[chart,darkRoom,gallery];
function draw(time) {
  if(!W||!H||innerWidth<=0||innerHeight<=0) return;
  c.setTransform(H/1920,0,0,H/1920,0,0);
  const t=time%12, act=Math.floor(t/4);
  scenes[act](t);
  // A knife-edge shutter, continuous across the loop boundary.
  if(t%4>3.6) {
    const edge=(t%4-3.6)*2.5*(w+480);
    c.save();
    path([-481,0,edge,0,edge-480,1920,-481,1920]);
    c.clip();
    scenes[(act+1)%3](act===2?t-12:t);
    c.restore();
  }
  c.resetTransform();
  rect(grain,0,0,W,H);
}
function frame(now) {
  draw(max(0,now-start)/1000);
  requestAnimationFrame(frame);
}
function resize() {
  const {width,height}=canvas.getBoundingClientRect();
  if(![width,height,innerWidth,innerHeight].every(v=>Number.isFinite(v)&&v>0)) {
    W=H=0;
    return;
  }
  const ratio=min(devicePixelRatio,2,2400/max(width,height));
  const x=Math.ceil(width*ratio),y=Math.ceil(height*ratio);
  if(x===W&&y===H) return;
  W=canvas.width=x;
  H=canvas.height=y;
  w=1920*W/H;
  grain??=texture(0);
  linen??=texture(3);
  warp??=texture(6);
  start??=performance.now();
  draw(still??(performance.now()-start)/1000);
  if(still===null&&!rafStarted) {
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
  if(!W||!H||innerWidth<=0||innerHeight<=0) return;
  px=2*e.clientX/innerWidth-1;
  py=2*e.clientY/innerHeight-1;
  if(still!==null) draw(still);
});
function advance() {
  step=(step+1)%4;
  if(still!==null) draw(still);
}
canvas.addEventListener('click',advance);
window.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat) {
    e.preventDefault();
    advance();
  }
});
resize();
