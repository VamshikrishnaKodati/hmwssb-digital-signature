// Test-only static host: compiled assets with the production CSP and same-origin API.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../client/dist');
const nginx = fs.readFileSync(path.resolve(__dirname, '../../client/nginx.conf'), 'utf8');
const csp = nginx.match(/add_header Content-Security-Policy "([^"]+)"/)[1];
const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.ico':'image/x-icon' };
http.createServer((req,res)=>{
  if(req.url.startsWith('/api/')) {
    const upstream=http.request({hostname:'127.0.0.1',port:Number(process.env.PORT||5002),path:req.url,method:req.method,headers:req.headers},reply=>{
      res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
    });
    upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);return;
  }
  let filename;
  try { filename=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname)); }
  catch {res.writeHead(400);res.end();return;}
  if(!filename.startsWith(root+path.sep)&&filename!==root){res.writeHead(403);res.end();return;}
  if(!fs.existsSync(filename)||!fs.statSync(filename).isFile())filename=path.join(root,'index.html');
  res.writeHead(200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
  fs.createReadStream(filename).pipe(res);
}).listen(Number(process.env.PREVIEW_PORT||5175),'127.0.0.1');
