import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ZipArchive, type ArchiverError } from 'archiver';

const ROOT_DIR = process.cwd();
const PORT = Number(process.env.PORT) || 3000;

const SAFE_ROOT_FILES = [
  'index.html',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'metadata.json',
  'server.ts',
] as const;

const SAFE_ROOT_DIRS = ['src', 'public', 'dist'] as const;

const APK_README_TEXT = `BHARAT VICE: RUGVED & VINOD — LOCAL RUN & ANDROID APK GUIDE
=============================================================

1. RUN THE WEB GAME LOCALLY
---------------------------
Requires Node.js 20+:
  npm install
  npm run dev
Then open http://localhost:3000 in your browser.

To create a production web build (dist/index.html + assets):
  npm run build
  npm start

2. BUILD AN ANDROID APK (CAPACITOR + ANDROID STUDIO)
----------------------------------------------------
Because this is a React + Three.js web game, compiling a signed .apk
requires Android Studio / Android SDK on your computer:

  npm install
  npm run build
  npm install @capacitor/core @capacitor/cli @capacitor/android
  npx cap init "Bharat Vice" "com.bharatvice.game" --web-dir=dist
  npx cap add android
  npx cap open android

In Android Studio: Build -> Build Bundle(s) / APK(s) -> Build APK(s).
`;

function buildLauncherHtml(originUrl: string): string {
  const safeOrigin = originUrl.startsWith('http://') || originUrl.startsWith('https://')
    ? originUrl
    : 'https://ais-pre-72m3wrvdrzn5obnaxdnp66-998352319300.asia-southeast1.run.app';
  const serializedUrl = JSON.stringify(safeOrigin);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bharat Vice: Rugved &amp; Vinod — Game Launcher</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #090d14;
      color: #f4f6fa;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 480px;
      background: #0d1320;
      border: 1px solid #334155;
      border-radius: 16px;
      padding: 28px;
      box-shadow: 0 24px 48px rgba(0,0,0,0.6);
    }
    h1 { margin: 0 0 8px; font-size: 28px; color: #fbbf24; letter-spacing: 0.04em; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #cbd5e1; }
    .btn {
      display: inline-block;
      width: 100%;
      text-align: center;
      padding: 14px 18px;
      border-radius: 12px;
      background: #f59e0b;
      color: #090d14;
      font-weight: 800;
      text-decoration: none;
      font-size: 15px;
    }
    .note { margin-top: 14px; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <h1>BHARAT VICE</h1>
    <p>Launch Bharat Vice: Rugved &amp; Vinod in your browser or add it to your Android Home screen for fullscreen play.</p>
    <a id="launchLink" class="btn" href="#">Play Bharat Vice Now</a>
    <div class="note">For offline files &amp; full source code, use the Game ZIP export inside Settings.</div>
  </div>
  <script>
    (function () {
      var target = ${serializedUrl};
      var el = document.getElementById('launchLink');
      if (el) el.setAttribute('href', target);
    })();
  </script>
</body>
</html>
`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/download-zip', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="bharat-vice-game.zip"');
    res.setHeader('Cache-Control', 'no-store');

    const archive = new ZipArchive({ zlib: { level: 5 } });

    archive.on('error', (err: ArchiverError) => {
      console.error('ZIP archive error:', err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to create game archive.' });
      } else {
        res.end();
      }
    });

    archive.pipe(res);

    for (const fileName of SAFE_ROOT_FILES) {
      const fullPath = path.resolve(ROOT_DIR, fileName);
      if (fullPath.startsWith(ROOT_DIR + path.sep) && fs.existsSync(fullPath)) {
        archive.file(fullPath, { name: fileName });
      }
    }

    for (const dirName of SAFE_ROOT_DIRS) {
      const fullDir = path.resolve(ROOT_DIR, dirName);
      if (fullDir.startsWith(ROOT_DIR + path.sep) && fs.existsSync(fullDir)) {
        archive.directory(fullDir, dirName);
      }
    }

    archive.append(APK_README_TEXT, { name: 'HOW-TO-RUN-AND-MAKE-APK.txt' });
    void archive.finalize();
  });

  app.get('/api/download-html', (req, res) => {
    const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    const validProto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
    const validHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : '';
    const origin = validHost ? `${validProto}://${validHost}` : '';
    const html = buildLauncherHtml(origin);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bharat-vice.html"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
  });

  const distDir = path.resolve(ROOT_DIR, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distIndex);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bharat Vice server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
