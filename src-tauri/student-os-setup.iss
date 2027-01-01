[Setup]
AppId={{8D6B5E2A-91C4-4F3B-A7E2-50A1B9C8D7E6}
AppName=PrepRig
AppVersion=2.3.0
AppPublisher=PrepRig
AppPublisherURL=https://sakaluosstudent.vercel.app
AppSupportURL=https://sakaluosstudent.vercel.app
DefaultDirName={localappdata}\Programs\PrepRig
DefaultGroupName=PrepRig
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=target\release\bundle\inno
OutputBaseFilename=PrepRig-Setup-v2.3.0
SetupIconFile=icons\icon.ico
UninstallDisplayIcon={app}\PrepRig.exe
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional icons:"

[Files]
Source: "target\release\student-os-desktop.exe"; DestDir: "{app}"; DestName: "PrepRig.exe"; Flags: ignoreversion
Source: "icons\icon.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\PrepRig"; Filename: "{app}\PrepRig.exe"; IconFilename: "{app}\icon.ico"
Name: "{group}\Uninstall PrepRig"; Filename: "{uninstallexe}"
Name: "{autodesktop}\PrepRig"; Filename: "{app}\PrepRig.exe"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\PrepRig.exe"; Description: "Launch PrepRig"; Flags: nowait postinstall skipifsilent
