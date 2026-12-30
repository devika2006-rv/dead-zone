Add-Type -AssemblyName System.Speech
$base = "C:\Users\devika r\.gemini\antigravity\scratch\dead-zone\public\audio"
New-Item -ItemType Directory -Force -Path "$base\characters", "$base\companions" | Out-Null

function SynthLine($voiceName, $rate, $outFile, $text) {
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $synth.SelectVoice($voiceName)
  $synth.Rate = $rate
  $synth.Volume = 95
  $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $synth.SetOutputToWaveFile($outFile, $fmt)
  $synth.Speak($text)
  $synth.Dispose()
}

# 6 Playable Character Intros (exact names)
SynthLine "Microsoft David Desktop" -2 "$base\characters\gladson_intro.wav" "Gladson Blackthorn. I sealed this perimeter once. Tonight I walk back through those doors and finish the truth."
SynthLine "Microsoft David Desktop"  0 "$base\characters\emmanuel_intro.wav" "Emmanuel Voss. Every tower in this valley is dead, except one signal still pulsing from St. Jude's roof."
SynthLine "Microsoft David Desktop" -1 "$base\characters\jagan_intro.wav" "Jagan Cross. Concrete rots, rust spreads, and doors jam. Give me a crowbar and stay clear of the swing."
SynthLine "Microsoft Zira Desktop"   1 "$base\characters\ashley_intro.wav" "Ashley Graves. Keep your light tight, watch every shadow, and never believe what an official sign says."
SynthLine "Microsoft Zira Desktop"  -1 "$base\characters\archana_intro.wav" "Archana Sterling. Somebody tried to bury fifty years of medical records inside this wing. I came to read every page."
SynthLine "Microsoft David Desktop"  2 "$base\characters\karthik_intro.wav" "Karthik Stone. I stay fast, stay low, and know every shortcut from the Pharmacy to the main road. Stay sharp."

# Companion Contextual Callouts
SynthLine "Microsoft David Desktop"  0 "$base\companions\warn_zombie.wav" "Movement ahead. Keep your light steady and watch the corridor."
SynthLine "Microsoft David Desktop" -1 "$base\companions\warn_boss.wav" "Stay back! That one is armored. Aim for the head!"
SynthLine "Microsoft Zira Desktop"   0 "$base\companions\ack_follow.wav" "Right behind you. Let's stay together."
SynthLine "Microsoft David Desktop" -1 "$base\companions\ack_stay.wav" "Holding position here. Call when it's clear."
SynthLine "Microsoft Zira Desktop"   1 "$base\companions\need_medkit.wav" "I'm bleeding out. Do we have a bandage?"

Write-Host "Generated all English character & companion voice WAV assets!"
