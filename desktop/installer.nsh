; Runs at the end of every installation and update (electron-builder).
; The standard installer never makes a Start menu shortcut again when ZeroPy
; was installed before. Windows finds an app by its ID only through a
; shortcut: without one, the taskbar cannot pin ZeroPy (a black square).
!macro customInstall
  ${ifNot} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
  ${endIf}
  WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ; Tell Windows to look again: while the old version was removed, the
  ; shortcut pointed to nothing for some seconds.
  System::Call 'Shell32::SHChangeNotify(i 0x2, i 0x5, w "$newStartMenuLink", i 0)'
  System::Call 'Shell32::SHChangeNotify(i 0x2000, i 0x5, w "$newStartMenuLink", i 0)'
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend
