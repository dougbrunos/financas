const CAT = {
  Mercado: ['🛒', '#3ddc97'], Alimentação: ['🍽️', '#ffb454'], Transporte: ['🚗', '#5ab0ff'],
  Moradia: ['🏠', '#b69cff'], Saúde: ['💊', '#ff7a9c'], Lazer: ['🎮', '#ffd35a'],
  Assinaturas: ['🔁', '#5ee0e0'], Compras: ['🛍️', '#ff9a5a'], Outros: ['•••', '#8a94a6'],
};
const CATS = Object.keys(CAT);
const GRAD = [['#1f8a6e', '#0f3d4a'], ['#6a4bd0', '#2a1d63'], ['#d0583a', '#5c1f2e'], ['#2f6bf0', '#16275c']];
const TABS = [['home', 'Início', 'house_fill'], ['list', 'Lançamentos', 'list_bullet'], ['cards', 'Cartões', 'creditcard_fill'], ['acc', 'Contas', 'building_columns_fill']];
// ponytail: localStorage (~5MB, sem sync); trocar por IndexedDB se passar de alguns milhares de lançamentos.
let S = { accounts: [], cards: [], tx: [] };
try { S = JSON.parse(localStorage.getItem('fin1')) || S; } catch {}
let month = ym(today()), hide = false, selCat = null, curCard = 0, ringData = { cat: {}, total: 0 };
try { hide = localStorage.getItem('fin_hide') === '1'; } catch {}
const cardMonth = {};

const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nm = (arr, id) => esc((arr.find(x => x.id === id) || { name: '?' }).name);
const dmy = d => d.slice(8) + '/' + d.slice(5, 7);
const monthLabel = m => new Date(...m.split('-').map((x, i) => i ? x - 1 : +x), 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const monthShort = m => new Date(...m.split('-').map((x, i) => i ? x - 1 : +x), 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const dayLabel = d => new Date(d + 'T00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
const daysTo = d => Math.round((new Date(d + 'T00:00') - new Date(today() + 'T00:00')) / 864e5);
const sum = (a, f) => a.reduce((x, t) => x + f(t), 0);
const byDate = (a, b) => b.date.localeCompare(a.date);
const monthExp = m => sum(S.tx.filter(t => t.type === 'exp' && ym(t.date) === m), t => t.amt);
const mny = c => hide ? 'R$ ••••' : money(c);
const big = c => { if (hide) return 'R$ ••••••'; const [i, d] = money(c).split(','); return `${i}<span class="cts">,${d}</span>`; };

// número que sobe contando
function countUp(el) {
  const to = +el.dataset.v, t0 = performance.now();
  if (hide || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const step = t => { const p = Math.min(1, (t - t0) / 700); el.innerHTML = big(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(step); };
  step(t0);
}

// --- shell: abas + páginas ---
$('#views').innerHTML =
  `<div class="toolbar toolbar-bottom tabbar tabbar-icons"><div class="toolbar-inner"><div class="toolbar-pane">${TABS.map(([k, l, i], n) =>
    `<a href="#v-${k}" class="tab-link${n ? '' : ' tab-link-active'}"><i class="icon f7-icons">${i}</i><span class="tabbar-label">${l}</span></a>`).join('')}</div></div></div>` +
  TABS.map(([k, l], n) => `<div id="v-${k}" class="view view-init tab${n ? '' : ' tab-active view-main'}"><div class="page page-with-navbar-large">
    <div class="navbar navbar-large"><div class="navbar-bg"></div><div class="navbar-inner"><div class="title">${l}</div>
      ${k === 'home' ? '<div class="right"><a class="link icon-only" href="#" data-a="eye"><i class="icon f7-icons" id="eye"></i></a></div>' : ''}
      <div class="title-large"><div class="title-large-text">${l}</div></div></div></div>
    <div class="page-content" id="p-${k}"></div>
    <div class="fab fab-right-bottom"><a href="#" data-a="add"><i class="icon f7-icons">plus</i></a></div></div></div>`).join('');

const app = new Framework7({
  el: '#app', name: 'Finanças', theme: 'ios', darkMode: true,
  dialog: { buttonOk: 'OK', buttonCancel: 'Cancelar' },
});
app.on('tabShow', () => render('all'));

const save = () => { try { localStorage.setItem('fin1', JSON.stringify(S)); } catch { app.dialog.alert('Não consegui salvar no aparelho.'); } render(); };
const alertMsg = m => app.dialog.alert(m, 'Finanças');

// --- peças de UI ---
const mnav = (a, m, id = '') => `<div class="mn"><button class="button button-tonal button-small" data-a="${a}" data-id="${id}" data-v="-1">‹</button><b>${monthLabel(m)}</b><button class="button button-tonal button-small" data-a="${a}" data-id="${id}" data-v="1">›</button></div>`;
const listOf = items => items ? `<div class="list list-strong inset list-dividers-ios"><ul>${items}</ul></div>` : '';
const swipe = (media, title, foot, after, cls, actions) => `<li class="swipeout"><div class="item-content swipeout-content">
  <div class="item-media">${media}</div><div class="item-inner"><div class="item-title"><div>${title}</div>${foot ? `<div class="item-footer">${foot}</div>` : ''}</div><div class="item-after ${cls}">${after}</div></div></div>
  <div class="swipeout-actions-right">${actions}</div></li>`;
const delLink = (a, id) => `<a href="#" class="color-red swipeout-close" data-a="${a}" data-id="${id}">Excluir</a>`;

const row = (t, showDate = true) => {
  const [ic, col] = t.type === 'inc' ? ['↓', '#3ddc97'] : t.type === 'pay' ? ['💳', '#8e8e93'] : CAT[t.cat] || CAT.Outros;
  const title = t.type === 'pay' ? `Fatura ${nm(S.cards, t.card)}` : esc(t.desc || t.cat);
  const where = t.type === 'exp' && t.card ? nm(S.cards, t.card) : nm(S.accounts, t.acc);
  const sub = [showDate ? dmy(t.date) : '', t.type === 'exp' ? t.cat : '', where].filter(Boolean).join(' · ');
  const sign = t.type === 'inc' ? '+' : t.type === 'exp' ? '−' : '';
  return swipe(`<i class="av" style="--c:${col}">${ic}</i>`, title, sub, sign + mny(t.amt), t.type, delLink('del', t.id));
};

// barras dos últimos 6 meses; tocar numa barra troca o mês
function barsChart() {
  let end = ym(today());
  if (month < addMonths(end, -5)) end = addMonths(month, 5);
  const ms = Array.from({ length: 6 }, (_, i) => addMonths(end, i - 5)), vals = ms.map(monthExp);
  const max = Math.max(1, ...vals), avg = sum(vals, v => v) / vals.length;
  return `<div class="bars">${ms.map((m, i) => `<button class="bar-col${m === month ? ' on' : ''}" data-a="pm" data-v="${m}" aria-label="${monthLabel(m)}"><i style="--h:${vals[i] / max * 100}%;--n:${i}"></i></button>`).join('')}
    ${avg > 0 ? `<div class="avg" style="bottom:${avg / max * 100}%"><span>média</span></div>` : ''}</div>
    <div class="bl">${ms.map(m => `<span class="${m === month ? 'on' : ''}">${monthShort(m)}</span>`).join('')}</div>`;
}

// anel de categorias; tocar numa fatia ou linha destaca a categoria
const ringCenter = () => selCat && ringData.cat[selCat] != null
  ? `<small>${selCat}</small><b>${mny(ringData.cat[selCat])}</b><small>${Math.round(ringData.cat[selCat] / ringData.total * 100)}%</small>`
  : `<small>Gastos</small><b>${mny(ringData.total)}</b><small>${Object.keys(ringData.cat).length} ${Object.keys(ringData.cat).length === 1 ? 'categoria' : 'categorias'}</small>`;
function ringSvg() {
  const R = 64, C = 2 * Math.PI * R, e = Object.entries(ringData.cat).sort((a, b) => b[1] - a[1]), gap = e.length > 1 ? 4 : 0;
  let acc = 0;
  const segs = e.map(([k, v]) => {
    const len = v / ringData.total * C, on = k === selCat;
    const s = `<circle r="${R}" cx="80" cy="80" fill="none" stroke="${CAT[k][1]}" stroke-width="${on ? 24 : 18}" opacity="${selCat && !on ? .3 : 1}" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-acc}" data-a="sel" data-v="${k}"/>`;
    acc += len; return s;
  }).join('');
  return `<div class="ring"><svg viewBox="0 0 160 160">${segs}</svg><div class="mid">${ringCenter()}</div></div>`;
}
function paintSel() {
  document.querySelectorAll('.ring circle').forEach(c => { const on = c.dataset.v === selCat; c.setAttribute('stroke-width', on ? 24 : 18); c.setAttribute('opacity', selCat && !on ? .3 : 1); });
  document.querySelectorAll('.item-content[data-a=sel]').forEach(r => r.classList.toggle('on', r.dataset.v === selCat));
  const m = $('.ring .mid'); if (m) m.innerHTML = ringCenter();
}

// fatura do cartão selecionado
function invoice(c) {
  const m = cardMonth[c.id] ||= invoiceMonth(today(), c.closing);
  const items = S.tx.filter(t => t.card === c.id && t.type === 'exp' && invoiceMonth(t.date, c.closing) === m).sort(byDate);
  const total = sum(items, t => t.amt), due = dueDate(m, c), dd = daysTo(due);
  const bdg = total <= 0 ? '' : dd < 0 ? `<em class="bdg r">venceu há ${-dd}d</em>` : dd <= 7 ? `<em class="bdg w">${dd ? `vence em ${dd}d` : 'vence hoje'}</em>` : `<em class="bdg">vence ${dmy(due)}</em>`;
  return `<div class="card"><div class="card-content card-content-padding">${mnav('cm', m, c.id)}
      <div class="hd" style="margin-top:14px"><small>Fatura · fecha dia ${c.closing}</small>${bdg}</div><div class="tot">${mny(total)}</div></div></div>
    ${listOf(items.map(t => row(t)).join('')) || '<div class="empty">Sem compras nesta fatura.</div>'}
    <div class="block"><button class="button button-fill button-large button-round" data-a="pay" data-id="${c.id}" data-v="${total}">Pagar fatura</button>
      <p style="text-align:center"><a href="#" class="link" data-a="delcard" data-id="${c.id}" style="color:var(--mut);font-size:14px">Excluir cartão</a></p></div>`;
}

const views = {
  home() {
    if (!S.accounts.length) return `<div class="empty">Comece criando uma conta.</div><div class="block"><button class="button button-fill button-large button-round" data-a="newacc">Nova conta</button></div>`;
    const saldo = sum(S.accounts, a => accBalance(S, a)), faturas = sum(S.cards, c => cardOwed(S, c));
    const mt = S.tx.filter(t => ym(t.date) === month), exp = mt.filter(t => t.type === 'exp'), cat = {};
    exp.forEach(t => cat[t.cat] = (cat[t.cat] || 0) + t.amt);
    const total = sum(exp, t => t.amt), prev = monthExp(addMonths(month, -1)), diff = total - prev;
    ringData = { cat, total };
    if (selCat && cat[selCat] == null) selCat = null;
    const legend = Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><div class="item-content${k === selCat ? ' on' : ''}" data-a="sel" data-v="${k}">
      <div class="item-media"><i class="av" style="--c:${CAT[k][1]}">${CAT[k][0]}</i></div>
      <div class="item-inner"><div class="item-title">${k}<div class="item-footer">${Math.round(v / total * 100)}% dos gastos</div></div><div class="item-after num">${mny(v)}</div></div></div></li>`).join('');
    return `<div class="card hero"><div class="card-content card-content-padding">
        <small>Disponível (contas − faturas)</small><div class="big" data-v="${saldo - faturas}">${big(saldo - faturas)}</div>
        <div class="split"><div><small>Em contas</small><b>${mny(saldo)}</b></div><div><small>Faturas em aberto</small><b>${mny(faturas)}</b></div></div></div></div>
      <div class="card"><div class="card-content card-content-padding">
        <div class="hd"><div><small>Gastos em ${monthLabel(month)}</small><div class="tot">${mny(total)}</div></div>
          <div style="text-align:right"><small>Receitas</small><div class="inc" style="font-weight:600">${mny(sum(mt.filter(t => t.type === 'inc'), t => t.amt))}</div></div></div>
        ${prev > 0 ? `<div class="dl"><em class="bdg ${diff > 0 ? 'r' : 'g'}">${diff > 0 ? '↑' : '↓'} ${mny(Math.abs(diff))} vs mês anterior</em></div>` : ''}
        ${barsChart()}</div></div>
      <div class="block-title">Por categoria</div>
      ${total > 0 ? `<div class="card"><div class="card-content card-content-padding">${ringSvg()}</div></div>${listOf(legend)}` : '<div class="empty">Nada neste mês.</div>'}
      <div class="block-title hd">Últimos lançamentos<a href="#v-list" class="tab-link" style="font-size:15px;text-transform:none">ver todos</a></div>
      ${listOf([...S.tx].sort(byDate).slice(0, 5).map(t => row(t)).join('')) || '<div class="empty">Toque no + para lançar o primeiro gasto.</div>'}
      <div style="height:80px"></div>`;
  },
  list() {
    const l = S.tx.filter(t => ym(t.date) === month).sort(byDate), days = [...new Set(l.map(t => t.date))];
    return `<div class="block">${mnav('mo', month)}</div>` +
      (days.map(d => `<div class="block-title day">${dayLabel(d)}</div>${listOf(l.filter(t => t.date === d).map(t => row(t, false)).join(''))}`).join('') || '<div class="empty">Sem lançamentos neste mês.</div>') +
      '<div style="height:80px"></div>';
  },
  cards() {
    if (!S.cards.length) return `<div class="empty">Nenhum cartão ainda.</div><div class="block"><button class="button button-fill button-large button-round" data-a="newcard">Novo cartão</button></div>`;
    curCard = Math.min(curCard, S.cards.length - 1);
    const face = (c, i) => {
      const owed = cardOwed(S, c), [a, b] = GRAD[i % GRAD.length];
      return `<div class="cc" style="--g:linear-gradient(145deg,${a},${b})"><div class="hd"><b>${esc(c.name)}</b><i class="chipg"></i></div>
        <div><small>Em aberto</small><div class="big2">${mny(owed)}</div>
        ${c.limit ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, owed / c.limit * 100))}%"></i></div><small>Limite livre ${mny(c.limit - owed)} de ${mny(c.limit)}</small>` : ''}</div></div>`;
    };
    return `<div class="wallet">${S.cards.map(face).join('')}<button class="add" data-a="newcard"><span>+</span>Novo cartão</button></div>
      <div class="dots">${S.cards.map((c, i) => `<i class="${i === curCard ? 'on' : ''}"></i>`).join('')}</div>
      <div id="inv">${invoice(S.cards[curCard])}</div><div style="height:80px"></div>`;
  },
  acc() {
    return (listOf(S.accounts.map(a => swipe('<i class="av" style="--c:#5ab0ff">🏦</i>', esc(a.name), '', mny(accBalance(S, a)), '', delLink('delacc', a.id))).join('')) || '<div class="empty">Nenhuma conta.</div>') +
      `<div class="block"><button class="button button-fill button-large button-round" data-a="newacc">Nova conta</button></div>
      <div class="block-title">Dados</div><div class="block"><small>Ficam só neste aparelho. Exporte de vez em quando como backup.</small></div>
      <div class="block"><div class="row"><div class="col"><button class="button button-tonal" data-a="export">Exportar</button></div><div class="col"><button class="button button-tonal" data-a="import">Importar</button></div></div></div>
      <div style="height:80px"></div>`;
  },
};

// anim: 'all' (entrada completa) | 'ring' (só o anel/barras ao trocar de mês) | false
function render(anim = false) {
  TABS.forEach(([k]) => {
    const el = $('#p-' + k);
    el.classList.toggle('in', anim === 'all');
    el.classList.toggle('rin', anim === 'ring');
    el.innerHTML = views[k]();
  });
  $('#eye').textContent = hide ? 'eye' : 'eye_slash';
  const w = $('.wallet');
  if (w && w.offsetWidth) w.scrollLeft = curCard * (w.firstElementChild.offsetWidth + 12);
  if (anim === 'all') document.querySelectorAll('.big[data-v]').forEach(countUp);
}

// carrossel: ao deslizar, a fatura abaixo troca de cartão
let raf;
document.addEventListener('scroll', e => {
  const w = e.target;
  if (!w.classList?.contains('wallet')) return;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const i = Math.min(S.cards.length - 1, Math.round(w.scrollLeft / (w.firstElementChild.offsetWidth + 12)));
    document.querySelectorAll('.dots i').forEach((d, n) => d.classList.toggle('on', n === i));
    if (i !== curCard) { curCard = i; $('#inv').innerHTML = invoice(S.cards[i]); }
  });
}, true);

// --- lançamento ---
const f = $('#f'), g = $('#g');
$('#l-cat').innerHTML = CATS.map((c, i) => `<label style="--c:${CAT[c][1]}"><input type="radio" name="cat" value="${c}"${i ? '' : ' checked'}><span>${CAT[c][0]}</span>${c}</label>`).join('');
function syncForm() {
  const t = f.type.value, old = f.src.value;
  document.querySelectorAll('#seg .button').forEach(b => b.classList.toggle('button-active', b.dataset.v === t));
  f.src.innerHTML = S.accounts.map(a => `<option value="a:${a.id}">${esc(a.name)}</option>`).join('') +
    (t === 'exp' ? S.cards.map(c => `<option value="c:${c.id}">Cartão ${esc(c.name)}</option>`).join('') : '');
  if (old) f.src.value = old;
  if (!f.src.value) f.src.selectedIndex = 0;
  $('#t-src').textContent = { exp: 'Pago com', inc: 'Entrou na conta', pay: 'Sai da conta' }[t];
  $('#l-desc').hidden = t === 'pay';
  $('#l-cat').hidden = t !== 'exp';
  $('#l-card').hidden = t !== 'pay';
  $('#l-n').hidden = !(t === 'exp' && f.src.value.startsWith('c:'));
}
f.addEventListener('change', syncForm);

function openAdd(type = 'exp', card = '', amt = '') {
  if (!S.accounts.length) { alertMsg('Crie uma conta primeiro.'); return app.tab.show('#v-acc'); }
  f.reset(); f.type.value = type; f.date.value = today(); f.amt.value = amt;
  f.card.innerHTML = S.cards.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  if (card) f.card.value = card;
  syncForm(); app.popup.open('#d1');
  if (!amt) setTimeout(() => f.amt.focus(), 350);
}

f.onsubmit = e => {
  e.preventDefault();
  const amt = parse(f.amt.value), t = f.type.value;
  if (!(amt > 0)) return alertMsg('Valor inválido.');
  const [k, sid] = f.src.value.split(':');
  const base = { date: f.date.value, type: t, desc: f.desc.value.trim(), cat: t === 'exp' ? f.cat.value : '' };
  if (t === 'pay') {
    if (!f.card.value) return alertMsg('Cadastre um cartão primeiro.');
    S.tx.push({ id: uid(), ...base, amt, acc: sid, card: f.card.value });
  } else if (k === 'c') {
    const n = Math.max(1, Math.min(48, +f.n.value || 1)), grp = uid();
    split(amt, n).forEach((a, i) => S.tx.push({
      id: uid(), ...base, date: addMonthsDate(base.date, i), amt: a, card: sid,
      ...(n > 1 && { grp, desc: `${base.desc || base.cat} (${i + 1}/${n})` }),
    }));
  } else S.tx.push({ id: uid(), ...base, amt, acc: sid });
  app.popup.close('#d1'); save();
};

// --- conta / cartão ---
function openG(kind) {
  g.reset(); g.dataset.k = kind;
  $('#t-d2').textContent = kind === 'card' ? 'Novo cartão' : 'Nova conta';
  $('#t-val').textContent = kind === 'card' ? 'Limite (opcional)' : 'Saldo atual';
  $('#l-cl').hidden = $('#l-du').hidden = kind !== 'card';
  g.closing.required = g.due.required = kind === 'card';
  app.popup.open('#d2');
}
g.onsubmit = e => {
  e.preventDefault();
  const v = parse(g.val.value), o = { id: uid(), name: g.name.value.trim() };
  if (g.dataset.k === 'card') { S.cards.push({ ...o, limit: v > 0 ? v : 0, closing: +g.closing.value, due: +g.due.value }); curCard = S.cards.length - 1; }
  else S.accounts.push({ ...o, bal0: isNaN(v) ? 0 : v });
  app.popup.close('#d2'); save();
};

// --- backup ---
async function exportData() {
  const file = new File([JSON.stringify(S)], `financas-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
}
$('#imp').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!['accounts', 'cards', 'tx'].every(k => Array.isArray(d[k]))) throw 0;
    app.dialog.confirm('Substituir todos os dados atuais pelo backup?', 'Importar', () => { S = d; save(); });
  } catch { alertMsg('Arquivo inválido.'); }
  e.target.value = '';
};

// --- ações (delegação) ---
const del = (key, id, label) => {
  const list = key === 'acc' ? 'accounts' : 'cards';
  if (S.tx.some(t => t[key] === id)) return alertMsg(`Há lançamentos nesta ${label}. Exclua-os antes.`);
  app.dialog.confirm(`Excluir ${label}?`, 'Excluir', () => { S[list] = S[list].filter(x => x.id !== id); curCard = 0; save(); });
};
const actions = {
  mo: v => { month = addMonths(month, +v); selCat = null; render(); },
  pm: v => { month = v; selCat = null; render('ring'); },
  sel: v => { selCat = selCat === v ? null : v; paintSel(); },
  cm: (v, id) => { cardMonth[id] = addMonths(cardMonth[id], +v); render(); },
  eye: () => { hide = !hide; try { localStorage.setItem('fin_hide', hide ? '1' : '0'); } catch {} render(); },
  add: () => openAdd(),
  pay: (v, id) => openAdd('pay', id, v > 0 ? (v / 100).toFixed(2).replace('.', ',') : ''),
  newacc: () => openG('acc'),
  newcard: () => openG('card'),
  delacc: (v, id) => del('acc', id, 'conta'),
  delcard: (v, id) => del('card', id, 'cartão'),
  seg: v => { f.type.value = v; syncForm(); },
  save1: () => f.requestSubmit(),
  save2: () => g.requestSubmit(),
  export: exportData,
  import: () => $('#imp').click(),
  del(v, id) {
    const t = S.tx.find(x => x.id === id);
    const one = () => { S.tx = S.tx.filter(x => x !== t); save(); };
    const all = () => { S.tx = S.tx.filter(x => x.grp !== t.grp); save(); };
    app.actions.create({ buttons: [
      [{ text: 'Excluir lançamento', color: 'red', onClick: one }, ...(t.grp ? [{ text: 'Excluir todas as parcelas', color: 'red', onClick: all }] : [])],
      [{ text: 'Cancelar', bold: true }],
    ] }).open();
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) { e.preventDefault(); actions[b.dataset.a](b.dataset.v, b.dataset.id); }
});

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render('all');
