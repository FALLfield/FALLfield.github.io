(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const screen = canvas.getContext('2d', {alpha: false});
  const seek = parseFloat(new URLSearchParams(location.search).get('t'));
  const still = Number.isFinite(seek) && seek >= 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paused = still || reduced;
  const {sin, cos, PI, floor, min, max, abs, sqrt} = Math;
  const tau = PI * 2;
  const clamp = a => min(1, max(0, a));
  const gray = z => typeof z === 'number' ? 'rgb(' + z + ',' + z + ',' + z + ')' : z;
  let pen;

  // Paths form the elevation map. Black is open air.
  function cut(path, z, width = 0) {
    const p = typeof path === 'string' ? new Path2D(path) : path;
    if (width) {
      pen.strokeStyle = gray(z);
      pen.lineWidth = width;
      pen.stroke(p);
    } else {
      pen.fillStyle = gray(z);
      pen.fill(p);
    }
  }
  function oval(x, y, a, b, z, line = 0) {
    const p = new Path2D();
    p.ellipse(x, y, a, b, 0, 0, tau);
    cut(p, z, line);
  }
  function relief(x, y, X, Y, levels) {
    const g = pen.createLinearGradient(x, y, X, Y);
    levels.forEach((z, i) => g.addColorStop(i / (levels.length - 1), gray(z)));
    return g;
  }
  function at(x, y, angle, s, draw) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.scale(s, s);
    draw();
    pen.restore();
  }
  function mirror(draw) {
    draw();
    pen.save();
    pen.scale(-1, 1);
    draw();
    pen.restore();
  }
  function polar(n, r, draw) {
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      at(r * sin(a), -r * cos(a), a, 1, () => draw(i));
    }
  }

  // A sweep of a round gouge, deepest where the blade enters the wood.
  function flute(x, y, a, w, l, top, bottom) {
    at(x, y, a, 1, () => {
      pen.scale(w, l);
      const g = relief(-1, 0, 1, 0, [top, bottom + 13, bottom, bottom + 13, top]);
      cut('M-1 0 Q0 -.38 1 0 Q.94 .72 0 1 Q-.83 .67 -1 0', g);
    });
  }

  function compass(x, y, scale, dyed) {
    at(x, y, 0, scale, () => {
      oval(0, 0, 147, 147, 183);
      oval(0, 0, 143, 143, dyed ? 50 : 104, 2.5);
      oval(0, 0, 131, 131, 205, 16);
      polar(100, 0, i => flute(0, -137, .26, 3.75, 12 + i%3, 207, dyed ? 52 : 129));
      oval(0, 0, 120, 120, 91);
      oval(0, 0, 116, 116, 185);
      oval(0, 0, 111, 111, dyed ? 49 : 79);
      // The short points run underneath the eight split facets.
      polar(8, 0, () => {
        at(0, 0, PI/8, 1, () => {
          cut('M0 -99 L19 -37 L0 -16 L-19 -37Z', 163);
          cut('M0 -99 L0 -22 L-19 -37Z', relief(0,-99,0,-31,[180,223]));
          flute(0,-58, PI, 3, 31, 166, dyed ? 36 : 109);
          oval(0,-105,2,2,219);
        });
      });
      polar(8, 0, i => {
        const tip = i%2 ? -93 : -116;
        cut('M0 '+tip+' L24 -30 L0 -13 L-24 -30Z', relief(0,tip,0,-21,[186,138]));
        cut('M0 '+tip+' L0 -13 L-24 -30Z', relief(0,tip,0,-21,[185,243]));
        cut('M0 '+(tip+15)+' L12 -39 L0 -27Z', dyed ? 42 : 182);
      });
      oval(0,0,32,32,211);
      oval(0,0,27,27,dyed ? 60 : 122);
      oval(0,0,23,23,203);
      polar(16,0,() => flute(0,-21,0,3.8,12,203,139));
      oval(0,0,9,9,240);
    });
  }

  function frond(x,y,a,s,dyed) {
    at(x,y,a,s,() => {
      // Local stem grows upward. Leaf tips hook back into the scroll.
      cut('M-4 0 Q-6 -63 0 -114 Q4 -63 4 0Z', 193);
      mirror(() => {
        for (let i=0; i<4; i++) {
          const y = -10-22*i;
          at(0, y, -.12*i, 1-i*.12, () => {
            const leaf='M0 0 C5 -31 29 -12 51 -48 C48 -12 34 -7 19 -8 Q7 -8 0 0';
            if (dyed) cut(leaf,65,3.4);
            cut(leaf,
              relief(18,-25,32,-4,dyed?[115,230,149,76]:[209,183,154,210]));
            cut('M6 -8 C16 -24 29 -12 42 -32 C34 -11 20 -13 6 -8',
              dyed ? relief(13,-10,42,-29,[97,67,48,38]) : 133);
          });
        }
      });
      cut('M-2 -94 C-23 -116 -8 -128 7 -148 C3 -126 22 -117 -2 -94',195);
      flute(-2,-103,PI+.14,5,31,195,dyed?38:114);
    });
  }

  function coil(x,y,a,s,dyed) {
    at(x,y,a,s,() => {
      const scroll = 'M-87 78 C-35 61 45 90 66 11 C83 -53 11 -93 -39 -55 C-82 -22 -59 41 -10 37 C31 33 40 -8 13 -22 C-4 -31 -24 -20 -20 -4 C-14 -19 3 -13 1 -1 C-2 15 -36 8 -30 -16 C-23 -48 25 -44 38 -16 C61 34 2 55 -36 55 Q-65 55 -87 78Z';
      if(dyed) {
        cut(scroll,66,5);
        cut(scroll,95,2.5);
      }
      cut(scroll,relief(-44,-52,47,44,dyed?[133,224,198,141]:[173,207,186,172]));
      cut('M-34 -44 C19 -89 105 -6 30 47 C95 -2 20 -73 -34 -44Z',dyed?47:135);
      pen.save();
      pen.clip(new Path2D(scroll));
      for (let i=0; i<14; i++) {
        const angle = .11 + i*.168;
        flute(-50*cos(angle), -51*sin(angle)-7, angle-PI/2+.22,3.46,11+i*.17,196,dyed?72:131);
      }
      if (dyed) {
        const channel='M-85 71 C-46 41 33 95 56 1 C67 -40 13 -73 -21 -46';
        for (const [width, z] of [[12,85],[8,63],[5,112],[2,37]]) cut(channel,z,width);
      }
      pen.restore();
      oval(-10,-7,9,9,213);
      cut('M-65 61 Q-96 28 -65 -12 Q-68 12 -53 24 Q-35 37 -28 50 Q-49 43 -57 32 Q-52 48 -65 61',198);
      flute(-62,42,PI-.21,4,24,198,dyed?57:128);
    });
  }

  function mould(y, w, h, bow, levels) {
    const path = new Path2D();
    path.moveTo(-w,y);
    path.quadraticCurveTo(0,y+bow*2,w,y);
    path.lineTo(w,y+h);
    path.quadraticCurveTo(0,y+h+bow*2,-w,y+h);
    path.closePath();
    cut(path, relief(0,y+bow*.7,0,y+h+bow*.7,levels));
  }

  function vessel() {
    // Separate back plane for the pierced handles.
    mirror(() => {
      const ear = 'M61 136 C89 141 105 110 136 110 C205 110 206 207 155 280 L129 255 C188 164 156 122 118 151 Q85 180 64 177Z';
      cut(ear,relief(104,0,194,0,[97,134,168,100]));
      cut('M76 156 C140 104 206 128 147 256',74,3);
      oval(136,132,16,16,172);
      oval(136,132,11,11,107);
      oval(136,132,7,7,198);
    });
    const body = new Path2D('M-75 76 L75 76 Q62 179 110 205 C193 266 247 318 251 466 L252 521 Q219 720 90 859 L94 911 L-94 911 L-90 859 Q-219 720 -252 521 L-251 466 C-247 318 -193 266 -110 205 Q-62 179 -75 76Z');
    pen.save();
    pen.clip(body);
    cut(body,89);
    cut(body,170,41);
    cut(body,118,32);
    cut(body,206,27);
    cut(body,172,17);
    mirror(() => {
      cut('M0 235 C129 247 188 310 205 407 C224 515 166 638 90 685 Q7 732 0 829 Q-9 723 78 671 C165 611 204 510 191 408 Q174 279 0 235',180);
      coil(89,323,.62,1.04,false);
      oval(158,355,6,6,204);
      oval(171,373,3,3,204);
      at(184,508,.1,1,()=>frond(0,65,0,1.05,false));
      coil(80,677,2.95,.99,false);
      frond(157,676,.49,.53,false);
      cut('M10 835 C33 750 112 739 131 707 Q120 757 82 768 Q60 776 47 802 Q76 780 96 780 Q86 805 48 813 Q25 821 10 835',190);
      flute(62,776,.82,4,43,190,102);
      for (const [x,y,r] of [[24,256,9],[57,260,5],[160,396,9],[206,565,6],[157,604,5],[30,737,6],[32,295,4],[105,586,7]]) {
        oval(x,y,r,r,204);
      }
    });
    frond(0,249,0,1.00,false);
    frond(0,354,0,.69,false);
    at(0,705,PI,.96,()=>frond(0,56,0,.79,false));
    compass(0,493,1,false);
    pen.restore();
    mould(56,87,28,4,[148,212,228,191,104]);
    oval(0,56,87,9,198);
    oval(0,56,72,5.6,44);
    mould(86,77,9,4,[212,201,116]);
    mould(858,95,10,4,[127,211,173]);
    mould(868,99,34,4,[193,168,144,159,212]);
    for(let i=-6;i<=6;i++) {
      const x=i*14.4;
      const y=880+3*(1-x*x/10000);
      cut('M'+(x-7.2)+' '+y+' l7.2 9 7.2 -9',103,3.5);
      cut('M'+(x-7.2)+' '+(y-4)+' l7.2 9 7.2 -9',208,2.7);
    }
    mould(901,108,8,4,[151,217,126]);
    mould(909,117,26,4,[190,218,172,87]);
  }

  function cabinet() {
    const panel = new Path2D('M-218 42 L218 42 L203 120 Q259 138 259 210 C259 445 199 567 222 811 L-222 811 C-199 567 -259 445 -259 210 Q-259 138 -203 120Z');
    pen.save();
    pen.clip(panel);
    cut(panel,160);
    cut(panel,129,12);
    // A shallow cross-cut reveals only the first veneer. The deep wells
    // pass through the indigo, oxide and charcoal laminations.
    mirror(() => {
      cut('M-7 791 C4 636 211 619 198 480 C190 365 111 354 117 237 Q128 138 237 165 C145 159 146 219 149 260 C154 341 230 403 221 504 C207 663 37 652 21 796Z',203);
      const vein='M7 793 C19 635 216 648 209 490 Q205 416 165 348 C96 240 127 166 173 165';
      for(const [w,z] of [[15,109],[12,82],[8,63],[5,47],[2,31]]) cut(vein,z,w);
      cut('M7 793 C19 635 216 648 209 490 Q205 416 165 348 Q226 431 216 509 C203 650 25 653 14 793',64);
      cut('M0 636 C-3 556 148 532 158 465 C195 534 32 565 0 636',193);
      cut('M8 611 C50 545 157 540 158 465 Q171 531 87 561Z',relief(0,465,0,610,[102,40,91]));
      coil(168,231,.35,1.17,true);
      frond(191,382,.46,.70,true);
      frond(48,318,.10,1.07,true);
      frond(154,494,.012,.73,true);
      frond(87,655,1.08,.94,true);
      coil(123,719,3.7,.97,true);
      frond(21,778,.31,.66,true);
      for (const [x,y,r] of [[111,524,7],[88,558,4],[111,320,9],[121,347,4],[53,596,6],[171,526,4],[205,654,6]]) {
        oval(x,y,r+2,r+2,201);
        oval(x,y,r,r,53);
      }
      for(let i=0;i<3;i++) {
        const x = 34+68*i;
        cut('M'+(x-34)+' 120 q34 -104 68 0',45,10);
        cut('M'+(x-34)+' 120 q34 -104 68 0',201,3);
        frond(x,120,0,.37,true);
      }
    });
    compass(0,425,.84,true);
    compass(0,176,.31,true);
    compass(0,638,.27,true);
    pen.restore();
    const lip = [156,228,188,74,188,217,114];
    mould(39,229,22,3,lip);
    mould(116,211,11,2,[213,77,176]);
    mould(789,228,24,5,lip);
    mould(812,237,14,5,[185,214,141]);
    const feet = new Path2D('M-232 825 H232 V938 H-232Z');
    pen.save();
    pen.clip(feet);
    cut(feet,163);
    for(let i=-2;i<=2;i++) {
      const x=i*108;
      if(i<2) {
        const arch = 'M'+(x+12)+' 945 V914 a42 49 0 0 1 84 0 V945Z';
        cut(arch,118,11);
        cut(arch,208,6);
        cut(arch,0);
      }
      cut('M'+x+' 839 l9 15 -9 16 -9 -16Z',61);
    }
    pen.restore();
    for(let i=-2;i<=2;i++) at(i*108,0,0,1,()=>mould(928,abs(i)===2 ? 20 : 16,12,0,lip));
  }

  // Continuous fields for growth rings, short open pores and rift-sawn fibres.
  function hash(x,y) {
    let n = Math.imul(735521,x) ^ Math.imul(2324971,y);
    n = Math.imul(n ^ (n >>> 13), 1597334677);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x,y) {
    const u = floor(x), v = floor(y);
    x -= u; y -= v;
    x *= x*(3-2*x); y *= y*(3-2*y);
    return ((1-x)*hash(u,v) + x*hash(u+1,v))*(1-y)
          + ((1-x)*hash(u,v+1) + x*hash(u+1,v+1))*y - .5;
  }

  // Bake the stationary parts of the material once per lens and size.
  function* bake(scene) {
    const macro = scene===1, dyed = scene===2;
    const w = macro ? Math.ceil(W*1.12) : Math.ceil(532*unit);
    const h = macro ? Math.ceil(H*1.12) : Math.ceil(954*unit);
    const scale = macro ? max(w/190,h/330) : unit;
    const surface = document.createElement('canvas');
    surface.width=w; surface.height=h;
    pen=surface.getContext('2d',{willReadFrequently:true});
    pen.translate(w/2, macro ? h/2 : 0);
    pen.scale(scale,scale);
    if(macro) {
      pen.rotate(-.109);
      pen.translate(-121,-478);
    }
    if(dyed) cabinet();
    else vessel();
    yield;
    const ctx=surface.getContext('2d');
    const mask = ctx.getImageData(0,0,w,h).data;
    const pixels = ctx.createImageData(w,h);
    const size = w*h;
    const depth = new Float32Array(size);
    const slopeX = new Float32Array(size), slopeY = new Float32Array(size);
    const material = new Float32Array(size);
    const layer = new Uint8Array(size);
    const step = scale * (macro ? .023 : dyed ? .042 : .032);
    const rows = max(1,floor(16000/w));
    for (let j=0, k=0; j<h; j++) {
      if(j%rows===0) yield;
      const v = (j-(macro?h/2:0))/scale;
      const face = dyed && v>129 && v<789;
      // Map all 29 staves across the exact silhouette of this section.
      let rim = 0;
      if (face) while(rim<w/2 && !mask[4*(j*w+rim)]) rim++;
      const radius = (w/2-rim)/scale;
      for (let i=0; i<w; i++,k++) {
        const u = (i-w/2)/scale;
        const x = macro ? 121+.994*u-.109*v : u;
        const y = macro ? 478+.109*u+.994*v : v;
        const bx = face ? x/radius : 0;
        const plank = (bx+.17*bx*(bx*bx-1)+1)*14.5;
        const index = floor(plank);
        const jitter = macro ? noise(x*4,y*1.7)*1.9+noise(x,y*.45) : 0;
        const m = 4*(j*w+min(w-1,max(0,Math.round(i+jitter*.6))));
        let z = mask[m];
        if(!z) continue;
        const tint = hash(index,92);
        const woodX = face ? x+index*63 : x;
        const ray = woodX + 16*noise(woodX*.013,y*.004)+4*noise(woodX*.045,y*.009)
          +.45*noise(woodX*.15,y*.033)+.09*noise(woodX,y*.2);
        const growth = ray*.082+.37*noise(ray*.06,y*.0015);
        const ring = growth-floor(growth);
        const grain = noise(ray*2.6,y*.076);
        const fibre = noise(ray*6.6,y*.39);
        const fleck = hash(i,j)-.5;
        const pore = max(0,noise(ray*3.9,y*.23)-.18);
        const band = max(0,1-abs(ring-.18)*6);
        let tone = 1 + .074*noise(ray*.23,y*.012) + .077*grain + .067*fibre + .041*fleck
          - .13*band*band - pore*(.26+band) + .042*sin(growth*tau);
        if(macro) {
          tone+=.185*noise(ray*5,y*.125)+.085*noise(ray*11,y*.54);
          tone-=.43*max(0,noise(ray*7,y*.34)-.18);
        }
        if(face) {
          tone += (tint-.5)*.14;
          const seam = abs(plank-Math.round(plank))*radius/14.5;
          if (seam < .65) {
            tone *= .43+.57*seam/.65;
            z -= 22*(1-seam/.65);
          }
        }
        if (!dyed && z===89) {
          // Slightly out-of-register stippling follows the carver's hand.
          const X = (x+.14*y+noise(x*.08,y*.08)*1.8)/2.4;
          const Y = (y-.25*x+noise(x*.09,y*.08)*1.5)/3;
          const dx = (X-floor(X)-.5)*3.72;
          const dy = (Y-floor(Y)-.5)*3.5;
          const d = max(0,1-dx*dx-dy*dy);
          z -= d*(11+hash(floor(X),floor(Y))*30);
          tone -= d*.15;
        }
        if (dyed && z<122 && y>63 && y<788) {
          const cutDepth = (122-z+noise(x*.09,y*.03)*13)/7;
          layer[k] = [0,2,0,3,0,1,1,0,2,2,0,1,3,3,3][min(14,floor(max(0,cutDepth)))];
        }
        if (!dyed && z<107) tone *= .86 + z*.0006;
        if (dyed && z<151) tone *= .92;
        const alpha = mask[m+3];
        pixels.data[k*4+3] = alpha;
        material[k] = tone;
        depth[k] = (z+grain*2+fibre*2+fleck*1.4-pore*14)*step;
      }
    }
    // Roll the solid edges into the side planes. The distance field also
    // rounds over the handles, the arch soffits and the lip of the mouth.
    yield;
    const edge = new Float32Array(size);
    for(let k=w+1;k<size-w-1;k++) {
      if(depth[k]) edge[k]=min(edge[k-1]+1,edge[k-w]+1,edge[k-w-1]+1.414,edge[k-w+1]+1.414);
    }
    yield;
    for(let k=size-w-2;k>w;k--) {
      if(!depth[k]) continue;
      edge[k]=min(edge[k],edge[k+1]+1,edge[k+w]+1,edge[k+w+1]+1.414,edge[k+w-1]+1.414);
      if(!macro) depth[k]+=scale*9*(1-max(0,1-edge[k]/(scale*13))**2);
    }
    // A narrow bevel catches the key light at every cut.
    yield;
    const bev = max(1,Math.round(scale*.46));
    const smooth = new Float32Array(size);
    for(let k=w*bev;k<size-w*bev;k++) {
      if(depth[k]) smooth[k] = depth[k]*.52 +
        (depth[k-bev]+depth[k+bev]+depth[k-w*bev]+depth[k+w*bev])*.12;
    }
    depth.set(smooth);
    yield;
    for(let k=w+1;k<size-w-1;k++) {
      const z = depth[k];
      if(!z) continue;
      const l = depth[k-1], r = depth[k+1], t = depth[k-w], b = depth[k+w];
      slopeX[k]=(l-r)*.52;
      slopeY[k]=(t-b)*.52;
      const rad = max(2,Math.round(scale*2));
      const cavity = (depth[k-rad]+depth[k+rad]+(depth[k-rad*w]||0)+(depth[k+rad*w]||0)-4*z)/scale;
      material[k]*=1-.26*clamp(cavity*.12);
    }
    return {w,h,scale,surface,ctx,pixels,depth,slopeX,slopeY,material,layer,shadow:edge};
  }
  function illuminate(model, scene, lx, ly, pulse, sweep) {
    const {w,h,scale,pixels,depth,slopeX,slopeY,material,layer} = model;
    const macro = scene===1;
    const data = pixels.data;
    const fall = (macro ? .33 : .51)*(1-.4*pulse);
    // Propagate the horizon from the light-facing borders. Interpolating
    // the upstream heights keeps a moving shadow connected at oblique angles.
    const {shadow} = model;
    const sx = lx>0 ? 1 : -1, sy = ly>0 ? w : -w;
    const major=max(abs(lx),abs(ly));
    const offset=abs(lx)>abs(ly) ? sx : sy;
    const slope=min(abs(lx),abs(ly))/major;
    const loss=fall/major;
    const strength=1+.5*pulse;
    for(let j=0; j<h; j++) {
      const y = ly>0 ? h-j-1 : j;
      let k = y*w + (lx>0 ? w-1 : 0);
      shadow[k]=depth[k];
      if (!j) {
        for(let i=1; i<w; i++) { k-=sx; shadow[k]=depth[k]; }
        continue;
      }
      for(let i=1; i<w; i++) {
        k-=sx;
        shadow[k]=max(depth[k],shadow[k+offset]*(1-slope)+shadow[k+sx+sy]*slope-loss);
      }
    }
    const warm = macro ? .965 : 1;
    for (let j=0; j<h; j++) {
      let first = j*w, last = first+w-1;
      while(first<=last && !depth[first]) first++;
      while(last>first && !depth[last]) last--;
      const mid = (first+last)/2;
      const half = (last-first)/2+1;
      for(let k=first;k<=last;k++) {
        const z = depth[k];
        if(!z) continue;
        const u = (k-mid)/half;
        const v = j/h;
        const angle = macro ? u*.46 : u*(scene===2 ? .76 : .56);
        const nx = slopeX[k]*strength+angle*(1+1.14*u*u);
        const ny = slopeY[k]*strength+(v-.5)*.23;
        const lambert = (lx*nx+ly*ny+fall)/sqrt(1+nx*nx+ny*ny);
        const occluded = clamp((shadow[k]-z)/(.46*scale));
        const key = clamp(.33+lambert*.87);
        const bounce = .055*u*u*u*u*u*u;
        const diffuse = .35 + bounce + .74*(1-.76*occluded)*key;
        const blade = max(0,1-abs(u+.57*v-sweep)*4);
        const exposure = (macro ? .995-.113*u : .965) + .55*blade*blade + pulse*.08;
        const brightness = material[k]*exposure*diffuse*(1-.18*occluded);
        const offset = 4*k;
        const color = layer[k];
        if(color) {
          data[offset] = (color===1 ? 48 : color===2 ? 201 : 46)*brightness;
          data[offset+1] = (color===1 ? 85 : color===2 ? 83 : 35)*brightness;
          data[offset+2] = (color===1 ? 125 : color===2 ? 42 : 31)*brightness;
        } else {
          data[offset] = 247*brightness;
          data[offset+1] = 215*brightness*warm-14*(1-diffuse);
          data[offset+2] = 178*brightness*warm-24*(1-diffuse);
        }
      }
    }
    model.ctx.putImageData(pixels,0,0);
  }

  let W, H, unit, start, rafStarted=false, valid=false;
  let pointer=null, clicked=-5000;
  const models=[], jobs=[];
  // Build the next shot in slices on the same animation clock. A seek or
  // a resumed tab can jump to any shot and finish it synchronously.
  function prepare(scene, immediate) {
    if (!models[scene]) {
      const job = jobs[scene] ??= bake(scene);
      let result = job.next();
      while(immediate && !result.done) result=job.next();
      if(result.done) {
        models[scene]=result.value;
        jobs[scene]=null;
      }
    }
    return models[scene];
  }
  function studio(lx,ly,foot,dyed) {
    const horizon = foot-79*unit;
    const wall = screen.createLinearGradient(0,0,W*.45,H);
    wall.addColorStop(0,'#cbd1d6');
    wall.addColorStop(.62,'#e8e9e7');
    wall.addColorStop(1,'#d8d7d2');
    screen.fillStyle=wall;
    screen.fillRect(0,0,W,H);
    const table = screen.createLinearGradient(0,horizon,0,H);
    table.addColorStop(0,'#c8c7c3');
    table.addColorStop(.04,'#dad9d5');
    table.addColorStop(1,'#ededea');
    screen.fillStyle=table;
    screen.fillRect(0,horizon,W,H-horizon);
    screen.save();
    screen.translate(W/2,foot);
    screen.scale(unit,unit);
    const r = dyed ? 232 : 114;
    const cast = screen.createLinearGradient(0,0,-lx*560,ly*65);
    cast.addColorStop(0,'#45372778');
    cast.addColorStop(.54,'#57524933');
    cast.addColorStop(1,'#62584a00');
    screen.fillStyle=cast;
    screen.beginPath();
    screen.moveTo(-r,-1);
    screen.lineTo(-r-lx*420,ly*56-15);
    screen.lineTo(r-lx*560,ly*46-10);
    screen.lineTo(r,0);
    screen.fill();
    for (const [width,height,opacity] of [[1.5,25,.18],[1.18,8,.47],[1.02,3,.88]]) {
      screen.save();
      screen.scale(r*width,height);
      const g=screen.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(40,28,18,'+opacity+')');
      g.addColorStop(.67,'rgba(40,28,18,'+opacity*.7+')');
      g.addColorStop(1,'rgba(40,28,18,0)');
      screen.fillStyle=g;
      screen.fillRect(-1,-1,2,2);
      screen.restore();
    }
    screen.restore();
  }

  function draw(now) {
    const t = paused ? (still ? seek : 1.5)%12 : (max(0,now-start)*.001)%12;
    const scene = floor(t/4);
    const model=prepare(scene,true);
    if(!paused) prepare((scene+1)%3,false);
    const angle = 3.70+.46*sin((t-1.5)*tau/6);
    const lx = pointer ? pointer[0] : cos(angle);
    const ly = pointer ? pointer[1] : sin(angle);
    const progress=clamp((now-clicked)/960);
    const pulse=sin(progress*PI);
    illuminate(model,scene,lx,ly,pulse,-1.4+progress*3.4);
    if (scene===1) {
      screen.drawImage(model.surface,(W-model.w)/2+(6-t)*W*.024,(H-model.h)/2+(6-t)*H*.02);
    } else {
      const top=(H-980*unit)/2;
      const foot=top+unit*(scene===2 ? 940 : 939);
      studio(lx,ly,foot,scene===2);
      if(scene===0) {
        screen.save();
        screen.globalAlpha=.095;
        screen.translate(0,foot*2);
        screen.scale(1,-1);
        screen.drawImage(model.surface,(W-model.w)/2,top);
        screen.restore();
      }
      screen.drawImage(model.surface,(W-model.w)/2,top);
    }
  }
  function frame(now) {
    if (valid) draw(now);
    requestAnimationFrame(frame);
  }
  function resize() {
    const {width,height}=canvas.getBoundingClientRect();
    valid=[innerWidth,innerHeight,width,height].every(n=>Number.isFinite(n)&&n>0);
    if (!valid) return;
    const ratio=min(devicePixelRatio||1,2,sqrt((paused ? 2200000 : 900000)/(width*height)));
    const w=Math.round(width*ratio), h=Math.round(height*ratio);
    if(w<=0||h<=0) { valid=false; return; }
    if(w!==W||h!==H) {
      canvas.width=W=w;
      canvas.height=H=h;
      unit=min(W/562,H/1000);
      models.length=jobs.length=0;
      start ??= performance.now();
      draw(performance.now());
    }
    if(!paused&&!rafStarted) {
      rafStarted=true;
      requestAnimationFrame(frame);
    }
  }
  canvas.addEventListener('pointermove',event=>{
    if(!valid) return;
    const x=event.clientX/innerWidth-.5, y=event.clientY/innerHeight-.5;
    const r=Math.hypot(x,y);
    if(r>.025) pointer=[x/r,y/r];
    if(paused) draw(performance.now());
  });
  canvas.addEventListener('pointerleave',()=>{
    pointer=null;
    if(valid&&paused) draw(performance.now());
  });
  function flash() {
    if(!paused) clicked=performance.now();
  }
  canvas.addEventListener('click',flash);
  window.addEventListener('keydown',event=>{ if(event.code==='Space') flash(); });
  window.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') {
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(document.documentElement);
  }
  resize();
})();
