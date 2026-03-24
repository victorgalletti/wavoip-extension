let tokens = [];
const listEl = document.getElementById('tokenList');
const input  = document.getElementById('tokenInput');
const msg    = document.getElementById('msg');

function showMsg(text, ok = true) {
  msg.textContent = text;
  msg.style.color = ok ? '#22c55e' : '#f87171';
  setTimeout(() => { msg.textContent = ''; }, 3000);
}

function renderList() {
  listEl.innerHTML = '';
  if (tokens.length === 0) {
    listEl.innerHTML = '<div class="empty-msg">Nenhum token salvo.</div>';
    return;
  }
  tokens.forEach((t, i) => {
    const item = document.createElement('div');
    item.className = 'token-item';
    const label = t.length > 28 ? t.slice(0, 12) + '…' + t.slice(-10) : t;
    const span = document.createElement('span');
    span.title = t;
    span.textContent = label;
    const btn = document.createElement('button');
    btn.textContent = '×';
    btn.addEventListener('click', () => removeToken(i));
    item.appendChild(span);
    item.appendChild(btn);
    listEl.appendChild(item);
  });
}

function saveAndRender() {
  chrome.storage.local.set({ deviceTokens: tokens }, renderList);
}

function removeToken(i) {
  tokens.splice(i, 1);
  saveAndRender();
  showMsg('Token removido. Recarregue o CRM.');
}

document.getElementById('addBtn').addEventListener('click', () => {
  const t = input.value.trim();
  if (!t) { showMsg('Token não pode estar vazio.', false); return; }
  if (tokens.includes(t)) { showMsg('Token já está na lista.', false); return; }
  tokens.push(t);
  input.value = '';
  saveAndRender();
  showMsg('Token adicionado! Recarregue o CRM.');
});

input.addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('addBtn').click();
});

chrome.storage.local.get('deviceTokens', ({ deviceTokens }) => {
  tokens = Array.isArray(deviceTokens) ? deviceTokens : [];
  renderList();
});
