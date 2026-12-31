(() => {
'use strict';
const canvas = document.querySelector('canvas');
const output = canvas.getContext('2d', {alpha:false});
const W = 1080, H = 1920, tau = 2*Math.PI;
const query = parseFloat(new URLSearchParams(location.search).get('t'));
const still = Number.isFinite(query) && query >= 0 ? query :
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : null;
let c, seed, scene = -1, film, plate, light;
function random() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
function layer(w=W,h=H) {
  const el = document.createElement('canvas');
  el.width=w; el.height=h;
  return el.getContext('2d');
}
function stops(g,colors) {
  colors.split(' ').forEach((v,i,a)=>{
    const [col,at] = v.split(':');
    g.addColorStop(at===undefined ? i/(a.length-1) : +at, '#'+col);
  });
  return g;
}
const grad = (x,y,u,v,s)=>stops(c.createLinearGradient(x,y,u,v),s);
const hor = (x,u,s)=>grad(x,0,u,0,s);
const ver = (y,v,s)=>grad(0,y,0,v,s);
function box(x,y,w,h,col) { c.fillStyle=col; c.fillRect(x,y,w,h); }
function path(d,fill,line,width=1) {
  const p=typeof d==='string'?new Path2D(d):d;
  if(fill){ c.fillStyle=fill; c.fill(p); }
  if(line){ c.lineWidth=width; c.strokeStyle=line; c.stroke(p); }
  return p;
}
const stroke=(d,col,w)=>path(d,null,col,w);
function oval(x,y,a,b,col,line,w) {
  const p=new Path2D();
  p.ellipse(x,y,a,b,0,0,tau);
  return path(p,col,line,w);
}
function pool(x,y,a,b,s) {
  c.save(); c.translate(x,y); c.scale(a,b);
  box(-1,-1,2,2,stops(c.createRadialGradient(0,0,0,0,0,1),s));
  c.restore();
}
function mirror(draw) {
  for(const sign of [-1,1]){
    c.save(); c.translate(540,0); c.scale(sign,1); draw(sign); c.restore();
  }
}
const chrome='04070e 25384e cfe6fa ffffff 809ab2 1b293c 070c17 03040a 475869 c1d4e3 263242';
const rim='203244 bddffa ffffff 799fbe 223852 060914';
const fade='ffffff00 b9dafb ffffff b5d8f3 658cb500';

// Softbox seams converge slightly towards the ceiling.
function wall(dark,h) {
  box(0,0,W,h,dark?'#02030a':'#204364');
  pool(dark?400:540,h-310,dark?844:900,1410,dark?
    '44618b 223a5c 0d1c36 030917 02030a00':'ffffff f9ffff cde8f7 76a6c6 18345200');
  for(let x=-420;x<=420;x+=280){
    const d='M'+(540+x*.96)+' 0L'+(540+x)+' '+h;
    stroke(d,dark?'#03041170':'#10355969',2);
    c.save(); c.translate(2,0); stroke(d,'#bce4ff29',1.2); c.restore();
  }
  if(!dark){
    box(0,298,W,1.8,'#22456672'); box(0,300,W,1,'#ffffff71');
    pool(540,h-170,600,520,'ffffffd0 f6fcff00');
  }
  box(0,h-5,W,5,ver(h-5,h,'060f2399 0a152c'));
}
function brush(x,y,w,h,n) {
  for(let j=0;j<n;j++)
    box(x+w*random(),y+h*random(),random()*72,.2+random()*.8,
      random()<.55?'#d6f2ff13':'#00071d1e');
}
function front(){
  mirror(()=>{
    // Recess below the leading edge and the return vane behind it.
    path('M0 866 L266 775 432 590 374 883 226 1087 0 1182Z',
      grad(280,770,361,838,'8aafce 16263d 000105 0b141f 03040a'));
    path('M0 903 Q264 858 355 755 L306 946 0 1126Z','#000107');
    for(let i=0;i<15;i++){
      c.save(); c.translate(0,i*10);
      path('M117 915 Q249 873 335 799 L330 811 Q271 880 117 915',
        hor(118,335,'02040a 243245 080b11 4b7398 0a101c'));
      c.restore();
    }
    // Thin tip, deep folded wing root.
    path('M0 1008 L293 814 Q367 754 489 523 L452 817 417 913 176 1114 0 1197Z',
      grad(326,754,435,841,'040608 233953 070a10 010103 05070e 000104'));
    path('M108 994 L293 814 Q367 754 489 523 Q373 791 311 841Z',
      grad(356,755,383,773,'070b17 14273f 86aed6 293e5a 05070c'));
    path('M489 523 L452 817 417 913 376 932Z',
      grad(427,737,470,750,'010204 0f192c 202e45 010103 9cb6d0'));
    stroke('M452 817 L489 523 Q367 754 293 814 L108 994',ver(519,911,'ffffff e1fbff 7fadd0 0a111e'),3);
    path('M487 544 L447 815 417 894 440 804Z',ver(561,878,'e4f6ff 28364f 0b1422 030408'));
    path('M60 1055 L380 916 415 864 391 925 175 1117 0 1196Z',
      grad(242,981,281,1036,'101725 020308 010103 0b1321'));
    stroke('M63 1114 L364 935 419 855',hor(80,416,fade),1.6);
    path('M23 1101 L386 910 351 947 107 1128Z','#000104');
    for(let i=0;i<5;i++){
      const x=265+i*19;
      stroke('M'+x+' '+(982-i*10)+' l-18 24', '#384a60',2);
    }
    path('M0 849 Q105 837 204 887 L352 1013 95 1163 0 1204Z',
      grad(209,885,144,995,'cdeaff 324862 080d16 010205 030409'));
    path('M0 864 L197 894 349 1013 263 1052 65 1047Z', '#010205');
    for(let i=0;i<4;i++){
      c.save(); c.translate(-i*6,i*14);
      path('M112 900 Q177 874 217 917 L316 1001 210 928 Q181 906 112 915',
        hor(115,309,'040711 111b2a 6d8bab 22334b 070c1c 000103'));
      c.restore();
    }
    path('M0 738 L54 763 193 955 125 1099 0 1219Z',hor(0,173,'050609 010103 050a15 111b2c 010205'));
    path('M0 738 L54 763 193 955 173 947 37 782Z',grad(109,850,125,838,rim));
    path('M0 738 Q24 759 37 782 L106 980 0 1169Z',
      grad(25,836,99,811,'010207 080f1e 1e3249 7a9fc1 060a0e'));
    stroke('M0 751 L49 771 171 941',ver(748,944,'ffffff 9fbadc 030613'),1.4);
    stroke('M12 815 L68 976 24 1111',ver(815,1111,'060912 527193 010305'),1.5);
    for(let j=0;j<7;j++){
      c.save(); c.translate(83+j*5,1016+j*5); c.rotate(.54);
      box(0,-27,3,65-j*4,ver(-27,36,'000103 1e3045 04060c'));
      c.restore();
    }
    path('M0 774 L22 808 65 967 0 1155Z','#010206');
    path('M0 1219 L193 955 300 1002 98 1179Z',
      grad(205,972,230,1010,'0c1422 010102 000105 23364b 020307'));
    stroke('M0 1216 L189 962 291 1002',hor(0,292,fade),2.5);
    stroke('M17 1178 L158 986',ver(984,1182,'01030a bbe5ff 1e3148'),1.4);
    path('M0 1219 L99 1175 263 1044 205 1106 46 1218 0 1228Z','#000104');
    stroke('M0 1227 L46 1217 205 1105',hor(0,200,rim),2.6);
  });
}
function brightSet(){
  wall(false,1060);
  box(0,1060,W,860,ver(1060,1920,'719ac1 d4ecff 7aabcf 33597e 051023'));
  pool(537,1350,870,380,'f7ffff badff4 33629000');
  oval(540,1710,806,425,'#01030a');
  oval(540,1314,773,293,ver(1018,1607,chrome));
  oval(540,1301,773,287,hor(-88,1180,'040910 1a3857 87b4d7 d4f2ff e0f8ff 93bada 325881 040d1f'),'#e8faff',5);
  brush(0,1100,1080,399,5500);
  pool(540,1200,530,132,'000007 01030aeb 05192a96 0a193000');
  mirror(()=>{
    for(let i=0;i<3;i++) stroke('M0 '+(1587+i*35)+' Q304 '+(1588+i*35)+' 573 '+(1494+i*32),hor(0,560,'ffffff e7f7ff 243f5e 6a95b8 172644'),i?2.5:6);
    stroke('M0 1411 Q313 1411 576 1297',hor(0,580,fade),3);
    stroke('M0 1420 Q313 1420 576 1306',hor(0,580,'f5fdff00 5384ab 192e4b 02091c'),2);
  });
  const bg=c; c=layer(); front(); const obj=c.canvas; c=bg;
  c.save();
  c.clip(oval(540,1301,773,286));
  c.translate(0,1916); c.scale(1,-.56); c.globalAlpha=.75;
  c.drawImage(obj,0,610,W,670,0,610,W,670); c.restore();
  pool(540,1221,255,17,'000000 01071300');
  c.drawImage(obj,0,0);
}

function ring(x,y,r,s) {
  return oval(x,y,r,r,grad(x-r*.52,y-r,x+r*.52,y+r,s));
}
function bolt(x,y,r=13){
  ring(x,y,r+4,'020308 010203 5f7186');
  ring(x,y,r,chrome);
  ring(x,y,r*.86,'c5d5e7 49586c 0a1222 70899e');
  const p=new Path2D();
  for(let j=0;j<6;j++) p.lineTo(x+r*.51*Math.cos(j*tau/6),y+r*.51*Math.sin(j*tau/6));
  p.closePath(); path(p,'#000207','#152133',1);
}
function turbine(x,y) {
  c.save(); c.translate(x,y);
  for(const [r,s] of [[224,'0f1728 000106 283649'],[212,chrome],[204,'32475e 070d17 93aeca 151e29'],[185,chrome],[177,'000104 020307 465769'],[158,'141a26 020207']])
    ring(0,0,r,s);
  for(let i=0;i<36;i++){
    c.rotate(tau/36);
    if(i%3===0) bolt(0,-195,7);
    const a=Math.cos(i*tau/36-.9);
    path('M-18 -153 Q41 -107 49 -21 L18 12 Q21 -99 -18 -153',
      grad(-1,-100,44,-112,a>.3?'080e1a 263d59 819db8 e6f6ff 263348 010308':
        '02050a 0a1320 1e2a3b 5d7085 070b14 000104'));
    stroke('M-18 -153 Q41 -107 49 -21',ver(-141,-45,a>.3?'ffffff 9dc1dc 0d1928':'647f9f 111726 000203'),1.5);
  }
  ring(0,0,65,'040507 000104 95a6bb');
  ring(0,0,59,chrome);
  ring(0,0,49,'ffffff 73879a 25354a 0b0f1b');
  for(let i=22;i<49;i+=2) oval(0,0,i,i,null,'#03051050',.7);
  bolt(0,0,21);
  c.restore();
}
function pipe(d,w,warm=false){
  const p=new Path2D(d);
  stroke(p,'#000207ce',w+17);
  // Nest strokes tangent to the right edge. Their exposed left edges
  // trace the softbox reflection through each bend in the tube.
  const palette=warm?'100913 53312a d8976b ffeedd 7e5447 2b1820 0d0c16 2c1c21 b37854 ffe7ab 4c2822':
    '070a15 3c5169 9bb6ce ffffff d2dfef 70879e 233448 080c16 03040a 233345 c6dbef 182536';
  const strip=layer(96,1);
  strip.fillStyle=stops(strip.createLinearGradient(0,0,96,0),palette);
  strip.fillRect(0,0,96,1);
  const pixels=strip.getImageData(0,0,96,1).data;
  for(let i=0;i<96;i++){
    c.save(); c.translate(w*i/196,-w*i/960);
    const [r,g,b]=pixels.subarray(i*4,i*4+3);
    stroke(p,'rgb('+r+','+g+','+b+')',w*(1-i/96));
    c.restore();
  }
  stroke(p,ver(80,1630,'02050d18 050713bc 04091000 020309d8 02030b00 06081190 8fbcda10'),w);
}
function joint(x,y,r,warm=false){
  c.save(); c.translate(x,y); c.scale(r,1);
  box(-1,-31,2,62,hor(-1,1,warm?'23171b 976849 fff4de a47654 302028 100c13 c38059 39231f':chrome));
  for(let i of [-32,-26,22,28]){
    box(-1.04,i,2.08,4,hor(-1,1,chrome)); box(-1,i+4,2,2,'#030308');
  }
  c.restore();
}
function engine(){
  box(0,0,W,H,grad(0,280,1080,1200,'d9eeff 87a1b9 314362 15233a 080c15'));
  brush(0,0,W,H,24000);
  pool(575,1050,623,1430,'010205 010205 010203ee 02071400');
  mirror(()=>{
    path('M-1 -2 H302 L412 235 428 578 518 790 505 1112 421 1324 363 1746 242 1922 H-1Z',
      '#02040b',hor(255,518,chrome),13);
    path('M-1 0 H261 L370 270 V648 L281 1244 298 1637 198 1920 H-1Z','#070e1b');
    c.save();
    c.clip(new Path2D('M30 17 H263 L380 282 339 1502 99 1739Z'));
    for(let j=0;j<42;j++) for(let i=0;i<8;i++){
      const x=i*50+(j%2)*25, y=41*j;
      path('M'+x+' '+y+' l23 37 -23 39 -23 -39Z',grad(x-13,y+18,x+14,y+52,
        random()>.58?'040910 6c819b 263447 080e17 02040a':'020304 1c2e46 0c1726 030509'),'#000103',3);
    }
    c.restore();
    // Machined outer rails with recessed fasteners.
    path('M198 -2 L302 -2 412 235 428 578 386 649 356 251Z',
      grad(351,485,432,476,'03050a 162238 344861 addaef f6fcff 476486 0a1121 3e5a79'));
    stroke('M219 -2 L369 244 392 624',ver(0,612,rim),4);
    path('M-1 -2 H198 L124 254 82 375 H-1Z',grad(62,54,163,99,'172338 45617e 0a111d 030714'));
    for(let i=0;i<19;i++){
      const y=17+i*15;
      box(16,y,145-i*4.1,11,'#010206');
      box(16,y,141-i*4.1,3,hor(15,160-i*4,'142133 7d9bb7 304056 060911'));
    }
    for(let y of [322,561]) bolt(398,y,11);
    pipe('M91 368 C99 546 390 437 420 701',24,true);
    pipe('M125 313 C133 486 401 401 442 683',17);
    pipe('M164 271 C168 431 427 367 464 689',13);
    pipe('M291 113 C280 344 211 315 211 520 L211 701',78);
    joint(291,117,46);
    joint(211,519,46,true);
    pipe('M463 1078 L455 1269 C450 1440 174 1335 176 1572 L176 1921',35,true);
    pipe('M396 1080 L380 1259 C365 1324 119 1356 123 1543 L123 1929',23);
    path('M0 502 L268 591 479 694 503 1023 405 1143 134 1159 0 1269Z',
      grad(0,592,48,1169,'070c16 345070 050b15 010205 182332 060b13'),ver(535,1260,chrome),6);
    for(let [x,y] of [[464,775],[469,1034],[400,1107],[67,1115],[61,665],[315,653]]) bolt(x,y);
    turbine(247,884);
    pipe('M302 1101 L302 1236 C302 1411 86 1321 86 1530 L86 1924',75);
    joint(302,1163,47); joint(86,1551,44,true);
    path('M191 1922 L212 1516 352 1328 409 1204 463 1339 431 1757 298 1922Z',
      hor(200,459,'141d2b 070e1b 18263b 334d6a 101e35 080d17 03070d 8397ae 132338'),hor(212,443,chrome),6);
    path('M219 1570 L366 1361 316 1748 200 1920Z','#010308');
    for(let i=0;i<24;i++){
      c.save(); c.translate(-i*1.08,i*15.6);
      path('M223 1571 L360 1377 356 1396 222 1589Z',
        grad(287,1480,296,1487,'96b1ce 192735 050812 000207'));
      c.restore();
    }
    bolt(395,1457); bolt(365,1738);
  });
  path('M0 0 H1080 V1920 H0Z',grad(88,360,908,1683,'bfe6ff26 00000000 01041200 00000b64'));
  path('M442 280 H638 L681 427 624 594 540 677 456 594 399 427Z',
    grad(460,286,525,640,'7f9bb7 223148 0a121f 040811 273e58 020205'),hor(403,677,chrome),6);
  for(let i=0;i<10;i++){
    const y=347+18*i;
    path('M456 '+y+'l84 32 84 -32v11l-84 32 -84 -32Z',ver(y,y+44,'000206 070d16 465569 010512'));
  }
  bolt(540,605);
  path('M464 1124 H616 L729 1238 593 1401 H487 L351 1238Z',
    grad(460,1140,595,1397,'4b6885 182332 09121d 010409 7893ad'),hor(365,720,chrome),5);
  bolt(540,1191,22);
  for(let i=0;i<12;i++) box(466+i*12,1243,7,76,ver(1243,1319,'446280 000103 000103 21374b'));
  pool(540,918,794,1460,'00000000 00010a00 00010aa3');
}

function profile(){
  // Far wing seen through the split between the two spars.
  path('M84 1093 Q315 875 480 830 L742 568 646 865 411 1011Z',
    grad(538,780,633,881,'b1d8fa 314c6f 0a1225 01030a 040913'));
  path('M190 1008 Q415 892 742 568 L598 823 339 1008Z',
    grad(495,792,542,847,'c5eaff 759bc3 13253f 040813'));
  stroke('M195 1007 Q415 892 742 568',hor(199,742,fade),3);
  path('M742 568 L615 852 572 868Z',ver(567,845,'a6c8e9 213952 02050d'));
  path('M81 1086 Q246 1027 414 896 L554 786 577 791 620 925 940 954 875 1140 657 1231 357 1205Z',
    grad(495,864,540,1143,'9abbdd 13233e 080e18 04060d 010104 273750 03040a'));
  path('M114 1080 Q318 979 554 786 L445 979 317 1059Z',
    grad(320,965,368,1021,'ebfcff 7497bf 27374c 040914 000207'));
  path('M554 786 L498 965 414 1019Z',grad(476,898,511,915,'91b2d5 31496c 050810'));
  for(let i=0;i<11;i++){
    c.save(); c.translate(i*7,i*6);
    path('M548 823 L524 913 531 914 553 831Z',ver(827,913,'b0cbe6 344969 01030c'));
    c.restore();
  }
  // Ventral keel, wrapped intake and stepped cooling vanes.
  path('M53 1084 L374 1091 598 1030 1002 893 958 1106 694 1224 388 1199Z','#010208');
  path('M60 1088 L391 1162 716 1166 995 1001 981 1088 699 1228 386 1202Z',
    ver(1067,1228,'415b80 101c33 050912 213b60 060a14 010103'));
  path('M142 1111 L392 1168 703 1171 978 1058 699 1202 381 1186Z',
    hor(125,945,'132740 516e8e a9caea ffffff aedaff 375072 122341'));
  path('M193 1127 L379 1176 701 1193 893 1107 697 1213 372 1188Z','#060d19');
  path('M389 1158 L529 1092 965 951 935 1079 709 1174Z','#000106');
  for(let i=0;i<8;i++){
    c.save(); c.translate(-i*4.5,i*16);
    path('M688 1051 L960 941 954 952 734 1047Z',
      hor(705,956,'051226 20324c 83abc9 1b3051 0e1522'));
    c.restore();
  }
  path('M39 1086 Q379 1018 622 923 Q837 834 1023 602 L995 872 960 953 713 1077 383 1144Z',
    grad(701,902,745,1050,'f1fbff 6996bc 233f65 0d1a31 040917 01030c 111b31'));
  path('M39 1086 Q379 1018 622 923 Q837 834 1023 602 Q866 859 650 951 Q329 1070 39 1086',
    grad(699,896,715,928,'446387 a4c6e6 ffffff 6287aa 16283e'));
  stroke('M39 1086 Q379 1018 622 923 Q837 834 1023 602',hor(41,1023,'648db5 ffffff a5cef3 ffffff 345578 d5edff'),3);
  path('M1023 602 L995 872 960 953 899 976Z',grad(944,806,1006,823,'162a48 080e1c 000209 040b19 375777'));
  path('M1023 602 L898 948 763 1008Z',grad(893,789,951,828,'47658a 132541 060b18 000105'));
  path('M1021 607 Q925 827 684 981 L868 919Z','#010309');
  stroke('M684 981 L868 919 1021 607',hor(675,1022,'254870 98c2e9 0e2344 7f9cbe'),2);
  path('M40 1086 L383 1144 713 1077 960 953 695 1058 320 1100Z',
    grad(333,1098,339,1141,'44628b 243a5c 101d32 030912 06090f'));
  path('M76 1086 L392 1124 703 1067 950 957 710 1078 383 1144Z',
    hor(76,960,'061730 16355a 79a7d6 def7ff 32567f 02050f'));
  stroke('M169 1101 L383 1144 713 1077 960 953',hor(173,960,fade),2.8);
  path('M516 1040 L712 972 815 927 743 984 611 1028Z',grad(662,992,670,1015,'172942 000105 040811 345375'));
  for(let i=0;i<14;i++){
    c.save(); c.translate(561+i*14,1027-i*5.5);
    path('M0 0 l20 -8 -10 12 -20 7Z',ver(-8,10,'233550 01030b 000209 5b799c'));
    c.restore();
  }
  stroke('M302 1076 L387 1093 443 1091 408 1127', '#040e1ecc',2);
  for(let i=0;i<8;i++) ring(449+i*30,1127-i*5.6,2.3,'e7f9ff 102137 020309');
  path('M329 1081 L485 1043 426 1083 321 1090Z','#030713');
  stroke('M332 1080 L485 1043',hor(333,485,fade),2);
}
function nightSet(){
  wall(true,1028);
  pool(311,930,495,504,'9edaff72 5398e22f 10205300');
  box(0,1028,W,892,ver(1028,1920,'162c4b 080f21 152741 040918 000105'));
  pool(409,1194,808,243,'faffff c2e3ff 557aa4 142849 02071700');
  pool(935,1188,406,108,'bedcff d2eeff70 5a8ab000');
  for(let [x,w] of [[142,117],[357,62],[732,213],[920,59]]){
    pool(x,1322,w,614,'d8f8ff75 719ad62a 45609500');
  }
  const bg=c; c=layer(); profile(); const obj=c.canvas; c=bg;
  // Reflection broken into narrow strips by the wet surface.
  for(let y=1220;y<1870;){
    const h=1+Math.floor(random()*5), depth=y-1220;
    c.globalAlpha=.81*Math.exp(-depth/275);
    c.drawImage(obj,0,1225-depth-h,W,h,random()*(3+depth*.06)-depth*.03,y,W,h);
    y+=h;
  }
  c.globalAlpha=1;
  pool(580,1219,492,59,'000105 010309 00010700');
  path('M239 1144 L429 1233 721 1241 1080 1133 1080 1098 591 1140Z','#010413bb');
  brush(0,1031,1080,900,13600);
  c.drawImage(obj,0,0);
  pool(517,976,225,63,'a6ddff33 81baff00');
}

function prepare(index){
  seed=182;
  if(!film){
    film=layer(384,384);
    const data=film.createImageData(384,384);
    for(let i=0;i<data.data.length;i+=4){
      const v=random()<.5?0:255;
      data.data.set([v,v,v,random()*16],i);
    }
    film.putImageData(data,0,0);
  }
  seed=1628;
  c=plate=layer();
  [brightSet,engine,nightSet][index]();
  // Modulate a second exposure of the plate to retain the metal's local contrast.
  light=layer();
  scene=index;
}
let px=0, py=0, phase=0, pulse=-10, start, active=false, running=false;
function draw(time){
  const t=time%12, index=Math.floor(t/4);
  if(index!==scene) prepare(index);
  const age=Math.max(0,time-pulse), flash=Math.exp(-age*5)*(.7+.3*Math.cos(age*38));
  const a=time*1.66+phase;
  const x=540+480*Math.sin(a)+px*450;
  const y=[943,885,990][index]+py*340;
  c=light;
  c.globalCompositeOperation='source-over';
  c.drawImage(plate.canvas,0,0);
  c.globalCompositeOperation='destination-in';
  const angle=.39+.52*py+.25*Math.cos(a*.71)+px*.35;
  const band=grad(x-325,y-angle*325,x+325,y+angle*325,
    'ffffff00 ffffff0a ffffff1e ffffff88:0.49 ffffff33:0.51 ffffff1a ffffff00');
  box(0,0,W,H,band);
  c=output;
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  c.drawImage(plate.canvas,0,0);
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.84+.15*Math.cos(time*19);
  c.drawImage(light.canvas,0,0);
  c.globalAlpha=1;
  pool(x,y,410,320,'76bfff23 4676c500');
  pool(x,y,390,6,'d9f4ff2d 6daaff00');
  if(flash>.001){
    c.globalAlpha=flash;
    box(0,0,W,H,'#438dff77');
    pool(540+px*500,y,140+age*2400,140+age*2400,'387dfe00 498aff11 cfffffc9:0.85 8abeff00');
    c.globalAlpha=1;
  }
  c.globalCompositeOperation='source-over';
  c.globalAlpha=index===0?.82:.55;
  box(0,0,W,H,c.createPattern(film.canvas,'repeat'));
  c.globalAlpha=1;
}
function visible(w,h){
  return Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0&&innerWidth>0&&innerHeight>0;
}
function tick(now){
  // An iframe can collapse after layout, before its observer callback.
  if(active && visible(canvas.clientWidth,canvas.clientHeight)) draw(Math.max(0,now-start)/1000);
  requestAnimationFrame(tick);
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  active=visible(w,h);
  if(!active) return;
  const scale=Math.max(1,Math.min(2,devicePixelRatio||1));
  canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
  const now=performance.now();
  start??=now;
  draw(still??(now-start)/1000);
  if(still===null&&!running){
    running=true;
    requestAnimationFrame(tick);
  }
}
canvas.addEventListener('pointermove',e=>{
  if(still!==null||!active) return;
  px=2*e.offsetX/canvas.clientWidth-1; py=2*e.offsetY/canvas.clientHeight-1;
});
canvas.addEventListener('click',()=>{
  if(still!==null||!active) return;
  pulse=(performance.now()-start)/1000; phase+=.74;
});
window.addEventListener('resize',resize);
if(typeof ResizeObserver !== 'undefined'){
  const observer=new ResizeObserver(resize);
  observer.observe(canvas); observer.observe(document.documentElement);
}
resize();
})();
