Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory release -Force | Out-Null
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
$samples=@{wake='Hey Jarvis';save='Mark calculator as favorite';favorites='Open favorites';sleep='Go to sleep';all='Hey Jarvis, open all tools';timer='Open timer';start='Start the timer';pause='Pause the timer';resume='Resume the timer';reset='Reset timer'}
foreach($id in $samples.Keys){
$s.SetOutputToWaveFile((Join-Path (Get-Location) "release\$id.wav"))
$s.Speak($samples[$id])
$s.SetOutputToNull()
}
$s.Dispose()
