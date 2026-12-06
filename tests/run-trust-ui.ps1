param([Parameter(Mandatory=$true)][string]$ProjectPath,[string]$Case=(Get-Date -Format 'yyyyMMddHHmmss'),[switch]$ExpectInvalidToast)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$profile=Join-Path $repo ('.runtime-tests/trust-ui-'+$Case)
$result=Join-Path $repo '.runtime-tests/env-trust-host-result.json'
if(Test-Path -LiteralPath $result){Remove-Item -LiteralPath $result}
New-Item -ItemType Directory -Force -Path (Join-Path $profile 'User') | Out-Null
[IO.File]::WriteAllText((Join-Path $profile 'User/settings.json'),'{"security.workspace.trust.startupPrompt":"always","accessibility.support":"on","python.useEnvironmentsExtension":true}')
$code=(Get-Command code.cmd).Source
$exe=Join-Path (Split-Path (Split-Path $code -Parent) -Parent) 'Code.exe'
$arguments=@('--new-window','--skip-welcome','--disable-extension=sqlfluff.vscode-sqlfluff',('--user-data-dir="'+$profile+'"'),('--extensionDevelopmentPath="'+$repo+'"'),('--extensionTestsPath="'+(Join-Path $repo 'tests/env-trust-host.js')+'"'),('"'+[IO.Path]::GetFullPath($ProjectPath)+'"'))
$proc=Start-Process -FilePath $exe -ArgumentList $arguments -WindowStyle Hidden -PassThru
Add-Type -AssemblyName UIAutomationClient
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class TrustWindow {public delegate bool Callback(IntPtr h,IntPtr p);[DllImport("user32.dll")]public static extern bool EnumWindows(Callback callback,IntPtr p);[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int command);public static void Show(uint target){EnumWindows((h,p)=>{uint id;GetWindowThreadProcessId(h,out id);if(id==target)ShowWindow(h,9);return true;},IntPtr.Zero);}}'
$deadline=[DateTime]::UtcNow.AddSeconds(35)
$invoked=$false
while([DateTime]::UtcNow -lt $deadline){
 [TrustWindow]::Show($proc.Id)
 $condition=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty,$proc.Id)
 $window=[System.Windows.Automation.AutomationElement]::RootElement.FindFirst([System.Windows.Automation.TreeScope]::Children,$condition)
 if($window){
  $nodes=$window.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  $buttons=@($nodes|Where-Object {($_.Current.Name -eq 'Trust' -or $_.Current.Name -like 'Yes, I trust*') -and $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button})
  if($buttons.Count -eq 1){$buttons[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke();$invoked=$true;break}
 }
 Start-Sleep -Milliseconds 500
}
if(!$invoked){throw 'Trust button was not found in isolated test window'}
$toastSeen=$false
$finish=[DateTime]::UtcNow.AddSeconds(25)
while(!$proc.HasExited -and [DateTime]::UtcNow -lt $finish){
 try {
  $window=[System.Windows.Automation.AutomationElement]::RootElement.FindFirst([System.Windows.Automation.TreeScope]::Children,$condition)
  if($window){
   $nodes=$window.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
   if(@($nodes|Where-Object {$_.Current.Name -like '*An Invalid Python interpreter*'}).Count){$toastSeen=$true}
  }
 } catch [System.Windows.Automation.ElementNotAvailableException] {}
 Start-Sleep -Milliseconds 500
}
if(!$proc.HasExited){throw 'Trust host test did not finish'}
@{case=$Case;invalidInterpreterToastSeen=$toastSeen}|ConvertTo-Json -Compress|Set-Content -LiteralPath (Join-Path $repo ('.runtime-tests/trust-ui-'+$Case+'-observation.json'))
Get-Content -LiteralPath $result
$logs=Get-ChildItem (Join-Path $profile 'logs') -Recurse -Filter 'Python.log'
foreach($log in $logs){Select-String -LiteralPath $log.FullName -Pattern 'No Python environment|Active interpreter'}

$state=Get-Content -LiteralPath $result -Raw|ConvertFrom-Json
if($state.status -ne 'passed' -or $state.initialTrusted -ne $false -or $state.trusted -ne $true){throw 'Trust transition was not verified'}
if($toastSeen -ne [bool]$ExpectInvalidToast){throw 'Unexpected invalid-interpreter notification state'}
Write-Output 'Verified real trust transition and notification state'
