# 크레스티드 게코 슬롯 디펜스

주인공 **크레스티드 게코(크레) 한 마리를 키우며**, 입구에서 몰려오는 **곤충 몬스터**를 막아 둥지를 지키는 **슬롯 + 디펜스 + 육성** 게임입니다.

## 게임 소개

- **슬롯 = 육성 엔진**: 슬롯은 도박이 아니라 진행 장치입니다. 릴이 멈출 때의 긴장감과 "팡 터지는" 잭팟 연출이 핵심 재미이고, 결과는 모두 육성으로 이어집니다.
  - **보조 딜러 슬롯**: 크레를 돕는 게코 딜러를 뽑아 보드에 배치합니다. 같은 딜러 3개면 ★ 합체.
  - **주인공 스킬 슬롯**: 크레가 쓸 랜덤 스킬을 뽑습니다. 같은 스킬이 나오면 레벨업.
  - **모프 가챠**: 성체 달성 후 해금. 새 모프로 교체하면 베이비부터 다시 키우되 누적 보너스는 이어집니다.
- **성장 단계**: 베이비(1~20) → 아성체(21~40) → 준성체(41~70) → 성체(71~100)
- **적**: 귀뚜라미·밀웜·누에 같은 잡몹과 사슴벌레·사마귀 보스
- **한 판의 흐름**: 곤충 처치 → 골드로 딜러 슬롯 / 보스 처치 → 슈퍼푸드로 스킬 슬롯 → 판이 끝나면 남은 것들을 먹이로 바꿔 크레의 영구 경험치로
- 화면: 가로 방향, 픽셀아트

자세한 내용은 [기획서](docs/GAME_DESIGN.md)를 보세요.

## 실행 방법

Phaser 4 + Vite(JavaScript)로 만듭니다. 처음 한 번 Node.js(22 이상)를 설치한 뒤:

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` 후 터미널에 나오는 주소(보통 http://localhost:5173)를 열면 게임이 뜹니다.
배포용 파일은 `npm run build`로 `dist/` 폴더에 만들어집니다.

- `main` 브랜치에 Merge되면 GitHub Actions가 자동으로 빌드해 GitHub Pages에 올립니다.
- 예전 프로토타입은 배포 주소 뒤에 `/prototype/`을 붙이면 열립니다.

## 폴더 구조

```
gecko-slot-defense/
├── index.html                  # 게임 입구 페이지 (세로 안내·아이폰 홈 화면 안내 포함)
├── public/                     # 그대로 복사되는 파일: manifest.webmanifest(홈 화면 앱 설정), icons/(앱 아이콘)
├── package.json / vite.config.js
├── src/
│   ├── main.js                 # 게임 시작
│   ├── data/
│   │   ├── slot.json           # 슬롯 확률·당첨표·가격 (밸런스 숫자는 여기)
│   │   ├── enemies.json        # 곤충 체력·속도·골드
│   │   ├── waves.json          # 웨이브 구성 규칙 (임시값)
│   │   ├── dealers.json        # 보조 딜러 능력치·★·시너지
│   │   ├── skills.json         # 크레 스킬
│   │   └── battle.json         # 둥지·크레 공격·각성·사냥 보너스·정산
│   └── game/
│       ├── main.js             # 게임 설정 (높이 720, 가로는 화면 비율에 맞춰 1280~1680)
│       ├── screen.js           # 폰 화면 맞추기 (꽉 채우기·전체 화면·세로일 때 멈춤)
│       ├── fonts.js            # 도트 글꼴(Galmuri) 불러오기
│       ├── slot/slotLogic.js   # 슬롯 규칙 (릴 결과·당첨·보상)
│       ├── battle/battle.js    # 전투 규칙 (웨이브·곤충·딜러·스킬·사냥 보너스·정산)
│       ├── save.js             # 크레 레벨 저장 (localStorage)
│       ├── cloud/              # 구글 계정으로 저장 이어 하기 (Firebase, 주소는 data/cloud.json, 접근 규칙은 firestore.rules)
│       ├── art/pixelArt.js     # 도트 그림 데이터
│       ├── audio/sfx.js        # 효과음 (코드로 만든 소리)
│       └── scenes/             # Boot(로딩) → Title(제목) → Game(슬롯 + 전투)
├── assets/CREDITS.md           # 그림·소리·글꼴 출처
├── .github/workflows/deploy.yml  # GitHub Pages 자동 배포
├── prototype/
│   └── gecko-slot-defense-v4-landscape.html   # 참고용 프로토타입 (단일 HTML)
├── docs/
│   └── GAME_DESIGN.md          # 확정 기획서 (작업 기준 문서)
└── research/
    └── digimon-up-reference.md # 참고 메모 (메커니즘만 참고)
```
