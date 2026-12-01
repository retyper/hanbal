# 예고편 v4 음악 두 곡과 효과음 목록 — 지도 쪽 잔잔한 곡

Status: Research (input to 게임 흐름 순서의 스팀 예고편 콘티 v4 Spec · docs/realm/TRAILER-V4.md, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.5

## Purpose

콘티 v4 는 음악 두 곡으로 간다(지도 쪽 잔잔한 곡 → 전장부터 `bgm_raid_boss.ogg` · 북소리로 이음 · 잔잔한 곡이 없으면 한 곡 높낮이). 이 문서는 세 물음에 저장소 안의 1차 자료(파일 · `public/realm/sfx/CREDITS.txt` 줄 · `src/ui/realm/sound.ts` · `tools/trailer-cut.ts` 줄)로만 답한다.

1. `public/` 에 지도·나라 장면에 맞는 잔잔한 곡이 있는가 (파일 · 길이 · 시작 초 · 만든 곳/권리).
2. 흐름 마디별 효과음 후보 (v1~v3 편집표에 이미 쓴 파일 포함).
3. `tools/trailer-cut.ts` 편집표가 두 곡을 이을 수 있는가, 아니면 무엇이 더 필요한가.

**소리는 귀로 듣지 않았다.** 길이는 파일 머리를 읽어 쟀다(아래 §0). "잔잔하다"는 판단은 CREDITS 의 곡 제목·악기 메모와 `sound.ts` 의 자리 이름에서 왔고, 들어서 확인한 것이 아니다.

## 0. 잰 방법

- WSL 에는 ffmpeg/ffprobe 가 없다(`which ffmpeg ffprobe soxi mediainfo` → 아무것도 안 나옴 · node·python3 만 있음). `trailer-cut.ts` 도 ffmpeg 를 윈도우 경로로 잡는다(`tools/trailer-cut.ts:17`).
- 그래서 길이는 저장소 밖 임시 스크립트(`/tmp/nami-dur/dur.py`, 커밋하지 않음)로 쟀다: ogg 는 마지막 페이지의 granule ÷ 표본율, mp3 는 프레임 머리를 하나씩 세어 더함, wav 는 data 덩이 크기 ÷ (표본율 × 블록 정렬). 아래 길이는 모두 그 출력(소수 첫째 자리)이다.
- 음량(LUFS)·소리 모양(어디서 커지는가)은 디코더가 없어서 재지 못했다. 음량은 CREDITS/`sound.ts` 에 적힌 값만 옮긴다.

## 1. 지도 쪽 잔잔한 곡 — 있다

### 1.1 지금 저장소에 있는 배경 음악 파일 전부

`public/realm/sfx/bgm_*` 는 41개다(위 스크립트 출력). 잔잔한 지도 곡으로 쓸 수 있는 묶음은 **`bgm_map_k1`~`k25`(mp3 25곡)** 하나뿐이다.

- 게임의 지도 음악 자리 `bgm_map` 이 바로 이 25곡을 돈다: `PICK.bgm_map: 'k1'`(`src/ui/realm/sound.ts:24`) · 도는 순서 `ROTATE.bgm_map = ['k1','k12','k5','k19','k3','k6','k14','k20','k9','k13','k22','k7','k17','k23','k4','k11','k15','k21','k10','k16','k24','k2','k18','k25','k8']`(`sound.ts:90`) · 지도 화면은 `map(season) { mode = { bgm: 'bgm_map', … } }`(`sound.ts:486`). 즉 **게임 안에서 지도·나라 판에 실제로 깔리는 곡**이다 — 예고편 지도 숏에 쓰면 "게임 속 그 음악"이다.
- 소리 크기: 모두 -18 LUFS 로 맞췄다(`sound.ts:59` 주석 「모두 -18 LUFS 로 맞춤」). 보스 곡 `bgm_raid_boss.ogg` 도 -18 LUFS(`CREDITS.txt:402`). **두 곡의 바탕 크기가 같다** — 이을 때 한쪽만 크게 튀지 않을 근거.
- 옛 지도 후보(`bgm_map_a`~`g`, `bgm_map_c2`·`c3`·`c4`·`c9`·`c10`)는 CREDITS 에 줄만 남고(`CREDITS.txt:55-67`, `128-132`) 파일은 없다(`ls public/realm/sfx/bgm_map_c*` → No such file). 11-01 에 지도에서 뺐다(`sound.ts:89`).

### 1.2 k 곡 25개 — 길이 · 원곡 · 악기

권리는 25곡 모두 같다: **국립국악원 디지털 이음 · 공공누리 제1유형(출처표시)**(`CREDITS.txt:202-226`). 공공누리 제1유형은 출처를 밝히면 상업적 이용·변경이 된다고 저장소가 적어 두었다(`CREDITS.txt:70`). 출처 문구 틀은 `CREDITS.txt:105`.

| 파일 | 길이 | 원곡 · 악기 (CREDITS 줄) |
|---|---|---|
| bgm_map_k1.mp3 | 72.1s | 「긴난봉가」 1·2·3 · 가야금 · 이어 붙임 (`:202`) — 게임 첫 곡(PICK) |
| bgm_map_k2.mp3 | 22.2s | 「자진난봉가」 1·2 · 가야금 (`:203`) |
| bgm_map_k3.mp3 | 177.0s | 「한갑득류 거문고산조 자진모리」 (`:204`) |
| bgm_map_k4.mp3 | 135.1s | 「상령산」 · 양금 · 이어 붙임 (`:205`) |
| bgm_map_k5.mp3 | 77.9s | 「아리랑 01·02」 · 가야금 (`:206`) |
| bgm_map_k6.mp3 | 28.9s | 「밀양아리랑」 · 가야금 (`:207`) |
| bgm_map_k7.mp3 | 36.1s | 「뱃노래」 · 가야금 (`:208`) |
| bgm_map_k8.mp3 | 24.1s | 「상주모심기」 · 가야금 (`:209`) |
| bgm_map_k9.mp3 | 51.5s | 「정선아리랑」 · 가야금 (`:210`) |
| bgm_map_k10.mp3 | 28.9s | 「한오백년 02」 · 가야금 (`:211`) |
| bgm_map_k11.mp3 | 48.1s | 「진도아리랑」 · 가야금 (`:212`) |
| bgm_map_k12.mp3 | 126.5s | 「현악영산회상 중 타령」 · 정악 가야금 · 통째 곡 (`:213`) |
| bgm_map_k13.mp3 | 71.5s | 「수연장지곡」 · 거문고 · 통째 곡 (`:214`) |
| bgm_map_k14.mp3 | 78.7s | 「우조가락도드리」 · 양금 (`:215`) |
| bgm_map_k15.mp3 | 101.6s | 「방아타령」 · 산조 가야금 (`:216`) |
| bgm_map_k16.mp3 | 83.9s | 「25현가야금을 위한 변주곡 한오백년」 (`:217`) |
| bgm_map_k17.mp3 | 135.7s | 「귀인」 · 정악 아쟁 · 큰 대목을 눌러 크기 맞춤 (`:218`) |
| bgm_map_k18.mp3 | 132.2s | 「우조초수대엽」 · 양금 · **조각마다 끝을 잦아들게 하고 쉼을 둠** (`:219`) |
| bgm_map_k19.mp3 | 36.1s | 「닐리리아」 · 가야금 (`:220`) |
| bgm_map_k20.mp3 | 68.6s | 「도라지」 · 가야금 (`:221`) |
| bgm_map_k21.mp3 | 76.9s | 「아리랑 03·04」 · 가야금 (`:222`) |
| bgm_map_k22.mp3 | 72.1s | 「천안삼거리」 · 가야금 (`:223`) |
| bgm_map_k23.mp3 | 61.8s | 「한강수타령」 · 가야금 (`:224`) |
| bgm_map_k24.mp3 | 42.7s | 「자진한강수타령」 · 가야금 (`:225`) |
| bgm_map_k25.mp3 | 88.7s | 「창부타령」 · 가야금 (`:226`) |

### 1.3 예고편 지도 쪽에 쓸 후보 (제목·악기로 고른 것 · 귀로 확인 필요)

콘티의 지도 쪽은 v3 기준 약 5초(26.1~31.1초 · `docs/realm/TRAILER.md:31`)이고, v4 에선 「나라 고르기 → 땅 넓히기 3초 타임랩스」 정도다(Chart ag-1ky Notes). 어느 곡이든 길이는 넉넉하다(가장 짧은 k2 도 22.2s).

- **k1 「긴난봉가」(72.1s)** — 게임 지도 음악의 첫 곡(`sound.ts:24`, `:90` 맨 앞). 새 판을 시작하면 처음 듣는 곡이라 "나라 고르기" 마디와 맞는다. 조각을 이어 붙인 곡이라(`CREDITS.txt:202`) 0초가 첫 조각의 시작이다.
- **k13 「수연장지곡」 · 거문고(71.5s)**, **k12 「영산회상 타령」 · 정악 가야금(126.5s)** — 통째 곡(`sound.ts:59` 「통째 곡 다섯(k12~k16)」). 민요 선율이 아니라 정악이라 말 없이 깔리기 좋을 것이라는 **추정**.
- **k18 「우조초수대엽」 · 양금(132.2s)** — 조각 사이에 **쉼이 있다**(`CREDITS.txt:219`). 짧은 숏에선 쉼에 걸려 소리가 비는 위험이 있다 → 시작 초를 귀로 골라야 한다.
- 피할 것(추정): 아리랑 계열(k5·k6·k9·k11·k21)은 널리 아는 선율이라 "게임 소리"보다 "민요"로 읽힐 수 있다. 장단이 빠른 자진 계열(k2·k3·k24)은 "잔잔"과 어긋날 수 있다.

**쓸 만한 시작 초:** 1차 자료로는 정할 수 없다. 이어 붙인 곡(k1~k11, k18~k25)은 0초가 조각 머리라는 것까지만 CREDITS 로 안다. 그 밖의 시작 초는 윈도우 쪽에서 듣거나 ffmpeg `ebur128`(이미 `trailer-cut.ts:338` 이 쓰는 필터)로 순간 음량을 재서 골라야 한다.

### 1.4 그 밖에 "잔잔"으로 쓸 수 있는 것 (곡이 아닌 바탕)

- `op2_pad.ogg`(30.0s · -24 LUFS · 고리) · `op2_daegeum.ogg`(28.0s · -20 LUFS) 와 각 `_alt` — 새 오프닝 v5 음악 재료, **Google Gemini 음악 만들기 · 2026-12-01 생성**(`CREDITS.txt:424-431`). 오프닝 장면표 `src/ui/realm/opening-score.ts` 가 쓴다(`CREDITS.txt:419`). 지도 곡 대신 "판 밑 깔개"로 쓸 수는 있으나 게임 지도 화면의 실제 음악은 아니다.
- 계절 바람소리 `amb_spring_a.ogg`(26.1s) · `amb_summer_b.ogg`(14.5s) · `amb_autumn_b.ogg`(19.5s) · `amb_winter_b.ogg`(20.6s) — 모두 Freesound CC0(`CREDITS.txt:16-24`). 게임 지도에서 음악 밑에 함께 돈다(`sound.ts:486` `amb: amb_${season}`). 타임랩스에서 계절이 넘어갈 때 겹쳐 쓸 수 있다.

### 1.5 전장 쪽 곡 (정해진 것 확인)

- `bgm_raid_boss.ogg` · 181.8s · **Google Gemini 음악 만들기(Lyria) · 2026-11-22~23** · -18 LUFS(`CREDITS.txt:402`). v0~v3 편집표 모두 `musicFrom: 38.0` 으로 쓴다(`trailer-cut.ts:44`, `:64`, `:119`, `:215`). "38초부터 · 13초 무렵 커짐"(`TRAILER.md:112`, `:192`).
- 이 곡의 권리 메모는 "Gemini 로 만든 곡"뿐이다 — 이용 조건 문구는 CREDITS 에 없다(→ 열린 물음).

## 2. 흐름 마디별 효과음 후보

표의 "v1/v2/v3" 칸은 그 편집표에서 이미 쓴 줄이다. 길이는 §0 스크립트 출력. 권리는 CREDITS 줄.

| 마디 | 후보 파일 (길이) | 게임에서 쓰는 곳 | 편집표에 쓴 곳 | 권리 (CREDITS) |
|---|---|---|---|---|
| 나라 고르기 | `tap_map_g1.wav`(0.5s · 바둑알 두는 소리) | `PICK.tap_map: 'g1'`(`sound.ts:46`) | — | 공유마당 · 공공누리 1유형 (`:90`) |
| 〃 (도읍 누름 · 끝맺음) | `tap_coin_g1.wav`(0.7s · 엽전 찰랑) | 얻음 칩 `tap_coin`(`app.ts:8445`) | v3 지도 +2.6s(`trailer-cut.ts:245`) | 공공누리 1유형 (`:75`) |
| 〃 (지도 열림) | `war_drum_c4.ogg`(2.5s) | `PICK.war_drum: 'c4'`(`sound.ts:43`) | v1·v2·v3 지도 첫 박(`:86`, `:151`, `:244`) | Freesound 621326 CC0 (`:162`) |
| 행군 | `march_go_c8.ogg`(3.0s · 자갈길 행군 + 뿔나팔) | `marchSfx`(`app.ts:8558`) | — | Freesound 480675 + 뿔나팔 · CC0 (`:163`) |
| 〃 | `tap_move_g1.wav`(1.1s · 말발굽 걷기) | `PICK.tap_move: 'g1'`(`sound.ts:46`) | — | 공유마당 CC BY · 김용배 (`:81`) |
| 땅빛 바뀜 · 계절 넘김 | `season_turn_c1.ogg`(2.9s · 징) | `ding(snd('season_turn'))`(`app.ts:7219`) | — | Freesound 121800 CC0 (`:126`) |
| 〃 (얻음) | `tap_coin_g2.wav`(0.7s) | `PICK.tap_coin: 'g2'`(`sound.ts:46`) | — | 공공누리 1유형 (`:76`) |
| 전장 열림 | `tap_drum_g1.wav`(0.9s) · `war_bell_c5.ogg`(2.7s · 징) | 전장 `openDrum`·`openBell`(`battlefield.ts:375`) | tap_drum: v3 지휘 +0.35(`:228`) | 공공누리 1유형 (`:87`) · 공유마당 CC BY (`:164`) |
| 전장 · 돌격 | `cmd_charge_m1.ogg`(3.5s) · `war_cry_h1.mp3`(1.9s) · `war_drums_a.ogg`(7.4s) | 전장 `cry: snd('war_cry')`(`battlefield.ts:375`) | v1·v2·v3 (`:79-80`, `:142-143`, `:229-231`) | 돌격=Freesound 350425+563011 CC0 (`:156`) · war_cry_h1 = 「형 · 전투시작함성」 출처 미기재 (`:325`) · war_drums_a Freesound 274223 CC0 (`:26`) |
| 전장 · 맞붙음 | `battle_clash_g3.mp3`(2.3s) · `battle_melee_c2/c4/c5.ogg`(0.6s~) | `PICK.battle_clash: 'g3'`(`sound.ts:34`) | v2 `:144` · v3 `:232-235` | Freesound 175951·479537 CC0 (`:113-114`) · melee 는 Freesound CC0 (`:175-178`) |
| To the King | `public/realm/voice/cavalry-en.ogg`(1.1s · 영어 구령) · `field_hoof_loop.ogg`(3.7s) · `horn_victory_a.ogg`(4.4s) | 기병 원군 「To the King!」(`src/i18n/en.ts:2324`) · `win: snd('horn_victory')`(`battlefield.ts:373`) | v2 `:145-147` · v3 `:237-239` | 말발굽 = horses_a·b·c 겹침 CC0 (`:195`, `:417`) · 뿔나팔 Freesound 539956 CC0 (`:36`) · **cavalry-en.ogg 는 CREDITS 줄 없음**(voice 폴더) |
| 겨루기(일기토) | `duel/intro_a.ogg`(1.9s) · `duel/riser_h.mp3`(5.1s) · `duel/perfect_h.mp3`(1.7s) · `duel/perfect_h1.mp3`(1.2s) · `duel/crit_a.ogg`(0.7s) · `cmd_duel_c1.ogg`(2.2s · 칼 뽑는) | 겨루기 시험판 `sfx/duel/`(`CREDITS.txt:284`) · `cmd_duel`(`battlefield.ts:363`) | intro_a v3 `:253` · perfect_h + crit_a v1·v2·v3 (`:91-92`, `:156-157`, `:256-257`) | intro_a Freesound 541029 CC0 (`:309`) · crit_a Freesound 370204 CC0 (`:291`) · perfect_h 「형 · 정확」 **게임에선 안 씀**(`:314`) · riser_h 「형」(`:322`) · cmd_duel 공유마당 CC BY (`:154`) |
| 밧줄(사로잡기) | `cmd_capture_c1.ogg`(1.9s · 올가미 돌림·던짐) · `capture_b.ogg`(0.8s · 족쇄) · `capt_lock_g4.wav`(3.5s · 사내들 환호) · `raid/fall_1.ogg`(0.6s) | `capture: snd('cmd_capture')`, `caught: snd('capt_lock')`(`battlefield.ts:363`, `:373`) · 환호 설명 `sound.ts:52-53` | capture_b + capt_lock v1·v2·v3 (`:82-83`, `:148-149`, `:224-226`) · fall_1 v3 `:226` | cmd_capture Freesound 719638 CC0 (`:139`) · capture_b Freesound 581268 CC0 (`:49`) · capt_lock 공공누리 1유형 (`:282`) · fall_1 SoundBible CC BY 3.0 (`:400`) |
| 담판(옥중 설득) | `woo_break_g1.mp3`(4.5s · 마음의 벽 무너짐 · 맑은 방울) | `ding(snd('woo_break'))`(`app.ts:5168`, `:5174`) · 설명 `sound.ts:48` | — | 공유마당 「마법과 벨 소리」 CC BY (`:262`) |
| 등용 | `hire_go_g3.mp3`(5.8s) · `dex_new_c3.wav`(3.0s · 거문고 「도~」) | 고용 `hire_go`(`app.ts:7494`) · `dex_new`(`app.ts:8113`) | hire_go v1·v2·v3 (`:85`, `:150`, `:242`) | 공유마당 국악 효과음 #355 CC BY (`:189`) · dex_new_c3 CC0 (`:54`) |
| 각성 | `ax_rise_g2.mp3`(8.6s · 차오름) · `ax_flash_g3.mp3`(3.6s · 트레일러 히트) · `ax_crane_g1.mp3`(2.9s · 두루미) · `ax_tiger_g2.mp3`(2.7s) · `raid/skill_hit.ogg`(2.1s) · `raid/bolt_1.ogg`(1.1s) · `raid/level.ogg`(0.9s) · `tap_bell_g2.wav`(0.9s) | `PICK.ax_*`(`sound.ts:54`) | flash v1·v2·v3 · crane v1b·v2·v3 · tiger v1a(`:275`) · skill_hit/bolt/level v3 (`:247-254`) | ax_rise 공유마당 CC BY (`:233`) · ax_flash 공유마당 CC BY (`:237`) · crane (`:246`) · tiger (`:239`) · raid/* Pixabay Content License (`:369`, `:373-374`) |
| 대두목 · 구미호 | `raid/earth_1.ogg`(1.2s) · `raid/hit_c2.ogg`(0.5s) · `raid/boss_f_laugh_1/2.ogg`(3.5s) · `raid/wind_2.ogg`(1.1s) · `raid/fire_1.ogg`(1.0s) · `raid/boss_f_scream_1.ogg`(3.1s) · `war_drums_b.ogg`(8.3s) | 열전 보스 | v2·v3 (`:158-163`, `:259-266`) | earth/wind/fire Pixabay (`:371-374`) · hit_c2 SoundBible CC BY 3.0 (`:394`) · **boss_f_laugh/scream 의 CREDITS 줄은 찾지 못함** · war_drums_b Freesound 342465 CC0 (`:27`) |
| 끝 카드 | `cmd_drum_c1.ogg`(4.3s · 북 빠르게) | `drum: snd('cmd_drum')`(`battlefield.ts:363`) | v1·v2·v3 로고 (`:97`, `:164`, `:267`) | 공공누리 1유형 (`:141`) |

**곡 → 곡 잇는 북소리 후보:** `war_drums_a.ogg`(7.4s · 「War Drum Loop」) · `war_drums_b.ogg`(8.3s · 「Tribe Drum Loop」) · `war_drums_b2.wav`(2.0s · 게임이 쓰는 2초판 · `sound.ts:15`, `:63`) · `cmd_drum_c1.ogg`(4.3s) · `tap_drum_g1.wav`(0.9s · 느린 북). 지도 → 전장 경계에 2초 안팎이면 `war_drums_b2.wav` 나 `war_drum_c4.ogg`, 길게 끌려면 `war_drums_a/b.ogg`.

**v1~v3 편집표가 쓴 파일은 모두 있다:** `trailer-cut.ts` 의 `${SFX}…` 와 `public/realm/voice/…` 경로 39개(중복 뺌)를 하나씩 `test -f` → 전부 `ok`(MISSING 0). v1a 가 변수로 넘기는 `ax_tiger_g2.mp3`(`:275`)도 `public/realm/sfx/` 에 있다.

## 3. `trailer-cut.ts` 가 두 곡을 잇는가 — 지금은 아니다

### 3.1 지금 구조 (한 곡)

- 편집표 꼴: `interface Edl { music: string; musicFrom: number; musicGainDb: number; … musicVol?: [number, number][]; musicGap?: [number, number]; … }`(`tools/trailer-cut.ts:29`). **곡 자리는 문자열 하나**다.
- 입력: `args.push('-ss', String(edl.musicFrom), '-t', String(total), '-i', edl.music)`(`:317`) — 곡 하나를 시작 초부터 영상 길이만큼 읽는다.
- 효과음이 있으면 그 한 곡에 `volume=musicGainDb` → `musicVol`(초·dB 열쇠 칸을 곧게 이은 식 · `:323-324`) → `musicGap`(구간 0배 · `:325`)을 곱해 `[mus]` 하나를 만들고(`:326`), 효과음들을 `adelay` 로 얹어 `amix`(`:327-332`).
- 곡을 바꾸는 시각·두 번째 시작 초·크로스페이드 같은 칸은 없다.

### 3.2 코드 없이 되는 길 — 미리 이어 붙인 한 파일

- `--edl <파일.json>` 이면 JSON 편집표를 그대로 읽는다(`:275` 의 마지막 갈래 `JSON.parse(readFileSync(which, 'utf8'))`). `music` 은 아무 경로나 된다(`-i edl.music`).
- 그래서 윈도우 쪽에서 ffmpeg 로 「k곡 a~b초 → 북 → bgm_raid_boss 38초~」를 한 파일로 구워 `D:/에셋창고/trailer/v4/` 에 두고 `music` 에 그 경로, `musicFrom: 0` 을 주면 지금 도구 그대로 두 곡이 이어진다. 두 곡 모두 -18 LUFS 라(§1.1) 붙인 뒤 `musicVol` 로 높낮이를 다시 줄 수 있다.
- 단점: 잇는 자리(초)가 편집표가 아니라 굽는 명령에 들어가, 숏 길이를 바꾸면 다시 구워야 한다.

### 3.3 편집표에서 하려면 더 필요한 것

`Edl` 에 곡 목록 칸을 더하고 `cut()` 의 음악 부분을 넓힌다 — 예:

```ts
music2?: { file: string; from: number; at: number; gainDb?: number; fade?: number }
```

필요한 일(모두 `trailer-cut.ts:315-333` 안):
1. 둘째 곡 입력 `-ss from -t (total-at) -i file` 을 더하고, 효과음 입력 번호(`mi + 1 + k`, `:330`)를 한 칸 민다.
2. 첫 곡은 `at` 에서 `afade=t=out`, 둘째 곡은 `adelay=at` + `afade=t=in`(또는 둘을 `acrossfade`).
3. `musicVol`·`musicGap` 을 두 곡을 섞은 `[mus]` 뒤에 걸어 지금처럼 한 줄 높낮이로 남긴다(또는 곡마다 따로).
4. 효과음 없는 갈래(`:319`)도 같은 두 곡 섞기를 쓰게 한다.

북소리 다리는 지금 있는 `sfx` 칸으로 얹으면 되므로 새 칸이 필요 없다.

## Open questions / gaps

- **잔잔한 곡의 실제 결과 시작 초:** 귀로 듣지 못했고 WSL 에 디코더가 없어 음량 곡선도 재지 못했다. k1·k12·k13·k18 중 어느 곡 몇 초부터인지는 윈도우 쪽 검수자가 듣거나 `ebur128` 로 재서 정해야 한다.
- **`bgm_raid_boss.ogg`(Gemini Lyria) · `op2_*`(Gemini) 의 상업 이용 조건:** CREDITS 는 "Gemini 로 만든 곡"이라고만 적었다(`CREDITS.txt:402`, `:424-431`). 스팀 예고편에 써도 되는 조건인지 적힌 1차 자료가 저장소에 없다.
- **출처가 비어 있는 파일:** `war_cry_h1.mp3`(「형 · 전투시작함성」만 · `:325`), `duel/perfect_h.mp3`·`riser_h.mp3`(「형」만 · `:314`, `:322`), `public/realm/voice/cavalry-en.ogg`·`raid/boss_f_laugh_*`·`raid/boss_f_scream_*`(CREDITS 에서 줄을 찾지 못함). 예고편에 계속 쓰려면 출처를 채워야 한다.
- **"땅빛이 바뀌는 순간" 전용 소리:** 게임에 고을 땅빛 바뀜에 붙은 소리를 찾지 못했다(`app.ts` 에서 `snd(` 호출 중 고을·점령 쪽을 grep 했으나 없음). 계절 징(`season_turn`)·엽전(`tap_coin`)·행군(`march_go`)으로 대신하는 것은 추정이다.
- **아리랑 등 널리 아는 민요 선율을 예고편에 깔아도 되는가**(공공누리 1유형으로 권리는 되나 인상 문제)는 콘티 쪽 판단이다.
