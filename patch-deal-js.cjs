const fs = require('fs');
let js = fs.readFileSync('src/js/deal.js', 'utf8');

/* 1. Блок "Данные товара" — показываем и продавцу, и покупателю (если есть данные) */
js = js.replace(
  /\$\{deal\.is_buyer && product && product\.login \? `([\s\S]*?)` : ''\}/,
  `\${product && (product.login || product.password || product.account_id || product.comment) ? \`$1\` : ''}`
);

/* 2. Кнопка "Подтвердить получение" у покупателя — только при waiting_confirmation */
js = js.replace(
  /if \(deal\.status === 'pending' \|\| deal\.status === 'waiting_confirmation'\) \{\s*if \(deal\.is_buyer\) \{[\s\S]*?return `[\s\S]*?`;\s*\}/,
  `if (deal.status === 'pending' || deal.status === 'waiting_confirmation') {
        if (deal.is_buyer) {
          if (deal.status === 'pending') {
            return \`
              <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:15px;">
                <div style="text-align:center;padding:12px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);border-radius:10px;color:#00e5ff;font-size:14px;">
                  <i class="fas fa-hourglass-half"></i> Ожидайте, продавец выполняет заказ
                </div>
                <button class="deal-action-btn" id="cancelBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:14px;border-radius:8px;font-weight:bold;cursor:pointer;"><i class="fas fa-times-circle"></i> Отменить сделку</button>
              </div>\`;
          }
          return \`
            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:15px;">
              <button class="deal-action-btn" id="disputeBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:14px;border-radius:8px;font-weight:bold;cursor:pointer;"><i class="fas fa-exclamation-triangle"></i> Открыть спор</button>
              <button class="deal-action-btn btn-primary" id="confirmBtn" style="width:100%;padding:14px;background:#00e5ff;color:#000;border:none;border-radius:8px;font-weight:bold;cursor:pointer;font-size:16px;"><i class="fas fa-check"></i> Подтвердить получение</button>
            </div>\`;
        }`
);

/* 3. Таймер авто-подтверждения — добавляем после статус-блока (под шапкой) */
if (!js.includes('deal-auto-timer')) {
  js = js.replace(
    /document\.getElementById\('dealMain'\)\.innerHTML = `/,
    `const autoTimerHtml = (deal.auto_confirm && deal.status !== 'completed' && deal.status !== 'cancelled')
    ? \`<div id="dealAutoTimer" class="deal-auto-timer" style="text-align:center;margin-bottom:14px;padding:10px;background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.3);border-radius:10px;color:#fbbf24;font-size:13px;font-weight:600;"><i class="fas fa-clock"></i> Авто-подтверждение через: <span id="dealAutoTimerValue">—</span></div>\`
    : '';

    document.getElementById('dealMain').innerHTML = `
      \${autoTimerHtml}`
  );

  // Запуск таймера после рендера (в конце renderDeal)
  js = js.replace(
    /bindEvents\(\);/,
    `bindEvents();
    startDealTimer();`
  );

  // Функция таймера
  if (!js.includes('function startDealTimer')) {
    js += `
function startDealTimer() {
  const el = document.getElementById('dealAutoTimerValue');
  if (!el || !deal || !deal.auto_confirm) return;
  const target = new Date(String(deal.auto_confirm).replace(' ', 'T')).getTime();
  if (isNaN(target)) return;
  function tick() {
    const diff = target - Date.now();
    if (diff <= 0) { el.textContent = 'истекает...'; return; }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = (d > 0 ? d + ' д ' : '') + String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
    setTimeout(tick, 1000);
  }
  tick();
}
`;
  }
}

fs.writeFileSync('src/js/deal.js', js);
console.log('✅ deal.js обновлён');
