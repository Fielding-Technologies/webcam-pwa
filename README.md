# CamGroups - Mobile-First PWA Webcam Grouper

A simple Progressive Web App that lets you create custom groups of webcams with your own names and descriptions. Under each group you can:

- Add any public or custom webcam URL
- Browse a list of publicly available cams (curated MJPEG + live traffic/HLS streams from public datasets)
- View them in a mobile-friendly player (supports MJPEG, HLS via hls.js, YouTube embeds, and generic iframes)

## Features

- Mobile-first responsive design
- Groups with customizable name + description
- Add custom URLs (auto-detect type or choose manually)
- Browse & search public webcams (loads from Live-Environment-Streams GeoJSON + curated list)
- Local storage only (your data stays on your device)
- Installable PWA (add to home screen)
- Offline app shell

## How to run

### Option 1: Local static server (recommended for PWA features)

```bash
# From this folder
npx serve .
# or
python3 -m http.server 8080
```

Then open http://localhost:8080 on your phone (or use a tunnel) and "Add to Home Screen".

### Option 2: Host anywhere

Upload the entire folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages, etc.). HTTPS is required for full PWA install.

## Usage

1. Create a group (e.g. "Idaho Views", "Traffic Cams", "Beaches")
2. Open the group → **Add Webcam**
3. Either paste a URL (MJPEG, .m3u8, YouTube link, etc.) or switch to **Browse Public**
4. Tap a cam to view it full-screen

## Adding your own public list

Edit the `CURATED_PUBLIC` array in `app.js` or extend the fetch logic.

## Notes / Limitations

- Many public webcams block hotlinking or require CORS proxies. MJPEG usually works directly in `<img>`. HLS may need the stream to allow CORS.
- Some traffic cams go offline or change URLs.
- This is a client-only app. No backend, no accounts.
- For production, you may want to proxy streams or use a service that normalizes them.

Enjoy grouping the world's public cams!
