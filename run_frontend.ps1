$ErrorActionPreference = "Stop"
if (-not (Test-Path ".env")) { Copy-Item .env.example .env }
npm ci
npm run dev
