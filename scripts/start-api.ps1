[CmdletBinding()]
param(
    [string]$Python = 'python',
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [switch]$Reload,
    [switch]$Supabase,
    [switch]$SaveSupabase
)

$ErrorActionPreference = 'Stop'
$apiDirectory = Join-Path $PSScriptRoot '..\apps\api'
$envFile = Join-Path $PSScriptRoot '..\.env.local'

function Get-LocalSetting {
    param([string]$Name)

    if (-not (Test-Path -LiteralPath $envFile)) { return $null }
    $pattern = '^\s*' + [regex]::Escape($Name) + '\s*=\s*(.*?)\s*$'
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match $pattern) {
            $value = $matches[1].Trim()
            if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) {
                return $value.Substring(1, $value.Length - 2)
            }
            if ($value.Length -ge 2 -and $value.StartsWith("'") -and $value.EndsWith("'")) {
                return $value.Substring(1, $value.Length - 2)
            }
            return $value
        }
    }
    return $null
}

if (-not $env:SUPABASE_URL) {
    $env:SUPABASE_URL = Get-LocalSetting 'SUPABASE_URL'
    if (-not $env:SUPABASE_URL) { $env:SUPABASE_URL = Get-LocalSetting 'NEXT_PUBLIC_SUPABASE_URL' }
}
if (-not $env:SUPABASE_PUBLISHABLE_KEY) {
    $env:SUPABASE_PUBLISHABLE_KEY = Get-LocalSetting 'SUPABASE_PUBLISHABLE_KEY'
    if (-not $env:SUPABASE_PUBLISHABLE_KEY) { $env:SUPABASE_PUBLISHABLE_KEY = Get-LocalSetting 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY' }
}

# Private AI provider settings.

foreach ($name in @(
    'AI_PROVIDER',
    'AI_BUSINESS_EXTERNAL_ENABLED',
    'AI_MODEL',
    'OPENAI_API_KEY',
    'OPENAI_MODEL'
)) {
    if (-not [Environment]::GetEnvironmentVariable($name, 'Process')) {
        $value = Get-LocalSetting $name
        if ($value) {
            [Environment]::SetEnvironmentVariable(
                $name,
                $value,
                'Process'
            )
        }
    }
}

Remove-Variable value -ErrorAction SilentlyContinue

$previousDatabaseUrl = $env:DATABASE_URL
Push-Location -LiteralPath $apiDirectory
try {
    if ($Supabase -or $SaveSupabase) {
        $template = (Read-Host 'Paste the Session pooler URI template from Supabase Connect').Trim()
        $pattern = '^postgres(?:ql)?://[^:@\s]+:(\[YOUR-(?:DATABASE-)?PASSWORD\])@[a-z0-9-]+\.pooler\.supabase\.com:5432/[^\s]+$'
        if ($template -notmatch $pattern) {
            throw 'Copy the Session pooler URI with the password placeholder still in it.'
        }
        $placeholder = $Matches[1]
        $secret = Read-Host 'Enter your Supabase database password' -AsSecureString
        if ($secret.Length -eq 0) { throw 'The database password is required.' }
        $password = [pscredential]::new('database', $secret).GetNetworkCredential().Password
        $env:DATABASE_URL = $template.Replace($placeholder, [uri]::EscapeDataString($password)) -replace '^postgres(?:ql)?://', 'postgresql+psycopg://'
        Remove-Variable password, secret
        if ($SaveSupabase) {
            $root = Split-Path -Parent $PSScriptRoot
            git -C $root check-ignore -q -- .env.local
            if ($LASTEXITCODE -ne 0) { throw '.env.local must be ignored by Git before saving a database password.' }

            $existing = @()
            if (Test-Path -LiteralPath $envFile) {
                $existing = @(Get-Content -LiteralPath $envFile | Where-Object {
                    $_ -notmatch '^\s*(?:export\s+)?DATABASE_URL\s*='
                })
            }
            Set-Content -LiteralPath $envFile -Encoding utf8 -Value ($existing + "DATABASE_URL=$env:DATABASE_URL")
            Write-Host 'Saved the database connection in .env.local.'
            return
        }
    }
    if (-not $env:DATABASE_URL) { $env:DATABASE_URL = Get-LocalSetting 'DATABASE_URL' }
    if ($env:DATABASE_URL -match '^postgres(?:ql)?://') {
        $env:DATABASE_URL = $env:DATABASE_URL -replace '^postgres(?:ql)?://', 'postgresql+psycopg://'
    }
    if ($env:DATABASE_URL -match '^postgresql(\+psycopg)?://') {
        & $Python -m alembic upgrade head
        if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }
    }

    $uvicornArguments = @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', "$Port")
    if ($Reload) { $uvicornArguments += '--reload' }
    & $Python @uvicornArguments
    if ($LASTEXITCODE -ne 0) { throw 'The API could not start.' }
}
finally {
    $env:DATABASE_URL = $previousDatabaseUrl
    Pop-Location
}
