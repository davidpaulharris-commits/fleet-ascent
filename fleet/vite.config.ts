import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import type { Plugin } from 'vite';

// Multi-file build: download the big game script with a progress bar, then start it (the browser reuses the download from its cache).
function bootLoader(): Plugin {
  return {
    name: 'fa-boot-loader', apply: 'build',
    transformIndexHtml: { order: 'post', handler(html, ctx) {
      const m = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
      if (!m) return html;
      const file = m[1].replace(/^\.\//, '');
      const chunk = ctx.bundle?.[file];
      const size = chunk && 'code' in chunk ? Buffer.byteLength(chunk.code) : 15e6;
      const loader = `<script>window.__gate(function(){var src=${JSON.stringify(m[1])},size=${size},bar=document.getElementById('bootBar'),txt=document.getElementById('bootTxt');
function go(){var s=document.createElement('script');s.type='module';s.crossOrigin='anonymous';s.src=src;document.body.appendChild(s);if(bar)bar.style.width='100%';if(txt)txt.textContent='Starting…';}
function show(n,t){var f=Math.min(0.97,n/t);if(bar)bar.style.width=Math.max(3,Math.round(f*100))+'%';if(txt)txt.textContent='Loading… '+(n/1048576).toFixed(1)+' of '+(t/1048576).toFixed(1)+' MB';}
try{fetch(src,{mode:'cors',credentials:'same-origin'}).then(function(r){var t=+r.headers.get('content-length');if(!(t>size*0.9))t=size;if(!r.body||!r.body.getReader)return r.arrayBuffer().then(go);var rd=r.body.getReader(),n=0;function pump(){return rd.read().then(function(c){if(c.done){go();return;}n+=c.value.length;show(n,t);return pump();});}return pump();}).catch(go);}catch(e){go();}});</script>`;
      return html.replace(m[0], '').replace('</body>', loader + '\n</body>');
    } },
  };
}

// `npm run build`         -> normal multi-file build in dist/ (host anywhere, e.g. Netlify)
// `npm run build:single`  -> one self-contained dist-single/index.html (everything inlined)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [bootLoader()],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    chunkSizeWarningLimit: 3000,
  },
}));
