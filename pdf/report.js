/* Illuminate PDF report generator.
   Draws the report with jsPDF as real text, tables and shapes (no screenshots): a cover page, a clickable
   table of contents, running headers and footers, and one numbered chapter per report section.
   Input is the same HTML the app already builds for export (buildProfilePdfHTML), attached to the page so
   that colours, column layouts and hidden elements can be read from it. Loaded only when a PDF is made. */
(function () {
  'use strict';

  var PAGE_W = 210, PAGE_H = 297, MX = 16;
  var TOP = 22, BOTTOM = PAGE_H - 18, BODY_H = BOTTOM - TOP, CONTENT_W = PAGE_W - 2 * MX;
  var PT = 0.352778; // mm per point
  var PLUM = [92, 52, 91], GOLD = [184, 134, 53], INK = [24, 32, 48], MUTED = [105, 115, 134],
      LINE = [222, 216, 205], SAND = [245, 243, 236], WHITE = [255, 255, 255];
  var SKIP_TAGS = { BUTTON: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, SCRIPT: 1, STYLE: 1, LABEL: 1, OPTION: 1, NOSCRIPT: 1 };
  var CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/;
  var TOKEN = /\s+|[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+/g;

  var pdf, widthCache, glyphCache, imageCache;

  // ---------- text ----------
  function setFont(bold) { pdf.setFont('ns', bold ? 'bold' : 'normal'); }

  function hasGlyph(ch, bold) {
    var key = (bold ? 'b' : 'r') + ch;
    if (!(key in glyphCache)) {
      setFont(bold);
      var cp = ch.codePointAt(0), meta = pdf.getFont().metadata;
      glyphCache[key] = cp < 0x10000 && !!(meta && meta.characterToGlyph && meta.characterToGlyph(cp));
    }
    return glyphCache[key];
  }

  // A character the embedded font lacks (an emoji, a planet sign, a rare name character) is drawn by the
  // browser onto a small canvas and placed as an image, so nothing is silently dropped from the report.
  function charImage(ch, color) {
    var key = ch + color.join(',');
    if (!(key in imageCache)) {
      var c = document.createElement('canvas'), g = c.getContext && c.getContext('2d');
      if (!g) { imageCache[key] = null; return null; }
      var font = '64px "Segoe UI Symbol","Segoe UI Emoji","Noto Sans Symbols",sans-serif';
      g.font = font;
      var w = Math.max(1, Math.ceil(g.measureText(ch).width));
      c.width = w; c.height = 84;
      g.font = font; g.textBaseline = 'alphabetic';
      g.fillStyle = 'rgb(' + color.join(',') + ')';
      g.fillText(ch, 0, 66);
      imageCache[key] = { data: c.toDataURL('image/png'), ratio: w / 64 };
    }
    return imageCache[key];
  }

  function unitWidth(text, bold) {
    var key = (bold ? 'b' : 'r') + text;
    if (!(key in widthCache)) { setFont(bold); widthCache[key] = pdf.getStringUnitWidth(text); }
    return widthCache[key];
  }

  // Splits a word into pieces the font can draw and single characters that need an image.
  function pieces(word, run) {
    var out = [], buf = '';
    Array.from(word).forEach(function (ch) {
      var cp = ch.codePointAt(0);
      if (cp === 0xfe0f || cp === 0x200d || cp === 0x200b) return;
      if (hasGlyph(ch, run.b)) { buf += ch; return; }
      if (buf) { out.push({ t: buf, w: unitWidth(buf, run.b) * run.s * PT }); buf = ''; }
      var img = charImage(ch, run.c);
      if (img) out.push({ img: img, w: img.ratio * run.s * PT });
    });
    if (buf) out.push({ t: buf, w: unitWidth(buf, run.b) * run.s * PT });
    return out;
  }

  // runs: [{t, b, s (pt), c [r,g,b], bg}] plus {br:true}. Returns one atom per wrapped line.
  function textAtoms(runs, width, align) {
    var lines = [], line = [], used = 0, pendingSpace = null;
    function flush(force) {
      if (line.length || force) lines.push({ items: line, w: used, size: force && !line.length ? 7 : 0 });
      line = []; used = 0; pendingSpace = null;
    }
    runs.forEach(function (run) {
      if (run.br) { flush(true); return; }
      (run.t.match(TOKEN) || []).forEach(function (tok) {
        if (/^\s+$/.test(tok)) { if (line.length) pendingSpace = run; return; }
        var ps = pieces(tok, run), w = ps.reduce(function (a, p) { return a + p.w; }, 0);
        var space = pendingSpace ? unitWidth(' ', pendingSpace.b) * pendingSpace.s * PT : 0;
        if (line.length && used + space + w > width + 0.05 && !/^[,.;:!?)\]%，。；：！？）】、]/.test(tok)) { flush(); space = 0; }
        if (space) { line.push({ t: ' ', w: space, run: pendingSpace }); used += space; }
        pendingSpace = null;
        ps.forEach(function (p) {
          // A single unbroken word wider than the column is cut character by character.
          if (p.t && p.w > width) {
            Array.from(p.t).forEach(function (ch) {
              var cw = unitWidth(ch, run.b) * run.s * PT;
              if (line.length && used + cw > width) flush();
              line.push({ t: ch, w: cw, run: run }); used += cw;
            });
            return;
          }
          p.run = run; line.push(p); used += p.w;
        });
      });
    });
    flush();
    return lines.map(function (ln) {
      var size = ln.items.reduce(function (a, p) { return Math.max(a, p.run.s); }, 0) || ln.size || 8;
      var h = size * PT * 1.42;
      var offset = align === 'center' ? Math.max(0, (width - ln.w) / 2) : align === 'right' ? Math.max(0, width - ln.w) : 0;
      return { h: h, ops: [function (x, y) { drawLine(ln.items, x + offset, y + h * 0.74); }] };
    });
  }

  // Neighbouring pieces in the same style are written as one string, which keeps text searchable and the file small.
  function drawLine(items, x, base) {
    var i = 0;
    while (i < items.length) {
      var p = items[i], run = p.run;
      if (p.img) {
        var h = run.s * PT * 1.31;
        if (run.bg) { fill(run.bg); pdf.roundedRect(x - 0.6, base - run.s * PT * 0.98, p.w + 1.2, run.s * PT * 1.3, 0.8, 0.8, 'F'); }
        pdf.addImage(p.img.data, 'PNG', x, base - run.s * PT * 1.03, p.w, h, undefined, 'FAST');
        x += p.w; i++; continue;
      }
      var text = p.t, w = p.w;
      for (i++; i < items.length && items[i].run === run && !items[i].img; i++) { text += items[i].t; w += items[i].w; }
      if (run.bg) { fill(run.bg); pdf.roundedRect(x - 0.6, base - run.s * PT * 0.98, w + 1.2, run.s * PT * 1.3, 0.8, 0.8, 'F'); }
      setFont(run.b); pdf.setFontSize(run.s);
      pdf.setTextColor(run.c[0], run.c[1], run.c[2]);
      pdf.text(text, x, base);
      x += w;
    }
  }

  // ---------- shapes ----------
  function fill(c) { pdf.setFillColor(c[0], c[1], c[2]); }
  function stroke(c, w) { pdf.setDrawColor(c[0], c[1], c[2]); pdf.setLineWidth(w || 0.2); }
  function space(h) { return { h: h, ops: [], space: true }; }

  function color(value) {
    var m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s\/]+([\d.]+))?/.exec(value || '');
    if (!m) return null;
    var a = m[4] === undefined ? 1 : parseFloat(m[4]);
    if (a === 0) return null;
    return [0, 1, 2].map(function (i) { return Math.round(parseFloat(m[i + 1]) * a + 255 * (1 - a)); });
  }
  function nearWhite(c) { return c[0] > 250 && c[1] > 250 && c[2] > 250; }

  function boxStyle(cs) {
    var bg = color(cs.backgroundColor) || (/gradient/.test(cs.backgroundImage || '') ? color(cs.backgroundImage) : null);
    var top = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
    var left = parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none';
    var right = parseFloat(cs.borderRightWidth) > 0 && cs.borderRightStyle !== 'none';
    var box = { fill: bg && !nearWhite(bg) ? bg : null, border: null, bar: null };
    if (top && left && right) box.border = color(cs.borderTopColor);
    else if (left && parseFloat(cs.borderLeftWidth) >= 2) box.bar = color(cs.borderLeftColor);
    return box.fill || box.border || box.bar ? box : null;
  }

  function paintBox(box, x, y, w, h, first, last) {
    if (box.fill) { fill(box.fill); pdf.rect(x, y, w, h + (last ? 0 : 0.12), 'F'); }
    if (box.border) {
      stroke(box.border, 0.25);
      pdf.line(x, y, x, y + h); pdf.line(x + w, y, x + w, y + h);
      if (first) pdf.line(x, y, x + w, y);
      if (last) pdf.line(x, y + h, x + w, y + h);
    }
    if (box.bar) { fill(box.bar); pdf.rect(x, y, 0.9, h, 'F'); }
  }

  function shift(atoms, dx) {
    atoms.forEach(function (a) {
      a.ops = a.ops.map(function (op) { return function (x, y) { op(x + dx, y); }; });
    });
    return atoms;
  }

  function hasInk(atoms) { return atoms.some(function (a) { return !a.space; }); }

  // Wraps atoms in a box that survives page breaks (each atom paints its own slice of the background).
  function boxed(atoms, box, width, pad) {
    var all = [space(pad)].concat(shift(atoms, pad + (box.bar ? 0.8 : 0)), [space(pad)]);
    all.forEach(function (a, i) {
      var first = i === 0, last = i === all.length - 1;
      a.space = false;
      a.ops.unshift(function (x, y) { paintBox(box, x, y, width, a.h, first, last); });
      if (i < 2 || i === all.length - 2) a.keep = true; // no lone padding slice on the next page
    });
    return all;
  }

  function stackHeight(atoms) { return atoms.reduce(function (s, a) { return s + a.h; }, 0); }
  function drawStack(atoms, x, y) { atoms.forEach(function (a) { a.ops.forEach(function (op) { op(x, y); }); y += a.h; }); }
  function trim(atoms) {
    while (atoms.length && atoms[0].space) atoms.shift();
    while (atoms.length && atoms[atoms.length - 1].space) atoms.pop();
    return atoms;
  }

  // ---------- reading the HTML ----------
  function styleOf(el) { return window.getComputedStyle(el); }
  function hidden(el) {
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.classList.contains('pdf-exclude') || el.classList.contains('needs-input-badge') || el.classList.contains('hidden') || el.classList.contains('section-chevron')) return true;
    if (el.classList.contains('subsection-toggle-summary') || el.classList.contains('pastDrawsBrowser')) return true;
    return styleOf(el).display === 'none';
  }
  function ptSize(cs, ctx) { return Math.max(6, Math.min(20, (parseFloat(cs.fontSize) || 13) * 0.72)) * ctx.scale; }
  function textRun(text, el, ctx, bg) {
    var cs = styleOf(el);
    var w = cs.fontWeight;
    var c = color(cs.color) || INK;
    if (nearWhite(c) && !ctx.dark && !(bg && bg[0] + bg[1] + bg[2] < 450)) c = INK;
    if (cs.textTransform === 'uppercase') text = text.toUpperCase();
    return { t: text, b: w === 'bold' || parseInt(w, 10) >= 600, s: ptSize(cs, ctx), c: c, bg: bg || null };
  }

  function isBlock(el) {
    if (el.tagName === 'TABLE' || el.tagName === 'UL' || el.tagName === 'OL' || el.tagName === 'DIV' && !/^inline/.test(styleOf(el).display)) return true;
    if (el.tagName.toLowerCase() === 'svg' || /^H[1-6]$/.test(el.tagName) || el.tagName === 'HR') return true;
    var d = styleOf(el).display;
    if (d === 'block' || d === 'flex' || d === 'grid' || d === 'table' || d === 'list-item') return true;
    return !!el.querySelector('div,table,ul,ol');
  }

  function inlineRuns(el, ctx, out, bg, only) {
    Array.from(only || el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { if (n.nodeValue) out.push(textRun(n.nodeValue.replace(/\s+/g, ' '), el, ctx, bg)); return; }
      if (n.nodeType !== 1) return;
      if (n.tagName === 'BR') { out.push({ br: true }); return; }
      if (hidden(n)) return;
      var cs = styleOf(n);
      var chip = /^inline-/.test(cs.display);
      var chipBg = chip ? color(cs.backgroundColor) : null;
      if (chipBg && nearWhite(chipBg)) chipBg = null;
      if (chip) out.push(textRun(' ', el, ctx));
      inlineRuns(n, ctx, out, chipBg || bg);
      if (chip) out.push(textRun(' ', el, ctx));
    });
  }

  // The children of an element, laid out into the given width.
  function contents(el, width, ctx) {
    var atoms = [], runs = [];
    function flush() {
      if (runs.some(function (r) { return r.br || r.t.trim(); })) {
        while (runs.length && (runs[0].br || !runs[0].t.trim())) runs.shift();
        while (runs.length && (runs[runs.length - 1].br || !runs[runs.length - 1].t.trim())) runs.pop();
        var align = styleOf(el).textAlign;
        atoms = atoms.concat(textAtoms(runs, width, align));
      }
      runs = [];
    }
    Array.from(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { if (n.nodeValue) runs.push(textRun(n.nodeValue.replace(/\s+/g, ' '), el, ctx)); return; }
      if (n.nodeType !== 1) return;
      if (n.tagName === 'BR') { runs.push({ br: true }); return; }
      if (hidden(n)) return;
      if (n.classList.contains('pill') && !n.closest('td,th') && !(n.nextSibling && n.nextSibling.nodeType === 3 && n.nextSibling.nodeValue.trim())) {
        flush();
        atoms = atoms.concat(heading(n, width, ctx));
        return;
      }
      if (!isBlock(n)) { inlineRuns(el, ctx, runs, null, [n]); return; }
      flush();
      var next = block(n, width, ctx);
      if (n.tagName === 'TABLE' && next.length) {
        if (atoms.length) atoms[atoms.length - 1].keep = true;
        next[0].keep = true;
      }
      atoms = atoms.concat(next);
    });
    flush();
    return atoms;
  }

  function block(el, width, ctx) {
    var tag = el.tagName.toUpperCase();
    if (tag === 'TABLE') return [space(1.5)].concat(table(el, width, ctx), [space(2.5)]);
    if (tag === 'SVG') return picture(el, width);
    if (tag === 'HR') return [space(2), { h: 0.3, ops: [function (x, y) { stroke(LINE, 0.3); pdf.line(x, y, x + width, y); }] }, space(2)];
    if (tag === 'UL' || tag === 'OL') return list(el, width, ctx);
    if (/^H[1-6]$/.test(tag)) return heading(el, width, ctx);
    if (el.classList.contains('toto-balls')) return balls(el, width, ctx);
    var cs = styleOf(el);
    // A short label that introduces a list stays on the same page as its first item.
    if (el.dataset && el.dataset.keep) { var label = contents(el, width, ctx); label.forEach(function (a) { a.keep = true; }); return label; }
    var box = boxStyle(cs);
    var dark = box && box.fill && box.fill[0] + box.fill[1] + box.fill[2] < 330;
    var inner = dark ? { scale: ctx.scale, dark: true } : ctx;
    var pad = box ? 2.4 * Math.min(1, ctx.scale) : 0;
    var innerW = width - 2 * pad - (box && box.bar ? 0.8 : 0);
    var atoms = columns(el, cs, innerW, inner) || contents(el, innerW, inner);
    if (!hasInk(atoms)) return [];
    if (box) return boxed(trim(atoms), box, width, pad).concat([space(2.2)]);
    return atoms.concat([space(parseFloat(cs.marginBottom) > 0 ? 1.4 : 0.3)]);
  }

  function heading(el, width, ctx) {
    var level = parseInt(el.tagName.slice(1), 10) || 3;
    var size = (level <= 2 ? 13 : level === 3 ? 11.5 : 10) * ctx.scale;
    var runs = [];
    inlineRuns(el, ctx, runs);
    runs.forEach(function (r) { if (!r.br) { r.s = size; r.b = true; r.c = ctx.dark ? WHITE : PLUM; } });
    var atoms = textAtoms(runs, width);
    if (!atoms.length) return [];
    atoms.forEach(function (a) { a.keep = true; });
    return [space(level <= 3 ? 3 : 2)].concat(atoms, [{ h: 1.2, ops: [], space: true, keep: true }]);
  }

  function list(el, width, ctx) {
    var atoms = [], n = 0;
    Array.from(el.children).forEach(function (li) {
      if (hidden(li)) return;
      var indent = 4.2 * ctx.scale;
      var item = trim(contents(li, width - indent, ctx));
      if (!item.length) return;
      n++;
      shift(item, indent);
      var label = el.tagName === 'OL' ? n + '.' : null, h = item[0].h, s = ptSize(styleOf(li), ctx);
      var ink = ctx.dark ? WHITE : GOLD;
      item[0].ops.push(function (x, y) {
        if (label) { setFont(true); pdf.setFontSize(s); pdf.setTextColor(ink[0], ink[1], ink[2]); pdf.text(label, x, y + h * 0.74); }
        else { fill(ink); pdf.circle(x + 1.3, y + h * 0.5, 0.55, 'F'); }
      });
      atoms = atoms.concat(item, [space(0.6)]);
    });
    return atoms.concat([space(1)]);
  }

  // TOTO numbers are drawn as balls, as on screen.
  function balls(el, width, ctx) {
    var items = Array.from(el.children).filter(function (c) { return !hidden(c); }).map(function (c) {
      var cs = styleOf(c);
      return { t: c.textContent.trim(), bg: color(cs.backgroundColor) || color(cs.backgroundImage) || SAND, c: color(cs.color) || INK };
    });
    if (!items.length) return [];
    var d = 7 * ctx.scale, gap = 1.6, per = Math.max(1, Math.floor((width + gap) / (d + gap))), atoms = [];
    for (var i = 0; i < items.length; i += per) {
      (function (row) {
        atoms.push({ h: d + gap, ops: [function (x, y) {
          row.forEach(function (b, k) {
            var cx = x + k * (d + gap) + d / 2, cy = y + d / 2;
            fill(b.bg); stroke(GOLD, 0.25); pdf.circle(cx, cy, d / 2, 'FD');
            setFont(true); pdf.setFontSize(8 * ctx.scale); pdf.setTextColor(b.c[0], b.c[1], b.c[2]);
            pdf.text(b.t, cx, cy + 1 * ctx.scale, { align: 'center' });
          });
        }] });
      })(items.slice(i, i + per));
    }
    return atoms;
  }

  // Grid and side-by-side flex containers: cells keep the on-screen column positions, scaled to the page.
  function columns(el, cs, width, ctx) {
    var grid = cs.display === 'grid' || cs.display === 'inline-grid';
    var flex = (cs.display === 'flex' || cs.display === 'inline-flex') && !/column/.test(cs.flexDirection);
    if (!grid && !flex) return null;
    if (Array.from(el.childNodes).some(function (n) { return n.nodeType === 3 && n.nodeValue.trim(); })) return null;
    var kids = Array.from(el.children).filter(function (k) { return !hidden(k); });
    if (kids.length < 2) return null;
    if (kids.some(function (k) { return k.tagName.toUpperCase() === 'SVG'; })) return null;
    // A wrapping row of short chips reads better as running text.
    if (flex && cs.flexWrap === 'wrap' && kids.every(function (k) { return k.textContent.trim().length < 28 && !k.querySelector('div,table,ul'); })) {
      var runs = [];
      kids.forEach(function (k) { inlineRuns(el, ctx, runs, null, [k]); runs.push({ t: '   ', b: false, s: 8 * ctx.scale, c: INK }); });
      return textAtoms(runs, width);
    }
    var base = el.getBoundingClientRect();
    if (!base.width) return null;
    var k = width / base.width;
    var cells = kids.map(function (kid) {
      var r = kid.getBoundingClientRect();
      return { el: kid, left: r.left - base.left, right: r.right - base.left, top: r.top, bottom: r.bottom };
    }).sort(function (a, b) { return a.top - b.top || a.left - b.left; });

    var rows = [];
    if (grid) {
      cells.forEach(function (c) { if (!rows.some(function (t) { return Math.abs(t - c.top) < 4; })) rows.push(c.top); });
      cells.forEach(function (c) {
        c.row = rows.findIndex(function (t) { return Math.abs(t - c.top) < 4; });
        c.span = Math.max(1, rows.filter(function (t, i) { return i >= c.row && t < c.bottom - 4; }).length);
      });
    } else {
      var rowBottom = -Infinity, row = -1;
      cells.forEach(function (c) {
        if (c.top >= rowBottom - 2) { row++; rowBottom = c.bottom; rows.push(c.top); }
        c.row = row; c.span = 1;
      });
      // Flex cells are only as wide as their text on screen; let each one run to the next so it does not wrap early.
      cells.forEach(function (c) {
        if (boxStyle(styleOf(c.el))) return;
        var next = cells.filter(function (o) { return o.row === c.row && o.left > c.left; }).map(function (o) { return o.left; });
        c.right = next.length ? Math.min.apply(null, next) - 6 : base.width;
      });
    }

    cells.forEach(function (c) {
      var cellStyle = styleOf(c.el);
      c.x = c.left * k;
      c.w = Math.max(8, (c.right - c.left) * k - (flex ? 0 : 0.2));
      c.box = boxStyle(cellStyle);
      // A small coloured badge stays small instead of growing with the page.
      if (c.box && c.right - c.left < 40) c.w = Math.min(c.w, (c.right - c.left) * 0.28);
      c.pad = c.box ? Math.min(2, c.w * 0.06) : 0;
      var dark = c.box && c.box.fill && c.box.fill[0] + c.box.fill[1] + c.box.fill[2] < 330;
      var cellCtx = { scale: ctx.scale * (c.w < 24 ? 0.82 : c.w < 40 ? 0.9 : 1), dark: dark || ctx.dark };
      var inner = c.w - 2 * c.pad;
      c.atoms = trim(/^(TABLE|UL|OL|svg)$/.test(c.el.tagName) || c.el.classList.contains('toto-balls')
        ? block(c.el, inner, cellCtx)
        : columns(c.el, cellStyle, inner, cellCtx) || contents(c.el, inner, cellCtx));
      c.h = stackHeight(c.atoms) + 2 * c.pad;
    });

    var heights = rows.map(function () { return 0; });
    cells.forEach(function (c) { if (c.span === 1) heights[c.row] = Math.max(heights[c.row], c.h); });
    cells.forEach(function (c) {
      if (c.span < 2) return;
      var have = 0;
      for (var i = c.row; i < c.row + c.span; i++) have += heights[i] + (i > c.row ? 1.6 : 0);
      if (c.h > have) heights[c.row + c.span - 1] += c.h - have;
    });

    function paint(c, x, y, h) {
      if (c.box) paintBox(c.box, x + c.x, y, c.w, h, true, true);
      drawStack(c.atoms, x + c.x + c.pad, y + c.pad);
    }
    var gap = 1.6;
    var spanning = cells.some(function (c) { return c.span > 1; });
    var tooTall = heights.some(function (h) { return h > BODY_H * 0.55; }) ||
      (spanning && stackHeight(heights.map(function (h) { return { h: h + gap }; })) > BODY_H);
    if (tooTall) {
      // Too tall to sit side by side on a page: print the cells one after another at full width.
      var seq = [];
      kids.forEach(function (kid) { seq = seq.concat(block(kid, width, ctx)); });
      return seq;
    }
    if (spanning) {
      var tops = [], y = 0;
      heights.forEach(function (h) { tops.push(y); y += h + gap; });
      return [{ h: y, ops: [function (x, top) {
        cells.forEach(function (c) {
          var h = 0;
          for (var i = c.row; i < c.row + c.span; i++) h += heights[i] + (i > c.row ? gap : 0);
          paint(c, x, top + tops[c.row], h);
        });
      }] }];
    }
    return heights.map(function (h, i) {
      var rowCells = cells.filter(function (c) { return c.row === i; });
      return { h: h + gap, ops: [function (x, y) { rowCells.forEach(function (c) { paint(c, x, y, h); }); }] };
    });
  }

  function table(el, width, ctx) {
    var rows = Array.from(el.rows || []).filter(function (r) { return !hidden(r); });
    if (!rows.length) return [];
    var ncols = 0;
    var grid = rows.map(function (r) {
      var col = 0;
      var cells = Array.from(r.cells).filter(function (c) { return styleOf(c).display !== 'none'; }).map(function (c) {
        var o = { el: c, col: col, span: c.colSpan || 1 };
        col += o.span;
        return o;
      });
      ncols = Math.max(ncols, col);
      return { row: r, cells: cells };
    });
    var scale = ctx.scale * (ncols >= 8 ? 0.82 : ncols >= 6 ? 0.9 : 0.96);
    var pad = 1.3;
    var longest = [], weight = [], i;
    for (i = 0; i < ncols; i++) { longest.push(4); weight.push(4); }
    grid.forEach(function (g) {
      g.cells.forEach(function (c) {
        if (c.span !== 1) return;
        var text = c.el.textContent.trim().replace(/\s+/g, ' ');
        var size = 9 * scale;
        text.split(' ').forEach(function (word) {
          if (CJK.test(word)) word = word.slice(0, 2);
          longest[c.col] = Math.max(longest[c.col], Math.min(40, unitWidth(word, true) * size * PT));
        });
        weight[c.col] = Math.max(weight[c.col], Math.min(70, text.length));
      });
    });
    var mins = longest.map(function (w) { return w + 2 * pad; });
    var minSum = mins.reduce(function (a, b) { return a + b; }, 0);
    var shares = weight.map(function (w) { return Math.pow(w, 0.75); });
    var shareSum = shares.reduce(function (a, b) { return a + b; }, 0);
    var widths = minSum >= width
      ? mins.map(function (m) { return m * width / minSum; })
      : mins.map(function (m, j) { return m + (width - minSum) * shares[j] / shareSum; });
    var xs = [0];
    widths.forEach(function (w) { xs.push(xs[xs.length - 1] + w); });

    var head = null, atoms = [];
    grid.forEach(function (g, ri) {
      var isHead = g.cells.length && g.cells.every(function (c) { return c.el.tagName === 'TH'; }) && ri === 0;
      var rowBg = color(styleOf(g.row).backgroundColor);
      var cells = g.cells.map(function (c) {
        var w = xs[Math.min(ncols, c.col + c.span)] - xs[c.col];
        var bg = color(styleOf(c.el).backgroundColor) || rowBg || (isHead ? SAND : null);
        var dark = bg && bg[0] + bg[1] + bg[2] < 330;
        var a = trim(contents(c.el, w - 2 * pad, { scale: scale, dark: dark }));
        return { x: xs[c.col], w: w, atoms: a, bg: bg };
      });
      var h = Math.max.apply(null, cells.map(function (c) { return stackHeight(c.atoms); }).concat([3])) + 2 * pad * 0.8;
      var atom = { h: h, keep: isHead, ops: [function (x, y) {
        cells.forEach(function (c) {
          if (c.bg && !nearWhite(c.bg)) { fill(c.bg); pdf.rect(x + c.x, y, c.w, h, 'F'); }
          drawStack(c.atoms, x + c.x + pad, y + pad * 0.8);
          stroke(LINE, 0.2); pdf.rect(x + c.x, y, c.w, h, 'S');
        });
      }] };
      if (isHead) head = atom;
      else if (head) atom.head = head;
      atoms.push(atom);
    });
    return atoms;
  }

  // The few drawings in the report (hexagrams, astrology wheels) are placed as small images.
  function picture(svg, width) {
    var r = svg.getBoundingClientRect();
    var vb = (svg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
    var w = r.width || vb[2];
    var h = vb[2] > 0 && vb[3] > 0 ? w * vb[3] / vb[2] : r.height;
    if (!w || !h) return [];
    var wmm = Math.min(width, w * 0.5), hmm = wmm * h / w;
    var clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', w * 6); clone.setAttribute('height', h * 6);
    // Padding and borders meant for the screen would push part of the drawing outside the image.
    clone.style.padding = '0'; clone.style.border = 'none'; clone.style.margin = '0';
    var root = styleOf(document.documentElement);
    var src = clone.outerHTML.replace(/var\((--[\w-]+)\)/g, function (m, name) { return root.getPropertyValue(name).trim() || '#000'; });
    var holder = { data: null };
    var ready = new Promise(function (resolve) {
      var img = new Image(), done = function () { clearTimeout(timer); resolve(); }, timer = setTimeout(resolve, 3000);
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = w * 6; c.height = h * 6;
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        holder.data = c.toDataURL('image/jpeg', 0.9);
        done();
      };
      img.onerror = done;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    });
    pending.push(ready);
    return [{ h: hmm + 3, ops: [function (x, y) {
      if (holder.data) pdf.addImage(holder.data, 'JPEG', x + (width - wmm) / 2, y + 1.5, wmm, hmm, undefined, 'FAST');
    }] }];
  }
  var pending = [];

  // ---------- chapters ----------
  function cleanTitle(text) {
    return (text || '').replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F▸▶▼⭐]/gu, '').replace(/\s+/g, ' ').trim();
  }

  // One chapter per top-level block of the export HTML. Each on-screen tab begins with a "Details Summary"
  // block, which marks the start of a new part in the table of contents.
  function chapters(root, labels) {
    var list = [], part = labels.parts[0], partNo = 0;
    var nodes = Array.from(root.children).filter(function (n) { return !hidden(n); });
    nodes.forEach(function (node) {
      if (node.querySelector('h1')) return; // the on-screen title block: the cover page replaces it
      var summary = node.querySelector('.section-summary');
      var body = node.querySelector('.section-details-body');
      var title, skip = null;
      if (node.classList.contains('section-details') && summary && body) {
        title = cleanTitle(summary.textContent);
        if (/^(Details Summary|详细摘要|详情摘要|详细总结)$/.test(title)) {
          partNo++;
          part = labels.parts[Math.min(partNo, labels.parts.length - 1)];
          title = part + ' — ' + labels.summary;
        }
        if (/^(Lucky Numbers|幸运号码|Detailed Reading|详细解读|Family Summary|家庭概览|Personal Assets|个人资产)/.test(title)) part = labels.parts[labels.parts.length - 1];
      } else {
        var h = node.querySelector('h2');
        var pill = node.querySelector('.pill');
        if (h) { title = cleanTitle(h.textContent); skip = h; }
        else if (node.tagName === 'ARTICLE' && node.querySelector('[style*="#292c44"]')) { title = labels.overview; skip = node.querySelector('[style*="#292c44"]'); }
        else if (node.tagName === 'ARTICLE' && pill) { title = cleanTitle(pill.textContent); skip = pill; }
        else if (node.tagName === 'ARTICLE') title = labels.overview;
        else return; // the closing disclaimer: printed on the cover
        body = node;
      }
      list.push({ title: title, body: body, skip: skip, part: part, newPage: !!(node.dataset && node.dataset.newPage) });
    });
    return list;
  }

  // ---------- pages ----------
  function mark(x, y, r) { // the diamond brand mark
    fill(GOLD);
    pdf.lines([[r, r], [-r, r], [-r, -r]], x, y - r, [1, 1], 'F', true);
  }
  function label(text, x, y, size, c, bold, opts) {
    var runs = [{ t: text, b: !!bold, s: size, c: c }];
    var width = pieces(text, runs[0]).reduce(function (a, p) { return a + p.w; }, 0);
    var align = opts && opts.align;
    var x0 = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    drawLine(pieces(text, runs[0]).map(function (p) { p.run = runs[0]; return p; }), x0, y);
    return width;
  }
  function wrapped(text, x, y, width, size, c, bold, align) {
    var atoms = textAtoms([{ t: text, b: !!bold, s: size, c: c }], width, align);
    drawStack(atoms, x, y);
    return stackHeight(atoms);
  }

  function cover(meta) {
    fill([41, 44, 68]); pdf.rect(0, 0, PAGE_W, 168, 'F');
    fill(PLUM); pdf.rect(0, 150, PAGE_W, 18, 'F');
    fill(GOLD); pdf.rect(0, 168, PAGE_W, 1.6, 'F');
    stroke(GOLD, 0.35); pdf.rect(9, 9, PAGE_W - 18, PAGE_H - 18, 'S');
    mark(PAGE_W / 2, 38, 8);
    label('ILLUMINATE', PAGE_W / 2, 58, 15, GOLD, true, { align: 'center' });
    var y = 76;
    y += wrapped(meta.title, MX, y, CONTENT_W, 25, WHITE, true, 'center') + 8;
    stroke(GOLD, 0.5); pdf.line(PAGE_W / 2 - 22, y, PAGE_W / 2 + 22, y);
    y += 7;
    y += wrapped(meta.name, MX, y, CONTENT_W, 20, WHITE, true, 'center') + 2;
    if (meta.subtitle) wrapped(meta.subtitle, MX, y, CONTENT_W, 11, [222, 214, 232], false, 'center');
    var ry = 188;
    meta.details.forEach(function (d) {
      label(d[0], PAGE_W / 2 - 6, ry, 9, MUTED, false, { align: 'right' });
      var h = wrapped(d[1], PAGE_W / 2, ry - 4, PAGE_W / 2 - MX - 4, 10, INK, true);
      ry += Math.max(8.5, h + 3);
    });
    wrapped(meta.disclaimer, MX + 10, PAGE_H - 32, CONTENT_W - 20, 8, MUTED, false, 'center');
  }

  function headerFooter(page, total, chapterTitle, meta) {
    pdf.setPage(page);
    mark(MX + 2, 11.5, 2.2);
    label('ILLUMINATE', MX + 6.5, 13, 9, PLUM, true);
    var right = meta.name + (chapterTitle ? '  ·  ' + chapterTitle : '');
    while (right.length > 20 && unitWidth(right, false) * 8 * PT > CONTENT_W - 45) right = right.slice(0, -2);
    label(right, PAGE_W - MX, 13, 8, MUTED, false, { align: 'right' });
    stroke(GOLD, 0.4); pdf.line(MX, 16, PAGE_W - MX, 16);
    stroke(LINE, 0.25); pdf.line(MX, PAGE_H - 14, PAGE_W - MX, PAGE_H - 14);
    label(meta.footer, MX, PAGE_H - 9.5, 7.5, MUTED);
    label(meta.pageOf(page, total), PAGE_W - MX, PAGE_H - 9.5, 8, PLUM, true, { align: 'right' });
  }

  function contentsPages(list, firstPage, meta) {
    var page = firstPage, y = TOP + 6, part = null;
    pdf.setPage(page);
    label(meta.contents, MX, y + 2, 20, PLUM, true);
    stroke(GOLD, 0.8); pdf.line(MX, y + 6, MX + 24, y + 6);
    y += 14;
    list.forEach(function (ch, i) {
      var newPart = ch.part !== part;
      if (y + (newPart ? 15 : 7) > BOTTOM) { pdf.setPage(++page); y = TOP + 6; }
      if (newPart) {
        part = ch.part;
        y += 3;
        label(part.toUpperCase(), MX, y + 3, 8.5, GOLD, true);
        y += 7;
      }
      label(String(i + 1), MX + 5, y + 3, 9, MUTED, false, { align: 'right' });
      var w = label(ch.title, MX + 9, y + 3, 10, INK);
      var num = String(ch.page);
      label(num, PAGE_W - MX, y + 3, 10, PLUM, true, { align: 'right' });
      stroke(LINE, 0.3); pdf.setLineDashPattern([0.3, 1.2], 0);
      pdf.line(MX + 11 + w, y + 3, PAGE_W - MX - 8, y + 3);
      pdf.setLineDashPattern([], 0);
      pdf.link(MX, y - 1, CONTENT_W, 5.6, { pageNumber: ch.page });
      y += 6;
    });
  }

  function contentsPageCount(list) {
    var pages = 1, y = TOP + 20, part = null;
    list.forEach(function (ch) {
      var newPart = ch.part !== part;
      if (y + (newPart ? 15 : 7) > BOTTOM) { pages++; y = TOP + 6; }
      if (newPart) { part = ch.part; y += 10; }
      y += 6;
    });
    return pages;
  }

  function nextTick() { return new Promise(function (resolve) { setTimeout(resolve, 0); }); }

  // opts: { root, meta, labels, onProgress, contents (false = no contents page) }. Resolves to the finished jsPDF document.
  async function build(opts) {
    var fonts = window.IlluminatePdfFonts;
    var meta = opts.meta, labels = opts.labels, progress = opts.onProgress || function () {};
    pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
    widthCache = {}; glyphCache = {}; imageCache = {}; pending = [];
    pdf.addFileToVFS('ns-regular.ttf', fonts.regular); pdf.addFont('ns-regular.ttf', 'ns', 'normal');
    pdf.addFileToVFS('ns-bold.ttf', fonts.bold); pdf.addFont('ns-bold.ttf', 'ns', 'bold');

    var list = chapters(opts.root, labels);
    if (!list.length) return null;
    cover(meta);
    var tocPages = opts.contents === false ? 0 : contentsPageCount(list);
    for (var t = 0; t < tocPages; t++) pdf.addPage();

    var page = pdf.getNumberOfPages(), y = BOTTOM, pageTitle = {};
    function newPage(title) { pdf.addPage(); page++; y = TOP; pageTitle[page] = title; }

    for (var i = 0; i < list.length; i++) {
      var ch = list[i];
      progress(ch.title, 10 + (i / list.length) * 80, i + 1, list.length);
      await nextTick();
      if (ch.skip) ch.skip.style.display = 'none';
      var atoms = trim(contents(ch.body, CONTENT_W, { scale: 1 }));
      if (pending.length) { await Promise.all(pending); pending = []; }

      if (i === 0 || ch.newPage || y > BOTTOM - 60) newPage(ch.title);
      else y += 7;
      ch.page = page;
      pdf.setPage(page);
      fill(PLUM); pdf.roundedRect(MX, y, 9, 9, 1.5, 1.5, 'F');
      label(String(i + 1), MX + 4.5, y + 6.2, 10, WHITE, true, { align: 'center' });
      var th = wrapped(ch.title, MX + 12, y + 1, CONTENT_W - 12, 15, PLUM, true);
      y += Math.max(9, th + 1) + 2;
      stroke(GOLD, 0.6); pdf.line(MX, y, PAGE_W - MX, y);
      y += 4;

      for (var a = 0; a < atoms.length; a++) {
        var atom = atoms[a];
        if (atom.space && y <= TOP + 0.1) continue;
        var need = atom.h;
        for (var j = a; atoms[j] && atoms[j].keep && atoms[j + 1] && need < BODY_H / 2; j++) need += atoms[j + 1].h;
        if (need > BODY_H) need = atom.h;
        if (y + need > BOTTOM && y > TOP + 0.1) {
          if (atom.space) { y = BOTTOM; continue; }
          newPage(ch.title);
          if (atom.head) { for (var o = 0; o < atom.head.ops.length; o++) atom.head.ops[o](MX, y); y += atom.head.h; }
        }
        for (var k = 0; k < atom.ops.length; k++) atom.ops[k](MX, y);
        y += atom.h;
      }
    }

    progress(labels.finishing, 92);
    await nextTick();
    var total = pdf.getNumberOfPages();
    if (tocPages) contentsPages(list, 2, meta);
    for (var p = 2; p <= total; p++) headerFooter(p, total, pageTitle[p] || '', meta);
    if (pdf.outline && pdf.outline.add) list.forEach(function (ch2) { pdf.outline.add(null, ch2.title, { pageNumber: ch2.page }); });
    pdf.setProperties({ title: meta.title + ' - ' + meta.name, author: 'Illuminate' });
    return pdf;
  }

  window.IlluminatePdfReport = { build: build };
})();
