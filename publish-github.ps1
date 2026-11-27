[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Command failed with exit code $LASTEXITCODE."
    }
}

Push-Location -LiteralPath $PSScriptRoot
try {
    $account = Invoke-Checked gh @('api', '--hostname', 'github.com', 'user') |
        Out-String | ConvertFrom-Json
    $owner = 'Getnetsh'
    if ($account.login -ine $owner) {
        throw "GitHub must be signed in as $owner to publish this repository."
    }

    $slug = "$owner/sholit-technologies"
    $url = "https://github.com/$slug"
    $branch = Invoke-Checked git @('symbolic-ref', '--short', 'HEAD')
    if ($branch -ne 'main') {
        throw "Run this script from the main branch."
    }

    $remotes = @(Invoke-Checked git @('remote'))
    if ($remotes -contains 'origin') {
        $fetchUrls = @(Invoke-Checked git @('remote', 'get-url', '--all', 'origin'))
        $pushUrls = @(Invoke-Checked git @('remote', 'get-url', '--push', '--all', 'origin'))
        if ($fetchUrls.Count -ne 1 -or $pushUrls.Count -ne 1 -or
            $fetchUrls[0] -ne "$url.git" -or $pushUrls[0] -ne "$url.git") {
            throw "The existing origin does not point exclusively to $url.git."
        }
    }

    $email = "$($account.id)+$owner@users.noreply.github.com"
    Invoke-Checked git @('config', '--local', 'user.name', 'GetnetSh')
    Invoke-Checked git @('config', '--local', 'user.email', $email)
    Invoke-Checked git @('config', '--local', 'credential.https://github.com.username', $owner)
    git config --local --replace-all credential.https://github.com.helper --% ""
    if ($LASTEXITCODE -ne 0) {
        throw "Could not reset GitHub credential helpers for this repository."
    }
    $credentialHelper = '!f() { if [ x$1 = xget ]; then token=$(gh auth token --hostname github.com --user Getnetsh) && printf username=Getnetsh\\npassword=%s\\n $token; fi; }; f'
    Invoke-Checked git @('config', '--local', '--add', 'credential.https://github.com.helper', $credentialHelper)

    git rev-parse --verify --quiet HEAD | Out-Null
    if ($LASTEXITCODE -ne 0) {
        if (Invoke-Checked git @('diff', '--cached', '--name-only')) {
            throw "Review and commit the existing staged changes before publishing."
        }

        $starterFiles = @(
            '.env.example', '.gitignore', 'README.md', 'publish-github.ps1',
            'docs/roadmap.md',
            'apps/api/app/main.py', 'apps/api/pytest.ini',
            'apps/api/requirements.txt', 'apps/api/requirements-dev.txt',
            'apps/api/tests/test_health.py',
            'apps/web/package.json', 'apps/web/tsconfig.json',
            'apps/web/src/app/layout.tsx', 'apps/web/src/app/page.tsx'
        )
        Invoke-Checked git (@('add', '--') + $starterFiles)
        Invoke-Checked git @('commit', '-m', 'Initialize Sholit Technologies monorepo')
    }

    if ($remotes -notcontains 'origin') {
        Invoke-Checked gh @('repo', 'create', $slug, '--public',
            '--description', 'Corporate platform for Sholit Technologies PLC',
            '--source', '.', '--remote', 'origin')
    }

    $visibility = Invoke-Checked gh @('repo', 'view', $url, '--json', 'visibility', '--jq', '.visibility')
    if ($visibility -ne 'PUBLIC') {
        throw "The GitHub repository is not public."
    }

    Invoke-Checked git @('push', '--set-upstream', 'origin', 'main')
    Write-Output $url
}
finally {
    Pop-Location
}
