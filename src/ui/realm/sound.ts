import { P } from '../../tune/params.ts'
import { t } from '../../i18n/index.ts'

/**
 * 칠십팔국의 소리 — public/realm/sfx (CC0 · 출처는 sfx/CREDITS.txt)
 *
 * 자리마다 후보가 a·b·c… 로 있다. 형이 public/realm/sound-picker.html 에서 듣고 고르면 PICK 의 글자만 바꾼다.
 * 배경 음악과 계절 바람소리는 둘 다 한 줄씩 돌고, 탭이 가려지면 멈춘다 (절대 규칙 4).
 */

/** 자리 → 고른 후보 */
export const PICK = {
  // c1·c3·c6 … — 형이 소리 고르기 판(claude.ai 아티팩트)에서 고른 것 · 출처는 sfx/CREDITS.txt 끝 (10-23)
  ui_order: 'b', ui_open: 'c', season_turn: 'c1',
  // 10-27 형이 소리 고르기 판에서: 전쟁북은 b(66)를 2초로 · 말은 셋을 겹친 떼(m) · 졌을 때는 a(80)를 3초로
  war_drums: 'b2', arrow_volley: 'c3', horses: 'm',
  horn_victory: 'a', defeat: 'a3', capture: 'b',
  dex_new: 'c3', birth: 'c',
  // 장수 고용 · 유물 상자 — 제 소리 (형 10-27: "장수 고용 시에는 음악 새로운 거 · 유물 상자 열릴 땐 빵파레") · 공유마당 후보 g1~g3, 형이 sound-picker.html 에서 고른다
  hire_go: 'g3', relic_open: 'g3', wed: 'g7', envoy: 'b', coins: 'c',
  amb_spring: 'a', amb_summer: 'b', amb_autumn: 'b', amb_winter: 'b',
  // g1·g2·g3 — 공유마당(공공누리 제1유형 · CC BY)에서 받은 후보 (형 10-23: "공공누리에서 니가 싹 받아와서 쓸 수 있는 거면 다 해 · 출처표기 주의").
  // 출처는 sfx/CREDITS.txt 끝 · 첫 화면의 「소리 출처」. 형이 sound-picker.html 에서 듣고 고르면 글자만 바꾼다
  bgm_map: 'k1', bgm_war: 'c7v',
  // 이기고 진 뒤의 음악 — 이김은 국악 팡파르: 북 쿵·쿵 → 징 쾅 → 태평소 → 북·징으로 맺음, 한 번만 울린다
  // (형 10-29: "국악식 빵빠레 같은 빠바밤 · 지금 노래는 말 타며 달리기 막 시작하는 노래 같음" — 옛 a 는 형이 받은 추격풍) · g1~g3 은 태평소독주 시그널음악(한국저작권위원회 · CC BY)에 공유마당 북·징을 얹어 구움
  // 12-24 형: 「승리 음악 패배음악 · 본게임 전체 승리 · 패배시 음악은 제미나이로 또 만들어야 · 지금 너무 별로」 → m1 = 제미나이 곡(임시 · 형이 후보를 듣고 고른다 · 후보 assets_src/realm/sfx-in/gemini/bgm-battle-* · bgm-end-*)
  bgm_win: 'm1', bgm_lose: 'm1',
  // 첫 화면(로그인·이어 하기) 음악 — 웅장한 것 (형 10-23: "로그인 화면 메인은 웅장한 bgm 따로")
  bgm_title: 'c6',
  // 누를 때 나는 소리 — 누른 것의 바탕(쇠·엽전·붓·말굽·방울·북·바둑돌·딱따기)대로 (형 10-23: "탭할 때 나는 sfx 도 소재에 맞게 다양한 소리")
  // 싸움의 함성 — 싸움이 열릴 때 · 돌격·추격 합에 (형 10-23: "전투라면 함성소리가 있어야")
  war_cry: 'h1',
  // 맞부딪힘 — 한 합마다 · 필살(상성에서 이긴 합)은 더 무겁게. 쇠 한 번 "팅"이 아니라 여럿이 칼·창·방패로 엉겨 붙는 소리 (형 10-23: "진짜 전투하는 효과음")
  battle_clash: 'g3', battle_crit: 'g3',
  // 판이 끝났을 때(이겼다·졌다 화면) — 싸움 하나 이긴·진 음악과 따로 (형 10-23: "게임 승리했을 때나 패배했을 때 사운드는 없어?")
  bgm_end_win: 'm1', bgm_end_lose: 'm1',
  // 신방 — 장수 판의 「신방을 살펴본다」 장면 (형 10-24) · c9 = 국악연주곡 반우반계 반엽 「남하여」(한국저작권위원회 · 형이 소리 고르기 판에서 고름 10-24)
  bgm_bridal: 'c9',
  // 혼례 장면의 배경 음악 — 꼭두각시 01~04 를 빈틈없이 이은 한 곡(30초 · -18 LUFS · 국립국악원 디지털 이음 · 공공누리 1유형) (형 10-29)
  bgm_wed: 'g1',
  // 큰 공사 완공 · 큰 잔치 (형 12-25 「특별한 음악」) — 제미나이로 받을 자리
  bgm_wonder: 'm1', bgm_feast: 'm1',
  // 깃발 소리 — 깃발마다 제 소리 (형 10-23: "돌격 방진 바위 굴리기 … 다 그만의 이펙트와 사운드") · 맞쏘기는 화살비 소리를 흩어 친다
  // 싸움이 열릴 때 — 종 「댕」 한 번 · 북 두 번 (형 10-23: "싸움 발생할 때 댕 하고 이상한 소리 · 소리 설정 웹페이지에서 바꿀 수 있게") — k1 은 옛 활터 소리
  war_bell: 'c5', war_drum: 'c4', draft_go: 'c4', arm_go: 'c6',
  march_go: 'c8', cmd_counter: 'c10', cmd_art: 'c2', cmd_capture: 'c1', cmd_charge: 'm1', cmd_drum: 'c1', cmd_duel: 'c1', cmd_fire: 'c3', cmd_ford: 'c5', cmd_gate: 'c4', cmd_guard: 'c3', cmd_height: 'c5', cmd_hold: 'h1', cmd_horse: 'c4', cmd_open: 'c3', cmd_ram: 'c3', cmd_retreat: 'c1', cmd_rocks: 'c5',
  // 10-27 형: 엽전 14(g2) · 붓 17(g2) · 닫기는 옛 나무 딸깍 51(ui_cancel_c → tap_cancel_c) · 제사는 굿(tap_rite) · 혼인은 가야금(wed)
  tap_arms: 'g1', tap_coin: 'g2', tap_brush: 'g2', tap_move: 'g1', tap_bell: 'g1', tap_drum: 'g1', tap_map: 'g1', tap_cancel: 'c', tap_rite: 'g14',
  // 각성 연출 제 소리 — 모임(차오름) · 번쩍(한 방) · 짐승 다섯의 울음 (형 11-03: "각성은 사운드도 제대로 새로") · 공유마당 후보 g1~g3, 형이 sound-picker.html 에서 고른다
  // 적 침공 알림 — 경종 「뎅뎅뎅」 시골 학교종 빠르게 (형 11-02: "침공은 차라리 경종 · 뎅뎅뎅뎅뎅") · 담판에서 마음의 벽이 무너질 때 — 맑은 방울·풍경
  invade: 'g7', woo_break: 'g1', feast: 'h1',
  // 나쁜 일 — 낮은 큰북 「둥」(작은 일: 거절·소문·위협) · 큰북 두 번에 처지는 대금(큰 일: 짐·장수 잃음·실패) · 좋은 일은 뿔나팔과 맑은 종 (형 11-03: "나발이 좋을 때도 안 좋을 때도 · 확실히 구분 · 쾡쾡쾡 말고")
  bad_small: 'g2', bad_big: 'g2',
  // 싸움 중 적장을 사로잡았다 — 사내들 환호 (형 11-02 고름 · 옛 「뚜룽」 jingleUnlock → 자물쇠 → 환호) · 옥문 닫힘은 쇠판 「챙」(cmd_hold) 그대로
  capt_lock: 'g4',
  ax_rise: 'g2', ax_flash: 'g3', ax_tiger: 'g2', ax_bear: 'g3', ax_hawk: 'g2', ax_crane: 'g1', ax_dragon: 'g1',
} as const
/** ogg 가 아닌 후보 — 형이 받아 온 것은 받은 꼴 그대로 · 공유마당 음악은 mp3 · 누르는 소리는 브라우저로 잘라 낸 wav */
const EXT: Readonly<Partial<Record<string, string>>> = {
  bgm_map_f: 'mp3', bgm_map_g: 'mp3', bgm_win_a: 'mp3', bgm_win_g1: 'mp3', bgm_win_g2: 'mp3', bgm_win_g3: 'mp3',
  // 10-28 형이 국립국악원 디지털 이음에서 고른 민요·산조 — 조각을 빈틈없이 이어 한 곡씩(k1~k11) · 통째 곡 다섯(k12~k16) · 모두 -18 LUFS 로 맞춤
  // 11-01 형: 귀인(정악 아쟁 k17) · 우조초수대엽(양금 k18) · 경기민요 일곱(k19~k25 · 메기고 받는 한 묶음을 두 번)
  ...Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`bgm_map_k${i + 1}`, 'mp3'])),
  // 거문고 「도~」(dex_new_c 9.5초)를 3초로 자르고 2초부터 줄였다 — 고용·도감·유물 상자에 통째로 울려 길었다 (형 10-27)
  dex_new_c3: 'wav', war_drums_b2: 'wav', defeat_a3: 'wav', horses_m: 'wav',
  // 10-27 밤 형: 제사·혼인 첫 후보 여섯 "다 별로" → 새 후보 (대금 · 국악 효과음)
  // 10-28 형: 제사는 108(시나위 대금) · 혼인은 국립국악원 디지털 이음 「꼭두각시 01」 가야금 (공공누리 1유형)
  wed_g7: 'wav', bgm_wed_g1: 'mp3', tap_rite_g4: 'wav', tap_rite_g5: 'wav', tap_rite_g6: 'wav', dex_new_g1: 'wav', dex_new_g2: 'wav', dex_new_g3: 'wav',
  hire_go_g1: 'mp3', hire_go_g2: 'mp3', hire_go_g3: 'mp3', relic_open_g1: 'mp3', relic_open_g2: 'mp3', relic_open_g3: 'mp3',
  ...Object.fromEntries(['bgm_title', 'bgm_war', 'bgm_lose'].flatMap((s) => ['g1', 'g2', 'g3'].map((g) => [`${s}_${g}`, 'mp3']))),
  war_cry_g1: 'wav', war_cry_g2: 'wav', war_cry_g3: 'wav',
  // 11-09 형이 받아 온 것: 싸움 첫 함성 · 판을 다 이긴 음악(maksymmalko 「Victory Nomination」) · 싸움 이긴 팡파르(studiokolomna 「Steps of Victory」) · 마을 잔치 · 공작 소리는 sfx/plot/ (모두 Pixabay)
  war_cry_h1: 'mp3', bgm_end_win_h1: 'mp3', bgm_win_h2: 'mp3', feast_h1: 'mp3',
  cmd_hold_h1: 'mp3', // 방진 — 형이 받아 온 「탱탱」 쇠판 소리 (10-24)
  ...Object.fromEntries(['battle_clash', 'battle_crit'].flatMap((s) => ['g1', 'g2', 'g3'].map((g) => [`${s}_${g}`, 'mp3']))),
  // 제사 — 힐 하는 소리로 (형 11-03: "향피리 소리 별로 · 힐 하는 소리 같은 거") · g7~g10 공유마당
  tap_rite_g7: 'mp3', tap_rite_g8: 'mp3', tap_rite_g9: 'mp3', tap_rite_g10: 'mp3',
  tap_rite_g11: 'mp3', tap_rite_g12: 'mp3', tap_rite_g13: 'mp3', tap_rite_g14: 'wav', invade_g4: 'mp3', invade_g5: 'mp3', invade_g6: 'mp3', invade_g7: 'wav', capt_lock_g4: 'wav',
  ...Object.fromEntries(['invade', 'woo_break', 'bad_small', 'bad_big', 'capt_lock'].flatMap((s) => ['g1', 'g2', 'g3'].map((g) => [`${s}_${g}`, 'mp3']))),
  ax_flash_g4: 'mp3', ax_flash_g5: 'mp3', ax_flash_g6: 'mp3',
  ...Object.fromEntries(['ax_rise', 'ax_flash', 'ax_tiger', 'ax_bear', 'ax_hawk', 'ax_crane', 'ax_dragon'].flatMap((s) => ['g1', 'g2', 'g3'].map((g) => [`${s}_${g}`, 'mp3']))),
  ...Object.fromEntries(['tap_arms', 'tap_coin', 'tap_brush', 'tap_move', 'tap_bell', 'tap_drum', 'tap_map', 'tap_cancel'].flatMap((s) => ['g1', 'g2', 'g3'].map((g) => [`${s}_${g}`, 'wav']))),
}
export type Slot = keyof typeof PICK
/** 아직 파일을 안 받은 자리 — 없으면 소리 없이 듣던 음악을 둔다 (있으면 출처를 적는다) */
export const LATER: ReadonlySet<Slot> = new Set<Slot>([])
/** 한 곡이 끝나면 다음 곡으로 넘어가는 자리 — 첫 글자가 PICK 이다 (형이 받은 평상시 음악 둘: bgm후보 · 배경음2) */
// 형 10-23 소리 고르기 판: 지도 = 형의 두 곡 + 국악 BGM 다섯 · 싸움 = 사물놀이 둘
// 10-28: 지도 앞에 국악원 곡 열여섯 — 민요(긴난봉가 · 아리랑 · 밀양 · 정선 · 뱃노래 · 한오백년 · 진도 · 자진난봉가 · 상주모심기) 사이사이에
// 기악(거문고 산조 · 양금 상령산 · 영산회상 타령 · 수연장지곡 · 우조가락도드리 · 방아타령 · 25현 한오백년)을 끼워 같은 결이 이어 붙지 않게
// 11-01 형: "예전 국립국악원 음악 말고 다른 게 들어가 있던데 그거 빼 줘" — 형의 옛 두 곡(f)과 저작권위원회 국악 BGM(c2·c9·c3·c4·c10)을 지도에서 뺐다. 같은 날 형이 받은 아홉 곡(k17~k25)을 사이사이에 끼웠다
export const ROTATE: Readonly<Partial<Record<Slot, readonly string[]>>> = { bgm_map: ['k1', 'k12', 'k5', 'k19', 'k3', 'k6', 'k14', 'k20', 'k9', 'k13', 'k22', 'k7', 'k17', 'k23', 'k4', 'k11', 'k15', 'k21', 'k10', 'k16', 'k24', 'k2', 'k18', 'k25', 'k8'], bgm_war: ['c7v', 'c8v'] }
// 싸움 음악 c7v·c8v = c7·c8 에 남창 추임새를 얹은 것 (형 10-28: c7 5초 헐씨구 · 36초 잘한다 / c8 6초 얼씨구 · 10초 좋다 · 17초 하믄 · 20초 그러지 · 31초 헐씨구 · 35초 잘한다)
// 추임새마다 그 자리 음악보다 4dB 크게 · 봉우리만 눌렀다 — 굽는 법은 assets_src/realm/sfx-in/chuim/
/** 한 곡이 끝나고 다음 곡까지 쉬는 자리 — 계절 바람소리만 남는다 (형 10-28: "문명에선 배경음악 안 들릴 때도 많은데") */
const REST: ReadonlySet<Slot> = new Set<Slot>(['bgm_map'])
/** 한 번만 울리고 끝나는 곡 — 팡파르는 되풀이하면 우습다 */
const ONCE: ReadonlySet<Slot> = new Set<Slot>(['bgm_win', 'bgm_wed', 'bgm_wonder', 'bgm_feast'])
/**
 * 틀 때마다 처음부터 — 이김·짐·판 끝·혼례·신방 같은 장면 음악. 지도·싸움 음악만 멈춘 자리에서 잇는다
 * (형 11-03: "게임 클리어하고 다른 게임 또 클리어하면 승리 음악이 정지됐던 곳에서 이어서 재생")
 */
const FROM_TOP: ReadonlySet<Slot> = new Set<Slot>(['bgm_wonder', 'bgm_feast', 'bgm_win', 'bgm_lose', 'bgm_end_win', 'bgm_end_lose', 'bgm_wed', 'bgm_bridal', 'bgm_title'])
/**
 * 곡마다 소리 크기 — 형이 가져온 지도 곡(-16dB 언저리)에 맞춘다 (형 10-23: "소리도 너무 커"). 1 보다 크게는 못 키운다.
 * 2026-10-23 잰 값: map c4 -12.0 · c9 -11.9 · war c7 -12.5 · title c6 -14.0 · 끝 이김 w5(Joy of Victory) -18.0 · 끝 짐 c6 -14.8
 * 2026-10-28 지도 곡은 모두 -18 LUFS 로 (형: "볼륨들도 제각각이니까") — 잰 값 f -15.2 · c2 -15.4 · c4 -7.9 · c9 -8.0 · c10 -14.6 →
 * 아래 배수로 낮추고, c3(-21.0)과 국악원 곡(k1~k11)은 파일을 -18 로 다시 구웠다
 */
const TRACK_GAIN: Readonly<Partial<Record<string, number>>> = {
  // 싸움 음악(사물놀이)은 꽹과리가 앞에 나서 깃발 소리를 덮는다 — 지도 음악보다 한참 낮게 (형 10-23: "꽹과리 소리 너무 많이 시끄러운데")
  bgm_war_c7: 0.3, bgm_war_c8: 0.5, bgm_war_c7v: 0.3, bgm_war_c8v: 0.5, bgm_title_c6: 0.72, bgm_end_lose_c6: 0.87,
  // 형의 이긴 뒤 음악은 -12dB 언저리로 옛 국악 팡파르(-24)보다 한참 크다
  bgm_end_win_h1: 0.45, bgm_win_h2: 0.6,
  bgm_lose_m1: 0.85, // 구운 뒤 잰 값 -16.6 LUFS (12-24)
}
const gainOf = (slot: Slot, pick: string = PICK[slot]): number => TRACK_GAIN[`${slot}_${pick}`] ?? 1

type TapSlot = Extract<Slot, `tap_${string}`>
/** 누른 단추(data-act) → 그 바탕의 소리. 맞는 줄이 없으면 나무 딱(ui_order) */
const TAP: ReadonlyArray<readonly [RegExp, TapSlot | 'ui_open' | 'wed']> = [
  // 닫기 · 물리기 · 되돌리기
  [/^(close|rep-close|selclose|dex-close|failclose|sortie-cancel|fr-back|turnback|undo-split|pp-close|pp-undo|un[a-z]+)$/, 'tap_cancel'],
  // 12-26 점검 — 여기 없던 백아흔 가지가 모두 나무 딱 하나였다. 같은 바탕끼리 묶는다
  [/^(book-close|sv-x|sv-no|bring-x|dy-hback|rb-x|rl-close|rl-off|set-x|strat-x|cmd-back|fmore-x|tomb-back|pal-great-x|seat-x|seat-clear|bust-close|dp-x|dp-leave|town-out|town-stamp-x|warn-no|party-undo|scout-ask-no|cn-skip|guide-close)$/, 'tap_cancel'],
  [/^(bk-next|bk-prev|guide|guide-card|guide-in|fr-look|dy-tab|dy-next|htab|cmd|cmd-hero|cmd-plot|palace-tab|pal-great|palace-go|wand-pick|bust-view|town-in|annal|save-open-title|fold|goal-fold|fopen|howwin)$/, 'ui_open'],
  [/^(auto-draft|autodraft|send-army|assault|rally|sfollow|js-all|js-one|guard-ap|foetok|nr-def|warn-yes)$/, 'tap_arms'],
  [/^(buy|buyx|sell|scale|scalex|market|wish|stock-rations|tax)$/, 'tap_coin'],
  // 땅을 고르고 세우고 붓는다 — 북 한 번
  [/^(trap|build|wall|wallall|work|clear-lot|town-rush|wonder|feast|palace|slot-go|haebi-trial|contest)$/, 'tap_drum'],
  [/^(card-pick|court-pick|sowflag|sowslot|dp-pick|dp-by|dp-talk|dp-sel|dp-say|dp-hand|dp-ok|hero-envoy|hero-agent|my-path|seat-set|diplo-all|sv-save|sv-yes)$/, 'tap_brush'],
  [/^(ptok|ptjoin|ptgo|home|spirit-send|scout-swap|scout-keep|thw-send|call|exp-stay)$/, 'tap_move'],
  [/^(foe-at|goal-at|cn-goto|town-lot|town-what)$/, 'tap_map'],
  // 책장 · 기록 · 도움말
  [/-open$|^film-|^(help|tab|paths-go|log-n|log-f|mig-n|layers|layer|deeds|jump|roadkey|hero|nr-more)$/, 'ui_open'],
  // 군사 — 뽑기 · 편성 · 진군 · 지키기 · 쏘기
  [/^(draft|dunit|diron|dn|assign|tok|sq|sqall|ap|mv|go|guard|arm|shoot|sortie-go|lead|merge|selmerge|disband|bowup|shero|sdest|sstay|nr-draft)$/, 'tap_arms'],
  // 곡식 · 쇠 · 교역 — 고용 · 짓기 · 군량 · 주고받기
  [/^(hire|ration|cq)$/, 'tap_coin'],
  // 글 · 꾀 · 사신 — 붓과 도장
  [/^(compose|compose-go|ctarget|chero|plot|nat-plot|pagent|persuade|pby|answer|envoy|nat-diplo|dmode|dex-sel|nr-chief|nr-diplo)$/, 'tap_brush'],
  // 사람이 움직인다 — 정찰 · 원정 · 옮겨 살기
  [/^(scout|exp-go|exp-dest|exp-len|settle|sn|sfrom|migrate|mig-[a-z]+|pgo|pp-[a-z]+|party|party-to|party-goal)$/, 'tap_move'],
  // 방울은 혼인·제사에만 — 영웅전 장수 보기 · 사건 고르기 · 나라 비추기에도 울려 거슬렸다 (형 10-25: "방울 소리가 이상한 데서 계속 · 영웅전에서 장수 볼 때도")
  // 제사는 굿 소리 · 혼인은 가야금 (형 10-27: "제사는 굿 소리로 · 혼인은 가야금 아르페지오")
  [/^rite$/, 'tap_rite'],
  [/^wed$/, 'wed'],
  // 지도의 고을을 누른다 — 바둑돌 놓듯 · 나라 비추기도 지도 위의 일
  [/^(node|focus)$/, 'tap_map'],
  // 판을 연다
  [/^(fr-start|fr-board|fr-turn|fr-again|fr-endless|fr-tutorial|fr-new|newgame|continue|pl-next|pl-skip)$/, 'tap_drum'],
]
/** 형의 파일이 오기 전에 대신 내는 소리 — null 이면 소리 없이 (지금까지와 같게) */
const TAP_STANDIN: Readonly<Record<TapSlot, Slot | null>> = {
  tap_arms: 'ui_order', tap_coin: 'ui_order', tap_brush: 'ui_order', tap_move: 'ui_order',
  tap_bell: 'ui_order', tap_drum: 'ui_order', tap_cancel: 'ui_order', tap_map: null, tap_rite: 'ui_order',
}
/** 누른 것의 소리 — 아직 안 받은 자리면 대신 소리 (없으면 null) */
export function tapSlot(act: string): Slot | null {
  const s = TAP.find(([re]) => re.test(act))?.[1] ?? 'ui_order'
  if (s === 'ui_open' || s === 'ui_order' || s === 'wed' || !LATER.has(s)) return s
  return TAP_STANDIN[s]
}

/**
 * 앞이 비거나 차오르기만 하는 파일 — 그만큼 건너뛰고 낸다(초 · playOnce 의 「#t=」). 파일은 그대로 둔다(소리 고르기 판은 통째로 듣는다).
 * 방진 「탱탱」(h1)은 0.07초까지 무음, 0.2초까지 서서히 차올라 0.29초에 가장 크다 — 방패가 내려앉은 뒤에야 쾅이 났다 (형 11-01).
 * 0.22초부터 내면 바로 −14dB 로 시작해 0.07초 뒤 봉우리 (헤드리스 크롬 decodeAudioData 로 잼)
 */
const LEAD_IN: Readonly<Partial<Record<string, number>>> = { cmd_hold_h1: 0.22 }
/**
 * 큰 한 방이 파일 첫머리가 아닌 것 — 그만큼(ms) 먼저 낸다. 각성 번쩍 g4·g5 는 「파·파·밤」이라 「밤」이 0.36초에 온다 (형 11-03: "파파밤 하고 하강")
 */
const PRE_ROLL: Readonly<Partial<Record<string, number>>> = { ax_flash_g4: 360, ax_flash_g5: 360 }
/** 그 자리의 고른 파일을 얼마나 먼저 내야 하나 (ms) */
export const preRoll = (slot: Slot): number => PRE_ROLL[`${slot}_${PICK[slot]}`] ?? 0
/** ding 에 넘기는 이름 — public 아래 길 (확장자까지 — 형이 받아 온 mp3 도 있다) */
export const snd = (slot: Slot): string => {
  const lead = LEAD_IN[`${slot}_${PICK[slot]}`]
  return `realm/sfx/${sndFile(slot)}${lead !== undefined ? `#t=${lead}` : ''}`
}
/** 고른 후보의 파일 이름 (확장자까지) */
export const sndFile = (slot: Slot, pick: string = PICK[slot]): string => `${slot}_${pick}.${EXT[`${slot}_${pick}`] ?? 'ogg'}`

/** 장면 그림(event-*) → 그 장면의 소리. 없으면 소리 없이 */
export const SCENE_SOUND: Readonly<Record<string, Slot>> = {
  'event-festival': 'feast', 'event-egg-birth': 'birth', 'event-newborn': 'birth', 'event-dream': 'birth',
  'event-alliance-oath': 'envoy', 'event-outside-envoy': 'envoy', 'event-mahan-scold': 'envoy', 'event-iron-trade': 'coins',
  'event-relief-cavalry': 'horses', 'event-captive-persuade': 'capture', 'event-wanderer-arrives': 'horses',
  // 12-26 점검 — 그림만 뜨고 조용하던 장면들 (작은 나쁜 일은 낮은 북 · 글과 말은 붓 · 길과 물은 말굽과 물소리)
  'event-famine': 'bad_big', 'event-pact-cooled': 'bad_small', 'event-people-quarrel': 'bad_small', 'event-captured-ours': 'bad_small', 'event-settlers-lost': 'bad_small',
  'event-expedition-return': 'horses', 'event-settle-village': 'tap_move', 'event-monsoon-ford': 'cmd_ford', 'event-divination': 'tap_rite',
  'event-court-hall': 'tap_brush', 'event-spy-rumor': 'tap_brush', 'event-bow-forge': 'arm_go', 'event-eight-harbours': 'envoy',
  'event-capture': 'capture', 'event-marriage': 'wed', 'event-sniped-commander': 'tap_arms', 'event-palisade-build': 'tap_drum', 'event-moat-dig': 'tap_drum',
  'event-night-raid': 'war_drums', 'event-winter-ambush': 'war_drums',
}

/** 그 장면의 소리 — 성별·짝에 맞춘 판(-w · -g · -ww · -mw · -wm)은 맨이름 그림과 같은 소리 */
export const sceneSound = (ev: string): Slot | undefined => SCENE_SOUND[ev] ?? SCENE_SOUND[ev.replace(/-(?:g|w|ww|mw|wm)$/, '')]

/** 소리 크기 — 음악은 뒤에 깔리게, 바람소리는 더 낮게 */
const BGM_VOL = 0.22
const AMB_VOL = 0.1

export type SoundChannel = 'bgm' | 'sfx' | 'voice'
const VOLUME_KEY = 'hanbal.realm.volume.'
/** 저장하지 않은 기기는 각 소리 100%. 전체 소리 끄기는 기존 설정을 따른다. */
export function soundVolume(channel: SoundChannel): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY + channel)
    if (raw !== null) {
      const n = Number(raw)
      if (Number.isFinite(n)) return Math.max(0, Math.min(1, n))
    }
  } catch { /* 저장소가 막힌 곳은 기본값 */ }
  return 1
}
export function setSoundVolume(channel: SoundChannel, value: number): void {
  if (!Number.isFinite(value)) return
  try { localStorage.setItem(VOLUME_KEY + channel, String(Math.max(0, Math.min(1, value)))) } catch { /* 이번 판은 기본값 */ }
}
export function volumeRowsHtml(): string {
  return `<div class="volumes"><b>${t('vol.title')}</b>${(['bgm', 'sfx', 'voice'] as const).map((c) => {
    const n = Math.round(soundVolume(c) * 100)
    return `<label class="volrow"><span>${t(`vol.${c}`)}</span><input type="range" min="0" max="100" step="1" value="${n}" data-vol="${c}" aria-label="${t('vol.aria', { name: t(`vol.${c}`) })}"><output>${n}%</output></label>`
  }).join('')}</div>`
}

export const VOLUME_CSS = `
.ap .volumes { display: grid; gap: 8px; margin: 14px 0; padding: 12px; border: 1px solid #6d4b2b; border-radius: 10px; background: #211810; }
.ap .volumes > b { color: #e4c385; font-size: 14px; }
.ap .volrow { display: grid; grid-template-columns: 78px minmax(100px, 1fr) 42px; align-items: center; gap: 8px; color: #ddd0b2; font-size: 13px; }
.ap .volrow input { width: 100%; accent-color: #d9a65a; cursor: var(--cur-ptr, pointer); }
.ap .volrow output { text-align: right; font-variant-numeric: tabular-nums; color: #f0d39b; }
`
/** 음악이 들어오고 빠지는 빠르기 (초 — setTargetAtTime 의 시간 상수) */
const FADE_S = 0.25

/**
 * 크기는 Web Audio 의 gain 으로 준다 — 아이폰 사파리는 <audio>.volume 을 무시하고 늘 1로 튼다.
 * 문서에 하나만 두고, 탭이 가려지면 멈춘다 (makeMusic). 없는 곳에선 .volume 으로.
 */
let ctx: AudioContext | null | undefined
function audio(): AudioContext | null {
  if (ctx !== undefined) return ctx
  type Ctor = new () => AudioContext
  const g = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }
  const C = g.AudioContext ?? g.webkitAudioContext
  try { ctx = C !== undefined ? new C() : null } catch { ctx = null }
  return ctx
}

/** <audio> 를 gain 에 이어 둔다 — 크기는 gain 으로 */
function wire(el: HTMLAudioElement, vol: number): GainNode | null {
  const c = audio()
  if (c === null) { el.volume = vol; return null }
  try {
    const gain = c.createGain()
    gain.gain.value = vol
    c.createMediaElementSource(el).connect(gain).connect(c.destination)
    return gain
  } catch {
    el.volume = vol
    return null
  }
}

/** 한 번 울리는 소리 (ding) — 탭이 가려져 있으면 안 낸다 */
/**
 * 한 번 울리는 소리는 한 번 풀어(decode) 두고 다시 쓴다 — 예전엔 울릴 때마다 <audio> 와 노드를 새로 만들고 풀지 않아
 * 오래 하면 쌓여 소리가 버벅였다 (형 10-23: "대패했을 때 음악 소리가 버벅거리는데 … 메모리 쓰고 있는지")
 */
const buffers = new Map<string, Promise<AudioBuffer | null>>()
function bufferOf(c: AudioContext, url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url)
  if (p === undefined) {
    p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => c.decodeAudioData(b)).catch(() => null)
    buffers.set(url, p)
  }
  return p
}

/**
 * 미리 받아 풀어 둔다 — 처음 내는 소리는 받기·풀기를 기다리느라 늦게 났다(방패가 내려앉은 뒤에 쾅 · 형 11-01).
 * 싸움이 열릴 때 그 싸움에서 낼 소리를 한 번씩. 받기만 하고 내지는 않는다
 */
export function warmOnce(url0: string): void {
  const c = audio()
  if (c === null) return
  void bufferOf(c, url0.replace(/#t=[\d.]+$/, ''))
}

/** rate — 빠르기(=높낮이). 같은 소리를 여러 번 겹칠 때 조금씩 달리 낸다 (화살비 여러 발) */
/** 한 번 낸다 — dur 를 주면 앞부분만 그만큼 울리고 끝을 살짝 줄이며 끊는다 (싸움 깃발 소리가 겹쳐 뭉개지지 않게) */
/**
 * at — 이만큼(초) 뒤에 소리 시계로 건다 (A1 · 날아간 깃발이 박히는 순간 · 그 사이 화면 일이 밀려도 늦지 않게). 0 이면 곧바로.
 * 파일을 받고 푸는 데 걸린 시간은 뺀다 — 늦게 풀렸으면 그만큼 덜 기다린다
 */
export function playOnce(url0: string, vol: number, rate = 1, dur = 0, at = 0): void {
  if (document.visibilityState !== 'visible') return
  // 「#t=초」 — 파일 앞의 빈 데를 건너뛰고 그 자리부터 (형 10-25: "c1 이 앞부분에 무음 부분이 조금 길긴 하지만")
  const m = /#t=([\d.]+)$/.exec(url0)
  const from = m !== null ? Number(m[1]) : 0
  const url = m !== null ? url0.slice(0, m.index) : url0
  const c = audio()
  if (c === null) {
    const go = (): void => { try { const a = new Audio(url); a.volume = vol; a.playbackRate = rate; a.currentTime = from; void a.play().catch(() => {}) } catch { /* 소리를 못 내는 곳 */ } }
    if (at > 0) window.setTimeout(go, at * 1000); else go()
    return
  }
  void c.resume().catch(() => {})
  const asked = performance.now()
  void bufferOf(c, url).then((buf) => {
    if (buf === null || document.visibilityState !== 'visible') return
    const src = c.createBufferSource()
    const gain = c.createGain()
    gain.gain.value = vol
    src.buffer = buf
    src.playbackRate.value = rate
    src.connect(gain).connect(c.destination)
    src.onended = () => { src.disconnect(); gain.disconnect() } // 다 울면 풀어 준다
    const wait = Math.max(0, at - (performance.now() - asked) / 1000)
    const t = c.currentTime + wait
    src.start(wait > 0 ? t : 0, Math.min(from, Math.max(0, buf.duration - 0.05)))
    if (dur > 0 && dur < (buf.duration - from) / rate) {
      gain.gain.setValueAtTime(vol, t + Math.max(0, dur - 0.18))
      gain.gain.linearRampToValueAtTime(0, t + dur)
      src.stop(t + dur + 0.02)
    }
  })
}

/** 한 줄로 도는 소리 하나 (음악 · 바람). 곡마다 요소를 하나씩 두고 다시 쓴다 — 싸움 뒤 지도 음악은 멈춘 자리에서 잇는다 */
function track(base: string, vol: () => number): { prime(slot: Slot): void; want(slot: Slot | null): void; pause(): void; resume(): void; reset(): void; refreshVolume(): void } {
  const els = new Map<Slot, { el: HTMLAudioElement; gain: GainNode | null }>()
  /**
   * 탭이 가려지면 음악 요소의 파일을 아예 떼어 둔다 — 멈추기만 하면 폰(크롬)이 알림창에 「재생 중인 음악」을 계속 남긴다
   * (형 11-30: "백그라운드에 이렇게 무슨 음악처럼 남는거는 없애야"). 돌아오면 같은 파일·같은 자리로 다시 붙인다.
   */
  const asleep = new Map<HTMLAudioElement, { src: string; at: number }>()
  const sleepAll = (): void => {
    for (const { el } of els.values()) {
      if (asleep.has(el) || !el.src) continue
      asleep.set(el, { src: el.src, at: el.currentTime })
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
  }
  const wake = (el: HTMLAudioElement): void => {
    const z = asleep.get(el)
    if (z === undefined) return
    asleep.delete(el)
    el.src = z.src
    const seek = (): void => { try { el.currentTime = z.at } catch { /* 아직 길이를 모른다 */ } }
    if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true })
  }
  let cur: Slot | null = null
  /** 바로 앞에 틀던 곡 — 새 곡 파일이 없으면 이리로 돌아간다 */
  let prev: Slot | null = null
  /** 파일이 없는 곡 (아직 안 받은 승리·패배 음악) */
  const missing = new Set<Slot>()
  /** 곡 사이에 쉬는 중 — 끝나면 다음 곡 (탭이 가려지거나 다른 곡으로 바뀌면 걷는다) */
  let rest = 0
  const node = (slot: Slot): { el: HTMLAudioElement; gain: GainNode | null } => {
    let n = els.get(slot)
    if (n === undefined) {
      const el = new Audio(`${base}realm/sfx/${sndFile(slot)}`)
      el.preload = 'auto'
      el.volume = gainOf(slot)
      const list = ROTATE[slot]
      el.loop = list === undefined && !ONCE.has(slot)
      if (list !== undefined) {
        // 한 곡이 끝나면 다음 곡 — 같은 요소에 주소만 바꿔 끼운다
        let i = 0
        el.addEventListener('ended', () => {
          i = (i + 1) % list.length
          el.src = `${base}realm/sfx/${sndFile(slot, list[i])}`
          el.volume = gainOf(slot, list[i]) * (n?.gain === null ? vol() : 1)
          if (!REST.has(slot)) { if (cur === slot) start(); return }
          const { bgmRestMinS: lo, bgmRestMaxS: hi } = P.realm
          rest = window.setTimeout(() => { rest = 0; if (cur === slot) start() }, (lo + Math.random() * Math.max(0, hi - lo)) * 1000)
        })
      }
      el.addEventListener('error', () => {
        if (asleep.has(el) || !el.src) return // 일부러 떼어 낸 것 — 없는 파일이 아니다
        missing.add(slot)
        if (cur === slot) { cur = null; if (prev !== null && !missing.has(prev)) { cur = prev; start() } }
      })
      n = { el, gain: wire(el, vol()) }
      if (n.gain !== null) n.gain.gain.value = 0
      els.set(slot, n)
    }
    return n
  }
  const start = (): void => {
    if (cur === null || rest !== 0 || document.visibilityState !== 'visible') return
    window.clearTimeout(fading.get(cur))
    fading.delete(cur)
    const n = node(cur)
    wake(n.el)
    if (n.gain === null) n.el.volume = vol()
    void n.el.play().then(() => {
      if (n.gain !== null && ctx) n.gain.gain.setTargetAtTime(vol(), ctx.currentTime, FADE_S)
    }).catch(() => { /* 아직 손을 안 댔다 — 첫 탭에 다시 */ })
  }
  /** 잦아든 뒤 멈출 때를 기다리는 곡 — 그새 다시 틀면 걷는다 */
  const fading = new Map<Slot, number>()
  const stop = (slot: Slot | null): void => {
    if (rest !== 0) { window.clearTimeout(rest); rest = 0 }
    const n = slot !== null ? els.get(slot) : undefined
    if (n === undefined || slot === null) return
    window.clearTimeout(fading.get(slot))
    fading.delete(slot)
    n.el.pause()
    if (n.gain !== null) n.gain.gain.value = 0
  }
  /** 곡을 바꿀 때 — 앞 곡은 뚝 끊지 않고 잦아든다 (형 10-29: "혼인 화면에서 다음으로 넘어가면 음악 잘 끝나게") */
  const fadeOut = (slot: Slot | null): void => {
    if (rest !== 0) { window.clearTimeout(rest); rest = 0 }
    const n = slot !== null ? els.get(slot) : undefined
    if (n === undefined || slot === null) return
    if (n.gain === null || ctx === null || ctx === undefined || n.el.paused) { stop(slot); return }
    n.gain.gain.cancelScheduledValues(ctx.currentTime)
    n.gain.gain.setTargetAtTime(0, ctx.currentTime, P.realm.bgmFadeOutS / 3)
    window.clearTimeout(fading.get(slot))
    fading.set(slot, window.setTimeout(() => { fading.delete(slot); if (cur !== slot) { n.el.pause(); if (n.gain !== null) n.gain.gain.value = 0 } }, P.realm.bgmFadeOutS * 1000))
  }
  return {
    /** 미리 받아 둔다 — 틀기 전에 다 받아 두어야 처음에 버벅이지 않는다 (싸움이 열리면 이긴·진 음악을) */
    prime(slot) { if (!missing.has(slot)) node(slot).el.load() },
    want(slot) {
      if (slot !== null && missing.has(slot)) return // 없는 곡 — 듣던 것을 그대로
      if (slot === cur) { if (cur !== null && els.get(cur)?.el.paused !== false) start(); return }
      fadeOut(cur)
      prev = cur
      cur = slot
      if (slot !== null && FROM_TOP.has(slot)) { const n = els.get(slot); if (n !== undefined) { window.clearTimeout(fading.get(slot)); fading.delete(slot); n.el.pause(); n.el.currentTime = 0 } }
      start()
    },
    /** 판이 바뀌었다 — 모든 곡을 멈추고 처음으로 감는다 (새 판은 음악도 새로) */
    reset() {
      if (rest !== 0) { window.clearTimeout(rest); rest = 0 }
      for (const [slot, n] of els) { window.clearTimeout(fading.get(slot)); n.el.pause(); n.el.currentTime = 0; if (n.gain !== null) n.gain.gain.value = 0 }
      fading.clear()
      cur = null
      prev = null
    },
    pause() { stop(cur); sleepAll() },
    resume() { if (cur !== null && els.get(cur)?.el.paused !== false) start() },
    refreshVolume() {
      for (const [slot, n] of els) {
        if (n.gain !== null) n.gain.gain.value = slot === cur && !n.el.paused ? vol() : 0
        else n.el.volume = slot === cur && !n.el.paused ? vol() : 0
      }
    },
  }
}

/** 배경 음악 + 계절 바람 — muted() 나 quiet()(밤 판이 떠 있다) 가 참이면 안 튼다 */
export function makeMusic(base: string, muted: () => boolean, quiet: () => boolean, volume: () => number = () => 1): {
  map(season: 'spring' | 'summer' | 'autumn' | 'winter'): void
  war(): void
  /** 첫 화면 — 판 음악을 끊고 첫 화면 음악 (아직 없으면 조용히) */
  title(): void
  /** 싸움이 열렸다 — 이긴·진 음악을 미리 받아 둔다 */
  primeResults(): void
  /** 이겼다 · 졌다 — 싸움 끝 · 판 끝 */
  result(kind: 'win' | 'lose'): void
  ending(kind: 'win' | 'lose'): void
  /** 신방 장면 — 닫으면 부른 쪽이 map() 으로 되돌린다 */
  bridal(): void
  /** 혼례 장면 — 닫으면 부른 쪽이 map() 으로 되돌린다 (가락은 스르르 잦아든다) */
  wedding(): void
  great(kind: 'wonder' | 'feast'): void
  refresh(): void
  refreshVolume(): void
  /** 판이 바뀌었다 — 모든 음악을 처음으로 (형 11-03: "게임 새로 시작되면 bgm 관련된 건 다 처음부터") */
  reset(): void
} {
  const bgm = track(base, () => BGM_VOL * volume())
  const amb = track(base, () => AMB_VOL * volume())
  let mode: { bgm: Slot | null; amb: Slot | null } | null = null
  const off = (): boolean => mode === null || muted() || quiet()
  const apply = (): void => {
    if (off()) { bgm.want(null); amb.want(null); return }
    bgm.want(mode!.bgm)
    amb.want(mode!.amb)
  }
  // 탭이 가려지면 멈추고, 돌아오면 잇는다 · 브라우저는 손을 대기 전엔 소리를 막으니 첫 탭에 다시 튼다
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void ctx?.resume().catch(() => {})
      if (!off()) { bgm.resume(); amb.resume() }
    } else {
      bgm.pause(); amb.pause()
      void ctx?.suspend().catch(() => {})
    }
  })
  // 키보드로 첫 화면을 넘겨도(시작 화면 「아무 키나 누르세요」) · 폰은 손을 뗄 때(pointerup)에야 브라우저가 소리를 풀어 준다
  const kick = (): void => {
    void audio()?.resume().catch(() => {})
    if (!off()) { bgm.resume(); amb.resume() }
  }
  for (const ev of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(ev, kick, { capture: true })
  let warPrimed = false
  return {
    // 지도에 처음 서면 싸움 음악도 미리 받아 둔다 — 첫 싸움에서 음악이 받아질 때까지 한참 조용했다 (형 11-09)
    map(season) { mode = { bgm: 'bgm_map', amb: `amb_${season}` }; apply(); if (!warPrimed) { warPrimed = true; bgm.prime('bgm_war') } },
    war() { mode = { bgm: 'bgm_war', amb: null }; apply() },
    title() { mode = { bgm: LATER.has('bgm_title') ? null : 'bgm_title', amb: null }; apply() },
    primeResults() { bgm.prime('bgm_win'); bgm.prime('bgm_lose') },
    result(kind) { mode = { bgm: kind === 'win' ? 'bgm_win' : 'bgm_lose', amb: null }; apply() },
    /** 판이 끝났다 — 이겼다·졌다 화면의 음악 */
    ending(kind) { mode = { bgm: kind === 'win' ? 'bgm_end_win' : 'bgm_end_lose', amb: null }; apply() },
    bridal() { mode = { bgm: 'bgm_bridal', amb: null }; apply() },
    /** 큰 공사 완공 · 큰 잔치 — 제 곡이 오기 전에는 이긴 팡파르 (LATER) */
    great(kind) { const s = kind === 'feast' ? 'bgm_feast' as const : 'bgm_wonder' as const; mode = { bgm: LATER.has(s) ? 'bgm_win' : s, amb: null }; apply() },
    wedding() { mode = { bgm: 'bgm_wed', amb: null }; apply() },
    refresh: apply,
    refreshVolume() { bgm.refreshVolume(); amb.refreshVolume() },
    reset() { bgm.reset(); amb.reset(); mode = null },
  }
}
