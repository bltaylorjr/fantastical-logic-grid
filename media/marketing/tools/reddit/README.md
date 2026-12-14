# r/TheLogicGrid banner and icon

| File | Size | Upload at |
| --- | --- | --- |
| `media/marketing/reddit-banner-1920x384.png` | 1920 x 384 | Mod tools > Community appearance > Banner |
| `media/marketing/reddit-icon-512.png` | 512 x 512 | Mod tools > Community appearance > Avatar (shown as a circle) |

`banner.html` and `icon.html` are the sources. They use the built fonts in
`dist/web/fonts`, so run `npm run build` first. Re-render them with headless
Edge (Windows PowerShell, from the repo root):

```
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; $t = (Resolve-Path media/marketing/tools/reddit).Path -replace '\\','/'
& $edge --headless=new --hide-scrollbars --virtual-time-budget=3000 --window-size=1920,384 --screenshot="$PWD\media\marketing\reddit-banner-1920x384.png" "file:///$t/banner.html"
& $edge --headless=new --hide-scrollbars --window-size=512,512 --screenshot="$PWD\media\marketing\reddit-icon-512.png" "file:///$t/icon.html"
```

Reddit crops the banner's top and bottom on desktop and its sides on phones,
so the logo, title and tiles stay in the middle band.
