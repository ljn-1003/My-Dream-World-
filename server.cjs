const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root=__dirname;
const port=Number(process.env.PORT||4173);
const publicFiles=new Set(['index.html','style.css','app.js','scene.js','journal.js','music.js','assets/dreamy-desk.png','assets/citrus-desk.png']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
http.createServer((req,res)=>{
 let pathname;
 try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end('Bad request');return;}
 let file;
 if(pathname==='/')file=path.join(root,'index.html');
 else if(publicFiles.has(pathname.slice(1)))file=path.join(root,pathname.slice(1));
 else if(['/vendor/three.module.js','/vendor/three.core.js'].includes(pathname))file=path.join(root,'node_modules/three/build',path.basename(pathname));
 else if(pathname.startsWith('/vendor/addons/')&&pathname.endsWith('.js')){const base=path.join(root,'node_modules/three/examples/jsm');const candidate=path.resolve(base,pathname.slice('/vendor/addons/'.length));if(candidate.startsWith(base+path.sep))file=candidate;}
 if(!file){res.writeHead(404);res.end('Not found');return;}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(err.code==='ENOENT'?404:500);res.end('Unable to load file');return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);});
}).listen(port,'127.0.0.1',()=>console.log(`Local: http://localhost:${port}`));
