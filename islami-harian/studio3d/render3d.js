// Usage: node render3d.js <job.json> <out_dir> [times]   (needs NODE_PATH=$(npm root -g) for playwright)
// Renders every frame of the job to out_dir/f_00000.jpg (+ f_00000b.jpg half a frame later while the camera moves).
// With [times] = "1.0,2.5" renders only those stills to out_dir/still_<t>.png.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = __dirname;
(async () => {
  const [job, out, times] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  let err = null; pg.on('pageerror', e => { err = e; console.error('PAGEERR', e.message); });
  pg.on('console', m => { if (m.type() === 'error') console.error('console', m.text()); });
  await pg.route('http://studio3d/**', r => {
    const u = new URL(r.request().url()); const f = u.pathname === '/job.json' ? path.resolve(job) : path.join(ROOT, u.pathname);
    const type = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/json';
    r.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  await pg.goto('http://studio3d/index.html?job=job.json');
  await pg.waitForFunction('window.ready || window.__err', null, { timeout: 120000 }).catch(e => { throw err || e; });
  if (err) throw err;
  const J = JSON.parse(fs.readFileSync(job)); const fps = J.fps || 30;
  if (times) {
    for (const t of times.split(',').map(Number)) { await pg.evaluate(t => window.renderAt(t), t); await pg.screenshot({ path: `${out}/still_${t}.png` }); }
  } else {
    const N = Math.round(J.dur * fps); const t0 = Date.now();
    for (let i = 0; i < N; i++) {
      const t = i / fps;
      await pg.evaluate(t => window.renderAt(t), t);
      fs.writeFileSync(`${out}/f_${String(i).padStart(5, '0')}.jpg`, await pg.screenshot({ type: 'jpeg', quality: 93 }));
      if (await pg.evaluate(t => window.moving(t), t)) {
        await pg.evaluate(t => window.renderAt(t), t + 0.5 / fps);
        fs.writeFileSync(`${out}/f_${String(i).padStart(5, '0')}b.jpg`, await pg.screenshot({ type: 'jpeg', quality: 93 }));
      }
      if (i % 150 === 0) console.log(`3d frame ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
