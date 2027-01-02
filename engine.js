if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Array.isArray(r) ? r[0] : (r || 0);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

const BBSound = {
  ctx: null,
  muted: false,
  bgmTimer: null,
  bgmStep: 0,
  notes: [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.7, 349.2, 440.0, 523.2, 440.0, 349.2],

  ensureCtx() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === "suspended") this.ctx.resume();
  },

  startMusic() {
    if (this.bgmTimer) return;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !BBEngine.running || BBEngine.status !== "playing" || BBEngine.hasCustomBgm) return;
      try {
        this.ensureCtx();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(this.notes[this.bgmStep % this.notes.length], now);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (e) {} };
        osc.start(now);
        osc.stop(now + 0.19);
        this.bgmStep++;
      } catch (e) {}
    }, 220);
  },

  stopMusic() {
    clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  },

  play(type) {
    if (this.muted) return;
    try {
      this.ensureCtx();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      if (type === "jump") {
        osc.type = "square";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now); osc.stop(now + 0.15);
      } else if (type === "coin" || type === "powerup") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(type === "powerup" ? 520 : 660, now);
        osc.frequency.setValueAtTime(type === "powerup" ? 1040 : 880, now + 0.07);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
      } else if (type === "shoot") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
      } else if (type === "hit") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(45, now + 0.3);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now); osc.stop(now + 0.32);
      }
    } catch (e) {}
  }
};

const BBEngine = {
  running: false,
  rafId: null,
  debug: false,
  keys: {},
  touchState: { left: false, right: false, up: false, down: false, jump: false, shoot: false, rotate_left: false, rotate_right: false, motors_cw: false, motors_ccw: false },
  score: 0,
  lives: 3,
  status: "menu",
  sceneIdx: 0,
  sceneWidth: 1600,
  cameraX: 0,
  cameraY: 0,
  shakeTime: 0,
  shakeMag: 0,
  spawnX: 120,
  spawnY: 280,
  player: null,
  entities: [],
  bullets: [],
  enemyBullets: [],
  particles: [],
  lastShot: 0,
  attackTimer: 0,
  dieTimer: 0,
  jumpPressedPrev: false,
  jumpsLeft: 1,
  powerTimer: 0,
  activePower: null, // 'triple_shot' | 'double_jump' | 'invincible'
  facing: 1,
  aimX: 400,
  aimY: 225,
  aimActive: false,
  imgCache: {},

  triggerShake(mag = 7, frames = 14) {
    this.shakeMag = mag;
    this.shakeTime = frames;
  },

  getImg(src) {
    if (!src || typeof src !== "string") return null;
    let im = this.imgCache[src];
    if (!im || !(im instanceof HTMLImageElement)) {
      im = new Image();
      im.src = src;
      this.imgCache[src] = im;
    }
    return im;
  },

  getTintedImg(img, color) {
    if (!img || !img.complete || img.naturalWidth <= 0) return null;
    if (!color || color.toLowerCase() === "#ffffff") return img;
    const key = img.src + "_" + color;
    if (this._tintCache && this._tintCache[key]) return this._tintCache[key];
    if (!this._tintCache) this._tintCache = {};

    try {
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const octx = off.getContext("2d");
      octx.drawImage(img, 0, 0);
      octx.globalCompositeOperation = "source-atop";
      octx.fillStyle = color;
      octx.globalAlpha = 0.78;
      octx.fillRect(0, 0, off.width, off.height);
      octx.globalCompositeOperation = "multiply";
      octx.globalAlpha = 0.65;
      octx.drawImage(img, 0, 0);
      this._tintCache[key] = off;
      return off;
    } catch (e) {
      return img;
    }
  },

  preloadAllImages() {
    const seen = new WeakSet();
    const scan = obj => {
      if (!obj || typeof obj !== "object") return;
      if (seen.has(obj)) return;
      seen.add(obj);
      if (Array.isArray(obj)) { obj.forEach(scan); return; }
      for (const [k, v] of Object.entries(obj)) {
        if (k === "_groupStarts" || k === "spriteImg" || k === "_cacheImg" || k === "_img") continue;
        if (typeof v === "string" && (v.startsWith("data:image/") || v.startsWith("images/"))) {
          this.getImg(v);
        } else if (typeof v === "object") {
          scan(v);
        }
      }
    };
    scan(BB.project);
  },

  weatherDrops: [],

  spawnParticles(x, y, color, count) {
    if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 100);
    const cfg = BB.project.particleCfg || { color: "#f39c12", count: 18, size: 4, speed: 4, gravity: 0.15 };
    const total = Math.min(24, count || cfg.count);
    const col = color || cfg.color;
    for (let i = 0; i < total; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * cfg.speed;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        grav: cfg.gravity,
        life: 24 + Math.random() * 14,
        color: col,
        size: cfg.size
      });
    }
  },

  start() {
    this.debug = BB.debugMode;
    this.score = 0;
    this.lives = BB.project.world.lives || 3;
    const hasMenu = BB.project.uiScreens && BB.project.uiScreens.main_menu && BB.project.uiScreens.main_menu.length > 0;
    const startNode = (BB.project.mindMapNodes || []).find(n => n.id === "start");
    const splashDelay = startNode && startNode.autohide !== undefined ? Number(startNode.autohide) : 2;
    if (startNode && splashDelay > 0) {
      this.status = "splash";
      this._splashStart = performance.now();
      this._splashDuration = splashDelay * 1000;
    } else {
      this.status = hasMenu ? "menu" : "playing";
    }
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.facing = 1;
    this.attackTimer = 0;
    this.dieTimer = 0;
    this.powerTimer = 0;
    this.activePower = null;
    this.imgCache = {};
    this._tintCache = {};
    this.preloadAllImages();
    this.sceneIdx = BB.soloMode ? BB.project.currentSceneIndex : 0;
    this.loadScene(this.sceneIdx);

    const vp = BB.getViewportSize();
    const gc = document.getElementById("game-canvas");
    gc.width = vp.w;
    gc.height = vp.h;
    const wui = (BB.project.uiScreens && BB.project.uiScreens.world_ui) || [];
    const btnY = vp.h - 56;
    const alignMap = { wu_left: { x: 65, y: btnY }, wu_right: { x: 145, y: btnY }, wu_shoot: { x: vp.w - 155, y: btnY }, wu_jump: { x: vp.w - 75, y: btnY }, wu_pause: { x: vp.w - 42, y: 34 } };
    wui.forEach(u => {
      if (alignMap[u.id]) { u.x = alignMap[u.id].x; u.y = alignMap[u.id].y; }
    });
    if (document.getElementById("modal-preview")) {
      gc.style.maxHeight = "72vh";
      gc.style.width = "auto";
    }

    cancelAnimationFrame(this.rafId);
    BB.openModal("modal-preview");
    this.running = true;
    this._lastTime = 0;
    this._accum = 0;
    this.bindInputs();
    BBSound.startMusic();
    this.loop();
  },

  syncScreenAudio(screenKey) {
    const audioKey = screenKey === "world_ui" ? `world_${this.worldIdx || 0}_${this.sceneIdx}` : screenKey;
    if (this._currentAudioScreen === audioKey) return;
    this._currentAudioScreen = audioKey;
    if (this._activeScreenAudios) {
      this._activeScreenAudios.forEach(a => { try { a.pause(); a.currentTime = 0; } catch (e) {} });
    }
    this._activeScreenAudios = [];
    this.hasCustomBgm = false;
    if (BBSound.muted || !screenKey) return;

    const list = (BB.project.uiScreens && BB.project.uiScreens[screenKey]) || [];
    list.forEach(u => {
      if (u.type === "ui_sound" && u.audioSrc && u.autoPlay !== false) {
        const aud = new Audio(u.audioSrc);
        aud.loop = Boolean(u.audioLoop);
        aud.volume = u.audioVol !== undefined ? Number(u.audioVol) : 0.85;
        aud.play().catch(() => {});
        this._activeScreenAudios.push(aud);
        this.hasCustomBgm = true;
      }
    });

    if (screenKey === "world_ui") {
      const scList = this.getWorldScenesList(this.worldIdx || 0);
      const sc = scList[this.sceneIdx];
      if (sc && sc.bgmAudio) {
        const wAud = new Audio(sc.bgmAudio);
        wAud.loop = true;
        wAud.volume = 0.85;
        wAud.play().catch(() => {});
        this._activeScreenAudios.push(wAud);
        this.hasCustomBgm = true;
      }
    }
  },

  playEntityStateAudio(ent, state, isLoop = false) {
    if (!ent || !ent.animSounds || !ent.animSounds[state]) return false;
    if (BBSound.muted) return true;
    const now = performance.now();
    if (isLoop) {
      if (ent._lastLoopState === state && ent._loopAud && !ent._loopAud.paused) return true;
      this.stopEntityLoopAudio(ent);
      if (!this._activeLoopPool) this._activeLoopPool = [];
      const aud = new Audio(ent.animSounds[state]);
      aud.loop = true;
      aud.volume = 0.85;
      aud.play().catch(() => {});
      this._activeLoopPool.push(aud);
      ent._loopAud = aud;
      ent._lastLoopState = state;
      return true;
    } else {
      if (ent._lastOneShotState === state && now - (ent._lastOneShotTime || 0) < 180) return true;
      ent._lastOneShotState = state;
      ent._lastOneShotTime = now;
      const aud = new Audio(ent.animSounds[state]);
      aud.volume = 0.9;
      aud.play().catch(() => {});
      return true;
    }
  },

  stopEntityLoopAudio(ent) {
    if (ent && ent._loopAud) {
      try { ent._loopAud.pause(); ent._loopAud.currentTime = 0; } catch (e) {}
      ent._loopAud = null;
      ent._lastLoopState = null;
    }
  },

  stopAllEntityAudios() {
    if (this.player) this.stopEntityLoopAudio(this.player);
    (this.entities || []).forEach(e => this.stopEntityLoopAudio(e));
    if (this._activeLoopPool) {
      this._activeLoopPool.forEach(a => {
        try { a.pause(); a.currentTime = 0; } catch (e) {}
      });
    }
    this._activeLoopPool = [];
  },

  exportTestReport() {
    if (!this._testLogs || !this._testLogs.length) return;
    const header = [
      "===============================================================",
      `RELATORIO DE TESTE AO VIVO - ${BB.project.name || "Platformer"}`,
      `Data/Hora: ${new Date().toLocaleString("pt-BR")}`,
      `World Gravity Y: ${BB.project.world.gravityY} | Friction: ${BB.project.world.friction}`,
      "===============================================================\n"
    ].join("\n");
    const blob = new Blob([header + this._testLogs.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "relatorio_teste_real.txt";
    a.click();
  },

  stop() {
	
    this.running = false;
    this.stopAllEntityAudios();
    this.syncScreenAudio(null);
    BBSound.stopMusic();
    cancelAnimationFrame(this.rafId);
    BB.closeModal("modal-preview");
  },

  restart() {
    this.stopAllEntityAudios();
    this.score = 0;
    this.lives = BB.project.world.lives || 3;
    this.status = "playing";
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.facing = 1;
    this.attackTimer = 0;
    this.dieTimer = 0;
    this.powerTimer = 0;
    this.activePower = null;
    const worlds = (BB.project.mindMapNodes || []).filter(n => n.type === "world");
    const activeWIdx = BB.activeWorldId ? Math.max(0, worlds.findIndex(w => w.id === BB.activeWorldId)) : 0;
    this.worldIdx = BB.soloMode ? activeWIdx : 0;
    this.sceneIdx = BB.soloMode ? BB.project.currentSceneIndex : 0;
    this._lastTime = 0;
    this._accum = 0;
    this.loadScene(this.sceneIdx, this.worldIdx);
  },

  toggleDebug() { this.debug = !this.debug; },

  getWorldScenesList(wIdx) {
    const worlds = (BB.project.mindMapNodes || []).filter(n => n.type === "world");
    const wNode = worlds[wIdx];
    if (wNode && Array.isArray(wNode.scenes) && wNode.scenes.length) {
      return wNode.scenes;
    }
    return BB.project.scenes || [];
  },

  loadScene(index, worldIndex = null) {
    this.stopAllEntityAudios();
    if (worldIndex !== null) this.worldIdx = worldIndex;
    if (this.worldIdx === undefined) this.worldIdx = 0;
    const scList = this.getWorldScenesList(this.worldIdx);
    const srcScene = scList[index] || scList[0];
    if (srcScene.templateCat !== undefined) BB.project.templateCat = srcScene.templateCat;
    if (srcScene.autoRun !== undefined) BB.project.autoRun = srcScene.autoRun;
    if (srcScene.gravityY !== undefined) BB.project.world.gravityY = srcScene.gravityY;
    if (Array.isArray(srcScene.parallax) && srcScene.parallax.length) {
      BB.project.parallax = JSON.parse(JSON.stringify(srcScene.parallax));
    }
    if (srcScene.orientation) {
      BB.project.orientation = srcScene.orientation;
      const gc = document.getElementById("game-canvas");
      if (gc) {
        const vp = BB.getViewportSize();
        gc.width = vp.w;
        gc.height = vp.h;
        const wui = (BB.project.uiScreens && BB.project.uiScreens.world_ui) || [];
        const btnY = vp.h - 56;
        const alignMap = {
          wu_left: { x: 65, y: btnY },
          wu_right: { x: 145, y: btnY },
          wu_shoot: { x: vp.w - 155, y: btnY },
          wu_jump: { x: vp.w - 75, y: btnY },
          wu_pause: { x: vp.w - 42, y: 34 }
        };
        wui.forEach(u => {
          if (alignMap[u.id]) { u.x = alignMap[u.id].x; u.y = alignMap[u.id].y; }
        });
      }
    }
    const curVp = BB.getViewportSize();
    const wuiList = (BB.project.uiScreens && BB.project.uiScreens.world_ui) || [];
    const btnPosY = curVp.h - 46;
    const safeButtons = {
      wu_left:  { x: 56, y: btnPosY },
      wu_right: { x: 136, y: btnPosY },
      wu_shoot: { x: curVp.w - 136, y: btnPosY },
      wu_jump:  { x: curVp.w - 56, y: btnPosY },
      wu_pause: { x: curVp.w - 36, y: 30 }
    };
    wuiList.forEach(u => {
      if (safeButtons[u.id]) {
        u.x = safeButtons[u.id].x;
        u.y = safeButtons[u.id].y;
      }
    });

    const worldNodes = (BB.project.mindMapNodes || []).filter(n => n.type === "world");
    const curWNode = worldNodes[this.worldIdx];
    const linkedUiId = curWNode && (curWNode.uiNodeId || (curWNode.outputs || []).find(oid => {
      const t = (BB.project.mindMapNodes || []).find(x => x.id === oid);
      return t && t.type === "ui";
    }));
    this._activeWorldUIScreen = linkedUiId ? (linkedUiId === "ui_game" ? "world_ui" : linkedUiId) : "world_ui";

    this.sceneWidth = srcScene.width || 1600;
    this.cameraX = 0;
    this.cameraY = 0;
    this.cutTrail = [];
    this.ropeLinks = JSON.parse(JSON.stringify(srcScene.ropeLinks || []));
    this.bridgeLinks = JSON.parse(JSON.stringify(srcScene.bridgeLinks || []));

    this.entities = JSON.parse(JSON.stringify(srcScene.entities, (k, v) => (k === "spriteImg" || k === "_cacheImg" || k === "_groupStarts" || k === "_loopAud") ? undefined : v)).map(e => ({
      ...e,
      startX: e.x,
      startY: e.y,
      vx: e.velX || 0,
      vy: e.velY || 0,
      grounded: false,
      collected: false,
      activated: false,
      fallTimer: 0,
      isFallingNow: false,
      shootTimer: Math.floor(Math.random() * 60),
      animState: "idle"
    }));
    this.entities.forEach(e => {
      if (e.parentId) {
        const par = this.entities.find(p => p.id === e.parentId);
        if (par) {
          e._relX = e.x - par.x;
          e._relY = e.y - par.y;
          const exists = this.ropeLinks.some(l =>
            (l.from === par.id && l.to === e.id) || (l.from === e.id && l.to === par.id)
          );
          if (e.isBridgeLink) {
            const bExists = this.bridgeLinks.some(l => (l.from === par.id && l.to === e.id) || (l.from === e.id && l.to === par.id));
            if (!bExists) this.bridgeLinks.push({ from: par.id, to: e.id });
          } else if (!exists && (e.usePhysics || e.type === "physics_object" || par.usePhysics)) {
            this.ropeLinks.push({ from: par.id, to: e.id, cuttable: e.isChainLink || par.isChainLink });
          }
        }
      }
    });
    this.ropeLinks.forEach(l => {
      const nA = this.entities.find(e => e.id === l.from);
      const nB = this.entities.find(e => e.id === l.to);
      if (nA && nB) {
        const dist = Math.hypot(nB.x - nA.x, nB.y - nA.y);
        l.length = Math.max(24, dist);
        l.active = true;
      }
    });

    this.player = this.entities.find(e => e.type === "character");
    const is360 = BB.project.templateCat === "shooter360";
    if (!this.player) {
      this.player = {
        id: "auto_player", type: "character", name: "Character",
        x: is360 ? 400 : 80, y: is360 ? 225 : 260,
        w: is360 ? 46 : 36, h: is360 ? 34 : 36,
        vx: 0, vy: 0, grounded: false,
        neonShip: is360, shipAngle: 0,
        color: is360 ? "#ff6b00" : "#ffffff", shape: "circle", jumpForce: 13, moveSpeed: is360 ? 5.5 : 4.5,
        anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10
      };
      this.entities.unshift(this.player);
    }
    if (is360) {
      this.player.neonShip = true;
      if (this.player.shipAngle === undefined) this.player.shipAngle = 0;
    }
    const eqId = localStorage.getItem("bb_equipped_skin") || (BB.project.shop && BB.project.shop.equipped);
    const skin = BB.project.shop && BB.project.shop.skins.find(s => s.id === eqId);
    if (skin) this.player.color = skin.color;

    this.jumpsLeft = this.player.jumpCount || 1;
    this.spawnX = this.player.x;
    this.spawnY = this.player.y;
    this.initPlayerComponents();
  },

  initPlayerComponents() {
    const p = this.player;
    if (!p) return;
    p._baseCol = {
      shape: p.shape,
      colScaleX: p.colScaleX ?? 1,
      colScaleY: p.colScaleY ?? 1,
      colOffsetX: p.colOffsetX ?? 0,
      colOffsetY: p.colOffsetY ?? 0
    };
    p._activeAdvMove = null;
    p._advMoveTimer = 0;
    p._activeGhostJump = null;
    p._ghostJumpTimer = 0;
    p._ghostCooldown = 0;
    p._ghostJumpsUsed = 0;
    p._damageCooldown = 0;
    p._hurtAnimTimer = 0;
    p._pendingReleaseComps = [];
    p._groundFxList = [];

    const comps = Array.isArray(p.components) ? p.components : [];
    const healthComp = comps.find(c => c.type === "health");
    if (healthComp) {
      p._maxHp = Math.max(1, parseInt(healthComp.health, 10) || 3);
      p._hp = p._maxHp;
      if (!this._healthLivesInitialized) {
        this.lives = Math.max(1, parseInt(healthComp.lives, 10) || 3);
        this._healthLivesInitialized = true;
      }
    } else {
      p._maxHp = 1;
      p._hp = 1;
    }

    comps.forEach(c => {
      if (c.event === "on_start") {
        if (c.type === "advanced_move") this.triggerAdvancedMove(c);
        if (c.type === "ghost_jump") this.triggerGhostJump(c);
      }
    });
  },

  playComponentSound(src) {
    if (!src || BBSound.muted) return;
    try {
      const aud = new Audio(src);
      aud.volume = 0.9;
      aud.play().catch(() => {});
    } catch (e) {}
  },

  applyComponentCollision(comp) {
    const p = this.player;
    if (!p || !comp) return;
    p.shape = comp.colShape || p._baseCol.shape;
    p.colScaleX = comp.colScaleX ?? 1;
    p.colScaleY = comp.colScaleY ?? 1;
    p.colOffsetX = comp.colOffsetX ?? 0;
    p.colOffsetY = comp.colOffsetY ?? 0;
  },

  restoreBaseCollision() {
    const p = this.player;
    if (!p || !p._baseCol) return;
    p.shape = p._baseCol.shape;
    p.colScaleX = p._baseCol.colScaleX;
    p.colScaleY = p._baseCol.colScaleY;
    p.colOffsetX = p._baseCol.colOffsetX;
    p.colOffsetY = p._baseCol.colOffsetY;
  },

  triggerAdvancedMove(comp) {
    const p = this.player;
    if (!p || !comp) return;
    p._activeAdvMove = comp;
    const sec = Number(comp.timeout) || 0;
    p._advMoveTimer = sec > 0 ? Math.max(1, Math.round(sec * 60)) : 999999;
    this.applyComponentCollision(comp);
    if (comp.soundSrc) this.playComponentSound(comp.soundSrc);

    const vx = Number(comp.velX) || 0;
    const vy = Number(comp.velY) || 0;
    const dir = this.facing || 1;
    const op = comp.mathOp || "replace";

    if (op === "replace") {
      p.vx = vx * dir;
      p.vy = vy;
    } else if (op === "add") {
      p.vx = (p.vx || 0) + vx * dir;
      p.vy = (p.vy || 0) + vy;
    } else if (op === "multiply") {
      p.vx = (p.vx || 1) * vx;
      p.vy = (p.vy || 1) * vy;
    }
    if (vy < 0) p.grounded = false;
  },

  triggerGhostJump(comp) {
    const p = this.player;
    if (!p || !comp) return;
    if ((p._ghostCooldown || 0) > 0) return;
    const maxJumps = Math.max(1, parseInt(comp.jumpCount, 10) || 1);
    if ((p._ghostJumpsUsed || 0) >= maxJumps) return;

    const isAirJump = (p._ghostJumpsUsed || 0) > 0;
    p._ghostJumpsUsed = (p._ghostJumpsUsed || 0) + 1;
    p._activeGhostJump = comp;
    const dur = Number(comp.jumpDuration) || 0.35;
    p._ghostJumpTimer = Math.max(1, Math.round(dur * 60));
    p._ghostJumpTotalFrames = p._ghostJumpTimer;
    const tout = Number(comp.jumpTimeout) || 0;
    p._ghostCooldown = Math.max(0, Math.round(tout * 60));

    const vMin = Number(comp.jumpVelMin) || 11;
    const vMax = Number(comp.jumpVelMax) || vMin;
    const jumpVel = vMin + Math.random() * Math.max(0, vMax - vMin);
    const gSign = p.gravDir || 1;
    p.vy = -jumpVel * gSign;
    if (p.orbitAlt !== undefined) p.orbitVy = jumpVel;
    if (p.isoAlt !== undefined) p.isoVy = jumpVel;
    p.grounded = false;
    this.applyComponentCollision(comp);

    if (isAirJump && comp.doubleJumpSound) {
      this.playComponentSound(comp.doubleJumpSound);
    } else if (comp.jumpSound) {
      this.playComponentSound(comp.jumpSound);
    } else {
      BBSound.play("jump");
    }

    if (Array.isArray(comp.groundFrames) && comp.groundFrames.length > 0) {
      if (!Array.isArray(p._groundFxList)) p._groundFxList = [];
      const durFrames = Math.max(30, Math.round((Number(comp.jumpDuration) || 0.35) * 60) + 22);

      let groundY = p.y + (p.h * 0.48) * gSign;
      let groundX = p.x;
      let groundRot = p.rot || 0;

      const planet = this.entities.find(e => !e.collected && (e.type === "orbit_planet" || e.isPlanet));
      if (planet && p.orbitAngle !== undefined) {
        const pRad = Number(planet.planetR) || Math.min(planet.w || 230, planet.h || 230) / 2;
        groundX = planet.x + Math.cos(p.orbitAngle) * pRad;
        groundY = planet.y + Math.sin(p.orbitAngle) * pRad;
        groundRot = (p.orbitAngle * 180 / Math.PI) + 90;
      } else {
        const existingGfx = p._groundFxList.find(g => g.life > 0);
        if (isAirJump && existingGfx) {
          groundY = existingGfx.y;
          p._groundFxList = [];
        } else {
          let bestSurfY = gSign === 1 ? Infinity : -Infinity;
          for (const plat of this.entities) {
            if (plat === p || plat.collected) continue;
            if ((plat.type === "platform" && plat.isSolid !== false) || (plat.type === "physics_object" && plat.isSolid !== false)) {
              if (Math.abs(p.x - plat.x) <= (plat.w + p.w) / 2) {
                if (gSign === 1) {
                  const topY = plat.y - plat.h / 2;
                  if (topY >= p.y - 4 && topY < bestSurfY) bestSurfY = topY;
                } else {
                  const botY = plat.y + plat.h / 2;
                  if (botY <= p.y + 4 && botY > bestSurfY) bestSurfY = botY;
                }
              }
            }
          }
          if (Number.isFinite(bestSurfY)) groundY = bestSurfY;
        }
      }

      const gScaleW = comp.groundScaleW !== undefined ? Number(comp.groundScaleW) : 1.15;
      const gScaleH = comp.groundScaleH !== undefined ? Number(comp.groundScaleH) : 0.45;
      // Pré-carrega a imagem imediatamente para não falhar no primeiro frame
      comp.groundFrames.forEach(src => this.getImg(src));

      p._groundFxList.push({
        x: groundX,
        y: groundY,
        w: Math.max(8, p.w * gScaleW),
        h: Math.max(6, p.h * gScaleH),
        rot: groundRot,
        frames: comp.groundFrames,
        fps: p.animFps || 10,
        life: durFrames,
        maxLife: durFrames,
        graceFrames: 12,
        followPlayerX: !planet,
        isOrbit: Boolean(planet)
      });
    }
  },

  updatePlayerComponents() {
    const p = this.player;
    if (!p) return;
    const world = BB.project.world;
    p._overrideGravity = false;

    if ((p._damageCooldown || 0) > 0) p._damageCooldown--;
    if ((p._hurtAnimTimer || 0) > 0) p._hurtAnimTimer--;
    if ((p._ghostCooldown || 0) > 0) p._ghostCooldown--;
    if ((p._offenseDelay || 0) > 0) p._offenseDelay--;
    const onGroundAny = p.grounded || (p.orbitAlt !== undefined && p.orbitAlt <= 2 && (p.orbitVy || 0) <= 0) || (p.isoAlt !== undefined && p.isoAlt <= 0 && (p.isoVy || 0) <= 0);
    if (onGroundAny) p._ghostJumpsUsed = 0;

    if (p._holdingGhostComp && onGroundAny && (p._ghostCooldown || 0) <= 0) {
      this.triggerGhostJump(p._holdingGhostComp);
    }

    if (p._activeAdvMove) {
      const am = p._activeAdvMove;
      p.rot = ((p.rot || 0) + (Number(am.angularVel) || 0) * world.timeWarp) % 360;
      if (p._advMoveTimer > 0) {
        p._advMoveTimer--;
        if (p._advMoveTimer <= 0) {
          p._activeAdvMove = null;
          if (!p._activeGhostJump) this.restoreBaseCollision();
        }
      }
    }

    if (p._activeGhostJump) {
      const gj = p._activeGhostJump;
      p._overrideGravity = true;
      const gMin = Number(gj.jumpGravMin) || 0.55;
      const gMax = Number(gj.jumpGravMax) || gMin;
      const grav = gMin + Math.random() * Math.max(0, gMax - gMin);
      p.vy += grav * (p.gravDir || 1) * world.timeWarp;
      if (gj.jumpSpeed && Math.abs(p.vx) > 0.1) {
        p.vx = Math.sign(p.vx) * Number(gj.jumpSpeed);
      }
      if (p._ghostJumpTimer > 0) {
        p._ghostJumpTimer--;
        if (p._ghostJumpTimer <= 0 || p.grounded) {
          p._activeGhostJump = null;
          if (!p._activeAdvMove) this.restoreBaseCollision();
        }
      }
    }
  },

  handlePlayerComponentCollision(ent) {
    const p = this.player;
    if (!p || !Array.isArray(p.components)) return;

    // 1. Componente Damage (personagem causa dano ao encostar em inimigos/objetos)
    const dmgComp = p.components.find(c => c.type === "damage");
    if (dmgComp && (p._offenseDelay || 0) <= 0 && (ent.type === "enemy" || ent.type === "exploding_crate")) {
      const delaySec = Number(dmgComp.damageDelay) || 0.5;
      p._offenseDelay = Math.max(1, Math.round(delaySec * 60));
      const dmgVal = Math.max(1, parseInt(dmgComp.damage, 10) || 1);
      ent._hp = (ent._hp !== undefined ? ent._hp : 1) - dmgVal;
      this.spawnParticles(ent.x, ent.y, "#f39c12", 14);
      if (ent._hp <= 0) {
        ent.collected = true;
        this.stopEntityLoopAudio(ent);
        this.score += 50 * (BB.project.world.scoreMultiplier || 1);
        this.triggerShake(6, 12);
        BBSound.play("hit");
      }
    }

    // 2. Gatilho Event = Collision no Advanced Move e Ghost Jump
    for (const c of p.components) {
      if (c.event !== "collision") continue;
      if (c.type === "advanced_move") {
        const target = c.affectedAsset || "all";
        if (target === "none") continue;
        if (target === "all" || ent.type === target) {
          this.triggerAdvancedMove(c);
        }
      } else if (c.type === "ghost_jump") {
        this.triggerGhostJump(c);
      }
    }
  },

  navigateToMindMapTarget(targetId, useCheckpoint = false) {
    const nodes = BB.project.mindMapNodes || [];
    const targetNode = nodes.find(n => n.id === targetId);
    if (!targetNode) {
      this._pauseOverlayScreen = null;
      this.status = "playing";
      return;
    }

    if (targetNode.type === "world") {
      const worldNodes = nodes.filter(n => n.type === "world");
      const wIdx = Math.max(0, worldNodes.findIndex(n => n.id === targetNode.id));
      const prevCp = { x: this.spawnX, y: this.spawnY };
      this._pauseOverlayScreen = null;

      // Restaura estado congelado se o mundo foi pausado por um Menu Jump
      if (this._frozenWorldStates && this._frozenWorldStates[wIdx]) {
        const snap = this._frozenWorldStates[wIdx];
        delete this._frozenWorldStates[wIdx];
        this.worldIdx = wIdx;
        this.sceneIdx = snap.sceneIdx || 0;
        this.entities = snap.entities;
        this.player = this.entities.find(e => e.type === "character");
        this.cameraX = snap.cameraX;
        this.cameraY = snap.cameraY;
        this.spawnX = snap.spawnX;
        this.spawnY = snap.spawnY;
        this.status = "playing";
        return;
      }

      this.worldIdx = wIdx;
      this.sceneIdx = 0;
      this.loadScene(0, wIdx);
      if (useCheckpoint && this.player) {
        this.player.x = prevCp.x;
        this.player.y = prevCp.y;
      }
      this.status = "playing";
    } else {
      const screenKey = targetNode.id === "ui_game" ? "world_ui" : targetNode.id;
      if (screenKey === (this._activeWorldUIScreen || "world_ui")) {
        this._pauseOverlayScreen = null;
        this.status = "playing";
      } else {
        if (!this._navHistory) this._navHistory = [];
        const currentKey = this.status === "playing" ? (this._activeWorldUIScreen || "world_ui") : (this._activeMenuScreen || "main_menu");
        if (currentKey !== screenKey) this._navHistory.push(currentKey);
        this._activeMenuScreen = screenKey;
        this.status = "menu";
      }
    }
  },

  executeNavAction(u) {
    const act = u.action;
    const navList = [
      "default", "start", "pause", "back", "back_jump", "restart",
      "restart_checkpoint", "start_checkpoint", "review", "share",
      "restore_purchase", "game_center", "game_services", "reset_settings", "exit"
    ];
    if (!navList.includes(act)) return false;
    BBSound.play("coin");

    if (act === "default" || act === "start" || act === "start_checkpoint") {
      const useCp = act === "start_checkpoint";
      let targetId = u.targetNodeId;
      if (!targetId) {
        const curNodeId = this.status === "playing" ? "ui_game" : (this._activeMenuScreen || "main_menu");
        const curNode = (BB.project.mindMapNodes || []).find(n => n.id === curNodeId);
        targetId = curNode && curNode.outputs && curNode.outputs[0];
      }
      this.navigateToMindMapTarget(targetId, useCp);
      return true;
    }

    if (act === "pause") {
      if (this.status === "paused") {
        this._pauseOverlayScreen = null;
        this.status = "playing";
      } else {
        this.status = "paused";
        const targetId = u.targetNodeId;
        if (targetId) {
          const targetNode = (BB.project.mindMapNodes || []).find(n => n.id === targetId);
          if (targetNode && targetNode.type === "ui") {
            this._pauseOverlayScreen = targetNode.id === "ui_game" ? "world_ui" : targetNode.id;
          }
        }
      }
      return true;
    }

    if (act === "back") {
      if (this.status === "paused") {
        this._pauseOverlayScreen = null;
        this.status = "playing";
        return true;
      }
      const prev = (this._navHistory && this._navHistory.pop()) || "main_menu";
      if (prev === "world_ui") {
        this._pauseOverlayScreen = null;
        this.status = "playing";
      } else {
        this._activeMenuScreen = prev;
        this.status = "menu";
      }
      return true;
    }

    if (act === "back_jump") {
      if (u.backToNodeId) {
        this.navigateToMindMapTarget(u.backToNodeId, false);
      } else {
        const prev = (this._navHistory && this._navHistory.pop()) || "main_menu";
        if (prev === "world_ui") {
          this._pauseOverlayScreen = null;
          this.status = "playing";
        } else {
          this._activeMenuScreen = prev;
          this.status = "menu";
        }
      }
      return true;
    }

    if (act === "restart") {
      this._pauseOverlayScreen = null;
      this.restart();
      return true;
    }

    if (act === "restart_checkpoint") {
      this._pauseOverlayScreen = null;
      this.status = "playing";
      this.dieTimer = 0;
      if (this.player) {
        this.player.x = this.spawnX;
        this.player.y = this.spawnY;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.animState = "idle";
      }
      return true;
    }

    if (act === "review") {
      const url = u.reviewUrl || "https://google.com";
      window.open(url, "_blank");
      return true;
    }

    if (act === "share") {
      const msg = (u.shareMessage || "Fiz [[SCORE]] pontos!").replace(/\[\[SCORE\]\]/g, String(this.score));
      if (navigator.share) {
        navigator.share({ title: BB.project.name || "Game", text: msg }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(msg);
        alert("Mensagem copiada para compartilhar:\n" + msg);
      } else {
        alert(msg);
      }
      return true;
    }

    if (act === "restore_purchase") {
      alert("Compras restauradas com sucesso!");
      return true;
    }

    if (act === "game_center" || act === "game_services") {
      alert(`Leaderboard (${act === "game_center" ? "Game Center" : "Google Play Games"})\nRecorde atual: ${this.score} pts | Moedas: ${BB.getSavedCoins()}`);
      return true;
    }

    if (act === "reset_settings") {
      if (confirm("Deseja realmente resetar todo o progresso e moedas salvas?")) {
        localStorage.removeItem("bb_persistent_coins");
        localStorage.removeItem("bb_unlocked_skins");
        localStorage.removeItem("bb_equipped_skin");
        this.score = 0;
        alert("Configurações e progresso resetados!");
      }
      return true;
    }

    if (act === "exit") {
      if (this.running && document.getElementById("modal-preview")) {
        this.stop();
      } else {
        this._activeMenuScreen = "main_menu";
        this.status = "menu";
      }
      return true;
    }

    return false;
  },

  bindInputs() {
    window.onkeydown = e => {
      this.keys[e.code] = true;
      if (e.key) this.keys[e.key.toUpperCase()] = true;
    };
    window.onkeyup = e => {
      this.keys[e.code] = false;
      if (e.key) this.keys[e.key.toUpperCase()] = false;
    };

    const c = document.getElementById("game-canvas");
    const getCanvasCoords = (clientX, clientY) => {
      const rect = c.getBoundingClientRect();
      const scale = Math.min(rect.width / c.width, rect.height / c.height);
      const drawW = c.width * scale, drawH = c.height * scale;
      const offX = (rect.width - drawW) / 2, offY = (rect.height - drawH) / 2;
      return {
        x: ((clientX - rect.left - offX) / drawW) * c.width,
        y: ((clientY - rect.top - offY) / drawH) * c.height
      };
    };

    const handlePointer = (clientX, clientY, isDown) => {
      const { x, y } = getCanvasCoords(clientX, clientY);

      const activeScreenKey = this.status === "menu"
        ? (this._activeMenuScreen || "main_menu")
        : (this.status === "paused" && this._pauseOverlayScreen ? this._pauseOverlayScreen : "world_ui");
      const list = BB.project.uiScreens[activeScreenKey] || [];

      if (!isDown) {
        if (this.player && Array.isArray(this.player._pendingReleaseComps) && this.player._pendingReleaseComps.length) {
          while (this.player._pendingReleaseComps.length) {
            const relComp = this.player._pendingReleaseComps.shift();
            if (relComp.type === "advanced_move") this.triggerAdvancedMove(relComp);
            if (relComp.type === "ghost_jump") this.triggerGhostJump(relComp);
          }
        }
        if (this.player) this.player._holdingGhostComp = null;
        this.touchState = { left: false, right: false, up: false, down: false, jump: false, shoot: false, rotate_left: false, rotate_right: false, motors_cw: false, motors_ccw: false };
        this.joyVec = { x: 0, y: 0 };
        (BB.project.uiScreens.world_ui || []).forEach(u => {
          if (u.type === "joystick") { u._knobX = u.x; u._knobY = u.y; }
        });
        return;
      }

      if (this.status === "playing" && BB.project.templateCat === "tower_defense" && this.player) {
        const p = this.player;
        // Botão de ferramentas (martelo/chave) no canto inferior esquerdo
        if (Math.hypot(x - 62, y - 715) < 42) {
          p.menuOpen = !p.menuOpen;
          BBSound.play("coin");
          return;
        }
        if (p.menuOpen) {
          const opts = [
            { dir: "up", cx: 70 },
            { dir: "right", cx: 175 },
            { dir: "left", cx: 280 },
            { dir: "down", cx: 385 }
          ];
          for (const o of opts) {
            if (Math.abs(x - o.cx) < 44 && Math.abs(y - 165) < 55) {
              p.selectedDir = o.dir;
              p.menuOpen = false;
              BBSound.play("coin");
              return;
            }
          }
          p.menuOpen = false;
          return;
        }
        // Tocar na tela posiciona/atualiza o canhão naquela esquina
        if (y > 85 && y < 740) {
          p.cursorX = Math.round(x);
          p.cursorY = Math.round(y);
          const existing = this.entities.find(e => e.isTdTurret && Math.hypot(e.x - x, e.y - y) < 48);
          if (existing) {
            existing.turretDir = p.selectedDir || "up";
          } else {
            const turrets = this.entities.filter(e => e.isTdTurret);
            if (turrets.length >= 6) {
              const oldest = turrets[0];
              this.entities = this.entities.filter(e => e !== oldest);
            }
            this.entities.push({
              id: "td_t_" + Date.now(), type: "checkpoint", name: "Cannon " + (p.selectedDir || "up"),
              x: Math.round(x), y: Math.round(y), w: 54, h: 54, rot: 0,
              turretDir: p.selectedDir || "up", fireTimer: 0,
              shape: "polygon", color: "#ffffff", isTdTurret: true, scaleX: 1, scaleY: 1, opacity: 1
            });
          }
          BBSound.play("jump");
          this.spawnParticles(x, y, "#00f5ff", 10);
        }
      }

      if (this.status === "playing" && (BB.project.templateCat === "ring_wall" || BB.project.templateCat === "flappy" || BB.project.templateCat === "impossible_run" || BB.project.templateCat === "lock_star" || BB.project.templateCat === "jetpack" || BB.project.templateCat === "pop_lock" || BB.project.templateCat === "pinball" || BB.project.templateCat === "stacker")) {
        this.touchState.jump = true;
      }

      for (const u of list) {
        if (u.type === "joystick" && Math.hypot(x - u.x, y - u.y) <= Math.max(48, u.w * 0.85)) {
          const maxR = Math.max(24, u.w / 2);
          const dx = x - u.x, dy = y - u.y;
          const dist = Math.hypot(dx, dy);
          const clamped = Math.min(dist, maxR);
          const ang = Math.atan2(dy, dx);
          u._knobX = u.x + Math.cos(ang) * clamped;
          u._knobY = u.y + Math.sin(ang) * clamped;
          this.joyVec = {
            x: dist > 4 ? (Math.cos(ang) * clamped) / maxR : 0,
            y: dist > 4 ? (Math.sin(ang) * clamped) / maxR : 0
          };
          if (this.joyVec.x < -0.25) this.touchState.left = true;
          if (this.joyVec.x > 0.25) this.touchState.right = true;
          if (this.joyVec.y < -0.35) this.touchState.up = true;
          if (this.joyVec.y > 0.35) this.touchState.down = true;
          continue;
        }
        if (Math.abs(x - u.x) <= u.w / 2 && Math.abs(y - u.y) <= u.h / 2) {
          if (this.executeNavAction(u)) return;
          else if (u.action === "open_shop" && typeof window.openExportShop === "function") { window.openExportShop(); return; }
          else if (u.action === "audio") { BBSound.muted = !BBSound.muted; }
          else if (u.action === "unlock_random") {
            const skins = (BB.project.shop && BB.project.shop.skins) || [];
            if (skins.length) {
              const pick = skins[Math.floor(Math.random() * skins.length)];
              const unlocked = JSON.parse(localStorage.getItem("bb_unlocked_skins") || '["skin_default"]');
              if (!unlocked.includes(pick.id)) unlocked.push(pick.id);
              localStorage.setItem("bb_unlocked_skins", JSON.stringify(unlocked));
              localStorage.setItem("bb_equipped_skin", pick.id);
              if (this.player) {
                this.player.color = pick.color;
                this.spawnParticles(this.player.x, this.player.y, pick.color, 18);
              }
              BBSound.play("powerup");
            }
          } else if (u.action === "component_action") {
            if (this.player) {
              const comps = Array.isArray(this.player.components) ? this.player.components : [];
              if (u.targetCompName === "__ghost_jump__") {
                const gj = comps.find(c => c.type === "ghost_jump");
                if (gj) {
                  if (gj.continuousJump) this.player._holdingGhostComp = gj;
                  if (gj.activateOnRelease) this.player._pendingReleaseComps.push(gj);
                  else this.triggerGhostJump(gj);
                }
              } else if (u.targetCompName) {
                const am = comps.find(c => c.type === "advanced_move" && c.name === u.targetCompName);
                if (am) {
                  if (am.activateOnRelease) this.player._pendingReleaseComps.push(am);
                  else this.triggerAdvancedMove(am);
                }
              } else {
                const powers = ["triple_shot", "double_jump", "invincible", "magnet_coin"];
                const nextPow = powers[(powers.indexOf(this.activePower) + 1) % powers.length];
                this.activePower = nextPow;
                this.powerTimer = 600;
                if (nextPow === "double_jump") this.jumpsLeft = Math.max(2, (parseInt(this.player.jumpCount, 10) || 1) + 1);
                BBSound.play("powerup");
                this.spawnParticles(this.player.x, this.player.y, "#00e5ff", 18);
              }
            }
          } else if (u.action in this.touchState) {
            this.touchState[u.action] = true;
          }
        }
      }
    };

    const updateAimTarget = (clientX, clientY, fireNow = false) => {
      const pos = getCanvasCoords(clientX, clientY);
      this.aimX = pos.x;
      this.aimY = pos.y;
      this.aimActive = true;

      // Verifica se o toque/clique foi em um botão da UI antes de disparar na mira
      const list = this.status === "menu"
        ? (BB.project.uiScreens.main_menu || [])
        : (BB.project.uiScreens.world_ui || []);
      const hitUI = list.some(u => Math.abs(pos.x - u.x) <= u.w / 2 && Math.abs(pos.y - u.y) <= u.h / 2);

      if (fireNow && !hitUI && this.status === "playing") {
        const hasAimWeapon = (this.player && this.player._hasWeapon) ||
          this.entities.some(e => e.type === "weapon" && !e.collected && e.weaponMode === "turret_aim");
        if (hasAimWeapon) this._shootBuffered = true;
      }
    };

    c.setAttribute("tabindex", "0");
    c.style.outline = "none";
    const checkRopeCutLine = (x1, y1, x2, y2) => {
      if (!this.ropeLinks || !this.ropeLinks.length || this.status !== "playing") return;
      const cutterObj = this.entities.find(e => e.type === "chain_cutter" && !e.collected);
      const canCut = BB.project.templateCat === "chain" || (cutterObj && cutterObj.cutterActive !== false);
      if (!canCut) return;

      const wx1 = x1 + this.cameraX, wy1 = y1 + this.cameraY;
      const wx2 = x2 + this.cameraX, wy2 = y2 + this.cameraY;
      this.cutTrail.push({
        x1: wx1, y1: wy1, x2: wx2, y2: wy2,
        color: (cutterObj && cutterObj.color) || "#ff4757",
        width: (cutterObj && cutterObj.cutterWidth) || 3
      });
      if (this.cutTrail.length > 8) this.cutTrail.shift();

      const intersect = (ax, ay, bx, by, cx, cy, dx, dy) => {
        const denom = (dy - cy) * (bx - ax) - (dx - cx) * (by - ay);
        if (denom === 0) return false;
        const ua = ((dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)) / denom;
        const ub = ((bx - ax) * (ay - cy) - (by - ay) * (ax - cx)) / denom;
        return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
      };

      for (const l of this.ropeLinks) {
        if (!l.active || l.cuttable === false) continue;
        const nA = this.entities.find(e => e.id === l.from && !e.collected);
        const nB = this.entities.find(e => e.id === l.to && !e.collected);
        if (nA && nB && intersect(wx1, wy1, wx2, wy2, nA.x, nA.y, nB.x, nB.y)) {
          l.active = false;
          BBSound.play("shoot");
          this.spawnParticles((nA.x + nB.x) / 2, (nA.y + nB.y) / 2, "#ffffff", 10);
        }
      }
    };

    c.onmousemove = e => {
      const prevX = this.aimX, prevY = this.aimY;
      updateAimTarget(e.clientX, e.clientY, false);
      if (e.buttons === 1) checkRopeCutLine(prevX, prevY, this.aimX, this.aimY);
    };
    c.onmousedown = e => {
      c.focus();
      handlePointer(e.clientX, e.clientY, true);
      updateAimTarget(e.clientX, e.clientY, e.button === 0);
      if (this.touchState.shoot) this._shootBuffered = true;
    };
    c.onclick = null;
    c.onmouseup = () => handlePointer(0, 0, false);
    c.ontouchstart = e => {
      e.preventDefault();
      for (const t of e.touches) {
        handlePointer(t.clientX, t.clientY, true);
        updateAimTarget(t.clientX, t.clientY, false);
      }
      if (this.touchState.shoot) this._shootBuffered = true;
    };
    c.ontouchmove = e => {
      e.preventDefault();
      this.touchState = { left: false, right: false, up: false, down: false, jump: false, shoot: false, rotate_left: false, rotate_right: false, motors_cw: false, motors_ccw: false };
      for (const t of e.touches) {
        handlePointer(t.clientX, t.clientY, true);
        updateAimTarget(t.clientX, t.clientY, true);
      }
    };
    c.ontouchend = e => {
      e.preventDefault();
      this.touchState = { left: false, right: false, up: false, down: false, jump: false, shoot: false, rotate_left: false, rotate_right: false, motors_cw: false, motors_ccw: false };
      for (const t of e.touches) handlePointer(t.clientX, t.clientY, true);
    };
  },

  killPlayer(forceInstantDeath = false) {
    if (this.dieTimer > 0 || this.status !== "playing") return;
    if (this.activePower === "invincible" && this.powerTimer > 0) return;
    const p = this.player;
    if (p && (p._damageCooldown || 0) > 0 && !forceInstantDeath) return;

    const comps = (p && Array.isArray(p.components)) ? p.components : [];
    const healthComp = comps.find(c => c.type === "health");

    if (healthComp && !forceInstantDeath) {
      p._hp = (p._hp !== undefined ? p._hp : (parseInt(healthComp.health, 10) || 3)) - 1;
      p._damageCooldown = 36;
      if (p._hp > 0) {
        p._hurtAnimTimer = 24;
        if (healthComp.takingDamageSound) this.playComponentSound(healthComp.takingDamageSound);
        else BBSound.play("hit");
        this.triggerShake(5, 10);
        this.spawnParticles(p.x, p.y, "#ff7675", 12);
        return;
      }
      p._hp = Math.max(1, parseInt(healthComp.health, 10) || 3);
    }

    this.stopAllEntityAudios();
    if (healthComp && healthComp.takingDamageSound) {
      this.playComponentSound(healthComp.takingDamageSound);
    } else if (!this.playEntityStateAudio(this.player, "die", false)) {
      BBSound.play("hit");
    }
    this.triggerShake(9, 18);
    this.spawnParticles(this.player.x, this.player.y, "#e74c3c", 20);
    this.lives--;
    const delaySec = healthComp && healthComp.deathDelay !== undefined ? Number(healthComp.deathDelay) : 0.58;
    this.dieTimer = Math.max(10, Math.round(delaySec * 60));
    this.player.animState = "die";
    if (this.lives <= 0) {
      const uiKey = this._activeWorldUIScreen || "world_ui";
      const uiList = (BB.project.uiScreens && BB.project.uiScreens[uiKey]) || [];
      const goObs = uiList.find(u => u.type === "event_observer" && (u.eventType || "gameover") === "gameover" && u.targetNodeId);
      if (goObs) {
        setTimeout(() => {
          if (this.running) this.navigateToMindMapTarget(goObs.targetNodeId, goObs.eventFunction === "start_checkpoint");
        }, 550);
      }
    }
  },
  update() {
    if (this.shakeTime > 0) this.shakeTime--;
    if (this.powerTimer > 0) {
      this.powerTimer--;
      if (this.powerTimer === 0) this.activePower = null;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += (pt.grav !== undefined ? pt.grav : 0.15); pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    const wCfg = BB.project.weather || { type: "none", intensity: 45 };
    if (wCfg.type !== "none") {
      while (this.weatherDrops.length < wCfg.intensity) {
        this.weatherDrops.push({
          x: Math.random() * 820,
          y: wCfg.type === "embers" ? 455 : -10,
          spd: wCfg.type === "rain" ? 9 + Math.random() * 4 : (1.5 + Math.random() * 2),
          drift: (Math.random() - 0.5) * 1.5
        });
      }
      for (let i = this.weatherDrops.length - 1; i >= 0; i--) {
        const d = this.weatherDrops[i];
        if (wCfg.type === "embers") { d.y -= d.spd; d.x += d.drift; if (d.y < -10) this.weatherDrops.splice(i, 1); }
        else { d.y += d.spd; d.x += (wCfg.type === "rain" ? -2 : d.drift); if (d.y > 460) this.weatherDrops.splice(i, 1); }
      }
    } else {
      this.weatherDrops = [];
    }

    if (this.status === "splash") {
      this.syncScreenAudio("start");
      if (performance.now() - (this._splashStart || 0) >= (this._splashDuration || 2000)) {
        const startNode = (BB.project.mindMapNodes || []).find(n => n.id === "start");
        const nextId = startNode && startNode.outputs && startNode.outputs[0];
        const nextNode = (BB.project.mindMapNodes || []).find(n => n.id === nextId);
        if (nextNode && nextNode.type === "world") {
          this.status = "playing";
        } else {
          this._activeMenuScreen = (nextNode && nextNode.id) || "main_menu";
          this.status = "menu";
        }
      }
      return;
    }

    if (this.status === "menu") {
      const mKey = this._activeMenuScreen && BB.project.uiScreens[this._activeMenuScreen]
        ? this._activeMenuScreen
        : "main_menu";
      this.syncScreenAudio(mKey);
      return;
    }

    if (this.status !== "playing" || !this.player) {
      this.stopAllEntityAudios();
      return;
    }

    this.syncScreenAudio("world_ui");
    this.processLogicNodes();
    if (this.checkPortalAndMenuJump()) return;
    // Mantém objetos não-físicos rigidamente presos ao pai
    for (const child of this.entities) {
      if (child.parentId && !child.collected && !child.usePhysics && child.type !== "physics_object") {
        const par = this.entities.find(p => p.id === child.parentId && !p.collected);
        if (par) {
          child.x = par.x + (child._relX || 0);
          child.y = par.y + (child._relY || 0);
        }
      }
    }

    if (this.dieTimer > 0) {
      this.dieTimer--;
      if (this.dieTimer === 0) {
        if (this.lives > 0) {
          this.player.x = this.spawnX; this.player.y = this.spawnY;
          this.player.vx = 0; this.player.vy = 0; this.player.animState = "idle";
          this.player.isoAlt = 0; this.player.isoVy = 0; this.player.grounded = true;
        } else {
          this.status = "gameover";
        }
      }
      return;
    }

    const world = BB.project.world;
    const p = this.player;
    const leftKey = document.getElementById("ctrl-left")?.value || "ArrowLeft";
    const rightKey = document.getElementById("ctrl-right")?.value || "ArrowRight";
    const jumpKey = document.getElementById("ctrl-jump")?.value || "Space";
    const shootKey = document.getElementById("ctrl-shoot")?.value || "KeyZ";
    const isRunning = this.keys["ShiftLeft"] || this.keys["ShiftRight"];
    const speed = p.moveSpeed * (isRunning ? 1.55 : 1);

    // Aplica rotação contínua e motores ao segurar os botões da UI
    if (this.touchState.rotate_left) {
      p.rot = (p.rot || 0) - 4.5 * world.timeWarp;
      p._manualRotated = true;
      if (p.shipAngle !== undefined) p.shipAngle -= 0.075 * world.timeWarp;
      if (p.aimAngle !== undefined) { p.aimAngle -= 0.055 * world.timeWarp; p._manualAim = true; }
    }
    if (this.touchState.rotate_right) {
      p.rot = (p.rot || 0) + 4.5 * world.timeWarp;
      p._manualRotated = true;
      if (p.shipAngle !== undefined) p.shipAngle += 0.075 * world.timeWarp;
      if (p.aimAngle !== undefined) { p.aimAngle += 0.055 * world.timeWarp; p._manualAim = true; }
    }
    if (this.touchState.motors_cw) {
      p.rot = (p.rot || 0) + 7.5 * world.timeWarp;
      if (p.shipAngle !== undefined) p.shipAngle += 0.12 * world.timeWarp;
      this.entities.forEach(e => { if (e.parentId === p.id && !e.collected) e.rot = (e.rot || 0) + 7.5 * world.timeWarp; });
    }
    if (this.touchState.motors_ccw) {
      p.rot = (p.rot || 0) - 7.5 * world.timeWarp;
      if (p.shipAngle !== undefined) p.shipAngle -= 0.12 * world.timeWarp;
      this.entities.forEach(e => { if (e.parentId === p.id && !e.collected) e.rot = (e.rot || 0) - 7.5 * world.timeWarp; });
    }

    const cat = BB.project.templateCat || "platformer";

    // Modo Player vs Rival Bot (Enemy disfar�ado de Player � Ca�a M�tua 100% Offline)
    if (cat === "mp_arena" || cat === "mp_coop" || cat === "mp_race" || BB.project.isMultiplayer) {
      const rival = this.entities.find(e => e.isRemotePlayer && !e.collected);
      if (cat === "mp_arena") {
        // Controles normais do Player na Arena 360�
        if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.shipAngle = (p.shipAngle || 0) - 0.075 * world.timeWarp;
        if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.shipAngle = (p.shipAngle || 0) + 0.075 * world.timeWarp;
        if (this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump) {
          p.x = Math.max(40, Math.min(760, p.x + Math.cos(p.shipAngle || 0) * 5.2 * world.timeWarp));
          p.y = Math.max(40, Math.min(410, p.y + Math.sin(p.shipAngle || 0) * 5.2 * world.timeWarp));
        }
        p.rot = ((p.shipAngle || 0) * 180) / Math.PI;
        const shootArena = Boolean(this.keys[shootKey] || this.keys["KeyZ"] || this.touchState.shoot || this._shootBuffered);
        if (shootArena && performance.now() - this.lastShot > 230) {
          this._shootBuffered = false;
          this.touchState.shoot = false;
          this.lastShot = performance.now();
          BBSound.play("shoot");
          const a = p.shipAngle || 0;
          const shots = this.activePower === "triple_shot" ? [a, a - 0.22, a + 0.22] : [a];
          shots.forEach(ang => {
            this.bullets.push({ x: p.x + Math.cos(ang) * 28, y: p.y + Math.sin(ang) * 28, w: 12, h: 12, vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10, color: "#05d9e8" });
          });
        }

        // IA do Rival Bot ca�ando o Player e atirando de volta
        if (rival) {
          const targetAng = Math.atan2(p.y - rival.y, p.x - rival.x);
          rival.shipAngle = targetAng;
          rival.rot = (targetAng * 180) / Math.PI;
          const distToP = Math.hypot(p.x - rival.x, p.y - rival.y);
          const strafe = distToP < 180 ? Math.PI / 2 : 0;
          rival.x = Math.max(45, Math.min(755, rival.x + Math.cos(targetAng + strafe) * 3.4 * world.timeWarp));
          rival.y = Math.max(45, Math.min(405, rival.y + Math.sin(targetAng + strafe) * 3.4 * world.timeWarp));

          if (performance.now() - (rival._lastShot || 0) > 680) {
            rival._lastShot = performance.now();
            BBSound.play("shoot");
            this.enemyBullets.push({
              x: rival.x + Math.cos(targetAng) * 28, y: rival.y + Math.sin(targetAng) * 28,
              w: 12, h: 12, vx: Math.cos(targetAng) * 8.5, vy: Math.sin(targetAng) * 8.5, color: "#ff2a6d"
            });
          }
          if (this.aabb(p, rival)) this.killPlayer();
        }

        for (let i = this.bullets.length - 1; i >= 0; i--) {
          const b = this.bullets[i]; b.x += b.vx; b.y += b.vy;
          if (rival && this.aabb(b, rival)) {
            this.bullets.splice(i, 1); this.score += 100; BBSound.play("hit"); this.triggerShake(6, 12);
            this.spawnParticles(rival.x, rival.y, "#ff2a6d", 22);
            rival.x = p.x > 400 ? 120 : 680;
            rival.y = 80 + Math.random() * 290;
            continue;
          }
          if (b.x < 0 || b.x > 800 || b.y < 0 || b.y > 450) this.bullets.splice(i, 1);
        }
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
          const eb = this.enemyBullets[i]; eb.x += eb.vx; eb.y += eb.vy;
          if (this.aabb(eb, p)) {
            this.enemyBullets.splice(i, 1);
            this.killPlayer();
            continue;
          }
          if (eb.x < 0 || eb.x > 800 || eb.y < 0 || eb.y > 450) this.enemyBullets.splice(i, 1);
        }
        return;
      }

      // Física e IA adaptadas do projeto Caçada nas Plataformas (Sobe/Desce plataformas sem vibrar + Caçada Mútua)
      if (rival) {
        rival.isCoopAlly = false;
        rival.usePhysics = false; // Evita conflito com a física 2.8 genérica
        rival.chasePlayer = false;
        rival.shootsBack = false;

        if (rival.aiTimer === undefined) {
          rival.aiTimer = 0;
          rival.aiMode = "HUNT";
          rival.aiTarget = { x: p.x, y: p.y };
          rival.jumps = 0;
          rival.rivalScore = 0;
          rival.tagCooldown = 0;
          rival.vx = 0;
          rival.vy = 0;
        }

        // 1. Decisão de IA (Alterna entre buscar moedas próximas e caçar o Player)
        rival.aiTimer--;
        if (rival.aiTimer <= 0) {
          rival.aiTimer = 22;
          let nearestCoin = null;
          let minCoinDist = 260;
          for (const c of this.entities) {
            if (c.type !== "coin" || c.collected) continue;
            const d = Math.hypot(c.x - rival.x, c.y - rival.y);
            if (d < minCoinDist) {
              minCoinDist = d;
              nearestCoin = c;
            }
          }
          if (nearestCoin && Math.random() < 0.45) {
            rival.aiMode = "COIN";
            rival.aiTarget = { x: nearestCoin.x, y: nearestCoin.y };
          } else {
            rival.aiMode = "HUNT";
            rival.aiTarget = { x: p.x, y: p.y };
          }
        }
        if (rival.aiMode === "HUNT") {
          rival.aiTarget.x = p.x;
          rival.aiTarget.y = p.y;
        }

        const dx = rival.aiTarget.x - rival.x;
        const dy = rival.aiTarget.y - rival.y;
        const rAccel = (cat === "mp_race" ? 0.92 : 0.85) * world.timeWarp;

        // 2. Movimento horizontal com aceleração e fricção idênticos ao projeto de referência
        if (Math.abs(dx) > 12) {
          rival.vx += (dx > 0 ? rAccel : -rAccel);
        }

        const jumpRival = () => {
          if (rival.grounded || (rival.jumps || 0) < 2) {
            rival.vy = -(p.jumpForce || 13.2);
            rival.grounded = false;
            rival.jumps = (rival.jumps || 0) + 1;
            BBSound.play("jump");
          }
        };

        const targetHigher = dy < -45;
        const stuckWall = Math.abs(rival.vx) < 0.3 && Math.abs(dx) > 30;
        if ((targetHigher || stuckWall) && rival.grounded) {
          jumpRival();
        } else if (targetHigher && rival.vy > 0 && (rival.jumps || 0) < 2 && dy < -90) {
          jumpRival();
        }

        // 3. Física de Gravidade + Atrito + Pouso firme nas plataformas
        rival.vy += 0.58 * world.timeWarp;
        rival.vx *= 0.84;
        rival.x += rival.vx;
        rival.y += rival.vy;

        if (rival.x < rival.w / 2) { rival.x = rival.w / 2; rival.vx = 0; }
        if (rival.x > this.sceneWidth - rival.w / 2) { rival.x = this.sceneWidth - rival.w / 2; rival.vx = 0; }

        rival.grounded = false;
        for (const plat of this.entities) {
          if (plat === rival || plat === p || plat.collected) continue;
          if (plat.type === "platform" && plat.isSolid !== false) {
            const pLeft = plat.x - plat.w / 2, pRight = plat.x + plat.w / 2;
            const pTop = plat.y - plat.h / 2, pBot = plat.y + plat.h / 2;
            const feetNow = rival.y + rival.h / 2;
            const feetPrev = feetNow - rival.vy;

            const falling = rival.vy >= 0;
            const wasAbove = feetPrev <= pTop + 14;
            const insideX = (rival.x + rival.w / 2) > pLeft && (rival.x - rival.w / 2) < pRight;
            const insideY = feetNow >= pTop && feetNow <= pBot + 16;

            if (falling && wasAbove && insideX && insideY) {
              rival.y = pTop - rival.h / 2;
              rival.vy = 0;
              rival.grounded = true;
              rival.jumps = 0;
            }
          } else if (plat.type === "coin" && this.aabb(rival, plat)) {
            plat.collected = true;
            rival.rivalScore = (rival.rivalScore || 0) + (plat.points || 10);
            BBSound.play("coin");
            this.spawnParticles(plat.x, plat.y, "#ffd54f", 10);
          }
        }

        if (rival.y > 490) {
          rival.x = Math.max(80, p.x - 160);
          rival.y = 220;
          rival.vx = 0;
          rival.vy = 0;
          rival.jumps = 0;
        }

        if (!this._testLogs) this._testLogs = [];
        if (this._testLogs.length < 400) {
          this._testLogs.push(`[RivalBot] Mode=${rival.aiMode} X=${Math.round(rival.x)} Y=${Math.round(rival.y)} Vx=${rival.vx.toFixed(2)} Vy=${rival.vy.toFixed(2)} Grounded=${rival.grounded}`);
        }

        // 4. Interação de Caçada Mútua (Knockback + Pontos por impacto/altura)
        if (rival.tagCooldown > 0) rival.tagCooldown--;
        if (this.aabb(p, rival) && rival.tagCooldown === 0) {
          rival.tagCooldown = 45;
          const pBonus = p.y < rival.y - 8 ? 5 : 0;
          const rBonus = rival.y < p.y - 8 ? 5 : 0;
          const playerImpact = Math.abs(p.vx || 0) + pBonus;
          const rivalImpact = Math.abs(rival.vx || 0) + rBonus;

          if (playerImpact >= rivalImpact) {
            this.score += 25 * world.scoreMultiplier;
            rival.vy = -8;
            rival.vx = (rival.x >= p.x ? 1 : -1) * 12;
            BBSound.play("hit");
            this.triggerShake(5, 10);
            this.spawnParticles(rival.x, rival.y, "#00e5ff", 18);
          } else {
            rival.rivalScore = (rival.rivalScore || 0) + 25;
            p.vy = -8;
            p.vx = (p.x >= rival.x ? 1 : -1) * 12;
            BBSound.play("hit");
            this.triggerShake(5, 10);
            this.spawnParticles(p.x, p.y, "#ff3b6b", 18);
          }
        }
      }
    }

    if (cat === "stacker") {
      const ab = p.activeBlock;
      if (ab) {
        ab.x += ab.vx * world.timeWarp;
        if (ab.x - ab.w / 2 < 25) { ab.x = 25 + ab.w / 2; ab.vx = Math.abs(ab.vx); }
        if (ab.x + ab.w / 2 > 425) { ab.x = 425 - ab.w / 2; ab.vx = -Math.abs(ab.vx); }
      }
      const dropDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (dropDown && !this.jumpPressedPrev && ab && p.stackBlocks && p.stackBlocks.length) {
        const top = p.stackBlocks[p.stackBlocks.length - 1];
        const leftEdge = Math.max(ab.x - ab.w / 2, top.x - top.w / 2);
        const rightEdge = Math.min(ab.x + ab.w / 2, top.x + top.w / 2);
        const overlapW = rightEdge - leftEdge;
        if (overlapW <= 8) {
          this.killPlayer();
        } else {
          const newX = (leftEdge + rightEdge) / 2;
          p.stackBlocks.push({ x: newX, y: ab.y, w: overlapW, h: 44, color: p.stackBlocks.length % 2 === 0 ? "#003049" : "#005f73" });
          const gained = 10 * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin");
          this.spawnParticles(newX, ab.y, "#ffffff", 12);
          if (p.stackBlocks.length > 9) p.stackBlocks.forEach(b => b.y += 44);
          const nextY = p.stackBlocks[p.stackBlocks.length - 1].y - 44;
          p.activeBlock = { x: 100, y: nextY, w: overlapW, h: 44, vx: (ab.vx > 0 ? -1 : 1) * Math.min(7.5, Math.abs(ab.vx) + 0.2), color: "#0a9396" };
        }
      }
      this.jumpPressedPrev = dropDown;
      return;
    }

    if (cat === "swipeboard") {
      const move = (dr, dc) => {
        p.tileR = Math.max(0, Math.min(2, (p.tileR || 0) + dr));
        p.tileC = Math.max(0, Math.min(2, (p.tileC || 0) + dc));
        BBSound.play("jump");
        if (p.holes && p.holes.some(h => h[0] === p.tileR && h[1] === p.tileC)) {
          p.tileR = 0; p.tileC = 0;
          this.killPlayer();
        } else if (p.gemCell && p.tileR === p.gemCell[0] && p.tileC === p.gemCell[1]) {
          const gained = 25 * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin");
          this.spawnParticles(125 + p.tileC * 100, 300 + p.tileR * 100, "#00f5ff", 16);
          p.gemCell = new Array(Math.floor(Math.random() * 2), Math.floor(Math.random() * 2));
        }
      };
      if ((this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) && !p.swPrev) { move(0, -1); p.swPrev = true; }
      else if ((this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) && !p.swPrev) { move(0, 1); p.swPrev = true; }
      else if ((this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump) && !p.swPrev) { move(-1, 0); p.swPrev = true; }
      else if ((this.keys["ArrowDown"] || this.keys["KeyS"] || this.touchState.shoot) && !p.swPrev) { move(1, 0); p.swPrev = true; }
      else if (!this.keys[leftKey] && !this.keys[rightKey] && !this.keys["ArrowUp"] && !this.keys["ArrowDown"] && !this.touchState.left && !this.touchState.right && !this.touchState.jump && !this.touchState.shoot) {
        p.swPrev = false;
      }
      return;
    }

    if (cat === "impossible_run" || cat === "jump_trap" || cat === "sunset_runner") {
      // Usa a física completa do loop principal para suportar Power-Ups (Double Jump), Armas, Logic e Effects
    } else if (cat === "wall_reverse") {
      if (p.revDir === undefined) p.revDir = 1;
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      if (jumpDown && !this.jumpPressedPrev && p.grounded) {
        p.vy = -p.jumpForce;
        p.grounded = false;
        BBSound.play("jump");
      }
      this.jumpPressedPrev = jumpDown;

      p.vx = speed * p.revDir;
      p.vy += world.gravityY * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;

      if (p.x > 362) { p.x = 362; p.revDir = -1; p.vy = -p.jumpForce * 1.15; BBSound.play("jump"); }
      if (p.x < 88) { p.x = 88; p.revDir = 1; p.vy = -p.jumpForce * 1.15; BBSound.play("jump"); }
      p.grounded = false;

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (ent.type === "platform" && ent.h < 100 && p.vy >= 0 && Math.abs((p.y + p.h / 2) - (ent.y - ent.h / 2)) < 18) {
          p.y = ent.y - ent.h / 2 - p.h / 2;
          p.vy = 0;
          p.grounded = true;
        }
      }
      this.processUniversalEntities(p, world, false);
      this.cameraY = p.y - 540;
      if (p.y < -1250) this.advanceScene();
      return;
    }

    if (cat === "pop_lock") {
      p.lockAngle = (p.lockAngle || 0) + 0.055 * (p.lockDir || 1) * world.timeWarp;
      const tapDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (tapDown && !this.jumpPressedPrev) {
        const diff = Math.abs(Math.atan2(Math.sin(p.lockAngle - p.targetAngle), Math.cos(p.lockAngle - p.targetAngle)));
        if (diff < 0.34) {
          const gained = 1 * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          p.lockDir *= -1;
          p.targetAngle = p.lockAngle + p.lockDir * (1.2 + Math.random() * 2.2);
          BBSound.play("coin");
          this.spawnParticles(225 + Math.cos(p.lockAngle) * 105, 400 + Math.sin(p.lockAngle) * 105, "#ffffff", 16);
        } else {
          this.killPlayer();
        }
      }
      this.jumpPressedPrev = tapDown;
      return;
    }

    if (cat === "mini_stages") {
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.vx = -speed;
      else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.vx = speed;
      else p.vx *= 0.85;
      if (this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump) p.vy = -speed;
      else if (this.keys["ArrowDown"] || this.keys["KeyS"] || this.touchState.shoot) p.vy = speed;
      else p.vy *= 0.85;

      p.x = Math.max(30, Math.min(1170, p.x + p.vx));
      p.y = Math.max(98, Math.min(352, p.y + p.vy));
      this.processUniversalEntities(p, world, true);
      this.cameraX += (Math.max(0, Math.min(400, p.x - 400)) - this.cameraX) * 0.14;
      if (this.entities.filter(e => e.type === "coin" && !e.collected).length === 0) this.advanceScene();
      return;
    }

    if (cat === "motocross") {
      const accel = Boolean(this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right || this.keys[jumpKey] || this.touchState.jump);
      const brake = Boolean(this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left);
      p.vx = accel ? speed * 1.15 : (brake ? speed * 0.45 : speed * 0.8);
      if (!p.grounded) {
        if (accel) p.rot -= 3.5;
        if (brake) p.rot += 3.5;
      } else {
        p.rot *= 0.82;
      }
      p.vy += world.gravityY * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;
      p.grounded = false;

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (this.aabb(p, ent)) {
          if (ent.type === "platform") {
            p.y = ent.y - ent.h / 2 - p.h / 2;
            p.vy = ent.rot < 0 ? -11.5 : 0;
            p.grounded = ent.rot >= 0;
            if (ent.rot < 0) BBSound.play("jump");
          } else if (ent.type === "coin") {
            ent.collected = true;
            const gained = 20 * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#ffbd00", 12);
          } else if (ent.type === "enemy") {
            this.killPlayer();
          }
        }
      }
      const vpW = BB.getViewportSize().w;
      this.cameraX += (Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.3)) - this.cameraX) * 0.14;
      if (p.x > this.sceneWidth - 20) this.advanceScene();
      return;
    }

    if (cat === "pinball") {
      const leftFlip = Boolean(this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left);
      const rightFlip = Boolean(this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right || this.keys[jumpKey] || this.touchState.jump);

      for (const ent of this.entities) {
        if (ent.isFlipper === "left") ent.rot = leftFlip ? -28 : 22;
        if (ent.isFlipper === "right") ent.rot = rightFlip ? 28 : -22;
      }

      p.vy += 0.36 * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;

      if (p.x < 50) { p.x = 50; p.vx = Math.abs(p.vx) * 0.92; }
      if (p.x > 400) { p.x = 400; p.vx = -Math.abs(p.vx) * 0.92; }
      if (p.y < 54) { p.y = 54; p.vy = Math.abs(p.vy) * 0.92; }

      for (const ent of this.entities) {
        if (ent.isBumper && Math.hypot(p.x - ent.x, p.y - ent.y) < 42) {
          const ang = Math.atan2(p.y - ent.y, p.x - ent.x);
          p.vx = Math.cos(ang) * 9.5;
          p.vy = Math.sin(ang) * 9.5;
          const gained = 25 * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#00f5ff", 12);
        } else if (ent.isFlipper && Math.abs(p.x - ent.x) < 62 && Math.abs(p.y - ent.y) < 26 && p.vy > 0) {
          const active = (ent.isFlipper === "left" && leftFlip) || (ent.isFlipper === "right" && rightFlip);
          p.y = ent.y - 24;
          p.vy = active ? -15.5 : -6.5;
          p.vx += ent.isFlipper === "left" ? 2.8 : -2.8;
          if (active) BBSound.play("jump");
        }
      }
      if (p.y > 820) {
        p.x = 225; p.y = 140; p.vx = (Math.random() - 0.5) * 6; p.vy = 1;
        this.killPlayer();
      }
      return;
    }

    if (cat === "jetpack") {
      const thrust = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      p.vx = speed;
      p.vy += (thrust ? -0.68 : 0.44) * world.timeWarp;
      p.vy = Math.max(-7.5, Math.min(7.5, p.vy));
      p.x += p.vx * world.timeWarp;
      p.y = Math.max(24, Math.min(382, p.y + p.vy * world.timeWarp));

      if (thrust && Math.random() < 0.8) {
        this.particles.push({
          x: p.x - 14, y: p.y + 14, vx: -3, vy: 2 + Math.random() * 2,
          grav: 0, life: 16, color: "#ffffff", size: 5
        });
      }

      this.processUniversalEntities(p, world, false);
      const vpW = BB.getViewportSize().w;
      this.cameraX += (Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.3)) - this.cameraX) * 0.14;
      if (p.x > this.sceneWidth - 20) this.advanceScene();
      return;
    }

    if (cat === "doodle_jump") {
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.vx = -speed;
      else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.vx = speed;
      else p.vx *= 0.86;

      p.vy += world.gravityY * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;
      if (p.x < 10) p.x = 440;
      if (p.x > 440) p.x = 10;

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (ent.type === "platform" && p.vy > 0 && Math.abs(p.x - ent.x) < 56 && Math.abs((p.y + p.h / 2) - (ent.y - ent.h / 2)) < 16) {
          p.vy = -p.jumpForce;
          BBSound.play("jump");
          this.spawnParticles(p.x, p.y + 16, "#ff9e00", 8);
        } else if (ent.type === "coin" && this.aabb(p, ent)) {
          ent.collected = true;
          const gained = (ent.points || 20) * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#ffd60a", 12);
        } else if (ent.type === "enemy" && this.aabb(p, ent)) {
          this.killPlayer();
        }
      }
      if (p.y - 420 < this.cameraY) this.cameraY = p.y - 420;
      if (p.y > this.cameraY + 830) this.killPlayer();
      if (p.y < -1650) this.advanceScene();
      return;
    }

    if (cat === "fall_buttons") {
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.vx = -speed;
      else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.vx = speed;
      else p.vx *= 0.85;

      p.x = Math.max(24, Math.min(426, p.x + p.vx * world.timeWarp));
      p.y += 4.6 * world.timeWarp;
      this.cameraY = p.y - 220;

      this.processUniversalEntities(p, world, true);
      if (p.y > 2200) this.advanceScene();
      return;
    }

    if (cat === "fall_switch") {
      if (p.fsSide === undefined) p.fsSide = -1;
      const tapDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (tapDown && !this.jumpPressedPrev) {
        p.fsSide *= -1;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#00f5ff", 8);
      }
      this.jumpPressedPrev = tapDown;

      const targetX = p.fsSide === -1 ? 120 : 330;
      p.x += (targetX - p.x) * 0.18;
      p.y += 4.8 * world.timeWarp;
      this.cameraY = p.y - 220;

      this.processUniversalEntities(p, world, true);
      if (p.y > 2200) this.advanceScene();
      return;
    }

    if (cat === "gravity_portal") {
      if (p.gravDir === undefined) p.gravDir = 1;
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      if (jumpDown && !this.jumpPressedPrev) {
        p.gravDir *= -1;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#00e5ff", 8);
      }
      this.jumpPressedPrev = jumpDown;

      p.vx = speed;
      p.vy += world.gravityY * p.gravDir * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y = Math.max(94, Math.min(356, p.y + p.vy * world.timeWarp));

      for (const ent of this.entities) {
        if (ent.isGravPortal && !ent.activated && this.aabb(p, ent)) {
          ent.activated = true;
          p.gravDir *= -1;
          BBSound.play("powerup");
          this.spawnParticles(ent.x, ent.y, "#00e5ff", 16);
        }
      }

      this.processUniversalEntities(p, world, false);
      const vpW = BB.getViewportSize().w;
      this.cameraX += (Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.3)) - this.cameraX) * 0.14;
      if (p.x > this.sceneWidth - 20) this.advanceScene();
      return;
    }

    if (cat === "dogfight") {
      if (p.dfAngle === undefined) p.dfAngle = -Math.PI / 2;
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.dfAngle -= 0.055 * world.timeWarp;
      if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.dfAngle += 0.055 * world.timeWarp;
      p.dfAngle = Math.max(-Math.PI * 0.85, Math.min(-Math.PI * 0.15, p.dfAngle));

      const spdBoost = (this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump) ? 1.45 : 1;
      p.x = Math.max(40, Math.min(410, p.x + Math.cos(p.dfAngle) * 5.2 * world.timeWarp));
      p.y -= 3.6 * spdBoost * world.timeWarp;
      p.rot = (p.dfAngle * 180) / Math.PI + 90;
      this.cameraY = p.y - 600;

      if (Math.random() < 0.75) {
        this.particles.push({
          x: p.x + (Math.random() * 12 - 6), y: p.y + 24,
          vx: -Math.cos(p.dfAngle) * 2, vy: 3.5,
          grav: 0, life: 15, color: "#00e5ff", size: 5
        });
      }

      if (!p.disableShoot && performance.now() - this.lastShot > 240) {
        this.lastShot = performance.now();
        BBSound.play("shoot");
        const shotAngles = this.activePower === "triple_shot" ? [p.dfAngle, p.dfAngle - 0.2, p.dfAngle + 0.2] : [p.dfAngle];
        shotAngles.forEach(a => {
          this.bullets.push({
            x: p.x + Math.cos(a) * 28, y: p.y + Math.sin(a) * 28,
            w: Number(p.bulletW) || 14, h: Number(p.bulletH) || 12,
            vx: Math.cos(a) * 11, vy: Math.sin(a) * 11,
            isCyanPlasma: !p.bulletSprite, sprite: p.bulletSprite || null
          });
        });
      }

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx; b.y += b.vy;
        if (b.y < this.cameraY - 40 || b.x < 0 || b.x > 450) { this.bullets.splice(i, 1); continue; }
        for (const ent of this.entities) {
          if (ent.type === "enemy" && !ent.collected && this.aabb(b, ent)) {
            ent.collected = true;
            const gained = 25 * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("hit"); this.triggerShake(5, 10);
            this.spawnParticles(ent.x, ent.y, "#ff1e56", 16);
            this.bullets.splice(i, 1); break;
          }
        }
      }

      for (const ent of this.entities) {
        if (ent.type === "enemy" && !ent.collected && ent.velX) {
          ent.x += ent.velX * world.timeWarp;
          if (ent.x < 45 || ent.x > 405) ent.velX *= -1;
        }
      }

      this.processUniversalEntities(p, world, true);
      if (p.y < -1650) this.advanceScene();
      return;
    }

    if (cat === "shooter360") {
      if (p.boostFrames > 0) p.boostFrames--;
      const thrustSpd = (p.boostFrames > 0 ? 7.8 : 4.5) * world.timeWarp;
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.shipAngle -= 0.075 * world.timeWarp;
      if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.shipAngle += 0.075 * world.timeWarp;
      if (this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || p.boostFrames > 0) {
        p.x = Math.max(40, Math.min(760, p.x + Math.cos(p.shipAngle) * thrustSpd));
        p.y = Math.max(40, Math.min(410, p.y + Math.sin(p.shipAngle) * thrustSpd));
      }
      p.rot = (p.shipAngle * 180) / Math.PI;

      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x - Math.cos(p.shipAngle) * 24,
          y: p.y - Math.sin(p.shipAngle) * 24,
          vx: -Math.cos(p.shipAngle) * 2.5,
          vy: -Math.sin(p.shipAngle) * 2.5,
          grav: 0, life: 14, color: p.boostFrames > 0 ? "#f39c12" : "#00ff66", size: 5
        });
      }

        const isShooting360 = Boolean(
        this.keys[shootKey] ||
        this.keys[shootKey.toUpperCase()] ||
        this.keys["KeyZ"] ||
        this.keys["Z"] ||
        this.keys["KeyX"] ||
        this.touchState.shoot ||
        this._shootBuffered
      );
  if (!p.disableShoot && isShooting360 && performance.now() - this.lastShot > 210) {
        this._shootBuffered = false;
        this.touchState.shoot = false;
        this.lastShot = performance.now();
        BBSound.play("shoot");
        const shotList = [p.shipAngle];
        if (this.activePower === "triple_shot") {
          shotList.push(p.shipAngle - 0.24, p.shipAngle + 0.24);
        }
        for (let s = 0; s < shotList.length; s++) {
          const a = shotList[s];
          this.bullets.push({
            x: p.x + Math.cos(a) * 28,
            y: p.y + Math.sin(a) * 28,
            w: Number(p.bulletW) || 14,
            h: Number(p.bulletH) || 10,
            vx: Math.cos(a) * 10,
            vy: Math.sin(a) * 10,
            color: p.bulletColor || "#ff6b00",
            sprite: p.bulletSprite || null
          });
        }
      }

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx; b.y += b.vy;
        if (b.x < 0 || b.x > 800 || b.y < 0 || b.y > 450) { this.bullets.splice(i, 1); continue; }
        for (const ent of this.entities) {
          if (ent.type === "enemy" && !ent.collected && this.aabb(b, ent)) {
            ent.collected = true;
            const gained = 30 * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("hit"); this.triggerShake(5, 10);
            this.spawnParticles(ent.x, ent.y, "#ff1e56", 16);
            this.bullets.splice(i, 1);
            break;
          }
        }
      }

      this.processUniversalEntities(p, world, true);
      this.processLogicNodes();
      const hasEnemyObs = this.entities.some(e => e.type === "enemy_observer" && !e.collected);
      if (!hasEnemyObs) {
        const remainingEnemies = this.entities.filter(e => e.type === "enemy" && !e.collected);
        if (remainingEnemies.length === 0) {
          this.advanceScene();
        }
      }
      return;
    }

     if (cat === "tower_defense") {
      const path = [
        { x: 335, y: -20 },
        { x: 335, y: 215 },
        { x: 112, y: 215 },
        { x: 112, y: 465 },
        { x: 335, y: 465 },
        { x: 335, y: 710 },
        { x: 165, y: 710 },
        { x: 165, y: 830 }
      ];

      // Teclas 1-4 ou setas também alternam a direção do canhão selecionado
      if (this.keys["ArrowUp"] || this.keys["KeyW"]) p.selectedDir = "up";
      if (this.keys["ArrowRight"] || this.keys["KeyD"]) p.selectedDir = "right";
      if (this.keys["ArrowLeft"] || this.keys["KeyA"]) p.selectedDir = "left";
      if (this.keys["ArrowDown"] || this.keys["KeyS"]) p.selectedDir = "down";

      // Spawna ondas de inimigos vermelhos na trilha
      p.spawnCooldown = (p.spawnCooldown || 0) - 1;
      if (p.spawnCooldown <= 0) {
        p.spawnCooldown = 95;
        this.entities.push({
          id: "tde_" + Date.now() + "_" + Math.random(),
          type: "enemy", name: "Crimson Orb",
          x: path[0].x, y: path[0].y, w: 34, h: 34, wpIdx: 1,
          shape: "circle", color: "#ff004c", isTdEnemy: true, collected: false
        });
      }

      // Move inimigos pelos waypoints da trilha
      for (const ent of this.entities) {
        if (!ent.isTdEnemy || ent.collected) continue;
        const target = path[ent.wpIdx];
        if (!target) { ent.collected = true; this.killPlayer(); continue; }
        const dx = target.x - ent.x, dy = target.y - ent.y;
        const dist = Math.hypot(dx, dy);
        const spd = 2.3 * world.timeWarp;
        if (dist <= spd) {
          ent.x = target.x; ent.y = target.y; ent.wpIdx++;
        } else {
          ent.x += (dx / dist) * spd;
          ent.y += (dy / dist) * spd;
        }
      }

      // Canhões disparam projéteis ciano na direção escolhida (Up, Right, Left, Down)
      for (const ent of this.entities) {
        if (!ent.isTdTurret || ent.collected) continue;
        ent.fireTimer = (ent.fireTimer || 0) + 1;
        if (ent.fireTimer >= 44) {
          ent.fireTimer = 0;
          const dirs = {
            up: { vx: 0, vy: -9, ox: 0, oy: -28 },
            right: { vx: 9, vy: 0, ox: 28, oy: 0 },
            left: { vx: -9, vy: 0, ox: -28, oy: 0 },
            down: { vx: 0, vy: 9, ox: 0, oy: 28 }
          };
          const d = dirs[ent.turretDir || "up"];
          BBSound.play("shoot");
          this.bullets.push({
            x: ent.x + d.ox, y: ent.y + d.oy, w: 12, h: 12,
            vx: d.vx, vy: d.vy, isCyanPlasma: true
          });
        }
      }

      // Atualiza projéteis ciano e destrói orbes vermelhos
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx * world.timeWarp;
        b.y += b.vy * world.timeWarp;
        if (b.x < -20 || b.x > 470 || b.y < -20 || b.y > 820) {
          this.bullets.splice(i, 1); continue;
        }
        for (const ent of this.entities) {
          if (ent.isTdEnemy && !ent.collected && this.aabb(b, ent)) {
            ent.collected = true;
            const gained = 20 * world.scoreMultiplier;
            this.score += gained;
            BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("hit");
            this.spawnParticles(ent.x, ent.y, "#ff004c", 18);
            this.bullets.splice(i, 1);
            break;
          }
        }
      }
      return;
    }

    if (cat === "lock_star") {
      const bracket = this.entities.find(e => e.isLockBracket);
      if (bracket) {
        bracket.x += bracket.velX * world.timeWarp;
        if (bracket.x < 85) { bracket.x = 85; bracket.velX = Math.abs(bracket.velX); }
        if (bracket.x > 365) { bracket.x = 365; bracket.velX = -Math.abs(bracket.velX); }
      }

      const fireDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (fireDown && !this.jumpPressedPrev && !p.launching) {
        p.launching = true;
        p.vy = -21;
        BBSound.play("shoot");
      }
      this.jumpPressedPrev = fireDown;

      if (p.launching) {
        p.y += p.vy * world.timeWarp;
        if (bracket && Math.abs(p.y - (bracket.y + 12)) < 26) {
          const dx = Math.abs(p.x - bracket.x);
          if (dx <= 26) {
            // Encaixou perfeitamente dentro da cavidade!
            const gained = 1 * world.scoreMultiplier;
            this.score += gained;
            BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin");
            this.triggerShake(4, 8);
            this.spawnParticles(bracket.x, bracket.y + 10, "#ffffff", 18);
            p.launching = false;
            p.y = 690;
            p.vy = 0;
            bracket.velX = (bracket.velX > 0 ? 1 : -1) * Math.min(7.5, Math.abs(bracket.velX) + 0.25);
          } else if (dx <= 66) {
            // Bateu nas hastes laterais da garra
            p.launching = false;
            p.y = 690;
            p.vy = 0;
            this.killPlayer();
          }
        } else if (p.y < -40) {
          p.launching = false;
          p.y = 690;
          p.vy = 0;
          this.killPlayer();
        }
      }
      return;
    }

    if (cat === "ring_wall") {
      p.vx = speed;
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      if (jumpDown && !this.jumpPressedPrev) {
        p.vy = -p.jumpForce;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#ff0a1e", 8);
      }
      this.jumpPressedPrev = jumpDown;

      if (Math.random() < 0.65) {
        this.particles.push({
          x: p.x - 10 + (Math.random() * 8 - 4),
          y: p.y + (Math.random() * 8 - 4),
          vx: -1.8 - Math.random(),
          vy: (Math.random() - 0.5) * 1.2,
          grav: 0, life: 18, color: "#ff0a1e", size: 3.5
        });
      }

      p.vy += world.gravityY * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;

      if (p.y < 20 || p.y > 430) this.killPlayer();

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (ent.isFlameDrop) {
          ent.y += ent.velY * world.timeWarp;
          if (ent.y > 460) ent.y = -20;
        }
        if (ent.isNeonRing && !ent.activated && this.aabb(p, ent)) {
          ent.activated = true;
          ent.color = "#00e5ff";
          const gate = this.entities.find(g => g.id === ent.wallId);
          if (gate) gate.opened = true;
          const gained = 25 * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin");
          this.spawnParticles(ent.x, ent.y, "#00ff88", 18);
        } else if (ent.isGateWall) {
          if (Math.abs(p.x - ent.x) < (p.w + ent.w) / 2) {
            const inGap = ent.opened && Math.abs(p.y - ent.gapY) < 62;
            if (!inGap) this.killPlayer();
          }
        } else if (ent.type === "enemy" && this.aabb(p, ent)) {
          this.killPlayer();
        }
      }

      const vpW = BB.getViewportSize().w;
      this.cameraX += (Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.32)) - this.cameraX) * 0.14;
      if (p.x > this.sceneWidth - 20) this.advanceScene();
      return;
    }

    if (cat === "pivot_duel") {

      if (p.pivotAngle === undefined) { p.pivotAngle = 0.5; p.pivotDir = 1; }
      const leftDown = Boolean(this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left);
      const rightDown = Boolean(this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right);
      const tapDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);

      if (leftDown) p.pivotAngle -= 0.065 * world.timeWarp;
      else if (rightDown) p.pivotAngle += 0.065 * world.timeWarp;
      else {
        if (tapDown && !this.jumpPressedPrev) p.pivotDir *= -1;
        p.pivotAngle += 0.045 * p.pivotDir * world.timeWarp;
      }
      this.jumpPressedPrev = tapDown;

      p.y -= 3.2 * world.timeWarp;
      this.cameraY = p.y - 540;

      const R = 112;
      const orb1 = { x: p.x + Math.cos(p.pivotAngle) * R, y: p.y + Math.sin(p.pivotAngle) * R, w: 28, h: 28 };
      const orb2 = { x: p.x - Math.cos(p.pivotAngle) * R, y: p.y - Math.sin(p.pivotAngle) * R, w: 28, h: 28 };

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (this.aabb(orb1, ent) || this.aabb(orb2, ent)) {
          if (ent.type === "coin") {
            ent.collected = true;
            const gained = (ent.points || 25) * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#00ffa3", 14);
          } else if (ent.type === "enemy") {
            this.killPlayer();
          }
        }
      }
      if (p.y < -1700) this.status = "win";
      return;
    }

    const activePlanet = this.entities.find(e => !e.collected && (e.type === "orbit_planet" || e.isPlanet) && e.orbitActive !== false);
    if (cat === "orbit" || activePlanet) {
      const planet = activePlanet || { x: 400, y: 225, planetR: 115, orbitSpeed: 0.032 };
      const pRad = Number(planet.planetR) || Math.min(planet.w || 230, planet.h || 230) / 2;
      const oSpd = planet.orbitSpeed !== undefined ? Number(planet.orbitSpeed) : 0.032;
      if (p.orbitAngle === undefined) {
        p.orbitAngle = Math.atan2(p.y - planet.y, p.x - planet.x);
        p.orbitAlt = 0;
        p.orbitVy = 0;
      }
      this.updatePlayerComponents();
      const ghostComp = (p.components || []).find(c => c.type === "ghost_jump");
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      const baseOrbitJumps = ghostComp ? (parseInt(ghostComp.jumpCount, 10) || 1) : (parseInt(p.jumpCount, 10) || 1);
      const maxOrbitJumps = this.activePower === "double_jump" ? Math.max(2, baseOrbitJumps + 1) : baseOrbitJumps;
      if (p.orbitAlt <= 2 && p.orbitVy <= 0) {
        this.jumpsLeft = maxOrbitJumps;
        p.grounded = true;
      } else {
        p.grounded = false;
      }

      if (ghostComp) {
        if (ghostComp.activateOnRelease) {
          if (!jumpDown && this.jumpPressedPrev) this.triggerGhostJump(ghostComp);
        } else if ((jumpDown && !this.jumpPressedPrev) || (jumpDown && ghostComp.continuousJump && p.grounded)) {
          this.triggerGhostJump(ghostComp);
        }
      } else if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
        p.orbitVy = 9.5;
        this.jumpsLeft--;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, this.jumpsLeft < maxOrbitJumps - 1 ? "#00e5ff" : "#9b5de5", 10);
      }
      this.jumpPressedPrev = jumpDown;

      const orbitGrav = p._activeGhostJump
        ? (Number(p._activeGhostJump.jumpGravMin) || 0.52)
        : 0.52;
      p.orbitAngle -= oSpd * world.timeWarp;
      p.orbitVy -= orbitGrav * world.timeWarp;
      p.orbitAlt = Math.max(0, p.orbitAlt + p.orbitVy);
      if (p.orbitAlt === 0) {
        p.orbitVy = 0;
        p.grounded = true;
      }
      const dist = pRad + p.h / 2 + p.orbitAlt;
      p.x = planet.x + Math.cos(p.orbitAngle) * dist;
      p.y = planet.y + Math.sin(p.orbitAngle) * dist;
      p.rot = (p.orbitAngle * 180 / Math.PI) + 90;

      this.processUniversalEntities(p, world, true);
      const hasPortal = this.entities.some(e => e.type === "portal" && !e.collected);
      if (!hasPortal && this.entities.filter(e => e.type === "coin" && !e.collected).length === 0) {
        this.advanceScene();
      }
      return;
    }

    if (cat === "walljump") {
      if (p.wallSide === undefined) { p.wallSide = -1; p.jumpingWall = false; }
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      if (jumpDown && !this.jumpPressedPrev && !p.jumpingWall) {
        p.wallSide *= -1;
        p.jumpingWall = true;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#a855f7", 10);
      }
      this.jumpPressedPrev = jumpDown;

      const targetX = p.wallSide === -1 ? 124 : 326;
      p.x += (targetX - p.x) * 0.24;
      if (Math.abs(targetX - p.x) < 4) { p.x = targetX; p.jumpingWall = false; }

      p.y -= 4.2 * world.timeWarp;
      p.rot += 4 * p.wallSide;
      this.cameraY = p.y - 540;

      this.processUniversalEntities(p, world, true);
      if (p.y < -1300) this.status = "win";
      return;
    }

    if (cat === "basketball") {
      if (p.aimAngle === undefined) { p.aimAngle = -0.85; p.aimDir = 1; }
      if (!p._manualAim) {
        p.aimAngle += 0.024 * p.aimDir * world.timeWarp;
        if (p.aimAngle > -0.35) p.aimDir = -1;
        if (p.aimAngle < -1.32) p.aimDir = 1;
      } else {
        p.aimAngle = Math.max(-1.48, Math.min(-0.15, p.aimAngle));
      }

      const hoop = this.entities.find(e => e.isHoop);
      if (hoop && hoop.velY) {
        hoop.y += hoop.velY * world.timeWarp;
        if (hoop.y < 110 || hoop.y > 270) hoop.velY *= -1;
      }

      const shootDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (shootDown && !this.jumpPressedPrev && performance.now() - this.lastShot > 320) {
        this.lastShot = performance.now();
        BBSound.play("shoot");
        const power = 16.5;
        this.bullets.push({
          x: p.x + Math.cos(p.aimAngle) * 48,
          y: p.y + Math.sin(p.aimAngle) * 48,
          w: 24, h: 24,
          vx: Math.cos(p.aimAngle) * power,
          vy: Math.sin(p.aimAngle) * power,
          isBall: true, scored: false
        });
      }
      this.jumpPressedPrev = shootDown;

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.vy += 0.42 * world.timeWarp;
        b.x += b.vx * world.timeWarp;
        b.y += b.vy * world.timeWarp;

        if (hoop && !b.scored && b.vy > 0 && Math.abs(b.x - hoop.x) < 42 && Math.abs(b.y - hoop.y) < 22) {
          b.scored = true;
          const gained = 25 * world.scoreMultiplier;
          this.score += gained;
          BB.setSavedCoins(BB.getSavedCoins() + gained);
          this.triggerShake(5, 10);
          BBSound.play("coin");
          this.spawnParticles(hoop.x, hoop.y, "#39ff14", 18);
        }
        if (b.y > 480 || b.x > 840) this.bullets.splice(i, 1);
      }
      return;
    }

    if (cat === "chain") {
      const bucket = this.entities.find(e => e.isBucket);
      if (bucket && bucket.velX) {
        bucket.x += bucket.velX * world.timeWarp;
        if (bucket.x < 90 || bucket.x > 360) bucket.velX *= -1;
      }
      this.updateVerletRopes();
      if (bucket && Math.abs(p.x - bucket.x) < 54 && Math.abs(p.y - bucket.y) < 32) {
        const gained = 50 * world.scoreMultiplier;
        this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
        this.triggerShake(6, 12);
        BBSound.play("coin");
        this.spawnParticles(bucket.x, bucket.y, "#ffffff", 22);
        this.status = "win";
      } else if (p.y > 840) {
        this.killPlayer();
      }
      return;
    }

    if (cat === "switch_twitch") {
      if (p.twitchSide === undefined) { p.twitchSide = -1; p.twitchTrail = []; }
      const tapDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (tapDown && !this.jumpPressedPrev) {
        p.twitchSide *= -1;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#ffffff", 6);
      }
      this.jumpPressedPrev = tapDown;

      const targetX = p.twitchSide === -1 ? 115 : 335;
      p.x += (targetX - p.x) * 0.16;
      p.y -= 3.8 * world.timeWarp;
      this.cameraY = p.y - 600;

      p.twitchTrail.push({ x: p.x, y: p.y });
      if (p.twitchTrail.length > 14) p.twitchTrail.shift();

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (ent.velY) ent.y += ent.velY * world.timeWarp;
        if (this.aabb(p, ent)) {
          if (ent.type === "coin") {
            ent.collected = true;
            const gained = (ent.points || 20) * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#ffffff", 12);
          } else if (ent.type === "enemy") {
            this.killPlayer();
          }
        }
      }
      if (p.y < -1700) this.status = "win";
      return;
    }

    if (cat === "zigzag") {
      if (p.zigDir === undefined) p.zigDir = 1;
      const tapDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      if (tapDown && !this.jumpPressedPrev) {
        p.zigDir *= -1;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#ffffff", 8);
      }
      this.jumpPressedPrev = tapDown;

      p.x += (4.3 * p.zigDir) * world.timeWarp;
      p.y -= 4.2 * world.timeWarp;
      if (p.x < 113) { p.x = 113; p.zigDir = 1; }
      if (p.x > 337) { p.x = 337; p.zigDir = -1; }
      this.cameraY = p.y - 580;

      this.processUniversalEntities(p, world, true);
      if (p.y < -1550) this.advanceScene();
      return;
    }

    if (cat === "vshooter") {
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.vx = -speed;
      else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.vx = speed;
      else p.vx *= 0.82;

      p.x = Math.max(66, Math.min(384, p.x + p.vx));
      p.y -= 3.2 * world.timeWarp;
      this.cameraY = p.y - 620;

      // Rastro verde neon da propulsão
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x + (Math.random() * 16 - 8),
          y: p.y + 26,
          vx: -p.vx * 0.35 + (Math.random() - 0.5) * 2,
          vy: 3.5 + Math.random() * 2.5,
          grav: 0,
          life: 18 + Math.random() * 10,
          color: "#00ff44",
          size: 7 + Math.random() * 4
        });
      }

      // Disparo automático contínuo de triângulos verdes para cima
      const now = performance.now();
      if (!p.disableShoot && now - this.lastShot > 240) {
        this.lastShot = now;
        BBSound.play("shoot");
        this.bullets.push({ x: p.x, y: p.y - 30, w: 16, h: 16, vx: 0, vy: -11, isGreenTri: true });
        if (this.activePower === "triple_shot") {
          this.bullets.push({ x: p.x - 14, y: p.y - 24, w: 16, h: 16, vx: -2.2, vy: -10.5, isGreenTri: true });
          this.bullets.push({ x: p.x + 14, y: p.y - 24, w: 16, h: 16, vx: 2.2, vy: -10.5, isGreenTri: true });
        }
      }

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx; b.y += b.vy;
        if (b.y < this.cameraY - 40) { this.bullets.splice(i, 1); continue; }
        for (const ent of this.entities) {
          if (ent.type === "enemy" && !ent.collected && this.aabb(b, ent)) {
            ent.collected = true;
            const gained = 30 * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            this.triggerShake(7, 14);
            BBSound.play("hit");
            this.spawnParticles(ent.x, ent.y, "#ff006e", 22);
            this.bullets.splice(i, 1);
            break;
          }
        }
      }

      for (const ent of this.entities) {
        if (ent === p || ent.collected || ent.type === "platform") continue;
        if (ent.velX) {
          ent.x += ent.velX * world.timeWarp;
          if (ent.x < 60 || ent.x > 390) ent.velX *= -1;
        }
        if (this.aabb(p, ent)) {
          if (ent.type === "powerup") {
            ent.collected = true;
            this.activePower = ent.powerType || "triple_shot";
            this.powerTimer = 600;
            this.magnetRadius = ent.magnetRadius || 240;
            this.magnetSpeed = ent.magnetSpeed || 8.5;
            BBSound.play("powerup");
            this.spawnParticles(ent.x, ent.y, "#00ff44", 18);
          } else if (ent.type === "enemy") {
            if (this.activePower === "invincible") {
              ent.collected = true; this.triggerShake(6, 12); this.spawnParticles(ent.x, ent.y, "#ff006e", 20);
            } else {
              this.killPlayer();
            }
          }
        }
      }
      if (p.y < -1900) this.status = "win";
      return;
    }

    if (cat === "downward") {
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      const maxDownJumps = this.activePower === "double_jump" ? Math.max(2, (parseInt(p.jumpCount, 10) || 1) + 1) : (parseInt(p.jumpCount, 10) || 1);
      if (p.grounded && p.vy >= 0) this.jumpsLeft = maxDownJumps;
      if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
        p.vy = -p.jumpForce;
        p.grounded = false;
        this.jumpsLeft--;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y + 18, this.jumpsLeft < maxDownJumps - 1 ? "#00e5ff" : "#ffffff", 8);
      }
      this.jumpPressedPrev = jumpDown;

      p.vy += world.gravityY * world.timeWarp;
      p.x += p.vx * world.timeWarp;
      p.y += p.vy * world.timeWarp;
      if (p.x < 24) { p.x = 24; p.vx = Math.abs(p.vx); }
      if (p.x > 426) { p.x = 426; p.vx = -Math.abs(p.vx); }
      p.grounded = false;

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (ent.isWhiteRamp) {
          const rad = (ent.rot * Math.PI) / 180;
          const dx = p.x - ent.x;
          if (Math.abs(dx) <= (ent.w * 0.5) * Math.cos(rad)) {
            const rampY = ent.y + dx * Math.tan(rad);
            if (p.vy >= 0 && p.y + p.h / 2 >= rampY - 6 && p.y + p.h / 2 <= rampY + 26) {
              p.y = rampY - p.h / 2;
              p.vy = 0;
              p.grounded = true;
              p.vx = 4.2 * (ent.slopeDir || 1);
            }
          }
        }
      }
      this.processUniversalEntities(p, world, false);

      this.cameraY = p.y - 340;
      if (p.y > 2250) this.status = "win";
      return;
    }

    if (cat === "tower_drop") {
      if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) p.vx = -speed;
      else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) p.vx = speed;
      else p.vx *= 0.84;

      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
      const maxTowerJumps = parseInt(p.jumpCount, 10) || 1;
      if (p.grounded && p.vy >= 0) this.jumpsLeft = maxTowerJumps;
      if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
        p.vy = -p.jumpForce;
        p.grounded = false;
        this.jumpsLeft--;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y + 16, this.jumpsLeft < maxTowerJumps - 1 ? "#00e5ff" : "#ffffff", 10);
      }
      this.jumpPressedPrev = jumpDown;

      p.vy += world.gravityY * world.timeWarp;
      p.x = Math.max(20, Math.min(430, p.x + p.vx * world.timeWarp));
      p.y += p.vy * world.timeWarp;
      p.grounded = false;

      for (const ent of this.entities) {
        if (ent === p || ent.collected) continue;
        if (this.aabb(p, ent)) {
          if (ent.type === "platform") {
            const overlapBottom = (p.y + p.h / 2) - (ent.y - ent.h / 2);
            if (p.vy >= 0 && overlapBottom <= 24) {
              p.y = ent.y - ent.h / 2 - p.h / 2;
              p.vy = 0;
              p.grounded = true;
            }
          } else if (ent.type === "coin") {
            ent.collected = true;
            const gained = (ent.points || 25) * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#ffaa00", 12);
          } else if (ent.type === "enemy") {
            this.killPlayer();
          }
        }
      }

      this.cameraY = Math.max(0, p.y - 360);
      if (p.y > 2150) this.status = "win";
      return;
    }

    if (cat === "isocubes") {
      if (p.isoAlt === undefined) { p.isoAlt = 0; p.isoVy = 0; p.isoSpin = -14; }
      const slopeRad = (-14 * Math.PI) / 180;
      const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);

      const baseIsoJumps = parseInt(p.jumpCount, 10) || 1;
      const maxIsoJumps = this.activePower === "double_jump" ? 2 : baseIsoJumps;
      if (p.grounded && p.isoAlt <= 0 && p.isoVy <= 0) {
        this.jumpsLeft = maxIsoJumps;
      }
      if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
        p.isoVy = 12.5;
        p.grounded = false;
        this.jumpsLeft--;
        BBSound.play("jump");
        if (this.jumpsLeft < maxIsoJumps - 1) this.spawnParticles(p.x, p.y + 14, "#00e5ff", 12);
      }
      this.jumpPressedPrev = jumpDown;

      p.x += speed * Math.cos(slopeRad) * world.timeWarp;
      p.isoVy -= 0.65 * world.timeWarp;
      p.isoAlt += p.isoVy * world.timeWarp;

      if (p.isoAlt > 0) {
        p.isoSpin += 7 * world.timeWarp;
      } else {
        p.isoSpin = -14;
      }

      // Verifica se há bloco da pista sob o cubo (senão cai no abismo)
      let groundY = null;
      for (const ent of this.entities) {
        if (ent.isIsoBlock && Math.abs(p.x - ent.x) <= ent.w * 0.48) {
          groundY = ent.y + (p.x - ent.x) * Math.tan(slopeRad) - 18;
          break;
        }
      }

      if (groundY !== null && p.isoAlt <= 0 && p.isoVy <= 0) {
        p.isoAlt = 0;
        p.isoVy = 0;
        p.grounded = true;
        p.y = groundY;
      } else if (groundY !== null) {
        p.y = groundY - p.isoAlt;
      } else {
        p.grounded = false;
              // Verifica se há bloco da pista sob o cubo (senão cai no abismo)
      let groundY = null;
      for (const ent of this.entities) {
        if (ent.isIsoBlock && Math.abs(p.x - ent.x) <= ent.w * 0.5) {
          groundY = ent.y + (p.x - ent.x) * Math.tan(slopeRad) - 18;
          break;
        }
      }

      if (groundY !== null && p.isoAlt >= -14) {
        if (p.isoAlt <= 0 && p.isoVy <= 0) {
          p.isoAlt = 0;
          p.isoVy = 0;
          p.grounded = true;
          p.y = groundY;
        } else {
          p.grounded = false;
          p.y = groundY - p.isoAlt;
        }
      } else {
        p.grounded = false;
        p.y += (-p.isoVy) * world.timeWarp;
        if (p.y > this.cameraY + 860) this.killPlayer();
      }
      p.rot = p.isoSpin;


        if (p.y > this.cameraY + 860) this.killPlayer();
      }
      p.rot = p.isoSpin;

      // Ignora os blocos da pista isométrica (isIsoBlock) na colisão AABB para não grudar o cubo
      const isoBlocks = this.entities.filter(e => e.isIsoBlock);
      isoBlocks.forEach(b => { b._tempSkip = true; b.collected = true; });
      this.processUniversalEntities(p, world, true);
      isoBlocks.forEach(b => { if (b._tempSkip) { b.collected = false; delete b._tempSkip; } });

      // Grava telemetria ao vivo do Iso Cubes para o .bat
      if (!this._testLogs) this._testLogs = [];
      if (this._testLogs.length < 400) {
        const pu = this.entities.find(e => e.type === "powerup" && !e.collected);
        const puInfo = pu ? `PU(${pu.powerType}) em (${Math.round(pu.x)},${Math.round(pu.y)}) dist=${Math.round(Math.hypot(p.x - pu.x, p.y - pu.y))}px` : "PU=Coletado/Nenhum";
        this._testLogs.push(`[IsoCubes] Player(${Math.round(p.x)},${Math.round(p.y)}) alt=${Math.round(p.isoAlt || 0)} | ActivePower=${this.activePower || "none"} | ${puInfo}`);
      }

      this.cameraX = p.x - 165;
      this.cameraY = p.y - 470;
      if (p.x > 1950) this.status = "win";
      return;    }
    if (this.joyVec && (Math.abs(this.joyVec.x) > 0.1 || Math.abs(this.joyVec.y) > 0.1)) {
      p.vx = this.joyVec.x * speed;
      if (Math.abs(this.joyVec.x) > 0.1) this.facing = this.joyVec.x >= 0 ? 1 : -1;
      if (world.gravityY === 0 || cat === "shooter" || cat === "avoid") {
        p.vy = this.joyVec.y * speed;
      } else if (this.joyVec.y < -0.55 && p.grounded) {
        p.vy = -p.jumpForce;
        p.grounded = false;
        BBSound.play("jump");
      }
    } else if (BB.project.autoRun) {
      p.vx = speed; this.facing = 1;
    } else if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) {
      p.vx = -speed; this.facing = -1;
    } else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) {
      p.vx = speed; this.facing = 1;
    } else {
      p.vx *= world.friction;
    }

    if (this.touchState.up) {
      if (world.gravityY === 0 || cat === "shooter" || cat === "avoid") p.vy = -speed;
      else if (p.grounded) { p.vy = -p.jumpForce; p.grounded = false; BBSound.play("jump"); }
    } else if (this.touchState.down) {
      if (world.gravityY === 0 || cat === "shooter" || cat === "avoid") p.vy = speed;
      else p.vy += 0.8 * world.timeWarp;
    }

    const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
    if (cat === "flappy") {
      if (jumpDown && !this.jumpPressedPrev) {
        p.vy = -p.jumpForce;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y + p.h / 2, "#ffffff", 6);
      }
    } else if (cat === "gravity") {
      if (p.gravDir === undefined) p.gravDir = 1;
      if (jumpDown && !this.jumpPressedPrev) {
        p.gravDir *= -1;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y, "#ff6b00", 8);
      }
      this.jumpPressedPrev = jumpDown;
      p.vy += (world.gravityY * p.gravDir) * world.timeWarp;
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < 93) { p.y = 93; p.vy = 0; }
      if (p.y > 357) { p.y = 357; p.vy = 0; }
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x - 16,
          y: p.y + (Math.random() * 12 - 6),
          vx: -2.2 - Math.random() * 1.5,
          vy: (Math.random() - 0.5) * 0.8,
          grav: 0,
          life: 18 + Math.random() * 8,
          color: "#ff6b00",
          size: 6
        });
      }
      for (const ent of this.entities) {
        if (ent === p || ent.collected || ent.type === "platform") continue;
        if (this.aabb(p, ent)) {
          if (ent.type === "gravity_portal" || ent.isGravPortal) {
            if (!ent.activated || ent.gravPortalOnce === false) {
              if (ent.gravPortalOnce !== false) ent.activated = true;
              const gMode = ent.gravPortalMode || "flip";
              if (gMode === "up") p.gravDir = -1;
              else if (gMode === "down") p.gravDir = 1;
              else p.gravDir *= -1;
              BBSound.play("powerup");
              this.spawnParticles(ent.x, p.y, ent.color || "#00e5ff", 16);
            }
          } else if (ent.type === "coin") {
            ent.collected = true;
            const gained = (ent.points || 15) * world.scoreMultiplier;
            this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#ff9e00", 10);
          } else if (ent.type === "enemy") {
            this.killPlayer();
          }
        }
      }
      const vpW = BB.getViewportSize().w;
      this.cameraX += (Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.28)) - this.cameraX) * 0.16;
      if (p.x > this.sceneWidth - 20) this.advanceScene();
      return;
     } else if (cat === "shooter" || cat === "avoid") {
      if (jumpDown || this.touchState.up) p.vy = -speed;
      else if (this.keys["ArrowDown"] || this.keys["KeyS"] || this.touchState.down) p.vy = speed;
      else p.vy *= 0.85;
      p.rot = p.vy * 3.5;
      if (p.neonShip && Math.random() < 0.75) {
        this.particles.push({
          x: p.x - this.facing * (p.w * 0.55),
          y: p.y + (Math.random() * 10 - 5),
          vx: -this.facing * (2.5 + Math.random() * 2.5),
          vy: (Math.random() - 0.5) * 1.4,
          grav: 0,
          life: 16 + Math.random() * 10,
          color: "#00ff66",
          size: 4 + Math.random() * 3
        });
      }
    } else {
      const gSign = p.gravDir || 1;
      const ghostComp = (p.components || []).find(c => c.type === "ghost_jump");
      if (ghostComp) {
        if (ghostComp.activateOnRelease) {
          if (!jumpDown && this.jumpPressedPrev) this.triggerGhostJump(ghostComp);
        } else if ((jumpDown && !this.jumpPressedPrev) || (jumpDown && ghostComp.continuousJump && p.grounded)) {
          this.triggerGhostJump(ghostComp);
        }
      } else {
        const baseJumps = parseInt(p.jumpCount, 10) || 1;
        const maxJumps = this.activePower === "double_jump" ? Math.max(2, baseJumps + 1) : baseJumps;
        if (p.grounded && (p.vy * gSign) >= 0) {
          this.jumpsLeft = maxJumps;
        }
        if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
          p.vy = -p.jumpForce * gSign;
          p.grounded = false;
          this.jumpsLeft--;
          if (!this.playEntityStateAudio(p, "jump", false)) {
            BBSound.play("jump");
          }
          const isAir = this.jumpsLeft < maxJumps - 1;
          this.spawnParticles(p.x, p.y + (p.h / 2) * gSign, isAir ? "#00e5ff" : "#ffffff", isAir ? 14 : 6);
        }
      }
    }
    this.jumpPressedPrev = jumpDown;

    // Tiro simples ou Tiro Triplo (Triple Shot Power-Up)
    const now = performance.now();
    const isShooting = Boolean(
      (shootKey && (this.keys[shootKey] || this.keys[shootKey.toUpperCase()])) ||
      this.keys["KeyZ"] ||
      this.keys["Z"] ||
      this.keys["KeyX"] ||
      this.keys["X"] ||
      this.keys["ControlLeft"] ||
      this.keys["ControlRight"] ||
      this.touchState.shoot ||
      this._shootBuffered
    );
    const fireCooldown = Number(p._equippedWeaponRate) || 260;
    const hasAmmoToShoot = !p._hasWeapon || p._weaponMaxAmmo === 0 || (p._weaponAmmo || 0) > 0;
    if (!p.disableShoot && isShooting && !hasAmmoToShoot && now - this.lastShot > 350) {
      this._shootBuffered = false;
      this.touchState.shoot = false;
      this.lastShot = now;
      BBSound.play("hit");
    } else if (!p.disableShoot && isShooting && hasAmmoToShoot && now - this.lastShot > fireCooldown) {
      this._shootBuffered = false;
      this.touchState.shoot = false;
      this.lastShot = now; this.attackTimer = 14;
      if (p._hasWeapon && p._weaponMaxAmmo > 0) {
        p._weaponAmmo = Math.max(0, (p._weaponAmmo || 0) - 1);
      }
      if (!this.playEntityStateAudio(p, "attack", false)) {
        BBSound.play("shoot");
      }
      const offX = (p.bulletOffsetX !== undefined && p.bulletOffsetX !== "" && !isNaN(Number(p.bulletOffsetX)))
        ? Number(p.bulletOffsetX)
        : (p.w / 2 + 8);
      const offY = (p.bulletOffsetY !== undefined && p.bulletOffsetY !== "" && !isNaN(Number(p.bulletOffsetY)))
        ? Number(p.bulletOffsetY)
        : 0;
      const bSpd = Number(p.bulletSpeed) || 10;
      const bCol = p.bulletColor || "#ff6b00";
      let shootAng = this.facing === -1 ? Math.PI : 0;
      const useFreeAng = Boolean((p._hasWeapon && this.aimActive) || p._manualRotated);
      if (p._manualRotated) {
        this.facing = 1;
        shootAng = ((p.rot || 0) * Math.PI) / 180;
        p._weaponAngle = shootAng;
      } else if (p._hasWeapon && this.aimActive) {
        const worldAimX = this.aimX + this.cameraX;
        const worldAimY = this.aimY + this.cameraY;
        shootAng = Math.atan2(worldAimY - Number(p.y), worldAimX - Number(p.x));
        this.facing = Math.cos(shootAng) >= 0 ? 1 : -1;
        p._weaponAngle = shootAng;
      }

      const flipY = Math.cos(shootAng) < 0 ? -1 : 1;
      const localX = useFreeAng ? Math.abs(offX) : (this.facing * offX);
      const localY = offY * flipY;
      const bx = useFreeAng
        ? Number(p.x) + Math.cos(shootAng) * localX - Math.sin(shootAng) * localY
        : Number(p.x) + localX;
      const by = useFreeAng
        ? Number(p.y) + Math.sin(shootAng) * localX + Math.cos(shootAng) * localY
        : Number(p.y) + offY;

      const pellets = Math.max(1, Number(p._weaponPellets) || 1);
      const wSpread = Number(p._weaponSpread) || 0.03;
      const totalShots = this.activePower === "triple_shot" ? pellets + 2 : pellets;
      for (let s = 0; s < totalShots; s++) {
        const offsetAng = totalShots === 1
          ? (Math.random() - 0.5) * wSpread
          : ((s / (totalShots - 1)) - 0.5) * Math.max(0.24, wSpread);
        const finalAng = shootAng + offsetAng;
        this.bullets.push({
          x: bx, y: by,
          w: Number(p.bulletW) || 14,
          h: Number(p.bulletH) || 10,
          vx: Math.cos(finalAng) * bSpd,
          vy: Math.sin(finalAng) * bSpd,
          color: bCol,
          sprite: p.bulletSprite || null
        });
      }
    }
    if (this.attackTimer > 0) this.attackTimer--;

    if (this.attackTimer > 0) p.animState = "attack";
    else if (!p.grounded) p.animState = "jump";
    else if (Math.abs(p.vx) > 0.6) p.animState = isRunning ? "run" : "walk";
    else p.animState = "idle";

    if (p.grounded && (p.animState === "walk" || p.animState === "run")) {
      this.playEntityStateAudio(p, p.animState, true);
    } else {
      this.stopEntityLoopAudio(p);
    }

    for (const ent of this.entities) {
      if (ent === p || ent.collected) continue;

      if (ent.type === "platform" && ent.falling) {
        if (ent.fallTimer > 0 && !ent.isFallingNow) {
          ent.fallTimer--;
          if (ent.fallTimer === 0) ent.isFallingNow = true;
        }
        if (ent.isFallingNow) {
          ent.vy += 0.45; ent.y += ent.vy;
          if (ent.y > 520) ent.collected = true;
          continue;
        }
      }

      const isPhysEntity = ent.type === "physics_object" || ent.usePhysics === true || ent.isRemotePlayer === true || ent.type === "enemy_robo" || ent.isRivalRobo === true;
      if (!isPhysEntity) {
        if (ent.vx !== 0) {
          ent.x += ent.vx * world.timeWarp;
          if (Math.abs(ent.x - ent.startX) > 130) ent.vx *= -1;
        }
        if (ent.vy !== 0) {
          ent.y += ent.vy * world.timeWarp;
          if (Math.abs(ent.y - ent.startY) > 90) ent.vy *= -1;
        }
      }

      if (ent.type === "enemy") {
        if (ent.chasePlayer) {
          const dx = p.x - ent.x;
          const dy = p.y - ent.y;
          const dist = Math.hypot(dx, dy);
          const cSpd = (ent.chaseSpeed || 2.2) * world.timeWarp;
          if (dist > 4 && dist < 650) {
            const dirX = dx >= 0 ? 1 : -1;
            ent._facing = dirX;
            ent.x += (dx / dist) * cSpd;

            if (world.gravityY === 0 || cat === "shooter" || cat === "avoid") {
              ent.y += (dy / dist) * cSpd;
            } else {
              // Ativa física/gravidade automática para o perseguidor poder saltar obstáculos
              ent.usePhysics = true;
              const jumpPower = Number(ent.jumpForce) || 11.5;
              const lookAhead = {
                x: ent.x + dirX * (ent.w * 0.65 + 14),
                y: ent.y,
                w: ent.w * 0.8,
                h: ent.h * 0.85
              };
              const hasObstacleAhead = this.entities.some(
                ob => ob !== ent && !ob.collected && (ob.type === "platform" || ob.isSolid === true || ob.type === "physics_object") && this.aabb(lookAhead, ob)
              );
              const playerAbove = (p.y + p.h / 2) < (ent.y - 18) && Math.abs(dx) < 160;
              if (ent.grounded && (hasObstacleAhead || playerAbove)) {
                ent.vy = -jumpPower;
                ent.grounded = false;
                this.playEntityStateAudio(ent, "jump", false);
              }
            }
            ent.animState = !ent.grounded ? "jump" : "walk";
          } else {
            ent.animState = "idle";
          }
        } else {
          ent.animState = (Math.abs(ent.vx) > 0.1 || Math.abs(ent.vy) > 0.1) ? "walk" : "idle";
        }

        if (ent.animState === "walk") {
          this.playEntityStateAudio(ent, "walk", true);
        } else {
          this.stopEntityLoopAudio(ent);
        }
        const aim360 = Boolean(ent.chasePlayer && ent._hasWeapon);
        if (aim360) {
          ent._aimAngle = Math.atan2(p.y - ent.y, p.x - ent.x);
          ent._facing = Math.cos(ent._aimAngle) >= 0 ? 1 : -1;
        }

        const enemyCanShoot = ent.shootsBack || (ent._hasWeapon && (ent._weaponMaxAmmo === 0 || (ent._weaponAmmo || 0) > 0));
        if (enemyCanShoot) {
          ent.shootTimer = (ent.shootTimer || 0) + 1;
          const interval = ent._hasWeapon ? Math.max(24, (Number(ent._weaponFireRate) || 24) * 2) : (ent.shootInterval || 110);
          if (ent.shootTimer >= interval) {
            ent.shootTimer = 0;
            if (ent._hasWeapon && ent._weaponMaxAmmo > 0) {
              ent._weaponAmmo = Math.max(0, (ent._weaponAmmo || 0) - 1);
            }
            this.playEntityStateAudio(ent, "attack", false);
            const dir = p.x < ent.x ? -1 : 1;
            ent._facing = dir;
            const baseAng = aim360 ? Math.atan2(p.y - ent.y, p.x - ent.x) : (dir === -1 ? Math.PI : 0);
            const distSpawn = ent.bulletOffsetX !== undefined ? Math.abs(ent.bulletOffsetX) : 20;
            const spawnX = aim360 ? ent.x + Math.cos(baseAng) * distSpawn : ent.x + distSpawn * dir;
            const spawnY = aim360 ? ent.y + Math.sin(baseAng) * distSpawn : ent.y + (ent.bulletOffsetY ?? 0);
            const eSpd = ent.bulletSpeed || 5.5;
            const ePellets = Math.max(1, Number(ent._weaponPellets) || 1);
            const eSpread = Number(ent._weaponSpread) || 0.04;
            for (let s = 0; s < ePellets; s++) {
              const angOff = ePellets === 1 ? 0 : ((s / (ePellets - 1)) - 0.5) * Math.max(0.24, eSpread);
              const finalAng = baseAng + angOff;
              this.enemyBullets.push({
                x: spawnX, y: spawnY,
                w: Number(ent.bulletW) || 12,
                h: Number(ent.bulletH) || 8,
                vx: Math.cos(finalAng) * eSpd,
                vy: Math.sin(finalAng) * eSpd,
                color: ent.bulletColor || "#ff4757",
                sprite: ent.bulletSprite || null
              });
            }
          }
        }
      }
    }

    this.updatePlayerComponents();
    if (!p._onPathId && !p._overrideGravity) {
      p.vy += world.gravityY * (p.gravDir || 1) * world.timeWarp;
    }
    p.x += p.vx; p.y += p.vy;
    if (p.x < p.w / 2) p.x = p.w / 2;
    p.grounded = false;

    for (const ent of this.entities) {
      if (ent === p || ent.collected) continue;
      if (ent.type === "decoration" && !ent.isSolid && !(p.components || []).some(c => c.event === "collision")) continue;

      if (this.aabb(p, ent)) {
        this.handlePlayerComponentCollision(ent);
        const isSolidBlock = (ent.type === "platform" && ent.isSolid !== false && !ent.usePhysics) || (ent.type === "decoration" && ent.isSolid === true && !ent.usePhysics);
        if (isSolidBlock) {
          const gSign = p.gravDir || 1;
          if (ent.oneWay) {
            const prevBottom = (p.y - p.vy) + p.h / 2;
            const platTop = ent.y - ent.h / 2;
            if (p.vy >= 0 && prevBottom <= platTop + 12) {
              p.y = platTop - p.h / 2;
              p.vy = -p.vy * world.bounce;
              p.grounded = true;
              const baseJumps = p.jumpCount || 1;
              this.jumpsLeft = this.activePower === "double_jump" ? Math.max(2, baseJumps + 1) : baseJumps;
              p.x += ent.vx || 0;
              if (ent.falling && ent.fallTimer === 0 && !ent.isFallingNow) ent.fallTimer = 22;
            }
          } else {
            const dx = p.x - ent.x;
            const dy = p.y - ent.y;
            const ox = (p.w + ent.w) / 2 - Math.abs(dx);
            const oy = (p.h + ent.h) / 2 - Math.abs(dy);
            if (oy <= ox) {
              if (dy <= 0 && p.vy >= 0) {
                p.y = ent.y - ent.h / 2 - p.h / 2;
                p.vy = -p.vy * world.bounce;
                if (gSign === 1) {
                  p.grounded = true;
                  const baseJumps = p.jumpCount || 1;
                  this.jumpsLeft = this.activePower === "double_jump" ? Math.max(2, baseJumps + 1) : baseJumps;
                }
                p.x += ent.vx || 0;
                if (ent.falling && ent.fallTimer === 0 && !ent.isFallingNow) ent.fallTimer = 22;
              } else if (dy > 0 && p.vy < 0) {
                p.y = ent.y + ent.h / 2 + p.h / 2;
                p.vy = -p.vy * world.bounce;
                if (gSign === -1) {
                  p.grounded = true;
                  const baseJumps = p.jumpCount || 1;
                  this.jumpsLeft = this.activePower === "double_jump" ? Math.max(2, baseJumps + 1) : baseJumps;
                }
                p.x += ent.vx || 0;
              }
            } else {
              p.x = ent.x + (dx >= 0 ? 1 : -1) * ((p.w + ent.w) / 2);
              p.vx = 0;
            }
          }
        } else if (ent.type === "coin") {
          ent.collected = true;
          const gained = (ent.points || 10) * world.scoreMultiplier;
          this.score += gained;
          BB.setSavedCoins(BB.getSavedCoins() + gained);

          BBSound.play("coin");
          this.spawnParticles(ent.x, ent.y, "#f1c40f");
        } else if (ent.type === "powerup") {
          ent.collected = true;
          this.activePower = ent.powerType || "triple_shot";
          this.powerTimer = 600; // 10 segundos de power-up
          this.magnetRadius = ent.magnetRadius || 240;
          this.magnetSpeed = ent.magnetSpeed || 8.5;
          if (this.activePower === "double_jump") this.jumpsLeft = Math.max(2, (p.jumpCount || 1) + 1);
          BBSound.play("powerup");
          this.spawnParticles(ent.x, ent.y, "#00e5ff", 20);
        } else if (ent.type === "checkpoint" && !ent.activated) {
          ent.activated = true; ent.color = "#2ecc71";
          this.spawnX = ent.x; this.spawnY = ent.y - 20;
          BBSound.play("coin");
          this.spawnParticles(ent.x, ent.y, "#2ecc71", 16);
        } else if (ent.type === "enemy") {
          if (ent.isCoopAlly || ent.isRemotePlayer) {
            // Jogador 2 aliado no modo Co-Op / Race não causa dano ao Jogador 1
          } else if (this.activePower === "invincible") {
            ent.collected = true;
            this.score += 50 * world.scoreMultiplier;
            this.triggerShake(6, 12);
            BBSound.play("hit");
            this.spawnParticles(ent.x, ent.y, "#e74c3c", 18);
          } else {
            this.killPlayer();
          }
        } else if (ent.type === "transform") {
          p.vy = -p.jumpForce * 1.35; BBSound.play("jump");
        } else if (ent.type === "menu_jump" && !ent._mjTriggered) {
          ent._mjTriggered = true;
          this.triggerMenuJump(ent); return;
        } else if (ent.type === "portal") {
          this.triggerPortal(ent); return;
        }
      }
    }

    const vpW = BB.getViewportSize().w;
    const targetCam = Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.4));
    this.cameraX += (targetCam - this.cameraX) * 0.14;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx; b.y += (b.vy || 0);
      if (b.x < this.cameraX - 40 || b.x > this.cameraX + 840 || b.y < -60 || b.y > 900) { this.bullets.splice(i, 1); continue; }
      let hitWall = false;
      for (const wall of this.entities) {
        if (!wall.collected && (wall.type === "platform" || wall.type === "decoration") && wall.shape !== "none" && this.aabb(b, wall)) {
          this.spawnParticles(b.x, b.y, b.color || "#ffd166", 7);
          this.bullets.splice(i, 1);
          hitWall = true;
          break;
        }
      }
      if (hitWall) continue;
      for (const ent of this.entities) {
        if (ent.type === "enemy" && !ent.collected && !ent.isCoopAlly && this.aabb(b, ent)) {
          ent.collected = true;
          const pts = 50 * world.scoreMultiplier;
          this.score += pts;

          this.stopEntityLoopAudio(ent);
          this.triggerShake(6, 12);
          if (!this.playEntityStateAudio(ent, "die", false)) {
            BBSound.play("hit");
          }
          this.spawnParticles(ent.x, ent.y, "#e74c3c", 18);
          this.bullets.splice(i, 1); break;
        }
      }
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i]; eb.x += eb.vx; eb.y += (eb.vy || 0);
      if (eb.x < this.cameraX - 40 || eb.x > this.cameraX + 840 || eb.y < -60 || eb.y > 900) { this.enemyBullets.splice(i, 1); continue; }
      let hitWall = false;
      for (const wall of this.entities) {
        if (!wall.collected && (wall.type === "platform" || wall.type === "decoration") && wall.shape !== "none" && this.aabb(eb, wall)) {
          this.spawnParticles(eb.x, eb.y, eb.color || "#ff4757", 7);
          this.enemyBullets.splice(i, 1);
          hitWall = true;
          break;
        }
      }
      if (hitWall) continue;
      if (this.aabb(eb, p)) { this.enemyBullets.splice(i, 1); this.killPlayer(); }
    }

    if (p.x > this.sceneWidth - 20) this.advanceScene();
    if (p.y > 490 || ((p.gravDir || 1) === -1 && p.y < -60)) this.killPlayer();
  },

  processUniversalEntities(p, world, isTopDown = false) {
    for (const ent of this.entities) {
      if (ent === p || ent.collected || ent.type === "decoration" || ent.type === "pop_lock" || ent.isPopLock) continue;

      if (ent.vx) {
        ent.x += ent.vx * world.timeWarp;
        if (Math.abs(ent.x - ent.startX) > 130) ent.vx *= -1;
      }
      if (ent.vy) {
        ent.y += ent.vy * world.timeWarp;
        if (Math.abs(ent.y - ent.startY) > 90) ent.vy *= -1;
      }

      if (ent.type === "enemy") {
        if (ent.isArenaDrone || ent.chasePlayer) {
          const spd = (ent.chaseSpeed || 1.55) * world.timeWarp;
          const ang = Math.atan2(p.y - ent.y, p.x - ent.x);
          ent.x += Math.cos(ang) * spd;
          if (isTopDown || world.gravityY === 0) ent.y += Math.sin(ang) * spd;
          if (ent.isArenaDrone) ent.rot = (ang * 180) / Math.PI + 90;
        }
        if (ent.shootsBack) {
          ent.shootTimer = (ent.shootTimer || 0) + 1;
          if (ent.shootTimer >= (ent.shootInterval || 110)) {
            ent.shootTimer = 0;
            const eOffX = ent.bulletOffsetX ?? 0;
            const eOffY = ent.bulletOffsetY ?? 0;
            const sx = ent.x + eOffX, sy = ent.y + eOffY;
            const ang = Math.atan2(p.y - sy, p.x - sx);
            const eSpd = ent.bulletSpeed || 5.5;
            this.enemyBullets.push({
              x: sx, y: sy,
              w: Number(ent.bulletW) || 12,
              h: Number(ent.bulletH) || 8,
              vx: Math.cos(ang) * eSpd,
              vy: Math.sin(ang) * eSpd,
              color: ent.bulletColor || "#ff4757",
              sprite: ent.bulletSprite || null
            });
          }
        }
      }

      if (this.aabb(p, ent)) {
        if (ent.type === "platform") {
          const dx = p.x - ent.x, dy = p.y - ent.y;
          const ox = (p.w + ent.w) / 2 - Math.abs(dx);
          const oy = (p.h + ent.h) / 2 - Math.abs(dy);
          if (ox < oy) p.x += dx > 0 ? ox : -ox;
          else p.y += dy > 0 ? oy : -oy;
        } else if (ent.type === "coin") {
          ent.collected = true;
          const gained = (ent.points || 10) * world.scoreMultiplier;
          this.score += gained; BB.setSavedCoins(BB.getSavedCoins() + gained);
          BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#f1c40f", 12);
        } else if (ent.type === "powerup") {
          ent.collected = true;
          this.activePower = ent.powerType || "triple_shot";
          this.powerTimer = 600;
          this.magnetRadius = ent.magnetRadius || 240;
          this.magnetSpeed = ent.magnetSpeed || 8.5;
          if (this.activePower === "double_jump") {
            p.jumpCount = Math.max(2, (parseInt(p.jumpCount, 10) || 1) + 1);
            this.jumpsLeft = p.jumpCount;
          }
          BBSound.play("powerup"); this.spawnParticles(ent.x, ent.y, "#00e5ff", 20);
        } else if (ent.type === "checkpoint" && !ent.activated) {
          ent.activated = true; ent.color = "#2ecc71";
          this.spawnX = ent.x; this.spawnY = ent.y - 20;
          BBSound.play("coin"); this.spawnParticles(ent.x, ent.y, "#2ecc71", 16);
        } else if (ent.type === "transform") {
          if (isTopDown || world.gravityY === 0) {
            p.boostFrames = 36;
          } else {
            p.vy = -p.jumpForce * 1.35;
          }
          BBSound.play("jump"); this.spawnParticles(ent.x, ent.y, "#f39c12", 14);
        } else if (ent.type === "menu_jump" && !ent._mjTriggered) {
          ent._mjTriggered = true;
          this.triggerMenuJump(ent); return;
        } else if (ent.type === "portal") {
          this.triggerPortal(ent); return;
        } else if (ent.type === "enemy") {
          if (this.activePower === "invincible") {
            ent.collected = true;
            this.score += 50 * world.scoreMultiplier;
            this.triggerShake(6, 12); BBSound.play("hit");
            this.spawnParticles(ent.x, ent.y, "#e74c3c", 18);
          } else {
            this.killPlayer();
          }
        }
      }
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      eb.x += eb.vx; eb.y += (eb.vy || 0);
      if (eb.x < this.cameraX - 40 || eb.x > this.cameraX + 840 || eb.y < -40 || eb.y > 840) {
        this.enemyBullets.splice(i, 1); continue;
      }
      if (this.aabb(eb, p)) { this.enemyBullets.splice(i, 1); this.killPlayer(); }
    }
  },

  checkPortalAndMenuJump() {
    if (!this.player || this.dieTimer > 0 || this.status !== "playing") return false;
    const p = this.player;
    for (const ent of this.entities) {
      if (ent === p || ent.collected) continue;
      if ((ent.type === "gravity_portal" || ent.isGravPortal) && this.aabb(p, ent)) {
        if (!ent._gpInside && (!ent.activated || ent.gravPortalOnce === false)) {
          ent._gpInside = true;
          if (ent.gravPortalOnce !== false) ent.activated = true;
          const gMode = ent.gravPortalMode || "flip";
          if (gMode === "up") p.gravDir = -1;
          else if (gMode === "down") p.gravDir = 1;
          else p.gravDir = -(p.gravDir || 1);
          p.grounded = false;
          BBSound.play("powerup");
          this.spawnParticles(ent.x, p.y, ent.color || "#00e5ff", 16);
        }
      } else if (ent.type === "gravity_portal" || ent.isGravPortal) {
        ent._gpInside = false;
      }
      if (ent.type === "menu_jump" && !ent._mjTriggered && this.aabb(p, ent)) {
        ent._mjTriggered = true;
        this.triggerMenuJump(ent);
        return true;
      }
      if (ent.type === "portal" && !ent._ptTriggered && this.aabb(p, ent)) {
        ent._ptTriggered = true;
        this.triggerPortal(ent);
        return true;
      }
    }
    return false;
  },

  triggerMenuJump(ent) {
    BBSound.play("powerup");
    if (ent.pauseCurrentWorld) {
      if (!this._frozenWorldStates) this._frozenWorldStates = {};
      this._frozenWorldStates[this.worldIdx || 0] = {
        sceneIdx: this.sceneIdx,
        entities: this.entities,
        cameraX: this.cameraX,
        cameraY: this.cameraY,
        spawnX: this.spawnX,
        spawnY: this.spawnY
      };
    }
    const fn = ent.menuJumpFunction || "default";
    if (fn === "default") this.score = 0;
    const useCp = fn === "start_checkpoint";
    if (ent.menuJumpTargetNodeId) {
      this.navigateToMindMapTarget(ent.menuJumpTargetNodeId, useCp);
    } else {
      this.advanceScene();
    }
  },

  triggerPortal(ent) {
    BBSound.play("coin");
    const act = (ent && ent.portalAction) || "next_scene";
    if (act === "mindmap_node" && ent.portalTargetNodeId) {
      this.navigateToMindMapTarget(ent.portalTargetNodeId, false);
    } else if (act === "win") {
      this.status = "win";
    } else {
      this.advanceScene();
    }
  },

  advanceScene() {
    const scList = this.getWorldScenesList(this.worldIdx || 0);
    if (!BB.soloMode && this.sceneIdx + 1 < scList.length) {
      this.sceneIdx++;
      this.bullets = [];
      this.enemyBullets = [];
      this.loadScene(this.sceneIdx, this.worldIdx || 0);
      if (BB.project.templateCat === "shooter360") {
        this.player.x = 400;
        this.player.y = 225;
        this.player.shipAngle = 0;
      } else if (BB.project.templateCat === "dogfight") {
        this.player.x = 225;
        this.player.y = 660;
      } else {
        this.player.x = 60;
      }
    } else {
      this.status = "win";
    }
  },

  processLogicNodes() {
    // Atualiza projéteis do Player em qualquer template (caso não tenham sido processados no loop principal)
    const specialGunCats = ["doodle_jump", "tower_drop", "wall_reverse", "fall_buttons", "fall_switch", "zigzag", "walljump", "isocubes", "orbit", "jetpack", "motocross", "mini_stages", "gravity_portal", "ring_wall", "switch_twitch", "pivot_duel"];
    if (specialGunCats.includes(BB.project.templateCat) && this.bullets && this.bullets.length) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx; b.y += (b.vy || 0);
        if (Math.abs(b.x - this.player.x) > 900 || Math.abs(b.y - this.player.y) > 900) {
          this.bullets.splice(i, 1); continue;
        }
        for (const ent of this.entities) {
          if (ent.type === "enemy" && !ent.collected && this.aabb(b, ent)) {
            ent.collected = true;
            this.score += 50 * (BB.project.world.scoreMultiplier || 1);
            BBSound.play("hit");
            this.spawnParticles(ent.x, ent.y, "#e74c3c", 16);
            this.bullets.splice(i, 1); break;
          }
        }
      }
    }

    const tps = this.entities.filter(e => e.type === "teleporter" && !e.collected);
    const emitters = this.entities.filter(e => e.type === "particle_emitter" && !e.collected);

    // 0. Coin Event Observer (Conta moedas na tela e redireciona quando chegarem a 0)
    const coinObservers = this.entities.filter(e => e.type === "coin_observer" && !e.collected);
    if (coinObservers.length > 0) {
      const remainingCoins = this.entities.filter(
        e => e.type === "coin" && !e.collected && !e.isHoop && !e.isBucket && !e.isLockBracket && !e.isBumper
      ).length;
      for (const obs of coinObservers) {
        obs._remainingCoins = remainingCoins;
        if (remainingCoins === 0) {
          obs._zeroTick = (obs._zeroTick || 0) + 1;
          const waitFrames = obs.coinDelayFrames !== undefined ? Number(obs.coinDelayFrames) : 18;
          if (obs._zeroTick >= waitFrames && !obs._triggered) {
            obs._triggered = true;
            BBSound.play("powerup");
            const act = obs.coinAction || "next_scene";
            if (act === "mindmap_node" && obs.coinTargetNodeId) {
              this.navigateToMindMapTarget(obs.coinTargetNodeId, false);
              return;
            } else if (act === "win") {
              this.status = "win";
              return;
            } else {
              this.advanceScene();
              return;
            }
          }
        } else {
          obs._zeroTick = 0;
        }
      }
    }

    // 0.5 Enemy Event Observer (Conta enemies na tela e redireciona quando chegarem a 0)
    const enemyObservers = this.entities.filter(e => e.type === "enemy_observer" && !e.collected);
    if (enemyObservers.length > 0) {
      const remainingEnemies = this.entities.filter(e => e.type === "enemy" && !e.collected).length;
      for (const obs of enemyObservers) {
        obs._remainingEnemies = remainingEnemies;
        if (remainingEnemies === 0) {
          obs._zeroTick = (obs._zeroTick || 0) + 1;
          const waitFrames = obs.enemyDelayFrames !== undefined ? Number(obs.enemyDelayFrames) : 18;
          if (obs._zeroTick >= waitFrames && !obs._triggered) {
            obs._triggered = true;
            BBSound.play("powerup");
            const act = obs.enemyAction || "next_scene";
            if (act === "mindmap_node" && obs.enemyTargetNodeId) {
              this.navigateToMindMapTarget(obs.enemyTargetNodeId, false);
              return;
            } else if (act === "win") {
              this.status = "win";
              return;
            } else {
              this.advanceScene();
              return;
            }
          }
        } else {
          obs._zeroTick = 0;
        }
      }
    }

    // 1. Emissores de Partículas Contínuos
    for (const em of emitters) {
      em._emitTick = (em._emitTick || 0) + 1;
      if (em._emitTick >= (em.emitRate || 4)) {
        em._emitTick = 0;
        const spreadRad = ((em.emitSpread || 360) * Math.PI) / 180;
        const baseRad = ((em.rot || 0) - 90) * Math.PI / 180;
        const ang = baseRad + (Math.random() - 0.5) * spreadRad;
        const spd = (0.5 + Math.random()) * (em.emitSpeed || 3.5);
        if (this.particles.length > 160) this.particles.shift();
        const emFrame = this.getEntityFrame(em);
        this.particles.push({
          x: em.x, y: em.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          grav: 0.08,
          life: 26 + Math.random() * 14,
          color: em.color || "#f39c12",
          size: emFrame ? Math.max(12, (em.emitSize || 4) * 4) : (em.emitSize || 4),
          sprite: emFrame || null
        });
      }
    }

    const travelers = this.entities.filter(
      e => !e.collected && (e.type === "character" || e.type === "enemy")
    );

    // 2. Teletransporte para Player e Enemies
    if (tps.length >= 2) {
      for (const actor of travelers) {
        if (actor._tpCooldown > 0) {
          actor._tpCooldown--;
          continue;
        }
        for (const tp of tps) {
          if (tp.tpRole === "out") continue;
          if (actor.type === "enemy" && tp.tpAffectEnemies === false) continue;

          if (this.aabb(actor, tp)) {
            const ch = tp.tpChannel || 1;
            const dest = tps.find(
              other => other !== tp && (other.tpChannel || 1) === ch && other.tpRole !== "in"
            );
            if (dest) {
              this.spawnParticles(actor.x, actor.y, tp.color || "#00e5ff", 14);
              actor.x = dest.x;
              actor.y = dest.y;
              if (actor.startX !== undefined) {
                actor.startX = dest.x;
                actor.startY = dest.y;
              }
              actor._tpCooldown = 36;
              this.spawnParticles(dest.x, dest.y, dest.color || "#00e5ff", 14);
              if (actor.type === "character") BBSound.play("powerup");
              break;
            }
          }
        }
      }
    }

    // 2.5 Path Logic (Conduz Player/Inimigos por todos os nós da trilha verde)
    const paths = this.entities.filter(e => e.type === "path" && !e.collected);
    for (const pt of paths) {
      const sr = pt.pathSearchRadius || 65;
      const pts = pt.pathPoints || [{ x: 140, y: 0 }];
      const mode = pt.pathPlayMode || "single";
      for (const actor of travelers) {
        if (pt.pathTarget === "character" && actor.type !== "character") continue;
        if (pt.pathTarget === "enemy" && actor.type !== "enemy") continue;
        if (actor._pathCooldown > 0) { actor._pathCooldown--; continue; }

        const dStart = Math.hypot(actor.x - pt.x, actor.y - pt.y);
        if (dStart <= sr && !actor._onPathId) {
          actor._onPathId = pt.id;
          actor._pathStep = 0;
          actor._pathDir = 1;
        }
        if (actor._onPathId === pt.id) {
          const wp = pts[actor._pathStep];
          if (!wp) {
            actor._onPathId = null;
            continue;
          }
          const destX = pt.x + wp.x, destY = pt.y + wp.y;
          const dx = destX - actor.x, dy = destY - actor.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 14) {
            actor._pathStep += (actor._pathDir || 1);
            if (actor._pathStep >= pts.length) {
              if (mode === "loop") {
                actor._pathStep = 0;
              } else if (mode === "pingpong") {
                actor._pathDir = -1;
                actor._pathStep = Math.max(0, pts.length - 2);
              } else {
                actor._onPathId = null;
                actor._pathCooldown = 35;
                if (pt.pathKeepVelocity === false) { actor.vx = 0; actor.vy = 0; }
              }
            } else if (actor._pathStep < 0) {
              actor._pathDir = 1;
              actor._pathStep = 0;
            }
          } else {
            const pSpd = Math.min(14, (pt.pathSpeed || 5) * 0.45);
            const force = Math.min(1, Math.max(0.2, (pt.pathAttraction || 50) / 50));
            const targetVx = (dx / dist) * pSpd;
            const targetVy = (dy / dist) * pSpd;
            actor.vx = (actor.vx || 0) * (1 - force) + targetVx * force;
            actor.vy = (actor.vy || 0) * (1 - force) + targetVy * force;
            actor.x += actor.vx;
            actor.y += actor.vy;
            actor.grounded = false;
            if (pt.pathImageDir) actor.rot = (Math.atan2(dy, dx) * 180) / Math.PI;
          }
        }
      }
    }

    // 2.6 Trail Effect (Registra rastro contínuo seguindo o alvo ou objeto pai conectado)
    const trails = this.entities.filter(e => e.type === "trail" && !e.collected);
    for (const tr of trails) {
      if (!tr._pts) tr._pts = [];
      let tx = tr.x, ty = tr.y;
      if (tr.parentId) {
        const par = this.entities.find(p => p.id === tr.parentId && !p.collected);
        if (par) { tx = par.x + (tr._relX || 0); ty = par.y + (tr._relY || 0); }
      } else if ((tr.trailTarget || "character") === "character" && this.player) {
        tx = this.player.x;
        ty = this.player.y;
      } else if (tr.trailTarget === "enemy") {
        const en = this.entities.find(e => e.type === "enemy" && !e.collected);
        if (en) { tx = en.x; ty = en.y; }
      }
      tr._pts.push({ x: tx, y: ty });
      const maxLen = tr.trailLength || 26;
      while (tr._pts.length > maxLen) tr._pts.shift();
    }

    // 2.60 Enemy Robô (IA inteligente que sobe/desce plataformas e caça o Player em qualquer template)
    const roboEnemies = this.entities.filter(e => (e.type === "enemy_robo" || e.isRivalRobo) && !e.collected);
    if (roboEnemies.length && this.player) {
      const p = this.player;
      const world = BB.project.world;
      for (const rb of roboEnemies) {
        if (rb.aiTimer === undefined) {
          rb.aiTimer = 0;
          rb.aiMode = "HUNT";
          rb.aiTarget = { x: p.x, y: p.y };
          rb.jumps = 0;
          rb.rivalScore = 0;
          rb.tagCooldown = 0;
          rb.vx = 0;
          rb.vy = 0;
        }

        rb.aiTimer--;
        if (rb.aiTimer <= 0) {
          rb.aiTimer = 22;
          let nearestCoin = null;
          let minCoinDist = 260;
          if (rb.roboCollectCoins !== false) {
            for (const c of this.entities) {
              if (c.type !== "coin" || c.collected) continue;
              const d = Math.hypot(c.x - rb.x, c.y - rb.y);
              if (d < minCoinDist) { minCoinDist = d; nearestCoin = c; }
            }
          }
          if (nearestCoin && Math.random() < 0.45) {
            rb.aiMode = "COIN";
            rb.aiTarget = { x: nearestCoin.x, y: nearestCoin.y };
          } else {
            rb.aiMode = "HUNT";
            rb.aiTarget = { x: p.x, y: p.y };
          }
        }
        const aiLvl = Number(rb.roboAiLevel ?? 3);
        const detectRange = aiLvl === 1 ? 160 : (aiLvl === 2 ? 320 : Infinity);
        const speedMult = aiLvl === 1 ? 0.65 : (aiLvl === 2 ? 0.82 : 1.0);
        const distToPlayer = Math.hypot(p.x - rb.x, p.y - rb.y);
        const playerDetected = distToPlayer <= detectRange;

        if (rb.aiMode === "HUNT") {
          if (playerDetected) {
            rb.aiTarget.x = p.x;
            rb.aiTarget.y = p.y;
          } else {
            // Patrulha curta quando o Player está fora do raio de visão nos níveis Fácil/Normal
            if (rb._patrolDir === undefined) rb._patrolDir = 1;
            if (Math.abs(rb.x - (rb.startX || rb.x)) > 110) rb._patrolDir *= -1;
            rb.aiTarget.x = rb.x + rb._patrolDir * 40;
            rb.aiTarget.y = rb.y;
          }
        }

        const dx = rb.aiTarget.x - rb.x;
        const dy = rb.aiTarget.y - rb.y;
        const rAccel = (Number(rb.roboAccel) || 0.85) * speedMult;

        if (Math.abs(dx) > 12) {
          rb.vx += dx > 0 ? rAccel : -rAccel;
          rb._facing = dx > 0 ? 1 : -1;
        }

        const jumpRb = () => {
          if (rb.grounded || (rb.jumps || 0) < 2) {
            rb.vy = -13.2;
            rb.grounded = false;
            rb.jumps = (rb.jumps || 0) + 1;
            BBSound.play("jump");
          }
        };

        const targetHigher = dy < -45;
        const stuckWall = Math.abs(rb.vx) < 0.3 && Math.abs(dx) > 30;
        if ((targetHigher || stuckWall) && rb.grounded) {
          jumpRb();
        } else if (targetHigher && rb.vy > 0 && (rb.jumps || 0) < 2 && dy < -90) {
          jumpRb();
        }

        // Física 100% idêntica ao applyPhysics() do outro projeto
        rb.vy += 0.58;
        rb.vx *= 0.84;
        rb.x += rb.vx;
        rb.y += rb.vy;

        if (rb.x < rb.w / 2) { rb.x = rb.w / 2; rb.vx = 0; }
        if (rb.x > this.sceneWidth - rb.w / 2) { rb.x = this.sceneWidth - rb.w / 2; rb.vx = 0; }

        rb.grounded = false;
        for (const plat of this.entities) {
          if (plat === rb || plat === p || plat.collected) continue;
          if (plat.type === "platform" && plat.isSolid !== false) {
            const pLeft = plat.x - plat.w / 2;
            const pRight = plat.x + plat.w / 2;
            const pTop = plat.y - plat.h / 2;
            const pBot = plat.y + plat.h / 2;
            const feetNow = rb.y + rb.h / 2;
            const feetPrev = feetNow - rb.vy;

            const falling = rb.vy >= 0;
            const wasAbove = feetPrev <= pTop + 6;
            const insideX = (rb.x + rb.w / 2) > pLeft && (rb.x - rb.w / 2) < pRight;
            const insideY = feetNow >= pTop && feetNow <= pBot + rb.vy;

            if (falling && wasAbove && insideX && insideY) {
              rb.y = pTop - rb.h / 2;
              rb.vy = 0;
              rb.grounded = true;
              rb.jumps = 0;
            }
          } else if (rb.roboCollectCoins !== false && plat.type === "coin" && this.aabb(rb, plat)) {
            plat.collected = true;
            rb.rivalScore = (rb.rivalScore || 0) + (plat.points || 10);
            BBSound.play("coin");
            this.spawnParticles(plat.x, plat.y, "#ffd54f", 10);
          }
        }

        if (rb.y > 490) {
          rb.x = Math.max(80, p.x - 160);
          rb.y = 220;
          rb.vx = 0; rb.vy = 0; rb.jumps = 0;
        }

        const rbCanShoot = playerDetected && (rb.shootsBack || (rb._hasWeapon && (rb._weaponMaxAmmo === 0 || (rb._weaponAmmo || 0) > 0)));
        if (rbCanShoot) {
          rb.shootTimer = (rb.shootTimer || 0) + 1;
          const aiRateMult = aiLvl === 1 ? 1.5 : (aiLvl === 2 ? 1.2 : 1.0);
          const baseInterval = rb._hasWeapon ? Math.max(24, (Number(rb._weaponFireRate) || 24) * 2) : (rb.shootInterval || 110);
          const interval = Math.round(baseInterval * aiRateMult);
          if (rb.shootTimer >= interval) {
            rb.shootTimer = 0;
            if (rb._hasWeapon && rb._weaponMaxAmmo > 0) {
              rb._weaponAmmo = Math.max(0, (rb._weaponAmmo || 0) - 1);
            }
            this.playEntityStateAudio(rb, "attack", false);
            const dir = p.x < rb.x ? -1 : 1;
            rb._facing = dir;
            const offX = rb.bulletOffsetX !== undefined ? Number(rb.bulletOffsetX) : 20;
            const spawnX = rb.x + Math.abs(offX) * dir;
            const spawnY = rb.y + (Number(rb.bulletOffsetY) || 0);
            const eSpd = Number(rb.bulletSpeed) || 10;
            const ePellets = Math.max(1, Number(rb._weaponPellets) || 1);
            const eSpread = Number(rb._weaponSpread) || 0.04;
            const baseAng = dir === -1 ? Math.PI : 0;

            for (let s = 0; s < ePellets; s++) {
              const angOff = ePellets === 1 ? 0 : ((s / (ePellets - 1)) - 0.5) * Math.max(0.24, eSpread);
              const finalAng = baseAng + angOff;
              this.enemyBullets.push({
                x: spawnX,
                y: spawnY,
                w: Number(rb.bulletW) || 12,
                h: Number(rb.bulletH) || 8,
                vx: Math.cos(finalAng) * eSpd,
                vy: Math.sin(finalAng) * eSpd,
                color: rb.bulletColor || "#ff4757",
                sprite: rb.bulletSprite || null
              });
            }
          }
        }

        // Tiros do Player atingem o Enemy Robô
        for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
          if (this.aabb(this.bullets[bi], rb)) {
            this.bullets.splice(bi, 1);
            rb.collected = true;
            this.score += 50 * world.scoreMultiplier;
            BBSound.play("hit");
            this.triggerShake(6, 12);
            this.spawnParticles(rb.x, rb.y, rb.color || "#ff3b6b", 20);
            break;
          }
        }

        // Colisão com o Player (Toque Mortal ou Caçada com Knockback)
        if (!rb.collected) {
          if (rb.tagCooldown > 0) rb.tagCooldown--;
          if (this.aabb(p, rb) && rb.tagCooldown === 0) {
            if (rb.roboLethalTouch) {
              this.killPlayer();
            } else {
              rb.tagCooldown = 45;
              const pBonus = p.y < rb.y - 8 ? 5 : 0;
              const rBonus = rb.y < p.y - 8 ? 5 : 0;
              if (Math.abs(p.vx || 0) + pBonus >= Math.abs(rb.vx || 0) + rBonus) {
                this.score += 25 * world.scoreMultiplier;
                rb.vy = -8;
                rb.vx = (rb.x >= p.x ? 1 : -1) * 12;
                BBSound.play("hit");
                this.triggerShake(5, 10);
                this.spawnParticles(rb.x, rb.y, "#00e5ff", 18);
              } else {
                rb.rivalScore = (rb.rivalScore || 0) + 25;
                p.vy = -8;
                p.vx = (p.x >= rb.x ? 1 : -1) * 12;
                BBSound.play("hit");
                this.triggerShake(5, 10);
                this.spawnParticles(p.x, p.y, "#ff3b6b", 18);
              }
            }
          }
        }
      }
    }

    // 2.62 Lock Star Object (Círculo giratório utilizável em qualquer template ou cena)
    const popLocks = this.entities.filter(e => (e.type === "pop_lock" || e.isPopLock) && !e.collected && e !== this.player);
    if (popLocks.length) {
      const jumpKey = document.getElementById("ctrl-jump")?.value || "Space";
      const shootKey = document.getElementById("ctrl-shoot")?.value || "KeyZ";
      const tapDown = Boolean(this.keys[jumpKey] || this.keys[shootKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump || this.touchState.shoot);
      const world = BB.project.world;

      for (const lk of popLocks) {
        lk.lockAngle = (lk.lockAngle || 0) + 0.055 * (lk.lockDir || 1) * world.timeWarp;
        if (tapDown && !lk._prevTap) {
          const diff = Math.abs(Math.atan2(Math.sin(lk.lockAngle - (lk.targetAngle || 0.6)), Math.cos(lk.lockAngle - (lk.targetAngle || 0.6))));
          if (diff < 0.34) {
            const gained = (lk.points || 1) * world.scoreMultiplier;
            this.score += gained;
            BB.setSavedCoins(BB.getSavedCoins() + gained);
            lk.lockDir = -(lk.lockDir || 1);
            lk.targetAngle = lk.lockAngle + lk.lockDir * (1.2 + Math.random() * 2.2);
            BBSound.play("coin");
            this.spawnParticles(lk.x + Math.cos(lk.lockAngle) * 105, lk.y + Math.sin(lk.lockAngle) * 105, "#ffffff", 16);
          } else {
            this.killPlayer();
          }
        }
        lk._prevTap = tapDown;
      }
    }

    // 2.64 Basketball Hoop Object (Cesta utilizável em qualquer template)
    const hoops = this.entities.filter(e => (e.type === "basketball" || e.isHoop) && !e.collected && BB.project.templateCat !== "basketball");
    if (hoops.length) {
      const world = BB.project.world;
      for (const hp of hoops) {
        const hRange = Number(hp.hoopRange) || 80;
        if (hp.velY) {
          hp.y += hp.velY * world.timeWarp;
          if (Math.abs(hp.y - (hp.startY || hp.y)) > hRange) hp.velY *= -1;
        }
        for (const b of this.bullets) {
          if (!b._scoredHoop && Math.abs(b.x - hp.x) < hp.w * 0.45 && Math.abs(b.y - hp.y) < hp.h * 0.7) {
            b._scoredHoop = true;
            const gained = (hp.points || 25) * world.scoreMultiplier;
            this.score += gained;
            BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin");
            this.triggerShake(5, 10);
            this.spawnParticles(hp.x, hp.y, hp.color || "#39ff14", 18);
          }
        }
      }
    }

    // 2.65 Rush Ball Object (Garra móvel utilizável em qualquer template)
    const lockBrackets = this.entities.filter(e => (e.type === "rush_ball" || e.type === "lock_star" || e.isLockBracket) && !e.collected && BB.project.templateCat !== "lock_star");
    if (lockBrackets.length && this.player) {
      const p = this.player;
      const world = BB.project.world;
      for (const br of lockBrackets) {
        const range = Number(br.lockRange) || 140;
        const minX = (br.startX || br.x) - range;
        const maxX = (br.startX || br.x) + range;
        br.x += (br.velX || 3.4) * world.timeWarp;
        if (br.x < minX) { br.x = minX; br.velX = Math.abs(br.velX || 3.4); }
        if (br.x > maxX) { br.x = maxX; br.velX = -Math.abs(br.velX || 3.4); }

        if (Math.abs(p.y - (br.y + 12)) < (br.h * 0.45)) {
          const dx = Math.abs(p.x - br.x);
          if (dx <= br.w * 0.25 && !br._lockedCooldown) {
            br._lockedCooldown = 25;
            const gained = (br.points || 1) * world.scoreMultiplier;
            this.score += gained;
            BB.setSavedCoins(BB.getSavedCoins() + gained);
            BBSound.play("coin");
            this.triggerShake(4, 8);
            this.spawnParticles(br.x, br.y + 10, "#ffffff", 16);
          } else if (dx <= br.w * 0.55 && !br._lockedCooldown) {
            this.killPlayer();
          }
        }
        if (br._lockedCooldown > 0) br._lockedCooldown--;
      }
    }

    // 2.7 Magnet Coin (Atrai moedas próximas para o Player enquanto o ímã estiver ativo)
    if (this.activePower === "magnet_coin" && this.powerTimer > 0 && this.player) {
      const mRad = this.magnetRadius || 240;
      const mSpd = (this.magnetSpeed || 8.5) * (BB.project.world.timeWarp || 1);
      for (const coin of this.entities) {
        if (coin.type !== "coin" || coin.collected || coin.isHoop || coin.isBucket || coin.isLockBracket || coin.isBumper) continue;
        const dx = this.player.x - coin.x;
        const dy = this.player.y - coin.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2 && dist <= mRad) {
          coin.x += (dx / dist) * mSpd;
          coin.y += (dy / dist) * mSpd;
        }
      }
    }

    const verletIds = new Set();
    (this.ropeLinks || []).forEach(l => {
      if (l.active) { verletIds.add(l.from); verletIds.add(l.to); }
    });

    // 2.8 Physics para Objects, Decoration, Platform e Enemy (ignora nós ativos na corda Verlet)
    const activeBridgeLinks = (this.bridgeLinks || []).map(l => {
      if (l.dx === undefined) {
        const a = this.entities.find(e => e.id === l.from);
        const b = this.entities.find(e => e.id === l.to);
        l.dx = a && b ? (b.startX - a.startX) : 0;
        l.dy = a && b ? (b.startY - a.startY) : 0;
      }
      return l;
    });
    const isLinkedNode = o => Boolean(o.isBridgeLink) || activeBridgeLinks.some(l => l.from === o.id || l.to === o.id);
    const getBridgeDegree = o => activeBridgeLinks.filter(l => l.from === o.id || l.to === o.id).length;

    const physObjs = this.entities.filter(
      e => !e.collected && !e.isRemotePlayer && !verletIds.has(e.id) && (
        e.type === "physics_object" ||
        ((e.type === "decoration" || e.type === "platform" || e.type === "enemy") && e.usePhysics === true) ||
        isLinkedNode(e)
      )
    );
    const worldCfg = BB.project.world;

    for (const obj of physObjs) {
      if (obj._angVel === undefined) obj._angVel = 0;
      const linked = isLinkedNode(obj);
      const hasPhys = obj.usePhysics !== false;
      const canPush = obj.type !== "enemy" && obj.isPushable !== false;
      const mass = Math.max(0.2, Number(obj.objMass) || 1.2);
      // Âncora fixa: qualquer ponta da ponte (apenas 1 conexão) OU qualquer bloco com Physics desmarcado
      const isBridgeAnchor = linked && (!hasPhys || getBridgeDegree(obj) <= 1);

      if (isBridgeAnchor) {
        obj.vx = 0;
        obj.vy = 0;
        obj.x = obj.startX;
        obj.y = obj.startY;
        obj.grounded = true;
      } else {
        // 1. Gravidade individual (objGravity) + World Gravity Y
        if (hasPhys) {
          const objGravScale = Number(obj.objGravity ?? 1.0);
          obj.vy = (obj.vy || 0) + worldCfg.gravityY * objGravScale * worldCfg.timeWarp;
        } else {
          obj.vy = 0;
        }

        obj.vx = (obj.vx || 0) * worldCfg.friction;
        obj.x += obj.vx;
        obj.y += obj.vy;
        obj.grounded = false;

        // 2. Colisão com Plataformas, Decorações Sólidas e Objetos Sólidos
        for (const plat of this.entities) {
          if (plat === obj || plat.collected) continue;
          const isSolidSurface =
            (plat.type === "platform" && plat.isSolid !== false) ||
            (plat.type === "physics_object" && plat.isSolid !== false) ||
            (plat.type === "decoration" && (plat.isSolid === true || plat.usePhysics === true));
          if (!isSolidSurface) continue;
          if (linked && isLinkedNode(plat)) continue;

          if (this.aabb(obj, plat)) {
            const horizOverlap = Math.min(obj.x + obj.w / 2, plat.x + plat.w / 2) - Math.max(obj.x - obj.w / 2, plat.x - plat.w / 2);
            const vertOverlap = Math.min(obj.y + obj.h / 2, plat.y + plat.h / 2) - Math.max(obj.y - obj.h / 2, plat.y - plat.h / 2);

            if (!linked && (horizOverlap < vertOverlap || horizOverlap < obj.w * 0.45)) {
              // Parede sólida lateral -> bloqueia Enemy e Physics Object sem atravessar
              if (obj.x < plat.x) obj.x = plat.x - (plat.w + obj.w) / 2;
              else obj.x = plat.x + (plat.w + obj.w) / 2;
              obj.vx = 0;
              if (canPush) obj._angVel += (obj.x < plat.x ? -1 : 1) * 0.8;
            } else if (obj.vy >= 0 && (obj.y - obj.vy) <= (plat.y - plat.h / 2 - obj.h / 2 + 14)) {
              // Só aplica impacto/bounce se no frame anterior a caixa estava ACIMA do topo da plataforma
              const impactVy = obj.vy;
              obj.y = plat.y - plat.h / 2 - obj.h / 2;
              const bounceFactor = Number(obj.objBounce ?? (obj.type === "physics_object" ? 0.45 : 0.25));
              if (bounceFactor > 0 && impactVy > 3.2) {
                obj.vy = -impactVy * bounceFactor;
                if (canPush) obj._angVel += (Math.random() - 0.5) * 1.4;
              } else {
                obj.vy = 0;
                obj.grounded = true;
              }
              obj.x += plat.vx || 0;
            }
          }
        }
      }

      // 3. Interação com o Player (Subir em cima ou Empurrar com Peso/Massa)
      if (obj.type !== "enemy" && this.player && this.aabb(this.player, obj)) {
        const p = this.player;
        const overlapTop = (p.y + p.h / 2) - (obj.y - obj.h / 2);
        if (p.vy >= 0 && overlapTop <= 24) {
          p.y = obj.y - obj.h / 2 - p.h / 2;
          p.vy = 0;
          p.grounded = true;
          this.jumpsLeft = parseInt(p.jumpCount, 10) || 1;
          if (linked && !isBridgeAnchor) {
            obj.vy += 1.45;
            obj.y += 1.2;
          } else if (canPush && !linked) {
            const offCenter = (p.x - obj.x) / (obj.w / 2);
            obj._angVel += offCenter * 1.1;
          }
        } else if (canPush && !linked) {
          const pushDir = obj.x >= p.x ? 1 : -1;
          const pushForce = Math.max(1.4, Math.abs(p.vx || 3.5)) / mass;
          obj.vx = pushDir * pushForce;
          obj.x += obj.vx;
          p.x = obj.x - pushDir * ((obj.w + p.w) / 2);
          obj._angVel += pushDir * (1.8 / mass);
        } else if (!linked) {
          const dir = p.x < obj.x ? -1 : 1;
          p.x = obj.x + dir * ((obj.w + p.w) / 2);
          p.vx = 0;
        }
      }

      // 4. Rolamento contínuo para Circle ou Retorno elástico (Sway) para Polygon
      if (!linked) {
        if (obj.shape === "circle") {
          const radius = Math.max(8, Math.min(obj.w, obj.h) / 2);
          const rollDeg = ((obj.vx || 0) / radius) * (180 / Math.PI);
          obj._angVel = (obj._angVel || 0) * 0.88 + rollDeg * 0.35;
          obj.rot = ((obj.rot || 0) + obj._angVel) % 360;
        } else if (canPush) {
          const springBack = -(obj.rot || 0) * 0.14;
          obj._angVel = (obj._angVel + springBack) * 0.85;
          obj.rot = Math.max(-28, Math.min(28, (obj.rot || 0) + obj._angVel));
        }
      }

      // 5. Tiros/Balas empurram e fazem o Physics Object balançar ou rolar
      if (obj.type !== "enemy" && canPush && !linked) {
        const allShots = [...this.bullets, ...this.enemyBullets];
        for (let bi = allShots.length - 1; bi >= 0; bi--) {
          const b = allShots[bi];
          if (this.aabb(b, obj)) {
            const bDir = (b.vx || 0) >= 0 ? 1 : -1;
            const impact = Math.max(2.2, Math.abs(b.vx || 8) * 0.45) / mass;
            obj.vx = (obj.vx || 0) + bDir * impact;
            obj.x += bDir * Math.min(6, impact);
            obj._angVel = (obj._angVel || 0) + bDir * (3.2 / mass);
            this.spawnParticles(b.x, b.y, b.color || obj.color || "#f39c12", 8);
            const idxP = this.bullets.indexOf(b);
            if (idxP >= 0) this.bullets.splice(idxP, 1);
            const idxE = this.enemyBullets.indexOf(b);
            if (idxE >= 0) this.enemyBullets.splice(idxE, 1);
          }
        }
      }

      // 6. Physics Object esmaga Inimigos quando cai em cima deles
      if (obj.type === "physics_object" && (obj.vy || 0) > 1.8 && !obj.grounded) {
        for (const en of this.entities) {
          if (en.type === "enemy" && !en.collected && this.aabb(obj, en)) {
            const boxBottom = obj.y + obj.h / 2;
            const enCenterY = en.y;
            if (boxBottom <= enCenterY + en.h * 0.35) {
              en.collected = true;
              this.stopEntityLoopAudio(en);
              this.score += 50 * worldCfg.scoreMultiplier;
              this.triggerShake(6, 12);
              if (!this.playEntityStateAudio(en, "die", false)) {
                BBSound.play("hit");
              }
              this.spawnParticles(en.x, en.y, en.color || "#e74c3c", 20);
              obj.vy = -Math.max(4, obj.vy * 0.35);
            }
          }
        }
      }

      if (obj.y > 900) obj.collected = true;

      if (!this._testLogs) this._testLogs = [];
      if (!obj._loggedRest && this._testLogs.length < 400) {
        this._testLogs.push(
          `[${obj.name}] Y=${obj.y.toFixed(1)} | Vy=${(obj.vy || 0).toFixed(2)} | Grav=${obj.objGravity ?? 1}x | Bounce=${obj.objBounce ?? 0.15} | Grounded=${obj.grounded} | Collected=${obj.collected}`
        );
        if (obj.grounded || obj.collected) obj._loggedRest = true;
      }
    }

    // Mola flexível bidirecional de ponte pênsil (suporta ligar da esquerda e da direita)
    for (let pass = 0; pass < 5; pass++) {
      for (const l of activeBridgeLinks) {
        const nA = physObjs.find(e => e.id === l.from);
        const nB = physObjs.find(e => e.id === l.to);
        if (!nA || !nB) continue;

        const fixA = nA.usePhysics === false || getBridgeDegree(nA) <= 1;
        const fixB = nB.usePhysics === false || getBridgeDegree(nB) <= 1;

        if (fixA) { nA.x = nA.startX; nA.y = nA.startY; nA.vx = 0; nA.vy = 0; }
        if (fixB) { nB.x = nB.startX; nB.y = nB.startY; nB.vx = 0; nB.vy = 0; }

        const errX = (nB.x - nA.x) - l.dx;
        const errY = (nB.y - nA.y) - l.dy;

        if (!fixA && !fixB) {
          nA.x += errX * 0.25;
          nA.y += errY * 0.14;
          nB.x -= errX * 0.25;
          nB.y -= errY * 0.14;
          nA.vy = (nA.vy || 0) + errY * 0.035;
          nB.vy = (nB.vy || 0) - errY * 0.035;
        } else if (!fixB) {
          nB.x -= errX * 0.45;
          nB.y -= errY * 0.28;
          nB.vy = (nB.vy || 0) - errY * 0.05;
        } else if (!fixA) {
          nA.x += errX * 0.45;
          nA.y += errY * 0.28;
          nA.vy = (nA.vy || 0) + errY * 0.05;
        }
      }
    }

    // Curvatura e rotação suave dos blocos ao longo da ponte
    for (const obj of physObjs) {
      if (!isLinkedNode(obj) || obj.usePhysics === false || getBridgeDegree(obj) <= 1) continue;
      const neighbors = activeBridgeLinks
        .filter(l => l.from === obj.id || l.to === obj.id)
        .map(l => this.entities.find(e => e.id === (l.from === obj.id ? l.to : l.from) && !e.collected))
        .filter(Boolean)
        .sort((a, b) => a.x - b.x);
      if (neighbors.length >= 2) {
        const leftN = neighbors[0], rightN = neighbors[neighbors.length - 1];
        const ang = (Math.atan2(rightN.y - leftN.y, rightN.x - leftN.x) * 180) / Math.PI;
        obj.rot = Math.max(-30, Math.min(30, ang));
      } else if (neighbors.length === 1) {
        const n = neighbors[0];
        const ang = (Math.atan2(n.y - obj.y, n.x - obj.x) * 180) / Math.PI;
        obj.rot = Math.max(-20, Math.min(20, ang * 0.5));
      }
    }

    this.updateVerletRopes();

    // 2.9 Weapon / Gun Boxes (Armas coletáveis, Mira Livre 360° e Torretas)
    const weapons = this.entities.filter(e => e.type === "weapon" && !e.collected);
    for (const wp of weapons) {
      const mode = wp.weaponMode || "pickup";
      if (mode === "pickup") {
        const equipWeaponTo = actor => {
          const maxAmmo = wp.weaponAmmo !== undefined ? Number(wp.weaponAmmo) : 24;
          actor._hasWeapon = true;
          actor.disableShoot = false;
          actor._weaponModel = wp.weaponModel || "glocker_g69";
          actor._weaponW = wp.w || 36;
          actor._weaponH = wp.h || 20;
          actor._weaponPellets = wp.weaponPellets || 1;
          actor._weaponSpread = wp.weaponSpread || 0.03;
          actor._weaponColor = wp.color || "#95a5a6";
          actor._weaponMaxAmmo = maxAmmo;
          actor._weaponAmmo = maxAmmo;
          actor._weaponFireRate = Number(wp.weaponFireRate) || 18;
          actor._showCrosshair = wp.showAimCrosshair !== false;
          actor.bulletOffsetX = wp.bulletOffsetX !== undefined ? Number(wp.bulletOffsetX) : 18;
          actor.bulletOffsetY = wp.bulletOffsetY !== undefined ? Number(wp.bulletOffsetY) : 0;
          actor.bulletSpeed = Number(wp.bulletSpeed) || 12;
          actor.bulletColor = wp.bulletColor || "#ffd166";
          actor.bulletSprite = wp.bulletSprite || actor.bulletSprite || null;
          actor.bulletW = Number(wp.bulletW) || Number(actor.bulletW) || 14;
          actor.bulletH = Number(wp.bulletH) || Number(actor.bulletH) || 10;
          actor._equippedWeaponRate = Math.max(75, (Number(wp.weaponFireRate) || 18) * 11);
        };

        if (this.player && this.aabb(this.player, wp)) {
          wp.collected = true;
          equipWeaponTo(this.player);
          BBSound.play("powerup");
          this.spawnParticles(wp.x, wp.y, this.player.bulletColor, 16);
        } else if (wp.enemyCanPickupWeapon !== false) {
          const enemyPicker = this.entities.find(e => (e.type === "enemy" || e.type === "enemy_robo") && !e.collected && !e._hasWeapon && this.aabb(e, wp));
          if (enemyPicker) {
            wp.collected = true;
            equipWeaponTo(enemyPicker);
            enemyPicker.bulletSpeed = Math.min(8.5, Number(wp.bulletSpeed) || 6.5);
            this.spawnParticles(wp.x, wp.y, "#ff4757", 14);
          }
        }
      } else if (mode === "turret_aim") {
        if (this.aimActive) {
          const worldAimX = this.aimX + this.cameraX;
          const worldAimY = this.aimY + this.cameraY;
          wp._aimAngle = Math.atan2(worldAimY - wp.y, worldAimX - wp.x);
          wp.rot = (wp._aimAngle * 180) / Math.PI;
        }
        wp._wpTick = (wp._wpTick || 0) + 1;
        if (wp._wpTick >= (Number(wp.weaponFireRate) || 30)) {
          wp._wpTick = 0;
          const ang = wp._aimAngle || 0;
          const spd = Number(wp.bulletSpeed) || 11;
          const ox = wp.bulletOffsetX !== undefined ? Number(wp.bulletOffsetX) : 18;
          const oy = wp.bulletOffsetY !== undefined ? Number(wp.bulletOffsetY) : 0;
          const bx = wp.x + Math.cos(ang) * ox - Math.sin(ang) * oy;
          const by = wp.y + Math.sin(ang) * ox + Math.cos(ang) * oy;
          this.bullets.push({
            x: bx,
            y: by,
            w: Number(wp.bulletW) || 14,
            h: Number(wp.bulletH) || 10,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: wp.bulletColor || "#ffd166",
            sprite: wp.bulletSprite || null
          });
        }
      } else {
        wp._wpTick = (wp._wpTick || 0) + 1;
        if (wp._wpTick >= (wp.weaponFireRate || 30)) {
          wp._wpTick = 0;
          const spd = wp.bulletSpeed || 10;
          const bx = wp.x + (wp.bulletOffsetX ?? 0);
          const by = wp.y + (wp.bulletOffsetY ?? 0);
          let vx = spd, vy = 0;
          if (mode === "turret_left") { vx = -spd; vy = 0; }
          else if (mode === "turret_up") { vx = 0; vy = -spd; }
          else if (mode === "turret_down") { vx = 0; vy = spd; }
          this.bullets.push({
            x: bx, y: by,
            w: Number(wp.bulletW) || 14,
            h: Number(wp.bulletH) || 10,
            vx, vy,
            color: wp.bulletColor || "#ffd166",
            sprite: wp.bulletSprite || null
          });
        }
      }
    }

    // 2.92 Ammo Boxes (Recarrega munição do Player ou de Inimigos armados)
    const ammoBoxes = this.entities.filter(e => e.type === "ammo_box" && !e.collected);
    for (const ab of ammoBoxes) {
      const refill = Math.max(1, Number(ab.ammoAmount) || 24);
      if (this.player && this.player._hasWeapon && this.aabb(this.player, ab)) {
        ab.collected = true;
        this.player._weaponAmmo = (this.player._weaponAmmo || 0) + refill;
        if (this.player._weaponMaxAmmo > 0) {
          this.player._weaponMaxAmmo = Math.max(this.player._weaponMaxAmmo, this.player._weaponAmmo);
        }
        BBSound.play("coin");
        this.spawnParticles(ab.x, ab.y, "#2ecc71", 16);
      } else {
        const armedEnemy = this.entities.find(e =>
          !e.collected &&
          (e.type === "enemy" || ((e.type === "enemy_robo" || e.isRivalRobo) && e.roboCollectAmmo !== false)) &&
          (e._hasWeapon || e.shootsBack) &&
          this.aabb(e, ab)
        );
        if (armedEnemy) {
          ab.collected = true;
          if (armedEnemy._hasWeapon) {
            armedEnemy._weaponAmmo = (armedEnemy._weaponAmmo || 0) + refill;
          } else {
            armedEnemy.shootsBack = true;
          }
          this.spawnParticles(ab.x, ab.y, "#2ecc71", 12);
        }
      }
    }

    // 2.95 Lightning / Laser Beams, Wind / Vortex Zones & Exploding Crates
    const triggerCrateExplosion = crate => {
      if (crate.collected) return;
      crate.collected = true;
      const rad = Number(crate.blastRadius) || 130;
      BBSound.play("hit");
      this.triggerShake(10, 18);
      this.spawnParticles(crate.x, crate.y, "#ff7675", 24);
      this.spawnParticles(crate.x, crate.y, "#ffeaa7", 18);
      if (crate._hitPlayerSuddenDeath && this.player && this.dieTimer === 0 && this.status === "playing") {
        this.lives = 1;
        this.killPlayer();
      }
      for (const target of this.entities) {
        if (target === crate || target.collected) continue;
        const dist = Math.hypot(target.x - crate.x, target.y - crate.y);
        if (dist <= rad) {
          if (target.type === "enemy") {
            target.collected = true;
            this.stopEntityLoopAudio(target);
            this.score += 50 * (BB.project.world.scoreMultiplier || 1);
            this.spawnParticles(target.x, target.y, "#e74c3c", 16);
          } else if (target.type === "exploding_crate") {
            triggerCrateExplosion(target);
          } else if (target.type === "physics_object" || target.usePhysics) {
            const ang = Math.atan2(target.y - crate.y, target.x - crate.x);
            target.vx = (target.vx || 0) + Math.cos(ang) * 11;
            target.vy = (target.vy || 0) + Math.sin(ang) * 11 - 4;
          }
        }
      }
    };

    for (const ent of this.entities) {
      if (ent.collected) continue;

      if (ent.type === "laser_beam") {
        const pulse = Number(ent.laserPulse) || 0;
        ent._laserTick = (ent._laserTick || 0) + 1;
        ent._laserOn = pulse <= 0 ? true : (Math.floor(ent._laserTick / pulse) % 2 === 0);
        if (ent._laserOn && ent.laserDeadly !== false && this.player && this.aabb(this.player, ent)) {
          this.killPlayer();
        }
      } else if (ent.type === "wind_zone") {
        const fx = Number(ent.windForceX) || 0;
        const fy = ent.windForceY !== undefined ? Number(ent.windForceY) : -1.15;
        const inWind = target => {
          if (!target || target.collected) return false;
          return Math.abs(target.x - ent.x) <= (ent.w + target.w) / 2 &&
                 Math.abs(target.y - ent.y) <= (ent.h + target.h) / 2;
        };
        if (this.player && inWind(this.player)) {
          this.player.vx = (this.player.vx || 0) + fx;
          this.player.vy = (this.player.vy || 0) + fy;
          this.player.grounded = false;
          if (this.player.isoVy !== undefined) {
            this.player.isoVy += -fy * 0.85;
          }
        }
        if (ent.windAffectObjects !== false) {
          for (const other of this.entities) {
            if (other === ent || other === this.player || other.collected) continue;
            if ((other.type === "physics_object" || other.usePhysics || other.type === "coin" || other.type === "enemy") && inWind(other)) {
              other.vx = (other.vx || 0) + fx * 0.85;
              other.vy = (other.vy || 0) + fy * 0.85;
            }
          }
        }
      } else if (ent.type === "exploding_crate") {
        if (ent._hp === undefined) ent._hp = Number(ent.crateHp) || 1;
        // Tiros danificam e explodem a caixa
        const shots = [...this.bullets, ...this.enemyBullets];
        for (let si = shots.length - 1; si >= 0; si--) {
          const b = shots[si];
          if (this.aabb(b, ent)) {
            ent._hp--;
            this.spawnParticles(b.x, b.y, "#ffeaa7", 8);
            const idxP = this.bullets.indexOf(b);
            if (idxP >= 0) this.bullets.splice(idxP, 1);
            const idxE = this.enemyBullets.indexOf(b);
            if (idxE >= 0) this.enemyBullets.splice(idxE, 1);
            if (ent._hp <= 0) {
              triggerCrateExplosion(ent);
              break;
            }
          }
        }
        // Morte Súbita: Player zera todas as vidas; Enemy só detona e morre sem afetar o Player
        if (!ent.collected && ent.crateSuddenDeath) {
          if (this.player && this.aabb(this.player, ent)) {
            ent._hitPlayerSuddenDeath = true;
            triggerCrateExplosion(ent);
          } else {
            const hitEnemy = this.entities.find(e => e.type === "enemy" && !e.collected && this.aabb(e, ent));
            if (hitEnemy) {
              hitEnemy.collected = true;
              this.stopEntityLoopAudio(hitEnemy);
              this.score += 50 * (BB.project.world.scoreMultiplier || 1);
              this.spawnParticles(hitEnemy.x, hitEnemy.y, "#e74c3c", 16);
              triggerCrateExplosion(ent);
            }
          }
        }
        // Pisar/pular em cima explode a caixa se Break on Stomp estiver ativo
        if (!ent.collected && ent.crateBreakOnStomp !== false && this.player && this.aabb(this.player, ent)) {
          const p = this.player;
          if (p.vy >= 0 && (p.y + p.h / 2) <= ent.y) {
            p.vy = -Math.max(8, (p.jumpForce || 12) * 0.75);
            triggerCrateExplosion(ent);
          }
        }
      }
    }

    // 3. Teletransporte para Projéteis/Balas (Player e Inimigos)
    const allProjectiles = [...this.bullets, ...this.enemyBullets];
    for (const proj of allProjectiles) {
      if (proj._tpCooldown > 0) {
        proj._tpCooldown--;
        continue;
      }
      for (const tp of tps) {
        if (tp.tpRole === "out" || tp.tpAffectBullets === false) continue;
        if (this.aabb(proj, tp)) {
          const ch = tp.tpChannel || 1;
          const dest = tps.find(
            other => other !== tp && (other.tpChannel || 1) === ch && other.tpRole !== "in"
          );
          if (dest) {
            this.spawnParticles(proj.x, proj.y, tp.color || "#00e5ff", 6);
            proj.x = dest.x;
            proj.y = dest.y;
            proj._tpCooldown = 14;
            this.spawnParticles(dest.x, dest.y, dest.color || "#00e5ff", 6);
            break;
          }
        }
      }
    }
  },

    updateVerletRopes() {
    if (!this.ropeLinks || !this.ropeLinks.length) return;
    const activeLinks = this.ropeLinks.filter(l => l.active);
    if (!activeLinks.length) return;

    const connectedIds = new Set();
    activeLinks.forEach(l => { connectedIds.add(l.from); connectedIds.add(l.to); });
    const verletIds = connectedIds;

    const ropeNodes = this.entities.filter(e => !e.collected && connectedIds.has(e.id));
    for (const n of ropeNodes) {
      const isFixed = n.isAnchor || (n.type === "platform" && !n.usePhysics);
      if (isFixed) {
        n.x = n.startX;
        n.y = n.startY;
        continue;
      }
      if (n._oldX === undefined) { n._oldX = n.x; n._oldY = n.y; }
      const vx = (n.x - n._oldX) * 0.99;
      const vy = (n.y - n._oldY) * 0.99;
      n._oldX = n.x;
      n._oldY = n.y;
      n.x += vx;
      n.y += vy + 0.45;

      // Colisão suave com o chão/plataformas sólidas para elos e pontes não atravessarem
      for (const plat of this.entities) {
        if (plat === n || plat.collected || plat.isAnchor || verletIds.has(plat.id)) continue;
        if (plat.type === "platform" && plat.isSolid !== false && this.aabb(n, plat)) {
          if (n.y <= plat.y) {
            n.y = plat.y - plat.h / 2 - n.h / 2;
            n._oldY = n.y;
          }
        }
      }
    }

    // 8 iterações de rigidez Verlet (balanço orgânico para correntes e pontes pênseis)
    for (let iter = 0; iter < 8; iter++) {
      for (const l of activeLinks) {
        const nA = this.entities.find(e => e.id === l.from && !e.collected);
        const nB = this.entities.find(e => e.id === l.to && !e.collected);
        if (!nA || !nB) continue;

        const fixA = nA.isAnchor || (nA.type === "platform" && !nA.usePhysics);
        const fixB = nB.isAnchor || (nB.type === "platform" && !nB.usePhysics);
        const massA = Math.max(0.2, Number(nA.objMass) || 1.0);
        const massB = Math.max(0.2, Number(nB.objMass) || 1.0);
        const totalMass = massA + massB;
        const m1 = fixA ? 0 : (massB / totalMass);
        const m2 = fixB ? 0 : (massA / totalMass);

        const dx = nB.x - nA.x;
        const dy = nB.y - nA.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (l.length - dist) / dist;

        if (!fixA) { nA.x -= dx * diff * m1; nA.y -= dy * diff * m1; }
        if (!fixB) { nB.x += dx * diff * m2; nB.y += dy * diff * m2; }
      }
    }

    // Rotaciona elos e blocos de ponte pênsil acompanhando o ângulo das conexões
    for (const n of ropeNodes) {
      if (n.isAnchor || (n.type === "platform" && !n.usePhysics)) continue;
      const link = activeLinks.find(l => l.from === n.id || l.to === n.id);
      if (link) {
        const otherId = link.from === n.id ? link.to : link.from;
        const other = this.entities.find(e => e.id === otherId);
        if (other) {
          const ang = Math.atan2(other.y - n.y, other.x - n.x);
          n.rot = n.isChainLink ? ((ang - Math.PI / 2) * 180) / Math.PI : Math.max(-35, Math.min(35, (ang * 180) / Math.PI));
        }
      }
    }

    const cutterObj = this.entities.find(e => e.type === "chain_cutter" && !e.collected);
    if (cutterObj && cutterObj.cutterByBullets !== false && this.bullets && this.bullets.length) {
      for (const l of activeLinks) {
        if (l.cuttable === false) continue;
        const nA = this.entities.find(e => e.id === l.from && !e.collected);
        const nB = this.entities.find(e => e.id === l.to && !e.collected);
        if (!nA || !nB) continue;
        const mid = { x: (nA.x + nB.x) / 2, y: (nA.y + nB.y) / 2, w: 18, h: 18 };
        for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
          if (this.aabb(this.bullets[bi], mid)) {
            l.active = false;
            this.spawnParticles(mid.x, mid.y, cutterObj.color || "#ff4757", 10);
            this.bullets.splice(bi, 1);
            break;
          }
        }
      }
    }

    if (!this._testLogs) this._testLogs = [];
    if (this._testLogs.length < 300) {
      const activeCount = activeLinks.length;
      const sample = ropeNodes.slice(0, 4).map(n => `${n.name}(${Math.round(n.x)},${Math.round(n.y)})`).join(" | ");
      this._testLogs.push(`[Links Ativos=${activeCount}] ${sample}`);
    }

    if (this.cutTrail && this.cutTrail.length > 0) this.cutTrail.shift();
  },

  _getWorldPoly(ent) {
    const pts = Array.isArray(ent.colPoints) && ent.colPoints.length >= 3
      ? ent.colPoints
      : [{ x: -0.5, y: -0.5 }, { x: 0.5, y: -0.5 }, { x: 0.5, y: 0.5 }, { x: -0.5, y: 0.5 }];
    const rad = ((ent.rot || 0) * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    return pts.map(p => {
      const lx = p.x * ent.w;
      const ly = p.y * ent.h;
      return {
        x: ent.x + lx * cos - ly * sin,
        y: ent.y + lx * sin + ly * cos
      };
    });
  },

  _polyIntersect(polyA, polyB) {
    const polys = [polyA, polyB];
    for (let i = 0; i < polys.length; i++) {
      const poly = polys[i];
      for (let j = 0; j < poly.length; j++) {
        const p1 = poly[j], p2 = poly[(j + 1) % poly.length];
        const nx = -(p2.y - p1.y), ny = p2.x - p1.x;
        let minA = Infinity, maxA = -Infinity;
        for (const p of polyA) { const d = nx * p.x + ny * p.y; if (d < minA) minA = d; if (d > maxA) maxA = d; }
        let minB = Infinity, maxB = -Infinity;
        for (const p of polyB) { const d = nx * p.x + ny * p.y; if (d < minB) minB = d; if (d > maxB) maxB = d; }
        if (maxA < minB || maxB < minA) return false;
      }
    }
    return true;
  },

  _circlePolyIntersect(cx, cy, r, poly) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const abx = b.x - a.x, aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((cx - a.x) * abx + (cy - a.y) * aby) / lenSq));
      const closestX = a.x + t * abx, closestY = a.y + t * aby;
      if (Math.hypot(cx - closestX, cy - closestY) < r) return true;
    }
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if (((yi > cy) !== (yj > cy)) && (cx < (xj - xi) * (cy - yi) / ((yj - yi) || 0.0001) + xi)) inside = !inside;
    }
    return inside;
  },

  aabb(a, b) {
    if (!a || !b || a.shape === "none" || b.shape === "none") return false;
    const aCircle = a.shape === "circle";
    const bCircle = b.shape === "circle";
    const ax = a.x + (a.colOffsetX || 0) * a.w;
    const ay = a.y + (a.colOffsetY || 0) * a.h;
    const rA = (Math.min(a.w, a.h) / 2) * (a.colScaleX ?? 1);

    const bx = b.x + (b.colOffsetX || 0) * b.w;
    const by = b.y + (b.colOffsetY || 0) * b.h;
    const rB = (Math.min(b.w, b.h) / 2) * (b.colScaleX ?? 1);

    if (aCircle && bCircle) return Math.hypot(ax - bx, ay - by) < (rA + rB);
    if (aCircle) return this._circlePolyIntersect(ax, ay, rA, this._getWorldPoly(b));
    if (bCircle) return this._circlePolyIntersect(bx, by, rB, this._getWorldPoly(a));
    return this._polyIntersect(this._getWorldPoly(a), this._getWorldPoly(b));
  },

  getEntityFrame(ent) {
    if (ent === this.player && Array.isArray(ent.components) && ent.components.length) {
      const fps = ent.animFps || 10;
      const tickFrame = arr => arr[Math.floor(performance.now() / (1000 / fps)) % arr.length];

      // 1. Taking Damage Anim (Health)
      const hComp = ent.components.find(c => c.type === "health");
      if (hComp && (ent._hurtAnimTimer || 0) > 0 && Array.isArray(hComp.takingDamageAnim) && hComp.takingDamageAnim.length) {
        return tickFrame(hComp.takingDamageAnim);
      }

      // 2. Advanced Move Animation
      if (ent._activeAdvMove && Array.isArray(ent._activeAdvMove.animFrames) && ent._activeAdvMove.animFrames.length) {
        return tickFrame(ent._activeAdvMove.animFrames);
      }

      // 3. Ghost Jump Animation (com suporte a Synchronize Animation)
      if (ent._activeGhostJump && Array.isArray(ent._activeGhostJump.animFrames) && ent._activeGhostJump.animFrames.length) {
        const gf = ent._activeGhostJump.animFrames;
        if (ent._activeGhostJump.syncAnim && ent._ghostJumpTotalFrames > 0) {
          const progress = 1 - Math.max(0, ent._ghostJumpTimer / ent._ghostJumpTotalFrames);
          const idx = Math.min(gf.length - 1, Math.floor(progress * gf.length));
          return gf[idx];
        }
        return tickFrame(gf);
      }

      // 4. Rotation Mapper (sincroniza o índice do frame com o ângulo de 0° a 360°)
      const rotComp = ent.components.find(c => c.type === "rotation_mapper");
      if (rotComp && Array.isArray(rotComp.frames) && rotComp.frames.length) {
        const deg = (((ent.rot || 0) % 360) + 360) % 360;
        const idx = Math.floor((deg / 360) * rotComp.frames.length) % rotComp.frames.length;
        return rotComp.frames[idx];
      }
    }

    if (!ent.anims) return ent.sprite;
    const list = ent.anims[ent.animState] && ent.anims[ent.animState].length
      ? ent.anims[ent.animState]
      : (ent.anims.idle && ent.anims.idle.length ? ent.anims.idle : null);
    if (!list) return ent.sprite;
    const fps = ent.animFps || 10;
    return list[Math.floor((performance.now() / (1000 / fps))) % list.length];
  },

  drawParallax(ctx) {
      if (BB.project.templateCat === "impossible_run") {
      const grad = ctx.createLinearGradient(0, 0, 800, 450);
      grad.addColorStop(0, "#ff0055");
      grad.addColorStop(0.55, "#ff1e6e");
      grad.addColorStop(1, "#ff4d79");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 450);
      const scroll = (this.cameraX * 0.25) % 420;
      for (let x = -scroll - 60; x < 920; x += 420) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        ctx.beginPath(); ctx.roundRect(x + 20, 140, 95, 210, 12); ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
        ctx.beginPath(); ctx.roundRect(x + 170, 55, 135, 295, 16); ctx.fill();
      }
      return;
    }
    if (BB.project.templateCat === "jump_trap") {
      const grad = ctx.createLinearGradient(0, 0, 0, 450);
      grad.addColorStop(0, "#ff0818");
      grad.addColorStop(0.55, "#d9162a");
      grad.addColorStop(1, "#ff6b3d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 450);
      const scroll = (this.cameraX * 0.22) % 480;
      ctx.fillStyle = "rgba(130, 8, 24, 0.42)";
      for (let x = -scroll - 120; x < 960; x += 480) {
        ctx.beginPath();
        ctx.arc(x + 120, 340, 145, Math.PI, 0);
        ctx.arc(x + 340, 310, 185, Math.PI, 0);
        ctx.fill();
      }
      return;
    }
    if (BB.project.templateCat === "sunset_runner") {
      const grad = ctx.createLinearGradient(0, 0, 0, 450);
      grad.addColorStop(0, "#ff1a75");
      grad.addColorStop(0.65, "#e04888");
      grad.addColorStop(1, "#7c4d7d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 450);
    } else if (BB.project.templateCat === "downward" || BB.project.templateCat === "fall_buttons") {
      const grad = ctx.createLinearGradient(0, 0, 0, 800);
      grad.addColorStop(0, "#009688");
      grad.addColorStop(1, "#00d2a8");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
    } else if (BB.project.templateCat === "fall_switch") {
      const grad = ctx.createLinearGradient(0, 0, 0, 800);
      grad.addColorStop(0, "#4a1c2b");
      grad.addColorStop(1, "#181424");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
     } else if (BB.project.templateCat === "isocubes") {
      const isSlide = this.player && this.player.isoSlideMode;
      const grad = ctx.createLinearGradient(0, 0, 0, 800);
      if (isSlide) {
        grad.addColorStop(0, "#0069a8");
        grad.addColorStop(0.55, "#00467a");
        grad.addColorStop(1, "#002b4d");
      } else {
        grad.addColorStop(0, "#008b99");
        grad.addColorStop(0.55, "#008fb8");
        grad.addColorStop(1, "#00b8e6");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
      const dots = ["#ff4d94", "#00e5ff", "#94a3b8", "#a855f7"];
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = dots[i % dots.length];
        ctx.globalAlpha = 0.45;
        ctx.fillRect(((i * 97 - this.cameraX * 0.2) % 450 + 450) % 450, (i * 131) % 760, 8, 8);
      }
      ctx.globalAlpha = 1;
    } else if (BB.project.templateCat === "tower_drop") {
      const grad = ctx.createLinearGradient(0, 0, 0, 800);
      grad.addColorStop(0, "#4f6d6a");
      grad.addColorStop(0.35, "#c95854");
      grad.addColorStop(0.85, "#b84a48");
      grad.addColorStop(1, "#456865");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(95, 110, 75, 75);
      ctx.fillRect(285, 180, 95, 120);
      ctx.fillRect(145, 480, 175, 220);
    } else if (BB.project.templateCat === "switch_twitch") {
      const grad = ctx.createLinearGradient(0, 0, 0, 800);
      grad.addColorStop(0, "#4a1c2b");
      grad.addColorStop(0.28, "#1c1a24");
      grad.addColorStop(1, "#13121a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(0, 0, 26, 800);
      ctx.fillRect(424, 0, 26, 800);
    } else if (BB.project.templateCat === "tower_defense") {
      ctx.fillStyle = "#261d36";
      ctx.fillRect(0, 0, 450, 800);
      ctx.strokeStyle = "#14101c";
      ctx.lineWidth = 74;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(335, -20);
      ctx.lineTo(335, 215);
      ctx.lineTo(112, 215);
      ctx.lineTo(112, 465);
      ctx.lineTo(335, 465);
      ctx.lineTo(335, 710);
      ctx.lineTo(165, 710);
      ctx.lineTo(165, 820);
      ctx.stroke();
    } else if (BB.project.templateCat === "lock_star") {
      const grad = ctx.createRadialGradient(225, 400, 60, 225, 400, 460);
      grad.addColorStop(0, "#523a6b");
      grad.addColorStop(1, "#352247");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 450, 800);
    } else if (BB.project.templateCat === "ring_wall") {
      ctx.fillStyle = "#121116";
      ctx.fillRect(0, 0, 800, 450);
      ctx.fillStyle = "rgba(255,255,255,0.02)";
      for (let y = 20; y < 450; y += 36) ctx.fillRect(0, y, 800, 6);
    } else if (BB.project.templateCat === "pivot_duel") {
      ctx.fillStyle = "#2a2d4a";
      ctx.fillRect(0, 0, 450, 800);
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 5;
      for (let y = 120; y < 800; y += 260) {
        ctx.save(); ctx.translate(225, y); ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-22, -22, 44, 44); ctx.restore();
      }
    }
    (BB.project.parallax || []).forEach((ly, idx) => {
      const lyAlpha = ly.opacity !== undefined ? ly.opacity : 1;
      const offY = Number(ly.offsetY) || 0;
      const scroll = (this.cameraX * (ly.speed || 0.2)) % 800;
      const img = this.getImg(ly.sprite);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = lyAlpha;
        ctx.drawImage(img, -scroll, offY, 800, 450);
        ctx.drawImage(img, 800 - scroll, offY, 800, 450);
        ctx.restore();
        return;
      }
      if (idx > 2) return;
      ctx.fillStyle = ly.color;
      ctx.globalAlpha = (0.25 + idx * 0.1) * lyAlpha;
      if (idx === 0) {
        for (let x = -scroll + 60; x < 900; x += 260) {
          ctx.beginPath(); ctx.arc(x, 80 + offY, 26, 0, Math.PI * 2); ctx.arc(x + 24, 75 + offY, 32, 0, Math.PI * 2); ctx.arc(x + 50, 82 + offY, 22, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const peakH = idx === 1 ? 185 : 115;
        for (let x = -scroll; x < 960; x += 240) {
          ctx.beginPath(); ctx.moveTo(x, 450 + offY); ctx.lineTo(x + 120, 450 - peakH + offY); ctx.lineTo(x + 240, 450 + offY); ctx.closePath(); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    });
  },

  drawUIList(ctx, list) {
    (list || []).forEach(u => {
      if (u.type === "ui_sound") return;
      const uAlpha = u.opacity !== undefined ? u.opacity : 1;
      ctx.save();
      ctx.globalAlpha = uAlpha;
      if (u.sprite) {
        const im = this.getImg(u.sprite);
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.drawImage(im, u.x - u.w / 2, u.y - u.h / 2, u.w, u.h);
        }
        if (u.type === "logo_image" || u.type === "ui_image") return;
      }
      if (u.type === "joystick") {
        const r = Math.max(32, u.w / 2);
        const kx = u._knobX ?? u.x;
        const ky = u._knobY ?? u.y;
        ctx.strokeStyle = u.color || "#bdc3c7"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(u.x, u.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
        ctx.fillStyle = "#f39c12";
        ctx.beginPath(); ctx.arc(kx, ky, r * 0.42, 0, Math.PI * 2); ctx.fill();
        return;
      }
     if (u.type !== "label") {
        ctx.fillStyle = (u.action === "audio" && BBSound.muted) ? "#c0392b" : u.color;
        ctx.globalAlpha = 0.85 * uAlpha;
        ctx.fillRect(u.x - u.w / 2, u.y - u.h / 2, u.w, u.h);
        ctx.globalAlpha = uAlpha;
      }
      ctx.fillStyle = u.type === "label" ? u.color : "#111";
      ctx.font = `bold ${u.fontSize || 18}px Arial`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(u.action === "audio" && BBSound.muted ? "✕" : u.text, u.x, u.y);
      ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      ctx.restore();
    });
  },

  draw() {
    const c = document.getElementById("game-canvas");
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);

    if (this.status === "splash") {
      ctx.fillStyle = "#0b0d12";
      ctx.fillRect(0, 0, c.width, c.height);
      const startNode = (BB.project.mindMapNodes || []).find(n => n.id === "start");
      const splashList = (BB.project.uiScreens && BB.project.uiScreens.start) || [];
      if (startNode && startNode.logoSprite) {
        const im = this.getImg(startNode.logoSprite);
        if (im && im.complete && im.naturalWidth > 0) {
          const maxW = c.width * 0.65, maxH = c.height * 0.55;
          const ratio = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight);
          const dw = im.naturalWidth * ratio, dh = im.naturalHeight * ratio;
          ctx.drawImage(im, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
        }
      } else {
        this.drawUIList(ctx, splashList);
      }
      return;
    }

    if (this.status === "menu") {
      ctx.fillStyle = "rgba(15, 20, 28, 0.78)"; ctx.fillRect(0, 0, c.width, c.height);
      const menuKey = this._activeMenuScreen && BB.project.uiScreens[this._activeMenuScreen]
        ? this._activeMenuScreen
        : "main_menu";
      this.drawUIList(ctx, BB.project.uiScreens[menuKey]);
      return;
    }

    this.drawParallax(ctx);

    const shakeOffX = this.shakeTime > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;
    const shakeOffY = this.shakeTime > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;

    ctx.save();
    ctx.translate(-Math.round(this.cameraX) + shakeOffX, -Math.round(this.cameraY) + shakeOffY);

    // Desenha as linhas das cordas/correntes ativas e o rastro vermelho da tesoura
    if (this.ropeLinks && this.ropeLinks.length) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 3;
      for (const l of this.ropeLinks) {
        if (!l.active) continue;
        const nA = this.entities.find(e => e.id === l.from && !e.collected);
        const nB = this.entities.find(e => e.id === l.to && !e.collected);
        if (nA && nB) {
          ctx.beginPath();
          ctx.moveTo(nA.x, nA.y);
          ctx.lineTo(nB.x, nB.y);
          ctx.stroke();
        }
      }
      for (const t of (this.cutTrail || [])) {
        ctx.strokeStyle = t.color || "#ff4757";
        ctx.lineWidth = t.width || 3;
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(t.x2, t.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const sortedEntities = [...this.entities].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
    for (const ent of sortedEntities) {
      if (ent.collected) continue;
      ctx.save();
      ctx.globalAlpha = ent.opacity !== undefined ? ent.opacity : 1;
      const fallShake = (ent.fallTimer > 0 && !ent.isFallingNow) ? (Math.random() * 6 - 3) : 0;
      ctx.translate(ent.x + fallShake, ent.y);
      if (ent === this.player && this.facing === -1) ctx.scale(-1, 1);
      ctx.rotate(((ent.rot || 0) * Math.PI) / 180);

      if (ent === this.player && this.activePower === "invincible") {
        ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, ent.w * 0.72, 0, Math.PI * 2); ctx.stroke();
      } else if (ent === this.player && this.activePower === "magnet_coin") {
        const pulse = Math.sin(performance.now() / 120) * 6;
        ctx.strokeStyle = "rgba(255, 46, 99, 0.35)"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(0, 0, (this.magnetRadius || 240) * 0.35 + pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      const img = this.getImg(this.getEntityFrame(ent));
      const hasSprite = img && img.complete && img.naturalWidth > 0;
      if (hasSprite && !["light", "flag", "trail", "mirror"].includes(ent.type)) {
        ctx.drawImage(img, -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else if (ent.type === "character" && ent.neonShip) {
        ctx.shadowColor = "#ff6b00"; ctx.shadowBlur = 12;
        ctx.fillStyle = "#00e65b"; ctx.fillRect(-ent.w * 0.55, -ent.h * 0.28, ent.w * 0.22, ent.h * 0.56);
        ctx.fillStyle = "#ff6b00";
        ctx.beginPath();
        ctx.roundRect(-ent.w * 0.35, -ent.h * 0.42, ent.w * 0.58, ent.h * 0.84, 6);
        ctx.fill();
        ctx.fillRect(ent.w * 0.18, -ent.h * 0.22, ent.w * 0.32, ent.h * 0.44);
        ctx.fillStyle = "#801b00";
        ctx.beginPath(); ctx.arc(0, 0, ent.h * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        } else if (ent.isIsoBlock) {
        ctx.fillStyle = ent.isSlideBridge ? "#060e1a" : "#122b2a";
        ctx.fillRect(-ent.w / 2, -ent.h / 2 + 14, ent.w, ent.h);
        ctx.fillStyle = ent.isSlideBridge ? "#0d1f36" : "#1f4745";
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, 16);
      } else if (ent.isIsoPyramid) {
        ctx.fillStyle = ent.isRubyPyr ? "#b30000" : "#0b1c1b";
        ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, ent.h / 2); ctx.lineTo(0, ent.h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = ent.isRubyPyr ? "#ff2a2a" : "#163331";
        ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(0, ent.h / 2); ctx.lineTo(-ent.w / 2, ent.h / 2); ctx.closePath(); ctx.fill();
     } else if (ent.isIsoCube) {
        // Efeito Squash/Slide achatado quando desliza no chão no Iso Jump Slide
        const isSquash = ent.isoSlideMode && ent.isoAlt <= 0 && Math.floor(performance.now() / 320) % 2 === 0;
        const sx = isSquash ? 1.28 : 1;
        const sy = isSquash ? 0.44 : 1;
        const offY = isSquash ? ent.h * 0.28 : 0;
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect((-ent.w * sx) / 2, (-ent.h * sy) / 2 + offY, ent.w * sx, ent.h * sy);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect((-ent.w * sx) / 2, (-ent.h * sy) / 2 + offY, ent.w * sx * 0.72, ent.h * sy * 0.72);
            } else if (ent.isWhiteStep) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, [8, 8, 0, 0]); ctx.fill();
      } else if (ent.isDarkPillar) {
        ctx.fillStyle = "#120f14";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, [10, 10, 0, 0]); ctx.fill();
      } else if (ent.isWhiteRamp) {
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2 + 5, ent.w, ent.h, 6); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 6); ctx.fill();
      } else if (ent.isSlopeHill) {
        ctx.fillStyle = "#090d12";
        ctx.beginPath();
        ctx.moveTo(-ent.w * 0.72, ent.h / 2);
        ctx.lineTo(-ent.w * 0.25, -ent.h / 2);
        ctx.lineTo(ent.w / 2, -ent.h / 2);
        ctx.lineTo(ent.w / 2, ent.h / 2);
        ctx.closePath(); ctx.fill();
      } else if (ent.isWhiteDiamond) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, 0); ctx.lineTo(0, ent.h / 2); ctx.lineTo(-ent.w / 2, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#c0c0c0";
        ctx.beginPath(); ctx.moveTo(0, -ent.h * 0.26); ctx.lineTo(ent.w * 0.26, 0); ctx.lineTo(0, ent.h * 0.26); ctx.lineTo(-ent.w * 0.26, 0); ctx.closePath(); ctx.fill();
      } else if (ent.isGoldCube) {
        ctx.shadowColor = "#ffaa00"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#ff9900";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 4); ctx.fill();
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(-ent.w * 0.22, -ent.h * 0.22, ent.w * 0.44, ent.h * 0.44);
        ctx.shadowBlur = 0;
      } else if (ent.isBlueTriShip) {
        ctx.shadowColor = "#0096ff"; ctx.shadowBlur = 14;
        ctx.fillStyle = "#0088ff";
        ctx.beginPath();
        ctx.moveTo(0, -ent.h * 0.55);
        ctx.lineTo(ent.w * 0.52, ent.h * 0.42);
        ctx.lineTo(-ent.w * 0.52, ent.h * 0.42);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#00c3ff";
        ctx.beginPath();
        ctx.moveTo(0, -ent.h * 0.25);
        ctx.lineTo(ent.w * 0.24, ent.h * 0.22);
        ctx.lineTo(-ent.w * 0.24, ent.h * 0.22);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isGlowBall) {
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 18;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe5ec";
        ctx.beginPath(); ctx.arc(0, 0, ent.w * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isGravityOrb) {
        ctx.shadowColor = "#ff5500"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff4500";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff8c00";
        ctx.beginPath(); ctx.arc(0, 0, ent.w * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isChainBall) {
        // Desenha as duas correntes de elos azuis ligadas aos blocos do topo
        const drawChain = (ax, ay, bx, by, isCut) => {
          const links = 11;
          ctx.strokeStyle = "#66b3ff"; ctx.lineWidth = 3;
          for (let i = 1; i <= links; i++) {
            const t = i / (links + 1);
            if (isCut && t > 0.35 && t < 0.72) continue;
            const lx = ax + (bx - ax) * t - ent.x;
            const ly = ay + (by - ay) * t - ent.y + (isCut && t >= 0.72 ? 22 : 0);
            ctx.strokeRect(lx - 4, ly - 5, 8, 10);
          }
        };
        drawChain(145, 45, ent.x, ent.y, ent.cutLeft);
        drawChain(255, 45, ent.x, ent.y, ent.cutRight);

        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

        if (ent.scissorActive) {
          const sx = ent.scissorX - ent.x, sy = 165 - ent.y;
          ctx.fillStyle = "#111"; ctx.font = "bold 32px Arial"; ctx.textAlign = "center";
          ctx.fillText("✂", sx, sy); ctx.textAlign = "start";
        }
      } else if (ent.isAnchor) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 12); ctx.fill();
      } else if (ent.isBucket) {
        ctx.fillStyle = "#111922";
        ctx.fillRect(-65, -24, 24, 52);
        ctx.fillRect(41, -24, 24, 52);
        ctx.fillRect(-65, 4, 130, 24);
      } else if (ent.isLauncher) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 12); ctx.fill();
        const ang = ent.aimAngle || -0.85;
        for (let d = 1; d <= 5; d++) {
          ctx.fillStyle = `rgba(180, 245, 255, ${0.75 - d * 0.12})`;
          ctx.beginPath(); ctx.arc(Math.cos(ang) * (24 + d * 11), Math.sin(ang) * (24 + d * 11), 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(Math.cos(ang) * 48, Math.sin(ang) * 48, 10, 0, Math.PI * 2); ctx.fill();
      } else if (ent.isHoop) {
        ctx.fillStyle = "#00b4ff";
        for (let r = 0; r < 3; r++) {
          for (let c2 = -2; c2 <= 2; c2++) {
            ctx.beginPath(); ctx.arc(c2 * 16 + r * 6, 16 + r * 13, 5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.strokeStyle = "#39ff14"; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.ellipse(0, 0, 50, 14, 0, 0, Math.PI * 2); ctx.stroke();
          } else if (ent.isTwitchCube) {
        if (ent.twitchTrail && ent.twitchTrail.length > 1) {
          for (let i = 0; i < ent.twitchTrail.length; i++) {
            const tr = ent.twitchTrail[i];
            const ratio = (i + 1) / ent.twitchTrail.length;
            ctx.fillStyle = `rgba(255, 255, 255, ${ratio * 0.55})`;
            const sz = ent.w * (0.25 + ratio * 0.65);
            ctx.beginPath();
            ctx.roundRect(tr.x - ent.x - sz / 2, tr.y - ent.y - sz / 2, sz, sz, 6);
            ctx.fill();
          }
        }
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 8); ctx.fill();
        ctx.fillStyle = "#bfefff";
        ctx.beginPath(); ctx.roundRect(-ent.w * 0.34, -ent.h * 0.34, ent.w * 0.68, ent.h * 0.68, 5); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isCrimsonComet) {
        const tailGrad = ctx.createLinearGradient(0, -140, 0, 0);
        tailGrad.addColorStop(0, "rgba(255, 0, 76, 0)");
        tailGrad.addColorStop(1, "rgba(255, 0, 76, 0.75)");
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(-3, -140); ctx.lineTo(3, -140); ctx.lineTo(10, 0); ctx.lineTo(-10, 0);
        ctx.closePath(); ctx.fill();
        ctx.shadowColor = "#ff004c"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff004c";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isHaloDot) {
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
               } else if (ent.isShootBot) {
        ctx.fillStyle = "#16302b"; ctx.fillRect(-2, -34, 4, 12);
        ctx.shadowColor = "#00ff88"; ctx.shadowBlur = 12; ctx.fillStyle = "#00ff88";
        ctx.beginPath(); ctx.arc(0, -37, 7, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = "#16302b"; ctx.beginPath(); ctx.roundRect(18, -6, 13, 15, 3); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(-22, 18); ctx.lineTo(-19, -8); ctx.quadraticCurveTo(-16, -24, 0, -24); ctx.quadraticCurveTo(16, -24, 19, -8); ctx.lineTo(22, 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#7a8584"; ctx.beginPath(); ctx.roundRect(-22, 12, 44, 10, 5); ctx.fill();
        ctx.fillStyle = "#6c7575"; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      } else if (ent.isStackController) {
        const blocks = ent.stackBlocks || new Array();
        blocks.forEach(b => {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x - ent.x - b.w / 2, b.y - ent.y - b.h / 2, b.w, b.h);
        });
        if (ent.activeBlock) {
          const ab = ent.activeBlock;
          ctx.fillStyle = ab.color;
          ctx.fillRect(ab.x - ent.x - ab.w / 2, ab.y - ent.y - ab.h / 2, ab.w, ab.h);
        }
      } else if (ent.isSwipeBoard) {
        ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-150, -150, 300, 300, 14); ctx.stroke();
        for (let i = 1; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(-150 + i * 100, -150); ctx.lineTo(-150 + i * 100, 150); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-150, -150 + i * 100); ctx.lineTo(150, -150 + i * 100); ctx.stroke();
        }
        const holes = ent.holes || new Array();
        holes.forEach(h => {
          ctx.shadowColor = "#000000"; ctx.shadowBlur = 16; ctx.fillStyle = "#08070a";
          ctx.beginPath(); ctx.arc(-100 + h[1] * 100, -100 + h[0] * 100, 32, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        });
        if (ent.gemCell) {
          ctx.fillStyle = "#00f5ff";
          ctx.beginPath(); ctx.arc(-100 + ent.gemCell[1] * 100, -100 + ent.gemCell[0] * 100, 14, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 14; ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-132 + (ent.tileC || 0) * 100, -132 + (ent.tileR || 0) * 100, 64, 64, 10); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isBumper) {
        ctx.shadowColor = "#00f5ff"; ctx.shadowBlur = 14;
        ctx.fillStyle = "#0096c7";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, ent.w * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isPopLock) {
        ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 24;
        ctx.beginPath(); ctx.arc(0, 0, 105, 0, Math.PI * 2); ctx.stroke();
        const tx = Math.cos(ent.targetAngle || 0.6) * 105, ty = Math.sin(ent.targetAngle || 0.6) * 105;
        ctx.fillStyle = "#ffd60a";
        ctx.beginPath(); ctx.arc(tx, ty, 13, 0, Math.PI * 2); ctx.fill();
        const ang = ent.lockAngle || 0;
        ctx.save(); ctx.rotate(ang);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(78, -5, 48, 10, 5); ctx.fill();
        ctx.restore();
      } else if (ent.isTdTurret) {
        const dir = ent.turretDir || "up";
        // Cano roxo-metálico apontando para Up, Right, Left ou Down
        ctx.fillStyle = "#5b4b6e";
        if (dir === "up") { ctx.beginPath(); ctx.roundRect(-8, -36, 16, 18, 6); ctx.fill(); }
        if (dir === "down") { ctx.beginPath(); ctx.roundRect(-8, 18, 16, 18, 6); ctx.fill(); }
        if (dir === "left") { ctx.beginPath(); ctx.roundRect(-36, -8, 18, 16, 6); ctx.fill(); }
        if (dir === "right") { ctx.beginPath(); ctx.roundRect(18, -8, 18, 16, 6); ctx.fill(); }
        // Base 3D sombreada + cubo branco brilhante
        ctx.fillStyle = "#120e1c";
        ctx.beginPath(); ctx.roundRect(-24, -14, 48, 44, 8); ctx.fill();
        const grad = ctx.createLinearGradient(0, -24, 0, 22);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.65, "#dcd6e8");
        grad.addColorStop(1, "#5c5270");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.roundRect(-24, -24, 48, 44, 8); ctx.fill();
      } else if (ent.isTdEnemy) {
        ctx.shadowColor = "#ff004c"; ctx.shadowBlur = 18;
        ctx.fillStyle = "#ff004c";
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff4d88";
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isTdController) {
        // Retículo roxo no ponto selecionado
        const cx = (ent.cursorX || 110) - ent.x, cy = (ent.cursorY || 540) - ent.y;
        ctx.strokeStyle = "#8a70b8"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(cx - 22, cy - 22, 44, 44, 10); ctx.stroke();
        ctx.fillStyle = "#8a70b8";
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - 2, cy - 32, 4, 6); ctx.fillRect(cx - 2, cy + 26, 4, 6);
        ctx.fillRect(cx - 32, cy - 2, 6, 4); ctx.fillRect(cx + 26, cy - 2, 6, 4);
        // Ícone circular de martelo/ferramenta no canto inferior esquerdo
        const bx = 62 - ent.x, by = 715 - ent.y;
        ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(bx, by, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.font = "bold 28px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🛠", bx, by + 2); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.isLockCube) {
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 18;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 8); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isLockBracket) {
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 18;
        ctx.fillStyle = "#ffffff";
        // Barra superior do U invertido
        ctx.beginPath(); ctx.roundRect(-60, -36, 120, 34, 7); ctx.fill();
        // Perna esquerda e perna direita deixando o vão central de 52px
        ctx.beginPath(); ctx.roundRect(-60, -10, 34, 46, 7); ctx.fill();
        ctx.beginPath(); ctx.roundRect(26, -10, 34, 46, 7); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isRedGlowBall) {
        ctx.shadowColor = "#ff0a1e"; ctx.shadowBlur = 20;
        ctx.fillStyle = "#ff0a1e";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isNeonRing) {
        ctx.shadowColor = ent.color; ctx.shadowBlur = 14;
        ctx.strokeStyle = ent.color; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(0, 0, ent.w / 2, ent.h / 2, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (ent.isGateWall) {
        ctx.fillStyle = "#06080a";
        if (!ent.opened) {
          ctx.fillRect(-ent.w / 2, -225, ent.w, 450);
        } else {
          const topH = Math.max(0, (ent.gapY - 62));
          const botY = (ent.gapY + 62) - 225;
          ctx.fillRect(-ent.w / 2, -225, ent.w, topH);
          ctx.fillRect(-ent.w / 2, botY, ent.w, 450 - (ent.gapY + 62));
        }
      } else if (ent.isFlameDrop) {
        const g = ctx.createLinearGradient(0, -45, 0, 10);
        g.addColorStop(0, "rgba(255,60,0,0)");
        g.addColorStop(1, "rgba(255,60,0,0.8)");
        ctx.fillStyle = g;
        ctx.fillRect(-2, -45, 4, 50);
        ctx.shadowColor = "#ff3c00"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#ff3c00";
        ctx.fillRect(-4, -6, 8, 12);
        ctx.shadowBlur = 0;
      } else if (ent.isPivotRing) {
        const R = 112, ang = ent.pivotAngle || 0.5;
        ctx.strokeStyle = "#080a12"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();

        ctx.shadowColor = "#00ffa3"; ctx.shadowBlur = 14;
        ctx.strokeStyle = "#00ffa3"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, R, ang - Math.PI, ang); ctx.stroke();

        const ox = Math.cos(ang) * R, oy = Math.sin(ang) * R;
        ctx.fillStyle = "#00ffa3";
        ctx.beginPath(); ctx.arc(ox, oy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-ox, -oy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (ent.isRoundBar) {
        ctx.fillStyle = "#050508";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h, 12); ctx.fill();
      } else if (ent.isPrismNode) {
        ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-48, 0); ctx.lineTo(48, 0); ctx.stroke();
        ctx.shadowColor = ent.color; ctx.shadowBlur = 12;
        ctx.fillStyle = ent.color;
        ctx.fillRect(-8, -8, 16, 16);
        ctx.shadowBlur = 0;
      } else if (ent.isPlanet) {
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath(); ctx.arc(0, 0, ent.planetR + 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#00e68a";
        ctx.beginPath(); ctx.arc(0, 0, ent.planetR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#00c978";
        ctx.beginPath(); ctx.arc(0, 0, ent.planetR * 0.84, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "character" && ent.orbitPlayer) {
        ctx.fillStyle = "#4a0080";
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#b5179e"; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f72585"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "character" || ent.type === "coin" || ent.isRemotePlayer || ent.type === "enemy_robo" || ent.isRivalRobo) {
        if (ent.color === "#ff2a85") { ctx.shadowColor = "#ff2a85"; ctx.shadowBlur = 10; }
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        if (ent.isRemotePlayer || ent.type === "enemy_robo" || ent.isRivalRobo) {
          ctx.fillStyle = "#12151f";
          const eyeX = (ent.vx || 0) >= 0 ? 4 : -10;
          ctx.fillRect(eyeX, -6, 5, 5);
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 11px Arial";
          ctx.textAlign = "center";
          ctx.fillText("RIVAL", 0, -ent.h / 2 - 6);
          ctx.textAlign = "start";
        }
      } else if (ent.type === "enemy") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, ent.h / 2); ctx.lineTo(-ent.w / 2, ent.h / 2); ctx.closePath(); ctx.fill();
     } else if (ent.type === "physics_object") {
        if (ent.isChainLink) {
          ctx.fillStyle = ent.color || "#ffffff";
          ctx.beginPath(); ctx.roundRect(-8, -13, 16, 26, 6); ctx.fill();
          ctx.fillStyle = "#1b75d1";
          ctx.beginPath(); ctx.roundRect(-3, -7, 6, 14, 3); ctx.fill();
        } else if (ent.shape === "circle") {
          const r = Math.min(ent.w, ent.h) / 2;
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.45)";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(r - 2, 0);
          ctx.stroke();
        } else {
          ctx.fillStyle = ent.color;
          ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
          ctx.strokeStyle = "rgba(0,0,0,0.45)";
          ctx.lineWidth = 2;
          ctx.strokeRect(-ent.w / 2 + 2, -ent.h / 2 + 2, ent.w - 4, ent.h - 4);
          ctx.beginPath();
          ctx.moveTo(-ent.w / 2 + 3, -ent.h / 2 + 3);
          ctx.lineTo(ent.w / 2 - 3, ent.h / 2 - 3);
          ctx.stroke();
        }
      } else if (ent.type === "weapon") {
        if (typeof BB.drawWeaponSprite === "function") {
          BB.drawWeaponSprite(ctx, ent.weaponModel || "glocker_g69", ent.w, ent.h);
        }
      } else if (ent.type === "ammo_box") {
        ctx.fillStyle = ent.color || "#2ecc71";
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.strokeStyle = "#111"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 + 1, -ent.h / 2 + 1, ent.w - 2, ent.h - 2);
        ctx.fillStyle = "#f1c40f";
        ctx.fillRect(-ent.w * 0.25, -ent.h * 0.25, ent.w * 0.14, ent.h * 0.5);
        ctx.fillRect(-ent.w * 0.05, -ent.h * 0.25, ent.w * 0.14, ent.h * 0.5);
        ctx.fillRect(ent.w * 0.15, -ent.h * 0.25, ent.w * 0.14, ent.h * 0.5);
      } else if (ent.type === "exploding_crate") {
        ctx.fillStyle = ent.color || "#d63031";
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.strokeStyle = "#ffeaa7"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 + 2, -ent.h / 2 + 2, ent.w - 4, ent.h - 4);
        ctx.beginPath();
        ctx.moveTo(-ent.w / 2 + 3, -ent.h / 2 + 3); ctx.lineTo(ent.w / 2 - 3, ent.h / 2 - 3);
        ctx.moveTo(ent.w / 2 - 3, -ent.h / 2 + 3); ctx.lineTo(-ent.w / 2 + 3, ent.h / 2 - 3);
        ctx.stroke();
      } else if (ent.type === "laser_beam") {
        const col = ent.color || "#00e5ff";
        const isOn = ent._laserOn !== false;
        ctx.fillStyle = "#2d3436";
        ctx.fillRect(-ent.w / 2 - 4, -6, 8, 12);
        ctx.fillRect(ent.w / 2 - 4, -6, 8, 12);
        if (isOn) {
          ctx.save();
          ctx.shadowColor = col; ctx.shadowBlur = 14;
          ctx.strokeStyle = col; ctx.lineWidth = (ent.laserStyle || "lightning") === "lightning" ? 3 : Math.max(4, ent.h * 0.45);
          ctx.beginPath();
          if ((ent.laserStyle || "lightning") === "lightning") {
            const segs = Math.max(5, Math.floor(ent.w / 16));
            ctx.moveTo(-ent.w / 2, 0);
            for (let s = 1; s < segs; s++) {
              const lx = -ent.w / 2 + (ent.w / segs) * s;
              const ly = (Math.random() - 0.5) * ent.h;
              ctx.lineTo(lx, ly);
            }
            ctx.lineTo(ent.w / 2, 0);
          } else {
            ctx.moveTo(-ent.w / 2, 0); ctx.lineTo(ent.w / 2, 0);
          }
          ctx.stroke();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.restore();
        }
      } else if (ent.type === "wind_zone") {
        const col = ent.color || "#74b9ff";
        const t = performance.now() / 160;
        ctx.save();
        ctx.beginPath(); ctx.rect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.clip();
        ctx.fillStyle = col; ctx.globalAlpha = 0.1;
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
        const lines = Math.max(3, Math.floor(ent.w / 24));
        for (let i = 0; i < lines; i++) {
          const lx = -ent.w / 2 + 12 + i * ((ent.w - 24) / Math.max(1, lines - 1));
          const offset = ((t * 28 + i * 37) % ent.h);
          const ly = (ent.windForceY ?? -1.15) <= 0 ? (ent.h / 2 - offset) : (-ent.h / 2 + offset);
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 24); ctx.stroke();
        }
        ctx.restore();
      } else if (ent.type === "checkpoint") {
        ctx.fillStyle = "#888"; ctx.fillRect(-3, -ent.h / 2, 4, ent.h);
        ctx.fillStyle = ent.color; ctx.fillRect(1, -ent.h / 2, ent.w - 4, 18);
      } else if (ent.type === "particle_emitter") {
        // Invisível durante o gameplay (apenas emite partículas)
      } else if (ent.type === "gravity_portal" || ent.isGravPortal) {
        const col = ent.color || "#00e5ff";
        const pulse = Math.sin(performance.now() / 140) * 3;
        ctx.shadowColor = col; ctx.shadowBlur = 16;
        ctx.fillStyle = col; ctx.globalAlpha = 0.35;
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 - pulse * 0.4, -ent.h / 2, ent.w + pulse * 0.8, ent.h);
        ctx.shadowBlur = 0;
      } else if (ent.type === "teleporter") {
        const pulse = Math.sin(performance.now() / 160) * 3;
        ctx.shadowColor = ent.color; ctx.shadowBlur = 14;
        ctx.strokeStyle = ent.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, Math.max(6, ent.w / 2 + pulse), Math.max(6, ent.h / 2 + pulse), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = ent.color; ctx.globalAlpha = 0.28; ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      } else if (ent.type === "flag") {
        // Bandeira com ondulação senoidal contínua (funciona com imagem ou cor sólida)
        const t = performance.now() / (180 / (ent.flagSpeed || 4));
        const amp = ent.flagAmp || 6;
        const hw = ent.w / 2, hh = ent.h / 2;
        if (hasSprite) {
          const slices = 16;
          const sw = img.naturalWidth / slices;
          const dw = ent.w / slices;
          for (let s = 0; s < slices; s++) {
            const ratio = s / slices;
            const wy = Math.sin(t + ratio * 5) * amp * ratio;
            ctx.drawImage(
              img,
              s * sw, 0, sw, img.naturalHeight,
              -hw + s * dw, -hh + wy, dw + 0.6, ent.h
            );
          }
        } else {
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          for (let x = -hw; x <= hw; x += 6) {
            const wy = -hh + Math.sin(t + x * 0.08) * amp * ((x + hw) / ent.w);
            if (x === -hw) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
          }
          for (let x = hw; x >= -hw; x -= 6) {
            const wy = hh + Math.sin(t + x * 0.08) * amp * ((x + hw) / ent.w);
            ctx.lineTo(x, wy);
          }
          ctx.closePath(); ctx.fill();
        }
      } else if (ent.type === "mirror") {
        // Superfície espelhada: desenha imagem PNG tingida + reflexo em tempo real por cima
        const range = Math.max(10, ent.mirrorReflectH || 55);
        const t = performance.now() / 180;
        const hw = ent.w / 2, hh = ent.h / 2;

        ctx.save();
        ctx.beginPath();
        ctx.rect(-hw, -hh, ent.w, ent.h);
        ctx.clip();

        if (hasSprite) {
          const tintedMirror = this.getTintedImg(img, ent.color);
          ctx.drawImage(tintedMirror || img, -hw, -hh, ent.w, ent.h);
        } else {
          ctx.fillStyle = ent.color || "#bdc3c7";
          ctx.globalAlpha = 0.35;
          ctx.fillRect(-hw, -hh, ent.w, ent.h);

          const grad = ctx.createLinearGradient(0, -hh, 0, hh);
          grad.addColorStop(0, "rgba(255,255,255,0.22)");
          grad.addColorStop(1, "rgba(0,0,0,0.18)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = grad;
          ctx.fillRect(-hw, -hh, ent.w, ent.h);
        }

        // Reflete entidades (e seus sprites PNG, se houver) dentro do Reflect Range
        for (const other of sortedEntities) {
          if (other === ent || other.collected || ["light", "trail", "mirror", "flag", "path", "particle_emitter"].includes(other.type)) continue;
          const distY = (ent.y - hh) - (other.y + other.h / 2);
          if (Math.abs(other.x - ent.x) <= hw + other.w / 2 && distY >= -other.h && distY <= range) {
            const fadeByDist = Math.max(0.15, 1 - Math.max(0, distY) / range);
            const relX = other.x - ent.x;
            const otherImg = this.getImg(this.getEntityFrame(other));
            const hasOtherImg = otherImg && otherImg.complete && otherImg.naturalWidth > 0;
            const slices = 10;
            const sliceH = other.h / slices;

            for (let s = 0; s < slices; s++) {
              const waveX = ent.mirrorWave !== false ? Math.sin(t + s * 1.1) * 3.5 : 0;
              ctx.globalAlpha = (1 - s / slices) * 0.72 * fadeByDist;
              const destY = -hh + Math.max(0, distY) + s * sliceH;
              if (hasOtherImg) {
                const srcY = otherImg.naturalHeight - ((s + 1) / slices) * otherImg.naturalHeight;
                const srcH = otherImg.naturalHeight / slices;
                ctx.drawImage(
                  otherImg,
                  0, srcY, otherImg.naturalWidth, srcH,
                  relX - other.w / 2 + waveX, destY, other.w, sliceH + 0.6
                );
              } else {
                ctx.fillStyle = other.color || "#ffffff";
                const rw = other.type === "character" || other.type === "coin"
                  ? other.w * Math.sin(((s + 0.5) / slices) * Math.PI)
                  : other.w;
                ctx.fillRect(relX - rw / 2 + waveX, destY, rw, sliceH + 0.6);
              }
            }
            ctx.globalAlpha = 1;
          }
        }
        ctx.restore();
      } else if (ent.type === "trail") {
        // Desenha o rastro em coordenadas globais do mundo (com imagem ou faixa contínua)
        ctx.rotate(-(((ent.rot || 0) * Math.PI) / 180));
        const pts = ent._pts || [];
        const maxW = ent.trailWidth || 16;
        if (hasSprite) {
          for (let i = 0; i < pts.length; i++) {
            const ratio = (i + 1) / pts.length;
            const sz = Math.max(4, maxW * 1.4 * ratio);
            ctx.globalAlpha = ratio * 0.85;
            ctx.drawImage(img, pts[i].x - ent.x - sz / 2, pts[i].y - ent.y - sz / 2, sz, sz);
          }
        } else {
          for (let i = 1; i < pts.length; i++) {
            const ratio = i / pts.length;
            ctx.strokeStyle = ent.color || "#ffffff";
            ctx.globalAlpha = ratio * 0.85;
            ctx.lineWidth = Math.max(1, maxW * ratio);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(pts[i - 1].x - ent.x, pts[i - 1].y - ent.y);
            ctx.lineTo(pts[i].x - ent.x, pts[i].y - ent.y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      } else if (ent.type === "light") {
        // Luz com formato da imagem PNG importada + cor selecionada e raio ajustável
        const r = ent.lightRadius || 210;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (hasSprite) {
          const tintedLight = this.getTintedImg(img, ent.color);
          const scaleFactor = r / 100;
          const dw = ent.w * scaleFactor;
          const dh = ent.h * scaleFactor;
          ctx.drawImage(tintedLight || img, -dw / 2, -dh / 2, dw, dh);
        } else {
          const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
          grad.addColorStop(0, ent.color || "#ffffff");
          grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

        if (ent.castShadow) {
          for (const obj of sortedEntities) {
            if (obj === ent || obj.collected || obj.shape === "none" || !["platform", "enemy", "character", "physics_object", "exploding_crate"].includes(obj.type)) continue;
            const dx = obj.x - ent.x, dy = obj.y - ent.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 2 || dist >= r) continue;

            const ang = Math.atan2(dy, dx);
            const shadowLen = r * 1.45;
            ctx.fillStyle = "rgba(0, 0, 0, 0.38)";

            if (obj.shape === "circle") {
              // Sombra com silhueta redonda (tangentes exatas ao círculo)
              const rad = Math.min(obj.w, obj.h) / 2;
              const perp = ang + Math.PI / 2;
              const p1x = dx + Math.cos(perp) * rad, p1y = dy + Math.sin(perp) * rad;
              const p2x = dx - Math.cos(perp) * rad, p2y = dy - Math.sin(perp) * rad;
              const a1 = Math.atan2(p1y, p1x);
              const a2 = Math.atan2(p2y, p2x);
              ctx.beginPath();
              ctx.moveTo(p1x, p1y);
              ctx.lineTo(p1x + Math.cos(a1) * shadowLen, p1y + Math.sin(a1) * shadowLen);
              ctx.lineTo(p2x + Math.cos(a2) * shadowLen, p2y + Math.sin(a2) * shadowLen);
              ctx.lineTo(p2x, p2y);
              ctx.closePath();
              ctx.fill();
            } else {
              // Sombra com silhueta quadrada/retangular (usa os cantos mais externos do bloco)
              const hw = obj.w / 2, hh = obj.h / 2;
              const corners = [
                { x: dx - hw, y: dy - hh },
                { x: dx + hw, y: dy - hh },
                { x: dx + hw, y: dy + hh },
                { x: dx - hw, y: dy + hh }
              ];
              let minC = corners[0], maxC = corners[0], minRel = Infinity, maxRel = -Infinity;
              for (const c of corners) {
                const rel = Math.atan2(Math.sin(Math.atan2(c.y, c.x) - ang), Math.cos(Math.atan2(c.y, c.x) - ang));
                if (rel < minRel) { minRel = rel; minC = c; }
                if (rel > maxRel) { maxRel = rel; maxC = c; }
              }
              const aMin = Math.atan2(minC.y, minC.x);
              const aMax = Math.atan2(maxC.y, maxC.x);
              ctx.beginPath();
              ctx.moveTo(minC.x, minC.y);
              ctx.lineTo(minC.x + Math.cos(aMin) * shadowLen, minC.y + Math.sin(aMin) * shadowLen);
              ctx.lineTo(maxC.x + Math.cos(aMax) * shadowLen, maxC.y + Math.sin(aMax) * shadowLen);
              ctx.lineTo(maxC.x, maxC.y);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
      } else if (ent.type === "chain_cutter") {
        // Invisível durante o gameplay (ativa o corte com o mouse/toque)
      } else if (ent.type === "path") {
        // Invisível no gameplay (guia as entidades silenciosamente)
      } else {
        ctx.fillStyle = ent.color; ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }

      if (ent.type === "enemy" && ent._hasWeapon && typeof BB.drawWeaponSprite === "function") {
        ctx.save();
        if (ent.chasePlayer && ent._aimAngle !== undefined) {
          ctx.rotate(ent._aimAngle);
          if (Math.cos(ent._aimAngle) < 0) ctx.scale(1, -1);
          ctx.translate(14, 0);
        } else {
          if ((ent._facing || -1) === -1) ctx.scale(-1, 1);
          ctx.translate(12, 2);
        }
        BB.drawWeaponSprite(ctx, ent._weaponModel || "glocker_g69", ent._weaponW || 32, ent._weaponH || 18);
        ctx.restore();
      }

      if (this.debug && ent.shape !== "none") {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
        if (ent.shape === "circle") {
          const csx = ent.colScaleX ?? 1;
          const cox = (ent.colOffsetX ?? 0) * ent.w, coy = (ent.colOffsetY ?? 0) * ent.h;
          ctx.beginPath();
          ctx.arc(cox, coy, (Math.min(ent.w, ent.h) / 2) * csx, 0, Math.PI * 2);
          ctx.stroke();
        } else if (Array.isArray(ent.colPoints) && ent.colPoints.length >= 3) {
          ctx.beginPath();
          ent.colPoints.forEach((pt, idx) => {
            const px = pt.x * ent.w, py = pt.y * ent.h;
            if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.stroke();
        } else {
          ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        }
      }
      ctx.restore();
    }

    ctx.save();
    for (const b of this.bullets) {
      const bImg = b.sprite ? this.getImg(b.sprite) : null;
      if (bImg && bImg.complete && bImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy || 0, b.vx || 1));
        const bw = b.w || 16, bh = b.h || 12;
        ctx.drawImage(bImg, -bw / 2, -bh / 2, bw, bh);
        ctx.restore();
      } else if (b.isCyanPlasma) {
        ctx.shadowColor = "#00f5ff"; ctx.shadowBlur = 12; ctx.fillStyle = "#00f5ff";
        ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
      } else if (b.isGreenTri) {
        ctx.shadowColor = "#00ff44"; ctx.shadowBlur = 8; ctx.fillStyle = "#00ff44";
        ctx.beginPath(); ctx.moveTo(b.x, b.y - 9); ctx.lineTo(b.x + 8, b.y + 7); ctx.lineTo(b.x - 8, b.y + 7); ctx.closePath(); ctx.fill();
      } else {
        const bCol = b.color || "#ff6b00";
        const bw = Number(b.w) || 14;
        const bh = Number(b.h) || 10;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy || 0, b.vx || 1));
        ctx.shadowColor = bCol; ctx.shadowBlur = 10; ctx.fillStyle = bCol;
        ctx.beginPath();
        if (b.isBall) {
          ctx.arc(0, 0, Math.max(13, bw / 2), 0, Math.PI * 2);
        } else {
          ctx.ellipse(0, 0, bw / 2, bh / 2, 0, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    for (const eb of this.enemyBullets) {
      const ebImg = eb.sprite ? this.getImg(eb.sprite) : null;
      if (ebImg && ebImg.complete && ebImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(eb.x, eb.y);
        ctx.rotate(Math.atan2(eb.vy || 0, eb.vx || 1));
        ctx.drawImage(ebImg, -(eb.w || 12) / 2, -(eb.h || 8) / 2, eb.w || 12, eb.h || 8);
        ctx.restore();
      } else {
        ctx.fillStyle = eb.color || "#ff4757";
        ctx.fillRect(eb.x - eb.w / 2, eb.y - eb.h / 2, eb.w, eb.h);
      }
    }

    // Desenha balões de Emote / Chat Rápido acima dos jogadores
    [this.player, ...this.entities.filter(e => e.isRemotePlayer)].forEach(actor => {
      if (!actor || actor.collected || !actor._emoteTimer || actor._emoteTimer <= 0) return;
      actor._emoteTimer--;
      ctx.save();
      ctx.font = "bold 13px Arial";
      const txt = actor._emoteText || "";
      const tw = ctx.measureText(txt).width + 16;
      const bx = actor.x - tw / 2;
      const by = actor.y - actor.h / 2 - 34;
      ctx.fillStyle = "rgba(15, 23, 30, 0.9)";
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx, by, tw, 24, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(txt, actor.x, by + 16);
      ctx.restore();
    });

    // Desenha o Ground FX (sombra / efeito no chão) do Ghost Jump sobre o chão/planeta
    if (this.player && Array.isArray(this.player._groundFxList) && this.player._groundFxList.length) {
      const p = this.player;
      for (let i = p._groundFxList.length - 1; i >= 0; i--) {
        const gfx = p._groundFxList[i];
        gfx.life--;
        if (gfx.graceFrames > 0) gfx.graceFrames--;
        if (gfx.life <= 0 || (gfx.graceFrames <= 0 && p.grounded && Math.abs(p.vy || 0) < 0.5 && (p.orbitAlt || 0) <= 1)) {
          p._groundFxList.splice(i, 1);
          continue;
        }
        const fIdx = Math.floor(((gfx.maxLife - gfx.life) / Math.max(1, 60 / gfx.fps))) % gfx.frames.length;
        const gImg = this.getImg(gfx.frames[fIdx]);
        const drawX = gfx.followPlayerX ? p.x : gfx.x;
        let drawY = gfx.y;
        if (gfx.followPlayerX) {
          const gSign = p.gravDir || 1;
          let bestY = gSign === 1 ? Infinity : -Infinity;
          for (const plat of this.entities) {
            if (plat === p || plat.collected) continue;
            if ((plat.type === "platform" && plat.isSolid !== false) || (plat.type === "physics_object" && plat.isSolid !== false)) {
              if (Math.abs(drawX - plat.x) <= (plat.w + p.w) / 2) {
                if (gSign === 1) {
                  const topY = plat.y - plat.h / 2;
                  if (topY >= p.y - 4 && topY < bestY) bestY = topY;
                } else {
                  const botY = plat.y + plat.h / 2;
                  if (botY <= p.y + 4 && botY > bestY) bestY = botY;
                }
              }
            }
          }
          if (Number.isFinite(bestY)) drawY = bestY;
        }
        const distH = gfx.isOrbit ? (p.orbitAlt || 0) : Math.abs(p.y - drawY);
        const distScale = Math.max(0.45, 1 - Math.min(0.55, distH / 260));
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate((gfx.rot * Math.PI) / 180);
        ctx.globalAlpha = Math.min(0.95, (gfx.life / gfx.maxLife) + 0.3) * distScale;
        if (gImg && gImg.complete && gImg.naturalWidth > 0) {
          ctx.drawImage(gImg, (-gfx.w * distScale) / 2, (-gfx.h * distScale) / 2, gfx.w * distScale, gfx.h * distScale);
        } else {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.ellipse(0, 0, (gfx.w * distScale) / 2, (gfx.h * distScale) / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / 35);
      const pImg = pt.sprite ? this.getImg(pt.sprite) : null;
      if (pImg && pImg.complete && pImg.naturalWidth > 0) {
        ctx.drawImage(pImg, pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    const wType = BB.project.weather && BB.project.weather.type;
    if (wType && wType !== "none") {
      ctx.save();
      for (const d of this.weatherDrops) {
        if (wType === "rain") {
          ctx.strokeStyle = "rgba(130, 200, 255, 0.55)"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 12); ctx.stroke();
        } else if (wType === "snow") {
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.beginPath(); ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2); ctx.fill();
        } else if (wType === "embers") {
          ctx.fillStyle = "rgba(255, 110, 30, 0.75)";
          ctx.fillRect(d.x, d.y, 3, 3);
        }
      }
      ctx.restore();
    }

    // Desenha a arma equipada rotacionada na mão do Player em direção ao mouse/toque
    if (this.player && this.player._hasWeapon && this.dieTimer === 0) {
      const p = this.player;
      let wAng = this.facing === -1 ? Math.PI : 0;
      if (p._manualRotated) {
        wAng = ((p.rot || 0) * Math.PI) / 180;
      } else if (this.aimActive) {
        wAng = Math.atan2((this.aimY + this.cameraY) - p.y, (this.aimX + this.cameraX) - p.x);
      }
      ctx.save();
      ctx.translate(p.x - Math.round(this.cameraX), p.y - Math.round(this.cameraY));
      ctx.rotate(wAng);
      if (Math.cos(wAng) < 0) ctx.scale(1, -1);
      ctx.translate(14, 0);
      if (typeof BB.drawWeaponSprite === "function") {
        BB.drawWeaponSprite(ctx, p._weaponModel || "glocker_g69", p._weaponW || 34, p._weaponH || 20);
      }
      ctx.restore();
    }

    // Desenha a Mira Visível (Crosshair) na posição exata do mouse ou toque na tela
    const showAim = this.aimActive && (
      (this.player && this.player._hasWeapon && this.player._showCrosshair !== false) ||
      this.entities.some(e => e.type === "weapon" && !e.collected && e.weaponMode === "turret_aim" && e.showAimCrosshair !== false)
    );
    if (showAim) {
      const cx = this.aimX, cy = this.aimY;
      const aimCol = (this.player && this.player.bulletColor) || "#00e5ff";
      ctx.save();
      ctx.strokeStyle = aimCol;
      ctx.shadowColor = aimCol;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.moveTo(cx - 19, cy); ctx.lineTo(cx - 7, cy);
      ctx.moveTo(cx + 7, cy); ctx.lineTo(cx + 19, cy);
      ctx.moveTo(cx, cy - 19); ctx.lineTo(cx, cy - 7);
      ctx.moveTo(cx, cy + 7); ctx.lineTo(cx, cy + 19);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    const activeHudKey = this._activeWorldUIScreen || "world_ui";
    this.drawUIList(ctx, BB.project.uiScreens[activeHudKey] || BB.project.uiScreens.world_ui);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 18px Arial";
    ctx.fillText(`SCORE: ${this.score}`, 20, 32);
    const activeRival = this.entities.find(e => e.isRemotePlayer && !e.collected);
    if (activeRival) {
      ctx.fillStyle = "#ff3b6b";
      ctx.fillText(`RIVAL: ${activeRival.rivalScore || 0}`, 165, 32);
    } else {
      ctx.fillStyle = "#e74c3c";
      ctx.fillText(`♥ ${"● ".repeat(Math.max(0, this.lives))}`, 175, 32);
    }
    ctx.fillStyle = "#f1c40f"; ctx.font = "bold 14px Arial";
    ctx.fillText(`★ BANK: ${BB.getSavedCoins()}`, 20, 54);
    const activeCoinObs = this.entities.find(e => e.type === "coin_observer" && !e.collected && e.coinShowHud !== false);
    if (activeCoinObs) {
      const rem = activeCoinObs._remainingCoins !== undefined
        ? activeCoinObs._remainingCoins
        : this.entities.filter(e => e.type === "coin" && !e.collected && !e.isHoop && !e.isBucket && !e.isLockBracket && !e.isBumper).length;
      ctx.fillStyle = rem === 0 ? "#2ecc71" : "#f1c40f";
      ctx.fillText(`🪙 COINS LEFT: ${rem}`, 20, this.player && this.player._hasWeapon ? 94 : 74);
    }
    const activeEnemyObs = this.entities.find(e => e.type === "enemy_observer" && !e.collected && e.enemyShowHud !== false);
    if (activeEnemyObs) {
      const remEn = activeEnemyObs._remainingEnemies !== undefined
        ? activeEnemyObs._remainingEnemies
        : this.entities.filter(e => e.type === "enemy" && !e.collected).length;
      ctx.fillStyle = remEn === 0 ? "#2ecc71" : "#ff4757";
      const lineY = 54 + (activeCoinObs ? 20 : 0) + (this.player && this.player._hasWeapon ? 20 : 0) + 20;
      ctx.fillText(`👾 ENEMIES LEFT: ${remEn}`, 20, lineY);
    }
    if (this.player && this.player._hasWeapon) {
      const ammoTxt = this.player._weaponMaxAmmo === 0 ? "∞" : `${this.player._weaponAmmo} / ${this.player._weaponMaxAmmo}`;
      ctx.fillStyle = (this.player._weaponMaxAmmo > 0 && this.player._weaponAmmo === 0) ? "#ff4757" : "#00e5ff";
      ctx.fillText(`🔫 AMMO: ${ammoTxt}`, 20, 74);
    }

    if (this.player && Array.isArray(this.player.components) && this.player.components.some(c => c.type === "health")) {
      ctx.fillStyle = "#2ecc71"; ctx.font = "bold 14px Arial";
      ctx.fillText(`✚ HP: ${Math.max(0, this.player._hp || 0)} / ${this.player._maxHp || 1}`, 175, 54);
    }

    if (this.activePower) {
      ctx.fillStyle = "#00e5ff"; ctx.font = "bold 13px Arial";
      ctx.fillText(`★ ${this.activePower.toUpperCase()} (${Math.ceil(this.powerTimer / 60)}s)`, 320, 31);
    }

      if (BB.project.templateCat === "tower_defense" && this.player && this.player.menuOpen) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
      ctx.fillRect(0, 0, c.width, c.height);
      const opts = [
        { dir: "up", label: "Up", cx: 70 },
        { dir: "right", label: "Right", cx: 175 },
        { dir: "left", label: "Left", cx: 280 },
        { dir: "down", label: "Down", cx: 385 }
      ];
      opts.forEach(o => {
        ctx.save();
        ctx.translate(o.cx, 165);
        ctx.fillStyle = "#5b4b6e";
        if (o.dir === "up") ctx.fillRect(-7, -34, 14, 16);
        if (o.dir === "down") ctx.fillRect(-7, 18, 14, 16);
        if (o.dir === "left") ctx.fillRect(-34, -7, 16, 14);
        if (o.dir === "right") ctx.fillRect(18, -7, 16, 14);
        ctx.fillStyle = this.player.selectedDir === o.dir ? "#00f5ff" : "#ffffff";
        ctx.beginPath(); ctx.roundRect(-22, -22, 44, 40, 8); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.font = "18px Arial"; ctx.textAlign = "center";
        ctx.fillText(o.label, 0, 48);
        ctx.restore();
      });
      ctx.fillStyle = "#cccccc"; ctx.font = "34px Arial"; ctx.textAlign = "center";
      ctx.fillText("Tap to go back", c.width / 2, 520);
      ctx.textAlign = "start";
    }

    if (this.status === "paused") {
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#f39c12"; ctx.font = "bold 32px Arial"; ctx.textAlign = "center";
      ctx.fillText("PAUSED", c.width / 2, 220); ctx.textAlign = "start";
    } else if (this.status === "gameover" || this.status === "win") {
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = this.status === "win" ? "#2ecc71" : "#e74c3c";
      ctx.font = "bold 36px Arial"; ctx.textAlign = "center";
      ctx.fillText(this.status === "win" ? "LEVEL COMPLETE!" : "GAME OVER", c.width / 2, 195);
      ctx.fillStyle = "#ffffff"; ctx.font = "16px Arial";
      ctx.fillText(`Final Score: ${this.score} — Clique em Restart para jogar novamente`, c.width / 2, 235);
      ctx.textAlign = "start";
    }
  },

  loop(now = performance.now()) {
    if (!this.running) return;
    if (!this._lastTime) this._lastTime = now;
    const dt = Math.min(100, now - this._lastTime);
    this._lastTime = now;
    this._accum = (this._accum || 0) + dt;
    const step = 1000 / 60;
    while (this._accum >= step) {
      this.update();
      this._accum -= step;
    }
    this.draw();
    this.rafId = requestAnimationFrame(t => this.loop(t));
  }
};

// =========================================================
// EXPORTAÇÃO HTML5 COMPLETA (SUPORTA TODOS OS 38 TEMPLATES)
// =========================================================
BB.buildStandaloneHTMLContent = function (packagedProject, target = "Mobile") {
  const isMobile = target === "Mobile" || target === "iOS" || target === "Android";
  const projCopy = JSON.parse(JSON.stringify(packagedProject));

  // Remove controles virtuais touch apenas na exportação exclusiva para PC
  if (!isMobile && projCopy.uiScreens && projCopy.uiScreens.world_ui) {
    projCopy.uiScreens.world_ui = projCopy.uiScreens.world_ui.filter(
      u => !["left", "right", "jump", "shoot"].includes(u.action)
    );
  }

  const kLeft = document.getElementById("ctrl-left")?.value || "ArrowLeft";
  const kRight = document.getElementById("ctrl-right")?.value || "ArrowRight";
  const kJump = document.getElementById("ctrl-jump")?.value || "Space";
  const kShoot = document.getElementById("ctrl-shoot")?.value || "KeyZ";

  if (!isMobile && projCopy.uiScreens && projCopy.uiScreens.main_menu) {
    const startBtn = projCopy.uiScreens.main_menu.find(u => u.action === "start") || { x: 400, y: 275 };
    projCopy.uiScreens.main_menu.push(
      {
        id: "mm_controls_1",
        type: "label",
        text: `CONTROLES: [${kLeft} / ${kRight}] Mover  •  [Shift] Correr`,
        action: "none",
        x: startBtn.x,
        y: startBtn.y + 56,
        w: 520,
        h: 24,
        fontSize: 13,
        color: "#f39c12"
      },
      {
        id: "mm_controls_2",
        type: "label",
        text: `[${kJump}] Pular/Ação  •  [${kShoot}] Atirar  •  [R] Reiniciar`,
        action: "none",
        x: startBtn.x,
        y: startBtn.y + 78,
        w: 520,
        h: 24,
        fontSize: 13,
        color: "#dcdcdc"
      }
    );
  }

  const title = BB.project.name || "Buildbox Game";
  const vp = BB.getViewportSize();
  const isPortrait = (projCopy.orientation || "landscape") === "portrait";
  const res1 = isPortrait ? { w: 450, h: 800, label: "450×800" } : { w: 800, h: 450, label: "800×450" };
  const res2 = isPortrait ? { w: 720, h: 1280, label: "720×1280" } : { w: 1280, h: 720, label: "1280×720" };
  const res3 = isPortrait ? { w: 1080, h: 1920, label: "1080×1920" } : { w: 1920, h: 1080, label: "1920×1080" };

  // Adiciona botão SHOP automaticamente no canto superior esquerdo do Main Menu exportado
  if (projCopy.uiScreens && projCopy.uiScreens.main_menu && !projCopy.uiScreens.main_menu.some(u => u.action === "open_shop")) {
    projCopy.uiScreens.main_menu.push({
      id: "mm_shop_btn",
      type: "nav_button",
      text: "★ SHOP",
      action: "open_shop",
      x: 78,
      y: 45,
      w: 112,
      h: 40,
      fontSize: 16,
      color: "#f39c12"
    });
  }

  const serializeObj = obj => {
    const entries = Object.entries(obj).map(([k, v]) => {
      if (typeof v === "function") {
        const fnStr = v.toString().trim();
        if (/^(async\s+)?function\b/.test(fnStr) || /^(async\s+)?(\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>/.test(fnStr)) {
          return `${k}: ${fnStr}`;
        }
        return fnStr;
      }
      return `${k}: ${JSON.stringify(v)}`;
    });
    return "{\n" + entries.join(",\n") + "\n}";
  };

  const parts = [
    '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">',
    `<title>${title}</title>`,
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="theme-color" content="#111111">',
    isMobile ? '<link rel="manifest" href="manifest.json">' : '',
    projCopy.appIcon ? `<link rel="icon" type="image/png" href="${projCopy.appIcon}"><link rel="apple-touch-icon" href="${projCopy.appIcon}">` : '',
    isMobile
      ? `<style>*{box-sizing:border-box;user-select:none;-webkit-user-select:none}html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;display:flex;align-items:center;justify-content:center;touch-action:none}canvas{background:#1b2631;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;object-fit:${projCopy.screenAdjustment === "auto" ? "fill" : (projCopy.screenAdjustment === "fit_width" ? "cover" : "contain")};display:block}</style>`
       : `<style>*{box-sizing:border-box;user-select:none}body{margin:0;background:#111;color:#fff;font-family:Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;overflow:hidden}#pc-bar{display:flex;align-items:center;gap:8px;background:#1e1e1e;border:1px solid #333;padding:6px 12px;border-radius:6px;margin-bottom:8px;z-index:20}#pc-bar b{color:#f39c12;font-size:13px;margin-right:6px}#pc-bar button{background:#2c2c2c;border:1px solid #444;color:#eee;padding:4px 9px;border-radius:4px;cursor:pointer;font-size:11px;font-weight:bold}#pc-bar button.active{background:#f39c12;color:#111;border-color:#f39c12}#pc-bar button.fs{background:#2980b9;border-color:#3498db}#game-stage{display:flex;align-items:center;justify-content:center;background:#000}#game-stage:fullscreen{width:100vw;height:100vh}#game-stage:fullscreen canvas{width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;border:none!important;object-fit:contain}canvas{background:#1b2631;border:2px solid #f39c12;box-shadow:0 0 25px rgba(0,0,0,.8);aspect-ratio:${vp.w}/${vp.h};width:min(${vp.w}px, 95vw, calc(82vh * ${vp.w} / ${vp.h}));height:auto;display:block}p{color:#aaa;font-size:12px;margin-top:8px}</style>`,
    '</head><body>',
    isMobile ? '' : `<div id="pc-bar"><b>${title}</b><button class="res active" onclick="setPCRes(${res1.w},${res1.h},this)">${res1.label}</button><button class="res" onclick="setPCRes(${res2.w},${res2.h},this)">${res2.label}</button><button class="res" onclick="setPCRes(${res3.w},${res3.h},this)">${res3.label}</button><button class="fs" onclick="togglePCFS()">⛶ Tela Cheia</button></div>`,
    `<div id="game-stage"><canvas id="game-canvas" width="${vp.w}" height="${vp.h}"></canvas></div>`,
    isMobile
      ? ''
      : `<p>Setas/A-D: Mover | Shift: Correr | Espaço/W: Pular/Ação | Z: Atirar | R: Reiniciar | F11: Tela Cheia</p>`,
    '<div style="display:none">',
    `<input id="ctrl-left" value="${kLeft}">`,
    `<input id="ctrl-right" value="${kRight}">`,
    `<input id="ctrl-jump" value="${kJump}">`,
    `<input id="ctrl-shoot" value="${kShoot}">`,
    '</div>',
    '<script>',
    `const BB = {
      debugMode: false,
      soloMode: false,
      project: ${JSON.stringify(projCopy)},
      getViewportSize() {
        const isPort = (this.project.orientation || "landscape") === "portrait";
        return isPort ? { w: 450, h: 800 } : { w: 800, h: 450 };
      },
      getSavedCoins() {
        return parseInt(localStorage.getItem("bb_persistent_coins") || "0", 10);
      },
      setSavedCoins(val) {
        localStorage.setItem("bb_persistent_coins", String(Math.max(0, val)));
      },
      ${BB.drawWeaponSprite.toString()},
      openModal() {},
      closeModal() {}
    };`,
    `const BBSound = ${serializeObj(BBSound)};`,
    `const BBEngine = ${serializeObj(BBEngine)};`,
    'window.addEventListener("DOMContentLoaded", () => {',
    '  BBSound.ctx = null;',
    '  BBSound.bgmTimer = null;',
    '  const gc = document.getElementById("game-canvas");',
    '  const unlockAudio = e => {',
    '    try { BBSound.ensureCtx(); } catch (err) {}',
    '    if (e && e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;',
    '    if (gc && document.activeElement?.tagName !== "INPUT") gc.focus();',
    '  };',
    '  window.addEventListener("pointerdown", unlockAudio);',
    '  window.addEventListener("touchstart", unlockAudio, { passive: true });',
    '  window.setPCRes = function(w, h, btn) {',
    '    if (gc) {',
    '      const maxH = h >= 1080 ? "88vh" : "82vh";',
    '      gc.style.width = `min(${w}px, 96vw, calc(${maxH} * ${w} / ${h}))`;',
    '      gc.style.height = "auto";',
    '    }',
    '    document.querySelectorAll("#pc-bar .res").forEach(b => b.classList.remove("active"));',
    '    if (btn) btn.classList.add("active");',
    '  };',
    '  window.togglePCFS = function() {',
    '    const st = document.getElementById("game-stage") || document.documentElement;',
    '    if (!document.fullscreenElement) (st.requestFullscreen || st.webkitRequestFullscreen).call(st);',
    '    else (document.exitFullscreen || document.webkitExitFullscreen).call(document);',
    '  };',
    '  window.addEventListener("keydown", e => {',
    '    unlockAudio();',
    '    BBEngine.keys[e.code] = true;',
    '    if (e.key) BBEngine.keys[e.key.toUpperCase()] = true;',
    '    if (e.code === "KeyR") BBEngine.restart();',
    '    if (e.code === "F11") { e.preventDefault(); window.togglePCFS(); }',
    '  });',
    '  window.addEventListener("keyup", e => {',
    '    BBEngine.keys[e.code] = false;',
    '    if (e.key) BBEngine.keys[e.key.toUpperCase()] = false;',
    '  });',
    '  BBEngine.lastShot = 0;',
    '  BBEngine.keys = {};',
    '  BBEngine.touchState = { left: false, right: false, up: false, down: false, jump: false, shoot: false };',
    '  BBEngine._shootBuffered = false;',
    '  BBEngine.start();',
    '  window.addEventListener("keydown", e => {',
    '    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();',
    '    BBEngine.keys[e.code] = true;',
    '    if (e.key) BBEngine.keys[e.key.toUpperCase()] = true;',
    '    if (e.code === "KeyZ" || e.key === "z" || e.key === "Z") BBEngine._shootBuffered = true;',
    '  }, true);',
    '  window.addEventListener("keyup", e => {',
    '    BBEngine.keys[e.code] = false;',
    '    if (e.key) BBEngine.keys[e.key.toUpperCase()] = false;',
    '  }, true);',
    isMobile
      ? '  if (gc) { gc.style.width = "100vw"; gc.style.height = "100dvh"; gc.style.maxHeight = "none"; gc.focus(); }'
      : '  if (gc) gc.focus();',
    '  const retryOnEnd = () => {',
    '    if (BBEngine.status === "gameover" || BBEngine.status === "win") BBEngine.restart();',
    '  };',
  '  gc.addEventListener("mousedown", retryOnEnd);',
  '  gc.addEventListener("touchstart", retryOnEnd, { passive: true });',
  '  const adCfg = BB.project.ads || {};',
  '  if (adCfg.bannerId || adCfg.interstitialId) {',
  '    document.addEventListener("deviceready", async () => {',
  '      if (window.admob) {',
  '        try {',
  '          await admob.start();',
  '          if (adCfg.bannerId) {',
  '            const b = new admob.BannerAd({ adUnitId: adCfg.bannerId, position: adCfg.position || "bottom" });',
  '            await b.show();',
  '          }',
  '        } catch (e) {}',
  '      }',
  '    }, false);',
  '    if (adCfg.bannerId && adCfg.testMode) {',
  '      const mockBanner = document.createElement("div");',
  '      mockBanner.style.cssText = `position:fixed;left:50%;transform:translateX(-50%);${adCfg.position==="top"?"top:0":"bottom:0"};width:320px;height:42px;background:#1a1a1a;border:1px solid #f39c12;color:#f39c12;font:bold 11px Arial;display:flex;align-items:center;justify-content:space-between;padding:0 10px;z-index:9998;`;',
  '      mockBanner.innerHTML = `<span>AdMob Banner (${adCfg.bannerId.slice(0,18)}...)</span><button onclick="this.parentElement.remove()" style="background:none;border:none;color:#fff;cursor:pointer;">✕</button>`;',
  '      document.body.appendChild(mockBanner);',
  '    }',
  '    let goCount = 0;',
  '    const origKill = BBEngine.killPlayer.bind(BBEngine);',
  '    BBEngine.killPlayer = function() {',
  '      origKill();',
  '      if (BBEngine.lives <= 0 && adCfg.interstitialId) {',
  '        goCount++;',
  '        if (goCount % (adCfg.frequency || 2) === 0) {',
  '          if (window.admob) {',
  '            const inter = new admob.InterstitialAd({ adUnitId: adCfg.interstitialId });',
  '            inter.load().then(() => inter.show()).catch(() => {});',
  '          } else if (adCfg.testMode) {',
  '            const ov = document.createElement("div");',
  '            ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-family:Arial;";',
  '            ov.innerHTML = `<div style="border:2px solid #f39c12;padding:24px;border-radius:8px;text-align:center;"><h3 style="color:#f39c12;margin:0 0 8px;">AdMob Interstitial</h3><p style="font-size:12px;color:#ccc;margin:0 0 16px;">Unit ID: ${adCfg.interstitialId}</p><button onclick="this.parentElement.parentElement.remove()" style="padding:8px 20px;background:#2ecc71;border:none;border-radius:4px;font-weight:bold;cursor:pointer;">Fechar Anúncio</button></div>`;',
  '            document.body.appendChild(ov);',
  '          }',
  '        }',
  '      }',
  '    };',
  '  }',
    '  const shopOverlay = document.createElement("div");',
    '  shopOverlay.id = "bb-export-shop";',
    '  shopOverlay.style.cssText = "display:none;position:fixed;inset:0;background:rgba(0,0,0,0.86);z-index:9999;align-items:center;justify-content:center;font-family:Arial,sans-serif;color:#fff;";',
    '  document.body.appendChild(shopOverlay);',
    '  window.openExportShop = function() {',
    '    const skins = (BB.project.shop && BB.project.shop.skins) || [];',
    '    const unlocked = JSON.parse(localStorage.getItem("bb_unlocked_skins") || "[\\"skin_default\\"]");',
    '    const equipped = localStorage.getItem("bb_equipped_skin") || (BB.project.shop && BB.project.shop.equipped) || "skin_default";',
    '    const coins = BB.getSavedCoins();',
    '    const hasRewarded = Boolean((BB.project.ads && BB.project.ads.rewardedId) || (BB.project.ads && BB.project.ads.testMode));',
    '    shopOverlay.innerHTML = `<div style="background:#222;border:2px solid #f39c12;border-radius:8px;padding:16px;width:92%;max-width:440px;text-align:center;">` +',
    '      `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><strong style="color:#f39c12;font-size:16px;">★ SKIN SHOP</strong><span style="color:#f1c40f;font-weight:bold;">COINS: ${coins}</span></div>` +',
    '      (hasRewarded ? `<button onclick="watchRewardedCoins()" style="width:100%;padding:9px;margin-bottom:12px;background:#27ae60;color:#fff;border:none;border-radius:5px;font-weight:bold;font-size:13px;cursor:pointer;">🎬 ASSISTIR VÍDEO (+50 COINS)</button>` : ``) +',
    '      `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px;">` +',
    '      skins.map(sk => {',
    '        const ok = sk.price === 0 || unlocked.includes(sk.id);',
    '        const eq = equipped === sk.id;',
    '        return `<div style="background:#161616;border:2px solid ${eq ? "#2ecc71" : "#383838"};border-radius:6px;padding:10px;">` +',
    '          `<div style="width:36px;height:36px;border-radius:50%;background:${sk.color};margin:0 auto 6px;border:2px solid #666;"></div>` +',
    '          `<div style="font-size:12px;font-weight:bold;margin-bottom:4px;">${sk.name}</div>` +',
    '          `<button data-skin="${sk.id}" onclick="selectExportSkin(this.dataset.skin)" style="width:100%;padding:6px;border:none;border-radius:4px;font-weight:bold;cursor:pointer;background:${eq ? "#2ecc71" : ok ? "#f39c12" : "#444"};color:${ok ? "#111" : "#fff"};">${eq ? "✓ EQUIPADO" : ok ? "EQUIPAR" : sk.price + " COINS"}</button></div>`;',
    '      }).join("") + `</div><button onclick="this.closest(\x27#bb-export-shop\x27).style.display=\x27none\x27" style="padding:8px 22px;background:#e74c3c;color:#fff;border:none;border-radius:4px;font-weight:bold;cursor:pointer;">FECHAR</button></div>`;',
    '    shopOverlay.style.display = "flex";',
    '  };',
    '  window.selectExportSkin = function(id) {',
    '    const skins = (BB.project.shop && BB.project.shop.skins) || [];',
    '    const sk = skins.find(s => s.id === id);',
    '    if (!sk) return;',
    '    const unlocked = JSON.parse(localStorage.getItem("bb_unlocked_skins") || "[\\"skin_default\\"]");',
    '    const coins = BB.getSavedCoins();',
    '    if (sk.price === 0 || unlocked.includes(id)) {',
    '      localStorage.setItem("bb_equipped_skin", id);',
    '      if (BBEngine.player) BBEngine.player.color = sk.color;',
    '      window.openExportShop();',
    '    } else if (coins >= sk.price) {',
    '      BB.setSavedCoins(coins - sk.price);',
    '      unlocked.push(id);',
    '      localStorage.setItem("bb_unlocked_skins", JSON.stringify(unlocked));',
    '      localStorage.setItem("bb_equipped_skin", id);',
    '      if (BBEngine.player) BBEngine.player.color = sk.color;',
    '      window.openExportShop();',
    '    } else { alert("Moedas insuficientes!"); }',
    '  };',
    '  window.watchRewardedCoins = async function() {',
    '    const adCfg = BB.project.ads || {};',
    '    const grantCoins = () => {',
    '      BB.setSavedCoins(BB.getSavedCoins() + 50);',
    '      if (typeof BBSound !== "undefined") BBSound.play("powerup");',
    '      window.openExportShop();',
    '    };',
    '    if (window.admob && adCfg.rewardedId) {',
    '      try {',
    '        const rw = new admob.RewardedAd({ adUnitId: adCfg.rewardedId });',
    '        rw.on("reward", grantCoins);',
    '        await rw.load();',
    '        await rw.show();',
    '      } catch (e) {',
    '        if (adCfg.testMode) grantCoins();',
    '        else alert("Vídeo indisponível no momento. Verifique sua conexão.");',
    '      }',
    '    } else if (adCfg.testMode) {',
    '      const ov = document.createElement("div");',
    '      ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.95);z-index:10001;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-family:Arial;";',
    '      ov.innerHTML = `<div style="border:2px solid #2ecc71;padding:24px;border-radius:8px;text-align:center;"><h3 style="color:#2ecc71;margin:0 0 8px;">🎬 Rewarded Video (Teste)</h3><p style="font-size:12px;color:#ccc;margin:0 0 16px;">Recompensa: +50 Coins</p><button id="btn-claim-rw" style="padding:9px 22px;background:#f39c12;color:#111;border:none;border-radius:4px;font-weight:bold;cursor:pointer;">✓ Resgatar +50 Coins</button></div>`;',
    '      document.body.appendChild(ov);',
    '      ov.querySelector("#btn-claim-rw").onclick = () => { ov.remove(); grantCoins(); };',
    '    }',
    '  };',
    '});',
    '</' + 'script></body></html>'
  ];

  return parts.join("\n");
};



BB.exportStandaloneHTML = function (target = "HTML5") {
  const tLow = String(target || "").toLowerCase();
  const isMobile = tLow.includes("mobile") || tLow.includes("touch") || tLow.includes("ios") || tLow.includes("android");
  const title = BB.project.name || "Buildbox Game";
  const safeTitle = title.toLowerCase().replace(/\s+/g, "_");
  const suffix = isMobile ? "_mobile.zip" : "_pc.zip";

  const zip = typeof JSZip !== "undefined" ? new JSZip() : null;
  const inlineProject = zip ? BB.extractMediaToZip(zip, BB.project, true) : BB.project;
  const htmlContent = BB.buildStandaloneHTMLContent(inlineProject, target);

  if (zip) {
    const hasIcon = BB.project.appIcon && BB.project.appIcon.startsWith("data:");
    if (hasIcon) {
      const iconB64 = BB.project.appIcon.split(",")[1];
      if (iconB64) zip.file("icon.png", iconB64, { base64: true });
    }
    const manifestObj = {
      name: title,
      short_name: title.slice(0, 16),
      bundle_id: BB.project.bundleId || "com.rubens.appdozip",
      admob_app_id: (BB.project.ads && BB.project.ads.appId) || "",
      start_url: "index.html",
      display: "fullscreen",
      orientation: BB.project.orientation || "landscape",
      background_color: "#000000",
      theme_color: "#111111",
      icons: hasIcon ? [{ src: "icon.png", sizes: "512x512", type: "image/png" }] : []
    };
    zip.file("manifest.json", JSON.stringify(manifestObj, null, 2));
    zip.file("index.html", htmlContent);
    zip.generateAsync({ type: "blob", compression: "DEFLATE" }).then(zipBlob => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(zipBlob);
      a.download = isMobile ? "index.zip" : (safeTitle + suffix);
      a.click();
    });
  } else {
    const blob = new Blob([htmlContent], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = safeTitle + (isMobile ? "_mobile.html" : "_pc.html");
    a.click();
  }
};
