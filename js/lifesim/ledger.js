// מסלול חיים — the financial ledger (brief §11: "ספר פעולות פיננסי שמאפשר להבין ולשחזר שינויי יתרה").
// Double entry. An entry is a list of lines [account, amount]; DEBITS are positive, CREDITS negative; an entry must sum to 0.
//   A:*  assets (debit-normal)        A:cash
//   L:*  liabilities (credit-normal)  L:loan:<id> · L:overdraft · L:arrears
//   Q:*  equity                       Q:opening
//   I:*  income (credit)              I:salary · I:support
//   X:*  expenses (debit)             X:tax · X:housing · X:living · X:family · X:interest · X:fees · X:shock
// Money can therefore only appear in A:cash against income, a liability, or opening equity — "no money from nowhere" is a
// property of the data, and tests/lifesim_core.test.mjs checks it on every entry of every simulated month.
// Every entry carries a KEY that is unique for the whole game and starts with its month ("m7:salary"); posting a key twice
// throws — that is the "no double income in one turn" guard (a key of an older month can never be posted again: the month moved on). Pure module (state in, state mutated); no DOM, no clock.

export const ACCOUNT_RE = /^(A|L|Q|I|X):[a-z0-9:_-]+$/;
export const KEEP_MONTHS = 24;

export function newLedger() { return { seq: 0, bal: {}, entries: [], keys: {}, archive: {}, archivedThrough: -1 }; }

/** Post one balanced entry. → the entry. Throws on an unbalanced entry, a non-integer amount, a bad account or a repeated key. */
export function post(st, key, kind, memo, lines) {
  const L = st.ledger;
  if (typeof key !== 'string' || !key.startsWith('m' + st.month + ':')) throw new Error('ledger: key must start with m<month>: — ' + key);
  if (L.keys[key]) throw new Error('ledger: duplicate key ' + key);
  let sum = 0; const clean = [];
  for (const [acct, amt] of lines) {
    if (!ACCOUNT_RE.test(acct)) throw new Error('ledger: account ' + acct);
    if (!Number.isSafeInteger(amt)) throw new Error('ledger: amount ' + amt + ' on ' + acct);
    if (amt === 0) continue;
    sum += amt; clean.push([acct, amt]);
  }
  if (sum !== 0) throw new Error('ledger: unbalanced entry ' + key + ' (' + sum + ')');
  if (!clean.length) return null;   // a zero entry leaves no trace and does not take the key
  for (const [acct, amt] of clean) L.bal[acct] = (L.bal[acct] || 0) + amt;
  const e = { n: ++L.seq, m: st.month, key, kind, memo, lines: clean };
  L.entries.push(e); L.keys[key] = st.month;
  return e;
}

export const balance = (st, acct) => st.ledger.bal[acct] || 0;
/** Sum of the balances whose account starts with `prefix`. */
export function sumPrefix(st, prefix) { let s = 0; for (const k in st.ledger.bal) if (k.startsWith(prefix)) s += st.ledger.bal[k]; return s; }
/** 0 when the books balance. */
export function trialBalance(st) { let s = 0; for (const k in st.ledger.bal) s += st.ledger.bal[k]; return s; }

/** The entries of one month still held in detail. */
export const entriesOf = (st, month) => st.ledger.entries.filter((e) => e.m === month);
/** Per-account totals of one month (from detail, or from the archive for an old month). */
export function monthTotals(st, month) {
  const a = st.ledger.archive[month]; if (a) return { ...a };
  const t = {};
  for (const e of st.ledger.entries) if (e.m === month) for (const [acct, amt] of e.lines) t[acct] = (t[acct] || 0) + amt;
  return t;
}
/** {income, expense, cash, liabilities} of one month. income/expense are positive numbers; cash and liabilities are the month's change. */
export function monthSummary(st, month) {
  const t = monthTotals(st, month); const o = { income: 0, expense: 0, cash: 0, liabilities: 0 };
  for (const k in t) {
    if (k.startsWith('I:')) o.income -= t[k]; else if (k.startsWith('X:')) o.expense += t[k];
    else if (k === 'A:cash') o.cash += t[k]; else if (k.startsWith('L:')) o.liabilities -= t[k];
  }
  return o;
}

/**
 * WHAT MOVED IN THE ACCOUNT in one month — the rows of the screen "למה היתרה השתנתה" and totals that are the sum of exactly
 * those rows (the second review, M2: the header used gross pay and left loan money out, so it did not match the rows).
 * → {rows: [{e, cash}] newest first (cash = what the entry did to A:cash; 0 = no movement in the account),
 *    in (Σ of the positive rows), out (Σ of the negative rows, as a positive number), change = in − out, detailed}
 * For a month whose detail was folded away only `change` is known (detailed: false).
 */
export function cashMonth(st, month) {
  if (st.ledger.archive[month]) { const c = st.ledger.archive[month]['A:cash'] || 0; return { rows: [], in: 0, out: 0, change: c, detailed: false }; }
  const rows = entriesOf(st, month).slice().reverse().map((e) => ({ e, cash: e.lines.reduce((s, l) => s + (l[0] === 'A:cash' ? l[1] : 0), 0) }));
  let i = 0, o = 0; for (const r of rows) { if (r.cash > 0) i += r.cash; else o -= r.cash; }
  return { rows, in: i, out: o, change: i - o, detailed: true };
}

/** Fold months older than `keep` into per-month account totals (the balances are untouched): keeps a save small for a 40-year life. */
export function compact(st, keep = KEEP_MONTHS) {
  const L = st.ledger; const cut = st.month - keep; if (cut <= L.archivedThrough) return 0;
  let n = 0; const rest = [];
  for (const e of L.entries) {
    if (e.m > cut) { rest.push(e); continue; }
    const a = (L.archive[e.m] ||= {});
    for (const [acct, amt] of e.lines) a[acct] = (a[acct] || 0) + amt;
    delete L.keys[e.key]; n++;
  }
  L.entries = rest; L.archivedThrough = cut;
  return n;
}
