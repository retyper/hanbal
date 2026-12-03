# Claude → Codex(챗지피티) 넘김 · 2026-12-03 새벽

형 12-03: 「주간 한도 모자라서 이제 챗지피티한테 시킬 건데, 한 일이랑 해야 할 거 빠짐없이 넘겨」.
이 문서 하나로 이어서 일할 수 있게 적었다. 자세한 근거는 각 줄의 파일에 있다.

## 0. 먼저 지킬 것 (어기면 사고가 난다)
- **C 드라이브(고장 난 SSD)를 건드리지 않는다.**
  - C 를 훑지 않는다. 큰 파일을 C 에 쓰지 않는다.
  - 임시 파일은 `D:/에셋창고/tmp/` 나 저장소 `tools/out/` 에 둔다. TEMP·TMP 도 D 로 잡는다. (CLAUDE.md 맨 위)
- **답과 화면 글은 한글로 쓴다.** 형은 반말로 「형」이라 부르는 사이다.
  - 화면 글에 긴 줄표(—)를 쓰지 않는다.
  - 조사는 `josa()` 로 붙인다.
  - 시스템 글은 존댓말로 쓴다.
- **배포:** master 에 푸시하면 GitHub Actions 가 https://retyper.github.io/hanbal/realm.html 로 배포한다.
  - 올리기 전에 `npx tsc --noEmit`, `npm run lint:assets`, `npm test`(약 23분, node --test)를 돌린다.
  - 12-03 에 GitHub 이 푸시 신호를 놓친 적이 있다. 런이 안 생기면 `gh workflow run deploy.yml --ref master` 로 띄운다.
- **포트:** 5173 은 형 것이라 쓰지 않는다. 시험은 5174, 검수는 5190 을 쓴다. 띄운 서버와 node 는 `taskkill /PID <id> /T /F` 로 끈다(TaskStop 만으로는 자식이 남는다).
- **승인된 그림 갈아 끼우기와 게임에 넣기는 형 확인 뒤에 한다.** 형이 시킨 것만 바로 넣는다.
- **메모리:** 형 PC 는 24GB 이고 WSL2(무기크루)가 약 10GB 를 쓴다. 무거운 일은 한 번에 하나만 한다. 12-03 새벽에 메모리가 모자라 검사 하나가 멈췄다.

## 1. 이번 세션에 한 일 (모두 master 에 올라가 배포 성공)
| 커밋 | 내용 |
|---|---|
| 21b62a515 | 전장 고침 다섯: 대승 뒤 검은 화면 · 원군이 본대를 끌어감 · 적은 인원이 넓게 퍼짐 · 인원보다 많이 보이는 병사 그림 · 저사양 흐림 |
| 0f6b0d223 | ① 장수가 모두 견지 아라로 서던 것을 고쳤다(전장이 장수 번호로 띠를 찾던 버그 → `battlefield.ts` 가 `heroStrips` 를 넘김 → `field-main` → `viewArt.ts heroKey`) ② 명령 그림을 한 표 `src/field/mainCmdIcons.ts` 로 모았다(둥근 그림 15장 `public/realm/ui/cmd/` · 돌격≠내닫기 · 방진·화살비·옆치기 깃발 교체 · HUD 의 남은 깃발 둘도 교체) ③ 강 없는 들판 양 끝 이음매·잘린 천막(`P.field.meadowCutPx`) ④ **에셋 관문**(아래 2장) |
| 679168e16 | 번예 단비(`gen-bdanbi` + 새 `-x`) · 험측 하늘(`gen-base-g-15-shaman-man(-x)`) 전투 띠를 다시 넣었다. 하네스 합격, 눈 검수 같은 사람 |
| 0ab6d04bd · 85a7ae266 | 진행 기록 `PROGRESS-20261203.md` · HANDOFF 맨 위 줄 |

이 밖에 한 것:
- **WSL2 전환 끝(형 승인).**
  - `C:\Users\my\.wslconfig`: memory=10GB · processors=8 · swap 은 D:\wsl\swap.vhdx.
  - 배포판 vhdx 는 `D:\wsl\Ubuntu\ext4.vhdx` 에 있다.
  - git status 가 278초에서 3.4초로 줄었다.
  - 무기크루 루프는 둘 다 켜 있다. 우리 것은 `/home/my/arrow_game_one`(동시 2), 형의 trueenglish 는 원래대로다.
  - 우리 무기크루 게이트에 에셋 린트를 더했다(WSL 복제본 mc/main 의 c64435582 `.mugicrew/config.toml`).
- **C 정리 23GB(형 승인):** 옛 Codex 기록, 윈도우 임시 폴더, 옛 Codex 그림을 D 로 옮겼다. **NVIDIA Downloader 1.5GB 는 보호 경로라 형이 직접 지운다.**
- 기억 파일 `asset-gate-pyramid.md` 를 새로 썼고, D:/C-백업-20261130/claude-memory 에도 복사했다.

## 2. 에셋 관문 — 앞으로 그림을 넣을 때마다 이 길로 (`docs/realm/production/ASSET-GATE.md`)
원칙: **형이 한 번 지적한 흠은 기계가 매번 보는 검사로 바꾼다** (감자 피라미드: 구조 → 린트 → 검증 → 짧은 글 → 형은 증거 그림만 본다).
- `npm run lint:assets` (`tools/asset-lint.mjs`)
  - L1 장수가 제 띠로 서는가
  - L2 대두(등신 남 3.6 · 여 3.25 문턱)
  - L3 서기↔공격 옷 색
  - L4 띠 파일
  - L5 명령 그림 겹침·옛 깃발 경로
  - L6 눈 검수 결과
- 기준선 `tools/asset-lint-baseline.json` 은 **줄기만 한다.**
  - 고치면 `--shrink` 로 뺀다.
  - 새 흠은 기준선에 넣지 말고 원인을 고친다.
  - 새 검사를 처음 들일 때만 `--init-new-checks` 를 쓴다.
- **눈 검수** `node --experimental-strip-types --no-warnings tools/asset-vision.mjs <띠 열쇠…>`
  - Claude API 가 서기·걷기·공격 셋·움찔을 보고 「같은 사람인가」를 답한다.
  - 결과는 `tools/asset-vision-cache.json` 에 파일 sha1 으로 묶인다. **띠를 바꾸면 이걸 돌려 캐시를 같이 커밋해야 L6 이 통과한다.**
  - 키는 `~/.keys/클로드키.txt` 에 있다(찍지 않는다).
  - effort 는 medium 이 기본이다. low 는 단비를 놓쳤다.
  - 띠 하나에 1.5천+0.2천 토큰이 든다.
  - Claude API 를 못 쓰면 줄 그림(`D:/에셋창고/tmp/asset-vision/<띠>.png`)을 눈으로 보고 판정한다. 그 경우 캐시는 손대지 말고, 형에게 「눈 검수 대기」로 알린다.
- 증거판: `node --experimental-strip-types tools/asset-lint.mjs --sheet` → `D:/에셋창고/tmp/asset-lint/sheet-L2·L3`.
- 시험 `tests/field/hero-strip.test.ts`: 장수 띠 고름, 명령 그림 겹침.
- 지금 상태:
  - L1 0 · L2 13 · L3 1 · L4 0 · L5 0 · L6 107 (모두 기준선 안 · 새 실패 0).

## 3. 해야 할 것 (차례대로)
### 3-1. 형 확인 기다리는 것
1. **대무신·다물·주몽 공격 칸을 다시 그린 띠**(스테이징 끝, 아직 안 넣음)
   - 파일: `D:/에셋창고/fix-1203/stage/gen-{daemusin,damul,jumong}.png` (공격 칸 12~17 만 바꿈 · 나머지 칸은 원래 띠와 바이트까지 같다)
   - 비교판: `D:/에셋창고/fix-1203/stage/before-after.png`
   - 하네스: 공격 끝→서기 튐 0~1px · 잘림 없음.
   - 눈 검수: 다물·주몽은 같은 사람이다. 대무신은 손대지 않은 맞음 칸 18 이 아직 수염 난 얼굴이다(다음에 그 칸도).
   - 형이 좋다 하면 다음 차례로 넣는다.
     1. `public/realm/anim-px/` 로 복사한다.
     2. `asset-vision.mjs gen-daemusin gen-damul gen-jumong` 를 돌린다.
     3. `npm run lint:assets -- --shrink` 를 돌린다.
     4. tsc 와 시험을 돌리고 커밋한다.
   - 굽기 도구는 `tools/out/male-base/n2/fix1203-splice.py`, 활 시위 좌표는 `bow-points-fix1203.json` 에 있다.
2. **타이틀(「아무 키나 누르세요」 화면) 영상:** 형이 A/B 를 고르는 중이다(`D:/에셋창고/title-1203/TITLE-A.png · TITLE-B.png` · B 추천 · 흠: 위 30% 로고 자리가 좁다).
   - 고르면 Flow 로 8초 되풀이 영상을 만든다. 처음과 끝 장을 고른 그림으로 하고, 한 장면은 한 번, 다시 만들기도 한 번까지다.
   - 그다음 `public/realm/title/start-16x9.mp4·jpg` 를 바꾼다. 해 동그라미가 있는 옛 정지 그림도 바꾼다.
   - 형이 화낸 점: 쇠비·주몽·배경을 짜깁기한 지금 영상은 「덜덜거리고 의미 없다」. 오프닝(?op)이 아니라 **타이틀 화면** 이다.
   - 주소는 realm.html 이다(hanbal 루트가 아니다).

### 3-2. 그림 숙제 (Codex 그림 → 굽기 → 하네스 → 눈 검수 → 린트)
1. **눈 검수 숙제 102띠**(`docs/realm/production/ASSET-VISION-WORKLIST-20261203.md` · 공격 칸 걸린 것과 확신 높은 것부터)
   - 고치는 길은 이번 밤에 검증한 **STR·FIX 틀** 이다.
     - 서기 칸은 그대로 둔다.
     - 걸린 동작 판만 「서기를 IMAGE 2 로 붙여」 다시 주문한다.
     - 남자는 BH 장면(`tools/out/male-base/n2/bh-scenes.py` · `bh-scenes-atk.py`)을 쓴다.
     - 여자는 AWR(`tools/out/aw1-line/awr/scene-pack-awr.py` · `bake-awr.sh`)을 쓴다.
     - 활은 시위·화살을 코드로 얹는다(`bowstring.py`).
   - 주문 형식은 `D:/에셋창고/CLAUDE-TO-CODEX-NOW.md` 맨 위 ★「12-03 STR」·「12-03 FIX」 덩이를 따른다. 실행 지시 글은 `D:/에셋창고/tmp/codex-exec/prompt-strip-1203.md · prompt-fix-1203.md` 에 있다.
   - **승인된 띠라 넣기는 형 확인 뒤** 이다(위 1번처럼 stage 와 비교판을 만든다).
2. **L2 대두 13띠:** 험측 돌개(+각성) · 읍차 가람 · 을음 · 삼로 과하 · 살해 마파람 · 살해 매눈 · 견지 서늘 · 대왕 다물 · 피도간 · 선인 압록 · 우태 명솔 · 읍차 우레.
   - 하늘처럼 초상(원화)으로 BH 새 비율 서기부터 다시 그린다. 옛 띠를 따라 그리지 않는다.
3. **각성 띠 `gen-aw1-bdanbi`:** 옛 그림이다(서기↔공격 다른 사람 · 큰 머리일 수 있음). 이번 범위 밖이라 남겨 두었다.
4. 앞서부터 남은 것(PROGRESS-20261202 · 기억):
   - 거절된 판 자리를 비각성 칸으로 채운 여장수 열둘은 아직 안 넣었다(`tools/out/aw1-line/awr/refused.md`).
   - 비각성이 옛 방식인 4명(신귀간·물가·완·오름비)이 남았다.
   - `gen-w-bow` 가 남자처럼 보인다.

### 3-3. 코드·게임
1. **전장 장수 그림 확인:** 본편 출정 판에서 우리 장수와 적장이 제 얼굴로 나오는지 화면으로 한 번 본다(코드와 시험은 통과 · 실제 판 눈 확인은 아직).
   - 명령 단추의 장수 칸(내닫기·기술·모여라)과 활 칸(화살비)도 화면으로는 아직 안 봤다. 돌격·방진만 헤드리스로 확인했다(`tools/field-marks-shot.ts`).
2. **본편 카드 전투 화면**(`src/ui/realm/battlefield.ts:858` · `howwin.ts`)은 아직 옛 `flag/flag-*.png` 그림을 쓴다. 형이 지적한 것은 전장이었지만, 같은 결로 바꿀지 형에게 묻는다.
3. **무기크루 ag-ikr 착륙분:** WSL 복제본 master 에서 윈도우 master 로 옮겨 시험하고 푸시한다(지난 세션부터 남음 · 기억 `mugicrew-wsl-clone`).
4. HANDOFF.md 의 11-30 형 폰 지적 중 남은 것:
   - 열전 레벨업 30초 자동 선택
   - 목책 5개 최대·방향
   - 전환 깜빡임 최적화
   - 불가사리 공격 자세
   - 신지 너울 각성 연출

### 3-4. 형 몫
- NVIDIA Downloader 1.5GB 지우기(보호 경로).
- 백신에서 `D:\wsl` 빼기(제안만 했다 · 설정은 형이 한다).
- WSL 메모리가 모자라면 `.wslconfig` 에 `[experimental] autoMemoryReclaim=gradual` 을 넣을 수 있다. 시스템 설정이니 형에게 먼저 묻는다.

## 4. 살아 있는 것
- 형의 Codex 앱(codex.exe 14652 · 16652)은 건드리지 않는다.
- `D:\에셋창고\tmp\claude-watch-20261203-night\watch.mjs`(node 79884)는 이 세션이 띄운 것이 아니다.
- WSL 무기크루 루프 둘이 켜 있다. 형이 PC 를 쓸 때 무거우면 `mugicrew loop stop` 으로 끈다(한 번이면 하던 일을 끝내고 멈춘다). wsl.exe 로 넘길 명령은 `tools/out/mugicrew/*.sh` 파일로 만들어 `MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu -- bash -l /mnt/d/...` 로 돌린다.
