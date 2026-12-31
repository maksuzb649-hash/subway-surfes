# UI sinovlari uchun Supabase REST o'rnini bosuvchi: brauzerdagi /rest/v1/rpc/<fn> so'rovi mahalliy PostgreSQL dagi haqiqiy
# funksiyaga (o'sha migratsiya) anon roli va so'rov sarlavhalari bilan uzatiladi. Javob va xato PostgREST ko'rinishida qaytadi.
import json, os, re
import psycopg2

DB = dict(host=os.environ.get('PGHOST', '127.0.0.1'), dbname=os.environ.get('PGDB', 'trui'), user='postgres', password=os.environ.get('PGPASS', 'test'))
SUPA = 'https://wpznsfenrbgmjkhanazr.supabase.co'
KEY = 'sb_publishable_M_EV0t44xGnl_Jl03g7S0w_BMdAqvX3'


class Shim:
    def __init__(self, ip='10.20.0.1'):
        self.conn = psycopg2.connect(**DB); self.conn.autocommit = True
        self.ip = ip; self.calls = []; self.sigs = {}

    def sig(self, fn):
        if fn not in self.sigs:
            cur = self.conn.cursor()
            cur.execute("""select coalesce(p.proargnames, '{}'), array(select format_type(t, null) from unnest(p.proargtypes) t), format_type(p.prorettype, null)
                           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = %s""", (fn,))
            r = cur.fetchone(); self.sigs[fn] = r
        return self.sigs[fn]

    def call(self, fn, args, ip=None, ua='Mozilla/5.0 (Linux; Android 15) uitest'):
        """(status, body) — PostgREST kabi"""
        self.calls.append(fn)
        s = self.sig(fn)
        if not s: return 404, {'code': 'PGRST202', 'message': f'Could not find the function public.{fn}', 'details': None, 'hint': None}
        names, types, ret = s
        parts, vals = [], []
        for k, v in (args or {}).items():
            if k not in names: return 404, {'code': 'PGRST202', 'message': f'Could not find the function public.{fn}({k})', 'details': None, 'hint': None}
            t = types[names.index(k)]
            parts.append(f'{k} => %s::{t}'); vals.append(json.dumps(v) if t in ('jsonb', 'json') else v)
        call = f"public.{fn}({', '.join(parts)})"
        sql = f'select {call}' if ret == 'void' else f'select to_jsonb({call})'
        cur = self.conn.cursor()
        try:
            cur.execute('reset role')
            cur.execute("select set_config('request.headers', %s, false)", (json.dumps({'x-forwarded-for': ip or self.ip, 'user-agent': ua}),))
            cur.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps({'role': 'anon'}),))
            cur.execute('set role anon')
            cur.execute(sql, vals)
            row = cur.fetchone()
            return 200, (None if ret == 'void' else row[0])
        except psycopg2.Error as e:
            msg = (e.diag.message_primary or str(e)).strip()
            status = 403 if 'permission denied' in msg else 400
            return status, {'code': e.pgcode or 'P0001', 'message': msg, 'details': e.diag.message_detail, 'hint': None}
        finally:
            cur.execute('reset role')

    def db(self, sql, args=None):
        cur = self.conn.cursor(); cur.execute('reset role'); cur.execute(sql, args)
        return cur.fetchall() if cur.description else None

    def route(self, route):
        """Playwright page.route() ishlovchisi"""
        req = route.request
        cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'}
        if req.method == 'OPTIONS': route.fulfill(status=204, headers=cors, body=''); return
        m = re.match(re.escape(SUPA) + r'/rest/v1/rpc/([a-z_]+)$', req.url)
        if not m or req.method != 'POST' or req.headers.get('apikey') != KEY or 'authorization' in req.headers:
            route.fulfill(status=401, headers={**cors, 'content-type': 'application/json'}, body=json.dumps({'message': 'bad request to shim', 'url': req.url})); return
        try: args = json.loads(req.post_data or '{}')
        except Exception: args = {}
        st, body = self.call(m.group(1), args, ua=req.headers.get('user-agent', ''))
        route.fulfill(status=st, headers={**cors, 'content-type': 'application/json'}, body='' if body is None and st == 200 else json.dumps(body))
