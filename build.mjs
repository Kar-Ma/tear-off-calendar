import {build} from 'esbuild';import fs from 'node:fs';
fs.mkdirSync('dist',{recursive:true});
let source=fs.readFileSync('src/app.js','utf8');source='(async()=>{\n'+source.replace(/^import .*\n/gm,'')+'\n})().catch(e=>{console.error(e);document.querySelector("#status").textContent="The calendar could not start: "+e.message});';
const imports=fs.readFileSync('src/app.js','utf8').match(/^import .*$/gm).join('\n');
await build({stdin:{contents:imports+'\n'+source,resolveDir:process.cwd()+'/src',loader:'js'},bundle:true,outfile:'dist/app.js',format:'iife',target:'safari16',minify:false});
fs.copyFileSync('src/index.html','dist/index.html');fs.copyFileSync('src/style.css','dist/style.css');for(const f of fs.readdirSync('assets'))fs.copyFileSync('assets/'+f,'dist/'+f);
console.log('Built offline renderer in dist/');
