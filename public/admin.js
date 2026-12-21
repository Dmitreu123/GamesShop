const token = localStorage.getItem('games_shop_token');
if (!token) { window.location.href = '/'; }

const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

// --- ЛОГИКА ВКЛАДОК ---
function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(`tab-${tabId}`).classList.add('active');
  document.querySelector(`.tab-btn[data-tab="${tabId}"]`).classList.add('active');

  if (tabId === 'stats') loadStats();
  if (tabId === 'users') loadUsers();
  if (tabId === 'disputes') loadDisputes();
if (tabId === 'support') loadSupportChats();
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
      <tr class="${u.is_banned ? 'banned' : ''}">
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
    const res = await fetch('/api/admin/disputes', { headers });
    const data = await res.json();
    const tbody = document.getElementById('disputes-list');
    
    if (!data.disputes || data.disputes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Активных споров нет</td></tr>';
      return;
    }

    tbody.innerHTML = data.disputes.map(d => `
      <tr>
        <td>${d.id}</td>
        <td>${d.product_title}</td>
        <td>${d.buyer_name} <br><small style="color:#888">${d.buyer_email}</small></td>
        <td>${d.seller_name} <br><small style="color:#888">${d.seller_email}</small></td>
<td>${d.amount} ₽</td>
<td>
  <button class="btn" style="background:#2196f3; color:#fff; margin-right:5px;" onclick="window.open('/deal.html?id=${d.id}', '_blank')">💬 В чат</button>
  <button class="btn btn-ban" onclick="resolveDispute(${d.id}, 'buyer')">За покупателя</button>
  <button class="btn btn-unban" onclick="resolveDispute(${d.id}, 'seller')">За продавца</button>
</td>
      </tr>
    `).join('');
  } catch (e) { console.error(e); }
}

// --- ДЕЙСТВИЯ ---
window.ban = async (id) => {
  const reason = prompt('Причина бана:', 'Нарушение правил');
  if (reason === null) return;
  await fetch(`/api/admin/users/${id}/ban`, { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadUsers();
};

window.unban = async (id) => {
  if (!(await window.adminConfirm('Разбанить пользователя?'))) return;
  await fetch(`/api/admin/users/${id}/unban`, { method: 'POST', headers });
  loadUsers();
};

window.toggleModerator = async (id, currentRole) => {
  const newRole = currentRole === 'moderator' ? 'user' : 'moderator';
  if (!(await window.adminConfirm(`Сменить роль на ${newRole}?`))) return;
  await fetch(`/api/admin/users/${id}/role`, { method: 'POST', headers, body: JSON.stringify({ role: newRole }) });
  loadUsers();
};

window.resolveDispute = async (dealId, winner) => {
  if (!(await window.adminConfirm(`Решить спор в пользу ${winner === 'buyer' ? 'покупателя' : 'продавца'}?`))) return;
  await fetch(`/api/admin/disputes/${dealId}/resolve`, { method: 'POST', headers, body: JSON.stringify({ winner }) });
  loadDisputes();
};

// --- СОБЫТИЯ ПОИСКА И СОРТИРОВКИ ---
let searchTimeout;
document.getElementById('search')?.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(loadUsers, 500);
});
document.getElementById('sort')?.addEventListener('change', loadUsers);

// === ПРОВЕРКА РОЛИ ДЛЯ ИНТЕРФЕЙСА ===
const myRole = localStorage.getItem('games_shop_role');
if (myRole !== 'admin') {
  const usersTab = document.querySelector('.tab-btn[data-tab="users"]');
  if (usersTab) usersTab.style.display = 'none';
}
// Запуск
switchTab('stats');


// === ЛОГИКА ПОДДЕРЖКИ ===
let adminSupportFilter = 'all';
let currentSupportChatId = null;
let supportInterval = null;
let supportNames = {};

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
