import { getUser } from './auth.js';
import '/src/js/nav.js';
import { escapeHTML } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const username = urlParams.get('user') || urlParams.get('u');

let allReviews = [];
let filterStars = 'all';
let sortMode = 'new';

function plural(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'отзыв';
  if ([2,3,4].includes(m10) && ![12,13,14].includes(m100)) return 'отзыва';
  return 'отзывов';
}

function injectStyles() {
  if (document.getElementById('reviews-page-styles')) return;
  const style = document.createElement('style');
  style.id = 'reviews-page-styles';
  style.textContent = `
    #reviewsControls{max-width:800px;margin:0 auto 16px;padding:0 4px;box-sizing:border-box;}
    .rv-filters-row{display:flex;flex-direction:column;gap:10px;}
    .rv-star-filters{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;}
    .rv-chip{padding:8px 14px;border-radius:10px;background:#161d22;border:1px solid #263238;color:#cbd5e1;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;}
    .rv-chip.active{border-color:#00e5ff;color:#00e5ff;background:rgba(0,229,255,.1);}
    .rv-sort-select{width:100%;padding:10px 14px;border-radius:12px;background:#161d22;border:1px solid #263238;color:#fff;font-size:14px;outline:none;box-sizing:border-box;}
    .rv-card-item{background:#141b20;border:1px solid #263238;border-radius:16px;padding:15px;margin-bottom:12px;}
    .rv-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;}
    .rv-author{display:flex;align-items:center;gap:10px;min-width:0;}
    .rv-author-name{color:#fff;font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .rv-date{color:#8b98a5;font-size:12px;margin-top:2px;}
    .rv-item-stars{color:#fbbf24;font-size:18px;letter-spacing:2px;white-space:nowrap;}
    .rv-product-link{display:flex;align-items:center;gap:12px;background:#0d1317;border:1px solid #263238;border-radius:12px;padding:10px;text-decoration:none;margin-bottom:10px;}
    .rv-prod-info{flex:1;min-width:0;}
    .rv-prod-title{color:#fff;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .rv-prod-price{color:#00e5ff;font-size:13px;font-weight:800;margin-top:2px;}
    .rv-text{color:#dbe4eb;font-size:14px;line-height:1.45;word-break:break-word;}
  `;
  document.head.appendChild(style);
}

function ensureControls() {
  const list = document.getElementById('reviewsList');
  if (!list || document.getElementById('reviewsControls')) return;

  const controls = document.createElement('div');
  controls.id = 'reviewsControls';
  controls.innerHTML = `
    <div class="rv-filters-row">
      <div class="rv-star-filters" id="rvStarFilters">
        <button class="rv-chip active" data-star="all">Все</button>
        <button class="rv-chip" data-star="5">5★</button>
        <button class="rv-chip" data-star="4">4★</button>
        <button class="rv-chip" data-star="3">3★</button>
        <button class="rv-chip" data-star="2">2★</button>
        <button class="rv-chip" data-star="1">1★</button>
      </div>
      <select id="rvSortSelect" class="rv-sort-select">
        <option value="new">Сначала новые</option>
        <option value="old">Сначала старые</option>
        <option value="high">Сначала 5★</option>
        <option value="low">Сначала 1★</option>
      </select>
    </div>`;
  list.parentNode.insertBefore(controls, list);

  controls.querySelector('#rvStarFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('.rv-chip');
    if (!btn) return;
    filterStars = btn.dataset.star;
    controls.querySelectorAll('.rv-chip').forEach(b => b.classList.toggle('active', b === btn));
    renderList();
  });

  controls.querySelector('#rvSortSelect').addEventListener('change', (e) => {
    sortMode = e.target.value;
    renderList();
  });
}


function updateReviewsTitle(uname) {
  const titleEl = document.getElementById('reviewsTitle');
  if (!titleEl || !uname) return;
  const me = typeof getUser === 'function' ? getUser() : null;
  const isMe = me && me.username && String(me.username).toLowerCase() === String(uname).toLowerCase();
  const text = isMe ? 'Мои отзывы' : ('Отзывы пользователя ' + uname);
  titleEl.textContent = text;
  document.title = text + ' — Games Shop';
}

async function loadReviews() {
  ensureControls();
  try {
    const userRes = await fetch('/api/users/' + encodeURIComponent(username) + '/profile');
    const userData = await userRes.json();

    if (userData.user) {
      updateReviewsTitle(userData.user.username || username);
      const avg = Number(userData.user.rating || 0);
      const count = Number(userData.user.reviews_count || 0);
      const avgEl = document.getElementById('avgRating');
      if (avgEl) avgEl.textContent = avg.toFixed(1);
      const totalEl = document.getElementById('totalCount');
      if (totalEl) totalEl.textContent = `${count} ${plural(count)}`;
      const rounded = Math.round(avg);
      const starsEl = document.getElementById('starsDisplay');
      if (starsEl) starsEl.textContent = '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
    }

    const res = await fetch('/api/users/' + encodeURIComponent(username) + '/reviews');
    const data = await res.json();
    allReviews = Array.isArray(data) ? data : (data.reviews || []);
    renderList();
  } catch (err) {
    console.error(err);
    const list = document.getElementById('reviewsList');
    if (list) list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--danger);">Ошибка загрузки отзывов</div>';
  }
}

function renderList() {
  const container = document.getElementById('reviewsList');
  if (!container) return;

  let list = allReviews.slice();
  if (filterStars !== 'all') list = list.filter(r => Number(r.rating) === Number(filterStars));

  if (sortMode === 'new') list.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
  else if (sortMode === 'old') list.sort((a,b) => new Date(a.created_at) - new Date(b.created_at));
  else if (sortMode === 'high') list.sort((a,b) => Number(b.rating) - Number(a.rating));
  else if (sortMode === 'low') list.sort((a,b) => Number(a.rating) - Number(b.rating));

  if (!list.length) {
    container.innerHTML = `<div style="text-align:center;padding:40px;color:#888;">${allReviews.length ? 'Нет отзывов с такой оценкой' : 'Пока нет отзывов'}</div>`;
    return;
  }

  container.innerHTML = list.map(r => {
    const date = new Date(r.created_at).toLocaleDateString('ru-RU', { day:'numeric', month:'long', hour:'2-digit', minute:'2-digit' });
    const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);

    const avatar = r.author_avatar
      ? `<img src="${escapeHTML(r.author_avatar)}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;">`
      : `<div style="width:42px;height:42px;border-radius:50%;background:var(--primary);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:bold;">${escapeHTML((r.author_name || '?')[0].toUpperCase())}</div>`;

    const prodImg = r.product_image
      ? `<img src="${escapeHTML(r.product_image)}" style="width:52px;height:52px;border-radius:8px;object-fit:cover;">`
      : `<div style="width:52px;height:52px;border-radius:8px;background:#161d22;border:1px solid #263238;display:flex;align-items:center;justify-content:center;color:#475569;"><i class="fas fa-box"></i></div>`;

    return `<div class="rv-card-item">
      <div class="rv-card-head">
        <div class="rv-author">
          ${avatar}
          <div>
            <div class="rv-author-name">${escapeHTML(r.author_name || 'Пользователь')}</div>
            <div class="rv-date">${date}</div>
          </div>
        </div>
        <div class="rv-item-stars">${stars}</div>
      </div>
      <a href="/product.html?id=${r.product_id || ''}" class="rv-product-link">
        ${prodImg}
        <div class="rv-prod-info">
          <div class="rv-prod-title">${escapeHTML(r.product_title || 'Товар')}</div>
          <div class="rv-prod-price">${r.product_price ? Number(r.product_price) + ' ₽' : ''}</div>
        </div>
      </a>
      ${r.text ? `<div class="rv-text">${escapeHTML(r.text)}</div>` : ''}
    </div>`;
  }).join('');
}

if (!username) {
  const el = document.getElementById('reviewsList');
  if (el) el.innerHTML = '<div style="text-align:center;padding:40px;color:#fff;">Пользователь не указан</div>';
} else {
  const back = document.getElementById('backBtn');
  if (back) back.href = '/profile.html?u=' + encodeURIComponent(username);
  injectStyles();
  loadReviews();
}
