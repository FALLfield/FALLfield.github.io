(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha:false,willReadFrequently:true});
  const {sin, cos, PI, hypot, sqrt, max, min, abs, floor, ceil, exp} = Math;
  const tau = 2 * PI;
  const seek = parseFloat(new URLSearchParams(location.search).get('t'));
  const still = Number.isFinite(seek) && seek >= 0 ? seek :
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
  let W, H, scale, frame, depth, clay, cloth, time, scene, wind, light, origin;
  let px = 0, py = 0, offset = 0, running = false, visible = false;
  function hash(i) {
    i = Math.imul(i ^ (i >>> 16), 0x45d9f3b);
    i = Math.imul(i ^ (i >>> 16), 0x45d9f3b);
    return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
  }

  // Two courses of over-under basket weave. Store fibre brightness and the
  // lateral slope of each split cane separately for moving specular light.
  function weave() {
    const tile = new Float32Array(256 * 256 * 2);
    for (let j=0; j<256; j++) for (let i=0; i<256; i++) {
      const x = i/128, y = j/128, a = sin(PI*x), b = sin(PI*y);
      const over = cos(PI*x)*cos(PI*y);
      const reed = sqrt(max(0,1-b*b*1.08)), spine = sqrt(max(0,1-a*a*1.64));
      const across = reed * (1 + .26*over), along = spine * (.91 - .28*over);
      const k = (j*256+i)*2;
      const horizontal = across > along;
      const phase = horizontal ? y : x;
      const gloss = max(0,cos(tau*phase+.92))**9;
      tile[k] = .092 + max(across,along)*.85 + gloss*.25 + .045*sin(phase*32);
      tile[k+1] = (horizontal ? .32 : -.24)*sin(tau*phase);
    }
    return tile;
  }

  // A depth buffer allows separate loops to trade places at each crossing.
  // Interpolate cylindrical coordinates inside each projected triangle.
  function triangle(a,b,c,seed) {
    const x1=b.x-a.x, x2=c.x-a.x, y1=b.y-a.y, y2=c.y-a.y;
    const det=x1*y2-x2*y1;
    if (abs(det)<.0001) return;
    const left=max(0,ceil(min(a.x,b.x,c.x))), right=min(W-1,floor(max(a.x,b.x,c.x)));
    const top=max(0,ceil(min(a.y,b.y,c.y))), bottom=min(H-1,floor(max(a.y,b.y,c.y)));
    const du=y2/det, dv=-y1/det;
    for (let y=top; y<=bottom; y++) {
      let u=(left-a.x)*du-(y-a.y)*x2/det, v=(left-a.x)*dv+(y-a.y)*x1/det;
      for (let x=left,p=y*W+left; x<=right; x++,p++,u+=du,v+=dv) {
        if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
        const w=1-u-v, z=w*a.z+u*b.z+v*c.z;
        if (depth[p]>=z) continue;
        const s=w*a.s+u*b.s+v*c.s, t=w*a.t+u*b.t+v*c.t;
        const l=w*a.l+u*b.l+v*c.l;
        const row=floor(t+.5), col=floor(s+.5);
        const fibre=hash(seed+row*913), knot=hash(row*2971+col*31+seed);
        const i=((floor((s+.048*sin(t*1.3+seed)+.08*fibre)*128)&255)
          + ((floor((t+.075*sin(s*3.14)+.12*knot)*128)&255)<<8))*2;
        const grain=hash(p+seed)-.5;
        const material=cloth[i]*(.79+.24*fibre+.18*knot)+.08*grain;
        const glint=max(0,l+cloth[i+1]-.82);
        const f=max(0,material*(.29+1.02*l)+.42*glint*glint);
        const g=p*4, pixels=frame.data;
        pixels[g]=18+f*224;
        pixels[g+1]=7+f*(145+f*13+12*knot);
        pixels[g+2]=3+f*(65+f*27+12*fibre);
        pixels[g+3]=255;
        depth[p]=z;
      }
    }
  }

  function spline(points,u,closed) {
    const n=points.length, i=floor(u), f=u-i;
    const get=k=>points[closed ? (i+k+n)%n : max(0,min(n-1,i+k))];
    const a=get(-1), b=get(0), c=get(1), d=get(2);
    return b.map((v,k)=>v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+
      f*(3*(v-c[k])+d[k]-a[k]))));
  }

  function tube(points,seed,closed=true) {
    const centres=[], n=points.length-(closed?0:1);
    const radius=points.reduce((s,p)=>s+p[3],0)/points.length;
    const ribs=2*Math.round(PI*radius/(scene===0?7:10));
    let distance=0, last;
    for (let i=0; i<=n; i++) {
      const count=i===n?1:ceil(hypot(...points[i].slice(0,3).map((x,k)=>x-points[(i+1)%points.length][k]))/5);
      for (let j=0; j<count; j++) {
        const [x,y,z,r]=spline(points,i+j/count,closed);
        const lift=max(0,(1600-y)/1350);
        const angle=lift*(.21*px+.085*wind);
        const X=540+(x-540)*cos(angle)+z*sin(angle)+lift*14*sin(y*.007+time*1.7);
        const Z=z*cos(angle)-(x-540)*sin(angle);
        const Y=y+lift*12*sin(time*1.65+y*.004);
        if(last) distance+=hypot(x-last.x0,y-last.y0,z-last.z0);
        last={x0:x,y0:y,z0:z,x:X,y:Y,z:Z,r,distance};
        centres.push(last);
      }
    }
    const courses=2*Math.round(distance/(scene===0?8.6:10.2));
    const sides=still===null?24:46;
    let prev;
    for(let i=0;i<centres.length;i++) {
      const p=centres[i], a=centres[i-1]||centres[closed?centres.length-2:0];
      const b=centres[i+1]||centres[closed?1:i];
      const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
      const h=hypot(dx,dy)||1, len=hypot(h,dz), tx=dx/h, ty=dy/h;
      const t=p.distance/distance*courses;
      const row=[];
      for (let j=0;j<=sides;j++) {
        const angle=(j/sides-.5)*PI*1.06, sn=sin(angle), cs=cos(angle);
        const nx=-ty*sn-tx*cs*dz/len, ny=tx*sn-ty*cs*dz/len, nz=cs*h/len;
        const twist=scene===2 ? .16 : .075;
        const s=angle/tau*ribs+2*sin(tau*t/courses)+Math.round(twist*courses)*t/courses;
        const r=p.r+1.6*sin(t*4.3+s*.7)+1.15*(hash(seed+floor(t)*93+j)-.5);
        const x=p.x+nx*r, y=p.y+ny*r;
        const lx=light+(scene===0 ? (x>540?1.17:-.36):0);
        const ly=-.76+.4*py;
        const diffuse=(nx*lx+ny*ly+nz*.54)/hypot(lx,ly,.54);
        const rim=max(0,1-nz)**4*max(0,-nx*lx-ny*.4);
        const beam=scene===0 ? .94+.31*cos((x-y*.18)*.011+time*1.3+px):1;
        const l=(.16+.79*max(-.12,diffuse)+.35*rim+.24*max(0,nz)**9)*beam;
        const q={x:x*scale,y:y*scale,z:p.z+nz*r,s,t,l};
        row.push(q);
        if(i && j) {
          triangle(prev[j-1],prev[j],q,seed);
          triangle(prev[j-1],row[j-1],q,seed);
        }
      }
      prev=row;
    }
  }

  function occlude() {
    const pixels=frame.data, rays=[];
    for(let i=0;i<8;i++) {
      const a=PI*1.26+(i-4)*.32+light*.38;
      for(const d of [9,32,76,133]) {
        const dx=Math.round(cos(a)*d*scale), dy=Math.round(sin(a)*d*scale);
        rays.push([dx+W*dy, d*.76+6, .039, dx]);
      }
    }
    for(let p=0;p<W*H;p++) {
      const z=depth[p];
      if(z===-Infinity) {
        const grain=(hash(p)-.5)*(scene===0?6:3);
        pixels[p*4]+=grain; pixels[p*4+1]+=grain; pixels[p*4+2]+=grain;
        continue;
      }
      let f=1;
      for(let k=0;k<rays.length;k++) {
        const ray=rays[k];
        if(depth[p+ray[0]]>z+ray[1] && p%W+ray[3]>=0 && p%W+ray[3]<W) f-=ray[2];
      }
      const g=4*p;
      f=max(.19,f);
      pixels[g]*=f; pixels[g+1]*=f; pixels[g+2]*=f;
    }
  }

  function gradient(x,y,X,Y,...colors) {
    const g=ctx.createLinearGradient(x,y,X,Y);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function rect(x,y,w,h,paint) {
    ctx.fillStyle=paint;
    ctx.fillRect(x,y,w,h);
  }
  function soft(x,y,w,h,color) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    rect(-1,-1,2,2,g); ctx.restore();
  }
  function polygon(coords,paint) {
    ctx.beginPath();
    coords.forEach(([x,y])=>ctx.lineTo(x,y));
    ctx.closePath();ctx.fillStyle=paint;ctx.fill();
  }

  function noise(x,y) {
    const a=floor(x), b=floor(y), k=a+b*3721, u=x-a, v=y-b;
    return (hash(k)*(1-u)+hash(k+1)*u)*(1-v)+(hash(k+3721)*(1-u)+hash(k+3722)*u)*v;
  }

  // Model pressed petals as a height field, then rake light across broken
  // clay ridges. Keep the fired surface fixed as the spotlights pan.
  function relief() {
    const heights=new Float32Array(W*H), pigment=new Float32Array(W*H);
    const rosettes=[];
    for(let i=0;i<7;i++) for(let j=0;j<6;j++) {
      const k=i*6+j;
      rosettes.push([j*229-94+(i%2)*110+45*hash(k+66),247+i*219+58*hash(k+56),
        105+hash(k+71)*87,10+floor(8*hash(k+4)),k]);
    }
    for(let y=0,p=0;y<H;y++) for(let x=0;x<W;x++,p++) {
      const X=x/scale,Y=y/scale, dx=X-(X<540?208:872);
      const edge=309-hypot(dx,min(0,Y-524));
      if(edge<=0 || Y>1520) continue;
      const n=noise(X/17,Y/17)-.5, fine=noise(X/4,Y/4)-.5, grit=hash(p)-.5;
      let height=4;
      for(const [cx,cy,r,count,k] of rosettes) {
        if(abs(X-cx)>r || abs(Y-cy)>r) continue;
        const a=X-cx,b=(Y-cy)*.92, d=hypot(a,b)/r;
        if(d>1)continue;
        const angle=Math.atan2(b,a)+k+.14*d+n*.05;
        const petal=.5+.5*cos(angle*count);
        const reach=.78+petal*.16+.069*sin(5*angle)+.07*n+.036*fine;
        if(d>reach) continue;
        const pleat=sin(angle*count*3)+.6*sin(angle*count*5);
        const bud=51-220*d*d+16*noise(X/6,Y/6);
        const leaf=(19+22*petal+5*pleat+8*n)*min(1,(reach-d)*14)*min(1,d*4);
        height=max(height,bud,leaf);
      }
      heights[p]=min(height,edge*1.5)+n*5+fine*3+grit*1.75;
      pigment[p]=.58+.48*noise(X/114,Y/114)+.24*n+.23*fine+.17*grit;
    }
    const layer=document.createElement('canvas');
    layer.width=W;layer.height=H;
    const c=layer.getContext('2d'), im=c.createImageData(W,H);
    for(let p=0;p<W*H;p++) {
      if(!pigment[p]) continue;
      const h=heights[p], dx=heights[p+1]-heights[p-1], dy=heights[p+W]-heights[p-W];
      let shade=max(0,(dx*.64+dy*.74+1.2)/hypot(dx,dy,2.4));
      for(let i=3;i<=54;i+=5) {
        if(heights[p-Math.round(i*scale)*W-Math.round(i*scale*.85)]>h+i*.67) {
          shade*=.19;break;
        }
      }
      const f=pigment[p]*(.25+shade*.99)*min(1,.34+h/22), shine=shade**8*42;
      im.data[p*4]=22+f*181+shine;
      im.data[p*4+1]=10+f*68+shine;
      im.data[p*4+2]=8+f*37+shine;
      im.data[p*4+3]=255;
    }
    c.putImageData(im,0,0);
    return layer;
  }

  function gallery() {
    rect(0,0,1080,1920,gradient(0,0,0,1640,'#161312','#332c28','#181412'));
    rect(0,46,1080,11,'#090706');
    clay ||= relief();
    ctx.drawImage(clay,0,0,1080,1920);
    for(const side of [-1,1]) {
      const x=540+side*344, X=x+128*light+74+wind*80;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x-side*12,524,310,PI,tau);
      ctx.lineTo(x-side*12+310,1520);
      ctx.lineTo(x-side*12-310,1520);
      ctx.clip();
      const g=ctx.createRadialGradient(X,742,70,X,742,787);
      g.addColorStop(0,'#10090300');g.addColorStop(.56,'#0c06053d');g.addColorStop(1,'#0c0908eb');
      rect(0,0,1080,1520,g);
      if(side===1) {
        ctx.globalCompositeOperation='screen';
        soft(X,570,505,653,'#659bc63b');
      }
      ctx.restore();
      polygon([[x-18,137],[x+18,137],[X+342,1000],[X-347,1000]],
        gradient(x,137,x,1000,side===1?'#e0edf735':'#ffd8a535','#ffdab500'));
      rect(x-6,55,12,35,'#0b0807');
      ctx.save();ctx.translate(x,99);ctx.rotate((x-X)*.0014);
      rect(-25,-22,50,62,gradient(-25,0,25,0,'#100f0f','#463e38','#090808'));
      soft(0,40,79,46,'#ffe8be62');
      ctx.fillStyle='#fff2d5';ctx.beginPath();ctx.ellipse(0,40,24,4,0,0,tau);ctx.fill();
      ctx.restore();
    }

    rect(0,1520,1080,400,gradient(0,1520,0,1920,'#221a16','#635449','#251d1a'));
    soft(504,1778,790,132,'#dcc29461');
    soft(540,1758,730,66,'#040200eb');
    polygon([[28,1586],[1052,1586],[958,1475],[122,1475]],gradient(20,1476,924,1544,'#c2aca0','#fff7dc','#cfbfab'));
    rect(28,1586,1024,181,gradient(28,0,1052,0,'#f5e7cf','#c7b8a7','#e0d6c8','#91867c'));
    rect(28,1586,1024,2,'#fff8e1');
    for (const x of [301,779]) {
      soft(x+44,1531,237,39,'#180903cd');
      soft(x,1535,165,16,'#150a03');
    }
  }

  function studio() {
    rect(0,0,1080,1920,gradient(0,0,870,1750,'#c9cdd4','#edeef1','#f8f7f6','#e1e0df'));
    const y=scene===1?1636:1600;
    ctx.save();
    ctx.translate(550,y);
    ctx.transform(.86,-.018,.46,-.105,0,0);
    ctx.filter='blur('+max(2,10*scale)+'px)';
    ctx.lineWidth=138;
    ctx.strokeStyle='#3e30301c';
    ctx.beginPath();
    ctx.moveTo(-80,0);
    ctx.bezierCurveTo(-680,480,200,456,-258,950);
    ctx.bezierCurveTo(-530,1430,150,1540,180,990);
    ctx.bezierCurveTo(240,718,670,220,80,0);
    ctx.stroke();
    ctx.restore();
    soft(614,y,658,132,'#47383763');
    soft(541,y,396,39,'#3c2411b3');
    soft(549,y,281,11,'#271306eb');
    if(scene===2) {
      soft(344,1584,171,15,'#311808ba');
      soft(657,1603,184,12,'#301500d8');
    }
  }

  function flames() {
    for (const sign of [-1,1]) {
      const X=540+sign*239;
      const mirror=ps=>ps.map(([x,...rest])=>[X+sign*x,...rest]);
      tube(mirror([[-78,1465,0,61],[-108,1337,20,55],[-32,1192,65,58],
        [-114,1057,29,52],[-29,884,-30,54],[-82,702,-58,52],[31,498,-42,51],
        [65,322,5,30],[157,533,20,49],[100,722,52,52],[160,903,25,50],
        [62,1098,-55,56],[123,1294,-37,56],[92,1461,0,62],[1,1471,0,65]]),33);
      tube(mirror([[41,1472,58,44],[10,1328,8,46],[-140,1162,-60,42],
        [-137,979,-69,37],[20,781,8,44],[20,606,62,26],[-18,513,66,3]]),172,false);
      tube(mirror([[5,1468,-62,43],[80,1330,-78,41],[29,1175,-10,37],
        [-31,1048,65,37],[47,882,59,34],[25,765,65,3]]),391,false);
    }
  }
  function harp() {
    tube([[532,1520,-53,12],[435,1545,-45,56],[295,1403,-60,64],[344,1224,-30,61],
      [185,1075,15,66],[275,900,32,61],[114,677,2,56],[173,430,15,70],
      [330,501,52,63],[275,670,50,39],[217,614,42,5]],14,false);
    tube([[543,1509,-65,15],[635,1544,-68,61],[813,1403,-59,72],[733,1213,-52,64],
      [898,1041,9,70],[791,865,14,64],[947,654,5,57],[899,373,35,70],
      [732,451,75,65],[791,617,68,42],[856,546,66,5]],38,false);
    tube([[493,1512,3,50],[596,1398,69,57],[485,1205,71,65],
      [620,1025,-22,59],[469,833,-70,65],[607,659,-63,68],
      [459,440,-17,68],[511,220,0,74],[631,273,45,56],[615,453,91,5]],52,false);
    tube([[598,1558,97,18],[528,1565,97,56],[363,1512,96,60],[207,1322,92,53],[370,1144,105,56],
      [512,1007,90,52],[361,820,63,53],[405,678,31,41],[455,604,24,4]],91,false);
    tube([[351,1491,81,15],[425,1556,135,57],[513,1577,173,61],[701,1523,146,67],[877,1329,117,57],
      [675,1146,118,62],[574,932,97,50],[707,772,63,50],[668,607,3,4]],105,false);
  }

  function lantern() {
    const cx=559+20*px;
    rect(cx-5,310,10,278,gradient(cx-5,0,cx+5,0,'#532705','#ffdb93','#3d1705'));
    rect(cx-34,544,68,47,gradient(cx-34,0,cx+34,0,'#492511','#edb668','#361704'));
    soft(cx,691,279,279,'#ffd392ae');
    const orb=ctx.createRadialGradient(cx-40,637,34,cx,684,138);
    orb.addColorStop(0,'#fffef0');orb.addColorStop(.72,'#ffeabe');orb.addColorStop(1,'#d69759');
    ctx.beginPath();ctx.arc(cx,684,135,0,tau);ctx.fillStyle=orb;ctx.fill();
  }
  function rings() {
    tube([[453,1469,21,102],[244,1168,-168,96],[305,758,-188,94],
      [349,385,-107,108],[553,254,0,108],[776,414,94,114],[815,823,176,99],
      [710,1119,149,98],[632,1413,82,98]],491);
    tube([[362,1497,69,86],[171,1388,154,88],[111,1110,154,80],
      [182,835,144,79],[303,842,87,82],[498,1045,27,88],
      [763,1280,-125,78],[719,1411,-96,86]],216);
    tube([[743,1495,76,92],[951,1303,69,87],[951,1018,-31,78],
      [814,819,-64,85],[679,946,-67,82],[493,1182,183,87],
      [315,1370,230,91],[480,1504,193,84]],82);
  }

  function draw(t) {
    if(!visible) return;
    time=t;scene=floor(t/4)%3;
    wind=sin(t*1.34);light=-.62+.34*wind+.85*px;
    ctx.setTransform(scale,0,0,scale,0,0);
    if(scene===0) gallery();
    else {studio();if(scene===2) lantern();}
    frame=ctx.getImageData(0,0,W,H);
    depth.fill(-Infinity);
    [flames,harp,rings][scene]();
    occlude();
    ctx.putImageData(frame,0,0);
  }
  function elapsed() {return (performance.now()-origin)/1000+offset;}
  function animate() {
    if(visible) draw(elapsed());
    requestAnimationFrame(animate);
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    visible=Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0;
    if(!visible) return;
    const width=min(still===null?540:1296,ceil(w*devicePixelRatio));
    if(width===W) return;
    W=canvas.width=width;
    scale=W/1080;H=canvas.height=Math.round(1920*scale);
    depth=new Float32Array(W*H);
    cloth ||= weave();
    clay=null;
    origin ??= performance.now();
    draw(still ?? elapsed());
    if(still===null&&!running) {
      running=true;
      requestAnimationFrame(animate);
    }
  }
  canvas.addEventListener('pointermove',e=>{
    const r=canvas.getBoundingClientRect();
    if(still!==null||!visible||!r.width||!r.height) return;
    px=2*(e.clientX-r.left)/r.width-1; py=2*(e.clientY-r.top)/r.height-1;
  });
  canvas.addEventListener('click',()=>{
    if(still===null && visible) offset+=4-elapsed()%4;
  });
  window.addEventListener('resize',resize);
  if(typeof ResizeObserver==='function') {
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(document.documentElement);
  }
  resize();
})();
