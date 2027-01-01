// Server aloqasi (o'yinchi ID, sovg'a, xabar, yugurishlar navbati), maxfiy kirish harakati va statik tekshiruvlar:
// mijoz chaqiradigan har bir funksiya serverda bor, parol kodda yo'q, CSP xeshlari to'g'ri, PROFIL/CHAT olib tashlangan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { Live, firstRef, bootConfig } from '../js/live/live.js';
import { rpc, RpcError, SUPABASE_URL, SUPABASE_KEY } from '../js/live/net.js';
import { TapGate, zoneOf, TAPS } from '../js/admin/gate.js';
import { Save } from '../js/core/storage.js';
import * as E from '../js/logic/economy.js';
import { VERSION } from '../js/config.js';

const ROOT = new URL('..', import.meta.url).pathname;
const mem = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const json = (status, body) => new Response(body === undefined ? '' : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Kichik soxta server: tr_* funksiyalarining javob shakli haqiqiy migratsiyadagi bilan bir xil */
function fakeServer() {
  const S = { players: new Map(), grants: [], claims: new Map(), messages: [], runs: new Set(), version: 3, cfg: { sections: { prices: { heroes: { nilufar: { cost: 300 } } } } }, calls: [], fail: null, lose: null };
  globalThis.fetch = async (url, opt) => {
    const fn = String(url).split('/rpc/')[1], a = JSON.parse(opt.body); S.calls.push(fn);
    assert.equal(opt.headers.apikey, SUPABASE_KEY); assert.ok(!('Authorization' in opt.headers) && !('authorization' in opt.headers), 'faqat apikey sarlavhasi');
    if (S.fail === fn) throw new TypeError('Failed to fetch');
    const p = a.p_id && S.players.get(a.p_id);
    if (a.p_id && (!p || p.secret !== a.p_secret)) return json(400, { code: 'P0001', message: 'player_auth' });
    let r;
    switch (fn) {
      case 'tr_register': { const id = crypto.randomUUID(), secret = 'ab'.repeat(32); S.players.set(id, { secret, code: 'K7QF-39XM', ref: a.p_ref }); r = { id, secret, code: 'K7QF-39XM' }; break; }
      case 'tr_config': r = { version: S.version, ...S.cfg, payments: false, events: [], ads: [] }; break;
      case 'tr_sync': p.state = a.p_state; r = { code: p.code, config_version: S.version, server_time: new Date().toISOString(), items: S.items || [],
        grants: S.grants.filter((g) => !S.claims.has(g.id)), messages: S.messages.filter((m) => !m.read) }; break;
      case 'tr_claim': { const g = S.grants.find((x) => x.id === a.p_grant); if (!g) return json(400, { code: 'P0001', message: 'not_found' });
        const already = S.claims.has(g.id); S.claims.set(g.id, true); r = { ...g, already }; break; }
      case 'tr_read': { const m = S.messages.find((x) => x.id === a.p_message); if (m) m.read = true; r = { ok: !!m }; break; }
      case 'tr_run': { if (a.p_run.distance > 300000) return json(400, { code: 'P0001', message: 'bad_value' }); const n = !S.runs.has(a.p_run.id); S.runs.add(a.p_run.id); r = { ok: true, new: n }; break; }
      default: return json(404, { message: 'nope' });
    }
    if (S.lose === fn) { S.lose = null; throw new TypeError('Failed to fetch'); }       // server bajardi, javob yo'qoldi
    return json(200, r);
  };
  return S;
}

test('rpc: xato kodlari, _denied, tarmoq yo‘q', async () => {
  globalThis.fetch = async (url) => {
    if (url.endsWith('tr_aa')) return json(400, { code: 'P0001', message: 'rate_limit', details: null });
    if (url.endsWith('tr_bb')) return json(200, { _denied: 'admin_required' });
    if (url.endsWith('tr_cc')) return json(404, { message: 'Could not find' });
    if (url.endsWith('tr_dd')) return json(400, { code: 'P0001', message: 'bad_value', details: 'url' });
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(rpc('tr_aa'), (e) => e instanceof RpcError && e.code === 'rate_limit');
  await assert.rejects(rpc('tr_bb'), (e) => e.code === 'admin_required');
  await assert.rejects(rpc('tr_cc'), (e) => e.code === 'not_deployed');
  await assert.rejects(rpc('tr_dd'), (e) => e.code === 'bad_value' && e.detail === 'url');
  await assert.rejects(rpc('tr_ee'), (e) => e.code === 'offline');
  await assert.rejects(rpc('players'), (e) => e.code === 'bad_fn', 'faqat tr_* funksiyalari');
});

test('o‘yinchi: ro‘yxat, sozlama, sovg‘a bir marta, yo‘qolgan javobdan keyin ham bir marta', async () => {
  E.resetConfig();
  const S = fakeServer(), store = mem(), save = new Save(mem()), seen = [];
  const live = new Live({ save, store, view: { gift: (g) => seen.push(g), playerCode: () => {}, configChanged: () => {}, messages: () => {} } });
  await live.tick();
  assert.equal(live.code, 'K7QF-39XM'); assert.ok(JSON.parse(store.getItem('tr-auth-player')).secret);
  assert.equal(E.heroPrice({ id: 'nilufar', cost: 500 }).cost, 300, 'server narxi qo‘llandi');
  assert.ok(store.getItem('tr-config'), 'sozlama nusxasi saqlandi (keyingi ochilishda internetsiz)');
  assert.equal(S.players.get(live.me.id).state.version, VERSION);
  // sovg'a
  S.grants.push({ id: 7, coins: 500, diamonds: 4, note: 'x' });
  await live.tick();
  assert.deepEqual([save.data.coins, save.data.diamonds], [500, 4]); assert.equal(seen.length, 1);
  await live.tick(); assert.deepEqual([save.data.coins, save.data.diamonds], [500, 4], 'ikkinchi marta qo‘shilmaydi');
  // javob yo'lda yo'qoldi: server "olindi" deb yozdi, o'yin bilmay qoldi — keyingi aloqada "already" bilan bir marta qo'shiladi
  S.grants.push({ id: 8, coins: 100, diamonds: 0, note: '' }); S.lose = 'tr_claim';
  await live.tick();
  assert.equal(save.data.coins, 500); assert.deepEqual(live.claims, [8], 'olinmoqda ro‘yxatida qoldi');
  await live.tick();
  assert.equal(save.data.coins, 600); assert.deepEqual(live.claims, []);
  await live.tick(); assert.equal(save.data.coins, 600);
  E.resetConfig();
});

test('o‘yinchi: berilgan rank va premium mahsulotlar akkauntdan keladi, paket bir marta, rank holati serverga boradi', async () => {
  E.resetConfig();
  const S = fakeServer(), save = new Save(mem()), seen = [];
  const live = new Live({ save, store: mem(), view: { gift: (g) => seen.push(g), playerCode: () => {}, configChanged: () => {}, messages: () => {} } });
  await live.tick();
  S.items = ['rank:overlord', 'skin:galaxy', 'hero:nurbek', 'nope:x'];
  await live.tick();
  const d = save.data;
  assert.ok(d.rank.own.includes('overlord') && d.prem.own.includes('skin:galaxy') && d.heroes.includes('nurbek'), 'akkauntdagi mahsulotlar qo‘shildi');
  assert.equal(d.coins, 30000, 'rank mukofoti bir marta'); assert.deepEqual(seen.at(-1).items, ['rank:overlord', 'skin:galaxy', 'hero:nurbek']);
  await live.tick(); assert.equal(d.coins, 30000, 'qayta aloqada takrorlanmaydi');
  S.grants.push({ id: 21, coins: 0, diamonds: 0, items: ['bundle:starter', 'style:ninja'], note: '' });
  await live.tick();
  assert.equal(d.coins, 45000); assert.equal(d.items.heart, 4); assert.ok(d.prem.own.includes('style:ninja'));
  await live.tick(); assert.equal(d.coins, 45000, 'paket bir marta');
  const st = S.players.get(live.me.id).state.rank;
  assert.equal(st.top, 'overlord'); assert.deepEqual(st.own, ['overlord']); assert.ok(st.prem.includes('skin:galaxy') && st.abil.shield === 0);
  E.resetConfig();
});

test('o‘yinchi: xabar navbati, o‘qildi, ekran almashsa qaytadi', async () => {
  const S = fakeServer(), live = new Live({ save: new Save(mem()), store: mem(), view: {} });
  S.messages.push({ id: 3, title: 'Salom', body: 'Matn' }, { id: 4, title: 'Ikkinchi', body: 'B' });
  await live.tick();
  const m = live.nextMessage(); assert.equal(m.id, 3);
  live.requeue(m); assert.equal(live.nextMessage().id, 3, 'o‘qilmagan xabar navbat boshiga qaytdi');
  await live.markRead(3); assert.equal(S.messages[0].read, true);
  await live.tick(); assert.equal(live.inbox.length, 1, 'ko‘rsatilgan xabar qayta qo‘shilmaydi');
  assert.equal(live.nextMessage().id, 4);
});

test('o‘yinchi: yugurishlar navbati (internetsiz saqlanadi, ishonchsizi tashlanadi), kalit buzilsa yangi ID', async () => {
  const S = fakeServer(), store = mem(), live = new Live({ save: new Save(mem()), store, view: {} });
  await live.tick();
  S.fail = 'tr_run';
  live.run({ distance: 1200, score: 9000, coins: 140, diamonds: 2, seconds: 80 }); live.run({ distance: 999999, score: 1, coins: 1, seconds: 1 });
  await live.flushRuns().catch(() => {});
  assert.equal(live.queue.length, 2); assert.equal(JSON.parse(store.getItem('tr-runs')).length, 2, 'navbat xotirada');
  S.fail = null; await live.flushRuns();
  assert.equal(live.queue.length, 0); assert.equal(S.runs.size, 1, 'ishonchsiz yugurish tashlandi');
  S.players.get(live.me.id).secret = 'cd'.repeat(32);            // serverda kalit almashgan (masalan, baza tiklangan)
  await live.tick();
  assert.equal(live.me, null); assert.equal(store.getItem('tr-auth-player'), null);
  await live.tick(); assert.ok(live.me?.id, 'yangi ID olindi');
});

test('birinchi ochilish manbasi bir marta yoziladi; sozlama nusxasi ochilishda qo‘llanadi', () => {
  const st = mem();
  assert.equal(firstRef(st, '?ref=Telegram_Kanal!&x=1'), 'telegram_kanal');
  assert.equal(firstRef(st, '?ref=boshqa'), 'telegram_kanal');
  assert.equal(firstRef(mem(), '?utm_source=insta'), 'insta');
  assert.equal(firstRef(mem(), ''), null);
  const s2 = mem(); s2.setItem('tr-config', JSON.stringify({ version: 9, sections: { economy: { coinMul: 2 } } }));
  bootConfig(s2); assert.equal(E.ECONOMY.coinMul, 2);
  s2.setItem('tr-config', '{buzilgan'); bootConfig(s2);
  E.resetConfig(); assert.equal(E.ECONOMY.coinMul, 1);
});

test('maxfiy kirish: pastga 10, keyin 20 soniya ichida tepaga 10 — boshqa ketma-ketlik ochmaydi', () => {
  const g = new TapGate(); let t = 0;
  const taps = (zone, n, gap = 200) => { let r = null; for (let i = 0; i < n; i++) { t += gap; r = g.tap(zone, t) || r; } return r; };
  assert.equal(taps('top', TAPS), null, 'avval tepaga bosish ochmaydi');
  assert.equal(taps('bottom', TAPS - 1), null); t += 2000; assert.equal(taps('bottom', 1), null, 'uzilish hisobni boshidan boshlaydi');
  assert.equal(taps('bottom', TAPS), 'armed');
  assert.equal(taps('top', TAPS - 1), null); assert.equal(g.tap(null, t + 100), null); t += 100;
  assert.equal(taps('top', TAPS), 'open', 'oradagi boshqa bosish faqat tepa hisobini boshlaydi');
  assert.equal(taps('bottom', TAPS), 'armed'); t += 21000;
  assert.equal(taps('top', TAPS), null, '20 soniya o‘tsa birinchi bosqich bekor');
  assert.equal(zoneOf(10, 800), 'top'); assert.equal(zoneOf(795, 800), 'bottom'); assert.equal(zoneOf(400, 800), null);
});

// ------------------------------------------------------------------ statik tekshiruvlar
const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const client = files(join(ROOT, 'js')).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(f, 'utf8')]);
const sql = readdirSync(join(ROOT, 'supabase/migrations')).sort().map((f) => readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8')).join('\n');

test('mijoz chaqiradigan har bir tr_* funksiyasi va p_* parametri serverda bor', () => {
  const server = new Map([...sql.matchAll(/create (?:or replace )?function public\.(tr_[a-z_]+)\(([^)]*)\)/g)].map((m) => [m[1], [...m[2].matchAll(/\b(p_[a-z_]+)\b/g)].map((x) => x[1])]));
  const called = new Set(client.flatMap(([, s]) => [...s.matchAll(/(?:rpc|call)\('(tr_[a-z_]+)'/g)].map((m) => m[1])));
  assert.ok(called.size >= 35, `chaqiriladigan funksiyalar: ${called.size}`);
  for (const fn of called) assert.ok(server.has(fn), `serverda yo'q: ${fn}`);
  const params = new Set([...server.values()].flat());
  const used = new Set(client.filter(([f]) => /js\/(live|admin)\//.test(f)).flatMap(([, s]) => [...s.matchAll(/\b(p_[a-z_]+):/g)].map((m) => m[1])));
  for (const p of used) assert.ok(params.has(p), `serverda bunday parametr yo'q: ${p}`);
});

test('admin paroli mijoz kodida yo‘q, faqat foydalanuvchi kiritgani serverga yuboriladi', () => {
  const logins = client.filter(([, s]) => s.includes("'tr_admin_login'"));
  assert.equal(logins.length, 1); assert.match(logins[0][0], /js\/admin\/panel\.js$/);
  assert.match(logins[0][1], /rpc\('tr_admin_login', \{ p_password: p \}\)/);
  assert.match(logins[0][1], /const p = pw\.value/);
  for (const [f, s] of client) {
    assert.ok(!/\$2[aby]\$\d\d\$/.test(s), `bcrypt izi kodda: ${f}`);
    assert.ok(!/localStorage\.setItem\([^)]*token/i.test(s) && !/sessionStorage\.setItem\([^)]*token/i.test(s), `admin kaliti xotiraga yozilmasin: ${f}`);
  }
});

test('sahifa: PROFIL va CHAT yo‘q, missiya belgisi yo‘q, 8 ta yon tugma (RANKLAR va KUCHAYTIRISH qo‘shilgan), CSP xeshlari to‘g‘ri', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const id of ['btnChat', 'btnProfile', 'missionDot', 'id="online"', 'online.css', 'supabase.mjs']) assert.ok(!html.includes(id), id);
  assert.equal((html.match(/class="btn side-btn[^"]*"/g) || []).length, 8);
  for (const id of ['btnRanks', 'btnUpgrades']) assert.ok(html.includes(`id="${id}"`), id);
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  assert.ok(csp.includes(`connect-src 'self' blob: data: ${SUPABASE_URL}`), 'Supabase manzili connect-src da');
  assert.ok(csp.includes("object-src 'none'") && csp.includes("form-action 'none'"));
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  for (const s of inline) assert.ok(csp.includes(`'sha256-${createHash('sha256').update(s).digest('base64')}'`), 'ichki skript xeshi CSP da');
  assert.ok(!client.some(([f]) => /js\/online\//.test(f)), 'eski online papkasi yo‘q');
  assert.match(readFileSync(join(ROOT, 'sw.js'), 'utf8'), new RegExp(`toshkent-runner-${VERSION.replace(/\./g, '\\.')}`));
  assert.ok(!readFileSync(join(ROOT, 'sw.js'), 'utf8').includes('notificationclick'));
});
