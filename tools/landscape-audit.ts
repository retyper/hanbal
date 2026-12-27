/**
 * 가로 화면 점검 — 형은 폰을 가로로 든다(12-01 「가로로볼때 레이아웃 잘못된데들 내가 고치라고 몇번이나 얘기했는데」).
 * 본편(realm.html)의 화면 상태를 차례로 열어 가로 크기 다섯에서 숫자로 잰다. 화면(UI)을 바꿨으면 커밋 전에 돌려 걸린 곳 0 을 본다.
 *
 *   node --experimental-strip-types tools/landscape-audit.ts [상태 이름…] [--size 1000x428[,…]] [--notch] [--shots] [--port 5174] [--base <주소>] [--jobs 2] [--dump] [--list]
 *     상태 이름 — 아래 STATES 의 name (여럿 · 없으면 전부) · 끝에 * 를 붙이면 앞 글자로 고른다(tab-*)
 *     --size     — 크기를 바꾼다 (기본 1000x428,932x400,844x390,780x360,667x375 · PC 는 1280x720 · 세로는 390x844)
 *     --notch    — 왼쪽 노치(env(safe-area-inset-left) = 44px)를 흉내 낸 판을 한 번 더 (크롬 Emulation.setSafeAreaInsetsOverride)
 *     --shots    — 걸리지 않은 상태도 찍어 둔다 (전/후 시트용) · 걸린 상태는 늘 찍는다(걸린 요소에 빨간 테)
 *     --dump     — 상태를 연 뒤 보이는 단추(data-act) 목록을 찍는다 (새 상태의 열기 순서를 짤 때)
 *     --list     — 상태 이름만 찍고 끝
 *     --hmr      — 바이트 HMR 새로 고침을 막지 않는다 (기본은 막는다: 재는 도중 다른 이가 src 를 고쳐도 판이 다시 읽히지 않게)
 *     --css 파일 — 판을 연 뒤 그 CSS 를 덧씌운다 (고치기 전 모습을 다시 찍는 전/후 그림용)
 *     --eval "js" — 열고 나서 페이지에서 돌려 값을 찍는다 (return 으로 · 고칠 곳을 파고들 때)
 *     --seq 3    — 상태를 연 뒤 0.4초 사이로 그만큼 더 찍는다 (<상태>-<크기>-t1.jpg … · 날씨·물살 같은 움직임을 볼 때)
 *     --lang en  — 영어 화면으로 연다 (기본 ko)
 *     --mouse    — PC(마우스)로 연다: 설치·진동 없이 Tap 대신 Click (기본은 폰 흉내)
 *     --save-file f.json — 가진 저장 파일로 연 지도(상태 이름 custom) · --pre "js" 로 연 뒤 할 일을 준다 (실제 판의 한 장면을 볼 때 · 12-27)
 *     --text     — 첫 크기에서 보이는 글을 <out>/text/<상태>.json 에 떠 둔다 (한글 조각 · 전/후 비교 · tools/i18n-shots.ts)
 *
 * 검사 (상태 × 크기마다)
 *   a 화면 밖 — 보이는 글·단추·그림이 뷰포트나 자기 판(가장 가까운 overflow:hidden 조상) 밖으로 나감
 *   b 글 잘림 — scrollWidth > clientWidth + 1 (nowrap · ellipsis · overflow hidden) 또는 세로로 잘렸는데 굴릴 수 없음
 *   c 굴림 — 굴리지 않기로 한 판(떴다 사라지는 상자 · 명령 판 · 궁전 · 사건 카드)에 세로 스크롤이 생김
 *   d 누름 — 글자끼리 포개짐(글 겹침) · 누르는 것끼리 겹침 · 크기(짧은 변) 36px 미만 (작은 칩은 아래 SMALL_OK 로 따로 둔다)
 *   e 그림 — 그림이 상자보다 커서 잘리거나, 글이 있는 상자의 70% 넘게 차지함
 *   f 빈 띠 — 판 안의 높이 40px 넘는 빈 머리 띠 · 내용 사이 60px 넘는 빈 칸 (PC 창은 화면 높이의 12% · 14%)
 *   g 가장자리 — 오른쪽 세로 탭 띠·왼쪽 노치와 겹침
 *   h 덜 덮음 — 첫 화면 쪽 판(.front)이 화면을 끝까지 덮지 않아 뒤 바탕이 샘
 * 결과: tools/out/landscape/report.md · report.json · 걸린 상태의 JPG(<상태>-<크기>.jpg · 빨간 테) · 끝에 「걸린 곳 N」 · 나가는 값 0/1
 * 판 저장은 tools/phone-save.ts 로 tools/out/landscape/saves/<kind>.json 을 만든다(없으면). 헤드리스 크롬 임시 프로필은 tools/tmp-root.ts (D 드라이브).
 * 런타임 의존성 없음 — 크롬 원격 디버깅(CDP)을 Node 내장 WebSocket 으로 (tools/phone-shot.ts · layout-check.ts 와 같은 길).
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from './tmp-root.ts'

const argv = process.argv.slice(2)
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
const flag = (n: string): boolean => argv.includes(`--${n}`)
const VALUED = new Set(['--size', '--port', '--base', '--jobs', '--part', '--out', '--css', '--eval', '--lang', '--seq', '--save-file', '--pre'])
const names = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1] ?? ''))
const OUT = opt('out') ?? 'tools/out/landscape'
const SAVE_DIR = `${OUT}/saves`
const PORT_APP = opt('port') ?? '5174'
/** --lang en — 영어 화면으로 연다 (기본 ko · docs/realm/I18N.md) */
const LANG = opt('lang') ?? 'ko'
const BASE = opt('base') ?? `http://localhost:${PORT_APP}` // --base https://retyper.github.io/hanbal 로 배포한 판을 잰다 (개발용 파일을 부르는 상태는 거기서 안 열린다)
const SIZES: Array<[number, number]> = (opt('size') ?? '1000x428,932x400,844x390,780x360,667x375').split(',').map((s) => s.split('x').map(Number) as [number, number])
const NOTCH = 44
const CHROMES = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

interface State {
  name: string
  /** 무엇을 보는 상태인가 (보고서에 한 줄) */
  what: string
  /** tools/phone-save.ts 판 — kind[@더 넘길 달] · 환경 값은 kind:K=V,K=V */
  save?: string
  /** 페이지에서 돌리는 열기 순서 (await 가능 · clk(sel, ms) · tab(id) · shut()) */
  pre: string
  /** 열었으면 이것이 보여야 한다 — 없으면 「못 엶」 */
  expect?: string
  /** 굴리지 않기로 한 판 — 그 안에 세로 스크롤이 생기면 c 로 센다 */
  noScroll?: string
  url?: string
  /** 열기 전에 심어 둘 localStorage (열전 기록처럼 realm 저장이 아닌 칸) */
  seed?: Record<string, string>
  /** 판을 심어 두되 이어 하기를 누르지 않고 첫 화면에 머문다 (12-08 형 「겹치잖아」 · 이어 하기 칸이 있는 첫 화면을 안 재서 로고와 겹친 걸 놓쳤다) */
  stayTitle?: boolean
  /** 크기마다 새로 연다 — 지도 둘레 단추처럼 열 때 화면에 맞춰 자리를 잡는 것 (돌리기만 하면 옛 자리 그대로라 잘려 보였다) */
  fresh?: boolean
}

// 열기 도우미 — layout-check.ts 와 같은 길 (data-act 로 찾아 누른다)
const HELP = `const W8 = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = async (sel, ms = 900) => { let e = document.querySelector(sel); for (let i = 0; !e && i < 40; i++) { await W8(200); e = document.querySelector(sel) } if (!e) throw new Error('없음 ' + sel); e.click(); await W8(ms) };
const shut = async () => { for (let i = 0; i < 3; i++) { const rc = document.querySelector('[data-act="rep-close"]'); if (!rc) break; rc.click(); await W8(900) } };
const tab = async (id, ms = 1300) => { await shut(); await clk('[data-act="tab"][data-tab="' + id + '"]', ms) };
const own = async (want) => { await shut(); for (const n of document.querySelectorAll('.nd:not([data-act])')) { n.click(); await W8(700); if (document.querySelector(want)) return } throw new Error('고을 없음 ' + want) };
const foe = async () => { await shut(); for (const n of document.querySelectorAll('.nd:not([data-act])')) { n.click(); await W8(700); if (document.querySelector('.nring:not(.own) .nrl, .nring:not(.own) [data-act="nr-diplo"]')) return } throw new Error('남의 고을 없음') };
const wild = async () => { await shut(); for (const n of document.querySelectorAll('.nd:not([data-act])')) { n.click(); await W8(700); if (document.querySelector('.nring [data-act="party-goal"], .nring [data-act="party-to"], .nring .nrwhy')) return } throw new Error('빈 땅 없음') };
`
const TITLE_MORE = `await clk('.fmore summary', 1000); const fm = document.querySelector('.fmore'); if (fm && !fm.open) { fm.open = true; await W8(700) }`

/** 카드 전투(합마다 깃발을 고르는 옛 화면 · 물 위 싸움에서 쓴다)를 도트 시험 길(px)로 바로 연다 — 두 편에 병종을 골고루 세운다 (병졸 그림 확인 · 12-25) */
const WAR_CARD = `{ const same = (p) => import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes(p)) ?? p); const [bf, rg, ai, rom] = await Promise.all([same('/src/ui/realm/battlefield.ts'), same('/src/realm/data/regions/index.ts'), same('/src/realm/ai.ts'), same('/src/i18n/roman.ts')]); const rm = rg.startRegion('mahan', 7, 'baekje'); rom.learnRealmNames(rm); const lord = (n) => rm.nodes[n]?.owner; const f = Object.values(rm.edges).flatMap((e) => lord(e.a) === rm.player && lord(e.b) && lord(e.b) !== rm.player ? [{ from: e.a, to: e.b, edge: e.id }] : lord(e.b) === rm.player && lord(e.a) && lord(e.a) !== rm.player ? [{ from: e.b, to: e.a, edge: e.id }] : [])[0]; const a = Object.values(rm.armies).find((x) => x.faction === rm.player && x.hero !== null); const foe = Object.values(rm.armies).find((x) => x.faction === lord(f.to)); a.at = f.from; a.march = { from: f.from, to: f.to, edge: f.edge, left: 1, ambush: false, aim: lord(f.to) }; a.mix = { spear: 200, shield: 150, axe: 50, bow: 150, horse: 60 }; if (foe) { foe.at = f.to; foe.march = null; foe.mix = { spear: 120, pike: 150, bow: 60, crossbow: 100, horse: 60 } } bf.openWar(document.querySelector('.ap'), rm, ai.aiOrders(rm), { art: '/realm/', px: true, me: rm.player, ding() {}, done() {} }); for (let i = 0; i < 60 && !document.querySelector('.wopen'); i++) await W8(100); await W8(2500); document.querySelector('.wopen')?.click(); for (let i = 0; i < 60 && document.querySelector('.wopen'); i++) await W8(100); await W8(2500); }`
/** 화면 상태 — app.ts 의 data-act · data-tab · 덮개 클래스(.modal · .sheet · .cere · .mcard · .scaskpop · .warnpop · .guidebox)를 근거로 */
const STATES: State[] = [
  // 첫 화면
  { name: 'start-gate', what: '시작 화면(아무 키나 누르세요)', pre: `await W8(3000)` },
  // 처음 누르면 트레일러 (trailer.ts · 형 12-07) — 자동 시험 브라우저는 시작 화면을 건너뛰니(wantStartGate) 트레일러를 바로 띄운다
  { name: 'trailer', what: '트레일러 (시작 화면을 처음 넘긴 뒤 · 설정의 트레일러 보기)', pre: `const tm = await import('/src/ui/realm/trailer.ts'); tm.playTrailer('/'); await W8(2500)`, expect: '#ktrailer video' },
  { name: 'title', what: '첫 화면', pre: '', expect: '.front.title' },
  { name: 'title-more', what: '첫 화면 더 보기(설정)', pre: TITLE_MORE, expect: '.fmore[open]' },
  { name: 'title-cont', what: '첫 화면(이어 하기 칸 있음 · 로고와 겹침)', save: 'none', stayTitle: true, pre: '', expect: '.front.title [data-act="continue"], .front.title .cont' },
  { name: 'newgame', what: '새 판 고르기(판)', pre: `await clk('[data-act="fr-new"]', 1500)` },
  { name: 'newgame-camp', what: '새 판 고르기(캠페인 장 목록)', pre: `await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200)`, expect: '.bcards.chaps' },
  { name: 'newgame-camp-wheel', what: '캠페인 장 목록을 마우스 휠로 옆으로 넘김(PC · 비평 12-26 #25)', pre: `await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200); const row = document.querySelector('.boards:not(.modes) .bcards'); row.dispatchEvent(new WheelEvent('wheel', { deltaY: 600, bubbles: true, cancelable: true })); await W8(700); if (row.scrollLeft > 0 || row.scrollWidth <= row.clientWidth) row.setAttribute('data-wheeled', '1')`, expect: '.bcards[data-wheeled]' },
  // 12-22 튜토리얼 다음 = 1장 마한 — 권하는 딱지가 붙은 두 화면과, 배우는 판 끝 단추(tut-next)가 여는 곳
  { name: 'newgame-next', what: '새 판 고르기(튜토리얼을 마침 · 캠페인에 권하는 딱지)', pre: `localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' })); await clk('[data-act="fr-new"]', 1500)`, expect: '.bmode.campaign .bmtx i' },
  { name: 'newgame-camp-next', what: '캠페인 장 목록(튜토리얼을 마침 · 1장에 딱지)', pre: `localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' })); await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200)`, expect: '.bcard[data-v="mahan"]' },
  { name: 'tut-next', what: '배우는 판 끝 단추를 누른 뒤(1장 마한 · 백제)', pre: `const b = document.querySelector('[data-act="fr-new"]'); b.dataset.act = 'tut-next'; await clk('[data-act="tut-next"]', 2500)`, expect: '.front.detail' },
  { name: 'newgame-free', what: '새 판 고르기(자유 게임 목록)', pre: `await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="free"]', 1200)`, expect: '.front.boards .bcards' },
  { name: 'newgame-board', what: '새 판 고르기(판 자세히)', pre: `await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200); await clk('[data-act="fr-board"]', 2000)` },
  { name: 'newgame-nation', what: '새 판 고르기(나라 자세히)', pre: `await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="campaign"]', 1200); await clk('[data-act="fr-board"]', 2000);`, expect: '.front.detail .dmap', noScroll: '.front.detail .dpanel' },
  // 형 12-16 「승리목표는 하나하나 임펙트있고 심플하게 · 넘기는거 여러장이어도」 — 자유 판 서막 셋째 장의 승리 카드 · 마지막 할 일 장
  { name: 'prologue-win', what: '자유 판 서막 · 승리 카드 첫 장(정복 승리)', pre: `localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' })); await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="free"]', 1200); await clk('[data-act="fr-board"][data-v="byeonhan-mini"]', 2000); await clk('[data-act="tier-pick"][data-v="1"]', 600); await clk('[data-act="fr-start"]', 2500); if (document.querySelector('[data-act="bring-go"]')) await clk('[data-act="bring-go"]', 2500); await clk('[data-act="pl-next"]', 800); await clk('[data-act="pl-next"]', 1800)`, expect: '.prologue .pwin' },
  { name: 'prologue-ways', what: '자유 판 서막 · 마지막 장(할 수 있는 일 · 첫 봄을 연다)', pre: `localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' })); await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="free"]', 1200); await clk('[data-act="fr-board"][data-v="byeonhan-mini"]', 2000); await clk('[data-act="tier-pick"][data-v="1"]', 600); await clk('[data-act="fr-start"]', 2500); if (document.querySelector('[data-act="bring-go"]')) await clk('[data-act="bring-go"]', 2500); for (let i = 0; i < 6 && !document.querySelector('.prologue .ways'); i++) await clk('[data-act="pl-next"]', 900); await new Promise((ok) => setTimeout(ok, 1200))`, expect: '.prologue .ways' },
  { name: 'newgame-nation2', what: '새 판 고르기(변한 나라 자세히 · 칭호 여럿)', pre: `localStorage.setItem('hanbal.realm.unlock', JSON.stringify({ won: [], tutorial: 'done' })); await clk('[data-act="fr-new"]', 1500); await clk('[data-act="fr-mode"][data-v="free"]', 1200); await clk('[data-act="fr-board"][data-v="byeonhan-mini"]', 2000); await clk('[data-act="tier-pick"][data-v="1"]', 600)`, expect: '.front.detail .dmap', noScroll: '.front.detail .dpanel' },
  { name: 'saves', what: '저장 창', pre: `await clk('[data-act="save-open-title"]', 1500)` },
  // 82-HARD 열전 출전 화면(「험」 켜기 줄)과 상점(산 강화 끄기) — 여울까지 깬 계정 · 험 켬 · 체력 칸 꺼 둠
  { name: 'lab-formation', what: '시험판 군대 편성 판 · 두 쌍 끼움(자리 넷 · 장수 열둘 · 같은 결 둘 이웃 = 번개 줄 · 형 12-24)', url: 'lab.html', pre: `for (let i = 0; i < 60 && !document.querySelector('#fmn .fmn-hero'); i++) await W8(500); for (const id of ['gj-suro', 'mh-onjo', 'dm-buyeo-1', 'sabeol-1']) { document.querySelector('#fmn [data-hero="' + id + '"]').click(); await W8(200) } await W8(500)`, expect: '#fmn .fmn-tag', noScroll: '#fmn' },
  { name: 'lab-formation-empty', what: '시험판 군대 편성 판 · 아무도 안 끼움(형 12-24)', url: 'lab.html', pre: `for (let i = 0; i < 60 && !document.querySelector('#fmn .fmn-hero'); i++) await W8(500)`, expect: '#fmn .fmn-go', noScroll: '#fmn' },
  { name: 'raid-menu', what: '열전 출전(험 켜기)', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 9000, "spent": 2000, "shop": {"might": 4, "vigor": 3, "armor": 2}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 5, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": true, "off": ["vigor"]}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('.hard-row .diff.hard'); i++) await W8(500)`, expect: '.hard-row .diff.hard' },
  { name: 'raid-breach60', what: '목책 돌파 60초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-breach60z', what: '목책 돌파 60초 멀리 보기 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(300); document.querySelector('#zoom')?.click(); await W8(900)`, expect: '#raid' },
  { name: 'raid-breach75', what: '목책 돌파 75초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop&at=75', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="75"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="75"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-breach90', what: '목책 돌파 90초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop&at=90', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="90"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="90"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-breach120', what: '목책 돌파 120초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop&at=120', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="120"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="120"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-breach180', what: '목책 돌파 180초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop&at=180', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="180"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="180"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-breach300', what: '목책 돌파 300초 재생(검수 도구)', url: 'raid.html?review&stage=palisade&maxshop', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="300"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="300"]').click(); await W8(800); for (let i = 0; i < 400 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(700)`, expect: '#raid' },
  { name: 'raid-won', what: '열전 토벌 완료 판(보상 그림 칸 · 형 12-24)', url: 'raid.html?review&stage=palisade&maxshop', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 300 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; document.querySelector('#resume')?.click(); await W8(400); window.__raid().state = 'won'; for (let i = 0; i < 40 && !document.querySelector('.panel.result'); i++) await W8(500); await W8(800)`, expect: '.panel.result' },
  { name: 'raid-plain-hero', what: '그린 비기 칸이 없는 장수(돌개)의 열전 판 · 비기 칸 확인용(--eval 로 찍는다 · 형 12-24 「이상한 3D」)', url: 'raid.html?review&stage=forest&maxshop&sprite=base-g-09-farmer-conscript&kit=spear&bust=g-09-farmer-conscript', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 300 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; document.querySelector('#resume')?.click(); await W8(600)`, expect: '#raid' },
  { name: 'raid-plain-noeul', what: '그린 비기 칸이 없는 장수(noeul)의 열전 판 · 비기 칸 확인용(--eval 로 찍는다 · 형 12-24 「이상한 3D」)', url: 'raid.html?review&stage=forest&maxshop&sprite=noeul&kit=bow&bust=w-66-saro-noeul', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 300 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; document.querySelector('#resume')?.click(); await W8(600)`, expect: '#raid' },
  { name: 'raid-plain-aro', what: '그린 비기 칸이 없는 장수(base-g-17-saro-isageum)의 열전 판 · 비기 칸 확인용(--eval 로 찍는다 · 형 12-24 「이상한 3D」)', url: 'raid.html?review&stage=forest&maxshop&sprite=base-g-17-saro-isageum&kit=sword&bust=g-17-saro-isageum', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="60"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="60"]').click(); await W8(800); for (let i = 0; i < 300 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; document.querySelector('#resume')?.click(); await W8(600)`, expect: '#raid' },
  { name: 'raid-breach-giant', what: '목책 돌파 불가사리 나온 뒤(12-09 형 「보스는 위 화면 밖에서 뭐 하는지」 · 「옆에 빈 공간」 · 두목과 장수가 한 화면에 · 길 폭 밖 땅 안 보임)', url: 'raid.html?review&stage=palisade&maxshop&at=380', pre: `for (let i = 0; i < 60 && !document.querySelector('.review-tools button[data-until="380"]'); i++) await W8(500); document.querySelector('.review-tools button[data-until="380"]').click(); await W8(800); for (let i = 0; i < 600 && document.querySelector('.review-tools button[data-until]').disabled; i++) await W8(500); document.querySelector('.review-tools').hidden = true; await W8(600); document.querySelector('#resume')?.click(); await W8(2500)`, expect: '#raid' },
  { name: 'raid-shop', what: '열전 상점(강화 끄기)', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 9000, "spent": 2000, "shop": {"might": 4, "vigor": 3, "armor": 2}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 5, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": true, "off": ["vigor"]}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('.hard-row .diff.hard'); i++) await W8(500); await clk('#open-shop', 1200)`, expect: '.shop-off' },
  // 장터 (형 12-15 「상점에 아무것도 없던데」) — 강화를 다 올린 손님은 장터부터 · 보따리 하나 든 채
  { name: 'raid-market', what: '열전 상점 장터', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 64536, "spent": 40000, "shop": {"might": 10, "vigor": 10, "armor": 5, "regen": 5, "haste": 5, "swift": 5, "magnet": 10, "wisdom": 5, "revive": 2, "reroll": 3, "greed": 5, "luck": 5}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 30, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": false, "off": [], "pack": ["crown"], "market": {"run": 30, "rolls": 0, "sold": []}}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('#open-shop'); i++) await W8(500); await clk('#open-shop', 1200)`, expect: '.stall .ware' },
  { name: 'raid-market-pick', what: '열전 장터 · 물건 하나 고름(설명 상자 · 상인 말 · 형 12-15)', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 64536, "spent": 40000, "shop": {"might": 10, "vigor": 10, "armor": 5, "regen": 5, "haste": 5, "swift": 5, "magnet": 10, "wisdom": 5, "revive": 2, "reroll": 3, "greed": 5, "luck": 5}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 30, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": false, "off": [], "pack": ["crown"], "market": {"run": 30, "rolls": 0, "sold": []}}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('#open-shop'); i++) await W8(500); await clk('#open-shop', 1200); await clk('.stall .ware', 900)`, expect: '.mk-card2' },
  { name: 'raid-market-poke', what: '열전 장터 · 안 산 채 상인을 건드림(가림 · 흡! 풍선 · 형 12-15)', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 64536, "spent": 40000, "shop": {"might": 10, "vigor": 10, "armor": 5, "regen": 5, "haste": 5, "swift": 5, "magnet": 10, "wisdom": 5, "revive": 2, "reroll": 3, "greed": 5, "luck": 5}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 30, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": false, "off": [], "pack": ["crown"], "market": {"run": 30, "rolls": 0, "sold": []}}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('#open-shop'); i++) await W8(500); await clk('#open-shop', 1200); { const st = window.setTimeout; window.setTimeout = ((f, ms, ...a) => st(f, (ms ?? 0) > 1000 ? 600000 : ms, ...a)) }; await clk('.stall .mk-keepb', 300)`, expect: '.mk-say.hup' },
  { name: 'raid-market-poke-warm', what: '열전 장터 · 산 뒤 상인을 건드림(좋아함 · 형 12-15)', url: 'raid.html', seed: { 'hanbal.raid.meta': '{"gold": 64536, "spent": 40000, "shop": {"might": 10, "vigor": 10, "armor": 5, "regen": 5, "haste": 5, "swift": 5, "magnet": 10, "wisdom": 5, "revive": 2, "reroll": 3, "greed": 5, "luck": 5}, "cleared": {"forest": true, "ford": true}, "best": {}, "runs": 30, "heroes": {}, "jackpots": {}, "hard": {}, "hardOn": false, "off": [], "pack": ["crown"], "market": {"run": 30, "rolls": 0, "sold": ["crown"]}}' }, pre: `for (let i = 0; i < 60 && !document.querySelector('#open-shop'); i++) await W8(500); await clk('#open-shop', 1200); { const st = window.setTimeout; window.setTimeout = ((f, ms, ...a) => st(f, (ms ?? 0) > 1000 ? 600000 : ms, ...a)) }; await clk('.stall .mk-keepb', 300)`, expect: '.mk-say:not(.hup):not([hidden])' },
  { name: 'credits', what: '만든 이', pre: `${TITLE_MORE} await clk('[data-act="credits-open"]', 1500)` },
  { name: 'dex', what: '도감', pre: `await clk('[data-act="dex-open"]', 2500)` },
  { name: 'tutorial', what: '배우는 판(튜토리얼 말풍선)', pre: `await clk('[data-act="fr-tutorial"]', 5000)` },
  { name: 'council-keep', what: '전략 회의 · 「군사를 얼마나 데려갈까」(7할만 · 모두 · 12-28)', pre: `await clk('[data-act="fr-tutorial"]', 4500); const I = await import('/src/i18n/index.ts'); const ask = I.t('agenda.t.keep'); const on = () => (document.querySelector('.stov')?.textContent ?? '').includes(ask); const go = ['.prologue button[data-act="pl-next"]', '.prologue.talk .sskip', '.prologue', '.stov [data-act="cn-skip"]', '.stov [data-act="cn-pick"]', '.stov .cnstage', '.nd[data-node="tut-gaetgol"][data-act="go"]', '.tok[data-army="a-us"]']; for (let i = 0; i < 40 && !on(); i++) { const e = go.map((q) => document.querySelector(q)).find((x) => x && x.getClientRects().length > 0); if (!e) break; e.click(); await W8(1100) } if (!on()) document.querySelector('.stov')?.remove(); await W8(1200)`, expect: '.stov' },
  { name: 'tutorial-marched', what: '배우는 판: 출정 명령을 낸 뒤 목표 띠(12-25 「다음 달」로 넘어가야)', pre: `await clk('[data-act="fr-tutorial"]', 4500); const go = ['.prologue button[data-act="pl-next"]', '.prologue.talk .sskip', '.prologue', '.stov [data-act="sortie-go"]', '.stov [data-act="cn-pick"]', '.stov .cnstage', '.nd[data-node="tut-gaetgol"][data-act="go"]', '.tok[data-army="a-us"]']; for (let i = 0; i < 40; i++) { const e = go.map((q) => document.querySelector(q)).find((x) => x && x.getClientRects().length > 0); if (!e) break; const was = e.matches('[data-act="sortie-go"]'); e.click(); await W8(1300); if (was) break }`, expect: '.tutb' },
  // 장의 서막 = 대화 (형 12-07 「대화하는 느낌이라고 생각해?? ai슬롭」) — 배우는 판 첫 말 · 둘째 사람 말 · 마지막 지령
  { name: 'prologue-talk', what: '서막 대화(첫 사람)', pre: `await clk('[data-act="fr-tutorial"]', 4500)`, expect: '.prologue.talk' },
  { name: 'prologue-talk2', what: '서막 대화(둘째 사람)', pre: `await clk('[data-act="fr-tutorial"]', 4500); await clk('.prologue.talk', 900)`, expect: '.prologue.talk.b1' },
  { name: 'prologue-order', what: '서막 마지막 지령', pre: `await clk('[data-act="fr-tutorial"]', 4500); await clk('.prologue.talk .sskip', 1200)`, expect: '.prologue.talk.ord' },
  // 본편 지도
  { name: 'map', what: '지도(아무것도 안 연 판)', save: 'none', pre: `await shut()`, expect: '.ap .next' },
  // 12-25 처음 온 사람: 자유 판의 목표 띠(이기는 조건 · 가까운 적 · 할 일) · 첫 달부터 징병이 막힌 가락
  { name: 'free-guya', what: '자유 판 목표 띠(가락)', save: 'none:NATION=guya', pre: `await shut()`, expect: '.goalb .gfstep' },
  { name: 'path-lord', what: '목표 띠 · 맹주를 고른 뒤 그 길의 할 일(12-26)', save: 'none@14:REGION=yeongnam,NATION=guya', pre: `await tab('nation'); await clk('[data-act="my-path"][data-path="suzerain"]', 700); await tab('nation'); await shut(); await W8(500)`, expect: '.goalb .gfstep' },
  { name: 'path-iron', what: '목표 띠 · 철과 뱃길을 고른 뒤 그 길의 할 일(12-26)', save: 'none:NATION=guya', pre: `await tab('nation'); await clk('[data-act="my-path"][data-path="ironsea"]', 700); await tab('nation'); await shut(); await W8(500)`, expect: '.goalb .gfstep' },
  { name: 'path-rite', what: '목표 띠 · 큰 제사를 고른 뒤 그 길의 할 일(12-26)', save: 'none:NATION=guya', pre: `await tab('nation'); await clk('[data-act="my-path"][data-path="rite"]', 700); await tab('nation'); await shut(); await W8(500)`, expect: '.goalb .gfstep' },
  { name: 'paths-go', what: '목표 띠의 「승리 조건」을 누르면 이기는 길 넷이 바로 보인다(12-26)', save: 'none:NATION=guya', pre: `await shut(); await clk('.goalb .gbgo', 900)`, expect: '.sheet .paths .path.pk' },
  { name: 'dip-serve', what: '손잡은 나라에도 속국 삼기 · 거절하면 맺은 사이가 끝난다(12-26)', save: 'none@3:REGION=mahan,NATION=baekje,TRUCE=1', pre: `await shut(); await tab('diplo'); await W8(1200); for (const b of document.querySelectorAll('button')) if (/^(OK|확인)/.test(b.textContent.trim())) b.click(); await W8(900); const f = document.querySelector('.sheet [data-act="fopen"]'); if (f) { f.click(); await W8(900) } const a = document.querySelector('[data-ask="tribute"]'); a && a.scrollIntoView({ block: 'center' }); await W8(400)`, expect: '[data-ask="tribute"]' },
  { name: 'skip-run', fresh: true, what: '「다음 일까지」 달이 넘어가는 중(팻말 · 누르면 멈춤 · 형 12-25)', save: 'none:NATION=guya', pre: `await shut(); const { P } = await import('/src/tune/params.ts'); const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === P.realm.skipMonthMs ? 0 : st(f, ms, ...a)); await clk('[data-act="skip-to"]', 700)`, expect: '.skpov .skpnow' },
  { name: 'skip-stop', fresh: true, what: '「다음 일까지」 멈춘 뒤(까닭 한 줄 · 묶은 보고 · 형 12-25)', save: 'none:NATION=guya', pre: `await shut(); await clk('[data-act="skip-to"]', 300); for (let i = 0; i < 60 && document.querySelector('.skpov'); i++) await W8(200); await W8(3500)`, expect: '.ap .next' },
  { name: 'free-guya-draft', what: '징병 탭 · 못 뽑는 까닭(가락)', save: 'none:NATION=guya', pre: `await tab('draft')`, expect: '.sheet' },
  { name: 'free-guya-diplo', what: '외교 탭 · 아는 나라 없음(가락)', save: 'none@8:NATION=guya', pre: `await tab('diplo')`, expect: '.sheet' },
  { name: 'diplo-met', what: '외교 탭 · 만난 나라 있음(백제) · 첫 나라 펼침', save: 'none@3:REGION=mahan,NATION=baekje', pre: `for (let i = 0; i < 12; i++) { const b = document.querySelector('.modal [data-act="land-ok"], .modal [data-act="report-close"], .modal [data-act="close"]') || [...document.querySelectorAll('.modal button')].find((x) => /^(OK|확인)/.test(x.textContent.trim())); if (!b) break; b.click(); await W8(700) } await tab('diplo'); await W8(1200); const f = document.querySelector('.sheet [data-act="fopen"]'); if (f) { f.click(); await W8(900) }`, expect: '.ap:not(.modal-open) .sheet .btn' },
  { name: 'set-panel', what: '설정 판(지도의 톱니 · Esc · 12-25)', save: 'none', pre: `await shut(); await clk('[data-act="set-open"]', 600)`, expect: '.setgb .gbx' },
  { name: 'report', what: '이번 달 보고판', save: 'none@8', pre: '', expect: '[data-act="rep-close"]' },
  { name: 'report-draft', fresh: true, what: '징병한 달의 보고: 새 군사가 군대에 드는 줄(12-28)', save: 'none:NATION=guya', pre: `await shut(); await tab('draft'); await clk('[data-act="auto-draft"]', 900); await shut(); await clk('[data-act="next"]', 900); for (let i = 0, top = 0; i < 60; i++) { const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2); if (mid?.closest('.repw') && document.querySelector('.repw .rrow')) { if (++top > 8) break; await W8(500); continue } top = 0; const b = [...document.querySelectorAll('.btn, .cok')].find((x) => !x.closest('.repw, .sheet, .next, .tr, nav') && x.getClientRects().length > 0 && document.elementFromPoint(x.getBoundingClientRect().x + x.offsetWidth / 2, x.getBoundingClientRect().y + x.offsetHeight / 2)?.closest('.btn, .cok') === x); b?.click(); await W8(500) } await W8(300)`, expect: '.repw .rrow' },
  { name: 'report-news', what: '이번 달 보고판(소식 많음 · 레벨 업)', save: 'news', pre: `for (let i = 0; i < 25; i++) { const b = document.querySelector('[data-act="land-ok"]'); if (!b) break; b.click(); await W8(400) } await W8(4500)`, expect: '.repw .rtally' },
  { name: 'big-war', what: '큰 장: 우리에게 전쟁을 걸어 옴(12-26)', save: 'big:BIG=war', pre: `await W8(2600)`, expect: '.landc .lacts [data-ask="truce"]' },
  { name: 'big-cooled', what: '큰 장: 동맹이 화친으로 식음(12-26)', save: 'big:BIG=cooled', pre: `await W8(2600)`, expect: '.landc .plotv.rift' },
  { name: 'big-broken', what: '큰 장: 화친을 깸(12-26)', save: 'big:BIG=broken', pre: `await W8(2600)`, expect: '.landc .plotv.rift' },
  { name: 'big-capital', what: '큰 장: 우리 도읍을 빼앗김(12-28)', save: 'big:BIG=capital', pre: `await W8(2600)`, expect: '.landc' },
  { name: 'big-famine', what: '큰 장: 곡식이 떨어짐(12-26)', save: 'big:BIG=famine', pre: `await W8(2600)`, expect: '.landc' },
  { name: 'big-burn', what: '큰 장: 우리 곳간이 불탐(12-26)', save: 'big:BIG=burn', pre: `await W8(2600)`, expect: '.landc .plotv' },
  { name: 'big-wound', what: '큰 장: 우리 장수가 화살을 맞음(12-26)', save: 'big:BIG=wound', pre: `await W8(2600)`, expect: '.landc .plotv' },
  { name: 'big-foil', what: '큰 장: 적의 공작을 막아 냄(12-26)', save: 'big:BIG=foil', pre: `await W8(2600)`, expect: '.landc .plotv' },
  { name: 'big-ended', what: '큰 장: 화친의 기한이 다함(소식판 카드)(12-26)', save: 'big:BIG=ended', pre: `await W8(2600)`, expect: '.repw .warc.calm [data-ask="truce"]' },
  { name: 'palace-up', what: '궁궐이 한 단 오른 장면 · 다음 달을 눌러 끝까지(12-26)', save: 'big:BIG=palnext', pre: `await shut(); await clk('.next', 3000); for (let i = 0; i < 24 && !document.querySelector('.gwov'); i++) { const b = document.querySelector('[data-act="land-ok"], [data-act="rep-close"]'); if (b) b.click(); await W8(700) } await W8(4200)`, expect: '.gwov.gw-done .gwgo' },
  { name: 'ask-tribute', what: '사신의 청(조공 바침 · 화면 가득 · 형 12-09 윗줄과 나라 이름 겹침)', save: 'ask', pre: '', expect: '.aud .audname' },
  { name: 'ask-demand', what: '사신의 청(내놓으라는 위협)', save: 'ask:ASK=demand', pre: '', expect: '.aud.threat .audname' },
  { name: 'report-lost', what: '보고판(진 싸움)', save: 'lost', pre: '', expect: '[data-act="rep-close"]' },
  { name: 'howwin', what: '진 싸움 뒤 이기는 법 띠', save: 'lost', pre: `await shut(); await W8(1200)` },
  { name: 'howwin-wall', what: '이기는 법 카드: 성벽 편 (12-26 새 그림)', save: 'lost', pre: `await shut(); await W8(1200); await clk('.lsn-bn', 700); for (let i = 0; i < 12 && !document.querySelector('.lsn-pg[data-id="wall"]'); i++) await clk('.lsn-nx', 260); await W8(700)`, expect: '.lsn-pg[data-id="wall"]' },
  { name: 'tab-army', what: '탭: 군대', save: 'none', pre: `await tab('army')`, expect: '.ap.sheet-open' },
  { name: 'skip-party', fresh: true, what: '「다음 일까지」가 개척단 일(새 마을이 섬 · 길이 막힘)에서 멈춘 뒤(12-28)', save: 'none:PARTY=1', pre: `const I = await import('/src/i18n/index.ts'); const seen = () => { const x = document.querySelector('.ap')?.textContent ?? ''; return x.includes(I.t('skip.village', { place: '\u0000' }).split('\u0000').pop().trim()) || x.includes(I.t('skip.stuck', { place: '\u0000' }).split('\u0000').pop().trim()) }; await shut(); for (let n = 0; n < 5 && !seen(); n++) { const go = document.querySelector('[data-act="skip-to"]'); if (!go || go.getClientRects().length === 0) { await shut(); await W8(500) } document.querySelector('[data-act="skip-to"]')?.click(); await W8(400); for (let i = 0; i < 80 && document.querySelector('.skpov'); i++) await W8(200); await W8(2500); if (!seen()) { for (let i = 0; i < 8; i++) { const c = [...document.querySelectorAll('.cskip, .copt:not([aria-disabled="true"])')].find((x) => x.getClientRects().length > 0); if (!c) break; c.click(); await W8(700) } await shut(); await W8(600) } } await W8(1200)`, expect: '.ap .next' },
  { name: 'map-party', what: '지도: 도읍에 군대와 채비하는 개척단이 나란히 (12-26)', save: 'none:PARTY=1', pre: `await shut()`, expect: '.map .tok .prept' },
  { name: 'map-iron', what: '지도: 장수 없는 철갑 군대(형 12-25)', save: 'none:IRON=2', pre: `await shut()`, expect: '[style*="iron-spear.png"], [src*="iron-spear.png"]' },
  { name: 'army-iron-dot', what: '철갑을 입힐 쇠가 모이면 군대 탭에 표시(형 12-25)', save: 'none:IRON=1', pre: `await shut()`, expect: '[data-tab="army"] .armdot' },
  { name: 'army-iron', what: '군대 판: 철제 강화 고르기(쇠 넉넉 · 형 12-25)', save: 'none:IRON=1', pre: `await tab('army'); if (document.querySelector('.armset')) await clk('.armset .btn', 700)`, expect: '.armgo' },
  { name: 'army-iron-new', what: '군대 판: 새 병종도 철갑을 입으면 섞인 군대(형 12-25)', save: 'none:IRON=3', pre: `await tab('army')`, expect: '.armgo' },
  { name: 'army-iron-set', what: '군대 판: 철제 강화를 건 뒤(형 12-25)', save: 'none:IRON=1', pre: `await tab('army'); if (!document.querySelector('.armset')) await clk('.armgo', 1200)`, expect: '.armset' },
  { name: 'army-iron-next', fresh: true, what: '철제 강화를 걸고 다음 달로 · 철갑 완성 장면이 진짜로 뜬다(형 12-25)', save: 'none:IRON=1', pre: `await tab('army'); if (document.querySelector('.armset')) await clk('.armset .btn', 700); await clk('.armgo', 700); await clk('[data-act="next"]', 500); for (let i = 0; i < 80 && !document.querySelector('.gwov.landed'); i++) { if (!document.querySelector('.gwov')) (document.querySelector('[data-act="rep-close"]') || document.querySelector('.nudge [data-act="next"]'))?.click(); await W8(400) } await W8(2600)`, expect: '.gwov.gw-armory.landed .gwnum' },
  { name: 'tab-draft', what: '탭: 징병', save: 'none', pre: `await tab('draft')`, expect: '.ap.sheet-open' },
  { name: 'tab-people', what: '탭: 백성', save: 'none@8', pre: `await tab('people')`, expect: '.ap.sheet-open' },
  { name: 'tab-diplo', what: '탭: 외교', save: 'none@8', pre: `await tab('diplo')`, expect: '.ap.sheet-open' },
  { name: 'tab-diplo-plot', what: '외교: 첩보(공작)', save: 'none@8', pre: `await tab('diplo'); await clk('[data-act="dmode"][data-v="plot"]', 1200)`, expect: '.ap.sheet-open' },
  { name: 'tab-diplo-scout', what: '외교: 정찰', save: 'none@8', pre: `await tab('diplo'); await clk('[data-act="dmode"]:not([data-v="envoy"]):not([data-v="plot"])', 1200)`, expect: '.ap.sheet-open' },
  { name: 'plot-open', what: '공작 고르기 상자', save: 'none@8', pre: `await tab('diplo'); await clk('[data-act="dmode"][data-v="plot"]', 1200); let ok = false; for (const c of document.querySelectorAll('.pochip[data-act="plot-open"]')) { if (c.getAttribute('aria-disabled') === 'true') continue; c.click(); await W8(1000); ok = true; break } if (!ok) throw new Error('공작 칩 없음')` },
  { name: 'tab-heroes', what: '탭: 장수(명령)', save: 'none', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000)`, expect: '.ap.sheet-open' },
  { name: 'tab-heroes-list', what: '장수 목록', save: 'none', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="mine"]', 1000)`, expect: '.ap.sheet-open' },
  { name: 'tab-nation', what: '탭: 나라', save: 'none', pre: `await tab('nation')`, expect: '.ap.sheet-open' },
  { name: 'nation-set-open', what: '탭: 나라 · 접어 둔 설정(그래픽·소리)을 폄 · 다시 그려도 펴진 채 (비평 12-26 #22)', save: 'none', pre: `await tab('nation'); await clk('.nset > summary', 500); await clk('[data-act="mute"]', 500); await clk('[data-act="mute"]', 500); document.querySelector('.nset')?.scrollIntoView({ block: 'start' }); await W8(300)`, expect: '.nset[open] input[type="range"]' },
  { name: 'nation-rec', what: '나라 탭의 추천 줄(일터 짓기 · 누르면 마을 안으로 · 비평 12-26 #22)', save: 'none', pre: `await tab('nation')`, expect: '.todochip.narec[data-act="town-in"]' },
  { name: 'nation-rec-go', what: '나라 탭 추천 줄을 눌러 마을 안 그 일터로', save: 'none', pre: `await tab('nation'); await clk('.todochip.narec', 4500)`, expect: '.tvfh' },
  { name: 'tab-nation-mypath', what: '탭: 나라 · 내 길(철과 뱃길) 고름 (12-15 가7)', save: 'none', pre: `await tab('nation'); const k = document.querySelector('[data-act="my-path"][data-path="ironsea"]'); k && k.scrollIntoView({ block: 'center' }); await clk('[data-act="my-path"][data-path="ironsea"]', 900); const m = document.querySelector('.path.mine'); m && m.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 300))`, expect: '.path.mine' },
  { name: 'tab-palace', what: '탭: 궁전', save: 'palace:PALACE=2', pre: `await tab('palace')`, expect: '[data-act="seat-open"]', noScroll: '.pal2-gbox, .townv' },
  { name: 'tab-palace1', what: '궁전(큰 마루 집 · 1단)', save: 'palace:PALACE=1', pre: `await tab('palace')`, expect: '[data-act="seat-open"]', noScroll: '.pal2-gbox, .townv' },
  { name: 'tab-palace4', what: '궁전(토성 궁성 · 세 자리)', save: 'palace:PALACE=4', pre: `await tab('palace')`, expect: '[data-act="seat-open"]', noScroll: '.pal2-gbox, .townv' },
  { name: 'tab-palace-build', what: '궁전 높이는 중(비계 그림 · 형 12-08 「철조망」)', save: 'palace:PALACE=1', pre: `await tab('palace'); await clk('.pal2-raise [data-act="palace"]', 1200)`, expect: '.pal2-scaf', noScroll: '.pal2-gbox, .townv' },
  { name: 'tab-heroes-jail', what: '장수: 옥에 가둔 적장', save: 'captive', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="jail"]', 1000)`, expect: '.ap.sheet-open' },
  // 물음표 설명 — 그림 카드 격자 (형 12-08 「텍스트 고봉밥」)
  { name: 'guide-draft', what: '설명: 징병(그림 카드)', save: 'none', pre: `await tab('draft'); await clk('[data-act="guide"][data-k="draft"]', 900)`, expect: '.guidebox .gcard', noScroll: '.gbx2' },
  { name: 'guide-people', what: '설명: 백성(그림 카드 · 하나 펼침)', save: 'none@8', pre: `await tab('people'); await clk('[data-act="guide"][data-k="people"]', 900); await clk('.gcard.more', 500)`, expect: '.guidebox .gcard.on', noScroll: '.gbx2' },
  { name: 'help', what: '도움말', save: 'none', pre: `await tab('nation'); await clk('[data-act="help"]', 1200)` },
  { name: 'woo-hero', what: '갇힌 적장 자세히 · 마음의 벽 · 맡길 장수 (12-25)', save: 'captive', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="jail"]', 1000); await clk('.sheet [data-act="hero"]', 1400)`, expect: '.dp-wall' },
  { name: 'woo-pick', what: '회유할 장수 고르기 상자 (12-25)', save: 'captive', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="jail"]', 1000); await clk('.sheet [data-act="hero"]', 1400); await clk('[data-act="dp-pick"]', 1000)`, expect: '.dp-box .dp-grid' },
  { name: 'hero', what: '장수 자세히', save: 'captive', pre: `await tab('heroes'); await clk('[data-act="hero"]', 1400)`, expect: '.ap.sheet-open' },
  { name: 'cmd-post', what: '명령: 고을지기', save: 'none', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="post"]', 1300)`, noScroll: '.modal' },
  { name: 'cmd-lead', what: '명령: 군사 지휘', save: 'none', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="lead"]', 1300)`, noScroll: '.modal' },
  { name: 'cmd-envoy', what: '명령: 사신', save: 'none@8', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="envoy"]', 1300)`, noScroll: '.modal' },
  { name: 'cmd-plot', what: '명령: 공작', save: 'none@8', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="plot"]', 1300)`, noScroll: '.modal' },
  { name: 'cmd-exp', what: '명령: 원정', save: 'none', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="exp"]', 1300); const hs = document.querySelectorAll('[data-act="cmd-hero"]'); if (hs[1]) { hs[1].click(); await W8(1000) }`, noScroll: '.modal' },
  { name: 'cmd-wed', what: '명령: 혼인', save: 'none@8', pre: `await tab('heroes'); await clk('[data-act="htab"][data-v="cmd"]', 1000); await clk('.cmdc[data-job="wed"]', 1300); const hs = document.querySelectorAll('[data-act="cmd-hero"]'); if (hs[1]) { hs[1].click(); await W8(1000) }`, noScroll: '.modal' },
  { name: 'node-ring', fresh: true, what: '우리 고을 둘레 단추', save: 'none', pre: `await own('[data-act="town-in"]')`, expect: '.nring .nrb, .nring .nrh' },
  { name: 'node-ring-def', fresh: true, what: '목책 두른 고을 둘레 단추(방어)', save: 'pincer:FENCE=1', pre: `await own('[data-act="town-in"]'); await W8(300)`, expect: '.nring [data-act="nr-def"]' },
  { name: 'node-detail-def', what: '고을 자세히의 방어 칸(목책 · 해자 · 함정)', save: 'pincer:FENCE=1', pre: `await own('[data-act="town-in"]'); await clk('.nring [data-act="nr-def"]', 1400); await clk('.sheet [data-act="trap"]', 900)`, expect: '.sheet [data-act="trap"]', noScroll: '.sheet' },
  { name: 'node-detail', what: '우리 고을 자세히(판)', save: 'pincer', pre: `await own('[data-act="town-in"]'); await clk('.nring [data-act="nr-more"]', 1400)`, expect: '.ap.sheet-open' },
  { name: 'draft-lock', what: '고을 징병: 건물이 있어야 열리는 병종(형 12-23)', save: 'pincer', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig .lk'); if (b) { b.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig .lk' },
  { name: 'draft-units', what: '고을 징병: 대장간·장정 마을이 선 도읍에서 투석기를 고름(값 · 강함/약함 · 형 12-24)', save: 'pincer:UNITS=1', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig [data-unit="catapult"]:not(.lk)'); if (b) { b.click(); await W8(700); document.querySelector('.dbig [data-unit="catapult"]')?.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig [data-unit="catapult"].on' },
  { name: 'draft-axe', what: '고을 징병: 목수 마을 2단이 선 도읍에서 도끼병을 고름(값 · 강함/약함 · 형 12-25)', save: 'pincer:UNITS=1', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig [data-unit="axe"]:not(.lk)'); if (b) { b.click(); await W8(700); document.querySelector('.dbig [data-unit="axe"]')?.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig [data-unit="axe"].on' },
  { name: 'draft-slinger', what: '고을 징병: 장정 마을이 선 도읍에서 돌팔매병을 고름(값 · 강함/약함 · 형 12-25)', save: 'pincer:UNITS=2', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig [data-unit="slinger"]:not(.lk)'); if (b) { b.click(); await W8(700); document.querySelector('.dbig [data-unit="slinger"]')?.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig [data-unit="slinger"].on' },
  { name: 'draft-scout', what: '고을 징병: 말 목장 2단이 선 도읍에서 척후를 고름(값 · 강함/약함 · 형 12-25)', save: 'pincer:UNITS=2', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig [data-unit="scout"]:not(.lk)'); if (b) { b.click(); await W8(700); document.querySelector('.dbig [data-unit="scout"]')?.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig [data-unit="scout"].on' },
  { name: 'draft-firebow', what: '고을 징병: 대장간 2단이 선 도읍에서 불화살병을 고름(값 · 강함/약함 · 형 12-25)', save: 'pincer:UNITS=2', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); const b = document.querySelector('.dbig [data-unit="firebow"]:not(.lk)'); if (b) { b.click(); await W8(700); document.querySelector('.dbig [data-unit="firebow"]')?.scrollIntoView({ block: 'center' }); await W8(400); break } }`, expect: '.dbig [data-unit="firebow"].on' },
  { name: 'town-opens', what: '마을 안 빈 터: 건물 칸에 여는 병종 그림(장정 마을 = 장창병 · 대장간 = 투석기 · 형 12-24)', save: 'town:TOWN=idle', pre: `await own('[data-act="town-in"]'); await clk('[data-act="town-in"]', 4500); document.querySelector('button.tvlot2.empty')?.click(); /* 이름표(.tvtag)도 town-lot 이라 그림 없는 것을 찾으면 첫 이름표를 눌렀다 */ await new Promise(r => setTimeout(r, 900))`, expect: '.tvtile .tvopen .tvpi' },
  { name: 'node-tax', what: '우리 고을 세율 세 칸 (12-15)', save: 'pincer', pre: `await own('[data-act="town-in"]'); await clk('.nring [data-act="nr-more"]', 1400); document.querySelector('.taxrow')?.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 400))`, expect: '.taxrow' },
  { name: 'node-detail-cap', what: '도읍 자세히(전군 집결 · 경계 강화)', save: 'pincer', pre: `await shut(); const cap = document.querySelector('.nd.cap, .nd[data-cap]'); const nds = [...document.querySelectorAll('.nd:not([data-act])')]; for (const n of (cap ? [cap, ...nds] : nds)) { n.click(); await W8(700); if (document.querySelector('.nring [data-act="rally"]')) break } await clk('.nring [data-act="nr-more"]', 1400)`, expect: '[data-act="rally"]' },
  // 형 12-01 스크린샷의 판 — 고을 자세히에서 「경계 강화」·「전군 집결」 자리까지 굴려 둔다 (전/후 그림)
  { name: 'node-rally', what: '고을 자세히: 경계 강화 · 전군 집결 자리(형 12-01 스크린샷)', save: 'pincer', pre: `await shut(); for (const n of document.querySelectorAll('.nd:not([data-act])')) { n.click(); await W8(700); if (document.querySelector('.nring [data-act="rally"]')) break } await clk('.nring [data-act="nr-more"]', 1400); const g = document.querySelector('.sheet [data-act="guard"]'); const sh = document.querySelector('.sheet'); sh.scrollTop += g.getBoundingClientRect().top - sh.getBoundingClientRect().top - 40; await W8(500)`, expect: '.sheet [data-act="rally"]' },
  { name: 'node-foe', fresh: true, what: '남의 고을 곁 카드', save: 'none', pre: `await foe()`, expect: '.nring .nrb, .nring .nrh' },
  { name: 'node-foe-detail', what: '남의 고을 자세히', save: 'none', pre: `await foe(); await clk('.nring [data-act="nr-more"]', 1400)`, expect: '.ap.sheet-open' },
  { name: 'node-wild', fresh: true, what: '빈 땅 카드', save: 'none', pre: `await wild()`, expect: '.nring .nrb, .nring .nrh' },
  { name: 'army-sel', fresh: true, what: '군대 고름(지도 띠)', save: 'none', pre: `await shut(); await clk('.tok', 1200)`, expect: '.selbar' },
  { name: 'map-soldiers', fresh: true, what: '지도 · 장수 없는 군대의 병졸(우리 파란 옷 · 남 삼베 옷 · 형 12-25)', save: 'none', pre: `await shut(); const m = await import('/src/ui/realm/map-unit.ts'); const t = document.querySelector('.tok.unit'); const base = t.querySelector('.squad'); const kinds = ['spear','shield','bow','horse','crossbow','pike','axe','militia']; const box = document.createElement('div'); box.className = 'map ms-row'; box.style.cssText = 'position:absolute;left:' + Math.round(innerWidth * .3) + 'px;top:60px;width:' + Math.round(innerWidth * .58) + 'px;height:300px;z-index:30;background:none;transform:none'; for (const mine of [true, false]) kinds.forEach((k, i) => { const c = t.cloneNode(true); c.className = 'tok unit' + (mine ? '' : ' foe'); c.style.cssText += ';position:absolute;left:' + Math.round(26 + i * (innerWidth * .58 - 92) / 7) + 'px;top:' + (mine ? 70 : 200) + 'px'; const q = m.mapSquad([k], undefined, '/realm/', mine)[0]; const sq = c.querySelector('.sq'); sq.className = 'sq v2'; sq.style.setProperty('--ar', q.ar); sq.style.setProperty('--r', q.r); sq.querySelector('u').style.backgroundImage = 'url(' + q.src + ')'; box.append(c) }); document.querySelector('.ap').append(box); await W8(1200)`, expect: '.ms-row .tok' },
  { name: 'cut-map', fresh: true, what: '지도 말 위의 쌀 표(형 12-23)', save: 'cut', pre: `await shut(); document.querySelector('.food-alert').scrollIntoView({ block: 'center', inline: 'center' }); await W8(500)`, expect: '.food-alert' },
  { name: 'cut-sel', what: '끊긴 고을의 군대 고름(쌀 표 · 군량 상자 · 형 12-23)', save: 'cut', pre: `await shut(); await clk('.tok[data-army="cut-1"]', 1200)`, expect: '.selbar .tfood' },
  { name: 'cut-node', what: '끊긴 고을 자세히(군량 상자)', save: 'cut', pre: `for (const n of document.querySelectorAll('.nd:not([data-act])')) { await shut(); n.click(); await W8(700); const m = document.querySelector('.nring.own [data-act="nr-more"]'); if (!m) continue; m.click(); await W8(900); if (document.querySelector('.sheet .tfood')) break }`, expect: '.sheet .tfood' },
  { name: 'council', fresh: true, what: '전략 회의(남한산 군대로 금현성을 누름 · 영어로 한글이 새던 곳 · 12-25)', save: 'none:REGION=mahan,NATION=baekje', pre: `await shut(); await clk('.tok[data-army="a-mh-us2"]', 1200); await clk('[data-act="go"][data-node="mh-geumhyeon"]', 2500)`, expect: '.stov' },
  { name: 'council-opts', fresh: true, what: '전략 회의 · 고름 화면(양옆이 검지 않나 · 12-25)', save: 'none:REGION=mahan,NATION=baekje', pre: `await shut(); await clk('.tok[data-army="a-mh-us2"]', 1200); await clk('[data-act="go"][data-node="mh-geumhyeon"]', 2500); await clk('[data-act="cn-skip"]', 900)`, expect: '.stov' },
  { name: 'council-sum', fresh: true, what: '전략 회의 · 마지막 정리와 출정 단추(12-25)', save: 'none:REGION=mahan,NATION=baekje', pre: `await shut(); await clk('.tok[data-army="a-mh-us2"]', 1200); await clk('[data-act="go"][data-node="mh-geumhyeon"]', 2500); for (let i = 0; i < 12; i++) { const b = document.querySelector('.stov [data-act="cn-skip"], .stov [data-act="cn-pick"]'); if (!b) break; b.click(); await W8(500) } await W8(600)`, expect: '.stov' },
  { name: 'council-man', fresh: true, what: '전략 회의 · 직접 정한다(군사 절반 · 길 · 군량 · 12-27)', save: 'none:REGION=mahan,NATION=baekje', pre: `await shut(); await clk('.tok[data-army="a-mh-us2"]', 1200); await clk('[data-act="go"][data-node="mh-geumhyeon"]', 2500); for (let i = 0; i < 12; i++) { const b = document.querySelector('.stov [data-act="cn-skip"]') ?? [...document.querySelectorAll('.stov [data-act="cn-pick"]')].pop(); if (!b) break; b.click(); await W8(500) } await W8(600); if (!document.querySelector('.stov .sortiep')) await clk('.stov [data-act="st-man"]', 700); await clk('.stov [data-act="sqall"][data-v="half"]', 800)`, expect: '.stov .sortiep' },
  { name: 'army-order', fresh: true, what: '군대 판 · 이번 달 떠나기로 한 군대(출정 거두기 · 12-27)', save: 'none:REGION=mahan,NATION=baekje', pre: `await shut(); await clk('.tok[data-army="a-mh-us2"]', 1200); await clk('[data-act="go"][data-node="mh-geumhyeon"]', 2500); for (let i = 0; i < 12; i++) { const b = document.querySelector('.stov [data-act="cn-skip"]') ?? [...document.querySelectorAll('.stov [data-act="cn-pick"]')].pop(); if (!b) break; b.click(); await W8(500) } await W8(600); await clk('.stov [data-act="sortie-go"]', 900); { const w = document.querySelector('.warnpop [data-act="warn-yes"]'); if (w) { w.click(); await W8(1100) } } await shut(); await tab('army'); await W8(800)`, expect: '[data-act="sortie-cancel"]' },
  { name: 'army-sheet', what: '군대 자세히(명령 판)', save: 'none', pre: `await tab('army'); const a = document.querySelector('.sheet [data-act="open"], .sheet .acard'); if (a) { a.click(); await W8(1200) }`, expect: '.ap.sheet-open' },
  { name: 'town', what: '마을 안 보기', save: 'town', pre: `await own('[data-act="town-in"]'); await clk('[data-act="town-in"]', 4500)` },
  { name: 'town-up', what: '마을 안 지은 터 · 단 올리기(낮은 폰에서 「2단 · 3단」 글자가 잘리던 것 · 12-28)', save: 'town:TOWN=idle', pre: `await own('[data-act="town-in"]'); await clk('[data-act="town-in"]', 4500); document.querySelector('button.tvlot2.work')?.click(); await new Promise(r => setTimeout(r, 900))`, expect: '.tvup .tvnxt b' },
  { name: 'town-lot', what: '마을 안 빈 터 · 일터 고르기 (12-15 길 표)', save: 'town', pre: `await own('[data-act="town-in"]'); await clk('[data-act="town-in"]', 4500); document.querySelector('button.tvlot2.empty')?.click(); /* 이름표(.tvtag)도 town-lot 이라 그림 없는 것을 찾으면 첫 이름표를 눌렀다 */ await new Promise(r => setTimeout(r, 900))`, expect: '.tvtile' },
  { name: 'town-rush', what: '마을 안 짓는 터 · 곡식으로 서두르기 (12-15 가9)', save: 'town', pre: `await own('[data-act="town-in"]'); await clk('[data-act="town-in"]', 4500); for (let i = 0; i < 6; i++) { const b = document.querySelectorAll('[data-act="town-lot"]')[i]; if (!b) break; b.click(); await new Promise(r => setTimeout(r, 600)); if (document.querySelector('[data-act="town-rush"]')) break }`, expect: '[data-act="town-rush"]' },
  { name: 'great', what: '큰 공사 상자', save: 'great', pre: `await tab('palace'); await clk('[data-act="pal-great"]', 1500)`, noScroll: '.modal, .plbox' },
  { name: 'great-done', what: '큰 공사 완공 장면(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; g.greatShow(document.querySelector('.ap'), { kind: 'done', art: [1, 2, 3].map((i) => A + 'event-wonder-furnace-' + i + '.jpg').concat(A + 'event-wonder-furnace.jpg'), head: '큰 공사를 마쳤습니다', title: '큰 쇠부리 가마', sub: '구야국 도읍에 섰습니다', chips: ['<img src="/realm/icon/wonder-furnace.png" alt="">쇠 산출 +25%'] }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-beaten', what: '남이 먼저 지은 큰 공사(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; g.greatShow(document.querySelector('.ap'), { kind: 'beaten', art: [A + 'event-wonder-dolmen.jpg'], head: '다른 나라가 먼저 지었습니다', title: '구야국 · 고인돌 큰 무덤', sub: '아직 지을 수 있는 큰 공사: 솟대 숲 · 큰 쇠부리 가마 · 소도 큰 제단', flag: '<img src="/realm/icon/good-tribute-bell.png" alt="">', chips: ['<img src="/realm/icon/wonder-dolmen.png" alt="">구야국 도읍을 차지하면 우리 것이 됩니다', '<img src="/realm/icon/good-rice.png" alt="">곡식 1240섬을 돌려받았습니다'], go: { label: '어디에 섰나 보기', run() {} } }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-race', what: '남이 같은 큰 공사를 짓기 시작함(12-26)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; const { t } = await import('/src/i18n/index.ts'); const F = '<img src="/realm/icon/good-tribute-bell.png" alt="">'; g.greatShow(document.querySelector('.ap'), { kind: 'race', art: [A + 'event-wonder-dolmen-1.jpg'], head: t('gw.raceHead'), title: t('gw.byWho', { f: '구야국', what: '고인돌 큰 무덤' }), sub: t('gw.raceSub', { p: 50 }), flag: F, chips: ['<img src="/realm/icon/wonder-dolmen.png" alt="">' + t('gw.raceUs', { n: 2, m: 4 }), F + t('gw.raceThem', { f: '구야국', lo: 0, hi: 1, m: 4 })], go: { label: t('gw.raceGo'), run() {} } }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-tribute', what: '속국의 첫 공물(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; g.greatShow(document.querySelector('.ap'), { kind: 'gain', art: [A + 'event-court-tribute-in.jpg'], head: '속국이 공물을 바쳤습니다', title: '추화국', sub: '계절마다 바칩니다 · 앞으로 11번', flag: '<img src="/realm/icon/good-tribute-bell.png" alt="">', chips: ['<img src="/realm/icon/good-rice.png" alt="">+1240', '<img src="/realm/icon/treasure-iron-ingots.png" alt="">+85'] }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-pay', what: '우리가 바치는 첫 공물(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; g.greatShow(document.querySelector('.ap'), { kind: 'loss', art: [A + 'event-court-tribute-out.jpg'], head: '섬기는 나라에 공물을 바쳤습니다', title: '추화국', sub: '계절마다 바칩니다 · 앞으로 11번', flag: '<img src="/realm/icon/good-tribute-bell.png" alt="">', chips: ['<img src="/realm/icon/good-rice.png" alt="">-1240', '<img src="/realm/icon/treasure-iron-ingots.png" alt="">-85'] }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-oath', what: '속국이 맹세를 깼다(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const A = '/realm/event/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; g.greatShow(document.querySelector('.ap'), { kind: 'loss', art: [A + 'event-court-vassal-break.jpg'], head: '속국이 맹세를 깼습니다', title: '추화국', sub: '이제 공물이 오지 않습니다', flag: '<img src="/realm/icon/good-tribute-bell.png" alt="">', chips: [] }, kit); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.gwov').click(); await new Promise((r) => setTimeout(r, 1800))`, expect: '.gwov.landed' },
  { name: 'great-armory', what: '철갑 완성 장면(형 12-25)', save: 'great', pre: `await shut(); const g = await import('/src/ui/realm/greatshow.ts'); const m = await import('/src/ui/realm/armory.ts'); const A = '/realm/'; const kit = { esc: (x) => x, ok: '확인', life: () => 60000, step() {}, land() {}, chip() {}, close() {} }; const chip = (k, n, a, b) => k.map((x) => m.armFig(x, A)).join('') + '<span class="armcnt"><small>' + n + '</small><span>전투력 <em class="gwnum" data-from="' + a + '" data-to="' + b + '">' + b + '</em></span></span>'; g.greatShow(document.querySelector('.ap'), { kind: 'armory', art: [A + 'event/event-armory-1.jpg', A + 'event/event-armory-2.jpg'], head: '대장간', title: '철갑 완성', sub: '군사 1,240명이 철갑을 입었습니다', chips: [chip(['spear', 'horse'], '소서노의 군대', 1180, 1420), chip(['shield', 'bow'], '감실의 군대', 640, 960), chip(['axe'], '진하의 군대', 210, 252)] }, kit); await new Promise((r) => setTimeout(r, 5200))`, expect: '.gwov.landed' },
  { name: 'seat-room', what: '궁전 · 첫 자리 고르기(2단 · 형 12-25)', save: 'palace:PALACE=pick', pre: `await tab('palace')`, expect: '.pal2-seat.choose', noScroll: '.pal2-gbox, .townv' },
  { name: 'seat-choose', what: '첫 자리에 앉힐 장수(2단 · 형 12-25)', save: 'palace:PALACE=pick', pre: `await tab('palace'); await clk('.pal2-seat.choose', 1500)`, expect: '.cjov', noScroll: '.modal, .plbox' },
  { name: 'seat', what: '장수 고르기 상자(궁전 자리)', save: 'palace:PALACE=4', pre: `await tab('palace'); await clk('[data-act="seat-open"]', 1500)`, noScroll: '.modal, .plbox' },
  { name: 'court', what: '조정 건의 · 앉은 두 사람(형 12-25)', save: 'court:COURT=two', pre: `await W8(600)`, expect: '.courtc' },
  { name: 'court-done', what: '조정 건의 · 고른 뒤 다음 달 보고', save: 'court:COURT=two', pre: `await clk('.courtc .copt', 1200); if (document.querySelector('.courtc')) throw new Error('골랐는데 카드가 남았다'); await shut(); await clk('[data-act="next"]', 9000)`, expect: '.mcard' },
  { name: 'court-out', what: '조정 건의 · 자리 없는 이가 맞은편', save: 'court:COURT=out', pre: `await W8(600)`, expect: '.courtc' },
  { name: 'court-one', what: '조정 건의 · 한 사람뿐', save: 'court:COURT=one', pre: `await W8(600)`, expect: '.courtc' },
  { name: 'court-want', what: '자리를 청한다', save: 'court:COURT=want', pre: `await W8(600)`, expect: '.courtc' },
  { name: 'card-quarrel', what: '사건 카드(다툼 · 고르기 셋)', save: 'quarrel-town', pre: `await W8(600)` },
  { name: 'card-quarrel-pick', what: '사건 카드(고을 다툼 · 고르는 단계)', save: 'quarrel-town', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-feast', what: '사건 카드(잔치 다툼)', save: 'quarrel-feast', pre: `await W8(600)` },
  { name: 'card-romance', what: '사건 카드(연정)', save: 'romance', pre: `await W8(600)` },
  { name: 'card-exile', what: '사건 카드(망명객)', save: 'exile', pre: `await W8(600)` },
  { name: 'card-exile-pick', what: '사건 카드(망명객 · 고르는 단계)', save: 'exile', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-fugitive-pick', what: '사건 카드(도망자 · 고르는 단계)', save: 'fugitive', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-poor', what: '사건 카드(연정 · 곡식이 모자라 잠긴 답 · 12-27)', save: 'romance-poor', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-bandits', what: '사건 카드(도적 · 막으러 가는 이의 얼굴)', save: 'bandits', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-redsail', what: '사건 카드(붉은 돛의 손님 · 12-27)', save: 'redsail', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-endless', what: '이긴 뒤 이어 하는 판에도 뜨는 사건 카드 (12-27)', save: 'romance-endless', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-fugitive', what: '사건 카드(도망자)', save: 'fugitive', pre: `await W8(600)` },
  { name: 'card-echo-sodo', what: '뒷일 카드(소도에서 나온 사람 · 그때 한 줄 · 형 12-25)', save: 'sodothanks', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-echo-pack', what: '뒷일 카드(묶어 둔 짐 · 두 장수 얼굴)', save: 'feudpack', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-echo-raid', what: '뒷일 카드(다시 온 도적 · 답 셋)', save: 'raidagain', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-echo-weir', what: '뒷일 카드(그해 쌓은 보)', save: 'weirfull', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-beats', what: '사건 카드 자막: 짧은 해설 줄은 둘씩 (비평 12-26 #24)', save: 'smithbig', pre: `await W8(600)`, expect: '.cardc.story .csub' },
  { name: 'card-smith3', what: '사건 카드(대장장이 · 투석기까지 답 셋)', save: 'smithbig', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  { name: 'card-lend', what: '사건 카드(풍년 조짐 · 이웃에 꿔 준다)', save: 'bountylend', pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' },
  // 내 판이 부르는 카드 (형 12-26) — 얼굴 줄 · 확률 답 · 답 셋 · 긴 제목 · 자막 단계의 각성 영상
  ...['captiveKin', 'veterans', 'elders', 'refugees', 'lostEnvoy', 'oldFlag', 'granaryRats', 'vassalPlea', 'tiredBuilders', 'awakenCrowd', 'omenCalf', 'sworn'].map((k): State => (
    { name: `card-my-${k}`, what: `내 판 카드(${k} · 고르는 단계)`, save: `my-${k}`, pre: `await clk('[data-act="card-skip"]', 900)`, expect: '.cardc .copt' })),
  { name: 'card-my-film', what: '내 판 카드(각성한 장수를 보러 온 사람들 · 자막 단계의 각성 영상)', save: 'my-awakenCrowd', pre: `await W8(1500)`, expect: '.cardc.story video.cwake' },
  { name: 'card-fest', what: '제천 대회 카드', save: 'fest:FEST=card', pre: `await W8(600)` },
  { name: 'cap-throw', fresh: true, what: '사로잡는 순간 · 오랏줄이 감기는 때(12-26)', save: 'none:NATION=guya', pre: `await shut(); __capScene('miri-2', 'guya-1', 'guya-cap'); await W8(1250)`, expect: '.ap' },
  { name: 'cap-ours', fresh: true, what: '사로잡은 순간 카드 · 여장수(12-26)', save: 'none:NATION=guya', pre: `await shut(); __capScene('miri-2', 'guya-1', 'guya-cap'); await W8(6500)`, expect: '.cere.capt .cok' },
  { name: 'woo', what: '생포 · 회유(옥)', save: 'captive', pre: `await shut(); await W8(1200)` },
  { name: 'woo-talk', what: '담판(회유 등용 고르기)', save: 'woo0', pre: `await shut(); await W8(2500)` },
  { name: 'toast', fresh: true, what: '알림(못 하는 까닭 · 잠긴 탭 토스트)', save: 'none', pre: `await shut(); const nb = document.querySelector('[data-act="locktab"], .nring [data-why]'); if (!nb) throw new Error('까닭 단추 없음'); nb.click(); await W8(500)` },
  { name: 'save-game', what: '저장 창(판 안)', save: 'none', pre: `await tab('nation'); await clk('[data-act="save-open"]', 1500)` },
  { name: 'next-month', what: '다음 달 누른 뒤 보고', save: 'none', pre: `await shut(); await clk('.next', 6000)` },
  { name: 'war', what: '연습 싸움(전투 들머리 · VS)', pre: `${TITLE_MORE} await clk('[data-act="spar-open"]', 7000)` },
  // ── 12-10 형 스크린샷 여섯 (화면을 판 없이 꾸며 연다 · 같은 CSS 를 쓴다)
  { name: 'pact-vassal', what: '조공 맺음(긴 대사가 말풍선 밖으로 · 형 12-23)', pre: "const { typed } = await import('/src/ui/realm/audience.ts'); const m = document.createElement('div'); m.className = 'modal fast fx-mout'; m.innerHTML = '<div class=\"mcard fulld landc lost t-bad\"><div class=\"mt\"><b>1년 10월 · 가을</b></div><div class=\"pact bad\"><img class=\"pactbg\" src=\"/realm/event/event-court-hall.jpg\" alt=\"\"><img class=\"pl a\" src=\"/realm/bust/g-02-goguryeo-archer-prince.jpg\" alt=\"\"><img class=\"pl b\" src=\"/realm/bust/g-03-sea-trader.jpg\" alt=\"\"><div class=\"pflags\"><img class=\"fem\" src=\"/realm/icon/emblem-crown.png\" alt=\"\"><i>✕</i><img class=\"fem\" src=\"/realm/icon/emblem-crown.png\" alt=\"\"></div><div class=\"psay\">' + typed('우리 힘만으로 버티기 어려웠소. 이제 그대를 형님 나라로 모시겠소.', (x) => x, 0.1) + '</div></div><div class=\"pactt\"><b>신천간이 우리 청을 물리쳤다</b><span>사신이 빈손으로 돌아왔다</span></div><button class=\"btn pri wide landok\">확인</button><p class=\"fdnote\">이어서 1가지 더</p></div>'; document.querySelector('.ap').appendChild(m); await W8(2600)", expect: '.pact .psay' },
  { name: 'warn-range', what: '승산 낮은 출정 확인 · 폭이 넓은 긴 글(비평 12-26 #5)', pre: "const I = await import('/src/i18n/index.ts'); const m = document.createElement('div'); m.className = 'warnpop'; m.innerHTML = '<div class=\"warnbox\"><img class=\"warnf\" src=\"/realm/bust/g-01-master-smith.jpg\" alt=\"\"><p>' + I.t('warn.range', { pct: '10~55%' }) + '</p><div class=\"btns\"><button class=\"btn pri\">' + I.t('warn.yes') + '</button><button class=\"btn ghost\">' + I.t('warn.no') + '</button></div></div>'; document.querySelector('.ap').appendChild(m); await W8(500)", expect: '.warnpop .warnbox .btns' },
  { name: 'custom-first', what: '풍습이 처음 걸림(도장 · 위아래가 잘리던 것 · 형 12-23)', pre: "const m = document.createElement('div'); m.className = 'cere custom t-nation'; m.innerHTML = '<i class=\"cglow\"></i><div class=\"cstamp\"><img class=\"csi\" src=\"/realm/icon/settle-port-town.png\" alt=\"\"><b>쇠 실은 배</b></div><div class=\"cw\"><b>나라 풍습</b><span>쇠 실은 배가 떴다. 쇠 56덩이를 내고 곡식 140섬을 사 왔다.</span><em>김해 양동리 무덤의 쇠도끼·덩이쇠 · 『삼국유사』 가락국기: 바다로 배가 닿는 나라 · 위서 변진전 「國出鐵…倭皆從取之」</em><small>쇠를 쌓아 두지 못한다. 대신 배로 내다 팔아 곡식을 들여온다</small><button class=\"btn pri cok\">확인</button></div>'; document.querySelector('.ap').appendChild(m); await W8(2600)", expect: '.cere.custom .cok' },
  { name: 'map-winter', fresh: true, what: '겨울 지도(막힌 고개 · 끊긴 길머리 · 형 12-23)', save: 'none@8:NATION=guya', pre: `await shut(); await W8(1800)`, expect: '.ap .next' },
  { name: 'map-monsoon', fresh: true, what: '장마 지도(막힌 나루 · 형 12-23)', save: 'none@4:NATION=guya', pre: `await shut(); await W8(1800)`, expect: '.ap .next' },
  { name: 'map-monsoon-ford', fresh: true, what: '장마 지도 · 나루와 고개가 곁에 있는 나라(진창 · 범람 · 형 12-24)', save: 'none@4:NATION=miri', pre: `await shut(); await W8(1800)`, expect: '.ap .next' },
  { name: 'map-monsoon-river', fresh: true, what: '장마 지도 · 바탕 그림에 큰 강이 있는 나루(범람이 강줄기를 따르는가 · 형 12-25)', save: 'none@4:REGION=south,NATION=guya', pre: `await shut(); await W8(1800)`, expect: '.ap .next' },
  { name: 'map-winter-pass', fresh: true, what: '겨울 지도 · 고개가 곁에 있는 나라(눈보라 · 형 12-24)', save: 'none@8:NATION=miri', pre: `await shut(); await W8(1800)`, expect: '.ap .next' },
  { name: 'battle-tally', what: '싸움 결과 차례 연출 끝 모습(이김 · 아홉 줄 · 메달 · 형 12-24)', save: 'none', pre: `await shut(); const bt = await import('/src/ui/realm/battletally.ts'); const { t } = await import('/src/i18n/index.ts'); const r = (id, icon, label, value, tone, x = {}) => ({ id, icon, label, value, tone, ...x }); bt.openTally(document.querySelector('.ap'), [{hero:'h',key:'x',good:true,great:true,word:'대승',place:'갯벌 읍락',rank:'B',scene:'film/film-win-field.jpg',score:55,praise:'열세를 뒤집고 적장 2명을 사로잡았습니다',why:'놓친 적 1,570명이 점수를 깎았습니다',grain:[1240,1890],iron:[80,142],rows:[r('kills','unit-spear',t('bt.kills'),1840,'good'),r('lost','unit-militia',t('bt.lost'),212,'bad'),{id:'captives',icon:'unit-general',label:t('bt.captives'),text:'비류 · 오간',faces:['a','b'],tone:'good'},r('rounds','unit-drummers',t('bt.rounds'),4,'plain'),{id:'take',icon:'settle-farm-village',label:t('bt.take'),text:'갯벌 읍락',tone:'good'},{id:'specials',icon:'treasure-iron-ingots',label:t('bt.specials'),text:'철 · 소금 · 나무 · 말',tone:'good'},r('grain','good-rice',t('bt.grain'),650,'good',{sign:'+'}),r('iron','treasure-iron-ingots',t('bt.iron'),62,'good',{sign:'+'}),{id:'underdog',icon:'crown-gold',label:t('bt.underdog'),text:t('bt.underdogWon'),tone:'good'}]}], { art: 'realm/', ding: () => {}, buzz: () => {}, snd: () => '', portrait: (id) => ({ still: id === 'a' ? 'realm/bust-hd/g-91-biryu-songyang.jpg' : id === 'b' ? 'realm/bust-hd/w-21-baekje-court-dancer.jpg' : 'realm/awaken-hd/g-01-master-smith.jpg', video: null }), done: () => {} }); for (let i = 0; i < 60 && document.querySelector('.btl-go')?.hidden !== false; i++) { document.querySelector('.btly')?.click(); await W8(120) } await W8(900)`, expect: '.btly .btl-go:not([hidden])' },
  { name: 'battle-tally-caught', fresh: true, what: '싸움 결과 · 사로잡은 적장 얼굴이 크게 뜨는 순간(12-26)', save: 'none', pre: `await shut(); const bt = await import('/src/ui/realm/battletally.ts'); const { P } = await import('/src/tune/params.ts'); P.realm.tallyHoldMs = 60000; const { t } = await import('/src/i18n/index.ts'); const r = (id, icon, label, value, tone, x = {}) => ({ id, icon, label, value, tone, ...x }); bt.openTally(document.querySelector('.ap'), [{hero:'h',key:'x',good:true,great:true,word:'대승',place:'갯벌 읍락',rank:'B',scene:'film/film-win-field.jpg',score:55,praise:'열세를 뒤집고 적장 2명을 사로잡았습니다',why:'놓친 적 1,570명이 점수를 깎았습니다',grain:[1240,1890],iron:[80,142],rows:[{id:'captives',icon:'unit-general',label:t('bt.captives'),text:'비류 · 오간',faces:['a','b'],tone:'good'}]}], { art: 'realm/', ding: () => {}, buzz: () => {}, snd: () => '', portrait: (id) => ({ still: id === 'a' ? 'realm/bust-hd/g-91-biryu-songyang.jpg' : id === 'b' ? 'realm/bust-hd/w-21-baekje-court-dancer.jpg' : 'realm/awaken-hd/g-01-master-smith.jpg', video: null }), done: () => {} }); await W8(420)`, expect: '.btly .btl-now .btl-caps' },
  { name: 'battle-tally-take', fresh: true, what: '싸움 결과 · 차지한 고을을 어떻게 할지 그림 카드 셋(12-27)', save: 'none', pre: `await shut(); const bt = await import('/src/ui/realm/battletally.ts'); const { P } = await import('/src/tune/params.ts'); P.realm.tallyInMs = 60; P.realm.tallyHoldMs = 0; P.realm.tallyCountMs = 100; const { t } = await import('/src/i18n/index.ts'); const r = (id, icon, label, value, tone, x = {}) => ({ id, icon, label, value, tone, ...x }); bt.openTally(document.querySelector('.ap'), [{hero:'h',key:'x',good:true,great:true,word:'대승',place:'갯벌 읍락',rank:'A',scene:'film/film-win-field.jpg',score:78,praise:t('bt.praiseCaught',{n:2}),why:'',grain:[1240,1430],iron:[80,92],rows:[r('kills','unit-spear',t('bt.kills'),1860,'good'),r('lost','unit-militia',t('bt.lost'),320,'bad'),{id:'captives',icon:'unit-general',label:t('bt.captives'),text:'비류 · 오간',faces:['a','b'],tone:'good'},{id:'take',icon:'settle-farm-village',label:t('bt.take'),text:'갯벌 읍락',tone:'good'},r('grain','good-rice',t('bt.grain'),190,'good',{sign:'+'}),r('iron','treasure-iron-ingots',t('bt.iron'),12,'good',{sign:'+'})],after:[{what:'haul',node:'n',grain:72,iron:7,homes:-160,favor:0,favorTo:[],foeMen:0,foeHad:0,morale:0},{what:'calm',node:'n',grain:-36,iron:0,homes:160,favor:3,favorTo:['x'],foeMen:0,foeHad:0,morale:0},{what:'chase',node:'n',grain:0,iron:0,homes:0,favor:0,favorTo:[],army:'a',foe:'x',foeMen:210,foeHad:840,morale:-0.05}]}], { art: 'realm/', ding: () => {}, buzz: () => {}, snd: () => '', pick: (f) => { window.__pick = f.what }, portrait: (id) => ({ still: id === 'a' ? 'realm/bust-hd/g-91-biryu-songyang.jpg' : id === 'b' ? 'realm/bust-hd/w-21-baekje-court-dancer.jpg' : 'realm/awaken-hd/g-01-master-smith.jpg', video: null }), done: () => { window.__done = 1 } }); await W8(2600)`, expect: '.btly .btl-pick:nth-child(3)' },
  { name: 'battle-tally-taken', fresh: true, what: '싸움 결과 · 카드 하나를 고른 순간 — 고른 것만 밝고 곳간 숫자가 오른다 · 다독일 곡식이 모자란 판(12-27)', save: 'none', pre: `await shut(); const bt = await import('/src/ui/realm/battletally.ts'); const { P } = await import('/src/tune/params.ts'); P.realm.tallyInMs = 60; P.realm.tallyHoldMs = 0; P.realm.tallyCountMs = 100; const { t } = await import('/src/i18n/index.ts'); const r = (id, icon, label, value, tone, x = {}) => ({ id, icon, label, value, tone, ...x }); bt.openTally(document.querySelector('.ap'), [{hero:'h',key:'x',good:true,great:true,word:'대승',place:'갯벌 읍락',rank:'A',scene:'film/film-win-field.jpg',score:78,praise:t('bt.praiseCaught',{n:2}),why:'',grain:[1240,1430],iron:[80,92],rows:[r('kills','unit-spear',t('bt.kills'),1860,'good'),r('lost','unit-militia',t('bt.lost'),320,'bad'),{id:'captives',icon:'unit-general',label:t('bt.captives'),text:'비류 · 오간',faces:['a','b'],tone:'good'},{id:'take',icon:'settle-farm-village',label:t('bt.take'),text:'갯벌 읍락',tone:'good'},r('grain','good-rice',t('bt.grain'),190,'good',{sign:'+'}),r('iron','treasure-iron-ingots',t('bt.iron'),12,'good',{sign:'+'})],after:[{what:'haul',node:'n',grain:72,iron:7,homes:-160,favor:0,favorTo:[],foeMen:0,foeHad:0,morale:0},{what:'calm',node:'n',grain:-36,iron:0,homes:160,favor:3,favorTo:['x'],foeMen:0,foeHad:0,morale:0,short:true},{what:'chase',node:'n',grain:0,iron:0,homes:0,favor:0,favorTo:[],army:'a',foe:'x',foeMen:210,foeHad:840,morale:-0.05}]}], { art: 'realm/', ding: () => {}, buzz: () => {}, snd: () => '', pick: (f) => { window.__pick = f.what }, portrait: (id) => ({ still: id === 'a' ? 'realm/bust-hd/g-91-biryu-songyang.jpg' : id === 'b' ? 'realm/bust-hd/w-21-baekje-court-dancer.jpg' : 'realm/awaken-hd/g-01-master-smith.jpg', video: null }), done: () => { window.__done = 1 } }); await W8(2600); P.realm.tallyPickMs = 60000; document.querySelector('.btl-pick').click(); await W8(700); if (window.__pick !== 'haul') throw new Error('pick')`, expect: '.btly .btl-pick.on' },
  { name: 'battle-tally-lost', what: '싸움 결과 차례 연출 끝 모습(짐 · 형 12-24)', save: 'none', pre: `await shut(); const bt = await import('/src/ui/realm/battletally.ts'); const { t } = await import('/src/i18n/index.ts'); const r = (id, icon, label, value, tone, x = {}) => ({ id, icon, label, value, tone, ...x }); bt.openTally(document.querySelector('.ap'), [{key:'x',good:false,great:true,word:t('war.openwar.3'),loss:{icon:'icon/sol-spear.png',line:t('hw.l.draftLoss',{n:2100}),todo:t('hwTitle.draft')},place:'갯벌 읍락',rank:null,scene:'end/end-lose.jpg',score:0,grain:[1240,1100],iron:[80,80],rows:[r('kills','unit-spear',t('bt.kills'),320,'good'),r('lost','unit-militia',t('bt.lost'),1212,'bad'),r('rounds','unit-drummers',t('bt.rounds'),6,'plain'),r('robbed','good-rice',t('bt.robbed'),140,'bad',{sign:'-'})]}], { art: 'realm/', ding: () => {}, buzz: () => {}, snd: () => '', done: () => {} }); for (let i = 0; i < 60 && document.querySelector('.btl-go')?.hidden !== false; i++) { document.querySelector('.btly')?.click(); await W8(120) } await W8(900)`, expect: '.btly .btl-go:not([hidden])' },
  { name: 'battle-real', what: '실제 싸움 뒤 결과 차례 연출이 뜬다(형 12-24 · 넘기기 → 전장 → 결과 판)', save: 'pincer', pre: `await shut(); const log = []; const docs = () => [document, ...[...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument } catch { return null } }).filter(Boolean)]; const byText = (re) => { for (const d of docs()) for (const b of d.querySelectorAll('button')) if (re.test(b.textContent || '') && b.offsetParent !== null) return b; return null }; for (const t of document.querySelectorAll('[data-act="tok"]')) { t.click(); await W8(600); const go = document.querySelector('.nd[data-act="go"]'); if (go) { go.click(); await W8(900); break } } let fast = false; for (let i = 0; i < 250 && !document.querySelector('.btly'); i++) { const start = byText(/전투 개시|Start Battle|Begin Battle/i); const ff = fast || start ? null : (() => { for (const d of docs()) { const e = d.elementFromPoint(98, 24); const b = e && e.closest ? e.closest('button') : null; if (b && !b.dataset.act) return b } return null })(); const b = start || ff || document.querySelector('[data-war="auto-yes"], .cere .cok, [data-war="next"], [data-war="go"]') || byText(/^\\s*(계속|확인|결과 보기|돌아가기|지도로 돌아가기|넘기기|Continue|OK|See Results?|Back|Back to Map|Return to campaign|Skip)\\s*$/) || (document.querySelector('.ap.war-open, .wr, iframe') ? null : document.querySelector('[data-act="next"]')); if (b) { if (b === ff) fast = true; if (log.length < 40) log.push(((b.textContent || '').trim().slice(0, 8) || b.dataset.war || b.dataset.act || '?')); b.click() } await W8(650) } console.log('battle-real ' + log.join(' > ')); await W8(900)`, expect: '.btly' },
  { name: 'war-hand', fresh: true, what: '전투 들머리(VS) · 압도하는 싸움이면 가운데에 「맡긴다」(우리 피해까지 · 비평 12-27)', save: 'none', pre: `await shut(); const bf = await import('/src/ui/realm/battlefield.ts'); const rg = await import('/src/realm/data/regions/index.ts'); const mr = rg.startRegion('byeonhan-mini', 7, 'us'); const mours = Object.values(mr.armies).find((a) => a.faction === mr.player); const mfoe = Object.values(mr.armies).find((a) => a.faction !== mr.player && a.march === null); const mline = { kind: 'battle', node: mfoe.at, attacker: mours.id, allies: [], pincer: false, defender: mfoe.faction, ambush: 'none', p: 0.97, outcome: 'win', captured: null, killed: null, militia: 40, atkFaction: mr.player, start: { men: [1500, 160], morale: [1, 1], heroes: [null, null], mix: [{ spear: 800, bow: 400, horse: 300 }, { spear: 160 }] } }; const mel = document.createElement('div'); mel.className = 'wopen'; mel.style.animationDuration = '600s'; mel.innerHTML = bf.openHtml(mr, mr, mline, mr.player, 'realm/', 1500, 160, 23); document.querySelector('.ap').appendChild(mel); await W8(2600)`, expect: '.wopen .wohand' },
  { name: 'pact-refused', what: '사신의 청 결과(물리침 · 말풍선 · 형 12-10 「기다리시/오.」 · 납작한 그림 띠)', pre: "const m = document.createElement('div'); m.className = 'modal fast fx-mout'; m.innerHTML = '<div class=\"mcard fulld landc lost t-bad\"><div class=\"mt\"><b>1년 10월 · 가을</b></div><div class=\"pact bad\"><img class=\"pactbg\" src=\"/realm/event/event-court-hall.jpg\" alt=\"\"><img class=\"pl a\" src=\"/realm/bust/g-02-goguryeo-archer-prince.jpg\" alt=\"\"><img class=\"pl b\" src=\"/realm/bust/g-03-sea-trader.jpg\" alt=\"\"><div class=\"pflags\"><img class=\"fem\" src=\"/realm/icon/emblem-crown.png\" alt=\"\"><i>✕</i><img class=\"fem\" src=\"/realm/icon/emblem-crown.png\" alt=\"\"></div><div class=\"psay\">별빛이 흐리오. 하늘의 뜻을 기다리시오.</div></div><div class=\"pactt\"><b>신천간이 우리 청을 물리쳤다</b><span>사신이 빈손으로 돌아왔다</span></div><button class=\"btn pri wide landok\">확인</button><p class=\"fdnote\">이어서 1가지 더</p></div>'; document.querySelector('.ap').appendChild(m); await W8(2600)", expect: '.pact .psay' },
  { name: 'hero-level', what: '장수 자세히(레벨 막대 · 능력치 뜻 · 형 12-23)', save: 'news', pre: `for (let i = 0; i < 25; i++) { const b = document.querySelector('[data-act="land-ok"], [data-act="rep-close"]'); if (!b) break; b.click(); await W8(400) } await tab('heroes'); await clk('[data-act="htab"][data-v="mine"]', 1000); await clk('.hrow:not(.ruler)[data-act="hero"]', 1200); await W8(1500); document.querySelector('.stl').scrollIntoView({ block: 'center' }); await W8(300); document.querySelector('.stl').scrollIntoView({ block: 'center' })`, expect: '.stl' },
  { name: 'drill-yard', what: '단련터(레벨 업 단추 · 능력치 뜻 · 형 12-23)', seed: { 'hanbal.realm.drill': '{"v":1,"h":{"us-ruler":{"points":60,"level":2,"add":{"mu":1,"tong":1}}},"paid":{},"order":[]}' }, pre: `await clk('[data-act="dy-title"]', 2500); await clk('[data-act="dy-hero"]', 1500)`, expect: '.dyst2 em' },
  { name: 'war-card', fresh: true, what: '카드 전투 · 깃발 고르기 앞(두 편에 병종을 골고루 · 병졸 그림 확인 · 12-25)', pre: WAR_CARD, expect: '.wr .wf2s .tk.wsp' },
  { name: 'war-card-iron', fresh: true, what: '카드 전투 · 우리만 철갑(병졸 그림이 갈리나 · 형 12-25)', pre: WAR_CARD.replace('a.mix = {', "a.equip = 'iron'; delete a.kit; a.mix = {"), expect: '.wr .wf2s .tk.wsp' },
  { name: 'war-card-picked', fresh: true, what: '카드 전투 · 무리마다 깃발을 다 고른 뒤의 아래 띠(12-28)', pre: `${WAR_CARD}; for (const g of [...new Set([...document.querySelectorAll('.wr [data-war="pick"]')].map((b) => b.dataset.g))]) { document.querySelector('.wr [data-war="pick"][data-g="' + g + '"]:not([aria-disabled="true"])')?.click(); await W8(260) } await W8(500)`, expect: '.wready .wrc:not(.none)' },
  { name: 'war-card-play', fresh: true, what: '카드 전투 · 맡겨서 합이 풀리는 중(걷기·공격·맞음·쓰러짐 · 12-25)', pre: `${WAR_CARD} document.querySelector('[data-war="auto"]')?.click(); await W8(400); document.querySelector('[data-war="auto-yes"]')?.click(); for (let i = 0; i < 80 && !document.querySelector('.wfield.paired-strikes'); i++) await W8(50); await W8(1500)`, expect: '.wr .wf2s .tk.wsp' },
  { name: 'war-awake', fresh: true, what: '전투 들머리(VS) · 우리 대장이 각성한 장수면 초상 위에 각성 영상이 얹힌다(awv.ts · 형 12-24)', pre: `window.__sparWake = 'fire'; ${TITLE_MORE} await clk('[data-act="spar-open"]', 100); for (let i = 0; i < 60 && !document.querySelector('.wopen .awv-v'); i++) await W8(100); await W8(900)`, expect: '.wopen .wosd.us .wpf > .awv-v' },
  { name: 'war-militia', what: '전투 들머리(VS) · 장수 없이 마을 장정이 막으면 큰 그림과 병종 칩이 농민군(비평 12-26 #23)', save: 'none', pre: `await shut(); const bf = await import('/src/ui/realm/battlefield.ts'); const rg = await import('/src/realm/data/regions/index.ts'); const mr = rg.startRegion('byeonhan-mini', 7, 'us'); const mours = Object.values(mr.armies).find((a) => a.faction === mr.player); const mfoe = Object.values(mr.armies).find((a) => a.faction !== mr.player && a.march === null); const mline = { kind: 'battle', node: mfoe.at, attacker: mours.id, allies: [], pincer: false, defender: mfoe.faction, ambush: 'none', p: 0.8, outcome: 'win', captured: null, killed: null, militia: 1625, atkFaction: mr.player, start: { men: [1500, 1625], morale: [1, 1], heroes: [null, null], mix: [{ spear: 1000, bow: 500 }, { spear: 1625 }] } }; const mel = document.createElement('div'); mel.className = 'wopen'; mel.style.animationDuration = '600s'; mel.innerHTML = bf.openHtml(mr, mr, mline, mr.player, 'realm/', 1500, 1625); document.querySelector('.ap').appendChild(mel); await W8(2600)`, expect: '.wopen .wosd.foe img[src*="unit-militia-band"]' },
  { name: 'drill-yard-awake', what: '단련터 얼굴 링 · 각성한 앞 장수의 큰 그림 위에 각성 영상이 얹힌다(awv.ts · 형 12-24)', seed: { 'hanbal.realm.drill': '{"v":1,"h":{"us-ruler":{"points":60,"level":2,"add":{"mu":1,"tong":1}}},"paid":{},"order":[]}', 'hanbal.realm.awakening.v1': '{"v":1,"people":{"w-63-us-haesol":{"unlocked":true}}}' }, pre: `await clk('[data-act="dy-title"]', 2500); for (let i = 0; i < 40 && !document.querySelector('.hrg-hero > .awv-v'); i++) await W8(100); await W8(900)`, expect: '.hrg-hero > .awv-v' },
  { name: 'hero-awaken', what: '장수 각성 칸(문장 셋 · 형 12-10 「설명 말고 빈 앰블럼·채워진 앰블럼·툴팁」)', save: 'none', pre: "await tab('heroes'); await clk('[data-act=\"htab\"][data-v=\"mine\"]', 1000); const hb = document.querySelector('[data-act=\"hero\"]'); const id = hb.dataset.id; const meta = JSON.parse(localStorage.getItem('hanbal.raid.meta') || '{}'); meta.heroes = Object.assign(meta.heroes || {}, { [id]: ['forest'] }); localStorage.setItem('hanbal.raid.meta', JSON.stringify(meta)); hb.click(); await W8(1500); const a = document.querySelector('.awk'); if (!a) throw new Error('각성 칸 없음'); a.scrollIntoView({ block: 'start' }); await W8(600)", expect: '.awk .awsk' },
  { name: 'end-win', what: '판 끝 화면(마지막 장 자막 · 승리 깃발 · 나라 문장 · 흥망 그래프 · 형 12-10)', pre: "const wf = await import('/src/ui/realm/winfx.ts'); const rg = await import('/src/ui/realm/risegraph.ts'); const hist = []; for (let i = 0; i < 18; i++) hist.push({ s: i, lines: [], all: { me: [3, 800 + i * 8, 496, 0, 0], a: [2, 330 + i * 4, 200, 0, 0], b: [2, 260 + i * 3, 150, 0, 0] } }); const graph = rg.riseGraphHtml(hist, { me: 'me', mine: '#2f8cff', colorOf: () => '#b08860', nameOf: (f) => (f === 'me' ? '가락' : '아도간'), esc: (x) => x, dateOf: (x) => (1 + Math.floor(x / 12)) + '년 ' + ((x % 12) + 1) + '월' }); const m = document.createElement('div'); m.className = 'modal fast fx-mout'; m.innerHTML = '<div class=\"mcard end front-end\" data-act=\"rep-fast\"><div class=\"clg film\" style=\"--n:1\"><figure class=\"cp last\" style=\"--i:0\"><span class=\"cpband\"><img src=\"/realm/end/end-unify.jpg\" alt=\"\"></span><figcaption><b>아홉 간이 모두 따르고 쇠가 바다를 건넌다. 가락이 섰다</b></figcaption></figure>' + wf.winFxHtml('승리', '', 0, false, false, false, '/realm/ui/game-win-logo.png') + '<button class=\"fnav fprev\">‹</button><button class=\"fnav fnext\">›</button></div><div class=\"after\" style=\"--n:1\"><p class=\"mute\"><img class=\"cem mine\" src=\"/realm/icon/emblem-crown.png\" alt=\"\">가락 · 2년 8월 · 여름</p>' + graph + '</div></div>'; document.querySelector('.ap').appendChild(m); await W8(2600)", expect: '.front-end .cp.last' },
  { name: 'end-tut', what: '배우는 판을 이긴 진짜 끝 화면 · 아래 붙박이 단추 · 글이 얼굴을 안 덮나 (12-25)', pre: `const T = await import('/src/realm/data/regions/tutorial.ts'); const S = await import('/src/realm/season.ts'); const A = await import('/src/realm/ai.ts'); const E = await import('/src/realm/estimate.ts'); const F = await import('/src/ui/realm/front.ts'); let r = T.startTutorial(1); const hist = []; for (let i = 0; i < 12 && !r.outcome; i++) { const a = r.armies['a-us']; const m = a && a.march === null ? E.movesOf(r, r.player, a).find((x) => x.hostile) : undefined; const o = S.advance(r, [...(m ? [{ kind: 'march', army: a.id, edge: m.edge.id, ambush: false }] : []), ...A.aiOrders(r)]); hist.push({ s: r.season, lines: o.report.lines, me: { nodes: 2, hh: 400, men: 600 } }); r = o.next } const esc = (x) => x; const m = document.createElement('div'); m.className = 'modal fast'; m.innerHTML = F.endingHtml({ art: '/realm/', esc, icon: () => '', emblem: (n, c = '') => '<img class="' + c + '" src="/realm/icon/emblem-crown.png">', face: () => '', nations: () => [], bust: () => null }, r, hist, '', ''); document.querySelector('.ap').append(m); document.querySelector('.ap').classList.add('modal-open'); await W8(1500)`, expect: '.enddock .btn' },
  { name: 'end-chest', what: '끝 화면 붙박이 칸: 안 고른 보상 상자가 있으면 그 단추가 먼저 (비평 12-26 #17)', pre: `const T = await import('/src/realm/data/regions/tutorial.ts'); const S = await import('/src/realm/season.ts'); const A = await import('/src/realm/ai.ts'); const E = await import('/src/realm/estimate.ts'); const F = await import('/src/ui/realm/front.ts'); let r = T.startTutorial(1); const hist = []; for (let i = 0; i < 12 && !r.outcome; i++) { const a = r.armies['a-us']; const m = a && a.march === null ? E.movesOf(r, r.player, a).find((x) => x.hostile) : undefined; const o = S.advance(r, [...(m ? [{ kind: 'march', army: a.id, edge: m.edge.id, ambush: false }] : []), ...A.aiOrders(r)]); hist.push({ s: r.season, lines: o.report.lines, me: { nodes: 2, hh: 400, men: 600 } }); r = o.next } const esc = (x) => x; const m = document.createElement('div'); m.className = 'modal fast'; m.innerHTML = F.endingHtml({ art: '/realm/', esc, icon: () => '', emblem: (n, c = '') => '<img class="' + c + '" src="/realm/icon/emblem-crown.png">', face: () => '', nations: () => [], bust: () => null }, r, hist, '<div class="tbstrip"><button class="btn pri big tbopen" data-act="tomb-open">' + (await import('/src/i18n/index.ts')).t('rl.pickChest') + '</button></div>', ''); document.querySelector('.ap').append(m); document.querySelector('.ap').classList.add('modal-open'); await W8(1500)`, expect: '.enddock .chestgo' },
  { name: 'end-graph', what: '판 끝 화면 흥망 그래프(굴려 내림)', pre: "const rg = await import('/src/ui/realm/risegraph.ts'); const hist = []; for (let i = 0; i < 18; i++) hist.push({ s: i, lines: [], all: { me: [3, 800 + i * 8, 496, 0, 0], a: [2, 330 + i * 4, 200, 0, 0], b: [2, 260 + i * 3, 150, 0, 0] } }); const graph = rg.riseGraphHtml(hist, { me: 'me', mine: '#2f8cff', colorOf: () => '#b08860', nameOf: (f) => (f === 'me' ? '가락' : '아도간'), esc: (x) => x, dateOf: (x) => (1 + Math.floor(x / 12)) + '년 ' + ((x % 12) + 1) + '월' }); const m = document.createElement('div'); m.className = 'modal fast fx-mout'; m.innerHTML = '<div class=\"mcard end front-end\" data-act=\"rep-fast\"><div class=\"after\" style=\"--n:1\">' + graph + '</div></div>'; document.querySelector('.ap').appendChild(m); await W8(1200)", expect: '.rise svg' },
  { name: 'relic-reveal', what: '유물 열기(강화 · 형 12-10 머리·단추 잘림 · 뒤 글 비침)', pre: "localStorage.setItem('hanbal.realm.relics', JSON.stringify({ v: 1, own: { wheelcup: { n: 2, seed: 7 } }, wear: {}, tombs: { '7': { ids: ['wheelcup', 'polebell', 'mirror'], pick: 'wheelcup', was: 1 } }, order: ['7'] })); const rl = await import('/src/ui/realm/relics.ts'); const d = document.createElement('div'); d.innerHTML = rl.tombHtml({ art: '/realm/', esc: (x) => x, nameOf: (x) => x }, { seed: 7, region: 'gujibong' }, true); document.querySelector('.ap').appendChild(d.firstElementChild); await W8(3200)", expect: '.tbrv .tbrt' },
]

/** 보이는 글 — 글 마디마다(보이는 것만) · 한글이 든 것은 따로 · 판이 연 상자 위주로 innerText 도 */
const TEXT_DUMP = `(() => {
  const vis = (e) => { for (let p = e; p && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false } const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight }
  const nodes = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) { const t = (n.nodeValue || '').replace(/[ \\t\\n\\r]+/g, ' ').trim(); if (!t || !n.parentElement || /^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) || !vis(n.parentElement)) continue; nodes.push(t) }
  const attrs = []
  for (const e of document.querySelectorAll('[aria-label], [title], img[alt], [placeholder]')) { if (!vis(e)) continue; for (const a of ['aria-label', 'title', 'alt', 'placeholder']) { const v = e.getAttribute(a); if (v) attrs.push(a + '=' + v) } }
  const pseudo = []
  for (const e of document.querySelectorAll('body *')) { for (const p of ['::before', '::after']) { const c = getComputedStyle(e, p).content; if (c && c !== 'none' && c !== 'normal' && /[가-힣]/.test(c) && vis(e)) pseudo.push(c) } }
  return { nodes, hangul: nodes.filter((t) => /[가-힣]/.test(t)), attrs, pseudo, text: document.body.innerText }
})()`

// ───────── 재는 쪽 (페이지에서 돈다)
const MEASURE = (noScroll: string, notchL: number): string => `(() => {
  const VW = innerWidth, VH = innerHeight, NL = ${notchL}
  const NOSCROLL = ${JSON.stringify(noScroll)}
  const out = []
  const sig = (e) => { const t = e.tagName.toLowerCase(); const c = typeof e.className === 'string' ? e.className.trim().split(/\\s+/).filter((x) => x && !/^(on|fresh|open|pop|in|out|sel|new|dim)$/.test(x)).slice(0, 2).join('.') : ''; const a = e.getAttribute('data-act') || ''; return t + (c ? '.' + c : '') + (a ? '[' + a + ']' : '') }
  const path = (e) => { const p = []; for (let x = e; x && x !== document.body && p.length < 4; x = x.parentElement) p.unshift(sig(x)); return p.join(' > ') }
  const txt = (e) => (e.innerText || e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 48)
  const visCache = new Map()
  const vis = (e) => { if (visCache.has(e)) return visCache.get(e); let v = true; for (let p = e; p && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) { v = false; break } } visCache.set(e, v); return v }
  const passThru = (e) => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).pointerEvents === 'none') return true; return false }
  // 맨 위에 보이나 — 몇 점을 찍어 그 점의 맨 위 요소가 이것(또는 안/밖)인지
  //   화면 밖으로 다 나간 것은 false (a 검사가 따로 본다) · 점은 요소와 화면이 겹치는 곳에서만 찍는다
  const onTop = (e, b) => {
    const l = Math.max(0, b.left), r = Math.min(VW, b.right), t = Math.max(0, b.top), bt = Math.min(VH, b.bottom)
    if (r - l < 1 || bt - t < 1) return false
    // 굴리는 판 안에서 판 밖으로 굴러 나간 것도 지금은 안 보인다
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowY)) { const pb = p.getBoundingClientRect(); if (b.bottom <= pb.top + 1 || b.top >= pb.bottom - 1) return false } }
    if (passThru(e)) return true
    const xs = [0.5, 0.2, 0.8], ys = [0.5, 0.25, 0.75]
    for (const fx of xs) for (const fy of ys) {
      const h = document.elementFromPoint(l + (r - l) * fx, t + (bt - t) * fy)
      if (h && (e.contains(h) || (h.contains(e) && h.matches('label')))) return true
    }
    return false
  }
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '')
  const isClick = (e) => e.matches('button, [data-act], summary, a[href], input:not([type=hidden]), select, label')
  const hit = (e, k, d) => { e.setAttribute('data-lahit', k); out.push({ k, el: sig(e), path: path(e), t: txt(e), d, r: (() => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] })() }) }
  for (const x of document.querySelectorAll('[data-lahit]')) x.removeAttribute('data-lahit')
  document.querySelectorAll('.tipb.on').forEach((x) => x.classList.remove('on')) // 헤드리스 커서의 올려 두기 말풍선 (손가락엔 없다)
  const root = document.body
  const all = [...root.querySelectorAll('*')].filter((e) => !e.closest('svg, #splash, .loadcov, .probe-skip, script, style, #la-hit-css'))
  const shown = []
  for (const e of all) {
    if (e.closest('.mapwrap') && !e.closest('.nring, .selbar')) continue
    const b = e.getBoundingClientRect()
    if (b.width < 2 || b.height < 2 || !vis(e)) continue
    shown.push([e, b])
  }
  const content = shown.filter(([e]) => ownText(e) || isClick(e) || e.tagName === 'IMG')
  const top = new Map()
  for (const [e, b] of content) top.set(e, onTop(e, b))
  // 판 — 가장 가까운 잘라 내는 조상
  const clipAnc = (e, axis) => { for (let p = e.parentElement; p && p !== root; p = p.parentElement) { const s = getComputedStyle(p); const o = axis === 'x' ? s.overflowX : s.overflowY; if (o !== 'visible') return [p, o] } return [null, ''] }
  const rail = document.querySelector('.ap .tabs')
  const rb = rail && vis(rail) ? rail.getBoundingClientRect() : null
  const railShown = rb && rb.width > 0 && (() => { const h = document.elementFromPoint(rb.left + rb.width / 2, rb.top + rb.height * 0.6); return !!(h && rail.contains(h)) })()
  const seenB = new Set()
  const inScroller = (e) => { for (let p = e.parentElement; p && p !== root; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY + s.overflowX)) return true } return false }
  for (const [e, b] of content) {
    const s = getComputedStyle(e)
    const big = b.width * b.height > VW * VH * 0.5
    // a 화면 밖 — 굴리는 판 안의 것은 굴려서 닿으니 빼고, 판 자체가 화면 밖이면 그 판을 센다
    if (!big && (b.right > VW + 1 || b.left < -1 || b.bottom > VH + 1 || b.top < -1)) {
      if (!inScroller(e) && !passThru(e) && !(b.right < 0 || b.left > VW || b.bottom < 0 || b.top > VH) && (ownText(e) || isClick(e))) hit(e, 'a', 'viewport ' + Math.round(b.left) + '~' + Math.round(b.right) + ' / ' + Math.round(b.top) + '~' + Math.round(b.bottom))
      else if (!inScroller(e) && (ownText(e) || isClick(e)) && !e.closest('.tabtoast, .toast') && (b.right < 0 || b.left > VW || b.bottom < 0 || b.top > VH) && getComputedStyle(e).position !== 'fixed') hit(e, 'a', '화면 밖에 통째로 ' + Math.round(b.left) + ',' + Math.round(b.top))
      continue
    }
    if (!top.get(e)) {
      // g 띠에 가림 — 위 띠·깃발 줄·오른쪽 탭 띠가 판의 글·단추를 덮었다 (가로 화면 오른쪽 위 고을 카드가 위 띠 밑으로 들어갔다)
      if ((ownText(e) || isClick(e)) && !passThru(e) && !e.closest('.ap > .top, .ap .tabs, .ap .legend')) {
        const cx = Math.min(VW - 1, Math.max(0, b.left + b.width / 2)), cy = Math.min(VH - 1, Math.max(0, b.top + b.height / 2))
        const h = document.elementFromPoint(cx, cy)
        if (h && h.closest('.ap > .top, .ap .tabs, .ap .legend') && (!inScroller(e) || e.closest('.nring'))) hit(e, 'g', '띠에 가림 (' + sig(h.closest('.ap > .top, .ap .tabs, .ap .legend')) + ')')
      }
      continue
    }
    if (!big) {
      // a 자기 판 밖 (잘려 안 보임)
      for (const ax of ['x', 'y']) {
        const [p, o] = clipAnc(e, ax)
        if (!p || /auto|scroll/.test(o)) continue
        const pb = p.getBoundingClientRect()
        const over = ax === 'x' ? Math.max(pb.left - b.left, b.right - pb.right) : Math.max(pb.top - b.top, b.bottom - pb.bottom)
        if (over > 3 && (ownText(e) || isClick(e)) && !e.matches('.marq, .marq *, .mq, .mq *')) { hit(e, 'a', '판 밖 ' + ax + ' ' + Math.round(over) + 'px (' + sig(p) + ')'); break }
      }
    }
    // b 글 잘림
    const hiddenText = s.color === 'rgba(0, 0, 0, 0)' || Math.abs(parseFloat(s.textIndent) || 0) > 8 || parseFloat(s.fontSize) < 2
    if ((ownText(e) || isClick(e)) && s.display !== 'inline' && !hiddenText && !e.matches('html, body, .ap, .sheet, .modal, .tabs, .mapwrap, .mq, .mq *, :has(> .mq), .wfield, .wfield *')) { // .mq = 흐르는 글(marquee) · 넘치는 게 맞다
      // 감춘 넘침: 넘친 만큼 안 보인다 · 드러난 넘침: nowrap 글이 제 상자 밖으로 흘러 이웃을 덮는다(자기 글 줄의 끝을 잰다)
      let spill = 0
      if (s.overflowX === 'visible' && s.whiteSpace === 'nowrap' && ownText(e)) { for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) spill = Math.max(spill, q.right - b.right, b.left - q.left) } }
      const cutX = (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && /hidden|clip/.test(s.overflowX)) || spill > 2
      const cutY = e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0 && /hidden|clip/.test(s.overflowY)
      if ((cutX || cutY) && !seenB.has(e)) { seenB.add(e); hit(e, 'b', (cutX ? 'x ' + e.scrollWidth + '>' + e.clientWidth : '') + (cutY ? ' y ' + e.scrollHeight + '>' + e.clientHeight : '') + ' ' + s.overflowX + '/' + s.whiteSpace + (s.textOverflow === 'ellipsis' ? ' …' : '')) }
    }
    // e 그림
    if (e.tagName === 'IMG' && !big) {
      const box = e.closest('button, [data-act], .btn') || e.parentElement
      // 그림 위에 글을 얹은 타일(그림이 절대 위치로 깔린 바탕)은 그림이 상자를 채우는 게 맞다
      const laid = getComputedStyle(e).position === 'absolute' || (e.parentElement && e.parentElement !== box && getComputedStyle(e.parentElement).position === 'absolute')
        || (box && [...box.querySelectorAll('*')].some((x) => x !== e && !x.contains(e) && ownText(x) && (() => { const q = x.getBoundingClientRect(); return q.left < b.right && q.right > b.left && q.top < b.bottom && q.bottom > b.top })())) // 글이 그림 위에 얹힌 타일
      const pair = e.closest('.tvcur, .tvnxt') !== null // 마을 단 올리기의 「앞 · 뒤」 그림: 그림과 이름표뿐인 칸이라 그림이 커야 맞다 (12-28)
      if (box && box !== e && !laid && !pair) {
        const bb = box.getBoundingClientRect()
        const words = txt(box).length
        if (words >= 2 && b.width * b.height > 0.7 * bb.width * bb.height && bb.width * bb.height > 10000) hit(e, 'e', '그림이 상자의 ' + Math.round(100 * b.width * b.height / (bb.width * bb.height)) + '% (' + sig(box) + ' ' + Math.round(bb.width) + 'x' + Math.round(bb.height) + ')')
        else if (words >= 2 && b.height > 0.5 * VH && box.matches('button, .btn')) hit(e, 'e', '그림이 화면 높이의 ' + Math.round(100 * b.height / VH) + '%')
      }
    }
    // g 탭 띠 · 노치
    if (!big && rb && railShown && !rail.contains(e) && !e.contains(rail)) {
      const ix = Math.min(b.right, rb.right) - Math.max(b.left, rb.left), iy = Math.min(b.bottom, rb.bottom) - Math.max(b.top, rb.top)
      if (ix > 2 && iy > 2) hit(e, 'g', '탭 띠와 ' + Math.round(ix) + 'x' + Math.round(iy))
    }
    if (!big && NL > 0 && b.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth) < NL - 2 && b.right > 0 && (ownText(e) || isClick(e))) hit(e, 'g', '노치 안 ' + Math.round(b.left) + 'px') // 가장자리까지 깐 띠는 안쪽 여백(글이 놓이는 자리)으로 잰다
  }
  // c 굴림 — 굴리지 않을 판
  for (const [e, b] of shown) {
    const s = getComputedStyle(e)
    // 감추는 판 밖으로 통째로 밀려난 속 (12-14 나라 정하기: 난이도 줄이 폰에서 사라졌는데 안 보이는 것은 위에서 안 재서 놓쳤다)
    if (NOSCROLL !== '' && e.matches(NOSCROLL) && /hidden|clip/.test(s.overflowY)) {
      let out = 0
      for (const c of e.children) { const q = c.getBoundingClientRect(); if (q.height > 0) out = Math.max(out, b.top - q.top, q.bottom - b.bottom) }
      if (out > 3) hit(e, 'c', '감춘 판 밖으로 ' + Math.round(out) + 'px')
    }
    if (!/auto|scroll/.test(s.overflowY) || e.scrollHeight <= e.clientHeight + 4 || b.height < 40) continue
    const no = NOSCROLL !== '' && (e.matches(NOSCROLL) || e.closest(NOSCROLL))
    // 보고판(.mcard[rep-fast])은 이 달 소식 목록이라 굴리는 판으로 둔다 (확인 단추는 아래 붙박이) · 사건 카드·떴다 사라지는 상자는 굴리면 안 된다
    const pop = e.closest('.scaskpop, .warnpop, .guidebox, .tabtoast, .mcard:not([data-act="rep-fast"]), .cere')
    if (no || pop) hit(e, 'c', '세로 ' + e.scrollHeight + '>' + e.clientHeight)
    else out.push({ k: 'i', el: sig(e), path: path(e), t: '', d: '굴림(허용 판) ' + e.scrollHeight + '>' + e.clientHeight, r: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] })
  }
  // h 덜 덮음 — 1600×900 에서 시나리오 고르기 양옆·아래로 뒤 바탕이 샜는데 글·단추만 재서 못 잡았다 (12-24)
  for (const fr of document.querySelectorAll('.ap > .front, .ap .front')) {
    if (fr.parentElement.closest('.front') || !vis(fr)) continue
    const b = fr.getBoundingClientRect()
    if (b.width > 2 && (b.left > 1 || b.top > 1 || b.right < VW - 1 || b.bottom < VH - 1)) hit(fr, 'h', '화면 ' + VW + 'x' + VH + ' 가운데 ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' 만 덮음')
  }
  // d · 첫 화면 로고가 단추·이어 하기 칸을 덮음 (12-08 형 「이거 뭐하냐고 · 겹치잖아」 · 로고는 눌리지 않아 아래 누름 겹침에 안 잡혔다)
  for (const lg of document.querySelectorAll('.front.title img.ltitle')) {
    const L = lg.getBoundingClientRect(); if (L.width < 4 || L.height < 4) continue
    for (const e of document.querySelectorAll('.front.title .fbtns > *, .front.title .cont')) {
      const b = e.getBoundingClientRect(); if (b.width < 4 || b.height < 4) continue
      const ix = Math.min(L.right, b.right) - Math.max(L.left, b.left), iy = Math.min(L.bottom, b.bottom) - Math.max(L.top, b.top)
      if (ix > 4 && iy > 4) hit(e, 'd', '로고와 겹침 ' + Math.round(iy) + 'px')
    }
  }
  // d 글 겹침 — 글자끼리 포개짐 (12-09 형 사신의 청 스크린샷 「아직도 레이아웃 부적절하고 꼬이고 난리난다」 · 윗줄 「사신의 청」 위에 나라 이름이 올라앉았다
  //   누르는 것이 아니라 위 누름 겹침에도, 로고가 아니라 로고 겹침에도 안 잡혔다) · 글 조각의 실제 글자 사각형(Range)끼리 잰다
  {
    const runs = []
    for (const [e] of content) {
      if (!ownText(e) || e.closest('.mapwrap') || [...document.querySelectorAll('details:not([open])')].some((d) => d.contains(e) && !e.closest('summary'))) continue // 접힌 펼침(details) 속 글은 안 보인다 · 덮개 뒤에 가린 글은 아래 cover 가 거른다 (투명한 줄이 위에 얹혀도 글은 보이니 onTop 으로 거르지 않는다)
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || n.textContent.trim() === '') continue
        const rg = document.createRange(); rg.selectNodeContents(n)
        // 굴리는 판·잘라 내는 판 밖으로 나간 글은 안 보인다 — 잘라 내는 조상들의 틀로 자른 만큼만 (12-09 · 굴린 군대 판의 글이 윗줄과 겹친다고 잘못 셌다)
        let cl = 0, ct = 0, cr = VW, cb = VH
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const st = getComputedStyle(p); if (st.overflowX !== 'visible' || st.overflowY !== 'visible') { const pb = p.getBoundingClientRect(); cl = Math.max(cl, pb.left); ct = Math.max(ct, pb.top); cr = Math.min(cr, pb.right); cb = Math.min(cb, pb.bottom) } }
        for (const q0 of rg.getClientRects()) { const q = { left: Math.max(q0.left, cl), top: Math.max(q0.top, ct), right: Math.min(q0.right, cr), bottom: Math.min(q0.bottom, cb) }; q.width = q.right - q.left; q.height = q.bottom - q.top; q.h0 = q0.height; if (q.width > 3 && q.height > 3) runs.push([e, q]) }
      }
    }
    const told = new Set()
    for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
      const [e1, a] = runs[i], [e2, b] = runs[j]
      if (e1 === e2 || told.has(e2)) continue
      const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (!(ix > 6 && iy > 0.35 * Math.min(a.h0, b.h0))) continue // 잘린 높이가 아니라 글 한 줄 높이로 견준다
      // 떴다 사라지는 상자처럼 떠 있는(fixed·absolute·z-index) 불투명한 판 안의 글이면 아래 글을 덮은 것 — 포개져 보이지 않는다
      //   (누름이 통과하는 알림 상자는 elementFromPoint 로 못 잡는다 · 그래서 조상을 본다)
      const cover = (e, other) => { for (let p = e; p && p !== document.body && !p.contains(other); p = p.parentElement) { const s = getComputedStyle(p), bc = s.backgroundColor, al = bc === 'transparent' ? 0 : bc.startsWith('rgba') ? parseFloat(bc.split(',')[3]) : 1; if ((s.backgroundImage !== 'none' || al > 0.5) && (s.position === 'fixed' || s.position === 'absolute' || s.zIndex !== 'auto')) return true } return false }
      const hid = cover(e1, e2) || cover(e2, e1)
      if (hid) continue
      told.add(e2); hit(e2, 'd', '글 겹침 ' + sig(e1) + ' ' + Math.round(ix) + 'x' + Math.round(iy))
    }
  }
  // d 누름 — 겹침 · 크기
  //   크기는 누르는 자리(요소 + 절대 위치 ::before/::after 로 넓힌 자리)로 잰다 · 겹침은 잘라 내는 조상 안에 보이는 만큼만
  const hitArea = (e, b) => {
    let l = b.left, t = b.top, r = b.right, bt = b.bottom
    const es = getComputedStyle(e)
    if (es.position !== 'static' && es.overflowX === 'visible' && es.overflowY === 'visible') for (const ps of ['::before', '::after']) {
      const c = getComputedStyle(e, ps)
      if (c.content === 'none' || c.content === 'normal' || c.position !== 'absolute' || c.pointerEvents === 'none' || c.display === 'none') continue
      const px = (v) => (v.endsWith('px') ? parseFloat(v) : NaN)
      const L = px(c.left), T = px(c.top), R = px(c.right), B = px(c.bottom)
      if ([L, T, R, B].some(Number.isNaN)) continue
      l = Math.min(l, b.left + L); t = Math.min(t, b.top + T); r = Math.max(r, b.right - R); bt = Math.max(bt, b.bottom - B)
    }
    return { left: l, top: t, right: r, bottom: bt, width: r - l, height: bt - t }
  }
  const visRect = (e, b) => {
    let l = Math.max(0, b.left), t = Math.max(0, b.top), r = Math.min(VW, b.right), bt = Math.min(VH, b.bottom)
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); /* 굴리는 판은 테두리 안쪽(padding box)에서 자른다 — 브라우저와 같게 (12-15) */ const cl = q.left + p.clientLeft, ct = q.top + p.clientTop; l = Math.max(l, cl); t = Math.max(t, ct); r = Math.min(r, p.clientWidth > 0 ? cl + p.clientWidth : q.right); bt = Math.min(bt, p.clientHeight > 0 ? ct + p.clientHeight : q.bottom) } }
    return { left: l, top: t, right: r, bottom: bt, width: Math.max(0, r - l), height: Math.max(0, bt - t) }
  }
  const clicks = content.filter(([e]) => isClick(e) && top.get(e) && !e.closest('.tabs'))
  const outer = clicks.filter(([e]) => !clicks.some(([o]) => o !== e && o.contains(e)))
  for (const [e, b0] of outer) {
    if (passThru(e)) continue // 눌리지 않게 막아 둔 것(판이 열린 동안 흐린 깃발 줄 등)은 누르는 것이 아니다
    // 굴리는 판 가장자리에 반쯤 걸린 것은 굴리면 다 보인다 — 크기로 세지 않는다
    if (inScroller(e)) { const vb = visRect(e, b0); if (vb.height < b0.height - 1 || vb.width < b0.width - 1) continue }
    const b = visRect(e, hitArea(e, b0)) // 잘라 내는 조상 밖으로 넓힌 자리는 눌리지 않는다
    const m = Math.min(b.width, b.height)
    if ((m < 24 || (m < 36 && b.width * b.height < 36 * 60)) && !e.matches('.back, [data-act="close"]') && !(e.matches('label > input') && e.parentElement.getBoundingClientRect().height >= 36)) hit(e, 'd', '작음 ' + Math.round(b.width) + 'x' + Math.round(b.height))
  }
  // 붙박이 띠(sticky)는 굴릴 때 아래 것을 덮는 게 맞다 — 그 쌍은 겹침으로 세지 않는다
  const stickyOf = (e) => { for (let p = e; p && p !== root; p = p.parentElement) if (getComputedStyle(p).position === 'sticky') return p; return null }
  const vr = new Map(outer.filter(([e]) => !passThru(e)).map(([e, b]) => [e, visRect(e, b)]))
  for (let i = 0; i < outer.length; i++) for (let j = i + 1; j < outer.length; j++) {
    const [e1] = outer[i], [e2] = outer[j]
    const b1 = vr.get(e1), b2 = vr.get(e2)
    if (!b1 || !b2 || b1.width < 2 || b2.width < 2 || b1.height < 2 || b2.height < 2) continue
    if ((stickyOf(e1) || stickyOf(e2)) && stickyOf(e1) !== stickyOf(e2)) continue
    const ix = Math.min(b1.right, b2.right) - Math.max(b1.left, b2.left), iy = Math.min(b1.bottom, b2.bottom) - Math.max(b1.top, b2.top)
    if (ix > 3 && iy > 3 && ix * iy > 0.15 * Math.min(b1.width * b1.height, b2.width * b2.height) && !e1.matches('.back') && !e2.matches('.back')) hit(e2, 'd', '겹침 ' + sig(e1) + ' ' + Math.round(ix) + 'x' + Math.round(iy))
  }
  // f 빈 띠 — 판(.sheet · .modal 안 첫 카드 · .plbox)의 머리와 내용 사이
  // 12-24 PC 창(높이 600px 넘음)은 가운데 놓인 판의 위아래 여백이 본래 넓다 — 문턱을 화면 높이에 맞춘다(12% · 14%) · 폰 크기는 40px · 60px 그대로
  const FH = VH >= 600 ? Math.max(40, VH * 0.12) : 40, FG = VH >= 600 ? Math.max(60, VH * 0.14) : 60
  // 전면 카드(.mcard.fulld)는 상자가 아니라 화면 전체다 — 상자인 .cardc 도 따로 잰다 (12-27)
  const panels = [...document.querySelectorAll('.ap.sheet-open .sheet, .ap .modal > *, .ap .plbox > *, .ap .mcard, .ap .mcard.fulld .rdecide.full > :is(.cardc, .aud)')].filter((p) => vis(p) && p.getBoundingClientRect().height > 80)
  for (const p of panels) {
    const pb = p.getBoundingClientRect(); const ps = getComputedStyle(p)
    const inner = pb.top + parseFloat(ps.borderTopWidth) + parseFloat(ps.paddingTop)
    // 내용 = 글·단추·그림 + 바탕 그림을 깐 칸(초상·카드 그림은 div 바탕이 많다) + svg(능력치 별 그림)
    const kids = shown.filter(([e, b]) => p.contains(e) && e !== p && !e.matches('.grip') && (ownText(e) || isClick(e) || e.tagName === 'IMG' || e.tagName === 'CANVAS' || e.tagName === 'VIDEO' || (b.width >= 24 && b.height >= 24 && getComputedStyle(e).backgroundImage.includes('url(')))).map(([, b]) => b).concat([...p.querySelectorAll('svg')].map((s) => s.getBoundingClientRect()).filter((b) => b.width > 8)).filter((b) => b.bottom > pb.top && b.top < pb.bottom)
    if (kids.length === 0) continue
    const first = Math.min(...kids.map((b) => b.top))
    if (first - inner > FH && p.scrollTop < 4) hit(p, 'f', '머리 빈 띠 ' + Math.round(first - inner) + 'px')
    const iv = kids.map((b) => [b.top, b.bottom]).sort((x, y) => x[0] - y[0])
    let end = iv[0][1]
    // PC 창의 전면 카드가 세로 가운데에 놓였으면(위아래 여백 차이가 화면 높이의 10% 아래) 날짜 줄과 카드 사이는 빈 칸이 아니라 여백이다 · 카드 안은 위에서 따로 잰다
    const mb = VH >= 600 && p.matches('.mcard.fulld') ? p.querySelector('.rdecide.full > :is(.cardc, .aud)')?.getBoundingClientRect() : undefined
    const mid = mb !== undefined && Math.abs((mb.top - pb.top) - (pb.bottom - mb.bottom)) < VH * 0.1
    for (const [t0, t1] of iv.slice(1)) { if (t0 - end > FG && !(mid && t0 >= mb.top - 2 && end <= mb.top + 2)) { hit(p, 'f', '안쪽 빈 칸 ' + Math.round(t0 - end) + 'px @' + Math.round(end - pb.top)); break } end = Math.max(end, t1) }
  }
  return { vw: VW, vh: VH, hits: out, hscroll: document.documentElement.scrollWidth > VW + 1 }
})()`

const DUMP = `['상태 ' + document.visibilityState + ' 스플래시 ' + (document.getElementById('splash')?.className ?? '없음') + ' 판 ' + (document.querySelector('.ap')?.className ?? '없음') + ' 저장 ' + (localStorage.getItem('hanbal.realm.v2') || '').length].concat([...document.querySelectorAll('button, [data-act], summary')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 }).map((e) => (e.getAttribute('data-act') || e.tagName) + (e.getAttribute('data-tab') ? '=' + e.getAttribute('data-tab') : '') + ':' + (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 16)).slice(0, 80))`
// 스플래시 — 다 받으면 누르면 걷힌다(realm-main hideSplashWhenReady) · 도움말 읽을 시간을 기다리지 않게 눌러 둔다 · 부팅 카드도 눌러 넘긴다
const SPLASH_WAIT = `new Promise((res) => { const t0 = Date.now(); const f = () => { const sp = document.getElementById('splash'); document.getElementById('bootcards')?.dispatchEvent(new PointerEvent('pointerdown')); if (!sp || sp.classList.contains('out') || getComputedStyle(sp).visibility === 'hidden' || Date.now() - t0 > 180000) setTimeout(res, 500); else { sp.click(); setTimeout(f, 200) } }; f() })`
const HIT_CSS = `[data-lahit]{outline:2px solid #ff1a1a !important;outline-offset:-1px !important}[data-lahit="i"]{outline:none !important}`

if (opt('save-file') !== undefined) STATES.push({ name: 'custom', what: '주어진 저장 파일', save: `file:${opt('save-file')!}`, pre: opt('pre') ?? '' })
if (flag('list')) { for (const s of STATES) console.log(`${s.name.padEnd(18)} ${s.what}`); process.exit(0) }
const pickNames = (all: State[]): State[] => names.length === 0 ? all : all.filter((s) => names.some((n) => (n.endsWith('*') ? s.name.startsWith(n.slice(0, -1)) : s.name === n)))
const states = pickNames(STATES)
if (states.length === 0) { console.error('그런 상태가 없다 — --list 로 본다'); process.exit(2) }
// 판 저장은 실행마다 새로 만든다 — 규칙(src/realm)이 바뀌면 옛 판이 안 열려 스플래시에서 멈췄다 (병렬의 자식은 부모가 만든 것을 쓴다)
// 폴더째 지우지 않고 안의 파일만 — 폴더를 지웠다 만들면 띄워 둔 vite 의 감시 핸들이 끝없이 돌았다 (12-09)
if (opt('part') === undefined && existsSync(SAVE_DIR)) for (const f of readdirSync(SAVE_DIR)) rmSync(`${SAVE_DIR}/${f}`, { recursive: true, force: true })
mkdirSync(SAVE_DIR, { recursive: true })

/** 판 저장 — kind[@달][:K=V,K=V] · 없으면 tools/phone-save.ts 로 만든다 */
function ensureSave(spec: string): string {
  if (spec.startsWith('file:')) return readFileSync(spec.slice(5), 'utf8')
  const tag = spec.replace(/[@:=,]/g, '-')
  const f = `${SAVE_DIR}/${tag}.json`
  if (!existsSync(f)) {
    const [head, envs] = spec.split(':') as [string, string | undefined]
    const [kind, adv] = head.split('@') as [string, string | undefined]
    const env: Record<string, string> = { ...process.env as Record<string, string>, ADV: adv ?? '0' }
    for (const kv of (envs ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); env[k!] = v! }
    const r = spawnSync(process.execPath, ['--experimental-strip-types', 'tools/phone-save.ts', f, kind], { encoding: 'utf8', env })
    if (!existsSync(f)) throw new Error(`판 저장을 못 만들었다 ${spec}: ${r.stderr.slice(0, 300)}`)
  }
  return readFileSync(f, 'utf8')
}

interface Row { state: string; size: string; notch: boolean; hits: Array<{ k: string; el: string; path: string; t: string; d: string; r: number[] }>; err?: string; shot?: string; hscroll?: boolean }
const rows: Row[] = []
const JOBS = Math.max(1, Number(opt('jobs') ?? 1)) // 기본은 크롬 하나 · 프로필 하나 (뷰포트만 바꿔 가며) — --jobs N 은 크롬 N 개
const PART = opt('part')

if (PART === undefined && JOBS > 1 && states.length > 1) {
  // 크롬 여럿 — 상태를 나눠 돌린다
  const t0 = Date.now()
  const n = Math.min(JOBS, states.length)
  const pass = argv.filter((a, i) => (a.startsWith('--') && !['--jobs', '--part'].includes(a)) || (VALUED.has(argv[i - 1] ?? '') && !['--jobs', '--part'].includes(argv[i - 1]!)))
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise<void>((res) => {
    const mine = states.filter((_, j) => j % n === i).map((s) => s.name)
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...mine, ...pass, '--jobs', '1', '--part', String(i)], { stdio: ['ignore', 'inherit', 'inherit'], env: process.env })
    p.on('exit', () => res())
  })))
  for (let i = 0; i < n; i++) { const f = `${OUT}/part-${i}.json`; if (existsSync(f)) { rows.push(...(JSON.parse(readFileSync(f, 'utf8')) as Row[])); rmSync(f) } }
  const order = (r: Row): number => STATES.findIndex((x) => x.name === r.state) * 100 + SIZES.findIndex((s) => s.join('x') === r.size) * 2 + (r.notch ? 1 : 0)
  rows.sort((x, y) => order(x) - order(y))
  console.log(`걸린 시간 ${Math.round((Date.now() - t0) / 1000)}s (크롬 ${n}개)`)
  report(rows)
}

const exe = CHROMES.find((p) => existsSync(p))
if (exe === undefined) throw new Error('크롬을 못 찾았다')
const CDP = 9700 + Math.floor(Math.random() * 200)
// 크롬 임시 프로필(130~220MB)은 한 실행에 하나 — 끝날 때(정상·오류·Ctrl+C 모두) 스스로 지운다 (12-01 D 드라이브가 14GB 로 줄었다)
//   지난 실행이 죽어 남긴 land-* 중 두 시간 넘은 것도 지운다 (다른 실행이 쓰는 중인 것은 건드리지 않게 시간으로 가른다)
for (const d of readdirSync(tmpdir()).filter((x) => x.startsWith('land-'))) {
  try { if (Date.now() - statSync(join(tmpdir(), d)).mtimeMs > 2 * 3600_000) rmSync(join(tmpdir(), d), { recursive: true, force: true }) } catch { /* 쥐고 있으면 다음에 */ }
}
const prof = mkdtempSync(join(tmpdir(), 'land-'))
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${prof}`, '--window-size=1000,428', '--no-first-run', '--mute-audio', '--autoplay-policy=user-gesture-required', 'about:blank'], { stdio: 'ignore' })
const dropProf = (): void => { try { chrome.kill() } catch { /* 이미 꺼짐 */ } for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { const t = Date.now(); while (Date.now() - t < 400) { /* 크롬이 파일을 놓을 때까지 */ } } } }
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => { dropProf(); process.exit(130) })
process.on('uncaughtException', (e) => { console.error(e); dropProf(); process.exit(1) })
let notchOk = false
try {
  let tabs: any = null
  for (let i = 0; i < 60 && tabs === null; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json() } catch { await sleep(250) } }
  const page = tabs.find((t: any) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const waits = new Map<number, (v: any) => void>()
  ws.onmessage = (ev) => { const m = JSON.parse(String(ev.data)); if (m.id !== undefined) { waits.get(m.id)?.(m.error !== undefined ? { __err: m.error } : m.result); waits.delete(m.id) } else if (flag('dump') && m.method === 'Log.entryAdded' && m.params?.entry?.level === 'error') console.log('  [로그]', m.params.entry.text?.slice(0, 200), m.params.entry.url ?? ''); else if (flag('dump') && m.method === 'Runtime.consoleAPICalled' && (m.params?.type === 'error' || m.params?.type === 'warning')) console.log('  [콘솔]', JSON.stringify(m.params.args?.map((a: any) => a.value ?? a.description)).slice(0, 300)); else if (flag("dump") && m.method === "Runtime.exceptionThrown") console.log("  [페이지 오류]", m.params?.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params?.exceptionDetails?.text) }
  // 200초 안에 답이 없으면 오류로 (판이 멈추거나 다시 읽혀 약속이 사라지면 영영 기다렸다)
  const call = (method: string, params: object = {}): Promise<any> => new Promise((r) => { const k = ++id; const t = setTimeout(() => { if (waits.delete(k)) r({ __err: { message: '답 없음(200초) ' + method } }) }, 200000); waits.set(k, (v) => { clearTimeout(t); r(v) }); ws.send(JSON.stringify({ id: k, method, params })) })
  const ev = async (expression: string): Promise<any> => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r?.__err) throw new Error(r.__err.message); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text); return r.result?.value }
  await call('Page.enable')
  if (flag('dump')) { await call('Runtime.enable'); await call('Log.enable') }
  // 바이트(vite) HMR 의 새로 고침·갱신 소식을 버린다 — 재는 동안 누가 src 를 고치면 판이 다시 읽혀 「못 엶」이 났다 (12-01 · 열 때 받은 코드 그대로 잰다 · --hmr 로 끈다)
  if (!flag('hmr')) await call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const WS = window.WebSocket; window.WebSocket = function (url, proto) { const s = new WS(url, proto); const hmr = proto === 'vite-hmr' || (Array.isArray(proto) && proto.includes('vite-hmr')); if (hmr) { const add = s.addEventListener.bind(s); s.addEventListener = (type, fn, o) => add(type, type === 'message' ? (ev) => { try { const j = JSON.parse(ev.data); if (j && (j.type === 'full-reload' || j.type === 'update' || j.type === 'prune' || j.type === 'error')) return } catch {} fn(ev) } : fn, o) } return s }; window.WebSocket.prototype = WS.prototype; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 }) })()` })
  await call('Emulation.setDeviceMetricsOverride', { width: SIZES[0]![0], height: SIZES[0]![1], deviceScaleFactor: 1, mobile: !flag('mouse'), screenOrientation: { type: 'landscapePrimary', angle: 90 } })
  if (!flag('mouse')) await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await call('Page.navigate', { url: `${BASE}/realm.html?lang=${LANG}` })
  await ev(SPLASH_WAIT) // 첫 판은 모듈을 처음 받아 느리다 — 덥혀 둔다
  // 판 하나를 끝까지 열어 그림·모듈을 받아 둔다 (새 프로필의 첫 판은 스플래시가 1분 넘게 멈춰 첫 상태가 「못 엶」이 됐다)
  try {
    await ev(`sessionStorage.setItem('hanbal.realm.started', '1'); localStorage.setItem('hanbal.opening.seen', '1'); localStorage.setItem('hanbal.realm.v2', ${JSON.stringify(ensureSave('none'))})`)
    // 다시 읽지 않고 4분까지 기다린다 — 다시 읽으면 받던 것이 끊겨 처음부터였다
    const w0 = Date.now()
    await call('Page.navigate', { url: `${BASE}/realm.html?lang=${LANG}` })
    let ready = false
    while (!ready && Date.now() - w0 < 240_000) {
      await sleep(2000)
      ready = await ev(`(() => { const b = document.querySelector('[data-act="continue"]'); if (b && b.getBoundingClientRect().width > 0) b.click(); const lc = document.querySelector('.loadcov'); if (lc) lc.click(); return !!document.querySelector('.ap .next') })()`).catch(() => false)
    }
    console.log(`덥히기 ${Math.round((Date.now() - w0) / 1000)}s ${ready ? '' : '(덜 됨)'}`)
  } catch { /* 덥히기 실패는 상태마다 다시 연다 */ }
  const setSize = async (w: number, h: number, notch: boolean): Promise<void> => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !flag('mouse'), screenOrientation: { type: w > h ? 'landscapePrimary' : 'portraitPrimary', angle: w > h ? 90 : 0 } })
    if (notch || notchOk) {
      const r = await call('Emulation.setSafeAreaInsetsOverride', { insets: notch ? { top: 0, left: NOTCH, right: 0, bottom: 0 } : { top: 0, left: 0, right: 0, bottom: 0 } })
      if (notch) notchOk = r?.__err === undefined
    }
    await sleep(700)
  }
  for (const s of states) {
    let err: string | undefined
    const t0 = Date.now()
    const open = async (w: number, h: number, notch: boolean): Promise<void> => {
      err = undefined
      try {
        await setSize(w, h, notch)
        await ev(`for (const k of ['hanbal.realm.v2', 'hanbal.realm.drill', 'hanbal.realm.dex', 'hanbal.realm.unlock', 'hanbal.raid.meta']) localStorage.removeItem(k)`).catch(() => 0)
        // 시작 화면(아무 키나 누르세요 · startgate.ts)과 첫 오프닝은 그 상태를 볼 때만 — 나머지는 지나온 것으로
        await ev(s.name === 'start-gate' || s.name === 'trailer' ? `sessionStorage.removeItem('hanbal.realm.started'); localStorage.setItem('hanbal.opening.seen', '1'); sessionStorage.${s.name === 'trailer' ? "removeItem('hanbal.trailer.seen')" : "setItem('hanbal.trailer.seen', '1')"}` : `sessionStorage.setItem('hanbal.realm.started', '1'); sessionStorage.setItem('hanbal.boot', '1'); localStorage.setItem('hanbal.opening.seen', '1')`).catch(() => 0)
        if (s.save !== undefined) await ev(`localStorage.setItem('hanbal.realm.v2', ${JSON.stringify(ensureSave(s.save))})`)
        for (const [k, v] of Object.entries(s.seed ?? {})) await ev(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
        await call('Page.navigate', { url: `${BASE}/${s.url ?? 'realm.html'}${(s.url ?? '').includes('?') ? '&' : '?'}lang=${LANG}` })
        // 판이 다 뜰 때까지 (최대 3분) — 스플래시는 눌러 걷고, 이어 하기를 누르고, 들어가는 가림막을 누른다.
        //   헤드리스는 GPU 가 없어 지도 바탕 칠하기가 길 때가 있다 — 그사이 PRE 가 먼저 돌아 「못 엶」이 났다
        const want = s.url !== undefined ? 'body *' : s.save !== undefined && s.stayTitle !== true ? '.ap .next' : '.front, .ap .front'
        const t1 = Date.now()
        let up = false
        while (!up && Date.now() - t1 < 180_000) {
          await sleep(1200)
          up = await ev(`(() => { document.getElementById('bootcards')?.dispatchEvent(new PointerEvent('pointerdown')); const sp = document.getElementById('splash'); if (sp && !sp.classList.contains('out')) { sp.click(); return false } const c = ${s.save !== undefined && s.stayTitle !== true} && document.querySelector('[data-act="continue"], [data-act="fr-continue"], [data-act="resume"]'); if (c && c.getBoundingClientRect().width > 0) { c.click(); return false } const lc = document.querySelector('.loadcov'); if (lc) { lc.click(); return false } return !!document.querySelector(${JSON.stringify(want)}) })()`).catch(() => false)
        }
        if (!up) throw new Error(`판이 3분 안에 안 떴다 (${want})`)
        await sleep(800)
        // --css 파일 — 고치기 전 모습을 다시 그려 볼 때(옛 규칙을 덧씌운다) · 전/후 그림용
        if (opt('css') !== undefined) await ev(`(() => { const st = document.createElement('style'); st.id = 'la-css'; st.textContent = ${JSON.stringify(readFileSync(opt('css')!, 'utf8'))}; document.head.appendChild(st) })()`)
        if (s.pre !== '') await ev(`(async () => { ${HELP} ${s.pre} })()`)
        await sleep(700)
        if (s.expect !== undefined && !(await ev(`[...document.querySelectorAll(${JSON.stringify(s.expect)})].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' })`))) err = `못 엶: ${s.expect} 이 안 보인다`
      } catch (e) { err = `못 엶: ${String((e as Error).message ?? e).slice(0, 160)}` }
    }
    const runs: Array<[number, number, boolean]> = SIZES.map(([w, h]) => [w, h, false])
    if (flag('notch')) runs.push([SIZES[0]![0], SIZES[0]![1], true])
    let opened = false
    for (const [w, h, notch] of runs) {
      const size = `${w}x${h}`
      // 한 번 열고 크기만 바꾼다 (빠르다) · --fresh 면 크기마다 새로 연다 (열 때 크기를 재는 화면을 의심할 때)
      if (!opened || flag('fresh') || s.fresh === true) { await open(w, h, notch); if (err !== undefined) await open(w, h, notch) } // 못 열면 한 번 더 (첫 판은 모듈을 처음 받느라 늦다)
      else { await setSize(w, h, notch); await sleep(500) }
      if (notch && !notchOk) { rows.push({ state: s.name, size, notch, hits: [], err: '노치 흉내 못 함(Emulation.setSafeAreaInsetsOverride 없음)' }); continue }
      const row: Row = { state: s.name, size, notch, hits: [] }
      if (err !== undefined) { row.err = err }
      try {
        if (flag('dump') && !opened) console.log(`[${s.name}]`, JSON.stringify(await ev(DUMP)))
        if (opt('eval') !== undefined) console.log(`  [eval ${s.name} ${size}]`, JSON.stringify(await ev(`(() => { ${opt('eval')} })()`).catch((x: Error) => String(x.message))))
        if (flag('text') && !opened) { mkdirSync(`${OUT}/text`, { recursive: true }); writeFileSync(`${OUT}/text/${s.name}.json`, JSON.stringify(await ev(TEXT_DUMP).catch((x: Error) => ({ err: String(x.message) })))) }
        opened = true
        // 마우스를 창 밖으로 — 헤드리스 커서가 탭 띠 위에 남아 말풍선(tips.ts 올려 두기)이 판을 덮었다
        await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -50, y: -50 }); await sleep(250)
        // 올려 두기 말풍선(.tipb · tips.ts)은 헤드리스 커서 탓이다 — 손가락에선 안 남는다. 재기 전에 거둔다
        await ev(`document.querySelectorAll('.tipb.on').forEach((e) => e.classList.remove('on'))`).catch(() => 0)
        const seen = new Set<string>()
        const shots: string[] = []
        const snap = async (tag: string): Promise<void> => {
          await ev(`(() => { let st = document.getElementById('la-hit-css'); if (!st) { st = document.createElement('style'); st.id = 'la-hit-css'; document.head.appendChild(st) } st.textContent = ${JSON.stringify(HIT_CSS)} })()`)
          const shot = await call('Page.captureScreenshot', { format: 'jpeg', quality: 72 })
          const f = `${s.name}-${size}${notch ? '-notch' : ''}${tag}.jpg`
          writeFileSync(`${OUT}/${f}`, Buffer.from(shot.data, 'base64'))
          shots.push(f)
          await ev(`document.getElementById('la-hit-css')?.remove()`)
        }
        /** 지금 굴린 자리에서 재고 새로 걸린 것만 더한다 · 새로 걸렸으면 그 자리를 찍는다 */
        const pass = async (tag: string): Promise<void> => {
          const m = await ev(MEASURE(s.noScroll ?? '', notch ? NOTCH : 0))
          row.hscroll = row.hscroll === true || m.hscroll === true
          let fresh = 0
          for (const x of m.hits as Row['hits']) { const k = `${x.k}|${x.path}|${x.t}`; if (seen.has(k)) continue; seen.add(k); row.hits.push(x); if (x.k !== 'i') fresh++ }
          if ((fresh > 0 && shots.length < 4) || (tag === '' && (flag('shots') || row.err !== undefined))) await snap(tag)
        }
        await pass('')
        for (let i = 1; i <= Number(opt('seq') ?? 0); i++) { await sleep(400); await snap(`-t${i}`) }
        // 굴리는 판(.sheet · 상자) — 끝까지 굴려 가며 잰다 (아래에 묻힌 그림·단추도 본다)
        const scs: number[] = await ev(`(() => { const o = []; let i = 0; for (const e of document.querySelectorAll('.ap *')) { e.removeAttribute('data-lasc'); const s = getComputedStyle(e); if (!/auto|scroll/.test(s.overflowY) || e.scrollHeight <= e.clientHeight + 4 || e.closest('.mapwrap')) continue; const b = e.getBoundingClientRect(); if (b.height < 60 || b.width < 100 || s.visibility === 'hidden') continue; e.setAttribute('data-lasc', String(i++)); o.push(Math.min(8, Math.ceil((e.scrollHeight - e.clientHeight) / (e.clientHeight * 0.8)))) } return o })()`)
        for (let i = 0; i < scs.length; i++) {
          for (let k = 1; k <= scs[i]!; k++) {
            await ev(`(() => { const e = document.querySelector('[data-lasc="${i}"]'); if (e) e.scrollTop = Math.min(e.scrollHeight - e.clientHeight, ${k} * e.clientHeight * 0.8) })()`)
            await sleep(180)
            await pass(`-s${i}${k}`)
          }
          await ev(`(() => { const e = document.querySelector('[data-lasc="${i}"]'); if (e) e.scrollTop = 0 })()`)
        }
        if (shots.length > 0) row.shot = shots.join(' ')
      } catch (e) { row.err = (row.err ? row.err + ' · ' : '') + String((e as Error).message ?? e).slice(0, 160) }
      rows.push(row)
      const cnt = count(row)
      console.log(`${s.name.padEnd(18)} ${size}${notch ? 'N' : ' '} ${Object.entries(cnt).filter(([, v]) => v > 0).map(([k, v]) => `${k}${v}`).join(' ') || 'ok'}${row.err ? ' ERR ' + row.err : ''}`)
    }
    void t0
  }
  ws.close()
} finally {
  chrome.kill()
  await sleep(500)
  for (let i = 0; i < 12 && existsSync(prof); i++) { try { rmSync(prof, { recursive: true, force: true }) } catch { await sleep(400) } }
}
if (PART !== undefined) { writeFileSync(`${OUT}/part-${PART}.json`, JSON.stringify(rows)); process.exit(0) }
report(rows)

function count(r: Row): Record<string, number> {
  const c: Record<string, number> = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, h: 0 }
  for (const h of r.hits) if (h.k in c) c[h.k]!++
  return c
}

function report(rows: Row[]): never {
  const KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  let total = 0
  let md = `# 가로 화면 점검 (${new Date().toISOString().slice(0, 16)})\n\n크기: ${SIZES.map((s) => s.join('x')).join(' · ')}${flag('notch') ? ` · 노치 ${NOTCH}px(${SIZES[0]!.join('x')})` : ''}\n\n`
  md += `| 상태 | 무엇 | 크기 | ${KEYS.join(' | ')} | 그림 |\n|---|---|---|${KEYS.map(() => '---').join('|')}|---|\n`
  for (const r of rows) {
    const c = count(r)
    const n = KEYS.reduce((s, k) => s + c[k]!, 0)
    total += n
    md += `| ${r.state} | ${STATES.find((x) => x.name === r.state)?.what ?? ''} | ${r.size}${r.notch ? ' 노치' : ''} | ${KEYS.map((k) => c[k] || '').join(' | ')} | ${r.err !== undefined ? r.err.replace(/\|/g, '/') : r.shot ?? ''} |\n`
  }
  const unopened = [...new Set(rows.filter((r) => r.err?.startsWith('못 엶')).map((r) => r.state))]
  md += `\n못 엶: ${unopened.length === 0 ? '없음' : unopened.join(' · ')}\n\n## 걸린 요소\n\n`
  for (const r of rows) {
    const hs = r.hits.filter((h) => h.k !== 'i')
    if (hs.length === 0) continue
    md += `- **${r.state} ${r.size}${r.notch ? ' 노치' : ''}**\n${hs.slice(0, 14).map((h) => `  - ${h.k} \`${h.path}\` 「${h.t}」 ${h.d} @${h.r.join(',')}`).join('\n')}${hs.length > 14 ? `\n  - … ${hs.length - 14}개 더` : ''}\n`
  }
  const info = rows.flatMap((r) => r.hits.filter((h) => h.k === 'i').map((h) => `${r.state} ${r.size}: \`${h.path}\` ${h.d}`))
  if (info.length > 0) md += `\n## 참고: 굴리는 판(허용)\n\n${[...new Set(info)].slice(0, 60).map((x) => `- ${x}`).join('\n')}\n`
  writeFileSync(`${OUT}/report.md`, md)
  writeFileSync(`${OUT}/report.json`, JSON.stringify(rows, null, 1))
  const errs = rows.filter((r) => r.err !== undefined && !r.err.startsWith('노치')).length
  console.log(`\n보고서 ${OUT}/report.md · 못 엶 ${unopened.length}`)
  console.log(`걸린 곳 ${total}`)
  process.exit(total > 0 || errs > 0 ? 1 : 0)
}
