(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha:false });
  const {PI, sin, cos, sqrt, floor, abs, min, max} = Math, tau = PI * 2;
  const fixed = parseFloat(new URLSearchParams(location.search).get('t'));
  const still = Number.isFinite(fixed) && fixed >= 0 ? fixed :
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
  let px = 0, py = 0, mode = 0, width, height, scale, grain, started = false, start;
  const palettes = [
    '121d52 0246d6 00add5 00614b 00a568 d4d940 ffb900 f7650a d62418 9e1039 e81373 6c278d ffe3aa',
    '151445 142199 0173f1 00bedd 006b81 00b289 defe66 f7e624 ff8517 f53a46 fa4588 8150df e9fcff',
    '1d1932 3a265e 1559b7 00828d 076053 e18417 ffc628 ff6216 e7270b b40c1e ff4656 731537 ffe7bd'
  ].map(row => row.split(' ').map(hex => '#'+hex));
  const hash = n => {
    let h = Math.imul(n ^ 51352, 1597334677);
    h = Math.imul(h ^ h >>> 16, 2246822519);
    return ((h ^ h >>> 13) >>> 0) / 4294967296;
  };
  const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const paper = b => {
    const warm = mode === 1 ? -2 : 5;
    return 'rgb('+floor(b+warm)+','+floor(b)+','+floor(b-1.65*warm-1)+')';
  };
  function line(a,b,t,c) {
    ctx.strokeStyle=c;
    ctx.lineWidth=t;
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  }
  function quad(a,b,c,d,color) {
    ctx.fillStyle=color;
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d);
    ctx.closePath(); ctx.fill();
  }
  function shadow(x,y,w,h,angle,color) {
    ctx.save();
    ctx.translate(x,y); ctx.rotate(angle); ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,'transparent');
    ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  // 横向展开一段绕芯的丝线，再按椭圆切线逐段缠回纸缘。
  function threads(color,seed) {
    const tile=document.createElement('canvas');
    tile.width=72; tile.height=64;
    const g=tile.getContext('2d');
    g.fillStyle=color; g.fillRect(0,0,72,64);
    const gloss=g.createLinearGradient(0,0,0,64);
    for(const [y,c] of [[0,'#160921d8'],[.16,'#250e3344'],[.38,'#ffffff08'],
        [.53,'#fffcec76'],[.62,'#ffffed24'],[.8,'#13071612'],[1,'#1b040ebd']])
      gloss.addColorStop(y,c);
    g.fillStyle=gloss; g.fillRect(0,0,72,64);
    for(let i=-10;i<86;i++){
      g.beginPath(); g.moveTo(i,0); g.quadraticCurveTo(i+9,27,i+6,64);
      g.strokeStyle=hash(i+seed)>.52?'#ffffff':'#100210';
      g.globalAlpha=.06+hash(399+i)*.29;
      g.lineWidth=.5+hash(i*874); g.stroke();
    }
    return tile;
  }
  let silk, twist;
  function texture() {
    silk=palettes.map(row => row.map((c,i)=>threads(c,i*563)));
    const tile=document.createElement('canvas');
    tile.width=tile.height=384;
    const g=tile.getContext('2d');
    const pixels=g.createImageData(384,384);
    for(let i=0;i<pixels.data.length;i+=4){
      const a=hash(i);
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=a<.5?0:255;
      pixels.data[i+3]=abs(a-.5)*26;
    }
    g.putImageData(pixels,0,0);
    for(let i=0;i<1400;i++){
      const x=hash(i)*384,y=hash(i+501)*384;
      g.strokeStyle=i%2?'#6b503425':'#ffffff28';
      g.beginPath(); g.moveTo(x,y);
      g.lineTo(x+hash(i-750)*7-3.5,y+hash(9333+i)*9-4.5); g.stroke();
    }
    grain=ctx.createPattern(tile,'repeat');
    twist=document.createElement('canvas');
    twist.width=180; twist.height=9;
    const yarn=twist.getContext('2d');
    for(let x=-10;x<180;x+=2){
      yarn.strokeStyle=hash(232+x)>.5?'#fffbea86':'#36081e59';
      yarn.beginPath(); yarn.moveTo(x,0); yarn.lineTo(x+7,9); yarn.stroke();
    }
  }

  function ring({x,y,r,hole,tilt,angle,depth,count,phase,band,seed,act,shade=0}) {
    ctx.save();
    ctx.translate(x,y); ctx.rotate(angle);
    const d=depth*sqrt(1-tilt*tilt), step=tau/count, inside=hole*r;
    const point=(a,radius,z)=>[d*z+tilt*radius*cos(a),radius*sin(a)];
    const theta=i=>phase+step*(i+.15*hash((i+count)%count+seed));
    function oval(radius,z) {
      ctx.beginPath();
      ctx.ellipse(d*z,0,tilt*radius,radius,0,0,tau);
    }
    function color(i,back,inner) {
      const u=(i+count+seed+(back?3:0)+(inner?14:0))%count;
      const group=floor(u*24/count);
      const base=(group*(act===0?5:1)+floor(group/4)*2+seed)%12;
      if(u%13===4 || u%17===1) return 12;
      if(u%2===0 && act===0) return (base+2+floor(hash(group)*3))%12;
      return (base+(hash(u*71)>.67?1:0))%12;
    }
    function cord(radius,back,inner) {
      const z=back?-.5:.5, w=band*(inner?.86:1);
      oval(radius,z);
      ctx.lineWidth=w*1.12; ctx.strokeStyle='#2c161531'; ctx.stroke();
      ctx.lineWidth=w*.94; ctx.strokeStyle='#412735'; ctx.stroke();
      for(let i=0;i<count;i++){
        const a=theta(i), b=theta(i+1);
        const p=point(a,radius,z), q=point(b,radius,z);
        const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
        ctx.save();
        ctx.translate(...p); ctx.rotate(Math.atan2(dy,dx));
        ctx.drawImage(silk[mode][color(i,back,inner)],-.8,-w/2,len+1.6,w*(.99+.045*hash(i+133)));
        if(len>4) {
          const at=len*(.55+.25*hash(i+29));
          if(i%3===1 || act===0)
            ctx.drawImage(silk[mode][color(i+1,back,inner)],at,-w/2,len-at+.7,w);
          line([0,-w*.46],[1,w*.43],.8,'#1b071579');
          line([1,-w*.46],[2,w*.43],.8,'#fffdc957');
        }
        ctx.restore();
      }
    }

    // 每道折口分别画背光面、折谷及两根亮纸棱。
    function face() {
      ctx.save();
      oval(r,.5); ctx.fillStyle=paper(232-shade); ctx.fill();
      for(let i=0;i<count;i++){
        const a=theta(i),b=theta(i+1);
        const l=cos(a+angle+1.15+px*.64);
        const light=246+10*l-shade-13*hash(i+376);
        const A=point(a,inside,.5), B=point(a,r,.5);
        const C=point(b,r,.5), D=point(b,inside,.5);
        const gap=.115+.24*hash(i+27)+.09*l;
        quad(A,B,C,D,paper(light));
        quad(A,B,mix(B,C,gap+.2),mix(A,D,.24),paper(light-24));
        quad(A,B,mix(B,C,gap),mix(A,D,.1),paper(light-52-49*hash(i+5)));
        quad(A,B,mix(B,C,gap*.45),mix(A,D,.025),paper(light-94-75*hash(i+28)));
        line(mix(A,D,.18),mix(B,C,gap+.06),1.4,'#fffcf2ec');
        line(D,C,1.65,'#fffdf5');
        line(mix(A,D,.73),mix(B,C,.78),.8,'#ffffff99');
      }
      ctx.restore();
    }

    function stitch(i,inner,back,p,q,s,t) {
      const a=theta(i);
      const col=palettes[mode][color(i,back,inner)];
      const wave=sin(a*(12+py*6)+phase*6);
      const length=(act===0?.18:act===1?.31:.395)*(.94+.13*wave+.33*(hash(i+seed)-.5));
      const tip=mix(mix(p,s,length),mix(q,t,length),act===2?1.27:.85);
      const size=(act===0?2.8:act===1?3.9:7.1)*(1+.16*py);
      function strand(from,to,w) {
        line(from,to,w*1.27,'#32102168');
        line(from,to,w,col);

        line([from[0],from[1]+w*.27],[to[0],to[1]+w*.27],w*.23,'#26091856');
        line([from[0],from[1]-w*.17],[to[0],to[1]-w*.17],w*.25,'#fff5d67c');
        if(act===2) {
          ctx.save();
          ctx.translate(...from);
          ctx.rotate(Math.atan2(to[1]-from[1],to[0]-from[0]));
          ctx.drawImage(twist,0,-w/2,Math.hypot(to[0]-from[0],to[1]-from[1]),w);
          ctx.restore();
        }
      }
      strand(p,tip,size);
      if(act || wave+py>.75) strand(tip,q,size*.74);
      if(py>.05 && hash(i)<py*.8) strand(mix(p,q,.3),mix(p,tip,.76),size*.54);
    }
    function wall(inner) {
      const radius=inner?inside:r;
      for(let i=0;i<count;i++){
        const a=theta(i), b=theta(i+1), mid=(a+b)*.5;
        if(inner ? cos(mid)<0 : cos(mid)>0)continue;
        const A=point(a,radius,-.5),B=point(a,radius,.5);
        const C=point(b,radius,.5),D=point(b,radius,-.5);
        const incidence=cos(mid+angle+1.9+px*.85)*(inner?-1:1);
        const lit=189+incidence*39+20*hash(i+seed)-shade-(inner?15:0);
        const f=.12+hash(i+17)*.125;
        quad(A,B,C,D,paper(lit-22));
        quad(A,B,mix(B,C,f),mix(A,D,f),paper(lit-73));
        quad(mix(A,D,f),mix(B,C,f),mix(B,C,.52),mix(A,D,.52),paper(lit+4));
        quad(mix(A,D,.52),mix(B,C,.52),C,D,paper(lit+32));
        line(mix(A,D,.72),mix(B,C,.72),act===2?4:2,paper(lit+45));
        line(D,C,1.25,'#fffdf1bc');
      }
      ctx.lineCap='round';
      for(let i=0;i<count;i++){
        const a=theta(i), b=theta(i+1);
        if(inner ? cos(a)<.02 : cos(a)>-.02)continue;
        const A=point(a,radius,-.5),B=point(a,radius,.5);
        const C=point(b,radius,.5),D=point(b,radius,-.5);
        stitch(i,inner,false,B,C,A,D);
        stitch(i,inner,true,D,A,C,B);
      }
      ctx.lineCap='butt';
    }

    // 从正面轮廓扣掉内孔，保留孔后的台面与环壁。
    const rim=new Path2D();
    rim.rect(-r-d-band,-r-band,2*(r+d+band),2*(r+band));
    rim.ellipse(d/2,0,tilt*inside,inside,0,0,tau);
    ctx.save();
    oval(inside,.5); ctx.clip();
    if(act!==2) cord(inside,true,true);
    wall(true);
    shadow(-d*.5,0,inside*tilt*1.55,inside*1.5,0,'#21110749');
    ctx.restore();

    ctx.save();
    ctx.clip(rim,'evenodd');
    ctx.fillStyle=paper(163-shade);
    ctx.fillRect(-d/2,-r,d,2*r);
    oval(r,-.5);ctx.fill();
    cord(r,true,false);
    wall(false);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-d/2,0,tilt*r,r,0,PI/2,PI*1.5);
    ctx.ellipse(d/2,0,tilt*r,r,0,-PI/2,PI/2);
    ctx.clip();
    const rimLight=ctx.createLinearGradient(0,-r,0,r);
    rimLight.addColorStop(0,'#2c1b2580');
    rimLight.addColorStop(.27,'#2c1b2500');
    rimLight.addColorStop(.65,'#2c1b2500');
    rimLight.addColorStop(1,'#2c1b256a');
    ctx.fillStyle=rimLight;
    ctx.fillRect(-r-d,-r,2*r+2*d,r*2);
    ctx.restore();
    face();
    ctx.restore();
    if(act!==2) cord(inside,false,true);
    cord(r,false,false);
    ctx.restore();
  }

  function stage(act,t) {
    const u=t-2, turn=.23*u+px*.2;
    const bg=mode===2 ? ['#242329','#454044'] : mode===1 ? ['#083e96','#2879c3'] :
      act===0 ? ['#e6a009','#ffce28'] : ['#d5dbe1','#fff'];
    const g=ctx.createLinearGradient(-width/2,-height/2,width/2,height/2);
    g.addColorStop(0,bg[0]); g.addColorStop(.7,bg[1]); g.addColorStop(1,bg[0]);
    ctx.fillStyle=g; ctx.fillRect(-width/2,-height/2,width,height);
    if(act===0){
      const tilt=.798+.076*sin(u*1.1)+px*.084, angle=.225+.06*sin(u*.88)+px*.07;
      const r=450+11*cos(u),depth=395, d=depth*sqrt(1-tilt**2);
      const floorY=417, contact=floorY-d*sin(angle)/2;
      shadow(-64+px*111,contact-24,700,160,angle*.4,'#69320080');
      shadow(0,contact,368,42,angle,'#321505bc');
      shadow(0,contact,217,15,angle,'#210f02ec');
      ring({x:0,y:contact-r*sqrt(1-(1-tilt**2)*sin(angle)**2)-10,r,hole:.485,
        tilt,angle,depth,count:176,phase:turn,band:26,seed:11,act});
      ctx.save();
      ctx.translate(0,contact);
      ctx.transform(1,2*Math.tan(angle)*.89,0,-.78,0,0);
      ctx.beginPath();
      ctx.moveTo(-width,-height); ctx.lineTo(width,-height);
      ctx.lineTo(width,width*Math.tan(angle)); ctx.lineTo(-width,-width*Math.tan(angle));ctx.clip();
      ctx.globalAlpha=.17;
      ctx.drawImage(canvas,-width/2,-height/2-contact,width,height);
      ctx.globalAlpha=1;
      const fade=ctx.createLinearGradient(0,-66,0,-622);
      fade.addColorStop(0,bg[1]+'00');
      fade.addColorStop(1,bg[1]);
      ctx.fillStyle=fade;
      ctx.fillRect(-width,-height*1.5,width*2,height*1.5);
      ctx.restore();
    } else if(act===1){
      shadow(-67,172,887,769,.26,'#29253065');
      shadow(53,166,746,568,.26,'#26181551');
      ring({x:65+u*40,y:120,r:694,hole:.45,tilt:.76+.055*sin(u)+px*.04,
        angle:-1.31+.07*u+px*.1,depth:265,count:246,phase:turn*.8,band:27,seed:8,act,shade:12});
      const x=-62+sin(turn*2)*86,y=-124+cos(u)*36;
      shadow(x-18,y+71,672,534,-.3,'#23120d35');
      ctx.save();
      const tilt=.734+.064*cos(u)+px*.056, angle=-1.87+.13*u+px*.16;
      const rear=-251*sqrt(1-tilt*tilt)/2;
      ctx.translate(x+rear*cos(angle)-10,y+rear*sin(angle)+23);
      ctx.rotate(angle+PI/2);
      const ao=ctx.createRadialGradient(0,0,0,0,0,550);
      ao.addColorStop(0,'#20171900');ao.addColorStop(.73,'#20171933');
      ao.addColorStop(.935,'#201719c7');ao.addColorStop(1,'#20171900');
      ctx.scale(1,tilt);ctx.fillStyle=ao;ctx.fillRect(-550,-550,1100,1100);
      ctx.restore();
      ring({x,y,r:510,hole:.456,tilt,angle,depth:251,count:198,phase:-turn,band:25,seed:2,act});
    } else {
      const arches=[
        {x:127+55*sin(u),r:675,hole:.56,tilt:.053+.012*sin(u)+px*.018,
          angle:-1.255+.053*u,depth:565,count:182,phase:turn*.63,band:39,seed:6,act,shade:18},
        {x:221-40*u,r:626,hole:.57,tilt:.024+.006*cos(u)+px*.008,
          angle:-2.07-.055*u+px*.08,depth:401,count:162,phase:-turn*.71,band:38,seed:11,act}
      ];
      shadow(0,475,842,142,0,'#23140f7d');
      for(const arch of arches){
        const {angle,tilt,r,depth,band}=arch;
        const dx=cos(angle),dy=sin(angle), rear=-depth*sqrt(1-tilt*tilt)/2;
        const extent=sqrt(dx*dx+dy*dy*tilt*tilt);
        const foot=arch.x+rear*dx+r*dx*dy*(tilt*tilt-1)/extent;
        arch.y=466-rear*dy-r*extent-band/2;
        shadow(foot,465,327,56,0,'#271a1496');
        shadow(foot,464,141,15,0,'#1d0e16e0');
      }
      ring(arches[0]);
      shadow(34,59,736,302,arches[1].angle+PI/2,'#2e121994');
      ring(arches[1]);
    }
  }

  function render(t) {
    const act=floor(t/4)%3, local=t%4;
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    stage(act,local);
    if(local>3.46){
      const f=(local-3.46)/.54, w=width+.36*height;
      const x=(f*f*(3-2*f)-.5)*w;
      ctx.save();ctx.beginPath();
      ctx.moveTo(-w,-height);ctx.lineTo(x+height*.36,-height);
      ctx.lineTo(x-height*.36,height);ctx.lineTo(-w,height);ctx.clip();
      stage((act+1)%3,local-4);
      ctx.restore();
    }
    ctx.resetTransform();
    ctx.fillStyle=grain;ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  function frame(now) {
    if(width && canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      render(max(0,now-start)/1000);
    }
    requestAnimationFrame(frame);
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0) { width=0;return; }
    const ratio=min(devicePixelRatio||1,2,2160/max(w,h));
    const cw=Math.round(w*ratio), ch=Math.round(h*ratio);
    if(cw<=0||ch<=0||width && canvas.width===cw && canvas.height===ch) return;
    canvas.width=cw;canvas.height=ch;
    scale=min(cw/1080,ch/1320);
    width=cw/scale;height=ch/scale;
    if(!grain)texture();
    if(start===undefined)start=performance.now();
    render(still??(performance.now()-start)/1000);
    if(still===null&&!started){started=true;requestAnimationFrame(frame);}
  }
  window.addEventListener('resize',resize);
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);observer.observe(document.documentElement);
  }
  if(still===null){
    canvas.addEventListener('pointermove',e=>{
      if(!width)return;
      px=e.clientX/canvas.clientWidth*2-1;
      py=1-e.clientY/canvas.clientHeight*2;
    });
    const cycle=()=>{mode=(mode+1)%3};
    canvas.addEventListener('click',cycle);
    window.addEventListener('keydown',e=>{
      if(e.code==='Space'&&!e.repeat){e.preventDefault();cycle();}
    });
  }
  resize();
})();
