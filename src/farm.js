import * as THREE from 'three';
import { mat } from './util.js';

export const CROPS = {
  strawberry: { name: '딸기', emoji: '🍓', days: 3, seed: 20, sell: 60 },
  carrot: { name: '당근', emoji: '🥕', days: 2, seed: 10, sell: 30 },
  tulip: { name: '튤립', emoji: '🌷', days: 2, seed: 15, sell: 45 },
  // 새 작물 (기획 04 2번, 제작자 확정 가격) — 바베큐 재료
  potato: { name: '감자', emoji: '🥔', days: 2, seed: 10, sell: 32 },
  corn: { name: '옥수수', emoji: '🌽', days: 3, seed: 15, sell: 55 },
  paprika: { name: '파프리카', emoji: '🫑', days: 4, seed: 25, sell: 90 },
};
export const COLS = 6, ROWS = 4, SPACING = 1.1;

const sparkleMat = new THREE.MeshBasicMaterial({ color: '#fff27a' });

export class Farm {
  // holder: plots를 저장할 객체 (광장 밭은 state, 농장 맵 밭은 state.maps.farm)
  // openRows: 쓸 수 있는 줄 수 (농장 맵 밭 확장용). 나머지 줄은 잠김
  constructor(scene, origin, state, { cols = COLS, rows = ROWS, holder = state, openRows = () => rows } = {}) {
    this.openRows = openRows;
    this.state = state;
    this.holder = holder;
    this.cols = cols;
    this.rows = rows;
    this.origin = origin;
    this.group = new THREE.Group();
    scene.add(this.group);
    if (!Array.isArray(holder.plots) || holder.plots.length !== cols * rows) {
      holder.plots = Array.from({ length: cols * rows }, () => ({ tilled: false, crop: null }));
    }
    this.plotGroups = [];
    this.sparkles = new Map();
    for (let i = 0; i < cols * rows; i++) {
      const pg = new THREE.Group();
      pg.position.copy(this.plotCenter(i));
      this.group.add(pg);
      this.plotGroups.push(pg);
      this.refresh(i);
    }
    this.cursor = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 0.22, 1.04)),
      new THREE.LineBasicMaterial({ color: '#ff4fa0', transparent: true })
    );
    this.cursor.visible = false;
    scene.add(this.cursor);
  }

  plotCenter(i) {
    const c = i % this.cols, r = Math.floor(i / this.cols);
    return new THREE.Vector3(this.origin.x + c * SPACING, 0, this.origin.z + r * SPACING);
  }

  plotAt(p) {
    const fc = (p.x - this.origin.x) / SPACING, fr = (p.z - this.origin.z) / SPACING;
    const c = Math.round(fc), r = Math.round(fr);
    if (c < 0 || c >= this.cols || r < 0 || r >= Math.min(this.rows, this.openRows())) return -1;
    if (Math.abs(fc - c) > 0.5 || Math.abs(fr - r) > 0.5) return -1;
    return r * this.cols + c;
  }

  setCursor(i) {
    if (i < 0) {
      this.cursor.visible = false;
      return;
    }
    this.cursor.visible = true;
    this.cursor.position.copy(this.plotCenter(i)).setY(0.1);
  }

  refresh(i) {
    const pg = this.plotGroups[i];
    pg.traverse((o) => o.isMesh && o.geometry.dispose());
    pg.clear();
    this.sparkles.delete(i);
    const p = this.holder.plots[i];
    if (Math.floor(i / this.cols) >= this.openRows()) {
      // 잠긴 칸: 풀밭 + 작은 말뚝
      const g = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1), mat('#bfe8a8'));
      g.position.y = 0.015;
      g.receiveShadow = true;
      pg.add(g);
      return;
    }
    const add = (geo, color, x, y, z) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.set(x, y, z);
      m.castShadow = true;
      pg.add(m);
      return m;
    };
    const wet = p.crop && p.crop.watered;
    const soil = add(new THREE.BoxGeometry(1, 0.06, 1), p.tilled ? (wet ? '#7a4f35' : '#b07a52') : '#dcc39a', 0, 0.03, 0);
    soil.receiveShadow = true;
    soil.castShadow = false;
    if (p.tilled) {
      for (const z of [-0.3, 0, 0.3]) add(new THREE.BoxGeometry(0.86, 0.03, 0.12), wet ? '#6a432c' : '#9c6a46', 0, 0.075, z).castShadow = false;
    }
    if (!p.crop) return;
    const def = CROPS[p.crop.id];
    const ripe = p.crop.age >= def.days;
    if (!ripe) {
      if (p.crop.age === 0) {
        add(new THREE.SphereGeometry(0.1, 8, 6), '#8a5a3a', 0, 0.07, 0).scale.y = 0.4;
        for (const s of [-1, 1]) {
          const l = add(new THREE.SphereGeometry(0.06, 8, 6), '#7ed957', 0.05 * s, 0.15, 0);
          l.scale.set(1, 0.4, 0.6);
          l.rotation.z = 0.5 * s;
        }
      } else {
        const k = 0.45 + 0.55 * (p.crop.age / def.days);
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2;
          const l = add(new THREE.ConeGeometry(0.07, 0.32 * k, 6), '#6cc957', Math.cos(ang) * 0.07, 0.08 + 0.16 * k, Math.sin(ang) * 0.07);
          l.rotation.z = Math.cos(ang) * 0.35;
          l.rotation.x = -Math.sin(ang) * 0.35;
        }
      }
      return;
    }
    if (p.crop.id === 'strawberry') {
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        const l = add(new THREE.SphereGeometry(0.13, 10, 8), '#5cbf4a', Math.cos(ang) * 0.14, 0.14, Math.sin(ang) * 0.14);
        l.scale.set(1, 0.4, 1);
      }
      for (let a = 0; a < 4; a++) {
        const ang = (a / 4) * Math.PI * 2 + 0.4;
        const b = add(new THREE.ConeGeometry(0.075, 0.14, 10), '#ff3d5a', Math.cos(ang) * 0.2, 0.17, Math.sin(ang) * 0.2);
        b.rotation.x = Math.PI;
      }
    } else if (p.crop.id === 'carrot') {
      const c = add(new THREE.ConeGeometry(0.1, 0.26, 10), '#ff9a3c', 0, 0.12, 0);
      c.rotation.x = Math.PI;
      for (let a = 0; a < 3; a++) {
        const l = add(new THREE.ConeGeometry(0.04, 0.3, 5), '#4fb83f', (a - 1) * 0.06, 0.36, 0);
        l.rotation.z = (a - 1) * 0.35;
      }
    } else if (p.crop.id === 'potato') {
      // 흙 위로 감자가 빼꼼 + 무성한 잎
      for (const [ox, oz] of [[-0.16, 0.1], [0.14, -0.08], [0.02, 0.2]]) add(new THREE.SphereGeometry(0.1, 10, 8), '#c99a5e', ox, 0.09, oz).scale.set(1.2, 0.8, 1);
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        const l = add(new THREE.SphereGeometry(0.11, 8, 6), '#5cbf4a', Math.cos(ang) * 0.1, 0.26, Math.sin(ang) * 0.1);
        l.scale.set(1, 0.5, 1);
      }
    } else if (p.crop.id === 'corn') {
      add(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 6), '#5cbf4a', 0, 0.45, 0);
      for (const s of [-1, 1]) {
        const cob = add(new THREE.CapsuleGeometry(0.06, 0.18, 4, 8), '#ffd54a', 0.08 * s, 0.5, 0);
        cob.rotation.z = -0.35 * s;
        const husk = add(new THREE.ConeGeometry(0.06, 0.22, 6), '#8fd694', 0.11 * s, 0.38, 0);
        husk.rotation.z = Math.PI - 0.35 * s;
      }
      for (const s of [-1, 1]) {
        const lf = add(new THREE.BoxGeometry(0.04, 0.4, 0.01), '#6cc957', 0.12 * s, 0.75, 0.05);
        lf.rotation.z = -0.6 * s;
      }
    } else if (p.crop.id === 'paprika') {
      for (let a = 0; a < 4; a++) {
        const ang = (a / 4) * Math.PI * 2;
        const l = add(new THREE.SphereGeometry(0.12, 8, 6), '#4fb83f', Math.cos(ang) * 0.12, 0.3, Math.sin(ang) * 0.12);
        l.scale.set(1, 0.5, 1);
      }
      for (const [ox, oz, c] of [[-0.14, 0.1, '#ff3d3d'], [0.14, 0.06, '#ffd54a'], [0, -0.14, '#ff9a3c']]) {
        add(new THREE.SphereGeometry(0.09, 10, 8), c, ox, 0.2, oz).scale.set(1, 1.2, 1);
        add(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 5), '#3a8a2a', ox, 0.31, oz);
      }
    } else if (p.crop.id === 'tulip') {
      for (const [ox, oz] of [[-0.18, -0.12], [0.16, 0.14]]) {
        add(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), '#4fb83f', ox, 0.25, oz);
        add(new THREE.CylinderGeometry(0.1, 0.05, 0.15, 6), '#ff7fbf', ox, 0.49, oz);
        const lf = add(new THREE.SphereGeometry(0.08, 8, 6), '#5cbf4a', ox + 0.05, 0.15, oz);
        lf.scale.set(0.5, 1.4, 0.3);
      }
    }
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), sparkleMat);
    sp.position.y = 0.75;
    pg.add(sp);
    this.sparkles.set(i, sp);
  }

  refreshAll() {
    for (let i = 0; i < this.plotGroups.length; i++) this.refresh(i);
  }

  actionLabel(i) {
    const p = this.holder.plots[i];
    if (!p.tilled) return '밭 갈기';
    if (!p.crop) return '씨 심기';
    if (p.crop.age >= CROPS[p.crop.id].days) return '수확하기';
    if (!p.crop.watered) return '물 주기';
    return '자라는 중';
  }

  // 반환: 이펙트 종류 (없으면 null)
  act(i, game) {
    const s = this.state;
    const p = this.holder.plots[i];
    if (!p.tilled) {
      p.tilled = true;
      this.refresh(i);
      return 'till';
    }
    if (!p.crop) {
      const id = s.selectedSeed;
      const key = 'seed_' + id;
      if ((s.inv[key] || 0) <= 0) {
        game.toast(`${CROPS[id].emoji} ${CROPS[id].name} 씨앗이 없어요! 루루 가게에서 사요`);
        return null;
      }
      s.inv[key]--;
      p.crop = { id, age: 0, watered: false };
      this.refresh(i);
      return 'plant';
    }
    const def = CROPS[p.crop.id];
    if (p.crop.age >= def.days) {
      s.inv[p.crop.id] = (s.inv[p.crop.id] || 0) + 1;
      p.crop = null;
      this.refresh(i);
      game.toast(`${def.emoji} ${def.name} 수확! 완전 럭키✨`);
      return 'harvest';
    }
    if (!p.crop.watered) {
      p.crop.watered = true;
      this.refresh(i);
      return 'water';
    }
    game.toast('오늘 물은 충분해요! 자고 나면 쑥 자라요 🌱');
    return null;
  }

  newDay() {
    let grew = 0;
    this.holder.plots.forEach((p, i) => {
      if (p.crop) {
        if (p.crop.watered) {
          p.crop.age = Math.min(p.crop.age + 1, CROPS[p.crop.id].days);
          grew++;
        }
        p.crop.watered = false;
      }
      this.refresh(i);
    });
    return grew;
  }

  update(t) {
    for (const sp of this.sparkles.values()) {
      sp.rotation.y = t * 2;
      sp.position.y = 0.75 + Math.sin(t * 3) * 0.06;
    }
    if (this.cursor.visible) this.cursor.material.opacity = 0.6 + Math.sin(t * 6) * 0.4;
  }
}
