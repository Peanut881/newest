# `gameengine.js` — 遊戲主引擎（完整版，已配合同層與全小寫檔名）

請直接覆蓋你資料夾中的 **`gameengine.js`**：

```javascript
/* =========================================================================
   遊戲主引擎（280×280 派對夜市、邊界即死、賽博衣櫃、MQTT 同步與主迴圈）
   ========================================================================= */
import { SoundEngine } from './soundengine.js';
import { CyberUIEffects } from './cyberuieffects.js';
import { NightMarketFactory } from './nightmarketfactory.js';
import { MqttMultiplayerManager } from './mqttmanager.js';

const THREE = window.THREE;

export class GameEngine {
  constructor() {
    this.ARENA_HALF = 140; // 280 x 280 超大雙倍賽博夜店夜市地圖
    this.MAX_FOOD = 90;
    this.MAX_POWERUP = 9;
    this.MAX_OBSTACLE = 24; // 障礙物數量維持原上限

    this.sound = new SoundEngine();
    this.cyberUI = new CyberUIEffects(this.sound);
    this.state = 'MENU'; // MENU | PLAYING | PAUSED | GAMEOVER

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    this.roomId = (urlRoom || 'TAIPEI-01').toUpperCase().replace(/[^A-Z0-9\-_]/g, '').slice(0, 16) || 'TAIPEI-01';
    this.playerName = localStorage.getItem('ntu_snake_name') || `夜市客${Math.floor(100 + Math.random() * 900)}`;
    this.playerColor = localStorage.getItem('ntu_snake_color') || '#00f3ff';
    this.playerSkin = localStorage.getItem('ntu_snake_skin') || 'neon_pulse';
    this.bestScore = parseInt(localStorage.getItem('ntu_snake_best') || '0', 10) || 0;

    this.score = 0;
    this.hp = 3;
    this.maxHP = 3;
    this.combo = 0;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.chiliTimer = 0;
    this.speedLevelMult = 1.0;
    this.scoreBonusMult = 1.0;
    this.invulnTimer = 0;
    this.shakeTimer = 0;
    this.isBoosting = false;
    this.hypeLevel = 1;

    this.snakeHeadPos = new THREE.Vector3(0, 0.85, 0);
    this.snakeAngle = 0;
    this.targetAngle = 0;
    this.snakeLength = 8;
    this.maxSnakeLength = 8;
    this.pathHistory = [];
    this.snakeMeshes = [];
    this.selfNameplate = null;

    this.foods = [];
    this.powerups = [];
    this.obstacles = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingEmotes = [];
    this.stalls = [];
    this.lanterns = [];
    this.discoBalls = [];
    this.laserBeams = [];
    this.danceRings = [];
    this.partyConfetti = null;
    this.partyLights = [];

    this.remotePlayers = new Map();

    this.elapsedTime = 0;
    this.lastBroadcastTime = 0;
    this.lastWorldSyncTime = 0;
    this.lastLeaderboardUpdate = 0;
    this.lastHeartbeatCheck = 0;
    this.powerupSpawnTimer = 5;
    this.lastMilestone = 0;
    this.lastEmoteTime = 0;

    this.keys = { w: false, a: false, s: false, d: false, space: false };
    this.pointerDown = false;
    this.rightClickBoost = false;
    this.touchBoostActive = false;
    this.touchBoostTimer = null;
    this.activeTouchIds = new Set();
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.mp = new MqttMultiplayerManager({
      onStatus: (status, text) => this.handleConnStatus(status, text),
      onConnected: () => {
        if (this.state === 'PLAYING') {
          this.broadcastSelfState(true);
        }
        this.mp.publishEvent('sync_req', {});
      },
      onRemotePlayer: (data) => this.handleRemotePlayer(data),
      onWorldSync: (world) => this.handleWorldSync(world),
      onEvent: (ev) => this.handleRoomEvent(ev)
    });

    this.bindUI();
    this.initThree();
    this.buildMegaNightMarket();
    this.bindInputs();
    this.mp.init(this.roomId);
  }

  /* -----------------------------------------------------------------------
     UI 綁定、賽博衣櫃與大廳事件
     ----------------------------------------------------------------------- */
  bindUI() {
    this.ui = {
      hud: document.getElementById('hud'),
      startOverlay: document.getElementById('start-overlay'),
      pauseOverlay: document.getElementById('pause-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      wardrobeOverlay: document.getElementById('wardrobe-overlay'),
      wardrobeGrid: document.getElementById('wardrobe-grid'),
      lobbySkinThumb: document.getElementById('lobby-skin-thumb'),
      lobbySkinName: document.getElementById('lobby-skin-name'),
      lobbySkinDesc: document.getElementById('lobby-skin-desc'),
      lobbyEq: document.getElementById('lobby-eq'),
      lobbyBgmLabel: document.getElementById('lobby-bgm-label'),
      gameoverEq: document.getElementById('gameover-eq'),
      gameoverBgmLabel: document.getElementById('gameover-bgm-label'),
      score: document.getElementById('hud-score'),
      combo: document.getElementById('hud-combo'),
      cardScore: document.getElementById('card-score'),
      cardCombo: document.getElementById('card-combo'),
      hp: document.getElementById('hud-hp'),
      speed: document.getElementById('hud-speed'),
      length: document.getElementById('hud-length'),
      hudRoomCode: document.getElementById('hud-room-code'),
      hudOnlineCount: document.getElementById('hud-online-count'),
      hudConnDot: document.getElementById('hud-conn-dot'),
      hudConnLabel: document.getElementById('hud-conn-label'),
      hudHypePill: document.getElementById('hud-hype-pill'),
      lobbyConnDot: document.getElementById('lobby-conn-dot'),
      lobbyConnText: document.getElementById('lobby-conn-text'),
      lbList: document.getElementById('leaderboard-list'),
      lbWaitHint: document.getElementById('lb-wait-hint'),
      lbHostBadge: document.getElementById('lb-host-badge'),
      speedLines: document.getElementById('speed-lines'),
      chiliAura: document.getElementById('chili-aura'),
      partyStrobe: document.getElementById('party-strobe'),
      damageFlash: document.getElementById('damage-flash'),
      toastContainer: document.getElementById('toast-container'),
      battleFeed: document.getElementById('battle-feed'),
      floatingPopups: document.getElementById('floating-popups'),
      milestoneBanner: document.getElementById('milestone-banner'),
      milestoneTitle: document.getElementById('milestone-title'),
      milestoneSub: document.getElementById('milestone-sub'),
      touchReticle: document.getElementById('touch-reticle'),
      buffBar: document.getElementById('buff-bar'),
      hudCoords: document.getElementById('hud-coords'),
      minimapWrap: document.getElementById('minimap-wrapper'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      inputNickname: document.getElementById('input-nickname'),
      inputRoom: document.getElementById('input-room'),
      startBest: document.getElementById('start-best-score'),
      finalScore: document.getElementById('final-score'),
      finalBest: document.getElementById('final-best'),
      finalLength: document.getElementById('final-length'),
      finalCombo: document.getElementById('final-combo'),
      gameoverReason: document.getElementById('gameover-reason'),
      gameoverBadge: document.getElementById('gameover-badge'),
      btnStartMute: document.getElementById('btn-start-mute'),
      btnHudMute: document.getElementById('btn-hud-mute')
    };

    this.minimapCtx = this.ui.minimapCanvas.getContext('2d');
    this.ui.inputNickname.value = this.playerName;
    this.ui.inputRoom.value = this.roomId;
    this.ui.startBest.textContent = this.bestScore;

    // 同步音樂等化器 UI 狀態
    this.sound.onTrackStateChange = (track, playing) => {
      this.ui.lobbyEq.classList.toggle('playing', playing && track === 'lobby');
      this.ui.gameoverEq.classList.toggle('playing', playing && (track === 'gameover' || track === 'victory'));
      this.ui.lobbyBgmLabel.textContent = playing
        ? '🎵 賽博大廳配樂播放中 · NEON LOBBY (92 BPM)'
        : (this.sound.muted ? '🔇 賽博音樂已靜音（點擊開啟）' : '🎵 點擊任意處啟動賽博大廳配樂 · NEON LOBBY');
      this.ui.gameoverBgmLabel.textContent = !playing
        ? '🔇 結算配樂已靜音（點擊開啟）'
        : (track === 'victory' ? '🏆 賽博凱旋電音播放中 · NEW RECORD (108 BPM)' : '🌧️ 賽博霓虹雨夜尾奏播放中 · OUTRO (82 BPM)');
    };

    // 任何首次點擊自動解鎖 Web Audio 賽博配樂
    const unlockAudio = () => {
      this.sound.init();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // 顏色選擇器
    document.querySelectorAll('.color-swatch').forEach((el) => {
      el.classList.toggle('selected', el.dataset.color === this.playerColor);
      el.addEventListener('click', () => {
        this.sound.playClick();
        document.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('selected'));
        el.classList.add('selected');
        this.playerColor = el.dataset.color;
        localStorage.setItem('ntu_snake_color', this.playerColor);
        this.refreshWardrobePreviews();
      });
    });

    // 賽博衣櫃
    this.buildWardrobeUI();
    this.refreshWardrobePreviews();

    document.getElementById('btn-open-wardrobe').addEventListener('click', () => {
      this.sound.playClick();
      this.refreshWardrobePreviews();
      this.ui.wardrobeOverlay.classList.remove('hidden');
      this.cyberUI.triggerOverlayEntrance(this.ui.wardrobeOverlay);
    });
    document.getElementById('btn-close-wardrobe').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ui.wardrobeOverlay.classList.add('hidden');
    });

    // 手動切換備援節點重連
    document.getElementById('btn-reconnect-mqtt').addEventListener('click', () => {
      this.sound.playClick();
      this.roomId = this.mp.sanitizeRoom(this.ui.inputRoom.value || this.roomId);
      this.mp.roomId = this.roomId;
      this.mp.manualReconnect();
      this.showToast('🔄 正在切換備援連線節點並重新連線...');
    });

    // 隨機新房號
    document.getElementById('btn-random-room').addEventListener('click', () => {
      this.sound.playClick();
      const code = 'NTU-' + Math.floor(1000 + Math.random() * 9000);
      this.ui.inputRoom.value = code;
      this.roomId = code;
      this.mp.switchRoom(code);
      this.showToast(`🎲 已切換至新房間：${code}`);
    });

    this.ui.inputRoom.addEventListener('change', () => {
      const nextRoom = this.mp.sanitizeRoom(this.ui.inputRoom.value);
      this.ui.inputRoom.value = nextRoom;
      if (nextRoom !== this.roomId) {
        this.roomId = nextRoom;
        this.mp.switchRoom(nextRoom);
        this.showToast(`📡 已切換連線至房間：${nextRoom}`);
      }
    });

    // 複製邀請連結
    const copyInvite = () => {
      this.sound.playClick();
      const code = this.mp.sanitizeRoom(this.ui.inputRoom.value || this.roomId);
      this.roomId = code;
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      const shareText = url.toString();

      const ta = document.createElement('textarea');
      ta.value = shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.showToast(`🔗 已複製房號「${code}」邀請連結！傳給好友即可同房對戰`);
      } catch (e) {
        this.showToast(`📋 房間代碼：${code}（請手動分享網址）`);
      }
      ta.remove();
    };
    document.getElementById('btn-copy-invite').addEventListener('click', copyInvite);
    document.getElementById('btn-hud-copy-invite').addEventListener('click', copyInvite);

    // 靜音切換
    const toggleMute = () => {
      this.sound.init();
      this.sound.setMuted(!this.sound.muted);
      this.ui.btnStartMute.textContent = this.sound.muted ? '🔇 音樂與音效：關' : '🔊 音樂與音效：開';
      this.ui.btnHudMute.textContent = this.sound.muted ? '🔇' : '🔊';
      if (!this.sound.muted) this.sound.playClick();
    };
    this.ui.btnStartMute.addEventListener('click', toggleMute);
    this.ui.btnHudMute.addEventListener('click', toggleMute);
    document.getElementById('lobby-bgm-strip').addEventListener('click', toggleMute);
    document.getElementById('gameover-bgm-strip').addEventListener('click', toggleMute);

    // 開始、暫停、復活、回大廳按鈕
    document.getElementById('btn-start-game').addEventListener('click', () => this.startGame());
    document.getElementById('btn-hud-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume-game').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-pause-restart').addEventListener('click', () => this.startGame());
    document.getElementById('btn-pause-lobby').addEventListener('click', () => this.returnToLobby());
    document.getElementById('btn-retry-game').addEventListener('click', () => this.startGame());
    document.getElementById('btn-go-lobby').addEventListener('click', () => this.returnToLobby());

    // 互動表情按鈕
    document.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sendEmote(btn.dataset.emote);
      });
    });

    window.addEventListener('online', () => {
      if (!this.mp.connected) this.mp.connect();
    });
    window.addEventListener('beforeunload', () => this.mp.leaveRoom());
  }

  buildWardrobeUI() {
    this.ui.wardrobeGrid.innerHTML = '';
    this.skinPreviewCanvases = [];

    NightMarketFactory.SKIN_CATALOG.forEach((skin) => {
      const card = document.createElement('div');
      card.className = `skin-card ${skin.id === this.playerSkin ? 'selected' : ''}`;
      card.dataset.skin = skin.id;

      const cvs = document.createElement('canvas');
      cvs.className = 'skin-preview-canvas';
      cvs.width = 96;
      cvs.height = 96;
      this.skinPreviewCanvases.push({ id: skin.id, canvas: cvs });

      const meta = document.createElement('div');
      meta.className = 'skin-meta';
      meta.innerHTML = `
        <div class="skin-name">${skin.name}</div>
        <div class="skin-tag">${skin.tag}</div>
        <div class="skin-desc">${skin.desc}</div>
      `;

      card.appendChild(cvs);
      card.appendChild(meta);

      card.addEventListener('mouseenter', () => this.sound.playHover());
      card.addEventListener('pointerdown', (e) => {
        this.sound.init();
        this.cyberUI.spawnClickSparks(e.clientX, e.clientY);
      });
      card.addEventListener('click', () => {
        this.playerSkin = skin.id;
        localStorage.setItem('ntu_snake_skin', this.playerSkin);
        this.sound.playEquip();
        this.refreshWardrobePreviews();
        this.showToast(`🧥 已裝備蛇身風格：${skin.name}（可在大廳自由換色）`);
      });

      this.ui.wardrobeGrid.appendChild(card);
    });
  }

  refreshWardrobePreviews() {
    const current = NightMarketFactory.SKIN_CATALOG.find((s) => s.id === this.playerSkin) || NightMarketFactory.SKIN_CATALOG[0];
    this.ui.lobbySkinName.textContent = current.name;
    this.ui.lobbySkinDesc.textContent = current.desc;
    this.ui.lobbySkinThumb.style.borderColor = this.playerColor;
    this.ui.lobbySkinThumb.style.boxShadow = `0 0 14px ${this.playerColor}`;
    NightMarketFactory.drawSkinCanvas(this.ui.lobbySkinThumb, current.id, this.playerColor);

    this.skinPreviewCanvases.forEach((item) => {
      NightMarketFactory.drawSkinCanvas(item.canvas, item.id, this.playerColor);
    });
    this.ui.wardrobeGrid.querySelectorAll('.skin-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.skin === this.playerSkin);
    });
  }

  /* -----------------------------------------------------------------------
     Three.js 場景與 280×280 賽博夜店派對夜市建置
     ----------------------------------------------------------------------- */
  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060312);
    this.scene.fog = new THREE.FogExp2(0x060312, 0.0044);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 520);
    this.camera.position.set(0, 44, 52);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    document.getElementById('game-container').appendChild(this.renderer.domElement);

    this.scene.add(new THREE.AmbientLight(0x8877dd, 0.92));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.72);
    dirLight.position.set(60, 110, 60);
    this.scene.add(dirLight);

    [
      [0x00f3ff, -95, 28, -95],
      [0xff00aa, 95, 28, -95],
      [0xffe600, -95, 28, 95],
      [0x00ff88, 95, 28, 95],
      [0xa855f7, 0, 32, 0]
    ].forEach(([col, x, y, z], idx) => {
      const pl = new THREE.PointLight(col, 1.85, 210);
      pl.position.set(x, y, z);
      this.scene.add(pl);
      this.partyLights.push({ light: pl, baseHue: idx * 0.2, baseX: x, baseZ: z });
    });

    this.headLight = new THREE.PointLight(0x00f3ff, 2.5, 32);
    this.headLight.position.set(0, 3.2, 0);
    this.scene.add(this.headLight);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  buildMegaNightMarket() {
    const half = this.ARENA_HALF;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(half * 2, half * 2),
      new THREE.MeshStandardMaterial({ map: NightMarketFactory.createFloorTexture(), roughness: 0.65, metalness: 0.3 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // 發光賽博即死邊界圍牆 + 內側紅色警戒線
    const wallMat1 = new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.88 });
    const wallMat2 = new THREE.MeshBasicMaterial({ color: 0xff00aa, transparent: true, opacity: 0.88 });
    [
      [0, 1.8, -half, half * 2, 3.6, 1.0, wallMat1],
      [0, 1.8, half, half * 2, 3.6, 1.0, wallMat2],
      [-half, 1.8, 0, 1.0, 3.6, half * 2, wallMat2],
      [half, 1.8, 0, 1.0, 3.6, half * 2, wallMat1]
    ].forEach(([x, y, z, w, h, d, mat]) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      wall.position.set(x, y, z);
      this.scene.add(wall);
    });

    const dangerMat = new THREE.MeshBasicMaterial({ color: 0xff2a55, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    [
      [0, 0.09, -half + 1.5, half * 2 - 2, 1.2],
      [0, 0.09, half - 1.5, half * 2 - 2, 1.2],
      [-half + 1.5, 0.09, 0, 1.2, half * 2 - 2],
      [half - 1.5, 0.09, 0, 1.2, half * 2 - 2]
    ].forEach(([x, y, z, w, d]) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), dangerMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(x, y, z);
      this.scene.add(strip);
    });

    // 四角高聳夜店雷射光塔 + 動態掃射雷射光束
    const pillarGeo = new THREE.CylinderGeometry(2.0, 2.2, 54, 12);
    const cornerDefs = [
      [-half - 3, -half - 3, 0x00f3ff],
      [half + 3, -half - 3, 0xff00aa],
      [-half - 3, half + 3, 0xffe600],
      [half + 3, half + 3, 0x00ff88]
    ];
    cornerDefs.forEach(([px, pz, col], idx) => {
      const p = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: col }));
      p.position.set(px, 27, pz);
      this.scene.add(p);

      for (let b = 0; b < 2; b++) {
        const beam = NightMarketFactory.createLaserBeam(b === 0 ? col : 0xff00aa, 185);
        beam.position.set(px, 50, pz);
        this.scene.add(beam);
        this.laserBeams.push({
          mesh: beam,
          originX: px,
          originZ: pz,
          phase: idx * 1.55 + b * 2.1,
          speed: 0.75 + b * 0.45
        });
      }
    });

    // 5 顆懸空旋轉霓虹彩球燈光
    const discoPlan = [
      { x: 0, y: 34, z: 0, r: 6.2, col: 0x00f3ff },
      { x: -66, y: 28, z: -66, r: 4.2, col: 0xff00aa },
      { x: 66, y: 28, z: -66, r: 4.2, col: 0xffe600 },
      { x: -66, y: 28, z: 66, r: 4.2, col: 0x00ff88 },
      { x: 66, y: 28, z: 66, r: 4.2, col: 0xa855f7 }
    ];
    discoPlan.forEach((d, idx) => {
      const db = NightMarketFactory.createDiscoBall(d.r, d.col);
      db.group.position.set(d.x, d.y, d.z);
      this.scene.add(db.group);
      this.discoBalls.push({ ...db, baseY: d.y, phase: idx * 1.3 });
    });

    // 舞池脈動霓虹同心圓環
    [
      { x: 0, z: 0, r: 16, col: 0x00f3ff },
      { x: 0, z: 0, r: 28, col: 0xff00aa },
      { x: 0, z: 0, r: 42, col: 0xffe600 },
      { x: -66, z: -66, r: 18, col: 0xff00aa },
      { x: 66, z: -66, r: 18, col: 0xffe600 },
      { x: -66, z: 66, r: 18, col: 0x00ff88 },
      { x: 66, z: 66, r: 18, col: 0xa855f7 }
    ].forEach((rCfg, idx) => {
      const ring = NightMarketFactory.createDanceFloorRing(rCfg.r, rCfg.col);
      ring.position.set(rCfg.x, 0.08, rCfg.z);
      this.scene.add(ring);
      this.danceRings.push({ mesh: ring, phase: idx * 0.9, baseHue: (idx * 0.17) % 1 });
    });

    // 飄浮派對光點場
    this.partyConfetti = NightMarketFactory.createPartyConfettiField(half, 320);
    this.scene.add(this.partyConfetti);

    // 北側巨型主牌樓
    const archway = NightMarketFactory.createMainArchway();
    archway.scale.set(1.45, 1.45, 1.45);
    archway.position.set(0, 0, -half - 7);
    this.scene.add(archway);

    // 四周環繞台灣夜市攤位
    const stallTypes = ['boba', 'tofu', 'balloon', 'chicken'];
    const coords = [-96, -48, 48, 96];
    const stallPlan = [];
    coords.forEach((c, i) => {
      stallPlan.push({ type: stallTypes[i % 4], x: c, z: -half - 7, rot: 0 });
      stallPlan.push({ type: stallTypes[(i + 1) % 4], x: c, z: half + 7, rot: Math.PI });
      stallPlan.push({ type: stallTypes[(i + 2) % 4], x: -half - 7, z: c, rot: Math.PI / 2 });
      stallPlan.push({ type: stallTypes[(i + 3) % 4], x: half + 7, z: c, rot: -Math.PI / 2 });
    });
    stallPlan.push({ type: 'chicken', x: 0, z: half + 7, rot: Math.PI });
    stallPlan.push({ type: 'balloon', x: -half - 7, z: 0, rot: Math.PI / 2 });
    stallPlan.push({ type: 'boba', x: half + 7, z: 0, rot: -Math.PI / 2 });

    stallPlan.forEach((item) => {
      const s = NightMarketFactory.createStall(item.type);
      s.group.position.set(item.x, 0, item.z);
      s.group.rotation.y = item.rot;
      this.scene.add(s.group);
      this.stalls.push(s);
    });

    // 高空搖曳賽博紅燈籠
    for (let i = -4; i <= 4; i++) {
      [-92, 0, 92].forEach((zPos) => {
        if (i === 0 && zPos === 0) return;
        const lantern = NightMarketFactory.createLantern();
        lantern.position.set(i * 28, 19, zPos);
        this.scene.add(lantern);
        this.lanterns.push({ mesh: lantern, phase: Math.random() * Math.PI * 2 });
      });
    }
  }

  /* -----------------------------------------------------------------------
     輸入系統（鍵盤 WASD + 滑鼠 + 手機全螢幕直覺觸控與按住加速）
     ----------------------------------------------------------------------- */
  bindInputs() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.keys.w = true;
      if (k === 's' || e.key === 'ArrowDown') this.keys.s = true;
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.a = true;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.d = true;
      if (e.code === 'Space') {
        if (this.state === 'PLAYING') e.preventDefault();
        this.keys.space = true;
      }
      if (e.key === 'Escape' && (this.state === 'PLAYING' || this.state === 'PAUSED')) {
        this.togglePause();
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.keys.w = false;
      if (k === 's' || e.key === 'ArrowDown') this.keys.s = false;
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.a = false;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.d = false;
      if (e.code === 'Space') this.keys.space = false;
    });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const steerTowardClientPos = (clientX, clientY) => {
      const ndc = new THREE.Vector2(
        (clientX / window.innerWidth) * 2 - 1,
        -(clientY / window.innerHeight) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        const dx = hit.x - this.snakeHeadPos.x;
        const dz = hit.z - this.snakeHeadPos.z;
        if (dx * dx + dz * dz > 0.25) {
          this.targetAngle = Math.atan2(dz, dx);
        }
      }
      this.ui.touchReticle.style.left = `${clientX}px`;
      this.ui.touchReticle.style.top = `${clientY}px`;
      this.ui.touchReticle.classList.add('active');
    };

    // 桌機滑鼠引導與右鍵加速
    canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'PLAYING') return;
      this.sound.init();
      if (e.button === 2) {
        this.rightClickBoost = true;
        return;
      }
      this.pointerDown = true;
      steerTowardClientPos(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.state !== 'PLAYING' || !this.pointerDown) return;
      steerTowardClientPos(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.rightClickBoost = false;
      this.pointerDown = false;
      if (this.activeTouchIds.size === 0) this.ui.touchReticle.classList.remove('active', 'boosting');
    });

    // 手機全螢幕直覺觸控：滑動/輕點轉向，按住任意處 >0.16 秒或雙指即刻狂飆加速
    canvas.addEventListener('touchstart', (e) => {
      if (this.state !== 'PLAYING') return;
      e.preventDefault();
      this.sound.init();
      for (const t of e.changedTouches) this.activeTouchIds.add(t.identifier);

      const primary = e.touches[0];
      if (primary) steerTowardClientPos(primary.clientX, primary.clientY);

      if (this.activeTouchIds.size >= 2) {
        clearTimeout(this.touchBoostTimer);
        this.touchBoostActive = true;
        this.ui.touchReticle.classList.add('boosting');
      } else {
        clearTimeout(this.touchBoostTimer);
        this.touchBoostTimer = setTimeout(() => {
          if (this.activeTouchIds.size > 0 && this.state === 'PLAYING') {
            this.touchBoostActive = true;
            this.ui.touchReticle.classList.add('boosting');
          }
        }, 160);
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (this.state !== 'PLAYING') return;
      e.preventDefault();
      const primary = e.touches[0];
      if (primary) steerTowardClientPos(primary.clientX, primary.clientY);
    }, { passive: false });

    const endTouch = (e) => {
      for (const t of e.changedTouches) this.activeTouchIds.delete(t.identifier);
      if (this.activeTouchIds.size === 0) {
        clearTimeout(this.touchBoostTimer);
        this.touchBoostActive = false;
        this.ui.touchReticle.classList.remove('active', 'boosting');
      }
    };
    canvas.addEventListener('touchend', endTouch, { passive: true });
    canvas.addEventListener('touchcancel', endTouch, { passive: true });
  }

  /* -----------------------------------------------------------------------
     遊戲開始 / 暫停 / 返回大廳
     ----------------------------------------------------------------------- */
  clearPlayerSnake() {
    this.snakeMeshes.forEach((m) => this.scene.remove(m));
    this.snakeMeshes = [];
    if (this.selfNameplate) {
      this.scene.remove(this.selfNameplate.sprite);
      this.selfNameplate = null;
    }
  }

  startGame() {
    this.sound.init();
    this.sound.playStartEngine();
    this.sound.setMuffled(false);

    const rawName = (this.ui.inputNickname.value || '').trim();
    this.playerName = rawName.slice(0, 12) || `夜市客${Math.floor(100 + Math.random() * 900)}`;
    localStorage.setItem('ntu_snake_name', this.playerName);

    const nextRoom = this.mp.sanitizeRoom(this.ui.inputRoom.value || this.roomId);
    if (nextRoom !== this.roomId) {
      this.roomId = nextRoom;
      this.clearAllRemotePlayers();
      this.mp.switchRoom(nextRoom);
    }

    this.clearPlayerSnake();

    this.score = 0;
    this.hp = this.maxHP;
    this.combo = 0;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.chiliTimer = 0;
    this.speedLevelMult = 1.0;
    this.scoreBonusMult = 1.0;
    this.invulnTimer = 2.4;
    this.shakeTimer = 0;
    this.lastMilestone = 0;
    this.hypeLevel = 1;
    this.sound.setHypeLevel(1);
    this.touchBoostActive = false;
    this.rightClickBoost = false;
    this.activeTouchIds.clear();
    clearTimeout(this.touchBoostTimer);

    // 隨機安全出生點（遠離 280×280 邊界）
    const spawnX = (Math.random() - 0.5) * 150;
    const spawnZ = (Math.random() - 0.5) * 150;
    this.snakeHeadPos.set(spawnX, 0.85, spawnZ);
    this.snakeAngle = Math.atan2(-spawnZ, -spawnX);
    this.targetAngle = this.snakeAngle;
    this.snakeLength = 8;
    this.maxSnakeLength = 8;

    this.pathHistory = [];
    for (let i = 0; i < 60; i++) {
      this.pathHistory.push(new THREE.Vector3(
        spawnX - Math.cos(this.snakeAngle) * i * 0.4,
        0.85,
        spawnZ - Math.sin(this.snakeAngle) * i * 0.4
      ));
    }

    const head = NightMarketFactory.createSnakeHead(this.playerColor, this.playerSkin);
    head.position.copy(this.snakeHeadPos);
    this.scene.add(head);
    this.snakeMeshes.push(head);
    for (let i = 1; i < this.snakeLength; i++) {
      this.addSnakeSegmentMesh();
    }

    this.selfNameplate = NightMarketFactory.createNameplate(this.playerName, this.playerColor, 0);
    this.scene.add(this.selfNameplate.sprite);
    this.headLight.color.set(this.playerColor);

    // 若場上尚未初始化美食與障礙物，由本地補足（障礙物固定初始 10 個）
    if (this.foods.length < 30) {
      while (this.foods.length < this.MAX_FOOD) this.spawnLocalFood();
    }
    if (this.obstacles.length === 0) {
      for (let i = 0; i < 10; i++) this.spawnLocalObstacle();
    }
    if (this.powerups.length === 0) {
      for (let i = 0; i < 4; i++) this.spawnLocalPowerup();
    }

    this.state = 'PLAYING';
    this.sound.setTrack('game');
    this.ui.startOverlay.classList.add('hidden');
    this.ui.wardrobeOverlay.classList.add('hidden');
    this.ui.pauseOverlay.classList.add('hidden');
    this.ui.gameoverOverlay.classList.add('hidden');
    this.ui.hud.style.display = 'flex';
    this.ui.minimapWrap.style.display = 'flex';
    this.ui.battleFeed.style.display = 'flex';
    this.ui.hudRoomCode.textContent = this.roomId;
    this.ui.speedLines.classList.remove('active');
    this.ui.chiliAura.classList.remove('active');
    this.ui.partyStrobe.classList.remove('hype-3', 'hype-4', 'hype-5');
    this.ui.touchReticle.classList.remove('active', 'boosting');

    this.updateHUD();
    this.updateLeaderboard();
    this.pushBattleFeed(`🪩 「${this.playerName}」進入了 280×280 賽博夜店夜市！`, 'join');
    this.mp.publishEvent('join', { name: this.playerName, text: `🪩 「${this.playerName}」加入了派對戰場！` });
    this.mp.publishEvent('sync_req', {});
    this.broadcastSelfState(true);
  }

  togglePause() {
    this.sound.playClick();
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.sound.setMuffled(true);
      this.ui.pauseOverlay.classList.remove('hidden');
      this.cyberUI.triggerOverlayEntrance(this.ui.pauseOverlay);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.sound.setMuffled(false);
      this.ui.pauseOverlay.classList.add('hidden');
    }
  }

  returnToLobby() {
    this.sound.playClick();
    this.state = 'MENU';
    this.sound.setMuffled(false);
    this.sound.setTrack('lobby');
    this.clearPlayerSnake();
    this.mp.leaveRoom();

    this.ui.hud.style.display = 'none';
    this.ui.minimapWrap.style.display = 'none';
    this.ui.battleFeed.style.display = 'none';
    this.ui.pauseOverlay.classList.add('hidden');
    this.ui.gameoverOverlay.classList.add('hidden');
    this.ui.startOverlay.classList.remove('hidden');
    this.cyberUI.triggerOverlayEntrance(this.ui.startOverlay);

    this.ui.speedLines.classList.remove('active');
    this.ui.chiliAura.classList.remove('active');
    this.ui.partyStrobe.classList.remove('hype-3', 'hype-4', 'hype-5');
    this.ui.touchReticle.classList.remove('active', 'boosting');
    this.ui.startBest.textContent = this.bestScore;
  }

  addSnakeSegmentMesh() {
    const mesh = NightMarketFactory.createSnakeSegment(this.playerColor, this.snakeMeshes.length, this.playerSkin);
    const last = this.snakeMeshes[this.snakeMeshes.length - 1];
    if (last) mesh.position.copy(last.position);
    this.scene.add(mesh);
    this.snakeMeshes.push(mesh);
  }

  /* -----------------------------------------------------------------------
     共享世界物件管理（美食 / 道具 / 路障）
     ----------------------------------------------------------------------- */
  randomSafeCoord(margin = 14) {
    const span = (this.ARENA_HALF - margin) * 2;
    return {
      x: (Math.random() - 0.5) * span,
      z: (Math.random() - 0.5) * span
    };
  }

  spawnLocalFood(custom = null) {
    const types = ['boba', 'tofu', 'balloon'];
    const type = custom ? custom.type : types[Math.floor(Math.random() * types.length)];
    const pos = custom ? { x: custom.x, z: custom.z } : this.randomSafeCoord(12);
    const id = custom ? custom.id : ('f_' + Math.random().toString(36).slice(2, 9));
    const mesh = NightMarketFactory.createFoodMesh(type);
    mesh.position.set(pos.x, 1.0, pos.z);
    this.scene.add(mesh);
    this.foods.push({ id, type, x: pos.x, z: pos.z, mesh, phase: Math.random() * Math.PI * 2 });
  }

  spawnLocalPowerup(custom = null) {
    if (!custom && this.powerups.length >= this.MAX_POWERUP) return;
    const types = ['chili', 'trap', 'heart'];
    const type = custom ? custom.type : types[Math.floor(Math.random() * types.length)];
    const pos = custom ? { x: custom.x, z: custom.z } : this.randomSafeCoord(18);
    const id = custom ? custom.id : ('p_' + Math.random().toString(36).slice(2, 9));
    const mesh = NightMarketFactory.createPowerupMesh(type);
    mesh.position.set(pos.x, 1.4, pos.z);
    this.scene.add(mesh);
    this.powerups.push({ id, type, x: pos.x, z: pos.z, mesh, phase: Math.random() * Math.PI * 2 });
  }

  spawnLocalObstacle(custom = null) {
    if (!custom && this.obstacles.length >= this.MAX_OBSTACLE) return;
    let pos = custom ? { x: custom.x, z: custom.z } : this.randomSafeCoord(20);
    if (!custom) {
      for (let tries = 0; tries < 8; tries++) {
        const dx = pos.x - this.snakeHeadPos.x;
        const dz = pos.z - this.snakeHeadPos.z;
        if (dx * dx + dz * dz > 196) break;
        pos = this.randomSafeCoord(20);
      }
    }
    const id = custom ? custom.id : ('o_' + Math.random().toString(36).slice(2, 9));
    const mesh = NightMarketFactory.createObstacleMesh();
    mesh.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh);
    this.obstacles.push({ id, x: pos.x, z: pos.z, mesh });
  }

  /* -----------------------------------------------------------------------
     MQTT 多人同步與動態協調者（Host Election）
     ----------------------------------------------------------------------- */
  isCoordinator() {
    let minId = this.mp.clientId;
    for (const uid of this.remotePlayers.keys()) {
      if (uid < minId) minId = uid;
    }
    return minId === this.mp.clientId;
  }

  handleConnStatus(status, text) {
    this.ui.lobbyConnDot.className = `status-dot ${status}`;
    this.ui.lobbyConnText.textContent = text;
    this.ui.hudConnDot.className = `status-dot ${status}`;
    this.ui.hudConnLabel.textContent = status === 'connected' ? '已連線' : (status === 'connecting' ? '連線中' : '離線');
  }

  removeRemotePlayer(uid) {
    const rp = this.remotePlayers.get(uid);
    if (!rp) return;
    this.scene.remove(rp.headMesh);
    rp.segMeshes.forEach((m) => this.scene.remove(m));
    this.scene.remove(rp.nameplate.sprite);
    this.remotePlayers.delete(uid);
  }

  clearAllRemotePlayers() {
    for (const uid of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(uid);
    }
  }

  handleRemotePlayer(data) {
    const uid = data.uid;
    if (!uid) return;
    if (data.left || data.alive === false) {
      if (this.remotePlayers.has(uid)) this.removeRemotePlayer(uid);
      return;
    }
    if (typeof data.x !== 'number' || !Number.isFinite(data.x) || typeof data.z !== 'number' || !Number.isFinite(data.z)) {
      return;
    }

    const incomingColor = data.color || '#ff00aa';
    const incomingSkin = data.skin || 'neon_pulse';

    let rp = this.remotePlayers.get(uid);
    if (rp && (rp.color !== incomingColor || rp.skin !== incomingSkin)) {
      this.removeRemotePlayer(uid);
      rp = null;
    }

    if (!rp) {
      const headMesh = NightMarketFactory.createSnakeHead(incomingColor, incomingSkin);
      headMesh.position.set(data.x, 0.85, data.z);
      this.scene.add(headMesh);
      const nameplate = NightMarketFactory.createNameplate(data.name || '玩家', incomingColor, data.score || 0);
      this.scene.add(nameplate.sprite);

      rp = {
        uid,
        name: data.name || '玩家',
        color: incomingColor,
        skin: incomingSkin,
        score: data.score || 0,
        length: data.len || 8,
        alive: true,
        boosting: !!data.boost,
        currX: data.x,
        currZ: data.z,
        targetX: data.x,
        targetZ: data.z,
        angle: data.a || 0,
        segs: data.segs || [],
        headMesh,
        segMeshes: [],
        nameplate,
        lastSeen: performance.now()
      };
      this.remotePlayers.set(uid, rp);
    }

    rp.name = data.name || rp.name;
    rp.score = data.score || 0;
    rp.length = data.len || 8;
    rp.boosting = !!data.boost;
    rp.targetX = data.x;
    rp.targetZ = data.z;
    rp.angle = data.a || 0;
    rp.segs = Array.isArray(data.segs) ? data.segs : [];
    rp.lastSeen = performance.now();
    rp.nameplate.update(rp.name, rp.score);

    const desired = Math.min(rp.segs.length, 45);
    while (rp.segMeshes.length < desired) {
      const m = NightMarketFactory.createSnakeSegment(rp.color, rp.segMeshes.length + 1, rp.skin);
      m.position.set(rp.currX, 0.85, rp.currZ);
      this.scene.add(m);
      rp.segMeshes.push(m);
    }
    while (rp.segMeshes.length > desired) {
      const m = rp.segMeshes.pop();
      this.scene.remove(m);
    }
  }

  handleWorldSync(world) {
    if (this.isCoordinator()) return;
    if (Array.isArray(world.foods)) {
      this.foods.forEach((f) => this.scene.remove(f.mesh));
      this.foods = [];
      world.foods.slice(0, this.MAX_FOOD + 25).forEach((f) => this.spawnLocalFood(f));
    }
    if (Array.isArray(world.powerups)) {
      this.powerups.forEach((p) => this.scene.remove(p.mesh));
      this.powerups = [];
      world.powerups.slice(0, this.MAX_POWERUP).forEach((p) => this.spawnLocalPowerup(p));
    }
    if (Array.isArray(world.obstacles)) {
      this.obstacles.forEach((o) => this.scene.remove(o.mesh));
      this.obstacles = [];
      world.obstacles.slice(0, this.MAX_OBSTACLE).forEach((o) => this.spawnLocalObstacle(o));
    }
  }

  handleRoomEvent(ev) {
    if (ev.type === 'sync_req') {
      if (this.state === 'PLAYING') this.broadcastSelfState(true);
      if (this.isCoordinator()) {
        this.mp.publishWorldState({
          foods: this.foods.map((f) => ({ id: f.id, type: f.type, x: f.x, z: f.z })),
          powerups: this.powerups.map((p) => ({ id: p.id, type: p.type, x: p.x, z: p.z })),
          obstacles: this.obstacles.map((o) => ({ id: o.id, x: o.x, z: o.z }))
        });
      }
    } else if (ev.type === 'join') {
      this.pushBattleFeed(ev.text || `🏮 「${ev.name || '玩家'}」加入了夜市戰場！`, 'join');
      this.sound.playJoin();
      if (this.state === 'PLAYING') this.broadcastSelfState(true);
    } else if (ev.type === 'emote' && ev.emoji) {
      const rp = this.remotePlayers.get(ev.uid);
      if (rp) this.spawnFloatingEmote(rp.currX, rp.currZ, ev.emoji);
      this.pushBattleFeed(`${ev.name || '玩家'}：${ev.emoji}`, 'emote');
    } else if (ev.type === 'eat_food' && ev.id) {
      const idx = this.foods.findIndex((f) => f.id === ev.id);
      if (idx !== -1) {
        this.scene.remove(this.foods[idx].mesh);
        this.foods.splice(idx, 1);
      }
    } else if (ev.type === 'eat_powerup' && ev.id) {
      const idx = this.powerups.findIndex((p) => p.id === ev.id);
      if (idx !== -1) {
        this.scene.remove(this.powerups[idx].mesh);
        this.powerups.splice(idx, 1);
      }
    } else if (ev.type === 'ko') {
      this.pushBattleFeed(ev.text || `💥 「${ev.name || '玩家'}」被淘汰，掉落滿地發光寶珠！`, 'ko');
      if (Array.isArray(ev.orbs)) {
        ev.orbs.forEach((o) => this.spawnLocalFood({ id: o.id, type: 'orb', x: o.x, z: o.z }));
      }
    }
  }

  broadcastSelfState(force = false) {
    const now = performance.now();
    if (!force && now - this.lastBroadcastTime < 80) return;
    this.lastBroadcastTime = now;

    const sampleSegs = [];
    for (let i = 1; i < Math.min(this.snakeMeshes.length, 46); i++) {
      const p = this.snakeMeshes[i].position;
      sampleSegs.push([Number(p.x.toFixed(1)), Number(p.z.toFixed(1))]);
    }

    this.mp.publishPlayerState({
      name: this.playerName,
      color: this.playerColor,
      skin: this.playerSkin,
      score: Math.floor(this.score),
      len: this.snakeLength,
      alive: this.state === 'PLAYING',
      boost: this.isBoosting,
      x: Number(this.snakeHeadPos.x.toFixed(2)),
      z: Number(this.snakeHeadPos.z.toFixed(2)),
      a: Number(this.snakeAngle.toFixed(2)),
      segs: sampleSegs
    });
  }

  checkRemoteHeartbeats(nowMs) {
    if (nowMs - this.lastHeartbeatCheck < 1500) return;
    this.lastHeartbeatCheck = nowMs;
    for (const [uid, rp] of this.remotePlayers.entries()) {
      if (nowMs - rp.lastSeen > 8500) {
        this.removeRemotePlayer(uid);
      }
    }
  }

  /* -----------------------------------------------------------------------
     特效與 UI 輔助（粒子、衝擊波、浮動跳字、表情、戰報、Toast）
     ----------------------------------------------------------------------- */
  showToast(msg) {
    const el = document.createElement('div');
    el.className = 'cyber-toast';
    el.textContent = msg;
    this.ui.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  pushBattleFeed(text, cls = '') {
    const el = document.createElement('div');
    el.className = `feed-msg ${cls}`;
    el.textContent = text;
    this.ui.battleFeed.appendChild(el);
    while (this.ui.battleFeed.children.length > 4) {
      this.ui.battleFeed.firstChild.remove();
    }
    setTimeout(() => { if (el.parentNode) el.remove(); }, 6500);
  }

  spawnParticles(x, y, z, colorHex, count = 14, speed = 10) {
    const geo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 3 + Math.random() * 7,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  spawnShockwave(x, z, colorHex, maxRadius = 8) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 1.0, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.16, z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge: 0.48, maxRadius });
  }

  spawnFloatingText(worldX, worldY, worldZ, text, colorCss = '#ffe600') {
    const v = new THREE.Vector3(worldX, worldY, worldZ).project(this.camera);
    if (v.z > 1) return;
    const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.color = colorCss;
    this.ui.floatingPopups.appendChild(el);
    setTimeout(() => el.remove(), 960);
  }

  spawnFloatingEmote(x, z, emoji) {
    const sprite = NightMarketFactory.createEmoteSprite(emoji);
    sprite.position.set(x, 4.5, z);
    this.scene.add(sprite);
    this.floatingEmotes.push({ sprite, age: 0, maxAge: 1.7 });
  }

  sendEmote(emoji) {
    if (this.state !== 'PLAYING') return;
    const now = performance.now();
    if (now - this.lastEmoteTime < 900) return;
    this.lastEmoteTime = now;
    this.sound.playClick();
    this.spawnFloatingEmote(this.snakeHeadPos.x, this.snakeHeadPos.z, emoji);
    this.mp.publishEvent('emote', { name: this.playerName, emoji });
  }

  showMilestone(combo) {
    const titles = {
      3: ['🔥 夜市開胃王', 'COMBO x3 · 得分倍率起飛！'],
      5: ['⚡ 公館霓虹狂潮', 'COMBO x5 · 全場焦點！'],
      8: ['🪩 派對主宰者', 'COMBO x8 · 彩球雷射加速！'],
      12: ['👑 台大蛇神降臨', 'COMBO x12 · 勢不可擋！'],
      18: ['💥 CYBER LEGEND', 'COMBO x18 · 傳說級連擊！']
    };
    const info = titles[combo];
    if (!info || this.lastMilestone >= combo) return;
    this.lastMilestone = combo;
    this.ui.milestoneTitle.textContent = info[0];
    this.ui.milestoneSub.textContent = info[1];
    this.ui.milestoneBanner.classList.add('show');
    this.sound.playPowerup();
    setTimeout(() => this.ui.milestoneBanner.classList.remove('show'), 2100);
  }

  /* -----------------------------------------------------------------------
     受傷、邊界即死與結算邏輯
     ----------------------------------------------------------------------- */
  instantBoundaryDeath() {
    if (this.state !== 'PLAYING') return;
    this.hp = 0;
    this.shakeTimer = 0.55;
    this.sound.playDamage();
    this.spawnParticles(this.snakeHeadPos.x, 1.2, this.snakeHeadPos.z, 0xff2a55, 36, 16);
    this.spawnShockwave(this.snakeHeadPos.x, this.snakeHeadPos.z, 0xff2a55, 13);
    this.spawnFloatingText(this.snakeHeadPos.x, 2.8, this.snakeHeadPos.z, '💀 OUT OF BOUNDS!', '#ff2a55');
    this.ui.damageFlash.classList.add('active');
    setTimeout(() => this.ui.damageFlash.classList.remove('active'), 280);
    this.triggerGameOver('衝出賽博夜市霓虹邊界（瞬間淘汰）');
  }

  takeDamage(reason) {
    if (this.state !== 'PLAYING' || this.invulnTimer > 0) return;
    this.hp--;
    this.combo = 0;
    this.lastMilestone = 0;
    this.invulnTimer = 2.0;
    this.shakeTimer = 0.42;
    this.sound.playDamage();
    this.spawnParticles(this.snakeHeadPos.x, 1.2, this.snakeHeadPos.z, 0xff2a55, 22, 12);
    this.spawnShockwave(this.snakeHeadPos.x, this.snakeHeadPos.z, 0xff2a55, 9);
    this.spawnFloatingText(this.snakeHeadPos.x, 2.5, this.snakeHeadPos.z, '💔 -1 HP', '#ff2a55');
    this.ui.damageFlash.classList.add('active');
    setTimeout(() => this.ui.damageFlash.classList.remove('active'), 240);

    if (this.hp <= 0) {
      this.triggerGameOver(reason);
    } else {
      this.showToast(`💥 ${reason}！剩餘生命：${this.hp}`);
    }
  }

  triggerGameOver(lastReason) {
    this.state = 'GAMEOVER';
    this.sound.playGameOver();
    this.ui.speedLines.classList.remove('active');
    this.ui.chiliAura.classList.remove('active');
    this.ui.partyStrobe.classList.remove('hype-3', 'hype-4', 'hype-5');
    this.ui.touchReticle.classList.remove('active', 'boosting');

    // 淘汰時原地化為高分寶珠同步給全房玩家
    const droppedOrbs = [];
    for (let i = 0; i < Math.min(this.snakeMeshes.length, 16); i += 2) {
      const p = this.snakeMeshes[i].position;
      const orb = { id: 'orb_' + Math.random().toString(36).slice(2, 9), x: Number(p.x.toFixed(1)), z: Number(p.z.toFixed(1)) };
      droppedOrbs.push(orb);
      this.spawnLocalFood({ id: orb.id, type: 'orb', x: orb.x, z: orb.z });
    }
    this.mp.publishEvent('ko', {
      name: this.playerName,
      text: `💥 「${this.playerName}」被淘汰，掉落滿地發光寶珠！`,
      orbs: droppedOrbs
    });
    this.mp.leaveRoom();

    const finalScore = Math.floor(this.score);
    let isNewRecord = false;
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      localStorage.setItem('ntu_snake_best', String(this.bestScore));
      isNewRecord = true;
    }

    this.ui.finalScore.textContent = finalScore;
    this.ui.finalBest.textContent = this.bestScore;
    this.ui.finalLength.textContent = this.maxSnakeLength;
    this.ui.finalCombo.textContent = `x${this.maxCombo}`;
    this.ui.gameoverReason.textContent = `淘汰原因：${lastReason}`;
    this.ui.gameoverBadge.textContent = isNewRecord ? '🏆 NEW HIGH SCORE!' : '💥 NIGHT MARKET OVER';

    this.sound.setTrack(isNewRecord ? 'victory' : 'gameover');
    this.ui.gameoverOverlay.classList.remove('hidden');
    this.cyberUI.triggerOverlayEntrance(this.ui.gameoverOverlay);
  }

  /* -----------------------------------------------------------------------
     HUD、排行榜與 280×280 雷達小地圖更新
     ----------------------------------------------------------------------- */
  updateHUD() {
    const sc = Math.floor(this.score);
    if (this.ui.score.textContent !== String(sc)) {
      this.ui.score.textContent = sc;
      this.ui.cardScore.classList.add('pop');
      setTimeout(() => this.ui.cardScore.classList.remove('pop'), 150);
    }

    const cbText = `x${Math.max(1, this.combo)}`;
    if (this.ui.combo.textContent !== cbText) {
      this.ui.combo.textContent = cbText;
      this.ui.cardCombo.classList.add('pop');
      setTimeout(() => this.ui.cardCombo.classList.remove('pop'), 150);
    }

    this.ui.hp.textContent = '❤️'.repeat(Math.max(0, this.hp)) + '🖤'.repeat(Math.max(0, this.maxHP - this.hp));
    const spdMult = this.speedLevelMult * (this.chiliTimer > 0 ? 1.38 : 1.0) * (this.isBoosting ? 1.55 : 1.0);
    this.ui.speed.textContent = `${spdMult.toFixed(1)}x`;
    this.ui.length.textContent = this.snakeLength;
    this.ui.hudCoords.textContent = `X:${Math.round(this.snakeHeadPos.x)} Z:${Math.round(this.snakeHeadPos.z)}`;

    const hypeNames = ['', 'LV.1 暖場', 'LV.2 派對升溫', 'LV.3 霓虹狂歡', 'LV.4 夜店炸場', 'LV.5 MAX FEVER!!'];
    const hypeText = `🪩 HYPE ${hypeNames[this.hypeLevel] || hypeNames[1]}`;
    if (this.ui.hudHypePill.textContent !== hypeText) {
      this.ui.hudHypePill.textContent = hypeText;
      this.ui.hudHypePill.classList.toggle('fever', this.hypeLevel >= 4);
    }

    let buffHtml = '';
    if (this.chiliTimer > 0) {
      buffHtml += `<div class="buff-chip">🌶️ 狂飆 2x ${this.chiliTimer.toFixed(1)}s</div>`;
    }
    if (this.invulnTimer > 0) {
      buffHtml += `<div class="buff-chip shield">🛡️ 霓虹護盾 ${this.invulnTimer.toFixed(1)}s</div>`;
    }
    this.ui.buffBar.innerHTML = buffHtml;
  }

  updateLeaderboard() {
    const list = [{
      name: this.playerName,
      color: this.playerColor,
      score: Math.floor(this.score),
      me: true
    }];
    for (const rp of this.remotePlayers.values()) {
      list.push({ name: rp.name, color: rp.color, score: Math.floor(rp.score), me: false });
    }
    list.sort((a, b) => b.score - a.score);

    this.ui.hudOnlineCount.textContent = list.length;
    this.ui.lbHostBadge.textContent = this.isCoordinator() ? '房內協調者' : '即時同步中';
    this.ui.lbWaitHint.style.display = list.length > 1 ? 'none' : 'block';

    this.ui.lbList.innerHTML = list.slice(0, 6).map((p, idx) => `
      <div class="lb-item ${p.me ? 'me' : ''}">
        <span class="lb-name"><span class="lb-dot" style="background:${p.color};"></span>${idx + 1}. ${p.name}</span>
        <span>${p.score}</span>
      </div>
    `).join('');
  }

  drawMinimap() {
    const ctx = this.minimapCtx;
    const w = this.ui.minimapCanvas.width;
    const h = this.ui.minimapCanvas.height;
    const half = this.ARENA_HALF;
    const mapX = (x) => ((x + half) / (half * 2)) * w;
    const mapY = (z) => ((z + half) / (half * 2)) * h;

    ctx.fillStyle = 'rgba(5, 3, 16, 0.92)';
    ctx.fillRect(0, 0, w, h);

    // 紅色邊界框
    ctx.strokeStyle = 'rgba(255, 42, 85, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    // 美食
    ctx.fillStyle = 'rgba(0, 243, 255, 0.55)';
    for (const f of this.foods) {
      ctx.fillRect(mapX(f.x) - 1, mapY(f.z) - 1, 2, 2);
    }
    // 道具
    ctx.fillStyle = '#ffe600';
    for (const p of this.powerups) {
      ctx.beginPath(); ctx.arc(mapX(p.x), mapY(p.z), 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // 路障
    ctx.fillStyle = 'rgba(255, 85, 0, 0.85)';
    for (const o of this.obstacles) {
      ctx.fillRect(mapX(o.x) - 1.5, mapY(o.z) - 1.5, 3, 3);
    }
    // 線上真人對手
    for (const rp of this.remotePlayers.values()) {
      ctx.fillStyle = rp.color;
      ctx.beginPath(); ctx.arc(mapX(rp.currX), mapY(rp.currZ), 3.4, 0, Math.PI * 2); ctx.fill();
    }
    // 自己方位
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(mapX(this.snakeHeadPos.x), mapY(this.snakeHeadPos.z), 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = this.playerColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* -----------------------------------------------------------------------
     遊戲主更新迴圈
     ----------------------------------------------------------------------- */
  update(dt, nowMs) {
    this.elapsedTime += dt;

    const hypeScore = this.score / 550 + this.combo * 0.45 + (this.chiliTimer > 0 ? 1.8 : 0) + (this.isBoosting ? 0.8 : 0);
    const targetHype = this.state === 'PLAYING' ? Math.min(5, Math.max(1, 1 + Math.floor(hypeScore))) : 2;
    if (this.state === 'PLAYING' && targetHype !== this.hypeLevel) {
      const upgraded = targetHype > this.hypeLevel;
      this.hypeLevel = targetHype;
      this.sound.setHypeLevel(this.hypeLevel);
      if (upgraded && this.hypeLevel >= 3) {
        this.showToast(`🪩 派對狂熱升級：HYPE LV.${this.hypeLevel}！夜店燈光與電音全開！`);
      }
    }

    if (this.state === 'PLAYING') {
      this.ui.partyStrobe.classList.toggle('hype-3', this.hypeLevel === 3);
      this.ui.partyStrobe.classList.toggle('hype-4', this.hypeLevel === 4);
      this.ui.partyStrobe.classList.toggle('hype-5', this.hypeLevel >= 5);
    }

    // 1. 夜店派對環境動畫
    const raveMult = 0.75 + targetHype * 0.42;
    this.discoBalls.forEach((db) => {
      db.ball.rotation.y += dt * 0.85 * raveMult;
      db.ring1.rotation.z += dt * 1.1 * raveMult;
      db.ring2.rotation.y -= dt * 1.35 * raveMult;
      db.beamPivot.rotation.y += dt * 0.7 * raveMult;
      db.beamPivot.rotation.x = Math.sin(this.elapsedTime * 1.4 * raveMult + db.phase) * 0.22;
      db.group.position.y = db.baseY + Math.sin(this.elapsedTime * 1.8 + db.phase) * 1.1;
    });

    this.laserBeams.forEach((lb) => {
      const swingA = Math.sin(this.elapsedTime * lb.speed * raveMult + lb.phase);
      const swingB = Math.cos(this.elapsedTime * (lb.speed * 0.8) * raveMult + lb.phase);
      lb.mesh.lookAt(swingA * (this.ARENA_HALF * 0.75), 0, swingB * (this.ARENA_HALF * 0.75));
      lb.mesh.rotateX(-Math.PI / 2);
      lb.mesh.material.opacity = 0.16 + targetHype * 0.045;
    });

    this.danceRings.forEach((dr) => {
      const beat = 0.5 + 0.5 * Math.sin(this.elapsedTime * (3.2 * raveMult) + dr.phase);
      const sc = 0.96 + beat * (0.06 + targetHype * 0.02);
      dr.mesh.scale.set(sc, sc, 1);
      dr.mesh.material.opacity = 0.25 + beat * (0.28 + targetHype * 0.06);
      dr.mesh.material.color.setHSL((dr.baseHue + this.elapsedTime * 0.08 * raveMult) % 1, 1, 0.56);
    });

    this.partyLights.forEach((pl) => {
      pl.light.color.setHSL((pl.baseHue + this.elapsedTime * 0.07 * raveMult) % 1, 1, 0.55);
      pl.light.intensity = 1.55 + Math.sin(this.elapsedTime * 4.5 * raveMult + pl.baseHue * 10) * (0.35 + targetHype * 0.15);
    });

    if (this.partyConfetti) {
      this.partyConfetti.rotation.y += dt * 0.06 * raveMult;
      this.partyConfetti.position.y = Math.sin(this.elapsedTime * 1.3) * 1.6;
    }
    this.lanterns.forEach((l) => { l.mesh.rotation.z = Math.sin(this.elapsedTime * 1.8 + l.phase) * 0.14; });
    this.stalls.forEach((s) => {
      s.animParts.forEach((ap) => { ap.mesh.position.y = ap.baseY + ((this.elapsedTime * 1.4 + ap.phase) % 2.6); });
    });

    // 粒子、衝擊波、浮動表情動畫
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.vy -= 18 * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 1.4));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const p = sw.age / sw.maxAge;
      sw.mesh.scale.setScalar(1 + p * sw.maxRadius);
      sw.mesh.material.opacity = Math.max(0, 1 - p);
      if (p >= 1) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }
    for (let i = this.floatingEmotes.length - 1; i >= 0; i--) {
      const fe = this.floatingEmotes[i];
      fe.age += dt;
      fe.sprite.position.y += dt * 3.8;
      fe.sprite.material.opacity = Math.max(0, 1 - fe.age / fe.maxAge);
      if (fe.age >= fe.maxAge) {
        this.scene.remove(fe.sprite);
        this.floatingEmotes.splice(i, 1);
      }
    }

    // 待機大廳環繞運鏡
    if (this.state !== 'PLAYING') {
      if (this.state === 'MENU') {
        const t = this.elapsedTime * 0.16;
        this.camera.position.set(Math.sin(t) * 108, 48, Math.cos(t) * 108);
        this.camera.lookAt(0, 8, 0);
      }
      return;
    }

    // 2. 鍵盤方向向量更新目標角度
    let kx = 0, kz = 0;
    if (this.keys.w) kz -= 1;
    if (this.keys.s) kz += 1;
    if (this.keys.a) kx -= 1;
    if (this.keys.d) kx += 1;
    if (kx !== 0 || kz !== 0) {
      this.targetAngle = Math.atan2(kz, kx);
    }

    // 3. 計時器與扣分狂飆加速
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this.lastMilestone = 0; }
    }
    if (this.chiliTimer > 0) {
      this.chiliTimer = Math.max(0, this.chiliTimer - dt);
      this.ui.chiliAura.classList.toggle('active', this.chiliTimer > 0);
    } else {
      this.ui.chiliAura.classList.remove('active');
    }

    const wantBoost = this.keys.space || this.rightClickBoost || this.touchBoostActive;
    this.isBoosting = wantBoost && this.score >= 5;
    if (this.isBoosting) {
      this.score = Math.max(0, this.score - 22 * dt);
      this.sound.playBoostTick(nowMs);
    }
    this.ui.speedLines.classList.toggle('active', this.isBoosting);
    this.sound.setIntensity(this.isBoosting || this.chiliTimer > 0 ? 1 : 0);

    // 4. 蛇頭平滑轉向與移動
    let diff = this.targetAngle - this.snakeAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.snakeAngle += diff * Math.min(1, dt * 10.5);

    const baseSpeed = 16.5;
    const speed = baseSpeed * this.speedLevelMult * (this.chiliTimer > 0 ? 1.38 : 1.0) * (this.isBoosting ? 1.55 : 1.0);
    this.snakeHeadPos.x += Math.cos(this.snakeAngle) * speed * dt;
    this.snakeHeadPos.z += Math.sin(this.snakeAngle) * speed * dt;

    // 紀錄軌跡
    if (this.pathHistory.length === 0 || this.pathHistory[0].distanceTo(this.snakeHeadPos) > 0.38) {
      this.pathHistory.unshift(this.snakeHeadPos.clone());
      const maxHist = Math.max(80, this.snakeLength * 5 + 20);
      if (this.pathHistory.length > maxHist) this.pathHistory.pop();
    }

    // 更新蛇頭、動態光源與賽博流光/亂碼動畫
    const headMesh = this.snakeMeshes[0];
    headMesh.position.copy(this.snakeHeadPos);
    headMesh.rotation.y = -this.snakeAngle + Math.PI / 2;
    this.headLight.position.set(this.snakeHeadPos.x, 3.2, this.snakeHeadPos.z);

    const visibleFlash = this.invulnTimer <= 0 || Math.floor(this.elapsedTime * 16) % 2 === 0;
    headMesh.visible = visibleFlash;
    if (headMesh.userData.halo) headMesh.userData.halo.rotation.z += dt * 4.2;
    if (headMesh.userData.bodyMat && headMesh.userData.bodyMat.map) {
      const scrollSpd = this.playerSkin === 'glitch_matrix' ? 1.8 : 0.75;
      headMesh.userData.bodyMat.map.offset.y = (this.elapsedTime * scrollSpd) % 1;
      if (this.playerSkin === 'glitch_matrix') {
        headMesh.userData.bodyMat.map.offset.x = Math.floor(this.elapsedTime * 12) % 2 === 0 ? 0 : 0.08;
      }
    }

    for (let i = 1; i < this.snakeMeshes.length; i++) {
      const segMesh = this.snakeMeshes[i];
      const histIdx = Math.min(this.pathHistory.length - 1, i * 3);
      segMesh.position.lerp(this.pathHistory[histIdx], Math.min(1, dt * 18));
      segMesh.visible = visibleFlash;

      if (segMesh.userData.bodyMat) {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsedTime * 7.5 - i * 0.55);
        segMesh.userData.bodyMat.emissiveIntensity = (this.isBoosting ? 1.05 : 0.55) + wave * 0.55;
      }
      if (segMesh.userData.ring) {
        segMesh.userData.ring.rotation.z = this.elapsedTime * 3.5 + i * 0.4;
      }
    }

    if (this.selfNameplate) {
      this.selfNameplate.sprite.position.set(this.snakeHeadPos.x, 3.5, this.snakeHeadPos.z);
      this.selfNameplate.update(this.playerName, this.score);
    }

    // 5. 美食、道具動畫與拾取檢測
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      f.mesh.rotation.y += dt * 2.2;
      f.mesh.position.y = 1.05 + Math.sin(this.elapsedTime * 3.2 + f.phase) * 0.25;

      const dx = this.snakeHeadPos.x - f.x;
      const dz = this.snakeHeadPos.z - f.z;
      if (dx * dx + dz * dz < 4.4) {
        this.scene.remove(f.mesh);
        this.foods.splice(i, 1);

        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = 4.2;

        const basePts = f.type === 'orb' ? 85 : (f.type === 'boba' ? 35 : (f.type === 'tofu' ? 40 : 30));
        const chiliMult = this.chiliTimer > 0 ? 2 : 1;
        const gained = Math.round(basePts * (1 + Math.min(this.combo, 15) * 0.15) * this.scoreBonusMult * chiliMult);
        this.score += gained;
        this.snakeLength++;
        this.maxSnakeLength = Math.max(this.maxSnakeLength, this.snakeLength);
        this.addSnakeSegmentMesh();

        this.sound.playEat(this.combo);
        this.spawnParticles(f.x, 1.1, f.z, f.type === 'orb' ? 0xffe600 : 0x00f3ff, 12, 9);
        this.spawnShockwave(f.x, f.z, f.type === 'orb' ? 0xffe600 : 0x00f3ff, 5.5);
        this.spawnFloatingText(f.x, 2.2, f.z, `+${gained}${this.combo >= 3 ? ` 🔥x${this.combo}` : ''}`, '#ffe600');
        this.showMilestone(this.combo);
        this.mp.publishEvent('eat_food', { id: f.id });
      }
    }

    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.mesh.rotation.y += dt * 3.0;
      p.mesh.position.y = 1.45 + Math.sin(this.elapsedTime * 3.6 + p.phase) * 0.35;

      const dx = this.snakeHeadPos.x - p.x;
      const dz = this.snakeHeadPos.z - p.z;
      if (dx * dx + dz * dz < 5.2) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
        this.sound.playPowerup();

        if (p.type === 'chili') {
          this.chiliTimer = 12.0;
          this.speedLevelMult = Math.min(1.45, this.speedLevelMult + 0.04);
          this.spawnShockwave(p.x, p.z, 0xff4500, 9);
          this.spawnFloatingText(p.x, 2.6, p.z, '🌶️ 狂飆辣椒 2x!', '#ff6600');
          this.showToast('🌶️ 吃到狂飆辣椒！12 秒極速＋雙倍得分！');
        } else if (p.type === 'trap') {
          this.score += 180;
          this.spawnLocalObstacle();
          this.spawnShockwave(p.x, p.z, 0xffe600, 9);
          this.spawnFloatingText(p.x, 2.6, p.z, '🚧 +180 路障陷阱!', '#ffe600');
          this.showToast('🚧 觸發夜市路障陷阱！+180 分並新增障礙物！');
        } else {
          this.hp = Math.min(this.maxHP, this.hp + 1);
          this.score += 100;
          this.spawnShockwave(p.x, p.z, 0xff2a85, 9);
          this.spawnFloatingText(p.x, 2.6, p.z, '💖 +1 HP +100', '#ff00aa');
          this.showToast('💖 射中氣球愛心！生命值回復 +100 分！');
        }
        this.mp.publishEvent('eat_powerup', { id: p.id });
      }
    }

    // 6. 遠端真人對手插值更新與碰撞檢測
    for (const rp of this.remotePlayers.values()) {
      rp.currX += (rp.targetX - rp.currX) * Math.min(1, dt * 12);
      rp.currZ += (rp.targetZ - rp.currZ) * Math.min(1, dt * 12);
      rp.headMesh.position.set(rp.currX, 0.85, rp.currZ);
      rp.headMesh.rotation.y = -rp.angle + Math.PI / 2;
      rp.nameplate.sprite.position.set(rp.currX, 3.5, rp.currZ);

      for (let j = 0; j < rp.segMeshes.length; j++) {
        const targetSeg = rp.segs[j];
        if (targetSeg) {
          rp.segMeshes[j].position.lerp(new THREE.Vector3(targetSeg[0], 0.85, targetSeg[1]), Math.min(1, dt * 14));
          // 撞到線上對手的蛇身
          const dx = this.snakeHeadPos.x - rp.segMeshes[j].position.x;
          const dz = this.snakeHeadPos.z - rp.segMeshes[j].position.z;
          if (dx * dx + dz * dz < 2.8) {
            this.takeDamage(`撞上「${rp.name}」的霓虹蛇身`);
            break;
          }
        }
      }
    }

    // 7. 邊界碰撞檢測（走出邊界直接瞬間死亡，絕不跑出地圖外）
    const lim = this.ARENA_HALF - 1.2;
    if (Math.abs(this.snakeHeadPos.x) > lim || Math.abs(this.snakeHeadPos.z) > lim) {
      this.snakeHeadPos.x = Math.max(-lim, Math.min(lim, this.snakeHeadPos.x));
      this.snakeHeadPos.z = Math.max(-lim, Math.min(lim, this.snakeHeadPos.z));
      this.instantBoundaryDeath();
      return;
    }

    // 8. 路障碰撞檢測
    for (const o of this.obstacles) {
      const dx = this.snakeHeadPos.x - o.x;
      const dz = this.snakeHeadPos.z - o.z;
      if (dx * dx + dz * dz < 5.6) {
        this.takeDamage('撞上夜市發光路障');
        break;
      }
    }

    // 9. 動態協調者補貨與定期同步全場物件
    if (this.isCoordinator()) {
      while (this.foods.length < this.MAX_FOOD) this.spawnLocalFood();
      this.powerupSpawnTimer -= dt;
      if (this.powerupSpawnTimer <= 0) {
        this.powerupSpawnTimer = 7.5;
        this.spawnLocalPowerup();
      }
      if (nowMs - this.lastWorldSyncTime > 2600) {
        this.lastWorldSyncTime = nowMs;
        this.mp.publishWorldState({
          foods: this.foods.map((f) => ({ id: f.id, type: f.type, x: f.x, z: f.z })),
          powerups: this.powerups.map((p) => ({ id: p.id, type: p.type, x: p.x, z: p.z })),
          obstacles: this.obstacles.map((o) => ({ id: o.id, x: o.x, z: o.z }))
        });
      }
    }

    // 10. 第三人稱動態跟隨鏡頭（加速時自動微拉遠）
    const camH = this.isBoosting ? 36 : 31;
    const camBack = this.isBoosting ? 32 : 27;
    let camX = this.snakeHeadPos.x;
    let camY = camH;
    let camZ = this.snakeHeadPos.z + camBack;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      camX += (Math.random() - 0.5) * 2.2;
      camY += (Math.random() - 0.5) * 2.2;
    }
    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 6.5));
    this.camera.lookAt(this.snakeHeadPos.x, 0.5, this.snakeHeadPos.z - 2);

    // 11. 網路狀態廣播、心跳清理、HUD 與雷達更新
    this.broadcastSelfState(false);
    this.checkRemoteHeartbeats(nowMs);
    this.updateHUD();
    this.drawMinimap();
    if (nowMs - this.lastLeaderboardUpdate > 450) {
      this.lastLeaderboardUpdate = nowMs;
      this.updateLeaderboard();
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
```