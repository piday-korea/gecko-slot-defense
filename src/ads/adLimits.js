// 보상형 광고의 횟수 세기 (기획서 10.23). 숫자는 src/data/ads.json 한곳.
// - 자리마다 하루 횟수: 한국 시간 자정에 초기화 (기기 시계의 시간대와 상관없이 UTC+9로 날짜를 셈)
// - 누적 시청 수: 끝까지 봐서 보상을 받은 횟수. 5·15·30회에 광고 보상 옷을 준다 (outfits.json how: 'ad', views)
// 저장(SV.ads, localStorage 같은 칸이라 저장 코드(10.18)에도 그대로 담김):
//   { day 한국 날짜 'YYYY-MM-DD', used { 자리: 오늘 본 횟수 }, total 누적 시청 수 }
// 설정(SV.settings): { adSound 광고 영상 소리를 처음부터 켤지 }
// 예전 저장에는 둘 다 없어서 빈 값으로 시작한다.
import ADS from '../data/ads.json';
import OUTFITS from '../data/outfits.json';
import { SV, saveSV } from '../game/save';

export { ADS };
export const PLACES = ADS.places;

const pad = (n) => String(n).padStart(2, '0');

// 한국 시간 기준 오늘 날짜 글자 (예: 2026-12-19)
export function adDayKey (now = Date.now())
{
    const d = new Date(now + ADS.reset.tzOffsetHours * 3600 * 1000);

    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function ensure ()
{
    if (!SV.ads || typeof SV.ads !== 'object') SV.ads = {};
    const a = SV.ads;

    if (typeof a.day !== 'string') a.day = '';
    if (!a.used || typeof a.used !== 'object') a.used = {};
    if (!(a.total >= 0)) a.total = 0;

    // 날짜가 바뀌었으면(한국 시간 자정이 지났으면) 오늘 횟수를 새로. 시계를 되돌린 경우도 날짜가 다르면 새로 함
    const today = adDayKey();

    if (a.day !== today)
    {
        a.day = today;
        a.used = {};
    }

    return a;
}

export function settings ()
{
    if (!SV.settings || typeof SV.settings !== 'object') SV.settings = {};
    if (typeof SV.settings.adSound !== 'boolean') SV.settings.adSound = false;

    return SV.settings;
}

export function setAdSound (on)
{
    settings().adSound = !!on;
    saveSV();
}

// 오늘 이 자리에서 더 볼 수 있는 횟수
export const adLeft = (place) => Math.max(0, (PLACES[place] ? PLACES[place].perDay : 0) - (ensure().used[place] || 0));
export const adUsedToday = (place) => ensure().used[place] || 0;
export const adTotal = () => ensure().total;

// 흐린 버튼에 띄울 말
export const SOLD_OUT = '오늘은 다 봤어요';

// 버튼 글자 뒤에 붙이는 남은 횟수 (예: "오늘 3/5")
export const leftTag = (place) => `오늘 ${adLeft(place)}/${PLACES[place].perDay}`;

// 광고 보상 옷 (누적 시청 수 순서)
export const AD_OUTFITS = OUTFITS.items.filter((i) => i.how === 'ad').sort((a, b) => a.views - b.views);

// 끝까지 봤을 때 (adService가 부름): 오늘 횟수 +1, 누적 +1, 새로 받을 옷이 있으면 준다. 받은 옷 목록을 돌려줌
export function recordView (place)
{
    const a = ensure();

    a.used[place] = (a.used[place] || 0) + 1;
    a.total += 1;
    const got = claimAdOutfits();

    saveSV();

    return got;
}

// 누적 시청 수가 넘은 광고 옷을 받는다 (예전에 놓친 것도). 저장은 부른 쪽이 한다
export function claimAdOutfits ()
{
    const a = ensure();

    if (!SV.dress || typeof SV.dress !== 'object') SV.dress = {};
    if (!SV.dress.own || typeof SV.dress.own !== 'object') SV.dress.own = {};
    const got = [];

    for (const it of AD_OUTFITS)
    {
        if (a.total >= it.views && !SV.dress.own[it.id])
        {
            SV.dress.own[it.id] = true;
            got.push(it);
        }
    }

    return got;
}

// 다음에 받을 광고 옷 { item, left 남은 횟수 } (다 받았으면 null)
export function nextAdOutfit ()
{
    const t = adTotal();
    const it = AD_OUTFITS.find((i) => t < i.views);

    return it ? { item: it, left: it.views - t } : null;
}

// 확인용(?test=ads): 오늘 횟수를 모두 되돌린다
export function resetAdDay ()
{
    ensure().used = {};
    saveSV();
}
