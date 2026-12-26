'use strict';
const W=1080,H=1920, PI=Math.PI,T=2*PI, {sin,cos,abs}=Math;
const page=document.querySelector('canvas'), main=page.getContext('2d',{alpha:false});
let g=main,seed=163;
function rand(a=0,b=1){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return a+(b-a)*seed/4294967296;
}
const pick=list=>list[Math.floor(rand(0,list.length))];
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
function path(p,color,w=0,a=1){
  g.globalAlpha=a;
  if(w){g.strokeStyle=color; g.lineWidth=w; g.stroke(p)}
  else{g.fillStyle=color; g.fill(p)}
  g.globalAlpha=1;
}
function poly(pts,c,w=0,a=1){
  const p=new Path2D();
  for(let i=0;i<pts.length;i+=2)p.lineTo(pts[i],pts[i+1]);
  path(p,c,w,a);
}
function oval(x,y,r,h,c,w=0,a=1,start=0,end=T,angle=0){
  const p=new Path2D(); p.ellipse(x,y,r,h,angle,start,end); path(p,c,w,a);
}
function dot(x,y,r,c,a=1){oval(x,y,r,r,c,0,a)}
function local(x,y,rot,draw,sx=1,sy=sx){
  g.save();g.translate(x,y);g.rotate(rot);g.scale(sx,sy);draw();g.restore();
}
// A loaded brush leaves an opaque mark, then splits into narrow parallel hairs.
function brush(x,y,dx,dy,w,bend,c,a,hairs=6){
  function sweep(t,l,r,b){
    let u=x+dx*t,v=y+dy*t+l;
    const p=new Path2D();p.moveTo(u,v);
    p.quadraticCurveTo(u+dx*r*.36,v+dy*r*.36+b-w*.48,u+dx*r,v+dy*r);
    p.quadraticCurveTo(u+dx*r*.58,v+dy*r*.58+b+w*.58,u,v);
    return p;
  }
  path(sweep(0,0,1,bend),c,0,a);
  for(let j=0;j<hairs;j++)
    path(sweep(rand(-.08,.18),rand(-.48,.48)*w,rand(.44,1.11),bend),c,rand(.4,2.1),a*rand(.13,.54));
}
const lattice=Float32Array.from({length:65536},()=>rand(-1,1));
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=i+256*j;
  return lerp(lerp(lattice[k&65535],lattice[(k+1)&65535],u),
              lerp(lattice[(k+256)&65535],lattice[(k+257)&65535],u),v);
}
function surface(w,h){
  const s=document.createElement('canvas');s.width=w;s.height=h;return s;
}
// Uneven wet margins at three scales. Reuse the same paper relief for moving plates.
const ox=new Float32Array(512*512),oy=ox.slice();
for(let i=0;i<ox.length;i++){
  const x=i%512,y=i>>9;
  ox[i]=noise(x/29,y/21)*2+noise(x/6,y/4)*1.7+rand(-1,1)*(rand()<.06?5:1);
  oy[i]=noise(x/18,y/28+38)*2+noise(x/8,y/4+70)*1.6+rand(-1,1)*(rand()<.06?4:1);
}
function plate(w,h,key,rough,draw){
  const save=g,old=seed,s=surface(w,h);
  seed=key;g=s.getContext('2d',{willReadFrequently:true});g.lineJoin='round';
  draw();
  if(rough){
    const im=g.getImageData(0,0,w,h),pixels=new Uint32Array(im.data.buffer),src=pixels.slice();
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const k=(x&511)+((y&511)<<9);
      const j=i+Math.round(ox[k]*rough)+Math.round(oy[k]*rough)*w;
      if(x>8&&x<w-9&&y>8&&y<h-9)pixels[i]=src[j];
    }
    g.putImageData(im,0,0);
  }
  seed=old;g=save;return s;
}
const grain=plate(W,H,712,0,()=>{
  const im=g.createImageData(W,H),d=im.data;
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
    const n=rand(-1,1)*17+noise(x/2,y/3)*16+noise(x/7,y/9)*9+
      noise(x/31,y/32)*9+noise(x/82,y/103)*10+noise(x/4,y/48)*4;
    const light=n>0;
    d[i]=light?255:35;d[i+1]=light?237:21;d[i+2]=light?186:13;
    d[i+3]=abs(n)*1.23+(rand()<.006?rand(25,95):0);
  }
  g.putImageData(im,0,0);
  for(let i=0;i<24500;i++){
    let x=rand(0,W),y=rand(0,H),l=rand(2,19);
    poly([x,y,x+l*.52,y+rand(-3,3),x+l,y+rand(-5,5)],pick(['#efdeae','#fff8d9','#39160c']),rand(.4,1.6),rand(.04,.21));
  }
});
const hue=s=>s.split(' ').map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)));
const skies=[
  hue('163941 41757a 935547 da3b17 f56b20 f88130 fc9b45 985044 4c8387 89b4ac fcd294 f09948'),
  hue('182c2d 406463 8d5731 de6227 f8af53 ffe3a0 ffd377 f8963a c6481b f97a26 ffc867 f59732'),
  hue('091426 0b2130 0e2d40 103946 143e4a 184853 205361 296069 306575 458583 77a99a d69b55')
];
function sky(state){
  const colors=skies[state],im=g.createImageData(W,1700),d=im.data;
  for(let y=0,i=0;y<1700;y++)for(let x=0;x<W;x++,i+=4){
    let n=noise(x/150,y/100)*.36+noise(x/87,y/12)*.17+noise(x/76,y/3)*.075;
    let edge=((x-540)/520)**2;
    let z=y/139+n+(y<680?-1:1)*edge*(state===2?.18:.74);
    z=Math.min(10.999,Math.max(0,z));
    for(let j=0;j<3;j++)d[i+j]=lerp(colors[z|0][j],colors[(z|0)+1][j],z%1)+17*n;
    d[i+3]=255;
  }
  g.putImageData(im,0,0);
  for(let i=0;i<950;i++){
    const y=rand(0,1580);
    brush(rand(-240,1050),y,rand(40,510),rand(-24,17),rand(2,38),rand(-12,14),
      pick(['#390f1b','#1a302c','#ffe5a6','#fffcdf']),rand(.012,.095),3);
  }
}

// Paint the bank in overlapping lobes. Curl the lit lip back into its shadow.
const clouds=[
  ['#65232a','#a02b23','#c5361b','#ef481b','#ff8637','#ffca75','#fff0b4'],
  ['#252b29','#472924','#763121','#a63c20','#de5320','#ff9736','#ffe994'],
  ['#102235','#153445','#1b4553','#2d606a','#549190','#92afa0','#ddc188'],
  ['#273944','#355258','#486a6a','#789693','#b6b293','#f3c58b','#ffe4ae']
];
function lobe(x,y,r,p,rotation){
  local(x,y,rotation,()=>{
    const h=rand(.56,1.15)*r;
    for(let j=0;j<7;j++){
      const rx=r*(1-j*.067),ry=h*(1-j*.089);
      oval(-j*r*.038,j*h*.025,rx,ry,p[Math.max(1,4-j)],0,j?.56:.85);
    }
    for(let i=0;i<45;i++){
      let a=rand(-2.9,1.55),s=rand(.42,1.07);
      const col=s>.88?pick([p[3],p[4],p[5]]):pick(p.slice(0,4));
      oval((s-1)*.65*r,0,r*s,h*s,col,rand(1,r*.13),rand(.08,.44),a,a+rand(.1,1.24));
    }
    let a=-2.3;
    while(a<1.3){
      const d=rand(.19,.57),m=a+d/2,b=rand(.125,.32)*r;
      const u=cos(m)*(r-b*.59),v=sin(m)*(h-b*.59);
      oval(u,v,b,b*.81,p[4],0,.51);
      for(let i=0;i<5;i++){
        const rad=b*rand(.64,1.12);
        oval(u,v,rad,rad*.87,p[i===0?6:pick([3,4,5,5])],i?rand(1,.18*b):3.3,i?.47:.96,m-rand(.75,2),m+rand(.7,2.1));
      }
      a+=d*.83;
    }
    for(let i=0;i<15;i++){
      let v=rand(-.9,.95)*h;
      brush(-rand(.7,1.87)*r,v,rand(.5,1.8)*r,rand(-.13,.12)*r,rand(2,.18*r),-r*.08,pick(p),rand(.05,.38),3);
    }
    if(r>65&&rand()<.56){
      for(let j=0;j<12;j++){
        let pts=[],b=rand(.65,.98);
        for(let t=0;t<6.7;t+=.09){
          let s=r*b*(1-t/7);
          pts.push(s*cos(t-1.85),s*.72*sin(t-1.85));
        }
        poly(pts,pick([p[1],p[3],p[4],p[5]]),rand(1,5),rand(.18,.52));
      }
    }
  });
}
function bank(p,points){
  for(const [x,y,r,a] of points){
    lobe(x,y,r,p,a);
    for(let j=0;j<4;j++){
      const dx=rand(.1,.94)*r,dy=pick([1,-1])*rand(.36,.79)*r;
      lobe(x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),rand(.19,.56)*r,p,a+rand(-.5,.5));
    }
  }
}
function flame(x,y,length,lean,width){
  local(x,y,0,()=>{
    const v=rand(.09,.32)*length;
    for(let j=0;j<36;j++){
      const u=rand(-.56,.56)*width,l=length*(1-abs(u/width)*.72)*rand(.68,1.18);
      const tip=lean*l/length+u*1.1,thick=rand(.035,.42)*width*(1-j/40);
      const p=new Path2D(); p.moveTo(u-thick,5);
      p.bezierCurveTo(u-thick-v,-l*.51,tip+v,-l*.42,tip,-l);
      p.bezierCurveTo(tip+v*.65,-l*.53,u+thick-v*.77,-l*.56,u+thick,5);
      path(p,j<9?'#9f271b':j<19?'#df3315':j<29?'#fb6818':pick(['#ffbd37','#ffe684']),0,rand(.5,.98));
    }
  });
}
function sparks(x,y,direction){
  local(x,y,0,()=>{
    const width=rand(18,58),height=rand(115,335);
    for(let j=0;j<8;j++){
      const p=new Path2D(),r=width*(1-j*.1),h=height*rand(.71,1.24),u=j*4;
      p.moveTo(u-r,0);
      p.bezierCurveTo(u-2*r,-h*.5,75+u,-h*.59,80+u,-h);
      p.bezierCurveTo(92+u,-h*.68,u-r,-h*.38,u+r,0);
      path(p,j<2?'#ab2417':j<5?'#ef4415':j<7?'#ffa025':'#ffe584',0,.79);
    }
  },direction,1);
}
function vapor(s,side){
  local(side===1?60:1140,side===1?60:80,0,()=>{
    if(s===0){
      const upper=side===1?
        [[10,280,235,0],[140,360,172,.36],[300,304,105,.7],[407,285,74,1],[542,215,105,.8]]:
        [[0,240,236,.3],[160,234,148,.58],[290,211,101,1.1],[390,175,69,.9]];
      bank(clouds[3],[[60,90,194,0],[195,120,87,.26],[45,1195,154,0],[184,1182,111,-.4]]);
      bank(clouds[0],upper);
      bank(clouds[0],[[0,506,127,0],[10,858,176,-.2],[120,1004,178,-.55],
        [268,1047,111,-.8],[367,1057,91,-1],[476,1066,70,-.4]]);
    }else if(s===1){
      bank(clouds[1],[[0,210,232,0],[200,134,154,.65],[336,163,102,1],[30,506,175,.4],
        [48,731,151,0],[0,1100,248,-1],[177,1192,182,-1],[336,1324,124,-1]]);
      for(let i=0;i<14;i++){
        let x=rand(-80,220);
        flame(x,rand(1000,1300),rand(320,890),rand(-140,82),rand(40,170));
      }
      for(let i=0;i<11;i++){
        let x=rand(-100,455);
        flame(x,1360,rand(180,530),rand(50,226),rand(50,180));
      }
      for(let j=0;j<25;j++){
        const x=rand(0,402);
        sparks(x,x<138?rand(523,1176):rand(1190,1360),pick([-1,1,1]));
      }
      bank(clouds[1],[[0,1214,156,-.3],[128,1327,128,-.4],[285,1365,107,-1],[388,1400,77,-1]]);
    }else{
      bank(clouds[2],[[0,1162,196,-.5],[155,1255,102,-.24],[286,1303,76,-.6],[410,1340,51,-.3]]);
      bank(clouds[2],[[10,74,107,0],[102,16,83,0]]);
    }
    for(let j=0;j<98;j++){
      let y=rand(1110,1440),x=rand(-210,220);
      brush(x,y,rand(98,546),rand(-32,5),rand(2,23),rand(-9,12),pick(clouds[s]),rand(.07,.45));
    }
  },side,1);
}

function ridge(state){
  const night=state===2;
  const ink=night?'#08121e':'#201b20',shade=night?'#0e2031':'#35272a',
    half=night?'#183145':'#713327',lit=night?'#2a4e5a':'#bd5029',
    edge=night?'#81aa98':'#fc9136',gold=night?'#ffc354':'#ffcf65';
  // The far hills disappear behind the basalt shelf.
  for(let j=0;j<3;j++){
    const line=[-20,620];
    for(let x=-20;x<1120;x+=8){
      line.push(x,183+j*55+noise(x/162,j+30)*81+noise(x/36,j+21)*24+rand(-5,5));
    }
    poly(line.concat([1120,620]),(night?['#38616b','#254450','#152936']:['#a55534','#764133','#462c2b'])[j]);
  }
  function tower(x,y,r,height){
    local(x,y,0,()=>{
      const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
      const contour=(points,c,w=1)=>poly(points,c,w);
      rect(-107,0,214,height,ink);
      rect(-102,0,157,height,shade);
      rect(-101,1,87,height,half);
      rect(-97,1,33,height,lit);
      for(let i=0;i<95;i++){
        let u=rand(-98,100),v=rand(0,height);
        poly([u,v,u+rand(-6,6),v+rand(7,93)],pick([ink,lit,half,shade]),rand(.4,5),rand(.09,.56));
      }
      contour([-105,height,-105,2],edge,5);
      // Arched openings in the drum, narrower toward the flanks.
      for(let j=0;j<2;j++)for(let k=-3;k<=3;k++){
        let u=sin(k*.405)*100,v=32+j*103,w=cos(k*.405)*10;
        if(v+39>height)continue;
        rect(u-w,v,w*2,53,ink);dot(u,v,w,ink);
        oval(u,v,w,w,k<0?gold:lit,2,1,PI,T);
        rect(u+w-2,v,2,54,k<0?edge:half);
        if(rand()<.38)rect(u-w+3,v+5,w*.64,rand(8,40),gold);
      }
      for(const v of [0,102,height-22]){
        rect(-114,v,228,13,ink);rect(-114,v-3,176,4,lit);rect(-112,v-4,82,3,gold);
        for(let k=-10;k<11;k++)rect(k*10,v+12,4,5,ink);
      }
      // Copper plates over a ribbed hemispherical roof.
      oval(0,-5,108,101,ink,0,1,PI,T);
      for(let k=0;k<13;k++){
        const a=-1+2*k/13,b=a+2/13,points=[];
        for(let j=0;j<=24;j++){
          const t=j/24*PI/2;
          points.push(a*104*sin(t),-6-98*cos(t));
          points.unshift(b*104*sin(t),-6-98*cos(t));
        }
        poly(points,[edge,lit,lit,half,half,shade,shade,shade,ink,ink,ink,ink,ink][k]);
        contour(points.slice(50),k<5?edge:half,2.2);
      }
      oval(0,-5,107,101,edge,3,1,PI,PI*1.52);
      rect(-13,-125,26,22,ink);rect(-12,-122,5,18,edge);
      rect(-18,-128,36,6,ink);
      poly([-8,-128,0,-208,7,-127],ink);
      contour([-7,-129,0,-205],gold,2);
      dot(0,-157,9,ink);dot(-3,-160,5,gold);
      oval(0,-157,24,24,ink,3);
      oval(0,-157,28,10,ink,2,1,0,T,-.5);
    },r/108);
  }
  tower(985,161,61,299);
  tower(166,277,49,375);
  // Masonry causeway between the upper and lower platforms.
  for(let i=0;i<9;i++){
    const x=197+i*87,y=271;
    const arch=new Path2D();
    arch.moveTo(x,y+147);arch.lineTo(x,y);arch.lineTo(x+89,y);
    arch.lineTo(x+89,y+147);arch.lineTo(x+80,y+147);arch.arc(x+44,y+59,36,0,PI,true);
    arch.lineTo(x+8,y+147);path(arch,ink);
    oval(x+44,y+59,38,39,half,5,1,PI,T);
    poly([x,y,x+90,y],edge,4);
  }
  tower(404,201,67,270); tower(745,137,109,280);
  tower(586,245,42,265); tower(906,253,38,255);tower(262,296,31,196);
  const levels=[300,275,270,305,337,350,330,312,302,293,305,355,383,362,330,297,246,223,220,220,230,241,268,305,332,309,276,246];
  for(let row=0;row<3;row++){
    for(let i=-1;i<29;i++){
      const x=i*40+row*9,y=(levels[Math.max(0,Math.min(i,27))]||310)+row*113+rand(-16,16);
      const w=rand(43,60),u=rand(8,34),b=rand(0,17);
      poly([x,y,x+u,y-b,x+w,y+4,x+w+18,630,x-20,630],ink);
      poly([x,y,x+u,y-b,x+u-4,y+rand(49,150),x-5,y+153],row?shade:half);
      poly([x,y,x+u,y-b,x+w,y+4,x+14,y+7],row?half:lit);
      poly([x,y,x+u,y-b,x+w,y+4],row?half:edge,rand(1.1,3));
      for(let j=0;j<26;j++){
        const a=rand(0,w),h=rand(0,127);
        poly([x+a,y+h,x+a-3,y+h+rand(4,85)],pick([ink,shade,half,row?shade:lit]),rand(.6,3.7),rand(.16,.76));
      }
    }
  }
}

const leaf='#fabe34',chalk='#fff3b0',umber='#853b18',coal='#112d32';
function star(x,y,r,n,c,angle=0,a=1){
  const p=[];
  for(let j=0;j<n*2;j++){
    const b=angle+j*PI/n,s=r*(j%2?.126:j%4?.68:1);
    p.push(x+cos(b)*s,y+sin(b)*s);
  }
  poly(p,c,0,a);
}
function aureole(r,c,reach,count){
  for(let i=0;i<count;i++){
    const a=i*T/count,u=rand(.76,1)*r,v=r+reach*rand(.15,1);
    poly([cos(a)*u,sin(a)*u,cos(a)*v,sin(a)*v],c,rand(.55,2.3),rand(.23,.91));
  }
}
function sun(){
  aureole(126,leaf,88,424);
  aureole(118,chalk,56,190);
  for(let j=0;j<4;j++){
    local(0,0,j*PI/2,()=>{
      poly([-18,-80,0,j%2?-188:-310,18,-80],leaf);
      poly([-7,-80,0,j%2?-198:-310,7,-80],chalk);
    });
  }
  dot(0,0,130,umber);dot(0,0,126,leaf);dot(0,0,112,'#cd7414');dot(0,0,107,chalk);
  oval(0,0,123,123,chalk,4,.88,.9,4.91);
  for(let j=0;j<410;j++){
    const t=rand(0,T),r=rand(8,80);
    poly([r*cos(t),r*sin(t),107*cos(t),107*sin(t)],'#d28a20',rand(.45,2),rand(.07,.33));
  }
  star(0,0,103,8,'#ffffd2',0,.76);
  dot(0,0,18,'#fffed6');
}
function moon(k){
  aureole(118,leaf,21,190);
  dot(0,0,120,'#985717');dot(0,0,117,leaf);dot(0,0,109,'#ffdf73');
  for(let j=0;j<1200;j++){
    const x=rand(-105,100),y=rand(-105,105);
    if(x*x+y*y<9500)brush(x,y,rand(-15,23),rand(-9,3),rand(1,18),-4,pick([chalk,'#cf7014',leaf,'#fffaac']),rand(.07,.44),0);
  }
  for(let j=0;j<32;j++){
    const a=rand(0,T),r=rand(15,94),b=rand(1,13);
    oval(r*cos(a),r*sin(a),b,b*.86,umber,0,rand(.08,.28));
    oval(r*cos(a),r*sin(a),b,b*.86,chalk,2,.52,0,2.9);
  }
  const x=[-57,32,65][k],y=[-19,-29,27][k];
  g.save();
  const rim=new Path2D();rim.arc(0,0,117,0,T);g.clip(rim);
  dot(x,y,104,'#142d39',.97);
  for(let j=0;j<166;j++){
    let a=rand(0,T),s=rand(90,111);
    if((x+s*cos(a))**2+(y+s*sin(a))**2<116**2){
      poly([x+cos(a)*88,y+sin(a)*88,x+cos(a)*s,y+sin(a)*s],coal,rand(1,4),.67);
    }
  }
  g.restore();
  oval(0,0,117,117,chalk,2.7,.9);
}
function band(rx,ry,tilt,w){
  for(const [color,width] of [[coal,w+6],['#429583',w],['#85cfa6',w*.65]]){
    oval(0,0,rx,ry,color,width,1,0,T,tilt);
  }
  oval(0,0,rx+w*.38,ry+w*.38,'#ffe9a2',2.8,.89,2.6,5.74,tilt);
  for(let j=0;j<260;j++){
    const t=rand(0,T),d=rand(-.44,.44)*w;
    oval(0,0,rx+d,ry+d,pick([coal,chalk,'#237265']),rand(.5,2.3),rand(.09,.52),t,t+rand(.01,.21),tilt);
  }
}
function wheel(){
  aureole(351,leaf,135,540);
  aureole(345,chalk,87,306);
  dot(0,0,347,'#ffe099',.61);
  band(345,345,0,36);
  for(let j=0;j<16;j++)local(0,0,j*T/16,()=>{
    const p=[-8,-28,-15,-282,-30,-326,30,-326,15,-282,8,-28];
    poly(p,'#4baf92');poly(p,coal,4);
    poly([-7,-33,-12,-291,-26,-322,-12,-320,0,-50],'#a9d89e');
    poly([9,-55,21,-318,10,-302],'#1c605b');
    dot(0,-345,12,coal);dot(0,-345,9,leaf);dot(-2,-348,4,chalk);
    for(let i=1;i<9;i++)local(0,0,i*T/144,()=>{
      poly([0,-359,0,i%3?-352:-343],coal,2);
    });
  });
  band(323,139,.48,21);band(336,185,-1.07,26);
  band(386,80,-.28,15);
  dot(0,0,86,coal);
  dot(0,0,80,'#cb761b');
  dot(0,0,68,leaf);
  oval(0,0,66,66,chalk,5);
  star(0,0,77,12,umber);star(0,0,62,12,chalk);
  dot(0,0,26,umber);dot(0,0,21,leaf);dot(-6,-6,10,chalk);
}
function comet(){
  for(let i=0;i<480;i++){
    const l=rand(340,1330),d=rand(-1,1),y=d*rand(8,42);
    brush(rand(-8,130),y,l,d*l*.108,rand(1,28),-l*.016,
      pick([leaf,'#e78112',chalk,'#ff9a16']),rand(.035,.31)*(1-abs(d)*.6),2);
  }
  for(let i=0;i<2900;i++){
    const x=rand(0,1240),y=(rand()+rand()-1)*(104+x*.14);
    poly([x,y,x+rand(2,33),y+y*.018],pick([leaf,'#ffaf22',chalk]),rand(.6,3),rand(.24,.95));
  }
  for(let j=0;j<12;j++)dot(0,0,rand(32,86),leaf,.18);
  aureole(54,chalk,77,183);
  star(0,0,152,8,leaf,.32);star(0,0,121,8,chalk,.32);
  dot(0,0,35,'#fffee5');
}

// Separate plates keep the tooth of the paper stationary as the sky moves.
const scenes=[];
function prepare(s){
  if(scenes[s])return scenes[s];
  const emblem=(size,draw,key)=>plate(size,size,key,.69,()=>local(size/2,size/2,0,draw));
  const set={
    base:plate(W,1700,400+s,1,()=>sky(s)),
    wisps:[1,-1].map(side=>plate(1200,1600,79+side,1.23,()=>vapor(s,side))),
    mount:plate(W,650,731,.61,()=>local(0,90,0,()=>ridge(s)))
  };
  if(s===0)set.disc=emblem(646,sun,171);
  if(s===1)set.rim=emblem(1000,wheel,196);
  if(s===2){
    set.moons=[0,1,2].map(i=>emblem(380,()=>moon(i),471+i));
    set.tail=plate(1590,620,716,1.16,()=>local(190,310,0,comet));
  }
  scenes[s]=set;return set;
}
const buffer=surface(W,H),stage=buffer.getContext('2d');
let px=0,py=0,flash=0;
function drawScene(s,u,out){
  const set=prepare(s);
  g=out;seed=785;
  g.drawImage(set.base,0,0);
  const phase=u*1.25+px*.92,drift=sin(phase),y=665-26*drift;
  if(s===0){
    local(540,y,0,()=>{
      const r=358+py*65+drift*28+flash*59;
      for(const x of [-305,0,305]){
        for(const [d,c,w] of [[0,chalk,3.2],[10,leaf,4],[-6,umber,1.6]]){
          oval(x,0,r+d,r+d,c,w,.84);
        }
      }
      for(const angle of [-.46,.46,0]){
        oval(0,0,620,153+py*55+drift*22,leaf,4,.94,0,T,angle);
        oval(0,0,620,161+py*55+drift*22,chalk,1.8,.94,0,T,angle);
      }
      oval(0,0,r*1.35,r*1.35,chalk,2,.86);
      for(let j=0;j<240;j++)local(0,0,j*T/240+phase*.064,()=>{
        poly([r+17,0,r+rand(22,j%10?35:63),0],chalk,rand(.8,2.5),.87);
      });
    });
  }
  if(s===2){
    for(let i=0;i<535;i++){
      const x=rand(0,W),v=rand(0,1480),r=rand(1,i%6?6:17);
      star(x,v,r,6,pick([leaf,chalk,'#ebae47']),rand(0,T),.78+.21*sin(2.5*phase+i));
    }
  }
  set.wisps.forEach((img,i)=>{
    const sign=i?1:-1;
    local(540,700,sign*.026*drift,()=>{
      g.drawImage(img,-600+sign*(drift*23+px*12),-760+sign*13*cos(phase));
    });
  });
  if(s===0){
    for(let j=-1;j<=1;j++){
      local(540+j*312,y,0,()=>g.drawImage(set.disc,-323,-323),(j?.765:1.1)+.035*drift+.16*flash);
    }
  }else if(s===1){
    for(let j=0;j<240;j++){
      const x=rand(-530,530),v=(rand(0,1600)-u*rand(95,260)+1600)%1600;
      poly([540+x,v,540+x+rand(-16,12),v-rand(3,38)],pick([leaf,chalk]),rand(.6,3.4),.88);
    }
    local(540,684-u*51,-.13+u*.38+px*.72,()=>g.drawImage(set.rim,-500,-500),1+.045*drift+flash*.095);
  }else{
    local(338-u*133,1020+u*83,-.431+py*.21+.04*drift,
      ()=>g.drawImage(set.tail,-190,-310),1+.17*flash);
    const pos=[[209,507],[540,239],[856,507]];
    pos.forEach(([x,v],i)=>local(x,v+drift*(i===1?-19:19),phase*.13,
      ()=>g.drawImage(set.moons[i],-190,-190),i===1?1.16:.83));
  }
  if(flash>.01){
    const x=s===2?338-u*133:540,v=s===2?1020+u*83:s===1?684-u*51:y;
    star(x,v,400*flash,12,'#fff9bb',0,flash);
    oval(x,v,100+460*(1-flash),100+460*(1-flash),chalk,7*flash,flash);
  }
  g.drawImage(set.mount,0,1270);
}
function render(t){
  // Center the crossfade 0.6 s early so the loop opens on a clean daylight frame.
  const lead=.6, time=(t%12+px*1.46+lead+12)%12;
  const s=Math.floor(time/4),u=time%4-2;
  drawScene(s,u-lead,main);
  if(abs(u)>1.45){
    const dir=Math.sign(u);
    drawScene((s+dir+3)%3,u-lead-4*dir,stage);
    main.globalAlpha=smooth((abs(u)-1.45)/1.1);
    main.drawImage(buffer,0,0);main.globalAlpha=1;
  }
  main.drawImage(grain,0,0);
}
const target=parseFloat(new URLSearchParams(location.search).get('t'));
if(Number.isFinite(target)&&target>=0)render(target);
else if(matchMedia('(prefers-reduced-motion: reduce)').matches)render(2);
else{
  let pointerX=0,pointerY=0,lastFlash=-10000;
  page.addEventListener('pointermove',e=>{
    const box=page.getBoundingClientRect();
    pointerX=(e.clientX-box.left)*2/box.width-1;
    pointerY=(e.clientY-box.top)*2/box.height-1;
  });
  const pulse=()=>{lastFlash=performance.now()};
  page.addEventListener('click',pulse);
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)pulse()}
  });
  render(0);
  // Finish the other two plates before starting the clock to avoid a pause at each transition.
  prepare(1); prepare(2);
  const start=performance.now();
  function play(now){
    px=lerp(px,pointerX,.12);py=lerp(py,pointerY,.12);
    flash=Math.exp(-Math.max(0,now-lastFlash)/330);
    render((now-start)/1000);
    requestAnimationFrame(play);
  }
  requestAnimationFrame(play);
}
