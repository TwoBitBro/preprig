[Setup]
AppId={{8D6B5E2A-91C4-4F3B-A7E2-50A1B9C8D7E6}
AppName=Student OS
AppVersion=2.0.12
AppPublisher=Student OS
AppPublisherURL=https://sakaluosstudent.vercel.app
AppSupportURL=https://sakaluosstudent.vercel.app
DefaultDirName={localappdata}\Programs\Student OS
DefaultGroupName=Student OS
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=target\release\bundle\inno
OutputBaseFilename=StudentOS-Setup-v2.0.12
SetupIconFile=icons\icon.ico
UninstallDisplayIcon={app}\Student OS.exe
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
Source: "target\release\student-os-desktop.exe"; DestDir: "{app}"; DestName: "Student OS.exe"; Flags: ignoreversion
Source: "icons\icon.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\Student OS"; Filename: "{app}\Student OS.exe"; IconFilename: "{app}\icon.ico"
Name: "{group}\Uninstall Student OS"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Student OS"; Filename: "{app}\Student OS.exe"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Student OS.exe"; Description: "Launch Student OS"; Flags: nowait postinstall skipifsilent
