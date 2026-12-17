// node test.js
const assert = require('assert');
const c = require('./core.js');

assert.strictEqual(c.addMonths('2026-12', 1), '2027-01');
assert.strictEqual(c.addMonths('2026-01', -1), '2025-12');
assert.strictEqual(c.addMonthsDate('2026-01-31', 1), '2026-02-28');
assert.strictEqual(c.addMonthsDate('2026-11-15', 3), '2027-02-15');

// fecha dia 10: dia 10 ainda é da fatura do mês, dia 11 vai pro próximo
assert.strictEqual(c.invoiceMonth('2026-12-10', 10), '2026-12');
assert.strictEqual(c.invoiceMonth('2026-12-11', 10), '2027-01');
// vence dia 17 (> fechamento): mesmo mês; vence dia 5 (< fechamento): mês seguinte
assert.strictEqual(c.dueDate('2026-12', { closing: 10, due: 17 }), '2026-12-17');
assert.strictEqual(c.dueDate('2026-12', { closing: 25, due: 5 }), '2027-01-05');

assert.deepStrictEqual(c.split(1000, 3), [334, 333, 333]);
assert.strictEqual(c.split(9999, 7).reduce((a, b) => a + b), 9999);

const S = {
  tx: [
    { type: 'inc', amt: 500000, acc: 'a' },
    { type: 'exp', amt: 20000, acc: 'a' },
    { type: 'exp', amt: 30000, card: 'k' },
    { type: 'pay', amt: 10000, acc: 'a', card: 'k' },
  ],
};
assert.strictEqual(c.accBalance(S, { id: 'a', bal0: 100000 }), 100000 + 500000 - 20000 - 10000);
assert.strictEqual(c.cardOwed(S, { id: 'k' }), 20000);

assert.strictEqual(c.parse('12,50'), 1250);
assert.strictEqual(c.parse('1.234,56'), 123456);
assert.strictEqual(c.parse('12.5'), 1250);
assert.ok(isNaN(c.parse('')));

console.log('ok');
