@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo Der Windows .NET Framework Compiler wurde nicht gefunden.
  echo Sie koennen Trainer.html direkt in Edge oder Chrome oeffnen.
  echo Fuer COM-Port-Unterstuetzung wird der Compiler benoetigt.
  if /i not "%~1"=="quiet" pause
  exit /b 1
)
"%CSC%" /nologo /codepage:65001 /target:winexe /platform:anycpu /optimize+ /out:"OE5GTE_MORSE_TRAINER.exe" /r:System.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /win32icon:Trainer.ico /resource:Trainer.html,Trainer.html Trainer.cs
if errorlevel 1 (
  echo Die EXE konnte nicht erstellt werden.
  if /i not "%~1"=="quiet" pause
  exit /b 1
)
> ".build-v1.8" echo 1.8
echo OE5GTE MORSE TRAINER Version 1.8 wurde erstellt.
if /i not "%~1"=="quiet" pause
