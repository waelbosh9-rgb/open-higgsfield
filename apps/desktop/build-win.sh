#!/bin/bash
# Makes the Windows installer on Linux. Needs makensis, node, npm and an unpacked electron-win32-x64 folder. Usage: build-win.sh <electron folder> <out.exe>
set -e; E=$(realpath "$1"); OUT=$(realpath -m "$2"); cd "$(dirname "$0")"; T=$(mktemp -d); cp -r "$E" $T/Sixteens; mv $T/Sixteens/electron.exe $T/Sixteens/Sixteens.exe; rm -f $T/Sixteens/resources/default_app.asar
mkdir -p $T/Sixteens/resources/app; cp package.json main.js icon.png $T/Sixteens/resources/app/; cp -r ../../public/beats $T/Sixteens/resources/app/studio; cp icon.ico $T/
(cd $T; npm init -y >/dev/null; npm i --silent resedit@2 >/dev/null; cat > r.mjs <<'J'
import * as R from "resedit"; import fs from "fs";
const f = "Sixteens/Sixteens.exe", exe = R.NtExecutable.from(fs.readFileSync(f)), res = R.NtExecutableResource.from(exe), ico = R.Data.IconFile.from(fs.readFileSync("icon.ico"));
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries)) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map((i) => i.data));
for (const v of R.Resource.VersionInfo.fromEntries(res.entries)) { for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { ProductName: "9HOP", FileDescription: "9HOP", InternalName: "Sixteens", OriginalFilename: "Sixteens.exe" }); v.outputToResourceEntries(res.entries); }
res.outputResource(exe); fs.writeFileSync(f, Buffer.from(exe.generate()));
J
node r.mjs)
cat > $T/s.nsi <<N
Unicode true
Name "9HOP"
OutFile "$OUT"
InstallDir "\$LOCALAPPDATA\\Programs\\Sixteens"
RequestExecutionLevel user
SetCompressor /SOLID zlib
Icon "$T/icon.ico"
UninstallIcon "$T/icon.ico"
Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section
  SetOutPath "\$INSTDIR"
  File /r "$T/Sixteens/*"
  WriteUninstaller "\$INSTDIR\\Uninstall Sixteens.exe"
  Delete "\$DESKTOP\\Sixteens.lnk"
  Delete "\$SMPROGRAMS\\Sixteens.lnk"
  CreateShortcut "\$DESKTOP\\9HOP.lnk" "\$INSTDIR\\Sixteens.exe"
  CreateShortcut "\$SMPROGRAMS\\9HOP.lnk" "\$INSTDIR\\Sixteens.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Sixteens" "DisplayName" "9HOP"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Sixteens" "DisplayIcon" "\$INSTDIR\\Sixteens.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Sixteens" "UninstallString" '"\$INSTDIR\\Uninstall Sixteens.exe"'
  Exec "\$INSTDIR\\Sixteens.exe"
SectionEnd
Section "Uninstall"
  Delete "\$DESKTOP\\9HOP.lnk"
  Delete "\$SMPROGRAMS\\9HOP.lnk"
  RMDir /r "\$INSTDIR\\resources"
  RMDir /r "\$INSTDIR\\locales"
$(cd $T/Sixteens; find . -maxdepth 1 -type f -printf '  Delete "$INSTDIR\\%f"\n')
  Delete "\$INSTDIR\\Uninstall Sixteens.exe"
  RMDir "\$INSTDIR"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Sixteens"
SectionEnd
N
makensis -V2 $T/s.nsi; rm -rf $T
