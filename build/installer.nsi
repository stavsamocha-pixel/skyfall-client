; The Windows installer, made on Linux by build.cjs. It installs for the player alone, so Windows asks for no administrator.
Unicode true
!include LogicLib.nsh
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Skyfall"
Name "Skyfall"
OutFile "${OUT}"
Icon "${ICO}"
UninstallIcon "${ICO}"
RequestExecutionLevel user
SetCompressor zlib
; Always this folder: installing replaces everything in it.
InstallDir "$LOCALAPPDATA\Programs\Skyfall"
BrandingText "Skyfall ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Skyfall"
VIAddVersionKey "FileDescription" "Skyfall installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Stav Samocha"
AutoCloseWindow true
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section
  SetShellVarContext current
  ; First everything beside the old version, then the two change places: if the computer stops half-way, the old one is still there.
  RMDir /r "$LOCALAPPDATA\Programs\Skyfall.new"
  SetOutPath "$LOCALAPPDATA\Programs\Skyfall.new"
  File /r "${APP}/*"
  SetOutPath "$LOCALAPPDATA\Programs"
  nsExec::Exec 'taskkill /F /IM Skyfall.exe'
  Pop $0
  StrCpy $1 0
  ${Do}
    Sleep 500
    RMDir /r "$LOCALAPPDATA\Programs\Skyfall"
    ClearErrors
    Rename "$LOCALAPPDATA\Programs\Skyfall.new" "$LOCALAPPDATA\Programs\Skyfall"
    ${IfNot} ${Errors}
      ${ExitDo}
    ${EndIf}
    IntOp $1 $1 + 1
  ${LoopUntil} $1 > 20
  ${If} $1 > 20
    MessageBox MB_OK "Skyfall could not be installed. Close it, then start this installer again." /SD IDOK
    Abort
  ${EndIf}
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall Skyfall.exe"
  CreateShortCut "$DESKTOP\Skyfall.lnk" "$INSTDIR\Skyfall.exe"
  CreateShortCut "$SMPROGRAMS\Skyfall.lnk" "$INSTDIR\Skyfall.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Skyfall"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Stav Samocha"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Skyfall.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall Skyfall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${IfNot} ${Silent}
    Exec '"$INSTDIR\Skyfall.exe"'
  ${EndIf}
SectionEnd

; The folder is written out in full, never taken from where the uninstaller lies: it deletes everything in it.
Section "Uninstall"
  SetShellVarContext current
  nsExec::Exec 'taskkill /F /IM Skyfall.exe'
  Pop $0
  Sleep 500
  Delete "$DESKTOP\Skyfall.lnk"
  Delete "$SMPROGRAMS\Skyfall.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Skyfall"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
