/**
 * 공통 UI 재질·글꼴 키트 (12-01 · tools/out/screens-1201/MEGAHIT-PLAN.md ①) — 본편 DOM 화면의 판·단추·탭·막대를 「한 집에서 나온 물건」처럼.
 * 새로 디자인하지 않는다: 지금 쓰는 값(어두운 갈색 판 · 금빛 글 · 청동 테 · 쇠판/금판 그림 단추)을 토큰으로 올리고, 화면마다 달랐던 것을 거기에 맞춘다.
 * 맨 뒤에 붙는다(app.ts) — 배치(가로 화면 자리·크기 규칙)는 건드리지 않고 겉(글꼴·빛·테·막대)만 덮는다. 되돌리려면 app.ts 에서 UIKIT_CSS 한 줄을 빼면 된다.
 * 움직임은 transform·opacity(·scale)만, 화면 가득한 filter·backdrop-filter·큰 blur 없음 (기억 mobile-gpu-layer-limit). __ART__ 는 app.ts 가 바꿔 넣는다.
 */
export const UIKIT_CSS = `
/* ── 토큰 — 지금 게임이 쓰는 값 그대로 (appstyle .ap 의 --gold·--ink·--line·--mute · 판 그림의 가운데 빛 · 금판 단추의 글 빛) */
:root {
  --bg-0: #17110c; --bg-1: #1f1710; --bg-2: #2a1f16;
  --line: #4d3b26; --line-hi: #8a6a3a;
  --gold: #d9b36a; --gold-hi: #ffe2a0;
  --ink: #e9e2d4; --ink-dim: #ada391;
  --font-display: 'Song Myung', 'Gowun Batang', 'Batang', serif;
  --font-serif: 'Gowun Batang', 'Apple SD Gothic Neo', 'Batang', serif;
  --font-body: 'Gowun Dodum', system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
  --font-num: 'Barlow Condensed', 'Gowun Dodum', system-ui, sans-serif;
  --shadow-panel: 0 8px 24px #0009, inset 0 1px 0 #f0d3941f;
  --ease-pop: cubic-bezier(.34, 1.56, .64, 1);
  --uk-press: .96; --uk-press-ms: 80ms;
}

/* ── 기울임 없음 — 한글 가짜 기울임체는 프로 작업물에 안 보이는 표식 (07 사건 카드 · 탭의 수 · 지도 빈 땅 이름표) */
.ap :is(i, em, cite, var, dfn, address), .realm-book :is(i, em) { font-style: normal; }
.ap .story, .map .lb.k-free { font-style: normal; }

/* ── 숫자 — 자리가 흔들리지 않게 */
.ap :is(.cost .cg, .gain, .rgh b, .gx, .gn b, .rdn, .dseg i, .mt b, .goal b, .grid4 b, .top .stat b) { font-variant-numeric: tabular-nums; }

/* ── 단추 두 종 — 주(금판 그림)·보조(쇠판 그림) 은 UI_CSS 의 9칸 그림 그대로. 여기선 누름 · 크기 · 글꼴만 맞춘다 */
/* 누르면 눌린다 — scale 만 (transform 을 쓰는 자리와 겹치지 않게 따로 떨어진 scale 속성) */
.ap :is(.seg button, .hrow, .copt, .pal2-tin, .tvx, .pal2-x, .fbtns > .btn, .annb, .wcand, .cmdc):active:not(:disabled):not([aria-disabled="true"]) { scale: var(--uk-press); transition: scale var(--uk-press-ms) ease-out; }
.ap :is(.seg button, .hrow, .copt, .pal2-tin, .tvx, .pal2-x, .fbtns > .btn, .annb, .wcand, .cmdc):not(:active) { transition: scale .14s var(--ease-pop); }
/* 판 머리의 둥근 알약 단추(궁전 위 띠 「마을 안 보기」 · 「나가기」) — 보조 단추(쇠판) 겉으로. 높이·자리는 그대로 */
.ap :is(.pal2-tin, .pal2-top .tvx) { border: 7px solid transparent; border-radius: 0; border-image: url(__ART__ui/btn-dark.png?v=2) 30 33 fill / 7px 10px stretch; background: none; color: #ffe2a0; text-shadow: 0 1px 2px #000c; box-shadow: none; }

/* ── 탭(04 장수 머리 · 그 아래 맡김 토글) — 상자를 없애고 글 + 아래 3px 금빛 막대(고른 것) · 안 고른 것은 흐린 글 */
.ap .seg.dseg, .ap .jsbar .seg { gap: 0; border: 0; border-bottom: 1px solid #5a4630; border-radius: 0; overflow: visible; background: none; }
.ap :is(.seg.dseg, .jsbar .seg) button { position: relative; border: 0; border-image: none; border-radius: 0; background: none; box-shadow: none;
  min-height: 40px; padding: 6px 4px 8px; color: var(--ink-dim); font-family: var(--font-display); font-weight: 400; font-size: 15px; letter-spacing: .02em; text-shadow: 0 1px 2px #000a; }
.ap .jsbar .seg button { font-family: inherit; font-weight: 700; font-size: 13.5px; }
.ap :is(.seg.dseg, .jsbar .seg) button::after { content: ''; position: absolute; left: 8%; right: 8%; bottom: -1px; height: 3px; border-radius: 2px; background: #f0d394; box-shadow: 0 0 8px #f0d39488; opacity: 0; transform: scaleX(.4); transition: opacity .16s, transform .2s var(--ease-pop); }
.ap :is(.seg.dseg, .jsbar .seg) button.on { color: var(--gold-hi); background: #e0bd7829; box-shadow: inset 0 1px 0 #f0d39426; }
.ap :is(.seg.dseg, .jsbar .seg) button.on::after { opacity: 1; transform: none; }
.ap .seg.dseg button i { display: inline-block; min-width: 1.4em; margin-left: 3px; padding: 0 4px; border-radius: 8px; background: #00000059; color: inherit; font-family: var(--font-num); font-size: 13px; font-weight: 700; line-height: 1.35; }
.ap .seg.dseg button.on i { background: #f0d39433; }

/* ── 장수 카드(04) — 초상을 카드 높이 가득(왼쪽 · 위 맞춤 · 오른쪽 가장자리 부드럽게) · 이름은 제목 글꼴 · 왼쪽 3px 테는 등급 빛(본 장수만) */
.ap .hrow { align-items: stretch; min-height: 86px; padding: 0 8px 0 0; gap: 10px; }
.ap .hrow > .face { width: 80px; height: auto; min-height: 76px; align-self: stretch; border: 0; border-radius: 0; object-fit: cover; object-position: 50% 8%; background: #1c2129;
  -webkit-mask-image: linear-gradient(to right, #000 72%, #0000); mask-image: linear-gradient(to right, #000 72%, #0000); }
.ap.q-low .hrow > .face { -webkit-mask-image: none; mask-image: none; }
.ap .hrow > .hb { padding: 6px 0; justify-content: center; }
.ap .hrow > .hb > b { font-family: var(--font-display); font-weight: 400; font-size: 18px; letter-spacing: .02em; color: #f6e6c0; }
.ap .hrow > .hb > b :is(.mute, .dlv, .jsm, .hwk, .heard, .rlc, small) { font-family: var(--font-body); }
.ap .hrow > .hb > b small.ttl { font-family: var(--font-body); font-size: 12px; margin-right: 3px; color: #cbbf9f; }
.ap .hrow[style*="--uk-rar"]::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--uk-rar); box-shadow: 0 0 6px var(--uk-rar); pointer-events: none; }
.ap .hrow .hbz { left: 54px; }

/* ── 장수 자세히(04b) — 초상 크게 · 이름 제목 글꼴 24px · 능력 막대 8px 트랙 + 금빛 채움 + 20% 눈금 + 숫자 */
.ap .hcard img.big { width: 200px; height: 220px; border-radius: 12px; object-position: 50% 6%; border: 2px solid #8a6a3a; box-shadow: 0 6px 16px #000a; }
.ap .hcard .hn { font-family: var(--font-display); font-weight: 400; font-size: 24px; letter-spacing: .03em; line-height: 1.2; }
.ap .hcard .hn small.ttl { font-family: var(--font-body); font-size: 13px; margin-right: 4px; color: #cbbf9f; }
.ap .gr { grid-template-columns: 4.6em minmax(0, 1fr) 4.2em; gap: 8px; margin: 5px 0; }
.ap .gr .gn { white-space: nowrap; color: #e9dcc0; }
.ap .gr .gn b { margin-left: 4px; font-family: var(--font-num); font-size: 16px; font-weight: 700; color: var(--gold-hi); }
.ap .gbar, .ap .bbar { position: relative; height: 8px; border-radius: 2px; background: #0d0a07; box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; }
.ap .gbar i, .ap .bbar i { display: block; height: 100%; border-radius: 0; background: linear-gradient(#f0d394, #c9a45a 55%, #8d5f26); box-shadow: inset 0 -1px 0 #0004; }
.ap .gbar::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, #0000 0 calc(20% - 1px), #f0d39433 calc(20% - 1px) 20%); pointer-events: none; }
.ap .gx { text-align: right; font-family: var(--font-num); font-size: 14px; font-weight: 700; color: #f0d394; white-space: nowrap; }
.ap .gx small { font-size: 11px; color: #9fd07a; margin-left: 2px; }
.ap .gr .gh { font-size: 11px; color: #a89a80; }

/* 판 제목(나라 판 이름 · 판 머리 제목) — 제목 글꼴 */
.ap .nhead h3, .ap .sheet > h3, .ap .pal2-top > b { font-family: var(--font-display); font-weight: 400; letter-spacing: .03em; }

/* ── 달 보고(08) — 폭 min(560, 92vw) · 높이는 내용만큼 · 한 줄 48px · 「확인」은 가운데 200px (아래 붙박이는 그대로) */
.ap .modal .mcard:not(.fulld):not(.end) { width: min(560px, 92vw); max-width: 100%; box-shadow: var(--shadow-panel); }
.ap .mcard .mt > b { font-family: var(--font-display); font-weight: 400; font-size: 21px; letter-spacing: .03em; }
.ap .lines .rrow { min-height: 48px; box-sizing: border-box; margin: 4px 0; }
.ap .mcard .repfoot { display: flex; justify-content: center; }
.ap .mcard .repfoot.with-tale { flex-wrap: wrap; gap: 8px; }
.ap .mcard .repfoot.with-tale .btn.pri { min-width: 120px; }
.ap .mcard .repfoot .btn.wide { width: auto; min-width: 200px; max-width: 100%; min-height: 44px; padding-left: 28px; padding-right: 28px; font-family: var(--font-display); font-weight: 400; font-size: 17px; letter-spacing: .06em; }

/* ── 사건 카드(07) — 「정할 것」의 빨간 점을 금빛 원 안 숫자로 · 제목은 제목 글꼴 */
.ap .mcard.fulld .mt .rdn { min-width: 24px; height: 24px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe9b0, #d9b36a 55%, #9a7330); color: #2a1606; border: 1px solid #ffe2a0; box-shadow: 0 0 8px #f0d39466; font-family: var(--font-num); font-size: 14px; font-weight: 700; }
.ap .mcard.fulld .mt > b { font-family: var(--font-display); font-weight: 400; font-size: 21px; }
.ap .cardc .cb > b { font-family: var(--font-display); font-weight: 400; letter-spacing: .02em; }

/* ── 켜는 화면 차림표(01) — 제목 글꼴 18px · 자간 좁게 (줄어드는 tight 단계 규칙은 그대로 이긴다) */
.ap .front.title.nx .fbtns > .btn { font-family: var(--font-display); font-weight: 400; font-size: 18px; letter-spacing: .02em; }
.ap .front.title.nx .fbtns > .btn.pri { font-size: 20px; }
.ap .front.title.nx .fbtns > .btn .ldn { font-family: var(--font-body); }

/* ── 궁전(05) — 잠긴 자리의 자물쇠는 청동 그림 (이모지 대신) */
.ap .pal2-seat.lock .pal2-face > img.uk-lock { position: absolute; width: 46%; height: 46%; opacity: 1; object-fit: contain; filter: drop-shadow(0 2px 3px #000c); }

/* ── 판 재질 — 그림자 하나로 · 화면 가득 판(사건 카드)과 장수 카드 바닥에 종이 결을 아주 옅게(4%) */
.ap .sheet { box-shadow: var(--shadow-panel); }
.ap.ap .mcard.fulld { background: radial-gradient(ellipse at 50% 0%, #3a2a16f5, #17110cf5 70%), url(__ART__ui/kit/paper.jpg) 0 0 / 128px repeat, #17110c; }
.ap .hrow:not(.busy) { background-image: linear-gradient(#2a1f16f5, #2a1f16f5), url(__ART__ui/kit/paper.jpg); background-size: auto, 128px; }
.ap .hrow.ruler { background-image: linear-gradient(#262116f5, #262116f5), url(__ART__ui/kit/paper.jpg); }

/* ── 시험: 큰 판 하나(달 보고)에만 청동 판 틀(kit/frame.png · 9칸) — 테 두께 12px 안에 그림 26px 을 그려 모서리 장식이 안쪽으로 살짝 들어온다 · 과하면 이 덩이를 뺀다 */
.ap .modal .mcard:not(.fulld):not(.end) { border: 12px solid transparent; border-image: url(__ART__ui/kit/frame.png) 104 / 26px / 0 round; border-radius: 0;
  background: linear-gradient(#1d1711f5, #1d1711f5), url(__ART__ui/kit/paper.jpg) 0 0 / 128px repeat, #1d1711; background-clip: padding-box; padding: 12px 16px 10px; }

/* ── 가로 낮은 화면(어제 맞춘 자리) — 장수 자세히 왼쪽 기둥을 초상 폭에 맞게 넓힌다 · 초상 높이는 판 높이에 맞게 */
@media (orientation: landscape) and (max-height: 600px) {
  .ap .hcard img.big { height: min(220px, calc(100dvh - var(--toph) - 172px)); min-height: 140px; }
}
/* 낮은 가로 화면의 오른쪽 곁판(폭 900 이상) — 판이 좁고 낮아 큰 초상이 첫 화면을 다 차지하고 능력치가 밀려났다(1000x428) → 여기서만 초상을 줄인다 */
@media (orientation: landscape) and (max-height: 600px) and (min-width: 900px) {
  .ap .hcard img.big { width: 112px; height: 124px; min-height: 0; }
}
@media (orientation: landscape) and (max-height: 600px) and (max-width: 899px) {
  .ap:not(.choosing) .sheet .hcard { --hlw: 220px; }
  .ap:not(.choosing) .sheet .hcard > .hpic { margin-left: calc((var(--hlw) - 204px) / 2); }
}
`
