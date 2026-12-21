import '/src/js/auth.js';
import '/src/js/nav.js';
import { getToken, isLoggedIn, getUser } from './auth.js';
import { escapeHTML, showToast } from './utils.js';

if (!isLoggedIn()) {
    location.href = '/login.html';
}

const token = getToken();
const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

const messagesContainer = document.getElementById('supportMessages');
const input = document.getElementById('supportInput');
const sendBtn = document.getElementById('supportSendBtn');
const ticketInfo = document.getElementById('chatTicketInfo');

let activeChatId = null;
let currentChat = null;
let pollTimer = null;
let ticketsFilter = 'all';
let ticketsCache = [];

const STATUS_LABELS = { open: 'Открыто', in_progress: 'В работе', closed: 'Закрыто' };
const STATUS_CLASSES = { open: 'status-open', in_progress: 'status-progress', closed: 'status-closed' };

function ticketNumber(id) {
    return '#' + String(id).padStart(4, '0');
}
function statusLabel(s) {
    return STATUS_LABELS[s] || 'Открыто';
}
function fmtDate(d) {
    if (!d) return '';
    const dt = new Date(d);
    return dt.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function updateTicketHeader(chat) {
    if (!chat) return;
    currentChat = chat;
    activeChatId = chat.id;
    if (ticketInfo) {
        ticketInfo.innerHTML = `Обращение ${ticketNumber(chat.id)} · <span class="ticket-status ${STATUS_CLASSES[chat.status] || ''}">${statusLabel(chat.status)}</span>`;
    }
}

async function initSupport() {
    const params = new URLSearchParams(location.search);
    const chatFromUrl = Number(params.get('chat') || 0);

    try {
        const url = chatFromUrl ? `/api/support/chat?chatId=${chatFromUrl}` : '/api/support/chat';
        const res = await fetch(url, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка подключения');

        updateTicketHeader(data);
        await loadMessages();

        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(loadMessages, 3000);
    } catch (e) {
        showToast(e.message, 'error');
    }
}

async function loadMessages() {
    if (!activeChatId) return;
    try {
        const res = await fetch(`/api/support/messages?chatId=${activeChatId}`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка загрузки сообщений');

        if (data.chat) updateTicketHeader(data.chat);
        const messages = data.messages || data || [];
        renderMessages(messages);
    } catch (e) {
        console.error(e);
    }
}


function supportAvatarHtml(avatar, username, isStaff) {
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

function renderMessages(messages) {
    const myId = getUser()?.id;
    if (!messages.length) {
        messagesContainer.innerHTML = '<div style="text-align:center;color:#888;margin-top:20px;">Сообщений пока нет</div>';
        return;
    }

    messagesContainer.innerHTML = messages.map(m => {
        const mine = m.sender_id === myId;
        const role = m.role;
        const name = m.username || 'Пользователь';
        const isStaff = role === 'admin' || role === 'moderator';
        const roleLabel = role === 'admin' ? ' (Админ)' : role === 'moderator' ? ' (Модератор)' : '';
        const time = new Date(m.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        const av = supportAvatarHtml(m.avatar, name, isStaff);
        const bubble = '<div class="msg ' + (mine ? 'mine' : 'theirs') + '">' +
            (!mine ? '<div style="font-size:11px;color:#2196f3;margin-bottom:4px;font-weight:bold;">' + escapeHTML(name) + roleLabel + '</div>' : '') +
            '<div>' + escapeHTML(m.text) + '</div>' +
            '<div style="font-size:10px;text-align:right;margin-top:4px;opacity:0.7;">' + time + '</div>' +
        '</div>';
        return '<div style="display:flex;align-items:flex-end;gap:8px;justify-content:' + (mine ? 'flex-end' : 'flex-start') + ';width:100%;">' +
            (mine ? bubble + av : av + bubble) +
        '</div>';
    }).join('');

    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    input.disabled = true;
    sendBtn.disabled = true;

    try {
        const res = await fetch('/api/support/message', {
            method: 'POST',
            headers,
            body: JSON.stringify({ text, chatId: activeChatId })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка отправки');
        await loadMessages();
    } catch (e) {
        showToast(e.message, 'error');
        input.value = text;
    } finally {
        input.disabled = false;
        sendBtn.disabled = false;
        input.focus();
    }
}

sendBtn.addEventListener('click', sendMessage);
input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

/* ==== Модалка "Мои обращения" ==== */
const ticketsModal = document.getElementById('ticketsModal');
const ticketsList = document.getElementById('ticketsList');

function openTicketsModal() {
    ticketsModal.classList.add('open');
    loadTickets();
}
function closeTicketsModal() {
    ticketsModal.classList.remove('open');
}

document.getElementById('supportTicketsBtn').addEventListener('click', openTicketsModal);
document.getElementById('ticketsModalClose').addEventListener('click', closeTicketsModal);
ticketsModal.addEventListener('click', (e) => {
    if (e.target === ticketsModal) closeTicketsModal();
});

document.getElementById('ticketsFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('.tickets-filter');
    if (!btn) return;
    ticketsFilter = btn.dataset.status;
    document.querySelectorAll('.tickets-filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTickets();
});

async function loadTickets() {
    try {
        const res = await fetch('/api/support/chats', { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка загрузки обращений');
        ticketsCache = Array.isArray(data) ? data : [];
        renderTickets();
    } catch (e) {
        ticketsList.innerHTML = `<div class="tickets-empty">${escapeHTML(e.message)}</div>`;
    }
}

function renderTickets() {
    let list = ticketsCache;
    if (ticketsFilter !== 'all') list = list.filter(c => c.status === ticketsFilter);

    if (!list.length) {
        ticketsList.innerHTML = '<div class="tickets-empty">Обращений пока нет</div>';
        return;
    }

    ticketsList.innerHTML = list.map(c => `
        <div class="ticket-item" data-chat-id="${c.id}">
            <div class="ticket-item-top">
                <div class="ticket-item-number">Обращение ${ticketNumber(c.id)}</div>
                <div class="ticket-status ${STATUS_CLASSES[c.status] || ''}">${statusLabel(c.status)}</div>
            </div>
            <div class="ticket-item-last">${escapeHTML(c.last_message || 'Нет сообщений')}</div>
            <div class="ticket-item-date">${fmtDate(c.last_at || c.created_at)}</div>
        </div>
    `).join('');

    ticketsList.querySelectorAll('.ticket-item').forEach(el => {
        el.addEventListener('click', () => {
            const id = Number(el.dataset.chatId);
            activeChatId = id;
            history.replaceState(null, '', `/support.html?chat=${id}`);
            closeTicketsModal();
            loadChatById(id);
        });
    });
}

async function loadChatById(id) {
    try {
        const res = await fetch(`/api/support/chat?chatId=${id}`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        updateTicketHeader(data);
        await loadMessages();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

document.getElementById('newTicketBtn').addEventListener('click', async () => {
    try {
        const res = await fetch('/api/support/chat', { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка');
        updateTicketHeader(data);
        history.replaceState(null, '', `/support.html?chat=${data.id}`);
        closeTicketsModal();
        await loadMessages();
    } catch (e) {
        showToast(e.message, 'error');
    }
});

initSupport();
