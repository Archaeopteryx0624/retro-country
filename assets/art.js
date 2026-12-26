/* Tile and item art. Every call returns false until the file has loaded, so the game falls back to drawing in code. */
(() => {
  const NAMES = ('grass lawn farm forest sand snow ice lava rock canyon paving solar water deep ' +
    'beach_n beach_w beach_s beach_e beach_nw beach_ne beach_sw beach_se asphalt kerb_n kerb_s kerb_w kerb_e rail_h rail_v railing_h railing_v ' +
    'floor_wood floor_lino floor_concrete floor_officecarpet floor_cybercarpet floor_vinyl floor_club floor_gym floor_parquet floor_garage floor_metal ' +
    'floor_marble floor_diner floor_cinema floor_cemetery floor_library floor_museum floor_zoo floor_church floor_mosque floor_temple floor_bunker floor_steel floor_bathroom ' +
    'wall_house wall_shop wall_brick wall_office wall_hospital wall_club wall_garage wall_bank wall_church wall_mosque wall_temple wall_bunker ' +
    'ball grenade float donuts exclaim question').split(' ');
  const img = {}, Art = window.Art = { onload: null };
  let pending = null;
  for (const n of NAMES) {
    const im = new Image();
    // redraw the world once a batch of files has arrived
    im.onload = () => { clearTimeout(pending); pending = setTimeout(() => Art.onload && Art.onload(), 200); };
    im.src = 'assets/art/' + n + '.png'; img[n] = im;
  }
  const ready = n => img[n] && img[n].complete && img[n].naturalWidth > 0;
  Art.ready = ready;
  Art.draw = (g, n, x, y, w, h) => { if (!ready(n)) return false; g.drawImage(img[n], x, y, w, h); return true; };
  // a picture that covers 2 x 2 world tiles: draw the quarter that belongs at (tx, ty)
  Art.quad = (g, n, tx, ty, px, py, size) => {
    if (!ready(n)) return false;
    const w = img[n].naturalWidth / 2, h = img[n].naturalHeight / 2;
    g.drawImage(img[n], (tx & 1) * w, (ty & 1) * h, w, h, px, py, size, size); return true;
  };
  // fill a rectangle by repeating a picture, each copy w x h
  Art.tiled = (g, n, x, y, W, H, w, h) => {
    if (!ready(n)) return false;
    const im = img[n];
    for (let dy = 0; dy < H; dy += h)
      for (let dx = 0; dx < W; dx += w) {
        const cw = Math.min(w, W - dx), ch = Math.min(h, H - dy);
        g.drawImage(im, 0, 0, im.naturalWidth * cw / w, im.naturalHeight * ch / h, x + dx, y + dy, cw + .5, ch + .5);
      }
    return true;
  };
  // small item centred on a point, `size` = its longer side
  Art.icon = (g, n, cx, cy, size) => {
    if (!ready(n)) return false;
    const s = size / Math.max(img[n].naturalWidth, img[n].naturalHeight), w = img[n].naturalWidth * s, h = img[n].naturalHeight * s;
    g.drawImage(img[n], cx - w / 2, cy - h / 2, w, h); return true;
  };
})();
