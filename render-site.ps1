# Render the whole website: the NGO site first (it clears docs/), then the journal into docs/jeaph.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
python scripts/build_journal_network.py
quarto render
Push-Location jeaph
quarto render
Pop-Location
Write-Host "Done. Open docs/index.html or run: quarto preview"
