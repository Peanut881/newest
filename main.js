# `main.js` — 遊戲總啟動入口（已配合同層資料夾）

請直接覆蓋你資料夾中的 **`main.js`**：

```javascript
import { GameEngine } from './gameengine.js';

function startApp() {
  try {
    const game = new GameEngine();
    game.cyberUI.triggerOverlayEntrance(document.getElementById('start-overlay'));

    let prevTime = performance.now();
    function animateLoop(now) {
      requestAnimationFrame(animateLoop);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      game.update(dt, now);
      game.render();
    }
    requestAnimationFrame(animateLoop);
  } catch (err) {
    console.error('遊戲啟動失敗：', err);
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
```