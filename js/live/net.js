// Server bilan aloqa: Supabase REST orqali faqat tr_* funksiyalari chaqiriladi.
// Bu yerdagi kalit — ochiq ("publishable") kalit: u sirli emas, hamma tekshiruv (o'yinchi kaliti, admin sessiyasi,
// cheklovlar) serverdagi funksiyalarning o'zida bajariladi. Jadvallarga to'g'ridan-to'g'ri kirish yopiq (RLS, siyosatsiz).
export const SUPABASE_URL = 'https://wpznsfenrbgmjkhanazr.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_M_EV0t44xGnl_Jl03g7S0w_BMdAqvX3';

/** Server xatosi: code — qisqa kod (player_auth, rate_limit, admin_required, offline, timeout, ...) */
export class RpcError extends Error {
  constructor(code, status = 0, detail = null) { super(code); this.name = 'RpcError'; this.code = code; this.status = status; this.detail = detail; }
}

/**
 * Serverdagi funksiyani chaqiradi. Javob — JSON qiymat.
 * Xato bo'lsa RpcError: server o'zi qaytargan kod (masalan 'bad_value', detail — qaysi maydon), tarmoq yo'q — 'offline',
 * javob kechiksa — 'timeout'. Admin funksiyalari ruxsat bermasa { _denied: kod } qaytaradi — bu ham RpcError bo'ladi.
 */
export async function rpc(fn, args = {}, { timeout = 15000 } = {}) {
  if (!/^tr_[a-z_]{2,40}$/.test(fn)) throw new RpcError('bad_fn');
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST', body: JSON.stringify(args), signal: ctl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    });
  } catch {
    throw new RpcError(ctl.signal.aborted ? 'timeout' : 'offline');
  } finally { clearTimeout(timer); }
  let body = null;
  try { const text = await res.text(); body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!res.ok) {
    // PostgREST xatosi: { code, message, details } — message bizning funksiyalarda qisqa kod (raise exception 'rate_limit')
    const msg = body && typeof body.message === 'string' ? body.message : '';
    const code = /^[a-z_]{3,40}$/.test(msg) ? msg : res.status === 404 ? 'not_deployed' : res.status >= 500 ? 'server' : 'request';
    throw new RpcError(code, res.status, body && typeof body.details === 'string' ? body.details : null);
  }
  if (body && typeof body === 'object' && !Array.isArray(body) && typeof body._denied === 'string') throw new RpcError(body._denied, res.status, body);
  return body;
}

/** Tarmoq yoki vaqtinchalik xato (keyinroq qayta urinish mumkin) */
export const transient = (e) => e instanceof RpcError && ['offline', 'timeout', 'server', 'rate_limit', 'not_deployed'].includes(e.code);
