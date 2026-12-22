# Launch OrganiQ Vita (Smart Organic Farming) Backend and Frontend in separate PowerShell windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Memulai Backend FastAPI di http://127.0.0.1:8000 ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

Start-Sleep -Seconds 2

Write-Host "Memulai Frontend Vite di http://localhost:5173 ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Selesai. Buka browser di http://localhost:5173"
