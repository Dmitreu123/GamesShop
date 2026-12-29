import { getToken } from './auth.js';
import { formatPrice, escapeHTML } from './utils.js';

export async function openHoldsModal() {
  document.getElementById('holdsModalOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'holdsModalOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10003;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
  overlay.innerHTML = '<div style="background:#12181c;border:1px solid #263238;border-radius:18px;padding:18px;width:100%;max-width:460px;max-height:85vh;overflow-y:auto;color:#fff;"><div style="text-align:center;padding:20px;color:#8b98a5;">Загрузка...</div></div>';
  document.body.appendChild(overlay);
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  try {
    const res = await fetch('/api/wallet/holds', { headers: { Authorization: 'Bearer ' + getToken() } });
    if (!res.ok) throw new Error('Не удалось загрузить заморозки');
    const data = await res.json();
    const holds = data.holds || [];
    const card = overlay.firstElementChild;

    if (!holds.length) {
      card.innerHTML = '<h3 style="margin:0 0 10px;font-size:18px;">Замороженные средства</h3><div style="color:#8b98a5;font-size:14px;padding:12px 0;">Замороженных выплат нет</div><button onclick="document.getElementById(\'holdsModalOverlay\').remove()" style="margin-top:12px;width:100%;padding:12px;border-radius:12px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>';
      return;
    }

    const rows = holds.map(h => {
      const img = h.product_image
        ? `<img src="${escapeHTML(h.product_image)}" style="width:52px;height:52px;object-fit:cover;border-radius:10px;border:1px solid #263238;flex-shrink:0;">`
        : `<div style="width:52px;height:52px;border-radius:10px;border:1px solid #263238;display:flex;align-items:center;justify-content:center;color:#475569;background:#161d22;flex-shrink:0;"><i class="fas fa-box"></i></div>`;
      const releaseTs = new Date(String(h.release_at).replace(' ', 'T')).getTime();
      return `
        <div style="display:flex;gap:12px;align-items:center;padding:12px;border:1px solid #263238;border-radius:14px;margin-bottom:10px;">
          ${img}
          <div style="flex:1;min-width:0;">
            <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(h.product_title || ('Сделка #' + h.deal_id))}</div>
            <div style="color:#fbbf24;font-size:13px;font-weight:700;margin-top:2px;">${formatPrice(h.amount)}</div>
            <div style="color:#8b98a5;font-size:11.5px;margin-top:3px;">Разблокируется: ${new Date(releaseTs).toLocaleString('ru-RU')} <span class="hold-countdown" data-ts="${releaseTs}"></span></div>
          </div>
        </div>`;
    }).join('');

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;font-size:18px;">Замороженные средства</h3>
        <button id="holdsModalClose" style="background:#1b2329;border:1px solid #263238;color:#cbd5e1;width:34px;height:34px;border-radius:50%;cursor:pointer;">✕</button>
      </div>
      ${rows}
      <div style="color:#8b98a5;font-size:12px;margin-top:8px;">Заморозка действует 24 часа после завершения сделки.</div>
      <button id="holdsModalClose2" style="margin-top:12px;width:100%;padding:12px;border-radius:12px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>
    `;

    card.querySelector('#holdsModalClose').onclick = () => overlay.remove();
    card.querySelector('#holdsModalClose2').onclick = () => overlay.remove();

    const tick = () => {
      overlay.querySelectorAll('.hold-countdown').forEach(el => {
        const ts = Number(el.dataset.ts);
        const diff = ts - Date.now();
        if (diff <= 0) { el.textContent = '(скоро)'; return; }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        el.textContent = `(через ${h} ч ${m} мин)`;
      });
    };
    tick();
    const interval = setInterval(tick, 30000);
    const origRemove = overlay.remove.bind(overlay);
    overlay.remove = () => { clearInterval(interval); origRemove(); };
  } catch (err) {
    overlay.firstElementChild.innerHTML = `<div style="color:#ff4d6d;padding:12px;">${escapeHTML(err.message)}</div><button onclick="document.getElementById('holdsModalOverlay').remove()" style="margin-top:12px;width:100%;padding:12px;border-radius:12px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>`;
  }
}
