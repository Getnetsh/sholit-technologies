# Sholit owner checklist

## 1. Run the website and API

Start Docker Desktop and run this in PowerShell from your project folder. The first build downloads Python and Node dependencies.

```powershell
Set-Location -LiteralPath 'D:\Project-bus\sholit-software-websit'
docker compose up -d --build --wait
if ($LASTEXITCODE -ne 0) { throw 'Stack startup failed. Run docker compose logs --tail=100.' }
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local.ps1
```

Open [the homepage](http://localhost:3000). Submit fictional data through the [contact form](http://localhost:3000/contact) and the [project wizard](http://localhost:3000/request-a-project). Check that each displays a reference. Open [the API documentation](http://localhost:8000/docs) to inspect the endpoints.

To test the two API write paths from PowerShell, rerun the smoke script with `-SubmitExamples`. This stores two fictional records in the local database and may send staff alerts if email notifications are configured.

## 2. Publish the source under Getnetsh

From the same PowerShell window, switch to the existing Getnetsh account and confirm the repository points to the intended public origin. Review the staged file list before committing. Secrets belong in environment variables or ignored local environment files.

```powershell
gh auth switch --hostname github.com --user Getnetsh
if ($LASTEXITCODE -ne 0) { throw 'Sign in to GitHub as Getnetsh before continuing.' }
$account = gh api --hostname github.com user --jq .login
if ($LASTEXITCODE -ne 0 -or $account -ine 'Getnetsh') { throw 'Unexpected GitHub account.' }
$origin = @(git remote get-url --push --all origin)
if ($LASTEXITCODE -ne 0 -or $origin.Count -ne 1 -or $origin[0] -ine 'https://github.com/Getnetsh/sholit-technologies.git') {
    throw 'Unexpected GitHub push destination.'
}
git add -- .env.example .gitignore README.md .github apps docker-compose.yml docs scripts
git diff --cached --name-only
```

After reviewing the staged files, commit and push.

```powershell
git commit -m 'Build Sholit website, publishing, and inquiry workflows'
if ($LASTEXITCODE -eq 0) { git push origin main }
```

## 3. Connect the production services

| Account | Setup |
| --- | --- |
| Supabase | Provision PostgreSQL and Supabase Auth. Create staff accounts and assign roles using the [README](../README.md). |
| Render | Deploy the API. Set `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Apply Alembic migrations before starting the API. |
| Vercel | Deploy `apps/web` from GitHub. Set `SHOLIT_API_URL`, `SHOLIT_SITE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. |
| AI provider | Optional. Set `AI_PROVIDER=enabled`, `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` in Render's API environment. |

See the [deployment guide](deployment.md) for start commands and the checks to complete before collecting customer or applicant data. Verify the deployed site with fictional submissions, then upload the approved logo and publish verified company content.
