import { getToken, isLoggedIn } from './auth.js';
import { showToast } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get('id');

if (!productId || !isLoggedIn()) window.location.href = '/';

const COMMISSION_RATE = 0.15;
let maxAllowedPrice = 0;

const btnSave = document.getElementById('saveBtn');
const priceInput = document.getElementById('price');
const oldPriceDisplay = document.getElementById('oldPriceDisplay');
const payoutDisplay = document.getElementById('payoutDisplay');
const imagesContainer = document.getElementById('currentImages');

async function loadProduct() {
    try {
        const res = await fetch(`/api/products/${productId}`);
        if (!res.ok) throw new Error('Ошибка загрузки');
        const data = await res.json();

        maxAllowedPrice = data.old_price || data.price;

        document.getElementById('title').value = data.title || '';
        document.getElementById('description').value = data.description || '';
        document.getElementById('price').value = data.price || '';
        document.getElementById('login').value = data.login || '';
        document.getElementById('password').value = data.password || '';

        updatePriceUI();

        if (data.images && data.images.length > 0) {
            imagesContainer.innerHTML = data.images.map(img => `
                <img src="${img.url}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">
            `).join('');
        } else {
            imagesContainer.innerHTML = '<span style="color: #666;">Нет фото</span>';
        }
    } catch (err) {
        showToast('Не удалось загрузить товар', 'error');
    }
}

function updatePriceUI() {
    const price = Number(priceInput.value) || 0;
    const payout = Math.round(price * (1 - COMMISSION_RATE));
    
    payoutDisplay.textContent = payout;
    
    if (price < maxAllowedPrice) {
        oldPriceDisplay.textContent = maxAllowedPrice + ' ₽';
        oldPriceDisplay.style.color = '#f44336';
    } else {
        oldPriceDisplay.textContent = '';
    }

    if (price > maxAllowedPrice) {
        oldPriceDisplay.textContent = 'Нельзя выше ' + maxAllowedPrice + ' ₽';
        oldPriceDisplay.style.color = '#f44336';
        btnSave.disabled = true;
        btnSave.style.opacity = '0.5';
    } else {
        btnSave.disabled = false;
        btnSave.style.opacity = '1';
    }
}

priceInput.addEventListener('input', updatePriceUI);

btnSave.addEventListener('click', async () => {
    const price = Number(priceInput.value);
    if (price > maxAllowedPrice) {
        return showToast('Нельзя завышать цену!', 'error');
    }

    btnSave.disabled = true;
    btnSave.textContent = 'Сохранение...';

    const fd = new FormData();
    fd.append('title', document.getElementById('title').value);
    fd.append('price', price);
    fd.append('description', document.getElementById('description').value);
    fd.append('login', document.getElementById('login').value);
    fd.append('password', document.getElementById('password').value);

    const files = document.getElementById('newImages').files;
    for (let i = 0; i < files.length; i++) {
        fd.append('images', files[i]);
    }

    try {
        const res = await fetch(`/api/products/${productId}`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${getToken()}` },
            body: fd
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка сохранения');

        showToast('Товар обновлен!', 'success');
        setTimeout(() => { window.location.href = `/product.html?id=${productId}`; }, 1000);
        
    } catch (err) {
        showToast(err.message, 'error');
        btnSave.disabled = false;
        btnSave.textContent = 'Сохранить изменения';
    }
});

loadProduct();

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

  btnSave.disabled = true;
  btnSave.textContent = 'Сохранение...';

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
    const newAttrs = { login: (document.getElementById('transfer_type')?.value || '') === 'metro_with', type: window._getSelectedMetroType ? window._getSelectedMetroType() : attrs.type };
    fd.append('attributes', JSON.stringify(newAttrs));
  }

  const files = document.getElementById('newImages').files;
  for (let i = 0; i < files.length; i++) fd.append('images', files[i]);

  try {
    const res = await fetch(`/api/products/${productId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${getToken()}` },
      body: fd
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка сохранения');
    showToast('Товар обновлён!', 'success');
    setTimeout(() => window.location.href = `/product.html?id=${productId}`, 1000);
  } catch (err) {
    showToast(err.message, 'error');
    btnSave.disabled = false;
    btnSave.textContent = 'Сохранить изменения';
  }
});

loadProduct();
