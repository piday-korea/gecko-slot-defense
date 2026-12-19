// 디펜스 전투 규칙: 웨이브·곤충·둥지·보조 딜러·크레 공격·스킬·사냥 보너스·판 정산.
// v4 프로토타입(prototype/gecko-slot-defense-v4-landscape.html)의 전투 코드와 같은 규칙이다.
// 화면 그리기는 하지 않는다. 연출(알림 글자·소리·번쩍임 등)은 씬이 넘겨 준 hooks로 부탁한다.
// 숫자는 전부 src/data/*.json에서 읽는다. 좌표는 v4와 같은 224×126 전장 좌표.
import ENEMIES from '../../data/enemies.json';
import WAVES from '../../data/waves.json';
import DEALERS from '../../data/dealers.json';
import SKILLS from '../../data/skills.json';
import BATTLE from '../../data/battle.json';
import { SLOT, setEggWeightMult } from '../slot/slotLogic';
import { sfx, skillSfx, dealerAttackSfx } from '../audio/sfx';
import { SV, saveSV, addExp, stageName } from '../save';
import { grantAdultGift, recordBest } from '../morph/morphLogic';
import { totals as colTotals, claimFor, pctStr } from '../morph/collection';
import NEST from '../../data/nest.json';
import { stageById, endlessBossPool } from './stageLogic';
import { endlessOpen, endlessBest, endlessHpMult, endlessSf, recordEndless } from './endlessLogic';
import { buildQueue, buildDailyQueue } from './waveLogic';
import DAILY from '../../data/daily.json';
import { addRunProgress, bossReward, useBossTry } from '../daily/dailyLogic';
import { buffTotals, rollStar2Dealer, takeBuffs, STAR2_STAR, MIN_SKILL_CD } from '../feed/feedLogic';
import { dealerOpts, skillOpts, skillOpen, maxSkillSlots, GOLD_LEVELS, RAINBOW_LEVELS } from '../slot/upgradeLogic';
import { josa } from '../josa';
import { forestTotals, boostFeed, eggWeightMult } from '../forest/forestLogic';

// 전장 좌표 (v4와 같음): 전장 크기, 땅 높이, 줄 3개, 배치 칸 3열, 크레 위치, 둥지 앞, 곤충 나오는 곳
export const FW = 224;
export const FH = 126;
export const LANE = [ 86, 104, 122 ];
export const COLX = [ 22, 42, 62 ];
export const HXC = 86;
export const FRONT = 102;
const SPAWNX = 218;

export const DL = DEALERS.dealers;
export const SK = SKILLS.skills;
export const EN = ENEMIES;
const ER = ENEMIES.rules;
// 벌레 키 목록 (설명·규칙 항목은 빼고, 적어 둔 순서대로)
export const BUG_IDS = Object.keys(ENEMIES).filter((k) => ENEMIES[k] && ENEMIES[k].hp);
const SYN = DEALERS.synergy;
const DRAGON = BATTLE.dragon; // 하늘의 용 (기획서 10.19)

export const speciesName = (id) =>
{
    for (const f in SLOT.summon)
    {
        const s = SLOT.summon[f].find((x) => x.id === id);

        if (s) return s.name;
    }

    return id;
};

// 비중대로 하나 뽑기 (table[k]가 숫자이거나 weight를 가진 객체)
function wpick (table)
{
    const w = (k) => (typeof table[k] === 'number' ? table[k] : table[k].weight);
    let tot = 0;

    for (const k in table) tot += w(k);

    let r = Math.random() * tot;

    for (const k in table)
    {
        r -= w(k);
        if (r < 0) return k;
    }

    return Object.keys(table)[0];
}

// 뉴칼레도니아 시너지 배수 (종류 수 n, 크레 포함)
export const ncHeroMult = (n) => (n >= 4 ? SYN.ncHero4 : n >= 3 ? SYN.ncHero3 : n >= 2 ? SYN.ncHero2 : 1);
export const ncDealerMult = (n) => (n >= 4 ? SYN.ncDealer4 : n >= 3 ? SYN.ncDealer3 : 1);

// 가고일 붙잡기 대기시간 (★에 따라)
export const grabCooldown = (D, star) => D.grab.cooldown + D.grab.cooldownPerStar * (star - 1);

const pctOf = (m) => Math.round((m - 1) * 100);
const fix = (v) => (Math.round(v * 10) / 10).toString();

// 딜러 한 마리의 능력치. SY = 지금 시너지(없으면 시너지 없이 = 도감), dealerSpd = 먹이 버프, colDealer = 수집 보너스
export function dealerStats (d, SY, dealerSpd = 0, colDealer = 0)
{
    const D = DL[d.t];
    const star = DEALERS.starMult[d.star - 1];
    let dmg = D.dmg * star * (1 + colDealer);
    let rate = D.rate / (1 + dealerSpd);

    if (SY)
    {
        dmg *= SY.famM(D.family) * (D.origin === 'nc' ? ncDealerMult(SY.nc) : 1) * (SY.af ? SYN.afDamage : 1);
        if (SY.au) rate /= SYN.auAttackSpeed;
    }

    if (D.ramp) rate /= 1 + (d.ramp || 0);

    const sp = [];

    if (D.wall) sp.push(`웨이브마다 둥지 보호막 ${Math.round(DEALERS.wallPerStar * star)}`);
    if (D.grab) sp.push(`붙잡기: ${grabCooldown(D, d.star)}초마다 가까운 적을 ${D.grab.seconds}초 멈춤`);
    if (D.guardPerStar) sp.push(`둥지 피해 -${Math.round(D.guardPerStar * d.star * 100)}% (★마다 -${Math.round(D.guardPerStar * 100)}%)`);
    if (D.family === 'lz') sp.push(`둥지 피해 -${Math.round(SYN.lizardGuardPerStar * d.star * 100)}% (★마다 -${Math.round(SYN.lizardGuardPerStar * 100)}%)`);
    if (D.bossMult) sp.push(`보스에게 피해 +${pctOf(D.bossMult)}%`);
    if (D.armorPierce) sp.push('갑옷 무시');
    if (D.ramp) sp.push(`같은 적을 계속 쏘면 공격 속도 최대 +${Math.round(D.ramp.max * 100)}%${d.ramp ? ` (지금 +${Math.round(d.ramp * 100)}%)` : ''}`);
    if (D.melee) sp.push('근접 공격');
    if (D.snipe) sp.push('체력이 가장 많은 적 저격');
    if (D.poison) sp.push(`독 초당 ${fix(D.poison * star)} (${DEALERS.poisonSeconds}초)`);
    if (D.splash) sp.push('주변 범위 피해');
    if (D.stun) sp.push(`기절 ${D.stun}초`);
    if (D.slow) sp.push('맞은 적 느리게');

    return { dmg, rate, range: D.range, special: sp };
}

// 화면용 시너지 목록. 켜진 것(on)과 하나만 더 있으면 켜지는 것(near)만.
// { id, icon(텍스처), label, count, need, on, near, text(효과), next(하나 더 놓으면 효과) }
export function synergyList (SY)
{
    const out = [];
    const pct = pctOf;

    if (!SY) return out;

    // 뉴칼레도니아 (크레 포함 종류 수)
    const nc = SY.nc;
    const ncText = (n) => (n >= 4
        ? `크레 +${pct(SYN.ncHero4)}% · 딜러 +${pct(SYN.ncDealer4)}% · 스킬 대기 -${Math.round((1 - SYN.ncSkillCooldown4) * 100)}%`
        : n >= 3 ? `크레 +${pct(SYN.ncHero3)}% · 딜러 +${pct(SYN.ncDealer3)}%` : `크레 +${pct(SYN.ncHero2)}%`);

    if (nc >= 2) out.push({ id: 'nc', icon: 'rep-gar', label: '뉴칼레도니아', count: nc, need: Math.min(4, nc + 1), on: true, near: nc < 4, text: ncText(nc), next: nc < 4 ? ncText(nc + 1) : '' });
    else out.push({ id: 'nc', icon: 'rep-gar', label: '뉴칼레도니아', count: nc, need: 2, on: false, near: true, text: '', next: ncText(2) });

    // 다른 출신지 (서로 다른 종류 수)
    const ORG = {
        au: `딜러 공격 속도 +${pct(SYN.auAttackSpeed)}%`,
        af: `딜러 피해 +${pct(SYN.afDamage)}%`,
        am: `처치 골드 +${SYN.amKillGold}`,
        as: `스킬 대기 -${Math.round((1 - SYN.asSkillCooldown) * 100)}%`
    };
    const need = SYN.originNeeded;

    for (const o in ORG)
    {
        const n = SY.org[o] || 0;
        const icon = 'rep-' + (Object.keys(DL).find((k) => DL[k].origin === o));

        if (n >= need) out.push({ id: o, icon, label: DEALERS.origins[o], count: n, need, on: true, near: false, text: ORG[o], next: '' });
        else if (n === need - 1) out.push({ id: o, icon, label: DEALERS.origins[o], count: n, need, on: false, near: true, text: '', next: ORG[o] });
    }

    // 계열 (같은 계열 마리 수): 2마리 / 4마리
    for (const f in DEALERS.families)
    {
        const n = SY.fam[f] || 0;
        const icon = 'sym-' + f;
        const t2 = `${DEALERS.families[f]} 피해 +${pct(SYN.family2)}%`;
        const t4 = `${DEALERS.families[f]} 피해 +${pct(SYN.family4)}%`;

        if (n >= 4) out.push({ id: f, icon, label: DEALERS.families[f], count: n, need: 4, on: true, near: false, text: t4, next: '' });
        else if (n >= 2) out.push({ id: f, icon, label: DEALERS.families[f], count: n, need: 4, on: true, near: n === 3, text: t2, next: n === 3 ? t4 : '' });
        else if (n === 1) out.push({ id: f, icon, label: DEALERS.families[f], count: n, need: 2, on: false, near: true, text: '', next: t2 });
    }

    // 둥지 보호 (도마뱀·가고일)
    if (SY.guard > 0) out.push({ id: 'guard', icon: 'rep-bea', label: '둥지 보호', count: Math.round(SY.guard * 100), need: Math.round(SYN.maxGuard * 100), on: true, near: false, text: `둥지 피해 -${Math.round(SY.guard * 100)}%`, next: '', pct: true });

    // 켜진 것 먼저
    return out.filter((x) => x.on || x.near).sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0));
}

export const cx = (e) => e.x + e.w / 2;
export const cy = (e) => e.y - e.h / 2;

export class Battle
{
    // hooks: banner(t), flash(color, alpha), shake(field), jackpot(label), combo(label) 시너지 완성 연출, openReplace(k, lv),
    //        onEnd(result), size(bugKey) → {w, h}, bugColor(bugKey), autoCast(i) 스킬 i를 자동으로 썼을 때,
    //        endlessChoice() 마지막 웨이브를 깼고 무한 모드가 열려 있을 때 "정산하기 / 계속 버티기" 창
    constructor (hooks)
    {
        this.h = hooks;
        this.S = null;
        this.SY = null;
        this.col = colTotals();
    }

    // ---------- 판 시작 ----------
    // 새 판. prep = 출발 준비로 산 것 { gold, nest, sf } (더해 줄 양, 없으면 0)
    // buffs = 먹이주기 버프 id 목록 (이번 판에만, feed/feedLogic.js). 합계는 S.buff에 두고 전투 곳곳에서 읽는다
    // stage = 이번 판 스테이지 id (벌레·체력 배수·밤 주기·무한 모드 해금·기록에 씀, stages.json)
    // daily = 일일 보스 사냥이면 { boss 보스 키, big 큰 보스 자리인지, name } (기획서 10.8): 웨이브 daily.json boss.waves개, 시작 골드 boss.startGold
    newRun (prep = {}, buffs = [], stage = 'forest', daily = null)
    {
        const old = this.S;
        // 뉴칼레도니아 숲 서식 버프 (기획서 10.21): 본게임·무한 모드·일일 보스 모두. 판 안에서는 바뀌지 않음
        const F = forestTotals();
        // 먹이 버프 합계 (프라푸치노 숲 버프가 있으면 효과를 키움)
        const B = boostFeed(buffTotals(buffs), F);
        const UD = dealerOpts(); // 슬롯 강화: 딜러 슬롯 레벨 (시작 무료 스핀)
        const US = skillOpts(); // 슬롯 강화: 스킬 슬롯 레벨 (시작 슈퍼푸드)

        this.S = {
            gold: (daily ? DAILY.boss.startGold : SLOT.startGold + (prep.gold || 0) + B.startGold) + F.startGold,
            sf: BATTLE.startSuperfood + (prep.sf || 0) + US.startSf, nest: BATTLE.nestHp + (prep.nest || 0) + B.nestHp + F.nestHp,
            buff: B, buffIds: buffs.slice(), freeCards: B.freeCard,
            forest: F, goldFrac: 0, // forest = 숲 버프 합계, goldFrac = 처치 골드 숲 버프의 소수점 모음(1이 되면 골드로)
            barrier: 0, wave: 0, active: false,
            queue: [], spawnT: 0, breakT: -1, en: [], dl: [], sk: [], pr: [], kills: 0, bossKills: 0, food: 0,
            speed: old ? old.speed : BATTLE.speeds[0], paused: false, over: false, frog: false, pending: null, sel: null,
            heroCd: 0, fx: [], fl: [], spins: 0, t: 0, sq: 0, jump: null, decoy: 0, chewT: 0, awakeT: 0,
            kids: [], fire: null, // 알 낳기 새끼 크레들, 파이어업 { t 남은 초, T 전체 초, spd 공격 속도 증가 }
            maxSk: maxSkillSlots(), // 스킬 칸 수 (스킬 슬롯 Lv10이면 +1)
            fs: B.freeSpins + UD.startFreeSpins, fsMult: 1, fsGold: 0, egg: null, nc4: false, // egg = 알 보너스 진행(있으면 전투 멈춤, scenes/eggScreen.js)
            stage, endless: false, choosing: false, // 무한 모드 중인지, "정산하기 / 계속 버티기"를 고르는 중인지
            daily, lastWave: daily ? DAILY.boss.waves : WAVES.totalWaves, // 일일 보스 정보, 마지막 웨이브
            rolls: 0, merges: 0, casts: 0, // 일일 미션용: 슬롯 돌린 수(무료 포함), 합체 수, 스킬 쓴 수
            miss: 0, // 꽝 보정: 딜러가 안 나온 유료 스핀이 몇 번 이어졌는지 (slot.json pity)
            dragon: null, dragonUsed: false, // 하늘의 용 { pow 초당 세기, cd 다음 브레스까지, hold 합체 연출 중(브레스 멈춤) }, 이번 판에 합체했는지(한 판 1회)
            wavesDone: 0, // 곤충을 다 막아 실제로 끝낸 웨이브 수 (일일 보스 보상은 이것으로 정함)
            // 판을 "쓴 것"으로 확정했는지 (첫 웨이브 시작 또는 판 끝). 그 전에는 먹이 버프·출발 준비 둥지 골드·일일 보스 횟수를 아직 쓰지 않은 상태
            committed: false, prepCost: 0, // prepCost = 출발 준비로 낼 둥지 골드 (Game.startRun이 채움)
            // 광고 부활(기획서 10.23): downed = 둥지가 무너져 "부활할까요?"를 묻는 중(전투 멈춤), revives = 이번 판에 부활한 수
            downed: false, revives: 0
        };

        this.S.nestStart = this.S.nest; // 판을 시작할 때 둥지 체력 (부활 체력의 기준)

        // 먹이 버프: 판 시작 때 랜덤 ★2 딜러를 빈 칸에 놓는다
        for (let i = 0; i < B.star2; i++) this.placeBuffDealer();

        this.SY = this.synergy();
        this.col = colTotals(); // 모프 수집 보너스 합계 (판 안에서는 바뀌지 않음)
        setEggWeightMult(eggWeightMult(F)); // 숲 버프(알비노): 알 심볼 비중

        return this.S;
    }

    // 먹이 버프 ★2 딜러 하나를 빈 칸(무작위)에 놓기. 칸이 없으면 놓지 않음
    placeBuffDealer ()
    {
        const S = this.S;
        const free = [];

        for (let c = 0; c < COLX.length; c++) for (let r = 0; r < LANE.length; r++) if (!this.occ(c, r)) free.push([ c, r ]);
        if (!free.length) return;

        const [ c, r ] = free[Math.floor(Math.random() * free.length)];

        S.pending = { t: rollStar2Dealer(), star: STAR2_STAR };
        this.place(c, r);
    }

    isNight ()
    {
        return this.S.wave > 0 && this.S.wave % stageById(this.S.stage).nightEvery === 0;
    }

    // 시너지 계산 (계열 수, 출신지 종류 수, 둥지 보호: 도마뱀 ★마다 + 가고일 ★마다)
    synergy ()
    {
        const fam = {};
        const org = {};
        let guard = 0;

        for (const d of this.S.dl)
        {
            const D = DL[d.t];

            fam[D.family] = (fam[D.family] || 0) + 1;
            (org[D.origin] = org[D.origin] || new Set()).add(d.t);
            if (D.family === 'lz') guard += SYN.lizardGuardPerStar * d.star;
            if (D.guardPerStar) guard += D.guardPerStar * d.star;
        }

        const oc = (o) => (org[o] ? org[o].size : 0) + (o === 'nc' ? 1 : 0);
        const need2 = SYN.originNeeded;

        return {
            fam,
            org: { nc: oc('nc'), au: oc('au'), af: oc('af'), am: oc('am'), as: oc('as') },
            nc: oc('nc'),
            au: oc('au') >= need2,
            af: oc('af') >= need2,
            am: oc('am') >= need2,
            as: oc('as') >= need2,
            guard: Math.min(SYN.maxGuard, guard),
            famM: (f) => ((fam[f] || 0) >= 4 ? SYN.family4 : (fam[f] || 0) >= 2 ? SYN.family2 : 1)
        };
    }

    // 크레 공격 배수: 레벨, 영구 보너스(예전 누적 보너스 + 모프 수집 보너스, 서로 더함), 뉴칼레도니아 시너지, 밤의 사냥꾼, 각성
    heroMult ()
    {
        const S = this.S;
        const SY = this.SY;
        let m = (1 + SV.lv * BATTLE.hero.perLevel) * (1 + (SV.bonus || 0) + this.col.atk) * ncHeroMult(SY.nc);
        const n = S.sk.find((s) => s.k === 'night');

        if (n && this.isNight()) m *= 1 + SK.night.bonusPerLevel * n.lv;
        if (S.awakeT > 0) m *= BATTLE.awake.mult;
        m *= 1 + S.buff.heroAtk; // 먹이 버프

        return m;
    }

    // 딜러 한 마리의 지금 능력치 (정보 창·도감이 같이 씀). d = { t, star } (+ 보드 위면 ramp)
    // 반환: { dmg 한 방 피해(★·시너지·수집 보너스 포함), rate 공격 간격(초), range, special: [특수 능력 글자] }
    dealerStats (d)
    {
        const st = dealerStats(d, this.S ? this.SY : null, this.S ? this.S.buff.dealerSpd : 0, this.col.dealer);

        // 파이어업 중: 공격 속도 증가 (먹이 버프·시너지와 곱해짐)
        if (this.S && this.S.fire) st.rate /= 1 + this.S.fire.spd;

        // 숲 버프: 딜러 공격력(슈퍼달마시안)·공격 속도(카푸치노), 곱하기
        if (this.S && this.S.forest)
        {
            st.dmg *= 1 + this.S.forest.dealerAtk;
            st.rate /= 1 + this.S.forest.dealerSpd;
        }

        return st;
    }

    // 화면용 시너지 목록 (켜진 것 + 하나만 더 있으면 켜지는 것)
    synergyList ()
    {
        return synergyList(this.SY);
    }

    foodOf (d)
    {
        return DL[d.t].food * DEALERS.foodMult[d.star - 1];
    }

    // ---------- 웨이브 ----------
    buildWave (w)
    {
        // 스테이지 벌레·체력 배수(stages.json hpMult). 무한 모드: 웨이브마다 곱으로 더 늘어나고(마지막 웨이브까지는 1), 처음 깬 스테이지 보스가 섞임
        const stage = stageById(this.S.stage);

        if (this.S.daily) return buildDailyQueue(w, WAVES, EN, DAILY.boss, { stage, boss: this.S.daily.boss, big: this.S.daily.big });

        const bossPool = w > WAVES.totalWaves ? endlessBossPool(stage.id) : null;

        return buildQueue(w, WAVES, EN, { em: endlessHpMult(w), stage, bossPool, goldBugAdd: this.S.forest ? this.S.forest.goldBug : 0 });
    }

    // 웨이브 줄에서 하나 꺼내 내보내기. 떼(swarm)로 오는 벌레는 같은 줄에 여러 마리
    spawn (o)
    {
        const T = EN[o.t];
        const lane = T.boss ? 1 : Math.floor(Math.random() * 3);
        const n = T.swarm || 1;

        for (let i = 0; i < n; i++) this.spawnAt(o.t, o.m, o.mm || o.m, SPAWNX + i * 6, lane);

        if (T.boss) { this.h.banner('보스 ' + T.name + ' 등장!'); sfx.bossWarn(); }
        else if (T.runsAway) this.h.banner(T.name + '!');
    }

    // 벌레 한 마리 만들기. x = 가운데 위치, m = 체력 배수, mm = 그 웨이브 잡몹 체력 배수(보스가 부르는 벌레에 씀)
    // o.child = 갈라져 나온 쪽(슈퍼푸드·보스 처치 수 없음, 다시 안 갈라짐), o.hp = 처음 체력(없으면 최대)
    spawnAt (t, m, mm, x, lane, o = {})
    {
        const S = this.S;
        const T = EN[t];
        const sz = this.h.size(t);
        const max = T.hp * m;
        const e = {
            t, hp: o.hp || max, max, m, mm, lane, x: Math.min(SPAWNX, x) - sz.w / 2, w: sz.w, h: sz.h, y: LANE[lane] + (T.boss ? 2 : 0) + (o.dy || 0),
            spd: T.speed * (0.9 + Math.random() * 0.2), slowT: 0, stunT: 0, grabT: 0, grabMax: 0, grabImmune: 0, grabBy: null, poi: null,
            g: T.gold + Math.floor(S.wave / WAVES.killGoldEvery), drop: o.child ? 0 : T.drop || 0, boss: !!T.boss, child: !!o.child, chew: T.chew || 0,
            wob: Math.random() * 6, stopX: FRONT + Math.random() * 8,
            // 특수 능력 타이머: 점프(hopT 다음 점프까지, air 공중에 남은 시간), 돌진, 소환, 거미줄
            hopT: T.hop ? T.hop.every * (0.6 + Math.random() * 0.4) : 0, air: 0, airT: 0,
            chargeT: 0, charged: false, split: !!o.child, revived: false,
            sumT: T.summon ? T.summon.every : 0, webT: T.web ? T.web.every : 0
        };

        S.en.push(e);

        // 벌레 도감: 처음 만난 벌레면 기록하고 화면 위에 안내 한 번
        if (!(t in SV.seenBug))
        {
            SV.seenBug[t] = 0;
            saveSV();
            if (this.h.newBug) this.h.newBug(t);
        }

        return e;
    }

    wallMax ()
    {
        return this.S.dl.filter((d) => DL[d.t].wall).reduce((a, d) => a + DEALERS.wallPerStar * DEALERS.starMult[d.star - 1], 0);
    }

    startWave ()
    {
        const S = this.S;

        if (S.active || S.over || S.choosing) return;
        // 일일 보스: 마지막 웨이브(3/3)를 넘기지 않고, 남은 곤충이 있으면 다음 웨이브로 넘기지 않는다
        if (S.daily && (S.wave >= S.lastWave || S.queue.length || S.en.length)) return;

        // 곤충 줄을 먼저 만들고 나서 웨이브 숫자를 올린다. 줄이 비면(만들 수 없으면) 시작하지 않는다
        // (예전에는 줄 만들기가 실패해도 숫자만 오르고 곤충이 안 나왔음)
        const q = this.buildWave(S.wave + 1);

        if (!q.length) return;
        S.wave++;
        sfx.wave();
        S.queue = q;
        S.active = true;
        S.spawnT = 0;
        S.breakT = -1;
        S.barrier = this.wallMax();
        this.commitRun(); // 첫 웨이브: 이제 이 판을 쓴 것으로 확정
        this.h.banner((S.endless ? '무한 · ' : '') + (this.isNight() ? `밤 · 웨이브 ${S.wave}` : `웨이브 ${S.wave}`));
    }

    // 판 확정 (한 번만): 먹이 버프를 비우고, 출발 준비 둥지 골드를 내고, 일일 보스 도전 횟수를 쓴다.
    // 첫 웨이브가 시작될 때 부른다. 그 전에 새로고침하거나 창을 닫으면 아무것도 쓰지 않은 채로 남는다(돌려받는 것과 같음).
    // 첫 웨이브 전에 [판 끝내기]로 정산해도 여기서 확정한다(정산을 받았으니).
    commitRun ()
    {
        const S = this.S;

        if (!S || S.committed) return;
        S.committed = true;

        if (S.daily) useBossTry(); // 일일 보스: 도전 횟수 1 + 미션 진행 (저장 포함)
        else if (S.buffIds.length) takeBuffs(); // 일반 판: 둥지에서 받은 먹이 버프를 이번 판에 썼음

        if (S.prepCost > 0) SV.nestGold = Math.max(0, SV.nestGold - S.prepCost);
        saveSV();
    }

    // ---------- 판 도중 떠나기 ----------
    // 판 도중에 페이지를 떠나면(새로고침·창 닫기·앱 전환) 지금까지의 판 기록을 저장해 둔다.
    // 다음에 게임을 켜면 settleLeftRun()이 이 기록으로 정산한다. 판이 정상으로 끝나면 endRun이 지운다.
    // 첫 웨이브 전(아직 확정 안 됨)이나 이미 끝난 판은 남기지 않는다.
    saveLeftRun ()
    {
        const S = this.S;

        if (!S || !S.committed || S.over) return;

        SV.leftRun = {
            stage: S.stage, daily: S.daily, lastWave: S.lastWave, rewardMult: this.rewardMult || 1,
            wave: S.wave, active: S.active, endless: S.endless, choosing: S.choosing, wavesDone: S.wavesDone,
            kills: S.kills, bossKills: S.bossKills, food: S.food, nest: S.nest,
            dl: S.dl.map((d) => ({ t: d.t, star: d.star })), sk: S.sk.map((x) => ({ k: x.k, lv: x.lv })),
            expBonus: S.buff.expBonus || 0, rolls: S.rolls, merges: S.merges, casts: S.casts
        };
        saveSV();
    }

    waveDone ()
    {
        const S = this.S;
        const b = Math.round(WAVES.clearGoldBase + S.wave * WAVES.clearGoldPerWave);

        S.active = false;
        S.wavesDone++;
        S.gold += b;
        this.saveLeftRun(); // 웨이브마다 판 기록을 남겨 둔다 (앱이 갑자기 꺼져도 여기까지는 정산). 판이 끝나면 endRun이 지움
        // 일일 보스: 마지막 웨이브를 버티면 바로 정산
        if (S.daily && S.wave >= S.lastWave) return this.endRun(true);

        if (S.wave === WAVES.totalWaves && !S.endless)
        {
            // 첫 클리어 기록은 그 자리에서 저장 (무한 모드 해금)
            SV.cleared[S.stage] = true;
            saveSV();
            if (!endlessOpen(S.stage)) return this.endRun(true);

            // 무한 모드: "정산하기 / 계속 버티기"를 고를 때까지 멈춤
            S.choosing = true;
            this.h.endlessChoice();

            return;
        }

        S.breakT = WAVES.breakSeconds;
        this.h.waveClear(S.wave, b);
    }

    // ---------- 전투 ----------
    front ()
    {
        return this.S.en.reduce((b, e) => (!e.dead && (!b || e.x < b.x) ? e : b), null);
    }

    // 사거리 안 가장 앞 적. noFly = 근접 딜러라 날아다니는 벌레(말벌 등)는 못 때림
    target (x, r, noFly)
    {
        let b = null;

        for (const e of this.S.en) if (!e.dead && e.x - x <= r && !(noFly && EN[e.t].fly) && (!b || e.x < b.x)) b = e;

        return b;
    }

    // o.goldX = 처치 골드 배수, o.pierce = 갑옷 무시(토케이)
    hit (e, dmg, o)
    {
        const S = this.S;
        const T = EN[e.t];

        o = o || {};
        if (e.dead) return;

        // 꼽등이: 점프 중 무적
        if (e.air > 0 && T.hop && T.hop.invuln)
        {
            if (S.fl.length < 40 && Math.random() < 0.3) S.fl.push({ x: cx(e), y: e.y - e.h - 4, txt: '휙!', c: '#cfe8ff', t: 0.5 });

            return;
        }

        dmg *= this.forestDmg(e); // 숲 버프: 보스 피해(세이블)·일일 보스 피해(릴리초초)

        // 갑옷: 한 방마다 피해를 줄임 (적어도 armorMin)
        if (T.armor && !o.pierce) dmg = Math.max(Math.min(dmg, ER.armorMin), dmg - T.armor);

        e.hp -= dmg;
        e.hurt = 0.08;
        if (dmg >= 8 && S.fl.length < 40) S.fl.push({ x: cx(e), y: e.y - e.h, txt: Math.round(dmg), c: T.armor && !o.pierce ? '#c8ccd6' : '#ffffff', t: 0.6 });
        if (e.hp <= 0) return this.die(e, o);

        this.hurtSpecial(e);
    }

    // 숲 버프 피해 배수: 보스에게(세이블) × 일일 보스 사냥에서(릴리초초)
    forestDmg (e)
    {
        const F = this.S.forest;

        if (!F) return 1;

        return (e.boss ? 1 + F.bossDmg : 1) * (this.S.daily ? 1 + F.dailyDmg : 1);
    }

    // 체력이 줄었을 때 특수 능력: 장수풍뎅이 돌진, 대왕 지네 분열
    hurtSpecial (e)
    {
        const S = this.S;
        const T = EN[e.t];

        if (T.charge && !e.charged && e.hp <= e.max * T.charge.below)
        {
            e.charged = true;
            e.chargeT = T.charge.seconds;
            S.fl.push({ x: cx(e), y: e.y - e.h - 6, txt: '돌진!', c: '#ff6b5a', t: 1 });
            this.h.banner(T.name + ' 돌진!');
            this.h.shake(true);
        }

        if (T.split && !e.split && e.hp <= e.max * T.split.at)
        {
            e.split = true;
            e.hp = Math.min(e.hp, e.max * T.split.each);
            const c = this.spawnAt(e.t, e.m, e.mm, cx(e) + e.w * 0.6, e.lane, { child: true, hp: e.max * T.split.each, dy: -3 });

            c.stopX = e.stopX + 6;
            S.fx.push({ k: 'ring', x: cx(e), y: cy(e), r: 14, c: '#ffd23f', t: 0.4, T: 0.4 });
            S.fl.push({ x: cx(e), y: e.y - e.h - 6, txt: '갈라졌다!', c: '#ffd23f', t: 1 });
            this.h.banner(`${josa(T.name, '가')} 둘로 갈라졌어요!`);
        }
    }

    // 체력이 0이 됨: 바퀴벌레는 한 번 확률로 되살아남, 아니면 처치
    die (e, o)
    {
        const S = this.S;
        const T = EN[e.t];

        if (T.revive && !e.revived && Math.random() < T.revive.chance)
        {
            e.revived = true;
            e.hp = e.max * T.revive.hp;
            e.poi = null;
            S.fl.push({ x: cx(e), y: e.y - e.h - 4, txt: '되살아남!', c: '#ff8fc0', t: 0.9 });
            S.fx.push({ k: 'ring', x: cx(e), y: cy(e), r: 8, c: '#ff8fc0', t: 0.3, T: 0.3 });

            return;
        }

        e.dead = 1;
        this.kill(e, o || {});
    }

    kill (e, o)
    {
        const S = this.S;
        let g = (e.g + (this.SY.am ? SYN.amKillGold : 0)) * (o.goldX || 1);

        // 숲 버프(파이드): 처치 골드 +%. 소수점은 모아 두었다가 1이 넘으면 그만큼 더 줌
        if (S.forest && S.forest.killGold)
        {
            S.goldFrac = (S.goldFrac || 0) + g * S.forest.killGold;
            const extra = Math.floor(S.goldFrac);

            S.goldFrac -= extra;
            g += extra;
        }

        S.gold += g;
        S.kills++;
        if (e.boss && !e.child) S.bossKills++;
        SV.seenBug[e.t] = (SV.seenBug[e.t] || 0) + 1; // 벌레 도감: 잡은 수 (판이 끝날 때 저장)
        S.fl.push({ x: cx(e) + 4, y: e.y - 4, txt: '+' + g, c: '#ffc02e', t: 0.8 });
        sfx.coin();
        if (e.boss && !e.child) sfx.bossDown();
        else sfx.kill();

        S.fx.push({ k: 'die', b: e.t, x: e.x, y: e.y, t: 0.4, T: 0.4 }); // 죽는 그림 2칸(화면 연출만)

        for (let i = 0; i < 6; i++)
        {
            S.fx.push({ k: 'px', x: cx(e), y: cy(e), vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 60, c: this.h.bugColor(e.t), t: 0.5, T: 0.5 });
        }

        if (e.drop)
        {
            // 스킬 카드(판 안 슈퍼푸드)는 skills.json cardMax장까지만 모인다. 넘친 장수는 먹이로 (#45)
            const got = Math.max(0, Math.min(e.drop, SKILLS.cardMax - S.sf));
            const over = e.drop - got;

            S.sf += got;
            sfx.superfood();
            if (over > 0)
            {
                S.food += over * SKILLS.cardOverFood;
                S.fl.push({ x: cx(e), y: e.y - e.h - 8, txt: `먹이+${over * SKILLS.cardOverFood}`, c: '#ff8fc0', t: 1.4 });
                this.h.banner(`카드가 가득 찼어요 (최대 ${SKILLS.cardMax}장) · 넘친 카드는 먹이 +${over * SKILLS.cardOverFood}`);
            }
            else
            {
                S.fl.push({ x: cx(e), y: e.y - e.h - 8, txt: '슈퍼푸드+' + got, c: '#ff8fc0', t: 1.4 });
                this.h.banner(S.sf >= SKILLS.cardMax
                    ? `슈퍼푸드 +${got} · 카드가 가득 찼어요 (${SKILLS.cardMax}장) · 스킬 카드를 열어 주세요`
                    : `슈퍼푸드 +${got} · 스킬 카드를 열어요`);
            }
        }
    }

    effects (e, p)
    {
        const S = this.S;

        if (p.slow) e.slowT = DEALERS.slowSeconds;
        if (p.poison) e.poi = { dps: p.poison, t: DEALERS.poisonSeconds };
        if (p.stun) e.stunT = Math.max(e.stunT, p.stun);

        if (p.splash)
        {
            S.fx.push({ k: 'ring', x: cx(e), y: cy(e), r: p.splash, c: p.c || '#ffffff', t: 0.3, T: 0.3 });
            for (const o of [ ...S.en ]) if (o !== e && Math.abs(cx(o) - cx(e)) < p.splash) this.hit(o, p.dmg * DEALERS.splashDamageRatio, { pierce: p.pierce });
        }

        this.hit(e, p.dmg, { pierce: p.pierce });
    }

    // 벌레 특수 능력 타이머 (멈춤·붙잡힘이 아닐 때만): 점프, 돌진 시간, 소환, 거미줄
    bugSpecial (e, dt)
    {
        const S = this.S;
        const T = EN[e.t];

        if (e.chargeT > 0) e.chargeT -= dt;

        if (T.hop && e.air <= 0 && e.x > e.stopX + 4)
        {
            e.hopT -= dt;
            if (e.hopT <= 0)
            {
                e.hopT = T.hop.every;
                e.air = e.airT = T.hop.air;
            }
        }

        if (T.summon)
        {
            e.sumT -= dt;
            if (e.sumT <= 0)
            {
                const U = T.summon;

                e.sumT = U.every;
                for (let i = 0; i < U.count; i++) this.spawnAt(U.bug, e.mm, e.mm, cx(e) + 4 + i * 5, i % 3);
                S.fx.push({ k: 'ring', x: cx(e), y: cy(e), r: 18, c: '#ffb13b', t: 0.4, T: 0.4 });
                this.h.banner(`${josa(T.name, '가')} ${josa(EN[U.bug].name, '을')} 불렀어요!`);
            }
        }

        if (T.web)
        {
            e.webT -= dt;
            if (e.webT <= 0)
            {
                const W = T.web;
                let near = null;
                let nd = Infinity;

                e.webT = W.every;
                for (const d of S.dl)
                {
                    if (DL[d.t].wall) continue;

                    const dd = Math.hypot(COLX[d.c] - cx(e), LANE[d.r] - cy(e));

                    if (dd < nd) { nd = dd; near = d; }
                }

                if (near)
                {
                    near.webT = near.webMax = W.seconds;
                    S.fx.push({ k: 'line', x1: cx(e), y1: cy(e), x2: COLX[near.c], y2: LANE[near.r] - 6, c: '#f2f2f2', w: 1, t: 0.5, T: 0.5 });
                    S.fl.push({ x: COLX[near.c], y: LANE[near.r] - 18, txt: '거미줄!', c: '#f2f2f2', t: 1 });
                }

                for (let i = 0; i < W.count; i++) this.spawnAt(W.spawn, e.mm, e.mm, cx(e) + 4 + i * 6, i % 3);
                this.h.banner(`${T.name}의 거미줄!`);
            }
        }
    }

    // 한 틱 진행 (dt초)
    step (dt)
    {
        const S = this.S;

        if (S.downed) return; // 둥지가 무너져 부활을 묻는 중 (광고 부활, 기획서 10.23)

        S.t += dt;
        this.SY = this.synergy();
        const SY = this.SY;

        if (S.active)
        {
            if (S.queue.length)
            {
                S.spawnT -= dt;
                if (S.spawnT <= 0)
                {
                    this.spawn(S.queue.shift());
                    S.spawnT = WAVES.spawnInterval;
                }
            }
            else if (!S.en.length) this.waveDone();
        }
        else if (S.breakT > 0)
        {
            S.breakT -= dt;
            if (S.breakT <= 0) this.startWave();
        }

        if (S.over) return;
        if (S.decoy > 0) S.decoy -= dt;
        if (S.awakeT > 0) S.awakeT -= dt;
        if (S.fire)
        {
            S.fire.t -= dt;
            if (S.fire.t <= 0) S.fire = null;
        }

        // 곤충 움직임·둥지 갉기 (도는 동안 벌레가 갈라지거나 불려 나와 목록이 바뀌어도 건너뛰지 않게 복사본을 돈다)
        let chewing = 0;

        for (const e of [ ...S.en ])
        {
            e.wob += dt * 10;
            if (e.hurt > 0) e.hurt -= dt;

            if (e.poi)
            {
                e.poi.t -= dt;
                e.hp -= e.poi.dps * dt * this.forestDmg(e); // 독은 갑옷을 무시 (숲 버프 피해 배수는 받음)
                if (e.poi && e.poi.t <= 0) e.poi = null;
                if (e.hp <= 0 && !e.dead) this.die(e, {});
                else if (!e.dead) this.hurtSpecial(e);
            }

            if (e.dead) continue;

            if (e.grabImmune > 0) e.grabImmune -= dt;

            if (e.stunT > 0)
            {
                e.stunT -= dt;
                if (e.grabT > 0) e.grabT -= dt;
                continue;
            }

            // 가고일에게 붙잡힘: 그 자리에서 멈춤(갉기도 못 함). 풀리면 잠깐 다시 안 잡힘
            if (e.grabT > 0)
            {
                e.grabT -= dt;
                if (e.grabT <= 0)
                {
                    e.grabImmune = e.grabBy ? DL[e.grabBy.t].grab.immune : 0;
                    e.grabBy = null;
                }

                continue;
            }

            this.bugSpecial(e, dt);

            if (e.air > 0)
            {
                // 점프 중: 앞으로 휙 (둥지 앞에서 멈춤)
                const J = EN[e.t].hop;

                e.air -= dt;
                e.x = Math.max(e.stopX, e.x - J.dist / J.air * dt);
            }
            else if (e.x > e.stopX)
            {
                e.x -= e.spd * (e.slowT > 0 ? DEALERS.slowFactor : 1) * (e.chargeT > 0 ? EN[e.t].charge.mult : 1) * dt;
                if (e.slowT > 0) e.slowT -= dt;
            }
            else if (EN[e.t].runsAway)
            {
                e.dead = 1;
                this.h.banner(`${josa(EN[e.t].name, '가')} 도망갔어요`);
            }
            else if (S.decoy <= 0)
            {
                let d = e.chew * dt * (1 - SY.guard);

                if (S.barrier > 0)
                {
                    const a = Math.min(S.barrier, d);

                    S.barrier -= a;
                    d -= a;
                }

                S.nest -= d;
                chewing = 1;
            }
        }

        if (chewing)
        {
            S.chewT -= dt;
            if (S.chewT <= 0)
            {
                S.chewT = 0.6;
                sfx.nestHit();
                if (S.barrier <= 0) this.h.flash(0xff5a4a, 0.12);
            }

            if (S.nest <= 0)
            {
                S.nest = 0;

                // 광고 부활을 물어볼 수 있으면(일일 보스 아님 · 이번 판에 아직 · Game.js가 정함) 멈추고 묻는다. 아니면 바로 정산
                if (this.h.downed && this.h.downed())
                {
                    S.downed = true;

                    return;
                }

                return this.endRun(false);
            }
        }

        // 뉴칼레도니아 4종 완성: 켜지는 순간 연출 (꺼졌다 다시 켜지면 다시)
        const nc4 = SY.nc >= 4;

        if (nc4 && !S.nc4)
        {
            this.h.combo('뉴칼레도니아 완성!');
        }

        S.nc4 = nc4;

        // 보조 딜러 공격
        for (const d of S.dl)
        {
            d.cd -= dt;
            d.sq = Math.max(0, d.sq - dt);
            const D = DL[d.t];

            if (D.wall) continue;

            // 왕거미 거미줄에 묶임: 공격·붙잡기 멈춤
            if (d.webT > 0)
            {
                d.webT -= dt;
                continue;
            }

            const x = COLX[d.c];
            const y = LANE[d.r] - 6;

            // 가고일 붙잡기: 공격과 따로 대기시간. 사거리 안 가장 앞 적(지금 안 잡혀 있고 방금 풀리지 않은 적)
            if (D.grab)
            {
                d.grabCd = (d.grabCd || 0) - dt;
                if (d.grabCd <= 0)
                {
                    const G = D.grab;
                    let gt = null;

                    for (const e of S.en) if (!e.dead && e.grabT <= 0 && e.grabImmune <= 0 && e.x - x <= G.range && (!gt || e.x < gt.x)) gt = e;

                    if (gt)
                    {
                        gt.grabT = gt.grabMax = G.seconds;
                        gt.grabBy = d;
                        d.grabCd = grabCooldown(D, d.star);
                        d.sq = 0.2;
                        S.fx.push({ k: 'line', x1: x + 6, y1: y, x2: cx(gt), y2: cy(gt), c: '#f0a070', w: 2, t: 0.25, T: 0.25 });
                        S.fl.push({ x: cx(gt), y: gt.y - gt.h - 6, txt: '붙잡음!', c: '#f0a070', t: 0.7 });
                    }
                }
            }

            if (d.cd > 0) continue;

            const tg = D.snipe ? S.en.reduce((b, e) => (!e.dead && (!b || e.hp > b.hp) ? e : b), null) : this.target(x, D.range, D.melee);

            if (!tg) continue;

            // 데이 게코 연사: 같은 적을 계속 쏘면 빨라짐
            if (D.ramp)
            {
                d.ramp = d.lastTg === tg ? Math.min(D.ramp.max, (d.ramp || 0) + D.ramp.perHit) : 0;
                d.lastTg = tg;
            }

            const st = this.dealerStats(d);

            d.cd = st.rate;
            d.sq = 0.12;
            const star = DEALERS.starMult[d.star - 1];
            const dmg = st.dmg * (tg.boss && D.bossMult ? D.bossMult : 1);
            const P = { dmg, slow: D.slow, poison: D.poison ? D.poison * star : 0, stun: D.stun, splash: D.splash, c: D.shotColor, pierce: !!D.armorPierce };

            if (D.family !== 'lg') dealerAttackSfx(D); // 딜러 공격 소리 (종류별, 리키에너스는 아래 쿵)

            if (D.snipe)
            {
                S.fx.push({ k: 'line', x1: x + 8, y1: y - 2, x2: cx(tg), y2: cy(tg), c: '#ff6b9a', w: 1, t: 0.18, T: 0.18 });
                this.effects(tg, P);
            }
            else if (D.melee)
            {
                S.fx.push({ k: 'bite', x: cx(tg), y: cy(tg), t: 0.2, T: 0.2, big: D.family === 'lg' });
                this.effects(tg, P);
                if (D.family === 'lg') sfx.thump();
            }
            else S.pr.push(Object.assign({ x: x + 8, y, tg, s: D.big ? 3 : 2 }, P));
        }

        this.stepDragon(dt);

        // 날아가는 탄
        for (const p of S.pr)
        {
            const e = p.tg;

            if (e.dead)
            {
                p.done = 1;
                continue;
            }

            const dx = cx(e) - p.x;
            const dy = cy(e) - p.y;
            const L = Math.hypot(dx, dy);
            const v = DEALERS.projectileSpeed * dt;

            if (L <= v + 2)
            {
                p.done = 1;
                this.effects(e, p);
            }
            else
            {
                p.x += dx / L * v;
                p.y += dy / L * v;
            }
        }

        S.pr = S.pr.filter((p) => !p.done);

        // 크레 혀 자동 공격
        const H = BATTLE.hero;

        S.heroCd -= dt;
        S.sq = Math.max(0, S.sq - dt);

        if (S.heroCd <= 0 && !S.jump)
        {
            const tg = this.target(HXC, H.range);

            if (tg)
            {
                S.heroCd = S.frog ? H.frogCooldown : H.cooldown;
                S.sq = 0.15;
                S.fx.push({ k: 'tongue', x2: cx(tg), y2: cy(tg), t: 0.12, T: 0.12 });
                this.hit(tg, H.damage * this.heroMult());
            }
        }

        if (S.jump)
        {
            S.jump.t -= dt;
            if (S.jump.t <= 0) S.jump = null;
        }

        this.stepKids(dt);

        for (const s of S.sk) if (s.cdT > 0) s.cdT -= dt;

        // 스킬 자동 사용 (켜져 있을 때만, 기획서 10.10)
        if (SV.autoSkill) this.autoCast();

        S.en = S.en.filter((e) => !e.dead);

        for (const f of S.fx)
        {
            f.t -= dt;
            if (f.k === 'px')
            {
                f.x += f.vx * dt;
                f.y += f.vy * dt;
                f.vy += 200 * dt;
            }
        }

        S.fx = S.fx.filter((f) => f.t > 0);

        for (const f of S.fl)
        {
            f.t -= dt;
            f.y -= dt * 14;
        }

        S.fl = S.fl.filter((f) => f.t > 0);
    }

    // ---------- 크레 스킬 ----------
    cast (i)
    {
        const S = this.S;
        const s = S.sk[i];

        if (!s || S.over || S.egg || S.paused) return; // 멈춤(일시정지) 중에는 스킬을 쓰지 않음

        const K = SK[s.k];

        if (K.passive || s.used || s.cdT > 0) return;

        const P = this.heroMult();
        const tg = this.front();

        if (!tg)
        {
            this.h.banner('아직 적이 없어요');
            sfx.no();

            return;
        }

        if (s.k === 'jump')
        {
            const x = cx(tg);

            S.jump = { x, t: K.time, T: K.time };
            S.fx.push({ k: 'ring', x, y: cy(tg), r: K.radius, c: K.color, t: K.time, T: K.time });
            this.hit(tg, K.damage * s.lv * P);
            for (const e of [ ...S.en ]) if (e !== tg && Math.abs(cx(e) - x) < K.radius) this.hit(e, K.splashDamage * s.lv * P);
            this.h.shake(true);
        }
        else if (s.k === 'tongue')
        {
            S.fx.push({ k: 'tongue', x2: cx(tg), y2: cy(tg), t: 0.3, T: 0.3, w: 2 });
            this.hit(tg, K.damage * s.lv * P, { goldX: K.goldX });
        }
        else if (s.k === 'lash')
        {
            for (const e of [ ...S.en ])
            {
                e.stunT = K.stun + K.stunPerLevel * s.lv;
                this.hit(e, K.damage * s.lv * P);
            }

            this.h.flash(0xfff8c0, 0.5);
        }
        else if (s.k === 'egg')
        {
            this.layEgg(s.lv, P);
            this.h.shake(true);
            this.h.banner(`알 낳기! 새끼 크레 ${K.babies[s.lv - 1]}마리 돌격`);
        }
        else if (s.k === 'fire')
        {
            if (!S.dl.some((d) => !DL[d.t].wall))
            {
                this.h.banner('공격하는 딜러가 없어요');
                sfx.no();

                return;
            }

            const sec = K.seconds[s.lv - 1];

            S.fire = { t: sec, T: sec, spd: K.speed[s.lv - 1] };
            this.h.flash(0xff5a2a, 0.35);
            this.h.banner(`파이어업! ${sec}초간 딜러 공격 속도 +${Math.round(K.speed[s.lv - 1] * 100)}%`);
        }
        else if (s.k === 'tail')
        {
            S.decoy = K.decoy;
            for (const e of [ ...S.en ])
            {
                e.stunT = K.stun;
                this.hit(e, K.damage * P + e.max * K.maxHpRatio);
            }

            S.frog = true;
            s.used = 1;
            this.h.flash(0xff4f8b, 0.6);
            this.h.shake(false);
            this.h.banner('꼬리 자르기! 프로그버트로 변신');
        }

        skillSfx(s.k); // 스킬마다 다른 소리 (sound.json skill_스킬id)
        S.casts++; // 일일 미션: 스킬 사용 (자동 포함)
        s.cdT = (K.cd || 0) * (this.SY.as ? SYN.asSkillCooldown : 1) * (this.SY.nc >= 4 ? SYN.ncSkillCooldown4 : 1) * Math.max(MIN_SKILL_CD, 1 - S.buff.skillCd - (S.forest ? S.forest.skillCd : 0)); // 먹이 버프 + 숲 버프(초초): 대기시간
    }

    // 알 낳기: 크레 앞에 알 → hatch초 뒤 새끼 크레들이 우르르 (skills.json egg). P = 지금 크레 공격 배수
    layEgg (lv, P)
    {
        const S = this.S;
        const K = SK.egg;
        const n = K.babies[lv - 1];
        const ex = HXC + 14;
        const ey = LANE[1];

        S.fx.push({ k: 'egg', x: ex, y: ey, t: K.hatch + 0.45, T: K.hatch + 0.45 });

        for (let i = 0; i < n; i++)
        {
            const a = (i / n) * Math.PI * 2;

            S.kids.push({
                x: ex, y: ey, ox: Math.cos(a) * 9, oy: Math.sin(a) * 14, // 알에서 튀어나와 흩어질 자리
                hatch: K.hatch + (i % 4) * 0.04, life: K.life, bites: 0, gap: 0, atk: 0, tg: null,
                dmg: K.bite * lv * P, yo: Math.round((Math.random() - 0.5) * 4), ph: Math.random() * 6, face: 1
            });
        }

        // 화면이 너무 복잡해지지 않게: 최대 maxAlive마리 (오래된 것부터 사라짐)
        while (S.kids.length > K.maxAlive) this.kidPoof(S.kids.shift());
    }

    // 새끼 크레가 사라질 때 작은 연기
    kidPoof (k)
    {
        if (k.hatch > 0) return;
        for (let i = 0; i < 2; i++) this.S.fx.push({ k: 'px', x: k.x, y: k.y - 3, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, c: '#e8f5d0', t: 0.3, T: 0.3 });
    }

    // 새끼 크레 움직임: 가장 가까운 적(한 적에 crowd마리까지 먼저)에게 달려가 물기
    stepKids (dt)
    {
        const S = this.S;

        if (!S.kids.length) return;

        const K = SK.egg;
        const live = S.en.filter((e) => !e.dead && !EN[e.t].fly);
        const crowd = new Map();

        for (const k of S.kids) if (k.tg && !k.tg.dead) crowd.set(k.tg, (crowd.get(k.tg) || 0) + 1);

        for (const k of S.kids)
        {
            k.life -= dt;
            if (k.life <= 0) { k.gone = 1; this.kidPoof(k); continue; }

            // 알 속: 알이 깨지면 둘레로 톡 튀어나옴
            if (k.hatch > 0)
            {
                k.hatch -= dt;
                if (k.hatch <= 0) { k.x += k.ox; k.y = Math.max(LANE[0] - 4, Math.min(LANE[2], k.y + k.oy)); }
                continue;
            }

            if (k.atk > 0) k.atk -= dt;

            if (!k.tg || k.tg.dead)
            {
                if (k.tg) crowd.set(k.tg, Math.max(0, (crowd.get(k.tg) || 1) - 1));
                k.tg = null;

                let best = null;
                let bd = Infinity;
                let any = null;
                let ad = Infinity;

                for (const e of live)
                {
                    if (e.dead) continue;
                    const d = Math.hypot(e.x - k.x, e.y - k.y);

                    if (d < ad) { ad = d; any = e; }
                    if (d < bd && (crowd.get(e) || 0) < K.crowd) { bd = d; best = e; }
                }

                k.tg = best || any;
                if (k.tg) crowd.set(k.tg, (crowd.get(k.tg) || 0) + 1);
            }

            const e = k.tg;

            if (!e)
            {
                k.x += K.speed * 0.3 * dt; // 적이 없으면 앞으로 아장아장
                k.face = 1;
                continue;
            }

            // 벌레 앞쪽(왼쪽, 머리) 발밑을 향해
            const tx = e.x + 2;
            const ty = e.y + k.yo;
            const dx = tx - k.x;
            const dy = ty - k.y;
            const d = Math.hypot(dx, dy);

            k.face = dx < -1 ? -1 : 1;

            if (d > 3)
            {
                const v = Math.min(d, K.speed * dt);

                k.x += dx / d * v;
                k.y += dy / d * v;
                continue;
            }

            k.gap -= dt;
            if (k.gap > 0) continue;

            k.gap = K.biteGap;
            k.atk = 0.15;
            k.bites++;
            S.fx.push({ k: 'bite', x: k.x + 3, y: k.y - 3, t: 0.12, T: 0.12, small: true });
            this.hit(e, k.dmg);

            // 보스는 한 번 물면 튕겨 나가 사라짐
            if (e.boss && K.bossBounce)
            {
                k.gone = 1;
                S.fx.push({ k: 'kidfly', x: k.x, y: k.y, vx: -45, vy: -70, t: 0.5, T: 0.5 });
            }
            else if (k.bites >= K.bites) { k.gone = 1; this.kidPoof(k); }
        }

        S.kids = S.kids.filter((k) => !k.gone);
    }

    // 스킬 자동 사용: 쿨타임이 찬 스킬 중 조건이 맞는 것 하나를 쓴다(한 틱에 하나만, 연출이 겹치지 않게).
    // 꼬리 자르기(궁극기)와 패시브는 자동에서 뺀다. 조건 숫자는 skills.json의 auto.
    autoCast ()
    {
        const S = this.S;

        if (S.over || S.egg) return;

        for (let i = 0; i < S.sk.length; i++)
        {
            const s = S.sk[i];
            const K = SK[s.k];

            if (K.passive || K.ult || s.used || s.cdT > 0 || !this.wantAuto(s.k)) continue;

            this.cast(i);
            if (this.h.autoCast) this.h.autoCast(i);

            return;
        }
    }

    // 이 스킬을 지금 자동으로 쓸 만한지
    wantAuto (k)
    {
        const A = SKILLS.auto[k];
        const live = this.S.en.filter((e) => !e.dead);

        if (!A || !live.length) return false;

        if (k === 'jump')
        {
            const tg = this.front();
            const x = cx(tg);

            if (A.boss && live.some((e) => e.boss)) return true;

            return live.filter((e) => Math.abs(cx(e) - x) <= A.radius).length >= A.near;
        }

        if (k === 'egg') return live.length >= A.min || (A.boss && live.some((e) => e.boss));

        if (k === 'fire') return live.length >= A.min && this.S.dl.filter((d) => !DL[d.t].wall).length >= A.dealers;

        return live.length >= A.min;
    }

    // 스킬 얻기: 있으면 n레벨 업, 칸이 있으면 Lv n으로 추가, 꽉 차면 교체 창 (n = 1, 금 카드 2, 무지개 카드 3)
    giveSkill (k, n)
    {
        const S = this.S;
        const K = SK[k];
        const ex = S.sk.find((s) => s.k === k);

        if (ex)
        {
            if (K.ult)
            {
                S.food += SKILLS.foodDupUlt;

                return `이미 있는 궁극기 · 먹이 +${SKILLS.foodDupUlt}`;
            }

            const b = ex.lv;

            ex.lv = Math.min(SKILLS.maxLevel, b + n);
            const over = n - (ex.lv - b);

            if (over > 0) S.food += over * SKILLS.foodPerLevel;

            return `${K.name} Lv.${ex.lv}`;
        }

        const lv = K.ult ? 1 : Math.min(SKILLS.maxLevel, n);

        if (S.sk.length < S.maxSk)
        {
            S.sk.push({ k, lv, cdT: 0 });

            return lv > 1 ? `${K.name} Lv.${lv} 획득!` : `${K.name} 획득!`;
        }

        this.h.openReplace(k, lv);

        return `${K.name} · 교체할 칸을 고르세요`;
    }

    replaceSkill (i, k, lv)
    {
        const S = this.S;

        if (i < 0) S.food += SKILLS.foodDiscardNew;
        else
        {
            S.food += S.sk[i].lv * SKILLS.foodPerLevel;
            S.sk[i] = { k, lv, cdT: 0 };
        }
    }

    // 카드에 나올 수 있는 스킬 (이미 가진 궁극기, 이미 최고 레벨인 스킬, 스킬 슬롯 레벨로 아직 안 열린 스킬은 빼고)
    // 후보가 선택지 장수보다 적으면 있는 만큼만 보여 준다 (2026-12-16 확정)
    cardPool ()
    {
        const S = this.S;
        const pool = {};

        for (const k in SK)
        {
            const ex = S.sk.find((s) => s.k === k);

            if (!skillOpen(k)) continue;
            if (ex && (SK[k].ult || ex.lv >= SKILLS.maxLevel)) continue;
            pool[k] = SK[k];
        }

        return pool;
    }

    // 스킬 카드로 뽑을 스킬이 하나라도 남았는지 (모두 최고 레벨이면 false)
    hasCards ()
    {
        return Object.keys(this.cardPool()).length > 0;
    }

    // 스킬 카드 후보 뽑기: [ { k, kind, n } ]. kind = 'normal' / 'gold'(+2레벨) / 'rainbow'(원하는 스킬 +3레벨, k 없음)
    // 선택지 장수와 금·무지개 확률은 스킬 슬롯 레벨에 따름. 한 장마다 무지개를 먼저 굴리고, 아니면 금. 궁극기는 금이 되지 않음
    cardChoices ()
    {
        const US = skillOpts();
        const pool = this.cardPool();
        const ch = [];

        while (ch.length < US.choices && Object.keys(pool).length)
        {
            if (Math.random() < US.rainbowChance)
            {
                ch.push({ k: null, kind: 'rainbow', n: RAINBOW_LEVELS });
                continue;
            }

            // 이미 가진 스킬은 비중 × ownedWeightMult (skills.json)
            const w = {};

            for (const k in pool) w[k] = pool[k].weight * (this.S.sk.some((s) => s.k === k) ? SKILLS.ownedWeightMult : 1);

            const pk = wpick(w);
            const gold = !SK[pk].ult && Math.random() < US.goldChance;

            ch.push({ k: pk, kind: gold ? 'gold' : 'normal', n: gold ? GOLD_LEVELS : 1 });
            delete pool[pk];
        }

        return ch;
    }

    // 자동 스킬이 켜져 있을 때 쌓인 스킬 카드를 대신 고르기 (#45). ch = cardChoices() 결과.
    // 고르는 순서: 무지개(가진 스킬 중 가장 높은 레벨에 +3) → 가진 스킬을 올리는 카드(금 카드·높은 레벨 먼저) → 빈 칸이 있으면 새 스킬
    // (궁극기는 맨 나중). 스킬 칸이 꽉 차서 교체를 골라야 하는 카드만 나오면 null(직접 고르게 둠)
    autoCardPick (ch)
    {
        const S = this.S;
        const free = S.sk.length < S.maxSk;
        const owned = S.sk.filter((s) => !SK[s.k].ult && s.lv < SKILLS.maxLevel).sort((a, b) => b.lv - a.lv);
        let best = null;

        for (const card of ch)
        {
            let score = -1;
            let k = card.k;

            if (card.kind === 'rainbow')
            {
                if (owned.length) { score = 100; k = owned[0].k; }
            }
            else
            {
                const ex = S.sk.find((s) => s.k === card.k);

                if (ex && !SK[card.k].ult && ex.lv < SKILLS.maxLevel) score = 50 + card.n * 10 + ex.lv;
                else if (!ex && free) score = SK[card.k].ult ? 10 : 30 + card.n * 10;
            }

            if (score > (best ? best.score : -1)) best = { score, k, n: card.n, kind: card.kind };
        }

        return best;
    }

    // ---------- 배치 ----------
    occ (c, r)
    {
        return this.S.dl.find((d) => d.c === c && d.r === r);
    }

    place (c, r)
    {
        const S = this.S;
        const d = { t: S.pending.t, star: S.pending.star, c, r, cd: 0, sq: 0, grabCd: 0 };

        S.dl.push(d);
        S.pending = null;
        sfx.place();
        S.fx.push({ k: 'ring', x: COLX[c], y: LANE[r] - 5, r: 12, c: '#ffc04a', t: 0.35, T: 0.35 });

        // 같은 종류·같은 ★ 3마리면 합체
        for (;;)
        {
            if (d.star >= DEALERS.maxStar) break;

            const same = S.dl.filter((x) => x !== d && x.t === d.t && x.star === d.star);

            if (same.length < DEALERS.mergeCount - 1) break;

            // 합쳐지는 짝들의 자리 (화면이 "한 칸으로 모이는" 연출을 그린다)
            const from = [ same[0], same[1] ].map((x) => ({ c: x.c, r: x.r, kind: x.t }));

            S.dl = S.dl.filter((x) => x !== same[0] && x !== same[1]);
            d.star++;
            S.merges++;
            sfx.merge();
            if (this.h.merge) this.h.merge({ from, to: { c, r }, star: d.star });
            S.fx.push({ k: 'ring', x: COLX[c], y: LANE[r] - 5, r: 24, c: '#ffffff', t: 0.6, T: 0.6 });
            this.h.banner(`${speciesName(d.t)} ★${d.star} 합체!`);
        }

        if (DL[d.t].wall && S.active) S.barrier = this.wallMax();
    }

    // 딜러 칸이 모두 찼는지
    full ()
    {
        return this.S.dl.length >= DEALERS.maxDealers;
    }

    // 대기 중인 딜러와 같은 종류·같은 ★인 보드 위 딜러들
    sameOnBoard ()
    {
        const P = this.S.pending;

        return P ? this.S.dl.filter((x) => x.t === P.t && x.star === P.star) : [];
    }

    // 칸이 꽉 찼어도 합체할 수 있으면(같은 딜러·같은 ★이 합체 수만큼 모임) 바로 합체.
    // 합체할 짝 한 마리의 자리에 새 딜러를 놓고, place()의 합체가 그 짝들을 흡수한다. 합체했으면 true
    mergePending ()
    {
        const S = this.S;
        const same = this.sameOnBoard();

        if (!S.pending || S.pending.star >= DEALERS.maxStar || same.length < DEALERS.mergeCount - 1) return false;

        this.place(same[0].c, same[0].r);

        return true;
    }

    // 교체 배치: (c, r) 칸의 딜러를 먹이로 바꾸고 그 자리에 대기 중인 딜러를 놓는다. 받은 먹이를 돌려줌
    replaceAt (c, r)
    {
        const S = this.S;
        const old = this.occ(c, r);

        if (!S.pending || !old) return 0;

        const food = this.foodOf(old);

        S.food += food;
        S.dl = S.dl.filter((x) => x !== old);
        if (S.sel === old) S.sel = null;
        this.place(c, r);

        return food;
    }

    feedPending ()
    {
        const S = this.S;

        S.food += DL[S.pending.t].food * DEALERS.foodMult[S.pending.star - 1];
        S.pending = null;
        sfx.place();
    }

    feedSelected ()
    {
        const S = this.S;

        S.food += this.foodOf(S.sel);
        S.dl = S.dl.filter((d) => d !== S.sel);
        S.sel = null;
        sfx.place();
    }

    // ---------- 하늘의 용 (기획서 10.19, 숫자는 battle.json dragon) ----------
    // 합체 재료가 될 수 있는 필드 딜러 (★3, 종류 상관없음. 놓은 순서 = 오래된 순)
    dragonCands ()
    {
        return this.S.dl.filter((d) => d.star >= DRAGON.star);
    }

    // 지금 합체할 수 있는지 (한 판 1회, ★3이 need마리 이상)
    dragonCanMerge ()
    {
        const S = this.S;

        return !S.over && !S.dragonUsed && this.dragonCands().length >= DRAGON.need;
    }

    // 딜러 한 마리의 초당 공격력 (도감 숫자 = ★·수집 보너스 포함, 시너지·버프 빼고) + 독. 거북(방어벽)은 0
    dragonPowerOf (d)
    {
        const D = DL[d.t];

        if (D.wall) return 0;

        const st = dealerStats(d, null, 0, this.col.dealer);

        return st.dmg / st.rate + (D.poison ? D.poison * DEALERS.starMult[d.star - 1] : 0);
    }

    // 합체: list(★3 need마리)를 없애고 하늘의 용을 부른다. 그 칸들은 빈칸이 된다. 했으면 true
    summonDragon (list)
    {
        const S = this.S;

        if (!this.dragonCanMerge() || list.length !== DRAGON.need) return false;
        if (list.some((d) => !S.dl.includes(d) || d.star < DRAGON.star) || new Set(list).size !== list.length) return false;

        const pow = list.reduce((a, d) => a + this.dragonPowerOf(d), 0) * DRAGON.powerMult;
        const from = list.map((d) => ({ c: d.c, r: d.r, kind: d.t }));

        S.dl = S.dl.filter((d) => !list.includes(d));
        if (list.includes(S.sel)) S.sel = null;
        S.dragonUsed = true;
        S.dragon = { pow, cd: DRAGON.firstDelay, hold: true, breaths: 0 };
        this.SY = this.synergy();
        if (this.h.dragon) this.h.dragon({ from }); // 합체 소리는 연출(dragonUi.js)이 낸다

        return true;
    }

    // 무한 모드에서 용 세기 배수 (마지막 웨이브까지 1, 그 뒤로 웨이브마다 endlessGrowth배, 최대 endlessMaxMult)
    dragonMult ()
    {
        const S = this.S;
        const over = S.wave - S.lastWave;

        return S.daily || over <= 0 ? 1 : Math.min(DRAGON.endlessMaxMult, DRAGON.endlessGrowth ** over);
    }

    // 지금 브레스 한 번의 총 피해 (맞은 적 n마리)
    dragonBreathTotal (n)
    {
        const H = DRAGON.hitMult;

        return this.S.dragon.pow * DRAGON.cooldown * this.dragonMult() * H[Math.max(1, Math.min(n, H.length)) - 1];
    }

    // 용 브레스: 대기시간마다 맨 앞 적부터 뒤로 range칸 안의 적 모두에게. 총 피해를 맞은 수만큼 똑같이 나눔
    stepDragon (dt)
    {
        const S = this.S;
        const G = S.dragon;

        if (!G || G.hold) return;

        G.cd = Math.max(0, G.cd - dt);
        if (G.cd > 0) return;

        const f = this.front();

        if (!f) return; // 적이 없으면 준비된 채로 기다림

        const x0 = f.x;
        const x1 = x0 + DRAGON.range;
        const hits = S.en.filter((e) => !e.dead && e.x >= x0 && e.x <= x1);
        const each = this.dragonBreathTotal(hits.length) / hits.length;

        G.cd = DRAGON.cooldown;
        G.breaths++;
        S.fx.push({ k: 'breath', x0, x1, t: 0.8, T: 0.8 });
        sfx.dragonBreath();
        for (const e of hits) this.hit(e, each);
    }

    // ---------- 무한 모드 ----------
    // "계속 버티기": 다음 웨이브부터 끝없이. 쉬는 시간부터 다시 흐른다
    goEndless ()
    {
        const S = this.S;

        if (!S.choosing || S.over) return;
        S.choosing = false;
        S.endless = true;
        S.breakT = WAVES.breakSeconds;
        this.h.banner('무한 모드 시작!');
    }

    // ---------- 판 끝 ----------
    // 광고 부활 (기획서 10.23): 둥지 체력 = 판을 시작할 때 체력 × ratio, 잡몹은 모두 사라지고(처치 보상·도감 없음),
    // 보스는 체력 그대로 오른쪽 입구 끝으로 밀려난다. 아직 안 나온 적·웨이브·골드·딜러·스킬·하늘의 용은 그대로
    revive (ratio)
    {
        const S = this.S;

        if (!S || S.over || !S.downed) return false;
        S.downed = false;
        S.revives++;
        S.nest = Math.max(1, Math.round(S.nestStart * ratio));
        S.chewT = 0;

        for (const e of S.en)
        {
            if (e.dead) continue;
            if (e.boss)
            {
                e.x = SPAWNX - e.w / 2;
                e.air = 0;
                e.chargeT = 0;
                e.grabT = 0;
                e.grabBy = null;
            }
            else e.dead = 1;
        }

        S.en = S.en.filter((e) => !e.dead);

        return true;
    }

    endRun (win)
    {
        const S = this.S;

        if (S.over) return;
        this.commitRun(); // 첫 웨이브 전에 끝내도 정산을 받으니 이 판을 쓴 것으로
        S.over = true;
        S.pending = null;
        S.egg = null;
        S.dragon = null; // 판이 끝나면 하늘의 용도 사라짐
        S.fs = 0;

        const R = BATTLE.reward;
        // 무한 모드: 승리 보상은 계속 버티기를 고른 순간 확정 (둥지가 무너져도 승리로 정산)
        if (S.endless) win = true;
        S.choosing = false;
        // 일일 보스는 웨이브 숫자가 아니라 실제로 끝낸 웨이브 수로 (싸우지 않고 끝내면 0 → 일일 보상 없음)
        const cleared = S.daily ? Math.min(S.wavesDone, S.lastWave)
            : S.endless ? (S.active ? S.wave - 1 : S.wave) : win ? S.lastWave : S.active ? S.wave - 1 : S.wave;
        const bf = S.dl.reduce((a, d) => a + this.foodOf(d), 0);
        const kf = S.sk.reduce((a, s) => a + s.lv * SKILLS.foodPerLevel, 0);
        const rows = [
            [ '버틴 웨이브', cleared + '웨이브', cleared * R.perWave ],
            [ '잡은 곤충', S.kills + '마리', S.kills * R.perKill ],
            [ '슬롯에서 얻은 먹이', '', S.food ],
            [ '진형의 파충류 → 먹이', S.dl.length + '마리', bf ],
            [ '스킬 → 먹이', S.sk.length + '개', kf ]
        ];

        if (win) rows.push([ '둥지 방어 성공', '', R.win ]);

        // 스테이지 보상 배수: 크레 경험치와 둥지 골드에 곱한다 (숲은 ×1이라 줄을 보이지 않음, 일일 보스는 곱하지 않음)
        const mult = S.daily ? 1 : this.rewardMult || 1;
        const sum = rows.reduce((a, r) => a + r[2], 0);

        if (mult !== 1) rows.push([ '스테이지 보상', '×' + mult, sum * (mult - 1) ]);

        // 모프 수집 보너스: 크레 경험치 +% (스테이지 배수까지 곱한 뒤에)
        const colExp = this.col.exp;

        if (colExp > 0) rows.push([ '모프 수집 보너스', pctStr(colExp), sum * mult * colExp ]);

        // 먹이 버프: 이번 판 경험치 +% (수집 보너스와 더함)
        const buffExp = S.buff.expBonus;

        if (buffExp > 0) rows.push([ '먹이 버프', pctStr(buffExp), sum * mult * buffExp ]);

        // 숲 버프(노멀): 크레 경험치 +% (수집 보너스·먹이 버프와 더함). 떠난 판 정산은 지금 숲 버프로
        const F = S.forest || forestTotals();
        const forestExp = F.exp || 0;

        if (forestExp > 0) rows.push([ '숲 버프', pctStr(forestExp), sum * mult * forestExp ]);

        const tot = Math.round(sum * mult * (1 + colExp + buffExp + forestExp));
        const before = SV.lv;
        const beforeStage = stageName(before);

        const prevBest = SV.bestBy[S.stage] || 0; // 이번 판 전 스테이지 최고 기록 (새 기록 알림용)

        addExp(tot);
        SV.runs++;
        // 일일 보스는 최고 기록·스테이지 클리어를 바꾸지 않는다
        if (!S.daily)
        {
            SV.best = Math.max(SV.best, Math.min(cleared, WAVES.totalWaves)); // 일반 최고 기록은 마지막 웨이브까지만 (무한은 따로)
            if (win) SV.cleared[S.stage] = true;
            SV.bestBy[S.stage] = Math.max(SV.bestBy[S.stage] || 0, Math.min(cleared, WAVES.totalWaves)); // 스테이지별 최고 기록 (기획서 10.5)
        }

        recordBest();
        addRunProgress(S); // 일일 미션 진행 (기획서 10.8)

        // 모프 수집 보너스: 이 모프가 새 성장 단계에 처음 도달했으면 도장(영구 보너스)
        const col = claimFor(SV.morph, SV.lv);

        // 둥지 지갑 (기획서 10.0-1). 판 안에서 남긴 골드·슈퍼푸드는 옮기지 않는다
        const NR = NEST.reward;
        const nest = {
            waves: cleared, bosses: S.bossKills, win, mult,
            gold: Math.round((cleared * NR.goldPerWave + S.bossKills * NR.goldPerBoss + (win ? NR.goldWin : 0)) * mult),
            sf: S.bossKills * NR.sfPerBoss + (win ? NR.sfWin : 0)
        };

        // 일일 보스 사냥: 둥지 지갑은 버틴 웨이브에 따른 일일 보상 표로 (daily.json boss.rewards)
        if (S.daily)
        {
            const dr = bossReward(cleared);

            nest.gold = dr.gold;
            nest.sf = dr.sf;
            nest.daily = true;
        }

        // 숲 버프(릴리아잔틱): 정산 둥지 골드 +% (일일 보스 보상 골드 포함, 슈퍼푸드는 그대로)
        if (F.nestGold > 0)
        {
            nest.forestGold = Math.round(nest.gold * F.nestGold);
            nest.gold += nest.forestGold;
        }

        // 무한 모드: 무한 구간 10웨이브마다 둥지 슈퍼푸드 + 스테이지별 최고 웨이브
        let endless = null;

        if (S.endless)
        {
            const prev = endlessBest(S.stage);
            const isNew = recordEndless(S.stage, cleared);

            endless = { wave: cleared, best: endlessBest(S.stage), prev, isNew, sf: endlessSf(cleared) };
            nest.sf += endless.sf;
        }

        SV.nestGold += nest.gold;
        SV.nestSf += nest.sf;

        // 출발 준비: 이 웨이브에 도달하면 열림
        const opened = !SV.prepOpen && S.wave >= NEST.prep.unlockWave;

        if (opened) SV.prepOpen = true;

        // 먹이주기: 보스를 처음 잡은 판이 끝나면 열림
        const feedOpened = !SV.feedOpen && S.bossKills > 0;

        if (feedOpened) SV.feedOpen = true;

        const gift = grantAdultGift();

        delete SV.leftRun; // 정상으로 정산했으니 "떠난 판" 기록은 지움
        saveSV();

        // 이번 판 기록 = 끝까지 버틴 마지막 웨이브(cleared). at = 끝날 때 웨이브, mid = 그 웨이브 도중에 끝났는지(그 웨이브는 세지 않음)
        // daily = 일일 보스 사냥(스테이지 최고 기록에 들어가지 않음)
        const record = { cleared, at: S.wave, mid: S.active, best: SV.bestBy[S.stage] || 0, isNew: !S.endless && !S.daily && cleared > prevBest && prevBest > 0, daily: !!S.daily };

        this.h.onEnd({ win, lost: S.nest <= 0, rows, tot, before, after: SV.lv, grew: stageName(SV.lv) !== beforeStage, nest, gift, prepOpened: opened, feedOpened, col, endless, record });
    }
}

// 지난번에 판 도중 페이지를 떠났으면(SV.leftRun) 그 기록으로 정산한다. 게임을 켤 때 한 번 (main.js).
// 정산 규칙은 [판 끝내기]와 같다(endRun). 무한 모드 중이거나 "계속 버티기"를 고르던 중이면 승리로.
// 결과(endRun이 화면에 넘기는 것과 같은 값)는 LEFT_RUN.result에 두고, 둥지 화면이 알림을 한 번 띄운다.
export const LEFT_RUN = { result: null };

export function settleLeftRun ()
{
    const r = SV.leftRun;

    if (!r) return null;
    delete SV.leftRun;

    let result = null;

    try
    {
        if (typeof r !== 'object' || !(r.wave >= 1)) throw new Error('bad');

        const b = new Battle({ onEnd: (x) => { result = x; } });

        b.rewardMult = r.rewardMult || 1;
        b.S = {
            stage: r.stage || 'forest', daily: r.daily || null, lastWave: r.lastWave || WAVES.totalWaves,
            wave: r.wave, active: !!r.active, endless: !!r.endless, choosing: !!r.choosing, wavesDone: r.wavesDone || 0,
            kills: r.kills || 0, bossKills: r.bossKills || 0, food: r.food || 0, nest: r.nest || 0,
            dl: Array.isArray(r.dl) ? r.dl.filter((d) => d && DL[d.t] && d.star >= 1) : [],
            sk: Array.isArray(r.sk) ? r.sk.filter((x) => x && x.lv >= 1) : [],
            buff: { expBonus: r.expBonus || 0 }, rolls: r.rolls || 0, merges: r.merges || 0, casts: r.casts || 0,
            committed: true, over: false, pending: null, egg: null, fs: 0
        };
        b.endRun(!!r.choosing);
    }
    catch (e) { result = null; /* 기록이 깨졌으면 정산 없이 지우기만 */ }

    saveSV();
    LEFT_RUN.result = result;

    return result;
}
