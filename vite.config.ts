import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/**
 * 튜닝 노브의 한글 라벨(~6KB)은 튜닝 콘솔에서만 쓰인다. 콘솔은 이미 지연 청크지만
 * 라벨은 params.ts(본 번들)에 살아서 C6 예산(150KB)을 밀어냈다. 빌드에서만 벗긴다 —
 * 배포판 콘솔은 라벨 대신 노브 경로(bow.drawTime)를 보여준다 (console.ts 폴백).
 * dev에서는 그대로라 로컬 튜닝 경험은 변하지 않는다.
 */
const stripTuneLabels = (): Plugin => ({
  name: 'hanbal-strip-tune-labels',
  apply: 'build',
  transform(code, id) {
    if (!id.replaceAll('\\', '/').includes('tune/params')) return null
    // esbuild가 먼저 지나가 따옴표가 큰따옴표로 바뀌어 있다 — 양쪽 다 받는다.
    // 라벨 안에 반대쪽 따옴표가 들어 있는 경우('"툭" 음량')가 있어 여는 따옴표를 역참조로 닫는다.
    return code.replace(
      /k\((\s*[^,()]+,\s*[^,()]+,\s*[^,()]+,\s*[^,()]+),\s*(['"])(?:(?!\2).)*\2(?:\s*,\s*(['"])(?:(?!\3).)*\3)?/g,
      "k($1, ''",
    )
  },
})

/**
 * 빌드 이름 — 번들 안(__BUILD_ID__)과 dist/version.txt 에 같은 것을 적는다. 켜 둔 판이 새 배포를 알아채게 (src/ui/realm/update.ts · 형 10-24)
 */
const BUILD_ID = (process.env.GITHUB_SHA ?? '').slice(0, 10) || String(Date.now())
// 예고편 원본이 바뀔 때만 시청 기록과 영상 캐시의 버전이 바뀐다.
const trailerRevision = (): string => {
  const hash = createHash('sha256')
  for (const file of ['first-realms-60s-ko.mp4', 'first-realms-60s.mp4']) {
    const url = new URL('./public/realm/trailer/' + file, import.meta.url)
    if (existsSync(url)) hash.update(readFileSync(url))
  }
  return hash.digest('hex').slice(0, 16)
}
const buildStamp = (): Plugin => ({
  name: 'hanbal-build-stamp',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.txt', source: BUILD_ID }) },
})

/**
 * 시작 화면(「아무 키나 누르세요」)의 그림·영상 자리 — public/realm/title/ 에 넣은 것만 적어 번들에 넣는다 (src/ui/realm/startgate.ts).
 * 없는 파일을 브라우저가 더듬어 404 를 내지 않게. 파일을 넣으면 다음 빌드부터 쓴다 (dev 서버는 다시 켜야 한다)
 */
const START_ART = ['start-16x9.mp4', 'start-9x16.mp4', 'start-16x9.jpg', 'start-9x16.jpg']
  .filter((f) => existsSync(fileURLToPath(new URL(`./public/realm/title/${f}`, import.meta.url))))

/** 결투 링크를 처음 여는 사람에게도 이름을 표시한다. 장수 문안 중 이름과 id만 번들에 넣는다. */
function duelCastNames(): Record<string, string> {
  const dir = fileURLToPath(new URL('./docs/realm/cast/', import.meta.url))
  const names: Record<string, string> = {}
  for (const file of readdirSync(dir).filter(name => /^part-\d+\.md$/.test(name))) {
    for (const line of readFileSync(join(dir, file), 'utf8').split(/\r?\n/)) {
      // 한 제목에 두 명이 실리기도 하고 구지봉의 아홉 간은 표로 실려 있다.
      if (line.startsWith('### ')) {
        for (const match of line.matchAll(/(?:^### | · )([^·`]+?) · `([\w-]+)` · 그림 /g)) {
          names[match[2]!] = match[1]!.replace(/\(\d{2}-\d{2} [^)]*\)/g, '').trim()
        }
      } else {
        const row = /^\| ([^|]+?) \| `([\w-]+)` \| `/.exec(line)
        if (row) names[row[2]!] = row[1]!.trim()
      }
    }
  }
  return names
}

/**
 * 19세 판으로 플레이하기 — 형 PC 의 개발 서버에서만 (형 11-30: 「개발도중에 플레이하는건 내가 별도로 요청하면 19세용으로도 할수있게」).
 * `npm run dev:r19` 일 때만 켜진다: /realm/… 요청에 assets_r19/realm/… 같은 길의 파일이 있으면 그것을 대신 보낸다.
 * apply: 'serve' 라 빌드·배포판에는 절대 들어가지 않는다 (assets_r19 는 .gitignore · docs/realm/R19.md).
 */
const R19_DIR = fileURLToPath(new URL('./assets_r19/', import.meta.url))
const R19_TYPES: Readonly<Record<string, string>> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', ogg: 'audio/ogg' }
const r19Overlay = (on: boolean): Plugin => ({
  name: 'hanbal-r19-overlay',
  apply: 'serve',
  configureServer(server) {
    if (!on) return
    server.middlewares.use((req, res, next) => {
      const path = decodeURIComponent((req.url ?? '').split('?')[0]!.split('#')[0]!)
      if (!path.startsWith('/realm/') || path.includes('..')) return next()
      const file = join(R19_DIR, path)
      if (!existsSync(file) || !statSync(file).isFile()) return next()
      res.setHeader('Content-Type', R19_TYPES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream')
      res.setHeader('Cache-Control', 'no-store')
      createReadStream(file).pipe(res)
    })
  },
})
/** 19세 판에만 있는 열전 승패 그림 이름(victory_<id> · defeat_<id>) — 개발 서버 19세 모드에서만 채운다 (src/raid/ending-video.ts) */
const r19Stills = (): string[] => {
  const dir = join(R19_DIR, 'realm', 'raid', 'ending')
  return existsSync(dir) ? readdirSync(dir).filter((f) => /^(victory|defeat)_[A-Za-z0-9-]+\.jpg$/.test(f)).map((f) => f.slice(0, -4)) : []
}

// base는 GitHub Pages 서브경로 배포를 위해 빌드 시 주입한다.
// 로컬 dev/preview는 '/' 로 동작.
export default defineConfig(({ command, mode }) => ({
  base: process.env.PUBLIC_BASE ?? '/',
  plugins: [stripTuneLabels(), buildStamp(), r19Overlay(command === 'serve' && mode === 'r19')],
  // 도구 결과물은 안 본다 — landscape-audit 가 saves 폴더를 지웠다 만들자 Windows 감시 핸들이 「rename」을 초당 600번씩 끝없이 내 vite 가 놀면서 코어 1.9개를 먹었다 (12-09 · 37시간)
  server: { watch: { ignored: ['**/tools/out/**'] } },
  define: {
    __TRAILER_REVISION__: JSON.stringify(trailerRevision()),
    __DUEL_CAST_NAMES__: JSON.stringify(duelCastNames()),
    __BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : 'dev'), __START_ART__: JSON.stringify(START_ART),
    __R19_STILLS__: JSON.stringify(command === 'serve' && mode === 'r19' ? r19Stills() : []),
  },
  build: {
    target: 'es2022',
    // 칠십팔국 시험판(realm.html)은 활터와 번들을 나눈다 — 시험판이 활터의 첫 화면을 건드리지 않게
    // 밤의 암살판(night.html)도 따로 — 활 손맛만 빌려 쓰는 작은 모드 (docs/realm/SNIPE.md §0)
    // 바다도적 막기(pirate.html)도 — 사건 카드의 「맞선다」 (docs/realm/SNIPE.md §0-9)
    rollupOptions: { input: { main: 'index.html', realm: 'realm.html', night: 'night.html', contest: 'contest.html', pirate: 'pirate.html', duel: 'duel.html', raid: 'raid.html', records: 'records.html', field: 'field.html', lab: 'lab.html', omake: 'omake.html' } },
    // esbuild 압축이 151KB로 예산(150KB)을 넘겨 terser로 바꿨다 (2026-08-24).
    // terser는 devDependency다 — 런타임 의존성 0(A6)은 그대로다.
    minify: 'terser',
    terserOptions: {
      // passes 3 + 최상위 이름 압축. 151.7KB로 예산(150KB)을 다시 넘겨서 조인다 (2026-08-24).
      compress: { passes: 3, pure_getters: true, unsafe_arrows: true, unsafe_methods: true, drop_console: true },
      mangle: { toplevel: true },
    },
    // 번들 예산: 이 게임의 생명은 "탭 복귀 즉시 플레이"다.
    // 이 경고선을 넘으면 라이브러리를 추가한 게 아닌지 의심할 것.
    chunkSizeWarningLimit: 150,
  },
}))
