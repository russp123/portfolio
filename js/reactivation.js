/* ============================================================
   The /lead-reactivation walkthrough.

   A page-only take on the node canvas from the archived /agents
   page: the same dot grid, icon tiles, connectors (a dot at the
   start, an arrow at the end) and node states. It is laid out at a
   fixed size with no pan or zoom, because it sits inside a page
   that scrolls. Wide containers run left to right; narrow ones run
   top to bottom.

   Data comes from js/reactivation-flow.js (RX_FLOW). Every class
   starts with rx- and every style lives under .rx-walk.
   ============================================================ */
(function () {
  const root = document.getElementById("rx-walk");
  if (!root || typeof RX_FLOW === "undefined") return;

  const F = RX_FLOW;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => motionQuery.matches;
  const STEP_MS = 2800;
  const WIDE_MIN = 900; // container width for the left-to-right layout
  const GAP = 6; // space between a tile and its connector

  // Wide layout, in world px before scaling.
  const W = { colW: 146, rowH: 116, tile: 52, nodeW: 128, chanW: 84, pad: 20, free: { x: 4.3, y: 0.9 } };
  // Narrow layout, in real px.
  const N = { tile: 40, rowH: 78, pad: 22, gutter: 12 };

  const nodeDefs = new Map(F.nodes.map((n) => [n.id, n]));
  const nodes = new Map();
  const edges = new Map();
  const state = { mode: "july", persona: null, step: -1, playing: false, timer: 0, wide: null, scale: 1, follow: false, mailOpen: false };

  /* ---------------- Helpers ---------------- */
  const byMode = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v[state.mode] : v);
  const ICONS = Object.assign({}, F.icons, { chevLeft: '<path d="m14.5 6-6 6 6 6"/>', chevRight: '<path d="m9.5 6 6 6-6 6"/>' });
  const icon = (name, size) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const persona = () => F.personas.find((p) => p.id === state.persona) || null;
  const steps = () => (persona() ? persona().steps[state.mode] : []);

  /* ---------------- Build the DOM ---------------- */
  root.innerHTML = `
    <div class="rx-toolbar">
      <div class="rx-personas" role="group" aria-label="Pick a person to follow">
        ${F.personas.map((p) => `<button type="button" class="rx-pill" data-persona="${p.id}" aria-pressed="false">${esc(p.label)}</button>`).join("")}
      </div>
      <div class="rx-seg" role="radiogroup" aria-label="Which version">
        <span class="rx-seg-thumb" aria-hidden="true"></span>
        <button type="button" role="radio" data-mode="july" aria-checked="true">July build</button>
        <button type="button" role="radio" data-mode="v2" aria-checked="false">Version 2</button>
      </div>
    </div>
    <div class="rx-stage">
      <div class="rx-canvas" role="img" aria-label="Flow of the campaign: the list gets Round 1 with four answers. After a day it checks whether the email was opened, then sends Round 2B, a shorter version, to people who opened it, or Round 2A, a new subject line, to people who did not. Round 3 follows on day 9 and Round 4 on day 15. Anyone still silent is labelled on day 22. Any answer from any email goes to Planning, Later, Learning or Not for me, and Planning then asks whether they would like a call, a text or an email.">
        <div class="rx-world"></div>
      </div>
      <div class="rx-card">
        <div class="rx-card-head">
          <span class="rx-count"></span>
          <div class="rx-controls">
            <button type="button" class="rx-btn" data-act="back" aria-label="Back one step">${icon("chevLeft", 16)}<span>Back</span></button>
            <button type="button" class="rx-btn is-main" data-act="play"><span class="rx-play-label">Play</span></button>
            <button type="button" class="rx-btn" data-act="next" aria-label="Next step"><span>Next</span>${icon("chevRight", 16)}</button>
          </div>
        </div>
        <p class="rx-say" aria-live="polite"></p>
        <div class="rx-extra"></div>
      </div>
    </div>`;

  const canvas = root.querySelector(".rx-canvas");
  const world = root.querySelector(".rx-world");
  const card = root.querySelector(".rx-card");
  const countEl = root.querySelector(".rx-count");
  const sayEl = root.querySelector(".rx-say");
  const extraEl = root.querySelector(".rx-extra");
  const playBtn = root.querySelector('[data-act="play"]');
  const backBtn = root.querySelector('[data-act="back"]');
  const nextBtn = root.querySelector('[data-act="next"]');

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "rx-edges");
  svg.setAttribute("aria-hidden", "true");
  world.appendChild(svg);

  for (const def of F.nodes) {
    const el = document.createElement("div");
    el.className = "rx-node";
    el.dataset.type = def.type;
    el.dataset.state = "idle";
    el.innerHTML = `
      <span class="rx-node-tile"><span class="rx-node-icon"></span><span class="rx-node-badge" aria-hidden="true"></span></span>
      <span class="rx-node-text"><span class="rx-node-label"></span><span class="rx-node-caption"></span></span>`;
    world.appendChild(el);
    nodes.set(def.id, { def, el, x: 0, y: 0, inline: false, caption: "" });
  }

  for (const def of F.edges) {
    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", "rx-edge");
    g.dataset.state = def.kind === "jump" ? "hidden" : "idle";
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", "rx-edge-path");
    const arrow = document.createElementNS(SVG_NS, "path");
    arrow.setAttribute("class", "rx-edge-arrow");
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("class", "rx-edge-dot");
    dot.setAttribute("r", "3.5");
    g.append(path, arrow, dot);
    svg.appendChild(g);
    let label = null;
    if (def.label) {
      label = document.createElement("span");
      label.className = "rx-edge-label";
      label.dataset.state = "idle";
      label.textContent = def.label;
      world.appendChild(label);
    }
    edges.set(def.id, { def, g, path, arrow, dot, label });
  }

  /* ---------------- Node text (depends on the version) ---------------- */
  function paintNodeText() {
    for (const n of nodes.values()) {
      n.el.querySelector(".rx-node-icon").innerHTML = icon(byMode(n.def.icon), n.inline || state.wide === false ? 20 : 24);
      n.el.querySelector(".rx-node-label").textContent = byMode(n.def.label);
      n.el.querySelector(".rx-node-caption").textContent = n.caption;
    }
  }

  /* ---------------- Layout ---------------- */
  function layout() {
    const width = canvas.clientWidth || root.clientWidth;
    const wide = width >= WIDE_MIN;
    state.wide = wide;
    root.classList.toggle("is-wide", wide);
    root.classList.toggle("is-narrow", !wide);
    paintNodeText();
    if (wide) layoutWide(width);
    else layoutNarrow(width);
  }

  function place(n, x, y, tile, w) {
    n.x = x;
    n.y = y;
    n.tile = tile;
    n.el.style.width = w ? `${w}px` : "";
    n.el.style.left = `${n.inline ? x - tile / 2 : x - w / 2}px`;
    n.el.style.top = `${y - tile / 2}px`;
  }

  function layoutWide(width) {
    for (const n of nodes.values()) {
      n.inline = false;
      n.el.classList.remove("is-inline");
      n.el.querySelector(".rx-node-text").style.maxWidth = "";
      const chan = n.def.type === "channel";
      place(n, n.def.h[0] * W.colW, n.def.h[1] * W.rowH, chan ? 44 : W.tile, chan ? W.chanW : W.nodeW);
    }
    drawEdges();
    const b = bounds();
    const s = Math.min(1, width / b.w);
    state.scale = s;
    const ox = (width - b.w * s) / 2 - b.x * s;
    const oy = -b.y * s;
    world.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    canvas.style.backgroundSize = `${22 * s}px ${22 * s}px`;
    canvas.style.backgroundPosition = `${ox}px ${oy}px`;

    // The step card sits in the empty area under Round 4 and Silent.
    const left = ox + W.free.x * W.colW * s;
    const top = oy + W.free.y * W.rowH * s;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    card.style.width = `${Math.round(Math.min(430, width - left - 16))}px`;
    const worldH = b.h * s;
    canvas.style.height = `${Math.ceil(Math.max(worldH, top + card.offsetHeight + 16))}px`;
  }

  function layoutNarrow(width) {
    const cx = width / 2;
    const mainX = Math.max(84, Math.min(cx - 60, 220));
    const lane = Math.min(96, (width - 16) / 4);
    const rowY = (r) => N.pad + N.tile / 2 + r * N.rowH;
    const gateY = rowY(7);
    const answersY = gateY + 90;
    const channelsY = answersY + 122;
    for (const n of nodes.values()) {
      const [l, r] = n.def.v;
      const type = n.def.type;
      if (type === "answer" || type === "channel") {
        n.inline = false;
        n.el.classList.remove("is-inline");
        n.el.querySelector(".rx-node-text").style.maxWidth = "";
        place(n, cx + l * lane, type === "answer" ? answersY : channelsY, N.tile, lane - 4);
      } else {
        n.inline = true;
        n.el.classList.add("is-inline");
        let x = mainX;
        if (l < 0) x = Math.max(N.gutter + 34, mainX - 54);
        if (l > 0) x = mainX + 98;
        // Text beside the tile wraps instead of running off the edge.
        n.el.querySelector(".rx-node-text").style.maxWidth = `${Math.max(60, width - (x + N.tile / 2 + 9) - 8)}px`;
        place(n, x, rowY(r), N.tile, 0);
      }
    }
    paintNodeText();
    world.style.transform = "none";
    canvas.style.backgroundSize = "";
    canvas.style.backgroundPosition = "";
    card.style.left = "";
    card.style.top = "";
    card.style.width = "";
    drawEdges();
    const b = bounds();
    canvas.style.height = `${Math.ceil(b.y + b.h)}px`;
  }

  // Extent of everything drawn, in world px.
  function bounds() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes.values()) {
      const left = parseFloat(n.el.style.left);
      const top = parseFloat(n.el.style.top);
      minX = Math.min(minX, left);
      maxX = Math.max(maxX, left + n.el.offsetWidth);
      minY = Math.min(minY, top);
      maxY = Math.max(maxY, top + n.el.offsetHeight);
    }
    const pad = state.wide ? W.pad : N.pad;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
  }

  /* ---------------- Edges ---------------- */
  // Point under a node: below its label when the label sits under the
  // tile, or right under the tile when the label sits beside it.
  const below = (n) => (n.inline ? n.y + n.tile / 2 + GAP : n.y - n.tile / 2 + n.el.offsetHeight + GAP);

  function curve(x0, y0, x1, y1, down) {
    if (down) {
      const dy = Math.max(14, (y1 - y0) / 2);
      return {
        d: `M${x0} ${y0} C${x0} ${y0 + dy} ${x1} ${y1 - 6 - dy} ${x1} ${y1 - 6}`,
        arrow: `M${x1} ${y1} L${x1 - 4.5} ${y1 - 7} L${x1 + 4.5} ${y1 - 7} Z`,
        mid: bez([x0, y0], [x0, y0 + dy], [x1, y1 - 6 - dy], [x1, y1 - 6]),
      };
    }
    const dx = Math.max(24, (x1 - x0) / 2);
    return {
      d: `M${x0} ${y0} C${x0 + dx} ${y0} ${x1 - 6 - dx} ${y1} ${x1 - 6} ${y1}`,
      arrow: `M${x1} ${y1} L${x1 - 7} ${y1 - 4.5} L${x1 - 7} ${y1 + 4.5} Z`,
      mid: bez([x0, y0], [x0 + dx, y0], [x1 - 6 - dx, y1], [x1 - 6, y1]),
    };
  }

  function bez(p0, p1, p2, p3) {
    return [0.125 * p0[0] + 0.375 * p1[0] + 0.375 * p2[0] + 0.125 * p3[0], 0.125 * p0[1] + 0.375 * p1[1] + 0.375 * p2[1] + 0.125 * p3[1]];
  }

  // Square route with rounded corners through pts; the arrow points
  // along the last segment.
  function elbow(pts) {
    const r = 10;
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1];
      const [x, y] = pts[i];
      const [nx, ny] = pts[i + 1];
      const inLen = Math.hypot(x - px, y - py);
      const outLen = Math.hypot(nx - x, ny - y);
      const rr = Math.min(r, inLen / 2, outLen / 2);
      const ax = x - ((x - px) / inLen) * rr;
      const ay = y - ((y - py) / inLen) * rr;
      const bx = x + ((nx - x) / outLen) * rr;
      const by = y + ((ny - y) / outLen) * rr;
      d += ` L${ax} ${ay} Q${x} ${y} ${bx} ${by}`;
    }
    const [lx, ly] = pts[pts.length - 1];
    const [qx, qy] = pts[pts.length - 2];
    const len = Math.hypot(lx - qx, ly - qy) || 1;
    const ux = (lx - qx) / len;
    const uy = (ly - qy) / len;
    d += ` L${lx - ux * 6} ${ly - uy * 6}`;
    const bx = lx - ux * 7;
    const by = ly - uy * 7;
    const arrow = `M${lx} ${ly} L${bx - uy * 4.5} ${by + ux * 4.5} L${bx + uy * 4.5} ${by - ux * 4.5} Z`;
    return { d, arrow, mid: null };
  }

  function drawEdges() {
    const gate = nodes.get("gate");
    for (const e of edges.values()) {
      const a = nodes.get(e.def.from);
      const b = nodes.get(e.def.to);
      let geo;
      let start;
      if (e.def.kind === "jump") {
        if (state.wide) {
          const busY = gate.y - gate.tile / 2 - 26;
          start = [a.x, below(a)];
          const end = [b.x, b.y - b.tile / 2 - GAP];
          geo = Math.abs(start[0] - end[0]) < 1 ? elbow([start, end]) : elbow([start, [a.x, busY], [b.x, busY], end]);
        } else {
          start = [a.x - a.tile / 2 - GAP, a.y];
          const end = [b.x - b.tile / 2 - GAP, b.y];
          geo = elbow([start, [N.gutter, a.y], [N.gutter, b.y], end]);
        }
      } else if (!state.wide || e.def.dir === "down") {
        start = [a.x, below(a)];
        geo = curve(a.x, start[1], b.x, b.y - b.tile / 2 - GAP, true);
      } else {
        start = [a.x + a.tile / 2 + GAP, a.y];
        geo = curve(start[0], start[1], b.x - b.tile / 2 - GAP, b.y, false);
      }
      e.path.setAttribute("d", geo.d);
      e.arrow.setAttribute("d", geo.arrow);
      e.dot.setAttribute("cx", start[0]);
      e.dot.setAttribute("cy", start[1]);
      if (e.label && geo.mid) {
        e.label.style.left = `${geo.mid[0]}px`;
        e.label.style.top = `${geo.mid[1]}px`;
      }
    }
  }

  /* ---------------- Render the current step ---------------- */
  function render() {
    const list = steps();
    const i = state.step;
    const p = persona();
    const pathNodes = new Set();
    const pathEdges = new Set();
    const lit = new Map(); // node id -> step index it lit at
    const litEdges = new Map();
    const captions = {};
    list.forEach((s, k) => {
      const ids = s.nodes || (s.node ? [s.node] : []);
      ids.forEach((id) => {
        pathNodes.add(id);
        if (k <= i && !lit.has(id)) lit.set(id, k);
      });
      (s.edges || []).forEach((id) => {
        pathEdges.add(id);
        if (k <= i) litEdges.set(id, k);
      });
      if (k <= i && s.cap) Object.assign(captions, s.cap);
    });
    const cur = list[i] || null;
    const curIds = cur ? cur.nodes || (cur.node ? [cur.node] : []) : [];

    for (const [id, n] of nodes) {
      let st = "idle";
      if (p) {
        if (!pathNodes.has(id)) st = "faded";
        else if (curIds.includes(id)) st = cur.stop ? "stopped" : "current";
        else if (lit.has(id)) st = "done";
        else st = "next";
      }
      n.el.dataset.state = st;
      n.caption = captions[id] !== undefined ? captions[id] : byMode(n.def.caption) || "";
    }
    for (const [id, e] of edges) {
      let st = e.def.kind === "jump" ? "hidden" : "idle";
      if (p) {
        if (!pathEdges.has(id)) st = e.def.kind === "jump" ? "hidden" : "faded";
        else if (litEdges.has(id)) st = litEdges.get(id) === i ? "active" : "taken";
        else st = "next";
      }
      e.g.dataset.state = st;
      if (e.label) e.label.dataset.state = st;
      // Lit edges draw on top of the grey ones they cross.
      if (st === "active" || st === "taken") svg.appendChild(e.g);
    }
    paintNodeText();
    drawEdges();

    // Toolbar state
    root.querySelectorAll(".rx-pill").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.persona === state.persona)));
    root.querySelectorAll(".rx-seg [role=radio]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === state.mode)));
    root.dataset.mode = state.mode;

    // Card
    if (!p) {
      countEl.textContent = "Pick a person";
      sayEl.textContent = "Choose someone above and follow what the campaign did with them, one step at a time.";
      extraEl.innerHTML = "";
    } else {
      countEl.textContent = `Step ${i + 1} of ${list.length}`;
      sayEl.textContent = cur.say;
      extraEl.innerHTML = renderExtra(cur);
    }
    const atEnd = p && i >= list.length - 1;
    backBtn.disabled = !p || i <= 0;
    nextBtn.disabled = !!atEnd;
    playBtn.hidden = reduced();
    root.querySelector(".rx-play-label").textContent = state.playing ? "Pause" : atEnd ? "Replay" : "Play";
    playBtn.setAttribute("aria-label", state.playing ? "Pause" : atEnd ? "Play this person again" : "Play the steps");

    if (state.wide) layout();
    else canvas.style.height = `${Math.ceil(bounds().y + bounds().h)}px`;
    if (state.follow && p) followNode(curIds[0]);
  }

  function renderExtra(s) {
    let html = "";
    if (s.email) {
      // Narrow screens fold the sample email away so the pinned card
      // stays small; wide screens always show it.
      html += `<button type="button" class="rx-mail-toggle" aria-expanded="${state.mailOpen}">${state.mailOpen ? "Hide the email" : "Show the email"}</button>`;
      html += renderEmail(F.emails[s.email]);
    }
    const chips = [];
    if (s.labels && s.labels.length) chips.push(`<span class="rx-tags-title">${s.labels.length > 1 ? "Labels added" : "Label added"}</span>${s.labels.map((l) => `<span class="rx-label">${esc(l)}</span>`).join("")}`);
    if (s.actions && s.actions.length) chips.push(`<span class="rx-tags-title">Version 2 also</span>${s.actions.map((a) => `<span class="rx-action">${esc(a)}</span>`).join("")}`);
    if (s.none) chips.push(`<span class="rx-none">${esc(s.none)}</span>`);
    if (chips.length) html += `<div class="rx-tags">${chips.map((c) => `<div class="rx-tags-row">${c}</div>`).join("")}</div>`;
    return html;
  }

  function renderEmail(m) {
    const from = F.from[state.mode];
    const body = m.note
      ? `<p class="rx-mail-note">${esc(m.note)}</p>`
      : `<p>Hi <span class="rx-token">first name</span>,</p>${m.lines.map((l) => `<p>${esc(l)}</p>`).join("")}`;
    const buttons = m.buttons ? `<div class="rx-mail-answers">${m.buttons.map((b) => `<span>${esc(b)}</span>`).join("")}</div>` : "";
    const after = m.after && !m.note ? `<p>${esc(m.after)}</p>` : "";
    const sign = m.note ? "" : `<p class="rx-mail-sign">Sam, Acme Outdoors</p>`;
    return `<div class="rx-mail">
      <div class="rx-mail-head"><span class="rx-mail-from">Sam, Acme Outdoors <span>${esc(from)}</span></span><span class="rx-mail-subject">${esc(m.subject)}</span></div>
      <div class="rx-mail-body">${body}${buttons}${after}${sign}</div>
    </div>`;
  }

  // Narrow layout: keep the lit node in view, between the sticky site
  // header and the step card pinned at the bottom.
  function followNode(id) {
    state.follow = false;
    if (state.wide || !id) return;
    const n = nodes.get(id);
    if (!n) return;
    const r = n.el.getBoundingClientRect();
    const header = document.querySelector(".site-header");
    const topLimit = header ? Math.max(0, header.getBoundingClientRect().bottom) + 12 : 12;
    const bottomLimit = card.getBoundingClientRect().top - 12;
    if (r.top >= topLimit && r.bottom <= bottomLimit) return;
    const target = (topLimit + bottomLimit) / 2 - (r.top + r.height / 2);
    window.scrollBy({ top: -target, behavior: reduced() ? "auto" : "smooth" });
  }

  /* ---------------- Playback ---------------- */
  function stop() {
    state.playing = false;
    clearTimeout(state.timer);
  }

  function tick() {
    clearTimeout(state.timer);
    if (!state.playing) return;
    state.timer = setTimeout(() => {
      if (state.step >= steps().length - 1) {
        stop();
        render();
        return;
      }
      state.step++;
      state.follow = true;
      render();
      tick();
    }, STEP_MS);
  }

  function play() {
    if (reduced()) return;
    if (!state.persona) choose(F.personas[0].id, true);
    if (state.step >= steps().length - 1) state.step = 0;
    state.playing = true;
    state.follow = true;
    render();
    tick();
  }

  function choose(id, quiet) {
    stop();
    state.persona = id;
    state.step = 0;
    state.follow = true;
    if (!quiet && !reduced()) {
      state.playing = true;
      render();
      tick();
    } else {
      render();
    }
  }

  extraEl.addEventListener("click", (e) => {
    if (!e.target.closest(".rx-mail-toggle")) return;
    state.mailOpen = !state.mailOpen;
    card.classList.toggle("is-mail-open", state.mailOpen);
    const t = extraEl.querySelector(".rx-mail-toggle");
    t.setAttribute("aria-expanded", String(state.mailOpen));
    t.textContent = state.mailOpen ? "Hide the email" : "Show the email";
  });
  root.querySelectorAll(".rx-pill").forEach((b) => b.addEventListener("click", () => choose(b.dataset.persona)));
  root.querySelectorAll(".rx-seg [role=radio]").forEach((b) =>
    b.addEventListener("click", () => {
      if (state.mode === b.dataset.mode) return;
      stop();
      state.mode = b.dataset.mode;
      state.step = Math.min(state.step, steps().length - 1);
      render();
    })
  );
  // Arrow keys move between the two versions, as a radio group should.
  root.querySelector(".rx-seg").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = state.mode === "july" ? "v2" : "july";
    const btn = root.querySelector(`.rx-seg [data-mode="${next}"]`);
    btn.click();
    btn.focus();
  });
  backBtn.addEventListener("click", () => {
    stop();
    if (state.step > 0) state.step--;
    state.follow = true;
    render();
  });
  nextBtn.addEventListener("click", () => {
    stop();
    if (!state.persona) {
      choose(F.personas[0].id, true);
      return;
    }
    if (state.step < steps().length - 1) state.step++;
    state.follow = true;
    render();
  });
  playBtn.addEventListener("click", () => {
    if (state.playing) {
      stop();
      render();
    } else {
      play();
    }
  });
  if (motionQuery.addEventListener) motionQuery.addEventListener("change", () => { stop(); render(); });

  // Relayout when the walkthrough's width changes (not on height-only
  // changes, which happen as mobile browser bars show and hide).
  let lastW = 0;
  const ro = new ResizeObserver(() => {
    const w = root.clientWidth;
    if (w === lastW) return;
    lastW = w;
    layout();
    render();
  });
  ro.observe(root);
  layout();
  render();
})();
