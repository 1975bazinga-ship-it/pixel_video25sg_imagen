// ==========================================
// FERRAMENTAS DE ESQUELETO E IK (ESTILO PE2027)
// ==========================================
let peIkEnabled = true;
let peRigidBones = new Set();
let peIkTargets = new Set(['l_hand', 'r_hand', 'l_foot', 'r_foot']);
let pendingLinkChildId = null;
let creatingBoneState = null;
let boneSkinRadiusMap = {}; // Guarda o raio de influência (5 a 120) por osso
let boneSkinOffsetMap = {}; // Guarda o deslocamento { x, y } do centro do círculo verde
let showSkinRadiusCircle = true;
let skinningDeformEnabled = true;

function toggleSkinRadiusVisibility(checked) {
  skinningDeformEnabled = checked;
  const box = document.getElementById('skinRadiusSliderBox');
  const lbl = document.getElementById('boneSkinRadiusLabel');
  if (box) box.style.display = checked ? 'flex' : 'none';
  if (lbl) lbl.style.opacity = checked ? '1' : '0.35';
  showSkinRadiusCircle = checked;
  drawStage();
}

function updateBoneSkinRadius(val) {
  const lbl = document.getElementById('boneSkinRadiusLabel');
  if (lbl) lbl.innerText = val >= 120 ? '100% (Tudo)' : val + 'px';
  if (selectedBoneId) {
    boneSkinRadiusMap[selectedBoneId] = val;
    showSkinRadiusCircle = true;
    drawStage();
  }
}

function nudgeSkinRadiusOffset(dx, dy) {
  if (!selectedBoneId) return;
  if (!boneSkinOffsetMap[selectedBoneId]) boneSkinOffsetMap[selectedBoneId] = { x: 0, y: 0 };
  boneSkinOffsetMap[selectedBoneId].x += dx;
  boneSkinOffsetMap[selectedBoneId].y += dy;
  showSkinRadiusCircle = true;
  drawStage();
}

function resetSkinRadiusOffset() {
  if (!selectedBoneId) return;
  boneSkinOffsetMap[selectedBoneId] = { x: 0, y: 0 };
  drawStage();
}

// ==========================================
// DEFORMAÇÃO ELÁSTICA DE MALHA (SKINNING)
// ==========================================
function buildRestPoseWorld() {
  const restBones = bones.map(b => {
    const restAnim = animations['Idle']?.keyframes?.[0]?.[b.id];
    return restAnim ? { ...b, ...restAnim } : { ...b };
  });
  return computeWorldTransforms(restBones);
}

function renderElasticSprite(targetCtx, bone, world, restWorld, isGhost) {
  const sp = bone.sprite;
  const drawable = sp._editCanvas || sp.img;
  if (!drawable || drawable.width === 0) return false;

  const sx = sp.scaleX ?? (sp.scale || 1);
  const sy = sp.scaleY ?? (sp.scale || 1);
  const iw = drawable.width * Math.abs(sx);
  const ih = drawable.height * Math.abs(sy);

  // Inclui o osso pai (pescoço/ombro), o próprio osso e seus filhos para dobrar pontas como a cabeça
  const parentBone = bones.find(b => b.id === bone.parentId && b.id !== 'root');
  const childBones = bones.filter(b => b.parentId === bone.id);
  const chainBones = [parentBone, bone, ...childBones].filter(Boolean);
  if (chainBones.length < 2) return false;

  const restWt = restWorld[bone.id];
  const curWt = world[bone.id];
  if (!restWt || !curWt) return false;

  const bufSize = 320;
  const half = bufSize / 2;
  const off = document.createElement('canvas');
  off.width = bufSize;
  off.height = bufSize;
  const oCtx = off.getContext('2d');

  // Desenha o sprite na posição de repouso (Rest Pose)
  oCtx.save();
  oCtx.translate(half, half);
  oCtx.rotate(((restWt.worldAngle + (sp.rot || 0)) * Math.PI) / 180);
  oCtx.translate(sp.offX || 0, sp.offY || 0);
  oCtx.scale(sx < 0 ? -1 : 1, sy < 0 ? -1 : 1);
  oCtx.drawImage(drawable, -iw / 2, -ih / 2, iw, ih);
  oCtx.restore();

  const srcData = oCtx.getImageData(0, 0, bufSize, bufSize).data;
  const outImg = oCtx.createImageData(bufSize, bufSize);
  const dstData = outImg.data;

  const maxR = boneSkinRadiusMap[bone.id] ?? 100;
  const radOff = boneSkinOffsetMap[bone.id] || { x: 0, y: 0 };

  const segs = chainBones.map(cb => {
    const rw = restWorld[cb.id];
    const cw = world[cb.id];
    const dAng = ((cw.worldAngle - rw.worldAngle) * Math.PI) / 180;
    return {
      isMain: cb.id === bone.id,
      ax: rw.startX - restWt.startX,
      ay: rw.startY - restWt.startY,
      bx: rw.endX - restWt.startX,
      by: rw.endY - restWt.startY,
      hasLen: cb.length > 0,
      curX: cw.startX - curWt.startX,
      curY: cw.startY - curWt.startY,
      cos: Math.cos(dAng),
      sin: Math.sin(dAng)
    };
  });

  const mainSeg = segs.find(s => s.isMain) || segs[0];

  const distToSeg = (px, py, s) => {
    if (!s.hasLen) return Math.hypot(px - s.ax, py - s.ay);
    const vx = s.bx - s.ax, vy = s.by - s.ay;
    const l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (py - s.ay) * vy) / l2));
    return Math.hypot(px - (s.ax + t * vx), py - (s.ay + t * vy));
  };

  for (let y = 0; y < bufSize; y++) {
    const py = y - half;
    for (let x = 0; x < bufSize; x++) {
      const idx = (y * bufSize + x) * 4;
      const alpha = srcData[idx + 3];
      if (alpha === 0) continue;

      const px = x - half;
      // Distância do pixel até o centro deslocável do Raio Skinning
      const distFromCircle = Math.hypot(px - radOff.x, py - radOff.y);

      let minDist = Infinity;
      const dists = new Array(segs.length);
      for (let i = 0; i < segs.length; i++) {
        const d = distToSeg(px, py, segs[i]);
        dists[i] = d;
        if (d < minDist) minDist = d;
      }

      // 1. Transformação Rígida (acompanha o osso principal 100% dentro do círculo verde)
      const rdx = px - mainSeg.ax, rdy = py - mainSeg.ay;
      const rigidX = mainSeg.curX + rdx * mainSeg.cos - rdy * mainSeg.sin;
      const rigidY = mainSeg.curY + rdx * mainSeg.sin + rdy * mainSeg.cos;

      // 2. Transformação Elástica (mistura com o osso pai/filhos fora do círculo verde)
      let totalW = 0, ox = 0, oy = 0;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const w = Math.exp(-(dists[i] - minDist) * 0.08);
        const dx = px - s.ax, dy = py - s.ay;
        totalW += w;
        ox += (s.curX + dx * s.cos - dy * s.sin) * w;
        oy += (s.curY + dx * s.sin + dy * s.cos) * w;
      }
      const bendX = totalW > 0 ? ox / totalW : rigidX;
      const bendY = totalW > 0 ? oy / totalW : rigidY;

      // Dentro do Raio Skinning = firme; Fora do Raio Skinning = dobra e estica elasticamente
      let blend = 0;
      if (maxR < 120 && distFromCircle > maxR * 0.45) {
        blend = Math.min(1, (distFromCircle - maxR * 0.45) / Math.max(12, maxR * 0.75));
      }

      const fx = rigidX + (bendX - rigidX) * blend;
      const fy = rigidY + (bendY - rigidY) * blend;

      const tx = Math.round(fx + half);
      const ty = Math.round(fy + half);
      if (tx >= 0 && tx < bufSize && ty >= 0 && ty < bufSize) {
        const dIdx = (ty * bufSize + tx) * 4;
        dstData[dIdx] = srcData[idx];
        dstData[dIdx + 1] = srcData[idx + 1];
        dstData[dIdx + 2] = srcData[idx + 2];
        dstData[dIdx + 3] = alpha;
        if (tx + 1 < bufSize && dstData[dIdx + 7] === 0) {
          dstData[dIdx + 4] = srcData[idx];
          dstData[dIdx + 5] = srcData[idx + 1];
          dstData[dIdx + 6] = srcData[idx + 2];
          dstData[dIdx + 7] = alpha;
        }
      }
    }
  }

  oCtx.putImageData(outImg, 0, 0);

  targetCtx.save();
  targetCtx.globalAlpha = isGhost ? 0.25 : (sp.opacity ?? 1);
  targetCtx.filter = `hue-rotate(${sp.hue || 0}deg) brightness(${sp.brightness || 100}%)`;
  targetCtx.drawImage(off, curWt.startX - half, curWt.startY - half);
  targetCtx.restore();
  return true;
}

function syncSkinRadiusSlider() {
  const half = bufSize / 2;
  const off = document.createElement('canvas');
  off.width = bufSize;
  off.height = bufSize;
  const oCtx = off.getContext('2d');

  // Desenha o sprite na posição de repouso (Rest Pose)
  oCtx.save();
  oCtx.translate(half, half);
  oCtx.rotate(((restWt.worldAngle + (sp.rot || 0)) * Math.PI) / 180);
  oCtx.translate(sp.offX || 0, sp.offY || 0);
  oCtx.scale(sx < 0 ? -1 : 1, sy < 0 ? -1 : 1);
  oCtx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
  oCtx.restore();

  const srcData = oCtx.getImageData(0, 0, bufSize, bufSize).data;
  const outImg = oCtx.createImageData(bufSize, bufSize);
  const dstData = outImg.data;

  const maxR = boneSkinRadiusMap[bone.id] ?? 100;

  // Pré-calcula transformações delta (Repouso -> Pose Atual) de cada osso da cadeia
  const segs = chainBones.map(cb => {
    const rw = restWorld[cb.id];
    const cw = world[cb.id];
    const dAng = ((cw.worldAngle - rw.worldAngle) * Math.PI) / 180;
    return {
      ax: rw.startX - restWt.startX,
      ay: rw.startY - restWt.startY,
      bx: rw.endX - restWt.startX,
      by: rw.endY - restWt.startY,
      hasLen: cb.length > 0,
      curX: cw.startX - curWt.startX,
      curY: cw.startY - curWt.startY,
      cos: Math.cos(dAng),
      sin: Math.sin(dAng)
    };
  });

  const distToSeg = (px, py, s) => {
    if (!s.hasLen) return Math.hypot(px - s.ax, py - s.ay);
    const vx = s.bx - s.ax, vy = s.by - s.ay;
    const l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (py - s.ay) * vy) / l2));
    return Math.hypot(px - (s.ax + t * vx), py - (s.ay + t * vy));
  };

  for (let y = 0; y < bufSize; y++) {
    const py = y - half;
    for (let x = 0; x < bufSize; x++) {
      const idx = (y * bufSize + x) * 4;
      const alpha = srcData[idx + 3];
      if (alpha === 0) continue;

      const px = x - half;
      let minDist = Infinity;
      const dists = new Array(segs.length);

      for (let i = 0; i < segs.length; i++) {
        const d = distToSeg(px, py, segs[i]);
        dists[i] = d;
        if (d < minDist) minDist = d;
      }

      let fx = px, fy = py;
      if (maxR >= 100 || minDist < maxR) {
        let totalW = 0, ox = 0, oy = 0;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          const w = Math.exp(-(dists[i] - minDist) * 0.14);
          const dx = px - s.ax, dy = py - s.ay;
          totalW += w;
          ox += (s.curX + dx * s.cos - dy * s.sin) * w;
          oy += (s.curY + dx * s.sin + dy * s.cos) * w;
        }
        if (totalW > 0) { fx = ox / totalW; fy = oy / totalW; }

        if (maxR < 100) {
          const falloff = Math.cos((minDist / maxR) * (Math.PI / 2));
          fx = px + (fx - px) * falloff;
          fy = py + (fy - py) * falloff;
        }
      }

      const tx = Math.round(fx + half);
      const ty = Math.round(fy + half);
      if (tx >= 0 && tx < bufSize && ty >= 0 && ty < bufSize) {
        const dIdx = (ty * bufSize + tx) * 4;
        dstData[dIdx] = srcData[idx];
        dstData[dIdx + 1] = srcData[idx + 1];
        dstData[dIdx + 2] = srcData[idx + 2];
        dstData[dIdx + 3] = alpha;
        // Preenche micro-fendas na dobra
        if (tx + 1 < bufSize && dstData[dIdx + 7] === 0) {
          dstData[dIdx + 4] = srcData[idx];
          dstData[dIdx + 5] = srcData[idx + 1];
          dstData[dIdx + 6] = srcData[idx + 2];
          dstData[dIdx + 7] = alpha;
        }
      }
    }
  }

  oCtx.putImageData(outImg, 0, 0);

  targetCtx.save();
  targetCtx.globalAlpha = isGhost ? 0.25 : (sp.opacity ?? 1);
  targetCtx.filter = `hue-rotate(${sp.hue || 0}deg) brightness(${sp.brightness || 100}%)`;
  targetCtx.drawImage(off, curWt.startX - half, curWt.startY - half);
  targetCtx.restore();
  return true;
}

function syncSkinRadiusSlider() {
  const sld = document.getElementById('boneSkinRadiusSlider');
  const lbl = document.getElementById('boneSkinRadiusLabel');
  if (!sld || !lbl) return;
  const val = (selectedBoneId && boneSkinRadiusMap[selectedBoneId] !== undefined)
    ? boneSkinRadiusMap[selectedBoneId]
    : 55;
  sld.value = val;
  lbl.innerText = val >= 120 ? '100% (Tudo)' : val + 'px';
}

function setRigMode(mode) {
  if (typeof pxTool !== 'undefined' && pxTool !== null) {
    if (typeof commitPxFloating === 'function') commitPxFloating();
    pxTool = null;
    document.querySelectorAll('.px-tool-btn').forEach(b => b.classList.remove('active'));
  }
  pendingLinkChildId = null;
  setTool(mode);
  updateRigStatusBanner();
}

function togglePeIk(checked) {
  peIkEnabled = checked;
  updateRigStatusBanner();
}

function togglePeRigid(checked) {
  if (!selectedBoneId) return;
  if (checked) peRigidBones.add(selectedBoneId);
  else peRigidBones.delete(selectedBoneId);
  activeSliderBoneId = null;
  const container = document.getElementById('peRigSlidersList');
  if (container) container.innerHTML = '';
  renderRigSlidersPanel();
}

function updateRigStatusBanner() {
  const el = document.getElementById('peRigStatus');
  if (!el) return;
  if (currentTool === 'createbone') {
    el.innerHTML = '<b>[Criar Osso]:</b> Clique e arraste no palco para puxar um osso filho (<b>Ctrl+Arrastar</b> cria raiz).';
  } else if (currentTool === 'linkbone') {
    el.innerHTML = pendingLinkChildId
      ? `Osso <b>${pendingLinkChildId}</b> selecionado. Agora clique no <b>osso Pai</b>!`
      : '<b>[Ligar Osso]:</b> Clique primeiro no osso <b>Filho</b> e depois no novo <b>Pai</b>.';
  } else if (currentTool === 'ikpull') {
    el.innerHTML = peIkEnabled
      ? '<b>[Puxar IK Ativo]:</b> Arraste maos, pes ou alvos vermelhos para dobrar toda a cadeia!'
      : '<b>[Mover Abas]:</b> Arraste qualquer junta para girar individualmente.';
  }
}

// 1. SOLUCIONADOR DE CINEMÁTICA INVERSA (IK MULTI-OSSO)
function solvePe2027IK(targetBoneId, targetX, targetY) {
  const effector = bones.find(b => b.id === targetBoneId);
  if (!effector) return;

  // Começa no osso pai (antebraço/canela) para que o alvo vermelho seja o ponto puxado sem girar sozinho
  const chain = [];
  let curr = bones.find(b => b.id === effector.parentId);
  while (curr && curr.id !== 'root' && curr.id !== 'pelvis' && curr.id !== 'torso' && chain.length < 2) {
    if (!peRigidBones.has(curr.id)) chain.unshift(curr);
    curr = bones.find(b => b.id === curr.parentId);
  }
  if (chain.length === 0) return;

  for (let iter = 0; iter < 8; iter++) {
    for (let i = chain.length - 1; i >= 0; i--) {
      const joint = chain[i];
      const world = computeWorldTransforms(bones);
      const jw = world[joint.id];
      const ew = world[effector.id];
      if (!jw || !ew) continue;

      const tipX = ew.startX;
      const tipY = ew.startY;
      if (Math.hypot(tipX - jw.startX, tipY - jw.startY) < 1) continue;
      if (Math.hypot(targetX - tipX, targetY - tipY) < 1.5) return;

      const curAng = Math.atan2(tipY - jw.startY, tipX - jw.startX);
      const desAng = Math.atan2(targetY - jw.startY, targetX - jw.startX);
      let delta = ((desAng - curAng) * 180) / Math.PI;

      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      delta = Math.max(-25, Math.min(25, delta * 0.5));

      joint.angle = Math.round((joint.angle + delta) * 10) / 10;
    }
  }
}

// 2. CLIQUE E ARRASTE DAS NOVAS FERRAMENTAS NO PALCO
function handlePe2027MouseDown(pt, e) {
  const world = computeWorldTransforms(bones);

  // Ferramenta: CRIAR OSSO (O)
  if (currentTool === 'createbone') {
    let parentBone = null;
    if (!e.ctrlKey) {
      let minDist = 20 / viewZoom;
      bones.forEach(b => {
        const wt = world[b.id];
        const d = Math.hypot(pt.x - wt.endX, pt.y - wt.endY);
        if (d < minDist) { minDist = d; parentBone = b; }
      });
      if (!parentBone) parentBone = bones.find(b => b.id === selectedBoneId) || bones[0];
    }

    const newId = 'bone_' + Date.now();
    const startX = parentBone ? world[parentBone.id].endX : pt.x;
    const startY = parentBone ? world[parentBone.id].endY : pt.y;

    const newBone = {
      id: newId,
      name: 'osso_' + bones.length,
      parentId: parentBone ? parentBone.id : null,
      x: parentBone ? 0 : Math.round(pt.x),
      y: parentBone ? 0 : Math.round(pt.y),
      angle: 0,
      length: 10,
      sprite: null
    };
    bones.push(newBone);
    selectedBoneId = newId;
    creatingBoneState = { bone: newBone, startX, startY, parentWorldAngle: parentBone ? world[parentBone.id].worldAngle : 0 };
    renderOutline();
    renderRigSlidersPanel();
    drawStage();
    return true;
  }

  // Ferramenta: LIGAR OSSO (K)
  if (currentTool === 'linkbone') {
    let clicked = null;
    let minDist = 20 / viewZoom;
    bones.forEach(b => {
      const wt = world[b.id];
      const d = Math.hypot(pt.x - wt.startX, pt.y - wt.startY);
      if (d < minDist) { minDist = d; clicked = b; }
    });
    if (!clicked) return true;

    if (!pendingLinkChildId) {
      pendingLinkChildId = clicked.id;
      selectedBoneId = clicked.id;
    } else if (pendingLinkChildId !== clicked.id) {
      const child = bones.find(b => b.id === pendingLinkChildId);
      if (child && child.id !== 'root') {
        child.parentId = clicked.id;
        child.x = 0;
        child.y = 0;
      }
      pendingLinkChildId = null;
      renderOutline();
      renderRigSlidersPanel();
    }
    updateRigStatusBanner();
    drawStage();
    return true;
  }

  // Ferramenta: MOVER / PUXAR ABAS (J) -> seleciona a junta mais próxima e ativa o arraste IK
  if (currentTool === 'ikpull') {
    let closest = null;
    let minDist = 22 / viewZoom;
    bones.forEach(b => {
      const wt = world[b.id];
      const d = Math.hypot(pt.x - wt.startX, pt.y - wt.startY);
      if (d < minDist) { minDist = d; closest = b; }
    });
    if (closest) {
      selectedBoneId = closest.id;
      isDragging = true;
      dragStart = pt;
      initialBoneState = { ...closest, world: { ...world[closest.id] } };
      renderOutline();
      updateInspector();
      drawStage();
      return true;
    }
  }

  return false;
}

function handlePe2027MouseMove(pt) {
  if (creatingBoneState) {
    const { bone, startX, startY, parentWorldAngle } = creatingBoneState;
    const len = Math.max(8, Math.round(Math.hypot(pt.x - startX, pt.y - startY)));
    const worldDeg = (Math.atan2(pt.y - startY, pt.x - startX) * 180) / Math.PI;
    bone.length = len;
    bone.angle = Math.round(worldDeg - parentWorldAngle);
    if (autoKey) addKeyframeAt(currentFrame);
    updateInspector();
    renderRigSlidersPanel();
    drawStage();
    return true;
  }

  if (isDragging && currentTool === 'ikpull' && selectedBoneId) {
    const bone = bones.find(b => b.id === selectedBoneId);
    if (!bone) return true;

    if (bone.id === 'root') {
      bone.x = Math.round(initialBoneState.x + (pt.x - dragStart.x));
      bone.y = Math.round(initialBoneState.y + (pt.y - dragStart.y));
    } else if (peIkEnabled && !peRigidBones.has(bone.id) && (peIkTargets.has(bone.id) || bone.parentId !== 'root')) {
      solvePe2027IK(bone.id, pt.x, pt.y);
    } else {
      const sx = initialBoneState.world.startX;
      const sy = initialBoneState.world.startY;
      const delta = ((Math.atan2(pt.y - sy, pt.x - sx) - Math.atan2(dragStart.y - sy, dragStart.x - sx)) * 180) / Math.PI;
      bone.angle = Math.round(initialBoneState.angle + delta);
    }

    if (autoKey) addKeyframeAt(currentFrame);
    updateInspector();
    renderRigSlidersPanel();
    drawStage();
    drawRuler();
    return true;
  }

  return false;
}

function handlePe2027MouseUp() {
  if (creatingBoneState) {
    creatingBoneState = null;
    if (autoKey) addKeyframeAt(currentFrame);
    drawRuler();
  }
}

// 3. DESENHO DOS ALVOS IK VERMELHOS (🔴) SOBRE O ESQUELETO
function drawPe2027IkMarkers(ctx, world) {
  if (showSkinRadiusCircle && selectedBoneId && world[selectedBoneId]) {
    const radVal = boneSkinRadiusMap[selectedBoneId] ?? 55;
    const sw = world[selectedBoneId];
    const off = boneSkinOffsetMap[selectedBoneId] || { x: 0, y: 0 };
    const cx = sw.startX + off.x;
    const cy = sw.startY + off.y;

    ctx.save();
    ctx.strokeStyle = 'rgba(46, 204, 113, 0.9)';
    ctx.fillStyle = 'rgba(46, 204, 113, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radVal, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  bones.forEach(b => {
    const wt = world[b.id];
    if (!wt) return;
    if (peIkTargets.has(b.id)) {
      ctx.fillStyle = '#e74c3c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fillRect(wt.startX - 5, wt.startY - 5, 10, 10);
      ctx.strokeRect(wt.startX - 5, wt.startY - 5, 10, 10);
    }
    if (pendingLinkChildId === b.id) {
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wt.startX, wt.startY, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

// 4. PAINEL "3. MOVER ABAS" (SLIDERS LEVES SEM RECRIAR DURANTE O ARRASTE)
let activeSliderBoneId = null;

function renderRigSlidersPanel() {
  const container = document.getElementById('peRigSlidersList');
  if (!container) return;

  const rigidChk = document.getElementById('peRigidCheck');
  if (rigidChk) rigidChk.checked = peRigidBones.has(selectedBoneId);

  const visibleBones = bones.filter(b => b.id !== 'root');

  // Se o usu�rio j� est� arrastando um slider, apenas atualiza textos e valores sem destruir o DOM
  if (activeSliderBoneId || container.children.length === visibleBones.length) {
    visibleBones.forEach(b => {
      const sld = document.getElementById(`sld_ang_${b.id}`);
      const lbl = document.getElementById(`lbl_ang_${b.id}`);
      if (sld && activeSliderBoneId !== b.id) {
        sld.value = Math.max(-180, Math.min(180, Math.round(b.angle)));
        sld.disabled = false;
      }
      if (lbl) lbl.innerText = `${Math.round(b.angle)}�`;
    });
    if (activeSliderBoneId) return;
  }

  container.innerHTML = '';
  visibleBones.forEach(b => {
    const isSel = b.id === selectedBoneId;
    const isIk = peIkTargets.has(b.id);
    const isRigid = peRigidBones.has(b.id);

    const card = document.createElement('div');
    card.style.cssText = `background:#1a1a1a; border:1px solid ${isSel ? '#f39c12' : '#2e2e2e'}; border-left:3px solid ${isIk ? '#e74c3c' : '#2ecc71'}; border-radius:4px; padding:5px 6px; display:flex; flex-direction:column; gap:4px;`;

    const top = document.createElement('div');
    top.style.cssText = 'display:flex; justify-content:space-between; align-items:center; font-size:10px;';
    top.innerHTML = `
      <span style="cursor:pointer; font-weight:bold; color:${isSel ? '#f39c12' : '#ccc'}" onclick="selectedBoneId='${b.id}'; renderOutline(); updateInspector(); drawStage();">
        ${b.name} ${isRigid ? '[R�gida]' : ''}
      </span>
      <div style="display:flex; align-items:center; gap:3px;">
        <button onclick="toggleIkTargetBone('${b.id}')" title="Alvo IK Vermelho" style="background:${isIk ? '#5c2323' : '#2a2a2a'}; border:1px solid #444; color:#fff; padding:0 4px; border-radius:2px; cursor:pointer; font-size:9px;">IK</button>
        <span id="lbl_ang_${b.id}" style="font-family:monospace; min-width:30px; text-align:right; color:#aaa;">${Math.round(b.angle)}�</span>
        <button onclick="mirrorSingleBone('${b.id}')" title="Inverter Angulo" style="background:#2a2a2a; border:1px solid #444; color:#ccc; padding:0 4px; border-radius:2px; cursor:pointer; font-size:9px;">Inv</button>
        <button onclick="resetSingleBone('${b.id}')" title="Zerar (0 graus)" style="background:#2a2a2a; border:1px solid #444; color:#ccc; padding:0 4px; border-radius:2px; cursor:pointer; font-size:9px;">0</button>
      </div>
    `;

    const slider = document.createElement('input');
    slider.id = `sld_ang_${b.id}`;
    slider.type = 'range';
    slider.min = '-180';
    slider.max = '180';
    slider.step = '1';
    slider.value = Math.max(-180, Math.min(180, Math.round(b.angle)));
    slider.style.cssText = 'width:100%; height:14px; accent-color:#2ecc71; cursor:ew-resize; margin:2px 0; touch-action:none;';

    slider.onpointerdown = e => {
      e.stopPropagation();
      activeSliderBoneId = b.id;
      selectedBoneId = b.id;
    };
    slider.oninput = e => {
      e.stopPropagation();
      b.angle = parseFloat(e.target.value);
      const lbl = document.getElementById(`lbl_ang_${b.id}`);
      if (lbl) lbl.innerText = `${Math.round(b.angle)}�`;
      if (autoKey) addKeyframeAt(currentFrame);
      if (selectedBoneId === b.id) document.getElementById('inspAngle').value = b.angle;
      drawStage();
      drawRuler();
    };
    slider.onchange = () => {
      activeSliderBoneId = null;
      if (typeof pushHistory === 'function') pushHistory();
      renderOutline();
      renderRigSlidersPanel();
    };

    card.appendChild(top);
    card.appendChild(slider);
    container.appendChild(card);
  });
}

function toggleIkTargetBone(id) {
  if (peIkTargets.has(id)) peIkTargets.delete(id);
  else peIkTargets.add(id);
  renderRigSlidersPanel();
  drawStage();
}

function mirrorSingleBone(id) {
  const b = bones.find(x => x.id === id);
  if (!b) return;
  b.angle = -b.angle;
  if (autoKey) addKeyframeAt(currentFrame);
  updateInspector();
  renderRigSlidersPanel();
  drawStage();
}

function resetSingleBone(id) {
  const b = bones.find(x => x.id === id);
  if (!b) return;
  b.angle = 0;
  if (autoKey) addKeyframeAt(currentFrame);
  updateInspector();
  renderRigSlidersPanel();
  drawStage();
}

// 5. GERADOR DE QUADROS INTERMEDIÁRIOS (🎞 TWEEN) ENTRE KEYFRAMES
function generateAbTweenFrames() {
  const kfs = animations[currentAnimName].keyframes;
  const keys = Object.keys(kfs).map(Number).sort((a, b) => a - b);
  if (keys.length < 2) {
    alert('Crie pelo menos 2 keyframes na timeline (ex: Frame 0 e Frame 15) antes de gerar o Tween!');
    return;
  }

  const nextKey = keys.find(k => k > currentFrame) ?? keys[keys.length - 1];
  const prevKey = [...keys].reverse().find(k => k < nextKey) ?? keys[0];
  if (prevKey === nextKey) return;

  const stepStr = prompt(`Gravar quadros intermediários (Tween) a cada quantos frames entre o Frame ${prevKey} e o Frame ${nextKey}?`, '2');
  const step = Math.max(1, parseInt(stepStr) || 2);

  for (let f = prevKey + step; f < nextKey; f += step) {
    kfs[f] = getInterpolatedPose(f);
  }
  drawRuler();
}
