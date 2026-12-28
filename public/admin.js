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
      const statusText = p.status === 'pending' ? 'На проверке' : p.status === 'rejected' ? 'Отклонён' : p.status === 'active' ? 'Активен' : p.status;
      const openLink = `<a href="/product.html?id=${p.id}" target="_blank" class="btn" style="background:#2196f3;color:#fff;text-decoration:none;padding:6px 10px;border-radius:5px;font-size:12px;font-weight:bold;margin-right:4px;">Открыть</a>`;
      let actions = openLink;
      if (p.status === 'pending') {
        actions += `<button class="btn" style="background:#4caf50;color:#fff" onclick="approveProduct(${p.id})">Одобрить</button> <button class="btn" style="background:#f44336;color:#fff" onclick="rejectProduct(${p.id})">Отклонить</button>`;
      } else if (p.status === 'active') {
        actions += `<button class="btn" style="background:#f44336;color:#fff" onclick="removeProduct(${p.id})">Удалить</button>`;
      } else if (p.status === 'rejected') {
        actions += `<span style="color:#f44336;font-size:12px;">${escapeHTML(p.reject_reason || '')}</span>`;
      } else if (p.status === 'removed') {
        actions += `<span style="color:#f44336;font-size:12px;">Снят: ${escapeHTML(p.reject_reason || '')}</span>`;
      }
      return `<tr><td>${p.id}</td><td>${escapeHTML(p.title || '')}</td><td>${escapeHTML(p.seller_name || '')}</td><td>${p.price || 0} ₽</td><td>${statusText}</td><td>${actions}</td></tr>`;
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
  const reason = prompt('Причина отклонения:');
  if (!reason || !reason.trim()) return;
  await fetch(`/api/admin/products/${id}/reject`, { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadAdminProducts();
};

window.removeProduct = async (id) => {
  const reason = prompt('Причина удаления товара:');
  if (!reason || !reason.trim()) return;
  await fetch(`/api/admin/products/${id}/remove`, { method: 'POST', headers, body: JSON.stringify({ reason }) });
  loadAdminProducts();
};
