@echo off
setlocal
cd /d "%~dp0"
if not exist "OE5GTE_MORSE_TRAINER.exe" goto build
if not exist ".build-v1.8" goto build
goto run
:build
call "%~dp0EXE_ERSTELLEN.cmd" quiet
if errorlevel 1 goto fallback
:run
start "" "%~dp0OE5GTE_MORSE_TRAINER.exe"
exit /b 0
:fallback
echo Die Windows-EXE konnte nicht erstellt werden.
echo Oeffne die vollstaendige Offline-Version ohne COM-Port.
start "" "%~dp0Trainer.html"
pause
exit /b 0
