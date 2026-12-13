# Optional authoring tool. The app plays the checked-in clips on every platform.
# Run with Windows PowerShell, installed English desktop voices, and ffmpeg on PATH.
param([switch]$MissingOnly)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$root = Split-Path -Parent $PSScriptRoot
$openings = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'lib/pack-openings.json') | ConvertFrom-Json
$folder = Join-Path $root 'public/audio/openings'
[IO.Directory]::CreateDirectory($folder) | Out-Null
$voicing = @{
  'am-i-the-asshole' = @('Female', 0, 1.0)
  'who-booked-these-guests' = @('Female', 1, 0.94)
  'bad-joke-hotline' = @('Male', -1, 0.96)
  'the-2am-line' = @('Female', 0, 1.04)
}
foreach ($entry in $openings.PSObject.Properties) {
  $voice, $rate, $pitch = $voicing[$entry.Name]
  foreach ($clip in (@($entry.Value) + @($entry.Value.choices))) {
    if (!$clip) { continue }
    $output = Join-Path $folder ([IO.Path]::GetFileName($clip.src))
    if ($MissingOnly -and (Test-Path -LiteralPath $output)) { continue }
    $wav = Join-Path ([IO.Path]::GetTempPath()) ("pack-opening-" + [guid]::NewGuid() + ".wav")
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try {
      $synth.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]$voice)
      $synth.Rate = $rate
      $synth.SetOutputToWaveFile($wav)
      $synth.Speak(($clip.transcript + $clip.reply))
      $synth.SetOutputToNull()
      $factor = $pitch.ToString([Globalization.CultureInfo]::InvariantCulture)
      & ffmpeg -nostdin -hide_banner -loglevel error -y -i $wav -af "aresample=44100,asetrate=44100*$factor,aresample=44100,highpass=f=90,lowpass=f=7200,loudnorm=I=-18:TP=-2:LRA=7" -ar 44100 -ac 1 -codec:a libmp3lame -b:a 80k $output
      if ($LASTEXITCODE -ne 0) { throw "Could not encode $output" }
    } finally {
      $synth.Dispose()
      if ([IO.File]::Exists($wav)) { [IO.File]::Delete($wav) }
    }
  }
}
