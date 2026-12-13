// ==========================================
// MOTOR COMPLETO DE PIXEL ART & FORMAS (PE2027)
// ==========================================
let pxTool = null;
let pxColor = '#f39c12';
let pxBrushSize = 2;
let pxPalette = [
  '#000000', '#ffffff', '#7f849c', '#45475a',
  '#f38ba8', '#eba0ac', '#fab387', '#f9e2af',
  '#a6e3a1', '#94e2d5', '#89dceb', '#74c7ec',
  '#89b4fa', '#b4befe', '#cba6f7', '#f5c2e7'
];

let pxDrawing = false;
let pxStartPt = null;
let pxActiveShape = null; // { type, points, curves, closed, color, filled, fillColor, fillOffset, pivot, dragMode, dragIndex }
let pxSelection = null;   // { x, y, w, h, pixels, dragging, offset }
let pxWarpBox = null;     // { w, h, pixels, corners, origCorners, pivot, dragMode, dragIndex }
let pxMoveGroup = null;   // [{ x, y, col }]
let pxClipboard = null;
let pxLastShape = null;
let pxCustomFontName = 'monospace';

// Gradiente Multi-Pontos
let pxGradStops = [
  { id: 1, pos: 0, color: '#ffffff' },
  { id: 2, pos: 0.42, color: '#ff00ff' },
  { id: 3, pos: 1, color: '#1e66f5' }
];
let pxSelStopId = 2;
let pxDragStopId = null;

function initPixelToolsPanel() {
  renderPxPalette();
  renderPxGradStops();
}

function activateDrawOnBoneMode() {
  if (!selectedBoneId || selectedBoneId === 'root') {
    const fallback = bones.find(b => b.id === 'head') || bones[1];
    if (fallback) selectedBoneId = fallback.id;
  }
  setTool('drawbone');
  if (!pxTool) setPixelTool('pen');
  else ensureBoneHasEditableCanvas();
  renderOutline();
  updateInspector();
  drawStage();
}

function setPixelTool(toolName) {
  if (pxActiveShape && !['line', 'rect', 'circle'].includes(toolName)) commitPxFloating();
  if (pxSelection && !['select', 'wand', 'text'].includes(toolName)) commitPxFloating();
  if (pxWarpBox && toolName !== 'warp') commitPxFloating();

  pxTool = (pxTool === toolName) ? null : toolName;
  document.querySelectorAll('.px-tool-btn').forEach(b => b.classList.remove('active'));
  if (pxTool) {
    const btn = document.getElementById('pxtool-' + pxTool);
    if (btn) btn.classList.add('active');
    if (currentTool !== 'drawbone') setTool('drawbone');
    ensureBoneHasEditableCanvas();
  } else if (currentTool === 'drawbone') {
    setTool('rotate');
  }
  const textBox = document.getElementById('pxTextToolBox');
  if (textBox) textBox.style.display = (pxTool === 'text') ? 'flex' : 'none';
  updatePxActionBar();
  drawStage();
}

function updatePxActionBar() {
  const bar = document.getElementById('pxSelectionActions');
  if (!bar) return;
  const show = Boolean(pxActiveShape || pxSelection || pxWarpBox || pxClipboard || ['select', 'wand', 'text', 'warp'].includes(pxTool));
  bar.style.display = show ? 'flex' : 'none';
  const pBtn = document.getElementById('pxPasteBtn');
  if (pBtn) pBtn.disabled = !pxClipboard;
}

function selectPxColor(hex) {
  pxColor = hex;
  const picker = document.getElementById('pxColorPicker');
  const lbl = document.getElementById('pxHexLabel');
  if (picker) picker.value = hex;
  if (lbl) lbl.innerText = hex.toUpperCase();
  if (pxActiveShape) { pxActiveShape.color = hex; drawStage(); }
  renderPxPalette();
}

function renderPxPalette() {
  const el = document.getElementById('pxPaletteGrid');
  if (!el) return;
  el.innerHTML = '';
  pxPalette.forEach((col, idx) => {
    const sw = document.createElement('div');
    sw.style.cssText = `height:16px; border-radius:2px; cursor:pointer; background:${col}; border:${col.toLowerCase() === pxColor.toLowerCase() ? '2px solid #fff' : '1px solid #333'};`;
    sw.onclick = () => selectPxColor(col);
    sw.oncontextmenu = e => {
      e.preventDefault();
      if (pxPalette.length > 1) { pxPalette.splice(idx, 1); renderPxPalette(); }
    };
    el.appendChild(sw);
  });
}

function addPxCustomColor() {
  if (!pxPalette.includes(pxColor)) { pxPalette.push(pxColor); renderPxPalette(); }
}

// --- GRADIENTE MULTI-PONTOS ---
function renderPxGradStops() {
  const track = document.getElementById('pxGradTrack');
  const bar = document.getElementById('pxGradPreview');
  if (!track || !bar) return;

  const sorted = [...pxGradStops].sort((a, b) => a.pos - b.pos);
  bar.style.background = `linear-gradient(to right, ${sorted.map(s => `${s.color} ${Math.round(s.pos * 100)}%`).join(', ')})`;

  track.innerHTML = '';
  pxGradStops.forEach(st => {
    const h = document.createElement('div');
    const isSel = st.id === pxSelStopId;
    h.style.cssText = `position:absolute; left:calc(${st.pos * 100}% - 5px); top:1px; width:10px; height:12px; background:${st.color}; border:2px solid ${isSel ? '#fff' : '#000'}; border-radius:2px; cursor:ew-resize;`;
    h.onmousedown = e => { e.stopPropagation(); pxSelStopId = st.id; pxDragStopId = st.id; renderPxGradStops(); };
    track.appendChild(h);
  });

  const active = pxGradStops.find(s => s.id === pxSelStopId) || pxGradStops[0];
  if (active) {
    document.getElementById('pxGradStopColor').value = active.color;
    document.getElementById('pxGradStopPos').innerText = Math.round(active.pos * 100) + '%';
  }
  document.getElementById('pxDelGradStopBtn').disabled = pxGradStops.length <= 2;
}

function addPxGradStop(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  const pos = Math.max(0, Math.min(1, Number(((e.clientX - rect.left) / rect.width).toFixed(2))));
  const id = Date.now();
  pxGradStops.push({ id, pos, color: pxColor });
  pxSelStopId = id;
  pxDragStopId = id;
  renderPxGradStops();
}

function updatePxGradStopColor(hex) {
  const st = pxGradStops.find(s => s.id === pxSelStopId);
  if (st) { st.color = hex; renderPxGradStops(); }
}

function deletePxGradStop() {
  if (pxGradStops.length <= 2) return;
  pxGradStops = pxGradStops.filter(s => s.id !== pxSelStopId);
  pxSelStopId = pxGradStops[0].id;
  renderPxGradStops();
}

window.addEventListener('mousemove', e => {
  if (pxDragStopId === null) return;
  const track = document.getElementById('pxGradTrack');
  if (!track) return;
  const rect = track.getBoundingClientRect();
  const st = pxGradStops.find(s => s.id === pxDragStopId);
  if (st) {
    st.pos = Math.max(0, Math.min(1, Number(((e.clientX - rect.left) / rect.width).toFixed(2))));
    renderPxGradStops();
  }
});
window.addEventListener('mouseup', () => { pxDragStopId = null; });

function samplePxGradient(t) {
  const clampedT = Math.max(0, Math.min(1, Number(t) || 0));
  const sorted = [...pxGradStops].sort((a, b) => a.pos - b.pos);
  if (clampedT <= sorted[0].pos) return sorted[0].color;
  if (clampedT >= sorted[sorted.length - 1].pos) return sorted[sorted.length - 1].color;

  for (let i = 0; i < sorted.length - 1; i++) {
    if (clampedT >= sorted[i].pos && clampedT <= sorted[i + 1].pos) {
      const lt = (clampedT - sorted[i].pos) / Math.max(0.0001, sorted[i + 1].pos - sorted[i].pos);
      const a = parseInt(sorted[i].color.replace('#', ''), 16);
      const b = parseInt(sorted[i + 1].color.replace('#', ''), 16);
      const r = Math.max(0, Math.min(255, Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * lt)));
      const g = Math.max(0, Math.min(255, Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * lt)));
      const bl = Math.max(0, Math.min(255, Math.round((a & 255) + ((b & 255) - (a & 255)) * lt)));
      return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
    }
  }
  return sorted[sorted.length - 1].color;
}
// --- CANVAS DO OSSO & CONVERSÃO DE COORDENADAS ---
function ensureBoneHasEditableCanvas() {
  const b = bones.find(x => x.id === selectedBoneId) || bones[1];
  if (!b) return null;
  if (!b.sprite) {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 160;
    const img = new Image();
    img.src = c.toDataURL();
    const centerOff = b.length > 0 ? Math.round(b.length * 0.5) : 0;
    b.sprite = {
      img, src: img.src, offX: centerOff, offY: 0, rot: 0,
      scaleX: 0.85, scaleY: 0.85, zIndex: 2, hue: 0, brightness: 100, opacity: 1
    };
    b.sprite._editCanvas = c;
  } else if (!b.sprite._editCanvas) {
    const c = document.createElement('canvas');
    c.width = b.sprite.img.width || 160;
    c.height = b.sprite.img.height || 160;
    c.getContext('2d').drawImage(b.sprite.img, 0, 0, c.width, c.height);
    b.sprite._editCanvas = c;
  }
  return b;
}

function syncEditCanvasToSprite(bone, finalizeDataUrl = false) {
  if (!bone || !bone.sprite || !bone.sprite._editCanvas) return;
  if (finalizeDataUrl) {
    const dataUrl = bone.sprite._editCanvas.toDataURL('image/png');
    bone.sprite.src = dataUrl;
    bone.sprite.img.src = dataUrl;
  }
  drawStage();
}

function worldToSpritePixel(pt, bone) {
  const world = computeWorldTransforms(bones);
  const wt = world[bone.id];
  const sp = bone.sprite;
  const sx = sp.scaleX ?? 1;
  const sy = sp.scaleY ?? 1;
  const iw = sp._editCanvas.width * Math.abs(sx);
  const ih = sp._editCanvas.height * Math.abs(sy);

  const totRad = -((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180;
  const dx = pt.x - wt.startX;
  const dy = pt.y - wt.startY;
  let lx = dx * Math.cos(totRad) - dy * Math.sin(totRad) - (sp.offX || 0);
  let ly = dx * Math.sin(totRad) + dy * Math.cos(totRad) - (sp.offY || 0);
  if (sx < 0) lx = -lx;
  if (sy < 0) ly = -ly;

  return {
    x: Math.floor(((lx + iw / 2) / iw) * sp._editCanvas.width),
    y: Math.floor(((ly + ih / 2) / ih) * sp._editCanvas.height)
  };
}

// --- FORMAS ARTICULADAS COM ALÇAS VERDES E AZUIS ---
function buildPxShape(type, x0, y0, x1, y1) {
  const filled = document.getElementById('pxShapeFillCheck')?.checked || false;
  const fillColor = document.getElementById('pxShapeFillColor')?.value || '#89b4fa';
  let points = [], curves = [];
  if (type === 'line') {
    points = [{ x: x0, y: y0 }, { x: x1, y: y1 }];
    curves = [null];
  } else if (type === 'rect') {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    points = [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
    curves = [null, null, null, null];
  } else if (type === 'circle') {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
    points = [{ x: mx, y: minY }, { x: maxX, y: my }, { x: mx, y: maxY }, { x: minX, y: my }];
    curves = [{ x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }, { x: minX, y: minY }];
  }
  const closed = type !== 'line';
  const px = points.reduce((s, p) => s + p.x, 0) / points.length;
  const py = points.reduce((s, p) => s + p.y, 0) / points.length;
  return { type, points, curves, closed, color: pxColor, filled: closed && filled, fillColor, fillOffset: { x: 0, y: 0 }, pivot: { x: px, y: py } };
}

function togglePxShapeFill(checked) {
  if (pxActiveShape && pxActiveShape.closed) {
    pxActiveShape.filled = checked;
    pxActiveShape.fillColor = document.getElementById('pxShapeFillColor')?.value || '#89b4fa';
    drawStage();
  }
}

function getPxShapeMidpoint(sh, i) {
  const p0 = sh.points[i];
  const p1 = sh.points[(i + 1) % sh.points.length];
  const c = sh.curves[i];
  if (!c) return { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  return { x: 0.25 * p0.x + 0.5 * c.x + 0.25 * p1.x, y: 0.25 * p0.y + 0.5 * c.y + 0.25 * p1.y };
}

function rasterizePxShapeToContext(targetCtx, sh) {
  const segCount = sh.closed ? sh.points.length : sh.points.length - 1;
  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.moveTo(sh.points[0].x, sh.points[0].y);
  for (let i = 0; i < segCount; i++) {
    const p1 = sh.points[(i + 1) % sh.points.length];
    const c = sh.curves[i];
    if (c) targetCtx.quadraticCurveTo(c.x, c.y, p1.x, p1.y);
    else targetCtx.lineTo(p1.x, p1.y);
  }
  if (sh.closed) targetCtx.closePath();

  if (sh.closed && sh.filled) {
    targetCtx.save();
    targetCtx.translate(sh.fillOffset?.x || 0, sh.fillOffset?.y || 0);
    targetCtx.fillStyle = sh.fillColor || '#89b4fa';
    targetCtx.fill();
    targetCtx.restore();
  }
  targetCtx.strokeStyle = sh.color || pxColor;
  targetCtx.lineWidth = pxBrushSize;
  targetCtx.lineCap = document.getElementById('pxSmoothCheck')?.checked ? 'round' : 'square';
  targetCtx.stroke();
  targetCtx.restore();
}

function commitPxFloating() {
  const bone = bones.find(x => x.id === selectedBoneId);
  if (!bone || !bone.sprite?._editCanvas) return;
  const pCtx = bone.sprite._editCanvas.getContext('2d');

  if (pxActiveShape) {
    const beforeCanvas = document.createElement('canvas');
    beforeCanvas.width = bone.sprite._editCanvas.width;
    beforeCanvas.height = bone.sprite._editCanvas.height;
    beforeCanvas.getContext('2d').drawImage(bone.sprite._editCanvas, 0, 0);

    const shapeLayer = document.createElement('canvas');
    shapeLayer.width = bone.sprite._editCanvas.width;
    shapeLayer.height = bone.sprite._editCanvas.height;
    rasterizePxShapeToContext(shapeLayer.getContext('2d'), pxActiveShape);

    pxLastShape = {
      boneId: bone.id,
      shape: JSON.parse(JSON.stringify(pxActiveShape)),
      shapeLayer: shapeLayer,
      beforeCanvas: beforeCanvas
    };
    pCtx.drawImage(shapeLayer, 0, 0);
    pxActiveShape = null;
  }
  if (pxSelection && pxSelection.canvas) {
    pCtx.drawImage(pxSelection.canvas, pxSelection.x, pxSelection.y);
    pxSelection = null;
  }
  if (pxWarpBox && pxWarpBox.canvas) {
    const [c0, c1, c2, c3] = pxWarpBox.corners;
    const cx = (c0.x + c1.x + c2.x + c3.x) / 4;
    const cy = (c0.y + c1.y + c2.y + c3.y) / 4;
    const w = Math.hypot(c1.x - c0.x, c1.y - c0.y);
    const h = Math.hypot(c3.x - c0.x, c3.y - c0.y);
    const ang = Math.atan2(c1.y - c0.y, c1.x - c0.x);
    pCtx.save();
    pCtx.translate(cx, cy);
    pCtx.rotate(ang);
    pCtx.drawImage(pxWarpBox.canvas, -w / 2, -h / 2, w, h);
    pCtx.restore();
    pxWarpBox = null;
  }
  syncEditCanvasToSprite(bone, true);
  updatePxActionBar();
  if (typeof pushHistory === 'function') pushHistory();
}

// --- EVENTOS DE CLIQUE E ARRASTE NO PALCO ---
function handlePixelToolDown(pt, e) {
  if (currentTool !== 'drawbone' && !pxTool) return false;
  if (!pxTool) setPixelTool('pen');
  const bone = ensureBoneHasEditableCanvas();
  if (!bone) return true;

  const c = bone.sprite._editCanvas;
  const pCtx = c.getContext('2d');
  const pos = worldToSpritePixel(pt, bone);
  if (pos.x < 0 || pos.x >= c.width || pos.y < 0 || pos.y >= c.height) return true;

  // 1. Interação com Forma Articulada Ativa (Alças Verdes e Azuis)
  if (pxActiveShape && ['line', 'rect', 'circle'].includes(pxTool)) {
    const sh = pxActiveShape;
    if (sh.closed && sh.pivot && Math.hypot(sh.pivot.x - pos.x, sh.pivot.y - pos.y) <= 6) {
      sh.dragMode = (e.ctrlKey || e.altKey) ? 'pivot' : 'rotate';
      sh.lastAngle = Math.atan2(pos.y - sh.pivot.y, pos.x - sh.pivot.x);
      return true;
    }
    const vIdx = sh.points.findIndex(p => Math.hypot(p.x - pos.x, p.y - pos.y) <= 6);
    if (vIdx !== -1) { sh.dragMode = 'vertex'; sh.dragIndex = vIdx; return true; }

    const segCount = sh.closed ? sh.points.length : sh.points.length - 1;
    for (let i = 0; i < segCount; i++) {
      const mid = getPxShapeMidpoint(sh, i);
      if (Math.hypot(mid.x - pos.x, mid.y - pos.y) <= 6) {
        if (e.altKey) {
          sh.points.splice(i + 1, 0, { x: pos.x, y: pos.y });
          sh.curves.splice(i, 1, null, null);
          sh.dragMode = 'vertex'; sh.dragIndex = i + 1;
        } else {
          sh.dragMode = 'curve'; sh.dragIndex = i;
        }
        drawStage();
        return true;
      }
    }
    if (sh.closed && Math.hypot(sh.pivot.x - pos.x, sh.pivot.y - pos.y) <= 45) {
      sh.dragMode = e.shiftKey ? 'moveFill' : 'move';
      pxStartPt = pos;
      return true;
    }
    commitPxFloating();
  }

  // 2. Interação com Seleção / Varinha / Texto Flutuante
  if (pxSelection && pos.x >= pxSelection.x && pos.x <= pxSelection.x + pxSelection.w && pos.y >= pxSelection.y && pos.y <= pxSelection.y + pxSelection.h) {
    pxSelection.dragging = true;
    pxStartPt = { x: pos.x - pxSelection.x, y: pos.y - pxSelection.y };
    return true;
  }

  // 3. Interação com Caixa de Deformação (Warp)
  if (pxWarpBox) {
    const cIdx = pxWarpBox.corners.findIndex(cn => Math.hypot(cn.x - pos.x, cn.y - pos.y) <= 7);
    if (cIdx !== -1) { pxWarpBox.dragMode = 'corner'; pxWarpBox.dragIndex = cIdx; return true; }
    commitPxFloating();
  }

  if (pxTool === 'picker') {
    const d = pCtx.getImageData(pos.x, pos.y, 1, 1).data;
    if (d[3] > 0) selectPxColor('#' + ((1 << 24) + (d[0] << 16) + (d[1] << 8) + d[2]).toString(16).slice(1));
    setPixelTool('pen');
    return true;
  }

  pxDrawing = true;
  pxStartPt = pos;

  if (['pen', 'eraser', 'dissolve', 'shade'].includes(pxTool)) {
    const steps = Math.max(1, Math.hypot(pos.x - pxStartPt.x, pos.y - pxStartPt.y));
    for (let s = 0; s <= steps; s++) {
      const ix = Math.round(pxStartPt.x + ((pos.x - pxStartPt.x) * s) / steps);
      const iy = Math.round(pxStartPt.y + ((pos.y - pxStartPt.y) * s) / steps);
      applyPxBrush(pCtx, ix, iy, e.altKey);
    }
    pxStartPt = pos;
    syncEditCanvasToSprite(bone, false);
  } else if (pxTool === 'fill') {
    floodFillCanvas(pCtx, pos.x, pos.y);
    syncEditCanvasToSprite(bone, true);
    pxDrawing = false;
  } else if (pxTool === 'replace') {
    replaceColorCanvas(pCtx, pos.x, pos.y);
    syncEditCanvasToSprite(bone, true);
    pxDrawing = false;
  } else if (pxTool === 'move') {
    pxMoveGroup = extractConnectedIsland(pCtx, pos.x, pos.y);
  } else if (pxTool === 'wand') {
    const island = extractConnectedIsland(pCtx, pos.x, pos.y);
    if (island) {
      pxSelection = island;
      pxSelection.dragging = true;
      pxStartPt = { x: pos.x - island.x, y: pos.y - island.y };
      updatePxActionBar();
      drawStage();
    }
    pxDrawing = false;
  } else if (pxTool === 'text') {
    commitPxFloating();
    const txt = document.getElementById('pxTextInput')?.value || 'OLA';
    const sz = parseInt(document.getElementById('pxFontSize')?.value) || 14;
    const tc = document.createElement('canvas');
    tc.width = Math.max(20, txt.length * sz); tc.height = sz + 8;
    const tCtx = tc.getContext('2d');
    tCtx.fillStyle = pxColor;
    tCtx.font = `bold ${sz}px "${pxCustomFontName}", monospace`;
    tCtx.textBaseline = 'top';
    tCtx.fillText(txt, 0, 2);
    pxSelection = { x: pos.x, y: pos.y, w: tc.width, h: tc.height, canvas: tc, dragging: true };
    pxStartPt = { x: 0, y: 0 };
    updatePxActionBar();
    drawStage();
    pxDrawing = false;
  } else if (['select', 'warp'].includes(pxTool)) {
    commitPxFloating();
    pxSelection = { x: pos.x, y: pos.y, w: 1, h: 1, canvas: null };
  }
  return true;
}

function handlePixelToolMove(pt, e) {
  const bone = bones.find(x => x.id === selectedBoneId);
  if (!bone || !bone.sprite?._editCanvas) return false;
  const c = bone.sprite._editCanvas;
  const pCtx = c.getContext('2d');
  const pos = worldToSpritePixel(pt, bone);

  if (pxActiveShape && pxActiveShape.dragMode) {
    const sh = pxActiveShape;
    if (sh.dragMode === 'vertex') sh.points[sh.dragIndex] = { x: pos.x, y: pos.y };
    else if (sh.dragMode === 'curve') {
      const i = sh.dragIndex, p0 = sh.points[i], p1 = sh.points[(i + 1) % sh.points.length];
      sh.curves[i] = { x: 2 * pos.x - 0.5 * p0.x - 0.5 * p1.x, y: 2 * pos.y - 0.5 * p0.y - 0.5 * p1.y };
    } else if (sh.dragMode === 'pivot') {
      sh.pivot = { x: pos.x, y: pos.y };
    } else if (sh.dragMode === 'rotate') {
      const ang = Math.atan2(pos.y - sh.pivot.y, pos.x - sh.pivot.x);
      const d = ang - sh.lastAngle;
      sh.lastAngle = ang;
      const rot = p => {
        const dx = p.x - sh.pivot.x, dy = p.y - sh.pivot.y;
        p.x = sh.pivot.x + dx * Math.cos(d) - dy * Math.sin(d);
        p.y = sh.pivot.y + dx * Math.sin(d) + dy * Math.cos(d);
      };
      sh.points.forEach(rot);
      sh.curves.forEach(cv => { if (cv) rot(cv); });
    } else if (sh.dragMode === 'move') {
      const dx = pos.x - pxStartPt.x, dy = pos.y - pxStartPt.y;
      sh.points.forEach(p => { p.x += dx; p.y += dy; });
      sh.curves.forEach(cv => { if (cv) { cv.x += dx; cv.y += dy; } });
      sh.pivot.x += dx; sh.pivot.y += dy;
      pxStartPt = pos;
    } else if (sh.dragMode === 'moveFill') {
      sh.fillOffset.x += pos.x - pxStartPt.x;
      sh.fillOffset.y += pos.y - pxStartPt.y;
      pxStartPt = pos;
    }
    drawStage();
    return true;
  }

  if (pxSelection && pxSelection.dragging) {
    pxSelection.x = pos.x - pxStartPt.x;
    pxSelection.y = pos.y - pxStartPt.y;
    drawStage();
    return true;
  }

  if (pxWarpBox && pxWarpBox.dragMode === 'corner') {
    pxWarpBox.corners[pxWarpBox.dragIndex] = { x: pos.x, y: pos.y };
    drawStage();
    return true;
  }

  if (!pxDrawing) return false;

  if (['pen', 'eraser', 'dissolve', 'shade'].includes(pxTool)) {
    applyPxBrush(pCtx, pos.x, pos.y, e.altKey);
    syncEditCanvasToSprite(bone, false);
  } else if (pxTool === 'move' && pxMoveGroup) {
    pxMoveGroup.x += pos.x - pxStartPt.x;
    pxMoveGroup.y += pos.y - pxStartPt.y;
    pxStartPt = pos;
    drawStage();
  } else if (['line', 'rect', 'circle'].includes(pxTool)) {
    pxActiveShape = buildPxShape(pxTool, pxStartPt.x, pxStartPt.y, pos.x, pos.y);
    updatePxActionBar();
    drawStage();
  } else if (['select', 'warp'].includes(pxTool) && pxSelection) {
    pxSelection.x = Math.min(pxStartPt.x, pos.x);
    pxSelection.y = Math.min(pxStartPt.y, pos.y);
    pxSelection.w = Math.max(1, Math.abs(pos.x - pxStartPt.x));
    pxSelection.h = Math.max(1, Math.abs(pos.y - pxStartPt.y));
    drawStage();
  }
  return true;
}

function handlePixelToolUp() {
  const bone = bones.find(x => x.id === selectedBoneId);
  if (pxActiveShape) pxActiveShape.dragMode = null;
  if (pxSelection) pxSelection.dragging = false;
  if (pxWarpBox) pxWarpBox.dragMode = null;

  if (pxDrawing && bone?.sprite?._editCanvas) {
    const pCtx = bone.sprite._editCanvas.getContext('2d');
    if (pxMoveGroup) {
      pCtx.drawImage(pxMoveGroup.canvas, pxMoveGroup.x, pxMoveGroup.y);
      pxMoveGroup = null;
    }
    if (pxTool === 'select' && pxSelection && !pxSelection.canvas) {
      const sub = document.createElement('canvas');
      sub.width = pxSelection.w; sub.height = pxSelection.h;
      sub.getContext('2d').drawImage(bone.sprite._editCanvas, pxSelection.x, pxSelection.y, pxSelection.w, pxSelection.h, 0, 0, pxSelection.w, pxSelection.h);
      pCtx.clearRect(pxSelection.x, pxSelection.y, pxSelection.w, pxSelection.h);
      pxSelection.canvas = sub;
      updatePxActionBar();
    }
    if (pxTool === 'warp' && pxSelection) {
      const sub = document.createElement('canvas');
      sub.width = pxSelection.w; sub.height = pxSelection.h;
      sub.getContext('2d').drawImage(bone.sprite._editCanvas, pxSelection.x, pxSelection.y, pxSelection.w, pxSelection.h, 0, 0, pxSelection.w, pxSelection.h);
      pCtx.clearRect(pxSelection.x, pxSelection.y, pxSelection.w, pxSelection.h);
      const { x, y, w, h } = pxSelection;
      pxWarpBox = {
        w, h, canvas: sub,
        corners: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
      };
      pxSelection = null;
      updatePxActionBar();
    }
    syncEditCanvasToSprite(bone, true);
    if (typeof pushHistory === 'function') pushHistory();
  }
  pxDrawing = false;
  drawStage();
}

// --- RENDERIZAÇÃO DAS ALÇAS SOBRE O OSSO ---
function renderPxOverlay(targetCtx, bone, world) {
  if (!bone?.sprite?._editCanvas) return;
  const wt = world[bone.id];
  const sp = bone.sprite;
  const sx = sp.scaleX ?? 1, sy = sp.scaleY ?? 1;

  targetCtx.save();
  targetCtx.translate(wt.startX, wt.startY);
  targetCtx.rotate(((wt.worldAngle + (sp.rot || 0)) * Math.PI) / 180);
  targetCtx.translate(sp.offX || 0, sp.offY || 0);
  targetCtx.scale(sx, sy);
  targetCtx.translate(-sp._editCanvas.width / 2, -sp._editCanvas.height / 2);

  if (pxMoveGroup?.canvas) targetCtx.drawImage(pxMoveGroup.canvas, pxMoveGroup.x, pxMoveGroup.y);

  if (pxActiveShape) {
    rasterizePxShapeToContext(targetCtx, pxActiveShape);
    const sh = pxActiveShape;
    const segCount = sh.closed ? sh.points.length : sh.points.length - 1;
    for (let i = 0; i < segCount; i++) {
      const mid = getPxShapeMidpoint(sh, i);
      targetCtx.fillStyle = '#89b4fa'; targetCtx.strokeStyle = '#111'; targetCtx.lineWidth = 1;
      targetCtx.beginPath(); targetCtx.arc(mid.x, mid.y, 3.2, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    }
    sh.points.forEach(p => {
      targetCtx.fillStyle = '#a6e3a1'; targetCtx.strokeStyle = '#111'; targetCtx.lineWidth = 1;
      targetCtx.fillRect(p.x - 3, p.y - 3, 6, 6); targetCtx.strokeRect(p.x - 3, p.y - 3, 6, 6);
    });
    if (sh.closed && sh.pivot) {
      targetCtx.fillStyle = '#40a02b';
      targetCtx.fillRect(sh.pivot.x - 3, sh.pivot.y - 3, 6, 6); targetCtx.strokeRect(sh.pivot.x - 3, sh.pivot.y - 3, 6, 6);
    }
  }

  if (pxSelection) {
    if (pxSelection.canvas) targetCtx.drawImage(pxSelection.canvas, pxSelection.x, pxSelection.y);
    targetCtx.strokeStyle = '#89b4fa'; targetCtx.lineWidth = 1; targetCtx.setLineDash([3, 3]);
    targetCtx.strokeRect(pxSelection.x, pxSelection.y, pxSelection.w, pxSelection.h);
    targetCtx.setLineDash([]);
  }

  if (pxWarpBox) {
    const [c0, c1, c2, c3] = pxWarpBox.corners;
    const cx = (c0.x + c1.x + c2.x + c3.x) / 4, cy = (c0.y + c1.y + c2.y + c3.y) / 4;
    const w = Math.hypot(c1.x - c0.x, c1.y - c0.y), h = Math.hypot(c3.x - c0.x, c3.y - c0.y);
    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.rotate(Math.atan2(c1.y - c0.y, c1.x - c0.x));
    targetCtx.drawImage(pxWarpBox.canvas, -w / 2, -h / 2, w, h);
    targetCtx.restore();
    pxWarpBox.corners.forEach(cn => {
      targetCtx.fillStyle = '#fab387'; targetCtx.fillRect(cn.x - 3.5, cn.y - 3.5, 7, 7);
    });
  }
  targetCtx.restore();
}

// --- UTILITÁRIOS (PINCEL, BALDE GRADIENTE, COPIAR/COLAR, FONTE) ---
function applyPxBrush(pCtx, x, y, altKey) {
  const smooth = document.getElementById('pxSmoothCheck')?.checked ?? true;
  const half = Math.floor(pxBrushSize / 2);
  if (pxTool === 'eraser') {
    pCtx.clearRect(x - half, y - half, pxBrushSize, pxBrushSize);
  } else if (pxTool === 'dissolve') {
    for (let i = 0; i < pxBrushSize * 2; i++) {
      pCtx.fillStyle = pxColor;
      pCtx.fillRect(x + Math.floor((Math.random() - 0.5) * pxBrushSize * 3), y + Math.floor((Math.random() - 0.5) * pxBrushSize * 3), 1, 1);
    }
  } else if (pxTool === 'shade') {
    pCtx.fillStyle = altKey ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.22)';
    pCtx.fillRect(x - half, y - half, pxBrushSize, pxBrushSize);
  } else {
    pCtx.fillStyle = pxColor;
    if (smooth && pxBrushSize > 1) {
      pCtx.beginPath(); pCtx.arc(x, y, pxBrushSize / 2, 0, Math.PI * 2); pCtx.fill();
    } else {
      pCtx.fillRect(x - half, y - half, pxBrushSize, pxBrushSize);
    }
  }
}

function floodFillCanvas(pCtx, sx, sy) {
  const w = pCtx.canvas.width, h = pCtx.canvas.height;
  const img = pCtx.getImageData(0, 0, w, h);
  const d = img.data;
  const useGrad = document.getElementById('pxGradCheck')?.checked;
  const gradType = document.getElementById('pxGradType')?.value || 'radial';

  const i0 = (sy * w + sx) * 4;
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2], ta = d[i0 + 3];
  const stack = [[sx, sy]];
  const seen = new Uint8Array(w * h);
  const pts = [];
  let minX = sx, maxX = sx, minY = sy, maxY = sy;

  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const pos = y * w + x;
    if (seen[pos]) continue;
    const idx = pos * 4;
    if (Math.abs(d[idx] - tr) > 10 || Math.abs(d[idx + 1] - tg) > 10 || Math.abs(d[idx + 2] - tb) > 10 || Math.abs(d[idx + 3] - ta) > 10) continue;
    seen[pos] = 1;
    pts.push([x, y, idx]);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  const spanW = Math.max(1, maxX - minX), spanH = Math.max(1, maxY - minY);
  const maxR = Math.max(1, Math.hypot(spanW, spanH) * 0.6);

  pts.forEach(([x, y, idx]) => {
    let hex = pxColor;
    if (useGrad) {
      let t = 0;
      if (gradType === 'radial') t = Math.hypot(x - sx, y - sy) / maxR;
      else if (gradType === 'linear-h') t = (x - minX) / spanW;
      else if (gradType === 'linear-v') t = (y - minY) / spanH;
      else t = ((x - minX) / spanW + (y - minY) / spanH) / 2;
      hex = samplePxGradient(Math.min(1, t));
    }
    const n = parseInt(hex.slice(1), 16);
    d[idx] = (n >> 16) & 255;
    d[idx + 1] = (n >> 8) & 255;
    d[idx + 2] = n & 255;
    d[idx + 3] = 255;
  });
  pCtx.putImageData(img, 0, 0);
}

function replaceColorCanvas(pCtx, sx, sy) {
  const w = pCtx.canvas.width, h = pCtx.canvas.height;
  const img = pCtx.getImageData(0, 0, w, h);
  const d = img.data, i0 = (sy * w + sx) * 4;
  if (d[i0 + 3] === 0) return;
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2];
  const n = parseInt(pxColor.slice(1), 16);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 0 && Math.abs(d[i] - tr) < 12 && Math.abs(d[i + 1] - tg) < 12 && Math.abs(d[i + 2] - tb) < 12) {
      d[i] = (n >> 16) & 255;
      d[i + 1] = (n >> 8) & 255;
      d[i + 2] = n & 255;
    }
  }
  pCtx.putImageData(img, 0, 0);
}

function extractConnectedIsland(pCtx, sx, sy) {
  const w = pCtx.canvas.width, h = pCtx.canvas.height;
  const img = pCtx.getImageData(0, 0, w, h);
  const d = img.data;
  if (d[(sy * w + sx) * 4 + 3] === 0) return null;
  const seen = new Uint8Array(w * h), stack = [[sx, sy]], pts = [];
  let minX = sx, maxX = sx, minY = sy, maxY = sy;

  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const pos = y * w + x;
    if (seen[pos] || d[pos * 4 + 3] === 0) continue;
    seen[pos] = 1;
    pts.push([x, y]);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  const iw = maxX - minX + 1, ih = maxY - minY + 1;
  const sub = document.createElement('canvas');
  sub.width = iw; sub.height = ih;
  const sCtx = sub.getContext('2d'), sImg = sCtx.createImageData(iw, ih);

  pts.forEach(([x, y]) => {
    const srcI = (y * w + x) * 4, dstI = ((y - minY) * iw + (x - minX)) * 4;
    sImg.data.set(d.subarray(srcI, srcI + 4), dstI);
    d[srcI + 3] = 0;
  });

  sCtx.putImageData(sImg, 0, 0);
  pCtx.putImageData(img, 0, 0);
  return { x: minX, y: minY, w: iw, h: ih, canvas: sub };
}

function applyAutoOutlineToSprite() {
  const bone = ensureBoneHasEditableCanvas();
  if (!bone) return;
  const c = bone.sprite._editCanvas, pCtx = c.getContext('2d'), w = c.width, h = c.height;
  const img = pCtx.getImageData(0, 0, w, h), d = img.data, copy = new Uint8ClampedArray(d);
  const n = parseInt(pxColor.slice(1), 16);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] > 0) continue;
      if (copy[((y - 1) * w + x) * 4 + 3] > 0 || copy[((y + 1) * w + x) * 4 + 3] > 0 ||
          copy[(y * w + x - 1) * 4 + 3] > 0 || copy[(y * w + x + 1) * 4 + 3] > 0) {
        d[idx] = (n >> 16) & 255;
        d[idx + 1] = (n >> 8) & 255;
        d[idx + 2] = n & 255;
        d[idx + 3] = 255;
      }
    }
  }
  pCtx.putImageData(img, 0, 0);
  syncEditCanvasToSprite(bone, true);
  if (typeof pushHistory === 'function') pushHistory();
}

function pxCopySelection() {
  if (pxActiveShape) pxClipboard = { type: 'shape', data: JSON.parse(JSON.stringify(pxActiveShape)) };
  else if (pxSelection?.canvas) pxClipboard = { type: 'sel', x: pxSelection.x, y: pxSelection.y, w: pxSelection.w, h: pxSelection.h, url: pxSelection.canvas.toDataURL() };
  updatePxActionBar();
}

function pxCutSelection() {
  pxCopySelection();
  pxActiveShape = null;
  pxSelection = null;
  drawStage();
}

function pxPasteSelection() {
  if (!pxClipboard) return;
  commitPxFloating();
  if (pxClipboard.type === 'shape') {
    pxActiveShape = JSON.parse(JSON.stringify(pxClipboard.data));
  } else {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = pxClipboard.w; c.height = pxClipboard.h;
      c.getContext('2d').drawImage(img, 0, 0);
      pxSelection = { x: pxClipboard.x + 4, y: pxClipboard.y + 4, w: pxClipboard.w, h: pxClipboard.h, canvas: c };
      drawStage();
    };
    img.src = pxClipboard.url;
  }
  drawStage();
}

function pxDuplicateSelection() {
  pxCopySelection();
  pxPasteSelection();
}

function pxRestoreHandles() {
  if (pxActiveShape) return;

  const bone = bones.find(x => x.id === selectedBoneId);

  // Caso 1: Existe uma seleção ativa (Varinha ou Selecionar) -> transforma a seleção em forma com abas verdes/azuis
  if (pxSelection && pxSelection.canvas && bone?.sprite?._editCanvas) {
    const { x, y, w, h } = pxSelection;
    // Se for a mesma forma que acabou de ser fixada, descarta o recorte e restaura o vetor limpo
    if (pxLastShape && pxLastShape.boneId === bone.id && pxLastShape.beforeCanvas) {
      pxSelection = null;
      const pCtx = bone.sprite._editCanvas.getContext('2d');
      pCtx.clearRect(0, 0, bone.sprite._editCanvas.width, bone.sprite._editCanvas.height);
      pCtx.drawImage(pxLastShape.beforeCanvas, 0, 0);
      syncEditCanvasToSprite(bone, true);

      pxActiveShape = JSON.parse(JSON.stringify(pxLastShape.shape));
      pxActiveShape.dragMode = null;
      pxLastShape = null;
      setPixelTool(pxActiveShape.type || 'circle');
      updatePxActionBar();
      drawStage();
      return;
    }

    // Caso contrário, cria uma moldura articulada com 4 abas verdes e 4 azuis ao redor da área selecionada
    commitPxFloating();
    pxActiveShape = buildPxShape('rect', x, y, x + w, y + h);
    setPixelTool('rect');
    updatePxActionBar();
    drawStage();
    return;
  }

  // Caso 2: Clique direto em "Restaurar Abas" logo após "Fixar" (sem precisar usar Varinha ou Selecionar)
  if (!pxLastShape || !pxLastShape.shape) return;
  const targetBone = bones.find(x => x.id === pxLastShape.boneId) || bone;
  if (targetBone && targetBone.sprite?._editCanvas && pxLastShape.beforeCanvas) {
    const pCtx = targetBone.sprite._editCanvas.getContext('2d');
    pCtx.clearRect(0, 0, targetBone.sprite._editCanvas.width, targetBone.sprite._editCanvas.height);
    pCtx.drawImage(pxLastShape.beforeCanvas, 0, 0);
    syncEditCanvasToSprite(targetBone, true);
  }
  pxActiveShape = JSON.parse(JSON.stringify(pxLastShape.shape));
  pxActiveShape.dragMode = null;
  pxLastShape = null;
  setPixelTool(pxActiveShape.type || 'circle');
  updatePxActionBar();
  drawStage();
}

async function importPxCustomFont(e) {
  const file = e.target.files[0];
  if (!file) return;
  const name = 'PxFont_' + Date.now();
  const face = new FontFace(name, await file.arrayBuffer());
  await face.load();
  document.fonts.add(face);
  pxCustomFontName = name;

  const sel = document.getElementById('pxFontSelect');
  if (sel) {
    const opt = document.createElement('option');
    opt.value = name;
    opt.innerText = file.name.replace(/\.(ttf|otf|woff2?)$/i, '');
    sel.appendChild(opt);
    sel.value = name;
  }
  e.target.value = '';
  alert('Fonte importada com sucesso!');
}

window.addEventListener('DOMContentLoaded', initPixelToolsPanel);
