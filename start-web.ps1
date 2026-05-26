$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:MODEL_ENDPOINT = "http://127.0.0.1:8080/humanize"
$node = "C:\Users\ASUS\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
& $node "$PSScriptRoot\server.js"
