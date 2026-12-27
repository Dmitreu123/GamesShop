import './auth.js';
import './nav.js';
import { getToken, isLoggedIn } from './auth.js';
import { escapeHTML, formatPrice, showToast } from './utils.js';
import { openReviewModal } from './review-modal.js';

let deal = null;
let product = null;
let partner = null;
let review = null;

function getDealId() {
  const params = new URLSearchParams(location.search);
  return Number(params.get('id'));
}

async function loadDeal() {
  if (!isLoggedIn()) { location.href = '/login.html'; return; }
  const id = getDealId();
  if (!id) { renderError('Сделка не указана'); return; }
  try {
    const res = await fetch(`/api/deals/${id}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new Error('Сделка не найдена');
    const data = await res.json();
    deal = data.deal;
    product = data.product;
    partner = data.partner;
    review = data.review;
    renderDeal();
  } catch (err) {
    renderError(err.message);
  }
}

function renderError(msg) {
  document.getElementById('dealMain').innerHTML = `
    <div class="container" style="padding:60px 20px;text-align:center;">
      <i class="fas fa-exclamation-triangle" style="font-size:48px;color:var(--danger);margin-bottom:16px;"></i>
      <h2 style="color:white;margin-bottom:8px;">${escapeHTML(msg)}</h2>
      <a href="/profile.html" class="btn btn-primary" style="margin-top:20px;"><i class="fas fa-user"></i> В профиль</a>
    </div>`;
}

function showDealModal(title, text, iconClass, onConfirm) {
  const modal = document.getElementById('dealModal');
  const titleEl = document.getElementById('dealModalTitle');
  const textEl = document.getElementById('dealModalText');
  const iconEl = document.getElementById('dealModalIcon');
  const confirmBtn = document.getElementById('dealModalConfirmBtn');
  const cancelBtn = document.getElementById('dealModalCancelBtn');

  titleEl.textContent = title;
  textEl.innerHTML = text;
  iconEl.innerHTML = `<i class="fas ${String(iconClass).replace(/^fas\s*/, "")}"></i>`;
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    await onConfirm();
    modal.style.display = 'none';
    confirmBtn.disabled = false;
    confirmBtn.innerHTML = 'ОК';
  };
  cancelBtn.onclick = () => { modal.style.display = 'none'; };
  modal.style.display = 'flex';
}

function statusInfo() {
  const st = deal.status;
  if (st === 'completed') return { icon: '✅', color: '#4caf50', text: 'Завершено' };
  if (st === 'cancelled') return { icon: '✖', color: '#ff2e63', text: 'Отменено' };
  if (st === 'waiting_confirmation') return { icon: '⏳', color: '#fbbf24', text: 'Ожидает подтверждения' };
  if (st === 'disputed') return { icon: '⚖️', color: '#f59e0b', text: 'Открыт спор' };
  return { icon: '●', color: '#fbbf24', text: 'В процессе' };
}

function timerHtml() {
  if (!deal.auto_confirm || deal.status === 'completed' || deal.status === 'cancelled') return '';
  return `<div class="deal-auto-timer" style="text-align:center;margin-bottom:14px;padding:10px;background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.3);border-radius:10px;color:#fbbf24;font-size:13px;font-weight:600;">
    <i class="fas fa-clock"></i> Авто-подтверждение через: <span id="dealAutoTimerValue">—</span>
  </div>`;
}

function productDataBlock() {
  if (!product || deal.status === 'cancelled') return '';
  const hasData = product.login || product.password || product.account_id || product.comment || product.keys;
  if (!hasData) return '';
  return `
    <div class="deal-section" style="margin-top:20px;">
      <div class="deal-section-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 class="deal-section-title" style="color:#fff;margin:0;font-size:16px;"><i class="fas fa-lock" style="color:#ff9800;"></i> Данные товара</h3>
        <button class="deal-data-toggle" id="dataToggle" style="background:none;border:none;color:#00e5ff;cursor:pointer;">Показать</button>
      </div>
      <div class="deal-data-block" id="dataBlock" style="display:none;background:#121212;padding:15px;border-radius:10px;border:1px solid #333;">
        ${product.login ? `<div class="deal-data-row"><span>Логин:</span> <b>${escapeHTML(product.login)}</b></div>` : ''}
        ${product.password ? `<div class="deal-data-row"><span>Пароль:</span> <b>${escapeHTML(product.password)}</b></div>` : ''}
        ${product.account_id ? `<div class="deal-data-row"><span>ID:</span> <b>${escapeHTML(product.account_id)}</b></div>` : ''}
        ${product.keys ? `<div class="deal-data-row"><span>Ключи:</span> <b>${escapeHTML(product.keys)}</b></div>` : ''}
        ${product.comment ? `<div class="deal-data-row"><span>Комментарий:</span> <b>${escapeHTML(product.comment)}</b></div>` : ''}
      </div>
    </div>`;
}


function renderDealHistory() {
  const buyerName = deal.buyer_name || (deal.is_buyer ? 'Вы' : (partner && partner.username) || 'Покупатель');
  const sellerName = deal.seller_name || (deal.is_seller ? 'Вы' : (partner && partner.username) || 'Продавец');
  const rows = [];
  const fmt = (dt) => dt ? new Date(String(dt).replace(' ', 'T')).toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';

  rows.push({ icon:'💳', text: `<b>${escapeHTML(buyerName)}</b> оплатил заказ`, date: deal.created_at });

  if (deal.seller_done_at) {
    rows.push({ icon:'📦', text: `<b>${escapeHTML(sellerName)}</b>: Я выполнил`, date: deal.seller_done_at });
  }

  if (deal.status === 'completed') {
    if (deal.confirmed_at) {
      rows.push({ icon:'✅', text: `<b>${escapeHTML(buyerName)}</b> подтвердил получение`, date: deal.confirmed_at });
    } else {
      rows.push({ icon:'⏱', text: `Подтверждено автоматически (истёк 7-дневный срок)`, date: deal.auto_confirm || deal.created_at });
    }
  }

  return rows.map(r => `
    <div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
      <div style="width:24px;text-align:center;font-size:16px;flex-shrink:0;">${r.icon}</div>
      <div style="flex:1;min-width:0;">
        <div style="color:#e2e8f0;font-size:13.5px;line-height:1.35;">${r.text}</div>
        <div style="color:#64748b;font-size:11px;margin-top:2px;">${fmt(r.date)}</div>
      </div>
    </div>
  `).join('');
}

function renderActions() {
  const st = deal.status;
  if (st === 'cancelled') return '';
  if (deal.is_buyer) {
    if (st === 'pending') {
      return `<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:15px;">
        <div style="text-align:center;padding:12px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);border-radius:10px;color:#00e5ff;font-size:14px;">
          <i class="fas fa-hourglass-half"></i> Ожидайте, продавец выполняет заказ
        </div>
        <button id="cancelBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:14px;border-radius:8px;font-weight:bold;cursor:pointer;"><i class="fas fa-times-circle"></i> Отменить сделку</button>
      </div>`;
    }
    if (st === 'waiting_confirmation') {
      return `<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:15px;">
        <button id="disputeBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:14px;border-radius:8px;font-weight:bold;cursor:pointer;"><i class="fas fa-exclamation-triangle"></i> Открыть спор</button>
        <button id="confirmBtn" style="width:100%;padding:14px;background:#00e5ff;color:#000;border:none;border-radius:8px;font-weight:bold;cursor:pointer;font-size:16px;"><i class="fas fa-check"></i> Подтвердить получение</button>
      </div>`;
    }
    if (st === 'completed') {
      const reviewBlock = review
        ? `<div style="text-align:center;padding:12px;background:rgba(76,175,80,0.08);border:1px solid rgba(76,175,80,0.3);border-radius:10px;color:#4caf50;font-size:14px;margin-bottom:10px;"><i class="fas fa-star"></i> Вы уже оставили отзыв</div>`
        : `<button id="leaveReviewBtn" style="width:100%;padding:14px;background:linear-gradient(135deg,#00e5ff,#7b2ff7);color:#061014;border:none;border-radius:8px;font-weight:800;cursor:pointer;font-size:16px;margin-bottom:10px;"><i class="fas fa-star"></i> Оставить отзыв</button>`;
      return `<div style="text-align:center;color:#4caf50;font-weight:bold;padding:15px;background:rgba(76,175,80,0.1);border-radius:8px;margin-bottom:10px;">✅ Сделка успешно завершена</div>
        ${reviewBlock}
        <button id="disputeBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:12px;border-radius:8px;font-weight:bold;cursor:pointer;margin-bottom:15px;"><i class="fas fa-exclamation-triangle"></i> Открыть спор (возврат)</button>`;
    }
  }
  if (deal.is_seller) {
    if (st === 'pending') {
      return `<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:15px;">
        <button id="cancelBtn" style="background:transparent;border:1px solid #ff2e63;color:#ff2e63;width:100%;padding:14px;border-radius:8px;font-weight:bold;cursor:pointer;"><i class="fas fa-times-circle"></i> Отменить сделку</button>
        <button id="sellerDoneBtn" style="width:100%;padding:14px;background:#00e5ff;color:#000;border:none;border-radius:8px;font-weight:bold;cursor:pointer;font-size:16px;"><i class="fas fa-paper-plane"></i> Я выполнил</button>
      </div>`;
    }
    if (st === 'waiting_confirmation') {
      return `<div style="text-align:center;padding:15px;background:rgba(255,193,7,0.1);border:1px solid #ffc107;border-radius:8px;color:#ffc107;font-size:14px;">
        <i class="fas fa-hourglass-half"></i> Ожидайте подтверждения от покупателя
      </div>`;
    }
  }
  return '';
}

function renderDeal() {
  const info = statusInfo();
  const headerTitle = deal.status === 'completed' ? 'Завершённая сделка' :
    deal.status === 'waiting_confirmation' ? 'Ожидает подтверждения' :
    deal.status === 'cancelled' ? 'Отменённая сделка' : 'Активная сделка';
  document.getElementById('dealHeaderTitle').textContent = headerTitle;

  const productImage = (product && product.images && product.images.length)
    ? `<img src="${product.images[0].url}" alt="" style="width:100%;height:100%;object-fit:cover;">`
    : `<div style="width:100%;height:100%;background:#1e1e1e;display:flex;align-items:center;justify-content:center;color:#555;"><i class="fas fa-box" style="font-size:28px;"></i></div>`;

  const partnerAvatar = partner && partner.avatar
    ? `<img src="${partner.avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`
    : escapeHTML((partner && partner.username || '?')[0].toUpperCase());

  const chatBtn = deal.is_buyer || deal.is_seller
    ? `<a href="/chat.html?deal=${deal.id}" style="background:#7c3aed;color:#fff;text-decoration:none;padding:10px 14px;border-radius:10px;font-weight:bold;display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;"><i class="fas fa-comments"></i> Чат</a>` : '';

  const step1Active = deal.status !== 'cancelled';
  const step2Active = ['waiting_confirmation','completed','disputed'].includes(deal.status);
  const step3Active = deal.status === 'completed';

  document.getElementById('dealMain').innerHTML = `
    <div class="container" style="padding-bottom:100px;">
      ${timerHtml()}

      <div style="background:${info.color}20;border:1px solid ${info.color};border-radius:16px;padding:20px;text-align:center;margin-bottom:20px;">
        <div style="font-size:40px;margin-bottom:10px;">${info.icon}</div>
        <h2 style="color:${info.color};margin:0 0 5px;font-size:20px;">${info.text}</h2>
        <div style="text-align:left;margin-top:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:10px 12px;">${renderDealHistory()}</div>
      </div>

      <div class="deal-steps" style="display:flex;justify-content:space-between;margin-bottom:20px;padding:0 10px;">
        <div style="text-align:center;color:#fff;">
          <div style="width:30px;height:30px;border-radius:50%;background:${step1Active ? '#4caf50' : '#555'};display:flex;align-items:center;justify-content:center;font-weight:bold;margin:0 auto 5px;">1</div>
          <small>Оплата</small>
        </div>
        <div style="text-align:center;color:#fff;">
          <div style="width:30px;height:30px;border-radius:50%;background:${step2Active ? '#4caf50' : '#555'};display:flex;align-items:center;justify-content:center;font-weight:bold;margin:0 auto 5px;">2</div>
          <small>Выполнение</small>
        </div>
        <div style="text-align:center;color:#fff;">
          <div style="width:30px;height:30px;border-radius:50%;background:${step3Active ? '#4caf50' : '#555'};display:flex;align-items:center;justify-content:center;font-weight:bold;margin:0 auto 5px;">3</div>
          <small>Подтверждение</small>
        </div>
      </div>

      <div class="deal-partner-card" style="display:flex;align-items:center;justify-content:space-between;background:#1a1a1a;padding:15px;border-radius:12px;margin-bottom:15px;border:1px solid #333;gap:12px;">
        <a href="/profile.html?u=${encodeURIComponent(partner.username || '')}" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;text-decoration:none;color:inherit;">
          <div class="partner-avatar" style="width:50px;height:50px;border-radius:50%;background:var(--primary);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:bold;flex-shrink:0;overflow:hidden;">${partnerAvatar}</div>
          <div style="flex:1;min-width:0;overflow:hidden;">
            <div style="color:#888;font-size:12px;">${deal.is_buyer ? 'Продавец' : 'Покупатель'}</div>
            <div style="color:#fff;font-weight:bold;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(partner.username || '')}</div>
          </div>
        </a>
        ${chatBtn}
      </div>

      <div class="deal-product-card" style="display:flex;align-items:center;background:#1a1a1a;padding:15px;border-radius:12px;margin-bottom:15px;border:1px solid #333;">
        <div class="deal-product-image" style="width:80px;height:80px;border-radius:10px;overflow:hidden;margin-right:15px;flex-shrink:0;">${productImage}</div>
        <div class="deal-product-info" style="flex:1;min-width:0;">
          <div class="deal-product-title" style="color:#fff;font-weight:bold;font-size:16px;margin-bottom:5px;">${escapeHTML(product ? product.title : 'Товар')}</div>
          <div class="deal-product-price" style="color:#00e5ff;font-weight:bold;font-size:18px;">${formatPrice(deal.amount)}</div>
          <div class="deal-product-status" style="color:#888;font-size:12px;margin-top:5px;"><i class="fas fa-circle" style="color:${info.color};font-size:8px;"></i> ${info.text}</div>
        </div>
      </div>

      ${renderActions()}
      ${productDataBlock()}

      ${review ? `
      <div class="deal-section" style="margin-top:20px;">
        <h3 style="color:#fff;font-size:16px;margin-bottom:10px;">Ваш отзыв</h3>
        <div style="background:#1a1a1a;padding:15px;border-radius:10px;border:1px solid #333;">
          <div style="color:#fbbf24;font-size:16px;margin-bottom:6px;">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div>
          ${review.text ? `<div style="color:#ddd;font-size:14px;">${escapeHTML(review.text)}</div>` : ''}
        </div>
      </div>` : ''}
    </div>`;

  bindEvents();
  startDealTimer();
}

function bindEvents() {
  document.getElementById('leaveReviewBtn')?.addEventListener('click', () => {
    openReviewModal({
      dealId: deal.id,
      product: product ? { ...product, price: deal.amount } : product,
      partner,
      onSuccess: () => { loadDeal(); }
    });
  });

  document.getElementById('dataToggle')?.addEventListener('click', () => {
    const block = document.getElementById('dataBlock');
    const btn = document.getElementById('dataToggle');
    if (!block) return;
    if (block.style.display === 'none') {
      block.style.display = 'block';
      btn.textContent = 'Скрыть';
    } else {
      block.style.display = 'none';
      btn.textContent = 'Показать';
    }
  });

  document.getElementById('confirmBtn')?.addEventListener('click', () => {
    showDealModal('Подтвердить получение?', 'После этого продавец получит оплату, а сделка будет завершена.', 'fa-check-circle', async () => {
      try {
        const res = await fetch(`/api/deals/${deal.id}/confirm`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        showToast('Сделка подтверждена!', 'success');
        loadDeal();
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  document.getElementById('cancelBtn')?.addEventListener('click', () => {
    showDealModal('Отменить сделку?', 'Деньги вернутся покупателю, а товар снова станет активным.', 'fa-times-circle', async () => {
      try {
        const res = await fetch(`/api/deals/${deal.id}/cancel`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        showToast('Сделка отменена', 'info');
        loadDeal();
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  document.getElementById('disputeBtn')?.addEventListener('click', () => {
    showDealModal('Открыть спор?', 'Деньги останутся замороженными до решения администратора.', 'fa-exclamation-triangle', async () => {
      try {
        const res = await fetch(`/api/deals/${deal.id}/dispute`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        showToast('Спор открыт!', 'success');
        loadDeal();
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  document.getElementById('sellerDoneBtn')?.addEventListener('click', () => {
    showDealModal('Подтвердить выполнение?', 'Убедитесь, что вы передали товар. Покупатель получит уведомление.', 'fa-paper-plane', async () => {
      try {
        const res = await fetch(`/api/deals/${deal.id}/seller-done`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        showToast('Статус обновлён!', 'success');
        loadDeal();
      } catch (err) { showToast(err.message, 'error'); }
    });
  });
}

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

document.addEventListener('DOMContentLoaded', loadDeal);
