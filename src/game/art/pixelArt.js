// 작은 도트 그림: 꼬리 미끼, 크레 스킬 아이콘, 먹이 버프 아이콘(자체 제작, assets/CREDITS.md 참고).
// 벌레·먹이 심볼·스테이지 배경은 art/bugArt.js(시트 파일)가 맡는다.
// 글자 한 칸 = 픽셀 한 칸, 글자는 아래 팔레트의 색을 뜻한다. '.'은 빈칸.
// registerTextures(scene)가 캔버스에 그려서 Phaser 텍스처로 등록한다.
import SKILLS from '../../data/skills.json';
import FEED from '../../data/feed.json';

const OUT = '#120a06';

// 캔버스에 도트 그림 그리기 (외곽선 포함). sc = 한 픽셀 크기, flip = 좌우 뒤집기
export function sprite(rows,pal,sc,flip){sc=sc||1;const h=rows.length,w=Math.max(...rows.map(r=>r.length)),c=document.createElement('canvas');c.width=(w+2)*sc;c.height=(h+2)*sc;const g=c.getContext('2d');
  const op=(x,y)=>y>=0&&y<h&&x>=0&&x<w&&rows[y][x]&&rows[y][x]!=='.'&&pal[rows[y][x]];const X=x=>flip?w-1-x:x;
  g.fillStyle=OUT;for(let y=-1;y<=h;y++)for(let x=-1;x<=w;x++)if(!op(x,y)&&(op(x-1,y)||op(x+1,y)||op(x,y-1)||op(x,y+1)))g.fillRect((X(x)+1)*sc,(y+1)*sc,sc,sc);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(op(x,y)){g.fillStyle=pal[rows[y][x]];g.fillRect((X(x)+1)*sc,(y+1)*sc,sc,sc)}return c}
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

// 꼬리 미끼(tail), 스킬 아이콘(skill-키), 먹이 버프 아이콘(buff-버프id) 텍스처를 등록한다.
// 크레는 art/morphArt.js, 딜러·파충류 심볼은 art/dealerArt.js, 벌레·먹이 심볼·전장 배경은 art/bugArt.js가 등록한다.
export function registerTextures (scene)
{
  const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

  add('tail', sprite(["tt....","..ttt.","....tt"], { t: '#a06c36' }, 2));
  for (const k in SKILL_COLOR) add('skill-' + k, skillIcon(k));
  const gradeColor = Object.fromEntries(FEED.grades.map((g) => [ g.id, g.color ]));
  for (const b of FEED.buffs) add('buff-' + b.id, buffIcon(b.icon, gradeColor[b.grade]));
}
