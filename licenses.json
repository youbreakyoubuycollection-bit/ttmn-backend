#!/usr/bin/env node
'use strict';
// Private operator CLI. Never place this file or registry in public/.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const hash = key => crypto.createHash('sha256').update(key).digest('hex');
const keygen = () => 'TTMN-' + crypto.randomBytes(32).toString('base64url');
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
function id(raw) {
  const value = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,127}$/.test(value) || ['constructor','prototype','__proto__'].includes(value)) throw Error('Invalid client ID');
  return value;
}
function main() {
  const [cmd,...args] = process.argv.slice(2);
  if (!cmd || cmd === 'help') { console.log('Commands: init | issue CLIENT [client|owner] | migrate LEGACY_JSON | activate CLIENT | revoke CLIENT | rotate CLIENT | list | rotate-activate CLIENT | role CLIENT client|owner'); return; }
  if (!process.env.TTMN_LICENSE_FILE) throw Error('Set TTMN_LICENSE_FILE to an absolute private registry path');
  const file = process.env.TTMN_LICENSE_FILE;
  if (!path.isAbsolute(file)) throw Error('Registry path must be absolute');
  const dir = fs.realpathSync(path.dirname(file));
  const target = path.join(dir,path.basename(file));
  if (dir.split(path.sep).includes('public') || dir.split(path.sep).includes('.git')) throw Error('Registry must be outside public and Git directories');
  const lock = target+'.lock';
  const fd = fs.openSync(lock,'wx',0o600);
  let temp;
  try {
    let db = Object.create(null);
    if (fs.existsSync(target)) {
      const stat = fs.lstatSync(target);
      if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077)) throw Error('Registry must be a private regular file (chmod 600)');
      const parsed = JSON.parse(fs.readFileSync(target,'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('Invalid registry');
      for (const [k,r] of Object.entries(parsed)) {
        if (id(k)!==k || !r || !/^[a-f0-9]{64}$/.test(r.keyHash) || !['active','inactive'].includes(r.status) || !['client','owner'].includes(r.role)) throw Error('Invalid registry record');
        db[k]=r;
      }
      if (cmd==='init') throw Error('Registry already exists');
    } else if (cmd!=='init') throw Error('Initialize registry first');
    const now = new Date().toISOString();
    let output;
    const role = v => { if (!['client','owner'].includes(v)) throw Error('Role must be client or owner'); return v; };
    const existing = raw => { const k=id(raw); if (!own(db,k)) throw Error('Unknown client'); return k; };
    switch(cmd) {
      case 'init': if(args.length) throw Error('Usage: init'); output='Registry initialized'; break;
      case 'list': if(args.length) throw Error('Usage: list'); console.log(JSON.stringify(Object.entries(db).map(([client,r])=>({client,status:r.status,role:r.role,created:r.created,updated:r.updated})),null,2)); return;
      case 'issue': { if(args.length<1||args.length>2) throw Error('Usage: issue CLIENT [client|owner]'); const k=id(args[0]); if(own(db,k)) throw Error('Client already exists'); const key=keygen(); db[k]={keyHash:hash(key),status:'active',role:role(args[1]||'client'),created:now,updated:now}; output={client:k,accessKey:key,notice:'Copy privately; key is shown once'}; break; }
      case 'migrate': { if(args.length!==1) throw Error('Usage: migrate LEGACY_JSON'); const legacy=JSON.parse(fs.readFileSync(args[0],'utf8')); if(!legacy||typeof legacy!=='object'||Array.isArray(legacy)) throw Error('Invalid legacy registry'); let count=0; for(const [raw,r] of Object.entries(legacy)){const k=id(raw); if(own(db,k)) throw Error('Duplicate client; migration aborted'); if(!r||typeof r.license!=='string'||!r.license||r.license.length>256||!['active','inactive','revoked'].includes(r.status)) throw Error('Invalid legacy record'); db[k]={keyHash:hash(r.license),status:r.status==='active'?'active':'inactive',role:'client',created:typeof r.created==='string'?r.created:now,updated:now}; count++;} output={migrated:count,notice:'Legacy keys remain valid; rotate exposed or weak keys. Original file unchanged.'}; break; }
      case 'activate': case 'revoke': case 'rotate': case 'role': { if(args.length!==(cmd==='role'?2:1)) throw Error('Invalid arguments'); const k=existing(args[0]); const r=db[k]; if(cmd==='activate') { if(r.status!=='active') {const key=keygen();r.keyHash=hash(key);r.status='active';output={client:k,accessKey:key,status:'active',notice:'Restored with a fresh key; copy privately'};} } if(cmd==='revoke') r.status='inactive'; if(cmd==='role') r.role=role(args[1]); if(cmd==='rotate'){const key=keygen();r.keyHash=hash(key);output={client:k,accessKey:key,status:r.status,notice:'Copy privately; key is shown once'};} r.updated=now; output=output||{client:k,status:r.status,role:r.role}; break; }
      case 'rotate-activate': {if(args.length!==1) throw Error('Usage: rotate-activate CLIENT');const k=existing(args[0]);const key=keygen();db[k].keyHash=hash(key);db[k].status='active';db[k].updated=now;output={client:k,accessKey:key,status:'active',notice:'Copy privately; key is shown once'};break;}
      default: throw Error('Unknown command; use help');
    }
    temp=target+'.tmp-'+crypto.randomBytes(12).toString('hex');
    const out=fs.openSync(temp,'wx',0o600); try{fs.writeFileSync(out,JSON.stringify(db,null,2)+'\n');fs.fsyncSync(out);}finally{fs.closeSync(out);}
    fs.renameSync(temp,target);temp=undefined;
    console.log(typeof output==='string'?output:JSON.stringify(output,null,2));
  } finally {if(temp&&fs.existsSync(temp))fs.unlinkSync(temp);fs.closeSync(fd);fs.unlinkSync(lock);}
}
try{main();}catch(e){console.error('License administration failed: '+e.message);process.exitCode=1;}
