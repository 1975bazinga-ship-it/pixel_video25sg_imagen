// ==========================================
// 1. EXPORTADOR DE GIF ANIMADO (100% BLINDADO)
// ==========================================
function exportAnimatedGIF() {
  try {
    if (!animations || !animations[currentAnimName]) {
      alert('Nenhuma animação ativa para exportar.');
      return;
    }

    const total = animations[currentAnimName].totalFrames;
    const size = 320;
    const delayCs = Math.max(2, Math.round(100 / (fps || 24)));

    const framesRGBA = new Array();
    for (let f = 0; f <= total; f++) {
      const c = renderFrameToOffscreen(f, size);
      const data = c.getContext('2d').getImageData(0, 0, size, size).data;
      framesRGBA.push(data);
    }

    const gifBytes = encodeGIF89a(framesRGBA, size, size, delayCs);
    const blob = new Blob([gifBytes], { type: 'image/gif' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `${currentAnimName.replace(' (AB)', '')}.gif`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  } catch (err) {
    alert('Erro ao gerar GIF: ' + err.message);
  }
}

function encodeGIF89a(frames, width, height, delayCs) {
  const out = new Array();
  const writeStr = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
  const writeU16 = v => { out.push(v & 0xff, (v >> 8) & 0xff); };

  // Índice 0 = Transparente (3 bytes); Índices 1..216 = Cubo RGB 6x6x6
  const palette = new Array();
  palette.push(0, 0, 0);
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette.push(r * 51, g * 51, b * 51);
      }
    }
  }
  while (palette.length < 256 * 3) palette.push(0);

  writeStr('GIF89a');
  writeU16(width);
  writeU16(height);
  out.push(0xf7, 0x00, 0x00);
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  out.push(0x21, 0xff, 0x0b);
  writeStr('NETSCAPE2.0');
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);

  frames.forEach(rgba => {
    out.push(0x21, 0xf9, 0x04, 0x09);
    writeU16(delayCs);
    out.push(0x00, 0x00);

    out.push(0x2c);
    writeU16(0); writeU16(0);
    writeU16(width); writeU16(height);
    out.push(0x00);

    const indices = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      if (rgba[i + 3] < 128) {
        indices[p] = 0;
      } else {
        const r = Math.min(5, Math.max(0, Math.round(rgba[i] / 51)));
        const g = Math.min(5, Math.max(0, Math.round(rgba[i + 1] / 51)));
        const b = Math.min(5, Math.max(0, Math.round(rgba[i + 2] / 51)));
        indices[p] = 1 + r * 36 + g * 6 + b;
      }
    }

    const minCodeSize = 8;
    out.push(minCodeSize);
    const lzwData = lzwEncode(indices, minCodeSize);
    for (let i = 0; i < lzwData.length; i += 255) {
      const chunk = lzwData.subarray(i, i + 255);
      out.push(chunk.length);
      for (let j = 0; j < chunk.length; j++) out.push(chunk[j]);
    }
    out.push(0x00);
  });

  out.push(0x3b);
  return new Uint8Array(out);
}

function lzwEncode(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  const dict = new Map();

  const resetDict = () => {
    dict.clear();
    for (let i = 0; i < clearCode; i++) dict.set(String(i), i);
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  const bytes = new Array();
  let bitBuf = 0, bitCount = 0;
  const emit = code => {
    bitBuf |= (code << bitCount);
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  resetDict();
  emit(clearCode);
  let prefix = String(indices[0]);

  for (let i = 1; i < indices.length; i++) {
    const k = String(indices[i]);
    const combined = prefix + ',' + k;
    if (dict.has(combined)) {
      prefix = combined;
    } else {
      emit(dict.get(prefix));
      if (nextCode < 4096) {
        dict.set(combined, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode);
        resetDict();
      }
      prefix = k;
    }
  }
  emit(dict.get(prefix));
  emit(endCode);
  if (bitCount > 0) bytes.push(bitBuf & 0xff);
  return new Uint8Array(bytes);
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
