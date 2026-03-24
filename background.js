// background.js — Service Worker (MV3)
// Busca o SDK do Wavoip e injeta inline na página do CRM (bypass de CSP)

let sdkCache = null;

async function getSDK() {
  if (sdkCache) return sdkCache;
  const res = await fetch('https://cdn.jsdelivr.net/npm/@wavoip/wavoip-webphone@latest/dist/index.umd.min.js');
  sdkCache = await res.text();
  return sdkCache;
}

async function injectWavoip(tabId) {
  let sdkCode;
  try {
    sdkCode = await getSDK();
  } catch (err) {
    console.error('[Wavoip BG] Falha ao buscar SDK:', err);
    return;
  }

  // Busca tokens salvos (array)
  const { deviceTokens } = await chrome.storage.local.get('deviceTokens');

  // Injeta SDK inline no contexto principal da página (bypassa CSP)
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: (code, tokens) => {
      if (window.__wavoipInjected) return;
      window.__wavoipInjected = true;

      // Injeta SDK como script inline
      const s = document.createElement('script');
      s.textContent = code;
      document.head.appendChild(s);

      window.wavoipWebphone.render({
        widget: { showWidgetButton: true, startOpen: false },
        position: 'bottom-right',
      }).then(() => {
        console.log('[Wavoip] Webphone pronto ✅');

        if (tokens && tokens.length > 0) {
          tokens.forEach(t => window.wavoip.device.add(t, true));
          console.log(`[Wavoip] ${tokens.length} token(s) aplicado(s) ✅`);
        }

        // ── Auto-preenche o discador com o telefone do contato aberto ──
        const PHONE_RE = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)(?:9\s?)?\d{4}[\s-]?\d{4}/;
        let lastPhone = null;

        function trySetPhone() {
          // 1. input type=tel preenchido (campo direto do CRM)
          let phone = null;
          const telInput = document.querySelector('input[type="tel"]');
          if (telInput?.value?.trim()) {
            phone = telInput.value.trim();
          }

          // 2. fallback: texto visível que parece número de telefone
          if (!phone) {
            const candidates = document.querySelectorAll('span, p, div, td, a');
            for (const el of candidates) {
              if (el.children.length > 2) continue;
              const text = el.textContent?.trim();
              if (text && text.length < 25 && PHONE_RE.test(text)) {
                phone = text;
                break;
              }
            }
          }

          if (!phone || phone === lastPhone) return;
          lastPhone = phone;

          const digits = phone.replace(/\D/g, '');
          if (digits.length < 8) return;

          window.wavoip.call.setInput(digits);
          console.log('[Wavoip] Número preenchido no discador:', digits);
        }

        // Roda imediatamente e monitora mudanças de rota (SPA)
        trySetPhone();
        let debounce;
        new MutationObserver(() => {
          clearTimeout(debounce);
          debounce = setTimeout(trySetPhone, 400);
        }).observe(document.body, { childList: true, subtree: true });

      }).catch(err => console.error('[Wavoip] Erro no render:', err));
    },
    args: [sdkCode, deviceTokens || []],
  });
}

// Injeta quando a página termina de carregar
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('crm.datacrazy.io')) {
    injectWavoip(tabId);
  }
});
