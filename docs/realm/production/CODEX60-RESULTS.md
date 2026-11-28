# 60 · 다나 승패 영상 연결 결과

승패 연출49가 끝난 뒤 다나의 결과 화면에 승인된 영상을 재생한다. 4.032초의 마지막 프레임은 반복·되감기 없이 유지한다. 숨은 탭에서는 정지하고 돌아오면 이어 재생한다. 저사양은 마지막 디코드 프레임의 JPEG만 사용하며, 재생이 막히거나 영상 로딩이 실패해도 정지 그림과 기존 결과 버튼을 유지한다. 다른 장수·철수는 기존 결과 화면이다.

## 범위와 원본
- 지시60 끝줄 및 사용자 직접 연결 요청에 따라 구현. 영상 제작은 Claude 전담이며 Codex의 새 영상 제출·재생성0.
- 원본: `public/realm/raid/ending/{victory,defeat}_w-102-garak-dana.mp4`, 두 파일 모두 720×1280/24fps/4.03초. 원본 바이트·오디오 트랙 변경0. 실행 시 무음 inline/non-loop로 기존 게임 소리와 겹치지 않게 재생한다.
- 승리 SHA1a50a511fa7a07719137aa6ee28c1607d6da8c38bb165f05cb6efa66a348cb1e, 패배 SHA1ba88530c389874ce2713353196b5e6efdb11629ea9de9b654cbe79156f3e68b.
- JPEG2개는 위 원본의 마지막 디코드 프레임을 ffmpeg reverse로 추출했다. 새 인물 생성·보정0. C outputs/codex60/frames/receipts.json에 명령·크기·SHA 보존.
- 코드: ending-video.ts/css와main의결과/숨김/메뉴·재시작정리 연결. 시뮬레이션·보상·저장·컷인49시간 변경0. 추가 버튼0.

## 실제 UI 검증

공식 Dana metadata와실제 장수 선택/출전 버튼을 사용했다. 새격리프로필의소유명부·SHOP은 선언한 합성 fixture이며 실제사용자의소유/구매증거가아니다. HP/time/level/seed/승패를런타임에주입하거나엔진mutator를직접부르지않았다. 승리는기존봇을읽어native방향키·카드·기존3배속을사용한숲전체판, 패배는정지이동+실제카드선택, 저사양은실설정low+적쪽native이동이다. 철수는실제일시정지→물러나기다.

|경로|실제 종료|통과 검사|매체|
|---|---|---:|---|
|승리|won / 1170.408초|25|4.032초 끝 프레임|
|패배|lost / 484.325초|25|4.032초 끝 프레임|
|저사양 패배|lost / 507.150초|22|MP4 0요청|
|철수|lost / 0.433초|15|미디어 0요청|

- 승패각25/저사양22/철수15, 합87검사PASS. 실제hidden document와영상currentTime정지/복귀확인. 승패끝4.032초를4.1초더보아같은프레임유지확인.
- 각경로360/375/390/412세로·844×390가로·1920×1080PC, 총24레이아웃사진/가로overflow0·버튼elementFromPoint hit·미디어/카드겹침0. 본문16px. root는패배가로/390세로를직접눈검수했다. 모든폭에서모든버튼을클릭했다는주장은하지않는다(각경로결과버튼1개실행·정리확인).
- JSexception/consoleerror0, sourceStable/격리Chrome종료/프로필정리확인. 기존선택적favicon404는별도로보존하고기능asset오류는실패gate유지.
- actual-defeat01은성장선택창에서검사자체의무입력정책으로중단한미완료다. 실제카드선택을허용한02를최종으로사용했고01원로그를수정하지않았다. 다른장수terminal의미디어0은10개계약의단위검사이며별도의다른장수풀판증거는없다.

## 검사·빌드·배포
- 기존54초안에새계약RED7/10→새컨트롤러10/10GREEN. 실제DOM/동영상검증은위87검사로별도확인했다.
- 격리70db4b73작업트리에서실제npm ci(의존성심볼릭링크0), Node22.19.0/npm10.9.3. 전체typecheck0. 전체1799/1797pass/0fail/기존DLCskip2,137.031초.
- PUBLIC_BASE=/hanbal/ build성공: raw4980.2KB/gzip1553.7KB. 로컬compiled raid.html200/실JS6CSS1·기존PNG2SHA일치. 영상2/JPEG2HTTP200/SHA일치/MP4 Range206각32bytes확인. C local-bundle.json/local-media.json.
- 이번60단계에는미완55·새스킬트리·치명타홈런코드가포함되지않는다. 그변경들은D작업공간에보존하고따로검수한다.
- 커밋·즉시push·CI·운영version/실asset SHA는다음배포확인절에추가한다. 현재는commit전검수결과다.

## 배포 확인 · b9dfc63113

## 60 다나 승패 영상 — 배포 완료 (2026-11-21)
- 사용자 지정 MD ###60 끝줄 적용. **영상 제작은 Claude, Codex는 그림·코드만.** 새 영상 생성·제출0, 승인 MP4 원본 변경0.
- 제품 커밋 **b9dfc6311323ce6d294a80d6f374b54f4da28a51**, master 즉시 push 완료. CI **44892447157 success**, build/test/budget 및 Pages deploy 성공.
- 운영 https://retyper.github.io/hanbal/raid.html : HTTP200, version **b9dfc63113**. 실 JS6/CSS1·기존 PNG2 모두200/SHA 일치. 다나 MP42/JPEG2 모두200/원본SHA 일치, 영상 Range206 각32bytes.
- 다나의 실제 승리·패배만49 연출 뒤 결과에 연결. 4.032초 끝 프레임 유지, 숨은 탭 정지/복귀, 저사양 JPEG만. 로딩 실패 시 정지 그림. 기존 결과 버튼 유지/새 버튼0. 다른 장수·철수는 기존 결과.
- 실제 UI: 승리25+패배25+저사양22+철수15=**87 PASS**, 6폭×4경로=24사진. 끝 프레임4.1초 추가 관측/hidden 정지·복귀/결과 버튼 실행·미디어 정리 확인. JS오류0. 격리 합성 명부·SHOP fixture이며 HP/time/level/seed/승패 런타임 주입0. 실기기 FPS·사용자 구매 검증 주장0.
- 격리 작업트리 실제 npm ci, typecheck0, 전체 **1799 / 1797 pass / 0 fail / 기존 skip2**, build **4980.2KB raw / 1553.7KB gzip**. 60 커밋에 미완55·새 트리·홈런 코드 포함0.
- 정본 결과: D:/flutter/arrow_game_one/docs/realm/production/CODEX60-RESULTS.md. 증거: C:/Users/my/Documents/Codex/2026-11-17/detail-bad-request/outputs/codex60/{production-bundle.json,production-media.json,ci-watch.log,actual-*/report.json}.

- 운영 검증 시각: 2026-11-21T10:25:15.249Z. CI https://github.com/retyper/hanbal/actions/runs/44892447157 .
