// 크레 도트 그림: 성장 단계 4종(베이비·아성체·준성체·성체) × 모프 14종. 자체 제작(assets/CREDITS.md 참고).
// 성체 모양은 기존 크레 그림(SPRITES.GECKO)과 같고, 어린 단계일수록 작고 머리가 크고 볏이 짧다.
// 색 글자: b 몸, s 무늬, l 입술·배, c 볏, t 꼬리, d 다리, k 눈 + 모프 무늬용 p·q(무늬색), w(흰 무늬).
// 모프마다 색(팔레트)과 무늬 규칙을 정해 두고, 실루엣에서 등줄·옆구리 위치를 계산해 무늬를 덮는다.
import MORPHS from '../../data/morphs.json';
import { SPRITES, sprite, legs2, noTail } from './pixelArt';

// 성장 단계별 몸 모양 (0 베이비 · 1 아성체 · 2 준성체 · 3 성체)
const STAGE_ROWS = [
  ['......bbb.',
   '.....bbkbb',
   't...bbbbbb',
   '.tbbbsbbl.',
   '..tbbbbl..',
   '...d.d.d..',
   '..d...d...'],
  ['........c.c.',
   '.......bbbbb',
   't.....bbbkbb',
   '.tbbbbbbbbbb',
   '..tbsbbsbll.',
   '...d.d.d.d..',
   '..d.d...d.d.'],
  ['..........c.c.',
   '.........bbbbb',
   't.......bbbkbb',
   't..bbbbbbbbbbb',
   '.tbbsbbbsbbll.',
   '..tbbbbbbbll..',
   '...d.d...d.d..',
   '..d...d.d...d.'],
  SPRITES.GECKO
];

const P = (b, s, l, c, t, d, k, x) => Object.assign({ b, s, l, c, t, d, k: k || '#111' }, x || {});
const WHITE = '#fbf7ee';

// 모프별 색과 무늬. pat: 무늬 규칙 목록(아래 PATTERNS), 실제 모프 특징을 단순하게 살렸다.
const LOOK = {
  // 노멀: 지금까지의 크레 색 그대로(황갈색, 무늬 적음)
  normal: { p: P('#c08a4e', '#e6b679', '#f6dfb4', '#ffd98a', '#a06c36', '#8a5a2e'), pat: [] },
  // 슈퍼달마시안: 밝은 노랑 바탕에 촘촘한 검은 점 + 빨간 점 조금
  superdal: { p: P('#f0d27a', '#1a1410', '#fff0c0', '#e8c060', '#d8b060', '#b89040', null, { p: '#17110d', q: '#c0392b' }), pat: [ 'dots' ] },
  // 카푸치노: 진한 초콜릿 몸 + 머리에서 등까지 이어진 크림색 등줄
  cappuccino: { p: P('#4a2c1a', '#3a2012', '#7a5232', '#d8b888', '#3a2012', '#2e1a0e', null, { p: '#dcbc8c' }), pat: [ 'dorsal' ] },
  // 세이블: 어둡고 연기 낀 회갈색, 무늬가 흐리다
  sable: { p: P('#5e5248', '#52463c', '#857565', '#6e6052', '#4a4038', '#3a322a', '#000'), pat: [ 'smoky' ] },
  // 릴리화이트: 주황 바탕 + 옆구리·등·볏의 큰 흰 무늬
  lilly: { p: P('#e07a2e', '#b8561a', WHITE, WHITE, '#c86a26', '#a0521c', null, { w: WHITE }), pat: [ 'lilly' ] },
  // 아잔틱: 노랑·빨강 색소가 없어 회색조
  axanthic: { p: P('#7c7c7c', '#3c3c3c', '#d8d8d8', '#a8a8a8', '#626262', '#4a4a4a'), pat: [] },
  // 초초: 짙은 초콜릿 단색(세이블 × 카푸치노 느낌)
  choco: { p: P('#3e2418', '#331d12', '#5e3c28', '#4e3020', '#2e1a10', '#24140c', '#000'), pat: [ 'smoky' ] },
  // 릴리세이블: 세이블 + 흰 무늬
  lillysable: { p: P('#5e5248', '#52463c', WHITE, WHITE, '#4a4038', '#3a322a', '#000', { w: WHITE }), pat: [ 'smoky', 'lilly' ] },
  // 프라푸치노(슈퍼 카푸치노): 아주 옅은 크림 단색, 진한 눈
  frappuccino: { p: P('#ead8b6', '#dcc6a0', '#fff6e4', '#f6e8cc', '#d8c29a', '#c4ac84', '#1a0e08'), pat: [ 'smoky' ] },
  // 릴리아잔틱: 회색조 + 흰 무늬 (흑백)
  lillyaxanthic: { p: P('#5a5a5a', '#2e2e2e', WHITE, WHITE, '#4a4a4a', '#383838', null, { w: WHITE }), pat: [ 'lilly' ] },
  // 릴리초초: 초콜릿 + 흰 무늬
  lillychoco: { p: P('#3e2418', '#331d12', WHITE, WHITE, '#2e1a10', '#24140c', '#000', { w: WHITE }), pat: [ 'smoky', 'lilly' ] },
  // 파이드: 몸 대부분을 덮는 큰 흰 얼룩(얼룩소처럼)
  pied: { p: P('#b8642e', '#8a4a22', WHITE, '#d88a4a', '#a0582a', '#8a4a22', null, { w: WHITE }), pat: [ 'pied' ] },
  // 픽셀: 빨강 바탕에 노랑·검정 작은 칸이 섞인 모자이크
  pixel: { p: P('#c8502a', '#2a1a10', '#ffd9a0', '#ffd23f', '#b04422', '#8a3418', null, { p: '#ffd23f', q: '#2a1a10' }), pat: [ 'pixel' ] },
  // 알비노: 검은 색소가 없어 옅은 레몬·크림, 빨간 눈
  albino: { p: P('#fff0a8', '#f6d27a', '#fffbe0', '#ffe08a', '#f0d890', '#e8c880', '#e0303a'), pat: [ 'dots-soft' ] }
};

// 같은 자리면 늘 같은 값이 나오는 0~1 난수
const hash = (x, y, s = 0) =>
{
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;

  h = Math.imul(h ^ (h >>> 13), 1274126177);

  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const BODY = 'bs';

// 무늬 규칙: (글자 배열, 자리 정보) → 바꿀 글자
const PATTERNS = {
  dots: (ch, g) => (BODY.includes(ch) ? (hash(g.x, g.y, 1) < 0.42 ? (hash(g.x, g.y, 2) < 0.15 ? 'q' : 'p') : 'b') : ch),
  'dots-soft': (ch, g) => (ch === 's' ? 's' : BODY.includes(ch) && hash(g.x, g.y, 3) < 0.18 ? 's' : ch),
  dorsal: (ch, g) => (BODY.includes(ch) && g.top ? 'p' : ch === 's' ? 'b' : ch),
  smoky: (ch) => (ch === 's' ? 'b' : ch),
  lilly: (ch, g) =>
  {
    if (ch === 'l') return 'w';
    if (!BODY.includes(ch)) return ch;
    if (g.bottom && !g.head) return 'w';
    if (g.top && !g.head && g.x % 3 !== 0) return 'w';

    return ch;
  },
  pied: (ch, g) =>
  {
    if (!BODY.includes(ch) && ch !== 'l' && ch !== 't') return ch;

    return hash(Math.floor(g.x / 3), Math.floor(g.y / 2), 4) < 0.6 ? 'w' : ch === 's' ? 'b' : ch;
  },
  pixel: (ch, g) =>
  {
    if (!BODY.includes(ch)) return ch;
    const r = hash(g.x, g.y, 5);

    return (g.x + g.y) % 2 ? (r < 0.5 ? 'p' : 'b') : (r < 0.3 ? 'q' : 'b');
  }
};

// 모양에 모프 무늬를 덮은 새 글자 배열
function paint (rows, pat)
{
  if (!pat.length) return rows;

  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const at = (x, y) => (y >= 0 && y < h ? rows[y][x] || '.' : '.');
  const eyeX = rows.reduce((a, r) => (r.indexOf('k') >= 0 ? r.indexOf('k') : a), w);

  return rows.map((r, y) => [ ...r ].map((ch, x) =>
  {
    const g = {
      x, y,
      top: !BODY.includes(at(x, y - 1)) && at(x, y - 1) !== 'k',
      bottom: !BODY.includes(at(x, y + 1)) && at(x, y + 1) !== 'l',
      head: x >= eyeX - 1
    };

    return pat.reduce((c, f) => PATTERNS[f](c, g), ch);
  }).join(''));
}

// 그림 키
export const heroKey = (morph, stage, frog, f) => `hero-${morph}-${stage}-${frog}-${f}`;
export const heroIconKey = (morph, stage, frog) => `heroicon-${morph}-${stage}-${frog}`;
export const morphKey = (morph) => `morph-${morph}`;
export const morphSilKey = (morph) => `morphsil-${morph}`;

const SIL = Object.fromEntries([ ...'bslctdkpqw' ].map((c) => [ c, '#05030a' ]));

export function registerMorphTextures (scene)
{
  const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

  for (const m of MORPHS.morphs)
  {
    const L = LOOK[m.id] || LOOK.normal;

    STAGE_ROWS.forEach((base, st) =>
    {
      for (const frog of [ 0, 1 ])
      {
        const r = paint(frog ? noTail(base) : base, L.pat);

        add(heroKey(m.id, st, frog, 0), sprite(r, L.p, 2));
        add(heroKey(m.id, st, frog, 1), sprite(legs2(r), L.p, 2));
        add(heroIconKey(m.id, st, frog), sprite(r, L.p, 3));
      }
    });

    const adult = paint(SPRITES.GECKO, L.pat);

    add(morphKey(m.id), sprite(adult, L.p, 4));
    add(morphSilKey(m.id), sprite(SPRITES.GECKO, SIL, 4));
  }
}
