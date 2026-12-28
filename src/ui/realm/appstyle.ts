/**
 * 칠십팔국 앱 화면의 옷 (docs/realm/FLOW.md §5) — 모바일 게임처럼: 한 화면에 꽉 · 아래 탭 · 올라오는 판 · 떠 있는 단추.
 * 움직임은 CSS 전환뿐이다 (rAF·타이머 없음 — 절대 규칙 4).
 */
export const APP_CSS = `
.realm-book { color:#f3e6cb; background:#25221d; border:1px solid #b39865; border-radius:9px; padding:0; width:min(680px,92vw); max-height:86dvh; box-shadow:0 16px 60px #000b; }
.realm-book::backdrop { background:#080906b8; }
.realm-book[open] { display:flex; flex-direction:column; }
.realm-book header { display:flex; align-items:center; justify-content:space-between; padding:10px 18px; border-bottom:1px solid #6c5d45; }
.realm-book h2,.realm-book h3 { margin:0; color:#efd39d; }
.realm-book h2 { font-size:21px; }
.realm-book h3 { font-size:15px; margin:16px 0 5px; }
.realm-book button { cursor: var(--cur-ptr, pointer); font:inherit; color:inherit; background:#38332a; border:1px solid #786b52; border-radius:5px; padding:6px 12px; }
.realm-book .bookpages { overflow:auto; padding:0 18px 18px; overscroll-behavior:contain; }
.card-default-dialog { width:min(420px,92vw); }
.card-default-dialog .bookpages { padding-top:14px; }
.card-default-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; }
.card-default-actions .card-default-yes { color:#20170c; background:#e8bd77; border-color:#e8bd77; }
.realm-book details { border-bottom:1px solid #524a3d; }
.realm-book summary { cursor: var(--cur-ptr, pointer); padding:8px 2px; }
.realm-book p { line-height:1.55; margin:0 0 10px; color:#e3d8c6; }
.realm-book :is(.guide-controls,.guide-pictures) { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,165px),1fr)); gap:8px; margin:8px 0 12px; }
.realm-book figure { display:grid; grid-template-columns:60px 1fr; align-items:center; gap:9px; margin:0; padding:8px; background:#32291e; border:1px solid #5d4b32; border-radius:8px; }
.realm-book figure img { width:100%; height:60px; object-fit:contain; }
.realm-book figcaption { display:grid; gap:4px; min-width:0; }
.realm-book figcaption b { color:#efd39d; font-size:14px; }
.realm-book figcaption :is(span,small) { font-size:12px; line-height:1.4; }
.realm-book .guide-controls figure { grid-template-columns:1fr; text-align:center; align-content:start; }
.realm-book .guide-diagram { display:grid; grid-template-columns:1fr 20px 1fr; align-items:center; justify-items:center; border-radius:5px; background:#1b221e; padding:4px; min-height:72px; }
.realm-book .guide-diagram img { height:56px; width:56px; }
.realm-book .guide-arrow { color:#efd39d; font-style:normal; }
.realm-book .guide-formation { display:grid; grid-template-columns:repeat(3,9px); gap:6px; transform:rotate(-12deg); }
.realm-book .guide-formation b { width:8px; height:8px; border-radius:50%; background:#a3c8eb; }
.realm-book .guide-formation b:nth-child(n+4) { background:#b5d68f; }
.realm-book .guide-formation b:nth-child(n+7) { background:#e6b764; }
.realm-book .guide-target { display:block; width:29px; height:29px; border:2px dashed #f2d191; border-radius:50%; }
.realm-book .guide-engage { display:grid; place-items:center; border:2px solid #d9875f; border-radius:50%; width:52px; height:52px; }
.realm-book .guide-engage img { width:44px; height:44px; }
.realm-book kbd { padding:1px 5px; border:1px solid #9e8357; border-bottom-width:2px; border-radius:4px; white-space:nowrap; }

html, body { margin: 0; height: 100%; overflow: hidden; background: #17110c; overscroll-behavior: none; }
@supports (height: 100dvh) { html, body { height: 100dvh; } } /* 주소창이 보일 때의 실제 높이 — 첫 화면 맨 밑 「더 보기」가 잘렸다 (형 10-28: 갤럭시도 아이폰도) */
.ap { --gold: #d9b36a; --ink: #e9e2d4; --mute: #8f887b; --card: #2a1f16; --line: #4d3b26; --good: #8fd07a; --bad: #e08a74;
  --tabh: calc(62px + env(safe-area-inset-bottom)); --toph: calc(48px + env(safe-area-inset-top)); --legh: 34px;
  /* 글꼴 셋 (public/fonts — 자체 호스팅, 기기마다 같게): 본문 고운돋움 · 제목 고운바탕 · 큰 의식 글자(계절·싸움 이름·첫 화면) 송명.
     조각에 없는 글자는 다음 글꼴로 넘어가니 깨지지 않는다 */
  --body: 'Gowun Dodum', system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
  --serif: 'Gowun Batang', 'Apple SD Gothic Neo', 'Batang', serif;
  --display: 'Song Myung', 'Gowun Batang', 'Batang', serif;
  position: fixed; inset: 0; color: var(--ink); font: 15px/1.45 var(--body);
  -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none;
  /* 꾹 누르면 설명이 뜬다 — 글이 골라지거나 아이폰의 복사 메뉴가 뜨지 않게 (형 10-23: "꾹 누르고 있으면 텍스트 선택돼 버림") */
  -webkit-touch-callout: none; }
.ap input, .ap textarea { user-select: text; -webkit-user-select: text; }
/* 그림은 마우스를 받지 않는다 — 누르는 건 늘 감싼 단추·칸이다. 브라우저 확장(포토샵 등)이 그림마다 띄우는 단추도 이걸로 안 뜬다 (형: "ps 버튼 뜨는게 짜증남") */
.ap img { pointer-events: none; -webkit-user-drag: none; }
.ap button, .ap input, .ap select, .ap textarea { font-family: inherit; }
.ap h1, .ap h2, .ap h3, .ap .top b, .ap .next, .ap .brag { font-family: var(--serif); }
.ap h3 { margin: 4px 0 10px; font-size: 19px; color: var(--gold); } .ap h4 { margin: 14px 0 6px; font-size: 14px; color: var(--mute); font-weight: 600; }
.ap p { margin: 6px 0; } .ap .mute { color: var(--mute); font-size: 13px; }
.ap img.ic { width: 22px; height: 22px; vertical-align: -6px; margin-right: 2px; }
/* 일터 아이콘(wki)의 바탕 크기 — 크기 규칙이 없는 자리(전군 집결 · 장터 저울 · 목책 두르기 단추 · 곳간 알림)에선 256px 원본 그대로 나와
   가로 화면 고을 판에 북 치는 병사가 판 가득, 글이 판 밖으로 잘렸다 (형 12-01). :where 로 낮춰 자리마다의 규칙이 그대로 이긴다 */
:where(.ap) img.wki { width: 30px; height: 30px; object-fit: contain; flex: none; vertical-align: middle; }
.ap img.em { width: 20px; height: 20px; vertical-align: -5px; margin-right: 4px; }

/* 위 상태 줄 */
.ap .top { position: absolute; left: 0; right: 0; top: 0; height: var(--toph); padding: env(safe-area-inset-top) 10px 0; box-sizing: border-box;
  display: flex; align-items: center; justify-content: space-between; gap: 8px; z-index: 5;
  background: linear-gradient(#120d09f0, #120d09c0); border-bottom: 1px solid #3a2c1e; }
.ap .top .tl { display: flex; align-items: center; gap: 6px; font-size: 16px; white-space: nowrap; border: 0; padding: 0; background: none; color: inherit; font-family: inherit; cursor: var(--cur-ptr, pointer); }
.ap .top .tl .tlx { font-style: normal; font-size: 12px; opacity: .8; }
.ap .top img.sic { width: 30px; height: 30px; }
.ap .top .tr { display: flex; align-items: center; gap: 10px; overflow: hidden; }
.ap .top .stat { display: flex; align-items: center; gap: 2px; font-size: 15px; white-space: nowrap; }
.ap .top .stat b { font-family: 'Bahnschrift', 'Barlow Condensed', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
@media (max-width: 520px) { .ap .top .stat.nat b { display: none; } .ap .top .tr { gap: 6px; } }
/* 폰 폭(아이폰 390 · 갤럭시 360) — 위 띠가 435px 를 써서 우리 나라 칸(얼굴·깃발)과 다섯째 물건이 화면 밖으로 잘렸다 (형 10-29) */
@media (max-width: 430px) { .ap .top { padding-left: 8px; padding-right: 8px; } .ap .top .tl { gap: 4px; font-size: 14px; } .ap .top img.sic { width: 24px; height: 24px; }
  .ap .top .tr { gap: 3px; } .ap .top .stat { font-size: 13px; gap: 1px; } .ap .top .stat img { width: 18px; height: 18px; } .ap .top .tface { width: 26px; height: 26px; } }
@media (max-width: 370px) { .ap .top .tface { display: none; } .ap .top .tl .tlx { display: none; } }

/* 지도 — 남은 자리를 꽉. 폰 세로에서는 옆으로 민다 */
.ap .mapwrap { position: absolute; left: 0; right: 0; top: calc(var(--toph) + var(--legh)); bottom: var(--tabh); overflow: auto; overflow-anchor: none; /* 브라우저가 이름표를 닻으로 삼아 굴린 자리를 몰래 옮기지 않게 (zoom.ts refit 과 겹쳐 땅이 위로 밀렸다 · 12-27) */
  background: #221d1a; scrollbar-width: none; touch-action: pan-x pan-y; cursor: var(--cur-def, default); }
.ap .mapwrap.dragging { cursor: var(--cur-act, default); }
/* 확대·축소 단추 — 지도 왼쪽 아래 */
.ap .zbtns { position: absolute; left: 12px; bottom: calc(var(--tabh) + 14px); z-index: 6; display: flex; flex-direction: column; gap: 6px; }
.ap .zbtns button { width: 42px; height: 42px; border-radius: 12px; border: 1px solid #6a5236; background: #1f1710e6; color: var(--ink);
  font-size: 22px; cursor: var(--cur-ptr, pointer); box-shadow: 0 4px 10px #0008; }
.ap.sheet-open .zbtns, .ap.choosing .zbtns { display: none; }
.ap .mapwrap::-webkit-scrollbar { display: none; }

/* 깃발 줄 — 지도 왼쪽 위에 떠 있다. 누르면 그 나라 땅만 또렷하다 */
.ap .legend { position: absolute; left: 0; right: 0; top: var(--toph); height: var(--legh); box-sizing: border-box; z-index: 4; display: flex;
  align-items: center; gap: 4px; padding: 0 8px; overflow-x: auto; scrollbar-width: none; background: #120d09; border-bottom: 1px solid #3a2c1e; }
.ap .legend::-webkit-scrollbar { display: none; } .ap .legend .lg { pointer-events: auto; flex: none; }
.ap .lg { display: flex; align-items: center; gap: 4px; padding: 2px 8px 2px 7px; border-radius: 16px; border: 1px solid #0006;
  background: color-mix(in srgb, var(--c) 30%, #17110ce0); color: #fff; font: inherit; font-size: 12px; cursor: var(--cur-ptr, pointer);
  box-shadow: inset 4px 0 0 var(--c2, transparent), 0 2px 6px #0007; border-left: 5px solid var(--c); position: relative; overflow: hidden; }
/* 이기는 데 얼마나 다가섰나 — 칩 밑 금빛 막대 (형 10-28) · 그러데이션 대신 단색(갤럭시 크롬이 부드러운 그러데이션을 못 그린다) */
.ap .lg .lgwin { position: absolute; left: 0; bottom: 0; height: 3px; background: #ffd27a; box-shadow: 0 0 4px #ffd27a; pointer-events: none; }
.ap .lg img.lem { width: 22px; height: 22px; } .ap .lg b { font-size: 14px; min-width: 1em; }
.ap .lg span { display: none; } .ap .lg.on span, .ap .lg.me span { display: inline; }
.ap .lg.on { border-color: #fff; background: color-mix(in srgb, var(--c) 55%, #17110c); }
.ap .lg.gone { opacity: .45; }
/* 첫 지도에서 깃발과 그 도읍을 같은 빛으로 짚는다. 이름표와 터치 영역을 넓히지 않는다. */
.ap.home-cue .legend .lg.me::before, .ap.home-cue .map :is(.lb.start-cap, .nd.mycap)::after {
  content: ''; position: absolute; inset: -4px; border: 2px solid #bce7ff; border-radius: inherit;
  box-shadow: 0 0 8px #69bfff; opacity: .78; pointer-events: none;
}
.ap.home-cue .legend .lg.me::before { inset: 1px; }
.ap.home-cue .map .nd.mycap::after { inset: 52% 4% 8%; border-radius: 50%; }
@media (prefers-reduced-motion: no-preference) {
  .ap.home-cue:not(.q-low, .q-calm) .legend .lg.me::before,
  .ap.home-cue:not(.q-low, .q-calm) .map :is(.lb.start-cap, .nd.mycap)::after {
    animation: home-cue-pulse 1.35s ease-in-out 2 both;
  }
}
@keyframes home-cue-pulse {
  0%, 100% { opacity: .18; scale: 1; }
  42% { opacity: .97; scale: 1.065; }
}
/* 우리와 싸우는 나라 — 붉은 테 · 칼 · 이름도 늘 보인다 */
.ap .lg.war { border: 2px solid #e0503a; box-shadow: 0 0 8px #e0503a99; position: relative; }
.ap .lg.war span { display: inline; }
.ap .lg .lgwar { font-style: normal; font-size: 13px; color: #ffb09a; margin-left: 2px; }
.ap .lg.ally { border: 2px solid #6ac06a; box-shadow: 0 0 8px #6ac06a99; }
.ap .lg.ally span { display: inline; }
.ap .lg .lgally { font-style: normal; font-size: 11px; color: #14200f; background: #8fd07a; border-radius: 6px; padding: 0 4px; margin-left: 2px; }
.ap .lg.truce { border: 1.5px dashed #b8d0a0; }
.ap.sheet-open .legend { opacity: .3; pointer-events: none; }
@media (min-width: 700px) { .ap .lg span { display: inline; } }

/* 다음 계절 */
.ap .next { position: absolute; right: 14px; bottom: calc(var(--tabh) + 14px); z-index: 6; padding: 12px 20px; border-radius: 28px;
  border: 1px solid #f0d08a; background: linear-gradient(#b8893a, #8a6224); color: #fff6df; font-size: 17px; font-weight: 700;
  box-shadow: 0 6px 16px #000a, inset 0 1px 0 #ffe3a0; cursor: var(--cur-ptr, pointer); }
.ap .next span { font-size: 20px; margin-left: 4px; }
.ap .next .nxps { display: inline-flex; gap: 2px; margin: -6px 6px -6px -8px; vertical-align: middle; } .ap .next .nxps .nxp { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: #00000040; font-style: normal; font-size: 15px; margin: 0; }
.ap .next .nxps .nxp img { width: 22px; height: 22px; } .ap .next .nxps .nxp.foe { background: #7a1a10; color: #fff; }
.ap .next .nxps .nxp.gr { width: auto; padding: 0 7px 0 3px; border-radius: 13px; display: inline-flex; gap: 2px; background: #2c4a1c; } .ap .next .nxps .nxp.gr img { width: 20px; height: 20px; } .ap .next .nxps .nxp.gr b { font-size: 13px; color: #d8f0a8; font-variant-numeric: tabular-nums; } .ap .next .nxps .nxp.gr.dn { background: #5a1c14; } .ap .next .nxps .nxp.gr.dn b, .ap .next .nxps .nxp.gr b.draw { color: #ffc0a8; }
/* 다음 달에 이긴다 — 금빛 「승리」가 숨 쉬듯 빛난다 (형 11-05) */
.ap .next .nxps .nxp.win { width: auto; padding: 0 9px 0 4px; border-radius: 13px; display: inline-flex; align-items: center; gap: 3px; background: linear-gradient(#ffe48a, #c8901e); box-shadow: 0 0 10px #ffd76acc; animation: nxwin 1.4s ease-in-out infinite; } .ap .next .nxps .nxp.win img { width: 20px; height: 20px; } .ap .next .nxps .nxp.win b { font-size: 14px; color: #3a2204; font-weight: 900; }
@keyframes nxwin { 50% { box-shadow: 0 0 20px #ffd76a; } }
.ap .next:active { transform: translateY(1px); filter: brightness(.95); }
.ap.sheet-open .next { opacity: 0; pointer-events: none; }

/* 아래 탭 */
.ap .tabs { position: absolute; left: 0; right: 0; bottom: 0; height: var(--tabh); padding-bottom: env(safe-area-inset-bottom); box-sizing: border-box;
  display: flex; background: #120d09; border-top: 1px solid #3a2c1e; z-index: 8; }
.ap .tabs button { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border: 0;
  background: none; color: var(--mute); font: inherit; font-size: 12px; cursor: var(--cur-ptr, pointer); }
.ap .tabs button img.tic { width: 32px; height: 32px; opacity: .75; } /* filter 는 뺐다 — 갤럭시 크롬에서 아이콘이 통째로 사라졌다 (형 10-28) */
.ap .tabs button.on { color: var(--gold); } .ap .tabs button.on img.tic { opacity: 1; filter: none; transform: translateY(-2px); }
.ap .tabs .rec { position: absolute; top: 1px; right: 2px; padding: 0 4px; border-radius: 6px; background: #f2c94c; color: #2a1a06; font-size: 9.5px; font-weight: 800; font-style: normal; line-height: 1.5; letter-spacing: -.02em; box-shadow: 0 1px 3px #000a; pointer-events: none; animation: recpop .35s cubic-bezier(.3, 1.6, .5, 1) both; } @keyframes recpop { from { transform: scale(0); } } /* 추천 딱지 (형 10-29 · 문명) */
.ap .btn:has(> .recst) { position: relative; } .ap .btn > .recst { position: absolute; top: -7px; right: -4px; padding: 0 5px; border-radius: 6px; background: #f2c94c; color: #2a1a06; font-size: 10px; font-weight: 800; font-style: normal; line-height: 1.5; box-shadow: 0 1px 3px #000a; pointer-events: none; animation: recpop .35s cubic-bezier(.3, 1.6, .5, 1) both; }
.ap .tabs button { position: relative; } .ap .tabs .dot { position: absolute; top: 5px; right: calc(50% - 22px); width: 10px; height: 10px; border-radius: 50%; background: #e0402a; box-shadow: 0 0 0 2px var(--bg, #14161a); }
.ap .newb { display: inline-block; margin-top: 2px; padding: 1px 7px; border-radius: 9px; background: #3f8f3a; color: #fff; font-size: 11.5px; font-weight: 700; }

/* 올라오는 판 */
.ap .back { position: absolute; inset: 0; bottom: var(--tabh); background: #0007; opacity: 0; pointer-events: none; transition: opacity .2s; z-index: 6; }
.ap.sheet-open .back { opacity: 1; pointer-events: auto; }
.ap .sheet { position: absolute; left: 0; right: 0; bottom: var(--tabh); max-height: 72%; overflow-y: auto; overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch; background: #1f1710; border-radius: 18px 18px 0 0; border-top: 1px solid #54412a;
  padding: 0 14px 18px; box-sizing: border-box; z-index: 7; transform: translateY(105%); transition: transform var(--fx-pin, 160ms) ease-out;
  box-shadow: 0 -8px 24px #0009; }
.ap.sheet-open .sheet { transform: none; }
/* 열림 fxPanelInMs · 닫힘 fxPanelOutMs (12-01 ⑤ — 값만 맞춤 · 올라오는 판은 원래 아래에서 미끄러져 올라온다) */
.ap:not(.sheet-open) .sheet { visibility: hidden; transition: transform var(--fx-pout, 100ms) ease-in, visibility 0s var(--fx-pout, 100ms); }
@media (prefers-reduced-motion: reduce) { .ap .sheet, .ap:not(.sheet-open) .sheet { transition: none; } }
@media (min-width: 900px) { .ap .sheet { left: auto; right: 12px; width: 440px; bottom: calc(var(--tabh) + 8px); border-radius: 16px; max-height: calc(100% - var(--tabh) - var(--toph) - 20px); } }
.ap .grip { position: sticky; top: 0; height: 22px; margin: 0 -14px 4px; background: #1f1710; cursor: var(--cur-ptr, pointer); z-index: 1; }
.ap .grip::after { content: ''; position: absolute; left: 50%; top: 9px; width: 42px; height: 4px; margin-left: -21px; border-radius: 2px; background: #6a5236; }

/* 판 안의 것들 */
.ap .btn { display: inline-flex; align-items: center; gap: 4px; padding: 7px 12px; border-radius: 10px; border: 1px solid #6a5236; background: #3a2c1e;
  color: var(--ink); font: inherit; font-size: 14px; cursor: var(--cur-ptr, pointer); text-decoration: none; }
.ap .btn.pri { background: linear-gradient(#a57a31, #7d5a22); border-color: #e0bd78; color: #fff4dc; }
.ap .btn.on { border-color: #e0bd78; color: #ffe2a0; box-shadow: 0 0 0 1px #e0bd78; }
.ap .btn.ghost { background: transparent; color: var(--mute); } .ap .btn:disabled { opacity: .4; cursor: var(--cur-def, default); }
.ap .btn.sm { padding: 3px 9px; font-size: 13px; margin-left: auto; } .ap .btn.wide { width: 100%; justify-content: center; margin-top: 10px; padding: 11px; }
.ap .btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
/* 넓은 단추 옆 ? — 한 줄에 (형 10-27: "개척단 옆에 물음표가 아니라 위에 뜬금없이 물음표") */
.ap .route-pick .route-choice { display: flex; align-items: center; justify-content: space-between; text-align: left; min-height: 42px; gap: 8px; }
.ap .route-choice small { display: block; white-space: normal; }
.ap .route-choice .route-guide { color: #f9d585; }
.ap .route-choice[aria-pressed="true"] b::before { content: '✓ '; }
.ap .btnq { flex-wrap: nowrap; align-items: center; } .ap .btnq > .qi { flex: none; margin: 0 6px; } .ap .btnq > .btn.wide { flex: 1; width: auto; margin-top: 0; }
.ap .btns.dis { justify-content: flex-end; margin-top: 14px; padding-top: 8px; border-top: 1px dashed #4a3a28; }
.ap .nset { margin-top: 10px; } .ap .nset > summary { list-style: none; display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0; } .ap .nset > summary::-webkit-details-marker { display: none; } .ap .nset > summary small { opacity: .75; font-weight: 400; } .ap .nset > summary::after { content: '▾'; opacity: .8; } .ap .nset[open] > summary::after { content: '▴'; }
.ap .menu3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px; } .ap .menu3 .btn { margin: 0; display: flex; justify-content: center; align-items: center; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .banner { display: flex; align-items: center; gap: 8px; padding: 8px 10px; margin: 6px 0; border-radius: 10px; background: #30241a; font-size: 14px; }
.ap .banner.good { background: #24331f; color: #cfeabf; } .ap .banner.bad { background: #3a2622; color: #f1c6b8; }
.ap .acard, .ap .ncard, .ap .fcard { display: flex; gap: 10px; padding: 10px; margin: 8px 0; border-radius: 14px; background: var(--card); border: 1px solid var(--line); }
.ap .ncard, .ap .fcard { flex-direction: column; gap: 6px; }
/* 외교 — 나라마다 접고 편다 (형 10-27) · 머리 줄: 얼굴 · 깃발·이름 · 군주 · 탈 · 사이 · ▸ */
.ap .fcard .fhd { cursor: var(--cur-ptr, pointer); align-items: center; } .ap .fcard .fhd .fn { flex: 1; min-width: 0; }
.ap .fcard .fhd .fmood { width: 34px; height: 34px; flex: none; object-fit: contain; }
.ap .fcard .fchev { flex: none; width: 18px; text-align: center; color: var(--gold); font-style: normal; }
.ap .fcard.shut { gap: 0; }
.ap .acard .ab { flex: 1; min-width: 0; }
.ap .seasonfx { position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; pointer-events: none;
  background: #000a; animation: sfx 2.6s ease-out forwards; }
/* 띠 — 그림이 띠 가득, 위아래 금선 테, 천천히 다가온다 */
.ap .seasonfx .band { position: absolute; left: 0; right: 0; top: 50%; height: min(62vh, 440px); transform: translateY(-50%); overflow: hidden;
  border-top: 2px solid #c9a45a; border-bottom: 2px solid #c9a45a; box-shadow: 0 0 0 1px #000, 0 -6px 0 -4px #8a6a3a, 0 6px 0 -4px #8a6a3a, 0 20px 50px #000c;
  animation: sfxband 2.6s cubic-bezier(.2, .8, .3, 1) forwards; }
.ap .seasonfx .bimg { position: absolute; inset: -4%; background: #17110c var(--hbg) center / cover no-repeat; animation: sfxpan 2.6s ease-out forwards; }
/* 세로 화면 — 띠가 거의 네모라 가로 그림은 가운데만 남는다 · 네모로 따로 그린 그림 (public/realm/season-v) */
@media (orientation: portrait) { .ap .seasonfx .bimg { background-image: var(--vbg, var(--hbg)); } }
.ap .seasonfx .band::after { content: ''; position: absolute; inset: 0; background: linear-gradient(#0000 40%, #0008 72%, #000c); }
@keyframes sfxpan { from { transform: scale(1.12) translateX(-1.5%); } to { transform: scale(1) translateX(1.5%); } }
/* 글 — 상자 없이 그림 아래쪽 어둠 위에 · 금빛 붓글씨 · 위아래 장식 줄 */
.ap .seasonfx > .stxt { position: absolute; left: 0; right: 0; bottom: calc(50% - min(31vh, 220px) + 16px); display: flex; flex-direction: column; align-items: center; gap: 2px;
  text-align: center; animation: sfxin 1.8s cubic-bezier(.2, 1.3, .4, 1) forwards; }
.ap .seasonfx b { font-family: var(--display); font-weight: 400; font-size: clamp(34px, 6vw, 56px); color: var(--gold); letter-spacing: 4px; line-height: 1.05;
  text-shadow: 0 2px 0 #000, 0 0 18px #000, 0 0 30px #0009; }
.ap .seasonfx span { font-size: clamp(13px, 2vw, 16px); color: #f3e8d2; text-shadow: 0 1px 3px #000, 0 0 10px #000; }
.ap .seasonfx img.sfx-ic { width: 46px; height: 46px; filter: drop-shadow(0 2px 6px #000); }
.ap .seasonfx .orn { display: block; width: min(56vw, 320px); height: 9px; background: linear-gradient(90deg, #0000, #c9a45a 30%, #f6d27a 50%, #c9a45a 70%, #0000) center / 100% 1px no-repeat;
  position: relative; } .ap .seasonfx .orn::after { content: '◆'; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -52%); font-size: 9px; color: #f6d27a; text-shadow: 0 0 4px #000; }
.ap .seasonfx.spring b { color: #f2b8c6; } .ap .seasonfx.summer b { color: #9fd18b; } .ap .seasonfx.autumn b { color: #f0b060; } .ap .seasonfx.winter b { color: #cfe3f5; }
@keyframes sfx { 0% { opacity: 0; } 12% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }
/* 신방 — 붉은 등불 · 비단 휘장 · 은은히 일렁이는 불빛 */
.ap .honey { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; gap: 3px; margin: 8px 0; padding: 14px 12px 12px; border-radius: 16px; text-align: center;
  background: linear-gradient(#2a0a12cc, #3a0c18aa 45%, #1a0608ee), var(--hbg) center 40% / cover; border: 1px solid #c86a7a; box-shadow: inset 0 0 40px #ff6a7a33, 0 4px 18px #000a; }
.ap .honey::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 30% 20%, #ffb07055, #0000 50%), radial-gradient(ellipse at 75% 25%, #ff7a8a44, #0000 45%);
  animation: hflick 2.8s ease-in-out infinite alternate; pointer-events: none; }
@keyframes hflick { from { opacity: .6; } 40% { opacity: 1; } 70% { opacity: .75; } to { opacity: .95; } }
.ap .honey .hfaces { position: relative; display: flex; } .ap .honey .hf { width: 54px; height: 54px; border-radius: 50%; object-fit: cover; border: 2px solid #f0a0b0; box-shadow: 0 0 12px #ff8a9a88; }
.ap .honey .hf + .hf { margin-left: -12px; }
.ap .honey b { position: relative; font-family: var(--display); font-weight: 400; font-size: 22px; color: #ffd0d8; letter-spacing: 2px; text-shadow: 0 0 10px #ff6a8a99, 0 2px 4px #000; }
.ap .honey span { position: relative; font-size: 14px; color: #f8e0e4; } .ap .honey small { position: relative; font-size: 12px; color: #e8b8c0; }
@media (prefers-reduced-motion: reduce) { .ap .honey::before { animation: none; } }
.ap .honey .bridal-go { position: relative; margin: 4px 0 2px; border-color: #f0a0b0aa; color: #ffe0e6; background: linear-gradient(#5a2a3acc, #2a1218cc); box-shadow: 0 0 12px #ff8a9a55; }
/* 신방을 살펴본다 — 넉 장이 천천히 밀리며 넘어간다 (켄 번스) · 등잔빛 너울 · 마지막 장은 남는다 */
.ap .cere.bridal { background: #070405; justify-content: flex-start; padding-top: max(18px, env(safe-area-inset-top)); }
.ap .cere.bridal .bpic { position: absolute; inset: -9%; background: var(--hbg) center / cover no-repeat; opacity: 0; animation: bpin 1.4s ease-in-out calc(var(--i) * var(--s)) both, bkb calc(var(--s) + 1.6s) ease-out calc(var(--i) * var(--s)) both; }
@media (orientation: portrait) { .ap .cere.bridal .bpic { background-image: var(--vbg, var(--hbg)); } }
.ap .cere.bridal .bpic.odd { animation-name: bpin, bkb2; }
.ap .cere.bridal .bpic:nth-of-type(4) { inset: -2% -4% 0; background-position: center 100%; transform-origin: 50% 100%; } /* 댓돌 위 신 — 그림 맨 아래가 잘리지 않게 */
.ap .cere.bridal .bveil { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 70% 60% at 50% 42%, #0000 40%, #0a0406cc 100%), linear-gradient(#0a0406cc, #0000 30%, #0000 85%, #0a040699); }
.ap .cere.bridal .bcap { position: absolute; left: 0; right: 0; top: calc(max(18px, env(safe-area-inset-top)) + 70px); z-index: 1; text-align: center; font-family: var(--display); font-size: clamp(22px, 6vw, 34px); letter-spacing: 3px; color: #ffe8d6; text-shadow: 0 0 18px #ff9a6a99, 0 2px 6px #000;
  opacity: 0; animation: bcap var(--s) ease-in-out calc(var(--i) * var(--s) + .5s) both; }
.ap .cere.bridal .bcap:last-of-type { animation-fill-mode: backwards; }
.ap .cere.bridal .bmote { position: absolute; inset: 0; pointer-events: none; }
.ap .cere.bridal .bmote i { position: absolute; bottom: -8px; left: var(--x); width: 4px; height: 4px; border-radius: 50%; background: radial-gradient(circle, #fff2d8, #ffb07a 60%, #0000 72%); animation: hmote var(--sp) linear var(--t) infinite; }
.ap .cere.bridal .bpair { position: relative; z-index: 2; display: flex; align-items: center; gap: 10px; padding: 6px 14px; animation: bpin .8s ease-out .6s both; }
.ap .cere.bridal .bpair .cf { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; border: 2px solid #f0a0b0; }
.ap .cere.bridal .bpair b { font-size: 15px; color: #ffe0e6; text-shadow: 0 1px 4px #000; }
.ap .cere.bridal .bskip { position: absolute; z-index: 2; bottom: max(10px, env(safe-area-inset-bottom)); left: 0; right: 0; text-align: center; font-size: 12px; color: #e8c0c8aa; }
@keyframes bpin { from { opacity: 0; } to { opacity: 1; } }
@keyframes bkb { from { transform: scale(1.02) translate(-1%, 1%); } to { transform: scale(1.12) translate(1.5%, -1%); } }
@keyframes bkb2 { from { transform: scale(1.1) translate(1.5%, 0); } to { transform: scale(1.02); } }
@keyframes bcap { 0% { opacity: 0; transform: translateY(8px); } 18%, 78% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes bflick { from { opacity: .92; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ap .cere.bridal .bpic { animation: bpin .01s calc(var(--i) * var(--s)) both; } .ap .cere.bridal .bveil, .ap .cere.bridal .bmote { animation: none; } }
/* 혼례 · 탄생 — 한 장면씩 판 전체 */
/* 먼 곳으로 보낸 군대 — 잠깐 한 줄 (app.ts goToast) */
.ap .gotoast { position: absolute; left: 50%; top: calc(var(--toph) + var(--legh) + 14px); z-index: 80; transform: translateX(-50%); max-width: min(92vw, 520px); padding: 9px 16px; border-radius: 12px;
  background: #1f1710f2; border: 1px solid #c9a45a; color: #f0e2c0; font-size: 14px; text-align: center; box-shadow: 0 6px 18px #000a; cursor: var(--cur-ptr, pointer); animation: gotoast 2.8s ease-in-out both; }
.ap .gotoast b { color: #ffd27a; }
/* 완공 알림 — 오른쪽 위에 그림표 카드가 톡 튀어나와 머물다 걷힌다 (형 11-09) · 누르면 그 마을 안 */
.ap .wkdone { position: absolute; right: 12px; top: calc(var(--toph) + var(--legh) + 14px); z-index: 81; display: flex; flex-direction: column; gap: 6px; align-items: flex-end; pointer-events: none; animation: wkdone var(--life, 6s) ease-in-out both; }
.ap .wkdone .wkd { pointer-events: auto; display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; border-radius: 14px; border: 2px solid #ffd27a; background: #2a1f10f2; color: #f3e6c8; font: inherit; font-size: 14px; font-weight: 700; text-align: left; cursor: var(--cur-ptr, pointer); box-shadow: 0 6px 18px #000a, 0 0 14px #ffd27a66; animation: wkdpop .5s cubic-bezier(.2, 1.6, .4, 1) both; }
.ap .wkdone .wkd:nth-child(2) { animation-delay: .12s; } .ap .wkdone .wkd:nth-child(3) { animation-delay: .24s; } .ap .wkdone .wkd:nth-child(4) { animation-delay: .36s; }
.ap .wkdone .wkd span { display: flex; flex-direction: column; line-height: 1.2; } .ap .wkdone .wkd b { color: #ffd27a; font-size: 12px; letter-spacing: .08em; }
.ap .wkdone img.wkdi { width: 40px !important; height: 40px !important; object-fit: contain; flex: none; }
@keyframes wkdone { 0%, 88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes wkdpop { from { opacity: 0; transform: translateX(40%) scale(.7); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ap .wkdone .wkd { animation: none; } }
/* 승리가 가깝다 — 더 크고 오래 (5초) · 금빛 테 */
.ap .gotoast.big { top: calc(var(--toph) + var(--legh) + 40px); padding: 14px 22px; font-size: 16px; border: 2px solid #ffd27a; background: radial-gradient(ellipse at top, #4a3612f5, #1f1710f5); box-shadow: 0 0 28px #ffd27a66, 0 8px 22px #000b; animation-duration: 5.2s; }
.ap .gotoast .gtk { display: block; margin-bottom: 4px; font-family: var(--display); font-size: 22px; color: #ffe08a; letter-spacing: 2px; text-shadow: 0 2px 0 #000; }
@keyframes gotoast { 0% { opacity: 0; translate: 0 -10px; } 10%, 82% { opacity: 1; translate: 0 0; } 100% { opacity: 0; translate: 0 -6px; } }
.ap .cere { position: absolute; inset: 0; z-index: 75; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; cursor: var(--cur-ptr, pointer);
  background: #000; animation: cin .6s ease-out both; }
.ap .cere.out { animation: cout .45s ease-in forwards; }
/* 등용 — 하얀 번쩍 → 특성 빛 → 큰 얼굴이 떠오른다 · 이름 · 「주군을 모시겠습니다」 · 특성이 하나씩 */
.ap .cere.hire { background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--gc) 40%, #0000) 0, #0000 62%), #0b0907; }
.ap .cere.hire .cflash { position: absolute; inset: 0; background: #fff; opacity: 0; animation: hflash .9s ease-out 1.48s forwards; z-index: 5; pointer-events: none; }
/* 우리 장수가 잡혔다 — 흰 번쩍 대신 어둠이 덮였다 걷힌다 (형 10-26: 나쁜 건 어둡게 시작) */
.ap .cere.capt.lost .cflash { background: #000; opacity: 1; animation: hdark 1.6s ease-in .1s both; }
@keyframes hdark { 0% { opacity: 1; } 40% { opacity: .85; } 100% { opacity: 0; } }
@keyframes hflash { 0% { opacity: 1; } 35% { opacity: .85; } 100% { opacity: 0; } }
.ap .cere.hire .cglow { position: absolute; left: 50%; top: 40%; width: min(120vw, 900px); aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--gc) 55%, #fff0) 0, #0000 60%); animation: hglow 3.2s ease-in-out infinite alternate; pointer-events: none; }
@keyframes hglow { from { opacity: .55; transform: translate(-50%, -50%) scale(.92); } to { opacity: .95; transform: translate(-50%, -50%) scale(1.05); } }
.ap .cere.hire .cmote i { position: absolute; bottom: -10px; left: var(--x); width: 5px; height: 5px; border-radius: 50%; background: radial-gradient(circle, #fff8e0, var(--gc) 60%, #0000 72%);
  opacity: 0; animation: hmote var(--sp) linear var(--t) infinite; }
@keyframes hmote { 0% { opacity: 0; transform: translateY(0); } 15% { opacity: .9; } 100% { opacity: 0; transform: translateY(-80vh); } }
/* 화면 절반쯤 — 컷인 띠 셋(촥·촥·촥) 뒤 1.12초에 펑 하고 액자 속 얼굴이 다 드러난다 */
/* 액자 창(그림 자리)이 곧 .hframe — 액자(frame-hire.png 900×921, 창 193~707 × 222~736)는 그 둘레로 넘친다 */
.ap .cere.hire .hframe { --hw: min(52vw, 31vh); --hin: 0%; position: relative; z-index: 1; width: var(--hw); aspect-ratio: 1; margin: calc(var(--hw) * .43) 0 calc(var(--hw) * .36); }
.ap .cere.hire .hframe .hbust { position: absolute; inset: var(--hin, 9%); width: calc(100% - 2 * var(--hin, 9%)); height: calc(100% - 2 * var(--hin, 9%)); object-fit: cover; border-radius: 4px;
  box-shadow: 0 0 50px var(--gc), 0 14px 34px #000c; opacity: 0; animation: hpop .6s cubic-bezier(.2, 1.3, .35, 1) 1.48s both; }
.ap .cere.hire .hframe .hfr { position: absolute; left: -37.5%; top: -43.2%; width: 175.1%; height: 179.2%; background: url(__ART__ui/frame-hire.png) center / 100% 100% no-repeat; filter: drop-shadow(0 6px 14px #000d) drop-shadow(0 0 18px color-mix(in srgb, var(--gc) 45%, #0000));
  opacity: 0; animation: hpop .6s cubic-bezier(.2, 1.3, .35, 1) 1.48s both; }
/* 컷인 — 사선 띠 셋이 **하나씩 차례로**(0.10 · 0.56 · 1.02초): 띠 하나가 들어와 머물다, 다음 띠가 들어올 때 빠진다 (형 10-24: "셋이 동시에가 아니라 하나씩 보였다 바뀌었다").
   띠마다 그림의 한 곳을 크게(너무 크지 않게 — 형 10-24: "너무 많이 확대") · 하얀 테 · 들어오며 번쩍 · 안에서 천천히 밀린다. 1.48초에 펑 — 액자 속 얼굴 */
.ap .cere.hire .hbands { position: absolute; inset: 0; z-index: 4; pointer-events: none; overflow: hidden; }
.ap .cere.hire .hb { --w: max(44vw, 40vh, 190px); position: absolute; top: 0; height: 100%; width: var(--w); overflow: hidden; transform: skewX(-16deg);
  border-left: 5px solid #fff; border-right: 5px solid #fff; box-shadow: 0 0 26px #fff9, 0 0 60px var(--gc); background: #000;
  opacity: 0; animation: hbin .26s cubic-bezier(.15, 1, .3, 1) var(--bd) both, hbout .2s cubic-bezier(.5, 0, .9, .4) var(--bo) forwards; }
/* 띠 속 그림 — 그림의 한 점(--cx --cy, 0~1)을 띠 한가운데에, 크기 --s 로. % 위치로는 그림이 띠보다 조금만 커서 셋이 다 같은 데를 비췄다 (형 10-24)
   단 그림 가장자리가 띠 안으로 들어오면 띠의 검은 바탕이 보였다 (형 11-01: "사선 조각 몇장에서 이미지 바깥 까만부분") — 그 점이 너무 가장자리면 그림이 띠를 다 덮는 데까지만 옮긴다.
   띠(너비 --w · 높이 = 화면)는 -16° 기울었고 그림은 +16° 로 펴져 있어, 띠 기준으로는 그림이 아래로 갈수록 오른쪽으로 tan16°(.2867)만큼 밀린다.
   --dy --dx = 그림 가운데가 띠 가운데서 떨어진 거리 · 위아래: |dy| ≤ (s − 100vh)/2 · 옆: 띠 맨 위·맨 아래 모서리까지 덮게 (높이는 100vh 로 넉넉히 잡는다 — 폰의 주소창 몫만큼 더 안쪽)
   · 가장자리마다 4px 더 넘치게 (딱 맞추면 기운 모서리의 반 화소 틈으로 바탕이 비쳤다) */
.ap .cere.hire .hb > i { --dy: clamp(calc(50vh + 4px - var(--s) / 2), calc(var(--s) * (.5 - var(--cy))), calc(var(--s) / 2 - 50vh - 4px));
  --dx: clamp(calc((var(--w) - var(--s)) / 2 + 4px + .2867 * (50vh + var(--dy))), calc(var(--s) * (.5 - var(--cx))), calc((var(--s) - var(--w)) / 2 - 4px - .2867 * (50vh - var(--dy))));
  position: absolute; width: var(--s); height: var(--s); left: calc(50% - var(--s) / 2 + var(--dx)); top: calc(50% - var(--s) / 2 + var(--dy)); background-repeat: no-repeat; background-size: 100% 100%;
  transform: skewX(16deg); animation: hbpan 1.3s ease-out var(--bd) both; }
/* 띠 하나 — 화면 자리(left) · 들어오는 쪽(--from) · 그림의 어느 점을(--cx --cy) 얼마나 크게(--s) */
.ap .cere.hire { animation-duration: .12s; }
/* 띠마다 그림의 옆 소품(무기·손 쪽) → 반대 옆(머리·어깨 장신구) → 눈빛 */
/* 띠마다 다른 곳 — 손·무기(왼쪽 아래) → 어깨·장신구(오른쪽) → 마지막은 얼굴 */
/* 그림 크기는 띠 너비에 맞춘다 — 화면 높이로 정하면 세로 폰에서 얼굴이 띠 몇 개 너비라 귀만 보였다 (형 10-24: 견지 별이) */
.ap .cere.hire .hb.b1 { --bd: .10s; --bo: .56s; left: 6vw; --from: -110%; --cx: .26; --cy: .80; --s: max(calc(2.1 * var(--w)), 130vh); }
.ap .cere.hire .hb.b2 { --bd: .56s; --bo: 1.02s; left: 50vw; --from: 110%; --cx: .76; --cy: .60; --s: max(calc(2.1 * var(--w)), 130vh); }
.ap .cere.hire .hb.b3 { --bd: 1.02s; --bo: 1.48s; left: 28vw; --from: -110%; --cx: .50; --cy: .32; --s: max(calc(2.6 * var(--w)), 140vh); }
/* 세로 화면 — 띠가 넓으니 가운데로 */
@media (orientation: portrait) { .ap .cere.hire .hb.b1, .ap .cere.hire .hb.b2, .ap .cere.hire .hb.b3 { left: calc(50% - var(--w) / 2); } }
@keyframes hbin { 0% { opacity: 1; transform: skewX(-16deg) translateY(var(--from)); filter: brightness(3); } 70% { filter: brightness(1.4); } 100% { opacity: 1; transform: skewX(-16deg); filter: none; } }
@keyframes hbout { to { opacity: 0; transform: skewX(-16deg) scale(1.6, 1.15); filter: brightness(2.5); } }
@keyframes hbpan { from { transform: skewX(16deg) scale(1.12); } to { transform: skewX(16deg) scale(1); } }
@keyframes hpop { 0% { opacity: 0; transform: scale(1.18); filter: brightness(2.6); } 45% { opacity: 1; } 100% { opacity: 1; transform: none; filter: none; } }
@keyframes hrise { 0% { opacity: 0; transform: scale(.82) translateY(18px); filter: brightness(3) blur(10px); } 60% { opacity: 1; filter: brightness(1.2) blur(0); } 100% { opacity: 1; transform: none; filter: none; } }
.ap .cere.hire .cw { animation-delay: 1.86s; } .ap .cere.hire .cw > b { color: #fff4d8; text-shadow: 0 0 22px var(--gc), 0 3px 6px #000; }
.ap .cere.hire .hname { font-size: clamp(22px, 6vw, 30px); font-weight: 800; color: #fff; text-shadow: 0 2px 8px #000; }
.ap .cere.hire em { font-style: normal; word-break: keep-all; text-wrap: balance; font-family: var(--display); font-size: clamp(18px, 5vw, 24px); color: #ffe6b0; text-shadow: 0 2px 8px #000; opacity: 0; animation: wrin .6s ease-out 2.26s both; }
/* 폰 가로(높이 낮음) 등용 — 세로 쌓기로는 액자 위아래·단추가 잘린다(11-23 형 「폰 가로 화면 등용 시 배치 잘못됨」) → 초상은 왼쪽 · 글은 오른쪽 */
@media (orientation: landscape) and (max-height: 520px) {
  .ap .cere.hire { flex-direction: row; gap: clamp(28px, 6vw, 80px); padding: 0 max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left)); }
  .ap .cere.hire .hframe { --hw: min(42dvh, 26vw); flex: none; margin: calc(var(--hw) * .3) calc(var(--hw) * .46) calc(var(--hw) * .2); }
  .ap .cere.hire .cw { max-width: min(54vw, 560px); gap: 2px; }
  .ap .cere.hire .cw > b { font-size: clamp(34px, 10dvh, 52px); letter-spacing: 4px; }
  .ap .cere.hire .cw .hname { font-size: clamp(20px, 6dvh, 28px); }
  .ap .cere.hire .cw span { font-size: clamp(13px, 3.6dvh, 16px); }
  .ap .cere.hire em { font-size: clamp(14px, 4.2dvh, 18px); line-height: 1.4; }
  .ap .cere.hire .cok { margin-top: 6px; }
}
.ap .cere.hire .ctr { border-color: var(--g); opacity: 0; animation: wrin .4s ease-out both; }
@media (prefers-reduced-motion: reduce) { .ap .cere.hire .cflash, .ap .cere.hire .cmote, .ap .cere.hire .cglow, .ap .cere.hire .hbands { display: none; } }
@keyframes cin { from { opacity: 0; } to { opacity: 1; } } @keyframes cout { to { opacity: 0; } }
.ap .cere .cbg { position: absolute; inset: -3%; background: var(--hbg) center / cover no-repeat; filter: brightness(.55); animation: cbgz 7s ease-out both; }
@media (orientation: portrait) { .ap .cere .cbg { background-image: var(--vbg, var(--hbg)); } }
@keyframes cbgz { from { transform: scale(1.12); } to { transform: scale(1); } }
.ap .cere.wed .cbg { filter: brightness(.5) saturate(1.1) sepia(.15); }
.ap .cere.wed::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, #ff8a9a22, #2a061088 75%); pointer-events: none; }
.ap .cere .cpair { position: relative; z-index: 1; display: flex; gap: 6px; }
.ap .cere .cpair > div { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.ap .cere .cl { animation: cpl 1.1s cubic-bezier(.2, 1.1, .4, 1) .2s both; } .ap .cere .cr { animation: cpr 1.1s cubic-bezier(.2, 1.1, .4, 1) .2s both; }
@keyframes cpl { from { opacity: 0; transform: translateX(-30vw); } to { opacity: 1; transform: none; } }
@keyframes cpr { from { opacity: 0; transform: translateX(30vw); } to { opacity: 1; transform: none; } }
.ap .cere .cf { width: clamp(96px, 28vw, 160px); height: auto; aspect-ratio: 1; border-radius: 50%; object-fit: cover; border: 3px solid #f0c8a0; box-shadow: 0 0 22px #ffb08099, 0 8px 24px #000c; }
.ap .cere .cpair b { color: #fff; font-size: 16px; text-shadow: 0 2px 6px #000; }
.ap .cere .cw { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; padding: 0 16px; animation: wrin .7s ease-out .9s both; }
.ap .cere .cw > b { font-family: var(--display); font-weight: 400; font-size: clamp(44px, 13vw, 76px); letter-spacing: 6px; color: #ffe0c0; text-shadow: 0 0 22px #ff9a7a, 0 3px 6px #000; }
.ap .cere.birth .cw > b { color: #fff0c0; text-shadow: 0 0 26px #f6d27a, 0 3px 6px #000; }
.ap .cere .cw span { font-size: clamp(15px, 4vw, 19px); color: #fff; text-shadow: 0 1px 5px #000; } .ap .cere .cw small { font-size: 13px; color: #f0d8c8; }
.ap .cere .cpet { position: absolute; inset: 0; pointer-events: none; }
.ap .cere .cpet i { position: absolute; top: -4%; left: var(--x); width: 11px; height: 8px; border-radius: 60% 0 60% 0; background: linear-gradient(135deg, #ffd6e0, #f08aa0); opacity: 0;
  animation: cpetal var(--sp) linear var(--t) infinite; }
@keyframes cpetal { 0% { opacity: 0; transform: translate(0, 0) rotate(0); } 10% { opacity: .95; } 100% { opacity: 0; transform: translate(-50px, 108vh) rotate(420deg); } }
.ap .cere .cglow { position: absolute; left: 50%; top: 42%; width: 70vmin; height: 70vmin; margin: -35vmin 0 0 -35vmin; border-radius: 50%;
  background: radial-gradient(circle, #fff4c8cc, #f6d27a55 35%, #0000 70%); animation: cglow 2.4s ease-out both, cpulse 2.6s ease-in-out 2.4s infinite alternate; }
@keyframes cglow { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: none; } } @keyframes cpulse { to { opacity: .7; transform: scale(.94); } }
.ap .cere .ckid { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; animation: ckid 1.4s cubic-bezier(.2, 1.3, .4, 1) .5s both; }
/* 풍습이 처음 걸렸다 (CUSTOMS §8-1 지킬 것 4) — 그림과 이름이 도장처럼 크게 내려찍히고 불티가 튄다 · 층마다 빛이 다르다 */
.ap .cere.custom { --gc: #c9a45a; background: radial-gradient(ellipse at 50% 38%, color-mix(in srgb, var(--gc) 38%, #0000) 0, #0000 60%), #0b0907; }
.ap .cere.custom.t-nation { --gc: #e0763a; } .ap .cere.custom.t-land { --gc: #8fbf6a; }
.ap .cere.custom .cglow { background: radial-gradient(circle, color-mix(in srgb, var(--gc) 55%, #0000), #0000 70%); }
.ap .cere.custom .cstamp { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 26px 14px; border: 4px solid var(--gc); border-radius: 18px;
  background: #1a120ccc; box-shadow: 0 0 40px color-mix(in srgb, var(--gc) 60%, #0000), inset 0 0 18px #000a; transform: rotate(-4deg); animation: cstamp .62s cubic-bezier(.2, 1.5, .4, 1) .1s both; }
.ap .cere.custom .cstamp .csi { width: clamp(84px, 26vw, 130px); height: auto; aspect-ratio: 1; filter: drop-shadow(0 4px 10px #000); }
.ap .cere.custom .cstamp b { font-family: var(--display); font-weight: 400; font-size: clamp(30px, 9vw, 52px); letter-spacing: 4px; color: #fff4d8; text-shadow: 0 0 18px var(--gc), 0 3px 6px #000; white-space: nowrap; }
.ap .cere.custom .cspk { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; }
.ap .cere.custom .cspk i { position: absolute; width: 7px; height: 7px; margin: -3.5px; border-radius: 50%; background: radial-gradient(circle, #fff8e0, var(--gc) 60%, #0000 72%); opacity: 0; transform: rotate(var(--a)); animation: cspk var(--d) ease-out .66s both; }
.ap .cere.custom .cw { animation-delay: 1s; } .ap .cere.custom .cok { animation-delay: 1.3s; } /* 도장이 찍히고(0.62초) 글이 뜨면 곧 닫을 수 있게 — 2.6초 동안 눌러도 안 넘어갔다 (비평 12-26 #24) */ .ap .cere.custom .cw > b { font-size: clamp(22px, 6vw, 30px); letter-spacing: 3px; color: #fff4d8; text-shadow: 0 0 18px var(--gc), 0 3px 6px #000; }
.ap .cere.custom em { font-style: normal; max-width: 34em; font-size: 13px; color: #e8d6b0; opacity: .9; } .ap .cere.custom .cw small { max-width: 30em; color: #ffe0b8; font-size: 14px; }
@keyframes cstamp { 0% { opacity: 0; transform: scale(3.2) rotate(-14deg); filter: blur(4px); } 70% { opacity: 1; transform: scale(.92) rotate(-3deg); filter: none; } 100% { opacity: 1; transform: scale(1) rotate(-4deg); } }
@keyframes cspk { 0% { opacity: 1; transform: rotate(var(--a)) translateX(0); } 100% { opacity: 0; transform: rotate(var(--a)) translateX(min(42vw, 260px)); } }
/* 폰 가로 — 위아래로 쌓으면 도장 위와 확인 단추가 화면 밖으로 잘렸다 (형 12-23) → 도장은 왼쪽 · 글과 단추는 오른쪽 */
@media (orientation: landscape) and (max-height: 520px) {
  .ap .cere.custom { flex-direction: row; gap: clamp(24px, 5vw, 64px); padding: 0 max(20px, env(safe-area-inset-right)) 0 max(20px, env(safe-area-inset-left)); }
  .ap .cere.custom .cstamp { flex: none; padding: 14px 20px 12px; } .ap .cere.custom .cstamp .csi { width: min(34dvh, 20vw); }
  .ap .cere.custom .cstamp b { font-size: clamp(24px, 9dvh, 40px); letter-spacing: 2px; }
  .ap .cere.custom .cw { flex: 0 1 460px; min-width: 0; gap: 6px; padding: 0; word-break: keep-all; } .ap .cere.custom .cw > b { font-size: clamp(18px, 5.6dvh, 24px); }
  .ap .cere.custom .cw span { font-size: clamp(15px, 4.4dvh, 18px); line-height: 1.4; }
}
@media (prefers-reduced-motion: reduce) { .ap .cere.custom .cstamp { animation: none; } .ap .cere.custom .cspk { display: none; } }
@keyframes ckid { from { opacity: 0; transform: scale(.4); filter: brightness(3); } to { opacity: 1; transform: none; filter: none; } }
.ap .cere .cf.big { width: clamp(130px, 38vw, 210px); border-color: #f6d27a; box-shadow: 0 0 30px #f6d27acc, 0 10px 30px #000c; }
.ap .cere .cpar { display: flex; gap: 8px; margin-top: -18px; } .ap .cere .cf.sm { width: 46px; border-width: 2px; }
.ap .cere .ctrs { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 6px; }
.ap .cere .ctr { padding: 3px 10px; border-radius: 999px; background: #1a120ccc; border: 1px solid #c8a060; color: #f6e6c0; font-size: 13px; opacity: 0; animation: wrin .5s ease-out both; }
.ap .cere .ctr:nth-child(1) { animation-delay: 1.5s; } .ap .cere .ctr:nth-child(2) { animation-delay: 1.8s; } .ap .cere .ctr:nth-child(3) { animation-delay: 2.1s; } .ap .cere .ctr:nth-child(4) { animation-delay: 2.4s; }
.ap .cere .ctr.new { border-color: #ffd27a; color: #fff2c0; box-shadow: 0 0 14px #ffd27aaa; }
/* 특성 칩 — 누르고 있거나 올려 두면 설명 (tips.ts) · 그동안 장면이 닫히지 않는다 */
.ap .cere .ctr[data-tip] { cursor: var(--cur-def, help); -webkit-user-select: none; user-select: none; }
/* 사로잡음 — 뒤 그림을 어둡게 깔고 액자 위에 밧줄 · 잡혔을 땐 붉고 흐리게 (형 10-24) */
.ap .cere.capt .cbg { opacity: .42; filter: saturate(.8); }
.ap .cere.capt.lost .cbg { filter: grayscale(.45) brightness(.8); }
.ap .cere.capt.lost .hframe .hbust { filter: grayscale(.35); }
/* 옥 — 쇠띠 두른 나무 옥문 틀(fx/jail-frame.png) · 얼굴이 드러나면 쇠창살(fx/jail-bars.png)이 위 들보 속에서 내려와 철컹 닫힌다 (captSlamMs 와 같은 때 · 형 10-25: "철창 이미지랑 감옥 테두리는 제미나이로 따로") */
/* 창살이 눈을 가려 누구를 잡았는지 안 보였다(12-26) — 창살 가운데를 넓게 벌리고, 얼굴이 그 사이에 오게 조금 당겨 그린다 (넘친 옆과 아래는 창 크기로 자름) */
.ap .cere.capt .hframe .hbust { left: -11%; top: 0; width: 122%; height: 122%; clip-path: inset(0 9.02% 18.03% 9.02%); border-radius: 2px; }
/* 틀 그림의 빈 칸은 가로·세로 62.5% (그림 640 의 120~520) — 그 칸이 얼굴 판에 맞도록 둘레로 30% 씩 */
.ap .cere.capt .jail { position: absolute; left: -30%; top: -30%; width: 160%; height: 160%; z-index: 4; pointer-events: none;
  background: url(__ART__fx/jail-frame.png) center / 100% 100% no-repeat; filter: drop-shadow(0 12px 24px #000d);
  opacity: 0; animation: hpop .5s ease-out 1.48s both; }
.ap .cere.capt .jbars { position: absolute; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; }
.ap .cere.capt .jbars b { position: absolute; inset: 0; background: url(__ART__fx/jail-bars.png) center / 100% 100% no-repeat; filter: drop-shadow(4px 6px 6px #000c);
  transform: translateY(-104%); animation: jdrop .34s cubic-bezier(.55, 0, .9, .45) 2.18s forwards, jbounce .3s ease-out 2.52s; }
@keyframes jdrop { to { transform: translateY(0); } }
@keyframes jbounce { 0% { transform: translateY(0); } 35% { transform: translateY(-5%); } 65% { transform: translateY(0); } 82% { transform: translateY(-1.5%); } 100% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .ap .cere.capt .jbars b { animation: none; transform: none; } }
/* 확인 — 글 맨 아래 · 얼굴이 다 드러난 뒤 나타난다 */
.ap .cere .cok { position: relative; z-index: 8; margin-top: 6px; min-width: 140px; padding: 11px 28px; font-size: 16px; pointer-events: auto; justify-content: center; text-align: center; line-height: 1.2; /* 글자가 왼쪽에 붙고 오른쪽이 비었다 (형 10-25) */
  opacity: 0; pointer-events: none; animation: cokin .4s ease-out 2.6s both; } /* 안 보일 때는 눌리지도 않는다 — 투명한 확인을 잘못 눌러 등용 장면이 바로 닫혔다 (형 11-01: "등용도 마찬가지") */
@keyframes cokin { from { opacity: 0; pointer-events: none; } to { opacity: 1; pointer-events: auto; } }
@media (prefers-reduced-motion: reduce) { .ap .cere *, .ap .cere { animation-duration: .01s !important; animation-delay: 0s !important; } }
@keyframes sfxband { 0% { transform: translateY(-50%) scale(1.06); } 100% { transform: translateY(-50%) scale(1); } }
@keyframes sfxin { 0% { transform: scale(.7) translateY(16px); } 25% { transform: scale(1) translateY(0); } 100% { transform: scale(1.04); } }
@media (prefers-reduced-motion: reduce) { .ap .seasonfx, .ap .seasonfx > div { animation-duration: .8s; } }
.ap p.src { font-size: 12px; color: #a89c84; margin: 2px 0 4px; }
.ap .failbox { position: absolute; left: 12px; right: 12px; top: 56px; z-index: 50; padding: 12px; border-radius: 12px; background: #3a1d18; border: 1px solid #c8402a;
  color: #f3e6c8; display: flex; flex-direction: column; gap: 6px; font-size: 13px; } .ap .failbox span { color: #e8b8a8; word-break: break-all; }
.ap .pow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 4px 0 2px; } .ap .pow b { color: var(--gold); font-size: 14px; }
.ap .pbar { flex: 1 1 80px; height: 8px; border-radius: 4px; background: #30241a; overflow: hidden; } .ap .pbar i { display: block; height: 100%; background: linear-gradient(90deg, #8a6a3a, #e0a050); }
.ap .pow .mute { flex-basis: 100%; font-size: 12.5px; }
.ap .kitrow { display: flex; flex-wrap: nowrap; align-items: center; gap: 2px 6px; margin: 3px 0; font-size: 13px; } .ap .kitrow img.ic { width: 20px; height: 20px; }
.ap .kitrow .kt { color: #c8c0b0; font-size: 12.5px; flex: 1 1 0; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ap .kitrow > b { white-space: nowrap; } .ap .kitrow .btn.sm { flex: none; white-space: nowrap; } .ap .kitrow .btn.sm { margin-left: auto; }
.ap .hints { margin: 4px 0 6px; padding-left: 18px; font-size: 13px; color: #d8c89a; } .ap .hints li { margin: 1px 0; }
.ap .fine.histnote { max-width: 560px; margin: 10px auto 0; font-size: 11px; line-height: 1.5; text-align: center; color: #cbbf9fb0; } /* 첫 화면 밑 — 꾸민 이야기 (10-27) */
.ap .hintd { margin: 2px 0 6px; font-size: 13px; } .ap .hintd > summary { cursor: var(--cur-ptr, pointer); color: var(--mute); list-style: none; } .ap .hintd > summary::before { content: "▸ "; } .ap .hintd[open] > summary::before { content: "▾ "; } /* 출정 — 상성은 접어 둔다 (형 10-27) */
.ap .acard.fresh { border-color: #7aa83a; box-shadow: 0 0 0 2px #7aa83a55; animation: fresh 1.2s ease-out 1; } @keyframes fresh { from { background: #2f3d24; } }
.ap .face { flex: none; width: 64px; height: 64px; border-radius: 12px; object-fit: cover; border: 1px solid #6a5236; background: #3a2c1e; display: block; }
.ap .noface { background: radial-gradient(circle at 50% 38%, #6a5236 0 22%, transparent 23%), radial-gradient(ellipse at 50% 100%, #6a5236 0 45%, transparent 46%), #3a2c1e; }
.ap .an { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } .ap .an.big h3 { margin: 0; }
.ap img.nic { width: 44px; height: 44px; } .ap img.fem { width: 30px; height: 30px; }
.ap .units { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 4px; font-size: 14px; }
.ap .go { margin-top: 6px; color: var(--bad); font-weight: 600; }
.ap .rows { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
/* 다가오는 적 — 폰에서 「경계 강화」가 화면 밖으로 나가 가로 밀림이 생겼다 (형 10-27): 글은 줄어들고 단추는 다음 줄로 */
.ap .foerow { flex-wrap: wrap; } .ap .foerow .fet { flex: 1 1 10em; min-width: 0; overflow-wrap: anywhere; } .ap .foerow .btn.sm { flex: none; margin-left: auto; }
.ap .grdap { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 2px 0 8px; } .ap .grdap > .mute { font-size: 12px; margin-right: 2px; } .ap .grdap .btn.sm { padding: 3px 8px; font-size: 12.5px; } .ap .grdap .btn.sm img { width: 16px; height: 16px; vertical-align: -3px; margin-right: 2px; }
.ap .row { display: flex; align-items: center; gap: 6px; width: 100%; padding: 9px 10px; border-radius: 10px; border: 1px solid var(--line);
  background: #241a12; color: var(--ink); font: inherit; font-size: 14px; text-align: left; cursor: var(--cur-ptr, pointer); box-sizing: border-box; margin: 3px 0; }
.ap .row.on { border-color: #e0bd78; background: #3a3020; } .ap .row:disabled { opacity: .45; cursor: var(--cur-def, default); }
.ap .row .dest { font-weight: 600; } .ap .row .sub { color: var(--mute); font-size: 13px; }
.ap .row .win, .ap .row > .mute { margin-left: auto; font-weight: 700; } .ap .win.good { color: var(--good); } .ap .win.bad { color: var(--bad); }
.ap .chip { align-self: flex-end; padding: 5px 12px; border-radius: 16px; border: 1px solid #6a5236; background: #2a1f16; color: var(--ink); font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .chip.on { background: #3a2a5a; border-color: #9a7ad8; }
.ap .split { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
.ap .split label { display: flex; align-items: center; gap: 4px; font-size: 14px; }
.ap input[type=number] { width: 4.2em; font: inherit; font-size: 15px; background: #17110c; color: var(--ink); border: 1px solid #6a5236; border-radius: 8px; padding: 4px 6px; }
.ap .seg { display: flex; border: 1px solid #6a5236; border-radius: 10px; overflow: hidden; }
.ap .seg button { flex: 1; padding: 6px 4px; border: 0; background: #241a12; color: var(--mute); font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .seg button.on { background: #3a3020; color: var(--gold); }
.ap .refwar { flex: none; margin-left: 4px; padding: 1px 6px; border-radius: 8px; background: #6a1e14; color: #ffd0c0; font-size: 11px; white-space: nowrap; }
.ap .taxrow { display: flex; align-items: center; gap: 8px; margin: 6px 0; } .ap .taxrow > b { flex: none; color: var(--gold); font-size: 13px; }
.ap .taxseg { flex: 1; } .ap .taxseg button { display: flex; flex-direction: column; align-items: center; gap: 1px; min-height: 44px; justify-content: center; }
.ap .taxseg .txfx { display: flex; align-items: center; gap: 2px; font-size: 11px; white-space: nowrap; } .ap .taxseg .txfx .cgi { width: 20px; height: 20px; }
/* 얼굴로 고르기 — 함께 보낼 장수 · 암살에 보낼 이 (이름 글자 대신 명치판) */
.ap .fpick { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0; }
.ap .fpick button { width: 54px; height: 54px; padding: 0; border-radius: 50%; overflow: hidden; border: 2px solid var(--line); background: #1e160f; color: var(--mute);
  font: inherit; font-size: 18px; cursor: var(--cur-ptr, pointer); opacity: .72; transition: transform .12s, opacity .12s; }
.ap .fpick button.busy, .ap .seg button.busy { opacity: .42; filter: grayscale(.85); cursor: var(--cur-def, default); position: relative; }
.ap .fpick button .fbz { position: absolute; right: 2px; bottom: 0; font-style: normal; font-size: 18px; color: #f0d090; text-shadow: 0 0 4px #000; }
/* 돌아온 장수 알림 — 위 왼쪽(도감 알림은 오른쪽) · 얼굴과 한 줄 */
.ap .bktoast { position: absolute; left: 10px; top: calc(var(--toph) + 8px); z-index: 44; display: flex; flex-direction: column; gap: 4px; max-width: min(78vw, 360px);
  padding: 8px; border-radius: 12px; border: 1px solid #8a6a3a; background: linear-gradient(#2a1f14f0, #1a130cf0); box-shadow: 0 6px 18px #000a; animation: bkin .35s cubic-bezier(.2, 1.3, .4, 1) both; }
.ap .bktoast.out { animation: cout .4s ease-in forwards; }
.ap .bktoast .bkhd { cursor: var(--cur-ptr, pointer); display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 800; color: #f0d090; }
.ap .bktoast .bkic { width: 20px; height: 20px; }
.ap .bktoast .bkrow { display: flex; align-items: center; gap: 8px; padding: 3px 4px; border: 0; border-radius: 8px; background: #0003; color: #f3e6c8; text-align: left; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .bktoast .bkrow:hover { background: #fff1; }
.ap .bktoast .bkf { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; border: 1px solid #d9b36a; flex: none; }
.ap .bktoast .bkmore { font-size: 12px; color: #c9b48a; }
@keyframes bkin { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; transform: none; } }
.ap .row.mv .allyt { margin-left: auto; font-size: 12px; color: #9fd6a0; white-space: nowrap; }
.ap .hdo.big { font-size: 15px; font-weight: 800; color: #f0d090; margin: 6px 0; }
.ap .fpick button.on { border-color: var(--gold); box-shadow: 0 0 0 2px #d9b36a66, 0 0 14px #d9b36a55; opacity: 1; transform: scale(1.08); }
.ap .fpick img.fp { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
.ap .stepper { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ap .stepper button { width: 34px; height: 34px; border-radius: 10px; border: 1px solid #6a5236; background: #3a2c1e; color: var(--ink); font-size: 20px; cursor: var(--cur-ptr, pointer); }
.ap .stepper b { min-width: 2.4em; text-align: center; font-size: 17px; }
.ap .stepper button.btn { width: auto; height: auto; font-size: 14px; margin-left: auto; white-space: nowrap; flex: none; }
.ap .stepper .mute { flex: 1 1 4em; min-width: 0; }
.ap .sheet { overflow-x: hidden; }
/* 고을 판의 징병 — 병종을 큰 그림으로 */
.ap .draftc.big .dbig { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 6px; margin: 6px 0; }
.ap .draftc.big .dbig button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; border-radius: 12px; border: 1px solid var(--line); background: #221b16; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .draftc.big .dbig img { width: 56px; height: 56px; object-fit: contain; filter: drop-shadow(0 2px 2px #0008); }
.ap .draftc.big .dbig b { font-size: 13px; } .ap .draftc.big .dbig small { font-size: 11px; color: var(--mute); }
/* 병종 이름은 줄을 바꾸지 않고 글자만 작아진다 (형 10-25) */
.ap .defcard .dfgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 4px 0; word-break: keep-all; }
.ap .dfb { display: flex; align-items: center; gap: 7px; min-width: 0; min-height: 70px; padding: 5px 8px; border-radius: 12px; border: 1px solid var(--line); background: #221b16; color: var(--ink); font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .dfb > img { width: 42px; height: 42px; flex: none; object-fit: contain; filter: drop-shadow(0 2px 2px #0008); }
.ap .dfb > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .ap .dfb > span > b { font-size: 14px; } .ap .dfb > span > b em { font-style: normal; color: var(--mute); font-size: 12px; }
.ap .dfb > span > small { font-size: 12px; line-height: 1.25; color: var(--mute); } .ap .dfb > span > i { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-style: normal; font-size: 12px; } .ap .dfb > span > i u { text-decoration: none; color: var(--mute); }
.ap .dfb.on { border-color: var(--gold); background: #2a2416; box-shadow: 0 0 0 2px #d9b36a55; } .ap .dfb.on > span > i { color: var(--gold); }
.ap .dfb[aria-disabled="true"]:not(.on):not(.done) > img { opacity: .45; } .ap .dfb.done[aria-disabled="true"] { opacity: 1; filter: none; } .ap .dfb.done > span > i { color: var(--good); }
.ap .draftc .dbig button, .ap .draftc .seg button { container-type: inline-size; min-width: 0; }
.ap .draftc .dbig b, .ap .draftc .dbig small, .ap .draftc .seg button { white-space: nowrap; }
.ap .draftc.big .dbig b { font-size: min(13px, 19cqw); } .ap .draftc.big .dbig small { font-size: min(11px, 15cqw); }
.ap .draftc .seg button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-size: min(13px, 18cqw); min-height: 50px; line-height: 1.1; } /* 병종이 여섯으로 늘어 칸이 60px 로 좁아졌다 → 누를 자리를 높이로 지킨다 (12-25) */
.ap .draftc:not(.big) .seg { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); } /* 병종이 일곱이 되어 한 줄이면 자물쇠가 잘렸다 → 좁은 판에서는 두 줄 (12-25) */
.ap .draftc .seg button .ic { width: 24px; height: 24px; flex: none; } .ap .draftc .seg button .dlock { position: absolute; right: -2px; top: -3px; font-style: normal; font-size: 11px; line-height: 1; }
/* 병종 표식은 상아빛 — 밝은 단추(금빛 · 주홍) 위에선 글자처럼 어둡게 */
.ap :is(.btn.pri, .seg button.on, .nxp.win) img[src*="/mk-"] { filter: brightness(.14) sepia(.4); }
.ap .draftc.big .dbig button.on { border-color: var(--gold); background: #2a2416; box-shadow: 0 0 0 2px #d9b36a55; } .ap .draftc.big .dbig button:disabled { opacity: .4; }
.ap .yield { display: flex; flex-direction: column; gap: 2px; margin: 6px 0; padding: 7px 10px; border-radius: 10px; background: #1f2418; border: 1px solid #4f5a3a; font-size: 13px; }
.ap .yield b { color: var(--gold); font-size: 13.5px; } .ap .yield span { color: #d8dcc8; display: flex; align-items: center; gap: 4px; } .ap .yield .ic { width: 18px; height: 18px; }
/* 판을 열 때 — 카드가 아래에서 한 장씩, 살짝 기울었다 바로 선다 (하스스톤처럼 서로 다른 때에) */
.ap .sheet.deal > * { animation: deal .42s cubic-bezier(.2, .9, .3, 1.18) both; }
.ap .sheet.deal > :nth-child(even) { --rot: 1.2deg; }
.ap .sheet.deal > :nth-child(2) { animation-delay: 0.000s; }
.ap .sheet.deal > :nth-child(3) { animation-delay: 0.035s; }
.ap .sheet.deal > :nth-child(4) { animation-delay: 0.070s; }
.ap .sheet.deal > :nth-child(5) { animation-delay: 0.105s; }
.ap .sheet.deal > :nth-child(6) { animation-delay: 0.140s; }
.ap .sheet.deal > :nth-child(7) { animation-delay: 0.175s; }
.ap .sheet.deal > :nth-child(8) { animation-delay: 0.210s; }
.ap .sheet.deal > :nth-child(9) { animation-delay: 0.245s; }
.ap .sheet.deal > :nth-child(10) { animation-delay: 0.280s; }
.ap .sheet.deal > :nth-child(11) { animation-delay: 0.315s; }
.ap .sheet.deal > :nth-child(12) { animation-delay: 0.350s; }
.ap .sheet.deal > :nth-child(13) { animation-delay: 0.385s; }
.ap .sheet.deal > :nth-child(14) { animation-delay: 0.420s; }
.ap .sheet.deal > :nth-child(15) { animation-delay: 0.455s; }
.ap .sheet.deal > :nth-child(16) { animation-delay: 0.490s; }
.ap .sheet.deal > :nth-child(17) { animation-delay: 0.525s; }
.ap .sheet.deal > :nth-child(18) { animation-delay: 0.560s; }
.ap .sheet.deal > :nth-child(19) { animation-delay: 0.595s; }
.ap .sheet.deal > :nth-child(n+20) { animation-delay: .63s; }
@keyframes deal { from { opacity: 0; transform: translateY(22px) rotate(var(--rot, -1.2deg)) scale(.97); } }
@media (prefers-reduced-motion: reduce) { .ap .sheet.deal > * { animation: none; } }
.ap .btn, .ap .row, .ap .chip { white-space: nowrap; }
.ap .stepper.sm button { width: 28px; height: 28px; font-size: 16px; } .ap .stepper.sm b { min-width: 2em; font-size: 15px; }
.ap .rel { margin-left: auto; padding: 2px 10px; border-radius: 12px; font-size: 12px; background: #3a2c1e; }
.ap .rel.war { background: #4a2420; color: #f1b8a8; } .ap .rel.truce { background: #23331f; color: #cfeabf; } .ap .rel.ally { background: #1f2c40; color: #b8d4f4; }
.ap .trade { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 10px; background: #1e160f; }
/* 사신 꾸미기 — 무엇을 · 누가 가나 (얼굴 줄) */
.ap .trade .cmh { display: flex; flex-direction: column; gap: 2px; } .ap .trade .cmh b { color: var(--gold); font-size: 15px; }
/* 이간 — 두 나라 깃발 */
.ap .sowf { display: inline-flex; align-items: center; gap: 2px; flex: none; margin-right: 4px; } .ap .sowf i { font-style: normal; font-size: 12px; color: #e8a07a; }
/* 공작 칩 격자 — 그림과 이름만(설명은 말풍선) · 펼친 칸(popan)은 누른 칩이 든 줄 바로 밑 — dense 라 뒤 칩이 그 줄 빈 칸을 먼저 채운다 (plotGrid · 형 10-26) */
.ap .pogrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); grid-auto-flow: row dense; gap: 6px; margin: 4px 0 8px; }
.ap .pochip { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; padding: 6px 2px 5px; border-radius: 10px; border: 1px solid #6a5a3a; background: #2a2218; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .pochip .poic { width: 30px; height: 30px; } .ap .pochip b { font-size: 13px; color: #f0e0b8; white-space: nowrap; }
.ap .pochip.on { border-color: #e0bd78; background: #4a3822; box-shadow: 0 0 0 1px #e0bd78; } .ap .pochip.sent { border-color: #7fbf6a; }
.ap .pochip.away { opacity: .6; } .ap .pochip:disabled { opacity: .4; cursor: var(--cur-def, default); }
.ap .pochip .ponum { position: absolute; top: 3px; right: 4px; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 8px; background: #3f7a35; color: #fff; font-style: normal; font-size: 11px; font-weight: 700; line-height: 16px; text-align: center; }
.ap .popan { grid-column: 1 / -1; min-width: 0; padding: 8px; border: 1px solid #e0bd78; border-radius: 10px; background: #241b12; }
.ap .popan > .rows { margin: 0; } .ap .popan > .mute { margin: 4px 0 0; font-size: 12px; }
.ap .row .dest .pwent { display: block; font-size: 11.5px; color: #9fd18b; }
/* 고을을 맡은 장수 — 보낼 수 있다 · 그 계절엔 고을을 비운다 (hands.ownHand) */
.ap i.gvtag, .ap .who .wg i.gvtag { display: inline-block; font-style: normal; font-size: 10px; line-height: 1.5; padding: 0 5px; border-radius: 6px; background: #34482a; color: #cfe6b0; white-space: nowrap; }
/* 누가 가나 — 한 줄로 밀던 것을 공작처럼 격자로 (형 10-25: "1행이라서 보기 힘듦 · 공작처럼") */
.ap .who .wlist { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 6px; padding: 2px 2px 6px; }
.ap .who .wg { flex: none; width: auto; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 2px; border-radius: 12px;
  border: 1px solid var(--line); background: #201914; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .who .wg .wfc { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #6a5236; background: #3a2c1e; display: block; }
.ap .who .wg b { font-size: 12px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .who .wg i { font-style: normal; font-size: 10.5px; color: #f3d48a; } .ap .who .wg small { font-size: 10.5px; color: var(--mute); }
.ap .who .wg .feel { font-size: 10.5px; padding: 0 5px; }
.ap .who .wg.on { border-color: var(--gold); background: #2a2416; box-shadow: 0 0 0 2px #d9b36a55; } .ap .who .wg.on .wfc { border-color: var(--gold); }
.ap .who .wg:disabled { opacity: .42; cursor: var(--cur-def, default); }
.ap .who p { margin: 0; font-size: 12px; } .ap .who .warnl { color: #f0a090; }
.ap .sentb { display: flex; align-items: center; gap: 8px; } .ap .sentb span { flex: 1; min-width: 0; }
.ap .sentb .sface { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #8a7040; flex: none; }
.ap .tr2 { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; } .ap .tr2 > span:first-child { width: 3.5em; color: var(--mute); font-size: 13px; }
/* 주고받기 표 — 물건마다 한 줄: 준다 | 물건 | 받는다 */
.ap .tgrid { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px 10px; margin: 8px 0; }
.ap .tgrid.two { grid-template-columns: 1fr auto 1fr; }
.ap .tgrid .th { font-size: 12px; color: var(--mute); text-align: center; } .ap .tgrid .th.give { color: #e0b0a0; } .ap .tgrid .th.take { color: #b9d9a6; }
.ap .tgrid .tg { display: flex; flex-direction: column; align-items: center; gap: 1px; font-size: 11.5px; color: #d8cfbd; } .ap .tgrid .tg i { font-style: normal; }
.ap .tgrid .tg img { width: 26px; height: 26px; }
.ap .tgrid .tc { display: flex; flex-direction: column; align-items: center; gap: 1px; } .ap .tgrid .tc small { font-size: 10.5px; color: var(--mute); }
.ap .tgrid:not(.two) .tc { align-items: flex-start; }
.ap .splitp { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; padding: 10px; border-radius: 12px; background: #1e160f; }
.ap .row .dest, .ap .row .sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .ap .row .win, .ap .row .em { flex: none; }
/* 맺은 나라에 공작 — 이름 밑 둘째 줄 (pactWarn) */
.ap .row .dest:has(.pwarn) { flex: 1; }
/* 고을 판 공작 — 누른 줄 밑 「누가 가나」 (plotWhoHtml) */
.ap .row.open { border-color: #e0bd78; background: #3a2e1c; border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
.ap .pwhos { margin: -2px 0 6px; padding: 8px; border: 1px solid #e0bd78; border-top: 0; border-radius: 0 0 10px 10px; background: #241b12; }
.ap .pwhos > .mute { display: block; font-size: 12px; margin-bottom: 6px; }
.ap .pwl { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; }
.ap .pwho { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; border-radius: 10px; border: 1px solid var(--line); background: #2a2016; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); text-align: center; min-width: 0; }
.ap .pwho:active { border-color: var(--gold); } .ap .pwho .fp { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }
.ap .pwho b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; } .ap .pwho small { font-size: 10.5px; color: var(--mute); line-height: 1.25; }
/* 한 번 누르면 간다 — 장수 판에서 데려온 장수(on) · 못 가는 이(손이 다 찼다 · 값이 모자라다) · 값은 단추마다 */
.ap .pwho.on { border-color: var(--gold); box-shadow: 0 0 0 2px #d9b36a55; }
.ap .cmdp .cdo { color: #d9c69a; font-size: 10.5px; } /* 명령 — 누가 가나의 지금 하는 일 */
/* 이간 — 두 빈칸 · 깃발 줄 (형 10-27) */
.ap .sowpick { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 8px 0 6px; }
.ap .sowpick .sows { width: 96px; height: 76px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 12px; border: 2px dashed #8a7048; background: #1d160f; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .sowpick .sows.on { border-style: solid; border-color: var(--gold); background: #2a2016; } .ap .sowpick .sows i { font-style: normal; font-size: 26px; color: #8a7048; }
.ap .sowpick .sows .fem { width: 38px; height: 38px; } .ap .sowpick .sows b { font-size: 12.5px; }
.ap .sowpick .sowx { font-style: normal; font-size: 22px; color: #e0705a; }
.ap .sowflags { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; margin-bottom: 6px; }
.ap .sowflags button { padding: 3px; border-radius: 8px; border: 1px solid var(--line); background: #2a2016; cursor: var(--cur-ptr, pointer); } .ap .sowflags button.on { border-color: var(--gold); box-shadow: 0 0 0 2px #d9b36a55; }
.ap .sowflags .fem { width: 30px; height: 30px; display: block; }
.ap .pwho .cost b { font-size: 11px; } .ap .pwho .feel { max-width: 100%; white-space: normal; padding: 1px 6px; font-size: 10.5px; line-height: 1.3; text-align: center; } .ap .pwhos > p.mute { margin: 6px 0 0; font-size: 11.5px; }
.ap .row .dest .pwarn { display: block; margin-top: 1px; font-size: 11.5px; font-weight: 600; line-height: 1.3; color: #ff9a80; white-space: normal; }
/* 사신 단추 — 한 열 · 가로 길게 · 낌새는 오른쪽 끝 (askButtons · 형 10-25) */
.ap .btns.askl { display: flex; flex-direction: column; align-items: stretch; gap: 6px; }
.ap .btns.askl > .btn { width: 100%; justify-content: flex-start; gap: 8px; padding: 8px 10px; text-align: left; white-space: normal; }
.ap .btns.askl > .btn .al { flex: 1; min-width: 0; overflow-wrap: normal; word-break: keep-all; } .ap .btns.askl > .btn:has(.refwar) { flex-wrap: wrap; row-gap: 4px; } .ap .btns.askl > .btn:has(.refwar) .al { flex: 1 0 auto; }
.ap .btns.askl > .btn.open { border-color: #e0bd78; background: #4a3822; box-shadow: 0 0 0 1px #e0bd78; border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
.ap .btns.askl > .btn.open + * { margin-top: -6px; border-top: 1px solid #e0bd78; border-top-left-radius: 0; border-top-right-radius: 0; } .ap .btns.askl > .btn .feel { flex: none; margin-left: auto; }
.ap .acard > .ab > .splitp, .ap .acard > .ab > .rows { margin-left: -74px; } /* 얼굴 칸 밑까지 넓게 — 폰에서 단추가 접히지 않게 */
.ap .sprow { display: flex; align-items: center; gap: 8px; } .ap .sprow .stepper { flex-wrap: nowrap; } .ap .sprow .spn { width: 4em; font-size: 14px; } .ap .sprow img.spi { width: 24px; height: 24px; object-fit: contain; flex: none; }
.ap .spsum { font-size: 14px; color: #cfc6b4; } .ap .spsum b { color: var(--gold); }
.ap .splitp .seg button { white-space: normal; }
/* 출정 판 — 단계 머리 · 맨 아래 고정 띠 (판이 굴러도 늘 보인다) */
.ap .sortiep .sth { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 13px; font-weight: 700; color: var(--gold); }
.ap .sortiep .sth .seg.sm { margin-left: auto; } .ap .sortiep .sth .seg.sm button { padding: 2px 10px; font-size: 12px; white-space: nowrap; }
.ap .sortiebar { position: sticky; bottom: 0; z-index: 3; display: flex; gap: 6px; margin: 12px -14px -18px; padding: 10px 14px 12px; background: linear-gradient(#221b17ee, #221b17); border-top: 1px solid var(--line); box-shadow: 0 -6px 14px #0007; }
.ap .sortiebar .go { flex: 1; font-size: 15px; } .ap .sortiebar .btn { margin: 0; }
.ap .nightov { position: absolute; inset: 0; z-index: 40; background: #000; }
/* 틀(열전·바다 도적·밤 판)이 덮는 동안 밑 화면은 그리지 않는다 (11-16 폰 프레임) */
.ap.frame-open > :not(.nightov) { visibility: hidden !important; }
.ap.frame-open > :not(.nightov), .ap.frame-open > :not(.nightov) * { animation-play-state: paused !important; }
.ap .nightov iframe { width: 100%; height: 100%; border: 0; display: block; background: #0b0d10; color-scheme: dark; }
/* 밤 판이 떠 있는 동안 밑의 칠십팔국은 쉰다 — 안 보이는 맥박·불꽃 애니가 폰 GPU 를 같이 먹었다 (형 11-10: 구출이 엄청 느림) */
/* 바탕 층(지도·위 띠·옆 단추)만 — 틀 위에 뜨는 알림·상자(z 40 넘음)는 그대로 둔다 */
/* 11-11 형: "맵이 어느 정도 커지면 뭘 해도 프레임 드랍 · 전투·승리/패배 결과·등용 장면이 특히" — 전투(.wr)·장면(.cere)·전략회의(.stov)·마을 판(.townov)·담판(.dpov)도
   지도 위에 통째로 뜨는데 밑의 지도(고을마다 연기·깃발·배·안개 움직임)가 가려진 채 계속 돌고 있었다. 밤 판처럼 밑을 숨기고 멈춘다 */
.ap:has(> :is(.nightov, .wr, .cere, .stov, .townov, .dpov)) > :is(.top, .mapwrap, .seasonp, .legend, .zbtns, .layers, .next, .todo, .selbar, .roadkey, .tutband, .goalb) { visibility: hidden; }
.ap:has(> :is(.nightov, .wr, .cere, .stov, .townov, .dpov)) > :is(.top, .mapwrap, .legend, .todo, .selbar, .tutband, .goalb) * { animation-play-state: paused !important; }
/* 장수 겨루기(.duelx · body 에 고정)가 떠 있는 동안은 나라 판·전투판을 통째로 숨기고 멈춘다 — 폰에서 밑이 같이 그려져 겨루기가 버벅였다 (형 11-11) */
html.duel-open .ap > * { visibility: hidden; }
html.duel-open .ap * { animation-play-state: paused !important; }
/* 실시간 전장이 화면을 덮은 동안도 같다 — 밑의 나라 판·싸움 판을 그리지 않는다 (형 12-14 프레임) */
.ap:has(iframe[data-live]) > *:not(:has(iframe[data-live])):not(iframe), .ap :has(> iframe[data-live]) > *:not(iframe) { visibility: hidden !important; }
.ap:has(iframe[data-live]) *:not(iframe) { animation-play-state: paused !important; }
.ap .nightov [data-close] { position: absolute; right: 10px; top: 10px; z-index: 1; font-size: 13px; padding: 4px 10px; }
/* 눕힌 밤 판의 위는 화면 오른쪽 — 판의 오른쪽 위 = 화면 오른쪽 아래. 단추를 아래 오른쪽 모서리를 축으로 90° 돌려 그 자리에 */
.ap .nightov.rot [data-close] { top: auto; bottom: 10px; transform-origin: 100% 100%; transform: rotate(90deg) translateY(100%); }
.ap .frow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .ap .frow .mute { flex: 1 1 12em; } .ap .why { font-size: 13px; color: #d8c89a; margin: 4px 0 2px; } .ap .askc .why { margin: 2px 0 4px; }
/* 나라 카드 — 우리 사이에 있었던 일 (때 · 무엇). 그쪽이 잘한 일은 초록, 잘못한 일은 붉게, 우리가 한 일은 금빛 */
.ap .deeds { border-top: 1px dashed var(--line); padding-top: 6px; } .ap .deeds h5 { margin: 0 0 4px; font-size: 12px; color: var(--mute); font-weight: 600; }
.ap .deeds .dd { display: flex; gap: 8px; font-size: 13px; line-height: 1.4; padding: 2px 0 2px 8px; border-left: 3px solid var(--line); margin: 2px 0; }
.ap .deeds .dd span { flex: none; color: var(--mute); font-size: 12px; min-width: 4.4em; } .ap .deeds .dd.good { border-color: var(--good); } .ap .deeds .dd.bad { border-color: var(--bad); } .ap .deeds .dd.us { border-color: var(--gold); }
.ap .deeds .btn { margin-top: 4px; }
/* 이름 앞 칭호 — 성처럼 읽히지 않게 작고 흐리게 · 이름만 들은 장수 표 */
.ap .ttl { font-size: max(min(12px, 1em), .72em); color: var(--mute); font-weight: 500; margin-right: .3em; letter-spacing: -.02em; }
.ap .heard { font-size: 11px; color: #c9b98f; border: 1px solid #5a5040; border-radius: 8px; padding: 0 6px; margin-left: 4px; font-weight: 500; white-space: nowrap; }
.ap .heardp { font-size: 13px; color: #d8c89a; background: #2a2a22; border-left: 3px solid #8a7a50; padding: 6px 8px; border-radius: 6px; }
.ap .fbtn { border: 0; padding: 0; background: none; cursor: var(--cur-ptr, pointer); border-radius: 50%; }
.ap .rface.sm { width: 34px; height: 34px; border-width: 1px; }
.ap .farh { margin: 10px 0 4px; } .ap .farh b { display: block; font-size: 13.5px; color: var(--gold); } .ap .farh span { font-size: 12px; }
.ap .farseg button { display: inline-flex; flex-direction: column; align-items: center; line-height: 1.2; } .ap .farseg small { font-size: 10.5px; opacity: .8; }
.ap .scouthd { display: flex; align-items: center; gap: 10px; margin: 4px 0 10px; padding: 8px 10px; border-radius: 12px; background: #1d2418; border: 1px solid #4f5a3a; }
.ap .scouthd .scic { width: 52px; height: 52px; } .ap .scouthd b { display: block; font-size: 15px; color: var(--gold); } .ap .scouthd span { font-size: 12.5px; color: var(--mute); }
/* 정찰꾼 자리 — 1 → 2 → 3 (FOCUS D) · 보낸 자리는 고을 이름과 ✕ · 잠긴 자리엔 열리는 고을 수 · 360px 에서 한 줄에 셋 */
.ap .sslots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0 0 10px; }
.ap .sslot { display: flex; align-items: center; gap: 4px; min-width: 0; padding: 5px 6px; border-radius: 10px; border: 1px dashed #4f5a3a; background: #161b12; color: var(--mute); font: inherit; font-size: 12px; text-align: left; }
.ap .sslot b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
.ap .sslot .ssic { width: 24px; height: 24px; flex: none; object-fit: contain; }
.ap .scouthd .scgrow { display: block; margin-top: 4px; font-size: 12px; color: #d8e8b0; }
.ap .scouthd .scgrow .ssic, .ap .scask .ssic { width: 22px; height: 22px; flex: none; object-fit: contain; vertical-align: middle; margin-right: 3px; }
.ap .scouthd .scgrow b { display: inline; font-size: 12.5px; color: #f0e0b8; }
.ap .scask { margin: 8px 0; padding: 8px 10px; border-radius: 10px; border: 1px solid #e8c15a; background: #2a2218; }
.ap .scask p { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; margin: 0 0 6px; font-size: 13px; }
/* 다 나갔을 때 어디서 눌렀든 가운데에 뜨는 교체 상자 (형 11-09 · 바깥을 누르면 닫힘) */
.ap .scaskpop { position: absolute; inset: 0; z-index: 90; display: grid; place-items: center; background: #0008; }
.ap .scaskpop .scask { width: min(92vw, 420px); margin: 0; padding: 14px 16px; box-shadow: 0 10px 30px #000c; animation: scaskin .28s cubic-bezier(.2, 1.5, .4, 1) both; }
.ap .scaskpop .scask p { font-size: 15px; }
.ap .scaskpop .scask .btns { display: flex; flex-direction: column; gap: 6px; }
.ap .scaskpop .scask .btn { width: 100%; min-height: 44px; font-size: 15px; }
@keyframes scaskin { from { opacity: 0; transform: scale(.85); } }
/* 승산 낮은 출정 확인 — 가운데 작은 상자 (PLAYTEST-1112 TOP 1) · 전략 회의(stov z80) 위 */
.ap .warnpop { position: absolute; inset: 0; z-index: 95; display: grid; place-items: center; background: #000a; }
.ap .warnbox { width: min(88vw, 360px); padding: 16px; border-radius: 12px; border: 2px solid #e8c15a; background: #2a2218; box-shadow: 0 10px 30px #000c; text-align: center; animation: scaskin .28s cubic-bezier(.2, 1.5, .4, 1) both; }
.ap .warnbox .warnf { width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: 2px solid #e8c15a; display: block; margin: 0 auto 8px; }
.ap .warnbox p { margin: 0 0 12px; font-size: 16px; line-height: 1.45; color: #ffe9c0; }
.ap .warnbox .btns { display: flex; flex-direction: column; gap: 8px; }
.ap .warnbox .btn { width: 100%; min-height: 46px; font-size: 16px; }
.ap .warnbox .btn.prs { border-color: #e8c15a; color: #ffe08a; }
.ap .warnbox .btn.prs::before { color: #ffe08a; }
.ap .sslot.on { border-style: solid; border-color: #8ab07a; background: #1c2a1c; color: #d8f0c8; cursor: var(--cur-ptr, pointer); } .ap .sslot.on i { font-style: normal; flex: none; opacity: .7; }
.ap .sslot.lock { opacity: .55; } .ap .sslot.lock .ssic { filter: grayscale(1); } .ap .sslot:not(.on) .ssic { opacity: .6; }
.ap .scoutbox .ssic { width: 20px; height: 20px; vertical-align: -5px; object-fit: contain; }
/* 「?」 — 판 이름 옆 작은 동그라미 · 누르면 설명 */
.ap .qh { display: flex; align-items: center; gap: 8px; }
.ap .qi { position: relative; width: 24px; height: 24px; border-radius: 50%; border: 1px solid #c9a45a; background: #241a0e; color: #f3d48a; font: inherit; font-size: 14px; font-weight: 700; line-height: 1; cursor: var(--cur-ptr, pointer); padding: 0; }
/* 12-01 「?」 그림은 24px 그대로, 누르는 자리만 36px (landscape-audit d) */
.ap .qi::after { content: ""; position: absolute; inset: -7px; border-radius: 50%; }
.ap .hcard .hacts > p.mute { padding-bottom: 10px; } /* 「?」 누름 자리가 판 아래 끝에 잘리지 않게 (667×375) */
.ap .guidebox { position: absolute; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center; padding: 16px; background: #000a; }
.ap .guidebox .gbx { max-width: 440px; width: 100%; padding: 16px 18px; border-radius: 14px; background: #1f1710; border: 1px solid #c9a45a; box-shadow: 0 10px 40px #000c; }
.ap .guidebox .gbx > b { display: block; font-size: 17px; color: var(--gold); margin-bottom: 6px; }
.ap .guidebox .gbx p { margin: 6px 0; font-size: 14.5px; line-height: 1.6; color: #ece2cf; }
.ap .guidebox .gbx .btn { display: block; margin: 12px 0 0 auto; }
/* 그림 카드 설명 (형 12-08 「텍스트 고봉밥」) — 줄마다 그림 + 낱말 + 첫 문장 · 누르면 나머지 · 넓은 화면은 여러 칸 */
.ap .guidebox .gbx2 { max-width: min(920px, 96vw); max-height: calc(100dvh - 24px); overflow-y: auto; box-sizing: border-box; padding: 12px 14px; }
/* 설정 판 — 지도에서 톱니·Esc (12-25). 놀이 도감 상자를 그대로 쓰고 줄만 둘로 */
.ap .setgb .gbx { max-width: min(640px, 96vw); max-height: calc(100dvh - 16px); overflow-y: auto; box-sizing: border-box; padding: 12px 16px; }
.ap .setgb-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(250px, 100%), 1fr)); gap: 0 16px; align-items: center; }
.ap .setgb .volumes { margin: 6px 0; }
@media (max-height: 370px) { .ap .setgb .volumes { gap: 2px; padding: 8px 12px; } } /* 가장 낮은 폰(780×360)에서 몇 칸 넘쳐 굴려야 했다 (12-28) */
.ap .setgb .menu3 .btn { margin: 0; display: flex; min-height: 40px; }
.ap .guidebox .gcards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 7px; align-items: start; }
.ap .guidebox .gcard { display: flex; gap: 9px; align-items: flex-start; padding: 7px 9px; border-radius: 10px; background: #2a1f15; border: 1px solid #c9a45a40; }
.ap .guidebox .gcard > img { flex: none; width: 40px; height: 40px; object-fit: contain; filter: drop-shadow(0 2px 3px #000a); }
.ap .guidebox .gcard > div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ap .guidebox .gcard b { font-size: 14.5px; line-height: 1.25; color: var(--gold); }
.ap .guidebox .gcard span { font-size: 13px; line-height: 1.45; color: #ece2cf; word-break: keep-all; }
.ap .guidebox .gcard small { display: none; font-size: 12.5px; line-height: 1.45; color: #cdbf9f; word-break: keep-all; }
.ap .guidebox .gcard.more { cursor: var(--cur-ptr, pointer); position: relative; padding-right: 22px; }
.ap .guidebox .gcard.more::after { content: '▾'; position: absolute; right: 8px; top: 7px; color: #c9a45a; font-size: 12px; }
.ap .guidebox .gcard.more.on { background: #33261a; border-color: #e0bd78aa; }
.ap .guidebox .gcard.more.on::after { content: '▴'; }
.ap .guidebox .gcard.on small { display: block; }
/* 12-24 영어는 펼친 카드의 글이 길어 낮은 폰(780x360)에서 상자가 굴렀다 → 영어만 펼친 카드를 두 칸 너비로 */
@media (min-width: 600px) { :root:lang(en) .ap .guidebox .gcard.more.on { grid-column: span 2; } }
/* 낮은 폰 가로(높이 420 아래) — 카드를 좁고 낮게 · 한 줄에 넷 */
@media (max-height: 420px) {
  .ap .guidebox .gbx2 { padding: 8px 10px; }
  .ap .guidebox .gbx2 > b { font-size: 15px; margin-bottom: 4px; }
  .ap .guidebox .gcards { grid-template-columns: repeat(auto-fill, minmax(min(168px, 100%), 1fr)); gap: 5px; }
  .ap .guidebox .gcard { gap: 6px; padding: 5px 7px; }
  .ap .guidebox .gcard.more { padding-right: 18px; }
  .ap .guidebox .gcard > img { width: 28px; height: 28px; }
  .ap .guidebox .gcard b { font-size: 13px; }
  .ap .guidebox .gcard span { font-size: 12px; line-height: 1.35; }
  .ap .guidebox .gbx2 .btn { margin-top: 6px; }
}
.ap .dseg { margin-bottom: 8px; } .ap .dseg button { font-size: 15px; padding: 8px; }
.ap .askc { padding: 10px; margin: 8px 0; border-radius: 14px; background: #2f2520; border: 1px solid #5a4a2a; }
.ap .askc.threat { border-color: #8a3a2a; background: #2a1f1f; } .ap .askc p { margin: 6px 0 2px; font-size: 14.5px; }
.ap .sus { color: #f1a08a; font-weight: 700; }
.ap .askpill { margin-left: auto; flex: none; display: flex; align-items: center; gap: 2px; padding: 2px 10px 2px 4px; border-radius: 16px;
  border: 1px solid #e0bd78; background: linear-gradient(#a57a31, #7d5a22); color: #fff4dc; font: inherit; font-size: 13px; font-weight: 700;
  cursor: var(--cur-ptr, pointer); pointer-events: auto; animation: askpulse 1.6s ease-in-out 3; }
.ap .askpill.ctp { display: none; gap: 4px; }
@media (orientation: landscape) and (max-height: 520px) { .ap .legend .askpill.ctp { display: flex; } }
@keyframes askpulse { 50% { box-shadow: 0 0 0 4px #e0bd7855; } }
.ap .asks { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin: 6px 0 4px; }
.ap .asks > div { padding: 6px 8px; border-radius: 10px; background: var(--card); display: flex; flex-direction: column; }
.ap .asks b { font-size: 14px; color: var(--gold); } .ap .asks span { font-size: 12px; color: var(--mute); }
.ap .how { display: flex; flex-direction: column; gap: 6px; margin: 2px 0 6px; }
.ap .hw { min-width: 0; display: flex; flex-direction: row; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 12px;
  border: 1px solid var(--line); background: #241a12; color: var(--ink); font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .hw b { font-size: 15px; } .ap .hw .ln { font-size: 13px; color: #cfc6b4; } .ap .hw .mute { white-space: normal; font-size: 12px; }
.ap .hw .hok { font-size: 13px; color: #8fe07a; } .ap .hw .hno { font-size: 13px; color: #ff8a6a; } .ap .hw[aria-disabled="true"] { opacity: 0.62; }
.ap .hw .hwl { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; } .ap .hw .hwl small { font-weight: 400; color: var(--mute); font-size: 12px; }
.ap .hw .hwr { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 3px; } .ap .hw .hwr .ln { white-space: nowrap; }
.ap .hw.on { border-color: #e0bd78; background: #3a3020; } .ap .hw.amb.on { border-color: #9a7ad8; background: #2a2440; }
/* 군막 — 그 길을 권한 장수의 얼굴과 한 줄 (council-lines.ts) · 단추 위 한 줄을 통째로 쓴다 */
.ap .hw.adv { flex-wrap: wrap; row-gap: 6px; }
.ap .hw .hwa { flex: 1 0 100%; display: flex; align-items: center; gap: 8px; min-width: 0; }
.ap .hw .hwf { width: 38px; height: 38px; flex: none; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #8a7040; }
.ap .hw .hws { flex: 1; min-width: 0; font-size: 13px; color: #f0e6d0; line-height: 1.35; background: #00000033; border-radius: 10px; padding: 5px 8px; white-space: normal; }
.ap .hw .hws b { font-size: 13px; color: var(--gold); } .ap .hw .hws small { display: block; font-size: 12px; color: #cdbf9e; margin-top: 2px; }
.ap .tip { margin: 0 0 6px; }
.ap .flow3 { display: flex; align-items: stretch; gap: 6px; margin: 4px 0; }
.ap .flow3 > div { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 6px; border-radius: 12px; background: var(--card); }
.ap .flow3 > div img.ic { width: 34px; height: 34px; } .ap .flow3 b { font-size: 15px; } .ap .flow3 span { font-size: 12px; color: var(--mute); white-space: normal; }
.ap .flow3 > i { align-self: center; font-style: normal; color: var(--gold); font-size: 13px; white-space: nowrap; }
.ap .goer { margin: 8px 0; } .ap .gname { font-size: 14px; font-weight: 600; }
.ap .story { color: #cfc6b4; font-style: italic; }
.ap .malgal-notice { margin: 8px 0; padding: 8px 10px; border: 1px solid #a45b47; border-radius: 8px; background: #351812; }
.ap .malgal-notice h4 { display: flex; align-items: center; gap: 6px; color: #ffcbad; margin: 0; }
.ap .malgal-notice p { margin: 4px 0; }
.ap .malgal-notice .ntab { grid-template-columns: minmax(0, 1fr) auto; row-gap: 3px; }
.ap .malgal-notice .ntab > span { white-space: normal; }
/* 고을 판 — 형편 · 생산 · 할 일 (이름표 | 값) */
.ap .nsec { margin: 14px 0 4px; font-size: 13px; color: var(--gold); letter-spacing: .06em; border-bottom: 1px solid #4a3a28; padding-bottom: 3px; }
.ap .ntab { display: grid; grid-template-columns: auto 1fr; gap: 5px 12px; align-items: baseline; font-size: 14.5px; }
/* 고을 판의 접는 칸 (app.fold) — 제목 한 줄, 누르면 펼친다 */
.ap .nfh { display: flex; align-items: center; gap: 6px; width: 100%; margin: 6px 0 0; padding: 8px 10px; border: 1px solid #4a3a28; border-radius: 10px; background: #221a12; color: var(--gold); font: inherit; font-size: 13.5px; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .nfh > span { flex: 1; min-width: 0; } .ap .nfh small { font-size: 12px; margin-left: 4px; } .ap .nfh > i { font-style: normal; color: var(--mute); }
.ap .nfh.on { border-bottom-left-radius: 0; border-bottom-right-radius: 0; border-color: #8a6a3a; }
.ap .nfb { padding: 8px 10px; border: 1px solid #8a6a3a; border-top: 0; border-radius: 0 0 10px 10px; background: #1a140e; }
.ap .nfb > :first-child { margin-top: 0; }
.ap .ntab > span { color: var(--mute); font-size: 13px; white-space: nowrap; }
.ap .ntab > b { font-weight: 600; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; }
.ap .ntab small { font-weight: 400; font-size: 12px; color: var(--mute); }
.ap .ntab .gic { width: 18px; height: 18px; vertical-align: -3px; }
.ap .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0; }
.ap .grid4 > div { display: flex; flex-direction: column; align-items: center; padding: 8px 2px; border-radius: 12px; background: var(--card); }
.ap .grid4 b { font-size: 18px; } .ap .grid4 span { font-size: 12px; color: var(--mute); }
.ap .goal { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 10px 12px; border-radius: 12px; background: #2d2716; color: #f3dca4; margin: 8px 0; word-break: keep-all; overflow-wrap: anywhere; }
.ap .goal b { flex: none; margin-left: auto; } /* 글이 두 줄이 돼도 「1 / 2」 가 상자 밖으로 안 삐져나오게 (float 이던 것) */
.ap .nhead { display: flex; gap: 12px; align-items: center; } .ap .nhead h3 { margin: 0; }
.ap .rface { flex: none; width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2px solid #6a5a3a; display: block; }
.ap .fn { display: flex; flex-direction: column; min-width: 0; } .ap .fn b { display: flex; align-items: center; gap: 4px; }
.ap .top .stat.nat { border: 0; background: none; color: inherit; font: inherit; padding: 0; cursor: var(--cur-ptr, pointer); gap: 4px; }
.ap .tface { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 2px solid var(--gold); display: block; }
.ap img.nface { width: 84px; height: 84px; border-radius: 14px; object-fit: cover; border: 1px solid #6a5a3a; }
.ap .caps { display: flex; gap: 10px; flex-wrap: wrap; } .ap .cap { display: flex; flex-direction: column; align-items: center; font-size: 13px; width: 92px; text-align: center; }
.ap img.cface { width: 84px; height: 84px; border-radius: 12px; object-fit: cover; border: 2px solid #8a5a3a; }
.ap .help p { font-size: 14px; color: #d8d0c0; }

/* 보고 카드 */
.ap .modal { position: absolute; inset: 0; z-index: 20; display: none; align-items: center; justify-content: center; padding: 16px; background: #000b; }
.ap.modal-open .modal { display: flex; }
/* 닫히는 상자의 사본 (app.modalGhost) — 누름은 지나가고, 안의 등장 애니메이션은 끝난 모습 그대로 (12-01 ⑤) */
.ap .modal.fx-mout { display: flex; pointer-events: none; }
.ap .fx-mout *, .ap .fx-mout *::before, .ap .fx-mout *::after { animation-delay: -60s !important; animation-duration: 1ms !important; animation-iteration-count: 1 !important; transition: none !important; }
.ap .mcard { width: min(100%, 520px); max-height: 100%; overflow-y: auto; box-sizing: border-box; padding: 14px; border-radius: 18px;
  background: #1f1710; border: 1px solid #4a4030; box-shadow: 0 16px 40px #000c; }
.ap .mt { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 18px; margin-bottom: 8px; }
.ap .mt span { color: var(--mute); font-size: 14px; } .ap .mt img.sic { width: 34px; height: 34px; }
.ap .scene { position: relative; margin: 6px 0 10px; }
.ap .scene img.ev { display: block; width: 100%; border-radius: 12px; }
.ap .scene img.who { position: absolute; right: 10px; bottom: 42px; width: 30%; max-width: 130px; aspect-ratio: 1; object-fit: cover; border-radius: 12px; border: 2px solid var(--gold); box-shadow: 0 6px 16px #000a; }
.ap .brag { font-size: 20px; font-weight: 700; color: #f6d88e; margin-top: 8px; text-shadow: 0 2px 6px #000; }
.ap .lines p { font-size: 15px; border-left: 3px solid #4a4030; padding-left: 8px; }
.ap .lines p.mute { border-left-color: #40352f; }
.ap .mcard.end { text-align: center; } .ap .mcard.end img.ev { width: 100%; border-radius: 12px; } .ap .mcard.end h2 { font-size: 26px; color: var(--gold); margin: 12px 0 2px; }

/* 나라 고르기 */
.ap.choosing .mapwrap { top: 0; bottom: 0; overflow-y: auto; overflow-x: hidden; touch-action: pan-y; }
.ap.choosing .next, .ap.choosing .tabs, .ap.choosing .top { display: none; }
.ap .choose { max-width: 980px; margin: 0 auto; padding: calc(18px + env(safe-area-inset-top)) 14px 30px; }
.ap .choose h1 { font-size: 34px; margin: 0; color: var(--gold); text-align: center; letter-spacing: .08em; }
.ap .choose > p { text-align: center; } .ap .choose-links { margin: 6px 0 0; }
.ap .ncards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; margin-top: 14px; }
.ap .ncard.pick { flex-direction: row; align-items: flex-start; text-align: left; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .ncard.pick:active { border-color: var(--gold); }
.ap .ncard.pick .nb { flex: 1; min-width: 0; } .ap .ncard.pick p { font-size: 13px; color: #cfc6b4; margin: 4px 0 6px; }
.ap .hard { margin-left: auto; padding: 1px 8px; border-radius: 10px; background: #4a2420; color: #f1b8a8; font-size: 12px; }
/* 능력치 칸 — 카드가 좁으면 눈금이 줄어든다 (형: "능력치 부분이 우측으로 칸 넘어가지 않게") */
.ap .bars { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 3px 8px; }
.ap .bar { display: flex; align-items: center; gap: 2px; font-size: 12px; min-width: 0; } .ap .bar i { font-style: normal; flex: none; width: 2.4em; color: var(--mute); }
.ap .bar b, .ap .bar s { flex: 1 1 0; min-width: 3px; max-width: 12px; height: 8px; border-radius: 2px; background: var(--gold); } .ap .bar s { background: #54412a; }
/* 보고판 — 계절 띠가 걷힌 뒤 뜨고, 안의 것이 차례로 올라와 쌓인다. 누르면 다 (app.modalHtml) */
.ap .modal.late { animation: mlate .45s ease-out 1.9s both; }
@keyframes mlate { from { opacity: 0; visibility: hidden; } to { opacity: 1; visibility: visible; } }
.ap .modal.late .mcard { --t0: .35s; }
/* 정할 것 — 소식 카드 맨 위 · 확인은 카드 아래에 늘 붙어 있다 (형 10-24) */
.ap .mcard .rdecide { margin: 4px 0 10px; padding: 8px 10px; border-radius: 12px; border: 1px solid #e0b860; background: #2a1f10cc; }
/* 정할 것이 남은 보고판 — 화면 가득, 「확인」 없음 (app.reportHtml) */
.ap .modal:has(.mcard.fulld) { padding: 0; align-items: stretch; }
.ap.ap .mcard.fulld { width: 100%; max-width: none; max-height: none; height: 100%; border: 0; border-image: none; border-radius: 0; padding: max(12px, env(safe-area-inset-top)) 14px 18px; background: radial-gradient(ellipse at 50% 0%, #3a2a16, #17110c 70%); display: flex; flex-direction: column; overflow-y: auto; }
.ap .mcard.fulld .mt { margin-bottom: 8px; } .ap .mcard.fulld .mt .rdn { display: inline-grid; place-items: center; min-width: 22px; height: 22px; border-radius: 11px; background: #c0392b; color: #fff; font-size: 13px; margin-left: 4px; }
.ap .mcard.fulld .mt .card-defer { margin-inline-start: auto; }
.ap .mcard.fulld .rdecide.full { flex: 1; margin: 0; padding: 0; border: 0; background: none; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
.ap .mcard.fulld .cardc { flex-direction: column; gap: 10px; margin: 0; padding: 12px; border-color: #e0b860; box-shadow: 0 0 0 1px #e0b86033 inset, 0 10px 30px #000a; }
/* 넓은 창(PC 앱)에서 가로만 꽉 차고 높이가 34vh 에 막혀 그림 가운데 가슴께만 남았다 (형 10-25 해무리) — 그림 비율(3:2)을 지키며 폭을 줄이고 얼굴 쪽을 남긴다 */
.ap .mcard.fulld .cardc .cimg { width: min(100%, calc(42vh * 1.5)); aspect-ratio: 3 / 2; max-height: none; align-self: center; object-position: center 30%; }
/* 각성한 장수를 보러 온 사람들: 그림 자리에 선 세로 영상은 얼굴과 어깨를 남긴다 (형 12-26) */
.ap .cardc .cimg.cwake { background: #17110c; object-position: 50% 13%; } .ap .mcard.fulld .cardc .cimg.cwake.cwake { object-position: 50% 13%; }
.ap .mcard.fulld .cardc .cb { flex: 1; align-self: stretch; width: 100%; min-width: 0; } /* 안의 한 줄 글이 상자를 화면 밖으로 밀었다 (폰 390px · 형 10-29) */ .ap .mcard.fulld .cardc .cask { white-space: normal; overflow: visible; max-width: 100%; } .ap .mcard.fulld .cardc .cb > b { font-size: 18px; } .ap .mcard.fulld .cardc .cb > p { font-size: 15.5px; line-height: 1.45; }
.ap .mcard.fulld .cardc .copt { padding: 12px 14px; font-size: 16px; border-width: 1.5px; } .ap .mcard.fulld .cardc .copt .cot > span { font-size: 13.5px; }
.ap .askc .aqh { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; } .ap .askc .aqh b { color: var(--gold); font-size: 13.5px; } .ap .askc .aqh .aqi { width: 26px; height: 26px; object-fit: contain; }
/* 화면 가득 — 사신의 청을 사건 카드만큼 크게 (형 10-25: "어린애도 알지") */
.ap .mcard.fulld .askc { margin: 0; padding: 14px; border-color: #e0b860; box-shadow: 0 0 0 1px #e0b86033 inset, 0 10px 30px #000a; }
.ap .mcard.fulld .askc.threat { border-color: #e06a4a; box-shadow: 0 0 0 1px #e06a4a55 inset, 0 0 24px #c0392b55; }
.ap .mcard.fulld .askc .aqh { flex-direction: column; gap: 4px; margin-bottom: 8px; } .ap .mcard.fulld .askc .aqh .aqi { width: min(34vw, 150px); height: auto; aspect-ratio: 1; filter: drop-shadow(0 6px 12px #000a); } .ap .mcard.fulld .askc .aqh b { font-size: 20px; }
.ap .mcard.fulld .askc .an { justify-content: center; } .ap .mcard.fulld .askc .an .rface { width: 64px; height: 64px; } .ap .mcard.fulld .askc .an .fn b { font-size: 16px; }
.ap .mcard.fulld .askc > p { font-size: 16px; line-height: 1.5; text-align: center; }
.ap .mcard.fulld .askc .btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; } .ap .mcard.fulld .askc .btns .btn { justify-content: center; padding: 14px 16px; font-size: 17px; } .ap .mcard.fulld .askc .btns > .mute { grid-column: 1 / -1; text-align: center; }
/* 폭에 안쪽 여백까지 넣어 센다: 폰에서 카드 테두리가 화면 양 끝에 붙었다 (12-27) */
.ap .mcard.fulld .rdecide.full > .cardc, .ap .mcard.fulld .rdecide.full > .askc { box-sizing: border-box; width: min(100% + 12px, 788px); max-width: none; margin: 0 -6px; align-self: center; }
.ap .mcard.fulld .cardc .copt { justify-content: center; min-height: 64px; } .ap .mcard.fulld .cardc .copt .cof { width: 72px; height: 72px; }
/* 고르기가 셋이면 (장수 다툼 · 연정 소문) 옆으로 셋을 세우면 폰 폭(390px)에서 화면 밖으로 밀려났다 — 세로로 쌓고 얼굴은 왼쪽에 작게 · 그림은 낮게 (형 10-29) */
.ap .cardc.n3 .copts { grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: minmax(0, 1fr); }
.ap .cardc.n3 .copt { flex-direction: row; align-items: center; text-align: left; min-width: 0; }
.ap .cardc.n3 .copt .cot { align-items: flex-start; min-width: 0; }
.ap .cardc.n3 .copt .cfx { justify-content: flex-start; }
.ap .mcard.fulld .cardc.n3 .copt { min-height: 0; padding: 8px 12px; } .ap .mcard.fulld .cardc.n3 .copt .cof { width: 48px; height: 48px; }
.ap .mcard.fulld .cardc.n3 .cimg { width: min(100%, calc(26vh * 1.5)); }
/* 답 셋은 왼쪽 끝을 맞춘다: 저마다 가운데로 몰려 글 시작이 들쭉날쭉했다 (12-27) */
@media (min-height: 521px) { .ap .mcard.fulld .cardc.n3 .copt { justify-content: flex-start; padding-left: 16px; } }
/* PC 의 넓은 창: 그림이 위에 작게 서고 양옆이 비었다. 폰 가로처럼 그림을 왼쪽에 크게, 이름 · 말 · 물음 · 답은 오른쪽에 세운다 (12-27) */
@media (min-height: 521px) and (min-width: 960px) and (min-aspect-ratio: 5/4) {
  .ap .mcard.fulld .rdecide.full > .cardc.cardc { width: min(100% + 12px, 1180px); display: grid; grid-template-columns: minmax(0, 53%) minmax(0, 1fr); align-items: center; gap: 0 24px; padding: 16px 18px 16px 16px; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .cimg.cimg.cimg { grid-column: 1; align-self: center; width: 100%; height: auto; max-height: calc(100dvh - 150px); aspect-ratio: 3 / 2; border-radius: 12px; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .cb { grid-column: 2; display: flex; flex-direction: column; justify-content: center; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .cb > b { font-size: 22px; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .cask { margin: 10px 0 12px; text-align: left; font-size: 18.5px; line-height: 1.5; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .cguest { margin: 10px 0 0; justify-content: flex-start; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .wtr { justify-content: flex-start; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .copts { display: grid; grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .copt { flex-direction: row; justify-content: flex-start; align-items: center; gap: 12px; min-height: 64px; padding: 9px 14px; text-align: left; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .copt .cot { align-items: flex-start; min-width: 0; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .copt .cfx { justify-content: flex-start; flex-wrap: wrap; }
  .ap .mcard.fulld .rdecide.full > .cardc.cardc .copt .cof { width: 56px; height: 56px; }
  .ap .mcard.fulld .rdecide.full > .cardc.courtc .courtlt { order: 9; align-self: flex-start; margin: 12px 0 0; } /* 「다음에」는 답들 아래로 — 물음과 답 사이에 끼어 있었다 */
}
/* 큰 모니터에서는 카드째 키운다 — 1920×1080 에서 화면 넓이의 61%만 써서 작아 보였다 (12-27) */
@media (min-height: 860px) and (min-width: 1500px) and (min-aspect-ratio: 5/4) { .ap .mcard.fulld .rdecide.full > :is(.cardc.cardc, .aud) { zoom: 1.2; } }
@media (min-height: 940px) and (min-width: 1800px) and (min-aspect-ratio: 5/4) { .ap .mcard.fulld .rdecide.full > :is(.cardc.cardc, .aud) { zoom: 1.42; } }
/* 얼굴 줄이 있는 고르는 카드는 그림을 조금 줄인다 (붉은 돛 · 1280×720 에서 답 아래가 잘렸다 · 12-27) */
@media (min-height: 521px) { .ap .mcard.fulld .cardc:not(.story):not(.n3):has(.cguest) .cimg { width: min(100%, calc(32vh * 1.5)); } }
/* 사건 카드 — 자막 두 줄씩 (누르면 다음) · 다 보면 물음 한 줄 */
.ap .cardc .cthen { flex: none; display: inline-flex; align-items: center; gap: 6px; margin-left: auto; font-family: var(--font-body, inherit); font-size: 12.5px; font-weight: 400; letter-spacing: 0; color: #d9cba8; }
.ap .cardc .cthen img { width: 42px; height: 28px; object-fit: cover; border-radius: 4px; }
.ap .cardc.story { cursor: var(--cur-ptr, pointer); }
/* 낮은 가로 화면(폰 눕힘) — 넘겨 보는 사건 카드는 그림 왼쪽 · 자막 오른쪽 (위아래로 쌓으니 「누르면 다음」 줄이 화면 아래로 잘렸다 · 가로 화면 점검 11-22) */
@media (max-height: 520px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .cardc.story { flex-direction: row; flex-wrap: nowrap; align-items: center; gap: 14px; }
  .ap .mcard.fulld .cardc.story .cimg { flex: none; width: min(46%, calc((100dvh - 120px) * 1.5)); }
  /* 고르는 단계 — 그림은 물음 곁에 작게, 답은 화면 폭 한 줄에 나란히. 세로로 쌓은 셋은 둘째·셋째 답이 화면 아래로 밀려 굴려야 했다 (형 11-21 가로) */
  .ap .mcard.fulld .cardc:not(.story) { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px 14px; }
  .ap .mcard.fulld .cardc:not(.story) .cimg { grid-column: 1; grid-row: 1 / span 2; width: auto; height: min(90px, 22dvh); }
  .ap .mcard.fulld .cardc:not(.story) .cb { display: contents; }
  .ap .mcard.fulld .cardc:not(.story) .cb > :not(.copts) { grid-column: 2; }
  .ap .mcard.fulld .cardc:not(.story) .cask { margin: 0; }
  .ap .mcard.fulld .cardc:not(.story) .copts { grid-column: 1 / -1; }
  .ap .mcard.fulld .cardc.n3 .copts { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-columns: none; }
  .ap .mcard.fulld .cardc.n3 .copt { flex-direction: column; text-align: center; }
  .ap .mcard.fulld .cardc.n3 .copt .cot { align-items: center; }
  .ap .mcard.fulld .cardc.n3 .copt .cfx { justify-content: center; }
  .ap .mcard.fulld .cardc .copt, .ap .mcard.fulld .cardc.n3 .copt { min-height: 0; padding: 6px 8px; }
  .ap .mcard.fulld .cardc .copt .cof, .ap .mcard.fulld .cardc.n3 .copt .cof { width: 44px; height: 44px; }
}
/* 폰 가로 고르는 사건 카드 다시 (형 11-30 「폰 가로게임 스크린에서 ui배치가 영 마음에안듦」 — 넓은 상자에 작은 그림 · 물음이 오른쪽 가운데 둥둥 · 빈 칸)
   위: 그림을 왼쪽에 크게 · 오른쪽에 이름과 물음(왼쪽 맞춤) / 아래: 답을 화면 폭 한 줄에 나란히 (셋이어도 굴리지 않게) */
@media (max-height: 520px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .rdecide.full > .cardc:not(.story) { width: min(100% + 12px, 946px); }
  .ap .mcard.fulld .cardc:not(.story) { grid-template-columns: minmax(0, 38%) minmax(0, 1fr); grid-template-rows: auto 1fr auto; align-items: start; gap: 6px 18px; padding: 10px 12px 12px; }
  .ap .mcard.fulld .cardc:not(.story) .cimg { grid-column: 1; grid-row: 1 / span 2; align-self: stretch; width: 100%; height: min(40dvh, 210px); aspect-ratio: auto; object-fit: cover; object-position: center 35%; border-radius: 10px; }
  .ap .mcard.fulld .cardc:not(.story) .cb > b { font-size: 19px; margin-top: 4px; }
  .ap .mcard.fulld .cardc:not(.story) .cask { align-self: start; text-align: left; font-size: 17px; line-height: 1.5; color: #f3dfae; margin: 4px 0 0; white-space: normal; }
  .ap .mcard.fulld .cardc:not(.story) .copts, .ap .mcard.fulld .cardc.n3:not(.story) .copts { grid-column: 1 / -1; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-columns: none; gap: 8px; }
  .ap .mcard.fulld .cardc:not(.story) .copt, .ap .mcard.fulld .cardc.n3:not(.story) .copt { flex-direction: row; justify-content: flex-start; align-items: center; text-align: left; gap: 8px; padding: 7px 10px; min-height: 58px; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cot { align-items: flex-start; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cfx { justify-content: flex-start; flex-wrap: wrap; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cof { width: 40px; height: 40px; }
}
@media (max-height: 390px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .cardc:not(.story) .cimg { height: min(32dvh, 150px); }
  .ap .mcard.fulld .cardc:not(.story) .cb > b { font-size: 17px; } .ap .mcard.fulld .cardc:not(.story) .cask { font-size: 15px; line-height: 1.4; }
  .ap .mcard.fulld .cardc:not(.story) .copt, .ap .mcard.fulld .cardc.n3:not(.story) .copt { padding: 5px 8px; min-height: 0; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cot > b { font-size: 14.5px; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cfx { font-size: 11.5px; gap: 2px; }
  .ap .mcard.fulld .cardc:not(.story) .copt .cof { width: 32px; height: 32px; }
}
/* 얼굴 줄이 있는 고르는 카드(연정 · 망명객 · 붉은 돛): 물음까지 그림 오른쪽에 (물음이 그림 아래로 밀려 답이 화면 밖으로 넘쳤다 · 12-27) */
@media (max-height: 520px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .cardc:not(.story):has(.cguest) { grid-template-rows: auto auto 1fr auto; }
  .ap .mcard.fulld .cardc:not(.story):has(.cguest) .cimg { grid-row: 1 / span 3; }
  .ap .mcard.fulld .cardc:not(.story) .cguest { margin: 2px 0; } .ap .mcard.fulld .cardc:not(.story) .cguest .cof { width: 44px; height: 44px; }
}
@media (max-height: 390px) and (max-width: 800px) and (min-aspect-ratio: 4/3) { .ap .mcard.fulld .cardc.n3:not(.story):has(.codd) .cimg { height: min(26dvh, 110px); } }
@media (max-height: 390px) and (min-aspect-ratio: 4/3) { /* 굴리는 답이 없는 두 답 카드는 짧다: 그림을 키워 채운다 */ .ap .mcard.fulld .cardc:not(.story):not(.n3):not(:has(.codd)) .cimg { height: min(39dvh, 160px); } .ap.ap .mcard.fulld:has(.cardc:not(.story)) { padding-bottom: 6px; } }
/* 답이 셋이라도 굴림·얼굴 줄이 없으면 짧다: 넓은 폰에서는 그림을 키운다 (풍년 카드가 위아래로 비었다 · 12-27) */
@media (max-height: 440px) and (min-width: 761px) and (min-aspect-ratio: 4/3) { .ap .mcard.fulld .cardc.n3:not(.story):not(:has(.codd)):not(:has(.cguest)) .cimg { height: min(44dvh, 176px); } }
/* 각성한 장수의 세로 영상: 낮고 넓은 칸에서는 이마와 눈만 남았다. 세로 칸으로 세워 얼굴과 어깨를 보인다 (12-27) */
@media (max-height: 520px) and (min-aspect-ratio: 4/3) { .ap .mcard.fulld .cardc:not(.story) .cimg.cwake.cwake.cwake { justify-self: center; width: auto; height: min(47dvh, 230px); aspect-ratio: 1; object-position: 50% 8%; } }
/* 가장 낮은 폰(780×360): 영어처럼 물음이 두 줄이면 답이 화면 밖으로 넘쳤다. 얼굴·여백을 줄인다 (12-27) */
@media (max-height: 370px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .cardc:not(.story) .cguest { margin: 0; } .ap .mcard.fulld .cardc:not(.story) .cguest .cof { width: 36px; height: 36px; }
  .ap .mcard.fulld .cardc:not(.story) .cask { font-size: 14px; line-height: 1.3; }
  .ap .mcard.fulld .cardc:not(.story) .copt, .ap .mcard.fulld .cardc.n3:not(.story) .copt { padding: 3px 8px; }
  .ap .mcard.fulld .cardc:not(.story):not(.n3):has(.codd) .cimg { height: 29dvh; }
}
.ap .cardc .csub { margin: 8px 0 4px; padding: 12px 14px; min-height: calc(2 * 1.5em + 24px); display: flex; align-items: center; justify-content: center; text-align: center; font-size: 16.5px; line-height: 1.5; color: #fff4dc; background: #0008; border-radius: 10px; word-break: keep-all; overflow-wrap: anywhere; animation: csubin .25s ease-out; }
.ap .cardc .cask, .ap .askc p, .ap .wandc p { word-break: keep-all; overflow-wrap: anywhere; } /* 「누구 손 / 에」처럼 낱말 가운데서 줄이 갈렸다 (12-27) */
.ap .cardc .csub.csay { justify-content: flex-start; gap: 12px; text-align: left; padding: 10px 14px 10px 10px; }
/* 짧은 해설 두 줄이 한 번에 뜰 때 — 상자 둘을 붙여 한 덩이로, 둘째 줄은 조금 늦게 (비평 12-26 #24) */
.ap .cardc .cb:has(> .csub + .csub) > .csub { min-height: 0; margin: 0; padding: 9px 14px; border-radius: 0; }
.ap .cardc .cb:has(> .csub + .csub) > .csub:first-of-type { margin-top: 8px; border-radius: 10px 10px 0 0; padding-top: 14px; }
.ap .cardc .cb > .csub + .csub { margin-bottom: 4px !important; border-radius: 0 0 10px 10px !important; padding-bottom: 14px !important; animation-delay: .35s; animation-fill-mode: both; }
/* 주고받는 말 둘이 한 번에 뜰 때 — 낮은 폰에서도 두 줄이 다 들어가게 얼굴을 조금 줄인다 (12-27) */
.ap .cardc .cb:has(> .csay + .csay) .csay .cwf { width: 44px; height: 44px; } .ap .cardc .cb:has(> .csay + .csay) > .csay.csub { padding: 8px 14px 8px 10px !important; }
.ap .cardc .csay .cwho { flex: none; width: 64px; display: flex; flex-direction: column; align-items: center; gap: 3px; }
.ap .cardc .csay .cwf { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; object-position: top; box-sizing: border-box; border: 2px solid #c9a45a; box-shadow: 0 2px 6px #000a; }
.ap .cardc .csay .cwho small { max-width: 64px; font-size: 11.5px; line-height: 1.2; color: #e8cf94; text-align: center; word-break: keep-all; }
.ap .cardc .csay .cline { flex: 1; min-width: 0; word-break: keep-all; overflow-wrap: anywhere; }
@keyframes csubin { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.ap .cardc .cnav { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .ap .cardc .cnav small { color: var(--mute); font-size: 12px; }
/* 조정 건의 (형 12-25) — 「다음에」는 물음 곁에 · 두 말은 넓게 */
.ap .cardc.courtc .courtlt { justify-self: start; min-width: 120px; justify-content: center; text-align: center; }
.ap .cardc.courtc .copt .cot { flex: 1; min-width: 0; }
@media (min-height: 521px) { .ap .mcard.fulld .cardc.courtc .cimg { width: min(100%, calc(30vh * 1.5)); } .ap .cardc.courtc .courtlt { display: flex; margin: 0 auto 8px; } }
@media (max-height: 520px) and (min-aspect-ratio: 4/3) {
  .ap .mcard.fulld .cardc.courtc:not(.story) { grid-template-rows: auto auto 1fr auto; }
  .ap .mcard.fulld .cardc.courtc:not(.story) .cimg { grid-row: 1 / span 3; height: min(34dvh, 160px); }
  .ap .mcard.fulld .cardc.courtc:not(.story) .copt { padding: 10px 12px; gap: 12px; }
  .ap .mcard.fulld .cardc.courtc:not(.story) .copt .cof { width: min(18dvh, 76px); height: min(18dvh, 76px); }
}
/* 가장 좁은 폰(667×375): 두 말이 네댓 줄로 길어 25px 넘쳤다 (12-28) */
@media (max-height: 380px) and (max-width: 700px) and (min-aspect-ratio: 4/3) { .ap .mcard.fulld .cardc.courtc.courtc:not(.story):not(.n3) .cimg { height: 108px; } .ap .mcard.fulld .cardc.courtc.courtc:not(.story) .copt { padding: 6px 10px; } }
.ap .cardc .cskip { border: 0; background: none; color: #cbbf9f; font-size: 12.5px; cursor: var(--cur-ptr, pointer); padding: 4px 6px; }
.ap .cardc .copt .cmeaning { color: #eadcc1; white-space: normal; font-weight: 400; line-height: 1.3; word-break: keep-all; }
.ap .cardc .cask { margin: 8px 0 8px; text-align: center; font-size: 17.5px; font-weight: 800; color: #ffe2a0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (prefers-reduced-motion: reduce) { .ap .cardc .csub { animation: none; } }
/* 고을지기 자리 — 고을 판 맨 위 (비면 붉은 점선 · 실루엣과 ?) */
.ap .chslot { display: flex; align-items: center; gap: 10px; width: 100%; margin: 6px 0 8px; padding: 8px 12px; border-radius: 12px; border: 1px solid #6a5a3a; background: #2a2118; color: var(--ink); font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .chslot .cface, .ap .chslot .chsil { width: 54px; height: 54px; flex: none; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #8a7040; }
.ap .chslot .chsil { position: relative; display: grid; place-items: center; background: #3a3029; border: 2px dashed #9a8a6a; overflow: hidden; }
.ap .chslot .chsil svg { position: absolute; inset: 12% 10% 0; width: 80%; height: 88%; fill: #8a7a66; opacity: .85; }
.ap .chslot .chsil b { position: relative; font-size: 24px; font-weight: 800; color: #f0d890; text-shadow: 0 1px 4px #000; }
.ap .chslot .chst { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.ap .chslot .chst small { font-size: 11.5px; color: var(--mute); } .ap .chslot .chst b { font-size: 16px; } .ap .chslot .chst i { font-style: normal; font-size: 12.5px; color: #cfc6b4; }
.ap .chslot .chgo { font-style: normal; font-size: 13px; color: var(--gold); white-space: nowrap; }
.ap .chslot.empty { border: 1.5px dashed #c0504a; background: #2a1a16; } .ap .chslot.empty .chst b { color: #e88a7a; }
.ap .chslot.away .cface { filter: grayscale(1) brightness(.6); } .ap .chslot.away .chst i { color: #e0a060; }
.ap .chslot.come { border-color: #6aa060; }
.ap .wandc .wtr { display: flex; flex-wrap: wrap; gap: 4px; margin: 2px 0 6px; } .ap .mcard.fulld .wandc .wtr { justify-content: center; }
/* 고을을 쥐었다 · 잃었다 — 큰 그림 한 장 (형 10-25) */
.ap .mcard.fulld.landc { justify-content: center; gap: 14px; }
.ap .landc .landv { position: relative; align-self: center; width: min(100%, calc(62vh * 16 / 9)); border-radius: 16px; overflow: hidden; box-shadow: 0 14px 40px #000c; animation: landin .6s cubic-bezier(.2, 1.1, .4, 1) both; }
.ap .landc .landi { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.ap .landc .landt { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 40px 16px 16px; background: linear-gradient(#0000, #000c 45%); text-align: center; }
.ap .landc .landt b { font-size: clamp(22px, 4.2vw, 34px); letter-spacing: .04em; text-shadow: 0 2px 8px #000; animation: bigslam .55s cubic-bezier(.3, 1.6, .5, 1) .35s both; }
.ap .landc .landt span, .ap .landc .landt small { animation: bigup .4s ease-out .8s both; }
.ap .landc .landi { animation: bigzoom 1.6s ease-out both; }
.ap .landc .bigflash { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: radial-gradient(circle, #fff 0, #fff8 40%, #0000 75%); animation: bigflash .5s ease-out both; }
/* 나쁜 일은 어둠에서 — 검은 막이 천천히 걷히고 그림은 어둡게 가라앉아 들어온다 · 중립은 번쩍 없이 그냥 (형 10-26) */
.ap .landc .bigdark { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: radial-gradient(ellipse at 50% 45%, #000a, #000 80%); animation: bigdark 1.5s ease-in both; }
@keyframes bigdark { 0% { opacity: 1; } 35% { opacity: .9; } 100% { opacity: 0; } }
.ap .landc.t-bad .landi, .ap .landc.t-bad .pbg, .ap .landc.t-bad .pactbg { animation: bigsink 2.4s ease-out both; }
@keyframes bigsink { from { transform: scale(1.04); filter: brightness(.15) saturate(.4); } to { transform: none; filter: none; } }
.ap .landc.t-bad .landt b { animation: bigsag .8s ease-out .7s both; }
@keyframes bigsag { from { transform: translateY(-10px); opacity: 0; letter-spacing: .3em; } to { transform: none; opacity: 1; } }
.ap .landc.t-plain .landv, .ap .landc.t-plain .landi, .ap .landc.t-plain .landt b { animation: bigup .45s ease-out both; }
.ap .landc { position: relative; } .ap .landc .landt .sowf.big .fem { width: 40px; height: 40px; } .ap .landc .landt .sowf.big i { font-size: 22px; }
@keyframes bigflash { from { opacity: 1; } to { opacity: 0; } }
@keyframes bigslam { 0% { transform: scale(2.2) translateY(-20px); opacity: 0; } 60% { transform: scale(.94); opacity: 1; } 100% { transform: scale(1); } }
@keyframes bigup { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes bigzoom { from { transform: scale(1.18); } to { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .ap .landc .landt b, .ap .landc .landi, .ap .landc .bigflash, .ap .landc .bigdark, .ap .landc .landt span, .ap .landc .landt small { animation: none; } }
.ap .landc.won .landt b { color: #ffd77a; } .ap .landc.lost .landt b { color: #ff8a70; }
.ap .landc .landt span { font-size: 16px; color: #efe6d2; } .ap .landc .landt small { font-size: 13px; color: #cfc6b4; }
.ap .landc .landt .fem { width: 40px; height: 40px; }
.ap .landc .landok { align-self: center; width: min(100%, 360px); font-size: 18px; padding: 14px; }
@keyframes landin { from { transform: scale(.94); opacity: 0; } to { transform: none; opacity: 1; } }
.ap .mcard.fulld .fdnote { margin: 12px 0 0; text-align: center; color: var(--mute); font-size: 13px; }
.ap .mcard .rdecide .rdh { margin: 0 0 6px; color: #ffd27a; } .ap .mcard .rdecide .rdh b { display: inline-grid; place-items: center; min-width: 22px; height: 22px; border-radius: 11px; background: #c0392b; color: #fff; font-size: 13px; }
/* 바탕은 판과 같은 빛으로 꽉 채운다 — 비치는 바탕이라 소식 칸이 확인 단추 밑에 반쯤 가려 보였다 (비평 12-27) */
.ap .mcard .repfoot { position: sticky; bottom: -4px; margin: 8px -4px -4px; padding: 8px 4px 4px; background: #1d1711; border-top: 1px solid var(--line); z-index: 2; }
.ap .mcard .repfoot .btn:disabled { opacity: .75; }
/* 확인 띠 아래 판의 안쪽 여백으로 뒤 칸이 비쳐 나왔다 (12-27): 여백까지 같은 빛으로 덮는다 */
.ap .mcard .repfoot::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 6px; background: #1d1711; }
.ap .rv { animation: bkin .45s ease-out calc(var(--t0, 0s) + var(--t, 0s)) both; }
.ap .modal.fast { animation: none; } .ap .modal.fast .rv { animation-delay: 0s !important; animation-duration: .01s !important; }
@media (prefers-reduced-motion: reduce) { .ap .rv { animation-duration: .01s !important; animation-delay: 0s !important; } .ap .modal.late { animation-delay: .6s; } }
.ap .fall { display: flex; gap: 12px; align-items: center; margin: 8px 0 12px; padding: 12px; border-radius: 14px; background: linear-gradient(90deg, #2a1414, #1f1710); border: 1px solid #7a3a2a; }
.ap .fall img.flord, .ap .fall .flord { width: 72px; height: 72px; flex: none; border-radius: 12px; object-fit: cover; border: 2px solid #7a3a2a; filter: grayscale(.7) brightness(.85); }
.ap .fall b { display: flex; align-items: center; gap: 6px; font-family: 'Gowun Batang', serif; font-size: 20px; color: #f0b8a0; }
.ap .fall > div > span { display: block; font-size: 13.5px; color: var(--mute); margin-top: 3px; }
/* 지도에서 고른 말 — 아래 띠 · 합치기 */
.ap .selbar { position: absolute; left: 64px; right: 14px; bottom: calc(var(--tabh) + 70px); z-index: 7; display: none; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 6px 8px; border: 12px solid transparent; border-image: url(__ART__ui/frame-panel.png?v=3) 118 / 12px stretch; background: #1f1710f2 padding-box; filter: drop-shadow(0 6px 14px #000a); }
.ap .selbar .sb-supply { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.ap .selbar .sb-supply img { width: 16px; height: 16px; object-fit: contain; }
.ap .selbar .sb-morale { margin-left: 6px; color: #f5d59a; }
.ap .selbar .sb-ration-actions { display: flex; gap: 6px; margin-top: 3px; }
.ap .selbar .sb-ration-actions .btn { white-space: nowrap; min-height: 36px; margin: 0; }
.ap .food-alert { position: absolute; top: -8px; right: -10px; z-index: 5; display: flex; align-items: center; gap: 1px; height: 18px; padding: 0 5px 0 2px; border: 1px solid #d9a852; border-radius: 9px; background: #3a2a14; color: #ffe2a0; font: 800 12px/1 system-ui; pointer-events: none; }
.ap .food-alert img { width: 14px; height: 14px; object-fit: contain; animation: none; }
.ap .food-alert.out { border-color: #ffb09a; background: #83261b; color: #fff4ce; }
.ap .tfood { width: 100%; margin: 6px 0; } .ap .selbar .tfood { max-width: 430px; } .ap .tfood .tfh { display: flex; align-items: center; gap: 6px; font-size: 15px; } .ap .tfood.bad .tfh b { color: #ff9d80; }
.ap .tfood .tfi, .ap .selbar .tfood .tfi { width: 22px; height: 22px; object-fit: contain; }
.ap .tfood .tfr { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 3px 0; } .ap .tfood .tfc { display: flex; flex-direction: column; } .ap .tfood .tfc small { font-size: 12px; color: var(--mute); } .ap .tfood .tfc b { font-size: 16px; }
.ap .tfood .tfc.dn b { color: #ff9d80; } .ap .tfood .tfc.up b { color: #a8dc8c; } .ap .tfood p { margin: 2px 0 0; font-size: 13px; color: var(--mute); }
.ap .selbar .sbt b { display: flex; align-items: center; gap: 6px; }
.ap.sel-open .selbar { display: flex; } .ap.sheet-open .selbar { display: none; }
.ap .selbar .sbf { display: flex; } .ap .selbar .sbface { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #ffd27a; margin-right: -8px; background: #3a2c1e; display: block; }
.ap .selbar .sbt { flex: 1; min-width: 140px; margin-left: 10px; display: flex; flex-direction: column; } .ap .selbar .sbt b { font-size: 14.5px; } .ap .selbar .sbt span { font-size: 12.5px; color: var(--mute); }
.ap .selbar .sbwhy { font-size: 12px; color: #e8a08a; width: 100%; text-align: right; }
/* 전략 회의 — 화면 가득 (stratPaint) · 몸은 굴리고 머리와 아래 출정 띠는 붙박이 */
.ap .stov { position: absolute; inset: 0; z-index: 80; display: flex; justify-content: center; background: #0b0806e8; }
.ap .stov .stbox { width: min(560px, 100%); height: 100%; display: flex; flex-direction: column; background: #1f1710; border-left: 1px solid #3a2c1e; border-right: 1px solid #3a2c1e; animation: stin .3s ease-out; }
.ap .stov .sthd { flex: none; padding: 14px 16px 10px; border-bottom: 1px solid #4a3826; background: linear-gradient(#2a1f14, #1f1710); }
.ap .stov .sthd h2 { margin: 0; font-family: 'Gowun Batang', serif; font-size: 22px; color: #ffd27a; }
.ap .stov .sthd p { margin: 4px 0 0; font-size: 13.5px; color: #e8dcc0; } .ap .stov .sthd p b { color: #ffe0a0; } .ap .stov .sthd p .hno { font-size: inherit; color: #ff8a6a; }
.ap .stov .sthd .sortie-river { color: #dfc99e; line-height: 1.35; }
.ap .stov .sthd .sortie-river.ready { color: #ffdd9a; font-weight: 700; }
.ap .stov .stbody { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 14px 16px; }
.ap .stov .sortiebar { flex: none; position: static; margin: 0; }
/* 결정 단추는 남은 폭만 — 긴 줄은 두 줄로 (그만둔다가 화면 밖으로 밀렸다) */
.ap .stov .sortiebar .go { min-width: 0; white-space: normal; word-break: keep-all; line-height: 1.3; font-size: 14px; } .ap .stov .sortiebar .btn.ghost { flex: none; }
/* 전략 회의 — 사건 카드처럼: 회의 그림을 깔고 안건 하나씩 · 장수가 한 사람씩 크게 아뢴다 · 물음 하나와 큰 결정 카드 (형 10-29) */
.ap .stov .stbox { position: relative; }
.ap .stov .stbox.cnx { background: #0b0806 var(--bg) center 30% / cover no-repeat; }
.ap .stov .stbox.cnx::before { content: ''; position: absolute; inset: 0; background: #0b0806; opacity: .5; pointer-events: none; }
.ap .stov .stbox.cnx > * { position: relative; }
.ap .stov .stbox.cnx .sthd { background: #120d08d9; }
.ap .stov .sthd h2 small { margin-left: 8px; font-size: 13px; color: #c9a45a; font-family: inherit; }
.ap .stov .sthd .stx { position: absolute; right: 8px; top: 8px; width: 38px; height: 36px; border: 6px solid transparent; border-image: url(__ART__ui/btn-dark.png?v=2) 30 33 fill / 6px 8px stretch; background: none; color: #efe3c6; font-weight: 700; cursor: var(--cur-ptr, pointer); }
.ap .cnstage { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 10px; padding: 14px 16px calc(16px + env(safe-area-inset-bottom)); cursor: var(--cur-ptr, pointer); }
.ap .cnstage .cnt { margin: 0 0 auto; padding-top: 6px; font-family: 'Gowun Batang', serif; font-size: 20px; color: #ffd27a; text-shadow: 0 2px 6px #000; text-align: center; }
.ap .cnspk { position: relative; display: flex; flex-direction: column; align-items: center; gap: 0; animation: cnpop .45s cubic-bezier(.2,.9,.3,1.2) both; }
/* 액자 없이 크게 — 가장자리는 군막에 녹는다 (형 11-05: 창세기전처럼 화면 가운데서 말한다) · 양옆과 위아래를 따로 흐려 겹친다(민무늬 판의 네모가 안 보이게) · 움직이지 않는 가림이라 폰 그래픽 한도에 안 걸린다 */
.ap .cnspk .cnbig { display: block; width: min(86vw, 420px, 50vh); aspect-ratio: 1; height: auto; object-fit: cover; object-position: top;
  /* 가림은 구운 그림 한 장(fx/mask-council*.png · 부드러운 곡선 + 잔 떨림) — CSS 그라디언트 둘을 겹친 가림은 폰에서 영상 위에 낮은 해상도로 그려져 아래가 층층이 계단졌다 (형 11-08: "부채처럼 층층이") */
  --cn-mask: url(__ART__fx/mask-council.png);
  -webkit-mask: var(--cn-mask) center / 100% 100% no-repeat; mask: var(--cn-mask) center / 100% 100% no-repeat; }
/* 세로 영상도 군막에 녹이고 아래 구석은 더 일찍 가린다. .sq는 가운데 원본 정사각 영역을 쓴다. */
.ap .cnspk video.cnbig:not(.sq) { width: min(62vw, 320px, calc(50vh * 9 / 16)); aspect-ratio: 720 / 1180; object-fit: cover; object-position: 50% 0; --cn-mask: url(__ART__fx/mask-council-tall.png); }
.ap .cnspk video.cnbig.sq { aspect-ratio: 1; object-fit: cover; object-position: center; }
/* 낮은 가로 화면(폰 눕힘) — 얼굴은 왼쪽, 말은 오른쪽 (세로로 쌓으면 머리 위가 잘렸다) */
@media (max-height: 520px) and (min-aspect-ratio: 4/3) {
  .ap .cnstage { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; align-items: center; column-gap: 18px; row-gap: 4px; padding-top: 6px; padding-bottom: 8px; }
  .ap .cnstage .cnt { grid-column: 1 / -1; margin: 0; }
  .ap .cnstage .cnspk { grid-row: 2; }
  .ap .cnspk .cnbig { width: min(36vw, 50vh); }
  .ap .cnspk video.cnbig:not(.sq) { width: min(28vw, calc(50vh * 9 / 16)); }
  .ap .cnstage .cnsub { grid-row: 2; grid-column: 2; align-self: center; max-height: 100%; overflow-y: auto; padding: 8px 12px; font-size: 14.5px; line-height: 1.5; }
  .ap .cnstage .cnt { font-size: 17px; padding-top: 0; }
  .ap .cnspk b { margin-top: -24px; font-size: 15px; padding: 2px 12px; }
  .ap .cnstage .cnav { grid-column: 1 / -1; width: 100%; }
}
.ap .cnspk .cnbig.noface { width: 120px; height: 120px; border-radius: 50%; background: #2a2016; }
/* 이름표 — 그림 아랫단에 걸친다 */
.ap .cnspk b { position: relative; margin-top: -30px; padding: 4px 18px; border-radius: 8px; background: #1a120ae8; border: 1px solid #c9a45a; font-size: 18px; color: #ffe0a0; text-shadow: 0 2px 4px #000; box-shadow: 0 4px 12px #000a; }
/* 지난번 말이 맞았던 장수 — 이름표가 금빛 · 밑에 작은 금빛 표 (MEMORY §3-2 1 · 형 10-30: "사람처럼 기억하는 듯") */
.ap .cnspk.gold b { border-color: #f2c14e; box-shadow: 0 0 0 1px #f2c14e, 0 0 16px #f2c14e99; }
.ap .cnspk .cngold { margin-top: 6px; padding: 2px 10px; border-radius: 10px; background: #3a2a10e6; border: 1px solid #f2c14e; color: #ffe08a; font-size: 12.5px; font-style: normal; }
.ap .cnsub { width: min(100%, 620px); box-sizing: border-box; margin: 0; padding: 14px 16px; font-size: 16.5px; line-height: 1.6; color: #fff4dc; text-align: center; word-break: keep-all; overflow-wrap: anywhere;
  background: #000a; border: 10px solid transparent; border-image: url(__ART__ui/card.png?v=1) 24 fill / 10px stretch; animation: csubin .4s ease-out .15s both; }
.ap .cnstage .cnav { width: min(100%, 620px); display: flex; justify-content: space-between; align-items: center; color: #cbbf9f; font-size: 12.5px; }
.ap .cnstage .cskip { padding: 6px 4px; border: 0; background: none; color: #e8dcc0; font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
/* 세로 폰 — 그림의 가운데 위(천막 벽)만 보여 탁자가 안 보이고 얼굴·대사가 맨 아래 (형 10-29) · 그림을 키워 아래쪽 지도 탁자를 · 얼굴과 대사는 제목 바로 아래로 */
@media (max-aspect-ratio: 4/5) {
  .ap .stov .stbox.cnx { background-size: auto 150%; background-position: 50% 100%; }
  .ap .cnstage { justify-content: flex-start; }
  .ap .cnstage .cnt { margin: 0 0 clamp(10px, 3vh, 28px); }
  .ap .cnstage .cnav { margin-top: auto; }
}
@keyframes cnpop { from { opacity: 0; transform: translateY(16px) scale(.88); } to { opacity: 1; transform: none; } }
.ap .cnq { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 14px 14px calc(16px + env(safe-area-inset-bottom)); }
/* 가운데 맞춤은 justify-content 대신 첫·끝 칸의 auto 여백으로 — 넘치면 위가 잘려 굴려도 맨 위 고름에 못 닿던 것 (형 11-30 폰 가로 「맨위선택지로 스크롤안올라감」) */
.ap .cnq > :first-child { margin-top: auto; } .ap .cnq > :last-child { margin-bottom: auto; }
.ap .cnask { margin: 0; font-family: 'Gowun Batang', serif; font-size: 22px; line-height: 1.35; color: #ffe0a0; text-align: center; text-shadow: 0 2px 6px #000; word-break: keep-all; }
.ap .cnopts { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; width: min(100%, 620px); align-self: center; }
.ap .cnopt { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; min-height: 170px; justify-content: center; padding: 2px; text-align: center; font: inherit; color: #efe3c6; cursor: var(--cur-ptr, pointer);
  border: 12px solid transparent; border-image: url(__ART__ui/card.png?v=1) 24 fill / 12px stretch; background: none; animation: cnpop .4s ease-out both; }
.ap .cnopt + .cnopt { animation-delay: .08s; } .ap .cnopt + .cnopt + .cnopt { animation-delay: .16s; }
.ap .cnopt.on { border-image: url(__ART__ui/frame-panel.png?v=3) 118 / 12px stretch; background: #2e2416 padding-box; }
.ap .cnopt .cof { width: 72px; height: 72px; object-fit: cover; object-position: top; box-sizing: border-box; border: 6px solid transparent; border-image: url(__ART__ui/frame-portrait.png) 60 / 6px stretch; }
.ap .cnopt .cof.gold { box-shadow: 0 0 0 2px #f2c14e, 0 0 12px #f2c14e99; }
.ap .cnopt .cot { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; }
.ap .cnopt .cot small { font-size: 11.5px; color: #c9a45a; } .ap .cnopt .cot b { font-size: 18px; color: #ffe0a0; word-break: keep-all; }
.ap .cnopt .cot > span { font-size: 13px; line-height: 1.4; color: #e0d4b8; word-break: keep-all; overflow-wrap: anywhere; }
/* 셋이면 세로로 쌓고 얼굴은 왼쪽 (폰 폭) */
.ap .cnopts.n3 { grid-template-columns: minmax(0, 1fr); } .ap .cnopts.n3 .cnopt { flex-direction: row; min-height: 0; justify-content: flex-start; text-align: left; gap: 10px; } .ap .cnopts.n3 .cnopt .cot { align-items: flex-start; }
.ap .cnre { align-self: center; padding: 6px 10px; border: 0; background: none; color: #cbbf9f; font: inherit; font-size: 13px; text-decoration: underline; cursor: var(--cur-ptr, pointer); }
.ap .cnsum { display: flex; flex-direction: column; gap: 6px; } .ap .cnsum h3 { margin: 2px 0 4px; font-family: 'Gowun Batang', serif; font-size: 17px; color: #ffd27a; }
.ap .cnsr { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 8px; padding: 0 4px; text-align: left; font: inherit; color: #e8dcc0; cursor: var(--cur-ptr, pointer);
  border: 10px solid transparent; border-image: url(__ART__ui/card.png?v=1) 24 fill / 10px stretch; background: none; }
.ap .cnsr span { font-size: 12.5px; color: #cbbf9f; } .ap .cnsr b { grid-column: 1; font-size: 15.5px; color: #ffe0a0; } .ap .cnsr i { grid-column: 2; grid-row: 1 / 3; font-style: normal; font-size: 12.5px; color: #c9a45a; } .ap .cnsr.off { opacity: .45; }
@media (prefers-reduced-motion: reduce) { .ap .cnspk, .ap .cnsub, .ap .cnopt { animation-duration: .01s; } }
@media (orientation: landscape) {
  /* 어느 차례든 회의 그림이 화면 끝까지 — 첫 물음만 넓고 말하는 장면·셋 고름·정리는 가운데 560px 만 써 양옆이 검었다 (12-25) */
  .ap .stov .stbox.cnx { width: 100%; border: 0; background-size: cover; background-position: center 38%; }
  .ap .stov .stbox.cnx .stbody { width: min(100%, 960px); align-self: center; box-sizing: border-box; }
  .ap .cnopts.n3 { width: min(94%, 860px); }
  .ap .cnstage .cnsub, .ap .cnstage .cnav { width: min(100%, 860px); }
  .ap .stov .stbox.cnx:has(.cnopts:not(.n3))::before { opacity: 1; background: linear-gradient(0deg,#120d09ed,transparent 80%); }
  .ap .cnq:has(.cnopts:not(.n3)) { gap: clamp(5px,1.6vh,14px); } .ap .cnq:has(.cnopts:not(.n3)) > :last-child { margin-bottom: 0; }
  .ap .cnopts:not(.n3) { width: min(94%,960px); gap: clamp(8px,2vw,24px); }
  .ap .cnopts:not(.n3) .cnopt { flex-direction: row; justify-content: flex-start; text-align: left; min-height: 0; gap: clamp(8px,1.6vw,20px); padding: 5px; }
  .ap .cnopts:not(.n3) .cot { align-items: flex-start; }
  .ap .cnopts:not(.n3) .cof { flex: none; width: clamp(60px,15vh,120px); height: clamp(72px,18vh,144px); }
}
.ap .sthd .council-lesson { margin-top: 4px; color: #dfc99e; font-size: 13px; line-height: 1.4; }
.ap .sheet .tabfirst { margin: 0 0 10px; color: #dfc99e; font-size: 13px; line-height: 1.45; } /* 처음 연 탭의 설명 · 제목 밑 */
.ap .cnnone { margin: 6px 0 10px; color: #cbbf9f; font-size: 13px; }
.ap .stman { display: flex; justify-content: space-between; align-items: center; width: 100%; margin: 16px 0 6px; padding: 0 4px; font: inherit; font-weight: 700; color: #d8cdb4; cursor: var(--cur-ptr, pointer);
  border: 6px solid transparent; border-image: url(__ART__ui/btn-dark.png?v=2) 30 33 fill / 6px 8px stretch; background: none; }
.ap .ration .treas { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; font-size: 12.5px; color: #cfc6b4; } .ap .ration .treas .tri { width: 16px; height: 16px; } .ap .ration .treas b { color: #f0e2c0; } .ap .ration .treas b.neg { color: #ff8a6a; }
@keyframes stin { from { transform: translateY(14px); opacity: 0; } to { transform: none; opacity: 1; } }
.ap .selbar .sbx { border: 0; background: none; color: var(--mute); font-size: 18px; padding: 4px 6px; cursor: var(--cur-ptr, pointer); }
/* 12-24 PC 창(높이 520px 넘음)에서 ✕ 가 27x34 로 작았다 — 낮은 가로 화면과 같은 36px (landscape-audit d) */
@media (min-height: 521px) { .ap .selbar .sbx { min-width: 36px; min-height: 36px; } }
/* 장수 얼굴을 눌러 이끌 장수 고르기 — 얼굴 모서리의 ⇄ · 펼치면 띠 아래 한 줄 (형 10-26) */
.ap .selbar .sbfb { position: relative; border: 0; background: none; padding: 0 8px 0 0; margin: 0; cursor: var(--cur-ptr, pointer); color: inherit; font: inherit; }
.ap .selbar .sbsw { position: absolute; right: 0; bottom: -3px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; background: #ffd27a; color: #2a1d10; font-size: 12px; font-style: normal; font-weight: 700; line-height: 1; box-shadow: 0 1px 3px #000a; }
.ap .selbar .sbfb.on .sbface { box-shadow: 0 0 0 2px #ffd27a, 0 0 10px #ffd27a; }
.ap .selbar .ldpk { flex-basis: 100%; min-width: 0; display: flex; flex-direction: column; gap: 4px; border-top: 1px solid var(--line); padding-top: 6px; }
.ap .selbar .ldpk > b { font-size: 13px; color: #e0bd78; } .ap .selbar .ldpk .mute { margin: 0; font-size: 12.5px; } .ap .selbar .ldpk > .btn { align-self: flex-start; }
.ap .ldpk .cmdp button.ldoff { opacity: .55; } .ap .ldpk .cmdp button.ldoff .ldwhy { font-style: normal; color: #f0a890; white-space: normal; }
/* 집 보내기 — 고른 고을 그림 · 집 막대 · 조금·알맞게·많이 */
.ap .pprow { flex: 1; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); padding: 0; }
/* 고른 말 띠는 글만큼만 — 화면 끝까지 늘이지 않는다 (형 10-23: "박스가 너무 크면 그거에 가려진 마을을 선택할 수가 없어") */
.ap .selbar { right: auto; max-width: min(calc(100% - 78px), 520px); }
.ap .selbar.pp { padding: 0 2px; gap: 4px; border-width: 9px; border-image-width: 9px; flex-wrap: nowrap; }
.ap .selbar.pp .sbface { width: 28px; height: 28px; margin-right: -4px; }
.ap .selbar.pp .sbt { min-width: 0; margin-left: 6px; } .ap .selbar.pp .sbt b { font-size: 13px; white-space: nowrap; } .ap .selbar.pp .sbt span { font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .selbar .sbt span.ppwhy { color: #ffb88a; font-weight: 700; white-space: normal; }
.ap .selbar.pp .btn { padding: 1px 6px; font-size: 12.5px; white-space: nowrap; } .ap .selbar.pp .sbx { padding: 2px 4px; font-size: 16px; }
.ap .selbar .ppface { object-fit: contain; border-color: #e0b070; background: #3a2c1e; padding: 2px; box-sizing: border-box; }
.ap .selbar .sbt .ppbar { color: #e0b070; letter-spacing: 1px; }
.ap .selbar .ppamt { flex: 0 1 auto; } .ap .selbar .ppamt button { padding: 6px 12px; white-space: nowrap; }
.ap .selbar .ppamt button:disabled { opacity: .4; cursor: var(--cur-def, default); }
/* 길 보기 — 선의 생김새가 무슨 길인지 */
/* 단추는 늘 오른쪽 끝에 — 펼친 표가 넓어지면 단추가 왼쪽으로 밀려 「우리 땅」 밑에 숨어 못 접었다 (형 2026-10-20: "길 안내 책자 폈는데 접을수가 없음") */
.ap .roadkey { position: absolute; right: 14px; top: calc(var(--toph) + var(--legh) + 8px); z-index: 6; display: flex; flex-direction: column; align-items: flex-end; }
.ap .roadkey:has(.rk) { z-index: 12; } /* 펼친 표는 「우리 땅」·「지난 기록」 위로 */
.ap.sheet-open .roadkey, .ap.choosing .roadkey { display: none; }
.ap:has(.nring.own) .roadkey:not(:has(.rk)) { visibility: hidden; } /* 고을 둘레 단추가 떠 있는 동안 「?」는 비킨다 · 작은 폰에서 고을지기 단추와 겹쳐 눌렸다 */
/* 우리 땅으로 — 왼쪽 위, 깃발 줄 밑 (확대 단추와 떨어져) */
.ap .homebtn { position: absolute; left: 12px; top: calc(var(--toph) + var(--legh) + 8px); z-index: 6; padding: 6px 12px; border-radius: 12px;
  border: 1px solid #6a5236; background: #1f1710e6; color: var(--ink); font: inherit; font-size: 13px; font-weight: 700; cursor: var(--cur-ptr, pointer); box-shadow: 0 0 0 1px #0006; }
.ap.sheet-open .homebtn, .ap.choosing .homebtn { display: none; }
.ap .roadkey > button { min-width: 36px; min-height: 36px; padding: 6px 10px; border-radius: 12px; border: 1px solid #6a5236; background: #1f1710e6; color: var(--ink); font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .roadkey .rk { margin-top: 6px; padding: 10px 12px; border-radius: 14px; background: #1f1710f2; border: 1px solid #6a5236; width: min(78vw, 300px); box-sizing: border-box; }
.ap .roadkey .rk div { display: flex; align-items: center; gap: 8px; font-size: 13px; margin: 3px 0; }
.ap .roadkey .rk { max-height: calc(100dvh - var(--toph) - var(--legh) - 120px); overflow-y: auto; }
.ap .roadkey .rk b { white-space: nowrap; }
.ap .roadkey .rk .rki { width: 34px; height: 34px; flex: none; object-fit: contain; }
.ap .roadkey .rk .rkg { gap: 12px; flex-wrap: wrap; } .ap .roadkey .rk .rkg span { color: var(--ink); display: inline-flex; align-items: center; gap: 3px; } .ap .roadkey .rk svg { flex: none; background: #f3e6c8; border-radius: 4px; }
.ap .roadkey .rk span { color: var(--mute); font-size: 12px; } .ap .roadkey .rk h5 { margin: 8px 0 2px; font-size: 13px; color: var(--gold); }
/* 제사 단추 — 드는 것을 그림과 함께 */
.ap .ritebtn { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; }
.ap .ritebtn .cost { display: flex; gap: 8px; flex-wrap: wrap; font-size: 13px; } .ap .ritebtn .cost span { display: inline-flex; align-items: center; gap: 3px; }
.ap .ritebtn .cost img { width: 20px; height: 20px; } .ap .ritebtn .gain { font-size: 12.5px; color: #9fd18b; } .ap .ritebtn .short { color: #e8a08a; }
/* 징병 · 개척 — 군사는 붉은 기, 집 옮기기는 갈색 (형: "집 들이는거랑 군사뽑는거랑 구분이안가서 헷갈림") */
.ap .twoway { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: 6px 0 10px; }
.ap .twoway .sec { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: 14px; text-align: left; cursor: var(--cur-ptr, pointer); font: inherit; color: var(--ink); }
.ap .twoway .sec img { width: 30px; height: 30px; } .ap .twoway .sec b { font-size: 15px; } .ap .twoway .sec span { font-size: 12px; color: var(--mute); }
.ap .sec.men { background: #3a1c18; border: 1px solid #a0483a; } .ap .sec.home { background: #33281a; border: 1px solid #9a7444; }
.ap .sech { display: flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 10px; margin: 14px 0 6px; scroll-margin-top: 8px; }
.ap .sech img { width: 22px; height: 22px; } .ap .sech.men { background: #3a1c18; color: #f0a090; } .ap .sech.home { background: #33281a; color: #e4b878; }
.ap .ncard.draftc { border-left: 4px solid #b0503e; } .ap .ncard.settlec { border-left: 4px solid #a8804a; }
.ap .btn.pri.men { background: #9a3a2c; border-color: #c8604a; color: #fff2ec; } .ap .btn.pri.home { background: #7a5a30; border-color: #b08850; color: #fff6e6; }
/* 남의 고을 판 — 그 나라와 할 수 있는 것 (app.nationActs) */
.ap .nacts { margin: 12px 0 6px; padding: 10px; border-radius: 14px; background: #1f1710; border: 1px solid #6a5236; }
.ap .nacts .nah { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px; } .ap .nacts .nah b { font-size: 16px; }
.ap .nacts .nal { margin: 8px 0 4px; font-size: 13px; color: var(--gold); } .ap .nacts .nal .mute { font-size: 12px; }
.ap .nacts .btns { flex-wrap: wrap; } .ap .nacts .row .sub { margin-left: auto; margin-right: 6px; }
/* 지도 보기 켜고 끄기 (형: "좌하단에는 확대축소말고 뭔가 보이기 안보이기 토글") */
.ap .zbtns .lyb { font-size: 18px; }
.ap .layers { position: absolute; left: 62px; bottom: calc(var(--tabh) + 14px); z-index: 8; display: none; flex-direction: column; gap: 4px;
  padding: 8px; border-radius: 14px; background: #1f1710f2; border: 1px solid #6a5236; box-shadow: 0 8px 24px #000a; width: min(70vw, 240px); }
.ap .layers:not(:empty) { display: flex; } .ap.sheet-open .layers, .ap.choosing .layers { display: none; }
.ap .layers .lyh { font-size: 12.5px; color: var(--gold); margin: 0 2px 2px; }
.ap .layers .lyr { display: grid; grid-template-columns: 18px auto 1fr; align-items: center; gap: 6px; padding: 7px 8px; border-radius: 10px; border: 1px solid transparent;
  background: none; color: var(--mute); font: inherit; text-align: left; cursor: var(--cur-ptr, pointer); }
.ap .layers .lyr.on { color: var(--ink); background: #ffffff0a; border-color: #6a5236; } .ap .layers .lyr i { font-style: normal; color: var(--gold); }
.ap .layers .lyr b { font-size: 14px; } .ap .layers .lyr span { font-size: 11.5px; color: var(--mute); text-align: right; }
.ap.hide-terr .map .terr { display: none; } .ap.hide-roads .map .ly-roads { display: none; } .ap.hide-marches .map .ly-marches { display: none; }
.ap.hide-labels .map .lbs { display: none; } .ap.hide-flags .map .nd .flag { display: none; } .ap.hide-force .map .nd .foe { display: none; }
.ap.hide-army .map .toks { display: none; } .ap.hide-goods .map .lb .lbg { display: none; }
/* 전쟁을 걸어왔다 · 이웃끼리 전쟁 (app.warCard) */
.ap .warc { display: flex; gap: 10px; align-items: flex-start; margin: 8px 0 12px; padding: 12px; border-radius: 14px; background: linear-gradient(90deg, #3a1410, #1f1710); border: 1px solid #a0483a; position: relative; }
.ap .warc .flord { width: 76px; height: 76px; flex: none; border-radius: 12px; object-fit: cover; border: 2px solid #c8604a; }
.ap .warc img.mood.wm { position: absolute; left: 62px; top: 58px; width: 36px; height: 36px; }
.ap .warc .wb { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ap .warc .wb b { display: flex; align-items: center; gap: 6px; font-family: 'Gowun Batang', serif; font-size: 19px; color: #ffb09a; }
.ap .warc .wb > span { font-size: 13.5px; } .ap .warc .btns { margin-top: 4px; }
.ap .warc.calm { background: linear-gradient(90deg, #2a2417, #1b1712); border-color: #8a7a52; } .ap .warc.calm .flord { border-color: #a8925c; } .ap .warc.calm .wb b { color: #ecd9ac; } .ap .warc.calm .btn { display: inline-flex; align-items: center; gap: 6px; }
.ap .warbar { display: flex; align-items: center; gap: 6px; margin: 6px 0; padding: 7px 10px; border-radius: 10px; background: #2a1c1a; border: 1px solid #6a3a30; font-size: 14px; }
.ap .warbar i { font-style: normal; color: #ff8a70; font-size: 16px; } .ap .warbar span { margin-left: 4px; }
/* 이주 — 집 옮기기는 개척(갈색)과 갈라 누런 흙빛 */
.ap .sec.move { background: #2e2a14; border: 1px solid #8a7a3a; } .ap .sech.move { background: #2e2a14; color: #e0cc80; }
.ap .btn.pri.move { background: #6a5a22; border-color: #a89048; color: #fff6dc; }
.ap .seg.wrap { flex-wrap: wrap; } .ap .seg.wrap button { flex: 1 0 30%; }
/* 외교의 손 — 보낼 사람 (VICTORY §2-2) */
.ap .hands { display: flex; align-items: center; gap: 10px; margin: 6px 0 8px; padding: 8px 10px; border-radius: 12px; background: #1f1710; border: 1px solid #6a5236; }
.ap .hands .hf { display: flex; flex: 0 1 auto; flex-wrap: wrap; gap: 4px 6px; min-width: 0; } .ap .hands .hf span { margin-right: 0; transition: opacity .2s; } .ap .hands .hf span.used { opacity: .3; }
.ap .hands .hface { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 2px solid #8a7040; background: #3a2c1e; display: block; }
.ap .hands .ht { display: flex; flex-direction: column; margin-left: 8px; min-width: 0; } .ap .hands .ht b { font-size: 14.5px; } .ap .hands .ht span { font-size: 12px; color: var(--mute); }
/* 이기는 길 — 정복 · 맹주 (VICTORY §1) */
.ap .paths { scroll-margin-top: 44px; margin: 8px 0 12px; padding: 10px; border-radius: 12px; background: #1f1710; border: 1px solid #4a4030; }
.ap .paths h4 { margin: 0 0 6px; color: var(--gold); flex-wrap: wrap; } .ap .paths h4 small { font-size: 12px; color: #e8d8b0; font-weight: 400; }
.ap .paths .path { display: grid; grid-template-columns: 44px 1fr auto; align-items: center; gap: 8px; margin: 4px 0; font-size: 13px; }
.ap .paths .path.sub, .ap .paths .path.rival { grid-template-columns: auto 1fr; }
.ap .paths .path.pk { grid-template-columns: 36px 44px 1fr auto; margin: 1px 0; } html[data-lang="en"] .ap .paths .path.pk { grid-template-columns: 36px 76px 1fr auto; }
.ap .paths .mypin { width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: #8a7a5c; font-size: 19px; line-height: 36px; cursor: pointer; } .ap .paths .mypin.on { color: #ffd977; }
.ap .paths .path.mine { background: #ffd97714; border-radius: 6px; box-shadow: inset 0 0 0 1px #ffd97755; } .ap .paths .path.mine b { color: #ffd977; }
.ap .mypill { flex: none; display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px 1px 3px; margin-right: 4px; border-radius: 12px; background: #1a120acc; border: 1px solid #ffd97799; color: #ffd977; font-size: 12px; min-height: 26px; cursor: pointer; }
.ap .mypill .mpi { width: 20px; height: 20px; object-fit: contain; } .ap .mypill .mpb { width: 34px; height: 5px; border-radius: 3px; background: #ffffff22; overflow: hidden; } .ap .mypill .mpb i { display: block; height: 100%; background: #ffd977; }
.ap .paths .pbar { position: relative; height: 9px; border-radius: 5px; background: #3a2c1e; overflow: hidden; }
.ap .paths .pbar i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #8a6a30, #e0bd78); }
.ap .paths .pbar.pact i { background: linear-gradient(90deg, #3f6f8f, #8fc0e0); }
.ap .paths .clock { display: flex; gap: 3px; } .ap .paths .clock i { width: 12px; height: 12px; border-radius: 50%; border: 1px solid #8fc0e0; }
.ap .paths .clock i.on { background: #8fc0e0; } .ap .paths .path.rival span { color: #e8a08a; }
/* 보고 한 줄 — 그림 · 누가→누구 · 글 (app.reportRow) */
.ap .lines .rrow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 6px 0; padding: 6px 8px; border-radius: 10px; background: #ffffff08; border-left: 3px solid #4a4030; }
/* 계절 보고 — 살림 띠 · 장수 경험치 · 소식 타일 (형 12-23 "한눈에 보이고 최대한 시각화") */
.ap .modal .mcard.repw:not(.fulld):not(.end) { width: min(920px, 96vw); }
.ap .repw .scene { display: flex; align-items: center; gap: 12px; margin: 0 0 8px; padding: 0 12px 0 0; border-radius: 8px; background: #0006; overflow: hidden; } .ap .repw .scene img.ev { width: 34%; height: 76px; object-fit: cover; object-position: center 35%; border-radius: 0; flex: none; }
.ap .repw .scene img.who { position: static; width: 60px; flex: none; } .ap .repw .scene .brag { margin: 0; font-size: 17px; }
/* 그 달의 그림이 하나뿐이면 PC 에서는 크게 — 76px 띠로 자르면 사람의 머리가 잘렸다. 소식이 일곱 줄을 넘는 달은 그대로 (12-27) */
@media (min-width: 900px) and (min-height: 640px) { .ap .repw:not(:has(.rtiles .rrow:nth-child(7))) .rmid:not(.two) .scene img.ev { width: 44%; height: 190px; object-position: center 30%; } .ap .repw:not(:has(.rtiles .rrow:nth-child(7))) .rmid:not(.two) .scene .brag { font-size: 21px; } }
/* 머리 소식 — 무너진 나라 · 도읍 · 고을의 바뀜 (headline.ts · 얻었으면 금빛, 잃었으면 붉게) */
.ap .repw .scene.rhead { background: linear-gradient(90deg, #3a2a12, #1f1710); border: 1px solid #c9a45a; } .ap .repw .scene.rhead.rhlost { background: linear-gradient(90deg, #3a1814, #1f1710); border-color: #a0503a; }
.ap .repw .scene.rhead img.ev { height: 132px; } .ap .repw .scene.rhead .who { width: 84px; aspect-ratio: 1; flex: none; } .ap .repw .scene.rhead .brag { flex: 1; min-width: 0; }
.ap .repw .scene.rhead .brag b { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-weight: 400; font-size: 24px; line-height: 1.25; } .ap .repw .scene.rhead.rhlost .brag b { color: #ff9a80; } .ap .repw .scene.rhead:is(.rhlost, .rhnews) .tw.gain { color: inherit; } /* 우리가 잃은 소식의 「쥐었다」가 좋은 일 빛(풀빛)이었다 (12-27) */ .ap .repw .scene.rhead.rhnews { background: linear-gradient(90deg, #2b2620, #1a1612); border-color: #6f5f45; } .ap .repw .scene.rhead.rhnews .brag b { color: #eadfc6; }
.ap .repw .scene.rhead .brag small { display: block; word-break: keep-all; margin-top: 4px; font-size: 14.5px; font-weight: 400; color: #cfc6b4; }
@media (max-width: 560px) { .ap .repw .scene.rhead { flex-wrap: wrap; padding: 0 12px 10px; } .ap .repw .scene.rhead img.ev { width: calc(100% + 24px); height: 120px; margin: 0 -12px; } .ap .repw .scene.rhead .who { width: 60px; } .ap .repw .scene.rhead .brag b { font-size: 20px; } }
.ap .rtally { display: flex; gap: 6px; margin: 0 0 8px; }
.ap .rtc { flex: 1 1 0; min-width: 0; display: grid; grid-template-columns: 34px 1fr; grid-template-rows: auto auto; align-items: center; column-gap: 6px; padding: 5px 7px; border-radius: 8px; background: #0006; }
.ap .rtc img.rti { width: 34px; height: 34px; grid-row: 1 / 3; } .ap .rtc small { display: none; }
.ap .rtc b { font-size: 18px; line-height: 1.1; color: #f6ead0; } .ap .rtc i { font-style: normal; font-size: 13px; font-weight: 800; line-height: 1.1; min-height: 14px; } .ap .rtc.up i { color: #a5d977; } .ap .rtc.dn i { color: #ff8a70; }
.ap .rgain { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 6px; margin: 0 0 8px; }
@media (min-width: 640px) { .ap .rmid.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; align-items: stretch; margin-bottom: 8px; } .ap .rmid.two .rgain, .ap .rmid.two .scene { margin: 0; } .ap .rmid.two .scene { height: 100%; } .ap .rmid.two .scene img.ev { height: 100%; min-height: 58px; max-height: 120px; } }
@media (orientation: landscape) and (max-height: 520px) { .ap .repw .scene.rhead img.ev { height: 96px; } .ap .repw .scene.rhead .who { width: 68px; } .ap .repw .scene.rhead .brag b { font-size: 20px; } .ap .repw .scene.rhead .brag small { font-size: 13px; } .ap .repw .mt { margin-bottom: 4px; } .ap .repw .mt img.sic { width: 26px; height: 26px; } .ap .modal .mcard.repw .repfoot { margin-top: 2px; padding-top: 4px; } .ap .modal .mcard.repw .repfoot .btn.wide { min-height: 38px; padding-top: 2px; padding-bottom: 2px; } }
.ap .rgc { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px 8px 4px 4px; border-radius: 8px; background: #0006; } .ap .rgc img.rface { width: 44px; height: 44px; flex: none; }
.ap .rgc.up { background: #5a401466; box-shadow: 0 0 0 1px #e8c15a inset; }
.ap .rgb { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; } .ap .rgb > b { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ap .rgb em { font-style: normal; color: #ffe08a; } .ap .rgb small { color: #ffe08a; font-size: 12.5px; font-weight: 700; }
.ap .rgx { display: grid; grid-template-columns: 1fr auto; gap: 6px; align-items: center; }
.ap .lines .rtiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 6px; } .ap .lines .rtiles .rrow { margin: 0; align-content: center; } .ap .lines .rtiles .rrow img.ri, .ap .lines .rtiles .rrow img.rl { width: 40px; height: 40px; }
.ap .lines .rtiles .rrow .rflow { flex-wrap: wrap; } .ap .lines .rtiles .rrow .rtx { flex: 1 1 150px; }
/* 칸이 여섯 넘으면(쇠·소금·나무·말까지 가진 나라) 좁은 폰에서 군사 수가 옆 칸 그림에 닿았다: 칸은 글 길이만큼, 그림은 작게 (12-27) */
.ap .rtally:has(.rtc:nth-child(6)) .rtc { flex: 1 1 auto; }
@media (max-width: 760px) { .ap .rtally:has(.rtc:nth-child(6)) .rtc { grid-template-columns: 26px 1fr; column-gap: 4px; padding: 5px 4px; } .ap .rtally:has(.rtc:nth-child(6)) .rtc img.rti { width: 26px; height: 26px; } .ap .rtally:has(.rtc:nth-child(6)) .rtc b { font-size: 16px; } }
@media (max-width: 560px) { .ap .rtally { display: grid; grid-template-columns: repeat(4, 1fr); } .ap .rtc { grid-template-columns: 26px 1fr; padding: 4px; } .ap .rtc img.rti { width: 26px; height: 26px; } }
.ap .lines .rmore summary { cursor: var(--cur-ptr, pointer); padding: 4px 8px; font-size: 13px; color: #cfc6b4; list-style: none; } .ap .lines .rmore summary::before { content: '▸ '; } .ap .lines .rmore[open] summary::before { content: '▾ '; }
.ap .lines .rmore .rrow { opacity: 1; animation: none; }
.ap .lines .rrow.mute { opacity: .75; border-left-color: #40352f; }
.ap .lines .rrow img.ri { width: 30px; height: 30px; flex: none; filter: drop-shadow(0 1px 2px #0008); }
.ap .lines .rrow i.ri.dot { width: 8px; height: 8px; border-radius: 50%; background: #6a5a3a; margin: 0 11px; }
.ap .lines .rrow img.rface.rl { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 2px solid var(--gold); flex: none; }
.ap .lines .rflow { display: inline-flex; align-items: center; gap: 4px; flex: none; }
.ap .lines .rflow img.rem { width: 24px; height: 24px; }
.ap .remq { position: relative; display: inline-grid; place-items: center; } .ap .remq img.rem { filter: brightness(0) opacity(.55); } html.gfxsafe .ap .remq img.rem { opacity: .15; } /* 갤럭시 호환 모드엔 그림자 그림(brightness 0)이 빠지니 흐리게만 */
.ap .remq b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 15px; font-weight: 900; color: #f3e2b8; text-shadow: 0 1px 2px #000; }
.ap .lines .rflow .ar { font-style: normal; color: var(--gold); font-weight: 800; } .ap .lines .rflow .ar.foe { color: #ff8a70; }
.ap .lines .nchip { display: inline-flex; align-items: center; gap: 2px; padding: 1px 6px 1px 2px; border-radius: 9px; background: #2a2418; color: #d9a86a; font-size: 12.5px; font-weight: 700; }
.ap .lines .nchip img.nci { width: 20px; height: 20px; }
.ap .lines .rn { display: inline-flex; align-items: center; gap: 3px; font-size: 17px; color: var(--ink); } .ap .lines .rn.good { color: #ecc862; } .ap .lines .rn.less { color: #ef9a82; } .ap .lines .rn .rni { width: 20px; height: 20px; }
.ap .lines .rtx { flex: 1 1 160px; min-width: 0; font-size: 14.5px; }
.ap .paths .pbar.iron i { background: linear-gradient(90deg, #5a6a7a, #a9c3dc); } .ap .paths .pbar.rite i { background: linear-gradient(90deg, #7a4a6a, #e0a0c8); }
.ap .paths .flags { display: flex; gap: 2px; min-height: 18px; } .ap .paths .flags img { width: 18px; height: 18px; }
.ap .paths .clock.rite i { border-color: #e0a0c8; } .ap .paths .clock.rite i.on { background: #e0a0c8; }
/* 백성 — 보내는 곳 ⟶ 받는 곳을 좌우로 (형: "보낼곳 받을곳은 좌 우로 배치해야 직관적이지") */
.ap .row.mvq { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; } .ap .row.mvq .ar { font-style: normal; color: #e4b878; }
.ap .row.mvq .nchip, .ap .mvq .nchip { display: inline-flex; padding: 1px 7px; border-radius: 9px; background: #2a2418; color: #d9a86a; font-size: 12.5px; font-weight: 700; }
/* 군량 — 계절치 스테퍼 */
.ap .ration { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 2px; padding: 8px 10px; border-radius: 12px; background: #2a2418; border: 1px solid #6a5434; }
.ap .ration img.rci { width: 26px; height: 26px; } .ap .ration b { font-size: 14px; }
.ap .twoway { grid-template-columns: 1fr 1fr; } /* 백성 판은 개척·이주 두 칸 */
/* 우리 나라 깃발 — 어디서든 금빛 후광 (기록 · 보고 · 깃발 줄 · 외교) */
.ap img.mine { border-radius: 50%; background: radial-gradient(circle, #ffd27a55 0, #ffd27a00 70%); box-shadow: 0 0 0 1.5px #ffd27a, 0 0 7px 1px #ffd27acc; }
.ap .twoway .sec small { display: block; font-size: 11.5px; color: #a89c84; margin-top: 2px; } .ap .twoway .sec u { text-decoration: none; color: #f3d48a; }
.ap .settlec .gain { margin: 4px 0 6px; padding: 6px 9px; border-radius: 9px; background: #24301f; color: #d8f0c0; font-size: 13px; }
.ap .settlec .gain .gic { width: 20px; height: 20px; vertical-align: middle; margin: 0 2px; }
/* 아래 탭이 여섯 — 폰 세로에서 글이 넘치지 않게 */
/* 「다음 계절」 전에 데려온 판의 맨 위 한 줄 */
.ap .nudge { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; background: #3a2a14; border: 1px solid #c9a45a88; font-size: 13px; color: #f3e2b8; }
.ap .nudge span { flex: 1 1 200px; } .ap .nudge .btn { margin-left: auto; }
.ap .nudge .ndgs { flex: 1 1 100%; display: flex; flex-wrap: wrap; gap: 6px; }
.ap .nudge .ndg { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 3px; border-radius: 999px; border: 1px solid #c9a45a; background: #241a0e; color: #f3e2b8; font: inherit; font-size: 13px; cursor: var(--cur-ptr, pointer); }
.ap .nudge .ndf { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; }
/* 카드 상자 — 청동·옻칠 나무 테 (ui/frame-panel.png · 싸움판 위 카드와 한 벌). 겹 클래스로 뒤에 오는 판별 CSS 보다 앞선다 */
.ap.ap :is(.acard, .ncard, .fcard, .hrow, .nacts, .askc, .trade, .splitp, .paths, .warc, .fall, .acct, .exp, .wed, .scouthd, .hands) {
  border: 11px solid transparent; border-image: url(__ART__ui/frame-panel.png?v=3) 118 / 11px stretch; border-radius: 0; background-clip: padding-box; }
.ap.ap :is(.acard.fresh) { box-shadow: none; filter: drop-shadow(0 0 6px #7aa83aaa); }
.ap.ap .hrow.ruler { filter: drop-shadow(0 0 5px #c9a45a88); }
@media (max-width: 420px) { .ap.ap :is(.acard, .ncard, .fcard, .hrow, .nacts, .askc, .trade, .splitp, .paths, .warc, .fall, .acct, .exp, .wed, .scouthd, .hands) { border-width: 9px; border-image-width: 9px; } }
/* 드는 값 — 붉은 ▼ · 물건 그림 · 수 */
.ap .cost { display: inline-flex; align-items: center; gap: 4px; margin-left: 4px; vertical-align: middle; flex-wrap: wrap; }
.ap .cost small { font-size: 11px; color: var(--mute); margin-right: 1px; }
.ap .cost .cg { display: inline-flex; align-items: center; gap: 1px; padding: 0 6px 0 3px; border-radius: 999px; background: #3a1410d0; border: 1px solid #c8503a99; color: #ffd0c0; font-size: 12.5px; font-weight: 700; line-height: 1.5; font-variant-numeric: tabular-nums; }
.ap .cost .cg i { font-style: normal; font-size: 9px; color: #ff6a4a; margin-right: 1px; }
.ap .whenc { display: inline-flex; align-items: center; margin-left: 4px; vertical-align: middle; } .ap .whenc b { padding: 0 7px 0 5px; border-radius: 999px; background: #1e2a3ad0; border: 1px solid #7aa0d099; color: #d6e6ff; font-size: 12.5px; font-weight: 700; line-height: 1.5; white-space: nowrap; }
/* 재해 세기 — 붉은 칸 셋 가운데 켜진 수 (형 11-05) */
.ap .sevp { display: inline-flex; gap: 2px; margin-left: 8px; vertical-align: middle; font-style: normal; } .ap .sevp u { width: 9px; height: 14px; border-radius: 2px; background: #ffffff22; border: 1px solid #ffffff33; } .ap .sevp u.on { background: #e0503a; border-color: #ff9a7a; box-shadow: 0 0 6px #ff5a3a88; } .ap .sevp.s3 u.on { background: #ff2a1a; animation: sevpulse .8s ease-in-out infinite alternate; } @keyframes sevpulse { to { box-shadow: 0 0 10px #ff3a1acc; } }
.ap .cost .cgi { width: 16px; height: 16px; object-fit: contain; }
.ap b > .cgi.cgf { width: 22px; height: 22px; margin: -2px 2px -2px 0; border-radius: 50%; object-fit: cover; object-position: center top; object-view-box: inset(2% 20% 38% 20%); } /* 얼굴 쪽만 크게: 초상 온 장은 이 크기에서 어깨만 보였다 */ .ap b > .cgi.cgf + .cgf { margin-left: -7px; box-shadow: -1px 0 0 1px #17110c; }
.ap .gk { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; } .ap .gk .cgi { width: 1.35em; height: 1.35em; object-fit: contain; } .ap .chk input:disabled { pointer-events: none; }
.ap .btn.pri .cost .cg { background: #2a0e08e0; }
/* 드는 값은 금빛 중립 · 모자라서 못 하는 단추 안에서만 붉다 — 「드는 값」과 「안 된다」가 같은 붉은빛이라 할 수 있는 것도 망설였다 (위원회 11-04 UX ⑥) */
.ap .btn .cost .cg { background: #2a2016d8; border-color: #c9a45a88; color: #f3e6c8; } .ap .btn .cost .cg i { color: #e0b060; }
.ap .btn.pri .cost .cg { background: #1f170fe0; }
.ap .btn[aria-disabled="true"] .cost .cg { background: #3a1410d0; border-color: #c8503a99; color: #ffd0c0; } .ap .btn[aria-disabled="true"] .cost .cg i { color: #ff6a4a; }
/* 상단의 주문 쪽지 (위원회 11-04 림월드 ②) — 모을 물건 칸 · 다 모이면 금빛 */
.ap .wishc { margin: 4px 0 10px; padding: 8px 10px; border-radius: 12px; border: 1px dashed #c9a45a88; background: #221a12; }
.ap .wishc.ready { border-style: solid; border-color: #e8c15a; box-shadow: 0 0 0 1px #e8c15a55 inset, 0 0 12px #e8c15a44; }
.ap .wishgs { display: flex; flex-wrap: wrap; gap: 8px; }
.ap .wishg { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: #f3e6c8; }
.ap .wishg i { font-style: normal; letter-spacing: 1px; color: #8a7a5a; font-size: 11px; } .ap .wishg.ok i { color: #e8c15a; }
.ap .wishp { margin-top: 6px; font-size: 13px; color: #ffe2a0; display: flex; align-items: center; gap: 4px; }
.ap .wishc .wki, .ap h3 .wki { width: 26px; height: 26px; object-fit: contain; flex: none; }
/* 곳간을 부을 곳 (wonders.ts · 위원회 11-08 ⑦) — 큰 공사 넷은 두 줄 격자 · 그림 위 비계 · 단 구슬 · 다 서면 금빛 테 · 큰 잔치는 갈래마다 그림과 % */
.ap .palrow { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 48px; margin: 6px 0; padding: 6px 10px; border-radius: 12px; border: 1px solid #c9a45a; background: #261d12; color: #f3e6c8; font: inherit; font-size: 14px; cursor: var(--cur-ptr, pointer); }
.ap .palrow .wki { width: 32px; height: 32px; object-fit: contain; flex: none; }
.ap .palrow span { flex: 1; text-align: left; }
.ap .palrow b { padding: 6px 10px; border-radius: 10px; background: #8d6626; color: #fff4dc; }
.ap .wgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 4px 0 10px; }
.ap .wcard { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 6px; border-radius: 12px; border: 1px solid #5a4630; background: #1f1810; text-align: center; min-width: 0; }
.ap .wcard.building { border-color: #c9a45a; background: #261d12; }
.ap .wcard.ours { border-color: #e8c15a; box-shadow: 0 0 0 1px #e8c15a55 inset, 0 0 12px #e8c15a44; background: linear-gradient(#2c2212b8, #2c2212e6), var(--wsc, none) center/cover, #2c2212; } /* 완공 장면이 뒤에 비친다 (11-11) */
.ap .wcard.theirs { opacity: .62; filter: saturate(.6); }
.ap .wcard .wpic { position: relative; width: 64px; height: 64px; }
.ap .wcard .wimg { width: 64px; height: 64px; object-fit: contain; }
.ap .wcard:not(.ours):not(.building) .wimg { filter: grayscale(.7) brightness(.8); }
.ap .wcard .wscaf { position: absolute; inset: -4px; width: 72px; height: 72px; object-fit: contain; opacity: .85; pointer-events: none; }
.ap .wcard .wname { font-size: 13.5px; color: #f3e6c8; line-height: 1.2; }
.ap .wcard .wgfx { font-size: 12px; color: #9fd18b; }
.ap .wcard .wpips { display: inline-flex; gap: 4px; margin: 2px 0; font-style: normal; }
.ap .wcard .wpips u { width: 10px; height: 10px; border-radius: 50%; border: 1px solid #c9a45a99; background: #2a2016; text-decoration: none; }
.ap .wcard .wpips u.on { background: #e8c15a; border-color: #ffe08a; box-shadow: 0 0 6px #e8c15a88; }
.ap .wcard .wpips u.go { background: #6a5420; animation: wgpulse 1.2s ease-in-out infinite alternate; }
@keyframes wgpulse { from { opacity: .45; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ap .wcard .wpips u.go { animation: none; } }
.ap .wcard .btn { width: 100%; min-height: 40px; font-size: 13px; padding: 4px 6px; display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 2px 4px; }
.ap .wcard .btn .cost { display: inline-flex; flex-wrap: nowrap; gap: 2px; }
.ap .wcard .btn .cost .cg { font-size: 12px; padding: 0 4px; }
.ap .wcard .btn .cost .cgi { width: 16px; height: 16px; }
.ap .wcard .wbusy { font-size: 12.5px; color: #ffe2a0; }
.ap .wcard .wdone { font-size: 13px; color: #ffe08a; font-weight: 700; }
.ap .wcard .wby, .ap .wcard .wgrv b { display: inline-flex; align-items: center; gap: 3px; font-size: 12px; color: #f3e6c8; font-weight: 400; }
.ap .wcard .wgrv { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.ap .wcard .wem { width: 18px; height: 18px; object-fit: contain; }
.ap .wfeast { display: flex; flex-direction: column; gap: 8px; margin: 4px 0 10px; padding: 8px 10px; border-radius: 12px; border: 1px dashed #c9a45a88; background: linear-gradient(#221a12c8, #221a12ee), var(--wsc, none) center/cover, #221a12; } /* 잔치 마당 장면이 뒤에 (11-11) */
.ap .wfeast.on { border-style: solid; border-color: #e8c15a; box-shadow: 0 0 12px #e8c15a44; }
.ap .wfeast .fodds { display: flex; gap: 8px; justify-content: space-around; }
.ap .wfeast .fodd { display: inline-flex; align-items: center; gap: 4px; font-size: 16px; color: #ffe2a0; }
.ap .wfeast .fodd .cgi { width: 30px; height: 30px; object-fit: contain; }
.ap .wfeast .btn { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.ap .limwhy[aria-disabled="true"] { opacity: 1; cursor: var(--cur-ptr, pointer); }
.ap .limwhy { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; margin-left: 4px; padding: 0; border-radius: 50%; border: 1px solid #c8503a99; background: #3a1410d0; vertical-align: middle; } .ap .limwhy .cgi { width: 18px; height: 18px; object-fit: contain; }
.ap .hback { margin: 0 0 6px; }
/* 정찰 고정 📌 */
.ap .srow { display: flex; align-items: stretch; gap: 4px; } .ap .srow > .row { flex: 1; min-width: 0; }
.ap .srow .pin { flex: none; width: 40px; border-radius: 8px; border: 1px solid #5a4630; background: #1f1810; font-size: 16px; filter: grayscale(1) opacity(.45); cursor: var(--cur-ptr, pointer); }
.ap .srow .pin.on { filter: none; border-color: #e0b04a; background: #3a2c14; box-shadow: 0 0 8px #e0b04a66; }
/* 보낼 사람 줄 — 얼굴 밑에 맡은 일 · 쉬는 이는 「쉰다」 */
.ap .hands .hf > span { display: inline-flex; flex-direction: column; align-items: center; gap: 1px; vertical-align: top; }
.ap .hands .hf > span small { font-size: 12px; line-height: 1.15; max-width: 76px; text-align: center; color: #9fd18b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .hands .hf > span.used small { color: #e8c88a; }
/* 누가 가나 — 다른 일을 맡은 이 */
.ap .wg.off { opacity: .55; filter: grayscale(.6); cursor: var(--cur-def, default); } .ap .wg .busyw { font-style: normal; font-size: 11px; color: #e8a08a; }
/* 군대의 힘 — 그림 칩 넷 (군사 · 무장 · 장수 · 사기) · 눌러 두면 말 (data-tip) */
.ap .pchips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px; }
.ap .pch { position: relative; display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px 1px 3px; border-radius: 999px; background: #2a2016; border: 1px solid #5a4630; font-size: 12.5px; color: #efe3c6; }
.ap .pch .pchi { width: 20px; height: 20px; object-fit: contain; } .ap .pch b { font-variant-numeric: tabular-nums; }
.ap .pch .pchf { width: 22px; height: 22px; border-radius: 50%; object-fit: cover; border: 1px solid #c9a45a; }
.ap .pch > i { font-style: normal; font-size: 11px; color: #ffd27a; } .ap .pch.bad > i { color: #ff8a6a; }
.ap .pch.good { border-color: #9fd18b; background: #1e2a16; } .ap .pch.bad { border-color: #c8603a; background: #2e1a12; }
.ap .pch .pmb { width: 34px; height: 6px; border-radius: 3px; background: #0e0b08; overflow: hidden; box-shadow: inset 0 1px 2px #000c; }
.ap .pch .pmb i { display: block; height: 100%; background: linear-gradient(90deg, #a87a2a, #f6d27a); } .ap .pch.bad .pmb i { background: linear-gradient(90deg, #8a2a1a, #e0583c); } .ap .pch.good .pmb i { background: linear-gradient(90deg, #3f8f3a, #b6f09a); }
/* 판에 들어갈 때 가림막 — 첫 스플래시와 한 벌 (문장 · 단청 막대) */
.ap .loadcov { position: fixed; inset: 0; z-index: 9998; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px;
  background: radial-gradient(ellipse at 50% 42%, #2a2218 0, #14110d 55%, #0a0907 100%); transition: opacity .5s ease, visibility .5s; }
.ap .loadcov.out { opacity: 0; visibility: hidden; }
.ap .loadcov > img { height: min(30vh, 200px); width: auto; filter: drop-shadow(0 0 18px #f0c86a77); } /* 세로로 긴 동검 — 높이 기준 (첫 스플래시와 같은 그림) */
/* 가운데 한 줄 — 도움말 · 옛 기록 (loadtips.ts · 형 11-03) */
.ap .loadcov .sptip, #splash .sptip { box-sizing: border-box; width: min(88vw, 460px); min-height: 3.2em; margin: 0; padding: 0 4px; text-align: center; font: 15.5px/1.6 'Gowun Batang', serif; color: #f3e2b8; text-shadow: 0 2px 8px #000; word-break: keep-all; }
.ap .loadcov .sptip .tipk, #splash .sptip .tipk { display: block; margin-bottom: 4px; font: 700 11.5px/1.2 sans-serif; letter-spacing: .14em; color: #c9a45a; }
.ap .loadcov .sptip .tips { display: block; margin-top: 4px; font: 12px/1.3 sans-serif; color: #a8987a; }
.ap .loadcov .lbar { width: min(66vw, 340px); height: 20px; padding: 3px; box-sizing: content-box; border-radius: 3px; background: linear-gradient(#0b0806, #1a120c);
  box-shadow: inset 0 1px 3px #000, 0 0 0 1px #c9a45a, 0 0 0 3px #2a1c0e, 0 0 0 4px #8a6a3a, 0 6px 16px #000a; }
.ap .loadcov .lbar i { display: block; height: 100%; width: 0; background: url(__ART__ui/dancheong-tile.jpg) 0 50% / auto 100% repeat-x;
  box-shadow: 0 0 10px #ffd27a55, inset -2px 0 0 #fff4c8aa; transition: width .3s cubic-bezier(.3, .8, .4, 1); }
/* 위 띠 수가 바뀔 때 — 수가 fxBumpScale 에서 제 크기로 톡(fxBumpMs) · 곁에 +/− 가 fxPopRisePx 떠오르며 fxPopMs 에 사라진다 (12-01 ⑤ · 값은 params realm.fx*)
   여러 자원이 한꺼번에 바뀌면 --fxd 만큼 늦게 (fxStaggerMs 씩 엇갈림) */
.ap .top .stat { position: relative; }
.ap .top .stat.bump b { animation: statbump var(--fx-bump, 200ms) cubic-bezier(.3, 1.4, .5, 1) var(--fxd, 0ms); }
.ap .top .stat.dent b { animation: statdent var(--fx-bump, 200ms) ease-out var(--fxd, 0ms); }
@keyframes statbump { 0% { transform: scale(var(--fx-bs, 1.15)); color: #b6f09a; } 100% { transform: scale(1); } }
@keyframes statdent { 0% { transform: scale(var(--fx-bs, 1.15)); color: #ff8a6a; } 100% { transform: scale(1); } }
/* 늘면 초록 · 줄면 붉게 — 수 바로 아래에서 떠올라 수 자리에서 사라진다(위 띠가 화면 맨 위라 위로 더 가면 화면 밖 · 형 10-23: "감소 숫자가 … 없어져 버렸어") */
.ap .top .tr { overflow-x: clip; overflow-y: visible; }
.ap .top .dpop { position: absolute; left: 60%; top: 50%; font-style: normal; font-size: 13px; font-weight: 900; pointer-events: none; white-space: nowrap;
  text-shadow: 0 1px 2px #000, 0 0 6px #000, 0 0 2px #000; z-index: 5; }
.ap .top .dpop.down { color: #ff7a5a; animation: fxrise var(--fx-pop, 700ms) linear both; }
.ap .top .dpop.up { color: #9ff07a; animation: fxrise var(--fx-pop, 700ms) linear both; }
@keyframes fxrise { 0% { opacity: 0; transform: translate(-50%, calc(-50% + 22px)) scale(1.25); } 12% { opacity: 1; } 50% { opacity: 1; } 90% { opacity: 0; } 100% { opacity: 0; transform: translate(-50%, calc(-50% + 22px - var(--fx-rise, 24px))) scale(1); } }
/* 다음 달 — 밀려 나가는 옛 날짜 (app.rollDate · WAAPI 가 움직인다) */
.ap .top .tl { position: relative; }
.ap .top .tl .fx-dgo { position: absolute; font-style: normal; font-weight: 700; font-family: var(--serif); pointer-events: none; white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .ap .top .stat b, .ap .top .dpop { animation: none !important; } }
/* 눌린 채인데 ✓ 가 없던 것들 — 모서리에 금빛 ✓ (12-01 ⑤ · 기억 wwe: 눌린 채 = 금빛 + ✓ · .btn.on · .nrb.on 은 원래 있다) */
.ap .row.on, .ap .row.prs, .ap .hw.on, .ap .cardc .copt.on, .ap .cjpk.on, .ap .pal2-auto.on, .ap .tvgo.on { position: relative; }
.ap .row.on::after, .ap .row.prs::after, .ap .hw.on::after, .ap .cardc .copt.on::after, .ap .cjpk.on::after, .ap .tvgo.on::after {
  content: "✓"; position: absolute; right: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #ffd98a; color: #2a1a08;
  font-size: 11px; font-weight: 900; line-height: 16px; text-align: center; box-shadow: 0 1px 3px #000a; pointer-events: none; }
.ap .pal2-auto.on::before { content: "✓"; color: #ffe08a; font-weight: 900; }
/* 백성 배치 — 모아 둔 백성 통 · 고을 카드마다 −/+ */
.ap .plpool { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 6px 0 8px; padding: 10px 14px; border-radius: 10px;
  background: linear-gradient(#2a2216f2, #1c160ef2); border: 1px solid #6a5434; box-shadow: 0 4px 12px #0008; }
.ap .plpool > span { color: var(--mute); font-size: 13px; } .ap .plpool > b { font-size: 22px; color: #e8dcc4; font-variant-numeric: tabular-nums; }
.ap .plpool > small { flex: 1 1 100%; color: var(--mute); font-size: 12px; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.ap .plpool.full { border-color: #e0b04a; box-shadow: 0 0 0 1px #e0b04a66, 0 0 16px #e0b04a44; } .ap .plpool.full > b { color: #ffd27a; animation: plpulse 1.2s ease-in-out infinite alternate; }
@keyframes plpulse { from { opacity: .75; } to { opacity: 1; } }
.ap .plcard { margin: 0 0 8px; padding: 9px 10px; border-radius: 10px; background: #1f1a14; border: 1px solid #3a3024; transition: border-color .2s, background .2s; }
/* 이번 계절 할 일 — 다음 계절 단추 위 */
.ap .todo { position: absolute; right: 14px; bottom: calc(var(--tabh) + 78px); z-index: 6; max-width: min(78vw, 360px); }
/* 12-24 영어 「This month · Raise soldiers under Draft (Auto-draft)」 가 두 줄로 꺾여 고을 둘레 단추를 덮었다 → 영어만 폭을 넓혀 한 줄로 */
:root:lang(en) .ap .todo { max-width: min(78vw, 450px); }
.ap .todo:empty { display: none; }
.ap .todochip { padding: 8px 14px; border-radius: 999px; border: 1px solid #e0b860; background: #2a1f10f0; color: #ffe6b0; font: inherit; font-size: 13.5px; font-weight: 700; text-align: left; cursor: var(--cur-ptr, pointer); box-shadow: 0 4px 14px #000a; }
/* 금빛 숨 — 어두운 그림자(::before)가 옅어지며 금빛(::after)이 짙어진다. box-shadow 를 직접 움직이면 GPU 로 못 가,
   이 칩 하나 때문에 지도의 모든 움직임이 매 프레임 메인 스레드에서 다시 그려졌다 (형 10-31 "멀리 보면 버벅" · tools/realm-zoomperf.ts) */
@media (prefers-reduced-motion: no-preference) {
  .ap .todochip { position: relative; box-shadow: none; }
  .ap .todochip::before, .ap .todochip::after { content: ''; position: absolute; inset: -1px; border-radius: inherit; pointer-events: none; animation: todoglow 1.6s ease-in-out infinite alternate; }
  .ap .todochip::before { box-shadow: 0 4px 14px #000a; animation-direction: alternate-reverse; }
  .ap .todochip::after { box-shadow: 0 0 16px #ffd27a99; opacity: 0; }
}
@keyframes todoglow { from { opacity: 0; } to { opacity: 1; } }
/* 잠긴 탭 · 새로 열린 탭 */
.ap .tabs button.locked { opacity: .38; cursor: var(--cur-def, default); }
.ap .tabs button.fresh { animation: tabfresh 1s ease-in-out 4 alternate; } @keyframes tabfresh { to { box-shadow: 0 0 18px #ffd27a; background: #4a3a18; } }
.ap .tabtoast { position: absolute; left: 50%; bottom: calc(76px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 60; display: flex; flex-direction: column; gap: 2px; max-width: min(92vw, 440px);
  padding: 9px 14px; border-radius: 12px; background: #2a1f10f2; border: 1px solid #e0b860; box-shadow: 0 6px 20px #000a; cursor: var(--cur-ptr, pointer); animation: updin .35s ease-out both; }
.ap.sheet-open .tabtoast, .ap:has(.nring) .tabtoast { display: none; } /* 옆 판을 열면 숨는다 — 값과 병졸 수를 덮었다 (12-26) */
.ap .tabtoast b { color: #ffd27a; } .ap .tabtoast span { color: #e8dcc0; font-size: 13.5px; }
/* 사신의 청 그림 */
.ap img.aic { width: 26px; height: 26px; vertical-align: middle; margin-right: 4px; object-fit: contain; } .ap img.aic.big { width: 40px; height: 40px; }
/* 교환 — 깃발 둘과 화살표 */
.ap .tflow { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 6px 0 8px; }
.ap .tflow .tfs { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 64px; } .ap .tflow .tfs small { font-size: 12px; color: var(--mute); }
.ap .tflow .tfl { width: 48px; height: 48px; }
.ap .tflow .tfa { flex: 1; display: flex; flex-direction: column; align-items: center; } .ap .tflow .tfa i { font-style: normal; font-size: 30px; line-height: 1; color: #f0d090; }
.ap .tflow .tfa.r i { color: #ffb070; } .ap .tflow .tfa.l i { color: #9fd18b; } .ap .tflow .tfa small { font-size: 12px; color: #e8dcc0; }
/* 앱으로 설치 카드 */
.ap .instc { margin: 10px auto; max-width: 420px; padding: 10px 12px; border-radius: 12px; border: 1px solid #c9a45a; background: #1f1710ee; text-align: left; }
/* 첫 화면에선 위쪽에 뜨는 알림 — 단추 줄을 밀어내지 않는다 · ✕ 로 끈다 (형 10-28) */
.ap .front.title .instc { position: fixed; z-index: 30; left: 50%; top: calc(10px + env(safe-area-inset-top)); transform: translateX(-50%); width: min(92vw, 460px); max-width: none; margin: 0; box-sizing: border-box;
  padding-right: 40px; box-shadow: 0 8px 26px #000c; animation: instdrop .45s ease-out both; }
@keyframes instdrop { from { opacity: 0; transform: translate(-50%, -16px); } to { opacity: 1; transform: translate(-50%, 0); } }
.ap .instc .instx { position: absolute; right: 6px; top: 6px; width: 30px; height: 30px; border: 0; border-radius: 50%; background: #0006; color: #e8dcc0; font: inherit; font-size: 15px; cursor: var(--cur-ptr, pointer); }
.ap .instc > b { color: #f3d48a; } .ap .instc p { margin: 6px 0; font-size: 13.5px; line-height: 1.5; color: #e8dcc0; }
.ap .instc .instr { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; } .ap .instc .chk { font-size: 13px; color: #cfc6b4; margin-right: auto; }
/* 침략 알림 — 붉게 */
.ap .cere.invade { background: #0b0605; }
/* 그림은 또렷하게 — 글자 자리만 아래를 어둡게 (형 10-25: "정말 침략당하는 이미지로") */
.ap .cere.invade .cbg { opacity: .92; filter: saturate(1.05) contrast(1.05); }
.ap .cere.invade::after { content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none; background: linear-gradient(#0000 35%, #0b0605cc 72%, #0b0605f0); }
.ap .cere.invade .cw { position: relative; z-index: 2; }
.ap .cere.invade .ifx { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
/* 침략 — 불티가 피어오른다 */
.ap .cere.invade .emb { position: absolute; left: var(--x); bottom: -10px; width: var(--s); height: var(--s); border-radius: 50%; background: #ffb050; box-shadow: 0 0 8px #ff7a20, 0 0 16px #ff5a10; animation: iemb var(--d) linear var(--t) infinite; }
@keyframes iemb { 0% { transform: translate(0, 0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--w), -95vh); opacity: 0; } }
/* 공성 — 화살이 성벽 쪽으로 쏟아진다 · 처음 한 번 흔들린다 */
.ap .cere.invade.k-siege { animation: ishake .5s ease-out .15s both; }
/* 화면 가득 흔들 때는 먼저 6% 키운 채로 흔든다 — 그냥 밀면 가장자리가 안으로 들어와 뒤의 지도가 비친다 (형 10-26) */ @keyframes ishake { 0%, 100% { transform: none; } 8%, 92% { transform: scale(1.06); } 25% { transform: scale(1.06) translate(-6px, 3px); } 42% { transform: scale(1.06) translate(5px, -4px); } 60% { transform: scale(1.06) translate(-3px, 2px); } 78% { transform: scale(1.06) translate(2px, -1px); } }
.ap .cere.invade .iarw { position: absolute; left: var(--x); top: -12%; width: 46px; transform: rotate(118deg); opacity: 0; animation: iarw var(--d) ease-in var(--t) 3 both; }
@keyframes iarw { 0% { transform: translate(0, 0) rotate(118deg); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(-30vw, 70vh) rotate(118deg); opacity: 0; } }
.ap .cere.invade .idust { position: absolute; left: 50%; bottom: 18%; width: 60%; transform: translateX(-50%); opacity: 0; animation: idust 1.4s ease-out .9s both; }
.ap .cere.invade .idust.c { bottom: 40%; width: 46%; animation-delay: .75s; }
@keyframes idust { 0% { opacity: 0; transform: translateX(-50%) scale(.6); } 30% { opacity: .75; } 100% { opacity: 0; transform: translateX(-50%) scale(1.3); } }
/* 조우 — 우리 깃발과 적 깃발이 양쪽에서 달려와 맞부딪힌다 */
.ap .cere.invade .iflag { position: absolute; top: 26%; width: 92px; height: 120px; background: var(--fc); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%); display: flex; align-items: flex-start; justify-content: center; padding-top: 18px; box-sizing: border-box; box-shadow: inset 0 0 0 3px #0005; }
.ap .cere.invade .iflag img { width: 52px; height: 52px; filter: drop-shadow(0 2px 3px #000a); }
.ap .cere.invade .iflag.l { left: 50%; animation: iflagl .8s cubic-bezier(.3, 1.4, .5, 1) .15s both; } .ap .cere.invade .iflag.r { right: 50%; animation: iflagr .8s cubic-bezier(.3, 1.4, .5, 1) .15s both; }
@keyframes iflagl { 0% { transform: translateX(-60vw) rotate(-8deg); } 100% { transform: translateX(-112%) rotate(-4deg); } }
@keyframes iflagr { 0% { transform: translateX(60vw) rotate(8deg); } 100% { transform: translateX(112%) rotate(4deg); } }
/* 기습 — 어둠이 가장자리에서 조여 온다 */
.ap .cere.invade .idark { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, #0000 30%, #000c 80%); animation: idark 2.4s ease-in-out infinite alternate; }
@keyframes idark { from { opacity: .55; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ap .cere.invade, .ap .cere.invade .emb, .ap .cere.invade .iarw, .ap .cere.invade .iflag, .ap .cere.invade .idark, .ap .cere.invade .idust { animation: none !important; } .ap .cere.invade .emb, .ap .cere.invade .iarw, .ap .cere.invade .idust { display: none; } }
.ap .cere.invade .cw > b { color: #ffb4a4; text-shadow: 0 0 22px #e04a3a, 0 3px 6px #000; }
.ap .cere.invade .iem { width: 40px; height: 40px; vertical-align: middle; margin-right: 6px; }
/* 정찰 칸 — 보내기와 고정을 떼어 놓는다 (형 10-24) */
.ap .scoutbox { display: flex; flex-direction: column; gap: 10px; margin: 6px 0; } .ap .scoutbox .keepbtn { align-self: flex-start; margin-top: 4px; }
.ap .plcard.off { opacity: .55; } .ap .plcard.off p { margin: 4px 0 0; font-size: 12.5px; }
.ap .plcard.up { border-color: #6fae5a; background: #1c2416; } .ap .plcard.down { border-color: #b8784a; background: #261c14; }
.ap .plch { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; } .ap .plch b { font-size: 15px; }
/* 글·값·칩이 많은 넓은 단추 — 폰 폭에서 줄을 바꿔 다 보이게 (형 11-05 사로 도읍 개척단 단추가 왼쪽에서 잘리고 칩이 삐져나갔다) */
.ap .btn.wrapb { flex-wrap: wrap; white-space: normal; justify-content: center; row-gap: 4px; height: auto; min-height: 44px; text-align: center; }
.ap .pltag { font-size: 11.5px; padding: 1px 7px; border-radius: 999px; } .ap .pltag.rv { background: #183048; color: #a8d4ff; border: 1px solid #3a6a9a; } .ap .pltag.hl { background: #2e2618; color: #d8c090; border: 1px solid #6a5a3a; }
/* 고을 카드의 땅의 결 — 잘 나는 것은 금빛 · 덜 나는 것은 잿빛 (형 11-05) */
.ap .soilrow { display: flex; flex-wrap: wrap; gap: 4px; } .ap .soil { display: inline-flex; align-items: center; gap: 2px; font-style: normal; padding: 0 7px 0 3px; border-radius: 9px; font-size: 12.5px; }
.ap .soil.up { background: #3a2a10; color: #ffe2a0; border: 1px solid #c8a050; } .ap .soil.dn { background: #26221c; color: #b8b0a0; border: 1px solid #4a4438; }
.ap .soil u { text-decoration: none; font-weight: 800; margin-left: 2px; }
.ap .pltag.bd { background: #3a1a14; color: #ffc8b0; border: 1px solid #a04a30; display: inline-flex; align-items: center; gap: 3px; flex-wrap: wrap; } .ap .pltag .plem { width: 16px; height: 16px; object-fit: contain; }
.ap .pltag.go { background: #3a2a14; color: #fbe8c8; border: 1px solid #e0b070; display: inline-flex; align-items: center; gap: 3px; }
/* 우리 도읍 카드 — 우리 땅 파랑 테 · 별 (형 10-31: "우리 도읍은 확실하게 표시" · 금빛 테는 노란 나라와 헷갈렸다) */
/* 도읍 카드 — .cap(능력 칸 92px 세로)과 이름이 겹쳐 좁게 꺾였다 (형 11-01) */ .ap .plcard.plcap { border: 2px solid #4a8ae0; background: #142236; box-shadow: 0 0 10px #4a8ae044; } .ap .plcard.plcap .star { color: #ffd76a; font-style: normal; margin-right: 3px; }
.ap .plrow { display: flex; align-items: center; gap: 8px; } .ap .plrow > .btn { flex: none; min-width: 54px; font-variant-numeric: tabular-nums; }
.ap .plmid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; } .ap .plmid > b { font-size: 15px; font-variant-numeric: tabular-nums; }
.ap .plmid > b i { font-style: normal; font-size: 12.5px; color: #9fd18b; } .ap .plcard.down .plmid > b i { color: #f0a070; }
.ap .plmid > small { font-size: 12px; color: var(--mute); display: flex; align-items: center; flex-wrap: wrap; gap: 2px; } .ap .plmid > small small { opacity: .7; font-size: 11px; }
.ap .plmid .gic { width: 18px; height: 18px; object-fit: contain; vertical-align: -4px; margin: 0 1px; }
.ap .plbar { display: block; height: 6px; border-radius: 3px; background: #0e0b08; box-shadow: inset 0 1px 2px #000c; overflow: hidden; }
.ap .plbar i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #8a6a2a, #e0b04a); transition: width .2s; }
.ap .plfoot { position: sticky; bottom: 0; padding: 8px 0; background: linear-gradient(#0000, var(--bg, #14110d) 30%); }
/* 이끌 장수 — 얼굴과 이름 (출정 단추 줄과 따로) */
.ap .leadrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #4a3a28; }
.ap .leadrow > .mute { flex: 1 1 100%; font-size: 12px; }
.ap .btn.lead { gap: 6px; padding-left: 4px; }
.ap .btn.lead .lf { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 2px solid #c9a45a; }
.ap .btn.lead span { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2; } .ap .btn.lead small { font-size: 11px; opacity: .8; }
.ap .banner .txw { flex: 1 1 auto; min-width: 0; }
.ap .tabs button { min-width: 0; } .ap .tabs button span { white-space: nowrap; }
@media (max-width: 420px) { .ap .tabs button img.tic { width: 28px; height: 28px; } .ap .tabs button { font-size: 11.5px; } }
`

/**
 * 계절 입자 — 봄 꽃잎 · 여름 장맛비 · 가을 잎 · 겨울 눈이 지도 위로 흩날린다 (그림 realm/fx · 제미나이)
 * 지도를 가리지 않게 성기고 옅게. 누르기는 지나간다. 움직임을 줄이라는 기기에선 안 띄운다.
 * __ART__ 는 app.ts 가 바꿔 넣는다.
 */
export const SEASONP_CSS = `
.ap .seasonp { position: absolute; left: 0; right: 0; top: calc(var(--toph) + var(--legh)); bottom: var(--tabh); pointer-events: none; overflow: hidden; z-index: 5; /* 지도 속 가장 높은 것(이름표 5)보다 뒤에 와 그 위로 — 눈이 도읍 뒤에 가려지지 않게 (형 10-23) · 첫 화면은 지도 층 안에 있어 묶으면 안 된다 */
  --sz: 22px; --sp: 1s; --op: .8; }
.ap.choosing .seasonp, .ap.war-open .seasonp, .ap:has(.nightov) .seasonp, html.duel-open .ap .seasonp { display: none; } /* 밤 판·싸움 창 밑에서는 쉬게 — 화면 일을 나눠 쓴다 */
/* 폰(손가락 화면): 입자 36개 × 움직임 셋이 그래픽 층을 36장 먹는다 — 셋에 하나만, 돌기는 빼고, 그래픽이 보통 아래로 내려가면 아예 끈다 (형 11-11: "눈 비 꽃잎이 렉을 만드나? 프레임드랍 너무 싫다") */
@media (pointer: coarse) {
  .ap .seasonp i:not(:nth-child(3n)) { display: none; }
  .ap .seasonp i { animation: spfall calc(var(--d) * var(--sp)) linear calc(var(--t) * var(--sp)) infinite, spsway calc(var(--d) * var(--sp) * .22) ease-in-out calc(var(--t) * var(--sp)) infinite alternate; will-change: translate; }
  .ap.q-mid .seasonp, .ap.q-low .seasonp { display: none; }
}
/* 입자 하나하나 — 자리 --x · 크기 --z · 빠르기 --d · 시작 --t · 흔들림 --w · 띠의 칸 --c 는 app.ts(seasonParticles)가 준다.
   그림은 덩어리에서 낱낱이 잘라 낸 여덟 칸 띠 (tools/particle-strip.mjs — 형: "뭉탱이로 내리고 … 개별적으로 흩날려야") */
.ap .seasonp i { position: absolute; top: -48px; left: var(--x); width: calc(var(--z) * var(--sz)); aspect-ratio: 1; opacity: var(--op);
  background: 0 0 / 800% 100% no-repeat; background-position-x: calc(var(--c) * 100% / 7);
  /* 떨어지기(아래로 고르게) · 흔들기(좌우로 부드럽게 오가기) · 돌기를 따로 — 한 줄에 꺾어 넣으면 꺾일 때마다 툭툭 끊겼다 (형 10-23: "프레임 너무 안 좋아 보이고 버벅거리는데") */
  animation: spfall calc(var(--d) * var(--sp)) linear calc(var(--t) * var(--sp)) infinite,
    spsway calc(var(--d) * var(--sp) * .22) ease-in-out calc(var(--t) * var(--sp)) infinite alternate,
    spspin calc(var(--d) * var(--sp) * .45) ease-in-out calc(var(--t) * var(--sp)) infinite alternate;
  will-change: translate, transform, rotate; backface-visibility: hidden; }
/* 봄 꽃비는 작고 성기게 — 셋에 하나만 (형 10-23: "너무 크고 너무 많이 내려. 좀 적당히") */
.ap .seasonp[data-s="spring"] { --sz: 12px; --op: .7; --sp: 1.25s; } .ap .seasonp[data-s="spring"] i { background-image: url(__ART__fx/petals-strip.png); }
.ap .seasonp[data-s="spring"] i:not(:nth-child(3n)) { display: none; }
.ap .seasonp[data-s="autumn"] { --sz: 20px; --sp: 1.1s; --op: .8; } .ap .seasonp[data-s="autumn"] i { background-image: url(__ART__fx/leaves-strip.png); }
.ap .seasonp[data-s="autumn"] i:not(:nth-child(3n)) { display: none; } /* 낙엽도 셋에 하나 · 작게 (형 10-23: "가을 낙엽도 너무 많아") */
/* 눈 — 대부분 결정 없는 작은 송이(둥근 점), 넷에 하나만 결정. 희어서 밝은 땅에 묻히니 옅은 테두리 */
.ap .seasonp[data-s="winter"] { --sz: 18px; --sp: 1.3s; --op: .9; } .ap .seasonp[data-s="winter"] i { background-image: url(__ART__fx/snow-strip.png); animation-name: spfall, spsway; }
.ap .seasonp[data-s="winter"] i.o { width: calc(var(--z) * 9px); border-radius: 50%; background: radial-gradient(circle, #fff 0 48%, #fff0 74%); box-shadow: 0 0 2px 1px #52637f88; }
/* 여름 장맛비 — 빗줄기 하나하나가 빠르게 비스듬히 (그림자·어둡게는 그림에 구워 둠) */
.ap .seasonp[data-s="summer"] { --sz: 42px; --sp: .11s; --op: .75; } .ap .seasonp[data-s="summer"] i { background-image: url(__ART__fx/rain-strip.png); animation-name: sprain; }
@keyframes spfall { from { translate: 0 0; } to { translate: 0 calc(100vh + 96px); } }
@keyframes spsway { from { transform: translateX(calc(var(--w) * -1)); } to { transform: translateX(var(--w)); } }
@keyframes spspin { from { rotate: -50deg; } to { rotate: 170deg; } }
@keyframes sprain { from { transform: translate(0, 0); } to { transform: translate(-45vh, calc(100vh + 96px)); } }
@media (prefers-reduced-motion: reduce) { .ap .seasonp { display: none; } }
`

/** 계정 칸 · 갈라진 판 고르기 (docs/realm/SERVER.md) */
export const CLOUD_CSS = `
.ap .acct { padding: 10px 12px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); margin-bottom: 14px; }
.ap .acct p { margin: 4px 0; } .ap .btn.danger { color: #f0a090; border-color: #6a3a32; }
.ap .acctl { margin-top: 6px; } .ap .acctl .btn { padding: 4px 12px; }
.ap .cloudpick { position: absolute; inset: 0; z-index: 90; display: flex; align-items: center; justify-content: center; padding: 16px; background: #0b0d11e6; }
.ap .cloudpick > div { max-width: 520px; width: 100%; } .ap .cloudpick h3 { text-align: center; }
.ap .cloudpick .pickrow { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
.ap .cloudpick .pickc { display: flex; flex-direction: column; gap: 4px; align-items: center; padding: 16px 10px; border-radius: 14px; }
.ap .cloudpick .pickc b { font-family: var(--serif); font-size: 20px; color: var(--gold); } .ap .cloudpick .pickc small { color: var(--mute); }
`

/**
 * 손으로 만든 결 — 단추와 판을 그림(9칸 늘이기)으로 (형 2026-10-22: "버튼이나 ui 스타일도 생 css 같은 걸로 만든 거 같지 않게 … 이미지를 교묘히").
 * 그림: realm/ui/ — 어두운 쇠판(보조 단추) · 금빛 청동판(주 단추 · 다음 계절) · 옻칠 나무에 청동 테(시트·보고판). 제미나이 · tools/nine-slice.mjs
 * 그림의 가운데 기둥은 한 줄로 고르게 해 두어, 단추가 길어져도 무늬가 늘어나 보이지 않는다. __ART__ 는 app.ts 가 바꿔 넣는다.
 */
export const UI_CSS = `
.ap .btn { border-style: solid; border-color: transparent; border-width: 9px 12px; border-radius: 0; background: none;
  border-image: url(__ART__ui/btn-dark.png?v=2) 30 33 fill / 9px 12px stretch; padding: 3px 6px; color: #efe3c6; text-shadow: 0 1px 2px #000c;
  transition: filter .12s, transform .06s; }
@media (hover: hover) { .ap .btn:hover { filter: brightness(1.12); } } .ap .btn:active:not(:disabled) { transform: translateY(1px) scale(.96); filter: brightness(.9); transition-duration: .08s; }
.ap .btn:not(:active) { transition: filter .12s, transform .16s cubic-bezier(.3, 1.8, .5, 1); }
/* 금빛 판은 「누르면 나아가는 단추」(go)에만 — 골라 둔 것(on)은 쇠판에 금테와 ✓ (형: "선택한 적 없는데 선택되어 있는 버튼") */
.ap .btn.pri { border-image-source: url(__ART__ui/btn-gold.png?v=2); border-image-slice: 30 35 fill; color: #2a1606; font-weight: 700; text-shadow: 1px 1px 0 #f7dc9a; }
.ap .btn.on { box-shadow: 0 0 0 2px #e0bd78, 0 0 10px #e0bd7888; color: #ffe2a0; filter: none; }
.ap .btn.on::before { content: '✓ '; color: #ffd27a; }
/* 눌려 들어간 단추 — 이미 시킨 일 (정찰 · 고정). 금빛 테는 「여기 눌러」처럼 보였다 (형 10-27) */
.ap .btn.prs, .ap .row.prs, .ap .srow .pin.prs { background: linear-gradient(#140f0a, #241a12); border-color: #4a3a28; color: #cfe8b8; box-shadow: inset 0 3px 7px #000d, inset 0 -1px 0 #ffffff12; transform: translateY(1px); filter: none; }
.ap .btn.prs::before { content: '✓ '; color: #9fd18b; }
.ap .btn.ghost { color: #c9bea6; } /* filter(saturate·brightness)는 뺐다 — 폰에서 흐린 단추가 보라색이거나 아예 안 보였다 (형 10-28) */
.ap .btn:disabled, .ap .btn:disabled:hover, .ap .btn[aria-disabled="true"], .ap .btn[aria-disabled="true"]:hover { filter: grayscale(.7) brightness(.7); opacity: .6; transform: none; }
/* 못 하는 단추(noBtn · aria-disabled) — 예전 :disabled 꼴 그대로 흐리게. 누르면 까닭과 소리 (위원회 11-04 UX ④ · disabled 는 눌러도 아무 일 없었다) */
.ap button[aria-disabled="true"]:not(.btn):not(.nrb):not(.limwhy):not(.dfb.done) { opacity: .45; cursor: var(--cur-def, default); }
.ap .draftc.big .dbig button[aria-disabled="true"] { opacity: .45; }
.ap .draftc.big .dbig button.lk { opacity: 1; } .ap .draftc.big .dbig button.lk > img { opacity: .4; }
.ap .draftc.big .dbig button.lk { position: relative; } .ap .draftc.big .dbig button.lk small { max-width: 100%; text-align: center; color: #f0c878; white-space: normal; word-break: keep-all; line-height: 1.15; } .ap .draftc.big .dbig button.lk small img { position: absolute; right: 8px; top: 6px; width: 30px; height: 30px; object-fit: contain; }
/* 12-24 영어 「Needs Horse ranch」 가 타일(80px)보다 길어 옆으로 넘쳤다 → 영어만 두 줄로 */
:root:lang(en) .ap .draftc.big .dbig button.lk small { white-space: normal; line-height: 1.15; }
.ap .btn.sm { border-width: 7px 9px; border-image-width: 7px 9px; padding: 1px 4px; }
.ap .btn.wide { padding: 7px 8px; } .ap .btn.big { padding: 7px 18px; }
.ap .btn.pri.men { filter: hue-rotate(-28deg) saturate(1.25); } .ap .btn.pri.home, .ap .btn.pri.move { filter: saturate(.85); }
/* 다음 계절 — 큰 금빛 판 */
.ap .next { border-style: solid; border-color: transparent; border-width: 12px 16px; border-radius: 0; background: none; box-shadow: none;
  border-image: url(__ART__ui/btn-gold.png?v=2) 30 35 fill / 12px 16px stretch; padding: 4px 10px; color: #2a1606; text-shadow: 1px 1px 0 #f7dc9a;
  filter: drop-shadow(0 6px 12px #000b); }
/* 아래 판(시트) · 보고판 — 옻칠한 나무에 청동 테 */
.ap .sheet { border: 18px solid transparent; border-image: url(__ART__ui/panel.png?v=2) 64 fill / 18px stretch; background: none; border-radius: 0; padding: 0 2px 6px; }
.ap .mcard { border: 18px solid transparent; border-image: url(__ART__ui/panel.png?v=2) 64 fill / 18px stretch; background: none; border-radius: 0; padding: 4px; }
/* 위 띠 · 아래 탭 — 옻칠한 널판에 청동 띠 */
.ap .top { border: 0 solid transparent; border-width: 0 0 5px; border-image: url(__ART__ui/bar.png?v=1) 14 0 fill / 0 0 5px stretch; background: none; }
.ap .tabs { border: 0 solid transparent; border-width: 5px 0 0; border-image: url(__ART__ui/bar.png?v=1) 14 0 fill / 5px 0 0 stretch; background: none; }
/* 판 안의 카드 · 「이어 하기」 — 짙은 밤빛 판에 가는 청동 줄 · 모서리 징 */
.ap .acard, .ap .ncard:not(.pick), .ap .fcard, .ap .front .cont { border: 10px solid transparent; border-radius: 0; background: none;
  border-image: url(__ART__ui/card.png?v=1) 24 fill / 10px stretch; padding: 2px; }
/* 판 안의 작은 칸들 — 푸른 잿빛 대신 나무판에 어울리는 짙은 밤빛 · 청동빛 줄 */
.ap { --card: #2a1f16; --line: #4d3b26; }
/* 글씨 — 판 위에서 또렷하게 (형: "버튼이 까매서 글씨도 까매가지고 안보이는경우 · 글씨가 너무 얇아서 안보이는경우도")
   쇠판 단추는 늘 밝은 글씨, 금빛 판은 늘 짙은 글씨 · 단추 글씨는 굵게 */
.ap .btn, .ap .seg button, .ap .next { font-weight: 700; }
.ap .btn:not(.pri) .mute, .ap .btn:not(.pri) small, .ap .seg button:not(.on) .mute { color: #cbbf9f; }
.ap .btn.pri .mute, .ap .btn.pri small, .ap .seg button.on .mute { color: #4a2e10; }
.ap .btn.pri.men, .ap .btn.pri.home, .ap .btn.pri.move { color: #2a1606; }
.ap .btn.danger { color: #ffb4a4; }
.ap .btn:disabled, .ap .btn[aria-disabled="true"] { color: #c8bda8; }
/* 얇은 글씨 — 흐린 말은 한 단 밝게 · 판 안 글씨는 그림자로 가장자리를 세우고, 작은 글씨는 획을 살짝 두껍게 */
.ap { --mute: #ada391; }
.ap .tabs button { font-size: 13px; color: #cdbf9f; font-weight: 700; } .ap .tabs button.on { color: var(--gold); }
.ap .sheet, .ap .modal, .ap .tipb { text-shadow: 0 1px 1px #0009; }
.ap .sheet .mute, .ap .sheet small, .ap .modal .mute, .ap .modal small, .ap .tabs button, .ap .legend .lg { -webkit-text-stroke: .25px currentColor; }
.ap .sheet, .ap .modal, .ap .front { scrollbar-color: #8a6a3a #1f1710; }
/* 판 손잡이 — 옻칠 나무 빛에 청동 손잡이 */
.ap .grip { background: #26170d; } .ap .grip::after { background: #8a6a3a; box-shadow: 0 1px 0 #0008; }
/* 마디 단추 — 작은 쇠판, 고른 것은 금빛 */
.ap .seg { border: 0; border-radius: 0; overflow: visible; gap: 3px; }
.ap .seg button { border: 6px solid transparent; border-image: url(__ART__ui/btn-dark.png?v=2) 30 33 fill / 6px 8px stretch; background: none; padding: 0 2px; color: #d8cdb4; }
.ap .seg button.on { border-image-source: url(__ART__ui/btn-gold.png?v=2); border-image-slice: 30 35 fill; background: none; color: #2a1606; font-weight: 700; }
/* 각성 연출 (형 10-31 · WWE 오버액션) — 어두운 막 위로 각성 초상이 솟고 금빛 글이 쾅. 막은 opacity 만 (폰 그래픽 한도) */
/* 각성 연출 (형 11-01: "정말 제대로 힘줘 봐") — 시각은 app.ts ascendShow 가 --t0(불꽃 첫 칸) · --tg(칸 사이) · --tf(번쩍) 로 준다.
   넓은 막(어둠·불벽·번쩍)은 opacity 만 움직인다 (폰 그래픽 한도) · 움직임은 작은 것(초상·불혀·불티·칸·글씨)에만 */
.ap .ascfx { position: absolute; inset: 0; z-index: 90; overflow: hidden; display: grid; place-items: center; cursor: var(--cur-ptr, pointer); transition: opacity .3s ease; }
.ap .ascfx.out { opacity: 0; }
.ap .axveil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 62%, #2a0e04f2 0, #07080cf7 72%); animation: axfade .4s ease-out both; }
@keyframes axfade { from { opacity: 0; } to { opacity: 1; } }
.ap .axwall { -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent); mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent); }
.ap .axwall { position: absolute; left: 50%; bottom: -3%; width: max(100%, 720px); transform: translateX(-50%); opacity: 0; pointer-events: none;
  animation: axwall .9s ease-out calc(var(--tf) - 600ms) forwards, axwallb 1.4s ease-in-out calc(var(--tf) + 300ms) infinite alternate; }
@keyframes axwall { from { opacity: 0; } to { opacity: .95; } }
@keyframes axwallb { from { opacity: .95; } to { opacity: .68; } }
.ap .axembers { position: absolute; inset: 0; pointer-events: none; }
.ap .axembers i { position: absolute; left: var(--x); bottom: -40px; width: calc(28px * var(--s)); opacity: 0; animation: axember var(--d) linear var(--dl) infinite; }
.ap .axembers img { display: block; width: 100%; }
@keyframes axember { 0% { opacity: 0; transform: none; } 12% { opacity: 1; } 75% { opacity: .85; } 100% { opacity: 0; transform: translate(var(--dx), -96vh) rotate(30deg); } }
.ap .axstage { position: relative; z-index: 1; display: grid; justify-items: center; gap: 6px; }
.ap .axcard { position: relative; width: min(84vw, 440px, 52vh); aspect-ratio: 1;
  animation: axpop .55s cubic-bezier(.2, 1.4, .4, 1) .15s both, axshake .5s linear calc(var(--tf) - 550ms), axboom .6s cubic-bezier(.2, 1.6, .4, 1) var(--tf); }
@keyframes axpop { from { opacity: 0; transform: translateY(14%) scale(.85); } to { opacity: 1; transform: none; } }
@keyframes axshake { 0%, 100% { transform: none; } 20% { transform: translate(-4px, 2px) rotate(-1deg); } 40% { transform: translate(5px, -2px) rotate(1deg); } 60% { transform: translate(-6px, 1px); } 80% { transform: translate(4px, -1px); } }
@keyframes axboom { 0% { transform: none; } 30% { transform: scale(1.08); } 100% { transform: none; } }
.ap .axwin { position: absolute; left: 15%; right: 15%; top: 15%; bottom: 15%; overflow: hidden; background: #1c2129; }
.ap .axframe { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; }
.ap .axold, .ap .axnew { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
.ap .axold { animation: axgone .25s linear var(--tf) forwards; }
@keyframes axgone { to { opacity: 0; } }
.ap .axnew { opacity: 0; animation: axfade .25s ease-out var(--tf) forwards; }
.ap video.axnew { object-position: 50% 6%; } /* 세로 고리 영상 — 위(왕관·머리)를 살리고 아래 제미나이 표식은 잘려 나간다 */
.ap .axtg { position: absolute; bottom: -6%; left: var(--l); width: 46%; z-index: -1; transform-origin: 50% 100%; opacity: 0; pointer-events: none;
  animation: axtg .5s ease-out calc(var(--tf) - 600ms + var(--i) * 40ms) forwards, axlick .9s ease-in-out calc(var(--tf) + var(--i) * 70ms) infinite alternate; }
@keyframes axtg { from { opacity: 0; transform: scaleY(.2); } to { opacity: 1; transform: translateY(-10%) scaleY(1.9); } }
@keyframes axlick { from { transform: translateY(-10%) scaleY(1.9); } to { transform: translateY(-4%) scaleY(1.55) skewX(4deg); } }
.ap .axslots { display: flex; gap: 12px; margin-top: 2px; }
.ap .axslot { position: relative; width: 32px; height: 44px; }
.ap .axslot img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.ap .axslot img.on { opacity: 0; transform: scale(.4); animation: axign .35s cubic-bezier(.2, 1.8, .4, 1) calc(var(--t0) + var(--i) * var(--tg)) forwards; }
@keyframes axign { to { opacity: 1; transform: none; } }
/* 타는 불 (burn.ts 셰이더) — 빈 청동 자리·민 액자 위에 캔버스. WebGL 이 없으면(.nogl) 그린 불 그림과 불혀 그림으로 */
.ap .axsb { position: absolute; left: -30%; bottom: 0; width: 160%; height: 160%; pointer-events: none; }
.ap .ascfx:not(.nogl) .axtg, .ap .ascfx:not(.nogl) .axslot img.on { display: none; }
.ap .ascfx.nogl canvas { display: none; }
/* 그림 검토 11-01 뒤 — 불은 액자 뒤에서 솟고(axburn z 0 · 액자 z 1) 액자는 불빛을 받는다(axglow) · 바닥도 같은 불(axground) · 뒤 지도는 가린다 */
.ap .axburn { position: absolute; left: calc(var(--bs) * -100%); width: calc((1 + 2 * var(--bs)) * 100%); top: calc(var(--bt) * -100%); height: calc((1 + var(--bt) + var(--bb)) * 100%); z-index: 0; pointer-events: none; }
.ap .axglow { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; mix-blend-mode: screen; filter: sepia(1) saturate(5) hue-rotate(-12deg) brightness(1.15); opacity: 0;
  animation: axglowin .6s ease-out calc(var(--tf) - 300ms) forwards, axglowp 1.1s ease-in-out calc(var(--tf) + 300ms) infinite alternate; }
@keyframes axglowin { to { opacity: .3; } }
@keyframes axglowp { from { opacity: .3; } to { opacity: .16; } }
.ap .axground { position: absolute; left: 0; bottom: 0; width: 100%; height: 30%; opacity: .78; pointer-events: none; }
.ap .ascfx:not(.nogl) .axwall { display: none; }
.ap .axveil { background: radial-gradient(ellipse at 50% 38%, #2a1408 0, #120c0a 55%, #0b0a0d 100%); }
.ap .axbrush { opacity: .5; }
.ap .axword { filter: drop-shadow(0 2px 0 #2a1200) drop-shadow(0 0 10px #000000aa); }
.ap .axname { position: relative; margin-top: -30px; padding: 3px 26px; font-size: 28px; font-weight: 800; letter-spacing: .06em; color: #ffe6a8; text-shadow: 0 2px 6px #000;
  background: linear-gradient(90deg, transparent, #000000b0 22%, #000000b0 78%, transparent); }
.ap .ascfx .axstats { flex-wrap: nowrap; gap: 4px; }
.ap .ascfx .axst { padding: 2px 7px; font-size: 12px; white-space: nowrap; }
.ap .axslots { position: relative; z-index: 3; margin-top: -10px; padding: 4px 16px; gap: 10px; border-radius: 10px; border: 1px solid #c08a4a88; background: linear-gradient(#5a3418, #2a160a); box-shadow: 0 3px 8px #000a; }
.ap .axslot { width: 38px; height: 53px; }
.ap .axtap { margin: 6px 0 0; font-size: 13px; color: #d8c8a8; opacity: 0; animation: axfade .4s ease-out calc(var(--tf) + 2600ms) forwards; }
.ap .axtitle { position: relative; width: min(84vw, 420px); aspect-ratio: 900 / 503; margin-top: -26px; pointer-events: none; }
.ap .axbrush, .ap .axword { position: absolute; inset: 0; width: 100%; height: 100%; }
.ap .axbrush { opacity: .85; transform: scaleX(0); transform-origin: 8% 50%; animation: axswipe .35s cubic-bezier(.3, .9, .3, 1) calc(var(--tf) + 150ms) forwards; }
@keyframes axswipe { to { transform: none; } }
.ap .axword { opacity: 0; animation: axslam .45s cubic-bezier(.2, 1.8, .4, 1) calc(var(--tf) + 250ms) forwards; }
@keyframes axslam { from { opacity: 0; transform: scale(2.6) rotate(-4deg); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }
.ap .axname { margin-top: -34px; font-size: 22px; color: #fff1cc; text-shadow: 0 2px 6px #000; opacity: 0; animation: axfade .4s ease-out calc(var(--tf) + 700ms) forwards; }
.ap .axstats { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: 92vw; }
.ap .axst { padding: 3px 9px; border-radius: 999px; background: #2a1606e6; border: 1px solid #ffd76a99; color: #f0dfb8; font-size: 13px; opacity: 0;
  animation: axstat .4s cubic-bezier(.2, 1.6, .4, 1) calc(var(--tf) + 1000ms + var(--i) * 140ms) forwards; }
.ap .axst s { margin: 0 2px; color: #a08c70; } .ap .axst b { color: #9fe08a; font-weight: 900; } .ap .axst b::before { content: '›'; margin-right: 3px; color: #ffd76a; }
@keyframes axstat { from { opacity: 0; transform: translateY(8px) scale(.6); } to { opacity: 1; transform: none; } }
/* 다시 깨어남(짧은 연출 · ascendAgainMs) — 번쩍 뒤 붓글씨·이름·능력치를 바짝 붙여 「확인」 전에 다 보이게 */
.ap .ascfx.again .axword { animation-delay: calc(var(--tf) + 80ms); }
.ap .ascfx.again .axname { animation-delay: calc(var(--tf) + 220ms); }
.ap .ascfx.again .axst { animation-delay: calc(var(--tf) + 300ms + var(--i) * 60ms); }
.ap .axflash { position: absolute; inset: 0; background: #fff6dc; opacity: 0; pointer-events: none; animation: axflash .6s ease-out var(--tf) forwards; }
@keyframes axflash { 0% { opacity: 0; } 15% { opacity: .92; } 100% { opacity: 0; } }
/* 동작 줄이기(맥 손쉬운 사용) — 각성은 판의 큰 순간이라 연출은 그대로 두고 화면 흔들림만 뺀다
   (형 11-03 맥북: "변신 도중 이미지가 정지 · 이펙트가 너무 부족 · 불도 안 움직임" — 모든 애니메이션을 .01초로 줄이고 있었다) */
@media (prefers-reduced-motion: reduce) { .ap .ascfx.evo .axcard { animation: axpop .55s cubic-bezier(.2, 1.4, .4, 1) .15s both, axboom .6s cubic-bezier(.2, 1.6, .4, 1) var(--tf); } }
/* 각성 불꽃 칸 — 초상 아래 가운데 · 꺼진 칸은 잿빛 */
.ap .hpic { position: relative; }
.ap .flms { cursor: var(--cur-ptr, pointer); position: absolute; left: 50%; bottom: 4px; transform: translateX(-50%); display: flex; gap: 2px; padding: 2px 6px; border-radius: 999px; background: #140f0ad9; border: 1px solid #6a5030; }
.ap .flms .flm { width: 16px; height: 22px; object-fit: contain; }
.ap .flms .flm.lit { position: relative; display: block; } .ap .flms .flm.lit > img { display: block; width: 100%; height: 100%; object-fit: contain; }
/* 켜진 칸 — 청동 자리는 가만히, 창 안의 불만 일렁인다 (형 11-01: "촛대가 춤추냐") · 목록이라 셰이더 대신 작은 불 그림의 transform·opacity 만 */
.ap .flms .flmf { position: absolute; inset: 0; clip-path: ellipse(31% 36% at 50% 55%); pointer-events: none; }
.ap .flms .flmf img { position: absolute; left: 50%; bottom: 8%; width: 120%; translate: -50% 0; transform-origin: 50% 92%; mix-blend-mode: screen; animation: flmflick .62s ease-in-out infinite alternate; }
.ap .flms .flm.lit:nth-child(2) .flmf img { animation-delay: -.23s; } .ap .flms .flm.lit:nth-child(3) .flmf img { animation-delay: -.41s; }
@keyframes flmflick { 0% { transform: scale(.92, .86) skewX(-3deg); opacity: .7; } 45% { transform: scale(1.04, 1.12) skewX(2deg); opacity: 1; } 100% { transform: scale(.97, 1.02) skewX(-1deg); opacity: .85; } }
@media (prefers-reduced-motion: reduce) { .ap .flms .flmf img { animation: none; } }
.ap .flms.on { padding: 1px 8px; border-color: #ffd76a; box-shadow: 0 0 10px #ffb84a88; } .ap .flms .flmw { height: 20px; width: auto; display: block; }
/* 혼인 고르기 — 친밀 하트 (아끼는 사이 붉게 · 정략은 잿빛) */
.ap .wcand .wtie { display: block; font-size: 12px; color: #e8b0a0; letter-spacing: .02em; } .ap .wcand .wtie.love { color: #ff8a8a; font-weight: 700; } .ap .wcand .wtie.cold { color: #9a9a9a; }
/* 쉴 때 다이어트 (형 10-31: "안 건드리면 아주 최소화한 것만" · ZAXIS-1031 2단계) — 아무것도 안 고르고 멀리 볼 때는 관계 칩 · 특산 칸 ·
   정찰 군세 · 맡은 장수 얼굴 · 붐빔을 접는다. 가까이 당기거나 무엇을 고르면 다시 뜬다. ＋마을 · 군사 이동 필요 · 우리 군사 수 · 규칙 그림은 늘 남는다 */
.ap.rest .map:not([data-zl="near"]) .lb .lbr, .ap.rest .map:not([data-zl="near"]) .lb .lbg, .ap.rest .map:not([data-zl="near"]) .lb .lbf,
.ap.rest .map:not([data-zl="near"]) .nd .gov, .ap.rest .map:not([data-zl="near"]) .nd .crw { display: none; }
/* 고르면 둘레가 물러난다 (ZAXIS-1031 3단계) — 군대·개척단을 골랐을 때 깃발 줄 · 길 보기 · 이번 계절 칩 · 장 목표 띠가 옅어지고 눌리지 않는다.
   고른 것과 갈 곳만 남는다. opacity 만 (폰 그래픽 한도) */
.ap .legend, .ap .zbtns, .ap .roadkey, .ap .todo, .ap .goalb { transition: opacity .2s ease; }
.ap.sel-open .legend, .ap.sel-open .roadkey, .ap.sel-open .todo, .ap.sel-open .goalb { opacity: .12; pointer-events: none; } /* 보기·＋·－ 는 남긴다 — 먼 갈 곳을 고르려면 당겨 봐야 한다 */
/* 할 일 말풍선은 글이라 12% 로 남기면 지도 위 「유령 글씨」로 읽혔다 (아트 검토 12-01 · 03 오른쪽 「…약한 이웃을 친다」) — 고르는 동안은 아예 걷는다 */
.ap.sel-open .todo { opacity: 0; visibility: hidden; transition: opacity .2s ease, visibility 0s linear .2s; }
/* 지도를 미는 동안에도 할 일 띠는 비킨다 — 밑의 남해안 고을을 띠 위로 끌어올려 누르게 (위원회 11-04 UX ②) */
.ap:has(.mapwrap.panning) .todo { opacity: .12; pointer-events: none; transition: opacity .15s; }
@media (prefers-reduced-motion: reduce) { .ap .legend, .ap .zbtns, .ap .roadkey, .ap .todo, .ap .goalb { transition: none; } }
/* 고을 둘레 단추 (ZAXIS-1031 5·6단계) — 지도 판 안에 얹어 끌고 당기면 고을과 함께 간다. 작은 칸의 opacity·scale 만 (폰 그래픽 한도) */
.ap .map .nring { position: absolute; z-index: 40; pointer-events: auto; }
.ap .map .nring.own { width: 0; height: 0; }
.ap .map .nring.own .nrb { position: absolute; left: 0; top: 0; width: 46px; height: 46px; margin: -23px 0 0 -23px; padding: 0; transform: translate(var(--x), var(--y));
  display: grid; place-items: center; border-radius: 50%; border: 2px solid #c9a45a; background: #1c1610f0; color: #f3e6c8; box-shadow: 0 2px 6px #000a; -webkit-tap-highlight-color: transparent; }
.ap .map .nring.own .nrb img { width: 30px; height: 30px; object-fit: contain; }
.ap .cpic { display: inline-flex; align-items: center; } .ap .cpic i { font-style: normal; font-size: 11px; font-weight: 700; color: #f3d48a; margin: 0 1px; }
.ap .map .nring.own .nrb .cpic img { width: 19px; height: 19px; } .ap .btn .cpic { margin-right: 6px; } .ap .btn .cpic img { width: 22px; height: 22px; object-fit: contain; }
.ap .map .nring.own .nrb .nrf { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; object-position: 50% 15%; }
.ap .map .nring.own .nrb small { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); margin-top: 1px; white-space: nowrap; font-size: 11px; font-weight: 800; line-height: 1.35;
  color: #fff3d6; background: #201811e6; border-radius: 6px; padding: 0 4px; }
/* 고른 단추 — 눌린 채로 남는다: 금빛으로 채워져 안으로 꺼지고(안쪽 그림자 · 조금 작게) 귀퉁이에 ✓ · 이름표도 금빛 (형 11-04: "초록색으로 하지 말고 눌린 느낌으로 · 확실히 알게") */
.ap .map .nring .nrb.on { border-color: #ffd98a; background: radial-gradient(circle at 50% 40%, #e8b85a, #9a6a24); scale: .9; box-shadow: inset 0 3px 7px #000c, 0 0 0 3px #ffd98a66; animation: nrbon .32s ease-out; }
.ap .map .nring .nrb.on::after { content: "✓"; position: absolute; right: -6px; top: -6px; width: 20px; height: 20px; border-radius: 50%; background: #ffd98a; color: #2a1a08; font-size: 13px; font-weight: 900; line-height: 20px; text-align: center; box-shadow: 0 1px 3px #000a; }
.ap .map .nring.own .nrb.on small { background: #e8b85a; color: #2a1a08; }
.ap .map .nring.card .nrb.on { position: relative; }
@keyframes nrbon { 0% { scale: 1.15; } 60% { scale: .86; } 100% { scale: .9; } }
.ap .map .nring .nrb.empty { border-style: dashed; }
.ap .map .nring .nrb:disabled, .ap .map .nring .nrb[aria-disabled="true"] { opacity: .45; }
/* 못 하는 단추를 눌렀다 — 까닭 한 줄이 위로 튀어 올랐다 걷힌다 · 단추는 도리질 (형 11-01: "아무 반응 없는 게 미비함") */
.ap .dnpop { position: fixed; z-index: 120; transform: translate(-50%, -100%); max-width: min(78vw, 320px); padding: 7px 12px; border-radius: 10px; background: #2a0f0cf2; border: 1px solid #e0705a; color: #ffe2d6; font-size: 13.5px; font-weight: 700; line-height: 1.4; text-align: center; box-shadow: 0 4px 14px #000b; animation: dnpop 1.8s ease-out both; cursor: var(--cur-ptr, pointer); }
@keyframes dnpop { 0% { opacity: 0; transform: translate(-50%, -80%) scale(.8); } 10% { opacity: 1; transform: translate(-50%, -100%) scale(1.06); } 18%, 80% { opacity: 1; transform: translate(-50%, -100%) scale(1); } 100% { opacity: 0; transform: translate(-50%, -120%); } }
/* 12-01 재서 놓는 꼴(tipPop) — 자리를 JS 가 정하니 옮김 없이 커졌다 사라진다 */
.ap .dnpop.fit { transform: none; animation-name: dnpopfit; }
@keyframes dnpopfit { 0% { opacity: 0; transform: scale(.8); } 10% { opacity: 1; transform: scale(1.06); } 18%, 80% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-12px); } }
.ap .dnshake { animation: dnshake .35s ease-out; }
@keyframes dnshake { 0%, 100% { translate: 0 0; } 20% { translate: -5px 0; } 40% { translate: 5px 0; } 60% { translate: -3px 0; } 80% { translate: 2px 0; } }
/* 「다음 달」을 넘긴 직후 잠깐 — 흐리고 안 눌린다 (형 11-01: 두세 번 눌러 두세 달이 넘어갔다) */
.ap.nxlock .next { pointer-events: none; filter: grayscale(.7) brightness(.75); transition: filter .15s; }
/* 획득! — 고을을 얻거나 새 마을이 섰다 (형 11-01: "이로운 게 생기면 크고 확실하게") · 튀어 오르고, 생산품이 하나씩 퐁 · 금빛 낱알이 사방으로 · 스스로 걷힌다 */
/* 고을 일터 칸 (works.ts · 형 11-03 "마을 내정") */
.ap .wkc { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; margin: 8px 0 2px; }
/* 고을 일손 (works.townPower · 형 12-15) — 빠르면 금빛, 느리면 흐린 붉은빛 */
.ap .wkc.tpow { margin-top: 2px; font-size: 12px; } .ap .wkc.tpow b { color: #e9dcc0; } .ap .wkc.tpow.fast b { color: #f3d06a; } .ap .wkc.tpow.slow b { color: #e39a7a; }
  .ap .wkl { color: #e8c15a; letter-spacing: 1px; font-size: 12px; }
.ap .wkc img.wki, .ap .wkb img.wki { width: 30px !important; height: 30px !important; flex: none; object-fit: contain; }
.ap .wkb .btn { padding: 6px 10px; min-height: 0; }
.ap .wkb { flex-wrap: wrap; }
.ap .wkb .btn { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 3px; text-align: left; }
.ap .wkb .btn small { flex-basis: 100%; font-size: 11px; }
/* 떠돌이 상단 (merchant.ts) */
.ap .mkls { display: flex; flex-direction: column; gap: 6px; margin: 6px 0 10px; }
.ap .mkrow { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px; background: #1f1a14; border: 1px solid #3a3024; }
.ap .mkrow .mkt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.ap .mkrow .mkt small { font-size: 11.5px; }
.ap .mkrow .btn { flex: none; padding: 6px 10px; min-height: 0; }
.ap .mkchip img.wki { width: 22px !important; height: 22px !important; vertical-align: middle; }
/* 주문을 다 모았다 — 줄을 늘리지 않게 단추 귀퉁이에 금빛 표 (형 11-09: 「주문 ★」 때문에 줄바꿈) */
.ap .mkchip { white-space: nowrap; position: relative; }
.ap .mkchip .mkwish { position: absolute; top: -9px; right: -6px; padding: 1px 7px; border-radius: 999px; background: #ffd27a; color: #2a1a06; font-size: 11px; font-style: normal; font-weight: 800; box-shadow: 0 2px 6px #000a; }
.ap .mkrow img.wki { width: 38px !important; height: 38px !important; flex: none; object-fit: contain; }
.ap h3 img.wki { width: 30px !important; height: 30px !important; vertical-align: middle; display: inline-block; }
.ap .gnpop { position: fixed; left: 50%; top: 40%; z-index: 110; transform: translate(-50%, -50%); pointer-events: auto; cursor: var(--cur-ptr, pointer); animation: gnlife var(--life, 2.6s) linear both; }
.ap .gnbox { position: relative; min-width: min(86vw, 320px); max-width: min(92vw, 440px); padding: 16px 22px 18px; border-radius: 16px; background: linear-gradient(#2c2112f5, #1a130af5); border: 2px solid #f0c860; box-shadow: 0 0 0 4px #f0c86033, 0 10px 30px #000c; color: #f8ecd0; animation: gnin .42s cubic-bezier(.3, 1.7, .5, 1) both; }
.ap .gnh { display: block; text-align: center; font-family: var(--display); font-weight: 400; font-size: clamp(44px, 11vw, 64px); line-height: 1.05; color: #ffd76a; text-shadow: 0 3px 0 #4a3010, 0 0 18px #ffc04088; margin-bottom: 8px; }
.ap .gnrow { display: flex; align-items: center; gap: 10px; padding: 6px 0; border-top: 1px solid #f0c86033; animation: gnrow .35s ease-out both; animation-delay: calc(.18s + var(--i) * .12s); }
.ap .gnrow.gnsc { padding: 8px 10px; border-radius: 10px; border-top: 0; margin-top: 4px; background: linear-gradient(90deg, #1b1410f2 38%, #1b141099), var(--wsc, none) center/cover, #1b1410; } /* 큰 공사 완공·큰 잔치 줄은 장면 그림 위에 (11-11) */
.ap .gnnd { width: 84px; height: 84px; object-fit: contain; flex: none; }
.ap .gnt { display: block; font-size: 22px; color: #fff3d6; } .ap .gnrow small { display: block; font-size: 14px; color: #e8d8b0; }
.ap .gncs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.ap .gnc { display: inline-flex; align-items: center; gap: 3px; padding: 3px 12px 3px 5px; border-radius: 999px; background: #5a4410; border: 1.5px solid #f0c860; color: #ffe9a8; font-size: 19px; font-weight: 800; animation: gnchip .38s cubic-bezier(.3, 1.8, .5, 1) both; animation-delay: calc(.3s + var(--k) * var(--cm, 220ms)); }
.ap .gnc img { width: 34px; height: 34px; object-fit: contain; }
.ap .gnsp { position: absolute; left: 50%; top: 34px; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: #ffe08a; box-shadow: 0 0 6px #ffd76a; opacity: 0; animation: gnsp .7s ease-out both; animation-delay: calc(.12s + var(--dl)); }
.ap .stat.gnpulse { animation: gnpulse .5s ease-out 3; }
@keyframes gnlife { 0%, 88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes gnin { 0% { transform: scale(.4); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes gnrow { from { transform: translateX(-14px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes gnchip { 0% { transform: scale(0); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes gnsp { 0% { transform: rotate(var(--a)) translateX(0) scale(1.4); opacity: 1; } 100% { transform: rotate(var(--a)) translateX(var(--r)) scale(.3); opacity: 0; } }
@keyframes gnpulse { 0% { transform: scale(1); } 40% { transform: scale(1.3); color: #ffe08a; } 100% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .ap .gnbox, .ap .gnrow, .ap .gnc, .ap .gnsp, .ap .stat.gnpulse { animation: none; opacity: 1; } .ap .gnsp { display: none; } }
.ap .map .nring .nrq { font-size: 22px; color: #ffd76a; font-style: normal; }
.ap .map .nring .nrm { font-size: 22px; font-style: normal; line-height: 1; color: #ffd76a; }
.ap .map .nring.own.pop .nrb { animation: nrpop .24s cubic-bezier(.3, 1.6, .5, 1) both; animation-delay: calc(var(--i) * var(--st)); }
@keyframes nrpop { from { opacity: 0; transform: translate(0, 0) scale(.4); } to { opacity: 1; transform: translate(var(--x), var(--y)) scale(1); } }
/* 남의 고을 · 빈 땅 — 곁에 작은 카드 (위쪽 고을이면 아래로 · 가장자리면 안쪽으로) */
.ap .map .nring.card { --tx: -50%; --ty: calc(-100% - 30px); transform: translate(var(--tx), var(--ty)); width: max-content; min-width: 176px; max-width: min(250px, 70vw);
  padding: 8px; border-radius: 12px; border: 1px solid #c9a45a; background: #1c1610f4; color: #f3e6c8; font-size: 13px; line-height: 1.4; box-shadow: 0 4px 14px #000b; }
.ap .map .nring.card.dn { --ty: 34px; } .ap .map .nring.card.lf { --tx: -12%; } .ap .map .nring.card.rt { --tx: -88%; }
.ap .map .nring.card.pop { animation: nrcard .2s ease-out both; }
@keyframes nrcard { from { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(.9); } to { opacity: 1; transform: translate(var(--tx), var(--ty)) scale(1); } }
.ap .map .nring .nrh { display: flex; align-items: center; gap: 6px; font-size: 14px; }
.ap .map .nring .nrh img { width: 22px; height: 22px; object-fit: contain; } .ap .map .nring .nrh b { flex: 1; min-width: 0; }
.ap .map .nring .nrl { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.ap .map .nring .nrl > img { width: 18px; height: 18px; object-fit: contain; }
.ap .map .nring .nrg { display: inline-flex; gap: 2px; } .ap .map .nring .nrg img { width: 20px; height: 20px; object-fit: contain; }
.ap .map .nring .nrbs { display: flex; justify-content: flex-end; gap: 6px; margin-top: 6px; }
.ap .map .nring.card .nrb { width: 54px; padding: 4px 0 2px; display: flex; flex-direction: column; align-items: center; gap: 1px; border-radius: 10px; border: 1px solid #6a5030; background: #2a2016; color: #f3e6c8; }
.ap .map .nring.card .nrb img { width: 26px; height: 26px; object-fit: contain; } .ap .map .nring.card .nrb small { font-size: 11px; font-weight: 700; }
.ap .map .nring .nrbig { margin-top: 6px; } .ap .map .nring .nrbig img { width: 22px; height: 22px; vertical-align: middle; margin-right: 4px; }
.ap .map .nring .nrwhy { margin: 6px 0 0; font-weight: 800; color: #ffd9a0; } .ap .map .nring .nrwhy img { width: 18px; height: 18px; vertical-align: middle; margin-right: 3px; }
/* 주인 없는 철광·포구 카드 — 쌓인 것(덜 찬 몫은 아래 띠가 차오른다) · 지키는 동안 달마다 거둠 (형 11-05: "쌓이는 게 눈에 보이게") */
.ap .map .nring .sst { position: relative; display: inline-flex; align-items: center; gap: 2px; padding: 1px 6px 4px 3px; border-radius: 8px; background: #3a2a10; color: #ffd76a; font-weight: 800; font-variant-numeric: tabular-nums; }
.ap .map .nring .sst b { font-size: 15px; }
.ap .map .nring .sst i { position: absolute; left: 4px; right: 4px; bottom: 1px; height: 3px; border-radius: 2px; background: #ffffff22; overflow: hidden; }
.ap .map .nring .sst i::after { content: ""; position: absolute; inset: 0 auto 0 0; width: var(--p, 0%); background: #ffd76a; }
.ap .map .nring .nrhold { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 6px; padding: 6px 8px; border-radius: 10px; background: #14243a; border: 1px solid #7ab0f0; color: #cfe6ff; font-weight: 800; }
.ap .map .nring .nrhold.off { background: #2a1a14; border-color: #a06a4a; color: #f0c8a8; }
.ap .map .nring .nrhold > span:first-child { display: inline-flex; align-items: center; gap: 4px; } .ap .map .nring .nrhold img { width: 20px; height: 20px; vertical-align: middle; }
.ap .map .nring .nrwhy small { display: block; font-weight: 400; font-size: 11.5px; color: #d8c8a8; }
@media (prefers-reduced-motion: reduce) { .ap .map .nring.pop, .ap .map .nring.pop .nrb { animation: none; } }
/* i18n layout (11-11) — 영어는 같은 뜻이 더 길다. 말은 <html data-lang> 으로 가른다 (src/i18n/lang.ts) · tools/layout-check.ts 가 넘침을 잰다 */
html[data-lang="en"] .ap h2, html[data-lang="en"] .ap h3, html[data-lang="en"] .ap .fmh { text-wrap: balance; }
html[data-lang="en"] .ap .btn, html[data-lang="en"] .ap .tabs button span { overflow-wrap: anywhere; }
html[data-lang="en"] .ap .menu3 .btn { padding-inline: 4px; font-size: clamp(10.5px, 3vw, 13px); letter-spacing: -.01em; }
html[data-lang="en"] .ap .paths .path { grid-template-columns: 76px 1fr auto; } html[data-lang="en"] .ap .paths .path.sub, html[data-lang="en"] .ap .paths .path.rival { grid-template-columns: auto 1fr; }
html[data-lang="en"] .ap .draftc .seg button { font-size: min(11.5px, 15cqw); gap: 1px; }
html[data-lang="en"] .ap .wtop .ws .wnat { font-size: 10.5px; padding: 0 5px 0 3px; gap: 2px; }
/* 싸움 이름 띠 — 영어 「Matchups」「Log」 단추가 줄어 글자마다 꺾여 띠가 133px 로 부풀고 전장이 밀려났다(667×375 · 12-01 예고편 카드). 단추는 줄지 않게, 줄어드는 건 싸움 이름(…) 하나 */
html[data-lang="en"] .ap .wr .wrh .wsgb, html[data-lang="en"] .ap .wr .wrh .wlogb { flex: none; white-space: nowrap; }
`


export const LANDSCAPE_MAP_CSS = `
/* 58-B: the existing map chrome only. Portrait and choosing screens keep their original rules. */
.ap .tabs button.locked img.tic { display: none; }
.ap .tabs .tab-lock { font-style: normal; }
/* --rail 44 → 54px (12-25): 44px 엔 그림만 들어가 탭 이름을 숨겼고, 처음 온 사람이 무슨 탭인지 몰랐다. 「Diplomacy」(11px)가 한 줄로 드는 가장 좁은 폭 · 667px 폰에서 지도는 623 → 613px */
@media (orientation: landscape) {
  .ap:not(.choosing) { --toph: calc(34px + env(safe-area-inset-top)); --legh: 0px; --tabh: 0px; --rail: 54px; }
  .ap:not(.choosing) .top { left: env(safe-area-inset-left); right: calc(var(--rail) + env(safe-area-inset-right)); padding: env(safe-area-inset-top) 4px 0; gap: 6px; }
  .ap:not(.choosing) .top :is(.tl, .stat, b) { font-size: 12px !important; }
  .ap:not(.choosing) .top .tl { flex: none; gap: 3px; }
  .ap:not(.choosing) .top .tlx { display: none; }
  .ap:not(.choosing) .top img.sic { width: 20px; height: 20px; }
  .ap:not(.choosing) .top .tr { flex: none; gap: 5px; overflow: visible; }
  .ap:not(.choosing) .top .stat { gap: 2px; }
  .ap:not(.choosing) .top .stat > img.ic { width: 16px; height: 16px; margin: 0; }
  .ap:not(.choosing) .top .stat.nat > b { display: none; }
  .ap:not(.choosing) .top .tface { display: block; width: 28px; height: 28px; border-width: 1px; }
  .ap:not(.choosing) .top .stat.nat > img.em { width: 18px; height: 18px; margin: 0; }

  .ap:not(.choosing) .legend { left: var(--land-legend-left, 110px); right: var(--land-legend-right, 320px); top: calc(env(safe-area-inset-top) + 2px); height: 26px; padding: 0; gap: 3px; border: 0; background: transparent; overflow: hidden; z-index: 6; }
  .ap:not(.choosing) .legend .lg { flex: none; height: 24px; gap: 3px; padding: 1px 4px; border-left-width: 3px; }
  .ap:not(.choosing) .legend .lg :is(span, .mood, .lgally) { display: none; }
  .ap:not(.choosing) .legend :is(.lg, .lg b, .lgwar, .lgally, .legend-more) { font-size: 12px !important; }
  .ap:not(.choosing) .legend .lg img.lem { width: 18px; height: 18px; }
  .ap:not(.choosing) .legend .lg[data-land-fold-hidden='1'] { display: none !important; }
  .ap:not(.choosing) .legend .crownrow { flex: none; gap: 1px; padding: 1px 3px; margin-right: 0; }
  .ap:not(.choosing) .legend .crownrow img { width: 16px; height: 16px; }
  .ap:not(.choosing) .legend .askpill { flex: none; min-width: 78px !important; justify-content: center; font-size: 12px !important; padding: 2px 4px; }
  .ap:not(.choosing) .legend-more { flex: none; height: 24px; border: 1px solid #6a5236; border-radius: 12px; background: #1f1710; color: #e9e2d4; padding: 1px 6px; cursor: var(--cur-ptr, pointer); }
  .ap:not(.choosing) .legend[data-expanded='true'] { top: var(--toph); right: auto; width: min(420px, calc(100vw - var(--land-legend-left, 110px) - var(--rail) - env(safe-area-inset-right) - 8px)); height: auto; max-height: calc(100dvh - var(--toph) - 8px); padding: 6px; box-sizing: border-box; flex-wrap: wrap; overflow-y: auto; background: #1f1710f5; border: 1px solid #6a5236; border-radius: 8px; }
  .ap:not(.choosing) .legend[data-expanded='true'] .lg span { display: inline; }
  .ap:not(.choosing) .legend[data-expanded='true'] .lg .mood { display: inline-block; }
  .ap:not(.choosing) .legend[data-expanded='true'] .lg .lgally { display: inline; }

  .ap:not(.choosing) :is(.mapwrap, .seasonp) { left: env(safe-area-inset-left); right: calc(var(--rail) + env(safe-area-inset-right)); top: var(--toph); bottom: 0; }
  .ap:not(.choosing) .tabs { left: auto; right: 0; top: var(--toph); bottom: 0; width: calc(var(--rail) + env(safe-area-inset-right)); height: auto; padding: 4px env(safe-area-inset-right) calc(4px + env(safe-area-inset-bottom)) 0; flex-direction: column; align-items: flex-start; gap: 4px; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; border: 0; border-image: none; box-shadow: inset 1px 0 #3a2c1e; background: #120d09ed; }
  .ap:not(.choosing) .tabs::-webkit-scrollbar { display: none; }
  /* 단추 띠도 위 띠처럼 HUD 판으로 — 바탕이 없어 지도 밖 검은 여백에 떠 보였다 (형 11-30 「우측 끝에있는 ui가 너무 게임 바깥에있는것처럼」) · 맨 위까지 올려 오른쪽 위 모서리도 메운다 */
  .ap:not(.choosing) .tabs { top: 0; padding-top: calc(var(--toph) + 4px); background: #211910 url(__ART__ui/bar.png?v=1) center / 400% 100%; box-shadow: inset 2px 0 0 #b8944f, inset 3px 0 0 #3a2a14, -6px 0 12px #000a; z-index: 3; }
  .ap:not(.choosing) .tabs button { position: relative; flex: none; width: var(--rail); height: 44px; box-sizing: border-box; padding: 0; gap: 0; font-size: 12px !important; border: 1px solid #8e7b54; border-radius: 5px; background: linear-gradient(#514b37, #332f24); }
  .ap:not(.choosing) .tabs button.on { border-color: #e8c887; background: #5a4930; }
  .ap:not(.choosing) .tabs button.locked { opacity: 1; border-color: #77785f; background: #35372d; }
  /* 이름은 늘 보인다 (12-25: 그림만 남고 그 자리에 「추천」 글이 떠서 무슨 탭인지 몰랐다) · 추천은 오른쪽 위 점만, 까닭은 이름표(aria-label)에 */
  .ap:not(.choosing) .tabs button > span { display: block; max-width: 100%; overflow: hidden; font-size: 11px; line-height: 13px; letter-spacing: -.02em; white-space: nowrap; }
  .ap:not(.choosing) .tabs .rec { overflow: hidden; font-size: 0; }
  .ap:not(.choosing) .tabs button img.tic { display: block; width: 26px; height: 26px; opacity: 1; filter: brightness(1.25); }
  .ap:not(.choosing) .tabs button.locked img.tic { opacity: .85; }
  .ap:not(.choosing) .tabs .tab-lock { position: absolute; right: 3px; top: 2px; font-size: 12px; }
  .ap:not(.choosing) .tabs :is(.rec, .rqd, .dot) { top: 3px; left: auto; right: 3px; width: 7px; height: 7px; padding: 0; border-radius: 50%; }
  .ap:not(.choosing) .tabs .rec { font-size: 12px; line-height: 1; color: transparent; text-indent: 20px; overflow: hidden; box-shadow: 0 0 0 1px #2a1a06; }
  .ap:not(.choosing) .tabs .rqd::after { inset: -2px; }

  .ap:not(.choosing) .zbtns { left: calc(env(safe-area-inset-left) + 8px); bottom: calc(env(safe-area-inset-bottom) + 10px); gap: 4px; }
  /* 12-01 왼쪽 위 「우리 땅으로」·목표 띠·배우는 판 띠도 노치를 비켜 선다 (landscape-audit --notch) */
  .ap:not(.choosing) :is(.homebtn, .goalb) { left: calc(12px + env(safe-area-inset-left)); } .ap:not(.choosing) .tutband { left: calc(8px + env(safe-area-inset-left)); right: calc(8px + var(--rail) + env(safe-area-inset-right)); }
  .ap:not(.choosing) .lsn-pin { right: calc(var(--rail) + env(safe-area-inset-right) + 12px); } /* 「이기는 법」 칩이 탭 띠에 걸렸다 */
  /* 좁은 폰에서 한 줄 알림이 펼친 목표 띠를 덮었다 — 띠와 물음표 단추 사이에 세운다 (12-26) */
  @media (max-width: 899px) {
    .ap:not(.choosing, .sheet-open):has(> .goalb:not(.folded):not(:empty)) > .gotoast:not(.big) { left: calc(308px + env(safe-area-inset-left)); right: calc(var(--rail) + 52px + env(safe-area-inset-right)); width: fit-content; max-width: none; margin-inline: auto; transform: none; }
    /* 배우는 판의 한 줄도 같은 자리에: 영어처럼 글이 길면 667 폭에서 목표 판의 제목을 덮었다 (12-28) */
    .ap:not(.choosing):has(> .goalb:not(.folded):not(:empty)) > .tutband { left: calc(280px + env(safe-area-inset-left)); right: calc(var(--rail) + 52px + env(safe-area-inset-right)); }
  }
  .ap.ap.ap .mcard.fulld { padding-left: max(14px, env(safe-area-inset-left)); padding-right: max(14px, env(safe-area-inset-right)); } /* 사건 카드 아래 글이 노치에 걸렸다 */
  .ap:not(.choosing) .zbtns button { width: 36px; height: 36px; border-radius: 10px; font-size: 20px; }
  .ap:not(.choosing) .zbtns .lyb { font-size: 18px; }
  .ap:not(.choosing) .next { right: calc(var(--rail) + env(safe-area-inset-right) + 10px); bottom: calc(env(safe-area-inset-bottom) + 10px); padding: 7px 10px; font-size: 14px; }
  .ap:not(.choosing) .layers { left: calc(env(safe-area-inset-left) + 50px); bottom: calc(env(safe-area-inset-bottom) + 10px); max-height: calc(100dvh - var(--toph) - 20px); overflow-y: auto; }
  .ap:not(.choosing) .layers .lyr span { font-size: 12px; }
  .ap:not(.choosing) .roadkey { right: calc(var(--rail) + env(safe-area-inset-right) + 8px); }
  .ap:not(.choosing) .todo { right: calc(var(--rail) + env(safe-area-inset-right) + 10px); }
  .ap.first-map:not(.choosing) .todo { max-width: min(26vw, 190px); }
  .ap:not(.choosing) .selbar { right: calc(var(--rail) + env(safe-area-inset-right) + 10px); }
  .ap:not(.choosing) .goalb .gbh :is(.gmk, small) { font-size: 12px; }
  .ap:not(.choosing) .sheet { right: calc(var(--rail) + env(safe-area-inset-right) + 6px); bottom: env(safe-area-inset-bottom); max-height: calc(100% - var(--toph) - 12px); }
  .ap:not(.choosing) .sheet :is(h3, .grip) { flex-shrink: 0; }
  .ap:not(.choosing) .back { right: calc(var(--rail) + env(safe-area-inset-right)); bottom: 0; }
  /* 12-01 가로 위 띠(34px)의 날짜·나라·깃발 칩은 눌리는 자리가 20~30px 였다 (landscape-audit d) — 그림은 그대로, 보이지 않는 누름 자리만 36px 로 */
  .ap:not(.choosing) .top :is(.tl, .stat.nat) { position: relative; }
  .ap:not(.choosing) .top .tl::after { content: ''; position: absolute; left: -2px; right: -2px; top: -6px; bottom: -12px; }
  .ap:not(.choosing) .top .stat.nat::after { content: ''; position: absolute; left: 0; right: 0; top: 0; bottom: -7px; }
  .ap:not(.choosing) .legend { top: env(safe-area-inset-top); height: 36px; }
  .ap:not(.choosing) .legend .lg { overflow: visible; }
  .ap:not(.choosing) .legend .lg::after { content: ''; position: absolute; left: 0; right: 0; top: -6px; bottom: -6px; }
  .ap:not(.choosing) .legend :is(.askpill, .legend-more) { position: relative; overflow: visible; min-width: 36px; }
  .ap:not(.choosing) .legend :is(.askpill, .legend-more)::after { content: ''; position: absolute; left: 0; right: 0; top: -7px; bottom: -7px; }
  .ap:not(.choosing) .legend .lg .lgwin { border-radius: 0 0 0 12px; }
}
/* 1920x1080 PC 웹 — 위 띠·옆 탭·지도 단추가 1280 때 크기 그대로라 글이 작았다 (12-25). 폰·1280x720 은 이 규칙에 안 걸린다.
   스팀 판은 창 전체를 키워(desktop/main.cjs uiZoom) 게임이 보는 높이가 864 라 여기에 안 걸린다 — 두 번 커지지 않는다 */
@media (min-width: 1600px) and (min-height: 900px) and (orientation: landscape) {
  .ap:not(.choosing) { --toph: 46px; --rail: 76px; }
  .ap:not(.choosing) .top { padding-left: 8px; gap: 10px; } .ap:not(.choosing) .top .tr { gap: 10px; }
  .ap:not(.choosing) .top :is(.tl, .stat, b) { font-size: 17px !important; }
  .ap:not(.choosing) .top img.sic { width: 28px; height: 28px; } .ap:not(.choosing) .top .stat img { width: 26px; height: 26px; } .ap:not(.choosing) .top .stat.nat { min-height: 38px; }
  .ap:not(.choosing) .legend { height: 46px; } .ap:not(.choosing) .legend .lg { height: 34px; padding: 2px 8px; } .ap:not(.choosing) .legend .lg img.lem { width: 24px; height: 24px; }
  .ap:not(.choosing) .legend :is(.lg, .lg b, .lgwar, .lgally, .legend-more, .askpill) { font-size: 16px !important; } .ap:not(.choosing) .legend .crownrow img { width: 22px; height: 22px; } .ap:not(.choosing) .legend-more { height: 32px; border-radius: 16px; }
  .ap:not(.choosing) .tabs { gap: 6px; } .ap:not(.choosing) .tabs button { height: 64px; } .ap:not(.choosing) .tabs button img.tic { width: 40px; height: 40px; } .ap:not(.choosing) .tabs button > span { font-size: 15px; line-height: 18px; }
  .ap:not(.choosing) .tabs :is(.rec, .rqd, .dot) { width: 10px; height: 10px; }
  .ap:not(.choosing) .zbtns button { width: 46px; height: 46px; font-size: 25px; } .ap:not(.choosing) .zbtns .lyb { font-size: 23px; } .ap:not(.choosing) .layers { left: 64px; } .ap:not(.choosing) .layers .lyr span { font-size: 15px; }
  .ap:not(.choosing) .next { padding: 11px 16px; font-size: 19px; }
  /* 「다음 달」 단추가 커진 만큼 그 위 줄도 올린다 (「다음 일까지」가 13px 겹쳐 있었다 · 12-27) */
  .ap:not(.choosing) .soonb { bottom: calc(var(--tabh) + 92px); } .ap:not(.choosing):has(.soonb:not(:empty)) .todo { bottom: calc(var(--tabh) + 134px); }
}
/* 12-27 PC 의 고른 말 판: 아래에 가로로 떠서 남쪽 고을과 갈 곳 고리를 덮었다 → 고르는 동안 옅어지는 목표 판 자리(왼쪽 위)에 세로로 (비평 12-27 · 폰은 아래 규칙) */
@media (orientation: landscape) and (min-height: 521px) {
  .ap:not(.choosing) .selbar { bottom: calc(env(safe-area-inset-bottom) + 12px); }
  .ap:not(.choosing) .selbar:not(.pp) { left: calc(env(safe-area-inset-left) + 12px); right: auto; top: calc(var(--toph) + 8px); bottom: auto; width: 330px; max-width: 330px; box-sizing: border-box; align-items: flex-start; }
  .ap:not(.choosing) .selbar:not(.pp) .sbt { min-width: 0; } .ap:not(.choosing) .selbar:not(.pp) .sbt > b { padding-right: 34px; }
  .ap:not(.choosing) .selbar:not(.pp) .sbx { position: absolute; top: 0; right: 0; }
  .ap:not(.choosing) .selbar:not(.pp) :is(.tfood, .sb-ration-actions) { margin-left: -48px; width: auto; }
  .ap.sel-open:not(.choosing) .goalb { opacity: 0; }
}
/* 11-29 낮은 가로 화면의 고른 말 띠: 지도 한가운데(아래에서 70px)에 78px 높이로 떠서 첫 출정의 「갯골 마을」 이름표를 덮었다
   → 얇게 해서 맨 아래 줄(확대 단추와 「다음 달」 사이)에 글만큼만 */
@media (orientation: landscape) and (max-height: 520px) {
  .ap:not(.choosing) .selbar { left: calc(env(safe-area-inset-left) + 52px); right: auto; bottom: calc(env(safe-area-inset-bottom) + 8px); padding: 0 2px; gap: 4px; border-width: 9px; border-image-width: 9px;
    box-sizing: border-box; max-width: calc(100% - var(--rail) - env(safe-area-inset-left) - env(safe-area-inset-right) - 284px); /* 왼쪽 52 + 「다음 달」 가장 넓을 때 215(영어) + 틈 17 (12-27: 667폭에서 ✕ 가 그 단추 밑에 깔렸다) */ }
  .ap:not(.choosing) .selbar .sbface { width: 30px; height: 30px; }
  /* 끊긴 고을의 군량 상자 — 이름표와 수를 한 줄에 (지도에서 갈 곳을 고를 수 있게 낮게 · 12-27) */
  .ap .selbar .tfood { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; margin: 2px 0; } .ap .selbar .tfood .tfh { font-size: 14px; }
  .ap .selbar .tfood .tfr { gap: 0 10px; margin: 0; } .ap .selbar .tfood .tfc { flex-direction: row; align-items: baseline; gap: 4px; } .ap .selbar .tfood .tfc b { font-size: 14px; }
  .ap .selbar .tfood p { flex: 1 0 100%; margin: 0; font-size: 12.5px; line-height: 1.35; }
  .ap .selbar .sbt:has(> .tfood) { flex-flow: row wrap; align-items: center; gap: 0 8px; max-width: 440px; } .ap .selbar .sbt:has(> .tfood) > :is(.tfood, .sb-ration-actions) { flex: 1 0 100%; }
  /* 12-01 얼굴 단추·✕ 가 30px 남짓이라 엄지로 누르기 좁았다 (landscape-audit d) — 띠 높이(36px) 만큼 */
  .ap:not(.choosing) .selbar .sbfb { min-width: 36px; min-height: 36px; } .ap:not(.choosing) .selbar .sbx { min-width: 36px; min-height: 36px; }
  .ap:not(.choosing) .selbar .sbt { min-width: 0; margin-left: 8px; } .ap:not(.choosing) .selbar .sbt b { font-size: 13.5px; }
}
/* 좁은 폰 가로(667): 개척단 띠의 단추를 아랫줄로 내려 글이 두 줄 안에 든다 (12-27) */
@media (orientation: landscape) and (max-height: 520px) and (max-width: 740px) {
  .ap:not(.choosing) .selbar.pp { flex-wrap: wrap; }
  .ap:not(.choosing) .selbar.pp .sbt { flex: 1 1 calc(100% - 90px); } .ap:not(.choosing) .selbar.pp .btn { order: 3; margin-left: auto; min-height: 34px; }
}
/* 낮은 가로 화면의 아래 판 (형 11-21: 「너무 좁아 보임」) — 손잡이는 얇게, 장수 목록은 두 줄로, 군대가 둘 이상이면 두 칸,
   징병은 머리(징병·철 알림·알아서 뽑기)를 한 줄로, 장수 자세히는 얼굴·이름·능력치 왼쪽 · 나머지 오른쪽.
   폭 900 이상이면 아래 판이 오른쪽 440px 곁판이라(위 min-width: 900px) 두 칸이 비좁다 → 그때는 예전 그대로 */
/* 11-22 가로 낮은 화면 징병: 「군사 N명 뽑기」가 창 아래로 잘려 굴려야 보였다 → 창 아래에 붙여 둔다(완료 단추는 하단 붙박이) */
/* 12-01 낮은 가로 화면은 폭과 상관없이 손잡이를 얇게 — 폭 900 이상(오른쪽 곁판)에선 22px 빈 갈색 띠가 판 머리에 남았다 (형 12-01 스크린샷) */
@media (orientation: landscape) and (max-height: 600px) { .ap:not(.choosing) .sheet .grip { height: 12px; margin-bottom: 2px; } .ap:not(.choosing) .sheet .grip::after { top: 4px; } }
/* 징병 판의 −/＋ (34px)와 쇠 장비 칸(23px) — 엄지로 누르기 좁았다 (landscape-audit d) · 가로(PC 포함)만, 세로 폰의 칸 폭은 그대로 */
@media (orientation: landscape) { .ap .stepper button { width: 36px; height: 36px; }
  /* 회의의 「직접 정한다」 판 — −/＋ 28px, 전부·절반 33px, 상성 줄 19px 이라 누르기 좁았다 (12-27) */
  .ap .sortiep .stepper.sm button { width: 36px; height: 36px; font-size: 19px; } .ap .sortiep .seg.sm button, .ap .sortiep .ration .btn { min-height: 36px; } .ap .sortiep .hintd > summary { display: flex; align-items: center; min-height: 36px; }
  .ap .acard .btns .btn[data-act="sortie-cancel"] { max-width: 100%; min-width: 0; flex-wrap: wrap; white-space: normal; } /* 두 군대 칸이 나란한 667폭에서 「출정 거두기 ○○ → ○○」이 판 밖으로 28px 나갔다 (12-27) */
  .ap .draftc label.chk { display: flex; align-items: center; gap: 6px; min-height: 36px; }
  /* 같은 까닭: 군대 「해산」(35px) · 소리 크기 줄(20px) · 놀이 도감의 접는 제목(17~21px) */
  .ap .btns.dis .btn, .ap .hback { min-height: 36px; } .ap .volumes .volrow { min-height: 36px; } .realm-book summary { min-height: 36px; box-sizing: border-box; } }
@media (orientation: landscape) and (max-height: 600px) { .ap .draftc .seg button { min-height: 45px; } .ap .btns.dgo { position: sticky; bottom: 0; z-index: 3; margin: 4px 0 0; padding: 2px 0; background: #1e150e; } .ap .btns.dgo .btn { min-height: 46px; padding-top: 6px; padding-bottom: 6px; } }
/* 폭 900 이상 낮은 가로 폰의 곁판(440px 안팎) — 병종 칸이 접힌 아래에 숨어 붉은 단추 둘만 보였다 → 제목과 「알아서 뽑기」를 한 줄에 (12-26) */
@media (orientation: landscape) and (max-height: 600px) and (min-width: 900px) {
  .ap:not(.choosing) .sheet:has(> .draftc) { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-auto-flow: row dense; column-gap: 8px; align-items: center; align-content: start; }
  .ap:not(.choosing) .sheet:has(> .draftc) > * { grid-column: 1 / -1; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .sech { grid-column: 1; margin: 2px 0; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .btns:has([data-act="auto-draft"]) { grid-column: 2; margin: 2px 0; } .ap:not(.choosing) .sheet:has(> .draftc) > .btns:has([data-act="auto-draft"]) .btn { min-height: 40px; padding-block: 4px; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .banner { margin: 2px 0; padding-block: 5px; }
  .ap:not(.choosing) .sheet > .draftc { margin-top: 4px; padding-top: 4px; }
}
@media (orientation: landscape) and (max-height: 600px) and (max-width: 899px) {
  .ap:not(.choosing) .sheet .grip { height: 12px; margin-bottom: 2px; } .ap:not(.choosing) .sheet .grip::after { top: 4px; }
  .ap:not(.choosing) .sheet:is(:has(> .hrow), :has(> .acard ~ .acard)) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 8px; align-content: start; }
  .ap:not(.choosing) .sheet:is(:has(> .hrow), :has(> .acard ~ .acard)) > :not(.hrow, .acard) { grid-column: 1 / -1; }
  .ap:not(.choosing) .sheet > .hrow { margin: 3px 0; }
  .ap:not(.choosing) .sheet:has(> .draftc) { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-auto-flow: row dense; column-gap: 8px; align-items: center; align-content: start; }
  .ap:not(.choosing) .sheet:has(> .draftc) > * { grid-column: 1 / -1; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .sech { grid-column: 1; margin: 4px 0; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .banner { grid-column: 2; margin: 4px 0; }
  .ap:not(.choosing) .sheet:has(> .draftc) > .btns { grid-column: 3; margin: 4px 0; }
  .ap:not(.choosing) .sheet .hcard { display: flow-root; --hlw: 200px; }
  .ap:not(.choosing) .sheet .hcard > :is(.hpic, .hn, div.mute, svg, .tr3) { float: left; clear: left; box-sizing: border-box; width: var(--hlw); margin: 0 0 4px; text-align: center; }
  .ap:not(.choosing) .sheet .hcard > .hpic { width: auto; margin-left: calc((var(--hlw) - 154px) / 2); }
  .ap:not(.choosing) .sheet .hcard > .hpic.framed { margin-left: calc((var(--hlw) - 178px) / 2); }
  .ap:not(.choosing) .sheet .hcard > svg { width: 190px; margin-left: calc((var(--hlw) - 190px) / 2); }
  .ap:not(.choosing) .sheet .hcard > .tr3 { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; }
  .ap:not(.choosing) .sheet .hcard > :not(.hpic, .hn, div.mute, svg, .tr3) { box-sizing: border-box; width: auto; max-width: none; margin: 0 0 8px calc(var(--hlw) + 14px); }
  .ap:not(.choosing) .sheet .hcard > .trial-card { margin: 0 0 8px calc(var(--hlw) + 14px) !important; } /* 열전·각성 카드는 글 속 style 로 margin 을 적어 둔다 */
}
`
