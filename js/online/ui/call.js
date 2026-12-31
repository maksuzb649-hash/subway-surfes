// Ovozli qo'ng'iroq (WebRTC). Ovoz ikki qurilma orasida to'g'ridan-to'g'ri (peer-to-peer, DTLS-SRTP bilan shifrlangan) o'tadi.
// Signal (SDP taklif/javob va ICE nomzodlari) — Supabase Realtime'ning yopiq kanali call:<id> orqali: unga faqat ikki qatnashchi
// ulana oladi (RLS). Qo'ng'iroq holati serverda: call_start → (jiringlash) → call_answer → call_beat … → call_end.
// O'yin paytida kelgan qo'ng'iroq o'yinni to'xtatmaydi: yuqorida kichik panel chiqadi; javob berilsa o'yin pauzaga tushadi.
import { h, ic, btn, avatar, toast } from './dom.js';
import { tt, errText } from '../i18n.js';

const RING_MS = 45000;

export class CallManager {
  constructor(ui) {
    this.ui = ui; this.o = ui.o; this.call = null; this.el = null;
    this.o.on('callRing', (c) => this.ring(c));
    this.o.on('callUpdate', (c) => this.update(c));
    this.o.on('callReset', () => this.cleanup());
    addEventListener('pagehide', () => { if (this.call) this.hangup('hangup', true); });
  }
  get busy() { return !!this.call; }
  supported() { return typeof RTCPeerConnection === 'function' && !!navigator.mediaDevices?.getUserMedia; }

  // ---------- chiquvchi qo'ng'iroq ----------
  async start(conv, peer) {
    if (this.call) { toast(tt('callBusySelf')); return; }
    if (!this.supported()) { toast(tt('callNoSupport'), { bad: true }); return; }
    const c = this.call = { dir: 'out', conv, peer, state: 'starting' };
    this.render();
    try {
      c.stream = await this.mic();
      if (this.call !== c) { this.stopStream(c); return; }
      const r = await this.o.api.callStart(conv);
      c.id = r.id; c.ice = r.ice;
    } catch (e) {
      if (this.call === c) this.cleanup();
      toast(e.message === 'mic_denied' ? tt('callMicDenied') : errText(e), { bad: true }); return;
    }
    if (this.call !== c) { this.o.api.callEnd(c.id, 'hangup').catch(() => {}); return; }
    c.state = 'ringing'; this.tone('out'); this.render();
    await this.join(c);
    c.timeout = setTimeout(() => { if (this.call === c && c.state === 'ringing') { this.hangup('timeout', true); toast(tt('callNoAnswer')); } }, RING_MS);
  }

  // ---------- kiruvchi qo'ng'iroq ----------
  async ring(info) {
    if (!info?.id || this.call?.id === info.id) return;
    if (this.call) return;                                   // band: chaqiruvchi 45 soniyadan keyin "javobsiz" ko'radi
    if ((this.o.me?.blocked || []).includes(info.caller)) return;
    let peer = { id: info.caller, nickname: info.nick, avatar_url: info.avatar_url, owner: info.owner };
    if (!peer.nickname) {
      const ch = this.o.chats?.items?.find((x) => x.id === info.conv);
      if (ch) peer = { id: info.caller, nickname: ch.title, avatar_url: ch.avatar_url, owner: ch.owner };
      else { try { const card = await this.o.api.card(info.caller); peer = { id: info.caller, nickname: card.nickname, avatar_url: card.avatar_url, owner: card.owner }; } catch { peer.nickname = '…'; } }
    }
    if (this.call) return;
    const left = RING_MS - Math.max(0, Date.now() - new Date(info.at || Date.now()).getTime());
    if (left < 2000) return;
    const c = this.call = { dir: 'in', id: info.id, conv: info.conv, peer, state: 'incoming' };
    this.tone('in'); this.render();
    try { navigator.vibrate?.([500, 300, 500, 300, 500]); } catch { /* yo'q */ }
    c.timeout = setTimeout(() => { if (this.call === c && c.state === 'incoming') this.cleanup(); }, left);
  }
  async answer() {
    const c = this.call; if (!c || c.state !== 'incoming') return;
    this.tone(null); c.state = 'connecting';
    if (this.ui.hooks.playing?.()) this.ui.hooks.pauseGame?.();
    this.render();
    try {
      c.stream = await this.mic();
      const r = await this.o.api.callAnswer(c.id); c.ice = r.ice;
    } catch (e) {
      const m = e.message;
      if (c.id) this.o.api.callEnd(c.id, m === 'mic_denied' ? 'failed' : 'decline').catch(() => {});
      this.cleanup(); toast(m === 'mic_denied' ? tt('callMicDenied') : m === 'call_over' ? tt('callOver') : errText(e), { bad: true }); return;
    }
    if (this.call !== c) return;
    await this.join(c);
    this.send(c, { t: 'ready' });                           // chaqiruvchi shundan keyin taklif (offer) yuboradi
    c.readyT = setInterval(() => { if (this.call === c && !c.pc?.remoteDescription) this.send(c, { t: 'ready' }); else clearInterval(c.readyT); }, 2500);
  }
  async decline() {
    const c = this.call; if (!c) return;
    this.tone(null);
    if (c.id) await this.o.api.callEnd(c.id, 'decline').catch(() => {});
    this.cleanup();
  }

  // ---------- signal kanali ----------
  async join(c) {
    c.ch = this.o.sb.channel(`call:${c.id}`, { config: { private: true, broadcast: { self: false } } });
    c.ch.on('broadcast', { event: 'sig' }, ({ payload }) => this.onSignal(c, payload));
    await new Promise((res) => {
      const t = setTimeout(res, 8000);
      c.ch.subscribe((st) => { if (st === 'SUBSCRIBED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(t); c.chState = st; res(); } });
    });
    if (c.chState && c.chState !== 'SUBSCRIBED' && this.call === c) { this.hangup('failed', true); toast(tt('callFailed'), { bad: true }); }
  }
  send(c, msg) { try { c.ch?.send({ type: 'broadcast', event: 'sig', payload: { ...msg, from: this.o.uid } }); } catch { /* kanal yopilgan */ } }

  // ---------- WebRTC ----------
  peer(c) {
    if (c.pc) return c.pc;
    const pc = c.pc = new RTCPeerConnection({ iceServers: (c.ice && c.ice.length ? c.ice : [{ urls: ['stun:stun.l.google.com:19302'] }]) });
    for (const t of c.stream.getTracks()) pc.addTrack(t, c.stream);
    pc.onicecandidate = (e) => { if (e.candidate) this.send(c, { t: 'ice', c: e.candidate.toJSON() }); };
    pc.ontrack = (e) => { const a = this.audioEl(); a.srcObject = e.streams[0]; a.play().catch(() => {}); };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') { clearTimeout(c.dropT); this.connected(c); }
      else if (s === 'failed') this.hangup('failed');
      else if (s === 'disconnected') { clearTimeout(c.dropT); c.dropT = setTimeout(() => { if (this.call === c && pc.connectionState !== 'connected') this.hangup('failed'); }, 12000); }
    };
    // 25 soniyada ulanmasa (masalan, TURN kerak bo'lgan tarmoq) — "ulanib bo'lmadi"
    c.connT = setTimeout(() => { if (this.call === c && c.state !== 'active') this.hangup('failed'); }, 25000);
    return pc;
  }
  async onSignal(c, m) {
    if (this.call !== c || !m || m.from === this.o.uid) return;
    try {
      if (m.t === 'ready' && c.dir === 'out' && !c.offered) {
        c.offered = true; this.tone(null); c.state = 'connecting'; this.render();
        const pc = this.peer(c); await pc.setLocalDescription(await pc.createOffer());
        this.send(c, { t: 'offer', sdp: pc.localDescription.toJSON() });
      } else if (m.t === 'offer' && c.dir === 'in' && !c.pc?.remoteDescription) {
        const pc = this.peer(c); await pc.setRemoteDescription(m.sdp); this.flushIce(c);
        await pc.setLocalDescription(await pc.createAnswer());
        this.send(c, { t: 'answer', sdp: pc.localDescription.toJSON() });
      } else if (m.t === 'answer' && c.dir === 'out' && c.pc && !c.pc.remoteDescription) {
        await c.pc.setRemoteDescription(m.sdp); this.flushIce(c);
      } else if (m.t === 'ice' && m.c) {
        if (c.pc?.remoteDescription) await c.pc.addIceCandidate(m.c).catch(() => {}); else (c.iceQ ||= []).push(m.c);
      } else if (m.t === 'bye') { this.cleanup(); }
    } catch (e) { console.warn('qo\'ng\'iroq signali', e); this.hangup('failed'); }
  }
  flushIce(c) { for (const x of c.iceQ || []) c.pc.addIceCandidate(x).catch(() => {}); c.iceQ = []; }
  connected(c) {
    if (c.state === 'active') return;
    clearTimeout(c.connT); clearInterval(c.readyT);
    c.state = 'active'; c.since = Date.now(); this.render();
    c.beat = setInterval(() => this.o.api.callBeat(c.id).then((r) => { if (this.call === c && r.status !== 'active') this.cleanup(); }).catch(() => {}), 25000);
    c.tick = setInterval(() => this.paintTimer(), 1000);
    try { window.AndroidApp?.setCallMode?.(true, !!c.speaker); } catch { /* eski ilova */ }
  }
  /** Server tomondagi o'zgarish (realtime): rad etildi, bekor qilindi, tugadi, boshqa qurilmada javob berildi */
  update(row) {
    const c = this.call; if (!c || row?.id !== c.id) return;
    if (['ended', 'declined', 'missed', 'canceled', 'failed'].includes(row.status)) {
      const why = row.status === 'declined' && c.dir === 'out' ? tt('callDeclined') : row.status === 'missed' && c.dir === 'out' ? tt('callNoAnswer') : null;
      this.cleanup(); if (why) toast(why);
    } else if (row.status === 'active' && c.dir === 'in' && c.state === 'incoming') this.cleanup();
  }
  hangup(reason = 'hangup', quiet = false) {
    const c = this.call; if (!c) return;
    this.send(c, { t: 'bye' });
    if (c.id) this.o.api.callEnd(c.id, reason).catch(() => {});
    this.cleanup();
    if (!quiet && reason === 'failed') toast(tt('callFailed'), { bad: true });
  }
  stopStream(c) { for (const t of c?.stream?.getTracks() || []) t.stop(); }
  cleanup() {
    const c = this.call; if (!c) return;
    this.call = null;
    for (const t of [c.timeout, c.dropT, c.connT]) clearTimeout(t);
    for (const t of [c.beat, c.tick, c.readyT]) clearInterval(t);
    this.tone(null);
    try { c.pc?.close(); } catch { /* yopilgan */ }
    this.stopStream(c);
    if (c.ch) { try { this.o.sb.removeChannel(c.ch); } catch { /* yopilgan */ } }
    if (this.audio) this.audio.srcObject = null;
    try { window.AndroidApp?.setCallMode?.(false, false); } catch { /* eski ilova */ }
    this.el?.remove(); this.el = null;
  }
  async mic() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('mic_denied');
    try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
    catch { throw new Error('mic_denied'); }
  }
  audioEl() {
    if (!this.audio) { this.audio = h('audio', { autoplay: true, hidden: true }); this.audio.setAttribute('playsinline', ''); document.body.append(this.audio); }
    return this.audio;
  }
  toggleMute() { const c = this.call; if (!c?.stream) return; c.muted = !c.muted; for (const t of c.stream.getAudioTracks()) t.enabled = !c.muted; this.render(); }
  toggleSpeaker() { const c = this.call; if (!c) return; c.speaker = !c.speaker; try { window.AndroidApp?.setCallMode?.(true, c.speaker); } catch { /* eski ilova */ } this.render(); }

  // ---------- ovozlar (WebAudio bilan hosil qilinadi: fayl kerak emas) ----------
  tone(kind) {
    clearInterval(this.toneT); this.toneT = null;
    if (!kind) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ac ||= new AC();
    const beep = (f1, f2, len) => {
      const ac = this.ac, t = ac.currentTime, g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'in' ? 0.25 : 0.12, t + 0.03);
      g.gain.setValueAtTime(kind === 'in' ? 0.25 : 0.12, t + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      g.connect(ac.destination);
      for (const f of [f1, f2]) { const osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.value = f; osc.connect(g); osc.start(t); osc.stop(t + len + 0.02); }
    };
    const play = () => { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); if (kind === 'in') { beep(660, 880, 0.45); setTimeout(() => beep(660, 880, 0.45), 600); } else beep(425, 450, 1.0); };
    play(); this.toneT = setInterval(play, kind === 'in' ? 2600 : 4000);
  }

  // ---------- ko'rinish ----------
  paintTimer() {
    const c = this.call, el = this.el?.querySelector('.cl-time'); if (!c || !el || !c.since) return;
    const s = Math.floor((Date.now() - c.since) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  render() {
    const c = this.call; if (!c) { this.el?.remove(); this.el = null; return; }
    const compact = c.state === 'incoming' && this.ui.hooks.playing?.();
    const status = { starting: tt('callStarting'), ringing: tt('callRinging'), incoming: tt('callIncoming'), connecting: tt('callConnecting'), active: '' }[c.state];
    const name = h('b.cl-name', null, c.peer?.nickname || '…', c.peer?.owner ? h('i.own', null, ic('o-crown', 'ic sm')) : null);
    let actions;
    if (c.state === 'incoming') {
      actions = [btn('cl-b no', 'o-phone-off', compact ? null : tt('callDecline'), () => this.decline(), tt('callDecline')),
        btn('cl-b yes', 'o-phone', compact ? null : tt('callAnswer'), () => this.answer(), tt('callAnswer'))];
    } else {
      actions = [btn(`cl-b tg${c.muted ? ' on' : ''}`, c.muted ? 'o-mic-off' : 'o-mic', tt(c.muted ? 'callUnmute' : 'callMute'), () => this.toggleMute()),
        btn('cl-b no', 'o-phone-off', tt('callHangup'), () => this.hangup('hangup')),
        btn(`cl-b tg${c.speaker ? ' on' : ''}`, 'o-speaker', tt('callSpeaker'), () => this.toggleSpeaker())];
    }
    const box = compact
      ? h('div.call-ov.compact', { role: 'alertdialog', 'aria-label': tt('callIncoming') }, h('div.cl-mini', null, avatar(c.peer?.nickname || '?', c.peer?.avatar_url, 42), h('div.cl-mid', null, name, h('small', null, status)), h('div.cl-acts', null, actions)))
      : h('div.call-ov', { role: 'dialog', 'aria-modal': 'true', 'aria-label': tt('callTitle') },
        h('div.cl-top', null, ic('o-lock', 'ic sm'), h('small', null, tt('callE2E'))),
        h('div.cl-who', { cls: c.state === 'active' ? '' : 'pulse' }, avatar(c.peer?.nickname || '?', c.peer?.avatar_url, 120)),
        name, h('div.cl-status', null, c.state === 'active' ? h('span.cl-time', null, '0:00') : status),
        h('div.cl-acts', null, actions));
    if (this.el) this.el.replaceWith(box); else document.body.append(box);
    this.el = box;
    if (c.state === 'active') this.paintTimer();
  }
}
