// Build the demo site and serve it on this computer, to compare the designs.
// Demo mode loads sample data and never connects a real account.
//   node scripts/preview-designs.mjs            build, then serve
//   node scripts/preview-designs.mjs --serve    serve the last build
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('../',import.meta.url));
if(!process.argv.includes('--serve')){
 const built=spawnSync(process.execPath,[path.join(repo,'scripts/build-github-pages.mjs')],{cwd:repo,stdio:'inherit'});
 if(built.status!==0)process.exit(built.status??1);
}
const base='/Study_Website/',root=path.join(repo,'dist-pages'),port=Number(process.env.PORT||4178);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(!url.pathname.startsWith(base)){res.writeHead(302,{location:base+'study-planner/'}).end();return;}
  let file=path.resolve(root,decodeURIComponent(url.pathname.slice(base.length)));
  if(file!==root&&!file.startsWith(root+path.sep))throw Error('Outside build');
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  res.setHeader('content-type',mime[path.extname(file)]??'application/octet-stream');res.setHeader('cache-control','no-store');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>{
 console.log('\nOpen one of these (the design can also be changed in Settings):');
 for(const design of ['classic','next','day','subjects'])console.log('  http://127.0.0.1:'+port+base+'study-planner/?design='+design);
});
