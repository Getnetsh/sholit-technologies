[CmdletBinding()]
param(
    [uri]$Website = 'http://localhost:3000',
    [uri]$Api = 'http://127.0.0.1:8000',
    [switch]$SubmitExamples
)

$ErrorActionPreference = 'Stop'
if ($SubmitExamples -and -not $Api.IsLoopback) {
    throw 'Example submissions are only allowed against a local API.'
}

function Test-Page {
    param([uri]$Base, [string]$Path, [string]$Expected)

    $address = [uri]::new($Base, $Path)
    try {
        $response = Invoke-WebRequest -Uri $address -TimeoutSec 15 -UseBasicParsing
    }
    catch {
        throw "Could not check $address. Confirm the service is running in your other terminal. $($_.Exception.Message)"
    }
    if ($response.StatusCode -ne 200) {
        throw "Expected HTTP 200 from $address, got $($response.StatusCode)."
    }
    # React can put a comment between adjacent text nodes in server-rendered HTML.
    $content = $response.Content -replace '<!--(?:\s|!)*-->', ''
    if ($content -notmatch [regex]::Escape($Expected)) {
        throw "HTTP 200 from $address, but the response did not contain '$Expected'."
    }
    Write-Host "OK $address"
}

Test-Page $Api '/health' '"ok"'
Test-Page $Api '/ready' '"ready"'
Test-Page $Api '/api/v1/content/careers' '"items"'
Test-Page $Website '/' 'Engineering the'
Test-Page $Website '/services' 'Comprehensive Technology Services'
Test-Page $Website '/services/custom-software' 'Custom software'
Test-Page $Website '/am' 'lang="am"'
Test-Page $Website '/contact' 'Send Message'
Test-Page $Website '/request-a-project' 'Request a Project'
Test-Page $Website '/careers' 'Search careers'
Test-Page $Website '/assistant' 'Sholit Assistant'
Test-Page $Website '/projects' 'Concept portfolio'
Test-Page $Website '/insights/guides/practical-cicd' 'CI/CD'
$siteMap = Invoke-WebRequest -Uri ([uri]::new($Website, "/sitemap.xml")) -UseBasicParsing -TimeoutSec 15
if ($siteMap.Content -match '<loc>' -and $siteMap.Content -notmatch '/insights/guides/practical-cicd</loc>') {
    throw 'The sitemap is missing the CI/CD guide.'
}

if ($SubmitExamples) {
    $examples = [ordered]@{
        '/api/v1/contact' = @{
            subject = '[Smoke test] Contact form'
            message = 'This is an automated local test and requires no response.'
        }
        '/api/v1/project-inquiries' = @{
            project_type = '[Smoke test] Project inquiry'
            requirements = 'This is an automated local test and requires no response.'
        }
    }
    foreach ($example in $examples.GetEnumerator()) {
        $data = @{ name = 'Sholit Smoke Test'; email = 'smoke-test@example.com'; consent = $true } + $example.Value
        $address = [uri]::new($Api, $example.Key)
        $response = Invoke-WebRequest -Uri $address -Method Post -ContentType 'application/json' -Body ($data | ConvertTo-Json -Compress) -TimeoutSec 15 -UseBasicParsing
        $reference = [guid]::Empty
        $result = $response.Content | ConvertFrom-Json
        if ($response.StatusCode -ne 201 -or -not [guid]::TryParse($result.reference, [ref]$reference) -or $reference -eq [guid]::Empty) {
            throw "Expected a saved inquiry reference from $address."
        }
        Write-Host "OK POST $address ($reference)"
    }
}
