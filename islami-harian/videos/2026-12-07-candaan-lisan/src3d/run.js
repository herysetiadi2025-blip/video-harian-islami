const {chromium}=require('playwright'); const {spawn}=require('child_process'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const pg=await b.newPage({viewport:{width:1080,height:1920}});
 pg.on('pageerror',e=>console.log('PAGEERR',e.message)); pg.on('console',m=>{if(m.type()==='error')console.log('console',m.text())});
 await pg.goto(process.env.URL||'http://127.0.0.1:8786/index.html'); await pg.waitForFunction('window.ready',null,{timeout:60000});
 const mode=process.argv[2];
 if(mode==='stills'){ const ts=process.argv[3].split(',').map(Number);
   for(const t of ts){ await pg.evaluate(t=>window.renderAt(t),t); await pg.screenshot({path:(process.env.PFX||'/tmp/hb/chars/still_')+t+'.png'}); } }
 else { const N=+process.argv[3], out=process.argv[4];
   const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','png','-framerate',process.env.FPS||'30','-i','-','-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p',out]);
   const t0=Date.now();
   for(let i=0;i<N;i++){ await pg.evaluate(t=>window.renderAt(t),i/(+process.env.FPS||30)); ff.stdin.write(await pg.screenshot({type:'png'})); }
   ff.stdin.end(); await new Promise(r=>ff.on('close',r)); console.log('sec/frame',(Date.now()-t0)/1000/N); }
 await b.close();})();
