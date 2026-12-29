const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// [이름, 제목, 문구(한 줄에 한 문장), 묶음] — 묶음이 같으면 한 문단으로 이어 씀
const SAFES = [
  ['winter', '겨울철 안전', '빙판길에서는 주머니에 손을 넣지 않고, 보폭을 줄여 천천히 걷도록 지도해 주세요.\n전기장판, 난로 등 난방기구는 자리를 비울 때 반드시 전원을 끄고 플러그를 뽑도록 해 주세요.\n결빙된 강, 하천, 저수지 등은 얼음 두께를 예측하기 어렵고 매우 위험하므로 절대 출입하지 않도록 주의시켜 주세요.'],
  ['water', '물놀이 안전', '물놀이는 안전요원이 있는 곳에서만 하고, 준비운동과 구명조끼 착용을 꼭 지키도록 지도해 주세요.\n물에 빠진 사람을 보면 직접 뛰어들지 말고 119에 신고하도록 알려 주세요.'],
  ['traffic', '교통안전', '횡단보도를 건널 때나 걸을 때는 휴대전화를 보지 않도록 지도해 주세요.\n전동킥보드는 원동기면허 이상이 있어야 탈 수 있으며, 안전모를 쓰고 한 대에 한 명만 타도록 해 주세요.'],
  ['violence', '학교폭력 예방', '단체 대화방 내 험담, 따돌림, 장난을 가장한 지속적인 괴롭힘도 명백한 학교폭력입니다.\n학생이 피해를 겪거나 목격했을 때는 혼자 고민하지 않고 담임교사 또는 학교폭력 신고전화(117)로 즉시 알릴 수 있도록 안내해 주세요.', 'v'],
  ['digital', '디지털 성범죄·사이버 안전', '또한, 타인의 사진을 동의 없이 합성(딥페이크 등)하거나 유포하는 행위는 중대한 범죄입니다.\n온라인에서 모르는 사람에게 개인정보나 사진을 보내지 않도록 지도해 주시고, 피해가 발생하면 즉시 보호자와 학교에 알릴 수 있도록 도와주세요.', 'v'],
  ['gamble', '사이버 도박 예방', '온라인 도박은 소액이나 게임 형태라도 불법입니다.\n돈거래가 갑자기 늘지 않았는지 살펴봐 주시고, 도움이 필요하면 도박 문제 상담전화(1336)를 이용해 주세요.'],
  ['drug', '약물·음주·흡연 예방', '출처를 모르는 음료나 약은 먹지 않고, 처방받은 약을 다른 사람과 나누지 않도록 지도해 주세요.\n술과 담배, 전자담배도 하지 않도록 가정에서 함께 살펴 주세요.'],
  ['work', '아르바이트 안전', '아르바이트를 할 때는 보호자의 동의를 받고 근로계약서를 꼭 작성하도록 지도해 주세요.\n임금이나 근로 조건에 문제가 생기면 고용노동부 상담전화(1350)에서 도움을 받을 수 있습니다.'],
  ['mind', '마음 건강', '방학 중 자녀의 표정이나 말투, 생활 습관 등 평소와 다른 모습이 보인다면 먼저 차분히 이야기를 들어 주시고 공감해 주세요.\n전문가의 도움이 필요할 경우 24시간 운영되는 청소년상담전화(1388) 또는 자살예방상담전화(109)를 통해 언제든 상담받으실 수 있습니다.'],
];
const now = new Date();
const DEF = {
  school: '', g: '', b: '', teacher: '', date: `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`,
  lateFew: 3, lateMany: 10, dressMany: 5, behMode: 'trait', sign: false,
  late: {
    zero: '현재까지 {무결} 없이 매우 성실하게 학교생활을 하고 있습니다. 가정에서의 세심한 관심과 지도에 깊이 감사드립니다.',
    few: '현재까지 미인정 지각이 {횟수}회로 적은 편입니다. 남은 기간 동안 지각 없이 등교할 수 있도록 가정에서도 관심 부탁드립니다.',
    mid: '현재까지 미인정 지각이 {횟수}회 있습니다. 횟수가 더 늘지 않도록 가정에서도 등교 시간을 함께 살펴 주시면 감사하겠습니다.',
    many: '현재까지 미인정 지각이 {횟수}회로 많은 편입니다. 출결은 학교생활기록부에 남는 만큼, 제시간에 등교하는 습관을 기를 수 있도록 가정에서의 세심한 관심과 지도를 부탁드립니다.' },
  dress: {
    zero: '',
    few: '복장 지도는 {횟수}회 {내용} 받았습니다. 등교 전 복장을 한 번 더 살펴봐 주시면 감사하겠습니다.',
    many: '복장 지도는 {횟수}회 {내용} 받아 많은 편입니다. 단정한 복장으로 등교할 수 있도록 가정에서도 세심한 지도 부탁드립니다.' },
  indTitle: '학생 생활 안내 가정통신문',
  indHello: '', attHead: '{학기} 출결 현황을 안내해 드립니다.', table: false,
  term: [2, 3, 4, 5, 6].includes(now.getMonth()) ? '1학기' : '2학기',
  indBye: '',
  allTitle: '학급 가정통신문', allBody: '', safeHead: '안전지도 안내드립니다.', allBye: '', safeV: 2,
  safe: Object.fromEntries(SAFES.map(s => [s[0], { on: ['violence', 'digital', 'mind'].includes(s[0]) || (s[0] === 'winter' && [11, 0, 1].includes(now.getMonth())) || (s[0] === 'water' && [5, 6, 7].includes(now.getMonth())), t: s[2] }])),
};
const KEY = 'gatong-settings-v2';
let cfg = structuredClone(DEF);
try { let o = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (!o) { const old = JSON.parse(localStorage.getItem('gatong-settings-v1') || '{}'); o = {}; ['school', 'g', 'b', 'teacher', 'lateFew', 'lateMany', 'dressMany', 'behMode', 'sign', 'allTitle', 'allBody', 'allBye', 'safe'].forEach(k => { if (k in old) o[k] = old[k]; }); } // 예전 문구는 새 말투로 바꿈
  delete o.date; delete o.term;
  if (o.safeV !== 2) { delete o.safe; delete o.allBye; o.safeV = 2; } // 안전지도 문구를 새 글로 바꿈
  cfg = { ...cfg, ...o, late: { ...cfg.late, ...o.late }, dress: { ...cfg.dress, ...o.dress }, safe: { ...cfg.safe, ...o.safe } }; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }; // 설정만 저장. 학생 자료는 저장하지 않음

/* ---------- 파일 카드 ---------- */
const FILES = {
  att: { t: '1. 출결', d: '이름과 미인정 지각 횟수가 있는 자료' },
  beh: { t: '2. 행발', d: '이름과 행동특성 및 종합의견이 있는 자료' },
  dress: { t: '3. 복장지도 서류', d: '학생별 횟수표 또는 한 줄에 한 건씩 적은 기록' } };
const st = { att: null, beh: null, dress: null };
let studs = [], edits = {}, cur = null;
$('#files').innerHTML = Object.entries(FILES).map(([k, f]) => `<div class="file" id="f-${k}"><div class="top"><div><h3>${f.t}</h3><div class="small" data-s>${f.d}</div></div>
 <span class="pick"><span>파일 선택</span><input type="file" aria-label="${f.t} 파일 선택" accept=".xlsx,.xls,.xlsm,.cell,.csv,.tsv,.docx,.hwpx,.hwp,.pdf"></span></div><div data-m></div>
 <details><summary>표 붙여넣기</summary><textarea rows="3" aria-label="${f.t} 표 붙여넣기" placeholder="머리글(번호, 이름…)까지 함께 복사해 붙여넣으세요."></textarea><button data-paste style="margin-top:6px">붙여넣은 표 읽기</button></details></div>`).join('');
const status = (k, msg, err) => { const e = $(`#f-${k} [data-s]`); e.textContent = msg; e.classList.toggle('err', !!err); };
const head = (k, rows) => Core.analyze(rows) || (k !== 'att' ? Core.analyzeNoHead(rows) : null);
function setSheets(k, name, sheets) {
  const usable = sheets.filter(s => head(k, s.rows));
  if (!usable.length) throw new Error("'성명'이나 '이름' 열을 찾지 못했어요. 머리글이 있는 표인지 확인해 주세요.");
  st[k] = { name, sheets: usable, i: 0 }; useSheet(k); 
}
function useSheet(k) {
  const o = st[k]; o.rows = o.sheets[o.i].rows; o.a = head(k, o.rows);
  // 파일의 학년·반이 하나뿐이면 빈 기본 정보를 채움
  [['g', /^학년$/], ['b', /^(반|학급)$/]].forEach(([c, re]) => { const i = Core.find(o.a.cols, re); if (i < 0 || cfg[c]) return; const v = [...new Set(o.rows.slice(o.a.start).map(r => Core.T(r[i])).filter(x => /^\d+$/.test(x)))]; if (v.length === 1) { cfg[c] = v[0]; $(`[data-c=${c}]`).value = v[0]; save(); } });
  o.map = k === 'att' ? Core.guessAtt(o.a) : k === 'beh' ? Core.guessBeh(o.rows, o.a) : Core.guessDress(o.rows, o.a);
  if (k !== 'dress' ) edits = {}; mapUI(k); recompute();
}
async function load(k, job, name) {
  status(k, '읽는 중…'); 
  try { setSheets(k, name, await job()); }
  catch (e) { st[k] = null; $(`#f-${k} [data-m]`).innerHTML = ''; $(`#f-${k}`).classList.remove('ok'); recompute(); status(k, e.message, true); }
}
Object.keys(FILES).forEach(k => {
  const el = $('#f-' + k), inp = el.querySelector('input[type=file]');
  inp.onchange = () => { const f = inp.files[0]; if (f) load(k, () => Core.readFile(f), f.name); inp.value = ''; };
  el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = e => { e.preventDefault(); el.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) load(k, () => Core.readFile(f), f.name); };
  el.querySelector('[data-paste]').onclick = () => { const t = el.querySelector('textarea').value; if (t.trim()) load(k, async () => Core.parseDelimited(t), '붙여넣은 표'); };
});
['dragover', 'drop'].forEach(ev => addEventListener(ev, e => e.preventDefault()));
function mapUI(k) {
  const o = st[k], m = o.map, el = $(`#f-${k} [data-m]`);
  const opts = (v, none) => (none ? `<option value="-1">${none}</option>` : '') + o.a.cols.map((c, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${i + 1}열 ${esc(c || '(제목 없음)')}</option>`).join('');
  const sel = (l, id, v, none) => `<label class="f">${l}<select data-k="${id}">${opts(v, none)}</select></label>`;
  let h = o.sheets.length > 1 ? `<label class="f">시트<select data-k="sheet">${o.sheets.map((s, i) => `<option value="${i}" ${i === o.i ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : '';
  h += sel('이름', 'name', m.name) + sel('번호', 'num', m.num, '없음');
  const mode = list => `<label class="f">세는 방법<select data-k="mode">${list.map(([v, t]) => `<option value="${v}" ${m.mode === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  if (k === 'att') { h += mode([['total', '학생별 횟수 열'], ['rows', '한 줄에 한 건씩']]); if (m.mode === 'total') Core.KINDS.forEach(d => h += sel('미인정 ' + d, 'c-' + d, m.cols[d], '없음')); }
  if (k === 'beh') h += sel('행발 내용', 'text', m.text);
  if (k === 'dress') { h += mode([['count', '학생별 횟수 열'], ['rows', '한 줄에 한 건씩'], ...(m.dates.length ? [['dates', '날짜 칸에 표시']] : [])]); if (m.mode === 'count') h += sel('횟수', 'count', m.count, '없음'); h += sel('지도 내용', 'item', m.item, '없음'); }
  const open = el.querySelector('details')?.open;
  el.innerHTML = `<details ${open ? 'open' : ''}><summary>읽은 열 확인·바꾸기</summary><div class="row">${h}</div></details>`;
  el.querySelectorAll('select').forEach(s => s.onchange = () => {
    const id = s.dataset.k, v = s.value;
    if (id === 'sheet') { o.i = +v; useSheet(k); return; }
    if (id === 'mode') m.mode = v; else if (id.startsWith('c-')) m.cols[id.slice(2)] = +v; else m[id] = +v;
    mapUI(k); recompute();
  });
}

/* ---------- 집계 ---------- */
function recompute() {
  const r = {}, warns = [];
  for (const k of Object.keys(FILES)) {
    const o = st[k]; if (!o) continue;
    r[k] = (k === 'att' ? Core.calcAtt : k === 'beh' ? Core.calcBeh : Core.calcDress)(o.rows, o.a, o.map, cfg);
    const vs = [...r[k].m.values()], sum = f => vs.reduce((a, x) => a + (f(x) || 0), 0);
    status(k, `${o.name} · 학생 ${vs.length}명` + (k === 'att' ? (vs.some(x => x.v['지각'] !== null) ? ` · 미인정 지각 모두 ${sum(x => x.v['지각'])}회` : ' · 미인정 지각 열 없음') : k === 'dress' ? ` · 지도 모두 ${sum(x => x.v)}회` : ` · 내용 있음 ${vs.filter(x => x.v).length}명`));
    $('#f-' + k).classList.add('ok');
    warns.push(...r[k].warn);
    if (r[k].skipped) warns.push(`${FILES[k].t.slice(3)}: 다른 반 학생 ${r[k].skipped}줄은 제외했어요.`);
  }
  const g = Core.merge(r.att, r.beh, r.dress, st.att?.map.mode === 'rows'); studs = g.list;
  $('#warns').innerHTML = [...warns, ...g.warn].map(w => `<p class="warn">${esc(w)}</p>`).join('');
  if (!studs.some(s => s.key === cur)) cur = studs[0]?.key ?? null;
  render();
}
// 지각·복장지도가 많으면(또는 미인정 전체 합이 지각 '많음' 기준 이상이면) 칭찬 문장을 쓰지 않음
const noPraise = s => (s.dress ?? 0) >= +cfg.dressMany || (!!s.att && Core.KINDS.reduce((n, k) => n + (s.att[k] || 0), 0) >= +cfg.lateMany);
function view(s) {
  const b = Core.behText(s.beh, cfg.behMode), e = edits[s.key] || {};
  const np = noPraise(s); if (np) { b.text = ''; b.flag = ''; }
  if (!Core.attText(s, cfg)) b.text = b.text.replace(/^덧붙여, /, '');
  const auto = { att: Core.attText(s, cfg), beh: b.text, dress: Core.dressText(s, cfg), note: '' };
  return { ...auto, ...e, flag: s.beh ? b.flag : '', np: np && !!s.beh, behEdited: 'beh' in e };
}
const who = s => `${cfg.g || '  '}학년 ${cfg.b || '  '}반 ${s.num ?? '  '}번 ${s.name}`;
const klass = () => [cfg.school, cfg.g && cfg.g + '학년', cfg.b && cfg.b + '반'].filter(Boolean).join(' ');
const sig = () => `${klass()} 담임교사 ${cfg.teacher}`.trim();

/* ---------- 문서 내용(미리보기와 워드가 같은 내용을 씀) ---------- */
const letter = v => [v.att, v.dress, v.beh, v.note].filter(x => x.trim());
function docInd(s) {
  const v = view(s), d = [{ meta: [klass(), cfg.date] }, { title: cfg.indTitle }, { p: `${who(s)} 학생 보호자님께`, b: 1 }, ...(cfg.indHello.trim() ? [{ p: cfg.indHello }] : [])];
  if (cfg.table && s.att) { const ks = Core.KINDS.filter(k => s.att[k] !== null); if (ks.length) d.push({ table: [['미인정', ...ks], ['횟수', ...ks.map(k => s.att[k] + '회')]] }); }
  letter(v).forEach(p => d.push({ p }));
  if (cfg.indBye.trim()) d.push({ p: cfg.indBye });
  d.push({ sig: sig() });
  if (cfg.sign) d.push({ cut: `위 내용을 확인하였습니다.\n${who(s)}    보호자 성명:                    (서명)` });
  return d;
}
// 전체가통 본문: 직접 쓴 내용 → 안전지도 문단들 → 맺음말
function allParts() {
  const out = [cfg.allBody], groups = [];
  SAFES.forEach(([k, , , g]) => {
    const t = cfg.safe[k].t.trim(); if (!cfg.safe[k].on || !t) return;
    const last = groups[groups.length - 1];
    if (g && last && last.g === g) last.t += '\n' + t; else groups.push({ g, t: t.replace(/^또한,?\s*/, '') });
  });
  if (groups.length) { groups[0].t = [cfg.safeHead.trim(), groups[0].t].filter(Boolean).join('\n'); out.push(...groups.map(x => x.t)); }
  return [...out, cfg.allBye].map(x => x.trim()).filter(Boolean);
}
function docAll() {
  return [{ meta: [klass(), cfg.date] }, { title: cfg.allTitle }, ...allParts().map((p, i) => ({ p, gap: i > 0 })), { sig: sig() }];
}
const html = d => d.map(x => x.meta ? `<div class="meta"><span>${esc(x.meta[0])}</span><span>${esc(x.meta[1])}</span></div>` : x.title !== undefined ? `<div class="tt">${esc(x.title)}</div>` : x.h ? `<h4>${esc(x.h)}</h4>` :
  x.table ? `<table>${x.table.map((r, i) => `<tr>${r.map((c, j) => i && j ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join('')}</tr>`).join('')}</table>` : x.sig !== undefined ? `<div class="sig">${esc(x.sig)}</div>` : x.cut ? `<p class="cut">${esc(x.cut)}</p>` :
  `<p${x.gap ? ' style="margin-top:20px"' : ''}>${x.lead ? `<b>${esc(x.lead)}</b>\n` : ''}${x.b ? `<b>${esc(x.p)}</b>` : esc(x.p)}</p>`).join('');

/* ---------- 화면 ---------- */
function preview() {
  const s = studs.find(x => x.key === cur); if (s) $('#p-ind').innerHTML = html(docInd(s));
  $('#p-all').innerHTML = html(docAll());
  $('#range').textContent = `미인정 지각: 1~${cfg.lateFew}회 적음 / ${+cfg.lateFew + 1}~${cfg.lateMany - 1}회 적당 / ${cfg.lateMany}회 이상 많음 · 복장지도: ${cfg.dressMany}회 이상 많음`;
}
function chips() {
  $('#studs').innerHTML = studs.map(s => { const v = view(s); return `<button data-key="${esc(s.key)}" aria-pressed="${s.key === cur}" class="${v.flag && !v.behEdited ? 'chk' : ''}">${s.num ?? ''} ${esc(s.name)}</button>`; }).join('');
}
function render() {
  $('#empty').hidden = !!studs.length; $('#work').hidden = !studs.length;
  const s = studs.find(x => x.key === cur);
  if (s) {
    chips(); const v = view(s);
    $('#e-name').textContent = `${s.num ?? ''} ${s.name}`;
    $$('[data-e]').forEach(t => t.value = v[t.dataset.e]);
    $('#e-origbox').hidden = !s.beh; $('#e-orig').textContent = s.beh || '';
    $('#e-dates').textContent = [s.dates?.length && `읽은 날짜 ${s.dates.length}개: ${s.dates.join(', ')}`, s.notes?.length && `메모: ${s.notes.join(', ')}`].filter(Boolean).join(' · ');
    $('#e-warn').innerHTML = v.np && !v.behEdited ? '<p class="warn">미인정 기록이나 복장지도가 많아 칭찬 문장을 뺐어요. 필요하면 학교생활 문구에 직접 적어 주세요.</p>' : v.flag && !v.behEdited ? `<p class="warn">${v.flag === 'none' ? '행발에서 뽑을 만한 표현을 찾지 못했어요. 학교생활 문구를 직접 적어 주세요.' : '행발에 부족한 점이나 보완할 점으로 보이는 표현이 있어 가통에서 뺐어요. 원문을 확인해 주세요.'}</p>` : '';
  }
  preview();
}
$('#studs').onclick = e => { const b = e.target.closest('button'); if (b) { cur = b.dataset.key; render(); $(`#studs [aria-pressed=true]`).focus(); } };
$$('[data-e]').forEach(t => t.oninput = () => { (edits[cur] ??= {})[t.dataset.e] = t.value; if (t.dataset.e === 'beh') { chips(); $('#e-warn').innerHTML = ''; } preview(); });
$('#e-reset').onclick = () => { delete edits[cur]; render(); };
$$('[data-c]').forEach(i => {
  const k = i.dataset.c, box = i.type === 'checkbox';
  if (box) i.checked = cfg[k]; else i.value = cfg[k];
  i.oninput = () => {
    if (i.type === 'number') { if (!(+i.value >= 1)) return; cfg[k] = +i.value; if (cfg.lateMany <= cfg.lateFew + 1) { $('#range').textContent = "지각 '많음' 기준은 '적음'보다 2 이상 커야 해요."; return; } }
    else cfg[k] = box ? i.checked : i.value.trim && ['g', 'b'].includes(k) ? i.value.replace(/\D/g, '') : i.value;
    save(); if (['g', 'b'].includes(k)) recompute(); else render();
  };
});
const PH = [['late', 'zero', '지각 없음'], ['late', 'few', '지각 적음'], ['late', 'mid', '지각 적당'], ['late', 'many', '지각 많음'], ['dress', 'zero', '복장지도 없음'], ['dress', 'few', '복장지도 있음'], ['dress', 'many', '복장지도 많음']];
$('#phr').innerHTML = `<p class="small" style="margin:8px 0 0">{횟수}, {내용}, {무결}은 학생마다 자동으로 바뀝니다. 칸을 비우면 그 내용은 가통에 나오지 않습니다.</p>` + PH.map(([a, b, t]) => `<label class="f" style="margin-top:8px">${t}<textarea rows="2" data-p="${a}.${b}">${esc(cfg[a][b])}</textarea></label>`).join('');
$$('[data-p]').forEach(t => t.oninput = () => { const [a, b] = t.dataset.p.split('.'); cfg[a][b] = t.value; save(); render(); });
$('#safes').innerHTML = SAFES.map(([k, t]) => `<div class="safe"><label><input type="checkbox" data-sf="${k}" ${cfg.safe[k].on ? 'checked' : ''}>${t}</label><textarea rows="5" data-st="${k}" aria-label="${t} 문구" ${cfg.safe[k].on ? '' : 'hidden'}>${esc(cfg.safe[k].t)}</textarea></div>`).join('');
$$('[data-sf]').forEach(c => c.onchange = () => { cfg.safe[c.dataset.sf].on = c.checked; $(`[data-st=${c.dataset.sf}]`).hidden = !c.checked; save(); preview(); });
$$('[data-st]').forEach(t => t.oninput = () => { cfg.safe[t.dataset.st].t = t.value; save(); preview(); });
$$('[role=tab]').forEach(t => t.onclick = () => $$('[role=tab]').forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); $('#' + x.getAttribute('aria-controls')).hidden = !on; }));

/* ---------- 워드 ---------- */
function wordParts(d, breakBefore) {
  const X = docx, A = X.AlignmentType, W = 9638;
  const runs = (t, o = {}) => String(t).split('\n').map((l, i) => new X.TextRun({ text: l, ...(i ? { break: 1 } : {}), ...o }));
  const line = { style: X.BorderStyle.SINGLE, size: 4, color: 'AEBBC4' };
  return d.map((x, i) => {
    if (x.meta) return new X.Paragraph({ pageBreakBefore: breakBefore && i === 0, tabStops: [{ type: X.TabStopType.RIGHT, position: W }], border: { bottom: { style: X.BorderStyle.SINGLE, size: 6, color: '33414D', space: 4 } }, children: [new X.TextRun({ text: x.meta[0] + '\t' + x.meta[1], size: 20 })] });
    if (x.title !== undefined) return new X.Paragraph({ alignment: A.CENTER, spacing: { before: 320, after: 300 }, children: runs(x.title, { bold: true, size: 36 }) });
    if (x.h) return new X.Paragraph({ keepNext: true, spacing: { before: 260, after: 90 }, border: { left: { style: X.BorderStyle.SINGLE, size: 24, color: '9CC6E2', space: 6 } }, indent: { left: 140 }, children: runs(x.h, { bold: true, size: 24 }) });
    if (x.table) { const n = x.table[0].length, w = Math.floor(W / n);
      return new X.Table({ width: { size: w * n, type: X.WidthType.DXA }, columnWidths: Array(n).fill(w), rows: x.table.map((r, ri) => new X.TableRow({ children: r.map((c, ci) => new X.TableCell({ width: { size: w, type: X.WidthType.DXA }, margins: { top: 60, bottom: 60 }, borders: { top: line, bottom: line, left: line, right: line }, shading: ri && ci ? undefined : { type: X.ShadingType.CLEAR, color: 'auto', fill: 'EEF5FA' }, children: [new X.Paragraph({ alignment: A.CENTER, children: runs(c, { bold: !(ri && ci) }) })] })) })) }); }
    if (x.sig !== undefined) return new X.Paragraph({ alignment: A.RIGHT, spacing: { before: 320 }, children: runs(x.sig, { bold: true }) });
    if (x.cut) return new X.Paragraph({ spacing: { before: 420, line: 380 }, border: { top: { style: X.BorderStyle.DASHED, size: 6, color: '83919B', space: 12 } }, children: runs(x.cut) });
    return new X.Paragraph({ spacing: { before: x.gap ? 260 : d[i - 1]?.table ? 140 : 0, after: 120, line: 340 }, children: [...(x.lead ? [new X.TextRun({ text: x.lead, bold: true })] : []), ...(x.lead ? String(x.p).split('\n').map(l => new X.TextRun({ text: l, break: 1 })) : runs(x.p, { bold: !!x.b }))] });
  });
}
const word = docs => docx.Packer.toBlob(new docx.Document({
  styles: { default: { document: { run: { font: '맑은 고딕', size: 22 } } } },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: docs.flatMap((d, i) => wordParts(d, i > 0)) }] }));
const safeName = s => s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
function down(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
const run = (id, fn) => $(id).onclick = async () => { const b = $(id), t = b.textContent; b.disabled = true; b.textContent = '만드는 중…'; try { await fn(); } catch (e) { alert('파일을 만들지 못했어요: ' + e.message); } b.disabled = false; b.textContent = t; };
const cls = () => cfg.g && cfg.b ? `${cfg.g}학년 ${cfg.b}반 ` : '';
run('#w-all', async () => down(await word(studs.map(docInd)), safeName(cls() + '개인가통 전체') + '.docx'));
run('#w-one', async () => { const s = studs.find(x => x.key === cur); down(await word([docInd(s)]), safeName(`개인가통 ${s.num ?? ''} ${s.name}`) + '.docx'); });
run('#w-zip', async () => { const z = new JSZip(); for (const s of studs) z.file(safeName(`${String(s.num ?? '').padStart(2, '0')} ${s.name}`) + '.docx', await word([docInd(s)])); down(await z.generateAsync({ type: 'blob' }), safeName(cls() + '개인가통 학생별') + '.zip'); });
const copy = (id, text) => $(id).onclick = async () => {
  const t = text(), b = $(id), label = b.dataset.t ??= b.textContent;
  try { await navigator.clipboard.writeText(t); } catch (e) { const x = document.createElement('textarea'); x.value = t; document.body.append(x); x.select(); document.execCommand('copy'); x.remove(); }
  b.textContent = '복사했어요'; setTimeout(() => b.textContent = label, 1500);
};
copy('#w-copy', () => [cfg.indHello, ...letter(view(studs.find(x => x.key === cur))), cfg.indBye].filter(x => x.trim()).join('\n'));
copy('#w-copyall', () => allParts().join('\n\n'));
run('#w-whole', async () => down(await word([docAll()]), safeName(cls() + '전체가통') + '.docx'));

/* ---------- 가상 학생 ---------- */
$('#sample').onclick = () => {
  const A = [['번호', '성명', '결석', '결석', '결석', '지각', '지각', '지각', '조퇴', '조퇴', '조퇴', '결과', '결과', '결과'], ['번호', '성명', ...Array(4).fill(['질병', '미인정', '기타']).flat()],
    [1, '가상하나', 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [2, '가상두리', 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0], [3, '가상세찬', 2, 0, 0, 1, 6, 0, 0, 1, 0, 0, 0, 0], [4, '가상네온', 0, 1, 0, 0, 13, 0, 0, 2, 0, 0, 3, 0]];
  const B = [['번호', '성명', '행동특성 및 종합의견'], [1, '가상하나', '학급 회장으로서 맡은 역할에 책임감을 가지고 솔선수범함. 친구의 이야기를 경청하고 배려하는 태도로 신뢰를 얻음.'], [2, '가상두리', '밝고 긍정적인 성격으로 학급 분위기를 이끌며 모둠 활동에서 친구들과 협력하여 과제를 완성함.'], [3, '가상세찬', '호기심이 많고 탐구 활동에 적극적으로 참여함. 다만 시간 관리가 다소 부족하여 꾸준한 노력이 필요함.'], [4, '가상네온', '독창적인 아이디어로 학급 행사를 기획하고 어려운 친구를 도와주는 모습을 보임.']];
  const C = [['', '', 1, '가상하나', '', '', '', '', ''], ['', '', 2, '가상두리', '312', '', '', '', ''], ['', '', 3, '가상세찬', '', '', '', '', ''], ['', '', 4, '가상네온', '4/2', '409', '5.07', '5/8', '601슬']];
  [['att', A], ['beh', B], ['dress', C]].forEach(([k, r]) => setSheets(k, '가상 자료', [{ name: '예시', rows: r.map(x => x.map(String)) }]));
};
render();
