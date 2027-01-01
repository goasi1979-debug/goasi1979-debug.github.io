@echo off
setlocal DisableDelayedExpansion
title OE5GTE MORSE TRAINER - Installation
echo.
echo  OE5GTE MORSE TRAINER - Version 1.8
echo  Installation fuer das aktuelle Windows-Benutzerkonto
echo.
echo  Das Programm wird lokal installiert. Desktop- und Startmenue-Symbole
echo  werden erstellt. Es sind kein Internet und keine Administratorrechte noetig.
echo  Bitte aeltere Trainer-Versionen vorher im Infobereich beenden.
echo.
choice /C JN /N /M "Jetzt installieren? [J/N]: "
if errorlevel 2 exit /b 0
if not defined LOCALAPPDATA goto failed
set "OE5GTE_DEST=%LOCALAPPDATA%\Programs\OE5GTE_MORSE_TRAINER"
if not exist "%OE5GTE_DEST%" mkdir "%OE5GTE_DEST%"
if not exist "%OE5GTE_DEST%" goto failed
if /I "%~dp0"=="%OE5GTE_DEST%\" goto compile
echo Kopiere Programmdateien...
for %%F in (Trainer.html Trainer.cs Trainer.ico STARTEN.cmd EXE_ERSTELLEN.cmd INSTALLIEREN.cmd DEINSTALLIEREN.cmd ANLEITUNG.txt TESTSTATUS.txt SELBSTTEST.js SPRACH_TEST.js GUIDE-EN.txt GUIDE-ES.txt GUIDE-ZH.txt GUIDE-HI.txt GUIDE-AR.txt OE5GTE_MORSE_TRAINER_Bedienungsanleitung_v1.7.pdf) do (
    copy /Y "%~dp0%%F" "%OE5GTE_DEST%\%%F" >nul
    if errorlevel 1 goto failed
)
:compile
echo Erstelle Windows-Programm...
pushd "%OE5GTE_DEST%"
if errorlevel 1 goto failed
if exist ".build-v1.8" del /q ".build-v1.8"
call EXE_ERSTELLEN.cmd quiet
if errorlevel 1 goto offline
set "OE5GTE_TARGET=OE5GTE_MORSE_TRAINER.exe"
goto shortcuts
:offline
echo.
echo Der Windows-Compiler fehlt oder der Build ist fehlgeschlagen.
echo Die Offline-HTML wird installiert. COM-Port ist dann nicht verfuegbar.
set "OE5GTE_TARGET=Trainer.html"
:shortcuts
popd
echo Erstelle Desktop- und Startmenue-Verknuepfungen...
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $d=$env:OE5GTE_DEST; $ws=New-Object -ComObject WScript.Shell; $desktop=[Environment]::GetFolderPath('DesktopDirectory'); $programs=[Environment]::GetFolderPath('Programs'); if(-not $desktop -or -not $programs){throw 'Windows-Ordner nicht gefunden'}; $menu=Join-Path $programs 'OE5GTE MORSE TRAINER'; foreach($dir in @($desktop,$menu)){if(-not (Test-Path -LiteralPath $dir)){New-Item -ItemType Directory -Path $dir -Force | Out-Null}; $link=$ws.CreateShortcut((Join-Path $dir 'OE5GTE MORSE TRAINER.lnk')); $link.TargetPath=(Join-Path $d $env:OE5GTE_TARGET); $link.WorkingDirectory=$d; $link.IconLocation=((Join-Path $d 'Trainer.ico')+',0'); $link.Description='OE5GTE MORSE TRAINER - CW Offline'; $link.Save()}; $remove=$ws.CreateShortcut((Join-Path $menu 'OE5GTE MORSE TRAINER deinstallieren.lnk')); $remove.TargetPath=(Join-Path $d 'DEINSTALLIEREN.cmd'); $remove.WorkingDirectory=$d; $remove.IconLocation=((Join-Path $d 'Trainer.ico')+',0'); $remove.Description='Installierte Programmdaten und Symbole entfernen'; $remove.Save()"
if errorlevel 1 goto failed
echo.
echo  Installation abgeschlossen.
echo  Doppelklick auf das Desktop-Symbol "OE5GTE MORSE TRAINER".
echo  Programmordner: "%OE5GTE_DEST%"
if /I "%OE5GTE_TARGET%"=="Trainer.html" echo  Achtung: Offline-HTML ohne COM-Port wurde als Ziel eingerichtet.
echo.
choice /C JN /N /M "Trainer jetzt oeffnen? [J/N]: "
if errorlevel 2 exit /b 0
start "" "%OE5GTE_DEST%\%OE5GTE_TARGET%"
exit /b 0
:failed
echo.
echo Die Installation konnte nicht vollstaendig abgeschlossen werden.
echo Bitte eventuelle Fehlermeldung notieren und ggf. Trainer.html direkt oeffnen.
pause
exit /b 1
