const stageCanvas = document.getElementById('stageCanvas');
const ctx = stageCanvas.getContext('2d');
const rulerCanvas = document.getElementById('rulerCanvas');
const rCtx = rulerCanvas.getContext('2d');

let bones = [];
let selectedBoneId = null;
let currentTool = 'rotate';
let showBones = true;
let showAxes = true;
let onionSkin = false;
let autoKey = true;
let spriteDragAction = null; // 'move', 'scale', 'rotate'

let animations = {
  'Idle': { totalFrames: 60, keyframes: {} },
  'Run': { totalFrames: 40, keyframes: {} },
  'Attack': { totalFrames: 30, keyframes: {} }
};
let currentAnimName = 'Idle';
let currentFrame = 0;
let isPlaying = false;
let isLooping = true;
let fps = 24;
let lastTimestamp = 0;

let viewOffset = { x: 0, y: 0 };
let viewZoom = 1;
let isDragging = false;
let isPanning = false;
let dragStart = { x: 0, y: 0 };
let initialBoneState = null;
let assetLibrary = [];
let undoStack = [];
let redoStack = [];

function createSVGDataURL(svgContent) {
  const ns = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="${ns}" viewBox="0 0 100 100">${svgContent}</svg>`);
}

function initBuiltInAssets() {
  const presets = [
    { name: 'Cavaleiro', cat: 'head', target: 'head', offX: 0, offY: -22, scale: 0.55, svg: `<circle cx="50" cy="50" r="35" fill="#d9a066"/><path d="M15 45 Q50 10 85 45 L85 25 Q50 -5 15 25 Z" fill="#7f8c8d"/><rect x="46" y="35" width="8" height="25" fill="#95a5a6"/><circle cx="38" cy="48" r="4" fill="#222"/><circle cx="62" cy="48" r="4" fill="#222"/>` },
    { name: 'Orc Verde', cat: 'head', target: 'head', offX: 0, offY: -22, scale: 0.58, svg: `<rect x="20" y="20" width="60" height="62" rx="18" fill="#58b158"/><path d="M25 65 L20 52 L32 62 Z M75 65 L80 52 L68 62 Z" fill="#fff"/><circle cx="38" cy="44" r="5" fill="#c0392b"/><circle cx="62" cy="44" r="5" fill="#c0392b"/><path d="M35 68 Q50 60 65 68" stroke="#1e4d1e" stroke-width="4" fill="none"/>` },
    { name: 'Mago Capuz', cat: 'head', target: 'head', offX: 0, offY: -24, scale: 0.6, svg: `<path d="M15 80 L50 10 L85 80 Z" fill="#8e44ad"/><circle cx="50" cy="55" r="24" fill="#2c3e50"/><circle cx="42" cy="52" r="4" fill="#f1c40f"/><circle cx="58" cy="52" r="4" fill="#f1c40f"/>` },
    { name: 'Zumbi', cat: 'head', target: 'head', offX: 0, offY: -22, scale: 0.55, svg: `<circle cx="50" cy="50" r="34" fill="#7d9a78"/><circle cx="37" cy="46" r="6" fill="#fff"/><circle cx="37" cy="46" r="2" fill="#000"/><circle cx="63" cy="48" r="4" fill="#fff"/><path d="M32 68 L68 64" stroke="#3b4d38" stroke-width="4"/>` },
    { name: 'Armadura Peito', cat: 'torso', target: 'm_torso', offX: 0, offY: -35, scale: 0.75, svg: `<path d="M20 15 L80 15 L72 88 L28 88 Z" fill="#95a5a6" stroke="#34495e" stroke-width="4"/><path d="M35 15 L50 45 L65 15" fill="none" stroke="#f39c12" stroke-width="5"/>` },
    { name: 'Túnica Herói', cat: 'torso', target: 'm_torso', offX: 0, offY: -35, scale: 0.75, svg: `<path d="M22 15 L78 15 L74 88 L26 88 Z" fill="#2980b9"/><rect x="25" y="65" width="50" height="10" fill="#8e5a2b"/><rect x="44" y="63" width="12" height="14" fill="#f1c40f"/>` },
    { name: 'Espada Longa', cat: 'limb', target: 'r_hand', offX: 25, offY: 0, scale: 0.75, svg: `<polygon points="10,45 85,42 98,50 85,58 10,55" fill="#bdc3c7"/><rect x="18" y="30" width="6" height="40" fill="#f39c12"/><rect x="2" y="45" width="16" height="10" fill="#5d4037"/>` },
    { name: 'Escudo', cat: 'limb', target: 'l_hand', offX: 0, offY: 0, scale: 0.65, svg: `<path d="M20 15 L80 15 L80 55 Q50 90 20 55 Z" fill="#c0392b" stroke="#f1c40f" stroke-width="6"/>` }
  ];

  presets.forEach(p => {
    const img = new Image();
    img.src = createSVGDataURL(p.svg);
    assetLibrary.push({ ...p, img, src: img.src });
  });
  renderAssetGrid();
}

function renderAssetGrid() {
  const grid = document.getElementById('assetGrid');
  const filter = document.getElementById('categoryFilter').value;
  const query = document.getElementById('assetSearch').value.toLowerCase();
  document.getElementById('catLabel').innerText = filter === 'all' ? 'all assets' : filter + 's';
  grid.innerHTML = '';

  assetLibrary.filter(item => (filter === 'all' || item.cat === filter) && item.name.toLowerCase().includes(query))
    .forEach(item => {
      const card = document.createElement('div');
      card.className = 'asset-card';
      card.title = item.name;
      card.innerHTML = `<img src="${item.src}">`;
      card.onclick = () => attachAssetToBone(item);
      grid.appendChild(card);
    });
}

function handleCustomAssetUpload(e) {
  Array.from(e.target.files).forEach(file => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        assetLibrary.unshift({ name: file.name, cat: 'limb', offX: 0, offY: 0, scale: 0.6, img, src: ev.target.result });
        renderAssetGrid();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function attachAssetToBone(asset) {
  let targetBone = bones.find(b => b.id === selectedBoneId) || bones.find(b => b.name === asset.target);
  if (!targetBone) return alert('Selecione um osso primeiro!');
  const baseS = asset.scale || 0.55;
  targetBone.sprite = {
    img: asset.img, src: asset.src,
    offX: 18, offY: 0, rot: 90,
    scaleX: baseS, scaleY: baseS, zIndex: 1,
    hue: 0, brightness: 100, opacity: 1
  };
  setTool('sprite');
  updateInspector();
  drawStage();
}

function detachSprite() {
  const b = bones.find(x => x.id === selectedBoneId);
  if (b) { b.sprite = null; drawStage(); }
}

// 2. PRESETS DE ESQUELETO
function loadPreset(type) {
  if (type && type.startsWith('zip_')) {
    applyLoadedZipSet(type.replace('zip_', ''));
    return;
  }
  bones = [];
  if (type === 'human') {
    bones = [
      { id: 'root', name: 'Root', parentId: null, x: 0, y: 50, angle: 0, length: 0, sprite: null },
      { id: 'pelvis', name: 'm_pelvis', parentId: 'root', x: 0, y: 0, angle: -90, length: 18, sprite: null },
      { id: 'torso', name: 'm_torso', parentId: 'pelvis', x: 0, y: 0, angle: 0, length: 70, sprite: null },
      { id: 'head', name: 'head', parentId: 'torso', x: 0, y: 0, angle: 0, length: 38, sprite: null },
      { id: 'l_uarm', name: 'l_upperarm', parentId: 'torso', x: 0, y: 0, angle: 155, length: 45, sprite: null },
      { id: 'l_larm', name: 'l_lowarm', parentId: 'l_uarm', x: 0, y: 0, angle: -15, length: 42, sprite: null },
      { id: 'l_hand', name: 'l_hand', parentId: 'l_larm', x: 0, y: 0, angle: 0, length: 18, sprite: null },
      { id: 'r_uarm', name: 'r_upperarm', parentId: 'torso', x: 0, y: 0, angle: -155, length: 45, sprite: null },
      { id: 'r_larm', name: 'r_lowarm', parentId: 'r_uarm', x: 0, y: 0, angle: -15, length: 42, sprite: null },
      { id: 'r_hand', name: 'r_hand', parentId: 'r_larm', x: 0, y: 0, angle: 0, length: 18, sprite: null },
      { id: 'l_uleg', name: 'l_upperleg', parentId: 'root', x: -8, y: 0, angle: 95, length: 55, sprite: null },
      { id: 'l_lleg', name: 'l_lowleg', parentId: 'l_uleg', x: 0, y: 0, angle: 5, length: 52, sprite: null },
      { id: 'l_foot', name: 'l_foot', parentId: 'l_lleg', x: 0, y: 0, angle: -85, length: 22, sprite: null },
      { id: 'r_uleg', name: 'r_upperleg', parentId: 'root', x: 8, y: 0, angle: 85, length: 55, sprite: null },
      { id: 'r_lleg', name: 'r_lowleg', parentId: 'r_uleg', x: 0, y: 0, angle: 5, length: 52, sprite: null },
      { id: 'r_foot', name: 'r_foot', parentId: 'r_lleg', x: 0, y: 0, angle: -85, length: 22, sprite: null }
    ];
    if (typeof loadHumanAnimations === 'function') {
      loadHumanAnimations();
    } else {
      animations['Idle'] = { totalFrames: 60, keyframes: {} };
      addKeyframeAt(0);
    }
    switchAnimation(currentAnimName);
  } else if (type === 'bird') {
    bones = [
      { id: 'root', name: 'Root', parentId: null, x: 0, y: 20, angle: 0, length: 0, sprite: null },
      { id: 'body', name: 'm_body', parentId: 'root', x: 0, y: 0, angle: -15, length: 42, sprite: null },
      { id: 'head', name: 'head', parentId: 'body', x: 0, y: 0, angle: 15, length: 28, sprite: null },
      { id: 'beak', name: 'beak', parentId: 'head', x: 0, y: 0, angle: 10, length: 18, sprite: null },
      { id: 'tail', name: 'tail', parentId: 'root', x: 0, y: 0, angle: 165, length: 36, sprite: null },
      { id: 'l_wing1', name: 'l_wing_inner', parentId: 'body', x: 0, y: 0, angle: -110, length: 44, sprite: null },
      { id: 'l_wing2', name: 'l_wing_tip', parentId: 'l_wing1', x: 0, y: 0, angle: -25, length: 40, sprite: null },
      { id: 'r_wing1', name: 'r_wing_inner', parentId: 'body', x: 0, y: 0, angle: -75, length: 44, sprite: null },
      { id: 'r_wing2', name: 'r_wing_tip', parentId: 'r_wing1', x: 0, y: 0, angle: -20, length: 40, sprite: null }
    ];
    animations['Idle'] = { totalFrames: 24, keyframes: {} };
    addKeyframeAt(0);
    const flap = capturePoseSnapshot();
    flap['root'].y = 8; flap['l_wing1'].angle = 75; flap['l_wing2'].angle = 35;
    flap['r_wing1'].angle = 95; flap['r_wing2'].angle = 30;
    animations['Idle'].keyframes[12] = flap;
    animations['Idle'].keyframes[24] = JSON.parse(JSON.stringify(animations['Idle'].keyframes[0]));
  } else if (type === 'slime') {
    bones = [
      { id: 'root', name: 'Root', parentId: null, x: 0, y: 90, angle: 0, length: 0, sprite: null },
      { id: 'base', name: 'm_base', parentId: 'root', x: 0, y: 0, angle: -90, length: 35, sprite: null },
      { id: 'top', name: 'm_top', parentId: 'base', x: 0, y: 0, angle: 0, length: 35, sprite: null },
      { id: 'l_ear', name: 'l_tentacle', parentId: 'top', x: 0, y: 0, angle: -40, length: 24, sprite: null },
      { id: 'r_ear', name: 'r_tentacle', parentId: 'top', x: 0, y: 0, angle: 40, length: 24, sprite: null }
    ];
    animations['Idle'] = { totalFrames: 30, keyframes: {} };
    addKeyframeAt(0);
    const squish = capturePoseSnapshot();
    squish['base'].length = 22; squish['top'].length = 22; squish['top'].angle = 8;
    animations['Idle'].keyframes[15] = squish;
    animations['Idle'].keyframes[30] = JSON.parse(JSON.stringify(animations['Idle'].keyframes[0]));
  } else {
    const isCat = type === 'cat';
    bones = [
      { id: 'root', name: 'Root', parentId: null, x: 0, y: 35, angle: 0, length: 0, sprite: null },
      { id: 'spine1', name: 'spine_back', parentId: 'root', x: 0, y: 0, angle: 180, length: isCat ? 48 : 44, sprite: null },
      { id: 'spine2', name: 'spine_front', parentId: 'root', x: 0, y: 0, angle: 0, length: isCat ? 48 : 44, sprite: null },
      { id: 'neck', name: 'neck', parentId: 'spine2', x: 0, y: 0, angle: -50, length: 28, sprite: null },
      { id: 'head', name: 'head', parentId: 'neck', x: 0, y: 0, angle: 50, length: 30, sprite: null },
      { id: 'ear', name: 'ear', parentId: 'head', x: 0, y: 0, angle: isCat ? -75 : 110, length: 16, sprite: null },
      { id: 'tail1', name: 'tail_base', parentId: 'spine1', x: 0, y: 0, angle: isCat ? 55 : 40, length: 26, sprite: null },
      { id: 'tail2', name: 'tail_tip', parentId: 'tail1', x: 0, y: 0, angle: isCat ? -25 : 15, length: 26, sprite: null },
      { id: 'fl_u', name: 'fl_upper', parentId: 'spine2', x: 0, y: 0, angle: 95, length: 30, sprite: null },
      { id: 'fl_l', name: 'fl_lower', parentId: 'fl_u', x: 0, y: 0, angle: -5, length: 28, sprite: null },
      { id: 'fr_u', name: 'fr_upper', parentId: 'spine2', x: 0, y: 0, angle: 80, length: 30, sprite: null },
      { id: 'fr_l', name: 'fr_lower', parentId: 'fr_u', x: 0, y: 0, angle: -5, length: 28, sprite: null },
      { id: 'bl_u', name: 'bl_upper', parentId: 'spine1', x: 0, y: 0, angle: -75, length: 32, sprite: null },
      { id: 'bl_l', name: 'bl_lower', parentId: 'bl_u', x: 0, y: 0, angle: -25, length: 30, sprite: null },
      { id: 'br_u', name: 'br_upper', parentId: 'spine1', x: 0, y: 0, angle: -95, length: 32, sprite: null },
      { id: 'br_l', name: 'br_lower', parentId: 'br_u', x: 0, y: 0, angle: -20, length: 30, sprite: null }
    ];
    animations['Idle'] = { totalFrames: 40, keyframes: {} };
    addKeyframeAt(0);
    const wag = capturePoseSnapshot();
    wag['tail1'].angle += 20; wag['tail2'].angle += 25; wag['head'].angle -= 4;
    animations['Idle'].keyframes[20] = wag;
    animations['Idle'].keyframes[40] = JSON.parse(JSON.stringify(animations['Idle'].keyframes[0]));
  }
  selectedBoneId = bones[2] ? bones[2].id : bones[0].id;
  const slidersBox = document.getElementById('peRigSlidersList');
  if (slidersBox) slidersBox.innerHTML = '';
  renderOutline(); updateInspector(); drawStage(); drawRuler();
  if (typeof pushHistory === 'function') pushHistory();
}
// 3. CINEMÁTICA E RENDERIZAÇÃO
function computeWorldTransforms(boneList = bones) {
  const world = {}, byId = {};
  boneList.forEach(b => byId[b.id] = b);

  function resolve(b) {
    if (world[b.id]) return world[b.id];
    if (!b.parentId || !byId[b.parentId]) {
      const rad = (b.angle * Math.PI) / 180;
      world[b.id] = { startX: b.x, startY: b.y, endX: b.x + Math.cos(rad) * b.length, endY: b.y + Math.sin(rad) * b.length, worldAngle: b.angle };
      return world[b.id];
    }
    const p = resolve(byId[b.parentId]);
    const sx = p.endX + (b.x || 0), sy = p.endY + (b.y || 0);
    const wa = p.worldAngle + b.angle;
    const rad = (wa * Math.PI) / 180;
    world[b.id] = { startX: sx, startY: sy, endX: sx + Math.cos(rad) * b.length, endY: sy + Math.sin(rad) * b.length, worldAngle: wa };
    return world[b.id];
  }
  boneList.forEach(resolve);
  return world;
}

function resizeCanvases() {
  stageCanvas.width = stageCanvas.parentElement.clientWidth;
  stageCanvas.height = stageCanvas.parentElement.clientHeight;
  rulerCanvas.width = rulerCanvas.parentElement.clientWidth;
  rulerCanvas.height = rulerCanvas.parentElement.clientHeight;
  drawStage();
  drawRuler();
}
window.addEventListener('resize', resizeCanvases);

function drawStage() {
  ctx.clearRect(0, 0, stageCanvas.width, stageCanvas.height);
  ctx.save();
  ctx.translate(stageCanvas.width / 2 + viewOffset.x, stageCanvas.height / 2 + viewOffset.y);
  ctx.scale(viewZoom, viewZoom);

  // Grade
  ctx.strokeStyle = '#1f1f1f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -1000; x <= 1000; x += 20) {
    ctx.moveTo(x, -1000);
    ctx.lineTo(x, 1000);
  }
  for (let y = -1000; y <= 1000; y += 20) {
    ctx.moveTo(-1000, y);
    ctx.lineTo(1000, y);
  }
  ctx.stroke();

  // Axes Visibility (Eixos X/Y centrais e Caixa 420x420)
  if (showAxes) {
    ctx.strokeStyle = '#2d4a3e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1000, 0); ctx.lineTo(1000, 0);
    ctx.moveTo(0, -1000); ctx.lineTo(0, 1000);
    ctx.stroke();

    ctx.strokeStyle = '#3c3c3c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-210, -210, 420, 420);
    ctx.fillStyle = '#555';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('420x420', 0, -216);

    // Gizmo circular verde inferior (igual à imagem 2)
    ctx.strokeStyle = '#3d8b68';
    ctx.beginPath();
    ctx.arc(0, 255, 14, 0, Math.PI * 2);
    ctx.moveTo(-14, 255); ctx.lineTo(14, 255);
    ctx.moveTo(0, 210); ctx.lineTo(0, 241);
    ctx.stroke();
  }

  if (onionSkin && currentFrame > 0) {
    const prevPose = getInterpolatedPose(currentFrame - 1);
    const ghostBones = bones.map(b => ({ ...b, ...(prevPose[b.id] || {}) }));
    renderSkeleton(ghostBones, computeWorldTransforms(ghostBones), true);
  }
  renderSkeleton(bones, computeWorldTransforms(bones), false);
  ctx.restore();
}

function renderSkeleton(boneList, world, isGhost) {
  const restWorld = (typeof buildRestPoseWorld === 'function') ? buildRestPoseWorld() : null;

  boneList.filter(b => b.sprite && b.sprite.img)
    .sort((a, b) => (a.sprite.zIndex || 0) - (b.sprite.zIndex || 0))
    .forEach(b => {
      const isRigid = (typeof peRigidBones !== 'undefined') && peRigidBones.has(b.id);
      const useElastic = !isGhost && !isRigid && (typeof skinningDeformEnabled !== 'undefined' && skinningDeformEnabled)
        && currentTool !== 'sprite' && currentTool !== 'drawbone' && typeof renderElasticSprite === 'function' && restWorld;

      if (useElastic && renderElasticSprite(ctx, b, world, restWorld, isGhost)) {
        return;
      }

      const wt = world[b.id];
      const sp = b.sprite;
      ctx.save();
      ctx.globalAlpha = isGhost ? 0.25 : (sp.opacity ?? 1);
      ctx.filter = `hue-rotate(${sp.hue || 0}deg) brightness(${sp.brightness || 100}%)`;
      ctx.translate(wt.startX, wt.startY);
      ctx.rotate(((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180);

      const drawable = sp._editCanvas || sp.img;
      const sx = sp.scaleX ?? (sp.scale || 1);
      const sy = sp.scaleY ?? (sp.scale || 1);
      const iw = drawable.width * Math.abs(sx);
      const ih = drawable.height * Math.abs(sy);
      const ox = sp.offX || 0;
      const oy = sp.offY || 0;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(sx < 0 ? -1 : 1, sy < 0 ? -1 : 1);
      ctx.drawImage(drawable, -iw / 2, -ih / 2, iw, ih);
      ctx.restore();

      // Moldura guia pontilhada quando estiver desenhando diretamente no osso
      if (!isGhost && b.id === selectedBoneId && currentTool === 'drawbone') {
        ctx.filter = 'none';
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#f39c12';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(ox - iw / 2, oy - ih / 2, iw, ih);
        ctx.setLineDash([]);
      }

      // Caixa Azul + Ponto Central Laranja + 4 Alças (igual às 4 imagens)
      if (!isGhost && b.id === selectedBoneId && currentTool === 'sprite') {
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#4aa3df';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ox - iw / 2, oy - ih / 2, iw, ih);

        // 4 alças nos cantos para esticar e inverter direção
        ctx.fillStyle = '#181818';
        [[-iw/2, -ih/2], [iw/2, -ih/2], [-iw/2, ih/2], [iw/2, ih/2]].forEach(([hx, hy]) => {
          ctx.fillRect(ox + hx - 4, oy + hy - 4, 8, 8);
          ctx.strokeRect(ox + hx - 4, oy + hy - 4, 8, 8);
        });

        // Pivô laranja central
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!isGhost && b.id === selectedBoneId && typeof renderPxOverlay === 'function') {
        renderPxOverlay(ctx, b, world);
      }
    });

  if (!showBones && !isGhost) return;
  boneList.forEach(b => {
    const wt = world[b.id];
    const isSel = !isGhost && b.id === selectedBoneId;
    if (b.length > 0) {
      const len = Math.hypot(wt.endX - wt.startX, wt.endY - wt.startY);
      const ang = Math.atan2(wt.endY - wt.startY, wt.endX - wt.startX);
      ctx.save();
      ctx.translate(wt.startX, wt.startY);
      ctx.rotate(ang);
      ctx.fillStyle = isSel ? 'rgba(243, 156, 18, 0.35)' : 'rgba(130, 145, 160, 0.28)';
      ctx.strokeStyle = isSel ? '#f39c12' : '#7f8c8d';
      ctx.lineWidth = isSel ? 1.8 : 1.2;
      const wMid = Math.min(7, len * 0.18);
      const pMid = Math.min(14, len * 0.25);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(pMid, -wMid);
      ctx.lineTo(len, 0);
      ctx.lineTo(pMid, wMid);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(wt.startX, wt.startY, b.id === 'root' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = isSel ? '#f39c12' : (b.id === 'root' ? '#2ecc71' : '#bdc3c7');
    ctx.fill();
  });
  if (!isGhost && typeof drawPe2027IkMarkers === 'function') drawPe2027IkMarkers(ctx, world);
}

// 4. INTERAÇÃO MOUSE
function screenToWorld(cx, cy) {
  const rect = stageCanvas.getBoundingClientRect();
  return {
    x: (cx - rect.left - stageCanvas.width / 2 - viewOffset.x) / viewZoom,
    y: (cy - rect.top - stageCanvas.height / 2 - viewOffset.y) / viewZoom
  };
}

stageCanvas.addEventListener('mousedown', e => {
  if (e.button === 1 || e.button === 2 || e.altKey) {
    isPanning = true;
    dragStart = { x: e.clientX - viewOffset.x, y: e.clientY - viewOffset.y };
    return;
  }
  const pt = screenToWorld(e.clientX, e.clientY);
  if (currentTool === 'drawbone' || (typeof pxTool !== 'undefined' && pxTool !== null)) {
    if (typeof handlePixelToolDown === 'function' && handlePixelToolDown(pt, e)) return;
  }
  if (typeof handlePe2027MouseDown === 'function' && handlePe2027MouseDown(pt, e)) return;
  const world = computeWorldTransforms(bones);
  let closestId = null;
  let minDist = 18 / viewZoom;
  bones.forEach(b => {
    const wt = world[b.id];
    const d = Math.min(
      Math.hypot(pt.x - wt.startX, pt.y - wt.startY),
      Math.hypot(pt.x - (wt.startX + wt.endX) / 2, pt.y - (wt.startY + wt.endY) / 2)
    );
    if (d < minDist) {
      minDist = d;
      closestId = b.id;
    }
  });
  if (closestId) {
    selectedBoneId = closestId;
    renderOutline();
    updateInspector();
  }
  const selBone = bones.find(b => b.id === selectedBoneId);
  if (selBone) {
    isDragging = true;
    dragStart = pt;
    spriteDragAction = 'move';
    initialBoneState = { ...selBone, sprite: selBone.sprite ? { ...selBone.sprite } : null, world: { ...world[selBone.id] } };

    // Verifica se clicou em uma das 4 alças da caixa azul do sprite
    if (currentTool === 'sprite' && selBone.sprite) {
      const wt = world[selBone.id];
      const sp = selBone.sprite;
      const totRad = ((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180;
      const dx = pt.x - wt.startX;
      const dy = pt.y - wt.startY;
      const lx = dx * Math.cos(-totRad) - dy * Math.sin(-totRad) - (sp.offX || 0);
      const ly = dx * Math.sin(-totRad) + dy * Math.cos(-totRad) - (sp.offY || 0);
      const hw = (sp.img.width * Math.abs(sp.scaleX ?? 0.55)) / 2;
      const hh = (sp.img.height * Math.abs(sp.scaleY ?? 0.55)) / 2;

      if (Math.abs(Math.abs(lx) - hw) < 12 && Math.abs(Math.abs(ly) - hh) < 12) {
        spriteDragAction = 'handle';
        initialBoneState.handleSignX = lx >= 0 ? 1 : -1;
        initialBoneState.handleSignY = ly >= 0 ? 1 : -1;
      }
    }
  }
  drawStage();
});

window.addEventListener('mousemove', e => {
  if (isPanning) {
    viewOffset.x = e.clientX - dragStart.x;
    viewOffset.y = e.clientY - dragStart.y;
    drawStage();
    return;
  }

  const pt = screenToWorld(e.clientX, e.clientY);

  // 1. Se estiver criando um novo osso (O)
  if (typeof creatingBoneState !== 'undefined' && creatingBoneState) {
    handlePe2027MouseMove(pt);
    return;
  }

  // 2. Se estiver desenhando ou movendo alças verdes/azuis (P)
  const isPxDragging = (typeof pxDrawing !== 'undefined' && pxDrawing) ||
    (typeof pxActiveShape !== 'undefined' && pxActiveShape && pxActiveShape.dragMode) ||
    (typeof pxSelection !== 'undefined' && pxSelection && pxSelection.dragging) ||
    (typeof pxWarpBox !== 'undefined' && pxWarpBox && pxWarpBox.dragMode);

  if (isPxDragging) {
    handlePixelToolMove(pt, e);
    return;
  }

  // 3. Se estiver arrastando osso ou Puxar IK (J)
  if (!isDragging || !selectedBoneId) return;
  if (typeof handlePe2027MouseMove === 'function' && handlePe2027MouseMove(pt)) return;
  const bone = bones.find(b => b.id === selectedBoneId);
  if (!bone) return;

  if (currentTool === 'sprite' && bone.sprite) {
    const sp = bone.sprite;
    const initSp = initialBoneState.sprite;
    const wt = initialBoneState.world;

    if (e.shiftKey || e.getModifierState('Fn')) {
      // Rotação circular ao redor da junta ao segurar Shift (ou Fn)
      const a0 = Math.atan2(dragStart.y - wt.startY, dragStart.x - wt.startX);
      const a1 = Math.atan2(pt.y - wt.startY, pt.x - wt.startX);
      sp.rot = Math.round((initSp.rot || 0) + ((a1 - a0) * 180) / Math.PI);
    } else if (spriteDragAction === 'handle') {
      // Arrastar as 4 alças da caixa azul: estica e inverte a direção ao cruzar o centro
      const totRad = -((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180;
      const dx = pt.x - wt.startX;
      const dy = pt.y - wt.startY;
      const lx = dx * Math.cos(totRad) - dy * Math.sin(totRad) - (sp.offX || 0);
      const ly = dx * Math.sin(totRad) + dy * Math.cos(totRad) - (sp.offY || 0);

      const newSX = (lx * 2) / sp.img.width * initialBoneState.handleSignX;
      const newSY = (ly * 2) / sp.img.height * initialBoneState.handleSignY;
      sp.scaleX = Number(newSX.toFixed(3));
      sp.scaleY = Number(newSY.toFixed(3));
    } else {
      // Mover Position X / Y
      const rad = -((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180;
      const dx = pt.x - dragStart.x;
      const dy = pt.y - dragStart.y;
      sp.offX = Math.round((initSp.offX || 0) + (dx * Math.cos(rad) - dy * Math.sin(rad)));
      sp.offY = Math.round((initSp.offY || 0) + (dx * Math.sin(rad) + dy * Math.cos(rad)));
    }
    updateInspector();
    drawStage();
    return;
  }

  if (currentTool === 'move' || bone.id === 'root') {
    bone.x = Math.round(initialBoneState.x + (pt.x - dragStart.x));
    bone.y = Math.round(initialBoneState.y + (pt.y - dragStart.y));
  } else if (currentTool === 'rotate') {
    const sx = initialBoneState.world.startX;
    const sy = initialBoneState.world.startY;
    const delta = ((Math.atan2(pt.y - sy, pt.x - sx) - Math.atan2(dragStart.y - sy, dragStart.x - sx)) * 180) / Math.PI;
    bone.angle = Math.round(initialBoneState.angle + delta);
  } else if (currentTool === 'length') {
    bone.length = Math.max(5, Math.round(Math.hypot(pt.x - initialBoneState.world.startX, pt.y - initialBoneState.world.startY)));
  }
  if (typeof syncMirroredBonePose === 'function') syncMirroredBonePose(bone);
  if (autoKey) addKeyframeAt(currentFrame);
  updateInspector();
  drawStage();
  drawRuler();
});

window.addEventListener('mouseup', () => {
  if (typeof handlePixelToolUp === 'function') handlePixelToolUp();
  if (typeof handlePe2027MouseUp === 'function') handlePe2027MouseUp();
  if (isDragging) pushHistory();
  isDragging = false;
  isPanning = false;
});

stageCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  viewZoom = Math.min(12, Math.max(0.2, viewZoom * (e.deltaY < 0 ? 1.15 : 0.87)));
  drawStage();
});

// 5. OUTLINE & INSPETOR
function renderOutline() {
  const container = document.getElementById('treeContainer');
  container.innerHTML = '';
  function build(parentId, depth) {
    bones.filter(b => b.parentId === parentId).forEach(b => {
      const div = document.createElement('div');
      div.className = 'tree-item' + (b.id === selectedBoneId ? ' selected' : '');
      div.style.paddingLeft = (10 + depth * 14) + 'px';
      div.innerHTML = `<span class="bone-icon"></span> <span>${b.name}</span>`;
      div.onclick = () => {
        selectedBoneId = b.id;
        renderOutline();
        updateInspector();
        drawStage();
      };
      container.appendChild(div);
      build(b.id, depth + 1);
    });
  }
  build(null, 0);
}

function updateInspector() {
  const b = bones.find(x => x.id === selectedBoneId);
  if (!b) return;
  document.getElementById('inspName').innerText = b.name;
  document.getElementById('inspAngle').value = b.angle;
  document.getElementById('inspLength').value = b.length;
  document.getElementById('inspOffX').value = b.sprite ? b.sprite.offX : 0;
  document.getElementById('inspOffY').value = b.sprite ? b.sprite.offY : 0;
  document.getElementById('inspSprRot').value = b.sprite ? (b.sprite.rot || 0) : 0;
   document.getElementById('inspScaleX').value = b.sprite ? (b.sprite.scaleX ?? 1) : 1;
  document.getElementById('inspScaleY').value = b.sprite ? (b.sprite.scaleY ?? 1) : 1;
  document.getElementById('inspZ').value = b.sprite ? b.sprite.zIndex : 0;
  document.getElementById('inspHue').value = b.sprite ? (b.sprite.hue || 0) : 0;
  document.getElementById('inspBright').value = b.sprite ? (b.sprite.brightness || 100) : 100;
  document.getElementById('inspOpacity').value = b.sprite ? (b.sprite.opacity ?? 1) : 1;
  if (typeof syncSkinRadiusSlider === 'function') syncSkinRadiusSlider();
  if (typeof renderRigSlidersPanel === 'function') renderRigSlidersPanel();
}

function updateBoneFromInspector() {
  const b = bones.find(x => x.id === selectedBoneId);
  if (!b) return;
  b.angle = parseFloat(document.getElementById('inspAngle').value) || 0;
  b.length = parseFloat(document.getElementById('inspLength').value) || 0;
  if (b.sprite) {
    b.sprite.offX = parseFloat(document.getElementById('inspOffX').value) || 0;
    b.sprite.offY = parseFloat(document.getElementById('inspOffY').value) || 0;
    b.sprite.rot = parseFloat(document.getElementById('inspSprRot').value) || 0;
  b.sprite.scaleX = parseFloat(document.getElementById('inspScaleX').value) || 0.1;
    b.sprite.scaleY = parseFloat(document.getElementById('inspScaleY').value) || 0.1;
    b.sprite.zIndex = parseInt(document.getElementById('inspZ').value) || 0;
    b.sprite.hue = parseFloat(document.getElementById('inspHue').value) || 0;
    b.sprite.brightness = parseFloat(document.getElementById('inspBright').value) || 100;
    b.sprite.opacity = parseFloat(document.getElementById('inspOpacity').value);
  }
  if (autoKey) addKeyframeAt(currentFrame);
  drawStage();
  drawRuler();
}

function flipSpriteHorizontal() {
  const b = bones.find(x => x.id === selectedBoneId);
  if (!b || !b.sprite) return;
  b.sprite.scaleX = -(b.sprite.scaleX ?? 1);
  updateInspector();
  drawStage();
}

function toggleAxesVisibility() {
  showAxes = !showAxes;
  document.getElementById('axesBtn').classList.toggle('active', showAxes);
  drawStage();
}

function addChildBone() {
  const parent = bones.find(x => x.id === selectedBoneId) || bones[0];
  const newId = 'bone_' + Date.now();
  bones.push({ id: newId, name: 'bone_' + bones.length, parentId: parent.id, x: 0, y: 0, angle: 15, length: 35, sprite: null });
  selectedBoneId = newId;
  renderOutline();
  updateInspector();
  drawStage();
  pushHistory();
}

function deleteSelectedBone() {
  if (!selectedBoneId || selectedBoneId === 'root') return;
  bones = bones.filter(b => b.id !== selectedBoneId && b.parentId !== selectedBoneId);
  selectedBoneId = bones[0].id;
  renderOutline();
  drawStage();
  pushHistory();
}

// 6. TIMELINE E KEYFRAMES
function capturePoseSnapshot() {
  const snap = {};
  bones.forEach(b => {
    snap[b.id] = { x: b.x, y: b.y, angle: b.angle, length: b.length };
  });
  return snap;
}
function addKeyframeAt(f) {
  animations[currentAnimName].keyframes[f] = capturePoseSnapshot();
  drawRuler();
}
function addKeyframe() { addKeyframeAt(currentFrame); }
function deleteKeyframe() {
  delete animations[currentAnimName].keyframes[currentFrame];
  drawRuler();
}

function getInterpolatedPose(frame) {
  const kfs = animations[currentAnimName].keyframes;
  const keys = Object.keys(kfs).map(Number).sort((a, b) => a - b);
  if (keys.length === 0) return capturePoseSnapshot();
  if (kfs[frame]) return kfs[frame];
  let prev = keys[0];
  let next = keys[keys.length - 1];
  for (let k of keys) {
    if (k <= frame) prev = k;
    if (k >= frame) { next = k; break; }
  }
  if (prev === next) return kfs[prev];
  const t = (frame - prev) / (next - prev);
  const sT = (typeof evaluateCubicBezier === 'function')
    ? evaluateCubicBezier(t, curvePoints.p1x, curvePoints.p1y, curvePoints.p2x, curvePoints.p2y)
    : (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const res = {};
  bones.forEach(b => {
    const a = kfs[prev][b.id] || b;
    const z = kfs[next][b.id] || b;
    res[b.id] = {
      x: a.x + (z.x - a.x) * sT,
      y: a.y + (z.y - a.y) * sT,
      angle: a.angle + (z.angle - a.angle) * sT,
      length: a.length + (z.length - a.length) * sT
    };
  });
  return res;
}

function seekFrame(frame) {
  currentFrame = Math.max(0, Math.min(animations[currentAnimName].totalFrames, Math.round(frame)));
  document.getElementById('frameCounter').innerText = currentFrame;
  const pose = getInterpolatedPose(currentFrame);
  bones.forEach(b => {
    if (pose[b.id]) Object.assign(b, pose[b.id]);
  });
  updateInspector();
  drawStage();
  drawRuler();
}

function drawRuler() {
  rCtx.clearRect(0, 0, rulerCanvas.width, rulerCanvas.height);
  const total = animations[currentAnimName].totalFrames;
  const kfs = animations[currentAnimName].keyframes;
  const stepPx = Math.max(12, (rulerCanvas.width - 40) / total);
  for (let f = 0; f <= total; f++) {
    const x = 15 + f * stepPx;
    rCtx.strokeStyle = f % 10 === 0 ? '#777' : '#3a3a3a';
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x, f % 10 === 0 ? 22 : 10);
    rCtx.stroke();
    if (f % 10 === 0) {
      rCtx.fillStyle = '#888';
      rCtx.font = '10px sans-serif';
      rCtx.fillText(f, x + 3, 20);
    }
    if (kfs[f]) {
      rCtx.fillStyle = '#f39c12';
      rCtx.beginPath();
      rCtx.moveTo(x, 38);
      rCtx.lineTo(x + 5, 44);
      rCtx.lineTo(x, 50);
      rCtx.lineTo(x - 5, 44);
      rCtx.fill();
    }
  }
  const curX = 15 + currentFrame * stepPx;
  rCtx.strokeStyle = '#f39c12';
  rCtx.lineWidth = 2;
  rCtx.beginPath();
  rCtx.moveTo(curX, 0);
  rCtx.lineTo(curX, rulerCanvas.height);
  rCtx.stroke();
}

rulerCanvas.addEventListener('mousedown', e => {
  const rect = rulerCanvas.getBoundingClientRect();
  const stepPx = Math.max(12, (rulerCanvas.width - 40) / animations[currentAnimName].totalFrames);
  seekFrame(Math.round((e.clientX - rect.left - 15) / stepPx));
});

// 7. CONTROLES E EXPORTAÇÃO
function togglePlay() {
  isPlaying = !isPlaying;
  const btn = document.getElementById('playBtn');
  btn.innerText = isPlaying ? '⏸' : '▶';
  btn.classList.toggle('playing', isPlaying);
  if (isPlaying) {
    lastTimestamp = performance.now();
    requestAnimationFrame(loop);
  }
}

function loop(now) {
  if (!isPlaying) return;
  if (now - lastTimestamp >= 1000 / fps) {
    lastTimestamp = now;
    const total = animations[currentAnimName].totalFrames;
    if (currentFrame + 1 > total) {
      isLooping ? seekFrame(0) : togglePlay();
    } else {
      seekFrame(currentFrame + 1);
    }
  }
  requestAnimationFrame(loop);
}

function switchAnimation(name) {
  currentAnimName = name;
  document.getElementById('totalFramesInput').value = animations[name].totalFrames;
  seekFrame(0);
}

function createNewAnimation() {
  const name = prompt('Nome da animação:');
  if (!name) return;
  animations[name] = { totalFrames: 40, keyframes: { 0: capturePoseSnapshot() } };
  const opt = document.createElement('option');
  opt.value = name;
  opt.innerText = name;
  document.getElementById('animSelect').appendChild(opt);
  document.getElementById('animSelect').value = name;
  switchAnimation(name);
}

function updateTotalFrames(v) {
  animations[currentAnimName].totalFrames = Math.max(5, parseInt(v) || 60);
  drawRuler();
}

function setTool(t) {
  currentTool = t;
  if (t !== 'drawbone' && typeof pxTool !== 'undefined' && pxTool !== null) {
    pxTool = null;
    document.querySelectorAll('.px-tool-btn').forEach(b => b.classList.remove('active'));
  }
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('mode' + t.charAt(0).toUpperCase() + t.slice(1));
  if (btn) btn.classList.add('active');
  drawStage();
}

function toggleOnionSkin() {
  onionSkin = !onionSkin;
  document.getElementById('onionBtn').innerText = 'Onion Skin: ' + (onionSkin ? 'ON' : 'OFF');
  drawStage();
}

function toggleBonesVisibility() {
  showBones = !showBones;
  drawStage();
}

function toggleLoop() {
  isLooping = !isLooping;
  document.getElementById('loopBtn').classList.toggle('active', isLooping);
}

function toggleAutoKey() {
  autoKey = !autoKey;
  document.getElementById('autoKeyBtn').style.opacity = autoKey ? '1' : '0.35';
}

function resetPose() { loadPreset('human'); }

function renderFrameToOffscreen(frameIdx, size = 420) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const oCtx = c.getContext('2d');
  const pose = getInterpolatedPose(frameIdx);
  const tempBones = bones.map(b => ({ ...b, ...(pose[b.id] || {}) }));
  const world = computeWorldTransforms(tempBones);
  const restWorld = (typeof buildRestPoseWorld === 'function') ? buildRestPoseWorld() : null;

  oCtx.save();
  oCtx.translate(size / 2, size / 2);
  const sorted = [...tempBones].filter(b => b.sprite && (b.sprite._editCanvas || b.sprite.img)).sort((a, b) => (a.sprite.zIndex || 0) - (b.sprite.zIndex || 0));
  sorted.forEach(b => {
    const isRigid = (typeof peRigidBones !== 'undefined') && peRigidBones.has(b.id);
    const useElastic = !isRigid && (typeof skinningDeformEnabled !== 'undefined' && skinningDeformEnabled)
      && typeof renderElasticSprite === 'function' && restWorld;

    if (useElastic && renderElasticSprite(oCtx, b, world, restWorld, false)) {
      return;
    }

    const wt = world[b.id];
    const sp = b.sprite;
    const drawable = sp._editCanvas || sp.img;
    oCtx.save();
    oCtx.globalAlpha = sp.opacity ?? 1;
    oCtx.filter = `hue-rotate(${sp.hue || 0}deg) brightness(${sp.brightness || 100}%)`;
    oCtx.translate(wt.startX, wt.startY);
    oCtx.rotate(((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180);
    const sx = sp.scaleX ?? (sp.scale || 1);
    const sy = sp.scaleY ?? (sp.scale || 1);
    const iw = drawable.width * Math.abs(sx);
    const ih = drawable.height * Math.abs(sy);
    oCtx.translate(sp.offX || 0, sp.offY || 0);
    oCtx.scale(sx < 0 ? -1 : 1, sy < 0 ? -1 : 1);
    oCtx.drawImage(drawable, -iw / 2, -ih / 2, iw, ih);
    oCtx.restore();
  });
  if (sorted.length === 0) {
    tempBones.forEach(b => {
      const wt = world[b.id];
      if (b.length > 0) {
        oCtx.strokeStyle = '#f39c12';
        oCtx.lineWidth = 3;
        oCtx.beginPath();
        oCtx.moveTo(wt.startX, wt.startY);
        oCtx.lineTo(wt.endX, wt.endY);
        oCtx.stroke();
      }
    });
  }
  oCtx.restore();
  return c;
}

function exportSpritesheet() {
  const total = animations[currentAnimName].totalFrames;
  const cols = Math.min(10, total);
  const rows = Math.ceil(total / cols);
  const sheet = document.createElement('canvas');
  sheet.width = cols * 420;
  sheet.height = rows * 420;
  const sCtx = sheet.getContext('2d');
  for (let f = 0; f < total; f++) {
    sCtx.drawImage(renderFrameToOffscreen(f, 420), (f % cols) * 420, Math.floor(f / cols) * 420);
  }
  const a = document.createElement('a');
  a.download = `${currentAnimName}_spritesheet.png`;
  a.href = sheet.toDataURL('image/png');
  a.click();
}

function exportPNGSequence() {
  const total = animations[currentAnimName].totalFrames;
  const step = Math.max(1, Math.floor(total / 12));
  if (!confirm(`Serão baixados ${Math.ceil(total / step)} arquivos PNG. Continuar?`)) return;
  let idx = 0;
  for (let f = 0; f < total; f += step) {
    const a = document.createElement('a');
    a.download = `${currentAnimName}_${String(idx++).padStart(3, '0')}.png`;
    a.href = renderFrameToOffscreen(f, 420).toDataURL('image/png');
    a.click();
  }
}

function exportProjectJSON() {
  if (typeof commitPxFloating === 'function') commitPxFloating();

  const cleanBones = bones.map(b => {
    if (!b.sprite) return { ...b, sprite: null };
    const freshSrc = b.sprite._editCanvas
      ? b.sprite._editCanvas.toDataURL('image/png')
      : b.sprite.src;
    const { img, _editCanvas, ...spriteProps } = b.sprite;
    return { ...b, sprite: { ...spriteProps, src: freshSrc } };
  });

  const projectData = {
    version: 2,
    bones: cleanBones,
    animations,
    timeline: {
      currentAnimName,
      currentFrame,
      fps,
      isLooping,
      autoKey
    },
    selectionAndView: {
      selectedBoneId,
      currentTool,
      showBones,
      showAxes: typeof showAxes !== 'undefined' ? showAxes : true,
      onionSkin,
      viewZoom,
      viewOffset
    },
    rigAndSkinning: {
      peIkEnabled: typeof peIkEnabled !== 'undefined' ? peIkEnabled : true,
      peRigidBones: typeof peRigidBones !== 'undefined' ? Array.from(peRigidBones) : [],
      peIkTargets: typeof peIkTargets !== 'undefined' ? Array.from(peIkTargets) : [],
      boneSkinRadiusMap: typeof boneSkinRadiusMap !== 'undefined' ? boneSkinRadiusMap : {},
      boneSkinOffsetMap: typeof boneSkinOffsetMap !== 'undefined' ? boneSkinOffsetMap : {},
      showSkinRadiusCircle: typeof showSkinRadiusCircle !== 'undefined' ? showSkinRadiusCircle : true,
      skinningDeformEnabled: typeof skinningDeformEnabled !== 'undefined' ? skinningDeformEnabled : true
    },
    curveEditor: {
      curvePoints: typeof curvePoints !== 'undefined' ? curvePoints : { p1x: 0.42, p1y: 0, p2x: 0.58, p2y: 1 }
    },
    pixelTools: {
      pxColor: typeof pxColor !== 'undefined' ? pxColor : '#f39c12',
      pxBrushSize: typeof pxBrushSize !== 'undefined' ? pxBrushSize : 2,
      pxPalette: typeof pxPalette !== 'undefined' ? pxPalette : [],
      pxSmooth: Boolean(document.getElementById('pxSmoothCheck')?.checked),
      pxShapeFill: Boolean(document.getElementById('pxShapeFillCheck')?.checked),
      pxShapeFillColor: document.getElementById('pxShapeFillColor')?.value || '#89b4fa',
      pxGradEnabled: Boolean(document.getElementById('pxGradCheck')?.checked),
      pxGradType: document.getElementById('pxGradType')?.value || 'radial',
      pxGradStops: typeof pxGradStops !== 'undefined' ? pxGradStops : [],
      pxSelStopId: typeof pxSelStopId !== 'undefined' ? pxSelStopId : 1,
      pxText: document.getElementById('pxTextInput')?.value || 'OLA',
      pxFontSize: parseInt(document.getElementById('pxFontSize')?.value, 10) || 14
    },
    spritesheetOptions: {
      cols: parseInt(document.getElementById('sheetColsInput')?.value, 10) || 8,
      step: parseInt(document.getElementById('sheetStepInput')?.value, 10) || 1,
      size: parseInt(document.getElementById('sheetSizeSelect')?.value, 10) || 256
    },
    customAssets: assetLibrary
      .filter(a => a && a.src && !a.builtIn)
      .map(({ img, ...rest }) => rest),
    loadedAbPacks: typeof loadedAbPacks !== 'undefined' ? loadedAbPacks : {}
  };

  const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = 'projeto_animationbox.json';
  a.href = URL.createObjectURL(blob);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function importProjectJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (typeof pxActiveShape !== 'undefined') pxActiveShape = null;
      if (typeof pxSelection !== 'undefined') pxSelection = null;
      if (typeof pxWarpBox !== 'undefined') pxWarpBox = null;
      if (typeof pxLastShape !== 'undefined') pxLastShape = null;

      animations = data.animations || {};
      bones = (data.bones || []).map(b => {
        if (b.sprite && b.sprite.src) {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.width || 160;
            c.height = img.height || 160;
            c.getContext('2d').drawImage(img, 0, 0);
            b.sprite._editCanvas = c;
            drawStage();
          };
          img.src = b.sprite.src;
          b.sprite.img = img;
        }
        return b;
      });

      if (data.loadedAbPacks && typeof loadedAbPacks !== 'undefined') {
        loadedAbPacks = data.loadedAbPacks;
      }

      if (Array.isArray(data.customAssets)) {
        data.customAssets.forEach(item => {
          if (item.src && !assetLibrary.some(a => a.src === item.src)) {
            const img = new Image();
            img.onload = () => { if (typeof renderAssetGrid === 'function') renderAssetGrid(); };
            img.src = item.src;
            assetLibrary.push({ ...item, img });
          }
        });
        if (typeof renderAssetGrid === 'function') renderAssetGrid();
      }

      const animSel = document.getElementById('animSelect');
      if (animSel) {
        animSel.innerHTML = '';
        Object.keys(animations).forEach(name => {
          const opt = document.createElement('option');
          opt.value = name;
          opt.innerText = name;
          animSel.appendChild(opt);
        });
      }

      if (data.timeline) {
        fps = data.timeline.fps || fps;
        isLooping = Boolean(data.timeline.isLooping);
        autoKey = Boolean(data.timeline.autoKey);
        const loopBtn = document.getElementById('loopBtn');
        if (loopBtn) loopBtn.classList.toggle('active', isLooping);
        const autoBtn = document.getElementById('autoKeyBtn');
        if (autoBtn) autoBtn.style.opacity = autoKey ? '1' : '0.35';
        if (data.timeline.currentAnimName && animations[data.timeline.currentAnimName]) {
          currentAnimName = data.timeline.currentAnimName;
        } else {
          currentAnimName = Object.keys(animations)[0] || 'Idle';
        }
        if (animSel) animSel.value = currentAnimName;
        const totalIn = document.getElementById('totalFramesInput');
        if (totalIn && animations[currentAnimName]) {
          totalIn.value = animations[currentAnimName].totalFrames;
        }
      }

      if (data.rigAndSkinning) {
        const rs = data.rigAndSkinning;
        if (typeof peIkEnabled !== 'undefined') {
          peIkEnabled = Boolean(rs.peIkEnabled);
          const ikChk = document.querySelector('input[onchange*="togglePeIk"]');
          if (ikChk) ikChk.checked = peIkEnabled;
        }
        if (typeof peRigidBones !== 'undefined') peRigidBones = new Set(rs.peRigidBones || []);
        if (typeof peIkTargets !== 'undefined') peIkTargets = new Set(rs.peIkTargets || []);
        if (typeof boneSkinRadiusMap !== 'undefined') boneSkinRadiusMap = { ...(rs.boneSkinRadiusMap || {}) };
        if (typeof boneSkinOffsetMap !== 'undefined') boneSkinOffsetMap = { ...(rs.boneSkinOffsetMap || {}) };
        if (typeof showSkinRadiusCircle !== 'undefined') showSkinRadiusCircle = Boolean(rs.showSkinRadiusCircle);
        if (typeof skinningDeformEnabled !== 'undefined') {
          skinningDeformEnabled = Boolean(rs.skinningDeformEnabled);
          const skinChk = document.getElementById('toggleSkinRadiusCheck');
          if (skinChk) skinChk.checked = skinningDeformEnabled;
          const skinBox = document.getElementById('skinRadiusSliderBox');
          if (skinBox) skinBox.style.display = skinningDeformEnabled ? 'flex' : 'none';
        }
      }

      if (data.curveEditor && data.curveEditor.curvePoints && typeof curvePoints !== 'undefined') {
        curvePoints = { ...data.curveEditor.curvePoints };
        if (typeof drawCurveEditor === 'function') drawCurveEditor();
      }

      if (data.pixelTools) {
        const pt = data.pixelTools;
        if (Array.isArray(pt.pxPalette) && pt.pxPalette.length > 0 && typeof pxPalette !== 'undefined') {
          pxPalette = [...pt.pxPalette];
          if (typeof renderPxPalette === 'function') renderPxPalette();
        }
        if (typeof pt.pxBrushSize === 'number' && typeof pxBrushSize !== 'undefined') {
          pxBrushSize = pt.pxBrushSize;
          const bLbl = document.getElementById('pxBrushLbl');
          if (bLbl) bLbl.innerText = pxBrushSize + 'px';
        }
        if (pt.pxColor && typeof selectPxColor === 'function') selectPxColor(pt.pxColor);
        const smChk = document.getElementById('pxSmoothCheck');
        if (smChk) smChk.checked = Boolean(pt.pxSmooth);
        const sfChk = document.getElementById('pxShapeFillCheck');
        if (sfChk) sfChk.checked = Boolean(pt.pxShapeFill);
        const sfCol = document.getElementById('pxShapeFillColor');
        if (sfCol && pt.pxShapeFillColor) sfCol.value = pt.pxShapeFillColor;
        const grChk = document.getElementById('pxGradCheck');
        if (grChk) {
          grChk.checked = Boolean(pt.pxGradEnabled);
          const grBox = document.getElementById('pxGradBox');
          if (grBox) grBox.style.display = pt.pxGradEnabled ? 'flex' : 'none';
        }
        const grType = document.getElementById('pxGradType');
        if (grType && pt.pxGradType) grType.value = pt.pxGradType;
        if (Array.isArray(pt.pxGradStops) && pt.pxGradStops.length >= 2 && typeof pxGradStops !== 'undefined') {
          pxGradStops = JSON.parse(JSON.stringify(pt.pxGradStops));
          if (typeof pxSelStopId !== 'undefined') pxSelStopId = pt.pxSelStopId ?? pxGradStops[0].id;
          if (typeof renderPxGradStops === 'function') renderPxGradStops();
        }
        const txtIn = document.getElementById('pxTextInput');
        if (txtIn && typeof pt.pxText === 'string') txtIn.value = pt.pxText;
        const fSz = document.getElementById('pxFontSize');
        if (fSz && pt.pxFontSize) fSz.value = pt.pxFontSize;
      }

      if (data.spritesheetOptions) {
        const so = data.spritesheetOptions;
        const colsIn = document.getElementById('sheetColsInput');
        if (colsIn) colsIn.value = so.cols || 8;
        const stepIn = document.getElementById('sheetStepInput');
        if (stepIn) stepIn.value = so.step || 1;
        const sizeSel = document.getElementById('sheetSizeSelect');
        if (sizeSel) sizeSel.value = so.size || 256;
      }

      if (data.selectionAndView) {
        const sv = data.selectionAndView;
        selectedBoneId = sv.selectedBoneId || bones[0]?.id || null;
        showBones = sv.showBones !== undefined ? Boolean(sv.showBones) : true;
        if (typeof showAxes !== 'undefined') {
          showAxes = sv.showAxes !== undefined ? Boolean(sv.showAxes) : true;
          const axBtn = document.getElementById('axesBtn');
          if (axBtn) axBtn.classList.toggle('active', showAxes);
        }
        onionSkin = Boolean(sv.onionSkin);
        const onionBtn = document.getElementById('onionBtn');
        if (onionBtn) onionBtn.innerText = 'Onion Skin: ' + (onionSkin ? 'ON' : 'OFF');
        if (typeof sv.viewZoom === 'number') viewZoom = sv.viewZoom;
        if (sv.viewOffset) viewOffset = { ...sv.viewOffset };
        if (sv.currentTool && typeof setTool === 'function') setTool(sv.currentTool);
      }

      const targetFrame = data.timeline ? (data.timeline.currentFrame || 0) : 0;
      const slidersBox = document.getElementById('peRigSlidersList');
      if (slidersBox) slidersBox.innerHTML = '';
      renderOutline();
      seekFrame(targetFrame);
      if (typeof syncSkinRadiusSlider === 'function') syncSkinRadiusSlider();
      if (typeof renderRigSlidersPanel === 'function') renderRigSlidersPanel();
      if (typeof pushHistory === 'function') pushHistory();
    } catch (err) {
      alert('Erro ao abrir projeto JSON: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };
  reader.readAsText(file);
}

function pushHistory() {
  const snapshot = JSON.stringify({
    bones: bones.map(b => {
      if (!b.sprite) return { ...b, sprite: null };
      const freshSrc = b.sprite._editCanvas
        ? b.sprite._editCanvas.toDataURL('image/png')
        : b.sprite.src;
      const { img, _editCanvas, ...cleanSprite } = b.sprite;
      return { ...b, sprite: { ...cleanSprite, src: freshSrc } };
    }),
    animations,
    currentAnimName,
    currentFrame
  });
  if (undoStack.length > 0 && undoStack[undoStack.length - 1] === snapshot) return;
  undoStack.push(snapshot);
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  const uBtn = document.getElementById('undoBtn');
  const rBtn = document.getElementById('redoBtn');
  if (uBtn) uBtn.disabled = undoStack.length <= 1;
  if (rBtn) rBtn.disabled = redoStack.length === 0;
}

function applyHistorySnapshot(jsonStr) {
  const state = JSON.parse(jsonStr);
  const prevSprites = {};
  bones.forEach(b => {
    if (b.sprite) prevSprites[b.id] = { img: b.sprite.img, canvas: b.sprite._editCanvas };
  });

  if (typeof pxActiveShape !== 'undefined') pxActiveShape = null;
  if (typeof pxSelection !== 'undefined') pxSelection = null;
  if (typeof pxWarpBox !== 'undefined') pxWarpBox = null;
  if (typeof pxLastShape !== 'undefined') pxLastShape = null;

  animations = state.animations;
  bones = state.bones.map(b => {
    if (b.sprite && b.sprite.src) {
      const prev = prevSprites[b.id];
      // Mantém a imagem/canvas anterior visível até a decodificação concluir (evita sumir)
      if (prev) {
        b.sprite.img = prev.img;
        b.sprite._editCanvas = prev.canvas;
      }
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width || 160;
        c.height = img.height || 160;
        c.getContext('2d').drawImage(img, 0, 0);
        b.sprite.img = img;
        b.sprite._editCanvas = c;
        drawStage();
      };
      img.src = b.sprite.src;
      if (!prev) b.sprite.img = img;
    }
    return b;
  });

  if (!bones.some(b => b.id === selectedBoneId)) {
    selectedBoneId = bones[bones.length - 1]?.id || bones[0]?.id || null;
  }
  const slidersBox = document.getElementById('peRigSlidersList');
  if (slidersBox) slidersBox.innerHTML = '';

  currentAnimName = state.currentAnimName;
  document.getElementById('animSelect').value = currentAnimName;
  renderOutline();
  seekFrame(state.currentFrame);
  drawStage();
  updateUndoRedoButtons();
}

function undoAction() {
  if (undoStack.length <= 1) return;
  redoStack.push(undoStack.pop());
  applyHistorySnapshot(undoStack[undoStack.length - 1]);
}

function redoAction() {
  if (redoStack.length === 0) return;
  const next = redoStack.pop();
  undoStack.push(next);
  applyHistorySnapshot(next);
}


initBuiltInAssets();
loadPreset('human');
pushHistory();
resizeCanvases();