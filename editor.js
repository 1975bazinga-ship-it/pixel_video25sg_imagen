const BB = {
  mode: "scene",
  uiScreen: "main_menu",
  zoomLevel: 1,
  panX: 0,
  panY: 0,
  debugMode: false,
  soloMode: false,
  connectionMode: false,
  bridgeMode: false,
  connectingFromId: null,
  selectedId: null,
  selectedIds: [],
  selectedUIId: null,
  selectedUIIds: [],
  _marquee: null,
  _clipboard: [],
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
      { name: "Layer 1 (Sky / Far)", speed: 0.05, color: "#2c3e50", sprite: null },
      { name: "Layer 2", speed: 0.10, color: "#34495e", sprite: null },
      { name: "Layer 3", speed: 0.15, color: "#1e8449", sprite: null },
      { name: "Layer 4", speed: 0.22, color: "#2980b9", sprite: null },
      { name: "Layer 5", speed: 0.30, color: "#8e44ad", sprite: null },
      { name: "Layer 6", speed: 0.38, color: "#2c3e50", sprite: null },
      { name: "Layer 7", speed: 0.46, color: "#34495e", sprite: null },
      { name: "Layer 8", speed: 0.55, color: "#16a085", sprite: null },
      { name: "Layer 9", speed: 0.64, color: "#27ae60", sprite: null },
      { name: "Layer 10", speed: 0.74, color: "#d35400", sprite: null },
      { name: "Layer 11", speed: 0.85, color: "#c0392b", sprite: null },
      { name: "Layer 12 (Near Foreground)", speed: 0.95, color: "#7f8c8d", sprite: null }
    ],
    mindMapNodes: [
      { id: "start", title: "Start", type: "ui", x: 70, y: 180, outputs: ["main_menu"], logoSprite: null, autohide: 2, loopMusic: false },
      { id: "main_menu", title: "Main Menu UI", type: "ui", x: 270, y: 180, outputs: ["world1"], logoSprite: null, autohide: 0, loopMusic: true },
      { id: "world1", title: "Level 1", type: "world", x: 475, y: 180, outputs: ["ui_game"] },
      { id: "ui_game", title: "Game Field UI", type: "ui", x: 685, y: 180, outputs: [], loopMusic: true }
    ],
    uiScreens: {
      start: [
        { id: "st_logo_hint", type: "label", text: "COMPANY / CREATOR LOGO", action: "none", x: 400, y: 225, w: 360, h: 40, fontSize: 18, color: "#888888" }
      ],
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
    const libEl = document.getElementById("asset-library");
    const groups = libEl.querySelectorAll(".asset-group");
    const objectsGroup = groups[1] || groups[0];
    if (objectsGroup && !libEl.querySelector('[data-name="Physics Object"]')) {
      objectsGroup.insertAdjacentHTML("beforeend", `
        <div class="asset-item" data-name="Physics Object" onclick="BB.addEntity('physics_object','Physics Object')"><span class="asset-icon logic-box">📦</span> Physics Object</div>
        <div class="asset-item" data-name="Exploding Crate" onclick="BB.addEntity('exploding_crate','Exploding Crate')"><span class="asset-icon logic-box">💥</span> Exploding Crate</div>
        <div class="asset-item" data-name="Enemy Robo" onclick="BB.addEntity('enemy_robo','Enemy Robô')"><span class="asset-icon enemy-box">🤖</span> Enemy Robô (IA Rival)</div>
        <div class="asset-item" data-name="Orbit Planet" onclick="BB.addEntity('orbit_planet','Orbit Planet')"><span class="asset-icon logic-box">🪐</span> Orbit Planet (Esfera)</div>
        <div class="asset-item" data-name="Basketball" onclick="BB.addEntity('basketball','Basketball Hoop')"><span class="asset-icon logic-box">🏀</span> Basketball (Cesta)</div>
        <div class="asset-item" data-name="Rush Ball" onclick="BB.addEntity('rush_ball','Rush Ball')"><span class="asset-icon logic-box">🧲</span> Rush Ball (Garra)</div>
        <div class="asset-item" data-name="Lock Star" onclick="BB.addEntity('pop_lock','Lock Star')"><span class="asset-icon logic-box">🔒</span> Lock Star (Círculo)</div>
        <div class="asset-item" data-name="Weapon (Arma)" onclick="BB.addEntity('weapon','Weapon')"><span class="asset-icon logic-box">🔫</span> Weapon (Arma)</div>
        <div class="asset-item" data-name="Ammo Box (Munição)" onclick="BB.addEntity('ammo_box','Ammo Box')"><span class="asset-icon logic-box">🔋</span> Ammo Box (Munição)</div>
      `);
    }
    const logicGroup = groups[groups.length - 1];
    if (logicGroup && !libEl.querySelector('[data-name="Teleporter"]')) {
      logicGroup.insertAdjacentHTML("beforeend", `
        <div class="asset-item" data-name="Coin Event" onclick="BB.addEntity('coin_observer','Coin Event (Fim das Moedas)')"><span class="asset-icon logic-box">🪙</span> Coin Event (Moedas = 0)</div>
        <div class="asset-item" data-name="Enemy Event" onclick="BB.addEntity('enemy_observer','Enemy Event (Fim dos Enemies)')"><span class="asset-icon logic-box">👾</span> Enemy Event (Enemies = 0)</div>
        <div class="asset-item" data-name="Magnet Coin" onclick="BB.addEntity('powerup','Magnet Coin')"><span class="asset-icon logic-box">🧲</span> Magnet Coin</div>
        <div class="asset-item" data-name="Particle Emitter" onclick="BB.addEntity('particle_emitter','Particle Emitter')"><span class="asset-icon logic-box">✦</span> Particle Emitter</div>
        <div class="asset-item" data-name="Menu Jump" onclick="BB.addEntity('menu_jump','Menu Jump')"><span class="asset-icon logic-box">⛶</span> Menu Jump</div>
        <div class="asset-item" data-name="Gravity Portal" onclick="BB.addEntity('gravity_portal','Gravity Portal')"><span class="asset-icon logic-box">⇅</span> Gravity Portal</div>
        <div class="asset-item" data-name="Teleporter" onclick="BB.addEntity('teleporter','Teleporter')"><span class="asset-icon logic-box">⇄</span> Teleporter</div>
        <div class="asset-item" data-name="Path" onclick="BB.addEntity('path','Path')"><span class="asset-icon logic-box">∿</span> Path</div>
      `);
      logicGroup.insertAdjacentHTML("beforebegin", `
        <div class="asset-group">
          <div class="group-header orange">◎ Effects</div>
          <div class="asset-item" data-name="Light" onclick="BB.addEntity('light','Light')"><span class="asset-icon logic-box">💡</span> Light</div>
          <div class="asset-item" data-name="Trail" onclick="BB.addEntity('trail','Trail')"><span class="asset-icon logic-box">☄</span> Trail</div>
          <div class="asset-item" data-name="Flag" onclick="BB.addEntity('flag','Flag')"><span class="asset-icon logic-box">⚑</span> Flag</div>
          <div class="asset-item" data-name="Mirror" onclick="BB.addEntity('mirror','Mirror')"><span class="asset-icon logic-box">◠</span> Mirror</div>
          <div class="asset-item" data-name="Lightning Laser" onclick="BB.addEntity('laser_beam','Lightning Laser')"><span class="asset-icon logic-box">⚡</span> Lightning / Laser</div>
          <div class="asset-item" data-name="Wind Vortex" onclick="BB.addEntity('wind_zone','Wind / Vortex')"><span class="asset-icon logic-box">🌀</span> Wind / Vortex</div>
          <div class="asset-item" data-name="Chain Cutter" onclick="BB.addEntity('chain_cutter','Chain Cutter (Cortar Elo)')"><span class="asset-icon logic-box">✂</span> Chain Cutter (Cortar Elo)</div>
        </div>
      `);
    }
    this.defaultLibraryHTML = libEl.innerHTML;
    const topRight = document.querySelector(".topbar-right");
    if (topRight && !document.getElementById("btn-conn-mode")) {
      topRight.insertAdjacentHTML("beforeend", `
        <button id="btn-conn-mode" class="tool-btn" title="Rope / Chain Connection Mode (Cordas)" onclick="BB.toggleConnectionMode()">🔗</button>
        <button id="btn-bridge-mode" class="tool-btn" title="Bridge Connection Mode (Pontes)" onclick="BB.toggleBridgeMode()">🌉</button>
      `);
    }
    const helpBody = document.querySelector("#modal-help .modal-body");
    if (helpBody) {
      helpBody.innerHTML = `
        <div style="max-height:64vh;overflow-y:auto;padding-right:6px;line-height:1.55;">
          <h4 style="color:#f39c12;margin:6px 0 4px;">1. Modos de Edição &amp; Conexão</h4>
          <ul style="padding-left:18px;margin-bottom:10px;color:#ddd;">
            <li><b>☍ Mind Map:</b> Fluxograma de telas (<i>Start, Level 1, World UI</i>). Arraste os nós e dê duplo clique para abrir a cena. Clique no fundo para ajustar <b>Gravidade, Atrito, Bounce, Time Warp</b> e <b>Vidas</b>.</li>
            <li><b>❖ Scene Editor:</b> Monte sua fase clicando nos itens à esquerda. Arraste com o <b>botão direito</b> para rolar fases largas, use a roda do mouse para Zoom e pressione <b>Delete</b> para apagar objetos.</li>
            <li><b>▤ UI Editor:</b> Edite <b>Main Menu UI</b> (tela inicial) e <b>World UI</b> (controles virtuais Touch ◀ ▶ ▲ ⚡ e Pause ❚❚).</li>
            <li><b>🔗 Activate Connection Mode (Barra Superior):</b> Clique no ícone de corrente ao lado de <i>Project Settings</i>, clique no <b>Objeto Pai</b> e depois no <b>Objeto Filho</b> (ex.: <i>Light, Trail, Particle Emitter, Coin</i>) para que o filho siga todos os movimentos do pai.</li>
          </ul>

          <h4 style="color:#f39c12;margin:8px 0 4px;">2. Novos Recursos: Effects (Luz, Rastro, Bandeira e Espelho)</h4>
          <ul style="padding-left:18px;margin-bottom:10px;color:#ddd;">
            <li><b>💡 Light:</b> Luz radial suave com ajuste de <b>Radius</b>, <b>Color</b> e <b>Cast Shadow</b> (projeta sombras dinâmicas atrás de plataformas, inimigos e personagens).</li>
            <li><b>☄ Trail:</b> Rastro contínuo afunilado que segue o <b>Character</b>, <b>Enemies</b> ou qualquer objeto conectado via <b>🔗 Connection Mode</b>, com <b>Length</b> e <b>Start Width</b>.</li>
            <li><b>⚑ Flag:</b> Bandeira animada com ondulação física controlada por <b>Wind Speed</b> e <b>Wave Amplitude</b>.</li>
            <li><b>◠ Mirror:</b> Superfície espelhada que reflete o personagem e objetos próximos em tempo real com ondulação líquida (<b>Water Ripple</b>).</li>
          </ul>

          <h4 style="color:#f39c12;margin:8px 0 4px;">3. Novos Recursos: Logic &amp; Power-Ups</h4>
          <ul style="padding-left:18px;margin-bottom:10px;color:#ddd;">
            <li><b>🧲 Magnet Coin:</b> Ímã que atrai todas as moedas próximas dentro do <b>Magnet Radius</b> para o jogador durante 10 segundos.</li>
            <li><b>✦ Particle Emitter:</b> Emissor contínuo de partículas na cena com controle de <b>Rate, Speed, Size</b> e <b>Spread (0–360°)</b>.</li>
            <li><b>⇄ Teleporter:</b> Portais ligados por <b>Channel ID</b> que teletransportam o <b>Player</b>, <b>Enemies</b> e <b>Projéteis/Balas</b> (configurável por caixas de marcar e modo <i>Two-Way / Entry / Exit</i>).</li>
            <li><b>∿ Path:</b> Trilha de nós verdes interativos. Arraste a <b>bolinha verde central</b> para mover o início, arraste os <b>nós da ponta</b> ou clique em <b>+</b> para criar curvas. Configure <b>Search Radius, Speed, Attraction Force, Keep Velocity, Image Direction</b> e <b>Play Mode</b> (<i>Single, Loop, Ping Pong</i>).</li>
            <li><b>★ Outros Power-Ups &amp; Combate:</b> <i>Triple Shot</i> (tiro triplo), <i>Double Jump</i> (pulo duplo), <i>Invincibility</i> (escudo), <i>Falling Platform</i>, <i>Chase Player</i> e <i>Shoots Back</i>.</li>
          </ul>

          <h4 style="color:#f39c12;margin:8px 0 4px;">4. Creator Wizard (38 Templates), Animações &amp; Exportação</h4>
          <ul style="padding-left:18px;margin-bottom:6px;color:#ddd;">
            <li><b>Creator Wizard (File → New):</b> Escolha entre <b>38 templates prontos</b> (<i>Platformer, Around The World, 360 Shooter, Flappy, Pinball, Iso Cubes, Tower Defense, ZigZag</i>, etc.).</li>
            <li><b>Animation Box &amp; Shape Editor:</b> Importe sequências <code>.PNG</code> para <i>Idle, Walk, Run, Jump, Attack, Die</i> e alterne colisões <i>Polygon / Circle</i> com visualização no modo <b>⬡ Debug</b>.</li>
            <li><b>Controles &amp; Exportação HTML5:</b> <b>Setas / A-D</b> (Mover) • <b>Shift</b> (Correr) • <b>Espaço / W</b> (Pular/Ação) • <b>Z</b> (Atirar) • <b>R</b> (Reiniciar). Exporte jogos completos e com som em <b>_pc.html</b> ou <b>_mobile.html</b> (Multi-Touch).</li>
          </ul>
        </div>
      `;
    }
    this.bindCanvasEvents();
    this.bindFileInputs();
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
    window.addEventListener("keydown", e => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        this.undo();
        return;
      }
      if ((e.ctrlKey && e.key.toLowerCase() === "y") || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z")) {
        e.preventDefault();
        this.redo();
        return;
      }

      if (e.ctrlKey && e.key.toLowerCase() === "c" && this.mode === "scene") {
        const sc = this.getCurrentScene();
        const targets = this.selectedIds && this.selectedIds.length
          ? sc.entities.filter(item => this.selectedIds.includes(item.id))
          : (this.getSelectedEntity() ? [this.getSelectedEntity()] : []);
        if (targets.length) {
          e.preventDefault();
          this._clipboard = JSON.parse(JSON.stringify(targets, (key, val) =>
            (key === "spriteImg" || key === "_cacheImg" || key === "_img" || key === "_groupStarts" || key === "_loopAud") ? undefined : val
          ));
        }
        return;
      }

      if (e.ctrlKey && e.key.toLowerCase() === "v" && this.mode === "scene") {
        if (this._clipboard && this._clipboard.length) {
          e.preventDefault();
          this.saveHistory();
          const sc = this.getCurrentScene();
          const idMap = {};
          const newIds = [];
          const clones = this._clipboard.map((orig, idx) => {
            const clone = JSON.parse(JSON.stringify(orig));
            const newId = "ent_" + Date.now() + "_" + idx + "_" + Math.floor(Math.random() * 1000);
            idMap[orig.id] = newId;
            clone.id = newId;
            clone.name = orig.name + " Copy";
            clone.x = Math.round(orig.x + 28);
            clone.y = Math.round(orig.y + 28);
            newIds.push(newId);
            return clone;
          });
          // Mantém conexões pai-filho internas se um grupo conectado foi copiado junto
          clones.forEach(c => {
            if (c.parentId && idMap[c.parentId]) c.parentId = idMap[c.parentId];
          });
          sc.entities.push(...clones);
          // Atualiza o clipboard com os novos clones para colar em cascata se apertar Ctrl+V várias vezes
          this._clipboard = JSON.parse(JSON.stringify(clones));
          this.selectedIds = newIds;
          this.selectedId = newIds[newIds.length - 1] || null;
          this.renderOutliner();
          this.renderInspector();
          this.draw();
        }
        return;
      }

      if (e.key === "Delete") {
        this.deleteSelected();
        return;
      }

      if (e.ctrlKey && (e.key === "-" || e.key === "_")) {
        e.preventDefault();
        this.zoom(0.88);
        return;
      }
      if (e.ctrlKey && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        this.zoom(1.12);
        return;
      }

      const ent = this.getSelectedEntity();
      if (this.mode === "scene" && ent && !e.ctrlKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "w" || k === "a" || k === "s" || k === "d") {
          e.preventDefault();
          this.saveHistory();
          const clone = JSON.parse(JSON.stringify(ent, (key, val) =>
            key === "spriteImg" || key === "_cacheImg" || key === "_img" ? undefined : val
          ));
          clone.id = "ent_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
          clone.name = ent.name + " Copy";
          if (k === "d") clone.x = Math.round(ent.x + ent.w);
          if (k === "a") clone.x = Math.round(ent.x - ent.w);
          if (k === "w") clone.y = Math.round(ent.y - ent.h);
          if (k === "s") clone.y = Math.round(ent.y + ent.h);
          this.getCurrentScene().entities.push(clone);
          this.selectEntity(clone.id);
          return;
        }

        const step = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowLeft") { e.preventDefault(); ent.x -= step; this.renderInspector(); this.draw(); }
        if (e.key === "ArrowRight") { e.preventDefault(); ent.x += step; this.renderInspector(); this.draw(); }
        if (e.key === "ArrowUp") { e.preventDefault(); ent.y -= step; this.renderInspector(); this.draw(); }
        if (e.key === "ArrowDown") { e.preventDefault(); ent.y += step; this.renderInspector(); this.draw(); }
      }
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

  getActiveWorldNode() {
    const worlds = (this.project.mindMapNodes || []).filter(n => n.type === "world");
    if (!worlds.length) return null;
    const byId = worlds.find(w => w.id === this.activeWorldId);
    if (byId) return byId;
    this.activeWorldId = worlds[0].id;
    return worlds[0];
  },
  ensureWorldScenes() {
    const worlds = (this.project.mindMapNodes || []).filter(n => n.type === "world");
    if (!worlds.length) return;
    if (!worlds[0].scenes) {
      worlds[0].scenes = this.project.scenes && this.project.scenes.length
        ? this.project.scenes
        : [{ name: "Start", width: 1600, entities: [] }];
      worlds[0].currentSceneIndex = this.project.currentSceneIndex || 0;
    }
    for (let i = 1; i < worlds.length; i++) {
      if (!worlds[i].scenes || !worlds[i].scenes.length) {
        worlds[i].scenes = [{
          name: "Start",
          width: 1400,
          entities: [{ id: "g_" + worlds[i].id, type: "platform", name: "Ground " + worlds[i].title, x: 700, y: 410, w: 1360, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null, falling: false }]
        }];
        worlds[i].currentSceneIndex = 0;
      }
    }
    const activeW = this.getActiveWorldNode();
    if (activeW) {
      this.project.scenes = activeW.scenes;
      if (activeW.currentSceneIndex === undefined) activeW.currentSceneIndex = 0;
      this.project.currentSceneIndex = Math.min(activeW.currentSceneIndex, activeW.scenes.length - 1);
    }
  },
  getCurrentScene() {
    this.ensureWorldScenes();
    return this.project.scenes[this.project.currentSceneIndex] || this.project.scenes[0];
  },
  getSelectedEntity() { return this.getCurrentScene().entities.find(e => e.id === this.selectedId) || null; },
  getCurrentUIList() { return this.project.uiScreens[this.uiScreen] || []; },
  getSelectedUI() { return this.getCurrentUIList().find(u => u.id === this.selectedUIId) || null; },

  _serializeProjectState() {
    const skipKeys = new Set(["spriteImg", "_cacheImg", "_img", "_loopAud", "_previewAudio", "_groupStarts"]);
    return JSON.stringify(this.project, (k, v) => {
      if (skipKeys.has(k)) return undefined;
      if (v instanceof HTMLElement || v instanceof HTMLAudioElement || v instanceof HTMLImageElement) return undefined;
      return v;
    });
  },

  saveHistory() {
    try {
      const snap = this._serializeProjectState();
      if (this.history.length && this.history[this.history.length - 1] === snap) return;
      this.history.push(snap);
      if (this.history.length > 40) this.history.shift();
      this.redoStack = [];
    } catch (e) {}
  },

  undo() {
    if (!this.history.length) return;
    try {
      this.redoStack.push(this._serializeProjectState());
      this.project = JSON.parse(this.history.pop());
      this.selectedId = null;
      this.selectedIds = [];
      this.selectedUIId = null;
      this.selectedUIIds = [];
      this.refreshAll();
    } catch (e) {}
  },

  redo() {
    if (!this.redoStack.length) return;
    try {
      this.history.push(this._serializeProjectState());
      this.project = JSON.parse(this.redoStack.pop());
      this.selectedId = null;
      this.selectedIds = [];
      this.selectedUIId = null;
      this.selectedUIIds = [];
      this.refreshAll();
    } catch (e) {}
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
      if (!Array.isArray(this.project.mindMapNodes) || this.project.mindMapNodes.length === 0) {
        this.project.mindMapNodes = [
          { id: "start", title: "Start", type: "ui", x: 70, y: 180, outputs: ["main_menu"], logoSprite: null, autohide: 0, loopMusic: true },
          { id: "main_menu", title: "Main Menu UI", type: "ui", x: 270, y: 180, outputs: ["world1"], logoSprite: null, autohide: 0, loopMusic: true },
          { id: "world1", title: "Level 1", type: "world", x: 475, y: 180, outputs: ["ui_game"] },
          { id: "ui_game", title: "Game Field UI", type: "ui", x: 685, y: 180, outputs: [], loopMusic: true }
        ];
      }
      if (!this.selectedNodeId) this.selectedNodeId = this.project.mindMapNodes[0].id;
      document.getElementById("btn-mindmap").classList.add("active");
      document.getElementById("current-breadcrumb").textContent = "☍ Game Mind Map";
      if (uiSel) uiSel.classList.add("hidden");
      lib.innerHTML = this.defaultLibraryHTML;
    } else if (newMode === "scene") {
      const activeW = this.getActiveWorldNode();
      const wName = activeW ? activeW.title : "Level 1";
      document.getElementById("btn-scene-view").classList.add("active");
      document.getElementById("current-breadcrumb").textContent = "▸ " + wName + " — Scene " + this.getCurrentScene().name;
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
        <div class="asset-item" data-name="Shoot Button" onclick="BB.addUIElement('action_button','SHOOT','shoot')"><span class="asset-icon logic-box">⚡</span> Shoot Button</div>
        <div class="asset-item" data-name="Audio Button" onclick="BB.addUIElement('audio_button','♪','audio')"><span class="asset-icon rect-blue"></span> Audio Button</div>
        <div class="asset-item" data-name="Touch Control" onclick="BB.addUIElement('touch_button','◀','left')"><span class="asset-icon rect-green"></span> Touch Arrow Button</div>
        <div class="asset-item" data-name="Image / GIF / WebP" onclick="BB.addUIElement('ui_image','IMAGE','none')"><span class="asset-icon logic-box">🖼</span> Image (.PNG/.GIF/.WebP)</div>
        <div class="asset-item" data-name="Screen Sound MP3 WAV" onclick="BB.addUIElement('ui_sound','🔊 SOUND','play_sound')"><span class="asset-icon logic-box">🔊</span> Sound (.MP3 / .WAV)</div>
      </div>
      <div class="asset-group">
        <div class="group-header orange">👤 Characters &amp; Controls</div>
        <div class="asset-item" data-name="Character Button" onclick="BB.addUIElement('char_button','CHARACTER','component_action')"><span class="asset-icon logic-box">👤</span> Character Button</div>
        <div class="asset-item" data-name="Joystick" onclick="BB.addUIElement('joystick','JOYSTICK','joystick')"><span class="asset-icon logic-box">🕹</span> Joystick (Analog)</div>
      </div>
      <div class="asset-group">
        <div class="group-header orange">⚙ Logic (UI)</div>
        <div class="asset-item" data-name="Event Observer" onclick="BB.addUIElement('event_observer','Game Over','event_observer')"><span class="asset-icon logic-box">👁</span> Event Observer</div>
      </div>
      <div class="asset-group">
        <div class="group-header orange">✎ Labels &amp; Texto</div>
        <div class="asset-item" data-name="Default Font" onclick="BB.addUIElement('label','TEXT LABEL','none')"><span class="asset-icon">Aa</span> Texto / Label</div>
      </div>`;
  },

  addUIElement(type, text, action) {
    this.saveHistory();
    const item = {
      id: "ui_" + Date.now(),
      type,
      text,
      action,
      eventType: "gameover",
      sessionTotal: 100,
      eventFunction: "default",
      pauseCurrentWorld: false,
      x: type === "event_observer" ? 70 : 400,
      y: type === "event_observer" ? 70 : 225,
      w: type === "event_observer" ? 44 : (type === "label" ? 200 : 120),
      h: 44,
      fontSize: type === "label" ? 28 : 18,
      color: type === "event_observer" ? "#e74c3c" : (type === "label" ? "#ffffff" : "#7f8c8d")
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
      enemy: { w: 36, h: 36, shape: "polygon", color: "#e74c3c", shootsBack: false, shootInterval: 110, chasePlayer: false, chaseSpeed: 2.2 },
      decoration: { w: 48, h: 48, shape: "none", color: "#3498db" },
      coin: { w: 22, h: 22, shape: "circle", color: "#f1c40f", points: 10 },
      powerup: { w: 28, h: 28, shape: "circle", color: "#00e5ff", powerType: "triple_shot" },
      checkpoint: { w: 28, h: 50, shape: "polygon", color: "#3498db" },
      transform: { w: 40, h: 40, shape: "polygon", color: "#f39c12" },
      portal: { w: 40, h: 65, shape: "polygon", color: "#9b59b6" },
      coin_observer: { w: 40, h: 40, shape: "none", color: "#f1c40f" },
      enemy_observer: { w: 40, h: 40, shape: "none", color: "#e74c3c" },
      menu_jump: { w: 46, h: 46, shape: "polygon", color: "#2ecc71" },
      gravity_portal: { w: 26, h: 150, shape: "polygon", color: "#00e5ff" },
      particle_emitter: { w: 32, h: 32, shape: "none", color: "#f39c12" },
      teleporter: { w: 36, h: 56, shape: "polygon", color: "#00e5ff" },
      light: { w: 40, h: 40, shape: "none", color: "#ffffff" },
      trail: { w: 32, h: 32, shape: "none", color: "#ffffff" },
      flag: { w: 95, h: 54, shape: "none", color: "#808080" },
      mirror: { w: 180, h: 46, shape: "none", color: "#bdc3c7" },
      path: { w: 40, h: 40, shape: "none", color: "#2ecc71" },
      physics_object: { w: 38, h: 38, shape: "polygon", color: "#e67e22" },
      exploding_crate: { w: 40, h: 40, shape: "polygon", color: "#d63031" },
      laser_beam: { w: 180, h: 18, shape: "polygon", color: "#00e5ff" },
      wind_zone: { w: 120, h: 190, shape: "polygon", color: "#74b9ff" },
      chain_cutter: { w: 42, h: 42, shape: "none", color: "#ff4757" },
      weapon: { w: 36, h: 20, shape: "polygon", color: "#95a5a6" },
      ammo_box: { w: 32, h: 28, shape: "polygon", color: "#2ecc71" },
        enemy_robo: { w: 36, h: 36, shape: "circle", color: "#ff3b6b" },
      orbit_planet: { w: 230, h: 230, shape: "circle", color: "#00f59b" },
      basketball: { w: 110, h: 32, shape: "polygon", color: "#39ff14" },
      rush_ball: { w: 120, h: 74, shape: "polygon", color: "#ffffff" },
      pop_lock: { w: 240, h: 240, shape: "circle", color: "#ffffff" }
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
      chasePlayer: cfg.chasePlayer || false,
      chaseSpeed: cfg.chaseSpeed || 2.2,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      shape: cfg.shape,
      color: cfg.color,
      sprite: customSprite,
      anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] },
      animFps: 10,
       powerType: name === "Magnet Coin" ? "magnet_coin" : (cfg.powerType || "triple_shot"),
      magnetRadius: 240,
      magnetSpeed: 8.5,
    zIndex: type === "character" ? 10 : (type === "mirror" ? 5 : (type === "light" ? -1 : 0)),
      jumpForce: cfg.jumpForce || 13,
      jumpCount: cfg.jumpCount || 1,
      moveSpeed: cfg.moveSpeed || 4.5,
      points: cfg.points || 10,
      emitRate: 4,
      emitSpeed: 3.5,
      emitSize: 4,
      emitSpread: 360,
      tpChannel: 1,
      tpRole: "both",
      tpAffectEnemies: true,
      tpAffectBullets: true,
      lightRadius: 210,
      castShadow: false,
      trailLength: 26,
      trailWidth: 16,
      trailTarget: "character",
      flagSpeed: 4,
      flagAmp: 6,
      mirrorReflectH: 55,
      mirrorWave: true,
      pathSearchRadius: 65,
      pathSpeed: 5,
      pathAttraction: 50,
      pathKeepVelocity: true,
      pathImageDir: false,
      pathPlayMode: "single",
      pathTarget: "all",
      pathPoints: [{ x: 140, y: 0 }, { x: 260, y: -70 }],
      isSolid: type === "platform" || type === "physics_object",
      usePhysics: type === "physics_object",
      isPushable: type === "physics_object",
      objMass: 1.2,
      objBounce: 0.15,
      objSway: true,
      bulletOffsetX: type === "enemy" ? -20 : (type === "enemy_robo" ? 20 : (type === "weapon" ? 18 : 26)),
      bulletOffsetY: 0,
      bulletSpeed: type === "weapon" ? 12 : 10,
      bulletColor: (type === "enemy" || type === "enemy_robo") ? "#ff4757" : (type === "weapon" ? "#ffd166" : "#ff6b00"),
      weaponModel: "glocker_g69",
      weaponPellets: 1,
      weaponSpread: 0.03,
      weaponMode: "pickup",
      weaponFireRate: type === "weapon" ? 18 : 30,
      weaponAmmo: 24,
      enemyCanPickupWeapon: true,
      ammoAmount: 24,
      laserStyle: "lightning",
      laserPulse: 0,
      laserDeadly: true,
      windForceX: 0,
      windForceY: -1.15,
      windAffectObjects: true,
      crateHp: 1,
      blastRadius: 130,
      crateBreakOnStomp: true,
      isRivalRobo: type === "enemy_robo",
      roboAiLevel: 3,
      roboAccel: 0.85,
      roboCollectCoins: true,
      roboCollectAmmo: true,
      roboLethalTouch: false,
      isPlanet: type === "orbit_planet",
      planetR: 115,
      orbitSpeed: 0.032,
      orbitActive: true,
      isHoop: type === "basketball",
      hoopRange: 80,
      isLockBracket: type === "rush_ball",
      isPopLock: type === "pop_lock",
      lockAngle: -Math.PI / 2,
      lockDir: 1,
      targetAngle: 0.6,
      velX: type === "rush_ball" ? 3.4 : 0,
      velY: type === "basketball" ? 1.2 : 0,
      lockRange: 140,
      points: type === "basketball" ? 25 : ((type === "rush_ball" || type === "pop_lock") ? 1 : (cfg.points || 10)),
      coinAction: "next_scene",
      coinTargetNodeId: "",
      coinShowHud: true,
      coinDelayFrames: 18,
      enemyAction: "next_scene",
      enemyTargetNodeId: "",
      enemyShowHud: true,
      enemyDelayFrames: 18,
      portalAction: "next_scene",
      portalTargetNodeId: "",
      menuJumpFunction: "default",
      pauseCurrentWorld: false,
      menuJumpTargetNodeId: "",
      cutterActive: true,
      cutterWidth: 3,
      cutterByBullets: true,
      isGravPortal: type === "gravity_portal",
      gravPortalMode: "flip",
      gravPortalOnce: true
    };
    this.getCurrentScene().entities.push(ent);
    this.selectEntity(ent.id);
    this.renderOutliner();
    this.draw();
  },

  selectEntity(id, additive = false) {
    if (!id) {
      if (!additive) {
        this.selectedId = null;
        this.selectedIds = [];
      }
    } else if (additive) {
      const idx = this.selectedIds.indexOf(id);
      if (idx >= 0) {
        this.selectedIds.splice(idx, 1);
        this.selectedId = this.selectedIds[this.selectedIds.length - 1] || null;
      } else {
        this.selectedIds.push(id);
        this.selectedId = id;
      }
    } else {
      this.selectedId = id;
      this.selectedIds = [id];
    }
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  deleteSelected() {
    if (this.mode === "ui" && (this.selectedUIIds.length || this.selectedUIId)) {
      this.saveHistory();
      const delSet = new Set(this.selectedUIIds.length ? this.selectedUIIds : [this.selectedUIId]);
      this.project.uiScreens[this.uiScreen] = this.getCurrentUIList().filter(u => !delSet.has(u.id));
      this.selectedUIId = null;
      this.selectedUIIds = [];
      this.refreshAll();
      return;
    }
    if (!this.selectedId && !this.selectedIds.length) return;
    this.saveHistory();
    const sc = this.getCurrentScene();
    const delSet = new Set(this.selectedIds.length ? this.selectedIds : [this.selectedId]);
    sc.entities = sc.entities.filter(e => !delSet.has(e.id));
    this.selectedId = null;
    this.selectedIds = [];
    this.refreshAll();
  },

  renderOutliner() {
    const ul = document.getElementById("outliner-list");
    ul.innerHTML = "";
    if (this.mode === "ui") {
      this.getCurrentUIList().forEach(u => {
        const li = document.createElement("li");
        const isSel = u.id === this.selectedUIId || this.selectedUIIds.includes(u.id);
        li.className = isSel ? "selected" : "";
        li.innerHTML = `<span>${u.text}</span><small>${u.type}</small>`;
        li.onclick = e => {
          if (e.ctrlKey) {
            const idx = this.selectedUIIds.indexOf(u.id);
            if (idx >= 0) this.selectedUIIds.splice(idx, 1);
            else this.selectedUIIds.push(u.id);
            this.selectedUIId = this.selectedUIIds[this.selectedUIIds.length - 1] || null;
          } else {
            this.selectedUIId = u.id;
            this.selectedUIIds = [u.id];
          }
          this.renderOutliner(); this.renderInspector(); this.draw();
        };
        ul.appendChild(li);
      });
      return;
    }
    this.getCurrentScene().entities.forEach(ent => {
      const li = document.createElement("li");
      const isSel = ent.id === this.selectedId || this.selectedIds.includes(ent.id);
      li.className = isSel ? "selected" : "";
      li.innerHTML = `<span>${ent.name}</span><small>${ent.type}</small>`;
      li.onclick = e => this.selectEntity(ent.id, e.ctrlKey);
      ul.appendChild(li);
    });
  },

  renderSceneTabs() {
    this.ensureWorldScenes();
    const wrap = document.getElementById("scene-tabs");
    wrap.innerHTML = "";
    const activeW = this.getActiveWorldNode();
    this.project.scenes.forEach((sc, idx) => {
      const btn = document.createElement("button");
      btn.className = "scene-tab" + (idx === this.project.currentSceneIndex ? " active" : "");
      btn.textContent = sc.name;
      btn.onclick = () => {
        if (activeW) activeW.currentSceneIndex = idx;
        this.project.currentSceneIndex = idx;
        if (sc.orientation) {
          this.project.orientation = sc.orientation;
          const orientEl = document.getElementById("set-orientation");
          if (orientEl) orientEl.value = sc.orientation;
        }
        this.selectedId = null;
        this.selectedIds = [];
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
    const curSc = this.getCurrentScene() || {};
    const cat = curSc.templateCat || this.project.templateCat;
    const inheritedOrient = curSc.orientation || this.project.orientation || "landscape";
    const isPort = inheritedOrient === "portrait";
    const vpW = isPort ? 450 : 800;
    const is360 = cat === "shooter360";
    const isOrbit = cat === "orbit";
    const isZigzag = cat === "zigzag";
    const isPopLock = cat === "pop_lock";     // Template "Lock Star" (Imagem 1 - Círculo)
    const isRushBall = cat === "lock_star";   // Template "Rush Ball" (Imagem 2 - Garra)
    const cx = vpW / 2, cy = isPort ? 360 : 225, planetR = 115;

    const buildZigzagEnts = suffix => {
      const list = [
        { id: "p_" + suffix, type: "character", name: "Player", x: 225, y: 630, w: 34, h: 34, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#ffffff", sprite: null, jumpForce: 10, moveSpeed: 4.5, isGlowBall: true, zigDir: 1, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "zw_L_" + suffix, type: "platform", name: "Left Black Wall", x: 48, y: -450, w: 96, h: 2500, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "zw_R_" + suffix, type: "platform", name: "Right Black Wall", x: 402, y: -450, w: 96, h: 2500, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 }
      ];
      for (let y = 460; y >= -1200; y -= 230) {
        const onLeft = Math.abs(y / 230) % 2 === 0;
        for (let s = 0; s < 3; s++) {
          list.push({ id: "zsp_" + suffix + "_" + y + "_" + s, type: "enemy", name: "Black Wall Spike", x: onLeft ? 108 : 342, y: y - s * 28, w: 24, h: 24, rot: onLeft ? 90 : -90, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
        }
        list.push({ id: "ztri_" + suffix + "_" + y, type: "enemy", name: "Floating Triangle", x: onLeft ? 285 : 165, y: y - 95, w: 34, h: 34, rot: 180, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
        list.push({ id: "zcn_" + suffix + "_" + y, type: "coin", name: "Ruby Dot", x: 225, y: y - 40, w: 16, h: 16, rot: 0, shape: "circle", color: "#99002b", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
      }
      list.push({ id: "end_" + suffix, type: "portal", name: "Stage Clear Portal", x: 225, y: -1420, w: 190, h: 46, rot: 0, portalAction: "next_scene", portalTargetNodeId: "", shape: "polygon", color: "#9b59b6", scaleX: 1, scaleY: 1, opacity: 1 });
      return list;
    };

    const newEnts = is360
      ? [
          { id: "p_" + Date.now(), type: "character", name: "Player", x: 400, y: 225, w: 46, h: 34, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#ff6b00", neonShip: true, shipAngle: 0, jumpForce: 8, moveSpeed: 5.5, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
          { id: "en_obs_" + Date.now(), type: "enemy_observer", name: "Enemy Event", x: 70, y: 70, w: 40, h: 40, rot: 0, shape: "none", color: "#e74c3c", enemyAction: "next_scene", enemyTargetNodeId: "", enemyShowHud: true, enemyDelayFrames: 18, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "s360_n1_" + Date.now(), type: "enemy", name: "Arena Drone 1", x: 180, y: 120, w: 30, h: 30, rot: 0, shape: "polygon", color: "#ff1e56", isArenaDrone: true, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "s360_n2_" + Date.now(), type: "enemy", name: "Arena Drone 2", x: 620, y: 120, w: 30, h: 30, rot: 0, shape: "polygon", color: "#ff1e56", isArenaDrone: true, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "s360_n3_" + Date.now(), type: "enemy", name: "Arena Drone 3", x: 400, y: 360, w: 30, h: 30, rot: 0, shape: "polygon", color: "#ff1e56", isArenaDrone: true, scaleX: 1, scaleY: 1, opacity: 1 }
        ]
      : isOrbit
      ? [
          { id: "p_" + Date.now(), type: "character", name: "Player", x: cx, y: cy - planetR - 16, w: 28, h: 28, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#9b5de5", orbitPlayer: true, jumpForce: 11, moveSpeed: 0.04, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
          { id: "planet_" + Date.now(), type: "orbit_planet", name: "Green Planet " + num, x: cx, y: cy, w: planetR * 2, h: planetR * 2, rot: 0, shape: "circle", color: "#00f59b", isPlanet: true, planetR, orbitSpeed: 0.032, orbitActive: true, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "coin_obs_" + Date.now(), type: "coin_observer", name: "Coin Event", x: 70, y: 70, w: 40, h: 40, rot: 0, shape: "none", color: "#f1c40f", coinAction: "next_scene", coinTargetNodeId: "", coinShowHud: true, coinDelayFrames: 18, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "spike_a_" + Date.now(), type: "enemy", name: "Planet Spike 1", x: cx + Math.cos(0.4) * (planetR + 10), y: cy + Math.sin(0.4) * (planetR + 10), w: 24, h: 24, rot: (0.4 * 180 / Math.PI) + 90, orbitAngle: 0.4, orbitDist: planetR + 10, shape: "polygon", color: "#14181f", scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "spike_b_" + Date.now(), type: "enemy", name: "Planet Spike 2", x: cx + Math.cos(2.6) * (planetR + 10), y: cy + Math.sin(2.6) * (planetR + 10), w: 24, h: 24, rot: (2.6 * 180 / Math.PI) + 90, orbitAngle: 2.6, orbitDist: planetR + 10, shape: "polygon", color: "#14181f", scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "orb_1_" + Date.now(), type: "coin", name: "Pink Orb 1", x: cx, y: cy + planetR + 48, w: 14, h: 14, rot: 45, shape: "circle", color: "#ff2a85", points: 15, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "orb_2_" + Date.now(), type: "coin", name: "Pink Orb 2", x: cx - planetR - 48, y: cy, w: 14, h: 14, rot: 45, shape: "circle", color: "#ff2a85", points: 15, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "orb_3_" + Date.now(), type: "coin", name: "Pink Orb 3", x: cx + planetR + 48, y: cy, w: 14, h: 14, rot: 45, shape: "circle", color: "#ff2a85", points: 15, scaleX: 1, scaleY: 1, opacity: 1 }
        ]
      : isZigzag
      ? buildZigzagEnts(Date.now())
      : isPopLock
      ? [
          { id: "p_" + Date.now(), type: "character", name: "Player", x: cx, y: isPort ? 400 : 225, w: 240, h: 240, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#ffffff", isPopLock: true, lockAngle: -Math.PI / 2, lockDir: 1, targetAngle: 0.6, jumpForce: 10, moveSpeed: 4.5, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 }
        ]
      : isRushBall
      ? [
          { id: "p_" + Date.now(), type: "character", name: "Player", x: cx, y: isPort ? 690 : 370, w: 48, h: 48, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#ffffff", isLockCube: true, launching: false, jumpForce: 18, moveSpeed: 4.5, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
          { id: "ls_" + Date.now(), type: "rush_ball", name: "Lock Bracket " + num, x: cx, y: isPort ? 245 : 110, w: 120, h: 74, rot: 0, velX: 3.6, lockRange: 140, shape: "polygon", color: "#ffffff", isLockBracket: true, points: 1, scaleX: 1, scaleY: 1, opacity: 1 }
        ]
      : [
          { id: "g_" + Date.now(), type: "platform", name: "Ground " + num, x: isPort ? 225 : 600, y: isPort ? 760 : 410, w: isPort ? 420 : 1160, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null, falling: false }
        ];

    const activeW = this.getActiveWorldNode();
    this.project.scenes.push({
      name: String(num),
      width: (is360 || isOrbit || isPopLock || isRushBall || isPort) ? vpW : 1200,
      templateCat: cat,
      orientation: inheritedOrient,
      gravityY: curSc.gravityY !== undefined ? curSc.gravityY : this.project.world.gravityY,
      autoRun: curSc.autoRun !== undefined ? curSc.autoRun : this.project.autoRun,
      parallax: JSON.parse(JSON.stringify(curSc.parallax || this.project.parallax || [])),
      entities: newEnts
    });
    if (activeW) {
      activeW.scenes = this.project.scenes;
      activeW.currentSceneIndex = num;
    }
    this.project.currentSceneIndex = num;
    this.panX = 0;
    this.refreshAll();
  },

  removeScene() {
    if (this.project.scenes.length <= 1) { alert("Este mundo precisa ter pelo menos 1 cena."); return; }
    if (!confirm(`Remover a cena "${this.getCurrentScene().name}" deste mundo?`)) return;
    this.saveHistory();
    const activeW = this.getActiveWorldNode();
    this.project.scenes.splice(this.project.currentSceneIndex, 1);
    this.project.currentSceneIndex = Math.max(0, this.project.currentSceneIndex - 1);
    if (activeW) {
      activeW.scenes = this.project.scenes;
      activeW.currentSceneIndex = this.project.currentSceneIndex;
    }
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

  toggleConnectionMode() {
    this.connectionMode = !this.connectionMode;
    if (this.connectionMode) this.bridgeMode = false;
    this.connectingFromId = null;
    const btn = document.getElementById("btn-conn-mode");
    const btnB = document.getElementById("btn-bridge-mode");
    if (btn) btn.classList.toggle("active", this.connectionMode);
    if (btnB) btnB.classList.remove("active");
    this.draw();
  },

  toggleBridgeMode() {
    this.bridgeMode = !this.bridgeMode;
    if (this.bridgeMode) this.connectionMode = false;
    this.connectingFromId = null;
    const btn = document.getElementById("btn-conn-mode");
    const btnB = document.getElementById("btn-bridge-mode");
    if (btnB) btnB.classList.toggle("active", this.bridgeMode);
    if (btn) btn.classList.remove("active");
    this.draw();
  },

  addPathNode() {
    const ent = this.getSelectedEntity();
    if (!ent || ent.type !== "path") return;
    this.saveHistory();
    if (!ent.pathPoints) ent.pathPoints = [{ x: 140, y: 0 }];
    const last = ent.pathPoints[ent.pathPoints.length - 1] || { x: 80, y: 0 };
    ent.pathPoints.push({ x: last.x + 90, y: last.y - 40 });
    this.draw();
  },

  removePathNode() {
    const ent = this.getSelectedEntity();
    if (!ent || ent.type !== "path" || !ent.pathPoints || ent.pathPoints.length <= 1) return;
    this.saveHistory();
    ent.pathPoints.pop();
    this.draw();
  },

  addMindMapNode(nodeType) {
    this.saveHistory();
    this.ensureWorldScenes();
    const count = this.project.mindMapNodes.filter(n => n.type === nodeType).length;
    const id = (nodeType === "world" ? "world_" : "ui_") + Date.now();
    const title = nodeType === "world" ? `New World ${count}` : `New UI ${count}`;
    const newNode = {
      id, title, type: nodeType,
      x: 340 + (count * 25) % 120,
      y: 250 + (count * 20) % 90,
      outputs: [], logoSprite: null, autohide: 0, loopMusic: true
    };
    if (nodeType === "world") {
      newNode.scenes = [{
        name: "Start",
        width: 1400,
        entities: [{ id: "g_" + Date.now(), type: "platform", name: "Ground " + title, x: 700, y: 410, w: 1360, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71" }]
      }];
      newNode.currentSceneIndex = 0;
    } else if (!this.project.uiScreens[id]) {
      this.project.uiScreens[id] = [
        { id: "lbl_" + Date.now(), type: "label", text: title.toUpperCase(), action: "none", x: 400, y: 160, w: 260, h: 50, fontSize: 36, color: "#ffffff" },
        { id: "btn_" + Date.now(), type: "nav_button", text: "PLAY", action: "start", x: 400, y: 270, w: 180, h: 50, fontSize: 20, color: "#7f8c8d" }
      ];
    }
    this.project.mindMapNodes.push(newNode);
    this.selectedNodeId = id;
    this.renderInspector();
    this.draw();
  },

  deleteMindMapNode(id) {
    if (id === "start" || id === "world1") { alert("Os nós principais Start e Level 1 não podem ser removidos."); return; }
    this.saveHistory();
    this.project.mindMapNodes = this.project.mindMapNodes.filter(n => n.id !== id);
    this.project.mindMapNodes.forEach(n => { n.outputs = n.outputs.filter(o => o !== id); });
    this.selectedNodeId = "start";
    this.renderInspector();
    this.draw();
  },

  importAppIcon(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      this.saveHistory();
      this.project.appIcon = ev.target.result;
      this.renderInspector();
    };
    reader.readAsDataURL(file);
  },

  importNodeLogo(e, nodeId) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const node = this.project.mindMapNodes.find(n => n.id === nodeId);
      if (node) {
        node.logoSprite = ev.target.result;
        const targetScreen = node.id === "ui_game" ? "world_ui" : node.id;
        if (!this.project.uiScreens[targetScreen]) this.project.uiScreens[targetScreen] = [];
        if (node.id === "start") {
          this.project.uiScreens.start = [{
            id: "logo_start", type: "logo_image", text: "LOGO", action: "none",
            x: 400, y: 225, w: 320, h: 160, fontSize: 16, color: "#ffffff", sprite: ev.target.result
          }];
        } else {
          this.project.uiScreens[targetScreen] = this.project.uiScreens[targetScreen].filter(u => u.id !== "logo_" + node.id);
          this.project.uiScreens[targetScreen].unshift({
            id: "logo_" + node.id, type: "logo_image", text: "LOGO", action: "none",
            x: 400, y: 150, w: 260, h: 90, fontSize: 16, color: "#ffffff", sprite: ev.target.result
          });
        }
        this.renderInspector();
        this.draw();
      }
    };
    reader.readAsDataURL(file);
  },

  openMindMapNode(nodeId) {
    const node = (this.project.mindMapNodes || []).find(n => n.id === nodeId);
    if (!node) return;
    if (node.type === "ui") {
      const screenKey = node.id === "ui_game" ? "world_ui" : node.id;
      if (!this.project.uiScreens[screenKey]) {
        this.project.uiScreens[screenKey] = [
          { id: "lbl_" + Date.now(), type: "label", text: node.title.toUpperCase(), action: "none", x: 400, y: 160, w: 260, h: 50, fontSize: 36, color: "#ffffff" },
          { id: "btn_" + Date.now(), type: "nav_button", text: "PLAY", action: "start", x: 400, y: 270, w: 180, h: 50, fontSize: 20, color: "#7f8c8d" }
        ];
      }
      this.uiScreen = screenKey;
      this.switchMode("ui");
      const uiSel = document.getElementById("ui-screen-select");
      if (uiSel) {
        if (![...uiSel.options].some(o => o.value === screenKey)) {
          const opt = document.createElement("option");
          opt.value = screenKey;
          opt.textContent = node.title;
          uiSel.appendChild(opt);
        }
        uiSel.value = screenKey;
      }
      document.getElementById("current-breadcrumb").textContent = "▤ UI Editor — " + node.title;
    } else {
      this.ensureWorldScenes();
      this.activeWorldId = node.id;
      this.project.scenes = node.scenes;
      this.project.currentSceneIndex = node.currentSceneIndex || 0;
      const targetSc = this.getCurrentScene();
      if (targetSc && targetSc.orientation) {
        this.project.orientation = targetSc.orientation;
      }
      this.selectedId = null;
      this.selectedIds = [];
      this.panX = 0;
      this.renderSceneTabs();
      this.switchMode("scene");
      document.getElementById("current-breadcrumb").textContent = "▸ " + node.title + " — Scene " + this.getCurrentScene().name;
    }
  },

  renderInspector() {
    const box = document.getElementById("inspector-content");
    const sc = this.getCurrentScene();

    if (this.mode === "ui") {
      const u = this.getSelectedUI();
      if (!u) {
        box.innerHTML = `<p class="empty-hint">Clique em um botão, texto, Event Observer ou Joystick na tela UI para editar suas propriedades.</p>`;
        return;
      }
      if (u.type === "event_observer") {
        box.innerHTML = `
          <div class="prop-group">
            <h4>Event Observer (Logic UI — Manual p.66)</h4>
            <div class="prop-row"><label>Name</label><input type="text" value="${u.text}" oninput="BB.updateUIProp('text', this.value)"></div>
            <div class="prop-row"><label>Event Type</label>
              <select onchange="BB.updateUIProp('eventType', this.value);BB.updateUIProp('text', this.options[this.selectedIndex].text);BB.renderInspector();">
                <option value="gameover" ${(u.eventType||"gameover")==="gameover"?"selected":""}>Game Over</option>
                <option value="session_points" ${u.eventType==="session_points"?"selected":""}>Session Points</option>
                <option value="session_coins" ${u.eventType==="session_coins"?"selected":""}>Session Coins</option>
                <option value="total_coins" ${u.eventType==="total_coins"?"selected":""}>Total Coins</option>
                <option value="last_scene" ${u.eventType==="last_scene"?"selected":""}>Last Scene (Fim do Mundo)</option>
              </select>
            </div>
            ${["session_points", "session_coins", "total_coins"].includes(u.eventType) ? `
            <div class="prop-row"><label>Session Total (Meta)</label><input type="number" min="1" value="${u.sessionTotal || 100}" onchange="BB.updateUIProp('sessionTotal', parseInt(this.value)||100)"></div>
            ` : ""}
            <div class="prop-row"><label>Function</label>
              <select onchange="BB.updateUIProp('eventFunction', this.value)">
                <option value="default" ${(u.eventFunction||"default")==="default"?"selected":""}>Default</option>
                <option value="start_checkpoint" ${u.eventFunction==="start_checkpoint"?"selected":""}>Start Checkpoint</option>
              </select>
            </div>
            <div class="prop-row"><label>Destination (Mind Map)</label>
              <select onchange="BB.linkUIButtonTarget('${u.id}', this.value)">
                <option value="">-- Conectar no Mind Map --</option>
                ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
                  <option value="${n.id}" ${u.targetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
                `).join("")}
              </select>
            </div>
            <div class="check-row"><label>Pause Current World</label><input type="checkbox" ${u.pauseCurrentWorld ? "checked" : ""} onchange="BB.updateUIProp('pauseCurrentWorld', this.checked)"></div>
          </div>
          <div class="prop-group" style="border:none;">
            <button class="btn-delete-obj" onclick="BB.deleteSelected()">🗑 Delete Event Observer</button>
          </div>`;
        return;
      }
      box.innerHTML = `
        <div class="prop-group">
          <h4>UI Element (${u.type})</h4>
          <div class="prop-row"><label>Text / Label</label><input type="text" value="${u.text}" oninput="BB.updateUIProp('text', this.value)"></div>
          <div class="prop-row"><label>Function</label>
            <select onchange="BB.updateUIProp('action', this.value);BB.renderInspector();BB.draw();">
              <optgroup label="Navigation Button (Buildbox 2.0)">
                <option value="default" ${(u.action==="default"||u.action==="start")?"selected":""}>Default (Navigate UI / World)</option>
                <option value="pause" ${u.action==="pause"?"selected":""}>Pause (Pause &amp; Open UI)</option>
                <option value="back" ${u.action==="back"?"selected":""}>Back (Previous Screen)</option>
                <option value="back_jump" ${u.action==="back_jump"?"selected":""}>Back Jump (Jump Back To)</option>
                <option value="restart" ${u.action==="restart"?"selected":""}>Restart (Current World)</option>
                <option value="restart_checkpoint" ${u.action==="restart_checkpoint"?"selected":""}>Restart Checkpoint</option>
                <option value="start_checkpoint" ${u.action==="start_checkpoint"?"selected":""}>Start Checkpoint (Navigate &amp; CP)</option>
                <option value="review" ${u.action==="review"?"selected":""}>Review (App Store Link)</option>
                <option value="share" ${u.action==="share"?"selected":""}>Share (Message &amp; Score)</option>
                <option value="restore_purchase" ${u.action==="restore_purchase"?"selected":""}>Restore Purchase</option>
                <option value="game_center" ${u.action==="game_center"?"selected":""}>Game Center</option>
                <option value="game_services" ${u.action==="game_services"?"selected":""}>Game Services</option>
                <option value="reset_settings" ${u.action==="reset_settings"?"selected":""}>Reset Settings</option>
                <option value="exit" ${u.action==="exit"?"selected":""}>Exit (Quit Game)</option>
              </optgroup>
              <optgroup label="Controls &amp; Actions">
                <option value="none" ${u.action==="none"?"selected":""}>No Action</option>
                <option value="joystick" ${u.action==="joystick"?"selected":""}>Analog Joystick (360°)</option>
                <option value="jump" ${u.action==="jump"?"selected":""}>Jump</option>
                <option value="shoot" ${u.action==="shoot"?"selected":""}>Shoot</option>
                <option value="left" ${u.action==="left"?"selected":""}>Move Left</option>
                <option value="right" ${u.action==="right"?"selected":""}>Move Right</option>
                <option value="up" ${u.action==="up"?"selected":""}>Move Up</option>
                <option value="down" ${u.action==="down"?"selected":""}>Move Down</option>
                <option value="rotate_left" ${u.action==="rotate_left"?"selected":""}>Rotate Left</option>
                <option value="rotate_right" ${u.action==="rotate_right"?"selected":""}>Rotate Right</option>
                <option value="motors_cw" ${u.action==="motors_cw"?"selected":""}>Motors Spin CW</option>
                <option value="motors_ccw" ${u.action==="motors_ccw"?"selected":""}>Motors Spin CCW</option>
                <option value="unlock_random" ${u.action==="unlock_random"?"selected":""}>Unlock Random Character</option>
                <option value="component_action" ${u.action==="component_action"?"selected":""}>Component Action (Power/Skin)</option>
                <option value="audio" ${u.action==="audio"?"selected":""}>Mute / Unmute Audio</option>
              </optgroup>
            </select>
          </div>
          ${["default", "start", "pause", "start_checkpoint"].includes(u.action) ? `
          <div class="prop-row"><label>Target (Mind Map)</label>
            <select onchange="BB.linkUIButtonTarget('${u.id}', this.value)">
              <option value="">-- Conectar no Mind Map --</option>
              ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
                <option value="${n.id}" ${u.targetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
              `).join("")}
            </select>
          </div>` : ""}
          ${u.action === "back_jump" ? `
          <div class="prop-row"><label>Back To (Screen)</label>
            <select onchange="BB.updateUIProp('backToNodeId', this.value)">
              <option value="">-- Última Tela Anterior --</option>
              ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
                <option value="${n.id}" ${u.backToNodeId === n.id ? "selected" : ""}>${n.title}</option>
              `).join("")}
            </select>
          </div>` : ""}
          ${u.action === "share" ? `
          <div class="prop-row"><label>Share Message</label><input type="text" placeholder="Fiz [[SCORE]] pontos!" value="${u.shareMessage || "Fiz [[SCORE]] pontos neste jogo!"}" onchange="BB.updateUIProp('shareMessage', this.value)"></div>
          ` : ""}
          ${u.action === "review" ? `
          <div class="prop-row"><label>Review URL</label><input type="text" placeholder="https://..." value="${u.reviewUrl || ""}" onchange="BB.updateUIProp('reviewUrl', this.value)"></div>
          ` : ""}
          ${u.action === "component_action" ? `
          <div class="prop-row"><label>Target Component</label>
            <select onchange="BB.updateUIProp('targetCompName', this.value)">
              <option value="" ${!u.targetCompName ? "selected" : ""}>Cycle Power / Skin (Padrão)</option>
              <option value="__ghost_jump__" ${u.targetCompName === "__ghost_jump__" ? "selected" : ""}>👻 Ghost Jump</option>
              ${(this.project.scenes || []).flatMap(s => s.entities || []).filter(e => e.type === "character").flatMap(ch => ch.components || []).filter(c => c.type === "advanced_move").map(am => `
                <option value="${am.name}" ${u.targetCompName === am.name ? "selected" : ""}>⚡ ${am.name}</option>
              `).join("")}
            </select>
          </div>` : ""}
          <div class="prop-row"><label>Position (X / Y)</label>
            <div class="prop-row-2">
              <input type="number" value="${u.x}" onchange="BB.updateUIProp('x', parseFloat(this.value))">
              <input type="number" value="${u.y}" onchange="BB.updateUIProp('y', parseFloat(this.value))">
            </div>
          </div>
          <div class="prop-row"><label>Size (W / H)</label>
            <div class="prop-row-2">
              <input type="number" value="${u.w}" onchange="BB.updateUIProp('w', parseFloat(this.value))">
              <input type="number" value="${u.h}" onchange="BB.updateUIProp('h', parseFloat(this.value))">
            </div>
          </div>
          <div class="prop-row"><label>Font Size</label><input type="number" value="${u.fontSize||18}" onchange="BB.updateUIProp('fontSize', parseInt(this.value))"></div>
          <div class="prop-row"><label>Color</label><input type="color" value="${u.color}" onchange="BB.updateUIProp('color', this.value)"></div>
          <div class="prop-row"><label>Transparência (<span id="lbl-ui-op">${Math.round((u.opacity ?? 1) * 100)}%</span>)</label><input type="range" min="0" max="1" step="0.05" value="${u.opacity ?? 1}" oninput="document.getElementById('lbl-ui-op').textContent=Math.round(this.value*100)+'%';BB.updateUIProp('opacity', parseFloat(this.value))"></div>
        </div>

        <div class="prop-group">
          <h4>Image (.PNG / .GIF / .WebP)</h4>
          ${u.sprite ? `<div style="height:48px;margin-bottom:6px;border:1px solid #444;background:#111 url('${u.sprite}') center/contain no-repeat;"></div>` : ""}
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🖼 ${u.sprite ? "Trocar Imagem / GIF / WebP" : "Importar .PNG / .GIF / .WebP"}
            <input type="file" accept="image/png,image/gif,image/webp,image/*" hidden onchange="BB.importUIMedia(event, 'image')">
          </label>
          ${u.sprite ? `<button class="btn-edit-box" style="margin-top:5px;" onclick="BB.updateUIProp('sprite', null);BB.renderInspector();">✕ Remover Imagem</button>` : ""}
        </div>

        ${u.type === "ui_sound" || u.audioSrc ? `
        <div class="prop-group">
          <h4>Screen Sound (.MP3 / .WAV)</h4>
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🔊 ${u.audioName ? u.audioName : "Importar .MP3 ou .WAV"}
            <input type="file" accept="audio/mp3,audio/wav,audio/mpeg,audio/*" hidden onchange="BB.importUIMedia(event, 'audio')">
          </label>
          <div class="check-row" style="margin-top:6px;"><label>Auto-Play na Tela</label><input type="checkbox" ${u.autoPlay !== false ? "checked" : ""} onchange="BB.updateUIProp('autoPlay', this.checked)"></div>
          <div class="check-row"><label>Loop Áudio</label><input type="checkbox" ${u.audioLoop ? "checked" : ""} onchange="BB.updateUIProp('audioLoop', this.checked)"></div>
          <div class="prop-row"><label>Volume (0.1 - 1.0)</label><input type="number" step="0.1" min="0.1" max="1" value="${u.audioVol ?? 0.85}" onchange="BB.updateUIProp('audioVol', parseFloat(this.value)||0.85)"></div>
          ${u.audioSrc ? `<div style="display:flex;gap:6px;margin-top:6px;">
            <button class="btn-edit-box" onclick="BB.testUISound()">▶ Testar Som</button>
            <button class="btn-edit-box" onclick="if(BB._previewAudio){BB._previewAudio.pause();}">■ Parar</button>
          </div>` : ""}
        </div>` : ""}

        <div class="prop-group" style="border:none;">
          <button class="btn-delete-obj" onclick="BB.deleteSelected()">🗑 Delete UI Element</button>
        </div>`;
      return;
    }

    if (this.mode === "mindmap") {
      const w = this.project.world;
      const node = (this.project.mindMapNodes || []).find(n => n.id === this.selectedNodeId) || (this.project.mindMapNodes || [])[0];
      box.innerHTML = `
        <div class="prop-group">
          <h4>Create &amp; Link Nodes</h4>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <button class="btn-edit-box" style="border-color:#2980b9;" onclick="BB.addMindMapNode('world')">+ Add World</button>
            <button class="btn-edit-box" style="border-color:#27ae60;" onclick="BB.addMindMapNode('ui')">+ Add UI Menu</button>
          </div>
          <p style="font-size:10px;color:#aaa;line-height:1.4;">Arraste da bolinha <b>Out ●</b> até <b>● Load</b> para ligar telas e mundos. Dê duplo clique no nó para editar.</p>
        </div>

        ${node ? `
        <div class="prop-group">
          <h4>Selected Node (${node.type.toUpperCase()})</h4>
          <div class="prop-row"><label>Name</label><input type="text" value="${node.title}" oninput="const n=BB.project.mindMapNodes.find(x=>x.id==='${node.id}');if(n){n.title=this.value;BB.draw();}"></div>
          <div class="check-row"><label>Loop Music</label><input type="checkbox" ${node.loopMusic !== false ? "checked" : ""} onchange="const n=BB.project.mindMapNodes.find(x=>x.id==='${node.id}');if(n)n.loopMusic=this.checked;"></div>
          ${node.type === "ui" ? `
          <div class="prop-row"><label>Autohide (sec)</label><input type="number" min="0" max="30" step="0.5" value="${node.autohide || 0}" onchange="const n=BB.project.mindMapNodes.find(x=>x.id==='${node.id}');if(n)n.autohide=parseFloat(this.value)||0;"></div>
          <div style="margin-top:6px;">
            <label style="color:#bbb;font-size:11px;display:block;margin-bottom:4px;">Start / Screen Logo (.PNG):</label>
            ${node.logoSprite ? `<div style="height:44px;margin-bottom:6px;border:1px solid #444;background:#111 url('${node.logoSprite}') center/contain no-repeat;"></div>` : ""}
            <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
              🖼 ${node.logoSprite ? "Trocar Logotipo" : "Colocar Logotipo"}
              <input type="file" accept="image/*" hidden onchange="BB.importNodeLogo(event, '${node.id}')">
            </label>
          </div>
          ${node.id === "start" ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid #3c3c3c;">
            <label style="color:#f39c12;font-size:11px;font-weight:bold;display:block;margin-bottom:4px;">📱 App / APK Icon (512x512 .PNG):</label>
            ${BB.project.appIcon ? `<div style="width:54px;height:54px;margin:0 auto 6px;border-radius:10px;border:1px solid #555;background:#111 url('${BB.project.appIcon}') center/cover no-repeat;"></div>` : ""}
            <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
              📲 ${BB.project.appIcon ? "Trocar Ícone 512x512" : "Colocar Ícone 512x512 (.PNG)"}
              <input type="file" accept="image/png,image/*" hidden onchange="BB.importAppIcon(event)">
            </label>
          </div>
          ` : ""}
          ` : ""}
          ${node.type === "world" ? `
          <div class="prop-row" style="margin-top:6px;"><label>World Template</label>
            <select onchange="BB.applyTemplateToWorldNode('${node.id}', this.value)">
              <option value="">-- Escolher Template --</option>
              ${(BB.templatesList || []).map(t => `<option value="${t.id}" ${node.templateId === t.id ? "selected" : ""}>${t.id}</option>`).join("")}
            </select>
          </div>` : ""}
          <button class="btn-edit-box" style="margin-top:8px;border-color:#f39c12;" onclick="BB.openMindMapNode('${node.id}')">✎ Edit ${node.type === "ui" ? "UI Screen" : "World Scene"}</button>
          ${node.id !== "start" && node.id !== "world1" ? `<button class="btn-delete-obj" style="margin-top:6px;" onclick="BB.deleteMindMapNode('${node.id}')">🗑 Delete Node</button>` : ""}
        </div>` : ""}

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
      if (!Array.isArray(this.project.parallax)) this.project.parallax = [];
      while (this.project.parallax.length < 12) {
        const idx = this.project.parallax.length + 1;
        this.project.parallax.push({
          name: `Layer ${idx}`,
          speed: Number((idx * 0.08).toFixed(2)),
          color: "#2c3e50",
          sprite: null
        });
      }
      const wCfg = this.project.weather || { type: "none", intensity: 45 };
      const pLayers = this.project.parallax.map((ly, i) => `
        <div style="background:#222;padding:7px;border-radius:3px;margin-bottom:8px;border:1px solid #3a3a3a;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-weight:bold;color:#f39c12;font-size:11px;">${ly.name}</span>
            ${ly.sprite ? `<button onclick="BB.clearParallaxImg(${i})" style="background:#8e2424;border:none;color:#fff;padding:1px 6px;border-radius:2px;cursor:pointer;font-size:10px;">✕ Remover</button>` : ""}
          </div>
          ${ly.sprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;border-radius:2px;background:url('${ly.sprite}') center/cover;"></div>` : ""}
          <div class="prop-row"><label>Speed</label><input type="number" step="0.05" value="${ly.speed}" onchange="BB.project.parallax[${i}].speed=parseFloat(this.value)"></div>
          <div class="prop-row"><label>Position Y (Offset)</label><input type="number" step="5" value="${ly.offsetY || 0}" oninput="BB.project.parallax[${i}].offsetY=parseFloat(this.value)||0;BB.draw()"></div>
          <div class="prop-row"><label>Color</label><input type="color" value="${ly.color}" onchange="BB.project.parallax[${i}].color=this.value;BB.draw()"></div>
          <div class="prop-row"><label>Transparência (<span id="lbl-par-op-${i}">${Math.round((ly.opacity ?? 1) * 100)}%</span>)</label><input type="range" min="0" max="1" step="0.05" value="${ly.opacity ?? 1}" oninput="document.getElementById('lbl-par-op-${i}').textContent=Math.round(this.value*100)+'%';BB.project.parallax[${i}].opacity=parseFloat(this.value);BB.draw()"></div>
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
          <h4>World Sound / Music (.MP3 / .WAV)</h4>
          <p style="font-size:10px;color:#aaa;margin-bottom:6px;">Desliga a música sintetizada nativa enquanto este áudio estiver ativo no mundo.</p>
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🔊 ${sc.bgmName ? sc.bgmName : "Importar Som do Mundo (.MP3 / .WAV)"}
            <input type="file" accept="audio/mp3,audio/wav,audio/mpeg,audio/*" hidden onchange="BB.importSceneAudio(event)">
          </label>
          ${sc.bgmAudio ? `<button class="btn-edit-box" style="margin-top:5px;" onclick="BB.clearSceneAudio()">✕ Remover Áudio (Voltar Nativo)</button>` : ""}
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
        <div class="prop-row"><label>Transparência (<span id="lbl-ent-op">${Math.round((ent.opacity ?? 1) * 100)}%</span>)</label><input type="range" min="0" max="1" step="0.05" value="${ent.opacity ?? 1}" oninput="document.getElementById('lbl-ent-op').textContent=Math.round(this.value*100)+'%';BB.updateProp('opacity', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Layer (Z-Order)</label><input type="number" value="${ent.zIndex || 0}" oninput="BB.updateProp('zIndex', parseInt(this.value)||0)"></div>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button onclick="BB.moveLayer(1)" style="flex:1;background:#333;border:1px solid #555;color:#fff;cursor:pointer;padding:5px;border-radius:3px;font-size:11px;">⬆ Frente</button>
          <button onclick="BB.moveLayer(-1)" style="flex:1;background:#333;border:1px solid #555;color:#fff;cursor:pointer;padding:5px;border-radius:3px;font-size:11px;">⬇ Trás</button>
        </div>
      </div>

      ${ent.type === "platform" ? `
      <div class="prop-group">
        <h4>Platform Behavior</h4>
        <div class="check-row"><label>Solid (Bloqueia Player e Enemy)</label><input type="checkbox" ${ent.isSolid !== false ? "checked" : ""} onchange="BB.updateProp('isSolid', this.checked)"></div>
        <div class="check-row"><label>One-Way (Atravessar de baixo p/ cima)</label><input type="checkbox" ${ent.oneWay ? "checked" : ""} onchange="BB.updateProp('oneWay', this.checked)"></div>
        <div class="check-row"><label>Physics (Gravidade, Queda e Balanço)</label><input type="checkbox" ${ent.usePhysics ? "checked" : ""} onchange="BB.updateProp('usePhysics', this.checked);BB.renderInspector()"></div>
        ${ent.usePhysics ? `
        <div class="check-row"><label>Specific: Push &amp; Sway</label><input type="checkbox" ${ent.isPushable !== false ? "checked" : ""} onchange="BB.updateProp('isPushable', this.checked)"></div>
        <div class="prop-row"><label>Gravidade / Queda (<span id="lbl-grav-plat">${ent.objGravity ?? 1.0}x</span>)</label><input type="range" step="0.1" min="0.1" max="3.0" value="${ent.objGravity ?? 1.0}" oninput="document.getElementById('lbl-grav-plat').textContent=this.value+'x';BB.updateProp('objGravity', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Bounce (<span id="lbl-bnc-plat">${ent.objBounce ?? 0.25}</span>)</label><input type="range" step="0.05" min="0" max="1.5" value="${ent.objBounce ?? 0.25}" oninput="document.getElementById('lbl-bnc-plat').textContent=this.value;BB.updateProp('objBounce', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Weight / Mass</label><input type="number" step="0.2" min="0.2" max="10" value="${ent.objMass || 1.2}" onchange="BB.updateProp('objMass', parseFloat(this.value)||1.2)"></div>
        ` : ""}
        <div class="check-row"><label>Falling Platform (Cai ao pisar)</label><input type="checkbox" ${ent.falling ? "checked" : ""} onchange="BB.updateProp('falling', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "decoration" ? `
      <div class="prop-group">
        <h4>Decoration Behavior</h4>
        <div class="check-row"><label>Solid (Bloqueia Player e Enemy)</label><input type="checkbox" ${ent.isSolid ? "checked" : ""} onchange="BB.updateProp('isSolid', this.checked)"></div>
        <div class="check-row"><label>One-Way (Atravessar de baixo p/ cima)</label><input type="checkbox" ${ent.oneWay ? "checked" : ""} onchange="BB.updateProp('oneWay', this.checked)"></div>
        <div class="check-row"><label>Physics (Gravidade, Queda e Balanço)</label><input type="checkbox" ${ent.usePhysics ? "checked" : ""} onchange="BB.updateProp('usePhysics', this.checked);BB.renderInspector()"></div>
        ${ent.usePhysics ? `
        <div class="check-row"><label>Specific: Push &amp; Sway</label><input type="checkbox" ${ent.isPushable !== false ? "checked" : ""} onchange="BB.updateProp('isPushable', this.checked)"></div>
        <div class="prop-row"><label>Gravidade / Queda (<span id="lbl-grav-dec">${ent.objGravity ?? 1.0}x</span>)</label><input type="range" step="0.1" min="0.1" max="3.0" value="${ent.objGravity ?? 1.0}" oninput="document.getElementById('lbl-grav-dec').textContent=this.value+'x';BB.updateProp('objGravity', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Bounce (<span id="lbl-bnc-dec">${ent.objBounce ?? 0.25}</span>)</label><input type="range" step="0.05" min="0" max="1.5" value="${ent.objBounce ?? 0.25}" oninput="document.getElementById('lbl-bnc-dec').textContent=this.value;BB.updateProp('objBounce', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Weight / Mass</label><input type="number" step="0.2" min="0.2" max="10" value="${ent.objMass || 1.2}" onchange="BB.updateProp('objMass', parseFloat(this.value)||1.2)"></div>
        ` : ""}
      </div>` : ""}

      ${ent.type === "physics_object" ? `
      <div class="prop-group">
        <h4>Object Physics &amp; Behavior</h4>
        <div class="check-row"><label>Solid (Bloqueia Player e Enemy)</label><input type="checkbox" ${ent.isSolid !== false ? "checked" : ""} onchange="BB.updateProp('isSolid', this.checked)"></div>
        <div class="check-row"><label>Physics (Gravidade e Queda)</label><input type="checkbox" ${ent.usePhysics !== false ? "checked" : ""} onchange="BB.updateProp('usePhysics', this.checked)"></div>
        <div class="check-row"><label>Specific: Push &amp; Sway</label><input type="checkbox" ${ent.isPushable !== false ? "checked" : ""} onchange="BB.updateProp('isPushable', this.checked)"></div>
        <div class="prop-row"><label>Gravidade / Queda (<span id="lbl-grav-obj">${ent.objGravity ?? 1.0}x</span>)</label><input type="range" step="0.1" min="0.1" max="3.0" value="${ent.objGravity ?? 1.0}" oninput="document.getElementById('lbl-grav-obj').textContent=this.value+'x';BB.updateProp('objGravity', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Bounce (<span id="lbl-bnc-obj">${ent.objBounce ?? 0.45}</span>)</label><input type="range" step="0.05" min="0" max="1.5" value="${ent.objBounce ?? 0.45}" oninput="document.getElementById('lbl-bnc-obj').textContent=this.value;BB.updateProp('objBounce', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Weight / Mass</label><input type="number" step="0.2" min="0.2" max="10" value="${ent.objMass || 1.2}" onchange="BB.updateProp('objMass', parseFloat(this.value)||1.2)"></div>
        <div class="prop-row"><label>Weight / Mass</label><input type="number" step="0.2" min="0.2" max="10" value="${ent.objMass || 1.2}" onchange="BB.updateProp('objMass', parseFloat(this.value)||1.2)"></div>
      </div>` : ""}

      ${ent.type === "enemy" ? `
      <div class="prop-group">
        <h4>Enemy Combat &amp; Physics</h4>
        <div class="check-row"><label>Physics (Gravidade e Queda no chão)</label><input type="checkbox" ${ent.usePhysics ? "checked" : ""} onchange="BB.updateProp('usePhysics', this.checked);BB.renderInspector()"></div>
        ${ent.usePhysics ? `
        <div class="prop-row"><label>Gravidade / Queda (<span id="lbl-grav-en">${ent.objGravity ?? 1.0}x</span>)</label><input type="range" step="0.1" min="0.1" max="3.0" value="${ent.objGravity ?? 1.0}" oninput="document.getElementById('lbl-grav-en').textContent=this.value+'x';BB.updateProp('objGravity', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Bounce (<span id="lbl-bnc-en">${ent.objBounce ?? 0.2}</span>)</label><input type="range" step="0.05" min="0" max="1.5" value="${ent.objBounce ?? 0.2}" oninput="document.getElementById('lbl-bnc-en').textContent=this.value;BB.updateProp('objBounce', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Weight / Mass</label><input type="number" step="0.2" min="0.2" max="10" value="${ent.objMass || 1.2}" onchange="BB.updateProp('objMass', parseFloat(this.value)||1.2)"></div>
        ` : ""}
        <div class="check-row"><label>Chase Player (Perseguir o jogador)</label><input type="checkbox" ${ent.chasePlayer ? "checked" : ""} onchange="BB.updateProp('chasePlayer', this.checked)"></div>
        <div class="prop-row"><label>Chase Speed</label><input type="number" step="0.2" min="0.5" max="10" value="${ent.chaseSpeed || 2.2}" onchange="BB.updateProp('chaseSpeed', parseFloat(this.value)||2.2)"></div>
        <div class="check-row"><label>Shoots Back (Atira de volta)</label><input type="checkbox" ${ent.shootsBack ? "checked" : ""} onchange="BB.updateProp('shootsBack', this.checked);BB.renderInspector();BB.draw();"></div>
        <div class="prop-row"><label>Fire Rate (Frames)</label><input type="number" min="15" max="300" value="${ent.shootInterval || 110}" onchange="BB.updateProp('shootInterval', parseInt(this.value))"></div>
        <div class="prop-row"><label>Bullet Spawn (Frente/Trás X)</label><input type="number" step="2" value="${ent.bulletOffsetX ?? -20}" oninput="BB.updateProp('bulletOffsetX', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Spawn (Cima/Baixo Y)</label><input type="number" step="2" value="${ent.bulletOffsetY ?? 0}" oninput="BB.updateProp('bulletOffsetY', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Speed</label><input type="number" step="0.5" min="1" max="25" value="${ent.bulletSpeed || 5.5}" onchange="BB.updateProp('bulletSpeed', parseFloat(this.value)||5.5)"></div>
        <div class="prop-row"><label>Bullet Color</label><input type="color" value="${ent.bulletColor || "#ff4757"}" onchange="BB.updateProp('bulletColor', this.value)"></div>
        <div class="prop-row"><label>Bullet Size (W/H)</label>
          <div class="prop-row-2">
            <input type="number" min="4" max="200" value="${ent.bulletW || 12}" oninput="if(this.value!=='')BB.updateProp('bulletW', Math.max(4, parseInt(this.value,10)||12))">
            <input type="number" min="4" max="200" value="${ent.bulletH || 8}" oninput="if(this.value!=='')BB.updateProp('bulletH', Math.max(4, parseInt(this.value,10)||8))">
          </div>
        </div>
        <div style="margin-top:6px;">
          ${ent.bulletSprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;background:#111 url('${ent.bulletSprite}') center/contain no-repeat;"></div>` : ""}
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🖼 ${ent.bulletSprite ? "Trocar Imagem da Bala" : "Escolher Imagem da Bala (.PNG)"}
            <input type="file" accept="image/png,image/gif,image/webp,image/*" hidden onchange="BB.importBulletSprite(event)">
          </label>
          ${ent.bulletSprite ? `<button class="btn-edit-box" style="margin-top:4px;" onclick="BB.updateProp('bulletSprite', null);BB.renderInspector();">✕ Remover Imagem da Bala</button>` : ""}
        </div>
      </div>` : ""}

      ${ent.type === "laser_beam" ? `
      <div class="prop-group">
        <h4>Lightning / Laser Beam</h4>
        <div class="prop-row"><label>Beam Style</label>
          <select onchange="BB.updateProp('laserStyle', this.value);BB.draw();">
            <option value="lightning" ${(ent.laserStyle||"lightning")==="lightning"?"selected":""}>Lightning Bolt (Raio Elétrico)</option>
            <option value="solid" ${ent.laserStyle==="solid"?"selected":""}>Solid Laser (Feixe Contínuo)</option>
          </select>
        </div>
        <div class="prop-row"><label>Pulse Interval (0 = Fixo)</label><input type="number" min="0" max="300" step="10" value="${ent.laserPulse || 0}" onchange="BB.updateProp('laserPulse', parseInt(this.value)||0)"></div>
        <div class="check-row"><label>Deadly (Causa Dano ao Tocar)</label><input type="checkbox" ${ent.laserDeadly !== false ? "checked" : ""} onchange="BB.updateProp('laserDeadly', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "chain_cutter" ? `
      <div class="prop-group">
        <h4>Chain Cutter (Cortar Elo com Mouse / Touch)</h4>
        <div class="check-row"><label>Enable Mouse / Touch Cut (Cortar Elo)</label><input type="checkbox" ${ent.cutterActive !== false ? "checked" : ""} onchange="BB.updateProp('cutterActive', this.checked)"></div>
        <div class="check-row"><label>Bullets Cut Chains (Tiros cortam elos)</label><input type="checkbox" ${ent.cutterByBullets !== false ? "checked" : ""} onchange="BB.updateProp('cutterByBullets', this.checked)"></div>
        <div class="prop-row"><label>Slash Thickness (Espessura)</label><input type="number" min="1" max="12" value="${ent.cutterWidth || 3}" onchange="BB.updateProp('cutterWidth', Math.max(1, parseInt(this.value)||3))"></div>
      </div>` : ""}

      ${ent.type === "wind_zone" ? `
      <div class="prop-group">
        <h4>Wind / Vortex Zone</h4>
        <div class="prop-row"><label>Wind Force X (Lateral)</label><input type="number" step="0.1" min="-5" max="5" value="${ent.windForceX ?? 0}" onchange="BB.updateProp('windForceX', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Wind Force Y (Subida - / +)</label><input type="number" step="0.1" min="-5" max="5" value="${ent.windForceY ?? -1.15}" onchange="BB.updateProp('windForceY', parseFloat(this.value)||0)"></div>
        <div class="check-row"><label>Affect Physics Objects</label><input type="checkbox" ${ent.windAffectObjects !== false ? "checked" : ""} onchange="BB.updateProp('windAffectObjects', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "exploding_crate" ? `
      <div class="prop-group">
        <h4>Exploding / Destructible Crate</h4>
        <div class="prop-row"><label>HP (Tiros para Explodir)</label><input type="number" min="1" max="20" value="${ent.crateHp || 1}" onchange="BB.updateProp('crateHp', Math.max(1, parseInt(this.value)||1))"></div>
        <div class="prop-row"><label>Blast Radius (px)</label><input type="number" min="40" max="400" value="${ent.blastRadius || 130}" onchange="BB.updateProp('blastRadius', parseInt(this.value)||130)"></div>
        <div class="check-row"><label>Break on Stomp / Fall (Quebra ao Pisar)</label><input type="checkbox" ${ent.crateBreakOnStomp !== false ? "checked" : ""} onchange="BB.updateProp('crateBreakOnStomp', this.checked)"></div>
        <div class="check-row"><label>Morte Súbita (Zera vidas no Player / Só mata Enemy)</label><input type="checkbox" ${ent.crateSuddenDeath ? "checked" : ""} onchange="BB.updateProp('crateSuddenDeath', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "weapon" ? `
      <div class="prop-group">
        <h4>Weapon / Gun Box</h4>
        <div class="prop-row"><label>Weapon Model</label>
          <select onchange="BB.applyWeaponPreset(this.value)">
            <optgroup label="Pistols (Pistolas)">
              <option value="glocker_g69" ${(ent.weaponModel||"glocker_g69")==="glocker_g69"?"selected":""}>Glocker G69</option>
              <option value="barrete_95" ${ent.weaponModel==="barrete_95"?"selected":""}>Barrete 95</option>
              <option value="km_512" ${ent.weaponModel==="km_512"?"selected":""}>KM-512</option>
              <option value="eagle_power" ${ent.weaponModel==="eagle_power"?"selected":""}>Eagle Power</option>
              <option value="mass_46" ${ent.weaponModel==="mass_46"?"selected":""}>.46 Mass</option>
            </optgroup>
            <optgroup label="Submachine Guns (SMGs)">
              <option value="micro_izi" ${ent.weaponModel==="micro_izi"?"selected":""}>Micro Izi</option>
              <option value="izi_9mm" ${ent.weaponModel==="izi_9mm"?"selected":""}>Izi 9mm</option>
              <option value="izi_isla" ${ent.weaponModel==="izi_isla"?"selected":""}>Izi Isla</option>
              <option value="mp5" ${ent.weaponModel==="mp5"?"selected":""}>5mp</option>
              <option value="oscorpion" ${ent.weaponModel==="oscorpion"?"selected":""}>Oscorpion</option>
            </optgroup>
            <optgroup label="Shotguns (Escopetas)">
              <option value="cano_serrado" ${ent.weaponModel==="cano_serrado"?"selected":""}>Cano Serrado</option>
              <option value="pass_12mm" ${ent.weaponModel==="pass_12mm"?"selected":""}>Pass 12mm</option>
              <option value="shotgun_24mm" ${ent.weaponModel==="shotgun_24mm"?"selected":""}>24mm</option>
              <option value="super_calibre_12mm" ${ent.weaponModel==="super_calibre_12mm"?"selected":""}>Super Calibre 12mm</option>
              <option value="striking_shotgun" ${ent.weaponModel==="striking_shotgun"?"selected":""}>StriKing Shotgun</option>
            </optgroup>
          </select>
        </div>
        <div class="prop-row"><label>Weapon Mode</label>
          <select onchange="BB.updateProp('weaponMode', this.value);BB.renderInspector();">
            <option value="pickup" ${(ent.weaponMode||"pickup")==="pickup"?"selected":""}>Equipable Pickup (Player pega + Mira Mouse/Touch)</option>
            <option value="turret_aim" ${ent.weaponMode==="turret_aim"?"selected":""}>Mouse / Touch Aim Turret (Atira onde clicar/tocar)</option>
            <option value="turret_right" ${ent.weaponMode==="turret_right"?"selected":""}>Auto Turret → (Atira Direita)</option>
            <option value="turret_left" ${ent.weaponMode==="turret_left"?"selected":""}>Auto Turret ← (Atira Esquerda)</option>
            <option value="turret_up" ${ent.weaponMode==="turret_up"?"selected":""}>Auto Turret ↑ (Atira Cima)</option>
            <option value="turret_down" ${ent.weaponMode==="turret_down"?"selected":""}>Auto Turret ↓ (Atira Baixo)</option>
          </select>
        </div>
        <div class="check-row"><label>Show Crosshair (Mira Visível)</label><input type="checkbox" ${ent.showAimCrosshair !== false ? "checked" : ""} onchange="BB.updateProp('showAimCrosshair', this.checked)"></div>
        <div class="check-row"><label>Enemies Can Pickup (Inimigos pegam)</label><input type="checkbox" ${ent.enemyCanPickupWeapon !== false ? "checked" : ""} onchange="BB.updateProp('enemyCanPickupWeapon', this.checked)"></div>
        <div class="prop-row"><label>Ammo Count (0 = Infinito)</label><input type="number" min="0" max="999" value="${ent.weaponAmmo !== undefined ? ent.weaponAmmo : 24}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('weaponAmmo', Math.max(0, parseInt(this.value,10)))"></div>
        <div class="prop-row"><label>Fire Rate (Frames)</label><input type="number" min="4" max="240" value="${ent.weaponFireRate || 18}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('weaponFireRate', Math.max(4, parseInt(this.value,10)))"></div>
        <div class="prop-row"><label>Pellets (Tiros / Disparo)</label><input type="number" min="1" max="10" value="${ent.weaponPellets || 1}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('weaponPellets', Math.max(1, parseInt(this.value,10)))"></div>
        <div class="prop-row"><label>Bullet Speed</label><input type="number" step="0.5" min="2" max="25" value="${ent.bulletSpeed || 12}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('bulletSpeed', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Bullet Color</label><input type="color" value="${ent.bulletColor || "#ffd166"}" oninput="BB.updateProp('bulletColor', this.value)"></div>
        <div class="prop-row"><label>Bullet Size (W/H)</label>
          <div class="prop-row-2">
            <input type="number" min="4" max="200" value="${ent.bulletW || 14}" oninput="if(this.value!=='')BB.updateProp('bulletW', Math.max(4, parseInt(this.value,10)||14))">
            <input type="number" min="4" max="200" value="${ent.bulletH || 10}" oninput="if(this.value!=='')BB.updateProp('bulletH', Math.max(4, parseInt(this.value,10)||10))">
          </div>
        </div>
        <div style="margin-top:6px;margin-bottom:6px;">
          ${ent.bulletSprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;background:#111 url('${ent.bulletSprite}') center/contain no-repeat;"></div>` : ""}
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🖼 ${ent.bulletSprite ? "Trocar Imagem da Bala" : "Escolher Imagem da Bala (.PNG)"}
            <input type="file" accept="image/png,image/gif,image/webp,image/*" hidden onchange="BB.importBulletSprite(event)">
          </label>
          ${ent.bulletSprite ? `<button class="btn-edit-box" style="margin-top:4px;" onclick="BB.updateProp('bulletSprite', null);BB.renderInspector();">✕ Remover Imagem da Bala</button>` : ""}
        </div>
        <div class="prop-row"><label>Bullet Spawn (X / Y)</label>
          <div class="prop-row-2">
            <input type="number" step="1" value="${ent.bulletOffsetX !== undefined ? ent.bulletOffsetX : 18}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('bulletOffsetX', Number(this.value))">
            <input type="number" step="1" value="${ent.bulletOffsetY !== undefined ? ent.bulletOffsetY : 0}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('bulletOffsetY', Number(this.value))">
          </div>
        </div>
      </div>` : ""}

      ${(ent.type === "enemy_robo" || ent.isRivalRobo) ? `
      <div class="prop-group">
        <h4>🤖 Enemy Robô (IA Caçador &amp; Combate)</h4>
        <div class="prop-row">
          <label>Nível IA (<span id="lbl-robo-ai">${(ent.roboAiLevel ?? 3) == 1 ? "Fácil" : ((ent.roboAiLevel ?? 3) == 2 ? "Normal" : "Difícil")}</span>)</label>
          <input type="range" step="1" min="1" max="3" value="${ent.roboAiLevel ?? 3}" oninput="const v=parseInt(this.value,10)||3;document.getElementById('lbl-robo-ai').textContent=(v===1?'Fácil':(v===2?'Normal':'Difícil'));BB.updateProp('roboAiLevel', v)">
        </div>
        <div class="prop-row"><label>Velocidade / Aceleração</label><input type="number" step="0.05" min="0.2" max="2.5" value="${ent.roboAccel ?? 0.85}" oninput="BB.updateProp('roboAccel', parseFloat(this.value)||0.85)"></div>
        <div class="check-row"><label>Coletar Moedas no Mapa</label><input type="checkbox" ${ent.roboCollectCoins !== false ? "checked" : ""} onchange="BB.updateProp('roboCollectCoins', this.checked)"></div>
        <div class="check-row"><label>Pegar Munição (Ammo Box)</label><input type="checkbox" ${ent.roboCollectAmmo !== false ? "checked" : ""} onchange="BB.updateProp('roboCollectAmmo', this.checked)"></div>
        <div class="check-row"><label>Toque Mortal (Mata Player em vez de Knockback)</label><input type="checkbox" ${ent.roboLethalTouch ? "checked" : ""} onchange="BB.updateProp('roboLethalTouch', this.checked)"></div>
        <div class="check-row"><label>Shoots Back (Atira de volta)</label><input type="checkbox" ${ent.shootsBack ? "checked" : ""} onchange="BB.updateProp('shootsBack', this.checked);BB.renderInspector();BB.draw();"></div>
        <div class="prop-row"><label>Fire Rate (Frames)</label><input type="number" min="15" max="300" value="${ent.shootInterval || 110}" onchange="BB.updateProp('shootInterval', parseInt(this.value)||110)"></div>
        <div class="prop-row"><label>Bullet Spawn (Frente/Trás X)</label><input type="number" step="2" value="${ent.bulletOffsetX ?? 20}" oninput="BB.updateProp('bulletOffsetX', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Spawn (Cima/Baixo Y)</label><input type="number" step="2" value="${ent.bulletOffsetY ?? 0}" oninput="BB.updateProp('bulletOffsetY', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Speed</label><input type="number" step="0.5" min="1" max="25" value="${ent.bulletSpeed || 10}" onchange="BB.updateProp('bulletSpeed', parseFloat(this.value)||10)"></div>
        <div class="prop-row"><label>Bullet Color</label><input type="color" value="${ent.bulletColor || "#ff4757"}" onchange="BB.updateProp('bulletColor', this.value)"></div>
        <div class="prop-row"><label>Bullet Size (W/H)</label>
          <div class="prop-row-2">
            <input type="number" min="4" max="200" value="${ent.bulletW || 12}" oninput="if(this.value!=='')BB.updateProp('bulletW', Math.max(4, parseInt(this.value,10)||12))">
            <input type="number" min="4" max="200" value="${ent.bulletH || 8}" oninput="if(this.value!=='')BB.updateProp('bulletH', Math.max(4, parseInt(this.value,10)||8))">
          </div>
        </div>
        <div style="margin-top:6px;">
          ${ent.bulletSprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;background:#111 url('${ent.bulletSprite}') center/contain no-repeat;"></div>` : ""}
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🖼 ${ent.bulletSprite ? "Trocar Imagem da Bala" : "Escolher Imagem da Bala (.PNG)"}
            <input type="file" accept="image/png,image/gif,image/webp,image/*" hidden onchange="BB.importBulletSprite(event)">
          </label>
          ${ent.bulletSprite ? `<button class="btn-edit-box" style="margin-top:4px;" onclick="BB.updateProp('bulletSprite', null);BB.renderInspector();">✕ Remover Imagem da Bala</button>` : ""}
        </div>
      </div>` : ""}

      ${(ent.type === "orbit_planet" || ent.isPlanet) ? `
      <div class="prop-group">
        <h4>Orbit Planet (Esfera Gravitacional)</h4>
        <div class="check-row"><label>Orbit Active (Player gira ao redor)</label><input type="checkbox" ${ent.orbitActive !== false ? "checked" : ""} onchange="BB.updateProp('orbitActive', this.checked)"></div>
        <div class="prop-row"><label>Planet Radius (px)</label><input type="number" min="40" max="350" value="${ent.planetR || Math.round(ent.w / 2)}" oninput="const r=Math.max(40,parseInt(this.value,10)||115);BB.updateProp('planetR', r);BB.updateProp('w', r*2);BB.updateProp('h', r*2);"></div>
        <div class="prop-row"><label>Orbit Speed</label><input type="number" step="0.005" min="-0.15" max="0.15" value="${ent.orbitSpeed ?? 0.032}" oninput="BB.updateProp('orbitSpeed', parseFloat(this.value)||0.032)"></div>
      </div>` : ""}

      ${(ent.type === "basketball" || ent.isHoop) ? `
      <div class="prop-group">
        <h4>Basketball Hoop (Cesta)</h4>
        <div class="prop-row"><label>Move Speed (Vel Y)</label><input type="number" step="0.2" min="0" max="15" value="${ent.velY ?? 1.2}" oninput="BB.updateProp('velY', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Move Range (px)</label><input type="number" min="10" max="300" value="${ent.hoopRange || 80}" oninput="BB.updateProp('hoopRange', Math.max(10, parseInt(this.value,10)||80))"></div>
        <div class="prop-row"><label>Points per Basket</label><input type="number" min="1" max="500" value="${ent.points || 25}" oninput="BB.updateProp('points', Math.max(1, parseInt(this.value,10)||25))"></div>
      </div>` : ""}

      ${(ent.type === "rush_ball" || ent.isLockBracket) ? `
      <div class="prop-group">
        <h4>Rush Ball (Garra de Encaixe)</h4>
        <div class="prop-row"><label>Move Speed (Vel X)</label><input type="number" step="0.2" min="0" max="20" value="${ent.velX ?? 3.4}" oninput="BB.updateProp('velX', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Move Range (px)</label><input type="number" min="20" max="400" value="${ent.lockRange || 140}" oninput="BB.updateProp('lockRange', Math.max(20, parseInt(this.value,10)||140))"></div>
        <div class="prop-row"><label>Points per Lock</label><input type="number" min="1" max="100" value="${ent.points || 1}" oninput="BB.updateProp('points', Math.max(1, parseInt(this.value,10)||1))"></div>
      </div>` : ""}

      ${(ent.type === "pop_lock" || ent.isPopLock) ? `
      <div class="prop-group">
        <h4>Lock Star (Círculo Giratório)</h4>
        <div class="prop-row"><label>Spin Direction</label>
          <select onchange="BB.updateProp('lockDir', parseInt(this.value,10))">
            <option value="1" ${(ent.lockDir||1)===1?"selected":""}>Horário (CW)</option>
            <option value="-1" ${ent.lockDir===-1?"selected":""}>Anti-Horário (CCW)</option>
          </select>
        </div>
        <div class="prop-row"><label>Points per Hit</label><input type="number" min="1" max="100" value="${ent.points || 1}" oninput="BB.updateProp('points', Math.max(1, parseInt(this.value,10)||1))"></div>
      </div>` : ""}

      ${ent.type === "ammo_box" ? `
      <div class="prop-group">
        <h4>Ammo Box (Caixa de Munição)</h4>
        <div class="prop-row"><label>Ammo Refill (+Balas)</label><input type="number" min="1" max="500" value="${ent.ammoAmount || 24}" oninput="if(this.value!==''&&!isNaN(Number(this.value)))BB.updateProp('ammoAmount', Math.max(1, parseInt(this.value,10)))"></div>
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
          <select onchange="BB.updateProp('powerType', this.value);BB.renderInspector();BB.draw();">
            <option value="triple_shot" ${ent.powerType==="triple_shot"?"selected":""}>Triple Shot (Tiro Triplo)</option>
            <option value="double_jump" ${ent.powerType==="double_jump"?"selected":""}>Double Jump (Pulo Duplo)</option>
            <option value="invincible" ${ent.powerType==="invincible"?"selected":""}>Invincibility (Escudo)</option>
            <option value="magnet_coin" ${ent.powerType==="magnet_coin"?"selected":""}>Magnet Coin (Ímã de Moedas)</option>
          </select>
        </div>
        ${ent.powerType === "magnet_coin" ? `
        <div class="prop-row"><label>Magnet Radius</label><input type="number" min="60" max="600" value="${ent.magnetRadius || 240}" onchange="BB.updateProp('magnetRadius', parseInt(this.value)||240)"></div>
        <div class="prop-row"><label>Pull Speed</label><input type="number" step="0.5" min="2" max="20" value="${ent.magnetSpeed || 8.5}" onchange="BB.updateProp('magnetSpeed', parseFloat(this.value)||8.5)"></div>
        ` : ""}
      </div>` : ""}

      ${ent.type === "menu_jump" ? `
      <div class="prop-group">
        <h4>Menu Jump (Manual Buildbox 2 p.43)</h4>
        <div class="prop-row"><label>Function</label>
          <select onchange="BB.updateProp('menuJumpFunction', this.value)">
            <option value="default" ${(ent.menuJumpFunction||"default")==="default"?"selected":""}>Default</option>
            <option value="keep_scores" ${ent.menuJumpFunction==="keep_scores"?"selected":""}>Keep Scores at Start</option>
            <option value="start_checkpoint" ${ent.menuJumpFunction==="start_checkpoint"?"selected":""}>Start Checkpoint</option>
          </select>
        </div>
        <div class="check-row"><label>Pause Current World</label><input type="checkbox" ${ent.pauseCurrentWorld ? "checked" : ""} onchange="BB.updateProp('pauseCurrentWorld', this.checked)"></div>
        <div class="prop-row"><label>Target UI / World</label>
          <select onchange="BB.updateProp('menuJumpTargetNodeId', this.value)">
            <option value="">-- Conectar no Mind Map --</option>
            ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
              <option value="${n.id}" ${ent.menuJumpTargetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
            `).join("")}
          </select>
        </div>
      </div>` : ""}

      ${ent.type === "portal" ? `
      <div class="prop-group">
        <h4>Portal Destination (Saída da Fase)</h4>
        <div class="prop-row"><label>Action (Destino)</label>
          <select onchange="BB.updateProp('portalAction', this.value);BB.renderInspector();">
            <option value="next_scene" ${(ent.portalAction||"next_scene")==="next_scene"?"selected":""}>Next Scene (Próxima Cena)</option>
            <option value="mindmap_node" ${ent.portalAction==="mindmap_node"?"selected":""}>Go To UI / New World (Mind Map)</option>
            <option value="win" ${ent.portalAction==="win"?"selected":""}>Level Complete (Tela de Vitória)</option>
          </select>
        </div>
        ${ent.portalAction === "mindmap_node" ? `
        <div class="prop-row"><label>Target UI / World</label>
          <select onchange="BB.updateProp('portalTargetNodeId', this.value)">
            <option value="">-- Selecione UI ou Mundo --</option>
            ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
              <option value="${n.id}" ${ent.portalTargetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
            `).join("")}
          </select>
        </div>` : ""}
      </div>` : ""}

      ${ent.type === "coin_observer" ? `
      <div class="prop-group">
        <h4>Coin Event Observer (Quando Moedas = 0)</h4>
        <div class="prop-row"><label>Action (Destino)</label>
          <select onchange="BB.updateProp('coinAction', this.value);BB.renderInspector();">
            <option value="next_scene" ${(ent.coinAction||"next_scene")==="next_scene"?"selected":""}>Next Scene (Próxima Cena)</option>
            <option value="mindmap_node" ${ent.coinAction==="mindmap_node"?"selected":""}>Go To UI / New World (Mind Map)</option>
            <option value="win" ${ent.coinAction==="win"?"selected":""}>Level Complete (Tela de Vitória)</option>
          </select>
        </div>
        ${ent.coinAction === "mindmap_node" ? `
        <div class="prop-row"><label>Target UI / World</label>
          <select onchange="BB.updateProp('coinTargetNodeId', this.value)">
            <option value="">-- Selecione UI ou Mundo --</option>
            ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
              <option value="${n.id}" ${ent.coinTargetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
            `).join("")}
          </select>
        </div>` : ""}
        <div class="check-row"><label>Show Coins Counter in HUD</label><input type="checkbox" ${ent.coinShowHud !== false ? "checked" : ""} onchange="BB.updateProp('coinShowHud', this.checked)"></div>
        <div class="prop-row"><label>Delay (Frames antes de mudar)</label><input type="number" min="0" max="180" value="${ent.coinDelayFrames ?? 18}" onchange="BB.updateProp('coinDelayFrames', Math.max(0, parseInt(this.value)||0))"></div>
      </div>` : ""}

      ${ent.type === "enemy_observer" ? `
      <div class="prop-group">
        <h4>Enemy Event Observer (Quando Enemies = 0)</h4>
        <div class="prop-row"><label>Action (Destino)</label>
          <select onchange="BB.updateProp('enemyAction', this.value);BB.renderInspector();">
            <option value="next_scene" ${(ent.enemyAction||"next_scene")==="next_scene"?"selected":""}>Next Scene (Próxima Cena)</option>
            <option value="mindmap_node" ${ent.enemyAction==="mindmap_node"?"selected":""}>Go To UI / New World (Mind Map)</option>
            <option value="win" ${ent.enemyAction==="win"?"selected":""}>Level Complete (Tela de Vitória)</option>
          </select>
        </div>
        ${ent.enemyAction === "mindmap_node" ? `
        <div class="prop-row"><label>Target UI / World</label>
          <select onchange="BB.updateProp('enemyTargetNodeId', this.value)">
            <option value="">-- Selecione UI ou Mundo --</option>
            ${(BB.project.mindMapNodes || []).filter(n => n.id !== "start").map(n => `
              <option value="${n.id}" ${ent.enemyTargetNodeId === n.id ? "selected" : ""}>${n.title} (${n.type.toUpperCase()})</option>
            `).join("")}
          </select>
        </div>` : ""}
        <div class="check-row"><label>Show Enemies Counter in HUD</label><input type="checkbox" ${ent.enemyShowHud !== false ? "checked" : ""} onchange="BB.updateProp('enemyShowHud', this.checked)"></div>
        <div class="prop-row"><label>Delay (Frames antes de mudar)</label><input type="number" min="0" max="180" value="${ent.enemyDelayFrames ?? 18}" onchange="BB.updateProp('enemyDelayFrames', Math.max(0, parseInt(this.value)||0))"></div>
      </div>` : ""}

      ${ent.type === "particle_emitter" ? `
      <div class="prop-group">
        <h4>Particle Emitter</h4>
        <div class="prop-row"><label>Rate (Frames)</label><input type="number" min="1" max="60" value="${ent.emitRate || 4}" onchange="BB.updateProp('emitRate', Math.max(1, parseInt(this.value)||4))"></div>
        <div class="prop-row"><label>Speed</label><input type="number" step="0.5" min="0.5" max="15" value="${ent.emitSpeed || 3.5}" onchange="BB.updateProp('emitSpeed', parseFloat(this.value)||3.5)"></div>
        <div class="prop-row"><label>Size (px)</label><input type="number" min="1" max="20" value="${ent.emitSize || 4}" onchange="BB.updateProp('emitSize', parseInt(this.value)||4)"></div>
        <div class="prop-row"><label>Spread (0-360°)</label><input type="number" min="10" max="360" value="${ent.emitSpread || 360}" onchange="BB.updateProp('emitSpread', parseInt(this.value)||360)"></div>
      </div>` : ""}

      ${(ent.type === "gravity_portal" || ent.isGravPortal) ? `
      <div class="prop-group">
        <h4>Gravity Portal Logic</h4>
        <div class="prop-row"><label>Gravity Mode</label>
          <select onchange="BB.updateProp('gravPortalMode', this.value)">
            <option value="flip" ${(ent.gravPortalMode||"flip")==="flip"?"selected":""}>Invert / Flip (Inverter Gravidade)</option>
            <option value="up" ${ent.gravPortalMode==="up"?"selected":""}>Gravity Up ↑ (Jogar para o Teto)</option>
            <option value="down" ${ent.gravPortalMode==="down"?"selected":""}>Gravity Down ↓ (Jogar para o Chão)</option>
          </select>
        </div>
        <div class="check-row"><label>Single Trigger (Ativar 1x por passagem)</label><input type="checkbox" ${ent.gravPortalOnce !== false ? "checked" : ""} onchange="BB.updateProp('gravPortalOnce', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "teleporter" ? `
      <div class="prop-group">
        <h4>Teleporter Logic</h4>
        <div class="prop-row"><label>Channel ID</label><input type="number" min="1" max="99" value="${ent.tpChannel || 1}" onchange="BB.updateProp('tpChannel', parseInt(this.value)||1)"></div>
        <div class="prop-row"><label>Mode</label>
          <select onchange="BB.updateProp('tpRole', this.value)">
            <option value="both" ${(ent.tpRole||"both")==="both"?"selected":""}>Two-Way (Ida e Volta)</option>
            <option value="in" ${ent.tpRole==="in"?"selected":""}>Entry Only (Só Entrada)</option>
            <option value="out" ${ent.tpRole==="out"?"selected":""}>Exit Only (Só Saída)</option>
          </select>
        </div>
        <div class="check-row"><label>Teleport Enemies (Inimigos)</label><input type="checkbox" ${ent.tpAffectEnemies !== false ? "checked" : ""} onchange="BB.updateProp('tpAffectEnemies', this.checked)"></div>
        <div class="check-row"><label>Teleport Bullets (Projéteis/Balas)</label><input type="checkbox" ${ent.tpAffectBullets !== false ? "checked" : ""} onchange="BB.updateProp('tpAffectBullets', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "light" ? `
      <div class="prop-group">
        <h4>Light Properties</h4>
        <div class="prop-row"><label>Radius</label><input type="number" min="30" max="600" value="${ent.lightRadius || 210}" onchange="BB.updateProp('lightRadius', parseInt(this.value)||210)"></div>
        <div class="check-row"><label>Cast Shadow</label><input type="checkbox" ${ent.castShadow ? "checked" : ""} onchange="BB.updateProp('castShadow', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "trail" ? `
      <div class="prop-group">
        <h4>Trail Properties</h4>
        <div class="prop-row"><label>Follow Target</label>
          <select onchange="BB.updateProp('trailTarget', this.value)">
            <option value="character" ${(ent.trailTarget||"character")==="character"?"selected":""}>Character (Player)</option>
            <option value="enemy" ${ent.trailTarget==="enemy"?"selected":""}>Enemies</option>
            <option value="static" ${ent.trailTarget==="static"?"selected":""}>Fixed Position</option>
          </select>
        </div>
        <div class="prop-row"><label>Length</label><input type="number" min="5" max="80" value="${ent.trailLength || 26}" onchange="BB.updateProp('trailLength', parseInt(this.value)||26)"></div>
        <div class="prop-row"><label>Start Width</label><input type="number" min="2" max="60" value="${ent.trailWidth || 16}" onchange="BB.updateProp('trailWidth', parseInt(this.value)||16)"></div>
      </div>` : ""}

      ${ent.type === "flag" ? `
      <div class="prop-group">
        <h4>Flag Wave Properties</h4>
        <div class="prop-row"><label>Wind Speed</label><input type="number" min="1" max="15" value="${ent.flagSpeed || 4}" onchange="BB.updateProp('flagSpeed', parseFloat(this.value)||4)"></div>
        <div class="prop-row"><label>Wave Amplitude</label><input type="number" min="1" max="25" value="${ent.flagAmp || 6}" onchange="BB.updateProp('flagAmp', parseFloat(this.value)||6)"></div>
      </div>` : ""}

      ${ent.type === "mirror" ? `
      <div class="prop-group">
        <h4>Mirror Reflection</h4>
        <div class="prop-row"><label>Reflect Range</label><input type="number" min="20" max="200" value="${ent.mirrorReflectH || 55}" onchange="BB.updateProp('mirrorReflectH', parseInt(this.value)||55)"></div>
        <div class="check-row"><label>Water Ripple (Ondulação)</label><input type="checkbox" ${ent.mirrorWave !== false ? "checked" : ""} onchange="BB.updateProp('mirrorWave', this.checked)"></div>
      </div>` : ""}

      ${ent.type === "path" ? `
      <div class="prop-group">
        <h4>Properties</h4>
        <div class="prop-row"><label>Search Radius</label><input type="number" min="20" max="400" value="${ent.pathSearchRadius || 65}" onchange="BB.updateProp('pathSearchRadius', parseInt(this.value)||65)"></div>
        <div class="prop-row"><label>Speed</label><input type="number" step="0.5" min="1" max="50" value="${ent.pathSpeed || 5}" onchange="BB.updateProp('pathSpeed', parseFloat(this.value)||5)"></div>
        <div class="prop-row"><label>Attraction Force</label><input type="number" min="1" max="100" value="${ent.pathAttraction || 50}" onchange="BB.updateProp('pathAttraction', parseFloat(this.value)||50)"></div>
        <div class="check-row"><label>Keep Velocity</label><input type="checkbox" ${ent.pathKeepVelocity !== false ? "checked" : ""} onchange="BB.updateProp('pathKeepVelocity', this.checked)"></div>
        <div class="check-row"><label>Image Direction</label><input type="checkbox" ${ent.pathImageDir ? "checked" : ""} onchange="BB.updateProp('pathImageDir', this.checked)"></div>
        <div class="prop-row"><label>Play Mode</label>
          <select onchange="BB.updateProp('pathPlayMode', this.value)">
            <option value="single" ${(ent.pathPlayMode||"single")==="single"?"selected":""}>Single</option>
            <option value="loop" ${ent.pathPlayMode==="loop"?"selected":""}>Loop</option>
            <option value="pingpong" ${ent.pathPlayMode==="pingpong"?"selected":""}>Ping Pong</option>
          </select>
        </div>
        <div class="prop-row"><label>Affected Asset</label>
          <select onchange="BB.updateProp('pathTarget', this.value)">
            <option value="all" ${(ent.pathTarget||"all")==="all"?"selected":""}>All</option>
            <option value="character" ${ent.pathTarget==="character"?"selected":""}>Characters</option>
            <option value="enemy" ${ent.pathTarget==="enemy"?"selected":""}>Assets</option>
          </select>
        </div>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button class="btn-edit-box" onclick="BB.addPathNode()">+ Add Point</button>
          <button class="btn-edit-box" onclick="BB.removePathNode()">- Remove Point</button>
        </div>
      </div>` : ""}

      ${ent.type === "character" ? `
      <div class="prop-group">
        <h4>Character Gameplay &amp; Shoot</h4>
        <div class="check-row"><label>Disable Shooting (Desabilitar Tiro)</label><input type="checkbox" ${ent.disableShoot ? "checked" : ""} onchange="BB.updateProp('disableShoot', this.checked)"></div>
        <div class="prop-row"><label>Move Speed</label><input type="number" step="0.5" value="${ent.moveSpeed}" onchange="BB.updateProp('moveSpeed', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Jump Force</label><input type="number" step="0.5" value="${ent.jumpForce}" onchange="BB.updateProp('jumpForce', parseFloat(this.value))"></div>
        <div class="prop-row"><label>Jump Counter</label><input type="number" min="1" max="10" value="${ent.jumpCount || 1}" oninput="BB.updateProp('jumpCount', Math.max(1, parseInt(this.value)||1))" onchange="BB.updateProp('jumpCount', Math.max(1, parseInt(this.value)||1))"></div>
        <div class="prop-row"><label>Bullet Spawn (Frente/Trás X)</label><input type="number" step="2" value="${ent.bulletOffsetX ?? 26}" oninput="BB.updateProp('bulletOffsetX', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Spawn (Cima/Baixo Y)</label><input type="number" step="2" value="${ent.bulletOffsetY ?? 0}" oninput="BB.updateProp('bulletOffsetY', parseFloat(this.value)||0)"></div>
        <div class="prop-row"><label>Bullet Speed</label><input type="number" step="0.5" min="2" max="25" value="${ent.bulletSpeed || 10}" onchange="BB.updateProp('bulletSpeed', parseFloat(this.value)||10)"></div>
        <div class="prop-row"><label>Bullet Color</label><input type="color" value="${ent.bulletColor || "#ff6b00"}" onchange="BB.updateProp('bulletColor', this.value)"></div>
        <div class="prop-row"><label>Bullet Size (W/H)</label>
          <div class="prop-row-2">
            <input type="number" min="4" max="120" value="${ent.bulletW || 14}" onchange="BB.updateProp('bulletW', Math.max(4, parseInt(this.value)||14))">
            <input type="number" min="4" max="120" value="${ent.bulletH || 10}" onchange="BB.updateProp('bulletH', Math.max(4, parseInt(this.value)||10))">
          </div>
        </div>
        <div style="margin-top:6px;">
          ${ent.bulletSprite ? `<div style="height:36px;margin-bottom:5px;border:1px solid #444;background:#111 url('${ent.bulletSprite}') center/contain no-repeat;"></div>` : ""}
          <label class="file-btn" style="padding:5px;font-size:11px;display:block;">
            🖼 ${ent.bulletSprite ? "Trocar Imagem da Bala" : "Escolher Imagem da Bala (.PNG)"}
            <input type="file" accept="image/png,image/gif,image/webp,image/*" hidden onchange="BB.importBulletSprite(event)">
          </label>
          ${ent.bulletSprite ? `<button class="btn-edit-box" style="margin-top:4px;" onclick="BB.updateProp('bulletSprite', null);BB.renderInspector();">✕ Remover Imagem da Bala</button>` : ""}
        </div>
      </div>
      ${BB.renderCharacterComponents(ent)}` : ""}

      ${ent.parentId ? `
      <div class="prop-group">
        <h4>Parent Connection</h4>
        <div class="prop-row"><label>Linked To</label><span style="color:#f39c12;font-weight:bold;">${(sc.entities.find(p => p.id === ent.parentId) || {}).name || ent.parentId}</span></div>
        <button class="btn-edit-box" onclick="BB.updateProp('parentId', null)">✕ Unlink Object</button>
      </div>` : ""}

      <div class="prop-group" style="border:none;">
        <button class="btn-delete-obj" onclick="BB.deleteSelected()">🗑 Delete Object</button>
      </div>
    `;
  },
  updateUIProp(key, val) {
    const list = this.getCurrentUIList();
    const targets = this.selectedUIIds && this.selectedUIIds.length
      ? list.filter(item => this.selectedUIIds.includes(item.id))
      : (this.getSelectedUI() ? [this.getSelectedUI()] : []);
    if (!targets.length) return;
    this.saveHistory();
    targets.forEach(item => { item[key] = val; });
    this.renderOutliner();
    this.draw();
  },

  linkUIButtonTarget(btnId, targetNodeId) {
    const u = this.getSelectedUI();
    if (!u) return;
    this.saveHistory();
    u.targetNodeId = targetNodeId || null;
    const ownerNodeId = this.uiScreen === "world_ui" ? "ui_game" : this.uiScreen;
    const ownerNode = (this.project.mindMapNodes || []).find(n => n.id === ownerNodeId);
    if (ownerNode && targetNodeId && !ownerNode.outputs.includes(targetNodeId)) {
      ownerNode.outputs.push(targetNodeId);
    }
    this.draw();
  },

  getNodeNavButtons(nodeId) {
    const screenKey = nodeId === "ui_game" ? "world_ui" : nodeId;
    const list = (this.project.uiScreens && this.project.uiScreens[screenKey]) || [];
    return list.filter(u => ["default", "start", "pause", "start_checkpoint"].includes(u.action));
  },

  importUIMedia(e, mediaKind) {
    const file = e.target.files[0];
    const u = this.getSelectedUI();
    if (!file || !u) return;
    const reader = new FileReader();
    reader.onload = ev => {
      this.saveHistory();
      if (mediaKind === "image") {
        u.sprite = ev.target.result;
        u._img = null;
        u._src = null;
      } else if (mediaKind === "audio") {
        u.audioSrc = ev.target.result;
        u.audioName = file.name;
        u.text = "🔊 " + file.name.slice(0, 14);
      }
      this.renderOutliner();
      this.renderInspector();
      this.draw();
    };
    reader.readAsDataURL(file);
  },

  testUISound() {
    const u = this.getSelectedUI();
    if (!u || !u.audioSrc) return;
    if (this._previewAudio) {
      this._previewAudio.pause();
      this._previewAudio = null;
    }
    const aud = new Audio(u.audioSrc);
    aud.loop = Boolean(u.audioLoop);
    aud.volume = u.audioVol !== undefined ? Number(u.audioVol) : 0.85;
    aud.play().catch(() => {});
    this._previewAudio = aud;
  },

  importParallaxImg(e, idx) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { this.project.parallax[idx].sprite = ev.target.result; this.draw(); };
    reader.readAsDataURL(file);
  },

  importSceneAudio(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      this.saveHistory();
      const sc = this.getCurrentScene();
      sc.bgmAudio = ev.target.result;
      sc.bgmName = file.name;
      this.renderInspector();
    };
    reader.readAsDataURL(file);
  },

  clearSceneAudio() {
    this.saveHistory();
    const sc = this.getCurrentScene();
    sc.bgmAudio = null;
    sc.bgmName = null;
    this.renderInspector();
  },

  importStateAudio(e) {
    const file = e.target.files[0];
    const ent = this.getSelectedEntity();
    if (!file || !ent) return;
    const reader = new FileReader();
    reader.onload = ev => {
      this.saveHistory();
      if (!ent.animSounds) ent.animSounds = {};
      if (!ent.animSoundNames) ent.animSoundNames = {};
      ent.animSounds[this.currentAnimState] = ev.target.result;
      ent.animSoundNames[this.currentAnimState] = file.name;
      this.updateAnimPreview();
    };
    reader.readAsDataURL(file);
  },

  clearStateAudio() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    this.saveHistory();
    if (ent.animSounds) delete ent.animSounds[this.currentAnimState];
    if (ent.animSoundNames) delete ent.animSoundNames[this.currentAnimState];
    this.updateAnimPreview();
  },

  importBulletSprite(e) {
    const file = e.target.files[0];
    const ent = this.getSelectedEntity();
    if (!file || !ent) return;
    const reader = new FileReader();
    reader.onload = ev => {
      this.saveHistory();
      ent.bulletSprite = ev.target.result;
      this.renderInspector();
      this.draw();
    };
    reader.readAsDataURL(file);
  },

  updateSceneWidth(val) { this.saveHistory(); this.getCurrentScene().width = Math.max(800, val || 800); this.draw(); },
  updateProp(key, val) {
    const sc = this.getCurrentScene();
    const targets = this.selectedIds && this.selectedIds.length
      ? sc.entities.filter(e => this.selectedIds.includes(e.id))
      : (this.getSelectedEntity() ? [this.getSelectedEntity()] : []);
    if (!targets.length) return;
    this.saveHistory();
    targets.forEach((ent, idx) => {
      if (key === "name" && targets.length > 1) {
        ent[key] = `${val} ${idx + 1}`;
      } else {
        ent[key] = val;
      }
      if (key === "bulletColor") ent._customColor = true;
      if (key === "bulletOffsetX" || key === "bulletOffsetY") ent._customSpawn = true;
    });
    this.renderOutliner();
    this.draw();
  },

  weaponPresets: {
    glocker_g69:        { name: "Glocker G69",        w: 32, h: 20, rate: 18, spd: 12, pellets: 1, spread: 0.03, color: "#ffd166" },
    barrete_95:         { name: "Barrete 95",         w: 34, h: 20, rate: 16, spd: 13, pellets: 1, spread: 0.03, color: "#ffd166" },
    km_512:             { name: "KM-512",             w: 34, h: 20, rate: 17, spd: 12.5, pellets: 1, spread: 0.02, color: "#ffd166" },
    eagle_power:        { name: "Eagle Power",        w: 38, h: 22, rate: 26, spd: 15, pellets: 1, spread: 0.01, color: "#ff9f1c" },
    mass_46:            { name: ".46 Mass",           w: 36, h: 22, rate: 24, spd: 14.5, pellets: 1, spread: 0.02, color: "#ffbf69" },
    micro_izi:          { name: "Micro Izi",          w: 36, h: 26, rate: 7,  spd: 12, pellets: 1, spread: 0.14, color: "#00e5ff" },
    izi_9mm:            { name: "Izi 9mm",            w: 44, h: 26, rate: 8,  spd: 13, pellets: 1, spread: 0.11, color: "#00e5ff" },
    izi_isla:           { name: "Izi Isla",           w: 54, h: 26, rate: 8,  spd: 14, pellets: 1, spread: 0.08, color: "#00e5ff" },
    mp5:                { name: "5mp",                w: 48, h: 24, rate: 9,  spd: 14, pellets: 1, spread: 0.07, color: "#4cc9f0" },
    oscorpion:          { name: "Oscorpion",          w: 40, h: 26, rate: 7,  spd: 12.5, pellets: 1, spread: 0.12, color: "#4cc9f0" },
    cano_serrado:       { name: "Cano Serrado",       w: 50, h: 20, rate: 34, spd: 11, pellets: 5, spread: 0.32, color: "#ff5400" },
    pass_12mm:          { name: "Pass 12mm",          w: 52, h: 22, rate: 28, spd: 12.5, pellets: 5, spread: 0.24, color: "#ff5400" },
    shotgun_24mm:       { name: "24mm",               w: 60, h: 20, rate: 32, spd: 13.5, pellets: 6, spread: 0.22, color: "#ff6b00" },
    super_calibre_12mm: { name: "Super Calibre 12mm", w: 66, h: 22, rate: 30, spd: 14.5, pellets: 7, spread: 0.20, color: "#ff0055" },
    striking_shotgun:   { name: "StriKing Shotgun",   w: 50, h: 26, rate: 20, spd: 13, pellets: 5, spread: 0.25, color: "#ff6b00" }
  },

  applyWeaponPreset(modelKey) {
    const ent = this.getSelectedEntity();
    const cfg = this.weaponPresets[modelKey];
    if (!ent || !cfg) return;
    this.saveHistory();
    ent.weaponModel = modelKey;
    ent.name = cfg.name;
    ent.w = cfg.w;
    ent.h = cfg.h;
    ent.weaponFireRate = cfg.rate;
    ent.bulletSpeed = cfg.spd;
    ent.weaponPellets = cfg.pellets;
    ent.weaponSpread = cfg.spread;
    if (!ent._customColor) ent.bulletColor = cfg.color;
    if (!ent._customSpawn) ent.bulletOffsetX = Math.round(cfg.w * 0.55);
    this.renderOutliner();
    this.renderInspector();
    this.draw();
  },

  drawWeaponSprite(ctx, model, w, h) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#111";

    if (model === "barrete_95") {
      ctx.fillStyle = "#5c3317"; ctx.fillRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.52); ctx.strokeRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.52);
      ctx.fillStyle = "#2b2d30"; ctx.fillRect(-w * 0.44, -h * 0.36, w * 0.88, h * 0.34); ctx.strokeRect(-w * 0.44, -h * 0.36, w * 0.88, h * 0.34);
    } else if (model === "km_512") {
      ctx.fillStyle = "#222428"; ctx.fillRect(-w * 0.40, -h * 0.05, w * 0.24, h * 0.52); ctx.strokeRect(-w * 0.40, -h * 0.05, w * 0.24, h * 0.52);
      ctx.fillStyle = "#3a3d42"; ctx.fillRect(-w * 0.42, -h * 0.35, w * 0.55, h * 0.34); ctx.strokeRect(-w * 0.42, -h * 0.35, w * 0.55, h * 0.34);
      ctx.fillStyle = "#1c1e22"; ctx.fillRect(w * 0.13, -h * 0.30, w * 0.35, h * 0.20); ctx.strokeRect(w * 0.13, -h * 0.30, w * 0.35, h * 0.20);
    } else if (model === "eagle_power") {
      ctx.fillStyle = "#495057"; ctx.fillRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.54); ctx.strokeRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.54);
      ctx.fillStyle = "#adb5bd"; ctx.fillRect(-w * 0.45, -h * 0.38, w * 0.92, h * 0.36); ctx.strokeRect(-w * 0.45, -h * 0.38, w * 0.92, h * 0.36);
      ctx.fillStyle = "#212529"; ctx.fillRect(-w * 0.35, -h * 0.24, w * 0.72, h * 0.10);
    } else if (model === "mass_46") {
      ctx.fillStyle = "#e9ecef"; ctx.fillRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.54); ctx.strokeRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.54);
      ctx.fillStyle = "#343a40"; ctx.fillRect(-w * 0.38, h * 0.04, w * 0.16, h * 0.36);
      ctx.fillStyle = "#868e96"; ctx.fillRect(-w * 0.45, -h * 0.38, w * 0.90, h * 0.36); ctx.strokeRect(-w * 0.45, -h * 0.38, w * 0.90, h * 0.36);
    } else if (model === "micro_izi") {
      ctx.fillStyle = "#7c858e"; ctx.fillRect(-w * 0.36, -h * 0.36, w * 0.72, h * 0.38); ctx.strokeRect(-w * 0.36, -h * 0.36, w * 0.72, h * 0.38);
      ctx.fillStyle = "#5c636a"; ctx.fillRect(-w * 0.14, 0, w * 0.24, h * 0.32); ctx.strokeRect(-w * 0.14, 0, w * 0.24, h * 0.32);
      ctx.fillStyle = "#adb5bd"; ctx.fillRect(-w * 0.08, h * 0.32, w * 0.12, h * 0.24); ctx.strokeRect(-w * 0.08, h * 0.32, w * 0.12, h * 0.24);
      ctx.fillStyle = "#343a40"; ctx.fillRect(w * 0.36, -h * 0.24, w * 0.14, h * 0.16);
    } else if (model === "izi_9mm" || model === "izi_isla") {
      const hasStock = model === "izi_isla";
      if (hasStock) {
        ctx.strokeStyle = "#343a40"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-w * 0.24, -h * 0.24); ctx.lineTo(-w * 0.48, -h * 0.16); ctx.lineTo(-w * 0.48, h * 0.28); ctx.stroke();
        ctx.lineWidth = 1.5; ctx.strokeStyle = "#111";
      }
      ctx.fillStyle = "#3d4247"; ctx.fillRect(-w * 0.28, -h * 0.34, w * 0.62, h * 0.34); ctx.strokeRect(-w * 0.28, -h * 0.34, w * 0.62, h * 0.34);
      ctx.fillStyle = "#2b2f33"; ctx.fillRect(-w * 0.04, 0, w * 0.18, h * 0.30); ctx.strokeRect(-w * 0.04, 0, w * 0.18, h * 0.30);
      ctx.fillStyle = "#6c757d"; ctx.fillRect(0, h * 0.30, w * 0.10, h * 0.24); ctx.strokeRect(0, h * 0.30, w * 0.10, h * 0.24);
      ctx.fillStyle = "#1c1e21"; ctx.fillRect(w * 0.34, -h * 0.22, w * 0.16, h * 0.14);
    } else if (model === "mp5") {
      ctx.fillStyle = "#212529"; ctx.fillRect(-w * 0.46, -h * 0.26, w * 0.22, h * 0.30); ctx.strokeRect(-w * 0.46, -h * 0.26, w * 0.22, h * 0.30);
      ctx.fillStyle = "#343a40"; ctx.fillRect(-w * 0.26, -h * 0.32, w * 0.64, h * 0.30); ctx.strokeRect(-w * 0.26, -h * 0.32, w * 0.64, h * 0.30);
      ctx.fillStyle = "#1c1e21"; ctx.fillRect(-w * 0.18, -h * 0.02, w * 0.16, h * 0.42);
      ctx.fillRect(w * 0.02, -h * 0.02, w * 0.13, h * 0.48);
      ctx.fillRect(w * 0.38, -h * 0.22, w * 0.12, h * 0.14);
    } else if (model === "oscorpion") {
      ctx.fillStyle = "#495057"; ctx.fillRect(-w * 0.38, -h * 0.32, w * 0.66, h * 0.34); ctx.strokeRect(-w * 0.38, -h * 0.32, w * 0.66, h * 0.34);
      ctx.fillStyle = "#212529"; ctx.fillRect(-w * 0.34, h * 0.02, w * 0.14, h * 0.48);
      ctx.fillRect(-w * 0.05, h * 0.02, w * 0.18, h * 0.36);
      ctx.fillRect(w * 0.28, -h * 0.22, w * 0.18, h * 0.14);
    } else if (model === "cano_serrado") {
      ctx.fillStyle = "#6f3b18"; ctx.fillRect(-w * 0.48, -h * 0.06, w * 0.26, h * 0.44); ctx.strokeRect(-w * 0.48, -h * 0.06, w * 0.26, h * 0.44);
      ctx.fillStyle = "#343a40"; ctx.fillRect(-w * 0.26, -h * 0.30, w * 0.74, h * 0.26); ctx.strokeRect(-w * 0.26, -h * 0.30, w * 0.74, h * 0.26);
      ctx.fillStyle = "#7f4f24"; ctx.fillRect(w * 0.02, -h * 0.06, w * 0.28, h * 0.20); ctx.strokeRect(w * 0.02, -h * 0.06, w * 0.28, h * 0.20);
    } else if (model === "pass_12mm") {
      ctx.fillStyle = "#2b2d30"; ctx.fillRect(-w * 0.46, -h * 0.04, w * 0.22, h * 0.48); ctx.strokeRect(-w * 0.46, -h * 0.04, w * 0.22, h * 0.48);
      ctx.fillStyle = "#3d4247"; ctx.fillRect(-w * 0.36, -h * 0.36, w * 0.76, h * 0.34); ctx.strokeRect(-w * 0.36, -h * 0.36, w * 0.76, h * 0.34);
      ctx.fillStyle = "#1c1e21"; ctx.fillRect(w * 0.02, -h * 0.04, w * 0.34, h * 0.24);
      ctx.fillRect(w * 0.40, -h * 0.28, w * 0.10, h * 0.22);
    } else if (model === "shotgun_24mm" || model === "super_calibre_12mm") {
      ctx.fillStyle = "#212529"; ctx.fillRect(-w * 0.48, -h * 0.16, w * 0.30, h * 0.48); ctx.strokeRect(-w * 0.48, -h * 0.16, w * 0.30, h * 0.48);
      ctx.fillStyle = model === "shotgun_24mm" ? "#868e96" : "#2b2d30";
      ctx.fillRect(-w * 0.18, -h * 0.30, w * 0.66, h * 0.26); ctx.strokeRect(-w * 0.18, -h * 0.30, w * 0.66, h * 0.26);
      ctx.fillStyle = "#343a40"; ctx.fillRect(w * 0.08, -h * 0.06, w * 0.32, h * 0.22); ctx.strokeRect(w * 0.08, -h * 0.06, w * 0.32, h * 0.22);
    } else if (model === "striking_shotgun") {
      ctx.fillStyle = "#2b2d30"; ctx.fillRect(-w * 0.40, -h * 0.30, w * 0.76, h * 0.30); ctx.strokeRect(-w * 0.40, -h * 0.30, w * 0.76, h * 0.30);
      ctx.fillStyle = "#1c1e21"; ctx.fillRect(-w * 0.36, 0, w * 0.16, h * 0.44);
      ctx.fillRect(-w * 0.12, 0, w * 0.26, h * 0.48);
      ctx.fillRect(w * 0.22, 0, w * 0.12, h * 0.42);
      ctx.fillRect(w * 0.36, -h * 0.22, w * 0.14, h * 0.14);
    } else {
      // Glocker G69 (Padrão)
      ctx.fillStyle = "#212529"; ctx.fillRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.52); ctx.strokeRect(-w * 0.42, -h * 0.05, w * 0.26, h * 0.52);
      ctx.fillStyle = "#343a40"; ctx.fillRect(-w * 0.44, -h * 0.36, w * 0.88, h * 0.34); ctx.strokeRect(-w * 0.44, -h * 0.36, w * 0.88, h * 0.34);
    }
    ctx.restore();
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

    [...sc.entities].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)).forEach(ent => {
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
      } else if (ent.type === "powerup") {
        ctx.fillStyle = ent.powerType === "magnet_coin" ? "#ff2e63" : ent.color;
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(ent.powerType === "magnet_coin" ? "🧲" : "★", 0, 1);
        ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "character" || ent.type === "coin") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "enemy") {
        ctx.fillStyle = ent.color; ctx.beginPath(); ctx.moveTo(0, -ent.h / 2); ctx.lineTo(ent.w / 2, ent.h / 2); ctx.lineTo(-ent.w / 2, ent.h / 2); ctx.closePath(); ctx.fill();
      } else if (ent.type === "physics_object") {
        if (ent.isChainLink) {
          ctx.fillStyle = ent.color || "#ffffff";
          ctx.beginPath(); ctx.roundRect(-8, -13, 16, 26, 6); ctx.fill();
          ctx.fillStyle = "#1b75d1";
          ctx.beginPath(); ctx.roundRect(-3, -7, 6, 14, 3); ctx.fill();
        } else {
          ctx.fillStyle = ent.color;
          ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        }
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 + 2, -ent.h / 2 + 2, ent.w - 4, ent.h - 4);
        ctx.beginPath();
        ctx.moveTo(-ent.w / 2 + 3, -ent.h / 2 + 3);
        ctx.lineTo(ent.w / 2 - 3, ent.h / 2 - 3);
        ctx.stroke();
      } else if (ent.type === "weapon") {
        BB.drawWeaponSprite(ctx, ent.weaponModel || "glocker_g69", ent.w, ent.h);
      } else if (ent.type === "rush_ball" || ent.isLockBracket) {
        ctx.fillStyle = ent.color || "#ffffff";
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h * 0.45, 7); ctx.fill();
        ctx.beginPath(); ctx.roundRect(-ent.w / 2, -ent.h * 0.14, ent.w * 0.28, ent.h * 0.62, 7); ctx.fill();
        ctx.beginPath(); ctx.roundRect(ent.w * 0.22, -ent.h * 0.14, ent.w * 0.28, ent.h * 0.62, 7); ctx.fill();
      } else if (ent.type === "pop_lock" || ent.isPopLock) {
        ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 22;
        ctx.beginPath(); ctx.arc(0, 0, 105, 0, Math.PI * 2); ctx.stroke();
        const tx = Math.cos(ent.targetAngle || 0.6) * 105, ty = Math.sin(ent.targetAngle || 0.6) * 105;
        ctx.fillStyle = "#ffd60a";
        ctx.beginPath(); ctx.arc(tx, ty, 13, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.rotate(ent.lockAngle || -Math.PI / 2);
        ctx.fillStyle = ent.color || "#ffffff";
        ctx.beginPath(); ctx.roundRect(78, -5, 48, 10, 5); ctx.fill();
        ctx.restore();
      } else if (ent.type === "basketball" || ent.isHoop) {
        ctx.strokeStyle = ent.color || "#39ff14"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(0, 0, ent.w * 0.45, ent.h * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#00b4ff";
        for (let c2 = -2; c2 <= 2; c2++) { ctx.beginPath(); ctx.arc(c2 * 14, 14, 3.5, 0, Math.PI * 2); ctx.fill(); }
      } else if (ent.type === "enemy_robo" || ent.isRivalRobo) {
        ctx.fillStyle = ent.color || "#ff3b6b";
        ctx.beginPath(); ctx.arc(0, 0, ent.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#12151f";
        ctx.fillRect(3, -6, 6, 6);
        ctx.fillStyle = "#00e5ff";
        ctx.fillRect(-2, -ent.h / 2 - 6, 4, 6);
      } else if (ent.type === "orbit_planet" || ent.isPlanet) {
        const rad = ent.planetR || Math.min(ent.w, ent.h) / 2;
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.beginPath(); ctx.arc(0, 0, rad + 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ent.color || "#00f59b";
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(0, 0, rad + 16, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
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
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("💥", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "laser_beam") {
        const col = ent.color || "#00e5ff";
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath();
        if ((ent.laserStyle || "lightning") === "lightning") {
          const segs = Math.max(4, Math.floor(ent.w / 18));
          ctx.moveTo(-ent.w / 2, 0);
          for (let s = 1; s < segs; s++) {
            const lx = -ent.w / 2 + (ent.w / segs) * s;
            const ly = (s % 2 === 0 ? -1 : 1) * (ent.h * 0.35);
            ctx.lineTo(lx, ly);
          }
          ctx.lineTo(ent.w / 2, 0);
        } else {
          ctx.moveTo(-ent.w / 2, 0); ctx.lineTo(ent.w / 2, 0);
        }
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(-ent.w / 2, 0, 4, 0, Math.PI * 2); ctx.arc(ent.w / 2, 0, 4, 0, Math.PI * 2); ctx.fill();
      } else if (ent.type === "chain_cutter") {
        ctx.strokeStyle = ent.color || "#ff4757"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.setLineDash([]);
        ctx.fillStyle = ent.color || "#ff4757"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("✂", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "wind_zone") {
        const col = ent.color || "#74b9ff";
        ctx.fillStyle = col; ctx.globalAlpha = 0.16;
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.setLineDash([5, 4]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.setLineDash([]);
        ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🌀", 0, 0); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "checkpoint") {
        ctx.fillStyle = "#888"; ctx.fillRect(-3, -ent.h / 2, 4, ent.h);
        ctx.fillStyle = ent.color; ctx.fillRect(1, -ent.h / 2, ent.w - 4, 18);
      } else if (ent.type === "coin_observer") {
        ctx.strokeStyle = ent.color || "#f1c40f"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.setLineDash([]);
        ctx.fillStyle = "#f1c40f"; ctx.font = "bold 15px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🪙=0", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "enemy_observer") {
        ctx.strokeStyle = ent.color || "#e74c3c"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.setLineDash([]);
        ctx.fillStyle = "#e74c3c"; ctx.font = "bold 15px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("👾=0", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "particle_emitter") {
        ctx.strokeStyle = ent.color; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h); ctx.setLineDash([]);
        ctx.fillStyle = ent.color; ctx.font = "bold 16px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("✦", 0, 1); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
     } else if (ent.type === "menu_jump") {
        ctx.fillStyle = "rgba(46, 204, 113, 0.22)";
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        const r = Math.min(ent.w, ent.h) * 0.28;
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.4); ctx.lineTo(-r, -r); ctx.lineTo(-r * 0.4, -r);
        ctx.moveTo(r * 0.4, -r); ctx.lineTo(r, -r); ctx.lineTo(r, -r * 0.4);
        ctx.moveTo(-r, r * 0.4); ctx.lineTo(-r, r); ctx.lineTo(-r * 0.4, r);
        ctx.moveTo(r * 0.4, r); ctx.lineTo(r, r); ctx.lineTo(r, r * 0.4);
        ctx.stroke();
       } else if (ent.type === "gravity_portal" || ent.isGravPortal) {
        const col = ent.color || "#00e5ff";
        ctx.fillStyle = col; ctx.globalAlpha = 0.28;
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.globalAlpha = ent.opacity;
        ctx.strokeStyle = col; ctx.lineWidth = 2.5;
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.fillStyle = "#ffffff"; ctx.font = "bold 16px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("⇅", 0, 0); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "teleporter") {
        ctx.strokeStyle = ent.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, ent.w / 2, ent.h / 2, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = ent.color; ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = ent.opacity;
        ctx.fillStyle = "#fff"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("TP#" + (ent.tpChannel || 1), 0, 0); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "light") {
        const r = ent.lightRadius || 210;
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        grad.addColorStop(0, ent.color);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad; ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = ent.color; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#f39c12"; ctx.font = "16px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("💡", 0, 0); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (ent.type === "trail") {
        ctx.fillStyle = ent.color;
        ctx.beginPath(); ctx.moveTo(-36, -8); ctx.lineTo(24, -1); ctx.lineTo(24, 1); ctx.lineTo(-36, 8); ctx.closePath(); ctx.fill();
      } else if (ent.type === "flag") {
        ctx.fillStyle = ent.color; ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      } else if (ent.type === "mirror") {
        const range = ent.mirrorReflectH || 55;
        ctx.fillStyle = ent.color || "#bdc3c7";
        ctx.globalAlpha = 0.42;
        ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        ctx.globalAlpha = ent.opacity;
        ctx.strokeStyle = ent.color || "#00e5ff";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        // Linha guia pontilhada mostrando a altura de detecção do Reflect Range acima do espelho
        ctx.strokeRect(-ent.w / 2, -ent.h / 2 - range, ent.w, range);
        ctx.setLineDash([]);
      } else if (ent.type === "path") {
        const pts = ent.pathPoints || [{ x: 140, y: 0 }];
        const sr = ent.pathSearchRadius || 65;
        ctx.strokeStyle = "rgba(180, 180, 180, 0.45)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, sr * 0.55, 0, Math.PI * 2); ctx.stroke();

        // Linha verde conectando o centro a todos os pontos do caminho
        ctx.strokeStyle = "#2ecc71"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        pts.forEach(pt => ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        // Bolinha verde central (move o Path inteiro)
        ctx.fillStyle = "#2ecc71";
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5; ctx.stroke();

        // Bolinhas na ponta da linha (arrastáveis para criar/editar o caminho)
        pts.forEach((pt, idx) => {
          ctx.fillStyle = "#1e1e1e";
          ctx.strokeStyle = "#2ecc71";
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          // Botão "+" verde no último ponto para estender o caminho com um clique/arraste
          if (idx === pts.length - 1 && ent.id === this.selectedId) {
            ctx.fillStyle = "#2ecc71";
            ctx.beginPath(); ctx.arc(pt.x + 22, pt.y - 18, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#111"; ctx.font = "bold 14px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("+", pt.x + 22, pt.y - 17);
            ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
          }
        });
      } else {
        ctx.fillStyle = ent.color; ctx.fillRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
      }

           if (this.debugMode && ent.shape !== "none") {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2;
        if (ent.shape === "circle") {
          const csx = ent.colScaleX ?? 1;
          const cox = (ent.colOffsetX ?? 0) * ent.w, coy = (ent.colOffsetY ?? 0) * ent.h;
          ctx.beginPath(); ctx.arc(cox, coy, (Math.min(ent.w, ent.h) / 2) * csx, 0, Math.PI * 2); ctx.stroke();
        } else if (Array.isArray(ent.colPoints) && ent.colPoints.length >= 3) {
          ctx.beginPath();
          ent.colPoints.forEach((pt, idx) => {
            const px = pt.x * ent.w, py = pt.y * ent.h;
            if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.closePath(); ctx.stroke();
        } else {
          ctx.strokeRect(-ent.w / 2, -ent.h / 2, ent.w, ent.h);
        }
      }

      if (ent.id === this.selectedId || this.selectedIds.includes(ent.id)) {
        ctx.strokeStyle = ent.id === this.selectedId ? "#3498db" : "#00e5ff";
        ctx.lineWidth = 2;
        ctx.strokeRect(-ent.w / 2 - 3, -ent.h / 2 - 3, ent.w + 6, ent.h + 6);
        if (ent.id === this.selectedId) {
          ctx.fillStyle = "#3498db"; ctx.fillRect(ent.w / 2, ent.h / 2, 7, 7);
        }

        if (ent.type === "character" || ent.type === "enemy" || ent.type === "enemy_robo" || ent.type === "weapon") {
          const ox = ent.bulletOffsetX ?? (ent.type === "enemy" ? -20 : (ent.type === "enemy_robo" ? 20 : 26));
          const oy = ent.bulletOffsetY ?? 0;
          ctx.strokeStyle = "#f39c12";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ox, oy, 5, 0, Math.PI * 2);
          ctx.moveTo(ox - 8, oy); ctx.lineTo(ox + 8, oy);
          ctx.moveTo(ox, oy - 8); ctx.lineTo(ox, oy + 8);
          ctx.stroke();
        }
      }
      ctx.restore();
    });

    if (this.connectionMode || this.bridgeMode) {
      const drawnPairs = new Set();
      const drawLink = (x1, y1, x2, y2, col = "#e67e22") => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      (sc.ropeLinks || []).forEach(l => {
        const nA = sc.entities.find(p => p.id === l.from);
        const nB = sc.entities.find(p => p.id === l.to);
        if (nA && nB) {
          drawnPairs.add(`${l.from}_${l.to}`);
          drawnPairs.add(`${l.to}_${l.from}`);
          drawLink(nA.x, nA.y, nB.x, nB.y, "#e67e22");
        }
      });
      (sc.bridgeLinks || []).forEach(l => {
        const nA = sc.entities.find(p => p.id === l.from);
        const nB = sc.entities.find(p => p.id === l.to);
        if (nA && nB) {
          drawnPairs.add(`${l.from}_${l.to}`);
          drawnPairs.add(`${l.to}_${l.from}`);
          drawLink(nA.x, nA.y, nB.x, nB.y, "#00e5ff");
        }
      });
      sc.entities.forEach(ent => {
        if (ent.parentId && !drawnPairs.has(`${ent.parentId}_${ent.id}`)) {
          const parent = sc.entities.find(p => p.id === ent.parentId);
          if (parent) drawLink(parent.x, parent.y, ent.x, ent.y, ent.isBridgeLink ? "#00e5ff" : "#e67e22");
        }
      });
      const pinCol = this.bridgeMode ? "#00e5ff" : "#f39c12";
      sc.entities.forEach(ent => {
        const isSource = ent.id === this.connectingFromId;
        ctx.fillStyle = isSource ? "#ffffff" : pinCol;
        ctx.strokeStyle = isSource ? pinCol : "#111";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, isSource ? 9 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    if (this._marquee) {
      const m = this._marquee;
      const rx = Math.min(m.x1, m.x2), ry = Math.min(m.y1, m.y2);
      const rw = Math.abs(m.x2 - m.x1), rh = Math.abs(m.y2 - m.y1);
      ctx.fillStyle = "rgba(52, 152, 219, 0.22)";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2 / this.zoomLevel;
      ctx.setLineDash([6 / this.zoomLevel, 4 / this.zoomLevel]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
    }
    ctx.restore();
  },

  drawParallaxPreview(ctx, sceneW) {
    this.project.parallax.forEach((ly, idx) => {
      const lyAlpha = ly.opacity !== undefined ? ly.opacity : 1;
      const offY = Number(ly.offsetY) || 0;
      if (ly.sprite) {
        if (!ly._img || ly._src !== ly.sprite) { ly._img = new Image(); ly._img.src = ly.sprite; ly._src = ly.sprite; }
        if (ly._img.complete) {
          ctx.save();
          ctx.globalAlpha = lyAlpha;
          for (let x = 0; x < sceneW; x += 800) ctx.drawImage(ly._img, x, offY, 800, 450);
          ctx.restore();
          return;
        }
      }
      if (idx > 2) return;
      ctx.fillStyle = ly.color;
      ctx.globalAlpha = (0.25 + idx * 0.1) * lyAlpha;
      if (idx === 0) {
        for (let x = 80; x < sceneW; x += 260) {
          ctx.beginPath(); ctx.arc(x, 85 + offY, 28, 0, Math.PI * 2); ctx.arc(x + 25, 80 + offY, 34, 0, Math.PI * 2); ctx.arc(x + 52, 88 + offY, 24, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const peakH = idx === 1 ? 190 : 120;
        for (let x = 0; x < sceneW; x += 240) {
          ctx.beginPath(); ctx.moveTo(x, 450 + offY); ctx.lineTo(x + 120, 450 - peakH + offY); ctx.lineTo(x + 240, 450 + offY); ctx.closePath(); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    });
  },

  getMindMapNodePorts(n) {
    if (n.id === "start") {
      return [{ idx: 0, label: "Load", y: n.y + 46, targetId: (n.outputs || [])[0] || null }];
    }
    if (n.type === "world") {
      const worldNodes = (this.project.mindMapNodes || []).filter(x => x.type === "world");
      const wIdx = Math.max(0, worldNodes.findIndex(x => x.id === n.id));
      const sc = (this.project.scenes || [])[wIdx];
      const jumps = sc ? (sc.entities || []).filter(e => e.type === "menu_jump") : [];
      const ports = jumps.map((mj, idx) => ({
        idx,
        mjId: mj.id,
        wIdx,
        label: (mj.name || "Menu Jump").slice(0, 12),
        y: n.y + 46 + idx * 20,
        targetId: mj.menuJumpTargetNodeId || null
      }));
      ports.push({
        idx: ports.length,
        isWorldUI: true,
        label: "UI",
        y: n.y + 46 + ports.length * 20,
        targetId: n.uiNodeId || (n.outputs || []).find(oid => {
          const t = (this.project.mindMapNodes || []).find(x => x.id === oid);
          return t && t.type === "ui";
        }) || null
      });
      return ports;
    }
    const screenKey = n.id === "ui_game" ? "world_ui" : n.id;
    const list = (this.project.uiScreens && this.project.uiScreens[screenKey]) || [];
    const navItems = list.filter(
      u => u.type === "event_observer" || ["default", "start", "pause", "start_checkpoint"].includes(u.action)
    );
    if (!navItems.length) {
      return [];
    }
    return navItems.map((btn, idx) => ({
      idx,
      btnId: btn.id,
      label: (btn.text || btn.action || "OUT").slice(0, 12),
      y: n.y + 46 + idx * 20,
      targetId: btn.targetNodeId || (n.outputs || [])[idx] || null
    }));
  },

  drawMindMap(ctx) {
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoomLevel, this.zoomLevel);

    const nodes = this.project.mindMapNodes || [];
    nodes.forEach(n => {
      const ports = this.getMindMapNodePorts(n);
      ports.forEach(p => {
        if (!p.targetId) return;
        const t = nodes.find(x => x.id === p.targetId);
        if (!t) return;
        const sx = n.x + 150, sy = p.y, ex = t.x, ey = t.y + 46;
        ctx.strokeStyle = n.type === "ui" ? "#2ecc71" : "#3498db"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.bezierCurveTo(sx + 60, sy, ex - 60, ey, ex, ey); ctx.stroke();
      });
    });

    if (this._mmLinkDrag) {
      const src = nodes.find(n => n.id === this._mmLinkDrag.fromId);
      if (src) {
        ctx.strokeStyle = "#f39c12"; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(src.x + 150, this._mmLinkDrag.fromY || (src.y + 46));
        ctx.lineTo(this._mmLinkDrag.mx, this._mmLinkDrag.my);
        ctx.stroke(); ctx.setLineDash([]);
      }
    }

    nodes.forEach(n => {
      const isStart = n.id === "start";
      const ports = this.getMindMapNodePorts(n);
      const boxH = Math.max(72, 48 + ports.length * 20);
      n._boxH = boxH;

      ctx.fillStyle = "#2b2b2b"; ctx.fillRect(n.x, n.y, 150, boxH);
      ctx.fillStyle = isStart ? "#f1c40f" : (n.type === "ui" ? "#27ae60" : "#2980b9");
      ctx.fillRect(n.x, n.y, 150, 24);
      ctx.strokeStyle = n.id === this.selectedNodeId ? "#ffffff" : "#111";
      ctx.lineWidth = n.id === this.selectedNodeId ? 2.5 : 1;
      ctx.strokeRect(n.x, n.y, 150, boxH);
      ctx.fillStyle = isStart ? "#111111" : "#ffffff";
      ctx.font = "bold 12px Segoe UI";
      ctx.fillText(n.title, n.x + 10, n.y + 16);
      if (n.logoSprite) {
        ctx.fillStyle = "#f39c12"; ctx.font = "10px Segoe UI"; ctx.fillText("🖼 Logo", n.x + 98, n.y + 16);
      }
      ctx.fillStyle = "#aaa"; ctx.font = "11px Segoe UI";
      if (!isStart) ctx.fillText("● Load", n.x + 8, n.y + 46);

      ports.forEach(p => {
        ctx.fillStyle = p.targetId ? "#2ecc71" : "#dcdcdc";
        ctx.font = "11px Segoe UI";
        ctx.textAlign = "right";
        ctx.fillText(`${p.label} ●`, n.x + 142, p.y + 3);
        ctx.textAlign = "start";
      });
    });
    ctx.restore();
  },

  drawUIEditor(ctx) {
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoomLevel, this.zoomLevel);

    const ox = 40, oy = 30, vp = this.getViewportSize();
    ctx.fillStyle = "#2a2f36"; ctx.fillRect(ox, oy, vp.w, vp.h);
    ctx.strokeStyle = "#666"; ctx.strokeRect(ox, oy, vp.w, vp.h);

    this.getCurrentUIList().forEach(u => {
      const cx = ox + u.x, cy = oy + u.y;
      ctx.save();
      ctx.globalAlpha = u.opacity !== undefined ? u.opacity : 1;
      if (u.type === "event_observer") {
        ctx.fillStyle = "rgba(231, 76, 60, 0.28)";
        ctx.fillRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h);
        ctx.strokeStyle = "#e74c3c"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.strokeRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h); ctx.setLineDash([]);
        ctx.fillStyle = "#fff"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("👁 " + (u.text || "EVENT"), cx, cy);
        ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (u.type === "ui_sound") {
        ctx.fillStyle = "rgba(41, 128, 185, 0.35)";
        ctx.fillRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h);
        ctx.strokeStyle = "#3498db"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.strokeRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h); ctx.setLineDash([]);
        ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(u.text || "🔊 SOUND", cx, cy);
        ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else if (u.sprite) {
        if (!u._img || u._src !== u.sprite) { u._img = new Image(); u._img.src = u.sprite; u._src = u.sprite; }
        if (u._img.complete) ctx.drawImage(u._img, cx - u.w / 2, cy - u.h / 2, u.w, u.h);
      } else if (u.type === "joystick") {
        const r = Math.max(32, u.w / 2);
        ctx.strokeStyle = u.color || "#bdc3c7"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
        ctx.fillStyle = "#f39c12";
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2); ctx.fill();
      } else if (u.type === "char_button") {
        ctx.fillStyle = u.color || "#34495e";
        ctx.fillRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h);
        ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 2;
        ctx.strokeRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h);
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("👤 " + u.text, cx, cy);
        ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      } else {
        if (u.type !== "label") { ctx.fillStyle = u.color; ctx.fillRect(cx - u.w / 2, cy - u.h / 2, u.w, u.h); }
        ctx.fillStyle = u.type === "label" ? u.color : "#111";
        ctx.font = `bold ${u.fontSize || 18}px Arial`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(u.text, cx, cy);
        ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      }
      ctx.restore();

      if (u.id === this.selectedUIId || this.selectedUIIds.includes(u.id)) {
        ctx.strokeStyle = u.id === this.selectedUIId ? "#f39c12" : "#00e5ff";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - u.w / 2 - 3, cy - u.h / 2 - 3, u.w + 6, u.h + 6);
      }
    });
    if (this._marquee) {
      const m = this._marquee;
      const rx = Math.min(m.x1, m.x2), ry = Math.min(m.y1, m.y2);
      const rw = Math.abs(m.x2 - m.x1), rh = Math.abs(m.y2 - m.y1);
      ctx.fillStyle = "rgba(243, 156, 18, 0.18)";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = "#f39c12";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
    }
    ctx.restore();
  },

  bindCanvasEvents() {
    let dragging = null, dragMode = "move", offsetX = 0, offsetY = 0, panning = false, panStartX = 0, panStartY = 0;
    this.canvas.addEventListener("contextmenu", e => e.preventDefault());

    this.canvas.addEventListener("mousedown", e => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;

      if (e.button === 2 || e.button === 1) { panning = true; panStartX = mx - this.panX; panStartY = my - this.panY; return; }

      const zx = (mx - this.panX) / this.zoomLevel;
      const zy = (my - this.panY) / this.zoomLevel;

      if (this.mode === "ui") {
        const ux = zx - 40, uy = zy - 30;
        const list = this.getCurrentUIList();
        for (let i = list.length - 1; i >= 0; i--) {
          const u = list[i];
          if (Math.abs(ux - u.x) <= u.w / 2 && Math.abs(uy - u.y) <= u.h / 2) {
            if (e.ctrlKey) {
              const idx = this.selectedUIIds.indexOf(u.id);
              if (idx >= 0) this.selectedUIIds.splice(idx, 1);
              else this.selectedUIIds.push(u.id);
              this.selectedUIId = this.selectedUIIds[this.selectedUIIds.length - 1] || null;
              this.renderOutliner(); this.renderInspector(); this.draw(); return;
            }
            if (!this.selectedUIIds.includes(u.id)) {
              this.selectedUIId = u.id;
              this.selectedUIIds = [u.id];
            } else {
              this.selectedUIId = u.id;
            }
            this.saveHistory();
            dragging = u;
            dragging._groupStarts = list
              .filter(item => this.selectedUIIds.includes(item.id))
              .map(item => ({ item, sx: item.x, sy: item.y }));
            offsetX = ux; offsetY = uy;
            this.renderOutliner(); this.renderInspector(); this.draw(); return;
          }
        }
        if (!e.ctrlKey) {
          this.selectedUIId = null;
          this.selectedUIIds = [];
        }
        this._marquee = { x1: zx, y1: zy, x2: zx, y2: zy, additive: e.ctrlKey };
        this.renderOutliner(); this.renderInspector(); this.draw(); return;
      }

      if (this.mode === "mindmap") {
        for (const n of this.project.mindMapNodes) {
          const ports = this.getMindMapNodePorts(n);
          const hitPort = ports.find(p => Math.hypot(zx - (n.x + 142), zy - p.y) <= 9);
          if (hitPort) {
            this._mmLinkDrag = { fromId: n.id, portIdx: hitPort.idx, btnId: hitPort.btnId || null, fromY: hitPort.y, mx: zx, my: zy };
            this.selectedNodeId = n.id;
            this.renderInspector();
            this.draw();
            return;
          }
        }
        const hitNode = this.project.mindMapNodes.find(n => zx >= n.x && zx <= n.x + 150 && zy >= n.y && zy <= n.y + (n._boxH || 72));
        if (hitNode) { this.saveHistory(); this.selectedNodeId = hitNode.id; dragging = hitNode; offsetX = zx - hitNode.x; offsetY = zy - hitNode.y; this.renderInspector(); this.draw(); }
        return;
      }

      const wx = (mx - this.panX) / this.zoomLevel, wy = (my - this.panY) / this.zoomLevel;
      const ents = [...this.getCurrentScene().entities].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

      if (this.connectionMode || this.bridgeMode) {
        const sc = this.getCurrentScene();
        if (!Array.isArray(sc.ropeLinks)) sc.ropeLinks = [];
        for (let i = ents.length - 1; i >= 0; i--) {
          const ent = ents[i];
          if (Math.abs(wx - ent.x) <= Math.max(18, ent.w / 2) && Math.abs(wy - ent.y) <= Math.max(18, ent.h / 2)) {
            if (!this.connectingFromId) {
              this.connectingFromId = ent.id;
              this.selectEntity(ent.id);
            } else if (this.connectingFromId === ent.id) {
              this.saveHistory();
              ent.parentId = null;
              ent.isBridgeLink = false;
              sc.ropeLinks = sc.ropeLinks.filter(l => l.from !== ent.id && l.to !== ent.id);
              if (Array.isArray(sc.bridgeLinks)) {
                sc.bridgeLinks = sc.bridgeLinks.filter(l => l.from !== ent.id && l.to !== ent.id);
              }
              this.connectingFromId = null;
              this.renderInspector();
              this.draw();
            } else if (this.bridgeMode) {
              // Modo Ponte: suporta ligar da esquerda e também da direita sem sobrescrever links existentes
              this.saveHistory();
              if (!Array.isArray(sc.bridgeLinks)) sc.bridgeLinks = [];
              sc.ropeLinks = sc.ropeLinks.filter(l =>
                !(l.from === this.connectingFromId && l.to === ent.id) &&
                !(l.from === ent.id && l.to === this.connectingFromId)
              );
              const bIdx = sc.bridgeLinks.findIndex(l =>
                (l.from === this.connectingFromId && l.to === ent.id) ||
                (l.from === ent.id && l.to === this.connectingFromId)
              );
              if (bIdx >= 0) {
                sc.bridgeLinks.splice(bIdx, 1);
                if (ent.parentId === this.connectingFromId) ent.parentId = null;
                ent.isBridgeLink = sc.bridgeLinks.some(l => l.from === ent.id || l.to === ent.id);
              } else {
                sc.bridgeLinks.push({ from: this.connectingFromId, to: ent.id });
                ent.isBridgeLink = true;
                const srcEnt = sc.entities.find(x => x.id === this.connectingFromId);
                if (srcEnt) srcEnt.isBridgeLink = true;
                if (!ent.parentId) ent.parentId = this.connectingFromId;
              }
              this.connectingFromId = null;
              this.selectEntity(ent.id);
            } else {
              // Modo Corda / Corrente (Imagem 1): física Verlet cortável
              this.saveHistory();
              const existsIdx = sc.ropeLinks.findIndex(l =>
                (l.from === this.connectingFromId && l.to === ent.id) ||
                (l.from === ent.id && l.to === this.connectingFromId)
              );
              if (existsIdx >= 0) {
                sc.ropeLinks.splice(existsIdx, 1);
                if (ent.parentId === this.connectingFromId) ent.parentId = null;
              } else {
                sc.ropeLinks.push({ from: this.connectingFromId, to: ent.id, cuttable: true });
                if (!ent.parentId) ent.parentId = this.connectingFromId;
                ent.isBridgeLink = false;
              }
              this.connectingFromId = null;
              this.selectEntity(ent.id);
            }
            return;
          }
        }
        this.connectingFromId = null;
        this.draw();
        return;
      }

      // Verifica primeiro se clicou em alguma bolinha de caminho (Path) ou no botão "+"
      for (let i = ents.length - 1; i >= 0; i--) {
        const ent = ents[i];
        if (ent.type === "path") {
          if (!ent.pathPoints) ent.pathPoints = [{ x: 140, y: 0 }];
          const last = ent.pathPoints[ent.pathPoints.length - 1];
          if (ent.id === this.selectedId && last && Math.hypot(wx - (ent.x + last.x + 22), wy - (ent.y + last.y - 18)) <= 13) {
            this.saveHistory();
            const newPt = { x: last.x + 70, y: last.y - 30 };
            ent.pathPoints.push(newPt);
            dragging = ent;
            dragMode = "path_node";
            ent._dragNodeIdx = ent.pathPoints.length - 1;
            this.renderInspector();
            this.draw();
            return;
          }
          for (let pIdx = 0; pIdx < ent.pathPoints.length; pIdx++) {
            const pt = ent.pathPoints[pIdx];
            if (Math.hypot(wx - (ent.x + pt.x), wy - (ent.y + pt.y)) <= 12) {
              this.saveHistory();
              this.selectEntity(ent.id);
              dragging = ent;
              dragMode = "path_node";
              ent._dragNodeIdx = pIdx;
              return;
            }
          }
        }
      }

      for (let i = ents.length - 1; i >= 0; i--) {
        const ent = ents[i];
        if (wx >= ent.x + ent.w / 2 - 4 && wx <= ent.x + ent.w / 2 + 12 && wy >= ent.y + ent.h / 2 - 4 && wy <= ent.y + ent.h / 2 + 12) {
          this.saveHistory();
          this.selectEntity(ent.id); dragging = ent; dragMode = "resize"; return;
        }
        if (Math.abs(wx - ent.x) <= ent.w / 2 && Math.abs(wy - ent.y) <= ent.h / 2) {
          if (e.ctrlKey) {
            this.selectEntity(ent.id, true);
            return;
          }
          this.saveHistory();
          if (!this.selectedIds.includes(ent.id)) {
            this.selectEntity(ent.id, false);
          } else {
            this.selectedId = ent.id;
            this.renderOutliner();
            this.renderInspector();
          }
          dragging = ent;
          dragMode = "move";
          dragging._groupStarts = ents
            .filter(item => this.selectedIds.includes(item.id))
            .map(item => ({ item, sx: item.x, sy: item.y }));
          offsetX = wx;
          offsetY = wy;
          return;
        }
      }
      if (!e.ctrlKey) this.selectEntity(null, false);
      this._marquee = { x1: wx, y1: wy, x2: wx, y2: wy, additive: e.ctrlKey };
      this.draw();
    });

    window.addEventListener("mousemove", e => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const zx = (mx - this.panX) / this.zoomLevel, zy = (my - this.panY) / this.zoomLevel;
      if (this._mmLinkDrag) {
        this._mmLinkDrag.mx = zx;
        this._mmLinkDrag.my = zy;
        this.draw();
        return;
      }
      if (this._marquee) {
        this._marquee.x2 = zx;
        this._marquee.y2 = zy;
        this.draw();
        return;
      }
      if (panning) { this.panX = mx - panStartX; this.panY = my - panStartY; this.draw(); return; }
      if (!dragging) return;

      if (this.mode === "ui") {
        const ux = zx - 40, uy = zy - 30;
        const dx = Math.round(ux - offsetX), dy = Math.round(uy - offsetY);
        if (dragging._groupStarts && dragging._groupStarts.length) {
          dragging._groupStarts.forEach(g => { g.item.x = g.sx + dx; g.item.y = g.sy + dy; });
        } else {
          dragging.x = Math.round(ux - offsetX); dragging.y = Math.round(uy - offsetY);
        }
        this.renderInspector(); this.draw(); return;
      }
      if (this.mode === "mindmap") { dragging.x = Math.round(zx - offsetX); dragging.y = Math.round(zy - offsetY); this.draw(); return; }

      const wx = zx, wy = zy;
      if (dragMode === "path_node" && dragging.pathPoints) {
        const idx = dragging._dragNodeIdx || 0;
        dragging.pathPoints[idx] = { x: Math.round(wx - dragging.x), y: Math.round(wy - dragging.y) };
      } else if (dragMode === "resize") {
        dragging.w = Math.max(12, Math.round((wx - dragging.x) * 2));
        dragging.h = Math.max(12, Math.round((wy - dragging.y) * 2));
      } else {
        const dx = Math.round(wx - offsetX), dy = Math.round(wy - offsetY);
        if (dragging._groupStarts && dragging._groupStarts.length) {
          dragging._groupStarts.forEach(g => { g.item.x = g.sx + dx; g.item.y = g.sy + dy; });
        } else {
          dragging.x = Math.round(wx - offsetX);
          dragging.y = Math.round(wy - offsetY);
        }
      }
      this.renderInspector(); this.draw();
    });

     window.addEventListener("mouseup", e => {
      if (this._marquee) {
        const m = this._marquee;
        const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
        const minY = Math.min(m.y1, m.y2), maxY = Math.max(m.y1, m.y2);
        if (maxX - minX > 4 || maxY - minY > 4) {
          if (this.mode === "ui") {
            const list = this.getCurrentUIList();
            const hits = list.filter(u => {
              const cx = u.x + 40, cy = u.y + 30;
              return cx + u.w / 2 >= minX && cx - u.w / 2 <= maxX && cy + u.h / 2 >= minY && cy - u.h / 2 <= maxY;
            });
            const base = m.additive ? [...this.selectedUIIds] : [];
            hits.forEach(h => { if (!base.includes(h.id)) base.push(h.id); });
            this.selectedUIIds = base;
            this.selectedUIId = base[base.length - 1] || null;
          } else if (this.mode === "scene") {
            const ents = this.getCurrentScene().entities || [];
            const hits = ents.filter(ent =>
              ent.x + ent.w / 2 >= minX && ent.x - ent.w / 2 <= maxX &&
              ent.y + ent.h / 2 >= minY && ent.y - ent.h / 2 <= maxY
            );
            const base = m.additive ? [...this.selectedIds] : [];
            hits.forEach(h => { if (!base.includes(h.id)) base.push(h.id); });
            this.selectedIds = base;
            this.selectedId = base[base.length - 1] || null;
          }
        }
        this._marquee = null;
        this.renderOutliner();
        this.renderInspector();
        this.draw();
      }

      if (this._mmLinkDrag) {
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        const zx = (mx - this.panX) / this.zoomLevel, zy = (my - this.panY) / this.zoomLevel;
        const targetNode = this.project.mindMapNodes.find(
          n => n.id !== this._mmLinkDrag.fromId && zx >= n.x - 12 && zx <= n.x + 150 && zy >= n.y && zy <= n.y + (n._boxH || 72)
        );
        const srcNode = this.project.mindMapNodes.find(n => n.id === this._mmLinkDrag.fromId);
        if (srcNode && targetNode) {
          this.saveHistory();
          const pIdx = this._mmLinkDrag.portIdx || 0;
          if (!Array.isArray(srcNode.outputs)) srcNode.outputs = [];
          srcNode.outputs[pIdx] = srcNode.outputs[pIdx] === targetNode.id ? null : targetNode.id;

          if (this._mmLinkDrag.btnId && srcNode.type === "ui") {
            const screenKey = srcNode.id === "ui_game" ? "world_ui" : srcNode.id;
            const btn = ((this.project.uiScreens && this.project.uiScreens[screenKey]) || []).find(u => u.id === this._mmLinkDrag.btnId);
            if (btn) btn.targetNodeId = srcNode.outputs[pIdx];
          }
          if (srcNode.type === "world") {
            const ports = this.getMindMapNodePorts(srcNode);
            const port = ports[pIdx];
            if (port && port.isWorldUI) {
              srcNode.uiNodeId = srcNode.outputs[pIdx];
            } else if (port && port.mjId) {
              const sc = (this.project.scenes || [])[port.wIdx];
              const mj = sc && (sc.entities || []).find(e => e.id === port.mjId);
              if (mj) mj.menuJumpTargetNodeId = srcNode.outputs[pIdx];
            }
          }
        }
        this._mmLinkDrag = null;
        this.draw();
      }
      if (dragging && dragging._groupStarts) delete dragging._groupStarts;
      dragging = null;
      panning = false;
    });
       this.canvas.addEventListener("dblclick", e => {
      if (this.mode !== "mindmap") return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const zx = (mx - this.panX) / this.zoomLevel, zy = (my - this.panY) / this.zoomLevel;
      const hitNode = (this.project.mindMapNodes || []).find(n => zx >= n.x && zx <= n.x + 150 && zy >= n.y && zy <= n.y + (n._boxH || 72));
      if (hitNode) this.openMindMapNode(hitNode.id);
    });
    this.canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const oldZoom = this.zoomLevel;
      const factor = e.deltaY < 0 ? 1.12 : 0.88;
      this.zoomLevel = Math.max(0.35, Math.min(3, this.zoomLevel * factor));
      this.panX = mx - (mx - this.panX) * (this.zoomLevel / oldZoom);
      this.panY = my - (my - this.panY) * (this.zoomLevel / oldZoom);
      this.draw();
    }, { passive: false });
  },

  moveLayer(delta) {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    this.saveHistory();
    ent.zIndex = (ent.zIndex || 0) + delta;
    this.renderInspector();
    this.draw();
  },

  bindFileInputs() {
    document.getElementById("png-importer").addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => { this.pendingImportDataURL = ev.target.result; document.getElementById("drop-wheel").classList.remove("hidden"); };
      reader.readAsDataURL(file);
    });
    const jsonLoader = document.getElementById("json-loader");
    jsonLoader.setAttribute("accept", ".zip,.json,.bbdoc.json");
    jsonLoader.addEventListener("change", async e => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.name.toLowerCase().endsWith(".zip") && typeof JSZip !== "undefined") {
        const zip = await JSZip.loadAsync(file);
        const projFile = zip.file("project.bbdoc.json");
        if (!projFile) { alert("Arquivo project.bbdoc.json não encontrado no ZIP."); return; }
        const jsonText = await projFile.async("string");
        const parsed = JSON.parse(jsonText);

        // Restaura caminhos relativos (images/... e sounds/...) de volta para DataURL
        const restoreAssets = async obj => {
          if (!obj || typeof obj !== "object") return obj;
          for (const k of Object.keys(obj)) {
            const val = obj[k];
            if (typeof val === "string" && (val.startsWith("images/") || val.startsWith("sounds/"))) {
              const entry = zip.file(val);
              if (entry) {
                const b64 = await entry.async("base64");
                const ext = val.split(".").pop().toLowerCase();
                const mime = val.startsWith("images/")
                  ? (ext === "gif" ? "image/gif" : ext === "webp" ? "image/webp" : "image/png")
                  : (ext === "wav" ? "audio/wav" : "audio/mpeg");
                obj[k] = `data:${mime};base64,${b64}`;
              }
            } else if (typeof val === "object") {
              await restoreAssets(val);
            }
          }
          return obj;
        };

        this.project = await restoreAssets(parsed);
        this.refreshAll();
      } else {
        const reader = new FileReader();
        reader.onload = ev => { this.project = JSON.parse(ev.target.result); this.refreshAll(); };
        reader.readAsText(file);
      }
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
  closeModal(id) {
    document.getElementById(id).classList.add("hidden");
    if (id === "modal-anim") clearInterval(this.animPreviewTimer);
    if (id === "modal-shape" && this._editingCompCollisionId) {
      const ent = this.getSelectedEntity();
      const comp = ent && Array.isArray(ent.components)
        ? ent.components.find(c => c.id === this._editingCompCollisionId)
        : null;
      if (comp && ent) {
        comp.colShape = ent.shape;
        comp.colScaleX = ent.colScaleX ?? 1;
        comp.colScaleY = ent.colScaleY ?? 1;
        comp.colOffsetX = ent.colOffsetX ?? 0;
        comp.colOffsetY = ent.colOffsetY ?? 0;
        if (this._prevEntColState) {
          ent.shape = this._prevEntColState.shape;
          ent.colScaleX = this._prevEntColState.colScaleX;
          ent.colScaleY = this._prevEntColState.colScaleY;
          ent.colOffsetX = this._prevEntColState.colOffsetX;
          ent.colOffsetY = this._prevEntColState.colOffsetY;
          this._prevEntColState = null;
        }
        this.renderInspector();
        this.draw();
      }
      this._editingCompCollisionId = null;
    }
  },

  ensureDefaultColPoints(ent) {
    if (!Array.isArray(ent.colPoints) || ent.colPoints.length < 3) {
      ent.colPoints = [
        { x: -0.5, y: -0.5 },
        { x: 0.5, y: -0.5 },
        { x: 0.5, y: 0.5 },
        { x: -0.5, y: 0.5 }
      ];
    }
  },

  addShapeVertex() {
    const ent = this.getSelectedEntity();
    if (!ent || ent.shape === "circle") return;
    this.saveHistory();
    this.ensureDefaultColPoints(ent);
    const pts = ent.colPoints;
    let insertAfter = typeof this._selectedShapeVertex === "number" && this._selectedShapeVertex < pts.length
      ? this._selectedShapeVertex
      : 0;
    if (typeof this._selectedShapeVertex !== "number") {
      let maxDist = -1;
      for (let i = 0; i < pts.length; i++) {
        const next = pts[(i + 1) % pts.length];
        const d = Math.hypot(next.x - pts[i].x, next.y - pts[i].y);
        if (d > maxDist) { maxDist = d; insertAfter = i; }
      }
    }
    const a = pts[insertAfter];
    const b = pts[(insertAfter + 1) % pts.length];
    const mid = { x: Number(((a.x + b.x) / 2).toFixed(3)), y: Number(((a.y + b.y) / 2).toFixed(3)) };
    pts.splice(insertAfter + 1, 0, mid);
    this._selectedShapeVertex = insertAfter + 1;
    this.drawShapeEditor();
    this.draw();
  },

  removeShapeVertex() {
    const ent = this.getSelectedEntity();
    if (!ent || ent.shape === "circle") return;
    this.ensureDefaultColPoints(ent);
    if (ent.colPoints.length <= 3) {
      alert("O polígono precisa ter no mínimo 3 vértices.");
      return;
    }
    this.saveHistory();
    const idx = typeof this._selectedShapeVertex === "number" && this._selectedShapeVertex < ent.colPoints.length
      ? this._selectedShapeVertex
      : ent.colPoints.length - 1;
    ent.colPoints.splice(idx, 1);
    this._selectedShapeVertex = Math.max(0, idx - 1);
    this.drawShapeEditor();
    this.draw();
  },

  openShapeEditor() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    if (ent.colScaleX === undefined) ent.colScaleX = 1;
    if (ent.colScaleY === undefined) ent.colScaleY = 1;
    if (ent.colOffsetX === undefined) ent.colOffsetX = 0;
    if (ent.colOffsetY === undefined) ent.colOffsetY = 0;
    this.ensureDefaultColPoints(ent);
    this._selectedShapeVertex = 0;

    const sel = document.getElementById("shape-type-select");
    if (sel) {
      sel.value = ent.shape === "circle" ? "circle" : "polygon";
      if (!document.getElementById("shape-vertex-btns")) {
        sel.parentElement.insertAdjacentHTML("beforeend", `
          <span id="shape-vertex-btns" style="display:inline-flex;gap:4px;margin-left:6px;vertical-align:middle;">
            <button type="button" title="Adicionar Vértice (+)" onclick="BB.addShapeVertex()" style="width:28px;height:28px;border-radius:50%;background:#262626;border:1px solid #666;color:#f39c12;font-weight:bold;font-size:16px;cursor:pointer;line-height:1;">+</button>
            <button type="button" title="Remover Vértice (-)" onclick="BB.removeShapeVertex()" style="width:28px;height:28px;border-radius:50%;background:#262626;border:1px solid #666;color:#e74c3c;font-weight:bold;font-size:16px;cursor:pointer;line-height:1;">−</button>
          </span>
        `);
      }
      const btns = document.getElementById("shape-vertex-btns");
      if (btns) btns.style.display = ent.shape === "circle" ? "none" : "inline-flex";
    }

    this._shapeZoom = 1;
    this._shapePanX = 0;
    this._shapePanY = 0;
    document.getElementById("shape-warning").classList.toggle("hidden", ent.shape !== "circle");
    this.bindShapeEditorEvents();
    this.openModal("modal-shape");
    this.drawShapeEditor();
  },

  changeShapeType(val) {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    this.saveHistory();
    ent.shape = val;
    if (val === "polygon") this.ensureDefaultColPoints(ent);
    const btns = document.getElementById("shape-vertex-btns");
    if (btns) btns.style.display = val === "circle" ? "none" : "inline-flex";
    document.getElementById("shape-warning").classList.toggle("hidden", val !== "circle");
    this.drawShapeEditor(); this.renderInspector(); this.draw();
  },

  resetShape() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    this.saveHistory();
    ent.shape = "polygon";
    ent.colScaleX = 1;
    ent.colScaleY = 1;
    ent.colOffsetX = 0;
    ent.colOffsetY = 0;
    ent.colPoints = [
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: 0.5, y: 0.5 },
      { x: -0.5, y: 0.5 }
    ];
    this._selectedShapeVertex = 0;
    document.getElementById("shape-type-select").value = "polygon";
    const btns = document.getElementById("shape-vertex-btns");
    if (btns) btns.style.display = "inline-flex";
    document.getElementById("shape-warning").classList.add("hidden");
    this.drawShapeEditor(); this.renderInspector(); this.draw();
  },

  bindShapeEditorEvents() {
    const c = document.getElementById("shape-canvas");
    if (!c || c._shapeBound) return;
    c._shapeBound = true;
    let activeHandle = null;
    let isPanning = false;
    let panStart = { x: 0, y: 0 };
    let dragStart = { x: 0, y: 0, sx: 1, sy: 1, ox: 0, oy: 0 };

    c.addEventListener("contextmenu", e => e.preventDefault());

    const getRawPos = e => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
    };

    const getWorldPos = e => {
      const raw = getRawPos(e);
      const z = this._shapeZoom || 1;
      const cx = c.width / 2, cy = c.height / 2;
      return {
        x: cx + (raw.x - cx - (this._shapePanX || 0)) / z,
        y: cy + (raw.y - cy - (this._shapePanY || 0)) / z
      };
    };

    c.addEventListener("wheel", e => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      this._shapeZoom = Math.max(0.4, Math.min(5.0, (this._shapeZoom || 1) * factor));
      this.drawShapeEditor();
    }, { passive: false });

    c.addEventListener("mousedown", e => {
      if (e.button === 2 || e.button === 1) {
        isPanning = true;
        const raw = getRawPos(e);
        panStart = { x: raw.x - (this._shapePanX || 0), y: raw.y - (this._shapePanY || 0) };
        return;
      }
      const ent = this.getSelectedEntity();
      if (!ent || !c._shapeHandles) return;
      const pos = getWorldPos(e);
      const hitRadius = 11 / (this._shapeZoom || 1);
      const hit = c._shapeHandles.find(h => Math.hypot(pos.x - h.x, pos.y - h.y) <= hitRadius);
      if (hit) {
        this.saveHistory();
        activeHandle = hit;
        if (hit.type === "vertex") this._selectedShapeVertex = hit.idx;
        dragStart = {
          x: pos.x, y: pos.y,
          sx: ent.colScaleX ?? 1, sy: ent.colScaleY ?? 1,
          ox: ent.colOffsetX ?? 0, oy: ent.colOffsetY ?? 0
        };
        this.drawShapeEditor();
      }
    });

    window.addEventListener("mousemove", e => {
      if (isPanning) {
        const raw = getRawPos(e);
        this._shapePanX = raw.x - panStart.x;
        this._shapePanY = raw.y - panStart.y;
        this.drawShapeEditor();
        return;
      }
      if (!activeHandle) return;
      const ent = this.getSelectedEntity();
      if (!ent) return;
      const pos = getWorldPos(e);
      const baseW = c._baseDrawW || 120;
      const baseH = c._baseDrawH || 120;
      const cx = c.width / 2, cy = c.height / 2;

      if (ent.shape === "circle") {
        const dx = (pos.x - dragStart.x) / baseW;
        const dy = (pos.y - dragStart.y) / baseH;
        if (activeHandle.id === "center") {
          ent.colOffsetX = Math.max(-0.8, Math.min(0.8, dragStart.ox + dx));
          ent.colOffsetY = Math.max(-0.8, Math.min(0.8, dragStart.oy + dy));
        } else if (activeHandle.id === "radius") {
          const newS = Math.max(0.15, Math.min(2.0, dragStart.sx + dx * 2));
          ent.colScaleX = newS;
          ent.colScaleY = newS;
        }
      } else if (activeHandle.type === "vertex") {
        this.ensureDefaultColPoints(ent);
        const pt = ent.colPoints[activeHandle.idx];
        if (pt) {
          pt.x = Math.max(-1.1, Math.min(1.1, Number(((pos.x - cx) / baseW).toFixed(3))));
          pt.y = Math.max(-1.1, Math.min(1.1, Number(((pos.y - cy) / baseH).toFixed(3))));
        }
      }
      this.drawShapeEditor();
      this.draw();
    });

    window.addEventListener("mouseup", () => { activeHandle = null; isPanning = false; });
  },

  drawShapeEditor() {
    const c = document.getElementById("shape-canvas"), ctx = c.getContext("2d"), ent = this.getSelectedEntity();
    const cx = c.width / 2, cy = c.height / 2;
    const z = this._shapeZoom || 1;
    const px = this._shapePanX || 0;
    const py = this._shapePanY || 0;
    ctx.clearRect(0, 0, c.width, c.height);

    ctx.save();
    ctx.translate(cx + px, cy + py);
    ctx.scale(z, z);
    ctx.translate(-cx, -cy);

    // Grade estilo Buildbox 2 Shape Editor
    ctx.fillStyle = "#2b2b2b";
    ctx.fillRect(cx - 125, cy - 125, 250, 250);
    ctx.strokeStyle = "#3c3c3c";
    ctx.lineWidth = 1;
    for (let g = -125; g <= 125; g += 50) {
      ctx.beginPath(); ctx.moveTo(cx + g, cy - 125); ctx.lineTo(cx + g, cy + 125); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 125, cy + g); ctx.lineTo(cx + 125, cy + g); ctx.stroke();
    }
    ctx.strokeStyle = "#555";
    ctx.strokeRect(cx - 125, cy - 125, 250, 250);

    if (!ent) return;

    const ratio = (ent.w || 40) / Math.max(1, ent.h || 40);
    let drawW = 110, drawH = 110;
    if (ratio > 1) drawH = Math.max(28, 110 / ratio);
    else if (ratio < 1) drawW = Math.max(28, 110 * ratio);
    c._baseDrawW = drawW;
    c._baseDrawH = drawH;

    // 1. Desenha a imagem PNG ou visual real do objeto selecionado no centro
    ctx.save();
    ctx.translate(cx, cy);
    const frameSrc = (ent.anims && ent.anims.idle && ent.anims.idle[0]) || ent.sprite;
    if (frameSrc) {
      if (!ent._shapeImg || ent._shapeSrc !== frameSrc) {
        ent._shapeImg = new Image();
        ent._shapeImg.src = frameSrc;
        ent._shapeSrc = frameSrc;
        ent._shapeImg.onload = () => this.drawShapeEditor();
      }
      if (ent._shapeImg.complete && ent._shapeImg.naturalWidth > 0) {
        ctx.drawImage(ent._shapeImg, -drawW / 2, -drawH / 2, drawW, drawH);
      }
    } else if (ent.type === "weapon" && typeof BB.drawWeaponSprite === "function") {
      BB.drawWeaponSprite(ctx, ent.weaponModel || "glocker_g69", drawW, drawH);
    } else if (ent.type === "enemy") {
      ctx.fillStyle = ent.color || "#e74c3c";
      ctx.beginPath(); ctx.moveTo(0, -drawH / 2); ctx.lineTo(drawW / 2, drawH / 2); ctx.lineTo(-drawW / 2, drawH / 2); ctx.closePath(); ctx.fill();
    } else if (ent.type === "character" || ent.type === "coin" || ent.shape === "circle") {
      ctx.fillStyle = ent.color || "#f39c12";
      ctx.beginPath(); ctx.arc(0, 0, Math.min(drawW, drawH) / 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = ent.color || "#2ecc71";
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    c._shapeHandles = [];
    const drawHandle = (info, hx, hy, isSelected = false) => {
      c._shapeHandles.push({ ...info, x: hx, y: hy });
      ctx.fillStyle = isSelected ? "#ffffff" : "#111";
      ctx.strokeStyle = "#f39c12";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, isSelected ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    ctx.fillStyle = "rgba(243, 156, 18, 0.30)";
    ctx.strokeStyle = "#f39c12";
    ctx.lineWidth = 2.5;
    if (ent.shape === "circle") {
      const sx = ent.colScaleX ?? 1;
      const boxX = cx + (ent.colOffsetX ?? 0) * drawW;
      const boxY = cy + (ent.colOffsetY ?? 0) * drawH;
      const r = (Math.min(drawW, drawH) / 2) * sx;
      ctx.beginPath();
      ctx.arc(boxX, boxY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawHandle({ id: "center", type: "circle" }, boxX, boxY);
      drawHandle({ id: "radius", type: "circle" }, boxX + r, boxY);
    } else {
      this.ensureDefaultColPoints(ent);
      const pts = ent.colPoints;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const px = cx + pt.x * drawW;
        const py = cy + pt.y * drawH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      pts.forEach((pt, idx) => {
        drawHandle({ id: "v_" + idx, type: "vertex", idx }, cx + pt.x * drawW, cy + pt.y * drawH, idx === this._selectedShapeVertex);
      });
    }
    ctx.restore();
    ctx.fillStyle = "#aaa";
    ctx.font = "11px Arial";
    ctx.fillText(`Zoom: ${Math.round(z * 100)}% (Roda: Zoom | Botão Dir: Mover)`, 10, c.height - 8);
  },

  openAnimEditor() {
    const ent = this.getSelectedEntity();
    if (!ent) return;
    if (!ent.anims) ent.anims = { idle: [], walk: [], run: [], jump: [], attack: [], die: [] };
    if (!ent.animSounds) ent.animSounds = {};
    if (!ent.animSoundNames) ent.animSoundNames = {};
    this.currentAnimState = "idle";
    document.getElementById("anim-state-select").value = "idle";
    document.getElementById("anim-fps").value = ent.animFps || 10;
    document.getElementById("anim-sx").value = ent.scaleX;
    document.getElementById("anim-sy").value = ent.scaleY;
    document.getElementById("anim-rot").value = ent.rot;
    document.getElementById("anim-op").value = ent.opacity;

    const modalBody = document.querySelector("#modal-anim .modal-body");
    if (modalBody && !document.getElementById("anim-sound-box")) {
      modalBody.insertAdjacentHTML("beforeend", `
        <div id="anim-sound-box" style="margin-top:10px;padding:8px;background:#222;border:1px solid #3c3c3c;border-radius:4px;">
          <div style="font-size:11px;font-weight:bold;color:#f39c12;margin-bottom:5px;">🔊 State Sound (.MP3 / .WAV) — Substitui Som Nativo</div>
          <div id="anim-sound-name" style="font-size:11px;color:#ccc;margin-bottom:6px;">Nenhum áudio neste estado (usando som nativo)</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <label class="file-btn" style="padding:4px 8px;font-size:11px;flex:1;">
              📂 Importar .MP3 / .WAV
              <input type="file" accept="audio/mp3,audio/wav,audio/mpeg,audio/*" hidden onchange="BB.importStateAudio(event)">
            </label>
            <button type="button" class="btn-edit-box" style="width:auto;padding:4px 8px;margin:0;" onclick="BB.playPreviewStateAudio()">▶ Ouvir</button>
            <button type="button" class="btn-edit-box" style="width:auto;padding:4px 8px;margin:0;" onclick="BB.clearStateAudio()">✕ Remover</button>
          </div>
        </div>
      `);
    }
    this.openModal("modal-anim"); this.startAnimPreviewLoop();
  },

  playPreviewStateAudio() {
    const ent = this.getSelectedEntity();
    const src = ent && ent.animSounds && ent.animSounds[this.currentAnimState];
    if (!src) return;
    if (this._previewAudio) { this._previewAudio.pause(); }
    this._previewAudio = new Audio(src);
    this._previewAudio.play().catch(() => {});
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
    const sndLabel = document.getElementById("anim-sound-name");
    if (sndLabel) {
      const sName = ent.animSoundNames && ent.animSoundNames[this.currentAnimState];
      sndLabel.textContent = sName
        ? `Áudio ativo [${this.currentAnimState.toUpperCase()}]: ${sName} (Som nativo desligado)`
        : `Nenhum áudio em [${this.currentAnimState.toUpperCase()}] (Usando som nativo)`;
      sndLabel.style.color = sName ? "#2ecc71" : "#aaa";
    }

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
    const adjEl = document.getElementById("set-screen-adj");
    if (adjEl) this.project.screenAdjustment = adjEl.value;
    const bundleEl = document.getElementById("set-bundleid");
    if (bundleEl && bundleEl.value.trim()) this.project.bundleId = bundleEl.value.trim();
    const scoreEl = document.getElementById("set-scoretype");
    if (scoreEl) this.project.scoreType = scoreEl.value;
    document.getElementById("project-title").textContent = name;
    document.getElementById("preview-title").textContent = name;
  },

  updateAdSettings() {
    this.project.ads = {
      appId: (document.getElementById("ad-appid")?.value || "").trim(),
      bannerId: (document.getElementById("ad-banner")?.value || "").trim(),
      interstitialId: (document.getElementById("ad-interstitial")?.value || "").trim(),
      rewardedId: (document.getElementById("ad-rewarded")?.value || "").trim(),
      frequency: Math.max(1, parseInt(document.getElementById("ad-freq")?.value || "2", 10)),
      position: document.getElementById("ad-pos")?.value || "bottom",
      testMode: document.getElementById("ad-testmode")?.checked !== false
    };
  },

  zoom(factor) { this.zoomLevel = Math.max(0.4, Math.min(2.5, this.zoomLevel * factor)); this.draw(); },
  resetView() { this.zoomLevel = 1; this.panX = 0; this.panY = 0; this.draw(); },
  filterAssets(q) { q = q.toLowerCase(); document.querySelectorAll(".asset-item").forEach(el => { el.style.display = el.dataset.name.toLowerCase().includes(q) ? "flex" : "none"; }); },
  alignScenes() { alert("Cenas alinhadas na Timeline!"); },
  randomizeScenes() { alert("Randomização de cenas ativada!"); },
  removeUnused() {
    this.saveHistory();
    let cleaned = 0;
    const validNodeIds = new Set((this.project.mindMapNodes || []).map(n => n.id));
    (this.project.mindMapNodes || []).forEach(n => {
      if (Array.isArray(n.outputs)) {
        const before = n.outputs.length;
        n.outputs = n.outputs.filter(id => id && validNodeIds.has(id));
        cleaned += (before - n.outputs.length);
      }
    });
    (this.project.scenes || []).forEach(sc => {
      const ids = new Set((sc.entities || []).map(e => e.id));
      (sc.entities || []).forEach(ent => {
        if (ent.parentId && !ids.has(ent.parentId)) { ent.parentId = null; cleaned++; }
        if (ent.anims) {
          Object.keys(ent.anims).forEach(k => {
            if (!Array.isArray(ent.anims[k]) || ent.anims[k].length === 0) { delete ent.anims[k]; cleaned++; }
          });
        }
        delete ent._cacheImg; delete ent.spriteImg; delete ent._loggedRest;
      });
    });
    this.refreshAll();
    alert(`Limpeza concluída! ${cleaned} atributo(s) e referência(s) não utilizada(s) foram removidos.`);
  },
  addComponentToSelected() {
    const ent = this.getSelectedEntity();
    if (!ent) {
      alert("Selecione um Character na cena primeiro.");
      return;
    }
    if (ent.type !== "character") {
      alert("Selecione o Character para adicionar componentes de personagem.");
      return;
    }
    let menu = document.getElementById("bb-comp-dropdown");
    if (menu) { menu.remove(); return; }

    const items = [
      { type: "advanced_move", label: "⚡ Advanced Move (Movimento Avançado)" },
      { type: "damage", label: "⚔ Damage (Dano)" },
      { type: "health", label: "♥ Health (Saúde / Vida)" },
      { type: "rotation_mapper", label: "🔄 Rotation Mapper (Mapeador 360°)" },
      { type: "ghost_jump", label: "👻 Ghost Jump (Pulo Fantasma)" },
      { type: "character_icon", label: "🖼 Character Icon (Ícones Loja/UI)" }
    ];

    menu = document.createElement("div");
    menu.id = "bb-comp-dropdown";
    menu.style.cssText = "position:fixed;right:14px;bottom:44px;width:236px;background:#252525;border:1px solid #f39c12;border-radius:4px;box-shadow:0 6px 20px rgba(0,0,0,0.85);z-index:3000;overflow:hidden;";
    menu.innerHTML = '<div style="padding:6px 10px;background:#1b1b1b;color:#f39c12;font-weight:bold;font-size:11px;border-bottom:1px solid #383838;">ADD CHARACTER COMPONENT</div>' +
      items.map(it => '<button type="button" onclick="BB.createCharacterComponent(\'' + it.type + '\')" style="width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #323232;color:#eee;padding:7px 10px;font-size:11px;cursor:pointer;" onmouseover="this.style.background=\'#f39c12\';this.style.color=\'#111\';" onmouseout="this.style.background=\'none\';this.style.color=\'#eee\';">' + it.label + '</button>').join("");
    document.body.appendChild(menu);

    const closeDrop = ev => {
      if (!menu.contains(ev.target) && !ev.target.closest(".inspector-footer")) {
        menu.remove();
        document.removeEventListener("mousedown", closeDrop);
      }
    };
    setTimeout(() => document.addEventListener("mousedown", closeDrop), 10);
  },

  createCharacterComponent(compType) {
    const menu = document.getElementById("bb-comp-dropdown");
    if (menu) menu.remove();
    const ent = this.getSelectedEntity();
    if (!ent) return;
    this.saveHistory();
    if (!Array.isArray(ent.components)) ent.components = [];

    if (["damage", "health", "rotation_mapper", "character_icon"].includes(compType)) {
      const existing = ent.components.find(c => c.type === compType);
      if (existing) {
        this.renderInspector();
        return;
      }
    }

    const id = "cmp_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    const presets = {
      advanced_move: {
        id, type: "advanced_move",
        name: "Advanced Move " + (ent.components.filter(c => c.type === "advanced_move").length + 1),
        animFrames: [], soundSrc: null, soundName: "",
        activateOnRelease: false, velX: 8, velY: 0, angularVel: 0,
        mathOp: "replace", event: "none", affectedAsset: "all", timeout: 0.25,
        colShape: "polygon", colScaleX: 1, colScaleY: 0.6, colOffsetX: 0, colOffsetY: 0.2
      },
      damage: {
        id, type: "damage", damage: 1, damageDelay: 0.5
      },
      health: {
        id, type: "health", takingDamageAnim: [], takingDamageSound: null, takingDamageSoundName: "",
        deathDelay: 0.6, health: 3, lives: this.project.world.lives || 3
      },
      rotation_mapper: {
        id, type: "rotation_mapper", frames: []
      },
      ghost_jump: {
        id, type: "ghost_jump",
        jumpVelMin: 11, jumpVelMax: 13, jumpGravMin: 0.55, jumpGravMax: 0.65,
        jumpSpeed: 5, jumpDuration: 0.35, jumpTimeout: 0.15, jumpCount: 1,
        continuousJump: false, activateOnRelease: false, event: "none",
        syncAnim: false, animFrames: [], groundFrames: [],
        groundScaleW: 1.15, groundScaleH: 0.45,
        jumpSound: null, jumpSoundName: "", doubleJumpSound: null, doubleJumpSoundName: "",
        colShape: "circle", colScaleX: 0.85, colScaleY: 0.85, colOffsetX: 0, colOffsetY: 0
      },
      character_icon: {
        id, type: "character_icon", regularIcon: null, lockedIcon: null, selectedIcon: null
      }
    };

    if (presets[compType]) {
      ent.components.push(presets[compType]);
      if (compType === "health") {
        this.project.world.lives = presets.health.lives;
      }
      this.renderInspector();
    }
  },

  removeCharacterComponent(compId) {
    const ent = this.getSelectedEntity();
    if (!ent || !Array.isArray(ent.components)) return;
    this.saveHistory();
    ent.components = ent.components.filter(c => c.id !== compId);
    this.renderInspector();
  },

  updateComponentProp(compId, key, val) {
    const ent = this.getSelectedEntity();
    if (!ent || !Array.isArray(ent.components)) return;
    const comp = ent.components.find(c => c.id === compId);
    if (!comp) return;
    this.saveHistory();
    comp[key] = val;
    if (comp.type === "health" && key === "lives") {
      this.project.world.lives = Math.max(1, parseInt(val, 10) || 1);
    }
  },

  importComponentMedia(e, compId, fieldKey, isMulti = false, nameField = null) {
    const files = Array.from(e.target.files || []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const ent = this.getSelectedEntity();
    if (!files.length || !ent || !Array.isArray(ent.components)) return;
    const comp = ent.components.find(c => c.id === compId);
    if (!comp) return;
    this.saveHistory();

    if (isMulti) {
      const loaded = [];
      let done = 0;
      files.forEach((f, idx) => {
        const r = new FileReader();
        r.onload = ev => {
          loaded[idx] = ev.target.result;
          done++;
          if (done === files.length) {
            comp[fieldKey] = loaded;
            this.renderInspector();
          }
        };
        r.readAsDataURL(f);
      });
    } else {
      const r = new FileReader();
      r.onload = ev => {
        comp[fieldKey] = ev.target.result;
        if (nameField) comp[nameField] = files[0].name;
        this.renderInspector();
      };
      r.readAsDataURL(files[0]);
    }
  },

  editComponentCollision(compId) {
    const ent = this.getSelectedEntity();
    if (!ent || !Array.isArray(ent.components)) return;
    const comp = ent.components.find(c => c.id === compId);
    if (!comp) return;
    this.saveHistory();
    this._prevEntColState = {
      shape: ent.shape,
      colScaleX: ent.colScaleX ?? 1,
      colScaleY: ent.colScaleY ?? 1,
      colOffsetX: ent.colOffsetX ?? 0,
      colOffsetY: ent.colOffsetY ?? 0
    };
    ent.shape = comp.colShape || "polygon";
    ent.colScaleX = comp.colScaleX ?? 1;
    ent.colScaleY = comp.colScaleY ?? 1;
    ent.colOffsetX = comp.colOffsetX ?? 0;
    ent.colOffsetY = comp.colOffsetY ?? 0;
    this._editingCompCollisionId = compId;
    this.openShapeEditor();
  },

  renderCharacterComponents(ent) {
    const list = ent.components || [];
    if (!list.length) return "";
    return list.map(c => {
      if (c.type === "advanced_move") {
        const assetRow = c.event === "collision"
          ? '<div class="prop-row"><label>Affected Asset</label>' +
            '<select onchange="BB.updateComponentProp(\'' + c.id + '\',\'affectedAsset\',this.value)">' +
            '<option value="none"' + (c.affectedAsset === "none" ? " selected" : "") + '>None</option>' +
            '<option value="all"' + ((c.affectedAsset || "all") === "all" ? " selected" : "") + '>All</option>' +
            '<option value="platform"' + (c.affectedAsset === "platform" ? " selected" : "") + '>Platform</option>' +
            '<option value="enemy"' + (c.affectedAsset === "enemy" ? " selected" : "") + '>Enemy</option>' +
            '<option value="decoration"' + (c.affectedAsset === "decoration" ? " selected" : "") + '>Decoration</option>' +
            '</select></div>'
          : "";

        return [
          '<div class="prop-group" style="border-left:3px solid #f39c12;padding-left:6px;">',
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">',
          '<h4 style="margin:0;">⚡ Advanced Move</h4>',
          '<button type="button" onclick="BB.removeCharacterComponent(\'' + c.id + '\')" style="background:#8e2424;border:none;color:#fff;padding:1px 6px;border-radius:2px;cursor:pointer;font-size:10px;">✕</button>',
          '</div>',
          '<div class="prop-row"><label>Name</label><input type="text" value="' + (c.name || "Advanced Move") + '" onchange="BB.updateComponentProp(\'' + c.id + '\',\'name\',this.value)"></div>',
          '<button type="button" class="btn-edit-box" style="margin-bottom:6px;" onclick="BB.editComponentCollision(\'' + c.id + '\')">Collision Shape (Edit)</button>',
          '<div class="prop-row"><label>Animation (' + (c.animFrames || []).length + 'f)</label>',
          '<label class="file-btn" style="width:120px;padding:3px;font-size:10px;">+ .PNG Seq<input type="file" accept="image/*" multiple hidden onchange="BB.importComponentMedia(event,\'' + c.id + '\',\'animFrames\',true)"></label></div>',
          '<div class="prop-row"><label>Sound</label>',
          '<label class="file-btn" style="width:120px;padding:3px;font-size:10px;overflow:hidden;text-overflow:ellipsis;">' + (c.soundName || "+ .MP3/.WAV") + '<input type="file" accept="audio/*" hidden onchange="BB.importComponentMedia(event,\'' + c.id + '\',\'soundSrc\',false,\'soundName\')"></label></div>',
          '<div class="check-row"><label>Activate On Release</label><input type="checkbox"' + (c.activateOnRelease ? " checked" : "") + ' onchange="BB.updateComponentProp(\'' + c.id + '\',\'activateOnRelease\',this.checked)"></div>',
          '<div class="prop-row"><label>Linear Vel (X / Y)</label><div class="prop-row-2">',
          '<input type="number" step="0.5" value="' + (c.velX ?? 8) + '" onchange="BB.updateComponentProp(\'' + c.id + '\',\'velX\',parseFloat(this.value)||0)">',
          '<input type="number" step="0.5" value="' + (c.velY ?? 0) + '" onchange="BB.updateComponentProp(\'' + c.id + '\',\'velY\',parseFloat(this.value)||0)">',
          '</div></div>',
          BB._compNum(c.id, "Angular Velocity", "angularVel", c.angularVel ?? 0, 1),
          BB._compSel(c.id, "Math Operation", "mathOp", c.mathOp || "replace", [
            ["replace", "Replace"], ["add", "Add"], ["multiply", "Multiply"]
          ], false),
          BB._compSel(c.id, "Event", "event", c.event || "none", [
            ["none", "None (UI Button)"], ["on_start", "On Start"], ["collision", "Collision"]
          ], true),
          assetRow,
          BB._compNum(c.id, "Timeout (sec)", "timeout", c.timeout ?? 0.25, 0.05, 0),
          '</div>'
        ].join("");
      }

      if (c.type === "damage") {
        return [
          BB._compHeader(c.id, "⚔ Damage (Dano)", "#e74c3c"),
          BB._compNum(c.id, "Damage", "damage", c.damage ?? 1, 1, 1),
          BB._compNum(c.id, "Damage Delay (s)", "damageDelay", c.damageDelay ?? 0.5, 0.1, 0),
          '</div>'
        ].join("");
      }

      if (c.type === "health") {
        return [
          BB._compHeader(c.id, "♥ Health (Saúde / Vida)", "#2ecc71"),
          BB._compFile(c.id, "Taking Damage Anim (" + (c.takingDamageAnim || []).length + "f)", "takingDamageAnim", "+ .PNG", "image/*", true, null),
          BB._compFile(c.id, "Taking Damage Sound", "takingDamageSound", c.takingDamageSoundName || "+ .MP3", "audio/*", false, "takingDamageSoundName"),
          BB._compNum(c.id, "Death Delay (sec)", "deathDelay", c.deathDelay ?? 0.6, 0.1, 0),
          BB._compNum(c.id, "Health (HP)", "health", c.health ?? 3, 1, 1),
          BB._compNum(c.id, "Lives (Vidas)", "lives", c.lives ?? 3, 1, 1),
          '</div>'
        ].join("");
      }

      if (c.type === "rotation_mapper") {
        return [
          BB._compHeader(c.id, "🔄 Rotation Mapper", "#3498db"),
          '<p style="font-size:10px;color:#aaa;margin-bottom:6px;">Sincroniza frames (0° a 360°) com a rotação do personagem.</p>',
          BB._compFile(c.id, "Animation (" + (c.frames || []).length + "f)", "frames", "+ Sequência .PNG", "image/*", true, null),
          '</div>'
        ].join("");
      }

      if (c.type === "ghost_jump") {
        return [
          BB._compHeader(c.id, "👻 Ghost Jump", "#9b59b6"),
          BB._compPair(c.id, "Jump Vel (Min/Max)", "jumpVelMin", c.jumpVelMin ?? 11, "jumpVelMax", c.jumpVelMax ?? 13, 0.5),
          BB._compPair(c.id, "Jump Grav (Min/Max)", "jumpGravMin", c.jumpGravMin ?? 0.55, "jumpGravMax", c.jumpGravMax ?? 0.65, 0.05),
          BB._compNum(c.id, "Jump Speed", "jumpSpeed", c.jumpSpeed ?? 5, 0.5, 0),
          BB._compNum(c.id, "Jump Duration (s)", "jumpDuration", c.jumpDuration ?? 0.35, 0.05, 0),
          BB._compNum(c.id, "Jump Timeout (s)", "jumpTimeout", c.jumpTimeout ?? 0.15, 0.05, 0),
          BB._compNum(c.id, "Jump Count", "jumpCount", c.jumpCount ?? 1, 1, 1),
          BB._compChk(c.id, "Continuous Jump", "continuousJump", c.continuousJump),
          BB._compChk(c.id, "Activate On Release", "activateOnRelease", c.activateOnRelease),
          BB._compSel(c.id, "Event", "event", c.event || "none", [
            ["none", "None (UI Button)"], ["on_start", "On Start"], ["collision", "Collision"]
          ], false),
          BB._compChk(c.id, "Synchronize Animation", "syncAnim", c.syncAnim),
          '<button type="button" class="btn-edit-box" style="margin-bottom:6px;" onclick="BB.editComponentCollision(\'' + c.id + '\')">Collision Shape (Edit)</button>',
          BB._compFile(c.id, "Animation (" + (c.animFrames || []).length + "f)", "animFrames", "+ Jump .PNG", "image/*", true, null),
          BB._compFile(c.id, "Ground FX (" + (c.groundFrames || []).length + "f)", "groundFrames", "+ Ground .PNG", "image/*", true, null),
          BB._compPair(c.id, "Ground Size (W/H)", "groundScaleW", c.groundScaleW ?? 1.15, "groundScaleH", c.groundScaleH ?? 0.45, 0.05),
          BB._compFile(c.id, "Jump Sound", "jumpSound", c.jumpSoundName || "+ .MP3", "audio/*", false, "jumpSoundName"),
          BB._compFile(c.id, "Double Jump Sound", "doubleJumpSound", c.doubleJumpSoundName || "+ .MP3", "audio/*", false, "doubleJumpSoundName"),
          '</div>'
        ].join("");
      }

      if (c.type === "character_icon") {
        return [
          BB._compHeader(c.id, "🖼 Character Icon", "#00e5ff"),
          BB._compFile(c.id, "Regular Icon", "regularIcon", c.regularIcon ? "✓ Trocar .PNG" : "+ Regular .PNG", "image/*", false, null),
          BB._compFile(c.id, "Locked Icon", "lockedIcon", c.lockedIcon ? "✓ Trocar .PNG" : "+ Locked .PNG", "image/*", false, null),
          BB._compFile(c.id, "Selected Icon", "selectedIcon", c.selectedIcon ? "✓ Trocar .PNG" : "+ Selected .PNG", "image/*", false, null),
          '</div>'
        ].join("");
      }
      return "";
    }).join("");
  },

  _compHeader(id, title, color) {
    const el = document.createElement("div");
    el.innerHTML = '<div class="prop-group" style="border-left:3px solid ' + color + ';padding-left:6px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
      '<h4 style="margin:0;">' + title + '</h4>' +
      '<button type="button" onclick="BB.removeCharacterComponent(\'' + id + '\')" style="background:#8e2424;border:none;color:#fff;padding:1px 6px;border-radius:2px;cursor:pointer;font-size:10px;">✕</button>' +
      '</div></div>';
    return el.firstChild.outerHTML.replace(/<\/div>$/, "");
  },

  _compNum(id, label, key, val, step, min) {
    const minAttr = min !== undefined ? ' min="' + min + '"' : "";
    return '<div class="prop-row"><label>' + label + '</label>' +
      '<input type="number" step="' + step + '"' + minAttr + ' value="' + val + '" onchange="BB.updateComponentProp(\'' + id + '\',\'' + key + '\',parseFloat(this.value)||0)"></div>';
  },

  _compPair(id, label, k1, v1, k2, v2, step) {
    return '<div class="prop-row"><label>' + label + '</label><div class="prop-row-2">' +
      '<input type="number" step="' + step + '" value="' + v1 + '" onchange="BB.updateComponentProp(\'' + id + '\',\'' + k1 + '\',parseFloat(this.value)||0)">' +
      '<input type="number" step="' + step + '" value="' + v2 + '" onchange="BB.updateComponentProp(\'' + id + '\',\'' + k2 + '\',parseFloat(this.value)||0)">' +
      '</div></div>';
  },

  _compChk(id, label, key, checked) {
    return '<div class="check-row"><label>' + label + '</label>' +
      '<input type="checkbox"' + (checked ? " checked" : "") + ' onchange="BB.updateComponentProp(\'' + id + '\',\'' + key + '\',this.checked)"></div>';
  },

  _compSel(id, label, key, cur, opts, refresh) {
    const extra = refresh ? ";BB.renderInspector();" : "";
    const optHtml = opts.map(o => '<option value="' + o[0] + '"' + (cur === o[0] ? " selected" : "") + '>' + o[1] + '</option>').join("");
    return '<div class="prop-row"><label>' + label + '</label>' +
      '<select onchange="BB.updateComponentProp(\'' + id + '\',\'' + key + '\',this.value)' + extra + '">' + optHtml + '</select></div>';
  },

  _compFile(id, label, key, btnText, accept, multi, nameKey) {
    const mAttr = multi ? " multiple" : "";
    const nArg = nameKey ? "'" + nameKey + "'" : "null";
    return '<div class="prop-row"><label>' + label + '</label>' +
      '<label class="file-btn" style="width:120px;padding:3px;font-size:10px;overflow:hidden;text-overflow:ellipsis;">' + btnText +
      '<input type="file" accept="' + accept + '"' + mAttr + ' hidden onchange="BB.importComponentMedia(event,\'' + id + '\',\'' + key + '\',' + multi + ',' + nArg + ')">' +
      '</label></div>';
  },

  newProject() { if (confirm("Criar novo projeto?")) location.reload(); },
  openProjectDialog() { document.getElementById("json-loader").click(); },
  extractMediaToZip(zip, projectObj, keepInlineInObj = false) {
    let imgIdx = 1, sndIdx = 1;
    const mapCache = new Map();
    const walk = node => {
      if (!node || typeof node !== "object") return node;
      if (Array.isArray(node)) return node.map(item => walk(item));
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        if (k === "spriteImg" || k === "_cacheImg" || k === "_img" || k === "_loopAud") continue;
        if (typeof v === "string" && v.startsWith("data:")) {
          const match = v.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            const mime = match[1].toLowerCase();
            const b64 = match[2];
            if (!mapCache.has(v)) {
              if (mime.startsWith("image/")) {
                const ext = mime.includes("gif") ? "gif" : mime.includes("webp") ? "webp" : "png";
                const relPath = `images/img_${imgIdx++}.${ext}`;
                zip.file(relPath, b64, { base64: true });
                mapCache.set(v, relPath);
              } else if (mime.startsWith("audio/")) {
                const ext = mime.includes("wav") ? "wav" : "mp3";
                const relPath = `sounds/snd_${sndIdx++}.${ext}`;
                zip.file(relPath, b64, { base64: true });
                mapCache.set(v, relPath);
              }
            }
            out[k] = keepInlineInObj ? v : (mapCache.get(v) || v);
            continue;
          }
        }
        out[k] = walk(v);
      }
     return out;
    };
    return walk(projectObj);
  },

  async saveProjectJSON() {
    const safeName = (this.project.name || "project").trim().replace(/[^\w\-]+/g, "_");
    if (typeof JSZip === "undefined") {
      const clean = JSON.stringify(this.project, (k, v) => (k === "spriteImg" || k === "_cacheImg" || k === "_img") ? undefined : v, 2);
      const blob = new Blob([clean], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = safeName + ".bbdoc.json"; a.click();
      return;
    }
    const zip = new JSZip();
    const packagedProject = this.extractMediaToZip(zip, this.project, false);
    const inlineProject = this.extractMediaToZip(new JSZip(), this.project, true);
    zip.file("project.bbdoc.json", JSON.stringify(packagedProject, null, 2));
    const htmlContent = BB.buildStandaloneHTMLContent(inlineProject, "Mobile");
    zip.file("index.html", htmlContent);
    const zipBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zipBlob);
    a.download = `${safeName}.zip`;
    a.click();
  }
};
// =========================================================
// CREATOR WIZARD: TODOS OS 38 TEMPLATES DO BUILDBOX 2.11
// =========================================================
BB.selectedTemplate = "Platformer";

BB.templatesList = [
  { id: "Default Portrait", cat: "zigzag", bg: "#ff004c", fg: "#0a0a0c", accent: "#ffffff", grav: 0, jump: 10, spd: 4.5, autoRun: true },
  { id: "Default Landscape", cat: "platformer", bg: "#181828", fg: "#ff2e63", accent: "#08d9d6", grav: 0.65, jump: 13, spd: 4.5 },
 { id: "Advanced Sample Game", cat: "advanced_sample", bg: "#1b263b", fg: "#2ecc71", accent: "#f39c12", grav: 0.65, jump: 13.5, spd: 5 },
  { id: "Game", cat: "empty", bg: "#1e1e1e", fg: "#2ecc71", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "360 Shooter", cat: "shooter360", bg: "#0e0f17", fg: "#ff1e56", accent: "#ff6b00", grav: 0, jump: 8, spd: 5.5, neonShip: true },
  { id: "Around The World", cat: "orbit", bg: "#74c69d", fg: "#00f59b", accent: "#9b5de5", grav: 0.55, jump: 11, spd: 0.04, autoRun: true },
  { id: "Avoidance", cat: "avoid", bg: "#004b23", fg: "#70e000", accent: "#9d4edd", grav: 0, jump: 9, spd: 5.5 },
  { id: "Basketball", cat: "basketball", bg: "#0b5369", fg: "#39ff14", accent: "#ff6b00", grav: 0.42, jump: 16, spd: 5 },
  { id: "Break The Chain", cat: "chain", bg: "#0066cc", fg: "#ffffff", accent: "#ffffff", grav: 0.5, jump: 10, spd: 6 },
  { id: "Dogfight", cat: "dogfight", bg: "#1b263b", fg: "#ff1e56", accent: "#0096ff", grav: 0, jump: 8, spd: 5.2, autoRun: true },
  { id: "Downward Bounce", cat: "downward", bg: "#02c39a", fg: "#ffffff", accent: "#090d12", grav: 0.5, jump: 11.5, spd: 4.5, autoRun: true },
  { id: "Fall Buttons", cat: "fall_buttons", bg: "#02c39a", fg: "#ffffff", accent: "#090d12", grav: 0.45, jump: 10, spd: 5.5 },
  { id: "Fall Switch", cat: "fall_switch", bg: "#3d1826", fg: "#ff1e7a", accent: "#00f5ff", grav: 0, jump: 11, spd: 5.2, autoRun: true },
  { id: "Flappy", cat: "flappy", bg: "#2d6a4f", fg: "#74c69d", accent: "#ffbe0b", grav: 0.45, jump: 9.5, spd: 4.5, autoRun: true },
  { id: "Gravity Runner", cat: "gravity", bg: "#080c14", fg: "#ff1e7a", accent: "#ff5500", grav: 0.75, jump: 12, spd: 5.8, autoRun: true },
  { id: "Gravity Portal", cat: "gravity_portal", bg: "#1b263b", fg: "#ffffff", accent: "#00e5ff", grav: 0.72, jump: 12, spd: 5.8, autoRun: true },
   { id: "Impossible", cat: "impossible_run", bg: "#ff0055", fg: "#ffffff", accent: "#ffffff", grav: 0.74, jump: 13.5, spd: 5.8, autoRun: true },
  { id: "Iso Cubes", cat: "isocubes", bg: "#0096b4", fg: "#1b3b3a", accent: "#ffffff", grav: 0.68, jump: 13.5, spd: 4.5, autoRun: true },
  { id: "Iso Jump", cat: "isocubes", bg: "#0096b4", fg: "#1b3b3a", accent: "#ffffff", grav: 0.68, jump: 13.5, spd: 4.5, autoRun: true },
  { id: "Iso Jump Slide", cat: "isocubes", bg: "#004d80", fg: "#081424", accent: "#ffffff", grav: 0.68, jump: 14, spd: 4.8, autoRun: true, slideStyle: true },
   { id: "Jetpack", cat: "jetpack", bg: "#f4a261", fg: "#e76f51", accent: "#121216", grav: 0.42, jump: 9.5, spd: 5.2, autoRun: true },
  { id: "Jumping", cat: "doodle_jump", bg: "#5a189a", fg: "#ff9e00", accent: "#ffffff", grav: 0.52, jump: 14.5, spd: 6 },
  { id: "Jump Tower", cat: "tower_drop", bg: "#c95854", fg: "#ffffff", accent: "#ffffff", grav: 0.55, jump: 12.5, spd: 5 },
  { id: "Jump Trap", cat: "jump_trap", bg: "#ff0818", fg: "#120f14", accent: "#ffffff", grav: 0.72, jump: 13.5, spd: 5.6, autoRun: true },
    { id: "Lock Star", cat: "pop_lock", bg: "#80a832", fg: "#587822", accent: "#ffffff", grav: 0, jump: 10, spd: 4.5 },
  { id: "Mini Stages", cat: "mini_stages", bg: "#00f5d4", fg: "#080c10", accent: "#ff006e", grav: 0, jump: 10, spd: 5 },
  { id: "Motocross", cat: "motocross", bg: "#180826", fg: "#ff5400", accent: "#a855f7", grav: 0.55, jump: 12, spd: 6.2 },
  { id: "Pinball", cat: "pinball", bg: "#a8f0e0", fg: "#0096c7", accent: "#ffffff", grav: 0.38, jump: 15, spd: 5.5 },
   { id: "Pivot Duel", cat: "pivot_duel", bg: "#2a2d4a", fg: "#050508", accent: "#00ffa3", grav: 0, jump: 10, spd: 5.5, autoRun: true },
  { id: "Platformer", cat: "platformer", bg: "#d90429", fg: "#2b2d42", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Racing", cat: "walljump", bg: "#1e1b29", fg: "#0e0c14", accent: "#ffffff", grav: 0, jump: 11, spd: 6.5, autoRun: true },
  { id: "Ring Wall", cat: "ring_wall", bg: "#121116", fg: "#00ff88", accent: "#ff0a1e", grav: 0.45, jump: 9.5, spd: 4.5, autoRun: true },
  { id: "Runner", cat: "sunset_runner", bg: "#ff1f7a", fg: "#090d12", accent: "#090d12", grav: 0.58, jump: 14, spd: 6.2, autoRun: true },
  { id: "Rush Ball", cat: "lock_star", bg: "#4b3463", fg: "#ffffff", accent: "#ffffff", grav: 0, jump: 18, spd: 4.5 },
  { id: "Shape War", cat: "tower_defense", bg: "#261d36", fg: "#14101c", accent: "#00f5ff", grav: 0, jump: 8, spd: 2.2 },
  { id: "Shooting Runner", cat: "shooting_runner", bg: "#26b59b", fg: "#034736", accent: "#00ff88", grav: 0.65, jump: 13.5, spd: 5.6, autoRun: true },
  { id: "Side Shooter", cat: "shooter", bg: "#7b2cbf", fg: "#00bbf9", accent: "#ff9e00", grav: 0, jump: 9, spd: 5.5, neonShip: true },
  { id: "Square Stacker", cat: "stacker", bg: "#f4d58d", fg: "#003049", accent: "#ffffff", grav: 0.6, jump: 13, spd: 4.2 },
  { id: "Stage Clear", cat: "mini_stages", bg: "#08141e", fg: "#00f5d4", accent: "#2ecc71", grav: 0, jump: 10, spd: 5 },
  { id: "Sticky Jump", cat: "walljump", bg: "#8ac926", fg: "#19381f", accent: "#121614", grav: 0.35, jump: 11, spd: 6.5, autoRun: true },
  { id: "Swipeboard", cat: "swipeboard", bg: "#2b2633", fg: "#4a4356", accent: "#ffffff", grav: 0, jump: 9, spd: 6 },
  { id: "Switch Twitch", cat: "switch_twitch", bg: "#3d1826", fg: "#171620", accent: "#bfefff", grav: 0, jump: 11, spd: 5.2, autoRun: true },
  { id: "Wall Jump", cat: "walljump", bg: "#0d7a4f", fg: "#0a1612", accent: "#a855f7", grav: 0.35, jump: 11, spd: 7, autoRun: true },
  { id: "Wall Reverse", cat: "wall_reverse", bg: "#0096ff", fg: "#0a1628", accent: "#ffd60a", grav: 0.65, jump: 13, spd: 5.2, autoRun: true },
  { id: "ZigZag", cat: "runner", bg: "#f77f00", fg: "#d62828", accent: "#fcbf49", grav: 0.6, jump: 12.5, spd: 5.5, autoRun: true },
  { id: "Empty Portrait Game", cat: "empty", bg: "#1e1e1e", fg: "#2ecc71", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 },
  { id: "Empty Landscape Game", cat: "empty", bg: "#1e1e1e", fg: "#2ecc71", accent: "#ffffff", grav: 0.65, jump: 13, spd: 4.5 }
];

BB.multiplayerTemplatesList = [
  { id: "Arena Duel 1v1 (2P Local)", cat: "mp_arena", bg: "#0d1321", fg: "#ff2a6d", accent: "#05d9e8", p2Color: "#ff2a6d", grav: 0, jump: 8, spd: 5.2, isMultiplayer: true },
  { id: "Co-Op Platformer (2P Local)", cat: "mp_coop", bg: "#1b263b", fg: "#2ecc71", accent: "#00e5ff", p2Color: "#f39c12", grav: 0.65, jump: 13.5, spd: 4.8, isMultiplayer: true },
  { id: "Neon Race PvP (2P Local)", cat: "mp_race", bg: "#240046", fg: "#7b2cbf", accent: "#00f5d4", p2Color: "#ffbe0b", grav: 0.68, jump: 14, spd: 5.6, isMultiplayer: true }
];

BB.openCreator = function () {
  const grid = document.getElementById("creator-templates-grid");
  grid.innerHTML = "";
  const renderCard = (tpl, isMp = false) => {
    const card = document.createElement("div");
    const active = tpl.id === this.selectedTemplate;
    const borderCol = active ? (isMp ? "#00e5ff" : "#f39c12") : (isMp ? "#1d4e5f" : "#333");
    card.style.cssText = `cursor:pointer;background:#262626;border:2px solid ${borderCol};border-radius:4px;padding:5px;text-align:center;`;
    card.innerHTML = `
      <div style="height:64px;border-radius:3px;background:${tpl.bg};position:relative;overflow:hidden;margin-bottom:5px;">
        <div style="position:absolute;bottom:0;left:0;right:0;height:18px;background:${tpl.fg};"></div>
        <div style="position:absolute;bottom:22px;left:24%;width:15px;height:15px;border-radius:50%;background:${tpl.accent};"></div>
        ${isMp ? `<div style="position:absolute;bottom:22px;right:24%;width:15px;height:15px;border-radius:50%;background:${tpl.p2Color};"></div>` : `<div style="position:absolute;top:14px;right:22%;width:14px;height:14px;background:${tpl.fg};transform:rotate(45deg);"></div>`}
        <span style="position:absolute;top:3px;left:5px;color:${isMp ? "#00e5ff" : "#f39c12"};font-size:10px;">${isMp ? "🌐 P1 vs P2" : "★"}</span>
      </div>
      <div style="font-size:10px;color:${active ? (isMp ? "#00e5ff" : "#f39c12") : "#ddd"};font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tpl.id}</div>
    `;
    card.onclick = () => {
      this.selectedTemplate = tpl.id;
      document.getElementById("cr-selected-label").textContent = tpl.id;
      if (document.getElementById("cr-name").value === "Untitled") document.getElementById("cr-name").value = tpl.id;
      this.openCreator();
    };
    return card;
  };

  this.templatesList.forEach(tpl => grid.appendChild(renderCard(tpl, false)));

  const mpHeader = document.createElement("div");
  mpHeader.style.cssText = "grid-column:1 / -1;margin:10px 0 4px;padding:6px 8px;background:#16252b;border-left:3px solid #00e5ff;color:#00e5ff;font-weight:bold;font-size:12px;text-align:left;";
  mpHeader.innerHTML = "🎮 Creator — Multiplayer Local (2 Jogadores na Mesma Tela • 100% Offline)";
  grid.appendChild(mpHeader);

  this.multiplayerTemplatesList.forEach(tpl => grid.appendChild(renderCard(tpl, true)));
  this.openModal("modal-creator");
};

BB.loadCustomTemplateJSON = async function (templateId) {
  try {
    const res = await fetch(`templates/${encodeURIComponent(templateId)}.json?v=${Date.now()}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
};

BB.createFromTemplate = async function () {
  const allTpls = [...this.templatesList, ...(this.multiplayerTemplatesList || [])];
  const tpl = allTpls.find(t => t.id === this.selectedTemplate) || this.templatesList[0];
  const gameName = document.getElementById("cr-name").value.trim() || tpl.id;
  const customJson = await this.loadCustomTemplateJSON(tpl.id);

  if (customJson && Array.isArray(customJson.scenes) && customJson.scenes.length) {
    this.saveHistory();
    this.project = JSON.parse(JSON.stringify(customJson));
    this.project.name = gameName;
    if (this.project.uiScreens && this.project.uiScreens.main_menu) {
      const titleEl = this.project.uiScreens.main_menu.find(u => u.id === "mm_title");
      if (titleEl) titleEl.text = gameName.toUpperCase();
    }
    const firstWorld = (this.project.mindMapNodes || []).find(n => n.type === "world");
    if (firstWorld) {
      this.activeWorldId = firstWorld.id;
      firstWorld.scenes = this.project.scenes;
      firstWorld.currentSceneIndex = 0;
    }
    this.project.currentSceneIndex = 0;
    this.panX = 0;
    document.getElementById("project-title").textContent = gameName;
    document.getElementById("preview-title").textContent = gameName;
    const orient = this.project.orientation || "landscape";
    const orientEl = document.getElementById("set-orientation");
    if (orientEl) orientEl.value = orient;
    const gc = document.getElementById("game-canvas");
    if (gc) { const vp = this.getViewportSize(); gc.width = vp.w; gc.height = vp.h; }
    this.closeModal("modal-creator");
    this.switchMode("scene");
    this.refreshAll();
    return;
  }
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
  } else if (tpl.cat === "advanced_sample") {
    ents[0].x = 110; ents[0].y = 310; ents[0].jumpCount = 2;
    ents.push({ id: "adv_g1", type: "platform", name: "Main Ground", x: 900, y: 410, w: 1800, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#2ecc71", sprite: null });
    ents.push({ id: "adv_fall", type: "platform", name: "Falling Bridge", x: 350, y: 315, w: 130, h: 22, rot: 0, falling: true, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e67e22", sprite: null });
    ents.push({ id: "adv_pu1", type: "powerup", name: "Triple Shot", x: 350, y: 270, w: 28, h: 28, rot: 0, powerType: "triple_shot", scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#00e5ff" });
    ents.push({ id: "adv_mov", type: "platform", name: "Moving Elevator", x: 640, y: 260, w: 140, h: 22, rot: 0, velX: 2.2, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#27ae60", sprite: null });
    ents.push({ id: "adv_en1", type: "enemy", name: "Chaser Guard", x: 880, y: 372, w: 36, h: 36, rot: 0, chasePlayer: true, chaseSpeed: 2.0, shootsBack: true, shootInterval: 110, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e74c3c", sprite: null });
    ents.push({ id: "adv_cp", type: "checkpoint", name: "Mid Checkpoint", x: 1080, y: 365, w: 28, h: 50, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#3498db", sprite: null });
    ents.push({ id: "adv_jmp", type: "transform", name: "Spring Pad", x: 1280, y: 378, w: 42, h: 24, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#f39c12", sprite: null });
    ents.push({ id: "adv_pu2", type: "powerup", name: "Invincible Shield", x: 1440, y: 210, w: 28, h: 28, rot: 0, powerType: "invincible", scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#00ff88" });
  } else if (tpl.cat === "flappy") {
    ents.push({ id: "g_bot", type: "platform", name: "Floor", x: 900, y: 435, w: 1800, h: 30, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    for (let x = 360; x <= 1560; x += 280) {
      const gapY = 160 + (x % 3) * 45;
      ents.push({ id: "pipe_t_" + x, type: "enemy", name: "Top Obstacle", x, y: gapY - 150, w: 46, h: 180, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "pipe_b_" + x, type: "enemy", name: "Bottom Obstacle", x, y: gapY + 170, w: 46, h: 180, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "c_" + x, type: "coin", name: "Star", x, y: gapY + 10, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 10 });
    }
   } else if (tpl.cat === "isocubes") {
    const isSlide = Boolean(tpl.slideStyle);
    ents[0].x = 120; ents[0].y = 490; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isIsoCube = true; ents[0].isoSlideMode = isSlide; ents[0].isoAlt = 0; ents[0].isoVy = 0;
    // Segmentos da ponte 3D isométrica inclinada com vãos entre plataformas
    const segs = [
      { x: 240, y: 510, w: 560, h: 75, pyr: [240, 420] },
      { x: 760, y: 380, w: 360, h: 75, pyr: [760] },
      { x: 1220, y: 265, w: 440, h: 75, pyr: [1150, 1340] },
      { x: 1740, y: 135, w: 480, h: 75, pyr: [1680] }
    ];
    segs.forEach((sg, idx) => {
      ents.push({
        id: "iso_blk_" + idx, type: "platform", name: "Iso Bridge " + (idx + 1),
        x: sg.x, y: sg.y, w: sg.w, h: sg.h, rot: -14,
        shape: "polygon", color: isSlide ? "#081424" : "#1b3b3a", isIsoBlock: true, isSlideBridge: isSlide, scaleX: 1, scaleY: 1, opacity: 1
      });
      sg.pyr.forEach((px, pIdx) => {
        const py = sg.y + (px - sg.x) * Math.tan((-14 * Math.PI) / 180) - 24;
        ents.push({
          id: "iso_pyr_" + idx + "_" + pIdx, type: "enemy", name: isSlide ? "Ruby Pyramid" : "Dark Pyramid",
          x: px, y: py, w: 32, h: 32, rot: -14,
          shape: "polygon", color: isSlide ? "#ff1a1a" : "#0f2423", isIsoPyramid: true, isRubyPyr: isSlide, scaleX: 1, scaleY: 1, opacity: 1
        });
      });
      ents.push({
        id: "iso_cn_" + idx, type: "coin", name: "Floating Gem",
        x: sg.x + 60, y: sg.y - 75, w: 14, h: 14, rot: 20,
        shape: "polygon", color: "#ff4d94", points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    });
  } else if (tpl.cat === "tower_drop") {
    ents[0].x = 390; ents[0].y = 140; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true;
    for (let i = 0; i < 9; i++) {
      const py = 200 + i * 210;
      const leftGap = i % 2 === 0;
      // Plataforma esquerda e direita com vão no meio
      ents.push({ id: "td_pL_" + i, type: "platform", name: "White Shelf L", x: leftGap ? 75 : 115, y: py, w: leftGap ? 150 : 230, h: 24, rot: 0, shape: "polygon", color: "#ffffff", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "td_pR_" + i, type: "platform", name: "White Shelf R", x: leftGap ? 335 : 375, y: py, w: leftGap ? 230 : 150, h: 24, rot: 0, shape: "polygon", color: "#ffffff", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1 });
      // Fileira de espinhos pretos sobre um dos lados
      const spikeStart = leftGap ? 45 : 70;
      for (let s = 0; s < 3; s++) {
        ents.push({ id: "td_sp_" + i + "_" + s, type: "enemy", name: "Dark Spike", x: spikeStart + s * 28, y: py - 24, w: 24, h: 24, rot: 0, shape: "polygon", color: "#1a1118", scaleX: 1, scaleY: 1, opacity: 1 });
      }
      // Cubo dourado brilhante em plataforma intermediária
      ents.push({ id: "td_mid_" + i, type: "platform", name: "Gold Shelf", x: 225, y: py + 105, w: 96, h: 22, rot: 0, shape: "polygon", color: "#ffffff", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "td_cn_" + i, type: "coin", name: "Gold Cube", x: 225, y: py + 76, w: 16, h: 16, rot: 0, shape: "polygon", color: "#ffaa00", isGoldCube: true, points: 25, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "downward") {
    ents[0].x = 70; ents[0].y = 110; ents[0].w = 38; ents[0].h = 38;
    ents[0].color = "#090d12"; ents[0].isDownBall = true;
    for (let i = 0; i < 8; i++) {
      const ry = 180 + i * 240;
      const slopeRight = i % 2 === 0;
      ents.push({
        id: "dramp_" + i, type: "platform", name: "White Ramp",
        x: slopeRight ? 150 : 300, y: ry, w: 300, h: 24,
        rot: slopeRight ? 24 : -24, slopeDir: slopeRight ? 1 : -1,
        shape: "polygon", color: "#f8fafc", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "dspk_" + i, type: "enemy", name: "Pink Ramp Spike",
        x: slopeRight ? 110 : 340, y: ry - 26, w: 26, h: 26,
        rot: slopeRight ? 24 : -24,
        shape: "polygon", color: "#ff006e", scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "dcoin_" + i, type: "coin", name: "Yellow Cube",
        x: slopeRight ? 230 : 220, y: ry + 15, w: 16, h: 16, rot: 0,
        shape: "polygon", color: "#ffee00", isGoldCube: true, points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
   } else if (tpl.cat === "impossible_run") {
    this.project.parallax = [
      { name: "Layer 1 (Magenta Neon)", speed: 0.08, color: "#ff0055", sprite: null },
      { name: "Layer 2 (Pink Towers)", speed: 0.22, color: "#ff5c8a", sprite: null },
      { name: "Layer 3 (Near Glow)", speed: 0.40, color: "#ff85a1", sprite: null }
    ];
    ents[0].x = 120; ents[0].y = 305; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true; ents[0].jumpCount = 2;
    ents.push({ id: "imp_floor", type: "platform", name: "White Floor", x: 1000, y: 390, w: 2000, h: 120, rot: 0, shape: "polygon", color: "#ffffff", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 340; x <= 1760; x += 340) {
      // Fileira de 3 espinhos escuros no chão branco
      for (let s = 0; s < 3; s++) {
        ents.push({
          id: "imp_spk_" + x + "_" + s, type: "enemy", name: "Dark Spike",
          x: x + s * 30, y: 315, w: 30, h: 30, rot: 0,
          shape: "polygon", color: "#240b36", scaleX: 1, scaleY: 1, opacity: 1
        });
      }
      // Bloco/degrau branco elevado com cantos arredondados
      ents.push({
        id: "imp_blk_" + x, type: "platform", name: "White Block",
        x: x + 185, y: 310, w: 96, h: 42, rot: 0,
        shape: "polygon", color: "#ffffff", isWhiteStep: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "imp_cn_" + x, type: "coin", name: "Spark Orb",
        x: x + 185, y: 245, w: 14, h: 14, rot: 0,
        shape: "circle", color: "#ffffff", points: 15, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "jump_trap") {
    this.project.parallax = [
      { name: "Layer 1 (Crimson Sky)", speed: 0.08, color: "#ff0818", sprite: null },
      { name: "Layer 2 (Red Hills)", speed: 0.22, color: "#a80d22", sprite: null },
      { name: "Layer 3 (Near Silhouette)", speed: 0.42, color: "#800818", sprite: null }
    ];
    ents[0].x = 120; ents[0].y = 260; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true; ents[0].jumpCount = 2;
    ents.push({ id: "jt_floor", type: "platform", name: "Black Ground", x: 1000, y: 410, w: 2000, h: 80, rot: 0, shape: "polygon", color: "#120f14", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 320; x <= 1760; x += 260) {
      ents.push({
        id: "jt_blk_" + x, type: "platform", name: "Rounded Pillar",
        x, y: 332, w: 124, h: 82, rot: 0,
        shape: "polygon", color: "#120f14", isDarkPillar: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "jt_spk_" + x, type: "enemy", name: "Pit Spike",
        x: x + 130, y: 354, w: 34, h: 36, rot: 0,
        shape: "polygon", color: "#0c0a0e", scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "jt_cn_" + x, type: "coin", name: "Sun Spark",
        x: x + 130, y: 265, w: 14, h: 14, rot: 0,
        shape: "circle", color: "#ffe5ec", points: 15, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "sunset_runner") {
    this.project.parallax = [
      { name: "Layer 1 (Sunset Sky)", speed: 0.08, color: "#ff1f7a", sprite: null },
      { name: "Layer 2 (Purple Hills)", speed: 0.25, color: "#5e2b6d", sprite: null },
      { name: "Layer 3 (Near Ridge)", speed: 0.45, color: "#3d1e4d", sprite: null }
    ];
    ents[0].x = 120; ents[0].y = 320; ents[0].w = 38; ents[0].h = 38;
    ents[0].color = "#090d12";
    ents.push({ id: "sr_base", type: "platform", name: "Black Ground", x: 1000, y: 410, w: 2000, h: 80, rot: 0, shape: "polygon", color: "#090d12", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 360; x <= 1760; x += 340) {
      // Degraus elevados pretos com rampa visual
      ents.push({ id: "sr_step_" + x, type: "platform", name: "Black Hill", x: x + 90, y: 345, w: 170, h: 55, rot: 0, shape: "polygon", color: "#090d12", isSlopeHill: true, scaleX: 1, scaleY: 1, opacity: 1 });
      // Losango branco com miolo cinza
      ents.push({ id: "sr_dia_" + x, type: "enemy", name: "White Diamond", x: x - 40, y: 265, w: 34, h: 46, rot: 0, shape: "polygon", color: "#ffffff", isWhiteDiamond: true, scaleX: 1, scaleY: 1, opacity: 1 });
      // Cubo dourado brilhante
      ents.push({ id: "sr_gold_" + x, type: "coin", name: "Gold Cube", x: x + 15, y: 335, w: 16, h: 16, rot: 0, shape: "polygon", color: "#ffaa00", isGoldCube: true, points: 20, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "vshooter") {
    ents[0].x = 225; ents[0].y = 660; ents[0].w = 64; ents[0].h = 54;
    ents[0].color = "#0096ff"; ents[0].isBlueTriShip = true;
    ents.push({ id: "vs_L", type: "platform", name: "Left Wall", x: 16, y: 400, w: 32, h: 3200, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "vs_R", type: "platform", name: "Right Wall", x: 434, y: 400, w: 32, h: 3200, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let y = 320; y >= -1800; y -= 190) {
      const ex = 80 + ((Math.abs(y) * 37) % 290);
      ents.push({ id: "vse_" + y, type: "enemy", name: "Magenta Invader", x: ex, y, w: 42, h: 42, rot: 180, velX: (y % 380 === 0 ? 1.8 : -1.8), shape: "polygon", color: "#ff006e", scaleX: 1, scaleY: 1, opacity: 1 });
      if (Math.abs(y) % 570 === 0) {
        ents.push({ id: "vsp_" + y, type: "powerup", name: "Triple Green Tri", x: 225, y: y - 80, w: 28, h: 28, rot: 0, shape: "circle", color: "#00ff44", powerType: "triple_shot", scaleX: 1, scaleY: 1, opacity: 1 });
      }
    }
  } else if (tpl.cat === "switch_twitch") {
    ents[0].x = 115; ents[0].y = 640; ents[0].w = 38; ents[0].h = 38;
    ents[0].color = "#bfefff"; ents[0].isTwitchCube = true; ents[0].twitchSide = -1; ents[0].twitchTrail = [];
    for (let y = 460; y >= -1600; y -= 230) {
      const onLeft = Math.abs(y / 230) % 2 === 0;
      ents.push({
        id: "st_orb_" + y, type: "enemy", name: "Crimson Plasma",
        x: onLeft ? 115 : 335, y, w: 32, h: 32, rot: 0, velY: 2.2,
        shape: "circle", color: "#ff004c", isCrimsonComet: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "st_dot_" + y, type: "coin", name: "Halo Pulse",
        x: 225, y: y - 95, w: 22, h: 22, rot: 0,
        shape: "circle", color: "#ffffff", isHaloDot: true, points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "zigzag") {
    ents[0].x = 225; ents[0].y = 630; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true; ents[0].zigDir = 1;
    ents.push({ id: "zw_L", type: "platform", name: "Left Black Wall", x: 48, y: 400, w: 96, h: 2600, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "zw_R", type: "platform", name: "Right Black Wall", x: 402, y: 400, w: 96, h: 2600, rot: 0, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let y = 480; y >= -1400; y -= 220) {
      const onLeft = Math.abs(y / 220) % 2 === 0;
      for (let s = 0; s < 4; s++) {
        ents.push({ id: "zsp_" + y + "_" + s, type: "enemy", name: "Black Wall Spike", x: onLeft ? 108 : 342, y: y - s * 28, w: 24, h: 24, rot: onLeft ? 90 : -90, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
      }
      ents.push({ id: "ztri_" + y, type: "enemy", name: "Floating Triangle", x: onLeft ? 285 : 165, y: y - 95, w: 34, h: 34, rot: 180, shape: "polygon", color: "#0a0a0c", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "zcn_" + y, type: "coin", name: "Ruby Dot", x: 225, y: y - 40, w: 16, h: 16, rot: 0, shape: "circle", color: "#99002b", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "gravity") {
    ents[0].x = 130; ents[0].y = 335; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ff5500"; ents[0].isGravityOrb = true; ents[0].gravDir = 1;
    // Bordas pretas sólidas do teto e chão
    ents.push({ id: "g_ceil", type: "platform", name: "Top Border", x: 1000, y: 38, w: 2000, h: 76, rot: 0, shape: "polygon", color: "#000000", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "g_floor", type: "platform", name: "Bottom Border", x: 1000, y: 412, w: 2000, h: 76, rot: 0, shape: "polygon", color: "#000000", scaleX: 1, scaleY: 1, opacity: 1 });
    // Blocos rosa no chão/teto e losangos rosa flutuantes no centro
    for (let x = 340; x <= 1840; x += 280) {
      const onTop = (x / 280) % 2 === 0;
      const baseY = onTop ? 98 : 352;
      for (let b = 0; b < 3; b++) {
        ents.push({ id: "gb_" + x + "_" + b, type: "enemy", name: "Neon Block", x: x + b * 46, y: baseY, w: 40, h: 40, rot: 0, shape: "polygon", color: "#ff1e7a", scaleX: 1, scaleY: 1, opacity: 1 });
      }
      ents.push({ id: "gd_" + x, type: "enemy", name: "Neon Diamond", x: x + 165, y: onTop ? 285 : 165, w: 38, h: 38, rot: 45, shape: "polygon", color: "#ff1e7a", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "gc_" + x, type: "coin", name: "Energy Star", x: x + 165, y: onTop ? 155 : 295, w: 18, h: 18, rot: 0, shape: "circle", color: "#ff9e00", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "chain") {
    ents[0].x = 165; ents[0].y = 340; ents[0].w = 42; ents[0].h = 42;
    ents[0].color = "#ffffff"; ents[0].usePhysics = true; ents[0].objMass = 3.5;
    ents.push({ id: "anc_L", type: "platform", name: "Anchor Left", x: 135, y: 65, w: 54, h: 54, rot: 0, shape: "polygon", color: "#ffffff", usePhysics: false, isAnchor: true, scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "anc_R", type: "platform", name: "Anchor Right", x: 295, y: 65, w: 54, h: 54, rot: 0, shape: "polygon", color: "#ffffff", usePhysics: false, isAnchor: true, scaleX: 1, scaleY: 1, opacity: 1 });
    // Cria elos físicos individuais nas duas correntes para você editar, ligar ou cortar
    const chainLinks = [];
    let prevL = "anc_L";
    for (let i = 1; i <= 5; i++) {
      const lid = "chain_L_" + i;
      ents.push({ id: lid, type: "physics_object", name: "Chain Link L" + i, x: 135 + i * 5, y: 65 + i * 44, w: 16, h: 26, rot: 0, shape: "circle", color: "#ffffff", usePhysics: true, objMass: 1.0, isChainLink: true, scaleX: 1, scaleY: 1, opacity: 1 });
      chainLinks.push({ from: prevL, to: lid, cuttable: true });
      prevL = lid;
    }
    chainLinks.push({ from: prevL, to: ents[0].id, cuttable: true });

    let prevR = "anc_R";
    for (let i = 1; i <= 5; i++) {
      const rid = "chain_R_" + i;
      ents.push({ id: rid, type: "physics_object", name: "Chain Link R" + i, x: 295 - i * 22, y: 65 + i * 44, w: 16, h: 26, rot: 0, shape: "circle", color: "#ffffff", usePhysics: true, objMass: 1.0, isChainLink: true, scaleX: 1, scaleY: 1, opacity: 1 });
      chainLinks.push({ from: prevR, to: rid, cuttable: true });
      prevR = rid;
    }
    chainLinks.push({ from: prevR, to: ents[0].id, cuttable: true });

    ents.push({ id: "bucket_bot", type: "coin", name: "Target Bucket", x: 225, y: 720, w: 130, h: 54, rot: 0, velX: 1.8, shape: "polygon", color: "#111922", isBucket: true, points: 50, scaleX: 1, scaleY: 1, opacity: 1 });
    this._pendingChainLinks = chainLinks;
  } else if (tpl.cat === "basketball") {
    ents[0].x = 95; ents[0].y = 385; ents[0].w = 64; ents[0].h = 64;
    ents[0].color = "#ffffff"; ents[0].isLauncher = true; ents[0].aimAngle = -0.85; ents[0].aimDir = 1;
    ents.push({ id: "hoop_main", type: "coin", name: "Neon Hoop", x: 610, y: 175, w: 110, h: 32, rot: 0, velY: 1.2, shape: "polygon", color: "#39ff14", isHoop: true, points: 25, scaleX: 1, scaleY: 1, opacity: 1 });
  } else if (tpl.cat === "walljump") {
    ents[0].x = 125; ents[0].y = 650; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#a855f7"; ents[0].orbitPlayer = true; ents[0].wallSide = -1;
    // Paredes laterais pretas
    ents.push({ id: "wall_L", type: "platform", name: "Left Wall", x: 52, y: 400, w: 105, h: 2400, rot: 0, shape: "polygon", color: "#0a1612", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "wall_R", type: "platform", name: "Right Wall", x: 398, y: 400, w: 105, h: 2400, rot: 0, shape: "polygon", color: "#0a1612", scaleX: 1, scaleY: 1, opacity: 1 });
    // Blocos pretos e fileiras de espinhos laranja alternados
    for (let y = 520; y >= -1200; y -= 230) {
      const isRight = Math.abs(y / 230) % 2 === 1;
      if (isRight) {
        for (let s = 0; s < 4; s++) {
          ents.push({ id: "wsp_" + y + "_" + s, type: "enemy", name: "Orange Spike", x: 334, y: y - s * 26, w: 22, h: 22, rot: -90, shape: "polygon", color: "#ff6b00", scaleX: 1, scaleY: 1, opacity: 1 });
        }
        ents.push({ id: "wcn_" + y, type: "coin", name: "Star", x: 140, y: y - 40, w: 18, h: 18, rot: 0, shape: "circle", color: "#f1c40f", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
      } else {
        ents.push({ id: "wblk_" + y, type: "enemy", name: "Wall Block", x: 150, y: y, w: 110, h: 110, rot: 0, shape: "polygon", color: "#0a1612", scaleX: 1, scaleY: 1, opacity: 1 });
        ents.push({ id: "wcn_" + y, type: "coin", name: "Star", x: 310, y: y, w: 18, h: 18, rot: 0, shape: "circle", color: "#f1c40f", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
      }
    }
   } else if (tpl.cat === "ring_wall") {
    ents[0].x = 120; ents[0].y = 220; ents[0].w = 32; ents[0].h = 32;
    ents[0].color = "#ff0a1e"; ents[0].isRedGlowBall = true;
    for (let x = 340; x <= 1660; x += 440) {
      const ringY = 175 + ((x / 440) % 2) * 85;
      ents.push({
        id: "rw_ring_" + x, type: "checkpoint", name: "Neon Ring",
        x, y: ringY, w: 76, h: 28, rot: 0,
        shape: "polygon", color: "#00ff88", isNeonRing: true, wallId: "rw_wall_" + x, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "rw_wall_" + x, type: "enemy", name: "Gate Wall",
        x: x + 190, y: 225, w: 30, h: 450, rot: 0, gapY: ringY,
        shape: "polygon", color: "#07090b", isGateWall: true, opened: false, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "rw_sp_" + x, type: "enemy", name: "Crimson Spark",
        x: x + 95, y: 80, w: 14, h: 22, rot: 0, velY: 2.4,
        shape: "polygon", color: "#ff2a00", isFlameDrop: true, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
 } else if (tpl.cat === "lock_star") {
    ents[0].x = 225; ents[0].y = 690; ents[0].w = 48; ents[0].h = 48;
    ents[0].color = "#ffffff"; ents[0].isLockCube = true; ents[0].launching = false;
    ents.push({
      id: "ls_claw", type: "coin", name: "Lock Bracket",
      x: 225, y: 245, w: 120, h: 74, rot: 0, velX: 3.4,
      shape: "polygon", color: "#ffffff", isLockBracket: true, points: 1, scaleX: 1, scaleY: 1, opacity: 1
    });
  } else if (tpl.cat === "pivot_duel") {
    ents[0].x = 225; ents[0].y = 540; ents[0].w = 240; ents[0].h = 240;
    ents[0].color = "#00ffa3"; ents[0].isPivotRing = true; ents[0].pivotAngle = 0.5; ents[0].pivotDir = 1;
    for (let y = 320; y >= -1600; y -= 260) {
      const fromRight = Math.abs(y / 260) % 2 === 0;
      ents.push({
        id: "pd_bar_" + y, type: "enemy", name: "Black Barrier",
        x: fromRight ? 335 : 115, y, w: 230, h: 48, rot: 0,
        shape: "polygon", color: "#050508", isRoundBar: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "pd_gem_" + y, type: "coin", name: "Prism Target",
        x: fromRight ? 130 : 320, y: y - 125, w: 22, h: 22, rot: 45,
        shape: "circle", color: y % 520 === 0 ? "#a855f7" : "#11131f", isPrismNode: true, points: 25, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
   } else if (tpl.cat === "shooting_runner") {
    ents[0].x = 140; ents[0].y = 300; ents[0].w = 54; ents[0].h = 54;
    ents[0].color = "#ffffff"; ents[0].isShootBot = true; ents[0].jumpCount = 2;
    ents.push({ id: "shr_floor", type: "platform", name: "Emerald Ground", x: 1000, y: 390, w: 2000, h: 120, rot: 0, shape: "polygon", color: "#034736", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 440; x <= 1760; x += 340) {
      ents.push({ id: "shr_spk_" + x, type: "enemy", name: "Black Spike", x, y: 312, w: 38, h: 36, rot: 0, shape: "polygon", color: "#050a08", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "shr_cn_" + x, type: "coin", name: "Mint Orb", x: x + 120, y: 235, w: 16, h: 16, rot: 0, shape: "circle", color: "#00ff88", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "stacker") {
    ents[0].x = 225; ents[0].y = 660; ents[0].w = 180; ents[0].h = 42;
    ents[0].color = "#003049"; ents[0].isStackController = true;
    ents[0].stackBlocks = new Array({ x: 225, y: 710, w: 180, h: 44, color: "#003049" });
    ents[0].activeBlock = { x: 110, y: 666, w: 180, h: 44, vx: 3.6, color: "#004e75" };
  } else if (tpl.cat === "swipeboard") {
    ents[0].x = 225; ents[0].y = 400; ents[0].w = 300; ents[0].h = 300;
    ents[0].color = "#ffffff"; ents[0].isSwipeBoard = true;
    ents[0].tileR = 0; ents[0].tileC = 0;
    ents[0].holes = new Array(new Array(0, 2), new Array(2, 0), new Array(2, 1));
    ents[0].gemCell = new Array(1, 1);
  } else if (tpl.cat === "wall_reverse") {
    ents[0].x = 120; ents[0].y = 660; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffd60a"; ents[0].isGlowBall = true; ents[0].revDir = 1;
    ents.push({ id: "wr_L", type: "platform", name: "Left Wall", x: 35, y: 400, w: 70, h: 2400, rot: 0, shape: "polygon", color: "#0a1628", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "wr_R", type: "platform", name: "Right Wall", x: 415, y: 400, w: 70, h: 2400, rot: 0, shape: "polygon", color: "#0a1628", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let y = 700; y >= -1200; y -= 190) {
      ents.push({ id: "wr_fl_" + y, type: "platform", name: "Blue Floor", x: 225, y, w: 310, h: 22, rot: 0, shape: "polygon", color: "#0a1628", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "wr_sp_" + y, type: "enemy", name: "Floor Spike", x: 225, y: y - 24, w: 26, h: 26, rot: 0, shape: "polygon", color: "#ff0055", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "wr_cn_" + y, type: "coin", name: "Star", x: (y / 190) % 2 === 0 ? 330 : 120, y: y - 40, w: 18, h: 18, rot: 0, shape: "circle", color: "#ffffff", points: 20, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "pop_lock") {
    ents[0].x = 225; ents[0].y = 400; ents[0].w = 240; ents[0].h = 240;
    ents[0].color = "#ffffff"; ents[0].isPopLock = true;
    ents[0].lockAngle = -Math.PI / 2; ents[0].lockDir = 1; ents[0].targetAngle = 0.6;
  } else if (tpl.cat === "mini_stages") {
    ents[0].x = 120; ents[0].y = 225; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ff006e"; ents[0].isGlowBall = true;
    ents.push({ id: "ms_t", type: "platform", name: "Top Wall", x: 600, y: 40, w: 1200, h: 80, rot: 0, shape: "polygon", color: "#080c10", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "ms_b", type: "platform", name: "Bottom Wall", x: 600, y: 410, w: 1200, h: 80, rot: 0, shape: "polygon", color: "#080c10", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 280; x <= 980; x += 140) {
      ents.push({
        id: "ms_c_" + x, type: "coin", name: "Stage Gem",
        x, y: 150 + (x % 150), w: 20, h: 20, rot: 45,
        shape: "polygon", color: "#00f5d4", points: 25, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "motocross") {
    ents[0].x = 130; ents[0].y = 290; ents[0].w = 56; ents[0].h = 36;
    ents[0].color = "#a855f7"; ents[0].isMoto = true;
    ents.push({ id: "mx_g", type: "platform", name: "Orange Dune", x: 1000, y: 400, w: 2000, h: 100, rot: 0, shape: "polygon", color: "#ff5400", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 360; x <= 1760; x += 340) {
      ents.push({ id: "mx_rmp_" + x, type: "platform", name: "Jump Ramp", x, y: 342, w: 140, h: 26, rot: -16, shape: "polygon", color: "#ff5400", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "mx_hz_" + x, type: "enemy", name: "Lava Pit", x: x + 150, y: 342, w: 36, h: 24, rot: 0, shape: "polygon", color: "#ff0055", scaleX: 1, scaleY: 1, opacity: 1 });
      ents.push({ id: "mx_cn_" + x, type: "coin", name: "Nitro Orb", x: x + 70, y: 245, w: 20, h: 20, rot: 0, shape: "circle", color: "#ffbd00", points: 20, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "pinball") {
    ents[0].x = 225; ents[0].y = 140; ents[0].w = 26; ents[0].h = 26;
    ents[0].color = "#ffffff"; ents[0].isPinball = true; ents[0].vx = 2.5; ents[0].vy = 1;
    ents.push({ id: "pb_L", type: "platform", name: "Left Rail", x: 18, y: 400, w: 36, h: 800, rot: 0, shape: "polygon", color: "#0096c7", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "pb_R", type: "platform", name: "Right Rail", x: 432, y: 400, w: 36, h: 800, rot: 0, shape: "polygon", color: "#0096c7", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "pb_T", type: "platform", name: "Top Dome", x: 225, y: 20, w: 450, h: 40, rot: 0, shape: "polygon", color: "#0096c7", scaleX: 1, scaleY: 1, opacity: 1 });
    const bmpPos = new Array(new Array(145, 240), new Array(305, 240), new Array(225, 355));
    bmpPos.forEach((bp, i) => {
      ents.push({ id: "pb_bmp_" + i, type: "coin", name: "Neon Bumper", x: bp[0], y: bp[1], w: 54, h: 54, rot: 0, shape: "circle", color: "#00b4d8", isBumper: true, points: 25, scaleX: 1, scaleY: 1, opacity: 1 });
    });
    ents.push({ id: "pb_flp_L", type: "platform", name: "Left Flipper", x: 145, y: 695, w: 115, h: 22, rot: 22, isFlipper: "left", shape: "polygon", color: "#0096c7", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "pb_flp_R", type: "platform", name: "Right Flipper", x: 305, y: 695, w: 115, h: 22, rot: -22, isFlipper: "right", shape: "polygon", color: "#0096c7", scaleX: 1, scaleY: 1, opacity: 1 });
  } else if (tpl.cat === "jetpack") {
    ents[0].x = 120; ents[0].y = 220; ents[0].w = 36; ents[0].h = 36;
    ents[0].color = "#121216"; ents[0].isJetpack = true;
    ents.push({ id: "jp_g", type: "platform", name: "Desert Floor", x: 1000, y: 425, w: 2000, h: 50, rot: 0, shape: "polygon", color: "#e76f51", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 360; x <= 1760; x += 280) {
      ents.push({
        id: "jp_en_" + x, type: "enemy", name: "Sky Mine",
        x, y: 110 + (x % 220), w: 34, h: 34, rot: 45,
        shape: "polygon", color: "#121216", scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "jp_cn_" + x, type: "coin", name: "Cloud Gem",
        x: x + 130, y: 210, w: 18, h: 18, rot: 45,
        shape: "polygon", color: "#ffffff", points: 15, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "doodle_jump") {
    ents[0].x = 225; ents[0].y = 650; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true;
    for (let y = 710; y >= -1600; y -= 130) {
      const px = 85 + ((Math.abs(y) * 53) % 280);
      ents.push({
        id: "dj_pl_" + y, type: "platform", name: "Orange Pad",
        x: px, y, w: 94, h: 22, rot: 0,
        shape: "polygon", color: "#ff9e00", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      if (Math.abs(y) % 390 === 0) {
        ents.push({
          id: "dj_cn_" + y, type: "coin", name: "Star",
          x: px, y: y - 34, w: 18, h: 18, rot: 0,
          shape: "circle", color: "#ffd60a", points: 20, scaleX: 1, scaleY: 1, opacity: 1
        });
      }
    }
  } else if (tpl.cat === "fall_buttons") {
    ents[0].x = 225; ents[0].y = 140; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#090d12"; ents[0].isDownBall = true;
    for (let y = 260; y <= 2100; y += 220) {
      const leftBar = (y / 220) % 2 === 0;
      ents.push({
        id: "fb_b_" + y, type: "enemy", name: "White Beam",
        x: leftBar ? 140 : 310, y, w: 230, h: 24, rot: 0,
        shape: "polygon", color: "#ffffff", isWhiteRamp: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "fb_c_" + y, type: "coin", name: "Gold Cube",
        x: leftBar ? 330 : 120, y, w: 18, h: 18, rot: 0,
        shape: "polygon", color: "#ffee00", isGoldCube: true, points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "fall_switch") {
    ents[0].x = 120; ents[0].y = 140; ents[0].w = 36; ents[0].h = 36;
    ents[0].color = "#00f5ff"; ents[0].isGlowBall = true; ents[0].fsSide = -1;
    for (let y = 320; y <= 2100; y += 230) {
      const onLeft = (y / 230) % 2 === 0;
      ents.push({
        id: "fs_e_" + y, type: "enemy", name: "Neon Spike Bar",
        x: onLeft ? 120 : 330, y, w: 150, h: 28, rot: 0,
        shape: "polygon", color: "#ff1e7a", scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "fs_c_" + y, type: "coin", name: "Energy Orb",
        x: onLeft ? 330 : 120, y, w: 20, h: 20, rot: 0,
        shape: "circle", color: "#ffffff", points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "gravity_portal") {
    ents[0].x = 120; ents[0].y = 200; ents[0].w = 34; ents[0].h = 34;
    ents[0].color = "#ffffff"; ents[0].isGlowBall = true; ents[0].gravDir = 1;
    ents.push({ id: "gp_top", type: "platform", name: "Top Beam", x: 1000, y: 65, w: 2000, h: 24, rot: 0, shape: "polygon", color: "#ffffff", scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "gp_bot", type: "platform", name: "Bottom Beam", x: 1000, y: 385, w: 2000, h: 24, rot: 0, shape: "polygon", color: "#ffffff", scaleX: 1, scaleY: 1, opacity: 1 });
    for (let x = 380; x <= 1680; x += 360) {
      const onTop = (x / 360) % 2 === 0;
      ents.push({
        id: "gp_pt_" + x, type: "transform", name: "Gravity Portal",
        x, y: 225, w: 22, h: 150, rot: 0,
        shape: "polygon", color: "#00e5ff", isGravPortal: true, scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "gp_sp_" + x, type: "enemy", name: "Beam Spike",
        x: x + 160, y: onTop ? 92 : 358, w: 28, h: 28, rot: onTop ? 180 : 0,
        shape: "polygon", color: "#ff1e7a", scaleX: 1, scaleY: 1, opacity: 1
      });
      ents.push({
        id: "gp_cn_" + x, type: "coin", name: "Portal Star",
        x: x + 160, y: onTop ? 340 : 110, w: 18, h: 18, rot: 0,
        shape: "circle", color: "#ffd60a", points: 20, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "dogfight") {
    ents[0].x = 225; ents[0].y = 660; ents[0].w = 52; ents[0].h = 46;
    ents[0].color = "#0096ff"; ents[0].isBlueTriShip = true; ents[0].dfAngle = -Math.PI / 2;
    for (let y = 380; y >= -1600; y -= 210) {
      const ex = 95 + ((Math.abs(y) * 41) % 260);
      ents.push({
        id: "df_e_" + y, type: "enemy", name: "Sky Interceptor",
        x: ex, y, w: 38, h: 38, rot: 180, velX: (y % 420 === 0 ? 2.1 : -2.1),
        shootsBack: true, shootInterval: 95,
        shape: "polygon", color: "#ff1e56", scaleX: 1, scaleY: 1, opacity: 1
      });
      if (Math.abs(y) % 420 === 0) {
        ents.push({
          id: "df_c_" + y, type: "coin", name: "Air Medal",
          x: 225, y: y - 95, w: 20, h: 20, rot: 0,
          shape: "circle", color: "#f1c40f", points: 20, scaleX: 1, scaleY: 1, opacity: 1
        });
      }
    }
  } else if (tpl.cat === "shooter360") {
    ents[0].x = 400; ents[0].y = 225; ents[0].w = 46; ents[0].h = 34;
    ents[0].color = "#ff6b00"; ents[0].neonShip = true; ents[0].shipAngle = 0;
    ents.push({ id: "en_obs_360", type: "enemy_observer", name: "Enemy Event", x: 70, y: 70, w: 40, h: 40, rot: 0, shape: "none", color: "#e74c3c", enemyAction: "next_scene", enemyTargetNodeId: "", enemyShowHud: true, enemyDelayFrames: 18, scaleX: 1, scaleY: 1, opacity: 1 });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      ents.push({
        id: "s360_e_" + i, type: "enemy", name: "Arena Drone",
        x: Math.round(400 + Math.cos(ang) * 260),
        y: Math.round(225 + Math.sin(ang) * 170),
        w: 30, h: 30, rot: 0, shape: "polygon", color: "#ff1e56",
        isArenaDrone: true, scaleX: 1, scaleY: 1, opacity: 1
      });
    }
  } else if (tpl.cat === "tower_defense") {
    ents[0].x = 225; ents[0].y = 755; ents[0].w = 36; ents[0].h = 36;
    ents[0].color = "#8a70b8"; ents[0].isTdController = true;
    ents[0].selectedDir = "up"; ents[0].menuOpen = false;
    ents[0].cursorX = 110; ents[0].cursorY = 540; ents[0].spawnCooldown = 40;
    // Duas torres iniciais nas esquinas como nas imagens
    ents.push({
      id: "td_turret_1", type: "checkpoint", name: "Cannon Up 1",
      x: 112, y: 615, w: 54, h: 54, rot: 0, turretDir: "up", fireTimer: 0,
      shape: "polygon", color: "#ffffff", isTdTurret: true, scaleX: 1, scaleY: 1, opacity: 1
    });
    ents.push({
      id: "td_turret_2", type: "checkpoint", name: "Cannon Up 2",
      x: 332, y: 365, w: 54, h: 54, rot: 0, turretDir: "up", fireTimer: 22,
      shape: "polygon", color: "#ffffff", isTdTurret: true, scaleX: 1, scaleY: 1, opacity: 1
    });
  } else if (tpl.cat === "orbit") {
    const cx = 400, cy = 225, planetR = 115;
    ents[0].x = cx; ents[0].y = cy - planetR - 16; ents[0].w = 28; ents[0].h = 28;
    ents[0].color = "#9b5de5"; ents[0].orbitPlayer = true;
    ents.push({ id: "planet_main", type: "orbit_planet", name: "Green Planet", x: cx, y: cy, w: planetR * 2, h: planetR * 2, rot: 0, shape: "circle", color: "#00f59b", isPlanet: true, planetR, orbitSpeed: 0.032, orbitActive: true, scaleX: 1, scaleY: 1, opacity: 1 });
    ents.push({ id: "coin_obs_orbit", type: "coin_observer", name: "Coin Event", x: 70, y: 70, w: 40, h: 40, rot: 0, shape: "none", color: "#f1c40f", coinAction: "next_scene", coinTargetNodeId: "", coinShowHud: true, coinDelayFrames: 18, scaleX: 1, scaleY: 1, opacity: 1 });
    // Espinhos posicionados longe do topo (-PI/2) para o jogador nunca morrer ao iniciar
    [0.4, 1.7, 3.0].forEach((ang, i) => {
      ents.push({ id: "spike_" + i, type: "enemy", name: "Planet Spike", x: cx + Math.cos(ang) * (planetR + 10), y: cy + Math.sin(ang) * (planetR + 10), w: 24, h: 24, rot: (ang * 180 / Math.PI) + 90, orbitAngle: ang, orbitDist: planetR + 10, shape: "polygon", color: "#14181f", scaleX: 1, scaleY: 1, opacity: 1 });
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ents.push({ id: "orb_" + i, type: "coin", name: "Pink Orb", x: cx + Math.cos(a) * (planetR + 48), y: cy + Math.sin(a) * (planetR + 48), w: 14, h: 14, rot: 45, shape: "circle", color: "#ff2a85", points: 15, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  } else if (tpl.cat === "shooter" || tpl.cat === "avoid") {
    ents[0].neonShip = Boolean(tpl.neonShip);
    ents[0].w = 46;
    ents[0].h = 34;
    ents.push({ id: "g_top", type: "platform", name: "Space Border Top", x: 900, y: 10, w: 1800, h: 16, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#1a1c29", sprite: null });
    ents.push({ id: "g_bot", type: "platform", name: "Space Border Bot", x: 900, y: 440, w: 1800, h: 16, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#1a1c29", sprite: null });
    ents.push({ id: "pu_triple", type: "powerup", name: "Triple Shot Power", x: 420, y: 210, w: 28, h: 28, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#00e5ff", powerType: "triple_shot" });
    ents.push({ id: "pu_shield", type: "powerup", name: "Invincibility Shield", x: 1050, y: 180, w: 28, h: 28, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#00ff88", powerType: "invincible" });
    for (let x = 380; x <= 1620; x += 220) {
      ents.push({ id: "en_a_" + x, type: "enemy", name: "Neon Triangle", x, y: 120 + (x % 180), w: 30, h: 30, rot: 0, velY: 1.8, shootsBack: tpl.cat === "shooter", shootInterval: 95, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#ff1e56", sprite: null });
      ents.push({ id: "en_b_" + x, type: "enemy", name: "Neon Squadron", x: x + 95, y: 310 - (x % 140), w: 28, h: 28, rot: 0, velX: -1.2, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#ff1e56", sprite: null });
      ents.push({ id: "cn_" + x, type: "coin", name: "Neon Orb", x: x + 50, y: 220, w: 18, h: 18, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#ff6b00", sprite: null, points: 15 });
    }
  } else {
    ents.push({ id: "g_main", type: "platform", name: "Main Track", x: 900, y: 410, w: 1800, h: 40, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
    for (let x = 320; x <= 1520; x += 260) {
      ents.push({ id: "pl_" + x, type: "platform", name: "Step " + x, x, y: 300 - (x % 2) * 55, w: 130, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: tpl.fg, sprite: null });
      ents.push({ id: "sp_" + x, type: "enemy", name: "Hazard", x: x + 130, y: 374, w: 32, h: 32, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#e74c3c", sprite: null });
      ents.push({ id: "co_" + x, type: "coin", name: "Coin", x, y: 255 - (x % 2) * 55, w: 22, h: 22, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: "#f1c40f", sprite: null, points: 10 });
    }
  }

  if (tpl.isMultiplayer) {
    this.project.isMultiplayer = true;
    ents.length = 0;
    if (tpl.cat === "mp_arena") {
      ents.push(
        { id: "p1_" + Date.now(), type: "character", name: "Player 1 (Host)", x: 160, y: 225, w: 42, h: 32, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.accent, neonShip: true, shipAngle: 0, jumpForce: 8, moveSpeed: 5.2, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "p2_" + Date.now(), type: "enemy", name: "Player 2 (Online)", x: 640, y: 225, w: 42, h: 32, rot: 180, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.p2Color, isRemotePlayer: true, neonShip: true, shipAngle: Math.PI, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "mp_w_t", type: "platform", name: "Arena Top", x: 400, y: 12, w: 800, h: 24, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_w_b", type: "platform", name: "Arena Bot", x: 400, y: 438, w: 800, h: 24, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_blk_c", type: "platform", name: "Center Cover", x: 400, y: 225, w: 44, h: 120, rot: 0, shape: "polygon", color: "#ffffff", scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_pu", type: "powerup", name: "Triple Shot", x: 400, y: 95, w: 28, h: 28, rot: 0, powerType: "triple_shot", shape: "circle", color: "#00e5ff", scaleX: 1, scaleY: 1, opacity: 1 }
      );
    } else if (tpl.cat === "mp_coop") {
      ents.push(
        { id: "p1_" + Date.now(), type: "character", name: "Player 1 (Host)", x: 110, y: 310, w: 36, h: 36, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.accent, jumpForce: 13.5, moveSpeed: 4.8, jumpCount: 2, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "p2_" + Date.now(), type: "enemy", name: "Player 2 (Online)", x: 165, y: 310, w: 36, h: 36, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.p2Color, isRemotePlayer: true, isCoopAlly: true, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "mp_g", type: "platform", name: "Co-Op Floor", x: 900, y: 410, w: 1800, h: 40, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_p1", type: "platform", name: "High Step 1", x: 450, y: 290, w: 160, h: 24, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_p2", type: "platform", name: "High Step 2", x: 820, y: 230, w: 180, h: 24, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_en", type: "enemy", name: "Guard Bot", x: 1120, y: 372, w: 36, h: 36, rot: 0, velX: 1.8, shape: "polygon", color: "#e74c3c", scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_c1", type: "coin", name: "Team Coin 1", x: 450, y: 245, w: 22, h: 22, rot: 0, points: 25, shape: "circle", color: "#f1c40f", scaleX: 1, scaleY: 1, opacity: 1 },
        { id: "mp_c2", type: "coin", name: "Team Coin 2", x: 820, y: 185, w: 22, h: 22, rot: 0, points: 25, shape: "circle", color: "#f1c40f", scaleX: 1, scaleY: 1, opacity: 1 }
      );
    } else {
      // mp_race
      ents.push(
        { id: "p1_" + Date.now(), type: "character", name: "Player 1 (Host)", x: 100, y: 320, w: 36, h: 36, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.accent, jumpForce: 14, moveSpeed: 5.6, jumpCount: 2, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "p2_" + Date.now(), type: "enemy", name: "Player 2 (Online)", x: 100, y: 260, w: 36, h: 36, rot: 0, scaleX: 1, scaleY: 1, opacity: 1, shape: "circle", color: tpl.p2Color, isRemotePlayer: true, isCoopAlly: true, anims: { idle: [], walk: [], run: [], jump: [], attack: [], die: [] }, animFps: 10 },
        { id: "mp_rg", type: "platform", name: "Neon Track", x: 900, y: 410, w: 1800, h: 40, rot: 0, shape: "polygon", color: tpl.fg, scaleX: 1, scaleY: 1, opacity: 1 }
      );
      for (let x = 360; x <= 1520; x += 290) {
        ents.push(
          { id: "mp_rj_" + x, type: "platform", name: "Boost Ramp " + x, x, y: 315, w: 120, h: 22, rot: 0, shape: "polygon", color: tpl.accent, scaleX: 1, scaleY: 1, opacity: 1 },
          { id: "mp_rs_" + x, type: "enemy", name: "Track Spike " + x, x: x + 135, y: 374, w: 30, h: 30, rot: 0, shape: "polygon", color: "#ff0055", scaleX: 1, scaleY: 1, opacity: 1 }
        );
      }
    }
  } else {
    this.project.isMultiplayer = false;
  }

  if (tpl.cat === "zigzag") {
    ents.push({ id: "end_" + Date.now(), type: "portal", name: "Stage Clear Portal", x: 225, y: -1480, w: 190, h: 46, rot: 0, portalAction: "next_scene", portalTargetNodeId: "", scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#9b59b6", sprite: null });
  } else if (tpl.cat !== "shooter360" && tpl.cat !== "orbit") {
    ents.push({ id: "end_" + Date.now(), type: "portal", name: isEndless ? "Loop Portal" : "Stage Clear Portal", x: 1720, y: 345, w: 40, h: 70, rot: 0, portalAction: "next_scene", portalTargetNodeId: "", scaleX: 1, scaleY: 1, opacity: 1, shape: "polygon", color: "#9b59b6", sprite: null });
  }

  const freshScenes = [{ name: "Start", width: 1800, templateCat: tpl.cat, autoRun: Boolean(tpl.autoRun), gravityY: tpl.grav, ropeLinks: this._pendingChainLinks || [], entities: ents }];
  this._pendingChainLinks = null;
  this.project.scenes = freshScenes;
  this.project.currentSceneIndex = 0;
  const firstWorld = (this.project.mindMapNodes || []).find(n => n.type === "world");
  if (firstWorld) {
    this.activeWorldId = firstWorld.id;
    firstWorld.scenes = freshScenes;
    firstWorld.currentSceneIndex = 0;
  }
  this.panX = 0;
  document.getElementById("project-title").textContent = gameName;
  document.getElementById("preview-title").textContent = gameName;
   const autoOrient = (tpl.id.toLowerCase().includes("portrait") || tpl.cat === "walljump" || tpl.cat === "chain" || tpl.cat === "zigzag" || tpl.cat === "vshooter" || tpl.cat === "downward" || tpl.cat === "tower_drop" || tpl.cat === "isocubes" || tpl.cat === "pivot_duel" || tpl.cat === "switch_twitch" || tpl.cat === "lock_star" || tpl.cat === "tower_defense" || tpl.cat === "dogfight" || tpl.cat === "fall_buttons" || tpl.cat === "fall_switch" || tpl.cat === "doodle_jump" || tpl.cat === "pop_lock" || tpl.cat === "pinball" || tpl.cat === "stacker" || tpl.cat === "swipeboard" || tpl.cat === "wall_reverse") ? "portrait" : "landscape";
  document.getElementById("set-orientation").value = autoOrient;
  this.setOrientation(autoOrient);
  this.closeModal("modal-creator");
  this.switchMode("scene");
  this.refreshAll();
};

BB.applyTemplateToWorldNode = async function (nodeId, templateId) {
  if (!templateId) return;
  const tpl = this.templatesList.find(t => t.id === templateId);
  const worldNodes = (this.project.mindMapNodes || []).filter(n => n.type === "world");
  const wIdx = worldNodes.findIndex(n => n.id === nodeId);
  if (!tpl || wIdx < 0) return;

  this.saveHistory();
  const customJson = await this.loadCustomTemplateJSON(tpl.id);
  if (customJson && Array.isArray(customJson.scenes) && customJson.scenes.length) {
    const updatedNode = this.project.mindMapNodes.find(n => n.id === nodeId);
    if (updatedNode) {
      updatedNode.templateId = tpl.id;
      updatedNode.templateCat = customJson.templateCat || tpl.cat;
      updatedNode.scenes = JSON.parse(JSON.stringify(customJson.scenes)).map((sc, i) => ({
        ...sc,
        name: i === 0 ? updatedNode.title : sc.name,
        templateCat: customJson.templateCat || tpl.cat,
        orientation: customJson.orientation || this.project.orientation,
        gravityY: customJson.world ? customJson.world.gravityY : tpl.grav,
        autoRun: Boolean(customJson.autoRun),
        parallax: customJson.parallax || []
      }));
      updatedNode.currentSceneIndex = 0;
      if (this.activeWorldId === nodeId) {
        this.project.scenes = updatedNode.scenes;
        this.project.currentSceneIndex = 0;
      }
    }
    this.switchMode("mindmap");
    this.selectedNodeId = nodeId;
    this.renderSceneTabs();
    this.renderInspector();
    this.draw();
    return;
  }
  const node = worldNodes[wIdx];
  node.templateId = tpl.id;
  node.templateCat = tpl.cat;

  // Backup dos dados globais do projeto para gerar apenas a cena deste mundo sem afetar os outros
  const prevState = {
    name: this.project.name,
    templateCat: this.project.templateCat,
    autoRun: this.project.autoRun,
    gravityY: this.project.world.gravityY,
    parallax: JSON.parse(JSON.stringify(this.project.parallax || [])),
    scenes: JSON.parse(JSON.stringify(this.project.scenes || [])),
    mindMapNodes: JSON.parse(JSON.stringify(this.project.mindMapNodes || [])),
    uiScreens: JSON.parse(JSON.stringify(this.project.uiScreens || {})),
    orientation: this.project.orientation
  };

  // Gera as entidades do template escolhido usando a lógica do Creator
  const fakeNameInput = document.getElementById("cr-name");
  const oldVal = fakeNameInput ? fakeNameInput.value : "";
  if (fakeNameInput) fakeNameInput.value = node.title;
  this.selectedTemplate = tpl.id;
  this.createFromTemplate();
  if (fakeNameInput) fakeNameInput.value = oldVal;

  const generatedScene = JSON.parse(JSON.stringify(this.project.scenes[0]));
  generatedScene.name = node.title;
  generatedScene.templateCat = tpl.cat;
  generatedScene.autoRun = Boolean(tpl.autoRun);
  generatedScene.gravityY = tpl.grav;
  generatedScene.orientation = this.project.orientation;
  generatedScene.parallax = [
    { name: "Layer 1 (Sky)", speed: 0.15, color: tpl.bg, sprite: null },
    { name: "Layer 2 (Mid)", speed: 0.35, color: tpl.fg, sprite: null },
    { name: "Layer 3 (Near)", speed: 0.60, color: tpl.accent, sprite: null }
  ];

  // Garante que as cenas antigas (como mundo1) tenham sua orientação original gravada
  prevState.scenes.forEach(s => {
    if (!s.orientation) s.orientation = prevState.orientation || "landscape";
    if (!s.templateCat) s.templateCat = prevState.templateCat || "platformer";
  });

  // Restaura todas as outras cenas, UIs e Mind Map intactos e atualiza SOMENTE o mundo selecionado
  this.project.name = prevState.name;
  this.project.templateCat = prevState.templateCat;
  this.project.autoRun = prevState.autoRun;
  this.project.world.gravityY = prevState.gravityY;
  this.project.parallax = prevState.parallax;
  this.project.scenes = prevState.scenes;
  this.project.mindMapNodes = prevState.mindMapNodes;
  this.project.uiScreens = prevState.uiScreens;
  this.setOrientation(prevState.orientation || "landscape");

  const updatedNode = this.project.mindMapNodes.find(n => n.id === nodeId);
  if (updatedNode) {
    updatedNode.templateId = tpl.id;
    updatedNode.templateCat = tpl.cat;
    updatedNode.scenes = [generatedScene];
    updatedNode.currentSceneIndex = 0;
    if (this.activeWorldId === nodeId) {
      this.project.scenes = updatedNode.scenes;
      this.project.currentSceneIndex = 0;
    }
  }

  this.switchMode("mindmap");
  this.selectedNodeId = nodeId;
  this.renderSceneTabs();
  this.renderInspector();
  this.draw();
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

  const charEnt = (this.project.scenes || []).flatMap(s => s.entities || []).find(e => e.type === "character");
  const iconComp = charEnt && Array.isArray(charEnt.components) ? charEnt.components.find(c => c.type === "character_icon") : null;

  this.project.shop.skins.forEach(sk => {
    const isUnlocked = sk.price === 0 || savedUnlocks.includes(sk.id);
    const isEquipped = equippedId === sk.id;
    const iconSrc = iconComp
      ? (isEquipped ? (iconComp.selectedIcon || iconComp.regularIcon) : (isUnlocked ? iconComp.regularIcon : (iconComp.lockedIcon || iconComp.regularIcon)))
      : null;
    const avatarHtml = iconSrc
      ? `<img src="${iconSrc}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;margin:0 auto 8px;border:2px solid #555;display:block;">`
      : `<div style="width:42px;height:42px;border-radius:50%;background:${sk.color};margin:0 auto 8px;border:2px solid #555;"></div>`;
    const card = document.createElement("div");
    card.style.cssText = `background:#1a1a1a;border:2px solid ${isEquipped ? "#f39c12" : "#333"};border-radius:4px;padding:10px;text-align:center;`;
    card.innerHTML = `
      ${avatarHtml}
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
