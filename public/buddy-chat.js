(function () {
  'use strict';
  const send = document.getElementById('ttmn-send');
  const input = document.getElementById('ttmn-text');
  const messages = document.getElementById('ttmn-messages');
  const notice = document.getElementById('notice');
  if (!send || !input || !messages || !notice || send.dataset.buddyBound) return;
  send.dataset.buddyBound = 'true';
  const params = new URLSearchParams(location.search);
  const client = params.get('client');
  const license = params.get('license');
  const history = [];
  let busy = false;
  function addMessage(text, role) {
    const div = document.createElement('div');
    div.className = role === 'user' ? 'ttmn-user' : 'ttmn-bot';
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }
  async function sendMessage() {
    const message = input.value.trim();
    if (busy || !message) return;
    if (!client || !license) { notice.textContent = 'License credentials missing.'; return; }
    // Do not send live requests until the development backend is secured.
    if (window.__TTMN_DEV_CHAT_ENABLED__ !== true) {
      notice.textContent = 'Chat is pending backend security approval. No request sent.';
      return;
    }
    busy = true;
    send.disabled = true;
    input.value = '';
    addMessage(message, 'user');
    notice.textContent = 'Buddy Bot is typing…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch('/ttmn', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({client, license, message, history: history.slice(-20)}),
        signal: controller.signal, cache: 'no-store', redirect: 'error'
      });
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('Invalid reply');
      addMessage(data.reply, 'assistant');
      history.push({role:'user',content:message},{role:'assistant',content:data.reply});
      if (history.length > 20) history.splice(0, history.length - 20);
      notice.textContent = '';
    } catch (error) {
      notice.textContent = 'Unable to complete the request. Please try again.';
      if (!input.value) input.value = message;
    } finally {
      clearTimeout(timer);
      busy = false;
      send.disabled = false;
      input.focus();
    }
  }
  send.addEventListener('click', sendMessage);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendMessage(); }
  });
})();
