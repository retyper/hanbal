/**
 * 예고편 잇기 — tools/trailer-rec.ts 가 찍은 클립을 대본(STEAM-STORE §6) 순서로 하드 컷으로 잇고, 아래 영어 자막 · 로고 카드 · 음악 · 끝 페이드를 얹는다.
 *
 *   node --experimental-strip-types tools/trailer-cut.ts [cut] [--edl 파일.json] [--clips D:/에셋창고/trailer/clips] [--out D:/에셋창고/trailer/v0/first-realms-trailer-v0.mp4]
 *   node --experimental-strip-types tools/trailer-cut.ts sheet <영상.mp4> [시트.jpg]   — 1초마다 한 장 · 시간 붙인 한 장 시트
 *   node --experimental-strip-types tools/trailer-cut.ts check <영상.mp4>              — 길이 · 칸 수 · 같은 칸이 이어진 곳(멈춘 그림) · 검은 칸
 *
 * ffmpeg: 환경 변수 FFMPEG 또는 imageio-ffmpeg 바이너리(실행만 · 출력은 전부 D). 글꼴은 시스템 글꼴을 읽기만 한다(public/fonts 는 woff2 라 drawtext 가 못 읽는다).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'

const argv = process.argv.slice(2)
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
const flag = (n: string): boolean => argv.includes(`--${n}`)
const FF = process.env['FFMPEG'] ?? 'C:/Users/my/AppData/Roaming/Python/Python39/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
const FONT = opt('font') ?? 'C:/Windows/Fonts/constanb.ttf'
const FPS = 30
const say = (...a: unknown[]): void => { process.stdout.write(a.join(' ') + '\n') }

/** 한 토막: 클립 파일(clips 폴더 안 이름) 의 from 초부터 dur 초 · 자막(영어 한 줄) */
/** focus: 세로로 긴 판(옥중 담판처럼)만 잘라 크게 · 뒤는 같은 판을 흐리게 깐다 [x, y, w, h] (1920×1080 클립 기준) */
/** zoom: 시간에 따라 움직이는 줌 [토막 안 초, 배율, 가운데 x, 가운데 y] 의 열쇠 칸들 (좌표는 클립 픽셀 · 사이는 부드럽게 이음)
 *  still: from 초의 한 칸을 dur 동안 멈춰 보인다 (생포 순간 0.2초 멈춤) */
interface Seg { clip: string; from: number; dur: number; cap?: string; focus?: [number, number, number, number]; zoom?: [number, number, number, number][]; still?: boolean; holdEnd?: number }
/** 효과음 — 영상 처음부터 at 초에 · db 만큼 */
interface Sfx { file: string; at: number; db?: number }
interface Edl { music: string; musicFrom: number; musicGainDb: number; logo: string; logoDur: number; logoCap: string; logoSub?: string; musicVol?: [number, number][]; musicGap?: [number, number]; logoBig?: boolean; noFadeIn?: boolean; segs: Seg[]; sfx?: Sfx[] }

/** zoompan 식 — 열쇠 칸 사이를 코사인으로 부드럽게 (it = 토막 안 초) */
function keyExpr(keys: [number, number, number, number][], k: 1 | 2 | 3): string {
  let e = String(keys[keys.length - 1]![k])
  for (let i = keys.length - 2; i >= 0; i--) {
    const [t0, , ,] = keys[i]!, [t1] = keys[i + 1]!, a = keys[i]![k], b = keys[i + 1]![k]
    const p = `((1-cos(PI*min(1,max(0,(it-${t0})/${Math.max(0.001, t1 - t0)}))))/2)`
    e = `if(lt(it,${t1}),${a}+(${b - a})*${p},${e})`
  }
  return e
}

/** v0 — STEAM-STORE §6 대본 (0~3 · 3~8 · 8~13 · 13~20 · 20~25 · 25~30) */
const V0: Edl = {
  music: 'public/realm/sfx/bgm_raid_boss.ogg', musicFrom: 38.0, musicGainDb: 2.4,
  logo: 'public/realm/logo/title-en.png', logoDur: 5, logoCap: 'No gacha. Wishlist now.',
  segs: [
    { clip: 'op-map', from: 0.0, dur: 3.0, cap: 'Seventy-eight kingdoms.' },
    { clip: 'battle', from: 9.0, dur: 5.0, cap: 'Defeat them. Capture them.' },
    { clip: 'persuade', from: 8.0, dur: 5.0, cap: 'Win them over.', focus: [700, 110, 520, 860] },
    { clip: 'raid-wake', from: 0.0, dur: 3.0, cap: 'Then they awaken.' },
    { clip: 'awaken', from: 2.9, dur: 4.0, cap: 'Then they awaken.' },
    { clip: 'duel', from: 1.2, dur: 2.5 },
    { clip: 'raid-boss', from: 2.6, dur: 2.5 },
  ],
}

/** v1 — 첫 6초에 싸움 → 생포(줌인 · 0.2초 멈춤) · 등용 2초 · 지도 2초 · 열전 각성(한글 없는 순간) · 각성 컷인 3초 · 겨루기 · 구미호 아홉 꼬리 · 로고 3초
 *  a/b 는 각성 컷인의 장수만 다르다 (a 견지 쇠비 · b 송비) — 형이 고른다. 효과음 시각은 영상 처음부터의 초 */
const SFX = 'public/realm/sfx/'
const v1 = (awaken: 'awaken' | 'awaken-b', from: number, tigerAt: number | null, beast: string): Edl => {
  // 토막 시각 (영상 처음부터)
  const T = { battle: 0, hold: CAP_AT - BATTLE_FROM, join: 8.0, map: 10.0, wake: 12.0, awk: 14.5, duel: 17.5, boss: 20.0, logo: 27.0 }
  return {
    music: `${SFX}bgm_raid_boss.ogg`, musicFrom: 38.0, musicGainDb: -5,
    logo: 'public/realm/logo/title-en.png', logoDur: 3, logoCap: 'No gacha. Wishlist now.',
    segs: [
      { clip: HOOK_CLIP, from: BATTLE_FROM, dur: CAP_AT - BATTLE_FROM, cap: 'Defeat them. Capture them.', zoom: sc(BATTLE_ZOOM_A), holdEnd: 0.2 },
      { clip: HOOK_CLIP, from: CAP_AT, dur: B1_DUR, cap: 'Defeat them. Capture them.', zoom: sc(BATTLE_ZOOM_B) },
      { clip: 'battle', from: CAP_AT + B1_DUR, dur: 8.0 - 0.2 - (CAP_AT - BATTLE_FROM) - B1_DUR, cap: 'Defeat them. Capture them.' },
      { clip: 'joined', from: 1.2, dur: 2.0, cap: 'Win them over.' },
      { clip: 'op-map', from: 0.0, dur: 2.0, cap: 'Seventy-eight kingdoms.', zoom: [[0, 1.3, 900, 540], [2, 1.5, 880, 570]] },
      { clip: 'raid-wake2', from: WAKE_FROM, dur: 2.5, cap: 'Then they awaken.', zoom: WAKE_ZOOM },
      { clip: awaken, from, dur: 3.0, cap: 'Then they awaken.' },
      { clip: 'duel', from: 1.2, dur: 2.5 },
      { clip: 'raid-ninetail', from: 0.0, dur: 5.0, zoom: [[0, 1.75, 1180, 500], [5, 1.85, 1180, 490]] },
      { clip: 'raid-boss', from: 3.2, dur: 2.0, zoom: [[0, 1.75, 1250, 470]] },
    ],
    sfx: [
      { file: `${SFX}war_cry_h1.mp3`, at: T.battle + 0.05, db: -2 },
      { file: `${SFX}war_drums_a.ogg`, at: T.battle, db: -6 },
      { file: `${SFX}raid/swing_2.ogg`, at: T.hold - 0.5, db: -4 },
      { file: `${SFX}capt_lock_g4.wav`, at: T.hold, db: 0 },
      { file: `${SFX}capture_b.ogg`, at: T.hold, db: 0 },
      { file: `${SFX}horn_victory_a.ogg`, at: VICTORY_AT - BATTLE_FROM + 0.2, db: -3 },
      { file: `${SFX}hire_go_g3.mp3`, at: T.join, db: -3 },
      { file: `${SFX}war_drum_c4.ogg`, at: T.map, db: -4 },
      { file: `${SFX}raid/skill_hit.ogg`, at: T.wake + 0.2, db: -2 },
      { file: `${SFX}raid/swing_3.ogg`, at: T.wake + 1.1, db: -4 },
      { file: `${SFX}ax_flash_g3.mp3`, at: T.awk, db: -2 },
      ...(tigerAt !== null ? [{ file: `${SFX}${beast}`, at: T.awk + tigerAt, db: -3 }] : []),
      { file: `${SFX}duel/perfect_h.mp3`, at: T.duel + 0.75, db: 0 },
      { file: `${SFX}duel/crit_a.ogg`, at: T.duel + 0.8, db: -3 },
      { file: `${SFX}raid/boss_f_laugh_1.ogg`, at: T.boss + 0.1, db: -3 },
      { file: `${SFX}raid/wind_1.ogg`, at: T.boss + 1.0, db: -4 },
      { file: `${SFX}raid/hit_c2.ogg`, at: T.boss + 2.6, db: -4 },
      { file: `${SFX}raid/boss_f_scream_1.ogg`, at: T.boss + 5.1, db: -5 },
      { file: `${SFX}cmd_drum_c1.ogg`, at: T.logo, db: -2 },
    ],
  }
}
// 싸움 — 연습 싸움 --seed 3 --duel (아산만 바닷가 · 신지 큰돌 사로잡음 Hit). 줌 좌표는 1920 판 기준, HOOK_SCALE 배 클립이면 곱한다
// 10.0초 적장이 쓰러짐(1300,530) → 10.2 우리 장수가 닿음 → 10.4~10.8 머리에 이고 왼쪽으로 → 12.5 Great victory → 15초 무렵 「Captured Sinji Keundol!」
const HOOK_CLIP = 'battle', HOOK_SCALE = 1
const BATTLE_FROM = 8.8, CAP_AT = 10.35, VICTORY_AT = 12.5, B1_DUR = 1.9
const BATTLE_ZOOM_A: [number, number, number, number][] = [[0, 1.0, 960, 540], [0.5, 1.4, 1050, 545], [1.55, 3.2, 1150, 545]]
const BATTLE_ZOOM_B: [number, number, number, number][] = [[0, 3.2, 1150, 545], [0.5, 3.0, 960, 530], [1.1, 2.4, 830, 545], [2.0, 1.0, 960, 540]]
const sc = (k: [number, number, number, number][]): [number, number, number, number][] => k.map(([t, z, x, y]) => [t, z, x * HOOK_SCALE, y * HOOK_SCALE])
// 열전 각성(판 확대로 찍은 것) — 컷인 「천지개벽」 이 걷힌 뒤 · 장수 쪽으로 더 당김
// 각성 컷인 — 쇠비는 3.2초부터(불꽃 범이 +2.2초) · 송비는 찍은 뒤 정함
const AWK_A_FROM = 3.2, AWK_A_TIGER = 2.2, AWK_B_FROM = 3.2, AWK_B_WINGS = 2.4
const WAKE_FROM = 3.0
const WAKE_ZOOM: [number, number, number, number][] = [[0, 2.0, 1100, 620], [2.5, 2.3, 1120, 600]]


/** v2 — 형 12-01: 앞부분을 실시간 전장(토탈워형) · 기병 원군 「To the King!」 · 여장수(송비) 사로잡음 → 등용 → 각성으로 한 이야기 · 보스는 다시 찍을 것(v1 클립 그대로) */
const v2 = (): Edl => {
  const T = { field: 0, banner: 3.5, charge: 5.5, rout: 7.5, cap: 9.0, join: 11.5, map: 14.0, wake: 16.0, awk: 18.5, duel: 20.5, boss: 22.5, entr: 24.0, game: 26.5, logo: 27.3 }
  return {
    music: `${SFX}bgm_raid_boss.ogg`, musicFrom: 38.0, musicGainDb: -5,
    logo: 'public/realm/logo/title-en.png', logoDur: 2.7, logoCap: 'Capture. Awaken. Unite.', logoSub: 'Wishlist on Steam',
    segs: [
      // 실시간 전장 (field.html?mvp&seed=4&reinforcements=cavalry · 시작 단추 뒤 0초부터 = field-early · 33.3초부터 = field-late)
      // v2.1 — 넓은 샷 1.5초(field-early) 뒤는 게임 카메라를 휠로 끝까지 당겨 찍은 field-cav2(적 대장 송비 · 33.3초부터) · 편집 줌 없음
      { clip: 'field-early', from: 3.0, dur: 1.5, cap: FIELD_CAP, zoom: [[0, 1.15, 1000, 520], [1.5, 1.3, 1000, 540]] },
      { clip: 'field-cav2', from: 1.0, dur: 2.0, cap: FIELD_CAP },
      { clip: 'field-cav2', from: 5.8, dur: 2.0 },
      { clip: 'field-cav2', from: 8.0, dur: 2.0 },
      { clip: 'field-cav2', from: 10.0, dur: 1.5 },
      // 여장수 송비 — 사로잡음(__capScene · 쇠창살) → 다음 달 등용(Recruited)
      { clip: 'capture-f', from: 0.5, dur: 2.5, cap: 'Defeat them. Capture them.' }, // 쇠창살이 닫힌 직후까지만 (아래 작은 글 「Persuade him…」 이 오래 읽히지 않게)
      { clip: 'joined-f', from: 0.5, dur: 2.5, cap: 'Win them over.' },
      { clip: 'op-map', from: 0.0, dur: 2.0, cap: 'Seventy-eight kingdoms.', zoom: [[0, 1.3, 900, 540], [2, 1.5, 880, 570]] },
      { clip: 'raid-wake2', from: WAKE_FROM, dur: 2.5, cap: 'Then they awaken.', zoom: WAKE_ZOOM },
      { clip: 'awaken-b', from: 3.7, dur: 2.0, cap: 'Then they awaken.' }, // v2.2: 2.5 → 2.0 (구미호 게임 화면 0.8초 자리)
      { clip: 'duel', from: 1.2, dur: 2.0 },
      // 보스 (v2.2) — 대두목 내려찍기 1.5초 + 구미호 등장 영상 2.5초(여인만 → 꼬리 아홉 → 첫 여우불) + 게임 속 구미호 0.8초(분신 셋 · 「이 보스와 싸운다」)
      { clip: 'raid-slam', from: 0.6, dur: 1.5, zoom: [[0, 1.7, 1140, 600], [1.5, 1.8, 1140, 620]] },
      { clip: 'gumiho-entrance', from: 2.6, dur: 2.5 }, // 1280×720 24fps 영상 → lanczos 1920×1080 · fps=30 은 가까운 칸을 되풀이(섞지 않음) · 소리 트랙은 안 씀 · ✦ 워터마크 그대로
      { clip: 'raid-boss', from: 5.2, dur: 0.8, zoom: [[0, 1.5, 1200, 500]] },
    ],
    sfx: [
      { file: `${SFX}war_drums_a.ogg`, at: T.field, db: -6 },
      { file: `${SFX}war_cry_h1.mp3`, at: T.field + 1.5, db: -3 },
      { file: `${SFX}battle_clash_g3.mp3`, at: T.field + 1.7, db: -4 },
      { file: 'public/realm/voice/cavalry-en.ogg', at: T.banner + 0.2, db: 2 },
      { file: `${SFX}field_hoof_loop.ogg`, at: T.charge, db: -4 },
      { file: `${SFX}horn_victory_a.ogg`, at: T.rout + 0.3, db: -4 },
      { file: `${SFX}capt_lock_g4.wav`, at: T.cap + 1.5, db: 0 },
      { file: `${SFX}capture_b.ogg`, at: T.cap + 1.5, db: 0 },
      { file: `${SFX}hire_go_g3.mp3`, at: T.join, db: -3 },
      { file: `${SFX}war_drum_c4.ogg`, at: T.map, db: -4 },
      { file: `${SFX}raid/skill_hit.ogg`, at: T.wake + 0.2, db: -2 },
      { file: `${SFX}raid/swing_3.ogg`, at: T.wake + 1.1, db: -4 },
      { file: `${SFX}ax_flash_g3.mp3`, at: T.awk, db: -2 },
      { file: `${SFX}ax_crane_g1.mp3`, at: T.awk + 1.7, db: -3 },
      { file: `${SFX}duel/perfect_h.mp3`, at: T.duel + 0.75, db: 0 },
      { file: `${SFX}duel/crit_a.ogg`, at: T.duel + 0.8, db: -3 },
      { file: `${SFX}raid/earth_1.ogg`, at: T.boss + 0.7, db: -2 },
      { file: `${SFX}raid/hit_c2.ogg`, at: T.boss + 0.9, db: -4 },
      { file: `${SFX}raid/boss_f_laugh_1.ogg`, at: T.entr + 0.15, db: -3 },
      { file: `${SFX}raid/wind_2.ogg`, at: T.entr + 0.8, db: -4 },
      { file: `${SFX}raid/fire_1.ogg`, at: T.entr + 2.1, db: -5 },
      { file: `${SFX}raid/boss_f_laugh_2.ogg`, at: T.game + 0.05, db: -6 },
      { file: `${SFX}cmd_drum_c1.ogg`, at: T.logo, db: -2 },
    ],
  }
}
/** 실시간 전장 자막 — 대본에 없던 줄 · 후보 둘: 「Command the field.」 · 「Hold the line. Call the riders.」 */
const FIELD_CAP = 'Command the field.'

/** v3 (60초대 · 벤치마크 TRAILER-BENCHMARK-20261201 의 감점을 메우는 판) — 생포로 열고 · 내가 지휘하는 전장 · 사로잡음→등용 · 나라 · 각성 · 몽타주 · 한 박 쉼 → 구미호 · 큰 끝 카드
 *  클립은 D:/에셋창고/trailer/v3clips (영어 UI 로 다시 찍은 것) · 등장 영상만 clips/ */
const V3C = 'D:/에셋창고/trailer/v3clips', V2C = 'D:/에셋창고/trailer/clips'
const v3 = (nation: boolean): Edl => {
  const segs: Seg[] = [
    // A 0~3 생포의 순간 — 밧줄이 세 번 감기고 조이며 주저앉음 (capturefx · 카메라가 당겨 든 뒤)
    { clip: `${V3C}/capture-f`, from: 0.35, dur: 3.0, cap: 'Defeat them. Capture them.' },
    // B 실시간 전장 — 커서로 부대 카드 고름 → 오른쪽 눌러 진격(점선 · 깃발) → 활 → 휠로 게임 카메라 당김 → 우리 장수가 송비의 줄로 돌격 → 우리 줄이 흔들림(흰 깃) → To the King! → 기병이 들이침 · 적 흰 깃
    { clip: `${V3C}/field-cmd`, from: 0.3, dur: 3.8, cap: 'Command the field.' },
    { clip: `${V3C}/field-cmd`, from: 8.6, dur: 3.0, cap: 'Command the field.' },
    { clip: `${V3C}/field-cmd`, from: 12.5, dur: 2.0 },
    { clip: `${V3C}/field-cmd`, from: 21.0, dur: 2.0 },
    { clip: `${V3C}/field-cmd`, from: 36.1, dur: 1.5 },
    { clip: `${V3C}/field-cmd`, from: 37.6, dur: 2.0 },
    { clip: `${V3C}/field-cmd`, from: 40.0, dur: 4.6 },
    // C 사로잡음 카드 → 등용 (송비)
    { clip: `${V3C}/capture-f`, from: 3.5, dur: 1.5, cap: 'Win them over.' },
    { clip: `${V3C}/joined-f`, from: 0.6, dur: 1.2, cap: 'Win them over.' },
    { clip: `${V3C}/joined-f`, from: 2.6, dur: 1.1, cap: 'Win them over.' }, // 카드의 장수 말 한 줄이 아직 한글이라 짧게 // 가운데 흰 번쩍(1.9~2.5초)은 뺀다
    // D 나라
    { clip: `${V2C}/op-map`, from: 0.0, dur: 2.0, cap: 'Seventy-eight kingdoms.', zoom: [[0, 1.3, 900, 540], [2, 1.5, 880, 570]] },
    ...(nation ? [{ clip: `${V3C}/nation`, from: 0.3, dur: 3.0, cap: 'Seventy-eight kingdoms.' }] : []), // 지도에서 비류 도읍을 눌러 나라 판(사절·계략) — 커서는 실제 누름
    // E 각성과 열전 — 비기 컷인 「Heaven Splitter」 → 쓸어 버림 → 송비 각성 컷인(학 날개까지)
    { clip: `${V3C}/raid-wake2`, from: 0.4, dur: 1.0, cap: 'Then they awaken.', zoom: [[0, 1.2, 1100, 540]] },
    { clip: `${V3C}/raid-wake2`, from: 1.9, dur: 1.2, cap: 'Then they awaken.', zoom: [[0, 1.25, 1150, 560], [1.2, 1.35, 1150, 560]] },
    { clip: `${V3C}/raid-wake2`, from: 5.1, dur: 1.5, cap: 'Then they awaken.', zoom: [[0, 1.25, 1150, 560]] },
    { clip: `${V3C}/awaken-b`, from: 3.3, dur: 2.2, cap: 'Then they awaken.' }, // 6.0초부터 카드 아래 한글 붓글씨 「각성」(그림 fx/awaken/word.png)이 떠서 그 앞에서 끊는다
    // F 빠른 몽타주 (컷 0.6~1초)
    { clip: `${V3C}/duel`, from: 0.3, dur: 0.9 }, // 겨루기 들머리 「Aryeong × Haebi」 (주몽 각성 컷은 카드 아래 한글 「각성」 그림 때문에 뺐다 · 레벨 카드는 칸이 어두워 뺐다)
    { clip: `${V3C}/raid-level`, from: 1.7, dur: 1.6, zoom: [[0, 1.2, 1100, 540]] }, // 레벨 카드 → 커서가 둘째 카드(Catapult)를 실제로 누름 → 싸움으로
    { clip: `${V3C}/duel`, from: 7.1, dur: 1.0 }, // Perfect! 흰 베기
    // G 대두목 내려찍기 — 끝 0.6초에 음악을 비운다(한 박)
    { clip: `${V3C}/raid-slam`, from: 0.6, dur: 1.6, zoom: [[0, 1.7, 1140, 600], [1.6, 1.8, 1140, 620]] },
    // 구미호 등장 영상 3.5초 → 게임 속 구미호 1.5초
    { clip: `${V2C}/gumiho-entrance`, from: 2.4, dur: 3.5 },
    { clip: `${V3C}/raid-boss`, from: 4.0, dur: 1.5, zoom: [[0, 1.5, 1200, 500], [1.5, 1.6, 1200, 490]] },
  ]
  // 토막 시작 시각
  const at: number[] = []; let t = 0; for (const s of segs) { at.push(t); t += s.dur }
  const i = (clip: string, from: number): number => at[segs.findIndex((s) => s.clip.endsWith(clip) && s.from === from)]!
  const T = { cmd: i('field-cmd', 0.3), charge: i('field-cmd', 8.6), buckle: i('field-cmd', 36.1), banner: i('field-cmd', 37.6), crash: i('field-cmd', 40.0), card: i('capture-f', 3.5), join: i('joined-f', 0.6), map: i('op-map', 0.0),
    cut: i('raid-wake2', 0.4), burst: i('raid-wake2', 1.9), awk: i('awaken-b', 3.3), jm: i('duel', 0.3), lvl: i('raid-level', 1.7), duel2: i('duel', 7.1), slam: i('raid-slam', 0.6), entr: i('gumiho-entrance', 2.4), game: i('raid-boss', 4.0), logo: t }
  const gap: [number, number] = [T.entr - 0.6, T.entr]
  return {
    music: `${SFX}bgm_raid_boss.ogg`, musicFrom: 38.0, musicGainDb: -1.5, musicGap: gap,
    // 음악의 높낮이 (dB): 생포·전장은 크게 → 사로잡음·등용은 낮게 → 지도는 중간 → 열전 다시 오름 → 몽타주 → 한 박 쉼 → 구미호 가장 크게 → 끝 카드
    musicVol: [[0, -1], [T.card - 0.3, -1], [T.card + 0.4, -12], [T.map - 0.3, -12], [T.map, -2], [T.map + 1.0, -2], [T.cut, -4], [T.awk, -2], [T.slam, -2], [T.entr, 10], [T.game + 1.5, 10], [T.logo + 0.5, -2], [T.logo + 4, -2]],
    logo: 'public/realm/logo/title-en.png', logoDur: 4, logoCap: 'Capture. Awaken. Unite.', logoSub: 'Wishlist on Steam', logoBig: true, noFadeIn: true,
    segs,
    sfx: [
      // A 생포
      { file: `${SFX}war_drum_c4.ogg`, at: 0, db: -2 },
      { file: `${SFX}raid/swing_2.ogg`, at: 0.1, db: -4 },
      { file: `${SFX}capt_lock_g4.wav`, at: 0.85, db: 0 },
      { file: `${SFX}capture_b.ogg`, at: 1.75, db: 0 },
      { file: `${SFX}raid/fall_1.ogg`, at: 1.9, db: -3 },
      // B 전장
      { file: `${SFX}tap_drum_g1.wav`, at: T.cmd + 0.35, db: -4 },
      { file: `${SFX}cmd_charge_m1.ogg`, at: T.cmd + 0.9, db: -2 },
      { file: `${SFX}war_drums_a.ogg`, at: T.cmd + 1.2, db: -4 },
      { file: `${SFX}war_cry_h1.mp3`, at: T.charge + 0.3, db: -2 },
      { file: `${SFX}battle_clash_g3.mp3`, at: T.charge + 1.6, db: -3 },
      { file: `${SFX}battle_melee_c2.ogg`, at: T.charge + 2.4, db: -6 },
      { file: `${SFX}battle_melee_c4.ogg`, at: i('field-cmd', 12.5), db: -3 },
      { file: `${SFX}battle_melee_c5.ogg`, at: i('field-cmd', 21.0), db: -3 },
      { file: `${SFX}war_drum_c4.ogg`, at: T.buckle, db: -3 },
      { file: 'public/realm/voice/cavalry-en.ogg', at: T.banner + 0.1, db: 3 },
      { file: `${SFX}field_hoof_loop.ogg`, at: T.crash, db: -3 },
      { file: `${SFX}horn_victory_a.ogg`, at: T.crash + 2.4, db: -4 },
      // C 사로잡음 카드 · 등용 (조용)
      { file: `${SFX}capt_lock_g4.wav`, at: T.card + 0.6, db: -11 },
      { file: `${SFX}hire_go_g3.mp3`, at: T.join, db: -9 },
      // D 나라
      { file: `${SFX}war_drum_c4.ogg`, at: T.map, db: -6 },
      ...(nation ? [{ file: `${SFX}tap_coin_g1.wav`, at: T.map + 2.0 + 0.6, db: -4 }] : []),
      // E 각성
      { file: `${SFX}raid/skill_hit.ogg`, at: T.cut + 0.05, db: -1 },
      { file: `${SFX}raid/bolt_1.ogg`, at: T.burst + 0.2, db: -3 },
      { file: `${SFX}raid/swing_3.ogg`, at: T.burst + 1.4, db: -4 },
      { file: `${SFX}ax_flash_g3.mp3`, at: T.awk, db: -1 },
      { file: `${SFX}ax_crane_g1.mp3`, at: T.awk + 2.0, db: -3 },
      // F 몽타주
      { file: `${SFX}duel/intro_a.ogg`, at: T.jm, db: -4 },
      { file: `${SFX}raid/level.ogg`, at: T.lvl + 0.1, db: -3 },
      { file: `${SFX}tap_bell_g2.wav`, at: T.lvl + 0.9, db: -4 },
      { file: `${SFX}duel/perfect_h.mp3`, at: T.duel2 + 0.15, db: -4 },
      { file: `${SFX}duel/crit_a.ogg`, at: T.duel2 + 0.2, db: -2 },
      // G 보스
      { file: `${SFX}raid/earth_1.ogg`, at: T.slam + 0.7, db: -4 },
      { file: `${SFX}raid/hit_c2.ogg`, at: T.slam + 0.9, db: -2 },
      { file: `${SFX}raid/boss_f_laugh_1.ogg`, at: T.entr + 0.2, db: 6 },
      { file: `${SFX}war_drums_b.ogg`, at: T.entr + 1.0, db: 0 },
      { file: `${SFX}war_drum_c4.ogg`, at: T.entr, db: 2 },
      { file: `${SFX}raid/wind_2.ogg`, at: T.entr + 1.0, db: -2 },
      { file: `${SFX}raid/fire_1.ogg`, at: T.entr + 2.7, db: -3 },
      { file: `${SFX}raid/boss_f_scream_1.ogg`, at: T.game + 0.2, db: -4 },
      { file: `${SFX}cmd_drum_c1.ogg`, at: T.logo, db: 0 },
    ],
  }
}
const esc = (s: string): string => s.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")

function cut(): void {
  const which = opt('edl')
  const edl: Edl = which === 'v3' ? v3(!flag('no-nation')) : which === 'v2' ? v2() : which === 'v1a' ? v1('awaken', AWK_A_FROM, AWK_A_TIGER, 'ax_tiger_g2.mp3') : which === 'v1b' ? v1('awaken-b', AWK_B_FROM, AWK_B_WINGS, 'ax_crane_g1.mp3') : which !== undefined ? JSON.parse(readFileSync(which, 'utf8')) : V0
  // 토막 길이를 칸 경계에 맞춘다 — 1.55초 같은 길이가 반 칸씩 잘려 30초에 칸이 모자랐다(894칸) · 누적 경계를 반올림해 나눈다
  { let acc = 0, prev = 0; edl.segs = edl.segs.map((s) => { acc += s.dur; const b = Math.round(acc * FPS); const d = (b - prev) / FPS; prev = b; return { ...s, dur: d } }) }
  const clips = opt('clips') ?? 'D:/에셋창고/trailer/clips'
  const out = opt('out') ?? (which === 'v3' ? 'D:/에셋창고/trailer/v3/first-realms-trailer-v3.mp4' : which === 'v2' ? 'D:/에셋창고/trailer/v2/first-realms-trailer-v2.mp4' : which === 'v1a' || which === 'v1b' ? `D:/에셋창고/trailer/v1/first-realms-trailer-${which}.mp4` : 'D:/에셋창고/trailer/v0/first-realms-trailer-v0.mp4')
  mkdirSync(dirname(out), { recursive: true })
  const args: string[] = ['-y', '-loglevel', 'error']
  const parts: string[] = []
  let f = ''
  edl.segs.forEach((s, i) => {
    const file = /^[A-Za-z]:\//.test(s.clip) ? `${s.clip}.mp4` : `${clips}/${s.clip}.mp4`
    if (!existsSync(file)) throw new Error('클립 없음 ' + file)
    args.push('-ss', String(s.from), '-t', String(s.still === true ? 1 / FPS : s.dur), '-i', file)
    const zp = s.zoom === undefined ? '' : `zoompan=z='${keyExpr(s.zoom, 1)}':x='max(0,min(iw-iw/zoom,(${keyExpr(s.zoom, 2)})-iw/zoom/2))':y='max(0,min(ih-ih/zoom,(${keyExpr(s.zoom, 3)})-ih/zoom/2))':d=1:s=1920x1080:fps=${FPS},`
    const head = s.focus === undefined ? `[${i}:v]${zp}scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,` : (() => { const [x, y, w, h] = s.focus; return `[${i}:v]crop=${w}:${h}:${x}:${y},split[f${i}a][f${i}b];[f${i}a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=24:2,eq=brightness=-0.22[f${i}bg];[f${i}b]scale=-2:900:flags=lanczos[f${i}fg];[f${i}bg][f${i}fg]overlay=(W-w)/2:24,setsar=1,` })()
    f += `${head}fps=${FPS},tpad=stop_mode=clone:stop_duration=${s.dur + 1},trim=end_frame=${Math.round((s.dur + (s.holdEnd ?? 0)) * FPS)},setpts=PTS-STARTPTS[s${i}];` // holdEnd: 입력이 끝난 마지막 칸을 그만큼 더 (tpad 가 trim 앞에서 채운다)
    parts.push(`[s${i}]`)
  })
  // 로고 카드 — 검은 바탕 위 영어 로고 · 0.6초 동안 떠오름 · 아주 천천히 다가옴
  const li = edl.segs.length
  args.push('-loop', '1', '-framerate', String(FPS), '-t', String(edl.logoDur), '-i', edl.logo)
  f += `color=c=0x07080a:s=1920x1080:r=${FPS}:d=${edl.logoDur}[bg];[${li}:v]scale=1500:-1,format=rgba,fade=t=in:st=0.1:d=0.6:alpha=1[lg];[bg][lg]overlay=x=(W-w)/2:y=(H-h)/2-90:shortest=1,setsar=1,fps=${FPS},tpad=stop_mode=clone:stop_duration=1,trim=duration=${edl.logoDur}[logo];`
  parts.push('[logo]')
  f += `${parts.join('')}concat=n=${parts.length}:v=1:a=0[cat];`
  // 자막 — 같은 글이 이어지는 토막은 한 번만 (깜빡이지 않게)
  const caps: { a: number; b: number; text: string }[] = []
  let t = 0
  for (const s of edl.segs) {
    if (s.cap) { const last = caps[caps.length - 1]; if (last && last.text === s.cap && Math.abs(last.b - t) < 1e-6) last.b = t + s.dur + (s.holdEnd ?? 0); else caps.push({ a: t, b: t + s.dur + (s.holdEnd ?? 0), text: s.cap }) }
    t += s.dur + (s.holdEnd ?? 0)
  }
  const total = t + edl.logoDur
  // 로고 카드 글 — 앞 1초는 로고만(logoSub 가 있을 때) · 그 뒤 큰 줄 + 작은 줄
  const nBody = caps.length
  caps.push({ a: t + (edl.logoSub ? 1.0 : 0.9), b: total, text: edl.logoCap }) // 로고만 1초 뒤 글
  if (edl.logoSub) caps.push({ a: t + 1.0, b: total, text: edl.logoSub })
  const font = esc(FONT)
  const look = (k: number): { size: number; y: string } => k < nBody ? { size: 54, y: 'h-text_h-86' } : k === nBody ? { size: edl.logoBig ? 76 : 64, y: 'h*0.70' } : { size: edl.logoBig ? 58 : 36, y: edl.logoBig ? 'h*0.82' : 'h*0.82' }
  const dt = caps.map((c, k) => `drawtext=fontfile='${font}':text='${esc(c.text)}':fontsize=${look(k).size}:fontcolor=0xF3E6C4:borderw=3:bordercolor=0x000000@0.85:shadowx=0:shadowy=3:shadowcolor=0x000000@0.6:x=(w-text_w)/2:y=${look(k).y}:enable='between(t,${c.a.toFixed(3)},${(c.b - 0.001).toFixed(3)})'`).join(',')
  f += `[cat]${dt}${edl.noFadeIn ? "" : ",fade=t=in:st=0:d=0.25"},fade=t=out:st=${(total - 1).toFixed(3)}:d=1,scale=out_range=tv,format=yuv420p[v];`
  // 음악 — 한 곡 · 끝 1초 페이드
  const mi = li + 1
  args.push('-ss', String(edl.musicFrom), '-t', String(total), '-i', edl.music)
  const fx = edl.sfx ?? []
  if (fx.length === 0) f += `[${mi}:a]volume=${edl.musicGainDb}dB,alimiter=limit=0.89:level=false,afade=t=in:st=0:d=0.3,afade=t=out:st=${(total - 1).toFixed(3)}:d=1,aresample=48000[a]`
  else {
    // 효과음을 시각에 맞춰 얹고 음악과 섞은 뒤 한꺼번에 -14 LUFS · 참 피크 -1.5 아래로
    // 음악의 높낮이 — musicVol [초, dB] 열쇠 칸 사이를 곧게 이음 · musicGap [시작, 끝] 은 음악을 비운다(한 박 쉼)
    const mv = edl.musicVol ?? [[0, 0]], seg = (k: number): string => { const [t0, a] = mv[k]!, [t1, b] = mv[k + 1]!; return `${a}+(${b - a})*(t-${t0})/${Math.max(0.001, t1 - t0)}` }
    let dbx = String(mv[mv.length - 1]![1]); for (let k = mv.length - 2; k >= 0; k--) dbx = `if(lt(t,${mv[k + 1]![0]}),${seg(k)},${dbx})`
    const gap = edl.musicGap ? `*if(between(t,${edl.musicGap[0]},${edl.musicGap[1]}),0,1)` : ''
    f += `[${mi}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${edl.musicGainDb}dB,volume='pow(10,(${dbx})/20)${gap}':eval=frame[mus];`
    fx.forEach((x, k) => {
      args.push('-i', x.file)
      const ms = Math.round(x.at * 1000)
      f += `[${mi + 1 + k}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${x.db ?? 0}dB,adelay=${ms}|${ms}[x${k}];`
    })
    f += `[mus]${fx.map((_, k) => `[x${k}]`).join('')}amix=inputs=${fx.length + 1}:normalize=0:duration=first,alimiter=limit=0.69:level=false,afade=t=in:st=0:d=0.05,afade=t=out:st=${(total - 1).toFixed(3)}:d=1,aresample=48000[a]`
  }
  args.push('-filter_complex', f, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '5M', '-bufsize', '10M', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-r', String(FPS), '-c:a', 'aac', '-b:a', '192k', '-t', String(total), '-movflags', '+faststart', out)
  execFileSync(FF, args, { stdio: 'inherit' })
  // 소리 크기 맞춤 — 한 번 잰 통합 음량이 -14 LUFS 에서 0.5 넘게 벗어나면 그만큼 올리고(내리고) 리미터로 참 피크를 다시 누른다 (영상은 그대로 복사)
  const lufs = (file: string): { i: number; tp: number } => {
    const e = spawnSync(FF, ['-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
    return { i: Number((e.match(/I:\s+(-?[\d.]+) LUFS/g) ?? []).pop()?.match(/-?[\d.]+/)?.[0]), tp: Number((e.match(/Peak:\s+(-?[\d.]+) dBFS/g) ?? []).pop()?.match(/-?[\d.]+/)?.[0]) }
  }
  let m = lufs(out)
  for (let k = 0; k < 1 && !flag('no-level') && Number.isFinite(m.i) && Math.abs(m.i + 14) > 1.0; k++) {
    const tmp = out.replace(/\.mp4$/, '.tmp.mp4')
    execFileSync(FF, ['-y', '-loglevel', 'error', '-i', out, '-c:v', 'copy', '-af', `volume=${(-14 - m.i).toFixed(2)}dB,alimiter=limit=0.66:level=false`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp], { stdio: 'inherit' })
    renameSync(tmp, out)
    m = lufs(out)
  }
  say('만듦', out, `${total.toFixed(2)}초`, `${m.i} LUFS`, `참 피크 ${m.tp} dBFS`)
}

/** 영상 길이(초) */
const secOf = (file: string): number => { const m = spawnSync(FF, ['-i', file], { encoding: 'utf8' }).stderr.match(/Duration: (\d+):(\d+):([\d.]+)/); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 30 }
function sheet(file: string, to: string): void {
  // 1초마다 한 장 (그 초의 한가운데) · 6칸 줄 · 칸마다 초 표시
  execFileSync(FF, ['-y', '-loglevel', 'error', '-i', file, '-vf', `fps=1:start_time=0.5,scale=${secOf(file) > 31 ? 384 : 480}:-2,drawtext=fontfile='${esc('C:/Windows/Fonts/arial.ttf')}':text='%{eif\\:t+0.5\\:d}s':x=8:y=8:fontsize=26:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=${Math.max(6, Math.ceil(secOf(file) / 10) * 2)}x${Math.ceil(secOf(file) / Math.max(6, Math.ceil(secOf(file) / 10) * 2))}:padding=4:color=0x202428`, '-frames:v', '1', '-q:v', '3', '-update', '1', to], { stdio: 'inherit' })
  say('시트', to)
}


/** 앞 6초를 0.2초마다 한 장 (첫 훅 판정용) */
function hook(file: string, to: string, sec = 6, step = 0.2): void {
  execFileSync(FF, ['-y', '-loglevel', 'error', '-t', String(sec), '-i', file, '-vf', `fps=${1 / step},scale=384:-2,drawtext=fontfile='${esc('C:/Windows/Fonts/arial.ttf')}':text='%{pts\\:flt}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=6x6:padding=3:color=0x202428`, '-frames:v', '1', '-q:v', '3', '-update', '1', to], { stdio: 'inherit' })
  say('훅 시트', to)
}
function check(file: string): void {
  const info = spawnSync(FF, ['-i', file], { encoding: 'utf8' }).stderr
  say((info.match(/Duration: [^,]+/) ?? [''])[0], (info.match(/Video: [^\n]+/) ?? [''])[0].slice(0, 120))
  // 칸 수 · 멈춘 그림(앞 칸과 같은 칸이 0.5초 넘게 이어짐) · 검은 칸
  const r = spawnSync(FF, ['-i', file, '-vf', 'freezedetect=n=0.0005:d=0.5,blackdetect=d=0.1:pix_th=0.06', '-map', '0:v', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const frames = [...r.matchAll(/frame=\s*(\d+)/g)].pop()?.[1]
  say('칸 수', frames)
  for (const l of r.split(/\r?\n/)) if (/freeze_|black_start/.test(l)) say(' ', l.replace(/^\[[^\]]+\]\s*/, ''))
}

const cmd = argv[0] ?? 'cut'
if (cmd === 'sheet') sheet(argv[1]!, argv[2] ?? argv[1]!.replace(/\.mp4$/, '-sheet.jpg'))
else if (cmd === 'check') check(argv[1]!)
else if (cmd === 'hook') hook(argv[1]!, argv[2] ?? argv[1]!.replace(/.mp4$/, '-hook.jpg'), Number(argv[3] ?? 6), Number(argv[4] ?? 0.2))
else cut()
