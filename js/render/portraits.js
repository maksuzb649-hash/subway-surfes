import * as THREE from 'three';
import { ToonRig } from './hero.js';

// Qahramon kartalari uchun 3D portretlar. Har bir qahramon asosiy rendererda, alohida "studiya" sahnasida
// (o'z yorug'ligi bilan) bir marta chiziladi va rasmga aylanadi. Bola — o'zining asl GLB modeli bilan.
// Bir kadrda bittadan chiziladi, o'yin to'xtab qolmaydi. Dunyo sahnasi, uning yorug'ligi va ob-havosiga tegilmaydi.

const W = 192, H = 230, BG = new THREE.Color('#123c9a');
const IDLE = { mode: 'idle', k: 0, lane: 0, rate: 1.5, speed: 0, bolt: false, y: 0, vy: 0, vy0: 6, ground: 0, grounded: true, airT: 0, slide: 0 };

export class Portraits {
  constructor(stage, hero) {
    this.stage = stage; this.hero = hero; this.cache = {}; this.queue = []; this.wait = [];
    const s = this.scene = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xf2f8ff, 0x7a6a58, 2.1));
    const key = new THREE.DirectionalLight(0xfff4e0, 2.6); key.position.set(2.5, 4, 6); s.add(key);
    const rim = new THREE.DirectionalLight(0x9fd0ff, 1.6); rim.position.set(-3, 3, -4); s.add(rim);
    this.turn = new THREE.Group(); this.turn.rotation.y = Math.PI - 0.38; s.add(this.turn);
    this.cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 40); this.cam.position.set(0, 1.28, 3.05); this.cam.lookAt(0, 1.12, 0);   // tizzadan yuqorisi
    this.toon = null;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  /** Portretlarni so'raydi: tayyor bo'lganlari darhol, qolganlari chizilgach cb(id, url) bilan keladi */
  want(ids, cb) {
    for (const id of ids) {
      if (this.cache[id]) cb(id, this.cache[id]);
      else { this.wait.push([id, cb]); if (!this.queue.includes(id)) this.queue.push(id); }
    }
  }
  /** Kiyim (do'ppi) almashganda Bolaning portreti yangidan chiziladi */
  forget(id) { delete this.cache[id]; }

  /** O'yin kadrida, asosiy chizishdan oldin: navbatdagi bitta portret */
  step() {
    const id = this.queue.shift(); if (!id) return;
    const url = this.draw(id); if (!url) return;
    this.cache[id] = url;
    this.wait = this.wait.filter(([k, cb]) => { if (k !== id) return true; cb(id, url); return false; });
  }

  draw(id) {
    const r = this.stage.renderer, hero = this.hero, gl = r.domElement;
    let obj, restore;
    if (id === 'bola' && hero.bola) {
      const g = hero.bola.group, parent = g.parent, vis = g.visible;
      this.turn.add(g); g.visible = true; obj = g;
      restore = () => { parent.add(g); g.visible = vis; };
    } else {
      if (!this.toon) { this.toon = new ToonRig(hero.toon.material); this.turn.add(this.toon.group); }
      this.toon.setHero(id === 'bola' ? 'jasur' : id); this.toon.reset();
      for (let i = 0; i < 12; i++) this.toon.update(1 / 20, IDLE);
      this.toon.group.visible = true; obj = this.toon.group;
      restore = () => { this.toon.group.visible = false; };
    }
    this.scene.environment = this.stage.scene.environment;
    const pr = r.getPixelRatio(), size = r.getSize(new THREE.Vector2()), oc = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha();
    const vw = W / pr, vh = H / pr;
    try {
      r.setScissorTest(true); r.setScissor(0, 0, vw, vh); r.setViewport(0, 0, vw, vh);
      r.setClearColor(BG, 1); r.clear();
      r.render(this.scene, this.cam);
      this.ctx.clearRect(0, 0, W, H);
      this.ctx.drawImage(gl, 0, gl.height - H, W, H, 0, 0, W, H);
    } finally {
      r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y); r.setClearColor(oc, oa);
      restore(); void obj;
    }
    // fon rangini shaffof qilamiz: karta o'z foni bilan ko'rinadi
    const img = this.ctx.getImageData(0, 0, W, H), d = img.data, c = [18, 60, 154];
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 10) d[i + 3] = 0;
    this.ctx.putImageData(img, 0, 0);
    return this.canvas.toDataURL('image/png');
  }
}
