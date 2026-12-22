/* ============================================================
   Мастер продажи — 5 шагов (UC, Аккаунты, Metro, остальные)
   Комиссия везде 5%
   ============================================================ */

import { getToken, getUser } from './auth.js';
import { escapeHTML, showToast } from './utils.js';

const COMMISSION_RATE = 0.05; // 5% везде
const MIN_PRICE = 50;
const PREMIUM_PRICE = 19;
const BOOST_PRICE = 9;
const PREMIUM_FREE = true;

const UC_PRESETS = [
  10, 60, 120, 180, 325, 355, 360, 385, 660, 720, 960, 985,
  1045, 1320, 1800, 1920, 1950, 2125, 2460, 3850, 4000, 4510,
  5650, 8100, 8400, 15200, 16200, 16800, 24300, 32400, 33600,
  40500, 42000, 81000, 84000
];

const ACCOUNT_RANKS = ['Без ранга','Бронза','Серебро','Золото','Платина','Алмаз','Корона','AC','Ac-мастер','Ac-доминатор','Завоеватель'];
const ACCOUNT_BINDINGS = ['Google Play','Huawei','VK','Facebook','Другое'];

function compressImage(file, maxSide = 1600, quality = 0.8) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith('image/')) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.width, h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) { h = Math.round(h * maxSide / w); w = maxSide; }
        else { w = Math.round(w * maxSide / h); h = maxSide; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) return resolve(file);
        resolve(new File([blob], (file.name || 'photo').replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
      }, 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

const METRO_TYPES = ['Комплекты','Оружие','Броня','Обвесы','Расходники','Письма','Рюкзаки','Другое'];

let state = {
  step: 1,
  game: null,
  category: null,
  categoryTitle: '',
  title: '',
  description: '',
  transferType: 'full',
  ucAmount: null,
  customUc: '',
  autoTitle: false,
  account: { level:'', rank:'', weapons:'', mythic_skins:'', cars:'', metro_level:'', binding:'' },
  metro: { type: '' },
  images: [],
  price: 0,
  keys: '',
  login: '',
  password: '',
  accountId: '',
  comment: '',
  wantPremium: true,
  wantAutoBoost: false
};

let gamesList = [];

function injectStyles() {
  if (document.getElementById('uc-sell-styles')) return;
  const style = document.createElement('style');
  style.id = 'uc-sell-styles';
  style.textContent = `
    .uc-chips-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .uc-chip { padding: 9px 13px; border-radius: 12px; background: #161d22; border: 1px solid #263238; color: #dbe4eb; font-size: 13px; font-weight: 600; cursor: pointer; transition: .2s; }
    .uc-chip.active { border-color: #00e5ff; color: #00e5ff; background: rgba(0,229,255,0.12); box-shadow: 0 0 10px rgba(0,229,255,0.2); }
    .uc-price-grid { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: end; margin-top: 10px; }
    .uc-price-card { background: #141b20; border: 1px solid #263238; border-radius: 14px; padding: 10px 12px; }
    .uc-price-card.income { border-color: rgba(16,185,129,0.4); }
    .uc-price-card .sell-label { margin-top: 0; margin-bottom: 6px; display: block; }
    .uc-price-card .sell-input { background: transparent !important; border: none !important; padding: 4px 0 !important; font-size: 18px !important; font-weight: 700 !important; width: 100%; }
    .uc-price-card.income .sell-input { color: #10b981 !important; }
    .uc-price-swap { color: #00e5ff; font-size: 16px; padding-bottom: 16px; opacity: .8; }
    .uc-transfer-summary { display: flex; align-items: center; gap: 12px; padding: 14px; background: #141b20; border: 1px solid #263238; border-radius: 14px; margin-bottom: 16px; }
    .uc-transfer-summary-icon { width: 42px; height: 42px; border-radius: 12px; background: rgba(0,229,255,0.12); color: #00e5ff; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
    .uc-transfer-summary-title { color: #fff; font-weight: 700; font-size: 15px; }
    .uc-transfer-summary-sub { color: #8b98a5; font-size: 12.5px; margin-top: 3px; }
    .uc-buyer-info { background: rgba(0,229,255,0.07); border: 1px solid rgba(0,229,255,0.25); border-radius: 14px; padding: 14px; margin-top: 14px; }
    .uc-buyer-info-title { color: #fff; font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
    .uc-buyer-info ul { margin: 8px 0 0 18px; padding: 0; color: #cbd5e1; font-size: 13px; }
    .uc-buyer-info li { margin-bottom: 4px; }
    .acc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .acc-grid .sell-label { margin-top: 0; margin-bottom: 4px; display: block; }
  `;
  document.head.appendChild(style);
}

function isUcCategory() {
  const t = String(state.categoryTitle || '').toLowerCase();
  const c = String(state.category || '').toLowerCase();
  return c === 'items' || c === 'uc' || t.includes('uc') || t.includes('валют') || t.includes('донат');
}
function isAccountCategory() {
  const t = String(state.categoryTitle || '').toLowerCase();
  const c = String(state.category || '').toLowerCase();
  return c === 'accounts' || c === 'account' || t.includes('аккаунт');
}
function isMetroCategory() {
  const t = String(state.categoryTitle || '').toLowerCase();
  return t.includes('metro') || t.includes('метро');
}
function getUcValue() {
  if (state.ucAmount === 'other') return Number(state.customUc) || 0;
  return Number(state.ucAmount) || 0;
}

export async function openSellModal({ gameId = null, categoryId = null, categoryTitle = '' } = {}) {
  injectStyles();
  if (gamesList.length === 0) {
    try {
      const res = await fetch('/api/games');
      gamesList = await res.json();
    } catch {
      showToast('Не удалось загрузить игры', 'error');
      return;
    }
  }

  const initialTitle = categoryTitle || '';
  const isAcc = initialTitle.toLowerCase().includes('аккаунт');
  const isUc = initialTitle.toLowerCase().includes('uc') || initialTitle.toLowerCase().includes('валют');
  const isMet = initialTitle.toLowerCase().includes('metro') || initialTitle.toLowerCase().includes('метро');

  state = {
    step: 1,
    game: gameId || null,
    category: categoryId || null,
    categoryTitle: initialTitle,
    title: '',
    description: '',
    transferType: isAcc ? 'full' : (isUc ? 'id' : (isMet ? 'metro_with' : 'full')),
    ucAmount: null,
    customUc: '',
    autoTitle: false,
    account: { level:'', rank:'', weapons:'', mythic_skins:'', cars:'', metro_level:'', binding:'' },
    metro: { type: '' },
    images: [],
    price: 0,
    keys: '',
    login: '',
    password: '',
    accountId: '',
    comment: '',
    wantPremium: true,
    wantAutoBoost: false
  };

  const modal = document.getElementById('sellModal');
  if (modal) modal.classList.add('open');
  document.body.style.overflow = 'hidden';
  render();
}

export function closeSellModal() {
  const modal = document.getElementById('sellModal');
  if (modal) modal.classList.remove('open');
  document.body.style.overflow = '';
}

const STEP_LABELS = ['Основное', 'Фото', 'Цена', 'Данные', 'Премиум'];

function render() {
  injectStyles();
  const modal = document.getElementById('sellModal');
  if (!modal) return;

  modal.innerHTML = `
    <div class="sell-modal-content">
      <button class="modal-close" id="sellModalClose"><i class="fas fa-times"></i></button>

      <div class="sell-progress">
        ${[1,2,3,4,5].map(n => `
          <div class="sell-progress-step ${state.step >= n ? 'active' : ''} ${state.step === n ? 'current' : ''}">
            <div class="sell-progress-dot">${state.step > n ? '<i class="fas fa-check"></i>' : n}</div>
            <div class="sell-progress-label">${STEP_LABELS[n-1]}</div>
          </div>
        `).join('')}
        <div class="sell-progress-line"></div>
      </div>

      <div class="sell-step-body" id="sellStepBody"></div>

      <div class="sell-step-footer">
        ${state.step > 1 ? `<button class="btn btn-outline" id="sellPrev"><i class="fas fa-arrow-left"></i> Назад</button>` : `<div></div>`}
        ${state.step < 5
          ? `<button class="btn btn-primary" id="sellNext">Далее <i class="fas fa-arrow-right"></i></button>`
          : `<button class="btn btn-primary" id="sellPublish"><i class="fas fa-check"></i> Опубликовать</button>`
        }
      </div>
    </div>
  `;

  renderStep();

  document.getElementById('sellModalClose').onclick = closeSellModal;
  document.getElementById('sellPrev')?.addEventListener('click', prevStep);
  document.getElementById('sellNext')?.addEventListener('click', nextStep);
  document.getElementById('sellPublish')?.addEventListener('click', publish);
}

function renderStep() {
  const body = document.getElementById('sellStepBody');
  if (!body) return;
  if (state.step === 1) body.innerHTML = step1();
  if (state.step === 2) body.innerHTML = step2();
  if (state.step === 3) body.innerHTML = step3();
  if (state.step === 4) body.innerHTML = step4();
  if (state.step === 5) body.innerHTML = step5();
  bindStepEvents();
}

/* -------- Шаг 1 -------- */
function step1() {
  const gameOptions = gamesList.map(g =>
    `<option value="${g.id}" ${state.game === g.id ? 'selected' : ''}>${escapeHTML(g.name)}</option>`
  ).join('');

  const currentGame = gamesList.find(g => g.id === state.game);
  const uc = isUcCategory();
  const acc = isAccountCategory();
  const metro = isMetroCategory();

  let transferHtml = '';
  if (uc) {
    transferHtml = `
      <label class="sell-label" style="margin-top:14px;">Способ передачи</label>
      <div class="sell-radio-group">
        <label class="sell-radio ${state.transferType === 'id' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="id" ${state.transferType === 'id' ? 'checked' : ''}>
          <div><div class="sell-radio-title">ID игрока</div><div class="sell-radio-desc">Донат по ID (без входа в аккаунт)</div></div>
        </label>
        <label class="sell-radio ${state.transferType === 'promo' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="promo" ${state.transferType === 'promo' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Промокод</div><div class="sell-radio-desc">Активация подарочной карты (без входа)</div></div>
        </label>
        <label class="sell-radio ${state.transferType === 'ingame' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="ingame" ${state.transferType === 'ingame' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Внутриигровой магазин</div><div class="sell-radio-desc">Донат со входом в аккаунт</div></div>
        </label>
      </div>
      <label class="sell-label" style="margin-top:14px;">Количество UC</label>
      <div class="uc-chips-grid" id="sfUcChips">
        ${UC_PRESETS.map(v => `<button type="button" class="uc-chip ${state.ucAmount === v ? 'active' : ''}" data-uc="${v}">${v} UC</button>`).join('')}
        <button type="button" class="uc-chip ${state.ucAmount === 'other' ? 'active' : ''}" data-uc="other">Другое</button>
      </div>
      <div id="sfCustomUcWrap" style="margin-top:10px; ${state.ucAmount === 'other' ? '' : 'display:none;'}">
        <input type="number" id="sfCustomUc" class="sell-input" min="1" placeholder="Введите количество UC" value="${escapeHTML(String(state.customUc || ''))}">
      </div>
    `;
  } else if (acc) {
    transferHtml = `
      <label class="sell-label" style="margin-top:14px;">Способ передачи</label>
      <div class="sell-radio-group">
        <label class="sell-radio ${state.transferType === 'full' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="full" ${state.transferType === 'full' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Полный доступ</div><div class="sell-radio-desc">Личный аккаунт с доступом ко всем привязкам</div></div>
        </label>
        <label class="sell-radio ${state.transferType === 'partial' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="partial" ${state.transferType === 'partial' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Частичный доступ</div><div class="sell-radio-desc">Без смены некоторых привязок</div></div>
        </label>
      </div>

      <div class="uc-section-title" style="margin-top:16px;color:#8b98a5;font-size:13px;font-weight:600;text-transform:uppercase;">Характеристики аккаунта</div>
      <div class="acc-grid">
        <div><label class="sell-label">Уровень (1–100)</label><input type="number" id="sfAccLevel" class="sell-input" min="1" max="100" placeholder="Напр. 65" value="${escapeHTML(String(state.account.level || ''))}"></div>
        <div><label class="sell-label">Ур. Metro Royale (0–30)</label><input type="number" id="sfAccMetro" class="sell-input" min="0" max="30" placeholder="Напр. 15" value="${escapeHTML(String(state.account.metro_level || ''))}"></div>
        <div><label class="sell-label">Прокачиваемые оружия</label><input type="number" id="sfAccWeapons" class="sell-input" min="0" max="200" placeholder="0–200" value="${escapeHTML(String(state.account.weapons || ''))}"></div>
        <div><label class="sell-label">Мифик скины</label><input type="number" id="sfAccMythic" class="sell-input" min="0" max="1000" placeholder="0–1000" value="${escapeHTML(String(state.account.mythic_skins || ''))}"></div>
        <div><label class="sell-label">Спорткары</label><input type="number" id="sfAccCars" class="sell-input" min="0" max="100" placeholder="0–100" value="${escapeHTML(String(state.account.cars || ''))}"></div>
      </div>
      <label class="sell-label" style="margin-top:12px;">Ранг</label>
      <div class="uc-chips-grid" id="sfRanksChips">
        ${ACCOUNT_RANKS.map(r => `<button type="button" class="uc-chip ${state.account.rank === r ? 'active' : ''}" data-rank="${r}">${r}</button>`).join('')}
      </div>
      <label class="sell-label" style="margin-top:12px;">Основная привязка</label>
      <div class="uc-chips-grid" id="sfBindingsChips">
        ${ACCOUNT_BINDINGS.map(b => `<button type="button" class="uc-chip ${state.account.binding === b ? 'active' : ''}" data-binding="${b}">${b}</button>`).join('')}
      </div>
    `;
  } else if (metro) {
    transferHtml = `
      <label class="sell-label" style="margin-top:14px;">Способ передачи</label>
      <div class="sell-radio-group">
        <label class="sell-radio ${state.transferType === 'metro_with' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="metro_with" ${state.transferType === 'metro_with' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Со входом в аккаунт</div><div class="sell-radio-desc">Передача предметов со входом в аккаунт</div></div>
        </label>
        <label class="sell-radio ${state.transferType === 'metro_without' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="metro_without" ${state.transferType === 'metro_without' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Без входа в аккаунт</div><div class="sell-radio-desc">Передача предметов без входа в аккаунт</div></div>
        </label>
      </div>
      <label class="sell-label" style="margin-top:12px;">Тип</label>
      <div class="uc-chips-grid" id="sfMetroTypeChips">
        ${METRO_TYPES.map(t => `<button type="button" class="uc-chip ${state.metro.type === t ? 'active' : ''}" data-metro-type="${t}">${t}</button>`).join('')}
      </div>
    `;
  } else {
    transferHtml = `
      <label class="sell-label" style="margin-top:14px;">Способ передачи</label>
      <div class="sell-radio-group">
        <label class="sell-radio ${state.transferType === 'full' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="full" ${state.transferType === 'full' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Полный доступ</div><div class="sell-radio-desc">Личный аккаунт с доступом ко всем привязкам</div></div>
        </label>
        <label class="sell-radio ${state.transferType === 'partial' ? 'active' : ''}">
          <input type="radio" name="sfTransfer" value="partial" ${state.transferType === 'partial' ? 'checked' : ''}>
          <div><div class="sell-radio-title">Частичный доступ</div><div class="sell-radio-desc">Без смены некоторых привязок</div></div>
        </label>
      </div>
    `;
  }

  const titlePlaceholder = uc
    ? `Например: ${currentGame?.name || 'PUBG Mobile'} ${getUcValue() || 60} UC`
    : `Например: ${currentGame?.name || 'PUBG Mobile'} аккаунт с 5 скинами`;

  return `
    <h2 class="sell-step-title">Основная информация</h2>

    <label class="sell-label">Игра</label>
    <select id="sfGame" class="sell-input">
      <option value="">— Выберите игру —</option>
      ${gameOptions}
    </select>

    ${transferHtml}

    <label class="sell-label" style="margin-top:14px;">Название товара</label>
    <input type="text" id="sfTitle" class="sell-input" placeholder="${escapeHTML(titlePlaceholder)}" value="${escapeHTML(state.title)}" maxlength="120">

    <label class="sell-label" style="margin-top:14px;">Описание</label>
    <textarea id="sfDescription" class="sell-input" rows="4" placeholder="Что входит в товар, условия сделки..." maxlength="2000">${escapeHTML(state.description)}</textarea>
  `;
}

/* -------- Шаг 2: Фото -------- */
function step2() {
  return `
    <h2 class="sell-step-title">Фото товара (до 10)</h2>
    <p style="color:var(--text-dim);font-size:13px;margin-bottom:14px;">Загрузите фото 4:3 в порядке выбора. Первое фото станет главным.</p>
    <div class="sell-photos-grid" id="sfPhotosGrid">
      ${state.images.map((f, i) => `
        <div class="sell-photo-item">
          <img src="${URL.createObjectURL(f)}" alt="">
          <button type="button" class="sell-photo-remove" data-idx="${i}"><i class="fas fa-times"></i></button>
          ${i === 0 ? '<div class="sell-photo-main">Главное</div>' : ''}
        </div>
      `).join('')}
      ${state.images.length < 10 ? `
        <label class="sell-photo-add">
          <i class="fas fa-plus"></i><span>Добавить</span>
          <input type="file" id="sfPhotoInput" accept="image/*" multiple>
        </label>
      ` : ''}
    </div>
  `;
}

/* -------- Шаг 3: Цена (5%) -------- */
function step3() {
  const price = Number(state.price) || 0;
  const income = price > 0 ? Math.max(0, Math.floor(price * (1 - COMMISSION_RATE))) : 0;

  return `
    <h2 class="sell-step-title">Цена товара</h2>
    <div class="uc-price-grid">
      <div class="uc-price-card">
        <label class="sell-label">Цена товара</label>
        <input type="number" id="sfPrice" class="sell-input" placeholder="50" min="${MIN_PRICE}" value="${price || ''}">
      </div>
      <div class="uc-price-swap"><i class="fas fa-arrows-alt-h"></i></div>
      <div class="uc-price-card income">
        <label class="sell-label">Доход</label>
        <input type="number" id="sfIncome" class="sell-input" placeholder="0" min="0" value="${income || ''}">
      </div>
    </div>
    <div class="sell-hint" style="margin-top:16px;">
      Минимальная цена — ${MIN_PRICE} ₽<br>
      Комиссия сервиса — 5%<br>
      После подтверждения заказа вы получите указанную сумму.
    </div>
  `;
}

/* -------- Шаг 4: Данные -------- */
function step4() {
  const uc = isUcCategory();
  const acc = isAccountCategory();

  if (uc) {
    const map = {
      id: { icon:'fas fa-id-card', title:'ID игрока', desc:'Донат по ID (без входа в аккаунт)', buyer:'Игровой ID' },
      promo: { icon:'fas fa-ticket-alt', title:'Промокод', desc:'Активация подарочной карты (без входа в аккаунт)', buyer:'Активация промокода' },
      ingame: { icon:'fas fa-store', title:'Внутриигровой магазин', desc:'Донат со входом в аккаунт', buyer:'Логин и пароль от аккаунта' }
    };
    const t = map[state.transferType] || map.id;

    return `
      <h2 class="sell-step-title">Данные товара</h2>
      <p style="color:var(--text-dim);font-size:13px;margin-bottom:14px;">Эти данные покупатель увидит только после оплаты сделки.</p>
      <div class="uc-transfer-summary">
        <div class="uc-transfer-summary-icon"><i class="${t.icon}"></i></div>
        <div>
          <div class="uc-transfer-summary-title">${t.title}</div>
          <div class="uc-transfer-summary-sub">${t.desc}</div>
        </div>
      </div>
      ${state.transferType === 'promo' ? `
        <label class="sell-label">Коды / Промокоды для автовыдачи</label>
        <p style="font-size:12px;color:#888;margin-bottom:6px;">Вставьте коды (каждый с новой строки). Покупатель получит один код после покупки.</p>
        <textarea id="sfKeys" class="sell-input" rows="4" placeholder="Код 1&#10;Код 2&#10;Код 3">${escapeHTML(state.keys || '')}</textarea>
      ` : ''}
      <label class="sell-label" style="margin-top:14px;">Сообщение / Инструкция для покупателя</label>
      <textarea id="sfComment" class="sell-input" rows="3" placeholder="Например: Привет! После оплаты пришлите ваш ID игрока...">${escapeHTML(state.comment || '')}</textarea>
      <div class="uc-buyer-info">
        <div class="uc-buyer-info-title"><i class="fas fa-box-open" style="color:#00e5ff;"></i> Покупатель укажет после оплаты</div>
        <ul><li>${t.buyer}</li></ul>
      </div>
      <div class="sell-warning"><i class="fas fa-lock"></i> <b>Данные защищены.</b> Покупатель получит их только после оплаты.</div>
    `;
  }

  const isAcc = acc || state.category === 'accounts';
  return `
    <h2 class="sell-step-title">Данные товара</h2>
    <p style="color:var(--text-dim);font-size:13px;margin-bottom:14px;">Эти данные покупатель увидит только после оплаты сделки.</p>
    ${!isAcc ? `
      <label class="sell-label">Ключи / Коды для автовыдачи</label>
      <p style="font-size:12px;color:#888;margin-bottom:6px;">Вставьте ключи (каждый с новой строки). Покупатель получит один ключ после покупки.</p>
      <textarea id="sfKeys" class="sell-input" rows="4" placeholder="Ключ 1&#10;Ключ 2&#10;Ключ 3">${escapeHTML(state.keys || '')}</textarea>
    ` : ''}
    ${isAcc ? `
      <label class="sell-label">Логин</label>
      <input type="text" id="sfLogin" class="sell-input" value="${escapeHTML(state.login || '')}" placeholder="Логин от аккаунта">
      <label class="sell-label" style="margin-top:14px;">Пароль</label>
      <div style="position:relative;">
        <input type="password" id="sfPassword" class="sell-input" value="${escapeHTML(state.password || '')}" placeholder="Пароль">
        <button type="button" id="sfTogglePass" style="position:absolute;right:10px;top:10px;background:none;border:none;color:#888;"><i class="fas fa-eye"></i></button>
      </div>
    ` : ''}
    <label class="sell-label" style="margin-top:14px;">${isAcc ? 'ID аккаунта / Ник' : 'ID игрока / Ник для зачисления'}</label>
    <input type="text" id="sfAccountId" class="sell-input" value="${escapeHTML(state.accountId || '')}" placeholder="${isAcc ? 'ID или ник' : 'Введите ваш ID или ник'}">
    <label class="sell-label" style="margin-top:14px;">Комментарий</label>
    <textarea id="sfComment" class="sell-input" rows="3" placeholder="Любая доп. информация для покупателя">${escapeHTML(state.comment || '')}</textarea>
    <div class="sell-warning"><i class="fas fa-lock"></i> <b>Данные защищены.</b> Покупатель получит их только после оплаты.</div>
  `;
}

/* -------- Шаг 5: Премиум -------- */
function step5() {
  const priceLabel = PREMIUM_FREE
    ? `<s style="color:#6a7a92;">19 ₽</s> <span style="color:#10b981;font-weight:700;">Бесплатно</span>`
    : `<b style="color:#fff;">${PREMIUM_PRICE} ₽</b>`;
  const boostLabel = PREMIUM_FREE
    ? `<s style="color:#6a7a92;">9 ₽/сутки</s> <span style="color:#10b981;font-weight:700;">Бесплатно</span>`
    : `<b style="color:#fff;">${BOOST_PRICE} ₽/сутки</b>`;

  return `
    <h2 class="sell-step-title">Продвижение товара</h2>
    <div class="sell-premium-options">
      <label class="sell-premium-card ${state.wantPremium ? 'active' : ''}">
        <input type="radio" name="sfPremium" value="premium" ${state.wantPremium ? 'checked' : ''}>
        <div class="sell-premium-icon">🚀</div>
        <div class="sell-premium-info">
          <div class="sell-premium-title">Премиум</div>
          <div class="sell-premium-desc">Товар в топе на главной и в категории. Максимум покупателей.</div>
        </div>
        <div class="sell-premium-price">${priceLabel}</div>
      </label>
      <label class="sell-premium-card ${!state.wantPremium ? 'active' : ''}">
        <input type="radio" name="sfPremium" value="normal" ${!state.wantPremium ? 'checked' : ''}>
        <div class="sell-premium-icon" style="background:#1f2937;">📦</div>
        <div class="sell-premium-info">
          <div class="sell-premium-title">Обычное размещение</div>
          <div class="sell-premium-desc">Бесплатно. Товар в общей ленте.</div>
        </div>
        <div class="sell-premium-price" style="color:#10b981;font-weight:700;">Бесплатно</div>
      </label>
    </div>
    ${state.wantPremium ? `
      <div class="sell-auto-boost">
        <div class="sell-auto-boost-info">
          <div class="sell-auto-boost-title"><i class="fas fa-clock"></i> Авто-поднятие в топ</div>
          <div class="sell-auto-boost-desc">Каждые 24 часа товар автоматически возвращается в топ</div>
        </div>
        <div class="sell-auto-boost-right">
          <div class="sell-premium-price">${boostLabel}</div>
          <label class="sell-switch">
            <input type="checkbox" id="sfAutoBoost" ${state.wantAutoBoost ? 'checked' : ''}>
            <span class="sell-switch-slider"></span>
          </label>
        </div>
      </div>
    ` : ''}
    <div class="sell-hint" style="margin-top:16px;">
      ${PREMIUM_FREE ? '🎉 Пока сервис молодой — премиум бесплатный! Воспользуйтесь, чтобы ваш товар увидели первым.' : '💡 Премиум оплачивается один раз за публикацию. Авто-поднятие — раз в сутки.'}
    </div>
  `;
}

/* -------- События -------- */
function bindStepEvents() {
  if (state.step === 1) {
    document.getElementById('sfGame')?.addEventListener('change', (e) => {
      state.game = e.target.value || null;
      renderStep();
    });

    document.querySelectorAll('input[name="sfTransfer"]').forEach(el => {
      el.addEventListener('change', (e) => {
        state.transferType = e.target.value;
        document.querySelectorAll('.sell-radio').forEach(r => r.classList.remove('active'));
        e.target.closest('.sell-radio')?.classList.add('active');
      });
    });

    // UC chips
    document.getElementById('sfUcChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.uc-chip');
      if (!btn) return;
      const val = btn.dataset.uc;
      state.ucAmount = val === 'other' ? 'other' : Number(val);
      const wrap = document.getElementById('sfCustomUcWrap');
      if (wrap) wrap.style.display = val === 'other' ? '' : 'none';
      document.querySelectorAll('#sfUcChips .uc-chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (state.autoTitle || !state.title.trim()) {
        const currentGame = gamesList.find(g => g.id === state.game);
        const amount = val === 'other' ? (state.customUc || '') : val;
        const titleInput = document.getElementById('sfTitle');
        if (titleInput && amount) {
          state.title = `${currentGame?.name || 'Игра'} ${amount} UC`;
          state.autoTitle = true;
          titleInput.value = state.title;
        }
      }
    });
    document.getElementById('sfCustomUc')?.addEventListener('input', (e) => {
      state.customUc = e.target.value;
      if (state.autoTitle || !state.title.trim()) {
        const currentGame = gamesList.find(g => g.id === state.game);
        const titleInput = document.getElementById('sfTitle');
        if (titleInput && state.customUc) {
          state.title = `${currentGame?.name || 'Игра'} ${state.customUc} UC`;
          state.autoTitle = true;
          titleInput.value = state.title;
        }
      }
    });

    // Account attrs inputs
    const bindAccInput = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', (e) => { state.account[key] = e.target.value; });
    };
    bindAccInput('sfAccLevel', 'level');
    bindAccInput('sfAccMetro', 'metro_level');
    bindAccInput('sfAccWeapons', 'weapons');
    bindAccInput('sfAccMythic', 'mythic_skins');
    bindAccInput('sfAccCars', 'cars');

    document.getElementById('sfRanksChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.uc-chip'); if (!btn) return;
      const r = btn.dataset.rank;
      state.account.rank = state.account.rank === r ? '' : r;
      document.querySelectorAll('#sfRanksChips .uc-chip').forEach(b => b.classList.toggle('active', b.dataset.rank === state.account.rank));
    });
    document.getElementById('sfBindingsChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.uc-chip'); if (!btn) return;
      const b = btn.dataset.binding;
      state.account.binding = state.account.binding === b ? '' : b;
      document.querySelectorAll('#sfBindingsChips .uc-chip').forEach(x => x.classList.toggle('active', x.dataset.binding === state.account.binding));
    });
    document.getElementById('sfMetroTypeChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.uc-chip'); if (!btn) return;
      const t = btn.dataset.metroType;
      state.metro.type = state.metro.type === t ? '' : t;
      document.querySelectorAll('#sfMetroTypeChips .uc-chip').forEach(x => x.classList.toggle('active', x.dataset.metroType === state.metro.type));
    });

    document.getElementById('sfTitle')?.addEventListener('input', (e) => { state.title = e.target.value; state.autoTitle = false; });
    document.getElementById('sfDescription')?.addEventListener('input', (e) => { state.description = e.target.value; });
  }

  if (state.step === 2) {
    document.getElementById('sfPhotoInput')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files);
      const free = 10 - state.images.length;
      for (const f of files.slice(0, free)) {
        const compressed = await compressImage(f);
        state.images.push(compressed);
      }
      renderStep();
    });
    document.querySelectorAll('.sell-photo-remove').forEach(btn => {
      btn.onclick = () => { state.images.splice(Number(btn.dataset.idx), 1); renderStep(); };
    });
  }

  if (state.step === 3) {
    const priceEl = document.getElementById('sfPrice');
    const incomeEl = document.getElementById('sfIncome');
    priceEl?.addEventListener('input', (e) => {
      const val = Number(e.target.value) || 0;
      state.price = val;
      const inc = val > 0 ? Math.max(0, Math.floor(val * (1 - COMMISSION_RATE))) : 0;
      if (incomeEl) incomeEl.value = inc || '';
    });
    incomeEl?.addEventListener('input', (e) => {
      const inc = Number(e.target.value) || 0;
      const val = inc > 0 ? Math.ceil(inc / (1 - COMMISSION_RATE)) : 0;
      state.price = val;
      if (priceEl) priceEl.value = val || '';
    });
  }

  if (state.step === 4) {
    document.getElementById('sfKeys')?.addEventListener('input', (e) => { state.keys = e.target.value; });
    document.getElementById('sfLogin')?.addEventListener('input', (e) => { state.login = e.target.value; });
    document.getElementById('sfPassword')?.addEventListener('input', (e) => { state.password = e.target.value; });
    document.getElementById('sfAccountId')?.addEventListener('input', (e) => { state.accountId = e.target.value; });
    document.getElementById('sfComment')?.addEventListener('input', (e) => { state.comment = e.target.value; });
    document.getElementById('sfTogglePass')?.addEventListener('click', () => {
      const p = document.getElementById('sfPassword');
      const i = document.querySelector('#sfTogglePass i');
      if (!p || !i) return;
      if (p.type === 'password') { p.type = 'text'; i.className = 'fas fa-eye-slash'; }
      else { p.type = 'password'; i.className = 'fas fa-eye'; }
    });
  }

  if (state.step === 5) {
    document.querySelectorAll('input[name="sfPremium"]').forEach(el => {
      el.addEventListener('change', (e) => {
        state.wantPremium = e.target.value === 'premium';
        if (!state.wantPremium) state.wantAutoBoost = false;
        renderStep();
      });
    });
    document.getElementById('sfAutoBoost')?.addEventListener('change', (e) => {
      state.wantAutoBoost = e.target.checked;
    });
  }
}

/* -------- Навигация -------- */
function validateStep() {
  if (state.step === 1) {
    if (!state.game) return 'Выберите игру';
    if (!state.title.trim()) return 'Введите название';
    if (isUcCategory()) {
      if (!state.transferType) return 'Выберите способ передачи';
      if (state.ucAmount === 'other') {
        if (!Number(state.customUc)) return 'Укажите количество UC';
      } else if (!state.ucAmount) return 'Выберите количество UC';
    }
    if (isAccountCategory()) {
      if (!state.account.rank) return 'Выберите ранг аккаунта';
      if (!state.account.binding) return 'Выберите основную привязку';
    }
    return null;
  }
  if (state.step === 2) {
    if (state.images.length === 0) return 'Загрузите хотя бы одно фото';
    return null;
  }
  if (state.step === 3) {
    if (!state.price || state.price < MIN_PRICE) return `Минимальная цена — ${MIN_PRICE} ₽`;
    return null;
  }
  if (state.step === 4 && isAccountCategory()) {
    if (!state.login.trim() || !state.password.trim()) return 'Заполните логин и пароль';
  }
  return null;
}

function nextStep() {
  const err = validateStep();
  if (err) return showToast(err, 'error');
  if (state.step < 5) { state.step++; render(); }
}
function prevStep() {
  if (state.step > 1) { state.step--; render(); }
}

/* -------- Публикация -------- */
async function publish() {
  const pubBtn = document.getElementById('sellPublish');
  if (pubBtn) {
    pubBtn.disabled = true;
    pubBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Публикация...';
  }
  console.log('[publish] start');
  const uc = isUcCategory();
  const acc = isAccountCategory() || state.category === 'accounts';

  if (acc && (!state.login.trim() || !state.password.trim())) {
    return showToast('Заполните логин и пароль', 'error');
  }

  const fd = new FormData();
  let finalTitle = state.title.trim();

  if (uc) {
    const amount = getUcValue();
    if (!finalTitle.toLowerCase().includes(String(amount))) finalTitle = `${finalTitle} ${amount} UC`;
  }

  fd.append('title', finalTitle);
  fd.append('description', state.description);
  fd.append('price', state.price);
  fd.append('game', state.game);
  fd.append('category_title', state.categoryTitle || '');

  let catText = acc ? 'accounts' : (uc ? 'items' : (isMetroCategory() ? 'items' : 'services'));
  if (state.categoryTitle) {
    const t = state.categoryTitle.toLowerCase();
    if (t.includes('аккаунт')) catText = 'accounts';
    else if (t.includes('uc') || t.includes('валют') || t.includes('донат') || t.includes('metro') || t.includes('метро')) catText = 'items';
    else catText = 'services';
  }
  fd.append('category', catText);
  fd.append('transfer_type', state.transferType);
  fd.append('uc_amount', uc ? getUcValue() : '');

  // attributes JSON
  const attrs = {};
  if (acc) {
    if (state.account.level !== '') attrs.level = Number(state.account.level);
    if (state.account.rank) attrs.rank = state.account.rank;
    if (state.account.weapons !== '') attrs.weapons = Number(state.account.weapons);
    if (state.account.mythic_skins !== '') attrs.mythic_skins = Number(state.account.mythic_skins);
    if (state.account.cars !== '') attrs.cars = Number(state.account.cars);
    if (state.account.metro_level !== '') attrs.metro_level = Number(state.account.metro_level);
    if (state.account.binding) attrs.binding = state.account.binding;
    attrs.full_access = state.transferType === 'full';
  }
  if (isMetroCategory()) {
    attrs.login = state.transferType === 'metro_with';
    if (state.metro.type) attrs.type = state.metro.type;
  }
  fd.append('attributes', JSON.stringify(attrs));

  fd.append('keys', state.keys || '');
  fd.append('login', state.login);
  fd.append('password', state.password);
  fd.append('account_id', state.accountId);
  fd.append('comment', state.comment);
  fd.append('is_premium', state.wantPremium ? 'true' : 'false');
  fd.append('auto_boost', state.wantAutoBoost ? 'true' : 'false');
  state.images.forEach(f => fd.append('images', f));

  try {
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken()}` },
      body: fd
    });
    console.log('[publish] status:', res.status);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка публикации');
    showToast('Товар опубликован!', 'success');
    closeSellModal();
    setTimeout(() => location.href = '/profile.html', 800);
  } catch (err) {
    console.error('[publish] error:', err);
    alert('ОШИБКА ПУБЛИКАЦИИ: ' + err.message);
    showToast(err.message, 'error');
    if (pubBtn) {
      pubBtn.disabled = false;
      pubBtn.innerHTML = '<i class="fas fa-check"></i> Опубликовать';
    }
  }

/* -------- Edit mode -------- */
async function loadEditData() {
  const editId = new URLSearchParams(location.search).get('edit');
  if (!editId) return;
  try {
    const res = await fetch(`/api/products/${editId}`);
    if (!res.ok) throw new Error('Ошибка загрузки');
    const data = await res.json();

    state.title = data.title || '';
    state.description = data.description || '';
    state.price = data.price || '';
    state.game = data.game || '';
    state.category = data.category || '';
    state.categoryTitle = data.category_title || data.categoryTitle || '';
    state.transferType = data.transfer_type || (isUcCategory() ? 'id' : 'full');
    state.login = data.login || '';
    state.password = data.password || '';
    state.accountId = data.account_id || '';
    state.comment = data.comment || '';
    state.keys = data.keys || '';
    if (data.uc_amount) state.ucAmount = Number(data.uc_amount);
    if (data.attributes) {
      try {
        const a = typeof data.attributes === 'string' ? JSON.parse(data.attributes) : data.attributes;
        if (isAccountCategory()) {
          state.account.level = a.level ?? '';
          state.account.rank = a.rank ?? '';
          state.account.weapons = a.weapons ?? '';
          state.account.mythic_skins = a.mythic_skins ?? '';
          state.account.cars = a.cars ?? '';
          state.account.metro_level = a.metro_level ?? '';
          state.account.binding = a.binding ?? '';
          state.transferType = a.full_access === false ? 'partial' : 'full';
        }
        if (isMetroCategory()) {
          state.transferType = a.login ? 'metro_with' : 'metro_without';
          state.metro.type = a.type ?? '';
        }
      } catch(e) {}
    }
    if (typeof render === 'function') render();
  } catch (e) {
    console.error('Ошибка загрузки:', e);
  }
}
loadEditData();
