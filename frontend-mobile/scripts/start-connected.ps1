# Use this only with the isolated checkout runner.
$env:EXPO_PUBLIC_ZESTFLOW_BACKEND_URL = 'http://localhost:8173'
Set-Location (Split-Path -Parent $PSScriptRoot)
node node_modules/expo/bin/cli start --web --localhost --port 8081
