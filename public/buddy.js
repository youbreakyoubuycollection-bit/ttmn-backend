'use strict';
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search), client=params.get('client'), license=params.get('license');
const notice=t=>$('notice').textContent=t;
let bridgeLoaded=false;
async function verifyLicense(){if(!client||!license){$('loading').textContent='License missing. Please contact support.';return;}try{const r=await fetch('/verify-license',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client,license})});const d=await r.json();if(!r.ok||!d.valid)throw Error('Invalid or inactive license.');$('loading').hidden=true;$('app').hidden=false;if(!bridgeLoaded){bridgeLoaded=true;const script=document.createElement('script');script.src='buddy-chat.js';script.onerror=()=>{bridgeLoaded=false;script.remove();notice('Buddy chat could not load. Chat is unavailable.');};document.body.append(script);}}catch(e){$('loading').textContent=e.message==='Invalid or inactive license.'?e.message:'License server unavailable.';}}
window.__TTMN_LICENSE_CHECK__=verifyLicense;
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('ttmn-text').value=b.dataset.prompt;$('ttmn-text').focus();notice('Workspace request prepared. Press Send to continue.');}));
document.querySelectorAll('[data-info]').forEach(b=>b.addEventListener('click',()=>notice(b.dataset.info)));
document.querySelector('[data-menu]').onclick=()=>{$('menu-panel').hidden=!$('menu-panel').hidden};$('close-menu').onclick=()=>{$('menu-panel').hidden=true};
$('mic').onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){notice('Dictation is not supported by this browser.');return;}try{const r=new SR();r.lang='en-US';r.onresult=e=>{$('ttmn-text').value=e.results[0][0].transcript};r.onerror=()=>notice('Microphone unavailable or permission denied.');r.start();}catch(e){notice('Unable to start dictation.');}};
$('read').onclick=()=>{if(!window.speechSynthesis){notice('Speech playback unavailable.');return;}const messages=document.querySelectorAll('.ttmn-bot');if(messages.length){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(messages[messages.length-1].textContent));}};
verifyLicense();
