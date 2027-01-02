(function () {
'use strict';
const $ = id => document.getElementById(id);
const chat = window.TTMNChat;
const portrait = document.querySelector('.portrait');
const menu = document.querySelector('[data-menu]');
const tiles = [...document.querySelectorAll('[data-workspace]'), $('owner-mode')];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let account = null, authBusy = false, recognition = null, speaking = false, handsFree = false, utterance = null, latest = '', workspace = 'general', epoch = 0;
const notice = text => $('notice').textContent = text;
function state() {
 const s = speaking ? 'speaking' : recognition ? 'listening' : chat?.busy ? 'thinking' : 'ready';
 portrait.dataset.state = s;
 $('expression').textContent = ({speaking:'Speaking…',listening:'Listening…',thinking:'Thinking…',ready:'Ready to create'})[s];
 $('mic').disabled = !account || !SR || !!chat?.busy || speaking;
 $('mic').setAttribute('aria-pressed', String(!!recognition));
}
function panel(id, open) { $(id).hidden = !open; const b = document.querySelector(`[aria-controls="${id}"]`); if(b) b.setAttribute('aria-expanded',String(open)); }
function closePanels(){ ['menu-panel','account-panel','voice-settings'].forEach(id=>panel(id,false)); }
function stopVoice(){ handsFree=false; const r=recognition; recognition=null; if(r) {try{r.abort();}catch{}} utterance=null; speaking=false; synth?.cancel(); state(); }
function showLogin(message='') { epoch++; account=null; stopVoice(); chat?.reset(); latest=''; workspace='general'; closePanels(); $('app').hidden=true; $('loading').hidden=true; $('login-panel').hidden=false; $('access-key').value=''; $('access-key').type='password'; $('toggle-key').textContent='Show access key'; $('toggle-key').setAttribute('aria-pressed','false'); $('login-notice').textContent=message; $('account-client').textContent=''; $('account-role').textContent=''; $('owner-mode').hidden=true; $('client-id').focus(); }
function showApp(data){ if(!chat){showLogin('Chat component missing. Restore buddy-chat.js.');return;} account=data; chat.reset(); chat.enable(); $('account-client').textContent=data.client; $('account-role').textContent=data.role; $('owner-mode').hidden=data.role!=='owner'; $('loading').hidden=true; $('login-panel').hidden=true; $('app').hidden=false; $('access-key').value=''; $('workspace').textContent='Welcome to your studio.'; tiles.forEach(b=>b.setAttribute('aria-pressed','false')); notice(''); state(); }
async function request(url, options={}) { const r=await fetch(url,{credentials:'same-origin',cache:'no-store',redirect:'error',...options}); return {r,data:await r.json()}; }
async function session(){const {r,data}=await request('/session'); if(!r.ok||!data.valid||typeof data.client!=='string'||!['owner','client'].includes(data.role)) return null; return data;}
$('login-form').addEventListener('submit',async e=>{e.preventDefault(); if(authBusy)return; authBusy=true; $('login-submit').disabled=true; $('login-notice').textContent='Signing in…'; try{const {r,data}=await request('/verify-license',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client:$('client-id').value.trim(),license:$('access-key').value})}); if(!r.ok||!data.valid){showLogin(r.status===429?'Too many attempts. Wait a minute.':r.status===503?'License service unavailable.':'Sign-in unsuccessful. Check your credentials.');return;} const s=await session(); if(!s)throw Error(); showApp(s);}catch{showLogin('Unable to establish a secure session. Please retry.');}finally{authBusy=false;$('login-submit').disabled=false;}});
$('toggle-key').onclick=()=>{const show=$('access-key').type==='password'; $('access-key').type=show?'text':'password'; $('toggle-key').textContent=show?'Hide access key':'Show access key'; $('toggle-key').setAttribute('aria-pressed',String(show));};
$('logout').onclick=async()=>{if(authBusy)return; authBusy=true; $('logout').disabled=true; stopVoice(); try{const {r,data}=await request('/logout',{method:'POST'});if(!r.ok||!data.ok)throw Error();showLogin('Signed out.');}catch{notice('Sign-out failed. Retry before leaving this device.');}finally{authBusy=false;$('logout').disabled=false;}};
menu.onclick=()=>{const open=$('menu-panel').hidden;closePanels();panel('menu-panel',open);};
$('close-menu').onclick=closePanels;
$('account-button').onclick=()=>{closePanels();panel('account-panel',true);};
$('voice-settings-button').onclick=()=>{closePanels();panel('voice-settings',true);};
$('close-account').onclick=()=>{panel('account-panel',false);menu.focus();};
$('close-voice-settings').onclick=()=>{panel('voice-settings',false);menu.focus();};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanels();});
$('expand').onclick=()=>{const expanded=$('app').classList.toggle('expanded');$('expand').setAttribute('aria-expanded',String(expanded));$('expand').textContent=expanded?'Collapse':'Expand';};
function select(b){if(!account)return; const name=b.dataset.workspace||'Owner Mode';if(name==='Owner Mode'&&account.role!=='owner')return;if(chat.busy){notice('Wait for the current reply before switching workspaces.');return;}stopVoice();if(!chat.selectWorkspace(name))return;workspace=name;latest='';tiles.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('workspace').textContent=name; $('ttmn-text').focus();void chat.send('Open '+name+'. Help me work within this workspace.');}
tiles.forEach(b=>b.onclick=()=>select(b));
function voices(){if(!synth)return;const selected=$('voice-select').value; $('voice-select').replaceChildren(new Option('Browser default',''));synth.getVoices().forEach(v=>$('voice-select').add(new Option(v.name+' ('+v.lang+')',v.voiceURI)));if([...$('voice-select').options].some(o=>o.value===selected))$('voice-select').value=selected;}
if(synth){voices();synth.addEventListener('voiceschanged',voices);}
$('read').disabled=!synth;$('auto-speak').disabled=!synth;
function resume(){if(handsFree&&account&&!speaking&&!recognition&&!chat.busy&&$('conversation-mode').value==='hands-free')listen();}
function speak(text){if(!synth||!text||!account)return false;const r=recognition;recognition=null;if(r){try{r.abort();}catch{}}utterance=null;synth.cancel();const u=new SpeechSynthesisUtterance(text);utterance=u;u.rate=Number($('voice-rate').value);u.pitch=Number($('voice-pitch').value);const voice=synth.getVoices().find(v=>v.voiceURI===$('voice-select').value);if(voice)u.voice=voice;speaking=true;state();u.onend=()=>{if(utterance!==u)return;utterance=null;speaking=false;state();resume();};u.onerror=()=>{if(utterance!==u)return;utterance=null;speaking=false;handsFree=false;state();notice('Speech playback unavailable or interrupted.');};try{synth.speak(u);return true;}catch{utterance=null;speaking=false;handsFree=false;state();notice('Speech playback unavailable.');return false;}}
function listen(){if(!SR||!account||recognition||speaking||chat.busy)return;const r=new SR();recognition=r;let transcript='', failed=false;const mode=$('conversation-mode').value;const started=epoch;r.lang='en-US';r.continuous=false;r.interimResults=false;r.onstart=state;r.onresult=e=>{if(recognition!==r)return;for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)transcript+=e.results[i][0].transcript+' ';};r.onerror=e=>{if(recognition!==r)return;failed=true;handsFree=false;notice('Microphone: '+e.error+'. Tap the microphone to retry.');};r.onend=()=>{if(recognition!==r)return;recognition=null;state();if(failed||started!==epoch||!account)return;const text=transcript.trim();if(!text){handsFree=false;notice('No speech detected. Tap the microphone to retry.');return;}if(mode==='text'){$('ttmn-text').value=text;$('ttmn-text').focus();}else{void chat.send(text).then(ok=>{if(!ok&&started===epoch)handsFree=false;});}};try{r.start();state();}catch{recognition=null;handsFree=false;state();notice('Unable to start microphone.');}}
$('mic').onclick=()=>{if(recognition){handsFree=false;try{recognition.stop();}catch{stopVoice();}return;}handsFree=$('conversation-mode').value==='hands-free';listen();};
$('conversation-mode').onchange=()=>{stopVoice();$('voice-notice').textContent=$('conversation-mode').value==='hands-free'?'Tap the microphone to start hands-free conversation. Stop voice ends the loop.':$('conversation-mode').value==='push-to-talk'?'Tap microphone, speak, and your message sends when recognition ends.':'Microphone fills the text field for review.';};
if(!SR){$('voice-notice').textContent='Speech recognition is unavailable in this browser. Text remains available.';[...$('conversation-mode').options].filter(o=>o.value!=='text').forEach(o=>o.disabled=true);}
if(!synth){$('conversation-mode').querySelector('[value="hands-free"]').disabled=true;}
$('read').onclick=()=>{if(latest)speak(latest);else notice('No assistant reply to read yet.');};$('stop').onclick=stopVoice;
window.addEventListener('ttmn:state',state);
window.addEventListener('ttmn:reply',e=>{if(!account||e.detail.workspace!==workspace)return;latest=e.detail.text;if(handsFree||$('auto-speak').checked)speak(latest);});
window.addEventListener('ttmn:auth-required',()=>showLogin('Session expired. Please sign in again.'));
window.addEventListener('pagehide',stopVoice);
(async()=>{try{const s=await session();if(s)showApp(s);else showLogin();}catch{showLogin('Session service unavailable. You may retry signing in.');}})();
})();
