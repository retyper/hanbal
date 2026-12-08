# 놀면서 자리만 차지하는 우리 도구 프로세스를 끈다 (형 12-08 「cpu 안쓰이는데 자리만 차지하는거있으면 감시해서 종료」)
#   powershell -NoProfile -File tools/idle-reaper.ps1 [-EveryMin 5] [-IdleMin 30] [-Once] [-DryRun]
# 대상: 명령줄에 이 저장소·D:\에셋창고\tmp 가 들어간 node·esbuild·크롬(헤드리스)·python, 그리고 vite 개발 서버.
# 건드리지 않음: 5173 vite(형이 플레이) · 그림 고리(asset-loop)와 그 자손 · codex · 다른 세션의 일 · 형의 앱.
# 판정: 마지막 확인 뒤 CPU 를 0.5초도 안 쓴 채 IdleMin 분 넘게 지나면 프로세스 나무째 taskkill /T /F.
param([int]$EveryMin = 5, [int]$IdleMin = 30, [switch]$Once, [switch]$DryRun)
$log = 'D:\에셋창고\tmp\idle-reaper.log'
$repo = 'arrow_game_one'
$keep = 'asset-loop|asset-orig|asset-vision|assets:repair|codex|--port 5173|idle-reaper'
$state = @{}   # pid -> @{ cpu; since }
function Write-Log($m) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m"; Add-Content -Path $log -Value $line -Encoding utf8; Write-Output $line }

while ($true) {
  $all = @{}; Get-CimInstance Win32_Process | ForEach-Object { $all[[int]$_.ProcessId] = $_ }
  # 지킬 것과 그 자손
  $guard = New-Object 'System.Collections.Generic.HashSet[int]'
  foreach ($p in $all.Values) { if (($p.CommandLine + '') -match $keep) { [void]$guard.Add([int]$p.ProcessId) } }
  $changed = $true
  while ($changed) { $changed = $false; foreach ($p in $all.Values) { if ($guard.Contains([int]$p.ParentProcessId) -and $guard.Add([int]$p.ProcessId)) { $changed = $true } } }
  $now = Get-Date
  foreach ($p in $all.Values) {
    $id = [int]$p.ProcessId; $cmd = $p.CommandLine + ''
    if ($guard.Contains($id)) { continue }
    if ($p.Name -notmatch '^(node|esbuild|chrome|python)\.exe$') { continue }
    $ours = ($cmd -match [regex]::Escape($repo)) -or ($cmd -match '에셋창고\\tmp|에셋창고/tmp') -or ($cmd -match 'vite --port (5174|519\d)')
    if ($p.Name -eq 'chrome.exe' -and $cmd -notmatch 'headless') { $ours = $false }
    if (-not $ours) { continue }
    $gp = Get-Process -Id $id -ErrorAction SilentlyContinue; if (-not $gp) { continue }
    $cpu = [double]$gp.CPU
    if (-not $state.ContainsKey($id) -or $cpu - $state[$id].cpu -gt 0.5) { $state[$id] = @{ cpu = $cpu; since = $now }; continue }
    $idle = ($now - $state[$id].since).TotalMinutes
    if ($idle -ge $IdleMin) {
      # 나무 꼭대기(같은 우리 일인 부모 bash·cmd·npx)까지 올라가 통째로
      $top = $id; $par = [int]$p.ParentProcessId
      while ($all.ContainsKey($par) -and -not $guard.Contains($par) -and (($all[$par].CommandLine + '') -match 'vite|npx|node --test|tsx|' + [regex]::Escape($repo)) -and $all[$par].Name -match '^(node|bash|cmd)\.exe$') { $top = $par; $par = [int]$all[$par].ParentProcessId }
      $mb = [int]($gp.WorkingSet64 / 1MB)
      Write-Log ("끔 {0}(꼭대기 {1}) {2} {3}MB · {4}분 놀음 · {5}" -f $id, $top, $p.Name, $mb, [int]$idle, ($cmd -replace '\s+', ' ').Substring(0, [Math]::Min(120, $cmd.Length)))
      if (-not $DryRun) { taskkill /T /F /PID $top 2>$null | Out-Null }
      $state.Remove($id)
    }
  }
  foreach ($k in @($state.Keys)) { if (-not $all.ContainsKey($k)) { $state.Remove($k) } }
  if ($Once) { break }
  Start-Sleep -Seconds ($EveryMin * 60)
}
