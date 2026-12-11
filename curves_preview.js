// ==========================================
// 1. CURVAS DE VELOCIDADE (BEZIER CUBIC)
// ==========================================
let curvePoints = { p1x: 0.42, p1y: 0.0, p2x: 0.58, p2y: 1.0 }; // Padrão Ease-In-Out
let draggingCurveHandle = null;

function evaluateCubicBezier(t, p1x, p1y, p2x, p2y) {
  // Resolve t -> x usando Newton-Raphson simples e retorna y
  let u = t;
  for (let i = 0; i < 6; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * p1x + 3 * (1 - u) * u * u * p2x + u * u * u - t;
    const dx = 3 * (1 - u) * (1 - u) * p1x + 6 * (1 - u) * u * (p2x - p1x) + 3 * u * u * (1 - p2x);
    if (Math.abs(dx) < 1e-5) break;
    u -= x / dx;
    u = Math.max(0, Math.min(1, u));
  }
  return 3 * (1 - u) * (1 - u) * u * p1y + 3 * (1 - u) * u * u * p2y + u * u * u;
}

function setCurvePreset(type) {
  if (type === 'linear') curvePoints = { p1x: 0.0, p1y: 0.0, p2x: 1.0, p2y: 1.0 };
  else if (type === 'easeIn') curvePoints = { p1x: 0.42, p1y: 0.0, p2x: 1.0, p2y: 1.0 };
  else if (type === 'easeOut') curvePoints = { p1x: 0.0, p1y: 0.0, p2x: 0.58, p2y: 1.0 };
  else if (type === 'easeInOut') curvePoints = { p1x: 0.42, p1y: 0.0, p2x: 0.58, p2y: 1.0 };
  else if (type === 'bounce') curvePoints = { p1x: 0.34, p1y: 1.56, p2x: 0.64, p2y: 1.0 };
  drawCurveEditor();
  seekFrame(currentFrame);
}

function drawCurveEditor() {
  const canvas = document.getElementById('curveCanvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const pad = 16;
  const gw = w - pad * 2;
  const gh = h - pad * 2;

  c.clearRect(0, 0, w, h);

  // Fundo e Grade
  c.fillStyle = '#141414';
  c.fillRect(pad, pad, gw, gh);
  c.strokeStyle = '#2a2a2a';
  c.lineWidth = 1;
  c.strokeRect(pad, pad, gw, gh);

  // Linha diagonal de referência (Linear)
  c.strokeStyle = '#2c2c2c';
  c.setLineDash([3, 3]);
  c.beginPath();
  c.moveTo(pad, pad + gh);
  c.lineTo(pad + gw, pad);
  c.stroke();
  c.setLineDash([]);

  const toX = (nx) => pad + nx * gw;
  const toY = (ny) => pad + gh - ny * gh;

  const p1X = toX(curvePoints.p1x), p1Y = toY(curvePoints.p1y);
  const p2X = toX(curvePoints.p2x), p2Y = toY(curvePoints.p2y);

  // Linhas das alças Bezier
  c.strokeStyle = '#666';
  c.beginPath();
  c.moveTo(pad, pad + gh); c.lineTo(p1X, p1Y);
  c.moveTo(pad + gw, pad); c.lineTo(p2X, p2Y);
  c.stroke();

  // Curva Bezier Laranja
  c.strokeStyle = '#f39c12';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(pad, pad + gh);
  c.bezierCurveTo(p1X, p1Y, p2X, p2Y, pad + gw, pad);
  c.stroke();

  // Alças interativas (P1 e P2)
  [{ x: p1X, y: p1Y, col: '#2ecc71' }, { x: p2X, y: p2Y, col: '#3498db' }].forEach(pt => {
    c.fillStyle = pt.col;
    c.beginPath();
    c.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 1;
    c.stroke();
  });
}

function initCurveCanvasEvents() {
  const canvas = document.getElementById('curveCanvas');
  if (!canvas) return;
  const pad = 16;

  canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const gw = canvas.width - pad * 2;
    const gh = canvas.height - pad * 2;

    const p1X = pad + curvePoints.p1x * gw, p1Y = pad + gh - curvePoints.p1y * gh;
    const p2X = pad + curvePoints.p2x * gw, p2Y = pad + gh - curvePoints.p2y * gh;

    if (Math.hypot(mx - p1X, my - p1Y) < 12) draggingCurveHandle = 'p1';
    else if (Math.hypot(mx - p2X, my - p2Y) < 12) draggingCurveHandle = 'p2';
  });

  window.addEventListener('mousemove', e => {
    if (!draggingCurveHandle) return;
    const rect = canvas.getBoundingClientRect();
    const gw = canvas.width - pad * 2;
    const gh = canvas.height - pad * 2;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - pad) / gw));
    const ny = Math.max(-0.4, Math.min(1.4, (pad + gh - (e.clientY - rect.top)) / gh));

    if (draggingCurveHandle === 'p1') {
      curvePoints.p1x = Number(nx.toFixed(2));
      curvePoints.p1y = Number(ny.toFixed(2));
    } else {
      curvePoints.p2x = Number(nx.toFixed(2));
      curvePoints.p2y = Number(ny.toFixed(2));
    }
    drawCurveEditor();
  });

  window.addEventListener('mouseup', () => {
    draggingCurveHandle = null;
  });

  drawCurveEditor();
}

// ==========================================
// 2. PRÉ-VISUALIZAÇÃO DA SPRITESHEET EM GRADE
// ==========================================
let generatedSheetDataURL = null;
let generatedSheetMetadata = null;

function openSpritesheetPreview() {
  const modal = document.getElementById('sheetPreviewModal');
  if (!modal) return;
  modal.style.display = 'flex';
  updateSpritesheetPreview();
}

function closeSpritesheetPreview() {
  document.getElementById('sheetPreviewModal').style.display = 'none';
}

function updateSpritesheetPreview() {
  const total = animations[currentAnimName].totalFrames;
  const colsInput = parseInt(document.getElementById('sheetColsInput').value) || 8;
  const stepInput = Math.max(1, parseInt(document.getElementById('sheetStepInput').value) || 1);
  const frameSize = parseInt(document.getElementById('sheetSizeSelect').value) || 256;

  const framesToRender = [];
  for (let f = 0; f <= total; f += stepInput) {
    framesToRender.push(f);
  }

  const cols = Math.min(colsInput, framesToRender.length);
  const rows = Math.ceil(framesToRender.length / cols);

  const sheet = document.createElement('canvas');
  sheet.width = cols * frameSize;
  sheet.height = rows * frameSize;
  const sCtx = sheet.getContext('2d');

  framesToRender.forEach((frameIdx, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * frameSize;
    const y = row * frameSize;

    const frameCanvas = renderFrameToOffscreen(frameIdx, frameSize);
    sCtx.drawImage(frameCanvas, x, y);

    // Grade sutil apenas na visualização (não vai para o PNG final)
    const previewCanvas = document.getElementById('sheetPreviewCanvas');
    if (i === 0) {
      previewCanvas.width = sheet.width;
      previewCanvas.height = sheet.height;
      previewCanvas.getContext('2d').clearRect(0, 0, sheet.width, sheet.height);
    }
    const pCtx = previewCanvas.getContext('2d');
    pCtx.drawImage(frameCanvas, x, y);
    pCtx.strokeStyle = 'rgba(243, 156, 18, 0.35)';
    pCtx.lineWidth = 2;
    pCtx.strokeRect(x, y, frameSize, frameSize);
    pCtx.fillStyle = '#f39c12';
    pCtx.font = 'bold 14px sans-serif';
    pCtx.fillText(`#${frameIdx}`, x + 8, y + 20);
  });

  const cleanName = currentAnimName.replace(' (AB)', '');
  generatedSheetDataURL = sheet.toDataURL('image/png');
  generatedSheetMetadata = {
    animation: cleanName,
    image: `${cleanName}_spritesheet.png`,
    fps: fps,
    frameWidth: frameSize,
    frameHeight: frameSize,
    columns: cols,
    rows: rows,
    totalFrames: framesToRender.length,
    sheetSize: { width: sheet.width, height: sheet.height },
    frames: framesToRender.map((frameIdx, i) => ({
      index: i,
      sourceFrame: frameIdx,
      x: (i % cols) * frameSize,
      y: Math.floor(i / cols) * frameSize,
      width: frameSize,
      height: frameSize
    }))
  };

  document.getElementById('sheetInfoText').innerText =
    `Quadros: ${framesToRender.length} | Grade: ${cols}x${rows} | Resolução Total: ${sheet.width}x${sheet.height} px`;
}

function downloadSpritesheetMetadata() {
  if (!generatedSheetMetadata) return;
  const cleanName = currentAnimName.replace(' (AB)', '');
  const blob = new Blob([JSON.stringify(generatedSheetMetadata, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = `${cleanName}_spritesheet.json`;
  a.href = URL.createObjectURL(blob);
  a.click();
}

function downloadPreviewedSpritesheet(includeJson = true) {
  if (!generatedSheetDataURL) return;
  const cleanName = currentAnimName.replace(' (AB)', '');
  const a = document.createElement('a');
  a.download = `${cleanName}_spritesheet.png`;
  a.href = generatedSheetDataURL;
  a.click();

  if (includeJson) {
    setTimeout(() => downloadSpritesheetMetadata(), 250);
  }
}

window.addEventListener('DOMContentLoaded', initCurveCanvasEvents);
