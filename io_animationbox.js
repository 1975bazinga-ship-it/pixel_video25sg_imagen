// ==========================================
// CONVERSOR NATIVO ANIMATIONBOX (.JSON)
// ==========================================
function importAnimationboxJSON(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = ev => {
    try {
      let abData = JSON.parse(ev.target.result);

      const topKeys = Object.keys(abData);
      if (topKeys.length === 1 && !bones.some(b => b.name === topKeys[0])) {
        abData = abData[topKeys[0]];
      }

      resetToNeutralPose();
      const basePose = capturePoseSnapshot();
      const keyframes = {};
      let maxFrame = 1;
      let importedBones = 0;

      Object.keys(abData).forEach(boneName => {
        const bone = bones.find(b => b.name.toLowerCase() === boneName.toLowerCase());
        if (!bone) return;

        const tracks = abData[boneName];
        const rotTrack = tracks.rotation_euler_2 || [];
        const locYTrack = tracks.location_1 || [];
        if (rotTrack.length > 0) importedBones++;

        rotTrack.forEach((pt, idx) => {
          const valRad = pt[0];
          const timeSec = pt[1];
          const frame = Math.max(0, Math.round(timeSec * fps) - 1);
          if (frame > maxFrame) maxFrame = frame;

          if (!keyframes[frame]) {
            keyframes[frame] = JSON.parse(JSON.stringify(basePose));
          }

          // Fórmula de importação (que gerou a imagem walk1 correta)
          const degOffset = (valRad * 180) / Math.PI;
                   keyframes[frame][bone.id].angle = Number((basePose[bone.id].angle + degOffset).toFixed(2));

          if (bone.name === 'm_pelvis' && locYTrack[idx]) {
            const pelvisDeltaY = (0.953 - locYTrack[idx][0]) * 220;
            keyframes[frame]['root'].y = Math.round(basePose['root'].y + pelvisDeltaY);
          }
        });
      });

      if (importedBones === 0) {
        alert('Nenhum osso compatível encontrado neste JSON.');
        return;
      }

      const animName = file.name.replace(/\.json$/i, '') + ' (AB)';
      animations[animName] = { totalFrames: maxFrame, keyframes };

      const sel = document.getElementById('animSelect');
      let opt = Array.from(sel.options).find(o => o.value === animName);
      if (!opt) {
        opt = document.createElement('option');
        opt.value = animName;
        opt.innerText = animName;
        sel.appendChild(opt);
      }
      sel.value = animName;
      switchAnimation(animName);
      drawRuler();
    } catch (err) {
      alert('Erro ao importar JSON do Animationbox: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };
  reader.readAsText(file);
}

function resetToNeutralPose() {
  const neutral = {
    root: { x: 0, y: 50, angle: 0 },
    pelvis: { angle: -90 }, torso: { angle: 0 }, head: { angle: 0 },
    l_uarm: { angle: 155 }, l_larm: { angle: -15 }, l_hand: { angle: 0 },
    r_uarm: { angle: -155 }, r_larm: { angle: -15 }, r_hand: { angle: 0 },
    l_uleg: { angle: 95 }, l_lleg: { angle: 5 }, l_foot: { angle: -85 },
    r_uleg: { angle: 85 }, r_lleg: { angle: 5 }, r_foot: { angle: -85 }
  };
  bones.forEach(b => {
    if (neutral[b.id]) Object.assign(b, neutral[b.id]);
  });
}

function exportAnimationboxJSON() {
  const anim = animations[currentAnimName];
  const savedFrame = currentFrame;

  resetToNeutralPose();
  const basePose = capturePoseSnapshot();
  seekFrame(savedFrame);

  const abOutput = {};
  const total = anim.totalFrames;

  bones.forEach(b => {
    const loc0 = [], loc1 = [], rot2 = [], scale0 = [], scale1 = [];

    for (let f = 0; f <= total; f++) {
      const timeSec = Number(((f + 1) / fps).toFixed(3));
      const pose = getInterpolatedPose(f)[b.id] || basePose[b.id];

      // Fórmula inversa exata da importação: basePose - pose
      const deltaRad = Number((((pose.angle - basePose[b.id].angle) * Math.PI) / 180).toFixed(3));

      let ly = 0;
      if (b.name === 'm_pelvis') {
        const rootPose = getInterpolatedPose(f)['root'] || basePose['root'];
        ly = Number((0.953 - (rootPose.y - basePose['root'].y) / 220).toFixed(3));
      } else if (b.name === 'Root') {
        ly = -1;
      }

      loc0.push([0, timeSec, 0, 0]);
      loc1.push([ly, timeSec, ly, ly]);
      rot2.push([deltaRad, timeSec, deltaRad, deltaRad]);
      scale0.push([1.0, timeSec, 1.0, 1.0]);
      scale1.push([1.0, timeSec, 1.0, 1.0]);
    }

    abOutput[b.name] = {
      location_0: loc0,
      location_1: loc1,
      rotation_euler_2: rot2,
      scale_0: scale0,
      scale_1: scale1
    };
  });

  const blob = new Blob([JSON.stringify(abOutput, null, 4)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = `${currentAnimName.replace(' (AB)', '')}.json`;
  a.href = URL.createObjectURL(blob);
  a.click();
}

