import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {handleTacticsOrder} from './tactics-order.mjs';
const PORT=Number(process.env.PORT||3000), HOST=process.env.HOST||'0.0.0.0';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.task':'application/octet-stream'};
const allowedOrigins=(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function cors(req,res){
 const origin=req.headers.origin;
 if(origin){
  if(allowedOrigins.length&& !allowedOrigins.includes(origin) && origin!==('http://'+req.headers.host)&&origin!==('https://'+req.headers.host))return false;
  res.setHeader('Access-Control-Allow-Origin',allowedOrigins.length?origin:'*');
  res.setHeader('Vary','Origin');
 }
 res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
 res.setHeader('Access-Control-Allow-Headers','Content-Type');
 return true;
}
export const server=http.createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path.startsWith('/api/')){
   if(!cors(req,res))return json(res,403,{error:'허용되지 않은 사이트입니다.'});
   if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
   if(req.method==='GET'&&path==='/api/health')return json(res,200,{ok:true,games:['room-battle','tactics-order']});
   // 게임별 API를 여기서 등록합니다. 공통 방 코드가 아니라 게임별 엔진이 방을 관리합니다.
   const match=path.match(/^\/api\/tactics-order\/([a-z-]+)$/);
   if(match)return await handleTacticsOrder(req,res,match[1]);
   return json(res,404,{error:'API를 찾을 수 없습니다.'});
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'허용되지 않는 요청입니다.'});
  // 공개 폴더만 제공하고 서버 코드, 환경 파일, 테스트 등은 제공하지 않습니다.
  const rel=path==='/'?'index.html':path.slice(1);
  if(rel!=='index.html'&&!/^(html|css|js|img|public)\/[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/.test(rel))return json(res,404,{error:'찾을 수 없습니다.'});
  const type=types[extname(rel)];if(!type)return json(res,404,{error:'찾을 수 없습니다.'});
  let content;try{content=await readFile(root+rel);}catch{return json(res,404,{error:'찾을 수 없습니다.'});}
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:content);
 }catch(e){console.error(e);if(!res.headersSent)json(res,500,{error:'서버 오류가 발생했습니다.'});}
});
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(PORT,HOST,()=>console.log('GAME ROOM — http://localhost:'+PORT));
