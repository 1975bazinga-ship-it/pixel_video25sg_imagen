// ==========================================
// 1. EXPORTADOR DE GIF ANIMADO (ALTA FIDELIDADE)
// ==========================================
async function exportAnimatedGIF() {
  if (typeof GIF === 'undefined') {
    alert('Arquivo gif.js não carregado no index.html.');
    return;
  }

  const gifBtn = document.querySelector('button[onclick="exportAnimatedGIF()"]');
  const originalLabel = gifBtn ? gifBtn.innerText : '🎞 GIF';
  if (gifBtn) {
    gifBtn.disabled = true;
    gifBtn.innerText = '⏳ 0%';
  }

  try {
    const total = animations[currentAnimName].totalFrames;
    const size = 320;
    const delayMs = Math.max(20, Math.round(1000 / fps));

    // Cor-chave rara (#01fe01) para transparência sem colidir com preto ou amarelo
    const keyR = 1, keyG = 254, keyB = 1;
    const keyHex = 0x01fe01;

    // Carrega o worker via Blob quando possível para evitar erro de caminho
    let workerUrl = 'gif.worker.js';
    let createdBlobUrl = null;
    try {
      const resp = await fetch('gif.worker.js');
      if (resp.ok) {
        const workerCode = await resp.text();
        createdBlobUrl = URL.createObjectURL(new Blob([workerCode], { type: 'application/javascript' }));
        workerUrl = createdBlobUrl;
      }
    } catch (_) {}

    const gif = new GIF({
      workers: 2,
      quality: 10,
      width: size,
      height: size,
      workerScript: workerUrl,
      transparent: keyHex
    });

    for (let f = 0; f <= total; f++) {
      const srcCanvas = renderFrameToOffscreen(f, size);
      const cleanCanvas = document.createElement('canvas');
      cleanCanvas.width = size;
      cleanCanvas.height = size;
      const cCtx = cleanCanvas.getContext('2d');
      cCtx.drawImage(srcCanvas, 0, 0);

      const imgData = cCtx.getImageData(0, 0, size, size);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) {
          d[i] = keyR;
          d[i + 1] = keyG;
          d[i + 2] = keyB;
          d[i + 3] = 255;
        } else {
          d[i + 3] = 255;
          if (Math.abs(d[i] - keyR) < 4 && Math.abs(d[i + 1] - keyG) < 4 && Math.abs(d[i + 2] - keyB) < 4) {
            d[i + 1] = 250;
          }
        }
      }
      cCtx.putImageData(imgData, 0, 0);
      gif.addFrame(cleanCanvas, { delay: delayMs, copy: true });
    }

    gif.on('progress', p => {
      if (gifBtn) gifBtn.innerText = `⏳ ${Math.round(p * 100)}%`;
    });

    gif.on('finished', blob => {
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
      if (gifBtn) {
        gifBtn.disabled = false;
        gifBtn.innerText = originalLabel;
      }
      const a = document.createElement('a');
      a.download = `${currentAnimName.replace(' (AB)', '')}.gif`;
      a.href = URL.createObjectURL(blob);
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    gif.render();
  } catch (err) {
    if (gifBtn) {
      gifBtn.disabled = false;
      gifBtn.innerText = originalLabel;
    }
    alert('Erro ao exportar GIF: ' + err.message);
  }
}

// ==========================================
// 2. LEITOR DE PACOTES OFICIAIS (.ZIP)
// ==========================================
let loadedAbPacks = {};

async function importAnimationboxPackZip(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (typeof JSZip === 'undefined') return alert('Biblioteca JSZip não encontrada.');

  try {
    const zip = await JSZip.loadAsync(file);
    loadedAbPacks = {};

    const tasks = [];
    zip.forEach((relPath, entry) => {
      if (entry.dir || !relPath.toLowerCase().endsWith('.json')) return;
      const parts = relPath.split('/').filter(Boolean);
      const setName = parts.length > 1 ? parts[parts.length - 2] : file.name.replace(/\.zip$/i, '');
      const fileName = parts[parts.length - 1].replace(/\.json$/i, '');

      if (!loadedAbPacks[setName]) loadedAbPacks[setName] = { skeleton: null, anims: {} };
      tasks.push(entry.async('string').then(txt => {
        const parsed = JSON.parse(txt);
        if (fileName.toLowerCase() === 'skeleton') loadedAbPacks[setName].skeleton = parsed;
        else loadedAbPacks[setName].anims[fileName] = parsed;
      }));
    });

    await Promise.all(tasks);
    const setNames = Object.keys(loadedAbPacks).sort();
    if (setNames.length === 0) return alert('Nenhum arquivo .json encontrado no .zip.');

    const sel = document.getElementById('presetSkeletonSelect');
    setNames.forEach(sName => {
      const optVal = 'zip_' + sName;
      if (!Array.from(sel.options).some(o => o.value === optVal)) {
        const opt = document.createElement('option');
        opt.value = optVal;
        opt.innerText = `Pacote: ${sName} (${Object.keys(loadedAbPacks[sName].anims).length} anims)`;
        sel.appendChild(opt);
      }
    });

    sel.value = 'zip_' + setNames[0];
    applyLoadedZipSet(setNames[0]);
    alert(`Pacote "${file.name}" carregado com ${setNames.length} conjunto(s)!`);
  } catch (err) {
    alert('Erro ao ler o arquivo .zip: ' + err.message);
  } finally {
    e.target.value = '';
  }
}

function applyLoadedZipSet(setName) {
  const pack = loadedAbPacks[setName];
  if (!pack) return;

  if (pack.skeleton && pack.skeleton.bones) {
    const skelBones = pack.skeleton.bones;
    const rawMap = {};
    skelBones.forEach(sb => { rawMap[sb.name] = sb; });

    bones = skelBones.map(sb => {
      const p = sb.parent ? rawMap[sb.parent] : null;
      const sx = sb.x * 160;
      const sy = -sb.y * 160 + 130;
      const len = sb.length ? Math.round(sb.length * 160) : 0;
      const worldDeg = sb.rotation !== undefined ? -sb.rotation : 0;
      const parentDeg = (p && p.rotation !== undefined) ? -p.rotation : 0;

      return {
        id: sb.name === 'Root' ? 'root' : sb.name,
        name: sb.name,
        parentId: sb.parent ? (sb.parent === 'Root' ? 'root' : sb.parent) : null,
        x: p ? 0 : Math.round(sx),
        y: p ? 0 : Math.round(sy),
        angle: Math.round(worldDeg - parentDeg),
        length: len,
        sprite: null
      };
    });
  }

  const basePose = capturePoseSnapshot();
  animations = {};
  const animSel = document.getElementById('animSelect');
  animSel.innerHTML = '';

  Object.keys(pack.anims).sort().forEach(aName => {
    const abData = pack.anims[aName];
    const kfs = {};
    let maxF = 1;

    Object.keys(abData).forEach(bName => {
      const bone = bones.find(b => b.name.toLowerCase() === bName.toLowerCase());
      if (!bone) return;
      const rotTrack = abData[bName].rotation_euler_2 || [];
      const locYTrack = abData[bName].location_1 || [];

      rotTrack.forEach((pt, idx) => {
        const frame = Math.max(0, Math.round(pt[1] * fps) - 1);
        if (frame > maxF) maxF = frame;
        if (!kfs[frame]) kfs[frame] = JSON.parse(JSON.stringify(basePose));

        const degOffset = (pt[0] * 180) / Math.PI;
        kfs[frame][bone.id].angle = Number((basePose[bone.id].angle + degOffset).toFixed(2));

        if (bone.name === 'm_pelvis' && locYTrack[idx]) {
          kfs[frame]['root'].y = Math.round(basePose['root'].y + (0.953 - locYTrack[idx][0]) * 200);
        }
      });
    });

    animations[aName] = { totalFrames: maxF, keyframes: kfs };
    const opt = document.createElement('option');
    opt.value = aName;
    opt.innerText = aName;
    animSel.appendChild(opt);
  });

  const firstAnim = Object.keys(animations)[0] || 'Idle';
  if (!animations[firstAnim]) animations[firstAnim] = { totalFrames: 30, keyframes: { 0: basePose } };
  selectedBoneId = bones[1]?.id || bones[0]?.id;
  renderOutline();
  switchAnimation(firstAnim);
  if (typeof renderRigSlidersPanel === 'function') renderRigSlidersPanel();
}
