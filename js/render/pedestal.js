import * as THREE from 'three';

// Menyu va qahramonlar ekranida qahramon oyog'i ostidagi oltin nurli halqa (taqdimot uchun).
// O'yin paytida ko'rinmaydi; dunyo yorug'ligiga ta'sir qilmaydi (o'zi nur chiqaradigan shaffof disk).
export class Pedestal {
  constructor(scene) {
    const k = document.createElement('canvas'); k.width = k.height = 256; const c = k.getContext('2d');
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,220,120,.55)'); g.addColorStop(.55, 'rgba(255,200,80,.18)'); g.addColorStop(.72, 'rgba(255,214,90,.0)');
    g.addColorStop(.8, 'rgba(255,226,120,.9)'); g.addColorStop(.86, 'rgba(255,190,60,.25)'); g.addColorStop(1, 'rgba(255,190,60,0)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(255,240,190,.85)'; c.lineWidth = 3;                    // 8 ta kichik romb — koshin naqshi kabi
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = 128 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.lineTo(x - 7, y); c.closePath(); c.stroke(); }
    const tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.renderOrder = 2; this.mesh.visible = false; this.k = 0;
    scene.add(this.mesh);
  }
  update(dt, on, x, y) {
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-6 * dt));
    this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return;
    this.mesh.position.set(x, y + 0.03, 0); this.mesh.rotation.z += dt * 0.35;
    this.mesh.material.opacity = this.k * (0.85 + 0.15 * Math.sin(performance.now() / 500));
    this.mesh.scale.setScalar(0.85 + this.k * 0.15);
  }
}
