/* =========================================================
   parallax.js — Sistema de Parallax de 7 Camadas
   ---------------------------------------------------------
   API pública:
     window.ParallaxState       -> estado das 7 camadas
     window.ParallaxRenderer    -> { render, hasAnyLayer, reset, serialize, deserialize }
   ---------------------------------------------------------
   Integração no render principal:
     ctx.clearRect(0,0,canvas.width,canvas.height);
     if (window.ParallaxRenderer?.hasAnyLayer())
       window.ParallaxRenderer.render(ctx, canvas.width, canvas.height, performance.now());
     window.EstiloRenderer.renderizar(ctx, srcData, w, h, opts);
     // ... textos ...
   ---------------------------------------------------------
   Integração no Salvar/Carregar Projeto (.JSON):
     const dump = { ...projeto, parallax: ParallaxRenderer.serialize() };
     // no load:
     ParallaxRenderer.deserialize(dump.parallax);
   ========================================================= */
(function () {
  "use strict";

  const NUM_LAYERS = 7;
  const DEFAULT_SPEEDS = [0.05, 0.12, 0.20, 0.35, 0.55, 0.80, 1.20];

  /* ---------------------------------------------------------
     ESTADO GLOBAL
     --------------------------------------------------------- */
  window.ParallaxState = {
    layers: [],
    totalScroll: 0,
    enabled: true,
  };

  for (let i = 0; i < NUM_LAYERS; i++) {
    window.ParallaxState.layers.push({
      index: i,
      img: null,          // HTMLImageElement (ou null)
      canvas: null,       // canvas offscreen com a imagem (cache)
      dataUrl: null,      // dataURL para persistência no JSON
      name: "",           // nome do arquivo
      speed: DEFAULT_SPEEDS[i],
      opacity: 1,
      scale: 1,
      offsetY: 0,
      loop: true,
      blend: "source-over",
      visible: true,
    });
  }

  /* ---------------------------------------------------------
     UTILITÁRIOS
     --------------------------------------------------------- */
  function loadImageToCanvas(img) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || img.width || 1;
    c.height = img.naturalHeight || img.height || 1;
    const cx = c.getContext("2d");
    cx.drawImage(img, 0, 0);
    return c;
  }

  function drawParallaxLayer(ctx, layer, targetW, targetH, timeMs) {
    if (!layer.visible || !layer.canvas) return;

    const imgCanvas = layer.canvas;
    const scale = layer.scale;
    const drawH = targetH * scale;
    const drawW = imgCanvas.width * (drawH / imgCanvas.height);

    if (drawW <= 0 || drawH <= 0) return;

    // offset horizontal acumulado (px por segundo * velocidade)
    const offset = (timeMs * 0.001 * layer.speed * 60) % drawW;
    const startX = -offset;
    const y = layer.offsetY;

    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.globalCompositeOperation = layer.blend;

    if (layer.loop) {
      // Repete horizontalmente para preencher
      for (let x = startX; x < targetW; x += drawW) {
        ctx.drawImage(imgCanvas, x, y, drawW, drawH);
      }
      // Cobre lacuna à esquerda se startX > 0
      if (startX > 0) {
        for (let x = startX - drawW; x > -drawW; x -= drawW) {
          ctx.drawImage(imgCanvas, x, y, drawW, drawH);
        }
      }
    } else {
      ctx.drawImage(imgCanvas, startX, y, drawW, drawH);
    }

    ctx.restore();
  }

  /* ---------------------------------------------------------
     API PÚBLICA DE RENDERIZAÇÃO
     --------------------------------------------------------- */
  window.ParallaxRenderer = {
    render(ctx, targetW, targetH, timeMs) {
      if (!window.ParallaxState.enabled) return;
      const layers = window.ParallaxState.layers;
      for (let i = 0; i < layers.length; i++) {
        if (layers[i].canvas) {
          drawParallaxLayer(ctx, layers[i], targetW, targetH, timeMs);
        }
      }
    },

    hasAnyLayer() {
      return window.ParallaxState.layers.some(l => l.canvas && l.visible);
    },

    reset() {
      window.ParallaxState.totalScroll = 0;
    },

    /* Persistência — salvar no JSON do projeto */
    serialize() {
      return {
        enabled: window.ParallaxState.enabled,
        layers: window.ParallaxState.layers.map(l => ({
          dataUrl: l.dataUrl,          // base64 (pode ser pesado — ver nota)
          name: l.name,
          speed: l.speed,
          opacity: l.opacity,
          scale: l.scale,
          offsetY: l.offsetY,
          loop: l.loop,
          blend: l.blend,
          visible: l.visible,
        })),
      };
    },

    /* Restaurar do JSON do projeto */
    deserialize(data) {
      if (!data || !Array.isArray(data.layers)) return;
      window.ParallaxState.enabled = data.enabled !== false;

      data.layers.forEach((saved, i) => {
        if (i >= NUM_LAYERS) return;
        const layer = window.ParallaxState.layers[i];
        layer.speed = saved.speed ?? layer.speed;
        layer.opacity = saved.opacity ?? layer.opacity;
        layer.scale = saved.scale ?? layer.scale;
        layer.offsetY = saved.offsetY ?? layer.offsetY;
        layer.loop = saved.loop !== false;
        layer.blend = saved.blend || "source-over";
        layer.visible = saved.visible !== false;
        layer.name = saved.name || "";
        layer.dataUrl = saved.dataUrl || null;

        if (saved.dataUrl) {
          const img = new Image();
          img.onload = () => {
            layer.img = img;
            layer.canvas = loadImageToCanvas(img);
            ParallaxUI.updateLayerCard(i);
            ParallaxUI.updateCount();
          };
          img.src = saved.dataUrl;
        } else {
          layer.img = null;
          layer.canvas = null;
          ParallaxUI.updateLayerCard(i);
        }
      });

      ParallaxUI.updateCount();
    },
  };

  /* =========================================================
     CONSTRUÇÃO DA UI
     ========================================================= */
  const ParallaxUI = {
    grid: null,
    panel: null,
    header: null,
    countBadge: null,

    init() {
      this.grid = document.getElementById("parallaxGrid");
      this.panel = document.getElementById("parallaxPanel");
      this.header = document.getElementById("parallaxHeader");
      this.countBadge = document.getElementById("parallaxCount");

      if (!this.grid) return; // painel não está na página

      for (let i = 0; i < NUM_LAYERS; i++) {
        this.buildCard(i);
      }

      if (this.header) {
        this.header.addEventListener("click", (e) => {
          // Não fecha se clicou dentro do badge
          if (e.target.closest(".badge")) return;
          this.panel.classList.toggle("open");
        });
      }

      this.updateCount();
    },

    buildCard(i) {
      const layer = window.ParallaxState.layers[i];
      const card = document.createElement("div");
      card.className = "parallax-layer";
      card.dataset.index = i;

      card.innerHTML = `
        <div class="pl-title">
          <span><span class="num">${String(i + 1).padStart(2, "0")}</span> · Camada</span>
          <button class="btn-clear" data-act="clear" title="Remover imagem">✕</button>
        </div>
        <div class="pl-thumb" data-act="upload" title="Clique para escolher imagem">
          <span>+ Imagem</span>
        </div>
        <input type="file" accept="image/*" style="display:none" data-act="file">
        <label>Velocidade <strong data-out="speed">${layer.speed.toFixed(2)}</strong></label>
        <input type="range" data-act="speed" min="-3" max="3" step="0.05" value="${layer.speed}">
        <label>Opacidade <strong data-out="opacity">${Math.round(layer.opacity * 100)}%</strong></label>
        <input type="range" data-act="opacity" min="0" max="1" step="0.01" value="${layer.opacity}">
        <label>Escala <strong data-out="scale">${layer.scale.toFixed(2)}</strong></label>
        <input type="range" data-act="scale" min="0.2" max="3" step="0.05" value="${layer.scale}">
        <label>Offset Y <strong data-out="offsetY">${layer.offsetY}px</strong></label>
        <input type="range" data-act="offsetY" min="-500" max="500" step="1" value="${layer.offsetY}">
        <div class="pl-row">
          <label><input type="checkbox" data-act="loop" ${layer.loop ? "checked" : ""}> Loop</label>
          <label><input type="checkbox" data-act="visible" ${layer.visible ? "checked" : ""}> Visível</label>
        </div>
        <select data-act="blend" title="Modo de mesclagem">
          <option value="source-over">Normal</option>
          <option value="screen">Screen</option>
          <option value="multiply">Multiply</option>
          <option value="overlay">Overlay</option>
          <option value="lighter">Aditivo</option>
          <option value="soft-light">Soft Light</option>
        </select>
      `;
      this.grid.appendChild(card);

      // ---- Handlers ----
      const thumb = card.querySelector(".pl-thumb");
      const fileInput = card.querySelector('input[data-act="file"]');

      thumb.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            layer.img = img;
            layer.canvas = loadImageToCanvas(img);
            layer.dataUrl = ev.target.result;
            layer.name = file.name;
            this.updateLayerCard(i);
            this.updateCount();
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });

      card.querySelector('[data-act="clear"]').addEventListener("click", () => {
        layer.img = null;
        layer.canvas = null;
        layer.dataUrl = null;
        layer.name = "";
        fileInput.value = "";
        this.updateLayerCard(i);
        this.updateCount();
      });

      card.querySelector('[data-act="speed"]').addEventListener("input", (e) => {
        layer.speed = parseFloat(e.target.value);
        card.querySelector('[data-out="speed"]').textContent = layer.speed.toFixed(2);
      });

      card.querySelector('[data-act="opacity"]').addEventListener("input", (e) => {
        layer.opacity = parseFloat(e.target.value);
        card.querySelector('[data-out="opacity"]').textContent = Math.round(layer.opacity * 100) + "%";
      });

      card.querySelector('[data-act="scale"]').addEventListener("input", (e) => {
        layer.scale = parseFloat(e.target.value);
        card.querySelector('[data-out="scale"]').textContent = layer.scale.toFixed(2);
      });

      card.querySelector('[data-act="offsetY"]').addEventListener("input", (e) => {
        layer.offsetY = parseInt(e.target.value, 10);
        card.querySelector('[data-out="offsetY"]').textContent = layer.offsetY + "px";
      });

      card.querySelector('[data-act="loop"]').addEventListener("change", (e) => {
        layer.loop = e.target.checked;
      });

      card.querySelector('[data-act="visible"]').addEventListener("change", (e) => {
        layer.visible = e.target.checked;
      });

      card.querySelector('[data-act="blend"]').addEventListener("change", (e) => {
        layer.blend = e.target.value;
      });
    },

    updateLayerCard(i) {
      const card = this.grid && this.grid.querySelector(`.parallax-layer[data-index="${i}"]`);
      if (!card) return;
      const layer = window.ParallaxState.layers[i];
      const thumb = card.querySelector(".pl-thumb");

      if (layer.dataUrl) {
        thumb.innerHTML = "";
        const prev = document.createElement("img");
        prev.src = layer.dataUrl;
        thumb.appendChild(prev);
        card.classList.add("has-image");
      } else {
        thumb.innerHTML = "<span>+ Imagem</span>";
        card.classList.remove("has-image");
      }

      // Sincroniza os sliders (caso tenha sido carregado do JSON)
      const setVal = (sel, val, outSel, fmt) => {
        const el = card.querySelector(sel);
        if (el) el.value = val;
        const out = card.querySelector(outSel);
        if (out) out.textContent = fmt(val);
      };
      setVal('[data-act="speed"]', layer.speed, '[data-out="speed"]', v => Number(v).toFixed(2));
      setVal('[data-act="opacity"]', layer.opacity, '[data-out="opacity"]', v => Math.round(v * 100) + "%");
      setVal('[data-act="scale"]', layer.scale, '[data-out="scale"]', v => Number(v).toFixed(2));
      setVal('[data-act="offsetY"]', layer.offsetY, '[data-out="offsetY"]', v => v + "px");

      const loopCb = card.querySelector('[data-act="loop"]');
      if (loopCb) loopCb.checked = layer.loop;
      const visCb = card.querySelector('[data-act="visible"]');
      if (visCb) visCb.checked = layer.visible;
      const blendSel = card.querySelector('[data-act="blend"]');
      if (blendSel) blendSel.value = layer.blend;
    },

    updateCount() {
      if (!this.countBadge) return;
      const n = window.ParallaxState.layers.filter(l => l.canvas).length;
      this.countBadge.textContent = `${n} / ${NUM_LAYERS}`;
      this.countBadge.classList.toggle("visible", n > 0);
    },
  };

  /* ---------------------------------------------------------
     INICIALIZAÇÃO
     --------------------------------------------------------- */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => ParallaxUI.init());
  } else {
    ParallaxUI.init();
  }

  // Expõe a UI para integração externa (ex.: carregar JSON)
  window.ParallaxUI = ParallaxUI;
})();