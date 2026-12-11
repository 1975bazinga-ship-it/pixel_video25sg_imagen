// ==========================================
// FERRAMENTAS DE ESQUELETO E IK (ESTILO PE2027)
// ==========================================
let peIkEnabled = true;
let peRigidBones = new Set();
let peIkTargets = new Set(['l_hand', 'r_hand', 'l_foot', 'r_foot']);
let pendingLinkChildId = null;
let creatingBoneState = null;

function setRigMode(mode) {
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

// 1. SOLUCIONADOR DE CINEM√ÅTICA INVERSA (IK MULTI-OSSO)
function solvePe2027IK(targetBoneId, targetX, targetY) {
  // Monta a cadeia de at√© 3 ossos acima do osso arrastado (ex: m√£o -> antebra√ßo -> bra√ßo)
  const chain = [];
  let curr = bones.find(b => b.id === targetBoneId);
  while (curr && curr.id !== 'root' && chain.length < 4) {
    if (!peRigidBones.has(curr.id)) chain.unshift(curr);
    curr = bones.find(b => b.id === curr.parentId);
  }
  if (chain.length === 0) return;

  const endBone = chain[chain.length - 1];

  // 10 itera√ß√µes CCD suaves para alinhar a ponta ao cursor do mouse
  for (let iter = 0; iter < 10; iter++) {
    for (let i = chain.length - 1; i >= 0; i--) {
      const joint = chain[i];
      const world = computeWorldTransforms(bones);
      const jw = world[joint.id];
      const ew = world[endBone.id];
      if (!jw || !ew) continue;

      const tipX = (endBone.id === targetBoneId && endBone.length < 25) ? ew.startX : ew.endX;
      const tipY = (endBone.id === targetBoneId && endBone.length < 25) ? ew.startY : ew.endY;

      const curAng = Math.atan2(tipY - jw.startY, tipX - jw.startX);
      const desAng = Math.atan2(targetY - jw.startY, targetX - jw.startX);
      let delta = ((desAng - curAng) * 180) / Math.PI;

      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;

      joint.angle = Math.round((joint.angle + delta * 0.65) * 10) / 10;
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

// 3. DESENHO DOS ALVOS IK VERMELHOS (üî¥) SOBRE O ESQUELETO
function drawPe2027IkMarkers(ctx, world) {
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

  // Se o usu·rio j· est· arrastando um slider, apenas atualiza textos e valores sem destruir o DOM
  if (activeSliderBoneId || container.children.length === visibleBones.length) {
    visibleBones.forEach(b => {
      const sld = document.getElementById(`sld_ang_${b.id}`);
      const lbl = document.getElementById(`lbl_ang_${b.id}`);
      if (sld && activeSliderBoneId !== b.id) {
        sld.value = Math.max(-180, Math.min(180, Math.round(b.angle)));
        sld.disabled = false;
      }
      if (lbl) lbl.innerText = `${Math.round(b.angle)}∞`;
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
        ${b.name} ${isRigid ? '[RÌgida]' : ''}
      </span>
      <div style="display:flex; align-items:center; gap:3px;">
        <button onclick="toggleIkTargetBone('${b.id}')" title="Alvo IK Vermelho" style="background:${isIk ? '#5c2323' : '#2a2a2a'}; border:1px solid #444; color:#fff; padding:0 4px; border-radius:2px; cursor:pointer; font-size:9px;">IK</button>
        <span id="lbl_ang_${b.id}" style="font-family:monospace; min-width:30px; text-align:right; color:#aaa;">${Math.round(b.angle)}∞</span>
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
      if (lbl) lbl.innerText = `${Math.round(b.angle)}∞`;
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

// 5. GERADOR DE QUADROS INTERMEDI√ÅRIOS (üéû TWEEN) ENTRE KEYFRAMES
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

  const stepStr = prompt(`Gravar quadros intermedi√°rios (Tween) a cada quantos frames entre o Frame ${prevKey} e o Frame ${nextKey}?`, '2');
  const step = Math.max(1, parseInt(stepStr) || 2);

  for (let f = prevKey + step; f < nextKey; f += step) {
    kfs[f] = getInterpolatedPose(f);
  }
  drawRuler();
}
