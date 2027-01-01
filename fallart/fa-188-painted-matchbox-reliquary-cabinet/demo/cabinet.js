(() => {
'use strict';
const canvas = document.querySelector('canvas');
let c = canvas.getContext('2d'), seed;
const {sin,cos,PI,abs,min,max,floor,hypot} = Math, tau=PI*2;
const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const jitter = n => (rand()-.5)*n;
const clamp = v => min(1,max(0,v));

function layer(w,h,paint){
  const old=c, el=document.createElement('canvas');
  el.width=w; el.height=h;
  c=el.getContext('2d',{willReadFrequently:true});
  paint();
  c=old;
  return el;
}
function at(x,y,draw,angle=0,sx=1,sy=1){
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(sx,sy);
  draw(); c.restore();
}
function grad(x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function rect(x,y,w,h,color){ c.fillStyle=color; c.fillRect(x,y,w,h); }
function dot(x,y,r,color,ry=r){
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,r,ry,0,0,tau); c.fill();
}
function path(shape,color,width=0){
  const p=typeof shape==='string'?new Path2D(shape):shape;
  if(width){ c.lineWidth=width; c.strokeStyle=color; c.stroke(p); }
  else { c.fillStyle=color; c.fill(p); }
}
function poly(points,color,width=0){
  const p=new Path2D();
  for(let i=0;i<points.length;i+=2)p.lineTo(points[i],points[i+1]);
  if(!width)p.closePath();
  path(p,color,width);
}
function shadow(points,blur,alpha){
  c.save(); c.filter='blur('+blur+'px)';
  poly(points,'rgba(40,24,19,'+alpha+')'); c.restore();
}

// A periodic lattice supports both elongated fibres and small paint chips.
let lattice;
function noise(x,y){
  const a=floor(x), b=floor(y), i=a&255,j=(a+1)&255,k=(b&255)<<8,l=((b+1)&255)<<8;
  x-=a; y-=b;
  return (lattice[k+i]*(1-x)+lattice[k+j]*x)*(1-y)+(lattice[l+i]*(1-x)+lattice[l+j]*x)*y;
}
function grain(amount,warp=0){
  const {width:w,height:h}=c.canvas, im=c.getImageData(0,0,w,h), a=im.data;
  const src=warp?a.slice():a;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const fibre=noise(x*.06,y*.78), n=jitter(1);
    let j=i;
    if(warp){
      const u=x+Math.round(warp*(noise(x/18,y/15)*2.6+noise(x/4,y/5)+n*.85));
      const v=y+Math.round(warp*(noise(x/13+70,y/20)*2.4+fibre*.9+jitter(.75)));
      if(u>=0&&u<w&&v>=0&&v<h)j=(u+w*v)*4;
    }
    const light=amount*(n+fibre*.85+noise(x/42,y/11)*.62);
    for(let k=0;k<3;k++)a[i+k]=src[j+k]+light;
    a[i+3]=src[j+3];
  }
  c.putImageData(im,0,0);
}

const black='#171320',cream='#fff3ce',blue='#1245c2',red='#fa3218',gold='#ffbd0b',jade='#00ada4';
const paints=[
  [red,black,gold,cream],[blue,cream,gold,red],[gold,black,red,cream],
  [black,cream,jade,red],[jade,black,cream,gold],[cream,blue,red,gold],
  ['#ff7644','#242055',cream,jade],['#0c7069',cream,'#ff977a',gold],
  [cream,black,jade,red],[red,cream,black,'#ffb3a3'],[blue,gold,cream,jade]
];
function star(x,y,n,r,s,col){
  const pts=[];
  for(let i=0;i<2*n;i++){
    const a=i*PI/n,d=i%2?s:r;
    pts.push(x+d*cos(a),y+d*sin(a));
  }
  poly(pts,col);
}
function mirror(draw){for(const sign of [-1,1])at(0,0,draw,0,sign);}
function eye(ink,paper,iris){
  path('M-87 0 Q0 -85 87 0 Q0 85 -87 0',ink);
  path('M-72 0 Q0 -64 72 0 Q0 64 -72 0',paper);
  dot(0,0,31,ink); dot(0,0,23,iris); dot(0,0,14,black); dot(-6,-7,5,cream);
}
function motif(kind,[bg,ink,accent,hi]){
  const rays=12+floor(rand()*4)*2;
  if(kind===0){
    at(0,0,()=>star(0,0,rays,81,48,ink),0,1.6);
    star(0,0,rays,71,41,accent); dot(0,0,40,ink); dot(0,0,31,hi);
    dot(0,0,22,accent);
    mirror(()=>{for(let y of [-57,57])star(108,y,4,19,6,hi);});
  }else if(kind===1){
    poly([-135,0,0,-86,135,0,0,86],accent);
    for(let j=-3;j<=3;j++)poly([j*17,33-abs(j)*2,j*22,55-abs(j)*6],ink,5);
    at(0,0,()=>{for(let j=-3;j<=3;j++)poly([j*17,30-abs(j)*2,j*22,56-abs(j)*6],ink,5);},PI);
    eye(black,cream,hi);
    mirror(()=>{for(let y of [-54,54])star(107,y,8,19,8,ink);});
  }else if(kind===2){
    mirror(()=>{
      path('M0 8 Q30 -72 119 -73 Q140 -21 76 2 Q128 44 53 78 Q26 74 0 8',ink);
      path('M13 1 Q75 -72 113 -58 Q114 5 13 1 M12 9 Q70 1 79 38 Q61 93 12 9',accent);
      for(let i=0;i<5;i++)poly([15,5,46+10*i,55-i*9],ink,3);
      dot(82,-34,20,hi); dot(82,-34,12,black); dot(77,-37,5,cream);
      path('M0 -15 Q4 -63 37 -64',ink,4); dot(37,-64,6,hi);
      star(112,52,4,20,6,hi);
    });
    dot(0,8,12,black,48); dot(0,-26,11,hi);
    for(let i=0;i<4;i++)rect(-9,-10+i*11,18,4,cream);
  }else if(kind===3){
    for(let i=0;i<5;i++){
      const w=112-i*20;
      poly([-w,78,-w,-8,-w*.69,-8,-w*.69,-41+i*13,0,-83+i*21,w*.69,-41+i*13,w*.69,-8,w,-8,w,78],[ink,accent,hi,bg,ink][i]);
    }
    star(0,38,8,24,10,hi); mirror(()=>dot(103,-47,15,accent));
  }else if(kind===4){
    for(let i=-2;i<=2;i++){
      const a=[ink,accent,hi,ink,bg][i+2];
      for(let j=-4;j<4;j++){
        const x=j*34,y=i*30;
        poly([x,y,x+17,y-21,x+34,y,x+17,y+15],j%2?a:hi);
      }
    }
    star(0,0,8,75,45,ink); star(0,0,8,54,28,accent); dot(0,0,19,hi);
  }else if(kind===5){
    mirror(()=>{
      path('M0 76 Q85 52 115 -55',ink,6);
      for(let j=0;j<5;j++)at(23+j*21,65-j*j*6,()=>{
        path('M0 0 Q-37 -9 -25 -56 Q3 -37 0 0',j%2?ink:accent);
        path('M0 0 Q33 -28 45 -15 Q28 11 0 0',hi);
      },-j*.17);
    });
    for(let i=0;i<10;i++)at(0,-23,()=>dot(0,-31,12,ink,25),i*tau/10);
    dot(0,-23,26,hi); dot(0,-23,16,accent);
  }else if(kind===6){
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
      const x=i*38,y=j*50;
      poly([x-19,y,x,y-25,x+19,y,x,y+25],(i+j)%2?accent:ink);
      dot(x,y,6,hi);
    }
    dot(0,0,66,ink); star(0,0,10,60,35,hi); dot(0,0,31,bg); dot(11,-7,25,hi);
  }else{
    for(let i=-4;i<=4;i++){
      for(let j=-2;j<=2;j++){
        at(i*34,j*34,()=>path('M-17 17 Q-17 -17 17 -17 L17 17', (i+j)%2?ink:accent),(i+j)*PI/2);
      }
    }
    poly([-128,0,0,-60,128,0,0,60],hi); eye(black,cream,bg);
  }
}
function lid(kind,palette){
  const [bg,ink,accent]=palette;
  return layer(292,184,()=>{
    rect(0,0,292,184,bg);
    at(146,92,()=>motif(kind,palette));
    if(rand()<.6){
      c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(7,7,278,170);
    }else{
      for(let i=0;i<24;i++)for(let y of [0,175])rect(i*12,y,12,9,i%2?ink:accent);
    }
    for(let i=0;i<600;i++){
      rect(rand()*292,rand()*184,rand()*31,.4+rand(),rand()<.5?'#fff6de25':'#340a1314');
    }
    for(let i=0;i<420;i++){
      const x=rand()*292,y=rand()*184;
      dot(x,y,rand()*1.7,'#f5d6ad88',rand()*.9);
    }
    grain(29,1.25);
    rect(0,0,292,184,grad(0,0,282,182,'#fff1ce33','#ffffff00','#4b171118'));
    c.strokeStyle='#ffdead99';c.lineWidth=3;c.strokeRect(0,0,292,184);
  });
}
function collection(w,h){
  const field=layer(w,h,()=>{
    rect(0,0,w,h,'#5d361e');
    for(let i=0;i<w*h/490;i++)at(rand()*w,rand()*h,()=>{
      rect(-3,-2,158,14,'#18090b99');
      rect(0,0,150,9,grad(0,0,0,9,'#ffedb7','#e2ac74','#995638'));
      dot(149,5,11,'#734278',7);
    },rand()*tau);
    rect(0,0,w,h,'#20081370');
  });
  const boxes=[];
  const span=Math.ceil((w+h)/270)+2;
  for(let j=-span;j<=span;j++)for(let i=-span;i<=span;i++){
    const u=i*339+(j%2)*65+jitter(15),v=j*216+jitter(10);
    const x=w/2+(u+v)*.707,y=h/2+(v-u)*.598;
    if(x< -220||x>w+220||y< -225||y>h+225)continue;
    const angle=-PI/4+jitter(.115), palette=paints[(i*3+j*5+220+floor(rand()*2))%11];
    const top=lid((i*3+j*2+80+floor(rand()*2))%8,palette);
    const side=layer(292,34,()=>{
      rect(0,0,292,34,palette[0]);
      rect(0,0,292,34,grad(0,0,0,34,'#16092644','#170607b5'));
      rect(7,4,278,24,'#28161a');
      for(let n=0;n<2300;n++)dot(8+rand()*276,4+rand()*23,rand()*1.45,rand()<.5?'#b08c724a':'#080217aa');
      grain(27);
    });
    boxes.push({x,y,angle,top,side,palette,p:rand()*4});
  }
  boxes.sort((a,b)=>a.y-b.y);
  return (t,m)=>{
    c.drawImage(field,0,0);
    for(const {x,y,angle,top,side,palette,p} of boxes){
      const lift=Math.pow(.5+.5*sin(t*3.3-y*.006+x*.003+p),4);
      const open=3+clamp(.91*lift+m*.45)*36;
      at(x,y-8*lift,()=>{
        c.scale(1,.846);c.rotate(angle);c.translate(-146,-92);
        rect(-37,34,328,191,'#170800bb');
        poly([-24,24,0,0,0,184,-24,208],'#1c0912');
        at(-open,2,()=>{
          rect(0,0,open,180,grad(0,0,open,0,gold,'#ff5000','#832103'));
          rect(5,6,open,166,grad(0,0,open,0,'#fd7100','#7d1700'));
          c.transform(-.707,.707,0,1,0,0);
          rect(0,0,31,180,grad(0,0,31,0,palette[2],'#813219','#491c10'));
          rect(2,4,26,172,'#170c12aa');
          rect(4,7,22,166,palette[0]);rect(4,7,22,166,'#3d100a72');
          rect(4,7,2,166,'#ffd9a977');
        });
        c.save();c.transform(1,0,-.707,.707,0,184);c.drawImage(side,0,0);c.restore();
        c.drawImage(top,0,0);
      });
    }
  };
}

// Saw-cut faces share a local coordinate system: x across the opening,
// y down the front, and positive depth towards the pulled-out tray.
function wood(w,h,colors,strength=1){
  return layer(w,h,()=>{
    rect(0,0,w,h,grad(0,0,w*.17,h,...colors));
    const im=c.getImageData(0,0,w,h),a=im.data;
    const offset=rand()*120;
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
      const v=y+offset+13*noise(x/156,y/86)+5*sin(x*.012+y*.01);
      const f=noise(x*.013,v*.3),line=noise(x*.048,v*.91);
      const b=strength*(f*41+line*46+noise(x*.005,v*.046)*38+jitter(21)-max(0,line-.26)*118);
      a[k]+=b; a[k+1]+=b*.88; a[k+2]+=b*.77;
    }
    c.putImageData(im,0,0);
    for(let i=0;i<w*h/90;i++)rect(rand()*w,rand()*h,rand()*18,.65,rand()<.5?'#ffeada33':'#31140826');
    rect(0,0,w,2,'#ffe5ba77');rect(0,h-4,w,4,'#16000744');
  });
}
function carving(){
  const w=554,h=669;
  return layer(w,h,()=>{
    rect(0,0,w,h,'#999');
    at(277,330,()=>{
      for(const r of [244,227,163,142,113]){
        c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=r===163?16:7;c.strokeStyle='#333';c.stroke();
      }
      for(let i=0;i<36;i++)at(0,0,()=>{
        poly([-10,-172,0,i%2?-197:-223,11,-172],'#eee');
        poly([-11,-172,0,i%2?-197:-223,11,-172],'#333',4);
        if(i%2)dot(0,-211,5,'#444');
      },i*tau/36);
      dot(0,0,108,'#fff');dot(38,-24,85,'#666');
      star(42,-23,8,58,14,'#ddd');
      for(let s of [-1,1])at(0,0,()=>{
        star(0,-277,4,49,13,'#444');
        mirror(()=>{
          path('M36 -272 L230 -272 L230 -116', '#555',7);
          star(177,-213,4,32,10,'#eee');
          for(let i=0;i<5;i++)dot(65+i*31,-294,5,'#444');
        });
      },0,1,s);
    });
    const im=c.getImageData(0,0,w,h),a=im.data, heights=new Float32Array(w*h);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const n=noise(x/33,y/30),f=noise(x/4,y/4),g=noise(x/11,y/12);
      const edge=min(x,w-x,y,h-y)+n*20+g*8+f*4;
      const u=x+Math.round(n*6+f*3+g*4+jitter(1.6));
      const v=y+Math.round(noise(y/31,x/28)*6+g*4+jitter(2));
      let cut=0;
      if(edge>19){
        for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)cut+=(a[4*(u+k+(v+j)*w)]-153)/500;
      }
      const pit=max(0,noise(x/3.3,y/3.7)+g*.45-.31);
      heights[i]=cut+n*4+g*1.7+f*.88+jitter(.39)-pit*16-max(0,22-edge)*.69;
      a[i*4+3]=edge<3?0:255;
    }
    for(let i=w;i<w*(h-1);i++){
      const z=heights[i], dx=heights[i+1]-heights[i-1],dy=heights[i+w]-heights[i-w];
      const l=(dx*.52+dy*.76+1.6)/hypot(2,dx,dy);
      const ao=max(0,(heights[i-9*w-5]||0)-z);
      const value=158+78*l+z*1.6-ao*5.2+jitter(13)-i/(w*h)*19;
      a[4*i]=value+10; a[4*i+1]=value+3; a[4*i+2]=value-9;
    }
    c.putImageData(im,0,0);
    for(let i=0;i<850;i++){
      const x=rand()*512+21,y=rand()*629+20,r=rand()**4*4+.5;
      dot(x,y+1,r,'#fffdf5aa',r*.7);dot(x,y,r,'#49332266',r*.7);
    }
    for(let i=0;i<19;i++){
      let x=rand()*490+30,y=i%2?12:659;
      for(let j=0;j<10;j++){
        let u=x+jitter(14),v=y+(i%2?1:-1)*rand()*10;
        poly([x,y,u,v],'#452e2266',1.7-j*.15); x=u;y=v;
      }
    }
  });
}
function nail(len,head){
  const steel=grad(0,-10,0,10,'#342622','#979ca2','#faffff','#716e69','#484443','#141116','#ad9680');
  rect(0,-10,len-(head?0:30),20,steel);
  for(let j=0;j<14;j++)rect(rand()*(len-37),jitter(18),6,1,'#26161566');
  if(head){
    for(let j=6;j<44;j+=5)poly([j,-9,j-3,9],'#291a1880',2);
    dot(len,0,11,steel,24);
    dot(len+5,0,10,grad(0,-24,0,24,'#fff','#6a737b','#31292a','#bfbbae'),23);
    dot(len+5,-3,6,'#524746',16);
  }else{
    poly([len-31,-10,len,0,len-31,10],steel);
    poly([len-31,-10,len,0,len-36,-3],'#f4f7ff');
    poly([len-31,10,len,0,len-36,3],'#362c2a');
  }
}
function monument(){
  const face=carving(),walnut=wood(584,169,['#985d3e','#553223','#271511']);
  return layer(1040,1180,()=>{
    c.translate(220,870);
    c.save();c.transform(1,0,.51,1.04,0,0);
    c.drawImage(walnut,0,-172,584,220);
    rect(0,-147,584,180,grad(0,-147,0,33,'#190600','#1b0808aa','#24070000'));
    c.restore();
    c.save();c.transform(.51,1.04,0,1,-88,-179);
    c.drawImage(walnut,0,0,220,169); c.restore();
    c.drawImage(walnut,24,49);
    rect(39,62,554,144,'#1e0b09');
    for(let i=0;i<7;i++){
      const y=-620+i*94;
      at(554,y,()=>nail(94+rand()*55,i%3===0),jitter(.24));
    }
    poly([-52,-794,500,-794,571,-652,16,-653],grad(0,-790,0,-657,'#f4f0e5','#dcd2c6'));
    for(let i=0;i<1400;i++){
      const y=rand()*128,x=rand()*540;
      const r=.45+rand()**7*3.4;
      dot(x-45+y*.5,-791+y,r,'#5d402625',r*.62);
      dot(x-45+y*.5,-790+y,r,'#fffef677',r*.52);
    }
    poly([-52,-794,16,-653,16,8,-52,-128],grad(-52,0,18,0,'#b6ada1','#867d72','#c8baaa'));
    for(let i=0;i<1400;i++){
      const x=rand()*62-50,y=-777+(x+50)*2+rand()*635;
      dot(x,y,rand()*2,'#3c241e42',rand()*3);
    }
    c.drawImage(face,12,-661);
    for(let i=0;i<7;i++){
      const y=-658+i*94,x=-14+jitter(13);
      dot(x,y,14,'#3a2b21aa',18);
      const len=92+rand()*46;
      poly([x-7,y,x+7,y,x+13,y+len*.58],'#2c1b1888');
      at(x,y,()=>nail(len,i%3===1),jitter(.25),-1);

    }
    grain(17,.76);
  });
}

const sky=['#bdebf1','#80d3e4','#58aabc'],nut=['#a36a48','#673923','#46241a'];
function tray(boat,dx,dy){
  const w=550,h=137,d=550, timber=boat?sky:nut;
  const front=wood(w,h,timber),edge=wood(d,h,timber),rim=wood(w,17,timber);
  const contents=layer(w,d,()=>{
    rect(0,0,w,d,boat?'#3996a8':'#ff7600');
    rect(0,0,w,95,grad(0,0,0,95,'#3f100abb','#77350000'));
    if(boat){
      for(let i=0;i<4;i++)at(93+i*126,416+jitter(56),()=>{
        const shape=new Path2D();
        for(let j=0;j<40;j++){
          const a=j*tau/40,r=[40,54,54,40][j%4];
          shape.lineTo(cos(a)*r,sin(a)*r);
        }
        dot(0,24,57,'#15212b99');
        for(let k=22;k>=0;k--)at(k*.45,k,()=>path(shape,k?'#ab2904':'#ff5905'));
        dot(0,0,27,'#ff9e21');dot(0,0,14,'#8e2002');
      },rand());
    }else{
      for(let i=0;i<19;i++){
        at(72+jitter(14),49+i*25.5,()=>{
          rect(-9,1,422,26,'#93250399');
          rect(0,-7,414,21,grad(0,-7,0,14,'#ffefb4','#ffe0a1','#e0a762','#a64c13'));
          for(let j=0;j<95;j++)rect(rand()*398,jitter(16),rand()*26,.7,'#9b450c38');
          const g=c.createRadialGradient(-8,-5,1,-4,0,27);
          g.addColorStop(0,'#e49fe6');g.addColorStop(.52,'#9c359f');g.addColorStop(1,'#4a114d');
          dot(-2,4,24,"#671f2388",16); dot(0,1,24,g,15);
          for(let j=0;j<64;j++)dot(jitter(38),jitter(19),rand()*1.3,'#48144855');
        },jitter(.018));
      }
    }
    grain(17,.52);
  });
  return (open,t)=>{
    c.save();c.translate(dx*open,dy*open);
    c.save();c.transform(1,0,dx,dy,0,0);
    rect(0,-d,w,d,boat?'#5ab5ce':'#ff8300');
    c.drawImage(contents,16,-d,w-32,d-28);
    rect(16,-d,40,d,grad(16,0,56,0,'#5b1d0780','#ff8a0000'));
    rect(w-54,-d,38,d,grad(w-54,0,w-16,0,'#fff70000','#ffae3177'));
    rect(0,-d,16,d,boat?'#eacd98':'#ffab0a');
    rect(w-16,-d,16,d,boat?'#eed4ac':'#ffbd1e');
    for(let x of [5,11,w-11,w-5])rect(x,-d,2,d,'#572916af');
    // The raised lip hides the nearer ends of the cargo.
    if(boat){
      rect(16,-d,34,d,grad(16,0,50,0,'#367687','#6abcca'));
    }else{
      rect(w-52,-d,36,d,grad(w-52,0,w-16,0,'#d95100','#ff9c00'));
    }
    c.drawImage(rim,0,-17);
    rect(0,-open,w,107,grad(0,-open,0,-open+107,'#241410c7','#2906003c','#21060000'));
    if(!boat){
      const g=c.createRadialGradient(80,-105,2,80,-105,110);
      g.addColorStop(0,'#ffb15a'); g.addColorStop(1,'#ff580000');
      c.globalCompositeOperation='screen';c.globalAlpha=.24+.17*sin(5*t);
      rect(0,-230,210,230,g);
    }
    c.restore();
    c.save();c.transform(dx,dy,0,1,boat?w:0,0);
    c.drawImage(edge,-d,0);
    rect(-d,0,d,h,'#260e0d47'); c.restore();
    c.drawImage(front,0,0);
    for(const x of [24,w-24])for(const y of [20,h-20]){
      dot(x,y,5,'#281710');dot(x-1,y-2,3,'#d8af75');
    }
    at(w/2,h/2,()=>{
      const ink=boat?'#154e5c':'#341609';
      mirror(()=>{
        poly([48,0,171,0,193,-12],ink,4);
        for(let j=0;j<4;j++){
          const x=64+j*26;
          poly([x,0,x+21,-23,x+23,-9],ink);
          poly([x,0,x+21,23,x+23,9],ink);
        }
      });
      dot(0,4,34,'#23130d7a');dot(0,0,30,ink);
      dot(0,-3,26,grad(-16,-30,22,16,'#a75416','#fff2ac','#d48c2c','#653118'));
      star(0,-3,8,19,7,ink);
    });
    c.restore();
  };
}
function studio(w,h){
  return layer(w,h,()=>{
    seed=914;
    rect(0,0,w,h,grad(0,0,w*.6,h,'#fdfcf9','#f2f4f5','#e5e8eb'));
    grain(6);
  });
}
function shrine(){
  const slab=monument(),drawer=tray(false,.51,1.04);
  return (t,m)=>{
    const d=405+sin(t*1.9+2.3)*79+m*36;
    c.transform(1,-.28,0,1,196,1082);
    const x=39+.51*d, y=62+1.04*d+137;
    const base=[-90,-11,496,-11,x+550,y,x,y];
    shadow(base,38,.42); shadow(base,8,.61);
    shadow([50,-76,718,-115,930,178,x+630,y+16,x,y],23,.12);
    c.drawImage(slab,-220,-870);
    c.save();c.translate(39,62);
    c.beginPath();c.rect(0,0,880,780);c.clip();
    drawer(d,t);
    c.restore();
  };
}

function wing(rear){
  const teal='#075360', ivory='#fff1cc', turquoise='#3ebdc7', orange='#ff620f';
  return layer(870,720,()=>{
    c.translate(435,592);
    const outline=new Path2D('M-406 -520 Q-253 -488 -100 -314 Q0 -229 100 -314 Q253 -488 406 -520 Q402 -434 330 -378 L399 -399 Q388 -322 321 -274 L373 -287 Q353 -214 302 -176 L341 -178 Q326 -94 281 -48 Q0 162 -281 -48 Q-326 -94 -341 -178 L-302 -176 Q-353 -214 -373 -287 L-321 -274 Q-388 -322 -399 -399 L-330 -378 Q-402 -434 -406 -520Z');
    for(let i=33;i>0;i--)at(i*.5,-i,()=>path(outline,i%8<2?'#9e5c38':'#ebbd84'));
    path(outline,rear?turquoise:ivory);
    c.save();c.clip(outline);
    if(rear){
      for(let j=-30;j<61;j++){
        let pts=[];
        for(let x=-415;x<420;x+=4)pts.push(x,-320+j*11+sin(x/33+j*.21)*8+noise(x/80,j/7)*27);
        poly(pts,'#fef5da',3+jitter(3));
      }
    }
    mirror(()=>{
      for(let i=0;i<4;i++)at(-i*17,i*100,()=>{
        path('M66 -243 Q282 -470 389 -493 Q365 -362 66 -243',i%2?turquoise:teal);
        path('M100 -269 Q265 -382 362 -461 Q320 -389 100 -269',ivory);
        for(let j=0;j<5;j++)dot(235+j*23,-316-j*16-j*j*1.1,6,orange);
      });
    });
    path('M-417 -199 Q0 42 417 -199 L370 125 H-417Z',teal);
    for(let i=0;i<7;i++){
      const y=-176+i*30;
      path('M-406 '+y+' q406 237 812 0',i%2?ivory:turquoise,8);
    }
    dot(0,-159,159,teal); dot(0,-159,146,ivory);
    for(let i=0;i<32;i++)at(0,-159,()=>poly([-7,-104,0,-143,7,-104],i%2?teal:orange),i*tau/32);
    dot(0,-159,105,orange); dot(0,-159,90,'#ffb718');
    dot(21,-181,74,teal); star(20,-180,8,53,14,ivory);
    dot(20,-180,11,orange);
    c.restore();
    path(outline,teal,5);
    for(let x of [-223,223]){
      dot(x,-85,17,teal);
      dot(x,-87,12,grad(x,-99,x,-75,'#fff4bd','#ca803a','#583326'));
      dot(x,-87,4,black);
    }
    grain(30,1.15);
  });
}
function skiff(){
  const front=wing(false),back=wing(true),drawer=tray(true,-.48,.91);
  const slat=wood(368,82,['#eed8ab','#dfbb83','#bb834e'],1.23);
  const shell=wood(592,169,sky);
  return (t,m)=>{
    const a=sin(t*2.6)*.078+m*.065,d=359+sin(t*2)*42+m*58;
    c.translate(462,1335);c.scale(.85,.95);
    at(0,0,()=>{
      c.transform(1,.245,0,1,0,0);
      shadow([-178,-212,424,-212,367,38,256-.48*d,d*.91+42,-234-.48*d,d*.91+40],34,.25);
      shadow([-130,-259,390,-262,284,0,-265,15],11,.41);
      shadow([-95,8,155,4,124,17,-91,24],4,.7);
      const x=-.48*d,y=d*.91-78;
      shadow([x-273,y,x+270,y,x+274,y+54,x-272,y+50],19,.39);
    },a*.83);
    c.rotate(a); c.transform(1,.245,0,1,0,-214);
    c.drawImage(back,158-435,-299-592);
    const runner='M-316 143 Q0 204 316 143 Q250 181 170 199 Q0 231 -170 199 Q-250 181 -316 143';
    for(let depth of [300,0]){
      at(depth*.48,-depth*.91,()=>{
        for(let j=27;j>=0;j--)at(j*.48,-j*.91,()=>path(runner,j?j%7?'#c49c6f':'#573122':'#0b5965'));
        path('M-290 155 Q0 251 290 155','#f4ddae',6);
      });
    }
    c.save();c.transform(-.48,.91,0,1,296,0);
    c.drawImage(shell,-328,0,328,169);
    rect(-328,0,328,169,'#002f4355');c.restore();
    c.save();c.transform(1,0,-.48,.91,0,0);
    c.drawImage(shell,-296,-328,592,328);
    for(let i=0;i<6;i++){
      at(-290+i*98,0,()=>c.drawImage(slat,-328,0,328,90),PI/2,1,-1);
    }
    rect(-296,-328,592,328,grad(0,-328,0,0,'#14343f8c','#00374600','#1c151580'));
    c.restore();
    c.drawImage(shell,-296,0);
    rect(-275,15,550,144,'#0b3139');
    c.save();c.translate(-275,15);c.beginPath();c.rect(-300,0,850,650);c.clip();
    drawer(d,t);
    c.restore();
    // Two rails tie the painted cheeks together above the sliding sleeve.
    for(let side of [-1,1]){
      c.save(); c.translate(223*side,-114);c.transform(.48,-.91,0,1,0,0);
      c.drawImage(slat,0,-27,328,56);
      rect(0,-27,328,56,'#36140844');
      c.restore();
      c.save(); c.translate(223*side,-141);c.transform(.48,-.91,1,0,0,0);
      c.drawImage(slat,0,-37,328,38);
      rect(0,-36,328,5,'#058486'); rect(0,-5,328,4,'#068186');
      c.restore();
    }
    c.drawImage(front,-435,-621);
  };
}

const fixed=parseFloat(new URLSearchParams(location.search).get('t'));
const freeze=Number.isFinite(fixed)&&fixed>=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const still=freeze||reduced;
const scenes=[];
let active=false, running=false, start=0, scene=-1, draw, paper;
let width,height,scale, target=0,mouse=0,offset=0;
function paint(){
  const t=freeze?fixed:reduced?1.5+offset:(performance.now()-start)/1000+offset;
  const index=floor(t/4)%3;
  if(index!==scene){
    scene=index; seed=188+index;
    draw=scenes[index]??= [collection,shrine,skiff][index](width,height);
    if(index&&!paper)paper=studio(width,height);
  }
  mouse+=(target-mouse)*.12;
  c.save();c.scale(scale,scale);
  if(index){
    c.drawImage(paper,0,0);
    c.translate(width/2,height/2);
    const size=min(width/1080,height/1760);
    c.scale(size,size);c.translate(-540,-960);
  }
  draw(t,mouse);
  c.restore();
}
function frame(){
  if(active)paint();
  requestAnimationFrame(frame);
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0){active=false;return;}
  const ratio=min(devicePixelRatio||1,2,2880/max(w,h));
  const W=Math.ceil(w*ratio),H=Math.ceil(h*ratio);
  if(active&&W===canvas.width&&H===canvas.height)return;
  canvas.width=W;canvas.height=H;
  scale=max(W/3840,H/3840,Math.sqrt(W*H/(1080*1920)));
  width=Math.ceil(W/scale);height=Math.ceil(H/scale);
  if(!lattice){
    seed=188; lattice=Float32Array.from({length:65536},()=>jitter(1));
    start=performance.now();
  }
  active=true; scenes[0]=null; scene=-1; paper=null;
  paint();
  if(!still&&!running){running=true;requestAnimationFrame(frame);}
}
function next(){
  if(!active||freeze)return;
  if(reduced){offset=(offset+4)%12;paint();return;}
  const elapsed=(performance.now()-start)/1000;
  offset=(floor((elapsed+offset)/4)+1)*4-elapsed;
}
canvas.addEventListener('pointermove',e=>{
  if(active&&!still)target=e.clientX/canvas.clientWidth*2-1;
});
canvas.addEventListener('pointerleave',()=>target=0);
canvas.addEventListener('click',next);
canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')next();});
window.addEventListener('resize',resize);
if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);observer.observe(document.documentElement);
}
resize();
})();
