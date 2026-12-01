param([ValidateSet('preflight','setup','start','stop','verify','test','deploy','smoke-test','backup','restore','evidence','migrate','seed')][string]$Command='preflight',[string]$BackupPath,[string]$RestoreDatabase)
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
 backup {if(!$BackupPath){throw 'Specify a private BackupPath'}; $target=[IO.Path]::GetFullPath($BackupPath);if(Test-Path -LiteralPath $target){throw 'Refusing to overwrite backup'};RunNative docker @('compose','-p','tripsphere','exec','-T','postgres','pg_dump','-U','tripsphere','-Fc','-f','/tmp/tripsphere-backup.dump','tripsphere');$container=(& docker compose -p tripsphere ps -q postgres).Trim();if(!$container){throw 'TripSphere postgres not running'};RunNative docker @('cp',"${container}:/tmp/tripsphere-backup.dump",$target);Get-FileHash -LiteralPath $target -Algorithm SHA256}
 restore {if($RestoreDatabase -notmatch '^tripsphere_restore_[a-z0-9_]+$'){throw 'Use a new isolated tripsphere_restore_* target'};if(!(Test-Path -LiteralPath $BackupPath)){throw 'Backup missing'};$container=(& docker compose -p tripsphere ps -q postgres).Trim();if(!$container){throw 'TripSphere postgres not running'};RunNative docker @('compose','-p','tripsphere','exec','-T','postgres','createdb','-U','tripsphere',$RestoreDatabase);RunNative docker @('cp',[IO.Path]::GetFullPath($BackupPath),"${container}:/tmp/tripsphere-restore.dump");RunNative docker @('compose','-p','tripsphere','exec','-T','postgres','pg_restore','-U','tripsphere','-d',$RestoreDatabase,'/tmp/tripsphere-restore.dump')}
 default {throw "$Command is not enabled: deployment needs verified free capacity; backup/restore needs an isolated validated target. No action taken."}
}
