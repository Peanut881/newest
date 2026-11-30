# `js/world/nightMarketFactory.js` — 3D 賽博夜店夜市與 6 款蛇身衣櫃工廠

請建立資料夾 **`js/world/`** 並於其中建立 **`nightMarketFactory.js`**：

```javascript
/* =========================================================================
   100% 程式化 3D 賽博夜店夜市與衣櫃蛇身建構工廠
   ========================================================================= */
const THREE = window.THREE;

export class NightMarketFactory {
  static get SKIN_CATALOG() {
    return [
      {
        id: 'neon_pulse',
        name: '⚡ 霓虹脈衝',
        tag: '發光能量流',
        desc: '整條蛇身如霓虹燈管般高亮度脈動發光，附帶科技能量環'
      },
      {
        id: 'glitch_matrix',
        name: '👾 亂碼駭客',
        tag: '動態數位亂碼',
        desc: '滿載 01 與片假名賽博亂碼紋理，行進時閃爍故障電弧光澤'
      },
      {
        id: 'cyber_circuit',
        name: '🔌 賽博電路',
        tag: '發光主機板',
        desc: '高精密發光晶片與電路板導線紋理，散發未來金屬質感'
      },
      {
        id: 'holo_prism',
        name: '🌈 全息稜鏡',
        tag: '夜店雷射流光',
        desc: '炫彩全息雷射多色漸層紋理，在派對燈光下最搶眼的焦點'
      },
      {
        id: 'plasma_wave',
        name: '🔥 電漿狂潮',
        tag: '高壓等離子',
        desc: '纏繞高能電漿雷電條紋與雙層發光光環，霸氣橫掃全場'
      },
      {
        id: 'mecha_stripe',
        name: '🤖 機甲警戒',
        tag: '街頭賽博裝甲',
        desc: '賽博重裝斜紋警戒線搭配霓虹發光核心槽，硬派機甲風格'
      }
    ];
  }

  /** 依照衣櫃風格 + 使用者自選顏色，繪製賽博蛇身紋理 Canvas */
  static drawSkinCanvas(canvas, skinId, colorHex) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const base = new THREE.Color(colorHex || '#00f3ff');
    const mainCss = '#' + base.getHexString();
    const darkC = base.clone().multiplyScalar(0.18);
    const darkCss = '#' + darkC.getHexString();
    const accentC = base.clone().offsetHSL(0.45, 0, 0.08);
    const accentCss = '#' + accentC.getHexString();

    ctx.fillStyle = '#070414';
    ctx.fillRect(0, 0, w, h);

    if (skinId === 'glitch_matrix') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#04020d');
      grad.addColorStop(0.5, darkCss);
      grad.addColorStop(1, '#04020d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 14; i++) {
        const ry = (i * 19) % h;
        ctx.fillStyle = i % 3 === 0 ? accentCss : mainCss;
        ctx.globalAlpha = 0.28 + (i % 3) * 0.14;
        ctx.fillRect((i * 37) % w, ry, 42 + ((i * 17) % 90), 4 + (i % 3) * 2);
      }
      ctx.globalAlpha = 1;

      const glyphs = '01アイウエオカキクケコ#$%@▓▒░';
      ctx.font = `900 ${Math.max(10, Math.round(w * 0.095))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = mainCss;
      ctx.shadowBlur = 10;
      const cols = 7;
      const rows = 7;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = glyphs[(r * 13 + c * 7 + skinId.length) % glyphs.length];
          ctx.fillStyle = (r + c) % 4 === 0 ? '#ffffff' : (r + c) % 3 === 0 ? accentCss : mainCss;
          ctx.fillText(ch, (c + 0.5) * (w / cols), (r + 0.5) * (h / rows));
        }
      }
      ctx.shadowBlur = 0;
    } else if (skinId === 'cyber_circuit') {
      ctx.fillStyle = '#09061a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = mainCss;
      ctx.lineWidth = Math.max(2, w * 0.022);
      ctx.shadowColor = mainCss;
      ctx.shadowBlur = 10;
      const step = w / 4;
      for (let i = 0; i < 4; i++) {
        const y = (i + 0.5) * step;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w * 0.3, y);
        ctx.lineTo(w * 0.48, y + (i % 2 ? step * 0.35 : -step * 0.35));
        ctx.lineTo(w, y + (i % 2 ? step * 0.35 : -step * 0.35));
        ctx.stroke();

        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : accentCss;
        ctx.beginPath();
        ctx.arc(w * 0.3, y, w * 0.04, 0, Math.PI * 2);
        ctx.arc(w * 0.75, y + (i % 2 ? step * 0.35 : -step * 0.35), w * 0.036, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = Math.max(1.5, w * 0.015);
      ctx.strokeRect(w * 0.14, h * 0.14, w * 0.72, h * 0.72);
      ctx.shadowBlur = 0;
    } else if (skinId === 'holo_prism') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, mainCss);
      grad.addColorStop(0.32, '#ffffff');
      grad.addColorStop(0.55, accentCss);
      grad.addColorStop(0.82, '#ffe600');
      grad.addColorStop(1, mainCss);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(1.5, w * 0.014);
      const cell = w / 4;
      for (let y = -h; y < h * 2; y += cell) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + w); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w, y); ctx.lineTo(0, y + w); ctx.stroke();
      }
    } else if (skinId === 'plasma_wave') {
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.05, w * 0.5, h * 0.5, w * 0.65);
      rad.addColorStop(0, '#ffffff');
      rad.addColorStop(0.35, mainCss);
      rad.addColorStop(0.75, accentCss);
      rad.addColorStop(1, '#090318');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, w * 0.025);
      ctx.shadowColor = mainCss;
      ctx.shadowBlur = 12;
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.moveTo(0, (j + 0.5) * (h / 4));
        for (let x = 0; x <= w; x += w / 8) {
          const offset = Math.sin(x * 0.08 + j * 1.9) * (h * 0.11);
          ctx.lineTo(x, (j + 0.5) * (h / 4) + offset);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (skinId === 'mecha_stripe') {
      ctx.fillStyle = '#120d22';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = mainCss;
      const stripeW = w / 6;
      for (let x = -h; x < w + h; x += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + stripeW, 0);
        ctx.lineTo(x + stripeW - h, h);
        ctx.lineTo(x - h, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#070414';
      ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = mainCss;
      ctx.shadowBlur = 12;
      ctx.fillRect(0, h * 0.46, w, h * 0.08);
      ctx.shadowBlur = 0;
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, darkCss);
      grad.addColorStop(0.28, mainCss);
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.72, mainCss);
      grad.addColorStop(1, darkCss);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, w * 0.025);
      ctx.shadowColor = mainCss;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = Math.max(1.5, w * 0.015);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.22); ctx.lineTo(w, h * 0.22);
      ctx.moveTo(0, h * 0.78); ctx.lineTo(w, h * 0.78);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  static getSkinTexture(skinId, colorHex) {
    if (!this._skinTexCache) this._skinTexCache = new Map();
    const key = `${skinId || 'neon_pulse'}_${colorHex || '#00f3ff'}`;
    if (this._skinTexCache.has(key)) return this._skinTexCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    this.drawSkinCanvas(canvas, skinId || 'neon_pulse', colorHex || '#00f3ff');

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    this._skinTexCache.set(key, tex);
    return tex;
  }

  /** 製作發光繁體中文霓虹招牌貼圖 */
  static createNeonSignTexture(title, subtitle, borderCol, bgCol = '#0b0520') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 10;
    ctx.shadowColor = borderCol;
    ctx.shadowBlur = 22;
    ctx.strokeRect(12, 12, 488, 168);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 78);

    ctx.fillStyle = borderCol;
    ctx.font = '700 28px "Orbitron", "Noto Sans TC", sans-serif';
    ctx.fillText(subtitle, 256, 140);
    return new THREE.CanvasTexture(canvas);
  }

  /** 霓虹舞池網格地板貼圖 */
  static createFloorTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#090518';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(0, 243, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 0, 170, 0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 252);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(44, 44);
    return tex;
  }

  /** 台大公館夜市主牌樓 */
  static createMainArchway() {
    const g = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x220833, emissive: 0xff00aa, emissiveIntensity: 0.45 });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(2.4, 20, 2.4), pillarMat);
    leftP.position.set(-14, 10, 0);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(2.4, 20, 2.4), pillarMat);
    rightP.position.set(14, 10, 0);
    g.add(leftP, rightP);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(33, 2.6, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x160a30, emissive: 0x00f3ff, emissiveIntensity: 0.55 })
    );
    beam.position.set(0, 19.5, 0);
    g.add(beam);

    const signTex = this.createNeonSignTexture('台大公館夜市', 'CYBER NIGHT MARKET', '#00f3ff');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(24, 7.6, 1.2),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 15.2, 0.5);
    g.add(sign);
    return g;
  }

  /** 台灣夜市攤位（珍奶、臭豆腐、射氣球、豪大雞排） */
  static createStall(type) {
    const group = new THREE.Group();
    const animParts = [];
    const cfg = {
      boba: { title: '黑糖珍珠奶茶', sub: 'CYBER BOBA', col: '#00f3ff' },
      tofu: { title: '公館脆皮臭豆腐', sub: 'STINKY TOFU', col: '#00ff88' },
      balloon: { title: '霓虹射氣球攤', sub: 'BALLOON POP', col: '#ff00aa' },
      chicken: { title: '豪大鹽酥雞排', sub: 'NIGHT CHICKEN', col: '#ffe600' }
    }[type] || { title: '台灣夜市攤', sub: 'NIGHT MARKET', col: '#00f3ff' };

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(11, 3.2, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x180c30, emissive: new THREE.Color(cfg.col), emissiveIntensity: 0.25 })
    );
    counter.position.y = 1.6;
    group.add(counter);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.7, 6.4),
      new THREE.MeshStandardMaterial({ color: 0x261042, emissive: new THREE.Color(cfg.col), emissiveIntensity: 0.5 })
    );
    roof.position.y = 7.6;
    group.add(roof);

    [-5.2, 5.2].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 7.6, 8),
        new THREE.MeshBasicMaterial({ color: cfg.col })
      );
      post.position.set(px, 3.8, 2.2);
      group.add(post);
    });

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 3.2, 0.6),
      new THREE.MeshBasicMaterial({ map: this.createNeonSignTexture(cfg.title, cfg.sub, cfg.col) })
    );
    sign.position.set(0, 9.6, 2.6);
    group.add(sign);

    if (type === 'boba') {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.1, 3.4, 14),
        new THREE.MeshStandardMaterial({ color: 0xe6b88a, emissive: 0x00f3ff, emissiveIntensity: 0.35 })
      );
      cup.position.set(0, 4.9, 0.2);
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xff00aa })
      );
      straw.position.set(0.3, 6.9, 0.2);
      straw.rotation.z = -0.2;
      group.add(cup, straw);
    } else if (type === 'tofu') {
      for (let i = 0; i < 4; i++) {
        const smoke = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.55 })
        );
        smoke.position.set((i - 1.5) * 1.4, 3.8, 0.4);
        group.add(smoke);
        animParts.push({ mesh: smoke, baseY: 3.8, phase: i * 0.7 });
      }
    } else if (type === 'balloon') {
      const cols = [0xff00aa, 0x00f3ff, 0xffe600, 0x00ff88];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5; c++) {
          const b = new THREE.Mesh(
            new THREE.SphereGeometry(0.62, 10, 10),
            new THREE.MeshBasicMaterial({ color: cols[(r * 5 + c) % cols.length] })
          );
          b.position.set((c - 2) * 1.8, 4.3 + r * 1.4, -1.6);
          group.add(b);
        }
      }
    } else {
      const fry = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.6, 0),
        new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xff6600, emissiveIntensity: 0.45 })
      );
      fry.position.set(0, 4.6, 0.2);
      group.add(fry);
    }

    return { group, animParts };
  }

  /** 賽博高空搖曳紅燈籠 */
  static createLantern() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xff1e56, emissive: 0xff0055, emissiveIntensity: 0.85 })
    );
    body.scale.set(1, 1.35, 1);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.35, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe600 })
    );
    cap.position.y = 1.7;
    g.add(body, cap);
    return g;
  }

  /** 場上可收集夜市美食（珍奶 / 臭豆腐 / 氣球 / 掉落高分寶珠） */
  static createFoodMesh(type) {
    const g = new THREE.Group();
    if (type === 'boba') {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.55, 1.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4c794, emissive: 0x00f3ff, emissiveIntensity: 0.65 })
      );
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6),
        new THREE.MeshBasicMaterial({ color: 0xff00aa })
      );
      straw.position.set(0.15, 0.95, 0);
      g.add(cup, straw);
    } else if (type === 'tofu') {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.85, 1.25),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, emissive: 0x00ff88, emissiveIntensity: 0.7 })
      );
      g.add(cube);
    } else if (type === 'orb') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        new THREE.MeshBasicMaterial({ color: 0xffe600 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.08, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0xff00aa })
      );
      ring.rotation.x = Math.PI / 2;
      g.add(orb, ring);
    } else {
      const bal = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xff00aa, emissive: 0xff00aa, emissiveIntensity: 0.85 })
      );
      bal.scale.set(1, 1.22, 1);
      g.add(bal);
    }
    return g;
  }

  /** 特殊道具（狂飆辣椒 / 路障陷阱 / 射氣球愛心） */
  static createPowerupMesh(type) {
    const g = new THREE.Group();
    const col = type === 'chili' ? 0xff4500 : (type === 'trap' ? 0xffe600 : 0xff2a85);
    const core = new THREE.Mesh(
      type === 'chili' ? new THREE.ConeGeometry(0.85, 2.2, 10) :
      type === 'trap' ? new THREE.OctahedronGeometry(1.15, 0) :
      new THREE.SphereGeometry(1.0, 14, 14),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.95 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.1, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(core, ring);
    return g;
  }

  /** 夜市發光三角錐路障 */
  static createObstacleMesh() {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff2200, emissiveIntensity: 0.7 })
    );
    cone.position.y = 1.8;
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.14, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe600 })
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = 1.8;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.35, 3.4),
      new THREE.MeshBasicMaterial({ color: 0x221036 })
    );
    base.position.y = 0.18;
    g.add(cone, stripe, base);
    return g;
  }

  /** 玩家頭頂 3D 暱稱 + 即時分數標籤 */
  static createNameplate(name, colorHex, score = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);

    const draw = (n, s) => {
      ctx.clearRect(0, 0, 320, 80);
      ctx.fillStyle = 'rgba(8, 4, 22, 0.78)';
      ctx.strokeStyle = colorHex || '#00f3ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(10, 12, 300, 56, 26);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${n} · ${Math.floor(s)}`, 160, 41);
      tex.needsUpdate = true;
    };
    draw(name, score);

    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(9.2, 2.3, 1);
    return { sprite, update: draw };
  }

  /** 玩家霓虹蛇頭（套用衣櫃賽博風格貼圖 + 霓虹護目鏡/光環） */
  static createSnakeHead(colorHex, skinId = 'neon_pulse') {
    const g = new THREE.Group();
    const tex = this.getSkinTexture(skinId, colorHex);
    const emissiveInt = skinId === 'neon_pulse' || skinId === 'plasma_wave' ? 0.95 : 0.78;
    const headMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: emissiveInt,
      roughness: skinId === 'cyber_circuit' || skinId === 'mecha_stripe' ? 0.22 : 0.16,
      metalness: skinId === 'cyber_circuit' || skinId === 'mecha_stripe' ? 0.65 : 0.35
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.98, 18, 18), headMat);
    head.scale.set(1.06, 0.86, 1.28);
    g.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.32, 0.42),
      new THREE.MeshBasicMaterial({ color: skinId === 'glitch_matrix' ? 0x00ff88 : 0xffffff })
    );
    visor.position.set(0, 0.28, 0.82);
    g.add(visor);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.075, 8, 24),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.05;
    g.add(halo);

    g.userData.bodyMat = headMat;
    g.userData.halo = halo;
    return g;
  }

  /** 玩家霓虹蛇身節點（套用賽博衣櫃風格貼圖與發光能量環） */
  static createSnakeSegment(colorHex, idx, skinId = 'neon_pulse') {
    const tex = this.getSkinTexture(skinId, colorHex);
    const c = new THREE.Color(colorHex);
    if (skinId === 'holo_prism') {
      c.offsetHSL((idx * 0.065) % 1, 0.1, 0.05);
    } else {
      c.offsetHSL((idx % 14) * 0.01, 0, 0);
    }
    const radius = Math.max(0.58, 0.86 - idx * 0.003);
    const segMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: c,
      emissiveIntensity: skinId === 'neon_pulse' || skinId === 'plasma_wave' ? 0.85 : 0.65,
      roughness: skinId === 'cyber_circuit' ? 0.25 : 0.22,
      metalness: skinId === 'mecha_stripe' || skinId === 'cyber_circuit' ? 0.55 : 0.28
    });

    const group = new THREE.Group();
    const geo = skinId === 'mecha_stripe'
      ? new THREE.OctahedronGeometry(radius * 1.06, 1)
      : new THREE.SphereGeometry(radius, 14, 14);
    const core = new THREE.Mesh(geo, segMat);
    group.add(core);

    if (idx % 2 === 1 && (skinId === 'neon_pulse' || skinId === 'glitch_matrix' || skinId === 'plasma_wave' || skinId === 'holo_prism')) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.18, 0.055, 6, 18),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.78 })
      );
      ring.rotation.y = Math.PI / 2;
      group.add(ring);
      group.userData.ring = ring;
    }

    group.userData.bodyMat = segMat;
    group.userData.baseColor = c;
    return group;
  }

  /** 夜店巨型旋轉彩球燈光 */
  static createDiscoBall(radius = 4.6, primaryHex = 0x00f3ff) {
    const group = new THREE.Group();
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(radius, 2),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: primaryHex,
        emissiveIntensity: 0.75,
        roughness: 0.08,
        metalness: 0.92,
        flatShading: true
      })
    );
    group.add(ball);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.42, 0.16, 8, 32),
      new THREE.MeshBasicMaterial({ color: primaryHex })
    );
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.65, 0.12, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff00aa })
    );
    ring2.rotation.x = Math.PI / 2.4;
    group.add(ring1, ring2);

    const beamColors = [0x00f3ff, 0xff00aa, 0xffe600, 0x00ff88];
    const beamPivot = new THREE.Group();
    const beamLen = 58;
    const beamGeo = new THREE.ConeGeometry(11, beamLen, 14, 1, true);
    beamGeo.translate(0, -beamLen / 2, 0);

    beamColors.forEach((col, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const cone = new THREE.Mesh(beamGeo, mat);
      cone.rotation.z = 0.56;
      cone.rotation.y = (idx / beamColors.length) * Math.PI * 2;
      beamPivot.add(cone);
    });
    group.add(beamPivot);

    return { group, ball, ring1, ring2, beamPivot };
  }

  /** 四角高塔掃射夜空與舞池的夜店雷射光束 */
  static createLaserBeam(colorHex, length = 150) {
    const geo = new THREE.CylinderGeometry(0.18, 0.75, length, 8, 1, true);
    geo.translate(0, -length / 2, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    return new THREE.Mesh(geo, mat);
  }

  /** 舞池發光脈動霓虹地環 */
  static createDanceFloorRing(radius, colorHex) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.55, radius, 48),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.08;
    return mesh;
  }

  /** 飄浮夜店派對霓虹粒子群 */
  static createPartyConfettiField(arenaHalf, count = 320) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0x00f3ff),
      new THREE.Color(0xff00aa),
      new THREE.Color(0xffe600),
      new THREE.Color(0x00ff88),
      new THREE.Color(0xa855f7)
    ];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * (arenaHalf - 4);
      positions[i * 3 + 1] = 2 + Math.random() * 26;
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * (arenaHalf - 4);
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    return new THREE.Points(geo, mat);
  }

  /** 3D 浮動互動表情 Sprite */
  static createEmoteSprite(emoji) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '88px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(4.6, 4.6, 1);
    return sprite;
  }
}
```