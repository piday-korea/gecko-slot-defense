// 도트 그림: v4 프로토타입의 픽셀 그림 데이터를 그대로 옮겼다(자체 제작, assets/CREDITS.md 참고).
// 글자 한 칸 = 픽셀 한 칸, 글자는 아래 팔레트의 색을 뜻한다. '.'은 빈칸.
// registerTextures(scene)가 캔버스에 그려서 Phaser 텍스처로 등록한다.
import SKILLS from '../../data/skills.json';
import FEED from '../../data/feed.json';
import STAGES from '../../data/stages.json';

const OUT = '#120a06';

export const SPRITES = {
  GECKO:["...........c.c..","..........ccccc.",".........bbbbbb.","t.......bbbbkbbb","t..bbbbbbbbbbbbb",".tbbbsbbbsbbbll.","..tbbbbbbbbbll..","...d.d....d.d...","..d...d..d...d.."],
  KNOB:["................","................",".........bbbbbb.","........bbbbkbbb","...bbbbbbbbbbbbb",".nnbsbbbsbbbbll.","nnnbbbbbbbbbll..","...d.d....d.d...","..d...d..d...d.."],
  LIZ:["..........ssss..",".........sbbbbs.","tt....ssbbbbkbbb",".ttbbbbbbbbbbbbb","..tbbsbbsbbbbll.","...bbbbbbbbbll..","...d.d....d.d...","..d...d..d...d.."],
  SKINK:["...........bbbbb..","tttbbbbbbbbbbbkbbu",".ttbsbsbsbsbsbbbb.","...d.d......d.d..."],
  HORN:["......s.s.....",".....sbbbbs...","..sbbbbbbbbks.","tbbbsbbsbbbbbb",".bbbbbbbbbbbb.","..d.d...d.d..."],
  SNAKE:["...............bbb","...bbb......bbbbkb","..bbsbb....bbsb..u",".bb...bb..bb......","bb.....bbbb......."],
  CHAM:[".........cc...","........cbbc..","....bbbbbbbkb.","...bsbbbbbbbbb","..bbbbbbbbbb..",".tt..d...d....","t..t.d...d....","t.tt..........",".tt..........."],
  TURT:[".....ssssss.....","....sbsbbsbs....","...sbbsbbsbbs...","..sbsbbsbbsbbsll","..ssssssssssslkl","...dd......dd..."],
  MON:["................bbbb..","............bbbbbbkbb.","ttt...bbbbbbbbbbbbbbbb","..tttbbsbbsbbsbbbb....",".....bbbbbbbbbbbb.....","......d.d....d.d......",".....d...d..d...d....."],
  CROC:["..........s.s.s.s.....kk..","ttt.....bbbbbbbbbbbbbbbbbb","..tttbbbbsbsbsbsbbbbwbwbwb",".....bbbbbbbbbbbbbbbbbbbbb","......d..d.......d..d....."],
  EGG:["..www..",".wwsww.","wwwwwsw","wswwwww","wwwwsww","wwswwww",".wwwww.","..www.."]
};

const BUG = {
  cri:["a...........",".a..........","..hhbbbbbbw.",".hhbbbbbbbbw","..hbbbbbbbw.","...l.l..ll..","..l..l.l...l"],
  mw:[".hbsbsbsbs.","hbbbbbbbbbb",".bbbbbbbbb.",".l.l.l.l..."],
  silk:["...bbsbbsbb.",".hbbsbbsbbsb","hhbbsbbsbbsb","hhbbsbbsbbsb",".bbbsbbsbbb.","..l.l..l.l.."],
  stag:["jj..................",".jj.................","..jhhhh.............","..hhhhhhbbbbbbbbb...",".jhhhkhhbbbsbbbbbbb.","jj.hhhhhbbbbbbbbbbbb","j...hhhbbbbbsbbbbbb.",".....hbbbbbbbbbbbb..","......l..l...l..l...",".....l..l...l..l...."],
  man:["...a............","..a.............","..hhh...........",".hkhhr..........","..hh.r..........","....rr.bbb......","...r..bbbbbbbbbb","..r..bbbbbbbbbbbb",".....l..l...l...","....l..l...l...."],
  // 새 벌레 10종 (기획서 10.6). 머리가 왼쪽(둥지 쪽). 보스 4종은 BOSS_BUGS로 2배 크기
  hop:["a.............",".a.....gg.....","..hhbbbbbggg..",".hkhbbsbbbbbbw","..hhbbbbbbbbb.","...l.l........","..l...l.......","........g..g..",".......g....g."],
  meal:["...hbbbbbb..","a.hbswbbswb.","ahkbbbbbbbbb",".hbsbbsbbsb.","..bbbbbbbbb.","..l.l..l.l..",".l..l.l..l.."],
  wasp:[".....vvv.....","a...vvvvv....",".hh..vvv.....","hkhbbsbbsbbt.",".hhbbsbbsbbtt","..l.l..l.....",".l..l.l......"],
  cav:["aaa...........","...aa..bbbb...","....hbbbsbbbb.","...hkbbsbbbbbb","....hbbbbbbbb.","....l..l.l..l.","...l..l...l..l"],
  roach:["aa..........","..ahbbbbbbb.",".hkbbwbbbbbb","..hbbbbbbbb.","..l.l..l.l..",".l..l.l..l.."],
  spid:["l.l..l.l",".lbbbbl.","kkbbsbb.",".lbbbbl.","l.l..l.l"],
  rhino:["jj..................",".jj.................","..jj....j...........","..jhhh.jj...........",".hkhhhhhbbbbbbbbbb..","..hhhhbbbbwbbbbbbbb.","...hhbbbbbbbbbbbbbbb",".....bbbsbbbbsbbbbb.","......l..l...l..l...",".....l..l...l..l...."],
  queen:["..c.c.....vvvv....","..ccc....vvvvvv...",".........vvvvvv...","a.hhh...vvvvv.....",".hkhhbbsbbsbbsb...","..hhhbbsbbsbbsbbt.","...h.bbsbbsbbsbbtt","......bbsbbsbbb...",".....l..l..l......","....l..l..l......."],
  centi:["aa......................","..ajj...................",".hhkhsbbsbbsbbsbbsbbsbbt","jhhhhsbbsbbsbbsbbsbbsbbt","..l.l.l.l.l.l.l.l.l.l.l.",".l.l.l.l.l.l.l.l.l.l.l.."],
  widow:["..l...l....l...l..","...l...l..l...l...","l...l.bbbbbb.l...l",".l..kbbbbbbbbl..l.","..lkkbbbrrbbbbl...","...hhbbbrrbbbbb...","..lhhbbbbbbbbbl...",".l..l.bbbbbb.l..l.","l..l...l..l...l..l"]
};
BUG.gold=BUG.cri;
const BPAL = {
  cri:{a:'#3a2614',h:'#3d2a17',b:'#9a7040',w:'#c49a60',l:'#2a1a0e'},gold:{a:'#7a5a00',h:'#c99a1a',b:'#ffd23f',w:'#fff2a0',l:'#7a5a00'},
  mw:{h:'#8a5a1a',b:'#e8b84e',s:'#b98a2a',l:'#8a5a1a'},silk:{b:'#f6f0e0',s:'#d6c9a8',h:'#cdb48a',l:'#b8a888'},
  stag:{j:'#8a5a30',h:'#4a2c1a',k:'#ff3b3b',b:'#2e1a10',s:'#4d2e1c',l:'#1a0e08'},man:{a:'#3f7a2a',h:'#7fd05a',k:'#ff3b3b',r:'#a6ee7a',b:'#5aa83a',l:'#3f7a2a'},
  // 새 벌레: 서로 헷갈리지 않게 몸 색을 모두 다르게 (연두·검회색·노랑검정·연갈색·적갈색·보라·남색·주황·빨강·검정빨강)
  hop:{a:'#3f6a1a',h:'#8fd04a',k:'#111',b:'#6fb83a',s:'#a6e06a',g:'#4f8a2a',w:'#c8f08a',l:'#3f6a1a'},
  meal:{a:'#2a2018',h:'#3a2a1e',k:'#ff9a3a',b:'#2e2520',s:'#4a3d34',w:'#aab0bc',l:'#1a120c'},
  wasp:{a:'#2a1a00',h:'#2a2010',k:'#ff3b3b',b:'#ffd23f',s:'#1a1408',v:'#d8f0ff',t:'#1a1408',l:'#2a1a00'},
  cav:{a:'#c8a878',h:'#8a6a48',k:'#111',b:'#a07850',s:'#c89a68',l:'#6a4a30'},
  roach:{a:'#5a2a10',h:'#3a1a0a',k:'#ffcc66',b:'#8a3a1a',w:'#d08a5a',l:'#3a1a0a'},
  spid:{b:'#7a4ab0',s:'#c890ff',k:'#ff3b3b',l:'#3a2050'},
  rhino:{j:'#3a4a8a',h:'#22285a',k:'#ffd23f',b:'#2a3470',w:'#7a8ad0',s:'#3e4a90',l:'#151a3a'},
  queen:{c:'#ffe14a',v:'#e8f6ff',a:'#2a1a00',h:'#3a2200',k:'#ff3b3b',b:'#ff9a2a',s:'#2a1400',t:'#2a1400',l:'#2a1400'},
  centi:{a:'#ffb060',j:'#ffd23f',h:'#3a0a08',k:'#ffd23f',b:'#c8301e',s:'#5a120c',t:'#ffb060',l:'#ff8a3a'},
  widow:{l:'#5a4a6a',b:'#3a2e48',r:'#ff2a2a',k:'#ff3b3b',h:'#4a3c5a'}
};

// 캔버스에 도트 그림 그리기 (외곽선 포함). sc = 한 픽셀 크기, flip = 좌우 뒤집기
export function sprite(rows,pal,sc,flip){sc=sc||1;const h=rows.length,w=Math.max(...rows.map(r=>r.length)),c=document.createElement('canvas');c.width=(w+2)*sc;c.height=(h+2)*sc;const g=c.getContext('2d');
  const op=(x,y)=>y>=0&&y<h&&x>=0&&x<w&&rows[y][x]&&rows[y][x]!=='.'&&pal[rows[y][x]];const X=x=>flip?w-1-x:x;
  g.fillStyle=OUT;for(let y=-1;y<=h;y++)for(let x=-1;x<=w;x++)if(!op(x,y)&&(op(x-1,y)||op(x+1,y)||op(x,y-1)||op(x,y+1)))g.fillRect((X(x)+1)*sc,(y+1)*sc,sc,sc);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(op(x,y)){g.fillStyle=pal[rows[y][x]];g.fillRect((X(x)+1)*sc,(y+1)*sc,sc,sc)}return c}
const gp=(b,s,l,c,t,d,x)=>Object.assign({b,s,l,c,t,d,k:'#111'},x||{});

// 파충류 종류별 몸 모양(sp)과 색(p). 이름·확률은 src/data/slot.json에 있다.
const DL = {
  leo: { sp: 'GECKO', p:gp('#f2c14e','#4a3214','#fff1c2',null,'#d99a2b','#a8762a') },
  gar: { sp: 'GECKO', p:gp('#c9824f','#6b3a1f','#f0c49a','#e9b48a','#a8643a','#7a4220') },
  tok: { sp: 'GECKO', p:gp('#6f97d8','#ff7a5c','#d6e2f5',null,'#4a6fae','#3d5a8f') },
  day: { sp: 'GECKO', p:gp('#3fd16f','#ff3b3b','#d6ffd9',null,'#2aa356','#1f8a45') },
  cha: { sp: 'GECKO', p:gp('#7d8f4e','#c9c08a','#d8dcb0','#a6b46a','#5f6e38','#4b5a2c') },
  knob: { sp: 'KNOB', p:gp('#b07a5a','#f0d8c0','#e8c8a8',null,'#8a5a40','#6e4430',{n:'#e8a0a0'}) },
  lea: { sp: 'GECKO', p:gp('#8a9a6c','#4b5a36','#c8d1b0','#c2d09e','#6d7c52','#55613f') },
  bea: { sp: 'LIZ', p:gp('#d9a45a','#a8742e','#f0d3a0',null,'#c08a40','#8a5e26') },
  btg: { sp: 'SKINK', p:gp('#b5a58a','#5a4a38',null,null,'#9a8a70','#5a4a38',{u:'#3a6fe0'}) },
  hor: { sp: 'HORN', p:gp('#c9a070','#f3e0b8',null,null,'#a88050','#7a5a38') },
  bal: { sp: 'SNAKE', p:gp('#5a3e22','#d9b070',null,null,null,null,{u:'#ff4f6b'}) },
  corn: { sp: 'SNAKE', p:gp('#e5713a','#b8241a',null,null,null,null,{u:'#ff4f6b'}) },
  vei: { sp: 'CHAM', p:gp('#5fc04a','#e8d050',null,'#3f9a35','#4aa83a','#3a8a2e') },
  sul: { sp: 'TURT', p:gp('#c9a060','#7a5a2e','#d8b878',null,null,'#8a6a40') },
  mon: { sp: 'MON', p:gp('#7a6a4a','#c8b890',null,null,'#6a5a3a','#4a3e28') },
  croc: { sp: 'CROC', p:gp('#4f6a3a','#3a5028',null,null,'#45602f','#34481f',{k:'#ffd23f',w:'#fff'}) },
};
const HERO=gp('#c08a4e','#e6b679','#f6dfb4','#ffd98a','#a06c36','#8a5a2e');

// 계열 심볼 그림 = 그 계열의 대표 종류 (v4 FAM.rep)
const FAMILY_ICON = { gk: 'leo', lz: 'bea', sn: 'corn', ch: 'vei', tu: 'sul', lg: 'croc' };
const FOOD_ICON = { f1: 'cri', f2: 'mw', f3: 'silk' };

// 전장 배경(사육장) 크기·위치 — v4와 같다.
const FW = 224, FH = 126, GY = 66, LANE = [86, 104, 122], COLX = [22, 42, 62];

// 전장 배경 한 장. F = stages.json의 field (하늘 띠 색·바닥 색·꾸밈 종류). 숲은 v4 그림 그대로
function bakeField (F)
{
  const bg = document.createElement('canvas');
  bg.width = FW;
  bg.height = FH;
  const b=bg.getContext('2d');let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  F.sky.forEach((c,i)=>{b.fillStyle=c;b.fillRect(0,i*11,FW,11)});
  if(F.deco==='forest'){
    b.fillStyle='#ffffff10';for(const x of[32,37,150,154])b.fillRect(x,0,2,GY);
    for(const[x,w]of[[118,18],[176,13]]){b.fillStyle='#4a3424';b.fillRect(x,0,w,GY+4);b.fillStyle='#35251a';for(let y=4;y<GY+4;y+=9)b.fillRect(x+2+(y%3)*2,y,w-7,2);b.fillStyle='#5e4430';b.fillRect(x,0,2,GY+4)}
    const leaf=(x,y,c)=>{b.fillStyle=c;b.fillRect(x-3,y,7,2);b.fillRect(x-4,y+2,9,3);b.fillRect(x-3,y+5,7,2);b.fillRect(x-1,y+7,3,2);b.fillStyle='#ffffff22';b.fillRect(x,y+1,1,7)};
    for(const vx of[16,88,156,200]){let y=0;for(let i=0;y<GY-16-((vx*7)%3)*6;i++){b.fillStyle='#2f5a24';b.fillRect(vx+Math.round(Math.sin(i)*2),y,2,8);leaf(vx+(i%2?6:-5),y+3,i%3?'#4f8a34':'#6aa844');y+=8}}
  }
  else if(F.deco==='desert'){
    // 한낮의 해 + 먼 모래 언덕 + 선인장
    b.fillStyle='#fff3c0';b.fillRect(168,6,14,14);b.fillRect(166,8,18,10);b.fillStyle='#fffbe6';b.fillRect(170,9,6,6);
    b.fillStyle='#d9a75e';for(let x=0;x<FW;x++){const h=Math.round(6+Math.sin(x/19)*4+Math.sin(x/7)*1.5);b.fillRect(x,GY-h,1,h)}
    b.fillStyle='#c4924c';for(let x=0;x<FW;x++){const h=Math.round(3+Math.sin(x/11+2)*2);b.fillRect(x,GY-h,1,h)}
    const cactus=(x,h)=>{b.fillStyle='#2f6a34';b.fillRect(x,GY-h,5,h);b.fillRect(x-5,GY-h+8,5,3);b.fillRect(x-5,GY-h+3,3,6);b.fillRect(x+5,GY-h+12,5,3);b.fillRect(x+7,GY-h+6,3,7);b.fillStyle='#4f9a4a';b.fillRect(x+1,GY-h,1,h);b.fillStyle='#1d4a22';b.fillRect(x+4,GY-h+2,1,h-2)};
    for(const[x,h]of[[30,26],[96,18],[150,30],[196,20]])cactus(x,h);
  }
  else if(F.deco==='cave'){
    // 천장 종유석 + 바위 기둥 + 반딧불
    b.fillStyle='#2a2638';for(let x=0;x<FW;x+=9){const h=4+((x*13)%11);b.fillRect(x,0,6,h);b.fillRect(x+2,h,2,3)}
    for(const[x,w]of[[60,14],[132,18],[184,12]]){b.fillStyle='#2e2a3c';b.fillRect(x,0,w,GY+4);b.fillStyle='#3c3750';b.fillRect(x,0,2,GY+4);b.fillStyle='#221f2e';for(let y=6;y<GY+4;y+=10)b.fillRect(x+3+(y%4),y,w-6,2)}
    for(const[x,y]of[[20,18],[44,40],[90,12],[112,46],[160,28],[208,14],[100,30],[30,54]]){b.fillStyle='#c8ff7a33';b.fillRect(x-2,y-2,5,5);b.fillStyle='#e8ff9a';b.fillRect(x,y,1,1)}
  }
  b.fillStyle=F.ground;b.fillRect(0,GY,FW,FH-GY);b.fillStyle=F.groundTop;b.fillRect(0,GY,FW,3);b.fillStyle=F.groundEdge;b.fillRect(0,GY+3,FW,2);
  for(let i=0;i<420;i++){b.fillStyle=F.dots[i%4];b.fillRect(Math.floor(rnd()*FW),GY+4+Math.floor(rnd()*(FH-GY-4)),1,1)}
  if(F.deco==='forest'){b.fillStyle='#4f7a34';for(const[x,y]of[[110,FH-4],[150,LANE[0]-8],[186,LANE[2]-2],[128,GY+8]]){b.fillRect(x,y,8,2);b.fillRect(x+2,y-1,4,1)}}
  else if(F.deco==='desert'){b.fillStyle='#8a6a3e';for(const[x,y]of[[110,FH-4],[150,LANE[0]-8],[186,LANE[2]-2],[128,GY+8]]){b.fillRect(x,y,4,2);b.fillRect(x+1,y-1,2,1)}}
  else if(F.deco==='cave'){for(const[x,y]of[[110,FH-4],[150,LANE[0]-8],[186,LANE[2]-2],[128,GY+8]]){b.fillStyle='#7a6ad0';b.fillRect(x,y-2,2,3);b.fillStyle='#b8acff';b.fillRect(x,y-2,1,1)}}
  b.fillStyle='#4a3020';b.fillRect(200,GY-12,24,FH-GY+12);b.fillStyle='#6b4a30';b.fillRect(200,GY-12,24,3);b.fillStyle='#35221a';for(let y=GY-6;y<FH;y+=7)b.fillRect(201,y,3,2);b.fillStyle='#0d0805';b.fillRect(207,GY+8,17,FH-GY-8);b.fillRect(209,GY+5,15,3);
  for(let i=0;i<60;i++){b.fillStyle=i%2?'#8b6a3e':'#5e4426';b.fillRect(Math.floor(rnd()*16),GY+8+Math.floor(rnd()*(FH-GY-10)),3+Math.floor(rnd()*5),1)}
  b.fillStyle='#f3ead2';for(const[x,y]of[[3,LANE[1]-2],[8,LANE[1]],[5,LANE[1]-7]]){b.fillRect(x,y,4,5);b.fillRect(x+1,y-1,2,1)}
  b.fillStyle='#00000030';for(const y of LANE)for(const x of COLX)b.fillRect(x-9,y-1,18,3)

  return bg;
}

// 걷는 모습 두 번째 프레임: 다리 줄을 한 칸 밀기 (v4 legs2 / shiftLegs), 꼬리 없애기 (프로그버트)
export const legs2=rows=>rows.map(r=>/^[.d]+$/.test(r)&&r.includes('d')?'.'+r.slice(0,-1):r);
const shiftLegs=rows=>rows.map(r=>/^[.l]+$/.test(r)?'.'+r.slice(0,-1):r);
export const noTail=r=>r.map(s=>s.replace(/t/g,'.'));
export const BOSS_BUGS = ['stag', 'man', 'rhino', 'queen', 'centi', 'widow'];

// 곤충이 죽을 때 튀는 조각 색
export const bugColor = (k) => BPAL[k].b;

// 크레 스킬 아이콘 (v4 skillIcon, 16×16)
const SKILL_COLOR = Object.fromEntries(Object.entries(SKILLS.skills).map(([k, v]) => [k, v.color]));
function crisp(c){const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height);for(let i=3;i<d.data.length;i+=4)d.data[i]=d.data[i]>110?255:0;g.putImageData(d,0,0);return c}
function skillIcon(k){const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.scale(16/96,16/96);g.fillStyle='#0b0705';g.fillRect(4,4,88,88);g.fillStyle=SKILL_COLOR[k];g.fillRect(12,12,72,72);
  g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=11;g.lineCap='square';g.beginPath();
  if(k==='jump'){g.moveTo(24,70);g.quadraticCurveTo(46,10,72,54);g.stroke();g.fillRect(60,48,18,14)}
  else if(k==='tongue'){g.moveTo(20,48);g.bezierCurveTo(40,22,52,74,68,46);g.stroke();g.fillRect(64,32,16,16)}
  else if(k==='lash'){g.moveTo(48,16);g.lineTo(56,40);g.lineTo(80,48);g.lineTo(56,56);g.lineTo(48,80);g.lineTo(40,56);g.lineTo(16,48);g.lineTo(40,40);g.fill()}
  else if(k==='night'){g.arc(48,48,26,0,7);g.fill();g.fillStyle=SKILL_COLOR[k];g.beginPath();g.arc(62,38,22,0,7);g.fill()}
  else{g.moveTo(26,26);g.bezierCurveTo(70,24,74,60,50,66);g.lineTo(40,80);g.stroke();g.fillStyle='#000';g.fillRect(18,50,60,8)}
  return crisp(c)}

// 먹이 버프 아이콘 (16×16, 스킬 아이콘과 같은 방식). 바탕 = 버프 등급 색, 흰 그림 = 버프 종류(feed.json icon)
function buffIcon(kind,color){const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.scale(16/96,16/96);g.fillStyle='#0b0705';g.fillRect(4,4,88,88);g.fillStyle=color;g.fillRect(12,12,72,72);
  g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=11;g.lineCap='square';g.beginPath();
  if(kind==='atk'){g.lineWidth=14;g.moveTo(40,56);g.lineTo(74,22);g.stroke();g.lineWidth=11;g.beginPath();g.moveTo(26,46);g.lineTo(50,70);g.moveTo(22,74);g.lineTo(36,60);g.stroke()}
  else if(kind==='gold'){g.arc(48,48,26,0,7);g.fill();g.fillStyle=color;g.fillRect(43,32,10,32)}
  else if(kind==='nest'){g.moveTo(48,76);g.lineTo(22,48);g.arc(35,38,14,Math.PI*0.75,Math.PI*1.9);g.arc(61,38,14,Math.PI*1.1,Math.PI*0.25);g.closePath();g.fill()}
  else if(kind==='cd'){g.arc(48,50,26,0,7);g.stroke();g.beginPath();g.moveTo(48,50);g.lineTo(48,32);g.moveTo(48,50);g.lineTo(62,56);g.stroke()}
  else if(kind==='card'){g.fillRect(28,20,40,56);g.fillStyle=color;g.fillRect(38,30,20,10);g.fillRect(38,46,20,6);g.fillRect(38,58,14,6)}
  else if(kind==='spd'){g.moveTo(20,30);g.lineTo(42,48);g.lineTo(20,66);g.moveTo(48,30);g.lineTo(70,48);g.lineTo(48,66);g.stroke()}
  else if(kind==='star'){g.moveTo(48,16);g.lineTo(57,38);g.lineTo(80,40);g.lineTo(62,55);g.lineTo(68,78);g.lineTo(48,65);g.lineTo(28,78);g.lineTo(34,55);g.lineTo(16,40);g.lineTo(39,38);g.closePath();g.fill()}
  else if(kind==='exp'){g.moveTo(48,18);g.lineTo(74,46);g.lineTo(58,46);g.lineTo(58,76);g.lineTo(38,76);g.lineTo(38,46);g.lineTo(22,46);g.closePath();g.fill()}
  else{g.fillRect(20,26,56,44);g.fillStyle=color;for(let i=0;i<3;i++)g.fillRect(26+i*17,32,12,32);g.fillStyle='#fff';for(let i=0;i<3;i++)g.fillRect(28+i*17,44,8,8)}
  return crisp(c)}

// 슬롯 심볼(sym-키), 파충류 종류(rep-키), 전장 배경(field-bg-스테이지id) 텍스처를 등록한다.
// 전장용: 딜러(dl-키-0/1), 곤충(bug-키-0/1), 사냥 보너스용 뒤집힌 곤충(bugr-키),
// 벌레 도감 그림(bugd-키)·실루엣(bugsil-키), 꼬리 미끼(tail). 크레(모프·성장 단계별)는 art/morphArt.js가 등록한다, 스킬 아이콘(skill-키), 먹이 버프 아이콘(buff-버프id)
export function registerTextures (scene)
{
  const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

  for (const f in FAMILY_ICON) { const D = DL[FAMILY_ICON[f]]; add('sym-' + f, sprite(SPRITES[D.sp], D.p, 2)); }
  for (const f in FOOD_ICON) { const b = FOOD_ICON[f]; add('sym-' + f, sprite(BUG[b], BPAL[b], 2)); }
  add('sym-wd', sprite(SPRITES.GECKO, HERO, 2));
  add('sym-eg', sprite(SPRITES.EGG, { w: '#f6ecd6', s: '#c9a46a' }, 3));

  for (const k in DL) add('rep-' + k, sprite(SPRITES[DL[k].sp], DL[k].p, 3));
  // 딜러 도감에서 아직 못 뽑은 딜러: 같은 그림을 검은 실루엣으로 (repsil-키)
  for (const k in DL) add('repsil-' + k, sprite(SPRITES[DL[k].sp], Object.fromEntries(Object.entries(DL[k].p).filter(([ , v ]) => v).map(([ c ]) => [ c, '#05030a' ])), 3));

  for (const st of STAGES.stages) add('field-bg-' + st.id, bakeField(st.field)); // 스테이지별 전장 배경

  for (const k in DL) { const r = SPRITES[DL[k].sp]; add(`dl-${k}-0`, sprite(r, DL[k].p)); add(`dl-${k}-1`, sprite(legs2(r), DL[k].p)); }
  for (const k in BUG) { const sc = BOSS_BUGS.includes(k) ? 2 : 1; add(`bug-${k}-0`, sprite(BUG[k], BPAL[k], sc)); add(`bug-${k}-1`, sprite(shiftLegs(BUG[k]), BPAL[k], sc)); }
  for (const k of ['cri', 'mw', 'silk', 'gold', 'man']) add('bugr-' + k, sprite(BUG[k], BPAL[k], 1, true));
  // 벌레 도감·설명서용 큰 그림(bugd-키)과 아직 못 만난 벌레의 검은 실루엣(bugsil-키)
  for (const k in BUG) { const sc = BOSS_BUGS.includes(k) ? 2 : 3; add('bugd-' + k, sprite(BUG[k], BPAL[k], sc)); add('bugsil-' + k, sprite(BUG[k], Object.fromEntries(Object.keys(BPAL[k]).map((c) => [ c, '#05030a' ])), sc)); }
  add('tail', sprite(["tt....","..ttt.","....tt"], { t: '#a06c36' }, 2));
  for (const k in SKILL_COLOR) add('skill-' + k, skillIcon(k));
  const gradeColor = Object.fromEntries(FEED.grades.map((g) => [ g.id, g.color ]));
  for (const b of FEED.buffs) add('buff-' + b.id, buffIcon(b.icon, gradeColor[b.grade]));
}
