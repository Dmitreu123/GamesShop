import { getToken, isLoggedIn } from './auth.js';
import { showToast, escapeHTML } from './utils.js';

const productId = new URLSearchParams(window.location.search).get('id');
if (!productId || !isLoggedIn()) window.location.href = '/';

const COMMISSION_RATE = 0.05;
let maxAllowedPrice = 0;
let productData = null;

const RANKS = ['Без ранга','Бронза','Серебро','Золото','Платина','Алмаз','Корона','AC','Ac-мастер','Ac-доминатор','Завоеватель'];
const BINDINGS = ['Google Play','Huawei','VK','Facebook','Другое'];
const METRO_TYPES = ['Комплекты','Оружие','Броня','Обвесы','Расходники','Письма','Рюкзаки','Другое'];

const btnSave = document.getElementById('saveBtn');
const priceInput = document.getElementById('price');
const oldPriceDisplay = document.getElementById('oldPriceDisplay');
const payoutDisplay = document.getElementById('payoutDisplay');
const imagesContainer = document.getElementById('currentImages');

function getAttrs() {
  if (!productData?.attributes) return {};
  try { return typeof productData.attributes === 'string' ? JSON.parse(productData.attributes) : productData.attributes; } catch { return {}; }
}

function getProductType() {
  const t = String(productData?.title || '').toLowerCase();
  const c = String(productData?.category || '').toLowerCase();
  const tt = String(productData?.transfer_type || '').toLowerCase();
  if (c === 'accounts' || t.includes('аккаунт')) return 'accounts';
  if (tt.startsWith('metro') || t.includes('metro') || t.includes('метро')) return 'metro';
  if (c === 'items' || c === 'uc' || t.includes(' uc') || t.includes('uc ') || productData?.uc_amount || ['id','promo','ingame'].includes(tt)) return 'uc';
  return 'other';
}

function updatePriceUI() {
  const price = Number(priceInput.value) || 0;
  payoutDisplay.textContent = Math.round(price * (1 - COMMISSION_RATE));
  if (price < maxAllowedPrice) oldPriceDisplay.textContent = maxAllowedPrice + ' ₽';
  else oldPriceDisplay.textContent = '';
  if (price > maxAllowedPrice) {
    oldPriceDisplay.textContent = 'Нельзя выше ' + maxAllowedPrice + ' ₽';
    oldPriceDisplay.style.color = '#f44336';
    btnSave.disabled = true; btnSave.style.opacity = '0.5';
  } else {
    btnSave.disabled = false; btnSave.style.opacity = '1';
  }
}

async function loadProduct() {
  try {
    const token = getToken();
    const [resPub, resPriv] = await Promise.all([
      fetch(`/api/products/${productId}`),
      fetch(`/api/products/${productId}/private`, { headers: { Authorization: `Bearer ${token}` } })
    ]);
    if (!resPub.ok) throw new Error('Ошибка загрузки');
    const pub = await resPub.json();
    const priv = resPriv.ok ? await resPriv.json() : {};
    productData = { ...pub, ...priv };
    maxAllowedPrice = Number(productData.old_price || productData.price || 0);

    document.getElementById('title').value = productData.title || '';
    document.getElementById('description').value = productData.description || '';
    priceInput.value = productData.price || '';
    priceInput.max = maxAllowedPrice;
    document.getElementById('login').value = productData.login || '';
    document.getElementById('password').value = productData.password || '';
    document.getElementById('account_id').value = productData.account_id || '';
    document.getElementById('comment').value = productData.comment || '';

    imagesContainer.innerHTML = (productData.images && productData.images.length)
      ? productData.images.map(img => `<img src="${img.url}" alt="">`).join('')
      : `<span style="color:#666;">Нет фото</span>`;

    renderExtraFields();
    updatePriceUI();
  } catch (err) { showToast('Не удалось загрузить товар', 'error'); }
}

function renderExtraFields() {
  const container = document.getElementById('extraFields');
  if (!container) return;
  const type = getProductType();
  const hideDataFields = (type === 'uc' || type === 'metro');
  const dataCard = document.querySelector('.edit-card h3 i.fa-lock')?.closest('.edit-card');
  if (dataCard) {
    dataCard.querySelectorAll('.form-group').forEach(g => {
      const label = g.querySelector('label');
      if (!label) return;
      const t = label.textContent.trim();
      if (hideDataFields && (t.startsWith('Логин') || t.startsWith('Пароль') || t.startsWith('ID аккаунта'))) {
        g.style.display = 'none';
      } else {
        g.style.display = '';
      }
    });
  }
  const attrs = getAttrs();

  if (type === 'uc') {
    container.innerHTML = `<div class="edit-card">
      <h3><i class="fas fa-coins"></i> Параметры UC</h3>
      <div class="form-group"><label>Способ передачи</label>
        <select id="transfer_type">
          <option value="id" ${productData.transfer_type === 'id' ? 'selected' : ''}>ID игрока</option>
          <option value="promo" ${productData.transfer_type === 'promo' ? 'selected' : ''}>Промокод</option>
          <option value="ingame" ${productData.transfer_type === 'ingame' ? 'selected' : ''}>Внутриигровой магазин</option>
        </select></div>
      <div class="form-group"><label>Количество UC</label><input type="number" id="uc_amount" value="${productData.uc_amount || ''}"></div>
      <div class="form-group"><label>Коды / Промокоды (каждый с новой строки)</label><textarea id="keys" rows="3">${escapeHTML(productData.keys || '')}</textarea></div>
    </div>`;
  } else if (type === 'accounts') {
    container.innerHTML = `<div class="edit-card">
      <h3><i class="fas fa-user-shield"></i> Характеристики аккаунта</h3>
      <div class="form-group"><label>Способ передачи</label>
        <select id="transfer_type">
          <option value="full" ${productData.transfer_type === 'full' ? 'selected' : ''}>Полный доступ</option>
          <option value="partial" ${productData.transfer_type === 'partial' ? 'selected' : ''}>Частичный доступ</option>
        </select></div>
      <div class="form-group"><label>Уровень (1–100)</label><input type="number" id="acc_level" value="${attrs.level ?? ''}"></div>
      <div class="form-group"><label>Ур. Metro Royale (0–30)</label><input type="number" id="acc_metro" value="${attrs.metro_level ?? ''}"></div>
      <div class="form-group"><label>Прокачиваемые оружия</label><input type="number" id="acc_weapons" value="${attrs.weapons ?? ''}"></div>
      <div class="form-group"><label>Мифик скины</label><input type="number" id="acc_mythic" value="${attrs.mythic_skins ?? ''}"></div>
      <div class="form-group"><label>Спорткары</label><input type="number" id="acc_cars" value="${attrs.cars ?? ''}"></div>
      <div class="form-group"><label>Ранг</label><div class="extra-chips" id="ranksChips">${RANKS.map(r => `<button type="button" class="extra-chip ${attrs.rank === r ? 'active' : ''}" data-rank="${r}">${r}</button>`).join('')}</div></div>
      <div class="form-group"><label>Основная привязка</label><div class="extra-chips" id="bindingsChips">${BINDINGS.map(b => `<button type="button" class="extra-chip ${attrs.binding === b ? 'active' : ''}" data-binding="${b}">${b}</button>`).join('')}</div></div>
    </div>`;
    bindChips();
  } else if (type === 'metro') {
    container.innerHTML = `<div class="edit-card">
      <h3><i class="fas fa-map"></i> Metro Royale</h3>
      <div class="form-group"><label>Способ передачи</label>
        <select id="transfer_type">
          <option value="metro_with" ${productData.transfer_type === 'metro_with' ? 'selected' : ''}>Со входом в аккаунт</option>
          <option value="metro_without" ${productData.transfer_type === 'metro_without' ? 'selected' : ''}>Без входа в аккаунт</option>
        </select></div>
      <div class="form-group"><label>Тип</label><div class="extra-chips" id="metroChips">${METRO_TYPES.map(t => `<button type="button" class="extra-chip ${attrs.type === t ? 'active' : ''}" data-metro-type="${t}">${t}</button>`).join('')}</div></div>
    </div>`;
    bindMetroChips();
  } else container.innerHTML = '';
}

function bindChips() {
  let selectedRank = getAttrs().rank || '';
  let selectedBinding = getAttrs().binding || '';
  document.getElementById('ranksChips')?.addEventListener('click', e => {
    const b = e.target.closest('.extra-chip'); if (!b) return;
    selectedRank = selectedRank === b.dataset.rank ? '' : b.dataset.rank;
    document.querySelectorAll('#ranksChips .extra-chip').forEach(x => x.classList.toggle('active', x.dataset.rank === selectedRank));
  });
  document.getElementById('bindingsChips')?.addEventListener('click', e => {
    const b = e.target.closest('.extra-chip'); if (!b) return;
    selectedBinding = selectedBinding === b.dataset.binding ? '' : b.dataset.binding;
    document.querySelectorAll('#bindingsChips .extra-chip').forEach(x => x.classList.toggle('active', x.dataset.binding === selectedBinding));
  });
  window._getSelectedRank = () => selectedRank;
  window._getSelectedBinding = () => selectedBinding;
}

function bindMetroChips() {
  let selectedType = getAttrs().type || '';
  document.getElementById('metroChips')?.addEventListener('click', e => {
    const b = e.target.closest('.extra-chip'); if (!b) return;
    selectedType = selectedType === b.dataset.metroType ? '' : b.dataset.metroType;
    document.querySelectorAll('#metroChips .extra-chip').forEach(x => x.classList.toggle('active', x.dataset.metroType === selectedType));
  });
  window._getSelectedMetroType = () => selectedType;
}

priceInput.addEventListener('input', updatePriceUI);

btnSave.addEventListener('click', async () => {
  const price = Number(priceInput.value);
  if (price > maxAllowedPrice) return showToast(`Нельзя завышать цену. Максимальная: ${maxAllowedPrice} ₽`, 'error');
  btnSave.disabled = true; btnSave.textContent = 'Сохранение...';

  const fd = new FormData();
  fd.append('title', document.getElementById('title').value);
  fd.append('price', price);
  fd.append('description', document.getElementById('description').value);
  fd.append('login', document.getElementById('login').value);
  fd.append('password', document.getElementById('password').value);
  fd.append('account_id', document.getElementById('account_id').value);
  fd.append('comment', document.getElementById('comment').value);

  const type = getProductType();
  const attrs = getAttrs();

  if (type === 'uc') {
    fd.append('transfer_type', document.getElementById('transfer_type')?.value || 'id');
    fd.append('uc_amount', document.getElementById('uc_amount')?.value || '');
    fd.append('keys', document.getElementById('keys')?.value || '');
  } else if (type === 'accounts') {
    fd.append('transfer_type', document.getElementById('transfer_type')?.value || 'full');
    const newAttrs = {
      level: document.getElementById('acc_level')?.value !== '' ? Number(document.getElementById('acc_level').value) : undefined,
      metro_level: document.getElementById('acc_metro')?.value !== '' ? Number(document.getElementById('acc_metro').value) : undefined,
      weapons: document.getElementById('acc_weapons')?.value !== '' ? Number(document.getElementById('acc_weapons').value) : undefined,
      mythic_skins: document.getElementById('acc_mythic')?.value !== '' ? Number(document.getElementById('acc_mythic').value) : undefined,
      cars: document.getElementById('acc_cars')?.value !== '' ? Number(document.getElementById('acc_cars').value) : undefined,
      rank: window._getSelectedRank ? window._getSelectedRank() : attrs.rank,
      binding: window._getSelectedBinding ? window._getSelectedBinding() : attrs.binding,
      full_access: (document.getElementById('transfer_type')?.value || 'full') === 'full'
    };
    Object.keys(newAttrs).forEach(k => newAttrs[k] === undefined && delete newAttrs[k]);
    fd.append('attributes', JSON.stringify(newAttrs));
  } else if (type === 'metro') {
    fd.append('transfer_type', document.getElementById('transfer_type')?.value || 'metro_with');
    fd.append('attributes', JSON.stringify({ login: (document.getElementById('transfer_type')?.value || '') === 'metro_with', type: window._getSelectedMetroType ? window._getSelectedMetroType() : attrs.type }));
  }

  const files = document.getElementById('newImages').files;
  for (let i = 0; i < files.length; i++) fd.append('images', files[i]);

  try {
    const res = await fetch(`/api/products/${productId}`, { method: 'PUT', headers: { Authorization: `Bearer ${getToken()}` }, body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка сохранения');
    showToast('Товар обновлён!', 'success');
    setTimeout(() => window.location.href = `/product.html?id=${productId}`, 1000);
  } catch (err) {
    showToast(err.message, 'error');
    btnSave.disabled = false; btnSave.textContent = 'Сохранить изменения';
  }
});

loadProduct();
