// Online tizim sinovlari (server bilan aloqasiz): mijoz chaqiradigan har bir RPC migratsiyada bor va parametr nomlari
// aynan bir xil; server funksiyalari xavfsiz yozilgan (SECURITY DEFINER + bo'sh search_path + kirish tekshiruvi);
// ega funksiyalari egalikni tekshiradi; RLS hamma jadvalda yoqilgan; uch tildagi matnlar to'liq; stikerlar server bilan mos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sql = readdirSync(join(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => readFileSync(join(root, 'supabase/migrations', f), 'utf8')).join('\n');

/** public.<nom>(parametrlar) → { name: [p_...] } */
function sqlFunctions() {
  const out = {}, re = /create or replace function public\.(\w+)\(([^)]*)\)\s*returns[\s\S]*?\$\$([\s\S]*?)\$\$;/g;
  let m;
  while ((m = re.exec(sql))) {
    const params = m[2].split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+/)[0]);
    out[m[1]] = { params, body: m[3], head: m[0].slice(0, m[0].indexOf('$$')) };
  }
  return out;
}

/** api.js dagi rpc('nom', { p_a: ..., p_b: ... }) chaqiruvlari */
function clientCalls() {
  const src = readFileSync(join(root, 'js/online/api.js'), 'utf8'), out = [];
  const re = /rpc\('(\w+)'(?:,\s*\{([^}]*)\})?\)/g; let m;
  while ((m = re.exec(src))) out.push({ name: m[1], keys: (m[2] || '').split(',').map((s) => s.trim().split(':')[0].trim()).filter(Boolean) });
  return out;
}

test('online: mijozdagi har bir RPC serverda bor, parametr nomlari mos', () => {
  const fns = sqlFunctions(), calls = clientCalls();
  assert.ok(calls.length > 50, `chaqiruvlar soni: ${calls.length}`);
  for (const c of calls) {
    const f = fns[c.name];
    assert.ok(f, `serverda yo'q: ${c.name}`);
    for (const k of c.keys) assert.ok(f.params.includes(k), `${c.name}: serverda ${k} parametri yo'q (bor: ${f.params.join(', ')})`);
  }
  // kutilgan majburiy parametrlar (default'siz) mijozda berilgan
  for (const c of calls) {
    const head = fns[c.name].head.split('returns')[0];
    for (const p of fns[c.name].params) {
      const required = new RegExp(`${p}\\s+[\\w\\[\\]]+(?!\\s+default)\\s*[,)]`).test(head) && !new RegExp(`${p}\\s+[\\w\\[\\]]+\\s+default`).test(head);
      if (required) assert.ok(c.keys.includes(p), `${c.name}: majburiy ${p} berilmagan`);
    }
  }
});

test('online: server funksiyalari SECURITY DEFINER, bo\'sh search_path va kirish tekshiruvi bilan', () => {
  const fns = sqlFunctions(), open = new Set(['log_error', 'push_poll', 'is_admin']);
  for (const [name, f] of Object.entries(fns)) {
    assert.match(f.head, /security definer/, `${name}: security definer yo'q`);
    assert.match(f.head, /set search_path = ''/, `${name}: search_path bo'sh emas`);
    if (!open.has(name)) assert.match(f.body, /private\.need_(user|member|admin|chat)\(/, `${name}: foydalanuvchi tekshirilmaydi`);
    if (name.startsWith('admin_')) assert.match(f.body, /private\.need_admin\(\)/, `${name}: ega tekshirilmaydi`);
  }
  assert.ok(Object.keys(fns).filter((n) => n.startsWith('admin_')).length >= 20);
});

test('online: ega faqat Google orqali tasdiqlangan maksuzb649@gmail.com (user_metadata ishlatilmaydi)', () => {
  const f = sqlFunctions().is_admin.body;
  assert.match(sql, /'maksuzb649@gmail\.com'/);
  assert.match(f, /email_confirmed_at is not null/);
  assert.match(f, /provider = 'google'/);
  assert.match(f, /email_verified/);
  assert.match(f, /provider <> 'google'/);                   // parolli kabi boshqa kirish usuli bo'lsa — ega emas
  assert.doesNotMatch(f, /user_metadata|raw_user_meta_data/);
  assert.match(sql, /create trigger tr_only_google before insert on auth\.users/);
});

test('online: hamma jadvalda RLS yoqilgan, mijozga yozish huquqi berilmagan', () => {
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
  assert.ok(tables.length >= 13, tables.join());
  for (const t of tables) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), `${t}: RLS yo'q`);
  assert.doesNotMatch(sql, /grant (insert|update|delete|all)[^;]* on public\.\w+[^;]* to (anon|authenticated)/i);
  assert.match(sql, /revoke execute on all functions in schema public from public, anon/);
  assert.match(sql, /grant execute on function public\.push_poll\(uuid, text\), public\.log_error\(text, text, text, text\) to anon/);
});

test('online: chat himoyasi — spam, so\'rov cheklovi, 13 yoshgacha yopiq, shaxsiy ma\'lumot yashiriladi', () => {
  const send = sqlFunctions().chat_send.body;
  assert.match(send, /rate_limit/); assert.match(send, /duplicate/); assert.match(send, /request_limit/); assert.match(send, /request_text_only/);
  assert.match(send, /new_account_media/); assert.match(send, /clean_text/);
  assert.match(sql, /raise exception 'chat_disabled'/);
  assert.match(sql, /create or replace function private\.clean_text/);
  assert.match(sql, /moderation_access/);
});

test('online: stikerlar s01–s24 (server bilan bir xil)', async () => {
  const { STICKERS, EMOJI } = await import('../js/online/stickers.js');
  assert.equal(STICKERS.length, 24);
  STICKERS.forEach((s, i) => { assert.equal(s.id, `s${String(i + 1).padStart(2, '0')}`); assert.match(s.id, /^s(0[1-9]|1[0-9]|2[0-4])$/); for (const l of ['uz', 'en', 'ru']) assert.ok(s.t[l]); });
  assert.match(sql, /\^s\(0\[1-9\]\|1\[0-9\]\|2\[0-4\]\)\$/);
  assert.ok(EMOJI.length > 80);
});

test('online: uch tildagi matnlar to\'liq va bir xil kalitlar', async () => {
  globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
  const { KEYS, tt } = await import('../js/online/i18n.js');
  const uz = new Set(KEYS.uz);
  for (const l of ['en', 'ru']) {
    assert.deepEqual(KEYS[l].filter((k) => !uz.has(k)), [], `${l}: ortiqcha kalit`);
    assert.deepEqual(KEYS.uz.filter((k) => !KEYS[l].includes(k)), [], `${l}: yetishmayotgan kalit`);
  }
  assert.equal(tt('lgGoogle'), 'GOOGLE ORQALI KIRISH');
  assert.match(tt('lgTitle'), /\u2018/);                  // o' → o‘
  // server qaytaradigan xato kodlari uchun matn bor
  for (const code of [...sql.matchAll(/raise exception '([a-z_]+)'/g)].map((m) => m[1])) assert.ok(uz.has(`e.${code}`), `xato matni yo'q: ${code}`);
});

test('online: xato kodini ajratish', async () => {
  const { errCode } = await import('../js/online/core.js');
  assert.equal(errCode({ message: 'rate_limit' }), 'rate_limit');
  assert.equal(errCode(new TypeError('Failed to fetch')), 'network');
  assert.equal(errCode({ message: 'JWT expired' }), 'not_authenticated');
});
