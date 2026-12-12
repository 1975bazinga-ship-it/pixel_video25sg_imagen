// ==========================================
// PACOTE COMPLETO DE ANIMAÇÕES HUMANAS
// ==========================================
function loadHumanAnimations() {
  const basePose = capturePoseSnapshot();
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  // 1. IDLE (Respiração - 60 frames)
  const idle0 = clone(basePose);
  const idle30 = clone(basePose);
  idle30['torso'].angle = 4;
  idle30['head'].angle = -5;
  idle30['l_uarm'].angle = 148;
  idle30['r_uarm'].angle = -148;
  idle30['root'].y = 54;

  animations['Idle'] = {
    totalFrames: 60,
    keyframes: { 0: idle0, 30: idle30, 60: clone(idle0) }
  };

  // 2. WALK (Caminhada natural - 40 frames)
  const walk0 = clone(basePose); // Passo esquerdo
  walk0['root'].y = 52;
  walk0['torso'].angle = 5;
  walk0['l_uleg'].angle = 65;  walk0['l_lleg'].angle = 12;
  walk0['r_uleg'].angle = 115; walk0['r_lleg'].angle = 18;
  walk0['l_uarm'].angle = -155; walk0['l_larm'].angle = -20;
  walk0['r_uarm'].angle = 140;  walk0['r_larm'].angle = -25;

  const walk10 = clone(basePose); // Passagem meio
  walk10['root'].y = 48;
  walk10['torso'].angle = 3;
  walk10['l_uleg'].angle = 92;  walk10['l_lleg'].angle = 5;
  walk10['r_uleg'].angle = 75;  walk10['r_lleg'].angle = 45;

  const walk20 = clone(basePose); // Passo direito
  walk20['root'].y = 52;
  walk20['torso'].angle = 5;
  walk20['r_uleg'].angle = 65;  walk20['r_lleg'].angle = 12;
  walk20['l_uleg'].angle = 115; walk20['l_lleg'].angle = 18;
  walk20['r_uarm'].angle = -155; walk20['r_larm'].angle = -20;
  walk20['l_uarm'].angle = 140;  walk20['l_larm'].angle = -25;

  const walk30 = clone(walk10);
  walk30['r_uleg'].angle = 92;  walk30['r_lleg'].angle = 5;
  walk30['l_uleg'].angle = 75;  walk30['l_lleg'].angle = 45;

  animations['Walk'] = {
    totalFrames: 40,
    keyframes: { 0: walk0, 10: walk10, 20: walk20, 30: walk30, 40: clone(walk0) }
  };

  // 3. RUN (Corrida rápida - 32 frames)
  const run0 = clone(basePose);
  run0['root'].y = 46;
  run0['torso'].angle = 14;
  run0['head'].angle = -10;
  run0['l_uleg'].angle = 45;  run0['l_lleg'].angle = 35;
  run0['r_uleg'].angle = 135; run0['r_lleg'].angle = 55;
  run0['l_uarm'].angle = -135; run0['l_larm'].angle = -50;
  run0['r_uarm'].angle = 135;  run0['r_larm'].angle = -45;

  const run8 = clone(basePose);
  run8['root'].y = 38;
  run8['torso'].angle = 16;
  run8['head'].angle = -12;
  run8['l_uleg'].angle = 85;  run8['l_lleg'].angle = 65;
  run8['r_uleg'].angle = 95;  run8['r_lleg'].angle = 20;
  run8['l_uarm'].angle = 175; run8['l_larm'].angle = -35;
  run8['r_uarm'].angle = -175; run8['r_larm'].angle = -35;

  const run16 = clone(basePose);
  run16['root'].y = 46;
  run16['torso'].angle = 14;
  run16['head'].angle = -10;
  run16['r_uleg'].angle = 45;  run16['r_lleg'].angle = 35;
  run16['l_uleg'].angle = 135; run16['l_lleg'].angle = 55;
  run16['r_uarm'].angle = -135; run16['r_larm'].angle = -50;
  run16['l_uarm'].angle = 135;  run16['l_larm'].angle = -45;

  const run24 = clone(run8);
  run24['l_uleg'].angle = 95;  run24['l_lleg'].angle = 20;
  run24['r_uleg'].angle = 85;  run24['r_lleg'].angle = 65;

  animations['Run'] = {
    totalFrames: 32,
    keyframes: { 0: run0, 8: run8, 16: run16, 24: run24, 32: clone(run0) }
  };

  // 4. JUMP (Agachar -> Impulso -> Ar -> Aterrissagem - 36 frames)
  const jump0 = clone(basePose);

  const jump6 = clone(basePose); // Agacha para pegar impulso
  jump6['root'].y = 75;
  jump6['torso'].angle = 18;
  jump6['head'].angle = -12;
  jump6['l_uleg'].angle = 45;  jump6['l_lleg'].angle = 85; jump6['l_foot'].angle = -115;
  jump6['r_uleg'].angle = 50;  jump6['r_lleg'].angle = 80; jump6['r_foot'].angle = -115;
  jump6['l_uarm'].angle = 120; jump6['r_uarm'].angle = -120;

  const jump16 = clone(basePose); // Ponto mais alto no ar
  jump16['root'].y = -25;
  jump16['torso'].angle = -6;
  jump16['head'].angle = 8;
  jump16['l_uleg'].angle = 55;  jump16['l_lleg'].angle = 60;
  jump16['r_uleg'].angle = 105; jump16['r_lleg'].angle = 40;
  jump16['l_uarm'].angle = 45;  jump16['l_larm'].angle = -30;
  jump16['r_uarm'].angle = -45; jump16['r_larm'].angle = -30;

  const jump28 = clone(jump6); // Impacto ao tocar o chão
  jump28['root'].y = 70;

  animations['Jump'] = {
    totalFrames: 36,
    keyframes: { 0: jump0, 6: jump6, 16: jump16, 28: jump28, 36: clone(jump0) }
  };

  // 5. ATTACK (Golpe de espada - 24 frames)
  const atk0 = clone(basePose);
  const atk6 = clone(basePose);
  atk6['torso'].angle = -12;
  atk6['head'].angle = 8;
  atk6['r_uarm'].angle = -65;
  atk6['r_larm'].angle = -45;
  atk6['r_hand'].angle = -25;
  atk6['l_uarm'].angle = 130;

  const atk12 = clone(basePose);
  atk12['root'].y = 53;
  atk12['torso'].angle = 18;
  atk12['head'].angle = -12;
  atk12['r_uarm'].angle = 65;
  atk12['r_larm'].angle = -10;
  atk12['r_hand'].angle = 25;
  atk12['l_uarm'].angle = 175;
  atk12['l_uleg'].angle = 75;
  atk12['r_uleg'].angle = 110;

  animations['Attack'] = {
    totalFrames: 24,
    keyframes: { 0: atk0, 6: atk6, 12: atk12, 16: atk12, 24: clone(atk0) }
  };

  // 6. HURT (Recuo de dano - 20 frames)
  const hurt0 = clone(basePose);
  const hurt6 = clone(basePose);
  hurt6['root'].x = -12;
  hurt6['root'].y = 55;
  hurt6['torso'].angle = -22;
  hurt6['head'].angle = -18;
  hurt6['l_uarm'].angle = 110;
  hurt6['r_uarm'].angle = -110;
  hurt6['l_uleg'].angle = 80;
  hurt6['r_uleg'].angle = 105;

  animations['Hurt'] = {
    totalFrames: 20,
    keyframes: { 0: hurt0, 6: hurt6, 12: hurt6, 20: clone(hurt0) }
  };

  // 7. DEATH (Queda e derrota no chão - 35 frames)
  const death0 = clone(basePose);
  const death12 = clone(hurt6); // Cambaleia para trás
  death12['torso'].angle = -35;

  const death25 = clone(basePose); // Cai de costas no chão
  death25['root'].x = -25;
  death25['root'].y = 145;
  death25['pelvis'].angle = -175;
  death25['torso'].angle = -5;
  death25['head'].angle = 10;
  death25['l_uleg'].angle = 175; death25['l_lleg'].angle = 15;
  death25['r_uleg'].angle = 165; death25['r_lleg'].angle = 25;
  death25['l_uarm'].angle = 160; death25['r_uarm'].angle = -20;

  animations['Death'] = {
    totalFrames: 35,
    keyframes: { 0: death0, 12: death12, 25: death25, 35: clone(death25) }
  };
}

// ==========================================
// CONTROLE DO MODAL DE AJUDA E ATALHOS
// ==========================================
function toggleHelpModal(forceState) {
  const modal = document.getElementById('helpModal');
  if (!modal) return;
  const isVisible = modal.style.display === 'flex';
  const nextState = typeof forceState === 'boolean' ? forceState : !isVisible;
  modal.style.display = nextState ? 'flex' : 'none';
}

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const key = e.key.toLowerCase();
    if (e.ctrlKey && key === 'z') { e.preventDefault(); undoAction(); return; }
  if (e.ctrlKey && key === 'y') { e.preventDefault(); redoAction(); return; }
  if (e.key === 'Enter' && typeof commitPxFloating === 'function') { commitPxFloating(); return; }
  
  if (e.key === 'Escape') toggleHelpModal(false);
  else if (key === 'h') toggleHelpModal();
  else if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (key === 'r') setTool('rotate');
  else if (key === 'm') setTool('move');
  else if (key === 's') setTool('length');
  else if (key === 'delete' || key === 'backspace') deleteKeyframe();
  else if (key === 'o') setRigMode('createbone');
  else if (key === 'k') setRigMode('linkbone');
  else if (key === 'j') setRigMode('ikpull');
  else if (key === 'b') toggleBonesVisibility();
  else if (e.key === 'ArrowRight') { e.preventDefault(); seekFrame(currentFrame + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); seekFrame(currentFrame - 1); }
  else if (key === 'p' && typeof activateDrawOnBoneMode === 'function') activateDrawOnBoneMode();
});