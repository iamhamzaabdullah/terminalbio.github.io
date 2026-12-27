/* The report is drawn locally, page by page. An invisible text layer keeps it searchable. It is not encrypted. */
window.genoExportPDF = async function ({ people, relationships, record = {} }, warnings = [], review = null) {
  if (!window.jspdf?.jsPDF) throw Error('The PDF component could not be loaded.');
  const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const W = 1754, H = 1240, M = 90, bottom = H - 100, Q = 2, INK = '#0c1113', SOFT = '#525c60', FACE = '"Google Sans Flex", system-ui, sans-serif';
  const response = await fetch('vendor/DejaVuSans.ttf');
  if (!response.ok) throw Error('The report font could not be loaded.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  pdf.addFileToVFS('DejaVuSans.ttf', btoa(binary));
  pdf.addFont('DejaVuSans.ttf', 'DejaVu', 'normal');
  await Promise.all([420, 520].map(w => document.fonts.load(w + ' 20px "Google Sans Flex"')));
  const canvas = document.createElement('canvas');
  canvas.width = W * Q; canvas.height = H * Q;
  const ctx = canvas.getContext('2d'); ctx.scale(Q, Q);
  const font = (size, weight = 420) => { ctx.font = weight + ' ' + size + 'px ' + FACE; };
  const image = src => new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img);
    img.onerror = () => reject(Error('The pedigree could not be drawn.')); img.src = src;
  });
  const mark = [new Path2D('M7 12h18v17h17v18H25v21H7V47h18V29H7z'), new Path2D('M39 9h17v26h8a17 17 0 0 1 0 34H39V9Zm17 42v1h8a4 4 0 0 0 0-8h-8v7Z')];
  let page = 0, y = 0, layer = [], cols = 1, col = 0;
  const wide = () => cols === 1 ? W - 2 * M : (W - 2 * M - 70) / 2, left = () => M + col * (wide() + 70);
  const rule = at => { ctx.strokeStyle = '#d5dadc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(M, at); ctx.lineTo(W - M, at); ctx.stroke(); };
  function start() {
    layer = []; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(M - 3, 36); ctx.scale(.42, .42); ctx.fillStyle = INK; mark.forEach(p => ctx.fill(p, 'evenodd')); ctx.restore();
    ctx.fillStyle = INK; font(23, 540); ctx.fillText('terminalbio geno', M + 42, 60);
    ctx.fillStyle = SOFT; font(17); ctx.textAlign = 'right'; ctx.fillText(record.date ? 'Updated ' + record.date : '', W - M, 59); ctx.textAlign = 'left';
    y = 122; col = 0;
  }
  function finish() {
    rule(H - 70); ctx.fillStyle = SOFT; font(16);
    ctx.fillText('For professional review. This report is not encrypted and does not interpret findings.', M, H - 42);
    ctx.textAlign = 'right'; ctx.fillText(String(page + 1), W - M, H - 42); ctx.textAlign = 'left';
    if (page++) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, 297, 210);
    pdf.setFont('DejaVu'); pdf.setFontSize(9.4);
    for (const item of layer) pdf.text(item.text, item.x * 297 / W, item.y * 210 / H, { renderingMode: 'invisible' });
    for (const { text: url, link } of layer) if (link) pdf.link(link[0] * 297 / W, link[1] * 210 / H, link[2] * 297 / W, link[3] * 210 / H, { url });
  }
  /* The DOI badge, drawn here and linked to the Zenodo record. */
  const DOI = '10.5281/zenodo.23851996';
  function badge() {
    const h = 28, top = y - 12, x = left(); font(16, 520); const a = ctx.measureText('DOI').width + 22, b = ctx.measureText(DOI).width + 24;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, top, a + b, h, 5); ctx.clip(); ctx.fillStyle = '#555'; ctx.fillRect(x, top, a, h); ctx.fillStyle = '#0071b3'; ctx.fillRect(x + a, top, b, h); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillText('DOI', x + 11, top + 20); ctx.fillText(DOI, x + a + 12, top + 20);
    layer.push({ text: 'https://doi.org/' + DOI, x: x + a + 12, y: top + 20, link: [x, top, a + b, h] }); y = top + h + 34;
  }
  function ensure(space) { if (y + space <= bottom) return; if (col < cols - 1) { col++; y = 122; } else { finish(); start(); } }
  function wrap(value, maxWidth) {
    const lines = [];
    for (const part of String(value).split(/\r?\n/)) {
      let line = '';
      for (const word of part.split(/\s+/)) {
        if (ctx.measureText(word).width > maxWidth) {
          if (line) { lines.push(line); line = ''; }
          for (const ch of word) {
            if (ctx.measureText(line + ch).width > maxWidth) { lines.push(line); line = ''; }
            line += ch;
          }
        } else {
          const next = line ? line + ' ' + word : word;
          if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; }
          else line = next;
        }
      }
      lines.push(line || ' ');
    }
    return lines;
  }
  function text(value, options = {}) {
    const size = options.size || 20, leading = size + 9;
    font(size, options.bold ? 520 : 420);
    const lines = wrap(value, wide());
    for (const line of lines) {
      ensure(leading);
      font(size, options.bold ? 520 : 420);
      ctx.fillStyle = options.color || '#2b3438'; ctx.fillText(line, left(), y);
      layer.push({ text: line, x: left(), y }); y += leading;
    }
    y += options.after ?? 5;
  }
  function heading(title) {
    ensure(90); if (y > 130) y += 26;
    text(title, { size: 27, bold: true, color: INK, after: 8 });
  }
  const filled = value => value !== undefined && value !== null && String(value).trim() !== '';
  const get = id => people.find(person => person.id === id);
  const name = id => get(id)?.name || id || 'Unknown';
  start(); y += 22;
  text('Pedigree report', { size: 46, color: INK, after: 4 });
  const metadata = [['Prepared by', record.author], ['Family history source', record.source]].filter(([, value]) => filled(value)).map(([label, value]) => label + ': ' + value);
  text(metadata.length ? metadata.join('.  ') : 'Record details not provided', { size: 18, color: SOFT, after: 6 });
  if (warnings.length) text('Check before use: ' + warnings.join(' '), { size: 17, color: '#8a5312', after: 6 });

  // Shapes are placed as a picture. Text is set on the page in the report typeface.
  const svg = genoRender.node('svg'), group = genoRender.node('g'); svg.append(group);
  const { box } = genoRender.draw(group, { people, relationships }, { key: true, id: 'pdf' });
  const words = [...group.querySelectorAll('text')].map(t => ({ t: t.textContent, x: +t.getAttribute('x') - box.x, y: +t.getAttribute('y') - box.y, size: +t.getAttribute('font-size') || 12, weight: t.getAttribute('font-weight') || 420, fill: t.getAttribute('fill'), align: { middle: 'center', end: 'right' }[t.getAttribute('text-anchor')] || 'left', halo: t.getAttribute('stroke') !== 'none' }));
  group.querySelectorAll('text,.g-halo').forEach(t => t.remove());
  svg.setAttribute('viewBox', [box.x, box.y, box.w, box.h].join(' ')); svg.setAttribute('width', box.w * 3); svg.setAttribute('height', box.h * 3);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const picture = await image(url);
    const place = (sx, sy, sw, sh, dx, dy, scale) => {
      ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, sw * scale, sh * scale); ctx.clip();
      ctx.drawImage(picture, sx * 3, sy * 3, sw * 3, sh * 3, dx, dy, sw * scale, sh * scale);
      for (const w of words) {
        if (w.x < sx - 60 || w.x > sx + sw + 60 || w.y < sy - 10 || w.y > sy + sh + 10) continue; const px = dx + (w.x - sx) * scale, py = dy + (w.y - sy) * scale;
        font(w.size * scale, w.weight); ctx.textAlign = w.align; if (w.halo) { ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.lineWidth = 4 * scale; ctx.strokeText(w.t, px, py); }
        ctx.fillStyle = w.fill; ctx.fillText(w.t, px, py);
        const width = ctx.measureText(w.t).width; layer.push({ text: w.t, x: px - (w.align === 'center' ? width / 2 : w.align === 'right' ? width : 0), y: py });
      }
      ctx.restore(); ctx.textAlign = 'left';
    };
    const room = bottom - y - 10, scale = Math.min((W - 2 * M) / box.w, room / box.h, 1.6);
    place(0, 0, box.w, box.h, (W - box.w * scale) / 2, y + (room - box.h * scale) / 2, scale);
    // A large family also gets overlapping detail pages at a readable size.
    if (scale < .72) {
      const tw = 1240, th = 720, sx = 1100, sy = 600, cols = Math.max(1, Math.ceil((box.w - tw) / sx) + 1), rows = Math.max(1, Math.ceil((box.h - th) / sy) + 1);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        finish(); start(); heading(`Pedigree detail, row ${r + 1} of ${rows}, column ${c + 1} of ${cols}`);
        const ox = Math.min(c * sx, Math.max(0, box.w - tw)), oy = Math.min(r * sy, Math.max(0, box.h - th)), w = Math.min(tw, box.w - ox), h = Math.min(th, box.h - oy);
        place(ox, oy, w, h, M, y, Math.min((W - 2 * M) / w, (bottom - y) / h, 1.6));
      }
    }
  } finally { URL.revokeObjectURL(url); }
  finish(); start();
  heading('Person details'); cols = 2;
  const fields = [['Sex assigned at birth','sexAtBirth'], ['Gender identity','genderIdentity'], ['Family history availability','familyHistory'],
    ['Parentage / relationship context','parentageContext'], ['Twin / pregnancy context','twinContext'],
    ['Age, or age at death','age'], ['Diagnosis','diagnosis'], ['Genetic test results','testResults'],
    ['Ancestry','ancestry'], ['Pregnancy / birth history','pregnancy'], ['Source and verification','source'],
    ['ISCN finding','iscn'], ['Parentage context','parentageType'], ['Genetic parent 1 role','parent1Role'], ['Genetic parent 2 role','parent2Role'], ['Gestational carrier','gestationalParent'], ['Adoptive parent 1','adoptiveParent1'], ['Adoptive parent 2','adoptiveParent2'], ['Multiple birth','twinType'], ['Multiple-birth group','twinGroup'], ['Pregnancy outcome','pregnancyOutcome'], ['Condition category','conditionCategory'], ['Cancer type / primary site','cancerSite'], ['Age at diagnosis','diagnosisAge'], ['Gene / variant / test result','geneVariant'], ['Second condition','additionalCondition'], ['Second condition status','additionalStatus'], ['Third condition','condition3'], ['Third condition status','condition3Status'], ['Fourth condition','condition4'], ['Fourth condition status','condition4Status'], ['Other conditions and ages','otherConditions'], ['Horizontal position adjustment','layoutOffset'], ['Notes','notes']];
  const known = new Set(['id','name','sex','affectedStatus','affected','deceased','proband','parent1','parent2','condition', ...fields.map(([, key]) => key)]);
  for (const person of people) {
    const lines = 2 + (person.parent1 || person.parent2 ? 1 : 0) + fields.filter(([, key]) => filled(person[key])).length;
    ensure(Math.min(560, lines * 29 + 12));
    text(person.name || person.id || 'Unnamed person', { bold: true, size: 20, color: INK, after: 2 });
    const status = ['Symbol: ' + ({ male: 'male', female: 'female' }[person.sex] || 'unspecified'), 'Status: ' + (person.affectedStatus || (person.affected ? 'affected' : 'unknown'))];
    if (person.deceased) status.push('Deceased'); if (person.proband) status.push('Proband');
    if (filled(person.condition)) status.push('Condition: ' + person.condition);
    text(status.join(', '), { size: 18, after: 2 });
    if (person.parent1 || person.parent2) text('Genetic parents: ' + [person.parent1, person.parent2].filter(Boolean).map(name).join(' / '), { size: 18, after: 2 });
    for (const [label, key] of fields) if (filled(person[key])) text(label + ': ' + ((key.startsWith('adoptiveParent') || key==='gestationalParent') ? name(person[key]) : person[key]), { size: 18, after: 2 });
    const extra = Object.fromEntries(Object.entries(person).filter(([key, value]) => !known.has(key) && filled(value)));
    if (Object.keys(extra).length) text('Additional record fields: ' + JSON.stringify(extra), { size: 18, after: 2 });
    y += 9;
  }
  if (col) y = bottom; cols = 1; col = 0; if (people.length && y < bottom) y += 10;
  if (relationships.length) {
    heading('Couple relationships');
    for (const rel of relationships) text(name(rel.a) + ' and ' + name(rel.b) + ': ' + String(rel.status || 'unspecified').replaceAll('-', ' ') + (rel.consanguinity ? ', consanguinity reported' : ''), { size: 18, after: 2 });
  }
  const recordExtra = Object.fromEntries(Object.entries(record).filter(([key, value]) => !['author','date','source'].includes(key) && filled(value)));
  if (Object.keys(recordExtra).length) text('Additional record fields: ' + JSON.stringify(recordExtra), { size: 18 });
  if (review) {
    heading('Review');
    for (const item of review.summary || []) text(item, { size: 17, after: 2 });
    for (const item of review.notes || []) text(item, { size: 17, after: 2 });
  }
  ensure(320); // keeps the heading with the citation and references
  heading('Notes and references');
  text('Cite geno: H. Abdullah, geno: Pedigree documentation workspace. (Nov. 01, 2026). Zenodo. doi: ' + DOI, { size: 17, after: 0 });
  badge();
  text('Reference: Hastings RJ, Moore S, Chia N, editors. ISCN 2024. Karger; 2024. doi:10.1159/isbn.978-3-318-07331-7. See also the published erratum (2025).', { size: 17, after: 4 });
  text('Bennett RL, Steinhaus French K, Resta RG, Austin J. Standardized pedigree nomenclature update centered on sex and gender inclusivity: NSGC practice resource. J Genet Couns. 2022;31:1238–1248. doi:10.1002/jgc4.1621. See correction doi:10.1002/jgc4.2020.', { size: 17, after: 4 });
  text('geno supports pedigree documentation; it does not validate ISCN nomenclature, interpret genetic findings or provide a diagnosis. Verify the pedigree and findings against the source report and current professional guidance. Clinical decisions remain the responsibility of qualified professionals.', { size: 17 });
  finish(); pdf.save('geno-pedigree.pdf');
};
