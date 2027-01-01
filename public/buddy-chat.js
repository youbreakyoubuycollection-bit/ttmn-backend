(function () {
  'use strict';
  const send = document.getElementById('ttmn-send');
  const input = document.getElementById('ttmn-text');
  const messages = document.getElementById('ttmn-messages');
  const notice = document.getElementById('notice');
  if (!send || !input || !messages || !notice || window.TTMNChat) return;
  const histories = new Map();
  let workspace = 'general', busy = false, active = null, generation = 0, enabled = false;
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent('ttmn:'+name,{detail}));
  function append(text, role) {
    const div = document.createElement('div');
    div.className = role === 'user' ? 'ttmn-user' : 'ttmn-bot';
    div.textContent = text; messages.appendChild(div); messages.scrollTop = messages.scrollHeight;
  }
  function render() {
    messages.replaceChildren();
    append('Welcome to '+workspace+'. How can I support your vision today?', 'assistant');
    for (const m of histories.get(workspace)||[]) append(m.content,m.role);
  }
  function controls() { send.disabled = busy || !enabled; }
  function reset() {
    generation++; active?.abort(); active=null; busy=false; enabled=false;
    histories.clear(); workspace='general'; input.value=''; render(); controls();
  }
  async function sendMessage(value) {
    const message = (typeof value === 'string' ? value : input.value).trim();
    if (!enabled || busy || !message) return false;
    if (message.length>12000) { notice.textContent='Message is too long.'; return false; }
    const current=workspace, epoch=generation, history=histories.get(current)||[];
    const controller=new AbortController(); active=controller; busy=true; controls();
    input.value=''; append(message,'user'); notice.textContent='Buddy Bot is typing…'; emit('state',{state:'thinking'});
    const timer=setTimeout(()=>controller.abort(),50000);
    try {
      const prior=history.slice(-20);
      const payload={message,history:prior};
      while (new TextEncoder().encode(JSON.stringify(payload)).length>60000 && prior.length) prior.splice(0,Math.min(2,prior.length));
      if(new TextEncoder().encode(JSON.stringify(payload)).length>60000) throw Error('Message is too large.');
      const res=await fetch('/ttmn',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,cache:'no-store',redirect:'error'});
      if(epoch!==generation) return false;
      if(res.status===401){reset();notice.textContent='Session expired. Please sign in again.';emit('auth-required',{});return false;}
      if(!res.ok) throw Error('Assistant request failed. Please try again.');
      const data=await res.json();
      if(epoch!==generation) return false;
      if(typeof data.reply!=='string'||!data.reply.trim()) throw Error('No reply received. Please try again.');
      history.push({role:'user',content:message},{role:'assistant',content:data.reply});
      histories.set(current,history.slice(-20)); render(); notice.textContent='';
      emit('reply',{text:data.reply,workspace:current}); return true;
    } catch(e) {
      if(epoch!==generation) return false;
      render(); if(!input.value) input.value=message;
      notice.textContent=e.name==='AbortError'?'Request timed out. Please retry.':'Unable to complete the request. Please retry.';
      return false;
    } finally {
      clearTimeout(timer);
      if(epoch===generation){active=null;busy=false;controls();emit('state',{state:'ready'});}
    }
  }
  window.TTMNChat=Object.freeze({
    enable(){enabled=true;controls();}, reset, send:sendMessage,
    selectWorkspace(name){if(!enabled||busy||typeof name!=='string'||!name.trim()||name.length>100)return false;workspace=name.trim();render();notice.textContent='';return true;},
    get busy(){return busy;}
  });
  send.addEventListener('click',()=>sendMessage());
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();sendMessage();}});
  controls();
})();
