/* Big world map. The game passes everything in as `d`; this file only draws it and reports where you tapped.
   WorldMap.draw(baseCanvas, overlayCanvas, d)
   WorldMap.tap(event, wrapElement, d)  ->  d.onMark({tx, ty, pin})   (pin = the pin under your finger, or null)
   d: {w, h (world size in tiles), version, colorAt(tx,ty), airs, cities, outbreaks, marks, activeMark,
       homes [{tx,ty,col}], markers, drawMarker, parked {tx,ty}|null, player {tx,ty,a}} */
(() => {
  let drawn = null;
  function paintWorld(base, d) {                       // one pixel per tile, repainted only when the world changes
    if (drawn === d.version) return;
    drawn = d.version;
    base.width = d.w; base.height = d.h;
    const g = base.getContext('2d'), img = g.createImageData(d.w, d.h), seen = new Map();
    const rgb = css => {
      let v = seen.get(css);
      if (!v) { g.fillStyle = css; const hex = g.fillStyle; v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); seen.set(css, v); }
      return v;
    };
    for (let ty = 0, i = 0; ty < d.h; ty++)
      for (let tx = 0; tx < d.w; tx++, i += 4) {
        const [r, gr, b] = rgb(d.colorAt(tx, ty));
        img.data[i] = r; img.data[i + 1] = gr; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }
  function label(g, text, x, y, fill, size = 14, edge = 4) {
    g.font = `bold ${size}px Verdana,sans-serif`; g.textAlign = 'center';
    g.lineWidth = edge; g.strokeStyle = '#000'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
  }
  function draw(base, over, d) {
    paintWorld(base, d);
    const g = over.getContext('2d'), X = t => t / d.w * over.width, Y = t => t / d.h * over.height;
    g.clearRect(0, 0, over.width, over.height);
    for (const A of d.airs) label(g, '\u2708', X(A.x0 + 30), Y(A.y0 + 12), '#f4e04d', 16);
    for (const c of d.cities) label(g, c[0], X(c[1] * 9), Y(c[2] * 9), '#ffec96');
    for (const o of d.outbreaks) { const c = d.cities[o.city]; label(g, o.name, X(c[1] * 9), Y(c[2] * 9) + 16, '#ff5a4a'); }
    for (const m of d.marks) {
      const x = X(m.tx), y = Y(m.ty), act = m.id === d.activeMark;
      g.fillStyle = m.col; g.strokeStyle = act ? '#fff' : '#000'; g.lineWidth = act ? 4 : 3;
      g.beginPath(); g.arc(x, y - 16, act ? 11 : 9, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x - 6, y - 9); g.lineTo(x, y); g.lineTo(x + 6, y - 9); g.closePath(); g.fill();
      g.fillStyle = '#000'; g.font = 'bold 12px Verdana,sans-serif'; g.textAlign = 'center';
      g.fillText(m.home ? 'H' : m.auto ? 'W' : String(m.n), x, y - 12);
      if (act) label(g, 'TARGET', x, y - 34, '#fff', 11);
    }
    for (const h of d.homes) {
      const x = X(h.tx + .5), y = Y(h.ty + .5);
      g.fillStyle = h.col; g.strokeStyle = '#000'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - 9, y + 7); g.lineTo(x - 9, y - 2); g.lineTo(x, y - 10); g.lineTo(x + 9, y - 2); g.lineTo(x + 9, y + 7); g.closePath(); g.stroke(); g.fill();
    }
    for (const m of d.markers) d.drawMarker(g, X(m[0]), Y(m[1]), m, 7);
    if (d.parked) { const x = X(d.parked.tx), y = Y(d.parked.ty); g.fillStyle = '#ff9a1f'; g.lineWidth = 3; g.strokeStyle = '#000'; g.fillRect(x - 6, y - 6, 12, 12); g.strokeRect(x - 6, y - 6, 12, 12); }
    const px = X(d.player.tx), py = Y(d.player.ty);
    g.save(); g.translate(px, py); g.rotate(d.player.a); g.fillStyle = '#ffd24a'; g.strokeStyle = '#000'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -10); g.lineTo(-4, 0); g.lineTo(-10, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    label(g, 'YOU', px, py - 20, '#ffd24a', 18, 5);
  }
  function tap(e, wrap, d) {
    const r = wrap.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
    let pin = null, best = 20;
    for (const m of d.marks) {
      const dist = Math.hypot(e.clientX - (r.left + m.tx / d.w * r.width), e.clientY - (r.top + m.ty / d.h * r.height));
      if (dist < best) { best = dist; pin = m; }
    }
    d.onMark({ tx: Math.floor(fx * d.w), ty: Math.floor(fy * d.h), pin });
  }
  window.WorldMap = { draw, tap };
})();
