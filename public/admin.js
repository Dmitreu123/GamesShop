const token = localStorage.getItem('games_shop_token');
if (!token) { window.location.href = '/'; }

const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

// --- ЛОГИКА ВКЛАДОК ---
function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(`tab-${tabId}`).classList.add('active');
  document.querySelector(`.tab-btn[data-tab="${tabId}"]`).classList.add('active');

  if (tabId === 'stats') loadStats(); setTimeout(filterStatsForRole, 100);
  if (tabId === 'users') loadUsers();
  if (tabId === 'disputes') loadDisputes();
if (tabId === 'support') loadSupportChats();
  if (tabId === 'products') loadAdminProducts();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// --- СТАТИСТИКА ---
async function loadStats() {
  try {
    const res = await fetch('/api/admin/stats', { headers });
    if (!res.ok) throw new Error('Ошибка');
    const data = await res.json();
    
    document.getElementById('stats-container').innerHTML = `
      <div class="card"><h3>Комиссии со сделок</h3><div class="value">${data.commission || 0} ₽</div></div>
      <div class="card"><h3>Всего юзеров</h3><div class="value">${data.users || 0}</div></div>
      <div class="card"><h3>Всего сделок</h3><div class="value">${data.deals || 0}</div></div>
      <div class="card"><h3>Активных товаров</h3><div class="value">${data.activeProducts || 0}</div></div>
    `;
  } catch (e) { console.error(e); }
}

// --- ПОЛЬЗОВАТЕЛИ ---
async function loadUsers() {
  const q = document.getElementById('search').value;
  const sortVal = document.getElementById('sort').value;
  const [sort, order] = sortVal.split('-');

  try {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(q)}&sort=${sort}&order=${order}`, { headers });
    const data = await res.json();
    
    const tbody = document.getElementById('users-list');
    if (!data.users || data.users.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Пользователи не найдены</td></tr>';
      return;
    }

    tbody.innerHTML = data.users.map(u => `
      <tr class="${u.is_banned ? 'banned' : ''}" onclick="if(event.target.closest('button'))return; openAdminUser(${u.id});" style="cursor:pointer;">
        <td>${u.id}</td>
        <td>${u.username}</td>
        <td>${u.email}</td>
        <td>${u.balance} ₽</td>
        <td>${u.is_banned ? '🔴 Забанен' : (u.role === 'moderator' ? '🟠 Модератор' : '🟢 Активен')}</td>
        <td>
          ${u.role === 'admin' ? '👑' : 
            u.is_banned 
              ? `<button class="btn btn-unban" onclick="unban(${u.id})">Разбанить</button>`
              : `<button class="btn btn-ban" onclick="ban(${u.id})">Забанить</button>`
          }
          ${u.role !== 'admin' ? `
            <button class="btn btn-mod" style="margin-left:5px;" onclick="toggleModerator(${u.id}, '${u.role}')">
              ${u.role === 'moderator' ? 'Снять мод.' : 'Модератор'}
            </button>
          ` : ''}
        </td>
      </tr>
    `).join('');
  } catch (e) { console.error(e); }
}

// --- СПОРЫ ---
async function loadDisputes() {
  try {
    const st = adminDisputeFilter || 'open';
    const res = await fetch('/api/admin/disputes?status=' + encodeURIComponent(st), { headers });
    const data = await res.json();
    const tbody = document.getElementById('disputes-list');
    const disputes = Array.isArray(data.disputes) ? data.disputes : [];
    if (!disputes.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">' + (st === 'resolved' ? 'Завершённых споров нет' : 'Активных споров нет') + '</td></tr>';
      return;
    }
    tbody.innerHTML = disputes.map(d => {
      const isResolved = Number(d.dispute_resolved) === 1;
      const action = isResolved
        ? '<span style="color:#4caf50;font-weight:bold;">Завершён' + (d.dispute_winner === 'buyer' ? ' (покупатель)' : d.dispute_winner === 'seller' ? ' (продавец)' : '') + '</span>'
        : '<button class="btn" style="background:#2196f3;color:#fff" onclick="resolveDispute(' + d.id + ', \'buyer\')">Покупателю</button> <button class="btn" style="background:#4caf50;color:#fff" onclick="resolveDispute(' + d.id + ', \'seller\')">Продавцу</button>';
      return '<tr><td>' + d.id + '</td><td>' + escapeHTML(d.product_title || '') + '</td><td>' + escapeHTML(d.buyer_name || '') + '</td><td>' + escapeHTML(d.seller_name || '') + '</td><td>' + (d.amount || 0) + ' ₽</td><td>' + action + '</td></tr>';
    }).join('');
  } catch (e) { console.error(e); }
}

window.setAdminDisputeFilter = (st) => {
  adminDisputeFilter = st;
  document.querySelectorAll('#disputeFilters .support-filter-pill').forEach(b => b.classList.toggle('active', b.dataset.status === st));
  loadDisputes();
};
async function loadSupportChats() {
  const tbody = document.getElementById('support-list');
  try {
    const st = adminSupportFilter || 'all';
    const res = await fetch('/api/support/admin/chats?status=' + encodeURIComponent(st), { headers });
    const data = await res.json();
    const chats = Array.isArray(data) ? data : (data.chats || []);
    if (!chats.length) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Нет обращений</td></tr>'; return; }
    const sm = { open:['Открыто','status-open'], in_progress:['В работе','status-progress'], closed:['Закрыто','status-closed'] };
    supportNames = {};
    tbody.innerHTML = chats.map(c => {
      const s = sm[c.status] || sm.open;
      const num = '#' + String(c.id).padStart(4, '0');
      supportNames[c.id] = c.username || 'Пользователь';
      return '<tr><td style="font-weight:700;color:#00e5ff">' + num + '</td><td>' + escapeHTML(c.username || 'Пользователь') + '</td><td style="color:#aaa;font-size:13px">' + escapeHTML(c.last_message || 'Нет сообщений') + '</td><td><span class="ticket-status ' + s[1] + '">' + s[0] + '</span></td><td><button class="btn" style="background:#2196f3;color:#fff" onclick="openSupportChat(' + c.id + ')">Открыть</button></td></tr>';
    }).join('');
  } catch(e) { console.error(e); }
}

window.setAdminSupportFilter = (st) => {
  adminSupportFilter = st;
  document.querySelectorAll('.support-filter-pill').forEach(b => b.classList.toggle('active', b.dataset.status === st));
  loadSupportChats();
};

window.openSupportChat = async (id) => {
  currentSupportChatId = id;
  const name = supportNames[id] || 'Пользователь';
  const num = '#' + String(id).padStart(4, '0');
  document.getElementById('supportUserName').innerText = 'Чат с ' + name + ' · ' + num;
  document.getElementById('supportModal').style.display = 'flex';
  await loadAdminMessages();
  if (supportInterval) clearInterval(supportInterval);
  supportInterval = setInterval(loadAdminMessages, 3000);
};


function adminAvatarHtml(avatar, username, isStaff) {
  const initial = escapeHTML((username || 'U').trim().charAt(0).toUpperCase() || 'U');
  const bg = isStaff ? '#2196f3' : '#7c3aed';
  const fallback = '<div style="width:32px;height:32px;border-radius:50%;background:' + bg + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;">' + initial + '</div>';
  if (avatar && String(avatar).trim()) {
    return '<div style="width:32px;height:32px;border-radius:50%;overflow:hidden;flex-shrink:0;border:1px solid #333;background:' + bg + ';">' +
      '<img src="' + escapeHTML(avatar) + '" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
      '<div style="width:100%;height:100%;background:' + bg + ';color:#fff;display:none;align-items:center;justify-content:center;font-size:13px;font-weight:700;">' + initial + '</div>' +
    '</div>';
  }
  return fallback;
}

async function loadAdminMessages() {
  if (!currentSupportChatId) return;
  try {
    const res = await fetch('/api/support/admin/messages?chatId=' + currentSupportChatId, { headers });
    const data = await res.json();
    const box = document.getElementById('supportChatMessages');
    const msgs = data.messages || [];
    if (data.chat) {
      const st = data.chat.status || 'open';
      const sm = { open:['Открыто','status-open'], in_progress:['В работе','status-progress'], closed:['Закрыто','status-closed'] };
      const s = sm[st] || sm.open;
      const b = document.getElementById('supportChatStatusBadge');
      if (b) { b.textContent = s[0]; b.className = 'ticket-status ' + s[1]; }
      document.querySelectorAll('.support-status-btn').forEach(x => x.classList.toggle('active', x.dataset.status === st));
    }
    if (msgs.length) {
      box.innerHTML = msgs.map(m => {
        const staff = m.role === 'admin' || m.role === 'moderator';
        const av = adminAvatarHtml(m.avatar, m.username, staff);
        const bubble = '<div style="max-width:75%;padding:10px;border-radius:10px;font-size:13px;background:' + (staff ? '#2196f3' : '#333') + ';color:#fff;">' +
          '<div style="font-size:11px;opacity:0.75;margin-bottom:4px;">' + (staff ? 'Вы' : escapeHTML(m.username || 'Пользователь')) + (m.role === 'moderator' ? ' (Модер)' : '') + '</div>' +
          '<div>' + escapeHTML(m.text) + '</div>' +
        '</div>';
        return '<div style="display:flex;align-items:flex-end;gap:8px;justify-content:' + (staff ? 'flex-end' : 'flex-start') + ';width:100%;">' +
          (staff ? bubble + av : av + bubble) +
        '</div>';
      }).join('');
      box.scrollTop = box.scrollHeight;
    } else {
      box.innerHTML = '<div style="color:#888;text-align:center">Нет сообщений</div>';
    }
  } catch(e) { console.error(e); }
}

window.changeSupportStatus = async (st) => {
  if (!currentSupportChatId) return;
  await fetch('/api/support/admin/chat/' + currentSupportChatId + '/status', { method:'POST', headers, body: JSON.stringify({ status: st }) });
  await loadAdminMessages();
  await loadSupportChats();
};

document.getElementById('adminSupportSend')?.addEventListener('click', async () => {
  const inp = document.getElementById('adminSupportInput');
  const text = inp.value.trim();
  if (!text || !currentSupportChatId) return;
  inp.value = '';
  await fetch('/api/support/admin/message', { method:'POST', headers, body: JSON.stringify({ chatId: currentSupportChatId, text }) });
  await loadAdminMessages();
  await loadSupportChats();
});

// Функция экранирования (если ее нет в admin.js)
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag]));
}

window.closeSupportModal = function() {
  const m = document.getElementById('supportModal');
  if (m) m.style.display = 'none';
  if (typeof supportInterval !== 'undefined' && supportInterval) {
    clearInterval(supportInterval);
    supportInterval = null;
  }
};

window.adminConfirm = function(message, title='Подтвердите действие') {
  return new Promise((resolve) => {
    let st = document.getElementById('adminConfirmStyles');
    if (!st) {
      st = document.createElement('style'); st.id='adminConfirmStyles';
      st.textContent = '.ac-overlay{position:fixed;inset:0;background:rgba(0,0,0,.78);backdrop-filter:blur(6px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}.ac-card{width:100%;max-width:380px;background:#12181c;border:1px solid #263238;border-radius:20px;padding:22px;box-shadow:0 18px 50px rgba(0,0,0,.8),0 0 28px rgba(0,229,255,.12)}.ac-title{margin:0 0 10px;color:#fff;font-size:18px;font-weight:800}.ac-msg{color:#cbd5e1;font-size:14px;line-height:1.45;margin-bottom:20px}.ac-actions{display:flex;gap:10px;justify-content:flex-end}.ac-btn{padding:11px 18px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;border:1px solid #263238;background:#1b2329;color:#cbd5e1}.ac-btn.ok{border:none;background:linear-gradient(135deg,#00e5ff,#7b2ff7);color:#061014}';
      document.head.appendChild(st);
    }
    const o = document.createElement('div'); o.className='ac-overlay';
    o.innerHTML = '<div class="ac-card"><h3 class="ac-title">'+title+'</h3><div class="ac-msg">'+message+'</div><div class="ac-actions"><button class="ac-btn cancel">Отмена</button><button class="ac-btn ok">ОК</button></div></div>';
    document.body.appendChild(o);
    const done=(v)=>{o.remove();resolve(v);};
    o.querySelector('.cancel').onclick=()=>done(false);
    o.querySelector('.ok').onclick=()=>done(true);
    o.onclick=(e)=>{if(e.target===o)done(false);};
  });
};

function filterStatsForRole() {
  const role = localStorage.getItem('games_shop_role') || 'user';
  if (role !== 'admin') {
    document.querySelectorAll('#stats-container .card').forEach(c => {
      if ((c.textContent || '').includes('Комиссии')) c.remove();
    });
  }
}

let adminProductFilter = 'pending';
async function loadAdminProducts() {
  try {
    const res = await fetch('/api/admin/products?status=' + encodeURIComponent(adminProductFilter), { headers });
    const data = await res.json();
    const tbody = document.getElementById('admin-products-list');
    const products = data.products || [];
    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Товаров нет</td></tr>';
      return;
    }
    tbody.innerHTML = products.map(p => {
      const statusText = p.status === 'pending' ? 'На проверке' : p.status === 'rejected' ? 'Отклонён' : p.status === 'active' ? 'Активен' : p.status === 'removed' ? 'Снят' : p.status;
      return `<tr onclick="openAdminProduct(${p.id})" style="cursor:pointer;">
        <td>${p.id}</td>
        <td>${escapeHTML(p.title || '')}</td>
        <td>${escapeHTML(p.seller_name || '')}</td>
        <td>${p.price || 0} ₽</td>
        <td>${statusText}</td>
        <td style="color:#00e5ff;font-weight:bold;white-space:nowrap;">Открыть →</td>
      </tr>`;
    }).join('');
  } catch (e) { console.error(e); }
}

window.setAdminProductFilter = (st) => {
  adminProductFilter = st;
  document.querySelectorAll('#productFilters .support-filter-pill').forEach(b => b.classList.toggle('active', b.dataset.status === st));
  loadAdminProducts();
};
window.approveProduct = async (id) => {
  if (!(await window.adminConfirm('Одобрить товар и опубликовать?'))) return;
  await fetch(`/api/admin/products/${id}/approve`, { method: 'POST', headers });
  loadAdminProducts();
};
window.rejectProduct = async (id) => {
  const reason = await window.adminPrompt('Причина отклонения', 'Опишите причину отклонения товара...', 'Отклонить');
  if (!reason) return;
  await fetch(`/api/admin/products/${id}/reject`, { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadAdminProducts();
  closeAdminProductModal();
};

window.removeProduct = async (id) => {
  const reason = await window.adminPrompt('Причина удаления', 'Опишите причину удаления товара...', 'Удалить');
  if (!reason) return;
  await fetch(`/api/admin/products/${id}/remove`, { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadAdminProducts();
  closeAdminProductModal();
};

window.adminPrompt = function(title, placeholder, okText = 'OK') {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10002;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
    overlay.innerHTML = `<div style="background:#12181c;border:1px solid #263238;border-radius:18px;padding:18px;width:100%;max-width:380px;color:#fff;">
      <h3 style="margin:0 0 10px;font-size:18px;">${title}</h3>
      <textarea id="apmPromptInput" placeholder="${placeholder}" style="width:100%;box-sizing:border-box;min-height:80px;background:#0d1317;border:1px solid #263238;border-radius:12px;padding:10px;color:#fff;font-size:14px;outline:none;"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button type="button" id="apmPromptCancel" style="padding:10px 14px;border-radius:10px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Отмена</button>
        <button type="button" id="apmPromptOk" style="padding:10px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#00e5ff,#7b2ff7);color:#061014;font-weight:800;cursor:pointer;">${okText}</button>
      </div>
    </div>`;
    document.body.appendChild(overlay);
    const input = overlay.querySelector('#apmPromptInput');
    input.focus();
    overlay.querySelector('#apmPromptCancel').onclick = () => { overlay.remove(); resolve(null); };
    overlay.querySelector('#apmPromptOk').onclick = () => { const v = input.value.trim(); overlay.remove(); resolve(v || null); };
    overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); resolve(null); } };
  });
};

window.openAdminProduct = async function(id) {
  const modal = document.getElementById('adminProductModal');
  const body = document.getElementById('apmBody');
  const actions = document.getElementById('apmActions');
  const title = document.getElementById('apmTitle');
  modal.style.display = 'flex';
  body.innerHTML = '<div style="text-align:center;padding:20px;color:#8b98a5;">Загрузка...</div>';
  actions.innerHTML = '';
  title.textContent = 'Товар #' + id;
  try {
    const token = localStorage.getItem('games_shop_token');
    const res = await fetch('/api/admin/products/' + id + '/detail', { headers: token ? { Authorization: 'Bearer ' + token } : {} });
    if (!res.ok) throw new Error('Не удалось загрузить товар');
    const p = await res.json();
    const imgs = (p.images || []).map(img => `<img src="${escapeHTML(img.url)}" style="width:100%;max-height:200px;object-fit:contain;border-radius:10px;border:1px solid #263238;margin-bottom:8px;">`).join('');
    const statusLabel = p.status === 'pending' ? 'На проверке' : p.status === 'rejected' ? 'Отклонён' : p.status === 'active' ? 'Активен' : p.status === 'removed' ? 'Снят' : p.status;
    let gameName = p.game || '';
    try {
      const gRes = await fetch('/api/games');
      const games = await gRes.json();
      const found = (Array.isArray(games) ? games : []).find(g => g.id === p.game);
      if (found) gameName = found.name;
    } catch (e) {}
    body.innerHTML = `
      ${imgs}
      <div style="font-size:16px;font-weight:800;margin-bottom:6px;">${escapeHTML(p.title || '')}</div>
      <div style="color:#00e5ff;font-weight:800;margin-bottom:8px;">${p.price || 0} ₽</div>
      <div style="color:#8b98a5;font-size:13px;line-height:1.5;">
        Игра: <b style="color:#fff;">${escapeHTML(gameName)}</b><br>
        Продавец: <b style="color:#fff;">${escapeHTML(p.seller?.username || '')}</b><br>
        Статус: <b style="color:#fff;">${statusLabel}</b><br>
        ${p.created_at ? 'Создан: ' + new Date(p.created_at).toLocaleString('ru-RU') + '<br>' : ''}
        ${p.reject_reason ? 'Причина: <b style="color:#ff4d6d;">' + escapeHTML(p.reject_reason) + '</b><br>' : ''}
      </div>
      <div style="margin-top:10px;color:#cbd5e1;font-size:13px;line-height:1.4;white-space:pre-wrap;">${escapeHTML(p.description || '')}</div>
    `;
    let btns = '';
    btns += `<a href="/product.html?id=${p.id}" target="_blank" style="padding:10px 14px;border-radius:10px;border:none;background:#2196f3;color:#fff;font-weight:700;cursor:pointer;text-decoration:none;">Открыть товар</a>`;
    if (p.status === 'pending') {
      btns += `<button onclick="approveProduct(${p.id})" style="padding:10px 14px;border-radius:10px;border:none;background:#4caf50;color:#fff;font-weight:700;cursor:pointer;">Одобрить</button>`;
      btns += `<button onclick="rejectProduct(${p.id})" style="padding:10px 14px;border-radius:10px;border:none;background:#f44336;color:#fff;font-weight:700;cursor:pointer;">Отклонить</button>`;
    } else if (p.status === 'active') {
      btns += `<button onclick="removeProduct(${p.id})" style="padding:10px 14px;border-radius:10px;border:none;background:#f44336;color:#fff;font-weight:700;cursor:pointer;">Удалить</button>`;
    }
    btns += `<button onclick="closeAdminProductModal()" style="padding:10px 14px;border-radius:10px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>`;
    actions.innerHTML = btns;
  } catch (e) {
    body.innerHTML = '<div style="color:#ff4d6d;">' + escapeHTML(e.message) + '</div>';
    actions.innerHTML = '<button onclick="closeAdminProductModal()" style="padding:10px 14px;border-radius:10px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>';
  }
};
window.closeAdminProductModal = function() {
  const m = document.getElementById('adminProductModal');
  if (m) m.style.display = 'none';
};

window.openAdminUser = async function(id) {
  const modal = document.getElementById('adminUserModal');
  const body = document.getElementById('aumBody');
  const actions = document.getElementById('aumActions');
  const title = document.getElementById('aumTitle');
  modal.style.display = 'flex';
  body.innerHTML = '<div style="text-align:center;padding:20px;color:#8b98a5;">Загрузка...</div>';
  actions.innerHTML = '';
  title.textContent = 'Пользователь #' + id;
  try {
    const res = await fetch('/api/admin/users/' + id + '/detail', { headers });
    if (!res.ok) throw new Error('Не удалось загрузить пользователя');
    const u = await res.json();
    title.textContent = u.username || ('Пользователь #' + id);
    const roleLabel = u.role === 'admin' ? 'Админ' : u.role === 'moderator' ? 'Модератор' : 'Пользователь';
    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;margin-bottom:6px;">${escapeHTML(u.username || '')}</div>
      <div style="color:#8b98a5;font-size:13px;line-height:1.6;">
        Email: <b style="color:#fff;">${escapeHTML(u.email || '')}</b><br>
        Роль: <b style="color:#fff;">${roleLabel}</b><br>
        Баланс: <b style="color:#10b981;">${Number(u.balance || 0).toFixed(2)} ₽</b><br>
        Заморожено: <b style="color:#fbbf24;">${Number(u.frozen || 0).toFixed(2)} ₽</b><br>
        Рейтинг: <b style="color:#fbbf24;">★ ${Number(u.rating || 0).toFixed(1)}</b> (${u.reviews_count || 0} отзывов)<br>
        Сделок: <b style="color:#fff;">${u.deals_count || 0}</b><br>
        Регистрация: <b style="color:#fff;">${u.created_at ? new Date(u.created_at).toLocaleDateString('ru-RU') : '—'}</b><br>
        Статус: <b style="color:${u.is_banned ? '#ff4d6d' : '#4caf50'};">${u.is_banned ? 'Забанен' : 'Активен'}</b>
        ${u.is_banned && u.ban_reason ? '<br>Причина: <b style="color:#ff4d6d;">' + escapeHTML(u.ban_reason) + '</b>' : ''}
      </div>
    `;
    let btns = `<a href="/profile.html?u=${encodeURIComponent(u.username || '')}" target="_blank" style="padding:10px 14px;border-radius:10px;border:none;background:#2196f3;color:#fff;font-weight:700;cursor:pointer;text-decoration:none;">Открыть профиль</a>`;
    if (u.is_banned) {
      btns += `<button onclick="adminUnban(${u.id});closeAdminUserModal();" style="padding:10px 14px;border-radius:10px;border:none;background:#4caf50;color:#fff;font-weight:700;cursor:pointer;">Разбанить</button>`;
    } else {
      btns += `<button onclick="adminBan(${u.id});closeAdminUserModal();" style="padding:10px 14px;border-radius:10px;border:none;background:#f44336;color:#fff;font-weight:700;cursor:pointer;">Забанить</button>`;
    }
    if (u.role === 'moderator') {
      btns += `<button onclick="adminToggleMod(${u.id},'moderator');closeAdminUserModal();" style="padding:10px 14px;border-radius:10px;border:none;background:#f59e0b;color:#000;font-weight:700;cursor:pointer;">Снять мод.</button>`;
    } else if (u.role !== 'admin') {
      btns += `<button onclick="adminToggleMod(${u.id},'user');closeAdminUserModal();" style="padding:10px 14px;border-radius:10px;border:none;background:#f59e0b;color:#000;font-weight:700;cursor:pointer;">Сделать модером</button>`;
    }
    btns += `<button onclick="closeAdminUserModal()" style="padding:10px 14px;border-radius:10px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>`;
    actions.innerHTML = btns;
  } catch (e) {
    body.innerHTML = '<div style="color:#ff4d6d;">' + escapeHTML(e.message) + '</div>';
    actions.innerHTML = '<button onclick="closeAdminUserModal()" style="padding:10px 14px;border-radius:10px;border:1px solid #263238;background:#1b2329;color:#cbd5e1;cursor:pointer;">Закрыть</button>';
  }
};
window.closeAdminUserModal = function() {
  const m = document.getElementById('adminUserModal');
  if (m) m.style.display = 'none';
};
window.adminBan = async function(id) {
  const reason = await window.adminPrompt('Причина бана', 'Укажите причину...', 'Забанить');
  if (!reason) return;
  await fetch('/api/admin/users/' + id + '/ban', { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadUsers();
};
window.adminUnban = async function(id) {
  if (!(await window.adminConfirm('Разбанить пользователя?'))) return;
  await fetch('/api/admin/users/' + id + '/unban', { method: 'POST', headers });
  loadUsers();
};
window.adminToggleMod = async function(id, currentRole) {
  const newRole = currentRole === 'moderator' ? 'user' : 'moderator';
  if (!(await window.adminConfirm('Сменить роль на ' + newRole + '?'))) return;
  await fetch('/api/admin/users/' + id + '/role', { method: 'POST', headers, body: JSON.stringify({ role: newRole }) });
  loadUsers();
};
