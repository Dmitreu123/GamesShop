import express from 'express';
import db from '../db.js';
import { authRequired } from '../auth.js';

const router = express.Router();

function isStaff(req) {
    return req.user && (req.user.role === 'admin' || req.user.role === 'moderator');
}

function adminRequired(req, res, next) {
    if (!isStaff(req)) return res.status(403).json({ error: 'Доступ запрещен' });
    next();
}

function ticketNumber(id) {
    return '#' + String(id).padStart(4, '0');
}

function formatChat(chat) {
    if (!chat) return chat;
    return { ...chat, ticket_number: ticketNumber(chat.id) };
}

function getOrCreateUserChat(userId, chatId = null) {
    if (chatId) {
        return db.prepare('SELECT * FROM support_chats WHERE id = ? AND user_id = ?').get(Number(chatId), userId);
    }

    let chat = db.prepare(
        "SELECT * FROM support_chats WHERE user_id = ? AND status IN ('open','in_progress') ORDER BY id DESC LIMIT 1"
    ).get(userId);

    if (!chat) {
        const result = db.prepare('INSERT INTO support_chats (user_id) VALUES (?)').run(userId);
        chat = { id: result.lastInsertRowid, user_id: userId, status: 'open' };

        const admin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
        if (admin) {
            db.prepare('INSERT INTO support_messages (chat_id, sender_id, text) VALUES (?, ?, ?)')
                .run(chat.id, admin.id, 'Здравствуйте! Вы обратились в техподдержку Games Shop. Опишите вашу проблему, и модератор скоро ответит вам.');
        }
    }
    return chat;
}

// 1. Список обращений пользователя
router.get('/chats', authRequired, (req, res) => {
    const rows = db.prepare(`
        SELECT c.*,
            (SELECT text FROM support_messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
            (SELECT created_at FROM support_messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_at,
            (SELECT COUNT(*) FROM support_messages m WHERE m.chat_id = c.id) AS messages_count
        FROM support_chats c
        WHERE c.user_id = ?
        ORDER BY COALESCE(last_at, c.created_at) DESC
    `).all(req.user.id);

    res.json(rows.map(formatChat));
});

// 2. Получить чат по ID или текущий/новый
router.get('/chat', authRequired, (req, res) => {
    const chatId = Number(req.query.chatId || req.query.chat || 0);
    const chat = getOrCreateUserChat(req.user.id, chatId || null);
    if (!chat) return res.status(404).json({ error: 'Обращение не найдено' });
    res.json(formatChat(chat));
});

// 3. Сообщения чата
router.get('/messages', authRequired, (req, res) => {
    const chatId = Number(req.query.chatId || req.query.chat || 0);
    const chat = getOrCreateUserChat(req.user.id, chatId || null);
    if (!chat) return res.status(404).json({ error: 'Чат не найден' });

    const messages = db.prepare(`
        SELECT m.*, u.username, u.avatar, u.role
        FROM support_messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.chat_id = ?
        ORDER BY m.id ASC
    `).all(chat.id);

    res.json({ chat: formatChat(chat), messages });
});

// 4. Отправить сообщение
router.post('/message', authRequired, (req, res) => {
    const { text, chatId } = req.body || {};
    if (!text || !String(text).trim()) return res.status(400).json({ error: 'Пустое сообщение' });

    const chat = getOrCreateUserChat(req.user.id, chatId || null);
    if (!chat) return res.status(404).json({ error: 'Чат не найден' });
    if (chat.status === 'closed') {
        return res.status(400).json({ error: 'Обращение закрыто. Создайте новое обращение.' });
    }

    db.prepare('INSERT INTO support_messages (chat_id, sender_id, text) VALUES (?, ?, ?)')
        .run(chat.id, req.user.id, String(text).trim());

    res.json({ ok: true, chatId: chat.id });
});

/* ================== АДМИН / МОДЕРАТОР ================== */

// Список всех обращений с фильтром по статусу
router.get('/admin/chats', authRequired, adminRequired, (req, res) => {
    const status = String(req.query.status || 'all');
    const base = `
        SELECT c.*, u.username, u.avatar, u.role AS user_role,
            (SELECT text FROM support_messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
            (SELECT created_at FROM support_messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_at,
            (SELECT COUNT(*) FROM support_messages m WHERE m.chat_id = c.id) AS messages_count
        FROM support_chats c
        JOIN users u ON u.id = c.user_id
    `;

    let rows;
    if (status === 'all') {
    rows = db.prepare(base + " WHERE c.status != 'closed' ORDER BY COALESCE(last_at, c.created_at) DESC").all();
  } else {
        rows = db.prepare(base + ' WHERE c.status = ? ORDER BY COALESCE(last_at, c.created_at) DESC').all(status);
    }
    res.json(rows.map(formatChat));
});

// Сообщения обращения для админа
router.get('/admin/messages', authRequired, adminRequired, (req, res) => {
    const chatId = Number(req.query.chatId || 0);
    if (!chatId) return res.status(400).json({ error: 'Не указан chatId' });

    const chat = db.prepare('SELECT * FROM support_chats WHERE id = ?').get(chatId);
    if (!chat) return res.status(404).json({ error: 'Обращение не найдено' });

    const messages = db.prepare(`
        SELECT m.*, u.username, u.avatar, u.role
        FROM support_messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.chat_id = ?
        ORDER BY m.id ASC
    `).all(chatId);

    res.json({ chat: formatChat(chat), messages });
});

// Ответ админа/модератора
router.post('/admin/message', authRequired, adminRequired, (req, res) => {
    const { chatId, text } = req.body || {};
    if (!chatId || !text || !String(text).trim()) {
        return res.status(400).json({ error: 'Пустое сообщение или не указан chatId' });
    }

    const chat = db.prepare('SELECT * FROM support_chats WHERE id = ?').get(Number(chatId));
    if (!chat) return res.status(404).json({ error: 'Обращение не найдено' });

    db.prepare('INSERT INTO support_messages (chat_id, sender_id, text) VALUES (?, ?, ?)')
        .run(chat.id, req.user.id, String(text).trim());

    if (chat.status === 'open') {
        db.prepare("UPDATE support_chats SET status = 'in_progress' WHERE id = ?").run(chat.id);
    }

    res.json({ ok: true });
});

// Смена статуса обращения
router.post('/admin/chat/:id/status', authRequired, adminRequired, (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    const allowed = ['open', 'in_progress', 'closed'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });

    const chat = db.prepare('SELECT * FROM support_chats WHERE id = ?').get(id);
    if (!chat) return res.status(404).json({ error: 'Обращение не найдено' });

    db.prepare('UPDATE support_chats SET status = ? WHERE id = ?').run(status, id);
    res.json({ ok: true });
});

export default router;
