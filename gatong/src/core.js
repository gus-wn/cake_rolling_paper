/* 파일 읽기 · 집계 · 문구 만들기 (화면과 무관한 부분) */
const Core = (() => {
  const S = v => (v === null || v === undefined) ? '' : String(v).replace(/\u00a0/g, ' ').trim();
  const T = v => S(v).replace(/\s+/g, '');
  const RE_NAME = /^(성명|이름|학생명|학생성명|학생이름|성명\(한글\)|학생)$/;
  const RE_NUM = /^(번호|번|출석번호|반번호)$/;
  const KINDS = ['결석', '지각', '조퇴', '결과'];
  const RE_UN = /미인정|무단/;

  /* ---------- 표 읽기 ---------- */
  function sheetToRows(ws) {
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false, blankrows: true });
    const base = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s : { r: 0, c: 0 };
    (ws['!merges'] || []).forEach(m => {
      const r0 = m.s.r - base.r, c0 = m.s.c - base.c;
      const v = rows[r0] && rows[r0][c0];
      if (S(v) === '') return;
      for (let r = r0; r <= m.e.r - base.r; r++) for (let c = c0; c <= m.e.c - base.c; c++)
        if (rows[r]) rows[r][c] = v;
    });
    return rows;
  }
  function parseDelimited(text) {
    const wb = XLSX.read(text, { type: 'string', raw: true, FS: text.includes('\t') ? '\t' : ',' });
    return [{ name: '표', rows: sheetToRows(wb.Sheets[wb.SheetNames[0]]) }];
  }
  function decodeText(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('euc-kr').decode(buf); }
  }
  // 워드(docx)·한글(hwpx) 안의 표
  async function zipTables(buf, kind) {
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files).filter(n => kind === 'docx' ? n === 'word/document.xml' : /section\d+\.xml$/i.test(n)).sort();
    const P = kind === 'docx' ? { t: 'tbl', r: 'tr', c: 'tc', x: 't' } : { t: 'tbl', r: 'tr', c: 'tc', x: 't' };
    const out = [];
    for (const n of names) {
      const doc = new DOMParser().parseFromString(await zip.file(n).async('string'), 'application/xml');
      const kids = (el, ln) => [...el.children].filter(e => e.localName === ln);
      [...doc.getElementsByTagNameNS('*', P.t)].forEach(tbl => {
        const grid = [];
        kids(tbl, P.r).forEach((tr, ri) => {
          grid[ri] = grid[ri] || [];
          let ci = 0;
          kids(tr, P.c).forEach(tc => {
            const text = [...tc.getElementsByTagNameNS('*', P.x)].map(e => e.textContent).join(' ').trim();
            let cs = 1, rs = 1, cont = false;
            if (kind === 'docx') {
              const g = tc.getElementsByTagNameNS('*', 'gridSpan')[0]; if (g) cs = +(g.getAttribute('w:val')) || 1;
              const vm = tc.getElementsByTagNameNS('*', 'vMerge')[0]; cont = !!vm && vm.getAttribute('w:val') !== 'restart';
            } else {
              const a = kids(tc, 'cellAddr')[0], sp = kids(tc, 'cellSpan')[0];
              if (a) ci = +a.getAttribute('colAddr');
              if (sp) { cs = +sp.getAttribute('colSpan') || 1; rs = +sp.getAttribute('rowSpan') || 1; }
            }
            for (let c = 0; c < cs; c++) {
              const v = cont ? (grid[ri - 1] || [])[ci + c] || '' : text;
              for (let r = 0; r < rs; r++) { grid[ri + r] = grid[ri + r] || []; grid[ri + r][ci + c] = v; }
            }
            ci += cs;
          });
        });
        out.push(grid.map(r => Array.from(r, x => x || '')));
      });
    }
    if (!out.length) throw new Error('파일 안에 표가 없어요. 표가 들어 있는 파일을 올려 주세요.');
    // 쪽이 나뉘어 같은 표가 여러 개일 수 있어 이어 붙임
    return [{ name: '표 전체', rows: out.flat() }, ...(out.length > 1 ? out.map((rows, i) => ({ name: '표 ' + (i + 1), rows })) : [])];
  }
  async function readFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const buf = await file.arrayBuffer();
    if (ext === 'hwp' || ext === 'pdf')
      throw new Error((ext === 'hwp' ? '한글(.hwp)' : 'PDF') + ' 파일은 바로 읽을 수 없어요. 엑셀이나 .hwpx로 저장해 올리거나, 표를 복사해 "표 붙여넣기"에 넣어 주세요.');
    if (ext === 'docx' || ext === 'hwpx') return zipTables(buf, ext);
    if (['csv', 'tsv', 'txt'].includes(ext)) return parseDelimited(decodeText(buf));
    if (!['xlsx', 'xls', 'xlsm', 'cell'].includes(ext)) throw new Error('엑셀(.xlsx, .xls), 한셀(.cell), CSV, .docx, .hwpx 파일을 올려 주세요.');
    if (ext === 'cell' && new Uint8Array(buf)[0] !== 0x50) throw new Error('예전 형식의 한셀 파일이라 읽을 수 없어요. 한셀에서 .xlsx로 다시 저장해 올려 주세요.');
    let wb;
    try { wb = XLSX.read(buf, { type: 'array' }); }
    catch (e) { throw new Error(/password|encrypt/i.test(e.message) ? '암호가 걸린 파일이에요. 엑셀에서 암호를 풀고 다시 올려 주세요.' : (ext === 'cell' ? '이 한셀 파일은 열 수 없어요. 한셀' : '파일을 열 수 없어요. 엑셀') + '에서 .xlsx로 다시 저장해 올려 주세요.'); }
    return wb.SheetNames.map(n => ({ name: n, rows: sheetToRows(wb.Sheets[n]) }));
  }

  /* ---------- 머리글 찾기 ---------- */
  function analyze(rows) {
    let h = -1, nameCol = -1;
    for (let r = 0; r < Math.min(rows.length, 40) && h < 0; r++) {
      const filled = (rows[r] || []).filter(x => T(x)).length;
      if (filled < 2) continue;
      const c = (rows[r] || []).findIndex(x => RE_NAME.test(T(x)));
      if (c >= 0) { h = r; nameCol = c; }
    }
    if (h < 0) return null;
    let end = h + 1;
    while (end < rows.length && end < h + 4) {
      const v = T(rows[end][nameCol]);
      if (RE_NAME.test(v)) { end++; continue; }
      // 병합이 풀린 표: 이름 칸은 비어 있고 분류 글자만 있는 줄은 머리글로 봄
      if (!v && rows[end].some(x => /^(질병|미인정|무단|기타|인정|횟수|내용)/.test(T(x))) && !rows[end].some(x => /^\d+$/.test(T(x)))) { end++; continue; }
      break;
    }
    const width = Math.max(...rows.slice(h).map(r => (r || []).length));
    const cols = [];
    const lines = [];
    for (let r = h; r < end; r++) {
      const line = []; let last = '';
      for (let c = 0; c < width; c++) {
        let v = T(rows[r][c]);
        if (r < end - 1) { if (v) last = v; else if (KINDS.some(k => last.startsWith(k))) v = last; }
        line.push(v);
      }
      lines.push(line);
    }
    for (let c = 0; c < width; c++) {
      const parts = [];
      lines.forEach(l => { if (l[c] && !parts.includes(l[c])) parts.push(l[c]); });
      cols.push(parts.join(' '));
    }
    return { head: h, start: end, nameCol, cols };
  }
  // 머리글이 없는 명렬표: 학년 | 반 | 번호 | 이름 | 날짜 | 날짜 …
  function analyzeNoHead(rows) {
    const width = Math.max(0, ...rows.map(r => (r || []).length));
    let nameCol = -1, best = 0;
    for (let c = 0; c < Math.min(width, 8); c++) {
      const v = rows.map(r => T((r || [])[c])).filter(Boolean), k = v.filter(x => /^[가-힣]{2,5}$/.test(x)).length;
      if (k > best && k >= v.length * 0.6) { best = k; nameCol = c; }
    }
    if (nameCol < 0) return null;
    const cols = Array.from({ length: width }, (_, i) => i > nameCol ? `기록${i - nameCol}` : '');
    cols[nameCol] = '이름';
    const nums = [];
    for (let c = 0; c < nameCol; c++) { const v = rows.map(r => T((r || [])[c])).filter(Boolean); if (v.length && v.every(x => /^\d+$/.test(x))) nums.push(c); }
    if (nums.length === 1 && rows.some(r => /^\d{4,5}$/.test(T((r || [])[nums[0]])))) cols[nums[0]] = '학번';
    else ['번호', '반', '학년'].forEach((n, i) => { const c = nums[nums.length - 1 - i]; if (c !== undefined) cols[c] = n; });
    return { head: -1, start: 0, nameCol, cols, noHead: true };
  }
  // 928, 1019, 3/27, 4.23, 710슬, 10월 30일, 2026-03-27 → 날짜들 / 날짜가 아닌 글은 메모로
  function readDates(v) {
    const dates = [], notes = [];
    const ok = (m, d) => +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31;
    S(v).replace(/([.\/월-])\s+(?=\d)/g, '$1').split(/[,;\n]+|\s+(?=\d)/).map(S).filter(x => x && !/^[-xX0]$|^없음$/.test(x)).forEach(t => {
      for (const re of [/^(\d{1,2})[.\/월-](\d{1,2})(?!\d)일?(.*)$/, /^(\d{1,2})(\d{2})(?!\d)(.*)$/, /^\d{2,4}[.\/년-](\d{1,2})[.\/월-](\d{1,2})(?!\d)일?(.*)$/]) {
        const m = t.match(re);
        if (m && ok(m[1], m[2])) { dates.push(`${+m[1]}/${+m[2]}`); const x = S(m[3]).replace(/^[.\/]\d{2,4}$/, '').replace(/^[.()\s]+|[()\s]+$/g, ''); if (x) notes.push(`${+m[1]}/${+m[2]} ${x}`); return; }
      }
      notes.push(t);
    });
    return { dates, notes };
  }
  const find = (cols, re, not) => cols.findIndex((c, i) => c && re.test(c.replace(/\s/g, '')) && !(not && not.test(c)));

  function people(rows, a, map, cls) {
    // 줄마다 {row, name, num}. 이름이 빈 줄은 바로 앞 학생에게 이어 붙임(cont)
    const numC = map.num, gC = find(a.cols, /^학년$/), bC = find(a.cols, /^(반|학급)$/), idC = find(a.cols, /^학번$/);
    const out = []; let prev = null, skipped = 0, prevSkipped = false;
    for (let r = a.start; r < rows.length; r++) {
      const row = rows[r] || [];
      const name = T(row[map.name]);
      if (RE_NAME.test(name)) continue;
      if (/^(합계|총계|소계|계|평균|총합|누계)$/.test(name) || row.some(x => /^(합계|총계|소계|평균)$/.test(T(x)))) continue;
      if (!name) { if (prev && !prevSkipped && row.some(x => T(x))) out.push({ ...prev, row, cont: true }); continue; }
      if (!/[가-힣A-Za-z]/.test(name)) continue;
      let num = numC >= 0 ? parseInt(T(row[numC]), 10) : NaN;
      let g = gC >= 0 ? parseInt(T(row[gC]), 10) : NaN, b = bC >= 0 ? parseInt(T(row[bC]).replace(/^.*-/, ''), 10) : NaN;
      if (idC >= 0) {
        const id = T(row[idC]);
        const m = id.match(/^(\d)(\d{2})(\d{2})$/) || id.match(/^(\d)(\d)(\d{2})$/);
        if (m) { g = +m[1]; b = +m[2]; if (isNaN(num)) num = +m[3]; }
      }
      if ((cls.g && !isNaN(g) && g !== +cls.g) || (cls.b && !isNaN(b) && b !== +cls.b)) { skipped++; prevSkipped = true; continue; }
      prevSkipped = false;
      prev = { name, num: isNaN(num) ? null : num };
      out.push({ ...prev, row, cont: false });
    }
    return { list: out, skipped };
  }
  const keyOf = p => (p.num === null ? '' : p.num) + '|' + p.name;
  const N = v => { const m = T(v).match(/^\(?(\d+)/); return m ? +m[1] : 0; };

  /* ---------- 출결 ---------- */
  function guessAtt(a) {
    const map = { name: a.nameCol, num: find(a.cols, RE_NUM), mode: 'rows', cols: {} };
    KINDS.forEach(k => {
      const c = a.cols.findIndex(x => x.replace(/\s/g, '').includes(k) && RE_UN.test(x));
      map.cols[k] = c;
    });
    if (KINDS.some(k => map.cols[k] >= 0)) map.mode = 'total';
    return map;
  }
  function calcAtt(rows, a, map, cls) {
    const { list, skipped } = people(rows, a, map, cls); const m = new Map(); const warn = []; const dup = new Set();
    const other = a.cols.map((c, i) => i).filter(i => /결석|지각/.test(a.cols[i]) && !RE_UN.test(a.cols[i]) && /질병|기타|인정/.test(a.cols[i]));
    const known = map.mode === 'total' ? ['결석', '지각'].every(k => map.cols[k] >= 0 && other.some(i => a.cols[i].includes(k)))
      : list.some(p => /(질병|기타)\s*(결석|지각)/.test(p.row.map(T).join(' ')));
    list.forEach(p => {
      const k = keyOf(p);
      const first = !m.has(k);
      if (first) m.set(k, { name: p.name, num: p.num, v: { 결석: 0, 지각: 0, 조퇴: 0, 결과: 0 } });
      const v = m.get(k).v;
      if (!('clean' in v)) Object.defineProperty(v, 'clean', { value: known, writable: true });
      if (map.mode === 'total' ? other.some(i => N(p.row[i])) : /결석|지각/.test(p.row.map(T).join(' '))) v.clean = false;
      if (map.mode === 'total') {
        if (p.cont) return;
        if (!first) dup.add(p.name);
        KINDS.forEach(kd => { if (map.cols[kd] >= 0) v[kd] += N(p.row[map.cols[kd]]); });
      } else {
        // 한 줄에 한 건씩 적힌 자료. 병합으로 같은 글자가 반복된 칸은 한 번만 셈
        const cells = p.row.filter((x, i) => i !== map.name && T(x) && (i === 0 || T(x) !== T(p.row[i - 1])));
        const txt = cells.map(T).join(' ');
        let hit = false;
        KINDS.forEach(kd => {
          const re = new RegExp('(?:미인정|무단)\\s*' + kd + '(?:\\s*[(:]?\\s*(\\d+)\\s*(?:회|번|건))?', 'g'); let x;
          while ((x = re.exec(txt))) { v[kd] += x[1] ? +x[1] : 1; hit = true; }
        });
        if (!hit && RE_UN.test(txt)) { const cell = cells.map(T).find(x => KINDS.includes(x)); if (cell) v[cell]++; }
      }
    });
    if (map.mode === 'total') KINDS.forEach(kd => { if (map.cols[kd] < 0) m.forEach(o => o.v[kd] = null); });
    if (dup.size) warn.push('같은 학생이 여러 줄에 있어 횟수를 더했어요: ' + [...dup].join(', '));
    if (map.mode === 'rows') {
      const any = [...m.values()].some(o => KINDS.some(k => o.v[k]));
      if (!any) warn.push("'미인정지각' 같은 글자나 미인정 열을 찾지 못했어요. 아래에서 열을 직접 골라 주세요. 기호로 표시된 출석부는 읽을 수 없어요.");
    }
    return { m, warn, skipped };
  }

  /* ---------- 행발 ---------- */
  function guessBeh(rows, a) {
    let c = find(a.cols, /행동특성|종합의견|행발/);
    if (c < 0) { // 글이 가장 긴 열
      let best = 0;
      a.cols.forEach((_, i) => {
        if (i === a.nameCol) return;
        const len = rows.slice(a.start).reduce((s, r) => s + S(r[i]).length, 0);
        if (len > best) { best = len; c = i; }
      });
    }
    return { name: a.nameCol, num: find(a.cols, RE_NUM), text: c };
  }
  function calcBeh(rows, a, map, cls) {
    const { list, skipped } = people(rows, a, map, cls); const m = new Map();
    list.forEach(p => {
      const k = keyOf(p), t = S(p.row[map.text]).replace(/\s*\n\s*/g, ' ');
      if (!m.has(k)) m.set(k, { name: p.name, num: p.num, v: '' });
      if (t && !/^행동특성/.test(t)) { const o = m.get(k); o.v = (o.v + ' ' + t).trim(); }
    });
    return { m, warn: [], skipped };
  }

  /* ---------- 복장지도 ---------- */
  function guessDress(rows, a) {
    const map = { name: a.nameCol, num: find(a.cols, RE_NUM), mode: 'rows', count: -1, item: -1, dates: [] };
    const cc = a.cols.findIndex((c, i) => i !== a.nameCol && /(횟수|회수|건수|누계|합계|총계|^계$|적발수|지도수)/.test(c.replace(/\s/g, '')) &&
      rows.slice(a.start).some(r => /^\(?\d+/.test(T(r[i]))));
    const body = rows.slice(a.start);
    map.dates = a.cols.map((c, i) => i).filter(i => i > a.nameCol && (/^\d차$/.test(a.cols[i]) || body.some(r => readDates(r[i]).dates.length)) && !/(횟수|건수|합계|누계|내용|사유)/.test(a.cols[i]));
    map.item = find(a.cols, /(지도내용|위반|항목|내용|사유|유형|적발|복장)/, /(횟수|회수|건수|일자|날짜|교사|시간)/);
    if (map.item === a.nameCol) map.item = -1;
    if (cc >= 0 && !a.noHead) { map.mode = 'count'; map.count = cc; }
    else if (map.dates.length >= 2 || a.noHead) { map.mode = 'dates'; if (a.noHead) { map.item = -1; map.dates = a.cols.map((c, i) => i).filter(i => i > a.nameCol); } }
    return map;
  }
  function calcDress(rows, a, map, cls) {
    const { list, skipped } = people(rows, a, map, cls); const m = new Map();
    list.forEach(p => {
      const k = keyOf(p);
      if (!m.has(k)) m.set(k, { name: p.name, num: p.num, v: 0, items: [], dates: [], notes: [] });
      const o = m.get(k);
      if (map.mode === 'count') { if (!p.cont) o.v += N(p.row[map.count]); }
      else if (map.mode === 'dates') {
        const seen = p.row.filter((x, i) => i > map.name && S(x) && !(i > 0 && S(x) === S(p.row[i - 1]) && !readDates(x).dates.length));
        seen.forEach(x => { const d = readDates(x); o.v += d.dates.length; o.dates.push(...d.dates); o.notes.push(...d.notes); });
      }
      else if (p.row.some((x, i) => T(x) && i !== map.name && !/^(번호|번|출석번호|반번호|학년|반|학급|학번|순|연번|순번)$/.test(a.cols[i]))) o.v++;
      if (map.mode !== 'dates' && map.item >= 0) S(p.row[map.item]).split(/[,\n·]/).map(S).filter(x => x && x.length <= 15 && !/^\d+$/.test(x)).forEach(x => { if (!o.items.includes(x)) o.items.push(x); });
    });
    const memo = [...m.values()].filter(o => o.notes.length).map(o => `${o.name}: ${o.notes.join(', ')}`);
    return { m, warn: memo.length ? ['복장지도 메모가 있어요. 가통에는 넣지 않았으니 확인해 주세요 (' + memo.join(' / ') + ')'] : [], skipped };
  }

  /* ---------- 세 파일 합치기 ---------- */
  function merge(att, beh, dress, attRows) {
    const list = [], warn = [];
    const put = (src, field, canAdd, label) => {
      if (!src) return;
      const missing = [], ambiguous = [];
      src.m.forEach(p => {
        const c = list.filter(s => s.name === p.name && (s.num === null || p.num === null || s.num === p.num));
        let s;
        if (c.length === 1) s = c[0];
        else if (c.length > 1) { ambiguous.push(p.name); return; }
        else if (canAdd) { s = { name: p.name, num: p.num, att: null, beh: null, dress: null, items: [] }; list.push(s); }
        else { missing.push(p.name); return; }
        if (s.num === null) s.num = p.num;
        s[field] = p.v; if (p.items) { s.items = p.items; s.dates = p.dates; s.notes = p.notes; }
      });
      if (ambiguous.length) warn.push(`${label}: 이름이 같은 학생이 있고 번호가 없어 넣지 못했어요 (${ambiguous.join(', ')}). 직접 확인해 주세요.`);
      if (missing.length) warn.push(`${label}: 우리 반 명단에 없어 제외했어요 (${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ` 외 ${missing.length - 8}명` : ''}).`);
    };
    put(att, 'att', true, '출결'); 
    const before = list.length;
    put(beh, 'beh', true, '행발');
    if (att && list.length > before) {
      const add = list.slice(before), nm = add.map(s => s.name).join(', ');
      if (attRows) { add.forEach(s => s.att = { 결석: 0, 지각: 0, 조퇴: 0, 결과: 0 }); warn.push(`출결 기록에 이름이 없어 미인정 0회로 적었어요. 맞는지 확인해 주세요 (${nm}).`); }
      else warn.push(`행발에만 있고 출결 파일에 없는 학생이 있어요 (${nm}).`);
    }
    put(dress, 'dress', !att && !beh, '복장지도');
    if (dress) list.forEach(s => { if (s.dress === null && !warn.some(w => w.startsWith('복장지도: 이름이 같은') && w.includes(s.name))) s.dress = 0; });
    if (beh) { const no = list.filter(s => !s.beh).map(s => s.name); if (no.length) warn.push(`행발 내용이 없는 학생: ${no.join(', ')}`); }
    list.sort((x, y) => (x.num ?? 999) - (y.num ?? 999) || x.name.localeCompare(y.name, 'ko'));
    list.forEach(s => s.key = (s.num ?? '') + '|' + s.name);
    return { list, warn };
  }

  /* ---------- 행발 → 간단 문구 ---------- */
  const TRAITS = [
    [/책임감|책임 ?있|맡은 (일|역할|바)|솔선/, '맡은 일을 책임감 있게 해내', '맡은 일을 책임감 있게 해내는'],
    [/배려|친절|따뜻|공감|경청|존중|다정|세심|챙기|챙겨/, '친구를 따뜻하게 배려하', '친구를 따뜻하게 배려하는'],
    [/협력|협동|협업|함께 해결|조율/, '친구들과 잘 협력하', '친구들과 잘 협력하는'],
    [/성실|꾸준|근면/, '매사에 성실하게 임하', '매사에 성실하게 임하는'],
    [/리더십|통솔|학급 ?회장|부회장|반장|주도적|대부분을 주도|(행사|학급|화합|친구들)[^,.]{0,15}이(끌|끄)/, '앞장서서 친구들을 이끌', '앞장서서 친구들을 이끄는'],
    [/탐구|호기심|깊이 있|분석/, '호기심을 갖고 깊이 탐구하', '호기심을 갖고 깊이 탐구하는'],
    [/긍정적(?!으로 수용)|밝은|밝고|밝게|활발|쾌활|명랑|유쾌|재치/, '밝고 긍정적으로 생활하', '밝고 긍정적으로 생활하는'],
    [/예의|인사성|공손|바른 태도|예절|인사를 건네/, '예의 바르게 행동하', '예의 바르게 행동하는'],
    [/도와|돕|자원하|먼저 자원|나눔/, '어려운 친구를 기꺼이 돕', '어려운 친구를 기꺼이 돕는'],
    [/창의(?!적 ?체험)|독창|아이디어|상상력|발상|기획/, '창의적인 생각을 나누', '창의적인 생각을 나누는'],
    [/자기 ?주도|계획(을|적|성)|스스로 (학습|공부|목표)/, '스스로 계획을 세워 실천하', '스스로 계획을 세워 실천하는'],
    [/적극|열정|열의|열심/, '학교생활에 적극적으로 참여하', '학교생활에 적극적으로 참여하는'],
    [/침착|차분|신중|꼼꼼/, '차분하고 꼼꼼하게 일을 해내', '차분하고 꼼꼼하게 일을 해내는'],
    [/몰입|집중/, '집중력을 갖고 몰두하', '집중력을 갖고 몰두하는'],
    [/끈기|인내|포기하지 않|끝까지/, '어려운 일도 끝까지 해내', '어려운 일도 끝까지 해내는'],
  ];
  const IDIOM = /(주저함|망설임|거침|변함)이 ?없|(반복하지|아끼지|마다하지|잃지|포기하지|게을리하지|서슴지|주저하지) ?않|빠짐없이|변함없이|끊임없이|거리낌 ?없이|스스럼 ?없이|어김없이|나무랄 데 ?없/g;
  const NEG = /(?<!인원이 )부족|아쉬|아쉽|미흡|소홀(?!히 하지)|필요(?!한 일)|못하|못함|약한 편|없음|없고|없는|않음|잦|부담을|휴대전화/;
  const COND = /다면(?=[\s,])/; // '~해 간다면 성장할 것' 은 에둘러 쓴 보완 표현이라 문장째 뺌
  // 행발에 나온 활동 이름만 뽑아 둘째 문장을 만듦
  const ACTS = [[/급식 ?도우미/, '급식 도우미 봉사'], [/방송부/, '방송부 활동'], [/단합 ?행사/, '학급 단합 행사'], [/칠판 ?관리/, '칠판 관리'], [/게시물 ?관리/, '게시물 관리'], [/멀티미디어 ?관리/, '멀티미디어 관리'], [/분리수거|쓰레기 처리/, '분리수거'],
    [/배드민턴/, '배드민턴 경기'], [/축구 ?경기|반대항 축구/, '축구 경기'], [/장기자랑|댄스 무대/, '장기자랑 무대'], [/학급 일기/, '학급 일기 쓰기'], [/메타버스/, '메타버스 프로젝트'], [/체육한마당|체육대회/, '체육 행사'], [/사제동행/, '사제동행 행사'], [/온라인 자습/, '학급 온라인 자습']];
  const LIKES = [[/춤에|춤을/, '춤'], [/드럼/, '드럼'], [/영어 공부|영어에 대한/, '영어'], [/글쓰기/, '글쓰기'], [/프로그래밍|코딩/, '프로그래밍'], [/독서 습관|책을 [^.]{0,10}읽/, '독서']];
  const batchim = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; };
  const and = a => a.length > 1 ? `${a[0]}${batchim(a[0]) ? '과' : '와'} ${a[1]}` : a[0];
  function extra(text) {
    const pick = L => L.map(([re, n]) => ({ n, i: text.search(re) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i).slice(0, 2).map(x => x.n);
    const a = pick(ACTS), l = pick(LIKES);
    if (a.length && l.length) return `${and(a)}에 성실하게 참여하고 ${and(l)}에도 꾸준한 관심을 보여`;
    return a.length ? `${and(a)}에도 성실한 모습으로 참여해` : l.length ? `${and(l)}에도 꾸준한 관심을 보여` : '';
  }
  const sentences = t => S(t).split(/(?<=[.!?])\s+|(?<=[함음임됨짐])\s+(?=[가-힣])/).map(S).filter(Boolean);
  function traits(text) {
    const found = []; let grow = false;
    sentences(text).forEach((s0, si) => {
      if (COND.test(s0)) { grow = true; return; }
      const s = s0.replace(IDIOM, m => /포기하지/.test(m) ? '끝까지' : '늘').replace(/\S+ ?없이|역전승을 이끌\S*/g, '늘');
      s.split(/,|(?<=지만|으나|하나|는데)\s/).forEach(cl => {
        const bad = NEG.test(cl); if (bad) { grow = true; return; }
        TRAITS.forEach((t, i) => {
          const n = (cl.match(new RegExp(t[0].source, 'g')) || []).length;
          if (n) { const f = found.find(x => x.i === i); if (f) f.n += n; else found.push({ i, n, si }); }
        });
      });
    });
    found.sort((a, b) => b.n - a.n || a.si - b.si);
    return { ids: found.slice(0, 3).map(x => x.i), grow };
  }
  function behText(text, mode) {
    if (!S(text)) return { text: '', flag: 'none' };
    const { ids, grow } = traits(text);
    if (mode === 'quote') {
      const good = sentences(text).filter(s => !NEG.test(s.replace(IDIOM, '')) && !COND.test(s))
        .map((s, i) => ({ s, i, n: TRAITS.filter(t => t[0].test(s)).length })).sort((a, b) => b.n - a.n || a.i - b.i)[0];
      return { text: good ? good.s : '', flag: good ? (grow ? 'grow' : '') : 'none' };
    }
    const ex = extra(sentences(text).filter(x => !COND.test(x)).join(' '));
    if (!ids.length && !ex) return { text: '', flag: 'none' };
    ids.splice(2); // 장점은 2개까지
    const p = ids.map(id => TRAITS[id][1] + '고').join(', ');
    const mid = !p ? ex.replace(/에도 /, '에 ') : ex ? `${p} 있으며, ${ex}` : `${p} 있어`;
    return { text: `덧붙여, 요즘 학급 내에서 ${mid} 대견합니다.`, flag: grow ? 'grow' : '' };
  }
  const level = (n, few, many) => n === 0 ? 'zero' : n <= few ? 'few' : n < many ? 'mid' : 'many';
  const fill = (t, o) => S(t).replace(/\{(\S+?)\}/g, (m, k) => k in o ? o[k] : m).replace(/ +/g, ' ').trim();
  function attText(s, cfg) {
    if (!s.att || s.att['지각'] === null) return '';
    const n = s.att['지각'], oth = KINDS.filter(k => k !== '지각' && s.att[k]).map(k => `${k} ${s.att[k]}회`).join(', ');
    let t;
    if (!n && oth) t = `현재까지 미인정 지각은 없으나, 미인정 ${oth}가 있습니다. 남은 기간 동안 성실하게 출석할 수 있도록 가정에서도 세심한 관심 부탁드립니다.`;
    else {
      t = fill(cfg.late[level(n, +cfg.lateFew, +cfg.lateMany)], { 횟수: n, 무결: s.att['결석'] === null ? '미인정 지각' : s.att.clean ? '결석이나 지각' : '미인정 결석이나 지각' });
      if (oth) t = t.replace(/^([^.]*\.)/, `$1 이 밖에 미인정 ${oth}가 있습니다.`);
    }
    return [fill(cfg.attHead, { 학기: cfg.term }), t].filter(Boolean).join('\n');
  }
  function dressText(s, cfg) {
    if (s.dress === null) return '';
    const lv = s.dress === 0 ? 'zero' : s.dress < +cfg.dressMany ? 'few' : 'many';
    return fill(cfg.dress[lv], { 횟수: s.dress, 내용: s.items.length ? `(${s.items.slice(0, 2).join(', ')})` : '' }).replace(/ \(/g, '(');
  }
  return { S, T, KINDS, readFile, parseDelimited, analyze, analyzeNoHead, find, guessAtt, calcAtt, guessBeh, calcBeh, guessDress, calcDress, merge, behText, attText, dressText, level };
})();
