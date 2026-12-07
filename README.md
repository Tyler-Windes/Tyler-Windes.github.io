# Tyler Windes Portfolio

[Open the portfolio](https://tyler-windes.com/). Read how a founder implemented a destination rule at checkout and how a consultant built an index users could search. A fictional receiving file and three technical case studies provide independent work samples.

## Preview and validate

Use Node.js 24 from the repository root. No Node packages are required.

```powershell
npm run build
npm run validate
npm run validate:publication
npm run dev
```

Open http://127.0.0.1:4173/ and check a missing nested route, such as http://127.0.0.1:4173/missing/nested/. The recovery page links back to the homepage and intake case.

For regression tests, choose writable, separate folders for local test fixtures and evidence:

```powershell
$verificationRoot = Join-Path (Split-Path -Parent (Get-Location).Path) 'portfolio-validation'
$env:PORTFOLIO_FIXTURE_ROOT = Join-Path $verificationRoot 'fixtures'
$env:PORTFOLIO_TEST_EVIDENCE = Join-Path $verificationRoot 'evidence'
$env:PORTFOLIO_TEST_ROOT = Join-Path $verificationRoot 'entrypoint'
New-Item -ItemType Directory -Path $env:PORTFOLIO_TEST_ROOT -Force
Get-ChildItem -Force | Where-Object Name -NotIn '.git','dist','validation','node_modules' | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $env:PORTFOLIO_TEST_ROOT -Recurse
}
npm test
```

The search uses local scripts and seven fictional records. A transcript and source links are also available without scripts. The site preserves the original evidence downloads alongside the case explanations.
