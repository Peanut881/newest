# `js/ui/cyberUIEffects.js` — 直向亂碼解碼、3D 面板傾斜與點擊火花

請建立資料夾 **`js/ui/`** 並於其中建立 **`cyberUIEffects.js`**：

```javascript
/* =========================================================================
   賽博介面互動特效（直向亂碼解碼、3D 視差傾斜、點擊火花與懸停音效）
   ========================================================================= */
export class CyberUIEffects {
  constructor(sound) {
    this.sound = sound;
    this.glyphs = '01アイウエオカキクケコ#$%@▓▒░⚡';
    this.initTiltPanels();
    this.initInteractiveSoundsAndSparks();
    this.initVerticalGlitchLoop();
  }

  scrambleElement(el, duration = 420) {
    if (!el) return;
    const original = el.dataset.scramble || el.dataset.vglitch || el.textContent;
    if (!original) return;
    const start = performance.now();
    clearInterval(el._scrambleTimer);
    el._scrambleTimer = setInterval(() => {
      const prog = Math.min(1, (performance.now() - start) / duration);
      const revealCount = Math.floor(prog * original.length);
      let out = '';
      for (let i = 0; i < original.length; i++) {
        const ch = original[i];
        if (i < revealCount || ch === ' ') {
          out += ch;
        } else {
          out += this.glyphs[Math.floor(Math.random() * this.glyphs.length)];
        }
      }
      el.textContent = out;
      if (prog >= 1) {
        clearInterval(el._scrambleTimer);
        el.textContent = original;
      }
    }, 32);
  }

  triggerOverlayEntrance(overlayEl) {
    if (!overlayEl) return;
    overlayEl.querySelectorAll('[data-scramble], [data-vglitch]').forEach((el, idx) => {
      setTimeout(() => this.scrambleElement(el, 480), idx * 55);
    });
  }

  initVerticalGlitchLoop() {
    setInterval(() => {
      const rails = document.querySelectorAll('.overlay:not(.hidden) [data-vglitch]');
      if (rails.length === 0) return;
      const pick = rails[Math.floor(Math.random() * rails.length)];
      this.scrambleElement(pick, 520);
    }, 2800);
  }

  initTiltPanels() {
    document.querySelectorAll('[data-tilt-panel]').forEach((panel) => {
      panel.addEventListener('pointermove', (e) => {
        if (window.innerWidth < 720) return;
        const rect = panel.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        panel.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        panel.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        const rx = (0.5 - py) * 7;
        const ry = (px - 0.5) * 8;
        panel.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });
      panel.addEventListener('pointerleave', () => {
        panel.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      });
    });
  }

  spawnClickSparks(x, y) {
    const colors = ['#00f3ff', '#ff00aa', '#ffe600', '#00ff88'];
    for (let i = 0; i < 8; i++) {
      const sp = document.createElement('div');
      sp.className = 'cyber-spark';
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
      const dist = 24 + Math.random() * 34;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.color = colors[i % colors.length];
      sp.style.background = colors[i % colors.length];
      sp.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 500);
    }
  }

  initInteractiveSoundsAndSparks() {
    document.querySelectorAll('button, .color-swatch, .cyber-bgm-strip').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        this.sound.playHover();
        if (el.dataset.scramble) this.scrambleElement(el, 260);
      });
      el.addEventListener('pointerdown', (e) => {
        this.sound.init();
        this.spawnClickSparks(e.clientX, e.clientY);
      });
    });
    document.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('focus', () => this.sound.playHover());
    });
  }
}
```