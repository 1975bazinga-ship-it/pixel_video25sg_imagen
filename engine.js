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
      if (this.muted || !BBEngine.running || BBEngine.status !== "playing") return;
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
  touchState: { left: false, right: false, jump: false, shoot: false },
  score: 0,
  lives: 3,
  status: "menu",
  sceneIdx: 0,
  sceneWidth: 1600,
  cameraX: 0,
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
  imgCache: {},

  triggerShake(mag = 7, frames = 14) {
    this.shakeMag = mag;
    this.shakeTime = frames;
  },

  getImg(src) {
    if (!src) return null;
    if (!this.imgCache[src]) {
      const im = new Image();
      im.src = src;
      this.imgCache[src] = im;
    }
    return this.imgCache[src];
  },

  weatherDrops: [],

  spawnParticles(x, y, color, count) {
    const cfg = BB.project.particleCfg || { color: "#f39c12", count: 18, size: 4, speed: 4, gravity: 0.15 };
    const total = count || cfg.count;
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
    this.status = hasMenu ? "menu" : "playing";
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.facing = 1;
    this.attackTimer = 0;
    this.dieTimer = 0;
    this.powerTimer = 0;
    this.activePower = null;
    this.sceneIdx = BB.soloMode ? BB.project.currentSceneIndex : 0;
    this.loadScene(this.sceneIdx);

    const vp = BB.getViewportSize();
    const gc = document.getElementById("game-canvas");
    gc.width = vp.w;
    gc.height = vp.h;
    gc.style.maxHeight = "72vh";
    gc.style.width = "auto";

    BB.openModal("modal-preview");
    this.running = true;
    this.bindInputs();
    BBSound.startMusic();
    this.loop();
  },

  stop() {
    this.running = false;
    BBSound.stopMusic();
    cancelAnimationFrame(this.rafId);
    BB.closeModal("modal-preview");
  },

  restart() {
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
    this.sceneIdx = BB.soloMode ? BB.project.currentSceneIndex : 0;
    this.loadScene(this.sceneIdx);
  },

  toggleDebug() { this.debug = !this.debug; },

  loadScene(index) {
    const srcScene = BB.project.scenes[index] || BB.project.scenes[0];
    this.sceneWidth = srcScene.width || 1600;
    this.cameraX = 0;

    this.entities = JSON.parse(JSON.stringify(srcScene.entities, (k, v) => (k === "spriteImg" || k === "_cacheImg") ? undefined : v)).map(e => ({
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

    this.player = this.entities.find(e => e.type === "character");
    if (!this.player) {
      this.player = {
        id: "auto_player", type: "character", name: "Character",
        x: 80, y: 260, w: 36, h: 36, vx: 0, vy: 0, grounded: false,
        color: "#ffffff", shape: "circle", jumpForce: 13, moveSpeed: 4.5,
        anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10
      };
      this.entities.unshift(this.player);
    }
    const eqId = localStorage.getItem("bb_equipped_skin") || (BB.project.shop && BB.project.shop.equipped);
    const skin = BB.project.shop && BB.project.shop.skins.find(s => s.id === eqId);
    if (skin) this.player.color = skin.color;

    this.spawnX = this.player.x;
    this.spawnY = this.player.y;
  },

  bindInputs() {
    window.onkeydown = e => { this.keys[e.code] = true; };
    window.onkeyup = e => { this.keys[e.code] = false; };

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

      const list = this.status === "menu"
        ? (BB.project.uiScreens.main_menu || [])
        : (BB.project.uiScreens.world_ui || []);

      if (!isDown) {
        this.touchState = { left: false, right: false, jump: false, shoot: false };
        return;
      }

      for (const u of list) {
        if (Math.abs(x - u.x) <= u.w / 2 && Math.abs(y - u.y) <= u.h / 2) {
          if (u.action === "start") { this.status = "playing"; BBSound.play("coin"); }
          else if (u.action === "pause") { this.status = this.status === "paused" ? "playing" : "paused"; }
          else if (u.action === "audio") { BBSound.muted = !BBSound.muted; }
          else if (u.action in this.touchState) { this.touchState[u.action] = true; }
        }
      }
    };

    c.onmousedown = e => handlePointer(e.clientX, e.clientY, true);
    c.onmouseup = () => handlePointer(0, 0, false);
    c.ontouchstart = e => {
      e.preventDefault();
      for (const t of e.touches) handlePointer(t.clientX, t.clientY, true);
    };
    c.ontouchend = e => {
      e.preventDefault();
      this.touchState = { left: false, right: false, jump: false, shoot: false };
      for (const t of e.touches) handlePointer(t.clientX, t.clientY, true);
    };
  },

  killPlayer() {
    if (this.dieTimer > 0 || this.status !== "playing") return;
    if (this.activePower === "invincible" && this.powerTimer > 0) return;
    BBSound.play("hit");
    this.triggerShake(9, 18);
    this.spawnParticles(this.player.x, this.player.y, "#e74c3c", 20);
    this.lives--;
    this.dieTimer = 35;
    this.player.animState = "die";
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

    if (this.status !== "playing" || !this.player) return;

    if (this.dieTimer > 0) {
      this.dieTimer--;
      if (this.dieTimer === 0) {
        if (this.lives > 0) {
          this.player.x = this.spawnX; this.player.y = this.spawnY;
          this.player.vx = 0; this.player.vy = 0; this.player.animState = "idle";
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

    const cat = BB.project.templateCat || "platformer";
    if (BB.project.autoRun) {
      p.vx = speed; this.facing = 1;
    } else if (this.keys[leftKey] || this.keys["KeyA"] || this.touchState.left) {
      p.vx = -speed; this.facing = -1;
    } else if (this.keys[rightKey] || this.keys["KeyD"] || this.touchState.right) {
      p.vx = speed; this.facing = 1;
    } else {
      p.vx *= world.friction;
    }

    const jumpDown = Boolean(this.keys[jumpKey] || this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchState.jump);
    if (cat === "flappy") {
      if (jumpDown && !this.jumpPressedPrev) {
        p.vy = -p.jumpForce;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y + p.h / 2, "#ffffff", 6);
      }
    } else if (cat === "shooter" || cat === "avoid") {
      if (jumpDown) p.vy = -speed;
      else if (this.keys["ArrowDown"] || this.keys["KeyS"]) p.vy = speed;
      else p.vy *= 0.85;
    } else {
      if (jumpDown && !this.jumpPressedPrev && this.jumpsLeft > 0) {
        p.vy = -p.jumpForce;
        p.grounded = false;
        this.jumpsLeft--;
        BBSound.play("jump");
        this.spawnParticles(p.x, p.y + p.h / 2, this.activePower === "double_jump" ? "#00e5ff" : "#ffffff", 8);
      }
    }
    this.jumpPressedPrev = jumpDown;

    // Tiro simples ou Tiro Triplo (Triple Shot Power-Up)
    const now = performance.now();
    if ((this.keys[shootKey] || this.touchState.shoot) && now - this.lastShot > 260) {
      this.lastShot = now; this.attackTimer = 14;
      BBSound.play("shoot");
      const bx = p.x + (this.facing * (p.w / 2 + 8));
      this.bullets.push({ x: bx, y: p.y, w: 10, h: 6, vx: 10 * this.facing, vy: 0 });
      if (this.activePower === "triple_shot") {
        this.bullets.push({ x: bx, y: p.y - 6, w: 10, h: 6, vx: 10 * this.facing, vy: -2.2 });
        this.bullets.push({ x: bx, y: p.y + 6, w: 10, h: 6, vx: 10 * this.facing, vy: 2.2 });
      }
    }
    if (this.attackTimer > 0) this.attackTimer--;

    if (this.attackTimer > 0) p.animState = "attack";
    else if (!p.grounded) p.animState = "jump";
    else if (Math.abs(p.vx) > 0.6) p.animState = isRunning ? "run" : "walk";
    else p.animState = "idle";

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

      if (ent.vx !== 0) {
        ent.x += ent.vx * world.timeWarp;
        if (Math.abs(ent.x - ent.startX) > 130) ent.vx *= -1;
      }
      if (ent.vy !== 0) {
        ent.y += ent.vy * world.timeWarp;
        if (Math.abs(ent.y - ent.startY) > 90) ent.vy *= -1;
      }

      if (ent.type === "enemy") {
        ent.animState = Math.abs(ent.vx) > 0.1 ? "walk" : "idle";
        if (ent.shootsBack) {
          ent.shootTimer = (ent.shootTimer || 0) + 1;
          if (ent.shootTimer >= (ent.shootInterval || 110)) {
            ent.shootTimer = 0;
            const dir = p.x < ent.x ? -1 : 1;
            this.enemyBullets.push({ x: ent.x + dir * 20, y: ent.y, w: 10, h: 6, vx: 5.5 * dir });
          }
        }
      }
    }

    p.vy += world.gravityY * world.timeWarp;
    p.x += p.vx; p.y += p.vy;
    if (p.x < p.w / 2) p.x = p.w / 2;
    p.grounded = false;

    for (const ent of this.entities) {
      if (ent === p || ent.collected || ent.type === "decoration") continue;

      if (this.aabb(p, ent)) {
        if (ent.type === "platform") {
          const overlapBottom = (p.y + p.h / 2) - (ent.y - ent.h / 2);
          if (p.vy >= 0 && overlapBottom <= 24) {
            p.y = ent.y - ent.h / 2 - p.h / 2;
            p.vy = -p.vy * world.bounce;
            p.grounded = true;
            this.jumpsLeft = this.activePower === "double_jump" ? 2 : 1;
            p.x += ent.vx || 0;
            if (ent.falling && ent.fallTimer === 0 && !ent.isFallingNow) ent.fallTimer = 22;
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
          this.powerTimer = 480; // 8 segundos de power-up
          if (this.activePower === "double_jump") this.jumpsLeft = 2;
          BBSound.play("powerup");
          this.spawnParticles(ent.x, ent.y, "#00e5ff", 20);
        } else if (ent.type === "checkpoint" && !ent.activated) {
          ent.activated = true; ent.color = "#2ecc71";
          this.spawnX = ent.x; this.spawnY = ent.y - 20;
          BBSound.play("coin");
          this.spawnParticles(ent.x, ent.y, "#2ecc71", 16);
        } else if (ent.type === "enemy") {
          if (this.activePower === "invincible") {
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
        } else if (ent.type === "portal") {
          BBSound.play("coin"); this.advanceScene(); return;
        }
      }
    }

    const vpW = BB.getViewportSize().w;
    const targetCam = Math.max(0, Math.min(this.sceneWidth - vpW, p.x - vpW * 0.4));
    this.cameraX += (targetCam - this.cameraX) * 0.14;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx; b.y += (b.vy || 0);
      if (b.x < this.cameraX - 40 || b.x > this.cameraX + 840) { this.bullets.splice(i, 1); continue; }
      for (const ent of this.entities) {
        if (ent.type === "enemy" && !ent.collected && this.aabb(b, ent)) {
          ent.collected = true; this.score += 50 * world.scoreMultiplier;
          this.triggerShake(6, 12);
          BBSound.play("hit"); this.spawnParticles(ent.x, ent.y, "#e74c3c", 18);
          this.bullets.splice(i, 1); break;
        }
      }
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i]; eb.x += eb.vx;
      if (eb.x < this.cameraX - 40 || eb.x > this.cameraX + 840) { this.enemyBullets.splice(i, 1); continue; }
      if (this.aabb(eb, p)) { this.enemyBullets.splice(i, 1); this.killPlayer(); }
    }

    if (p.x > this.sceneWidth - 20) this.advanceScene();
    if (p.y > 490) this.killPlayer();
  },

  advanceScene() {
    if (!BB.soloMode && this.sceneIdx + 1 < BB.project.scenes.length) {
      this.sceneIdx++; this.loadScene(this.sceneIdx); this.player.x = 60;
    } else {
      this.status = "win";
    }
  },

  aabb(a, b) {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  },

  getEntityFrame(ent) {
    if (!ent.anims) return ent.sprite;
    const list = ent.anims[ent.animState] && ent.anims[ent.animState].length
      ? ent.anims[ent.animState]
      : (ent.anims.idle && ent.anims.idle.length ? ent.anims.idle : null);
    if (!list) return ent.sprite;
    const fps = ent.animFps || 10;
    return list[Math.floor((performance.now() / (1000 / fps))) % list.length];
  },

  drawParallax(ctx) {
    (BB.project.parallax || []).forEach((ly, idx) => {
      const scroll = (this.cameraX * (ly.speed || 0.2)) % 800;
      const img = this.getImg(ly.sprite);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -scroll, 0, 800, 450);
        ctx.drawImage(img, 800 - scroll, 0, 800, 450);
        return;
      }
      ctx.fillStyle = ly.color;
      ctx.globalAlpha = 0.25 + idx * 0.1;
      if (idx === 0) {
        for (let x = -scroll + 60; x < 900; x += 260) {
          ctx.beginPath(); ctx.arc(x, 80, 26, 0, Math.PI * 2); ctx.arc(x + 24, 75, 32, 0, Math.PI * 2); ctx.arc(x + 50, 82, 22, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const peakH = idx === 1 ? 185 : 115;
        for (let x = -scroll; x < 960; x += 240) {
          ctx.beginPath(); ctx.moveTo(x, 450); ctx.lineTo(x + 120, 450 - peakH); ctx.lineTo(x + 240, 450); ctx.closePath(); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    });
  },

  drawUIList(ctx, list) {
    (list || []).forEach(u => {
      if (u.type !== "label") {
        ctx.fillStyle = (u.action === "audio" && BBSound.muted) ? "#c0392b" : u.color;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(u.x - u.w / 2, u.y - u.h / 2, u.w, u.h);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = u.type === "label" ? u.color : "#111";
      ctx.font = `bold ${u.fontSize || 18}px Arial`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(u.action === "audio" && BBSound.muted ? "✕" : u.text, u.x, u.y);
      ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
    });
  },

  draw() {
    const c = document.getElementById("game-canvas");
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);

    if (this.status === "menu") {
      ctx.fillStyle = "#2a2f36";
      ctx.fillRect(0, 0, c.width, c.height);
      this.drawUIList(ctx, BB.project.uiScreens.main_menu);
      return;
    }

    this.drawParallax(ctx);

    const shakeOffX = this.shakeTime > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;
    const shakeOffY = this.shakeTime > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;

    ctx.save();
    ctx.translate(-Math.round(this.cameraX) + shakeOffX, shakeOffY);

    for (const ent of this.entities) {
      if (ent.collected) continue;
      ctx.save();
      const fallShake = (ent.fallTimer > 0 && !ent.isFallingNow) ? (Math.random() * 6 - 3) : 0;
      ctx.translate(ent.x + fallShake, ent.y);
      if (ent === this.player && this.facing === -1) ctx.scale(-1, 1);
      ctx.rotate(((ent.rot || 0) * Math.PI) / 180);

      if (ent === this.player && this.activePower === "invincible") {
        ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, ent.w * 0.72, 0, Math.PI * 2); ctx.stroke();
      }

      const img = this.getImg(this.getEntityFrame(ent));
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else if (ent.type === "character" || ent.type === "coin") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "powerup") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#111"; ctx.font = "bold 14px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("★", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "enemy") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, ent.h / 2); ctx.lineTo(-ent.w / 2, ent.h / 2); ctx.closePath(); ctx.fill();
      } else if (ent.type === "checkpoint") {
        ctx.fillStyle = "#888"; ctx.fillRect(-3, -ent.h / 2, 4, ent.h);
        ctx.fillStyle = ent.color; ctx.fillRect(1, -ent.h / 2, ent.w - 4, 18);
      } else {
        ctx.fillStyle = ent.color; ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }

      if (this.debug && ent.shape !== "none") {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }
      ctx.restore();
    }

    ctx.fillStyle = "#f39c12";
    for (const b of this.bullets) ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    ctx.fillStyle = "#ff4757";
    for (const eb of this.enemyBullets) ctx.fillRect(eb.x - eb.w / 2, eb.y - eb.h / 2, eb.w, eb.h);

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / 35);
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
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

    this.drawUIList(ctx, BB.project.uiScreens.world_ui);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 18px Arial";
    ctx.fillText(`SCORE: ${this.score}`, 20, 32);
    ctx.fillStyle = "#e74c3c";
    ctx.fillText(`♥ ${"● ".repeat(Math.max(0, this.lives))}`, 175, 32);
    ctx.fillStyle = "#f1c40f"; ctx.font = "bold 14px Arial";
    ctx.fillText(`★ BANK: ${BB.getSavedCoins()}`, 20, 54);

    if (this.activePower) {
      ctx.fillStyle = "#00e5ff"; ctx.font = "bold 13px Arial";
      ctx.fillText(`★ ${this.activePower.toUpperCase()} (${Math.ceil(this.powerTimer / 60)}s)`, 320, 31);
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

  loop() {
    if (!this.running) return;
    this.update();
    this.draw();
    this.rafId = requestAnimationFrame(() => this.loop());
  }
};

// =========================================================
// EXPORTAÇÃO HTML5 MOBILE (TOUCH PRECISO) & DESKTOP (PC)
// =========================================================
BB.exportStandaloneHTML = function (target = "HTML5") {
  const isMobile = target === "Mobile" || target === "iOS" || target === "Android";
  const cleanProject = JSON.parse(JSON.stringify(BB.project, (k, v) => (k === "spriteImg" || k === "_cacheImg" || k === "_img") ? undefined : v));
  if (!isMobile && cleanProject.uiScreens && cleanProject.uiScreens.world_ui) {
    cleanProject.uiScreens.world_ui = cleanProject.uiScreens.world_ui.filter(u => !["left", "right", "jump", "shoot"].includes(u.action));
  }
  if (!isMobile && cleanProject.uiScreens && cleanProject.uiScreens.main_menu) {
    const kLeft = document.getElementById("ctrl-left")?.value || "ArrowLeft";
    const kRight = document.getElementById("ctrl-right")?.value || "ArrowRight";
    const kJump = document.getElementById("ctrl-jump")?.value || "Space";
    const kShoot = document.getElementById("ctrl-shoot")?.value || "KeyZ";
    const startBtn = cleanProject.uiScreens.main_menu.find(u => u.action === "start") || { x: 400, y: 275 };
    cleanProject.uiScreens.main_menu.push(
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
        text: `[${kJump}] Pular  •  [${kShoot}] Atirar  •  [R] Reiniciar`,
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
  const suffix = isMobile ? "_mobile.html" : "_pc.html";

  const parts = [
    '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>' + title + ' (' + target + ')</title>',
    isMobile
      ? '<style>*{box-sizing:border-box;user-select:none;-webkit-user-select:none}html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;display:flex;align-items:center;justify-content:center;touch-action:none}canvas{background:#1b2631;width:100vw;height:100vh;object-fit:contain;display:block}</style>'
      : '<style>*{box-sizing:border-box;user-select:none}body{margin:0;background:#111;color:#fff;font-family:Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}canvas{background:#1b2631;border:2px solid #f39c12;box-shadow:0 0 25px rgba(0,0,0,.8)}p{color:#aaa;font-size:13px;margin-top:10px}</style>',
    '</head><body><canvas id="c" width="' + BB.getViewportSize().w + '" height="' + BB.getViewportSize().h + '"></canvas>' + (isMobile ? '' : '<p><b>' + title + '</b> • Setas/A-D: Andar | Shift: Correr | Espaço/W: Pular | Z: Atacar | R: Reiniciar</p>'),
    '<script>',
    'const PROJECT = ' + JSON.stringify(cleanProject) + ';',
    'const c = document.getElementById("c"), ctx = c.getContext("2d"), W = c.width, H = c.height;',
    'let sceneIdx=0,sceneWidth=1600,cameraX=0,shakeTime=0,shakeMag=0,score=0,lives=PROJECT.world.lives||3,status=(PROJECT.uiScreens&&PROJECT.uiScreens.main_menu&&PROJECT.uiScreens.main_menu.length)?"menu":"playing",keys={},touchState={left:false,right:false,jump:false,shoot:false},bullets=[],enemyBullets=[],particles=[],lastShot=0,attackTimer=0,dieTimer=0,jumpPrev=false,jumpsLeft=1,powerTimer=0,activePower=null,facing=1,spawnX=120,spawnY=280,entities=[],player=null,audioCtx=null,muted=false,imgCache={},bgmStep=0;',
    'const NOTES=[261.6,329.6,392.0,523.2,392.0,329.6,293.7,349.2,440.0,523.2,440.0,349.2];',
    'function getImg(s){if(!s)return null;if(!imgCache[s]){const i=new Image();i.src=s;imgCache[s]=i;}return imgCache[s];}',
    'function ensureAudio(){if(!audioCtx)audioCtx=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();}',
    'setInterval(()=>{if(muted||status!=="playing")return;try{ensureAudio();const o=audioCtx.createOscillator(),g=audioCtx.createGain(),n=audioCtx.currentTime;o.type="triangle";o.frequency.setValueAtTime(NOTES[bgmStep%NOTES.length],n);g.gain.setValueAtTime(0.045,n);g.gain.exponentialRampToValueAtTime(0.001,n+0.18);o.connect(g);g.connect(audioCtx.destination);o.start(n);o.stop(n+0.19);bgmStep++;}catch(e){}},220);',
    'function beep(t){if(muted)return;try{ensureAudio();const o=audioCtx.createOscillator(),g=audioCtx.createGain(),n=audioCtx.currentTime;o.connect(g);g.connect(audioCtx.destination);o.frequency.setValueAtTime(t==="jump"?220:t==="coin"?750:t==="powerup"?920:t==="shoot"?480:120,n);g.gain.setValueAtTime(0.13,n);g.gain.exponentialRampToValueAtTime(0.001,n+0.18);o.start(n);o.stop(n+0.18);}catch(e){}}',
    'function spawnParts(x,y,col,n=14){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=1.5+Math.random()*4;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1.5,life:24+Math.random()*14,color:col,size:3+Math.random()*3});}}',
    'function loadScene(i){const sc=PROJECT.scenes[i]||PROJECT.scenes[0];sceneWidth=sc.width||1600;cameraX=0;entities=JSON.parse(JSON.stringify(sc.entities)).map(e=>({...e,startX:e.x,startY:e.y,vx:e.velX||0,vy:e.velY||0,grounded:false,collected:false,activated:false,fallTimer:0,isFallingNow:false,shootTimer:Math.floor(Math.random()*60),animState:"idle"}));player=entities.find(e=>e.type==="character")||{type:"character",x:80,y:260,w:36,h:36,vx:0,vy:0,grounded:false,color:"#fff",jumpForce:13,moveSpeed:4.5,animState:"idle"};if(!entities.includes(player))entities.unshift(player);spawnX=player.x;spawnY=player.y;}',
    'function killPlayer(){if(dieTimer>0||status!=="playing")return;if(activePower==="invincible"&&powerTimer>0)return;beep("hit");shakeMag=9;shakeTime=18;spawnParts(player.x,player.y,"#e74c3c",20);lives--;dieTimer=35;player.animState="die";}',
    'function updateTouches(touches){touchState={left:false,right:false,jump:false,shoot:false};const r=c.getBoundingClientRect(),sc=Math.min(r.width/c.width,r.height/c.height),dw=c.width*sc,dh=c.height*sc,ox=(r.width-dw)/2,oy=(r.height-dh)/2,list=status==="menu"?(PROJECT.uiScreens.main_menu||[]):(PROJECT.uiScreens.world_ui||[]);for(const t of touches){const x=((t.clientX-r.left-ox)/dw)*c.width,y=((t.clientY-r.top-oy)/dh)*c.height;for(const u of list){if(Math.abs(x-u.x)<=u.w*0.85&&Math.abs(y-u.y)<=u.h*0.85){if(u.action==="start"){status="playing";beep("coin");}else if(u.action==="pause"){status=status==="paused"?"playing":"paused";}else if(u.action==="audio"){muted=!muted;}else if(u.action in touchState){touchState[u.action]=true;}}}}}',
    'c.onmousedown=e=>{if(status==="gameover"||status==="win"){score=0;lives=PROJECT.world.lives||3;sceneIdx=0;status="playing";bullets=[];enemyBullets=[];particles=[];dieTimer=0;powerTimer=0;activePower=null;loadScene(0);return;}updateTouches([e]);};c.onmouseup=()=>{touchState={left:false,right:false,jump:false,shoot:false};};',
    'c.ontouchstart=e=>{e.preventDefault();ensureAudio();if(status==="gameover"||status==="win"){score=0;lives=PROJECT.world.lives||3;sceneIdx=0;status="playing";bullets=[];enemyBullets=[];particles=[];dieTimer=0;powerTimer=0;activePower=null;loadScene(0);return;}updateTouches(e.touches);};c.ontouchmove=e=>{e.preventDefault();updateTouches(e.touches);};c.ontouchend=e=>{e.preventDefault();updateTouches(e.touches);};',
    'window.onkeydown=e=>{keys[e.code]=true;if(e.code==="KeyR"){score=0;lives=PROJECT.world.lives||3;sceneIdx=0;status="playing";bullets=[];enemyBullets=[];particles=[];dieTimer=0;powerTimer=0;activePower=null;loadScene(0);}};window.onkeyup=e=>{keys[e.code]=false;};',
    'function aabb(a,b){return Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;}',
    'function getFrame(ent){if(!ent.anims)return ent.sprite;const l=(ent.anims[ent.animState]&&ent.anims[ent.animState].length)?ent.anims[ent.animState]:(ent.anims.idle&&ent.anims.idle.length?ent.anims.idle:null);if(!l)return ent.sprite;return l[Math.floor(performance.now()/(1000/(ent.animFps||10)))%l.length];}',
    'function drawUI(list){(list||[]).forEach(u=>{if(u.type!=="label"){ctx.fillStyle=(u.action==="audio"&&muted)?"#c0392b":u.color;ctx.globalAlpha=0.85;ctx.fillRect(u.x-u.w/2,u.y-u.h/2,u.w,u.h);ctx.globalAlpha=1;}ctx.fillStyle=u.type==="label"?u.color:"#111";ctx.font="bold "+(u.fontSize||18)+"px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(u.action==="audio"&&muted?"✕":u.text,u.x,u.y);ctx.textAlign="start";ctx.textBaseline="alphabetic";});}',
    'function loop(){if(shakeTime>0)shakeTime--;if(powerTimer>0){powerTimer--;if(powerTimer===0)activePower=null;}for(let i=particles.length-1;i>=0;i--){const pt=particles[i];pt.x+=pt.vx;pt.y+=pt.vy;pt.vy+=0.15;pt.life--;if(pt.life<=0)particles.splice(i,1);}if(status==="menu"){ctx.fillStyle="#2a2f36";ctx.fillRect(0,0,W,H);drawUI(PROJECT.uiScreens.main_menu);requestAnimationFrame(loop);return;}if(status==="playing"){if(dieTimer>0){dieTimer--;if(dieTimer===0){if(lives>0){player.x=spawnX;player.y=spawnY;player.vx=0;player.vy=0;player.animState="idle";}else status="gameover";}}else{const w=PROJECT.world,run=keys["ShiftLeft"]||keys["ShiftRight"],spd=player.moveSpeed*(run?1.55:1);if(keys["ArrowLeft"]||keys["KeyA"]||touchState.left){player.vx=-spd;facing=-1;}else if(keys["ArrowRight"]||keys["KeyD"]||touchState.right){player.vx=spd;facing=1;}else player.vx*=w.friction;const jDown=Boolean(keys["Space"]||keys["ArrowUp"]||keys["KeyW"]||touchState.jump);if(jDown&&!jumpPrev&&jumpsLeft>0){player.vy=-player.jumpForce;player.grounded=false;jumpsLeft--;beep("jump");spawnParts(player.x,player.y+player.h/2,"#fff",6);}jumpPrev=jDown;if((keys["KeyZ"]||touchState.shoot)&&performance.now()-lastShot>260){lastShot=performance.now();attackTimer=14;beep("shoot");const bx=player.x+20*facing;bullets.push({x:bx,y:player.y,w:10,h:6,vx:10*facing,vy:0});if(activePower==="triple_shot"){bullets.push({x:bx,y:player.y-6,w:10,h:6,vx:10*facing,vy:-2.2});bullets.push({x:bx,y:player.y+6,w:10,h:6,vx:10*facing,vy:2.2});}}if(attackTimer>0)attackTimer--;player.animState=attackTimer>0?"attack":!player.grounded?"jump":Math.abs(player.vx)>0.6?(run?"run":"walk"):"idle";for(const ent of entities){if(ent===player||ent.collected)continue;if(ent.type==="platform"&&ent.falling){if(ent.fallTimer>0&&!ent.isFallingNow){ent.fallTimer--;if(ent.fallTimer===0)ent.isFallingNow=true;}if(ent.isFallingNow){ent.vy+=0.45;ent.y+=ent.vy;if(ent.y>520)ent.collected=true;continue;}}if(ent.vx){ent.x+=ent.vx*w.timeWarp;if(Math.abs(ent.x-ent.startX)>130)ent.vx*=-1;}if(ent.vy){ent.y+=ent.vy*w.timeWarp;if(Math.abs(ent.y-ent.startY)>90)ent.vy*=-1;}if(ent.type==="enemy"){ent.animState=Math.abs(ent.vx)>0.1?"walk":"idle";if(ent.shootsBack){ent.shootTimer=(ent.shootTimer||0)+1;if(ent.shootTimer>=(ent.shootInterval||110)){ent.shootTimer=0;const d=player.x<ent.x?-1:1;enemyBullets.push({x:ent.x+d*20,y:ent.y,w:10,h:6,vx:5.5*d});}}}}player.vy+=w.gravityY*w.timeWarp;player.x+=player.vx;player.y+=player.vy;if(player.x<player.w/2)player.x=player.w/2;player.grounded=false;for(const ent of entities){if(ent===player||ent.collected||ent.type==="decoration")continue;if(aabb(player,ent)){if(ent.type==="platform"&&player.vy>=0&&(player.y+player.h/2)-(ent.y-ent.h/2)<=24){player.y=ent.y-ent.h/2-player.h/2;player.vy=-player.vy*w.bounce;player.grounded=true;jumpsLeft=activePower==="double_jump"?2:1;player.x+=ent.vx||0;if(ent.falling&&ent.fallTimer===0&&!ent.isFallingNow)ent.fallTimer=22;}else if(ent.type==="coin"){ent.collected=true;score+=(ent.points||10)*w.scoreMultiplier;beep("coin");spawnParts(ent.x,ent.y,"#f1c40f",12);}else if(ent.type==="powerup"){ent.collected=true;activePower=ent.powerType||"triple_shot";powerTimer=480;if(activePower==="double_jump")jumpsLeft=2;beep("powerup");spawnParts(ent.x,ent.y,"#00e5ff",20);}else if(ent.type==="checkpoint"&&!ent.activated){ent.activated=true;ent.color="#2ecc71";spawnX=ent.x;spawnY=ent.y-20;beep("coin");spawnParts(ent.x,ent.y,"#2ecc71",16);}else if(ent.type==="enemy"){if(activePower==="invincible"){ent.collected=true;score+=50;shakeMag=6;shakeTime=12;beep("hit");spawnParts(ent.x,ent.y,"#e74c3c",18);}else killPlayer();}else if(ent.type==="transform"){player.vy=-player.jumpForce*1.35;beep("jump");}else if(ent.type==="portal"){beep("coin");if(sceneIdx+1<PROJECT.scenes.length){sceneIdx++;loadScene(sceneIdx);player.x=60;}else status="win";}}} const targetCam=Math.max(0,Math.min(sceneWidth-W,player.x-W*0.4));cameraX+=(targetCam-cameraX)*0.14;if(player.x>sceneWidth-20){if(sceneIdx+1<PROJECT.scenes.length){sceneIdx++;loadScene(sceneIdx);player.x=60;}else status="win";}if(player.y>490)killPlayer();for(let i=bullets.length-1;i>=0;i--){bullets[i].x+=bullets[i].vx;bullets[i].y+=(bullets[i].vy||0);if(bullets[i].x<cameraX-40||bullets[i].x>cameraX+840){bullets.splice(i,1);continue;}for(const ent of entities){if(ent.type==="enemy"&&!ent.collected&&aabb(bullets[i],ent)){ent.collected=true;score+=50;shakeMag=6;shakeTime=12;beep("hit");spawnParts(ent.x,ent.y,"#e74c3c",18);bullets.splice(i,1);break;}}}for(let i=enemyBullets.length-1;i>=0;i--){enemyBullets[i].x+=enemyBullets[i].vx;if(enemyBullets[i].x<cameraX-40||enemyBullets[i].x>cameraX+840){enemyBullets.splice(i,1);continue;}if(aabb(enemyBullets[i],player)){enemyBullets.splice(i,1);killPlayer();}}}}',
    'const baseOffY=H>450?Math.round((H-450)*0.55):0;ctx.clearRect(0,0,W,H);(PROJECT.parallax||[]).forEach((ly,idx)=>{const sc=(cameraX*(ly.speed||0.2))%W,im=getImg(ly.sprite);if(im&&im.complete&&im.naturalWidth>0){ctx.drawImage(im,-sc,0,W,H);ctx.drawImage(im,W-sc,0,W,H);return;}ctx.fillStyle=ly.color;ctx.globalAlpha=0.25+idx*0.1;if(idx===0){for(let x=-sc+60;x<W+150;x+=260){ctx.beginPath();ctx.arc(x,90,26,0,Math.PI*2);ctx.arc(x+24,85,32,0,Math.PI*2);ctx.arc(x+50,92,22,0,Math.PI*2);ctx.fill();}}else{const h=idx===1?240:150;for(let x=-sc;x<W+240;x+=240){ctx.beginPath();ctx.moveTo(x,H);ctx.lineTo(x+120,H-h);ctx.lineTo(x+240,H);ctx.fill();}}ctx.globalAlpha=1;});',
    'const shX=shakeTime>0?(Math.random()*2-1)*shakeMag:0,shY=shakeTime>0?(Math.random()*2-1)*shakeMag:0;ctx.save();ctx.translate(-Math.round(cameraX)+shX,baseOffY+shY);for(const ent of entities){if(ent.collected)continue;ctx.save();const sx=(ent.fallTimer>0&&!ent.isFallingNow)?(Math.random()*6-3):0;ctx.translate(ent.x+sx,ent.y);if(ent===player&&facing===-1)ctx.scale(-1,1);if(ent===player&&activePower==="invincible"){ctx.strokeStyle="#00e5ff";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,ent.w*0.72,0,Math.PI*2);ctx.stroke();}const img=getImg(getFrame(ent));if(img&&img.complete&&img.naturalWidth>0)ctx.drawImage(img,-ent.w/2,-ent.h/2,ent.w,ent.h);else{ctx.fillStyle=ent.color;if(ent.type==="character"||ent.type==="coin"){ctx.beginPath();ctx.arc(0,0,ent.w/2,0,Math.PI*2);ctx.fill();}else if(ent.type==="powerup"){ctx.beginPath();ctx.arc(0,0,ent.w/2,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111";ctx.font="bold 14px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("★",0,1);ctx.textAlign="start";ctx.textBaseline="alphabetic";}else if(ent.type==="enemy"){ctx.beginPath();ctx.moveTo(0,-ent.h/2);ctx.lineTo(ent.w/2,ent.h/2);ctx.lineTo(-ent.w/2,ent.h/2);ctx.fill();}else if(ent.type==="checkpoint"){ctx.fillStyle="#888";ctx.fillRect(-3,-ent.h/2,4,ent.h);ctx.fillStyle=ent.color;ctx.fillRect(1,-ent.h/2,ent.w-4,18);}else ctx.fillRect(-ent.w/2,-ent.h/2,ent.w,ent.h);}ctx.restore();}ctx.fillStyle="#f39c12";bullets.forEach(b=>ctx.fillRect(b.x-5,b.y-3,10,6));ctx.fillStyle="#ff4757";enemyBullets.forEach(b=>ctx.fillRect(b.x-5,b.y-3,10,6));particles.forEach(pt=>{ctx.fillStyle=pt.color;ctx.globalAlpha=Math.max(0,pt.life/35);ctx.fillRect(pt.x-pt.size/2,pt.y-pt.size/2,pt.size,pt.size);});ctx.globalAlpha=1;ctx.restore();',
    'drawUI(PROJECT.uiScreens.world_ui);ctx.fillStyle="#fff";ctx.font="bold 18px Arial";ctx.fillText("SCORE: "+score,20,32);ctx.fillStyle="#e74c3c";ctx.fillText("♥ "+"● ".repeat(Math.max(0,lives)),180,32);if(activePower){ctx.fillStyle="#00e5ff";ctx.font="bold 13px Arial";ctx.fillText("★ "+activePower.toUpperCase()+" ("+Math.ceil(powerTimer/60)+"s)",320,31);}if(status==="paused"){ctx.fillStyle="rgba(0,0,0,0.55)";ctx.fillRect(0,0,W,H);ctx.fillStyle="#f39c12";ctx.font="bold 32px Arial";ctx.textAlign="center";ctx.fillText("PAUSED",W/2,H/2);ctx.textAlign="start";}else if(status!=="playing"){ctx.fillStyle="rgba(0,0,0,0.75)";ctx.fillRect(0,0,W,H);ctx.fillStyle=status==="win"?"#2ecc71":"#e74c3c";ctx.font="bold 32px Arial";ctx.textAlign="center";ctx.fillText(status==="win"?"LEVEL COMPLETE!":"GAME OVER",W/2,H/2-20);ctx.fillStyle="#fff";ctx.font="14px Arial";ctx.fillText("Toque na tela ou pressione R",W/2,H/2+20);ctx.textAlign="start";}requestAnimationFrame(loop);}',
    'loadScene(0);loop();',
    '</' + 'script></body></html>'
  ];

  const blob = new Blob([parts.join('\n')], { type: "text/html" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = title.toLowerCase().replace(/\s+/g, "_") + suffix;
  a.click();
};