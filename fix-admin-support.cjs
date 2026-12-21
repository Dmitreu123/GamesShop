const fs = require('fs');
const newJs = fs.readFileSync('/tmp/admin_support_js.txt', 'utf8');
const newTab = fs.readFileSync('/tmp/admin_support_tab.html', 'utf8');
const newModal = fs.readFileSync('/tmp/admin_support_modal.html', 'utf8');

/* 1. public/admin.js */
let js = fs.readFileSync('public/admin.js', 'utf8');
if (!js.includes('let adminSupportFilter')) {
  js = js.replace('let currentSupportChatId = null;', "let adminSupportFilter = 'all';\nlet currentSupportChatId = null;");
}
js = js.replace(
  /async function loadSupportChats\(\)[\s\S]*?(?=\/\/ Функция экранирования)/,
  newJs + '\n\n'
);
fs.writeFileSync('public/admin.js', js);
console.log('✅ public/admin.js обновлён');

/* 2. admin.html */
let html = fs.readFileSync('admin.html', 'utf8');

const style = `
<style id="admin-support-styles">
  .support-filters { display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap; }
  .support-filter-pill { padding:8px 12px; border-radius:10px; background:#1b2329; border:1px solid #263238; color:#cbd5e1; font-size:13px; font-weight:600; cursor:pointer; }
  .support-filter-pill.active { border-color:#00e5ff; color:#00e5ff; background:rgba(0,229,255,0.1); }
  .ticket-status { padding:3px 8px; border-radius:7px; font-size:11px; font-weight:700; display:inline-block; }
  .ticket-status.status-open { background:rgba(33,150,243,0.2); color:#60a5fa; }
  .ticket-status.status-progress { background:rgba(245,158,11,0.2); color:#fbbf24; }
  .ticket-status.status-closed { background:rgba(107,114,128,0.25); color:#9ca3af; }
  .support-status-btn { padding:6px 10px; border-radius:8px; background:#161d22; border:1px solid #263238; color:#cbd5e1; font-size:12px; font-weight:600; cursor:pointer; }
  .support-status-btn.active { border-color:#00e5ff; color:#00e5ff; background:rgba(0,229,255,0.12); }
</style>
`;

if (!html.includes('admin-support-styles')) {
  html = html.replace('</head>', style + '\n</head>');
}

html = html.replace(
  /<!-- ВКЛАДКА: ПОДДЕРЖКА -->[\s\S]*?<!-- МОДАЛЬНОЕ ОКНО ЧАТА -->/,
  newTab + '\n\n<!-- МОДАЛЬНОЕ ОКНО ЧАТА -->'
);

html = html.replace(
  /<!-- МОДАЛЬНОЕ ОКНО ЧАТА -->[\s\S]*?(?=<script src="\/admin\.js"><\/script>)/,
  newModal + '\n\n'
);

fs.writeFileSync('admin.html', html);
console.log('✅ admin.html обновлён');
