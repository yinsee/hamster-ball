// Page parts of the play screen: speech bubbles, paper, number pad. The pictures are 3D toys (stage.js) or emoji.
import { PICTURES } from './puzzle.js'; import { FONT, tint } from './models.js'; import { folds } from './map.js';
const $ = s => document.querySelector(s), PAL = ['#ffd3e0', '#cfe9ff', '#ffefb0', '#cdf1c6', '#e2d6ff', '#ffdcc4'];
export function noteCanvas(l) {
  const c = document.createElement('canvas'); c.width = 560; c.height = 680; const g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 560, 680); g.strokeStyle = l.index === undefined ? '#ffb3cb' : tint(l.index, 74); g.lineWidth = 12; g.setLineDash([26, 22]); g.lineCap = 'round'; g.beginPath(); g.roundRect(22, 22, 516, 636, 40); g.stroke(); g.setLineDash([]); g.textAlign = 'center';
  const T = (s, y, z, col = '#7a4a58') => { g.fillStyle = col; g.font = `${z}px ${FONT}`; const w = g.measureText(s).width; if (w > 470) g.font = `${z * 470 / w}px ${FONT}`; g.fillText(s, 280, y); };
  if (l.type === 'note') { T('🐾 ' + l.where, 130, 44); const n = l.code.length, s = 112; l.code.forEach((k, i) => { const x = 280 + (i - (n - 1) / 2) * s; g.fillStyle = PAL[i % 6]; g.beginPath(); g.roundRect(x - 50, 220, 100, 130, 28); g.fill(); g.textBaseline = 'middle'; g.fillStyle = '#7a4a58'; g.font = `${l.lock === 'digits' ? 88 : 66}px ${FONT}`; g.fillText(l.lock === 'digits' ? k : PICTURES[k], x, 290); g.textBaseline = 'alphabetic'; }); T('把它记在小脑袋里！', 460, 38, '#ff5f8f'); T('忘记了，就滚回来再看一次。', 520, 28); T('🐹💭', 610, 54); }
  else if (l.type === 'pointer') { T('不在这里哦！', 130, 50, '#ff5f8f'); T('去找找:', 230, 34); T(l.where, 310, 60); T(l.what, 390, 34); T('🔍🐹', 540, 90); }
  else if (l.type === 'key') { g.strokeStyle = tint(l.index); g.lineWidth = 22; g.beginPath(); g.arc(280, 210, 66, 0, 7); g.moveTo(280, 276); g.lineTo(280, 440); g.moveTo(280, 430); g.lineTo(332, 430); g.moveTo(280, 384); g.lineTo(318, 384); g.stroke(); T('它可以打开:', 520, 30); T(l.where, 590, 56); }
  else l.lines.forEach((s, i) => T(s, 120 + i * 68, l.size || 36, l.red === i ? '#ff5f8f' : undefined));
  folds(g, 560, 680, [], [340]); return c;
}
export const ui = {
  $, reading: false, map: false, book: false, typing: false,
  cue(h, ms = 2400) { const s = $('#sub'); s.innerHTML = h; s.style.opacity = 1; clearTimeout(ui.st); ui.st = setTimeout(() => s.style.opacity = 0, ms); },
  act(h, k) { if (h !== ui.last) { ui.last = h; const a = $('#act'); a.className = 'bubble' + (h ? ' on' : ''); a.innerHTML = h || ''; } if (k !== undefined) $('#act').style.setProperty('--p', k * 360 + 'deg'); },
  // Shows a paper that unfolds. parts: how many panels; rows: panels go down instead of across.
  paper(c, parts = 2, rows = true) { const p = $('#paper'), f = document.createElement('div'), tall = innerHeight > innerWidth, H = rows ? Math.min(innerHeight * .78, innerWidth * .88 * c.height / c.width) : Math.min(innerHeight * (tall ? .58 : .8), innerWidth * (tall ? 2.1 : .82) * c.height / c.width), W = H * c.width / c.height; f.className = 'sheet ' + (rows ? 'v' : 'h'); for (let i = 0; i < parts; i++) { const q = document.createElement('canvas'), w = rows ? c.width : c.width / parts, h = rows ? c.height / parts : c.height; q.width = w; q.height = h; q.style.width = (rows ? W : W / parts) + 'px'; q.style.height = (rows ? H / parts : H) + 'px'; q.getContext('2d').drawImage(c, rows ? 0 : -i * w, rows ? -i * h : 0); f.append(q); } for (const s of ['l', 'r']) { const b = document.createElement('div'); b.className = 'paw ' + s; f.append(b); } p.replaceChildren(f); p.className = 'modal on'; ui.openedAt = performance.now(); ui.reading = true; ui.map = ui.book = false; },
  // On a tall screen the map is wider than the screen: show the part round the hamster, and let a finger move it.
  pan(u) { const s = $('#paper .sheet'), w = s.offsetWidth; ui.off = 0; ui.free = Math.max(0, (w - innerWidth) / 2 + 12); ui.drag((.5 - u) * w); },
  drag(d) { ui.off = Math.max(-ui.free, Math.min(ui.free, ui.off + d)); $('#paper .sheet').style.left = ui.off + 'px'; },
  closePaper() { $('#paper').className = 'modal'; ui.reading = ui.map = ui.book = false; },
  // submit(code) returns true when the code is right
  pad(type, len, { press, submit, close }) {
    const p = $('#pad'), b = document.createElement('div'), d = document.createElement('div'), k = document.createElement('div'), x = document.createElement('button'), sym = type === 'symbols'; let v = []; b.className = 'bubble'; d.className = 'd'; k.className = 'k' + (sym ? ' sym' : ''); x.className = 'x'; x.textContent = document.body.classList.contains('touch') ? '👋' : 'Esc 👋'; x.onclick = () => ui.closePad(); b.append(d, k, x); p.replaceChildren(b); p.className = 'modal on';
    const draw = () => d.replaceChildren(...Array.from({ length: len }, (_, i) => { const s = document.createElement('span'); if (v[i] !== undefined) s.textContent = sym ? PICTURES[v[i]] : v[i]; return s; }));
    const add = n => { if (v.length >= len) return; press(); v.push(n); draw(); if (v.length === len) setTimeout(() => { if (submit(v)) ui.closePad(); else { d.classList.add('bad'); setTimeout(() => { d.classList.remove('bad'); v = []; draw(); }, 500); } }, 200); };
    (sym ? PICTURES.map((_, i) => i) : [1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0]).forEach((n, i) => { const e = document.createElement('button'); e.style.background = PAL[i % 6]; e.textContent = sym ? PICTURES[n] : n; e.onclick = () => { if (n === '←') { v.pop(); draw(); } else add(n); }; k.append(e); });
    ui.padKey = e => { if (!sym && /^\d$/.test(e.key)) add(+e.key); else if (e.key === 'Backspace') { v.pop(); draw(); } }; ui.padClose = close; ui.typing = true; draw();
  },
  closePad() { if (!ui.typing) return; ui.typing = false; ui.padKey = null; $('#pad').className = 'modal'; ui.padClose?.(); },
};
