const BB = {
  mode: "scene",
  uiScreen: "main_menu",
  zoomLevel: 1,
  panX: 0,
  panY: 0,
  debugMode: false,
  soloMode: false,
  selectedId: null,
  selectedUIId: null,
  selectedNodeId: "world1",
  pendingImportDataURL: null,
  currentAnimState: "idle",
  animPreviewTimer: null,
  animPreviewFrame: 0,
  history: [],
  redoStack: [],

  getViewportSize() {
    const isPort = (this.project.orientation || "landscape") === "portrait";
    return isPort ? { w: 450, h: 800 } : { w: 800, h: 450 };
  },

  setOrientation(val) {
    this.project.orientation = val;
    const vp = this.getViewportSize();
    const gc = document.getElementById("game-canvas");
    if (gc) { gc.width = vp.w; gc.height = vp.h; }

    // Reposiciona automaticamente os botões da UI para caber na tela vertical ou horizontal
    if (val === "portrait") {
      this.project.uiScreens.main_menu = [
        { id: "mm_title", type: "label", text: (this.project.name || "GAME").toUpperCase(), action: "none", x: 225, y: 240, w: 360, h: 60, fontSize: 44, color: "#dcdcdc" },
        { id: "mm_start", type: "nav_button", text: "START", action: "start", x: 225, y: 420, w: 200, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "mm_audio", type: "audio_button", text: "♪", action: "audio", x: 405, y: 45, w: 42, h: 42, fontSize: 18, color: "#7f8c8d" }
      ];
      this.project.uiScreens.world_ui = [
        { id: "wu_left", type: "touch_button", text: "◀", action: "left", x: 55, y: 740, w: 68, h: 60, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_right", type: "touch_button", text: "▶", action: "right", x: 140, y: 740, w: 68, h: 60, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_shoot", type: "action_button", text: "⚡", action: "shoot", x: 310, y: 740, w: 66, h: 60, fontSize: 20, color: "#e67e22" },
        { id: "wu_jump", type: "action_button", text: "▲", action: "jump", x: 395, y: 740, w: 66, h: 60, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_pause", type: "nav_button", text: "❚❚", action: "pause", x: 410, y: 34, w: 38, h: 34, fontSize: 14, color: "#555555" }
      ];
    } else {
      this.project.uiScreens.main_menu = [
        { id: "mm_title", type: "label", text: (this.project.name || "GAME").toUpperCase(), action: "none", x: 400, y: 155, w: 260, h: 60, fontSize: 54, color: "#dcdcdc" },
        { id: "mm_start", type: "nav_button", text: "START", action: "start", x: 400, y: 275, w: 190, h: 52, fontSize: 22, color: "#7f8c8d" },
        { id: "mm_audio", type: "audio_button", text: "♪", action: "audio", x: 740, y: 45, w: 42, h: 42, fontSize: 18, color: "#7f8c8d" }
      ];
      this.project.uiScreens.world_ui = [
        { id: "wu_left", type: "touch_button", text: "◀", action: "left", x: 65, y: 390, w: 64, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_right", type: "touch_button", text: "▶", action: "right", x: 145, y: 390, w: 64, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_shoot", type: "action_button", text: "⚡", action: "shoot", x: 645, y: 390, w: 62, h: 56, fontSize: 20, color: "#e67e22" },
        { id: "wu_jump", type: "action_button", text: "▲", action: "jump", x: 725, y: 390, w: 62, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_pause", type: "nav_button", text: "❚❚", action: "pause", x: 755, y: 32, w: 38, h: 34, fontSize: 14, color: "#555555" }
      ];
    }
    this.draw();
  },

  project: {
    name: "Platformer",
    orientation: "landscape",
    world: {
      gravityX: 0,
      gravityY: 0.65,
      friction: 0.85,
      bounce: 0,
      timeWarp: 1,
      scoreMultiplier: 1,
      lives: 3
    },
    weather: { type: "none", intensity: 45 }, // 'none' | 'rain' | 'snow' | 'embers'
    particleCfg: { color: "#f39c12", count: 18, size: 4, speed: 4, gravity: 0.15 },
    shop: {
      equipped: "skin_default",
      skins: [
        { id: "skin_default", name: "Classic White", price: 0, color: "#ffffff", unlocked: true },
        { id: "skin_gold", name: "Golden Hero", price: 50, color: "#f1c40f", unlocked: false },
        { id: "skin_cyber", name: "Cyber Neon", price: 120, color: "#00e5ff", unlocked: false },
        { id: "skin_ninja", name: "Shadow Crimson", price: 250, color: "#ff2e63", unlocked: false }
      ]
    },
    parallax: [
      { name: "Layer 1 (Clouds / Sky)", speed: 0.15, color: "#2c3e50", sprite: null },
      { name: "Layer 2 (Far Mountains)", speed: 0.35, color: "#34495e", sprite: null },
      { name: "Layer 3 (Near Hills)", speed: 0.60, color: "#1e8449", sprite: null }
    ],
    mindMapNodes: [
      { id: "start", title: "Start (Main Menu UI)", type: "ui", x: 100, y: 190, outputs: ["world1"] },
      { id: "world1", title: "Level 1", type: "world", x: 350, y: 170, outputs: ["ui_game", "world2"] },
      { id: "ui_game", title: "World UI", type: "ui", x: 610, y: 110, outputs: [] },
      { id: "world2", title: "Secret Level", type: "world", x: 610, y: 270, outputs: ["ui_game"] }
    ],
    uiScreens: {
      main_menu: [
        { id: "mm_title", type: "label", text: "GAME", action: "none", x: 400, y: 155, w: 260, h: 60, fontSize: 54, color: "#dcdcdc" },
        { id: "mm_start", type: "nav_button", text: "START", action: "start", x: 400, y: 275, w: 190, h: 52, fontSize: 22, color: "#7f8c8d" },
        { id: "mm_audio", type: "audio_button", text: "♪", action: "audio", x: 740, y: 45, w: 42, h: 42, fontSize: 18, color: "#7f8c8d" }
      ],
      world_ui: [
        { id: "wu_left", type: "touch_button", text: "◀", action: "left", x: 65, y: 390, w: 64, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_right", type: "touch_button", text: "▶", action: "right", x: 145, y: 390, w: 64, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_shoot", type: "action_button", text: "⚡", action: "shoot", x: 645, y: 390, w: 62, h: 56, fontSize: 20, color: "#e67e22" },
        { id: "wu_jump", type: "action_button", text: "▲", action: "jump", x: 725, y: 390, w: 62, h: 56, fontSize: 22, color: "#7f8c8d" },
        { id: "wu_pause", type: "nav_button", text: "❚❚", action: "pause", x: 755, y: 32, w: 38, h: 34, fontSize: 14, color: "#555555" }
      ]
    },
    currentSceneIndex: 0,
    scenes: [
      {
        name: "Start",
        width: 1600,
        entities: [
          { id: "e1", type: "character", name: "Character", x: 120, y: 310, w: 40, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#ffffff", sprite: null, jumpForce: 13, moveSpeed: 4.5, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
          { id: "e2", type: "platform", name: "Ground Start", x: 800, y: 410, w: 1560, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null, falling: false },
          { id: "e3", type: "platform", name: "Falling Bridge", x: 380, y: 310, w: 140, h: 24, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e67e22", sprite: null, falling: true },
          { id: "e4", type: "coin", name: "Coin 1", x: 380, y: 265, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 10 },
          { id: "e5", type: "enemy", name: "Shooter Enemy", x: 640, y: 372, w: 36, h: 36, rot: 0, velX: 1.5, shootsBack: true, shootInterval: 110, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e74c3c", sprite: null, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
          { id: "e_cp", type: "checkpoint", name: "Checkpoint 1", x: 920, y: 365, w: 28, h: 50, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#3498db", sprite: null },
          { id: "e_end", type: "portal", name: "Next Scene Portal", x: 1480, y: 355, w: 40, h: 65, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#9b59b6", sprite: null }
        ]
      },
      {
        name: "1",
        width: 1200,
        entities: [
          { id: "e6", type: "platform", name: "Ground 1", x: 600, y: 410, w: 1160, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null, falling: false },
          { id: "e7", type: "platform", name: "Moving Plat", x: 340, y: 280, w: 150, h: 22, rot: 0, velX: 2, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#27ae60", sprite: null, falling: false },
          { id: "e8", type: "coin", name: "Coin Bonus", x: 340, y: 235, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 25 },
          { id: "e9", type: "portal", name: "Win Portal", x: 1080, y: 355, w: 40, h: 65, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#9b59b6", sprite: null }
        ]
      }
    ]
  },

  init() {
    this.canvas = document.getElementById("main-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.defaultLibraryHTML = document.getElementById("asset-library").innerHTML;
    this.bindCanvasEvents();
    this.bindFileInputs();
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
    window.addEventListener("keydown", e => {
      if (e.key === "Delete" && document.activeElement.tagName !== "INPUT") this.deleteSelected();
    });
    this.renderSceneTabs();
    this.renderOutliner();
    this.selectEntity("e1");
    this.draw();
  },

  resizeCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height - 34;
    this.draw();
  },

  getCurrentScene() { return this.project.scenes[this.project.currentSceneIndex]; },
  getSelectedEntity() { return this.getCurrentScene().entities.find(e => e.id === this.selectedId) || null; },
  getCurrentUIList() { return this.project.uiScreens[this.uiScreen] || []; },
  getSelectedUI() { return this.getCurrentUIList().find(u => u.id === this.selectedUIId) || null; },

  saveHistory() {
    this.history.push(JSON.stringify(this.project, (k, v) => (k === "spriteImg" || k === "_cacheImg") ? undefined : v));
    if (this.history.length > 30) this.history.shift();
    this.redoStack = [];
  },

  undo() {
    if (!this.history.length) return;
    this.redoStack.push(JSON.stringify(this.project, (k, v) => (k === "spriteImg" || k === "_cacheImg") ? undefined : v));
    this.project = JSON.parse(this.history.pop());
    this.refreshAll();
  },

  redo() {
    if (!this.redoStack.length) return;
    this.history.push(JSON.stringify(this.project, (k, v) => (k === "spriteImg" || k === "_cacheImg") ? undefined : v));
    this.project = JSON.parse(this.redoStack.pop());
    this.refreshAll();
  },

  refreshAll() {
    this.renderSceneTabs();
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  switchMode(newMode) {
    this.mode = newMode;
    document.querySelectorAll(".nav-pill").forEach(b => b.classList.remove("active"));
    const uiSel = document.getElementById("ui-screen-select");
    const lib = document.getElementById("asset-library");

    if (newMode === "mindmap") {
      document.getElementById("btn-mindmap").classList.add("active");
      document.getElementById("current-breadcrumb").textContent = "☍ Game Mind Map";
      if (uiSel) uiSel.classList.add("hidden");
      lib.innerHTML = this.defaultLibraryHTML;
    } else if (newMode === "scene") {
      document.getElementById("btn-scene-view").classList.add("active");
      document.getElementById("current-breadcrumb").textContent = "▸ Level 1 — Scene " + this.getCurrentScene().name;
      if (uiSel) uiSel.classList.add("hidden");
      lib.innerHTML = this.defaultLibraryHTML;
    } else {
      document.getElementById("btn-ui-view").classList.add("active");
      document.getElementById("current-breadcrumb").textContent = "▤ UI Editor";
      if (uiSel) uiSel.classList.remove("hidden");
      this.renderUILibrary();
    }
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  switchUIScreen(screenKey) {
    this.uiScreen = screenKey;
    this.selectedUIId = null;
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  renderUILibrary() {
    document.getElementById("asset-library").innerHTML = `
      <div class="asset-group">
        <div class="group-header orange">▤ Buttons</div>
        <div class="asset-item" data-name="Navigation Button" onclick="BB.addUIElement('nav_button','START','start')"><span class="asset-icon logic-box">▶</span> Navigation Button</div>
        <div class="asset-item" data-name="Action Button" onclick="BB.addUIElement('action_button','JUMP','jump')"><span class="asset-icon circle-gold"></span> Action Button</div>
        <div class="asset-item" data-name="Audio Button" onclick="BB.addUIElement('audio_button','♪','audio')"><span class="asset-icon rect-blue"></span> Audio Button</div>
        <div class="asset-item" data-name="Touch Control" onclick="BB.addUIElement('touch_button','◀','left')"><span class="asset-icon rect-green"></span> Touch Arrow Button</div>
      </div>
      <div class="asset-group">
        <div class="group-header orange">⊞ Logic & Controls</div>
        <div class="asset-item" data-name="Event Observer" onclick="BB.addUIElement('event_observer','GAME OVER','gameover')"><span class="asset-icon logic-box">◎</span> Event Observer</div>
      </div>
      <div class="asset-group">
        <div class="group-header orange">✎ Labels</div>
        <div class="asset-item" data-name="Default Font" onclick="BB.addUIElement('label','TEXT LABEL','none')"><span class="asset-icon">Aa</span> Default Font</div>
      </div>`;
  },

  addUIElement(type, text, action) {
    this.saveHistory();
    const item = {
      id: "ui_" + Date.now(),
      type,
      text,
      action,
      x: 400,
      y: 225,
      w: type === "label" ? 200 : 120,
      h: 44,
      fontSize: type === "label" ? 28 : 18,
      color: type === "label" ? "#ffffff" : "#7f8c8d"
    };
    this.getCurrentUIList().push(item);
    this.selectedUIId = item.id;
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  addEntity(type, name, customSprite = null) {
    this.saveHistory();
    const defaults = {
      character: { w: 40, h: 40, shape: "circle", color: "#ffffff", jumpForce: 13, moveSpeed: 4.5 },
      platform: { w: 160, h: 26, shape: "polygon", color: "#2ecc71", falling: false },
      enemy: { w: 36, h: 36, shape: "polygon", color: "#e74c3c", shootsBack: false, shootInterval: 110 },
      decoration: { w: 48, h: 48, shape: "none", color: "#3498db" },
      coin: { w: 22, h: 22, shape: "circle", color: "#f1c40f", points: 10 },
      powerup: { w: 28, h: 28, shape: "circle", color: "#00e5ff", powerType: "triple_shot" },
      checkpoint: { w: 28, h: 50, shape: "polygon", color: "#3498db" },
      transform: { w: 40, h: 40, shape: "polygon", color: "#f39c12" },
      portal: { w: 40, h: 65, shape: "polygon", color: "#9b59b6" }
    };
    const cfg = defaults[type] || defaults.platform;
    const centerX = Math.round((-this.panX + 350) / this.zoomLevel);
    const ent = {
      id: "ent_" + Date.now(),
      type,
      name: name || type,
      x: centerX,
      y: 220,
      w: cfg.w,
      h: cfg.h,
      rot: 0,
      velX: 0,
      velY: 0,
      falling: cfg.falling || false,
      shootsBack: cfg.shootsBack || false,
      shootInterval: cfg.shootInterval || 110,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      shape: cfg.shape,
      color: cfg.color,
      sprite: customSprite,
      anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] },
      animFps: 10,
      powerType: cfg.powerType || "triple_shot",
      jumpForce: cfg.jumpForce || 13,
      moveSpeed: cfg.moveSpeed || 4.5,
      points: cfg.points || 10
    };
    this.getCurrentScene().entities.push(ent);
    this.selectEntity(ent.id);
    this.renderOutliner();
    this.draw();
  },

  selectEntity(id) {
    this.selectedId = id;
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  deleteSelected() {
    if (this.mode === "ui" && this.selectedUIId) {
      this.saveHistory();
      this.project.uiScreens[this.uiScreen] = this.getCurrentUIList().filter(u => u.id !== this.selectedUIId);
      this.selectedUIId = null;
      this.refreshAll();
      return;
    }
    if (!this.selectedId) return;
    this.saveHistory();
    const sc = this.getCurrentScene();
    sc.entities = sc.entities.filter(e => e.id !== this.selectedId);
    this.selectedId = null;
    this.refreshAll();
  },

  renderOutliner() {
    const ul = document.getElementById("outliner-list");
    ul.innerHTML = "";
    if (this.mode === "ui") {
      this.getCurrentUIList().forEach(u => {
        const li = document.createElement("li");
        li.className = u.id === this.selectedUIId ? "selected" : "";
        li.innerHTML = `<span>${u.text}</span><small>${u.type}</small>`;
        li.onclick = () => { this.selectedUIId = u.id; this.renderOutliner(); this.renderInspector(); this.draw(); };
        ul.appendChild(li);
      });
      return;
    }
    this.getCurrentScene().entities.forEach(ent => {
      const li = document.createElement("li");
      li.className = ent.id === this.selectedId ? "selected" : "";
      li.innerHTML = `<span>${ent.name}</span><small>${ent.type}</small>`;
      li.onclick = () => this.selectEntity(ent.id);
      ul.appendChild(li);
    });
  },

  renderSceneTabs() {
    const wrap = document.getElementById("scene-tabs");
    wrap.innerHTML = "";
    this.project.scenes.forEach((sc, idx) => {
      const btn = document.createElement("button");
      btn.className = "scene-tab" + (idx === this.project.currentSceneIndex ? " active" : "");
      btn.textContent = sc.name;
      btn.onclick = () => {
        this.project.currentSceneIndex = idx;
        this.selectedId = null;
        this.panX = 0;
        this.switchMode("scene");
        this.refreshAll();
      };
      wrap.appendChild(btn);
    });
  },

  addScene() {
    this.saveHistory();
    const num = this.project.scenes.length;
    this.project.scenes.push({
      name: String(num),
      width: 1200,
      entities: [
        { id: "g_" + Date.now(), type: "platform", name: "Ground " + num, x: 600, y: 410, w: 1160, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null, falling: false }
      ]
    });
    this.project.currentSceneIndex = num;
    this.panX = 0;
    this.refreshAll();
  },

  removeScene() {
    if (this.project.scenes.length <= 1) { alert("O projeto precisa ter pelo menos 1 cenário."); return; }
    if (!confirm(`Remover o cenário "${this.getCurrentScene().name}"?`)) return;
    this.saveHistory();
    this.project.scenes.splice(this.project.currentSceneIndex, 1);
    this.project.currentSceneIndex = Math.max(0, this.project.currentSceneIndex - 1);
    this.selectedId = null;
    this.panX = 0;
    this.refreshAll();
  },

  toggleSolo() {
    this.soloMode = !this.soloMode;
    document.getElementById("btn-solo").classList.toggle("active", this.soloMode);
  },

  toggleDebug() {
    this.debugMode = !this.debugMode;
    document.getElementById("btn-debug").classList.toggle("active", this.debugMode);
    this.draw();
  },
  renderInspector() {
    const box = document.getElementById("inspector-content");
    const sc = this.getCurrentScene();

    if (this.mode === "ui") {
      const u = this.getSelectedUI();
      if (!u) {
        box.innerHTML = `<p class="empty-hint">Clique em um botão ou texto na tela UI para editar sua ação e posição.</p>`;
        return;
      }
      box.innerHTML = `
        <div class="prop-group">
          <h4>UI Element (${u.type})</h4>
          <div class="prop-row"><label>Text / Icon</label><input type="text" value="${u.text}" oninput="BB.updateUIProp('text', this.value)"></div>
          <div class="prop-row"><label>Action</label>
            <select onchange="BB.updateUIProp('action', this.value)">
              <option value="none" ${u.action==="none"?"selected":""}>None (Label)</option>
              <option value="start" ${u.action==="start"?"selected":""}>Start Game</option>
              <option value="left" ${u.action==="left"?"selected":""}>Touch: Move Left</option>
              <option value="right" ${u.action==="right"?"selected":""}>Touch: Move Right</option>
              <option value="jump" ${u.action==="jump"?"selected":""}>Touch: Jump</option>
              <option value="shoot" ${u.action==="shoot"?"selected":""}>Touch: Attack / Shoot</option>
              <option value="pause" ${u.action==="pause"?"selected":""}>Pause Game</option>
              <option value="audio" ${u.action==="audio"?"selected":""}>Mute / Unmute Audio</option>
            </select>
          </div>
          <div class="prop-row"><label>Position</label>
            <div class="prop-row-2">
              <input type="number" value="${u.x}" onchange="BB.updateUIProp('x', parseFloat(this.value))">
              <input type="number" value="${u.y}" onchange="BB.updateUIProp('y', parseFloat(this.value))">
            </div>
          </div>
          <div class="prop-row"><label>Size (W/H)</label>
            <div class="prop-row-2">
              <input type="number" value="${u.w}" onchange="BB.updateUIProp('w', parseFloat(this.value))">
              <input type="number" value="${u.h}" onchange="BB.updateUIProp('h', parseFloat(this.value))">
            </div>
          </div>
          <div class="prop-row"><label>Font Size</label><input type="number" value="${u.fontSize||18}" onchange="BB.updateUIProp('fontSize', parseInt(this.value))"></div>
          <div class="prop-row"><label>Color</label><input type="color" value="${u.color}" onchange="BB.updateUIProp('color', this.value)"></div>
        </div>
        <div class="prop-group" style="border:none;">
          <button class="btn-delete-obj" onclick="BB.deleteSelected()">🗑 Delete UI Element</button>
        </div>`;
      return;
    }

    if (this.mode === "mindmap") {
      const w = this.project.world;
      box.innerHTML = `
        <div class="prop-group">
          <h4>World Physics (Level 1)</h4>
          <div class="prop-row"><label>Gravity Y</label><input type="number" step="0.05" value="${w.gravityY}" onchange="BB.project.world.gravityY=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Friction</label><input type="number" step="0.05" value="${w.friction}" onchange="BB.project.world.friction=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Bounce</label><input type="number" step="0.1" value="${w.bounce}" onchange="BB.project.world.bounce=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Time Warp</label><input type="number" step="0.1" value="${w.timeWarp}" onchange="BB.project.world.timeWarp=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Lives</label><input type="number" min="1" value="${w.lives}" onchange="BB.project.world.lives=parseInt(this.value)||3"></div>
        </div>`;
      return;
    }

    const ent = this.getSelectedEntity();
    if (!ent) {
      const wCfg = this.project.weather || { type: "none", intensity: 45 };
      const pLayers = this.project.parallax.map((ly, i) => `
        <div style="background:#222;padding:7px;border-radius:3px;margin-bottom:8px;border:1px solid #3a3a3a;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-weight:bold;color:#f39c12;font-size:11px;">${ly.name}</span>
            ${ly.sprite ? `<button onclick="BB.clearParallaxImg(${i})" style="background:#8e2424;border:none;color:#fff;padding:1px 6px;border-radius:2px;cursor:pointer;font-size:10px;">✕ Remover</button>` : ""}
          </div>
          ${ly.sprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;border-radius:2px;background:url('${ly.sprite}') center/cover;"></div>` : ""}
          <div class="prop-row"><label>Speed</label><input type="number" step="0.05" value="${ly.speed}" onchange="BB.project.parallax[${i}].speed=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Color</label><input type="color" value="${ly.color}" onchange="BB.project.parallax[${i}].color=this.value;BB.draw()"></div>
          <label class="file-btn" style="padding:4px;font-size:11px;display:block;margin-top:4px;">
            🖼 Escolher Imagem (${ly.sprite ? "Trocar" : "Selecionar"})
            <input type="file" accept="image/*" hidden onchange="BB.importParallaxImg(event,${i})">
          </label>
        </div>`).join("");

      box.innerHTML = `
        <div class="prop-group">
          <h4>Scene &amp; Weather (${sc.name})</h4>
          <div class="prop-row"><label>Scene Width</label><input type="number" step="100" min="800" value="${sc.width || 1200}" onchange="BB.updateSceneWidth(parseInt(this.value))"></div>
          <div class="prop-row"><label>Weather FX</label>
            <select onchange="BB.project.weather.type=this.value;BB.draw()">
              <option value="none" ${wCfg.type==="none"?"selected":""}>None (Limpo)</option>
              <option value="rain" ${wCfg.type==="rain"?"selected":""}>Rain (Chuva)</option>
              <option value="snow" ${wCfg.type==="snow"?"selected":""}>Snow (Neve)</option>
              <option value="embers" ${wCfg.type==="embers"?"selected":""}>Embers (Brasas)</option>
            </select>
          </div>
          <div class="prop-row"><label>Intensity</label><input type="number" min="10" max="150" value="${wCfg.intensity}" onchange="BB.project.weather.intensity=parseInt(this.value)||45"></div>
        </div>
        <div class="prop-group">
          <h4>Parallax Image Layers</h4>
          ${pLayers}
        </div>`;
      return;
    }

    box.innerHTML = `
      <div class="prop-group">
        <h4>Transform</h4>
        <div class="prop-row"><label>Name</label><input type="text" value="${ent.name}" onchange="BB.updateProp('name', this.value)"></div>
        <div class="prop-row"><label>Position</label>
          <div class="prop-row-2">
            <input type="number" value="${ent.x}" onchange="BB.updateProp('x', parseFloat(this.value))">
            <input type="number" value="${ent.y}" onchange="BB.updateProp('y', parseFloat(this.value))">
          </div>
        </div>
        <div class="prop-row"><label>Size (W/H)</label>
          <div class="prop-row-2">
            <input type="number" value="${ent.w}" onchange="BB.updateProp('w', parseFloat(this.value))">
            <input type="number" value="${ent.h}" onchange="BB.updateProp('h', parseFloat(this.value))">
          </div>
        </div>
        <div class="prop-row"><label>Rotation</label><input type="number" value="${ent.rot}" onchange="BB.updateProp('rot', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Linear Vel (X/Y)</label>
          <div class="prop-row-2">
            <input type="number" step="0.5" value="${ent.velX || 0}" onchange="BB.updateProp('velX', parseFloat(this.value))">
            <input type="number" step="0.5" value="${ent.velY || 0}" onchange="BB.updateProp('velY', parseFloat(this.value))">
          </div>
        </div>
        <div class="prop-row"><label>Color</label><input type="color" value="${ent.color}" onchange="BB.updateProp('color', this.value)"></div>
      </div>

      ${ent.type === "platform" ? `
      <div class="prop-group">
        <h4>Platform Behavior</h4>
        <div class="check-row"><label>Falling Platform (Cai ao pisar)</label><input type="checkbox" ${ent.falling ? "checked" : ""} onchange="BB.updateProp('falling', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "enemy" ? `
      <div class="prop-group">
        <h4>Enemy Combat</h4>
        <div class="check-row"><label>Shoots Back (Atira de volta)</label><input type="checkbox" ${ent.shootsBack ? "checked" : ""} onchange="BB.updateProp('shootsBack', this.checked)"></div>
        <div class="prop-row"><label>Fire Rate (Frames)</label><input type="number" min="30" max="300" value="${ent.shootInterval || 110}" onchange="BB.updateProp('shootInterval', parseInt(this.value))"></div>
      </div>` : ""}

      <div class="prop-group">
        <h4>Collision & Animation Box</h4>
        <div class="prop-row"><label>Shape</label><span>${ent.shape.toUpperCase()}</span></div>
        <button class="btn-edit-box" onclick="BB.openShapeEditor()">Edit Collision Shape</button>
        <button class="btn-edit-box" style="border-color:#f39c12;" onclick="BB.openAnimEditor()">Animation Box (.PNG Sequence)</button>
      </div>

      ${ent.type === "powerup" ? `
      <div class="prop-group">
        <h4>Power-Up Effect</h4>
        <div class="prop-row"><label>Ability</label>
          <select onchange="BB.updateProp('powerType', this.value)">
            <option value="triple_shot" ${ent.powerType==="triple_shot"?"selected":""}>Triple Shot (Tiro Triplo)</option>
            <option value="double_jump" ${ent.powerType==="double_jump"?"selected":""}>Double Jump (Pulo Duplo)</option>
            <option value="invincible" ${ent.powerType==="invincible"?"selected":""}>Invincibility (Escudo)</option>
          </select>
        </div>
      </div>` : ""}

      ${ent.type === "character" ? `
      <div class="prop-group">
        <h4>Character Gameplay</h4>
        <div class="prop-row"><label>Move Speed</label><input type="number" step="0.5" value="${ent.moveSpeed}" onchange="BB.updateProp('moveSpeed', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Jump Force</label><input type="number" step="0.5" value="${ent.jumpForce}" onchange="BB.updateProp('jumpForce', parseFloat(this.value))"></div>
      </div>` : ""}

      <div class="prop-group" style="border:none;">
        <button class="btn-delete-obj" onclick="BB.deleteSelected()">🗑 Delete Object</button>
      </div>
    `;
  },
  updateUIProp(key, val) {
    const u = this.getSelectedUI();
    if (!u) return;
    u[key] = val;
    this.renderOutliner();
    this.draw();
  },

  importParallaxImg(e, idx) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { this.project.parallax[idx].sprite = ev.target.result; this.draw(); };
    reader.readAsDataURL(file);
  },

  updateSceneWidth(val) { this.getCurrentScene().width = Math.max(800, val || 800); this.draw(); },
  updateProp(key, val) {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    ent[key] = val;
    this.renderOutliner();
    this.draw();
  },

  draw() {
    const ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.strokeStyle = "#262626"; ctx.lineWidth = 1;
    const step = 32 * this.zoomLevel;
    for (let x = this.panX % step; x < cw; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke(); }
    for (let y = this.panY % step; y < ch; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }

    if (this.mode === "mindmap") { this.drawMindMap(ctx); return; }
    if (this.mode === "ui") { this.drawUIEditor(ctx); return; }

    const sc = this.getCurrentScene(), vp = this.getViewportSize(), sceneW = Math.max(vp.w, sc.width || 800);
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoomLevel, this.zoomLevel);

    this.drawParallaxPreview(ctx, sceneW);

    ctx.strokeStyle = "#f39c12"; ctx.setLineDash([6, 4]); ctx.strokeRect(0, 0, sceneW, vp.h); ctx.setLineDash([]);
    ctx.strokeStyle = "#666"; ctx.lineWidth = 2; ctx.strokeRect(0, 0, vp.w, vp.h);

    sc.entities.forEach(ent => {
      ctx.save();
      ctx.globalAlpha = ent.opacity;
      ctx.translate(ent.x, ent.y);
      ctx.rotate((ent.rot * Math.PI) / 180);
      ctx.scale(ent.scaleX, ent.scaleY);

      const idleFrame = ent.anims && ent.anims.idle && ent.anims.idle[0];
      if (idleFrame) {
        if (!ent._cacheImg || ent._cacheSrc !== idleFrame) { ent._cacheImg = new Image(); ent._cacheImg.src = idleFrame; ent._cacheSrc = idleFrame; }
        if (ent._cacheImg.complete) ctx.drawImage(ent._cacheImg, -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else if (ent.spriteImg) {
        ctx.drawImage(ent.spriteImg, -ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else if (ent.type === "character" || ent.type === "coin") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "enemy") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, ent.h / 2); ctx.lineTo(-ent.w / 2, ent.h / 2); ctx.closePath(); ctx.fill();
      } else if (ent.type === "checkpoint") {
        ctx.fillStyle = "#888"; ctx.fillRect(-3, -ent.h / 2, 4, ent.h);
        ctx.fillStyle = ent.color; ctx.fillRect(1, -ent.h / 2, ent.w - 4, 18);
      } else {
        ctx.fillStyle = ent.color; ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }

      if (this.debugMode && ent.shape !== "none") {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
        if (ent.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.stroke(); }
        else ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }

      if (ent.id === this.selectedId) {
        ctx.strokeStyle = "#3498db"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 - 3, -ent.h / 2 - 3, ent.w + 6, ent.h + 6);
        ctx.fillStyle = "#3498db"; ctx.fillRect(ent.w / 2, ent.h / 2, 7, 7);
      }
      ctx.restore();
    });
    ctx.restore();
  },

  drawParallaxPreview(ctx, sceneW) {
    this.project.parallax.forEach((ly, idx) => {
      if (ly.sprite) {
        if (!ly._img || ly._src !== ly.sprite) { ly._img = new Image(); ly._img.src = ly.sprite; ly._src = ly.sprite; }
        if (ly._img.complete) {
          for (let x = 0; x < sceneW; x += 800) ctx.drawImage(ly._img, x, 0, 800, 450);
          return;
        }
      }
      ctx.fillStyle = ly.color;
      ctx.globalAlpha = 0.25 + idx * 0.1;
      if (idx === 0) {
        for (let x = 80; x < sceneW; x += 260) {
          ctx.beginPath(); ctx.arc(x, 85, 28, 0, Math.PI * 2); ctx.arc(x + 25, 80, 34, 0, Math.PI * 2); ctx.arc(x + 52, 88, 24, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const peakH = idx === 1 ? 190 : 120;
        for (let x = 0; x < sceneW; x += 240) {
          ctx.beginPath(); ctx.moveTo(x, 450); ctx.lineTo(x + 120, 450 - peakH); ctx.lineTo(x + 240, 450); ctx.closePath(); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    });
  },

  drawMindMap(ctx) {
    const nodes = this.project.mindMapNodes;
    nodes.forEach(n => {
      n.outputs.forEach(targetId => {
        const t = nodes.find(x => x.id === targetId);
        if (!t) return;
        const sx = n.x + 150, sy = n.y + 42, ex = t.x, ey = t.y + 42;
        ctx.strokeStyle = n.type === "ui" ? "#2ecc71" : "#3498db"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.bezierCurveTo(sx + 60, sy, ex - 60, ey, ex, ey); ctx.stroke();
      });
    });
    nodes.forEach(n => {
      ctx.fillStyle = "#2b2b2b"; ctx.fillRect(n.x, n.y, 150, 68);
      ctx.fillStyle = n.type === "ui" ? "#27ae60" : "#2980b9"; ctx.fillRect(n.x, n.y, 150, 24);
      ctx.strokeStyle = n.id === this.selectedNodeId ? "#f39c12" : "#111"; ctx.lineWidth = n.id === this.selectedNodeId ? 2.5 : 1;
      ctx.strokeRect(n.x, n.y, 150, 68);
      ctx.fillStyle = "#fff"; ctx.font = "bold 12px Segoe UI"; ctx.fillText(n.title, n.x + 10, n.y + 16);
      ctx.fillStyle = "#aaa"; ctx.font = "11px Segoe UI"; ctx.fillText("● Load", n.x + 8, n.y + 46); ctx.fillText("Out ●", n.x + 112, n.y + 46);
    });
  },

  drawUIEditor(ctx) {
    const ox = 40, oy = 30, vp = this.getViewportSize();
    ctx.fillStyle = "#2a2f36"; ctx.fillRect(ox, oy, vp.w, vp.h);
    ctx.strokeStyle = "#666"; ctx.strokeRect(ox, oy, vp.w, vp.h);

    this.getCurrentUIList().forEach(u => {
      const cx = ox + u.x, cy = oy + u.y;
      if (u.type !== "label") { ctx.fillStyle = u.color; ctx.fillRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h); }
      ctx.fillStyle = u.type === "label" ? u.color : "#111";
      ctx.font = `bold ${u.fontSize || 18}px Arial`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(u.text, cx, cy);
      ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";

      if (u.id === this.selectedUIId) {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
        ctx.strokeRect(cx - u.w / 2 - 3, cy - u.h / 2 - 3, u.w + 6, u.h + 6);
      }
    });
  },

  bindCanvasEvents() {
    let dragging = null, dragMode = "move", offsetX = 0, offsetY = 0, panning = false, panStartX = 0, panStartY = 0;
    this.canvas.addEventListener("contextmenu", e => e.preventDefault());

    this.canvas.addEventListener("mousedown", e => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;

      if (e.button === 2 || e.button === 1) { panning = true; panStartX = mx - this.panX; panStartY = my - this.panY; return; }

      if (this.mode === "ui") {
        const ux = mx - 40, uy = my - 30;
        const list = this.getCurrentUIList();
        for (let i = list.length - 1; i >= 0; i--) {
          const u = list[i];
          if (Math.abs(ux - u.x) <= u.w / 2 && Math.abs(uy - u.y) <= u.h / 2) {
            this.selectedUIId = u.id; dragging = u; offsetX = ux - u.x; offsetY = uy - u.y;
            this.renderOutliner(); this.renderInspector(); this.draw(); return;
          }
        }
        this.selectedUIId = null; this.renderInspector(); this.draw(); return;
      }

      if (this.mode === "mindmap") {
        const hitNode = this.project.mindMapNodes.find(n => mx >= n.x && mx <= n.x + 150 && my >= n.y && my <= n.y + 68);
        if (hitNode) { this.selectedNodeId = hitNode.id; dragging = hitNode; offsetX = mx - hitNode.x; offsetY = my - hitNode.y; this.renderInspector(); this.draw(); }
        return;
      }

      const wx = (mx - this.panX) / this.zoomLevel, wy = (my - this.panY) / this.zoomLevel;
      const ents = this.getCurrentScene().entities;
      for (let i = ents.length - 1; i >= 0; i--) {
        const ent = ents[i];
        if (wx >= ent.x + ent.w / 2 - 4 && wx <= ent.x + ent.w / 2 + 12 && wy >= ent.y + ent.h / 2 - 4 && wy <= ent.y + ent.h / 2 + 12) {
          this.selectEntity(ent.id); dragging = ent; dragMode = "resize"; return;
        }
        if (Math.abs(wx - ent.x) <= ent.w / 2 && Math.abs(wy - ent.y) <= ent.h / 2) {
          this.selectEntity(ent.id); dragging = ent; dragMode = "move"; offsetX = wx - ent.x; offsetY = wy - ent.y; return;
        }
      }
      this.selectEntity(null);
    });

    window.addEventListener("mousemove", e => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      if (panning) { this.panX = mx - panStartX; this.panY = my - panStartY; this.draw(); return; }
      if (!dragging) return;

      if (this.mode === "ui") { dragging.x = Math.round(mx - 40 - offsetX); dragging.y = Math.round(my - 30 - offsetY); this.renderInspector(); this.draw(); return; }
      if (this.mode === "mindmap") { dragging.x = mx - offsetX; dragging.y = my - offsetY; this.draw(); return; }

      const wx = (mx - this.panX) / this.zoomLevel, wy = (my - this.panY) / this.zoomLevel;
      if (dragMode === "resize") { dragging.w = Math.max(12, Math.round((wx - dragging.x) * 2)); dragging.h = Math.max(12, Math.round((wy - dragging.y) * 2)); }
      else { dragging.x = Math.round(wx - offsetX); dragging.y = Math.round(wy - offsetY); }
      this.renderInspector(); this.draw();
    });

    window.addEventListener("mouseup", () => { dragging = null; panning = false; });
    this.canvas.addEventListener("dblclick", () => { if (this.mode === "mindmap") this.switchMode("scene"); });
  },

  bindFileInputs() {
    document.getElementById("png-importer").addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => { this.pendingImportDataURL = ev.target.result; document.getElementById("drop-wheel").classList.remove("hidden"); };
      reader.readAsDataURL(file);
    });
    document.getElementById("json-loader").addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => { this.project = JSON.parse(ev.target.result); this.refreshAll(); };
      reader.readAsText(file);
    });
  },

  confirmImport(type) {
    if (!this.pendingImportDataURL) return;
    const img = new Image();
    img.src = this.pendingImportDataURL;
    img.onload = () => { this.addEntity(type, "Custom " + type, this.pendingImportDataURL); const ent = this.getSelectedEntity(); if (ent) { ent.spriteImg = img; this.draw(); } };
    this.cancelImport();
  },

  cancelImport() { this.pendingImportDataURL = null; document.getElementById("drop-wheel").classList.add("hidden"); },
  openModal(id) { document.getElementById(id).classList.remove("hidden"); },
  closeModal(id) { document.getElementById(id).classList.add("hidden"); if (id === "modal-anim") clearInterval(this.animPreviewTimer); },

  openShapeEditor() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    document.getElementById("shape-type-select").value = ent.shape === "circle" ? "circle" : "polygon";
    document.getElementById("shape-warning").classList.toggle("hidden", ent.shape !== "circle");
    this.openModal("modal-shape"); this.drawShapeEditor();
  },

  changeShapeType(val) {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    ent.shape = val;
    document.getElementById("shape-warning").classList.toggle("hidden", val !== "circle");
    this.drawShapeEditor(); this.renderInspector(); this.draw();
  },

  resetShape() { this.changeShapeType("polygon"); },

  drawShapeEditor() {
    const c = document.getElementById("shape-canvas"), ctx = c.getContext("2d"), ent = this.getSelectedEntity();
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(243, 156, 18, 0.35)"; ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
    if (ent && ent.shape === "circle") { ctx.beginPath(); ctx.arc(190, 160, 70, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else { ctx.fillRect(110, 80, 160, 160); ctx.strokeRect(110, 80, 160, 160); }
  },

  openAnimEditor() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    if (!ent.anims) ent.anims = { idle: [], walk: [], run: [], jump: [], attack: [], die: [] };
    this.currentAnimState = "idle";
    document.getElementById("anim-state-select").value = "idle";
    document.getElementById("anim-fps").value = ent.animFps || 10;
    document.getElementById("anim-sx").value = ent.scaleX;
    document.getElementById("anim-sy").value = ent.scaleY;
    document.getElementById("anim-rot").value = ent.rot;
    document.getElementById("anim-op").value = ent.opacity;
    this.openModal("modal-anim"); this.startAnimPreviewLoop();
  },

  selectAnimState(st) { this.currentAnimState = st; this.animPreviewFrame = 0; this.updateAnimPreview(); },

  importAnimSequence(e) {
    const files = Array.from(e.target.files).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const ent = this.getSelectedEntity();
    if (!files.length || !ent) return;
    if (!ent.anims) ent.anims = { idle: [], walk: [], run: [], jump: [], attack: [], die: [] };
    const loaded = []; let count = 0;
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = ev => {
        loaded[idx] = ev.target.result; count++;
        if (count === files.length) { ent.anims[this.currentAnimState] = loaded; if (this.currentAnimState === "idle") ent.sprite = loaded[0]; this.draw(); }
      };
      reader.readAsDataURL(file);
    });
  },

  clearAnimSequence() { const ent = this.getSelectedEntity(); if (ent && ent.anims) { ent.anims[this.currentAnimState] = []; this.draw(); } },
  startAnimPreviewLoop() { clearInterval(this.animPreviewTimer); this.animPreviewTimer = setInterval(() => { this.animPreviewFrame++; this.updateAnimPreview(); }, 100); },

  updateAnimPreview() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    ent.animFps = parseInt(document.getElementById("anim-fps").value) || 10;
    ent.scaleX = parseFloat(document.getElementById("anim-sx").value) || 1;
    ent.scaleY = parseFloat(document.getElementById("anim-sy").value) || 1;
    ent.rot = parseFloat(document.getElementById("anim-rot").value) || 0;
    ent.opacity = parseFloat(document.getElementById("anim-op").value) || 1;

    const frames = (ent.anims && ent.anims[this.currentAnimState]) || [];
    document.getElementById("anim-frame-info").textContent = `Estado [${this.currentAnimState.toUpperCase()}] • Frames: ${frames.length}`;

    const c = document.getElementById("anim-canvas"), ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save(); ctx.translate(160, 125); ctx.rotate((ent.rot * Math.PI) / 180); ctx.scale(ent.scaleX, ent.scaleY); ctx.globalAlpha = ent.opacity;
    if (frames.length > 0) {
      const img = new Image(); img.src = frames[this.animPreviewFrame % frames.length];
      if (img.complete) ctx.drawImage(img, -45, -45, 90, 90);
    } else { ctx.fillStyle = ent.color; ctx.fillRect(-35, -35, 70, 70); }
    ctx.strokeStyle = "#3498db"; ctx.strokeRect(-45, -45, 90, 90); ctx.restore();
  },

  updateFontPreview() {
    const box = document.getElementById("font-preview-box");
    box.style.fontFamily = document.getElementById("fb-family").value;
    box.style.fontSize = document.getElementById("fb-size").value + "px";
    box.style.color = document.getElementById("fb-color").value;
    box.style.textShadow = document.getElementById("fb-shadow").checked ? "2px 2px 4px #000" : "none";
  },

  switchSettingsTab(tab, btn) {
    document.querySelectorAll(".stab").forEach(b => b.classList.remove("active")); btn.classList.add("active");
    document.querySelectorAll(".stab-body").forEach(b => b.classList.add("hidden")); document.getElementById("stab-" + tab).classList.remove("hidden");
  },

  updateProjectMeta() {
    const name = document.getElementById("set-gamename").value || "Untitled";
    this.project.name = name;
    document.getElementById("project-title").textContent = name;
    document.getElementById("preview-title").textContent = name;
  },

  zoom(factor) { this.zoomLevel = Math.max(0.4, Math.min(2.5, this.zoomLevel * factor)); this.draw(); },
  resetView() { this.zoomLevel = 1; this.panX = 0; this.panY = 0; this.draw(); },
  filterAssets(q) { q = q.toLowerCase(); document.querySelectorAll(".asset-item").forEach(el => { el.style.display = el.dataset.name.toLowerCase().includes(q) ? "flex" : "none"; }); },
  alignScenes() { alert("Cenas alinhadas na Timeline!"); },
  randomizeScenes() { alert("Randomização de cenas ativada!"); },
  removeUnused() { alert("Objetos não utilizados removidos."); },
  addComponentToSelected() { alert("Componente adicionado!"); },
  newProject() { if (confirm("Criar novo projeto?")) location.reload(); },
  openProjectDialog() { document.getElementById("json-loader").click(); },
  saveProjectJSON() {
    const clean = JSON.stringify(this.project, (k, v) => (k === "spriteImg" || k === "_cacheImg" || k === "_img") ? undefined : v, 2);
    const blob = new Blob([clean], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (this.project.name || "project") + ".bbdoc.json"; a.click();
  }
};
// =========================================================
// CREATOR WIZARD: TODOS OS 38 TEMPLATES DO BUILDBOX 2.11
// =========================================================
BB.selectedTemplate = "Platformer";

BB.templatesList = [
  { id: "Default Portrait", cat: "runner", bg: "#ff1744", fg: "#111111", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5, autoRun: true },
  { id: "Default Landscape", cat: "platformer", bg: "#181828", fg: "#ff2e63", accent: "#08d9d6", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Advanced Sample Game", cat: "shooter", bg: "#3b5224", fg: "#f39c12", accent: "#e74c3c", grav: 0, jump: 8, spd: 5 },
  { id: "360 Shooter", cat: "shooter", bg: "#0d1b2a", fg: "#f39c12", accent: "#ff4757", grav: 0, jump: 8, spd: 5 },
  { id: "Around The World", cat: "gravity", bg: "#1b4332", fg: "#52b788", accent: "#ffffff", grav: 0.35, jump: 11, spd: 5, autoRun: true },
  { id: "Avoidance", cat: "avoid", bg: "#004b23", fg: "#70e000", accent: "#9d4edd", grav: 0, jump: 9, spd: 5.5 },
  { id: "Basketball", cat: "bounce", bg: "#0b2545", fg: "#38b000", accent: "#ff9e00", grav: 0.55, jump: 14, spd: 4.5 },
  { id: "Break The Chain", cat: "flappy", bg: "#00509d", fg: "#fdc500", accent: "#ffffff", grav: 0.45, jump: 9.5, spd: 4.5, autoRun: true },
  { id: "Dogfight", cat: "shooter", bg: "#2b2d42", fg: "#4cc9f0", accent: "#f72585", grav: 0, jump: 8, spd: 5.5 },
  { id: "Downward Bounce", cat: "bounce", bg: "#ff4d6d", fg: "#111111", accent: "#ffffff", grav: 0.6, jump: 13, spd: 5, autoRun: true },
  { id: "Fall Buttons", cat: "platformer", bg: "#00b4d8", fg: "#90e0ef", accent: "#ffbe0b", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Fall Switch", cat: "gravity", bg: "#d90429", fg: "#edf2f4", accent: "#2b2d42", grav: 0.55, jump: 12, spd: 5, autoRun: true },
  { id: "Flappy", cat: "flappy", bg: "#2d6a4f", fg: "#74c69d", accent: "#ffbe0b", grav: 0.45, jump: 9.5, spd: 4.5, autoRun: true },
  { id: "Gravity Runner", cat: "gravity", bg: "#3d348b", fg: "#f7b801", accent: "#f18701", grav: 0.6, jump: 12, spd: 5.5, autoRun: true },
  { id: "Gravity Portal", cat: "gravity", bg: "#1d3557", fg: "#a8dadc", accent: "#e63946", grav: 0.55, jump: 12, spd: 5, autoRun: true },
  { id: "Impossible", cat: "runner", bg: "#ffb703", fg: "#023047", accent: "#fb8500", grav: 0.75, jump: 13.5, spd: 6, autoRun: true },
  { id: "Iso Cubes", cat: "runner", bg: "#606c38", fg: "#dda15e", accent: "#fefae0", grav: 0.65, jump: 13, spd: 5, autoRun: true },
  { id: "Iso Jump", cat: "runner", bg: "#0077b6", fg: "#90e0ef", accent: "#ffffff", grav: 0.65, jump: 13, spd: 5, autoRun: true },
  { id: "Iso Jump Slide", cat: "runner", bg: "#03045e", fg: "#00b4d8", accent: "#ff0055", grav: 0.65, jump: 13, spd: 5.5, autoRun: true },
  { id: "Jetpack", cat: "flappy", bg: "#f4a261", fg: "#e76f51", accent: "#264653", grav: 0.42, jump: 9.5, spd: 5, autoRun: true },
  { id: "Jumping", cat: "bounce", bg: "#5a189a", fg: "#ff9e00", accent: "#ffffff", grav: 0.55, jump: 14.5, spd: 5 },
  { id: "Jump Tower", cat: "bounce", bg: "#081c15", fg: "#52b788", accent: "#d8f3dc", grav: 0.58, jump: 14, spd: 5 },
  { id: "Jump Trap", cat: "runner", bg: "#e85d04", fg: "#370617", accent: "#ffba08", grav: 0.7, jump: 13, spd: 5.5, autoRun: true },
  { id: "Lock Star", cat: "avoid", bg: "#588157", fg: "#dad7cd", accent: "#f39c12", grav: 0, jump: 10, spd: 5 },
  { id: "Mini Stages", cat: "platformer", bg: "#003049", fg: "#00f5d4", accent: "#f77f00", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Motocross", cat: "racing", bg: "#ff5400", fg: "#240046", accent: "#ffbd00", grav: 0.6, jump: 12.5, spd: 6.5, autoRun: true },
  { id: "Pinball", cat: "bounce", bg: "#a8dadc", fg: "#457b9d", accent: "#e63946", grav: 0.5, jump: 15, spd: 5.5 },
  { id: "Pivot Duel", cat: "avoid", bg: "#10002b", fg: "#00bbf9", accent: "#f15bb5", grav: 0, jump: 10, spd: 5 },
  { id: "Platformer", cat: "platformer", bg: "#d90429", fg: "#2b2d42", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Racing", cat: "racing", bg: "#22223b", fg: "#4a4e69", accent: "#f2e9e4", grav: 0.55, jump: 12, spd: 7, autoRun: true },
  { id: "Ring Wall", cat: "avoid", bg: "#1b263b", fg: "#e63946", accent: "#2ec4b6", grav: 0, jump: 10, spd: 5 },
  { id: "Runner", cat: "runner", bg: "#ef233c", fg: "#2b2d42", accent: "#ffffff", grav: 0.7, jump: 13.5, spd: 6, autoRun: true },
  { id: "Rush Ball", cat: "runner", bg: "#3c096c", fg: "#9d4edd", accent: "#ffffff", grav: 0.65, jump: 13, spd: 6, autoRun: true },
  { id: "Shape War", cat: "shooter", bg: "#14213d", fg: "#fca311", accent: "#e5e5e5", grav: 0, jump: 9, spd: 5 },
  { id: "Shooting Runner", cat: "shooter", bg: "#2a9d8f", fg: "#e9c46a", accent: "#ffffff", grav: 0.6, jump: 12.5, spd: 5.5, autoRun: true },
  { id: "Side Shooter", cat: "shooter", bg: "#7209b7", fg: "#4cc9f0", accent: "#f72585", grav: 0, jump: 9, spd: 5 },
  { id: "Square Stacker", cat: "bounce", bg: "#f4d58d", fg: "#001427", accent: "#bf0603", grav: 0.6, jump: 13, spd: 4.5 },
  { id: "Stage Clear", cat: "platformer", bg: "#001d3d", fg: "#003566", accent: "#ffd60a", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Sticky Jump", cat: "bounce", bg: "#70e000", fg: "#004b23", accent: "#111111", grav: 0.55, jump: 14, spd: 5 },
  { id: "Swipeboard", cat: "avoid", bg: "#2b2d42", fg: "#8d99ae", accent: "#ef233c", grav: 0, jump: 9, spd: 5.5 },
  { id: "Switch Twitch", cat: "gravity", bg: "#e07a5f", fg: "#3d405b", accent: "#81b29a", grav: 0.55, jump: 12, spd: 5, autoRun: true },
  { id: "Wall Jump", cat: "bounce", bg: "#006d77", fg: "#83c5be", accent: "#e29578", grav: 0.55, jump: 13.5, spd: 5 },
  { id: "Wall Reverse", cat: "runner", bg: "#0096c7", fg: "#023e8a", accent: "#ffbe0b", grav: 0.65, jump: 13, spd: 5.5, autoRun: true },
  { id: "ZigZag", cat: "runner", bg: "#f77f00", fg: "#d62828", accent: "#fcbf49", grav: 0.6, jump: 12.5, spd: 5.5, autoRun: true },
  { id: "Empty Portrait Game", cat: "empty", bg: "#1e1e1e", fg: "#2ecc71", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Empty Landscape Game", cat: "empty", bg: "#1e1e1e", fg: "#2ecc71", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 }
];

BB.openCreator = function () {
  const grid = document.getElementById("creator-templates-grid");
  grid.innerHTML = "";
  this.templatesList.forEach(tpl => {
    const card = document.createElement("div");
    const active = tpl.id === this.selectedTemplate;
    card.style.cssText = `cursor:pointer;background:#262626;border:2px solid ${active ? "#f39c12" : "#333"};border-radius:4px;padding:5px;text-align:center;`;
    card.innerHTML = `
      <div style="height:64px;border-radius:3px;background:${tpl.bg};position:relative;overflow:hidden;margin-bottom:5px;">
        <div style="position:absolute;bottom:0;left:0;right:0;height:18px;background:${tpl.fg};"></div>
        <div style="position:absolute;bottom:22px;left:28%;width:16px;height:16px;border-radius:50%;background:${tpl.accent};"></div>
        <div style="position:absolute;top:14px;right:22%;width:14px;height:14px;background:${tpl.fg};transform:rotate(45deg);"></div>
        <span style="position:absolute;top:3px;left:5px;color:#f39c12;font-size:10px;">★</span>
      </div>
      <div style="font-size:10px;color:${active ? "#f39c12" : "#ddd"};font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tpl.id}</div>
    `;
    card.onclick = () => {
      this.selectedTemplate = tpl.id;
      document.getElementById("cr-selected-label").textContent = tpl.id;
      if (document.getElementById("cr-name").value === "Untitled") document.getElementById("cr-name").value = tpl.id;
      this.openCreator();
    };
    grid.appendChild(card);
  });
  this.openModal("modal-creator");
};

BB.createFromTemplate = function () {
  const tpl = this.templatesList.find(t => t.id === this.selectedTemplate) || this.templatesList[0];
  const gameName = document.getElementById("cr-name").value.trim() || tpl.id;
  const isEndless = document.getElementById("cr-endaction").value === "endless";
  const isMulti = document.getElementById("cr-gametype").value === "multi";
  const hasPause = document.getElementById("cr-menu-pause").checked;

  this.saveHistory();
  this.project.name = gameName;
  this.project.templateCat = tpl.cat;
  this.project.autoRun = Boolean(tpl.autoRun);
  this.project.endless = isEndless;
  this.project.world.gravityY = tpl.grav;
  this.project.parallax = [
    { name: "Layer 1 (Sky)", speed: 0.15, color: tpl.bg, sprite: null },
    { name: "Layer 2 (Mid)", speed: 0.35, color: tpl.fg, sprite: null },
    { name: "Layer 3 (Near)", speed: 0.60, color: tpl.accent, sprite: null }
  ];

  // Atualiza Nós do Mind Map se Multi World estiver selecionado
  if (isMulti) {
    this.project.mindMapNodes = [
      { id: "start", title: "Start (Main Menu UI)", type: "ui", x: 90, y: 190, outputs: ["world1", "world2"] },
      { id: "world1", title: "World 1", type: "world", x: 340, y: 120, outputs: ["ui_game"] },
      { id: "world2", title: "World 2", type: "world", x: 340, y: 260, outputs: ["ui_game"] },
      { id: "ui_game", title: "World UI", type: "ui", x: 600, y: 190, outputs: [] }
    ];
  }

  // Atualiza Título e Pause na UI
  const titleEl = this.project.uiScreens.main_menu.find(u => u.id === "mm_title");
  if (titleEl) titleEl.text = gameName.toUpperCase();
  if (!hasPause) {
    this.project.uiScreens.world_ui = this.project.uiScreens.world_ui.filter(u => u.action !== "pause");
  }

  // Gera entidades específicas conforme a categoria do template escolhido
  const ents = [
    { id: "p_" + Date.now(), type: "character", name: "Player", x: 110, y: 240, w: 36, h: 36, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.accent, sprite: null, jumpForce: tpl.jump, moveSpeed: tpl.spd, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 }
  ];

  if (tpl.cat === "empty") {
    ents.push({ id: "g1", type: "platform", name: "Ground", x: 400, y: 410, w: 760, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
  } else if (tpl.cat === "flappy") {
    ents.push({ id: "g_bot", type: "platform", name: "Floor", x: 900, y: 435, w: 1800, h: 30, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    for (let x = 360; x <= 1560; x += 280) {
      const gapY = 160 + (x % 3) * 45;
      ents.push({ id: "pipe_t_" + x, type: "enemy", name: "Top Obstacle", x, y: gapY - 150, w: 46, h: 180, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "pipe_b_" + x, type: "enemy", name: "Bottom Obstacle", x, y: gapY + 170, w: 46, h: 180, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "c_" + x, type: "coin", name: "Star", x, y: gapY + 10, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 10 });
    }
  } else if (tpl.cat === "shooter" || tpl.cat === "avoid") {
    ents.push({ id: "g_top", type: "platform", name: "Ceiling", x: 900, y: 15, w: 1800, h: 24, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    ents.push({ id: "g_bot", type: "platform", name: "Floor", x: 900, y: 435, w: 1800, h: 24, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    for (let x = 380; x <= 1580; x += 240) {
      ents.push({ id: "en_" + x, type: "enemy", name: "Ship Enemy", x, y: 110 + (x % 220), w: 36, h: 36, rot: 0, velY: 2, shootsBack: tpl.cat === "shooter", shootInterval: 95, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e74c3c", sprite: null });
      ents.push({ id: "cn_" + x, type: "coin", name: "Energy Orb", x: x + 110, y: 225, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 15 });
    }
  } else {
    ents.push({ id: "g_main", type: "platform", name: "Main Track", x: 900, y: 410, w: 1800, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    for (let x = 320; x <= 1520; x += 260) {
      ents.push({ id: "pl_" + x, type: "platform", name: "Step " + x, x, y: 300 - (x % 2) * 55, w: 130, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "sp_" + x, type: "enemy", name: "Hazard", x: x + 130, y: 374, w: 32, h: 32, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e74c3c", sprite: null });
      ents.push({ id: "co_" + x, type: "coin", name: "Coin", x, y: 255 - (x % 2) * 55, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 10 });
    }
  }

  ents.push({ id: "end_" + Date.now(), type: "portal", name: isEndless ? "Loop Portal" : "Stage Clear Portal", x: 1720, y: 345, w: 40, h: 70, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#9b59b6", sprite: null });

  this.project.scenes = [{ name: "Start", width: 1800, entities: ents }];
  this.project.currentSceneIndex = 0;
  this.panX = 0;
  document.getElementById("project-title").textContent = gameName;
  document.getElementById("preview-title").textContent = gameName;
  const autoOrient = tpl.id.toLowerCase().includes("portrait") ? "portrait" : "landscape";
  document.getElementById("set-orientation").value = autoOrient;
  this.setOrientation(autoOrient);
  this.closeModal("modal-creator");
  this.switchMode("scene");
  this.refreshAll();
};

// =========================================================
// PARALLAX REMOVE + PARTICLE EDITOR + COIN SHOP PERSISTENTE
// =========================================================
BB.clearParallaxImg = function (idx) {
  this.project.parallax[idx].sprite = null;
  this.project.parallax[idx]._img = null;
  this.renderInspector();
  this.draw();
};

BB.getSavedCoins = function () {
  return parseInt(localStorage.getItem("bb_persistent_coins") || "0", 10);
};

BB.setSavedCoins = function (val) {
  localStorage.setItem("bb_persistent_coins", String(Math.max(0, val)));
};

BB.addTestCoins = function (amount) {
  this.setSavedCoins(this.getSavedCoins() + amount);
  this.openShopModal();
};

BB.openShopModal = function () {
  const savedUnlocks = JSON.parse(localStorage.getItem("bb_unlocked_skins") || '["skin_default"]');
  const equippedId = localStorage.getItem("bb_equipped_skin") || this.project.shop.equipped || "skin_default";
  this.project.shop.equipped = equippedId;

  document.getElementById("shop-total-coins").textContent = this.getSavedCoins();
  const grid = document.getElementById("shop-items-grid");
  grid.innerHTML = "";

  this.project.shop.skins.forEach(sk => {
    const isUnlocked = sk.price === 0 || savedUnlocks.includes(sk.id);
    const isEquipped = equippedId === sk.id;
    const card = document.createElement("div");
    card.style.cssText = `background:#1a1a1a;border:2px solid ${isEquipped ? "#f39c12" : "#333"};border-radius:4px;padding:10px;text-align:center;`;
    card.innerHTML = `
      <div style="width:42px;height:42px;border-radius:50%;background:${sk.color};margin:0 auto 8px;border:2px solid #555;"></div>
      <div style="font-weight:bold;color:#fff;font-size:11px;margin-bottom:4px;">${sk.name}</div>
      <div style="color:#f1c40f;font-size:11px;margin-bottom:8px;">${isUnlocked ? "Desbloqueado" : sk.price + " Coins"}</div>
      <button style="width:100%;padding:5px;border:none;border-radius:3px;cursor:pointer;font-weight:bold;background:${isEquipped ? "#2ecc71" : isUnlocked ? "#f39c12" : "#444"};color:${isUnlocked ? "#111" : "#fff"};">
        ${isEquipped ? "✓ Equipado" : isUnlocked ? "Equipar" : "Comprar"}
      </button>
    `;
    card.querySelector("button").onclick = () => {
      const coins = this.getSavedCoins();
      if (isUnlocked) {
        localStorage.setItem("bb_equipped_skin", sk.id);
        this.project.shop.equipped = sk.id;
        this.applyEquippedSkinToScene();
        this.openShopModal();
      } else if (coins >= sk.price) {
        this.setSavedCoins(coins - sk.price);
        savedUnlocks.push(sk.id);
        localStorage.setItem("bb_unlocked_skins", JSON.stringify(savedUnlocks));
        localStorage.setItem("bb_equipped_skin", sk.id);
        this.project.shop.equipped = sk.id;
        this.applyEquippedSkinToScene();
        this.openShopModal();
      } else {
        alert("Moedas insuficientes! Colete mais moedas no jogo.");
      }
    };
    grid.appendChild(card);
  });
  this.openModal("modal-shop");
};

BB.applyEquippedSkinToScene = function () {
  const eqId = localStorage.getItem("bb_equipped_skin") || this.project.shop.equipped;
  const skin = this.project.shop.skins.find(s => s.id === eqId);
  if (!skin) return;
  this.project.scenes.forEach(sc => {
    sc.entities.forEach(e => { if (e.type === "character") e.color = skin.color; });
  });
  this.draw();
};

BB._ptPreviewList = [];
BB._ptPreviewRaf = null;

BB.openParticleEditor = function () {
  const cfg = this.project.particleCfg;
  document.getElementById("pt-color").value = cfg.color;
  document.getElementById("pt-count").value = cfg.count;
  document.getElementById("pt-size").value = cfg.size;
  document.getElementById("pt-speed").value = cfg.speed;
  document.getElementById("pt-grav").value = cfg.gravity;
  this.openModal("modal-particles");
  this.burstParticlePreview();

  cancelAnimationFrame(this._ptPreviewRaf);
  const loopPt = () => {
    if (document.getElementById("modal-particles").classList.contains("hidden")) return;
    const c = document.getElementById("particle-canvas"), ctx = c.getContext("2d");
    ctx.fillStyle = "#181818"; ctx.fillRect(0, 0, c.width, c.height);
    for (let i = this._ptPreviewList.length - 1; i >= 0; i--) {
      const p = this._ptPreviewList[i];
      p.x += p.vx; p.y += p.vy; p.vy += cfg.gravity; p.life--;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / 40);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      if (p.life <= 0) this._ptPreviewList.splice(i, 1);
    }
    ctx.globalAlpha = 1;
    this._ptPreviewRaf = requestAnimationFrame(loopPt);
  };
  loopPt();
};

BB.saveParticleCfg = function () {
  this.project.particleCfg = {
    color: document.getElementById("pt-color").value,
    count: parseInt(document.getElementById("pt-count").value) || 18,
    size: parseInt(document.getElementById("pt-size").value) || 4,
    speed: parseFloat(document.getElementById("pt-speed").value) || 4,
    gravity: parseFloat(document.getElementById("pt-grav").value) || 0.15
  };
  this.burstParticlePreview();
};

BB.burstParticlePreview = function () {
  const cfg = this.project.particleCfg;
  for (let i = 0; i < cfg.count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 1 + Math.random() * cfg.speed;
    this._ptPreviewList.push({
      x: 160, y: 125,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 1.5,
      life: 32 + Math.random() * 14,
      color: cfg.color,
      size: cfg.size
    });
  }
};


window.addEventListener("DOMContentLoaded", () => BB.init());
