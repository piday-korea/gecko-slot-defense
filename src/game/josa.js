// 조사 붙이기: 앞 낱말의 마지막 글자 받침에 따라 "으로/로", "을/를", "이/가", "은/는", "과/와"를 골라 붙인다.
// 예) josa('준성체', '으로') → '준성체로', josa('성체', '으로') → '성체로', josa('아성체', '으로') → '아성체로',
//     josa('베이비', '으로') → '베이비로', josa('Lv.21', '은') → 'Lv.21은', josa('릴리화이트', '을') → '릴리화이트를'
// "(으)로"처럼 괄호가 그대로 보이던 문장을 이 함수로 바꾼다.

// 조사 종류 → [받침 있을 때, 받침 없을 때]
const PAIRS = {
    '으로': [ '으로', '로' ], '로': [ '으로', '로' ],
    '을': [ '을', '를' ], '를': [ '을', '를' ],
    '이': [ '이', '가' ], '가': [ '이', '가' ],
    '은': [ '은', '는' ], '는': [ '은', '는' ],
    '과': [ '과', '와' ], '와': [ '과', '와' ]
};

// 숫자 끝자리를 읽을 때의 받침 (0 영, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구): 'n' 없음 · 'l' ㄹ · 'y' 그 밖의 받침
const DIGIT = [ 'y', 'l', 'n', 'y', 'n', 'n', 'y', 'l', 'l', 'n' ];

// 마지막 글자의 받침: 'n' 없음 · 'l' ㄹ 받침 · 'y' ㄹ이 아닌 받침
function lastSound (word)
{
    // 끝에 붙은 괄호·따옴표·별표·마침표·빈칸은 건너뛰고 읽는다
    const s = String(word).replace(/[\s)\]}"'’”★☆.!?·,]+$/u, '');

    if (!s) return 'n';

    const ch = s[s.length - 1];
    const code = ch.charCodeAt(0);

    // 한글: (글자 번호 - 가) % 28 이 받침 번호 (0 = 없음, 8 = ㄹ)
    if (code >= 0xac00 && code <= 0xd7a3)
    {
        const jong = (code - 0xac00) % 28;

        return jong === 0 ? 'n' : jong === 8 ? 'l' : 'y';
    }

    // 숫자: 끝의 0 개수로 십·백·천·만을 읽는다 (10 십, 100 백, 1000 천, 10000 만)
    if (/[0-9]/.test(ch))
    {
        const m = s.match(/[0-9]+$/)[0];
        const zeros = m.length - m.replace(/0+$/, '').length;

        if (zeros === m.length) return 'y'; // 0 = 영
        if (zeros === 0) return DIGIT[Number(ch)];

        return 'y'; // 십(ㅂ)·백(ㄱ)·천(ㄴ)·만(ㄴ)… 모두 ㄹ이 아닌 받침
    }

    // 영어: 대충 읽는 소리로 (l 은 ㄹ, 모음으로 끝나면 받침 없음, 그 밖은 받침)
    const low = ch.toLowerCase();

    if (low === 'l') return 'l';
    if ('aeiouyw'.includes(low)) return 'n';
    if (/[a-z]/.test(low)) return 'y';

    return 'n';
}

// 낱말 + 알맞은 조사. kind = '으로'·'을'·'이'·'은'·'과' (짝인 '로'·'를'·'가'·'는'·'와'를 써도 같음)
export function josa (word, kind)
{
    const pair = PAIRS[kind];

    if (!pair) return `${word}${kind}`;

    const snd = lastSound(word);

    // "으로"는 ㄹ 받침 뒤에서도 "로" (예: 서울로, 칠로)
    if (pair[0] === '으로') return `${word}${snd === 'y' ? '으로' : '로'}`;

    return `${word}${snd === 'n' ? pair[1] : pair[0]}`;
}
