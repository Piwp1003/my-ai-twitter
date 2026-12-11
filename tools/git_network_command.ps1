param(
    [ValidateSet('fetch','push')][string]$Operation = 'fetch',
    [ValidatePattern('^[A-Za-z0-9._-]+$')][string]$Remote = 'origin',
    [ValidatePattern('^[A-Za-z0-9._/-]+$')][string]$Branch = 'main',
    [string]$RepositoryPath = (Split-Path -Parent $PSScriptRoot),
    [int]$TimeoutSeconds = 75
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $RepositoryPath
$gitArgs = @('-c','http.version=HTTP/1.1','-c','http.lowSpeedLimit=1000','-c','http.lowSpeedTime=30')
# Git for Windows does not automatically follow the Windows system proxy.
# Respect explicit Git configuration; otherwise use an enabled local system proxy.
$configured = & git config --get-urlmatch http.proxy https://github.com
if (!$configured) {
    $settings = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction SilentlyContinue
    if ($settings.ProxyEnable -eq 1 -and $settings.ProxyServer) {
        $address = [string]$settings.ProxyServer
        if ($address.Contains('=')) {
            $map = @{}
            foreach ($part in $address.Split(';')) { $kv=$part.Split('=',2); if($kv.Count -eq 2){$map[$kv[0]]=$kv[1]} }
            $address = if($map['https']){$map['https']}else{$map['http']}
        }
        if ($address -and $address -notmatch '://') { $address='http://'+$address }
        $uri = $null
        if ([Uri]::TryCreate($address,[UriKind]::Absolute,[ref]$uri) -and $uri.IsLoopback -and !$uri.UserInfo -and $uri.Scheme -in @('http','https')) {
            $gitArgs += @('-c',('http.proxy='+$uri.AbsoluteUri))
            Write-Host ('Using enabled system proxy: '+$uri.Host+':'+$uri.Port)
        }
    }
}
$gitArgs += $Operation
if($Operation -eq 'push'){$gitArgs += @('-u',$Remote,$Branch)}else{$gitArgs += $Remote}
$info = New-Object Diagnostics.ProcessStartInfo
$info.FileName = (Get-Command git -CommandType Application | Select-Object -First 1).Source
$info.Arguments = ($gitArgs -join ' ')
$info.WorkingDirectory = (Get-Location).Path
$info.UseShellExecute = $false
$info.CreateNoWindow = $true
$info.RedirectStandardOutput = $true
$info.RedirectStandardError = $true
$process = New-Object Diagnostics.Process
$process.StartInfo = $info
try {
    Write-Host "Running git $Operation (maximum $TimeoutSeconds seconds) ..."
    [void]$process.Start()
    $stdout=$process.StandardOutput.ReadToEndAsync();$stderr=$process.StandardError.ReadToEndAsync()
    if (!$process.WaitForExit($TimeoutSeconds*1000)) {
        & taskkill /PID $process.Id /T /F *> $null
        Write-Host '[X] Git connection timed out. Keep Clash running and enable its system proxy, then retry.'
        exit 2
    }
    $process.WaitForExit()
    Write-Host $stdout.Result
    if($stderr.Result){Write-Host $stderr.Result}
    exit $process.ExitCode
} finally { $process.Dispose() }
