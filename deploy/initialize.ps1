param(
    [Parameter(Mandatory)][string]$AdminTarget,
    [Parameter(Mandatory)][string]$KnownHosts,
    [string]$SiteConfig = "$PSScriptRoot/site.local.json",
    [switch]$PrepareOnly
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if ($AdminTarget -notmatch '^root@([a-zA-Z0-9.-]+)$') { throw 'Expected the verified root SSH target' }
$serverName = $Matches[1]
$pinned = (Resolve-Path -LiteralPath $KnownHosts).Path
& ssh-keygen -F $serverName -f $pinned | Out-Null
$config = Get-Content -LiteralPath $SiteConfig -Raw | ConvertFrom-Json
if ($config.deployUser -cnotmatch '^[a-z_][a-z0-9_-]{0,31}$') { throw 'Invalid deployment account' }
$keyDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) $config.deployUser
$null = New-Item -ItemType Directory -Path $keyDir -Force
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls $keyDir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" | Out-Null
$rules = (Get-Acl -LiteralPath $keyDir).GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
if (@($rules | Where-Object { $_.IdentityReference.Value -ne $sid }).Count) { throw 'Review the access permissions on the deploy key directory' }
$key = Join-Path $keyDir 'id_ed25519'
if (-not (Test-Path -LiteralPath $key)) {
    & ssh-keygen -q -t ed25519 -N '' -C 'minesweeper-release' -f $key
}
$publicKey = (& ssh-keygen -y -P '' -f $key) -split ' '
if ($publicKey[1] -ne ((Get-Content -Raw -LiteralPath "$key.pub") -split ' ')[1]) { throw 'Deployment key pair differs' }
if ($PrepareOnly) { return }

$staging = [System.IO.Directory]::CreateTempSubdirectory('minesweeper-bootstrap-').FullName
try {
    Copy-Item -LiteralPath "$PSScriptRoot/bootstrap.py","$PSScriptRoot/minesweeper.nginx.conf.template","$PSScriptRoot/../scripts/publish-release.sh" -Destination $staging
    Copy-Item -LiteralPath "$key.pub" -Destination "$staging/deploy.pub"
    Copy-Item -LiteralPath $SiteConfig -Destination "$staging/site.json"
    $archive = "$staging/setup.tar.gz"
    & tar -czf $archive -C $staging bootstrap.py minesweeper.nginx.conf.template publish-release.sh deploy.pub site.json
    # SSH reads the administrator password from the interactive console.
    $remote = 'set -eu; umask 077; d=$(mktemp -d); trap ''rm -rf -- "$d"'' EXIT; tar -xzf - -C "$d"; umask 022; python3 -I "$d/bootstrap.py" "$d"'
    $info = [Diagnostics.ProcessStartInfo]::new('ssh')
    $info.UseShellExecute = $false
    $info.RedirectStandardInput = $true
    foreach ($argValue in @('-T','-o','StrictHostKeyChecking=yes','-o',"UserKnownHostsFile=$pinned",'-o','ConnectTimeout=10','--',$AdminTarget,$remote)) {
        $info.ArgumentList.Add($argValue)
    }
    $process = [Diagnostics.Process]::Start($info)
    $stream = [IO.File]::OpenRead($archive)
    try { $stream.CopyTo($process.StandardInput.BaseStream) } finally { $stream.Dispose(); $process.StandardInput.Close() }
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "Server setup failed (SSH exit $($process.ExitCode))" }
} finally {
    foreach ($file in @('setup.tar.gz','bootstrap.py','minesweeper.nginx.conf.template','publish-release.sh','deploy.pub','site.json')) {
        $path = Join-Path $staging $file
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
    [IO.Directory]::Delete($staging)
}
