param([ValidateSet('preflight','setup','start','stop','verify','test','deploy','smoke-test','backup','restore','evidence','migrate','seed')][string]$Command='preflight')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function RunNative([string]$Program,[string[]]$Arguments){ if($Program -eq 'npm'){$Program='npm.cmd'}; & $Program @Arguments; if($LASTEXITCODE -ne 0){throw "$Program failed ($LASTEXITCODE)"} }
switch($Command){
 preflight {RunNative docker @('compose','-p','tripsphere','config','--quiet')}
 setup {RunNative npm @('ci'); RunNative npm @('--prefix','apps/web','ci')}
 migrate {RunNative docker @('compose','-p','tripsphere','run','--rm','migrate'); RunNative docker @('compose','-p','tripsphere','run','--rm','migrate','node','services/api/configure-runtime.mjs')}
 seed {RunNative docker @('compose','-p','tripsphere','run','--rm','migrate','node','services/api/demo.mjs')}
 start {$free=(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB;if($free -lt 2.5){throw 'Need at least 2.5 GiB available RAM; no containers started'};foreach($port in 3111,4111){if(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue){throw "Port $port occupied"}};RunNative docker @('compose','-p','tripsphere','up','-d','--no-build')}
 stop {RunNative docker @('compose','-p','tripsphere','stop')}
 test {RunNative npm @('test')}
 verify {RunNative npm @('test'); RunNative npm @('--prefix','apps/web','run','typecheck')}
 smoke-test {foreach($port in 3111,4111){$null=Invoke-RestMethod "http://localhost:$port/health/live"}}
 evidence {RunNative git @('status','--short','--branch')}
 default {throw "$Command is not enabled: deployment needs verified free capacity; backup/restore needs an isolated validated target. No action taken."}
}
