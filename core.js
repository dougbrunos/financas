// Lógica pura (sem DOM). Valores em centavos, datas 'YYYY-MM-DD', meses 'YYYY-MM'.
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ym = s => s.slice(0, 7);
const lastDay = (y, m) => new Date(y, m, 0).getDate();

const addMonths = (m, k) => {
  let [y, mo] = m.split('-').map(Number);
  mo += k - 1; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
  return `${y}-${pad(mo + 1)}`;
};
const addMonthsDate = (date, k) => {
  const t = addMonths(ym(date), k), [y, m] = t.split('-').map(Number);
  return `${t}-${pad(Math.min(+date.slice(8), lastDay(y, m)))}`;
};

// Compra depois do dia de fechamento cai na fatura do mês seguinte.
const invoiceMonth = (date, closing) => +date.slice(8) > closing ? addMonths(ym(date), 1) : ym(date);
const dueDate = (inv, card) => {
  const t = card.due > card.closing ? inv : addMonths(inv, 1), [y, m] = t.split('-').map(Number);
  return `${t}-${pad(Math.min(card.due, lastDay(y, m)))}`;
};

// Parcelas: a primeira leva o resto da divisão, a soma sempre fecha.
const split = (total, n) => {
  const b = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => i ? b : total - b * (n - 1));
};

// tx: {type:'exp'|'inc'|'pay', amt, acc?, card?}. exp no cartão não mexe na conta.
const accBalance = (S, a) => a.bal0 + S.tx.filter(t => t.acc === a.id).reduce((x, t) => x + (t.type === 'inc' ? t.amt : -t.amt), 0);
const cardOwed = (S, c) => S.tx.filter(t => t.card === c.id).reduce((x, t) => x + (t.type === 'exp' ? t.amt : -t.amt), 0);

const parse = s => {
  s = String(s).trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? NaN : Math.round(n * 100);
};
const money = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

if (typeof module !== 'undefined') module.exports = { addMonths, addMonthsDate, invoiceMonth, dueDate, split, accBalance, cardOwed, parse };
