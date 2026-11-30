# `js/network/mqttManager.js` — 免費公共 MQTT 跨裝置即時連線

請建立資料夾 **`js/network/`** 並於其中建立 **`mqttManager.js`**：

```javascript
/* =========================================================================
   免費公共 MQTT over WebSocket 多人即時連線與 3 節點備援管理器
   ========================================================================= */
export class MqttMultiplayerManager {
  constructor(callbacks) {
    this.cb = callbacks;
    this.client = null;
    this.clientId = 'ntu_' + Math.random().toString(36).slice(2, 10);
    this.roomId = 'TAIPEI-01';
    this.connected = false;
    this.brokerIndex = 0;
    this.brokers = [
      { name: 'EMQX 公共節點', url: 'wss://broker.emqx.io:8084/mqtt' },
      { name: 'HiveMQ 備援節點', url: 'wss://broker.hivemq.com:8884/mqtt' },
      { name: 'Mosquitto 備援節點', url: 'wss://test.mosquitto.org:8081/mqtt' }
    ];
    this.connectTimeout = null;
    this.failCount = 0;
  }

  get topicBase() {
    return `ntu_cyber_snake_v5/${this.roomId}`;
  }

  init(roomId) {
    this.roomId = this.sanitizeRoom(roomId);
    this.brokerIndex = 0;
    this.failCount = 0;
    this.connect();
  }

  manualReconnect() {
    this.brokerIndex = (this.brokerIndex + 1) % this.brokers.length;
    this.failCount = 0;
    this.connect();
  }

  sanitizeRoom(raw) {
    const clean = (raw || 'TAIPEI-01').toUpperCase().replace(/[^A-Z0-9\-_]/g, '').slice(0, 16);
    return clean || 'TAIPEI-01';
  }

  switchRoom(newRoomId) {
    const clean = this.sanitizeRoom(newRoomId);
    if (clean === this.roomId && this.connected) return;
    this.leaveRoom();
    this.roomId = clean;
    this.connect();
  }

  disconnect(sendLeave = true) {
    clearTimeout(this.connectTimeout);
    if (this.client) {
      try {
        if (sendLeave && this.connected) {
          this.client.publish(
            `${this.topicBase}/players/${this.clientId}`,
            JSON.stringify({ uid: this.clientId, left: true }),
            { qos: 0 }
          );
        }
        this.client.end(true);
      } catch (e) {}
      this.client = null;
    }
    this.connected = false;
  }

  leaveRoom() {
    if (this.connected && this.client) {
      try {
        this.client.publish(
          `${this.topicBase}/players/${this.clientId}`,
          JSON.stringify({ uid: this.clientId, left: true }),
          { qos: 0 }
        );
      } catch (e) {}
    }
  }

  connect() {
    this.disconnect(false);
    if (typeof window.mqtt === 'undefined') {
      this.cb.onStatus('offline', 'MQTT 函式庫未載入（目前單機模式）');
      return;
    }

    const broker = this.brokers[this.brokerIndex];
    this.cb.onStatus('connecting', `連線中：${broker.name}...`);

    const willTopic = `${this.topicBase}/players/${this.clientId}`;
    const willPayload = JSON.stringify({ uid: this.clientId, left: true });

    try {
      this.client = window.mqtt.connect(broker.url, {
        clientId: this.clientId + '_' + Date.now().toString(36).slice(-4),
        clean: true,
        keepalive: 20,
        connectTimeout: 5500,
        reconnectPeriod: 3500,
        will: { topic: willTopic, payload: willPayload, qos: 0, retain: false }
      });

      clearTimeout(this.connectTimeout);
      this.connectTimeout = setTimeout(() => {
        if (!this.connected) {
          this.failCount++;
          if (this.failCount < this.brokers.length * 2) {
            this.brokerIndex = (this.brokerIndex + 1) % this.brokers.length;
            this.connect();
          } else {
            this.cb.onStatus('offline', '公共節點繁忙，請點「🔄 重連」');
          }
        }
      }, 5600);

      this.client.on('connect', () => {
        clearTimeout(this.connectTimeout);
        this.connected = true;
        this.failCount = 0;
        this.cb.onStatus('connected', `已連線 · ${broker.name}`);
        this.client.subscribe(`${this.topicBase}/#`, { qos: 0 }, () => {
          if (this.cb.onConnected) this.cb.onConnected();
        });
      });

      this.client.on('reconnect', () => {
        this.connected = false;
        this.cb.onStatus('connecting', `重新連線：${broker.name}...`);
      });

      this.client.on('offline', () => {
        this.connected = false;
        this.cb.onStatus('connecting', '網路波動，自動重連中...');
      });

      this.client.on('error', () => {
        this.connected = false;
      });

      this.client.on('message', (topic, message) => {
        try {
          const data = JSON.parse(message.toString());
          if (topic.includes('/players/')) {
            if (data.uid && data.uid !== this.clientId) {
              this.cb.onRemotePlayer(data);
            }
          } else if (topic.endsWith('/world')) {
            if (data.hostId !== this.clientId) {
              this.cb.onWorldSync(data);
            }
          } else if (topic.endsWith('/events')) {
            if (data.uid !== this.clientId) {
              this.cb.onEvent(data);
            }
          }
        } catch (e) {}
      });
    } catch (e) {
      this.cb.onStatus('offline', '連線異常（請點重連）');
    }
  }

  publishPlayerState(payload) {
    if (!this.connected || !this.client) return;
    try {
      payload.uid = this.clientId;
      payload.ts = Date.now();
      this.client.publish(`${this.topicBase}/players/${this.clientId}`, JSON.stringify(payload), { qos: 0 });
    } catch (e) {}
  }

  publishWorldState(payload) {
    if (!this.connected || !this.client) return;
    try {
      payload.hostId = this.clientId;
      payload.ts = Date.now();
      this.client.publish(`${this.topicBase}/world`, JSON.stringify(payload), { qos: 0 });
    } catch (e) {}
  }

  publishEvent(type, extra = {}) {
    if (!this.connected || !this.client) return;
    try {
      const payload = Object.assign({ type, uid: this.clientId, ts: Date.now() }, extra);
      this.client.publish(`${this.topicBase}/events`, JSON.stringify(payload), { qos: 0 });
    } catch (e) {}
  }
}
```