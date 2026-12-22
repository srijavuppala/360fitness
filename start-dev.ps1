# Starts the API and the app, each in its own window.
# The API window restarts the server by itself if it ever stops or crashes.
# Close both windows to stop everything.
$root = $PSScriptRoot

$api = @"
Set-Location '$root\apps\api'
while (`$true) {
  Write-Host 'Starting the 360 Fitness API on port 4000...' -ForegroundColor Green
  npm start
  Write-Host 'The API stopped. Restarting in 3 seconds (close this window to stop).' -ForegroundColor Yellow
  Start-Sleep -Seconds 3
}
"@
Start-Process powershell -ArgumentList '-NoExit', '-Command', $api

Set-Location "$root\apps\mobile"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\apps\mobile'; npm run web"
