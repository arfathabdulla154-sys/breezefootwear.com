param([int]$Port = 8080)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "BREEZE (breezefootwear.com local preview) running at $prefix" -ForegroundColor Yellow
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".xml"  = "application/xml; charset=utf-8"
  ".txt"  = "text/plain; charset=utf-8"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".png"  = "image/png"
  ".svg"  = "image/svg+xml"
  ".webp" = "image/webp"
  ".mp4"  = "video/mp4"
  ".ico"  = "image/x-icon"
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    $relPath = $reqPath.TrimStart("/").Replace("/", [IO.Path]::DirectorySeparatorChar)
    $fullPath = [IO.Path]::GetFullPath((Join-Path $root $relPath))
    $rootFull = [IO.Path]::GetFullPath($root)

    # Serve index.html cleanly for directory URLs like /craft-house/ or /footwear/products/
    if (Test-Path $fullPath -PathType Container) {
      $fullPath = Join-Path $fullPath "index.html"
    }

    if (-not $fullPath.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fullPath -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
      if ($ctx.Request.HttpMethod -ne "HEAD") {
        $bytes = [Text.Encoding]::UTF8.GetBytes("Not found")
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $ctx.Response.ContentLength64 = 0
      }
      $ctx.Response.Close()
      continue
    }

    $ext = [IO.Path]::GetExtension($fullPath).ToLowerInvariant()
    $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
    $ctx.Response.Headers.Add("Accept-Ranges", "bytes")
    if ($ext -eq ".html" -or $ext -eq ".js" -or $ext -eq ".css" -or $ext -eq ".xml") {
      $ctx.Response.Headers.Add("Cache-Control", "no-store")
    } else {
      $ctx.Response.Headers.Add("Cache-Control", "public, max-age=3600")
    }

    $fi = New-Object IO.FileInfo($fullPath)
    $total = $fi.Length
    $ctx.Response.ContentLength64 = $total
    if ($ctx.Request.HttpMethod -eq "HEAD") {
      $ctx.Response.Close()
      continue
    }

    $fs = [IO.File]::OpenRead($fullPath)
    try {
      $fs.CopyTo($ctx.Response.OutputStream)
    } catch {
      # Client aborted connection (e.g. tab closed or navigated away) — ignore safely
    } finally {
      $fs.Close()
      try { $ctx.Response.Close() } catch {}
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
