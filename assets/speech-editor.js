/* Speech editor. Edits are kept on this device and laid over speeches.json; DOWNLOAD gives you a new speeches.json.
   Load this before the game script. */
(() => {
  const STORE = 'rc_speech', SECTIONS = ['npc', 'shop', 'responses'];
  const SEEDS = { npc: ['chat'], shop: ['s', 'm', 'N', 'P'], responses: [] };
  let box = null, work = null, speech = null;
  const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (_) { return {}; } };
  const merge = data => { const mine = saved(), out = {}; for (const s of SECTIONS) out[s] = Object.assign({}, data && data[s], mine[s]); return out; };
  // while the editor is open, typing must not drive the game
  for (const type of ['keydown', 'keyup']) addEventListener(type, e => { if (box) { e.stopImmediatePropagation(); if (e.key === 'Escape') close(); } }, true);
  const el = (tag, text, parent, css) => { const n = parent.appendChild(document.createElement(tag)); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const field = 'display:block;width:100%;box-sizing:border-box;margin:3px 0;padding:8px;font:14px sans-serif;user-select:text;-webkit-user-select:text';
  const button = (text, parent, fn) => { const b = el('button', text, parent, 'margin:3px;padding:8px 12px;font:13px sans-serif'); b.onclick = fn; return b; };
  function close() { if (box) box.remove(); box = null; }
  function clean() {
    const out = {};
    for (const s of SECTIONS) {
      out[s] = {};
      for (const [k, v] of Object.entries(work[s])) {
        const lines = [].concat(v).map(t => String(t).trim()).filter(Boolean);
        if (lines.length) out[s][k] = s === 'responses' ? lines[0] : lines;
      }
    }
    return out;
  }
  function render() {
    const top = box.scrollTop; box.textContent = '';
    el('h3', 'Speech editor', box, 'margin:4px 0');
    el('p', 'npc and shop keys can have several lines; one is picked at random. A responses key is the exact game message you want to replace.', box, 'font-size:12px;opacity:.8');
    for (const s of SECTIONS) for (const [k, v] of Object.entries(work[s])) {
      el('b', s + ' \u203a ' + k, box, 'display:block;margin-top:12px;color:#ffd24a;word-break:break-word');
      const lines = [].concat(v);
      lines.forEach((text, i) => { const input = el('input', '', box, field); input.value = text; input.oninput = () => { lines[i] = input.value; work[s][k] = lines; }; });
      if (s !== 'responses') button('+ line', box, () => { work[s][k] = lines.concat(''); render(); });
    }
    el('b', 'Add a new key', box, 'display:block;margin-top:16px');
    const section = el('select', '', box, field); for (const s of SECTIONS) el('option', s, section);
    const key = el('input', '', box, field); key.placeholder = 'key';
    button('Add key', box, () => { const k = key.value.trim(); if (k && !(k in work[section.value])) { work[section.value][k] = ['']; render(); } });
    const bar = el('div', '', box, 'position:sticky;bottom:0;background:#1c202c;padding:6px 0;margin-top:10px');
    button('Save', bar, () => { try { localStorage.setItem(STORE, JSON.stringify(clean())); } catch (_) {} speech.load(); close(); });
    button('Download', bar, () => { const a = el('a', '', box); a.href = URL.createObjectURL(new Blob([JSON.stringify(clean(), null, 2)], { type: 'application/json' })); a.download = 'speeches.json'; a.click(); a.remove(); });
    button('Discard my edits', bar, () => { try { localStorage.removeItem(STORE); } catch (_) {} speech.load(); close(); });
    button('Close', bar, close);
    box.scrollTop = top;
  }
  function open(Speech) {
    close(); speech = Speech; work = merge(Speech.data);
    for (const s of SECTIONS) for (const k of SEEDS[s]) if (!(k in work[s])) work[s][k] = [''];
    box = el('div', '', document.body, 'position:fixed;inset:0;z-index:100;overflow-y:auto;background:#1c202c;color:#fff;padding:12px;font:14px sans-serif;touch-action:pan-y');
    box.id = 'sedit';
    render();
  }
  window.SpeechEditor = { open, merge };
})();
