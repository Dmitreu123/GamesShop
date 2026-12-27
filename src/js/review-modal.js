import { getToken } from './auth.js';
import { escapeHTML, showToast } from './utils.js';

export function openReviewModal({ dealId, product, partner, onSuccess }) {
  if (document.getElementById('reviewModalOverlay')) return;

  if (!document.getElementById('review-modal-styles')) {
    const style = document.createElement('style');
    style.id = 'review-modal-styles';
    style.textContent = `
      .rv-overlay{position:fixed;inset:0;background:rgba(0,0,0,.8);backdrop-filter:blur(6px);z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;opacity:0;transition:opacity .2s;}
      .rv-overlay.open{opacity:1;}
      .rv-card{width:100%;max-width:420px;background:#12181c;border:1px solid #263238;border-radius:22px;box-shadow:0 18px 50px rgba(0,0,0,.8),0 0 28px rgba(0,229,255,.12);overflow:hidden;transform:scale(.96);transition:transform .2s;}
      .rv-overlay.open .rv-card{transform:scale(1);}
      .rv-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #1f2933;}
      .rv-title{color:#fff;font-size:18px;font-weight:800;}
      .rv-close{width:34px;height:34px;border-radius:50%;background:#1b2329;border:1px solid #263238;color:#cbd5e1;cursor:pointer;}
      .rv-body{padding:16px 20px 8px;display:flex;flex-direction:column;gap:14px;}
      .rv-product{display:flex;gap:12px;align-items:center;background:#0d1317;border:1px solid #263238;border-radius:14px;padding:10px;}
      .rv-product-img{width:56px;height:56px;border-radius:10px;overflow:hidden;background:#161d22;border:1px solid #263238;display:flex;align-items:center;justify-content:center;color:#475569;flex-shrink:0;}
      .rv-product-img img{width:100%;height:100%;object-fit:cover;}
      .rv-product-info{flex:1;min-width:0;}
      .rv-product-title{color:#fff;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .rv-product-price{color:#00e5ff;font-size:15px;font-weight:800;margin-top:2px;}
      .rv-seller{color:#8b98a5;font-size:12px;margin-top:4px;}
      .rv-stars-row{display:flex;align-items:center;justify-content:space-between;gap:10px;}
      .rv-stars{display:flex;gap:6px;}
      .rv-star{background:none;border:none;font-size:30px;line-height:1;cursor:pointer;color:#2a343c;transition:.15s;padding:0;}
      .rv-star.active{color:#fbbf24;text-shadow:0 0 12px rgba(251,191,36,.4);}
      .rv-stars-label{color:#8b98a5;font-size:13px;font-weight:600;}
      .rv-textarea{width:100%;box-sizing:border-box;background:#0d1317;border:1px solid #263238;border-radius:14px;padding:12px 14px;color:#fff;font-size:14px;outline:none;resize:vertical;min-height:96px;font-family:inherit;}
      .rv-textarea:focus{border-color:#00e5ff;box-shadow:0 0 12px rgba(0,229,255,.15);}
      .rv-footer{display:flex;gap:10px;padding:14px 20px 20px;border-top:1px solid #1f2933;background:#0e1418;}
      .rv-btn{flex:1;padding:12px 14px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;border:1px solid #263238;background:#1b2329;color:#cbd5e1;}
      .rv-btn.submit{border:none;background:linear-gradient(135deg,#00e5ff,#7b2ff7);color:#061014;box-shadow:0 6px 20px rgba(0,229,255,.25);}
    `;
    document.head.appendChild(style);
  }

  const overlay = document.createElement('div');
  overlay.id = 'reviewModalOverlay';
  overlay.className = 'rv-overlay';

  const img = product && product.images && product.images.length ? product.images[0].url : (product?.image || product?.icon || '');
  const title = product?.title || 'Товар';
  const price = product?.price || '';
  const sellerName = partner?.username || 'Продавец';

  overlay.innerHTML = `
    <div class="rv-card">
      <div class="rv-header">
        <div class="rv-title">Оставить отзыв</div>
        <button type="button" class="rv-close"><i class="fas fa-times"></i></button>
      </div>
      <div class="rv-body">
        <div class="rv-product">
          <div class="rv-product-img">${img ? `<img src="${escapeHTML(img)}" alt="">` : `<i class="fas fa-box"></i>`}</div>
          <div class="rv-product-info">
            <div class="rv-product-title">${escapeHTML(title)}</div>
            <div class="rv-product-price">${price ? `${price} ₽` : ''}</div>
            <div class="rv-seller">Продавец: <b>${escapeHTML(sellerName)}</b></div>
          </div>
        </div>
        <div class="rv-stars-row">
          <div class="rv-stars" id="rvStars">
            ${[1,2,3,4,5].map(n => `<button type="button" class="rv-star" data-val="${n}">★</button>`).join('')}
          </div>
          <div class="rv-stars-label" id="rvStarsLabel">5 из 5</div>
        </div>
        <textarea id="rvText" class="rv-textarea" rows="4" placeholder="Расскажите, как прошла сделка, качество товара, скорость выдачи..." maxlength="500"></textarea>
      </div>
      <div class="rv-footer">
        <button type="button" class="rv-btn cancel" id="rvCancel">Отмена</button>
        <button type="button" class="rv-btn submit" id="rvSubmit">Отправить отзыв</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('open'));

  let rating = 5;
  const starsEl = overlay.querySelector('#rvStars');
  const labelEl = overlay.querySelector('#rvStarsLabel');
  const updateStars = (v) => {
    rating = v;
    starsEl.querySelectorAll('.rv-star').forEach(s => s.classList.toggle('active', Number(s.dataset.val) <= v));
    labelEl.textContent = `${v} из 5`;
  };
  starsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.rv-star');
    if (b) updateStars(Number(b.dataset.val));
  });
  updateStars(5);

  const close = () => {
    overlay.classList.remove('open');
    setTimeout(() => overlay.remove(), 200);
  };
  overlay.querySelector('.rv-close').onclick = close;
  overlay.querySelector('#rvCancel').onclick = close;
  overlay.onclick = (e) => { if (e.target === overlay) close(); };

  overlay.querySelector('#rvSubmit').onclick = async () => {
    const submitBtn = overlay.querySelector('#rvSubmit');
    const text = overlay.querySelector('#rvText').value.trim();
    if (!text) return showToast('Напишите текст отзыва', 'error');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправка...';
    try {
      const token = getToken();
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {})
        },
        body: JSON.stringify({ dealId: Number(dealId), deal_id: Number(dealId), rating, text })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ошибка отправки отзыва');
      showToast('Спасибо за отзыв!', 'success');
      close();
      if (typeof onSuccess === 'function') onSuccess();
    } catch (err) {
      showToast(err.message || 'Ошибка отправки', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Отправить отзыв';
    }
  };
}
