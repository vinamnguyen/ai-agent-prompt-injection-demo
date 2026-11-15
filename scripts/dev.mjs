import http from 'node:http';
import worker from '../worker/techzone.js';
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{try{const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>25000){res.writeHead(413);res.end('Request too large');return;}chunks.push(c);}const r=await worker.fetch(new Request('http://127.0.0.1:'+port+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),process.env);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(500);res.end('Server error');}}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port));
