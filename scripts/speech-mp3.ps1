function Write-SpeechMp3([byte[]]$bytes, [string]$path) {
    if ($bytes.Length -lt 1000) { throw "Empty speech output: $path" }
    $encoder = (Get-Command ffmpeg -CommandType Application -ErrorAction Stop).Source
    $wave = [System.IO.Path]::GetTempFileName()
    $mp3 = "$path.$([guid]::NewGuid()).tmp"
    try {
        [System.IO.File]::WriteAllBytes($wave, $bytes)
        & $encoder -nostdin -hide_banner -loglevel error -i $wave -map_metadata -1 -c:a libmp3lame -q:a 2 -f mp3 $mp3
        if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $mp3)) { throw "MP3 encoding failed: $path" }
        Move-Item -LiteralPath $mp3 -Destination $path -Force
    } finally {
        Remove-Item -LiteralPath $wave, $mp3 -ErrorAction SilentlyContinue
    }
}
