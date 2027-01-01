'use strict';
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search), client=params.get('client'), license=params.get('license');
const notice=t=>$('notice').textContent=t;
let bridgeLoaded=false;
async function verifyLicense(){if(!client||!license){$('loading-text').textContent='License missing. Please contact support.';return;}try{const r=await fetch('/verify-license',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client,license})});const d=await r.json();if(!r.ok||!d.valid)throw Error('Invalid or inactive license.');$('loading').hidden=true;$('app').hidden=false;if(!bridgeLoaded){bridgeLoaded=true;const script=document.createElement('script');script.src='buddy-chat.js';script.onerror=()=>{bridgeLoaded=false;script.remove();notice('Buddy chat could not load. Chat is unavailable.');};document.body.append(script);}}catch(e){$('loading-text').textContent=e.message==='Invalid or inactive license.'?e.message:'License server unavailable.';}}
window.__TTMN_LICENSE_CHECK__=verifyLicense;

const portrait=document.querySelector('.portrait');
function state(s,label){portrait.dataset.state=s;$('expression').textContent=label;}
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-prompt]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('workspace').textContent=b.dataset.prompt.replace('Open ','');$('ttmn-text').value=b.dataset.prompt;$('ttmn-text').focus();notice('Workspace selected. Live chat remains on hold.');state('ready','Workspace selected');}));
document.querySelectorAll('[data-info]').forEach(b=>b.addEventListener('click',()=>notice(b.dataset.info)));
const menu=document.querySelector('[data-menu]');function toggleMenu(open){$('menu-panel').hidden=!open;menu.setAttribute('aria-expanded',String(open));}menu.onclick=()=>toggleMenu($('menu-panel').hidden);$('close-menu').onclick=()=>toggleMenu(false);
$('expand').onclick=()=>{const expanded=$('app').classList.toggle('expanded');$('expand').setAttribute('aria-expanded',String(expanded));$('expand').textContent=expanded?'Collapse':'Expand';};
let recognition=null;
$('mic').onclick=()=>{if(recognition){recognition.stop();return;}const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){notice('Dictation is not supported by this browser.');return;}try{const r=new SR();recognition=r;r.lang='en-US';r.onstart=()=>{$('mic').setAttribute('aria-pressed','true');state('listening','Listening…');};r.onresult=e=>{$('ttmn-text').value=e.results[0][0].transcript;};r.onerror=()=>notice('Microphone unavailable or permission denied.');r.onend=()=>{recognition=null;$('mic').setAttribute('aria-pressed','false');state('ready','Ready to create');};r.start();}catch(e){recognition=null;notice('Unable to start dictation.');}};
$('read').onclick=()=>{if(!window.speechSynthesis){notice('Speech playback unavailable.');return;}const messages=document.querySelectorAll('.ttmn-bot');if(!messages.length)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(messages[messages.length-1].textContent);u.onstart=()=>state('speaking','Speaking…');u.onend=()=>state('ready','Ready to create');u.onerror=()=>{state('ready','Ready to create');notice('Speech playback interrupted or unavailable.');};speechSynthesis.speak(u);};
$('stop').onclick=()=>{if(window.speechSynthesis)speechSynthesis.cancel();state('ready','Ready to create');};
verifyLicense();
