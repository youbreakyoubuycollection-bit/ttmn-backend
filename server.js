// TTMN independent development candidate. Do not deploy to production.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const fetch = require('node-fetch');
require('dotenv').config();
const app = express();
app.disable('x-powered-by');
app.use(express.json({limit:'64kb'}));
const licensePath = process.env.TTMN_LICENSE_FILE;
const secret = process.env.TTMN_SESSION_SECRET;
if (!licensePath || !secret || secret.length < 32) throw new Error('Configure private TTMN_LICENSE_FILE and TTMN_SESSION_SECRET (32+ characters).');
const publicDir = path.join(__dirname,'public');
app.use(express.static(publicDir));
app.get('/', (_,res)=>res.redirect('/buddy.html'));
app.get('/health',(_,res)=>res.send('TTMN backend is running.'));
const knowledgeDir = path.join(__dirname,'knowledge');
const SYSTEM_PROMPT = fs.readdirSync(knowledgeDir).filter(f=>f.endsWith('.txt')).map(f=>fs.readFileSync(path.join(knowledgeDir,f),'utf8')).join('\n\n');
function records(){return JSON.parse(fs.readFileSync(licensePath,'utf8'));}
function equal(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length && crypto.timingSafeEqual(x,y);}
function sign(s){return crypto.createHmac('sha256',secret).update(s).digest('base64url');}
function cookie(req){return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('ttmn_session='))?.slice(13);}
function session(req){try{const [body,sig,...extra]=(cookie(req)||'').split('.');if(extra.length||!body||!sig||!equal(sign(body),sig))return null;const p=JSON.parse(Buffer.from(body,'base64url'));const r=records()[p.client];if(p.exp<=Date.now()||!r||r.status!=='active'||r.keyHash!==p.keyHash)return null;return {client:p.client,role:r.role==='owner'?'owner':'client'};}catch{return null;}}
const cookieOptions={httpOnly:true,secure:true,sameSite:'strict',path:'/'};
const attempts=new Map();
function limit(req,res,next){const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);const k=req.ip;const v=attempts.get(k)||{count:0,until:now+60000};v.count++;attempts.set(k,v);if(v.count>10)return res.status(429).json({valid:false,reason:'try_later'});next();}
app.post('/verify-license',limit,(req,res)=>{try{const {client,license}=req.body||{};if(typeof client!=='string'||typeof license!=='string'||client.length>128||license.length>256)return res.status(400).json({valid:false});const id=client.trim().toLowerCase();const r=records()[id];const hash=crypto.createHash('sha256').update(license).digest('hex');if(!r||r.status!=='active'||!equal(r.keyHash,hash))return res.status(401).json({valid:false,reason:'invalid_credentials'});const body=Buffer.from(JSON.stringify({client:id,keyHash:hash,exp:Date.now()+8*3600000})).toString('base64url');res.cookie('ttmn_session',body+'.'+sign(body),{...cookieOptions,maxAge:8*3600000});return res.json({valid:true,role:r.role==='owner'?'owner':'client'});}catch{return res.status(503).json({valid:false,reason:'license_service_unavailable'});}});
app.get('/session',(req,res)=>{const s=session(req);res.status(s?200:401).json(s?{valid:true,...s}:{valid:false});});
app.post('/logout',(_,res)=>{res.clearCookie('ttmn_session',cookieOptions);res.json({ok:true});});
// Per-account AI protection: rolling 60-second window, one in-flight request.
const aiRequests = new Map();
const AI_WINDOW_MS = 60000;
const AI_MAX_REQUESTS = 10;
function acquireAI(client, now = Date.now()) {
  for (const [id, state] of aiRequests) {
    state.times = state.times.filter(t => now - t < AI_WINDOW_MS);
    if (!state.busy && !state.times.length) aiRequests.delete(id);
  }
  const state = aiRequests.get(client) || {times: [], busy: false};
  if (state.busy) return {retry: 1, error: 'ai_request_in_progress'};
  if (state.times.length >= AI_MAX_REQUESTS) return {retry: Math.max(1, Math.ceil((state.times[0] + AI_WINDOW_MS - now) / 1000)), error: 'ai_rate_limit'};
  state.times.push(now);
  state.busy = true;
  aiRequests.set(client, state);
  return {release: () => { state.busy = false; }};
}
app.post('/ttmn',async(req,res)=>{const s=session(req);if(!s)return res.status(401).json({error:'authentication_required'});const {message,history}=req.body||{};if(typeof message!=='string'||!message.trim()||message.length>12000)return res.status(400).json({error:'invalid_message'});const prior=Array.isArray(history)?history.slice(-20):[];if(prior.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>12000))return res.status(400).json({error:'invalid_history'});const slot=acquireAI(s.client);if(!slot.release){res.set('Retry-After',String(slot.retry));return res.status(429).json({error:slot.error});}try{const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify({model:'gpt-4o-mini',temperature:0.4,messages:[{role:'system',content:SYSTEM_PROMPT},...prior.map(({role,content})=>({role,content})),{role:'user',content:message}]}),timeout:45000});if(!response.ok)throw Error('upstream');const data=await response.json();const reply=data?.choices?.[0]?.message?.content;if(typeof reply!=='string')throw Error('empty');res.json({reply});}catch{res.status(502).json({error:'assistant_unavailable'});}finally{slot.release();}});
app.listen(process.env.PORT||3000,()=>console.log('TTMN independent backend running'));
