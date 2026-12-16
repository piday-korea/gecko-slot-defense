# 그림·소리·글꼴 출처

| 무엇 | 어디에 쓰나 | 출처 | 라이선스 |
|---|---|---|---|
| 꼬리 미끼 도트 그림, 스킬 아이콘 | 전장(사냥 보너스), 스킬 칸·카드 | v4 프로토타입(`prototype/gecko-slot-defense-v4-landscape.html`)에서 자체 제작. 코드(`src/game/art/pixelArt.js`)로 그림 | 이 프로젝트 소유 |
| 효과음(레버, 릴 멈춤, 리치, 당첨, 잭팟, 동전, 갉기, 물기, 배치, 합체, 레벨업 등) | 슬롯, 전투 | v4 프로토타입과 같은 소리를 코드(`src/game/audio/sfx.js`)로 만듦. 소리 파일 없음 | 이 프로젝트 소유 |
| Galmuri11, Galmuri14 글꼴 | 화면 글자 | [Galmuri](https://github.com/quiple/galmuri) (Lee Minseo), npm `galmuri` 패키지 | SIL Open Font License 1.1 |
| 크레 성장 단계(베이비·아성체·준성체·성체) × 모프 14종 × 동작 5칸(대기 2·공격 2·맞음 1) 도트 그림 시트(`public/sprites/hero/*.png`), 도감 실루엣, 미리보기(`docs/art/morphs-preview.png`) | 전장의 크레, 둥지·먹이주기의 크레, 크레 정보, 모프 슬롯 릴, 모프 도감 | 자체 제작. 코드(`tools/hero-art/`)가 픽셀을 직접 찍어 PNG로 저장(`npm run art:hero`). 외부 이미지·AI 생성 이미지 없음. 그림체 규칙은 `docs/ART_STYLE.md` | 이 프로젝트 소유 |
| 보조 딜러 16종 × 동작 5칸(대기 2·공격 2·맞음 1) 도트 그림 시트(`public/sprites/dealers/*.png`), 도감 실루엣, 슬롯 심볼 8종(게코·도마뱀·뱀·카멜레온·거북·전설·크레 와일드·알, `public/sprites/symbols/*.png`), 미리보기(`docs/art/dealers-preview.png`, `docs/art/symbols-preview.png`) | 전장의 딜러, 소환·정보 창, 도감 딜러 탭(못 뽑은 딜러는 실루엣), 시너지 표시, 슬롯 릴, 설명서 | 자체 제작. 코드(`tools/dealer-art/`)가 픽셀을 직접 찍어 PNG로 저장(`npm run art:dealers`). 외부 이미지·AI 생성 이미지 없음. 그림체 규칙은 `docs/ART_STYLE.md` | 이 프로젝트 소유 |
| 앱 아이콘(`public/icons/*.png`) | 홈 화면에 추가했을 때 아이콘 | 기존 크레(노멀 모프 성체) 도트 그림을 코드로 크게 그려 PNG로 저장해 자체 제작 | 이 프로젝트 소유 |
| 먹이 버프 아이콘(공격·골드·하트·시계·카드·속도·별·경험치·릴), 먹이주기 하트 | 먹이주기 창, 둥지·출발 준비·게임 화면의 버프 표시 | 자체 제작. 코드(`src/game/art/pixelArt.js`, `src/game/scenes/feedScreen.js`)로 그림 | 이 프로젝트 소유 |
| 벌레 특수 능력 표시 기호 | 전장(벌레 머리 위) | 자체 제작. 코드(`src/game/scenes/Game.js`)로 그림 | 이 프로젝트 소유 |
| 벌레 16종(귀뚜라미·황금 귀뚜라미·밀웜·누에·사슴벌레·사마귀·메뚜기·거저리·말벌·장수풍뎅이·말벌 여왕·꼽등이·바퀴벌레·새끼거미·대왕 지네·왕거미) × 동작 7칸(걷기 3·맞음·죽음 2·특수) 도트 그림 시트(`public/sprites/bugs/*.png`), 먹이 심볼 3종(`public/sprites/symbols/f1~f3.png`), 스테이지 배경 3종 × 낮·밤(`public/sprites/stages/*.png`), 미리보기(`docs/art/enemies-preview.png`, `docs/art/symbols-preview.png`, `docs/art/stages-preview.png`), 게임 화면 캡처(`docs/art/screens/*.png`) | 전장(벌레·배경), 새 벌레 안내, 도감 벌레 탭(못 만난 벌레는 실루엣), 설명서, 사냥 보너스, 슬롯 릴 | 자체 제작. 코드(`tools/bug-art/`)가 픽셀을 직접 찍어 PNG로 저장(`npm run art:bugs`). 외부 이미지·AI 생성 이미지 없음. 그림체 규칙은 `docs/ART_STYLE.md` | 이 프로젝트 소유 |
| 둥지 꾸미기 장식(이끼 바닥·코르크 나무·덩굴·반딧불 조명·황금 둥지 테두리) 도트 그림 | 둥지 화면 크레 판 배경, 꾸미기 창 미리보기 | 자체 제작. 코드(`src/game/scenes/decoScreen.js`)로 그림 | 이 프로젝트 소유 |
| 홍보 배너(`public/promo/piday-banner.png`, 원본 파일 이름 "피드고정.png") | 둥지의 [만든 사람] 창 (전투 화면에는 없음) | 개발자(k.pi_day)가 직접 만든 블로그·인스타그램 홍보 그림 | 개발자 소유 |
| 배너 팝업의 개발자 배너(`public/banners/dev-piday-big.png`) | 타이틀·둥지 배너 팝업의 큰 칸 | 위 홍보 배너 원본("피드고정.png")에서 "화이트의 새로운 기준" 글씨·π 로고·"PIDAY CRE" 글자를 잘라 큰 칸 비율(1280×400)의 정가운데에 다시 배치(좌우 여백 같게) | 개발자 소유 |
