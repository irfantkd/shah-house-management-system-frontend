import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, FileDown, NotebookPen, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGetQuery, usePostMutation, usePutMutation, useDeleteMutation } from '../../api/apiSlice';
import { selectCurrentPropertyId, selectCurrentProperty } from '../../store/slices/propertiesSlice';
import { selectAuthUser } from '../../store/slices/authSlice';
import Modal         from '../../components/ui/Modal';
import Button        from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DatePicker    from '../../components/ui/DatePicker';
import EmptyState    from '../../components/ui/EmptyState';
import SwipeableRow  from '../../components/ui/SwipeableRow';
import { cn } from '../../utils/cn';
import ReportModal   from './ReportModal';

const PAGE_SIZE = 20;
const DEFAULT_WALLETS    = ['Cash', 'Home Wallet', 'Vehicle Wallet', 'Property Wallet', 'Salary Wallet', 'Amaraa Wallet'];
const TYPE_SUGGESTIONS   = ['Grocery', 'Fuel', 'Repair', 'Food', 'Transport', 'Tips', 'Other'];
const SOURCE_SUGGESTIONS = ['Cash received', 'Bank withdrawal', 'From owner', 'Transfer', 'Other'];
const KINDS = [{ k: '', l: 'All' }, { k: 'in', l: 'Deposits' }, { k: 'out', l: 'Expenses' }];
const CONFIRM_WORD = 'CLEAR';

const INP = 'w-full h-11 px-3 rounded-xl border border-slate-200 text-[16px] sm:text-[13px] text-slate-700 placeholder:text-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-accent-500/30 focus:border-accent-500';
const LABEL = 'block text-[12px] font-semibold text-slate-600 mb-1';
const CARD = 'bg-white rounded-2xl border border-slate-100';

const fmt = (n) => Number(n ?? 0).toLocaleString('en-AE', { maximumFractionDigits: 2 });
const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const shortName = (name) => name.replace(/ Wallet$/, '');

const dayString = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const round = (n) => Math.round(n * 100) / 100 + 0; // + 0 turns -0 into 0
const dayLabel = (d) => (d === dayString() ? 'Today' : d === dayString(-1) ? 'Yesterday' : fmtDate(d));

function WalletPicker({ names, balances, value, onChange, label }) {
  const [custom, setCustom] = useState(false);
  const tile = 'rounded-xl border-2 px-2 py-2 min-h-[52px] min-w-0 text-center transition-all active:scale-95';
  const on  = 'border-navy-900 bg-navy-900 text-white';
  const off = 'border-slate-100 bg-slate-50 text-slate-700';

  return (
    <fieldset>
      <legend className={LABEL}>{label} *</legend>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {names.map((name) => {
          const active = !custom && value === name;
          const left = balances[name] ?? 0;
          return (
            <button key={name} type="button" aria-pressed={active} aria-label={`Choose ${name}`}
              onClick={() => { setCustom(false); onChange(name); }} className={cn(tile, active ? on : off)}>
              <span className="block text-[12px] font-bold truncate">{shortName(name)}</span>
              <span className={cn('block text-[10px] tabular-nums truncate',
                left < 0 ? (active ? 'text-red-300' : 'text-red-600') : (active ? 'text-slate-300' : 'text-slate-400'))}>
                {fmt(left)}
              </span>
            </button>
          );
        })}
        <button type="button" aria-pressed={custom} onClick={() => { setCustom(true); onChange(''); }}
          className={cn(tile, 'text-[12px] font-bold border-dashed', custom ? on : 'border-slate-200 text-slate-500')}>
          + New wallet
        </button>
      </div>
      {custom && (
        <input id="re-new-wallet" aria-label="New wallet name" maxLength={60} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder="New wallet name" autoComplete="off" autoFocus className={cn(INP, 'mt-2')} />
      )}
    </fieldset>
  );
}

function EntryForm({ propertyId, entry, initial, wallets, balances, onClose, onSaved, onDelete }) {
  const [form, setForm] = useState(() => ({
    kind:   entry?.kind   ?? initial.kind,
    type:   entry?.type   ?? '',
    detail: entry?.detail ?? '',
    wallet: entry?.wallet ?? initial.wallet,
    amount: entry?.amount ?? '',
    date:   entry?.date   ?? dayString(),
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const [addMut,    { isLoading: adding }]   = usePostMutation();
  const [updateMut, { isLoading: updating }] = usePutMutation();
  const saving = adding || updating;
  const isIn = form.kind === 'in';

  const typed  = form.wallet.trim();
  const chosen = wallets.find((n) => n.toLowerCase() === typed.toLowerCase()) ?? typed;
  // Balance without the entry being edited, so it is not counted twice
  const before = round((balances[chosen] ?? 0)
    - (entry && entry.wallet === chosen ? (entry.kind === 'in' ? entry.amount : -entry.amount) : 0));
  const amount = Number(form.amount) > 0 ? Number(form.amount) : 0;
  const after  = round(before + (isIn ? amount : -amount));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!typed)                     return toast.error('Choose a wallet');
    if (!form.type.trim())          return toast.error(isIn ? 'Enter where the money came from' : 'Enter the expense type');
    if (!(Number(form.amount) > 0)) return toast.error('Enter an amount greater than 0');
    const body = { ...form, wallet: chosen, amount: Number(form.amount) };
    try {
      const res = entry
        ? await updateMut({ path: `/rough-expenses/${entry.id}`, body }).unwrap()
        : await addMut({ path: '/rough-expenses', body: { ...body, propertyId } }).unwrap();
      toast.success(entry ? 'Entry updated' : isIn ? `Deposit added to ${chosen}` : `Expense added from ${chosen}`);
      if (!entry) onSaved(res?.data ?? res);
      onClose();
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not save the entry');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
        {[{ k: 'in', l: 'Deposit', on: 'bg-emerald-600' }, { k: 'out', l: 'Expense', on: 'bg-red-600' }].map(({ k, l, on }) => (
          <button key={k} type="button" aria-pressed={form.kind === k} onClick={() => set('kind', k)}
            className={cn('h-11 rounded-xl text-[13px] font-bold transition-colors',
              form.kind === k ? `${on} text-white shadow-sm` : 'text-slate-500')}>
            {l}
          </button>
        ))}
      </div>

      <div className="text-center">
        <label htmlFor="re-amount" className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">Amount (AED)</label>
        <input id="re-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={form.amount}
          onChange={(e) => set('amount', e.target.value)} placeholder="0.00"
          className={cn('w-full h-16 bg-transparent text-center text-[36px] font-black tabular-nums border-b-2 border-slate-200 focus:outline-none focus:border-accent-500 placeholder:text-slate-300',
            isIn ? 'text-emerald-600' : 'text-red-600')} />
      </div>

      <WalletPicker label={isIn ? 'Deposit into wallet' : 'Pay from wallet'} names={wallets} balances={balances}
        value={form.wallet} onChange={(v) => set('wallet', v)} />

      {typed && (
        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-[12px]" aria-live="polite">
          <div className="flex justify-between gap-3 text-slate-500">
            <span>Balance now</span><span className="tabular-nums">AED {fmt(before)}</span>
          </div>
          <div className="flex justify-between gap-3 mt-1 font-bold text-slate-800">
            <span>After this {isIn ? 'deposit' : 'expense'}</span>
            <span className={cn('tabular-nums', after < 0 && 'text-red-600')}>AED {fmt(after)}</span>
          </div>
          {!isIn && after < 0 && <p className="mt-1.5 text-red-600">This is more than the wallet has. The balance will go below zero.</p>}
        </div>
      )}

      <div>
        <label htmlFor="re-type" className={LABEL}>{isIn ? 'Received from *' : 'Expense type *'}</label>
        <input id="re-type" maxLength={60} value={form.type} onChange={(e) => set('type', e.target.value)}
          placeholder={isIn ? 'e.g. Cash received' : 'e.g. Grocery'} autoComplete="off" className={INP} />
        <div className="flex gap-1.5 overflow-x-auto mt-2 pb-1">
          {(isIn ? SOURCE_SUGGESTIONS : TYPE_SUGGESTIONS).map((t) => (
            <button key={t} type="button" aria-pressed={form.type === t} onClick={() => set('type', t)}
              className={cn('shrink-0 h-8 px-3 rounded-full border text-[12px] font-semibold whitespace-nowrap',
                form.type === t ? 'bg-navy-900 border-navy-900 text-white' : 'bg-white border-slate-200 text-slate-600')}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="re-detail" className={LABEL}>Detail (optional)</label>
        <textarea id="re-detail" rows={2} maxLength={500} value={form.detail} onChange={(e) => set('detail', e.target.value)}
          placeholder="What was it for?" className={cn(INP, 'h-auto py-2.5 resize-y')} />
      </div>

      <div>
        <p className={LABEL}>Date</p>
        <DatePicker value={form.date} onChange={(v) => set('date', v)} required className={INP} />
      </div>

      <p className="text-[11px] text-slate-400 text-center">Rough wallets only. Your real wallet balances do not change.</p>

      <div className="sticky -bottom-5 sm:-bottom-6 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-3 bg-white border-t border-slate-100 flex gap-2">
        {entry && (
          <Button type="button" variant="danger-outline" size="xl" className="min-h-[48px] px-4" aria-label="Delete entry"
            icon={Trash2} onClick={onDelete} disabled={saving} />
        )}
        <Button type="submit" size="xl" className="min-h-[48px] flex-1" loading={saving}>
          {entry ? 'Save changes' : isIn ? 'Add deposit' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
}

function ClearAllForm({ propertyId, count, onClose, onCleared }) {
  const [typed, setTyped] = useState('');
  const [clearMut, { isLoading }] = usePostMutation();
  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

  const submit = async (e) => {
    e.preventDefault();
    if (!confirmed || isLoading) return;
    try {
      await clearMut({ path: '/rough-expenses/clear', body: { propertyId, confirm: CONFIRM_WORD } }).unwrap();
      toast.success('All rough entries cleared');
      onCleared();
      onClose();
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not clear the entries');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200">
        <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <p className="text-[12px] text-red-700 leading-relaxed">
          This permanently deletes all <b>{count}</b> rough {count === 1 ? 'entry' : 'entries'} (money in and out) of this property.
          It cannot be undone. Wallets and your other records are not affected.
        </p>
      </div>
      <div>
        <label htmlFor="re-confirm" className={LABEL}>Type <b className="text-red-600">{CONFIRM_WORD}</b> to confirm</label>
        <input id="re-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={CONFIRM_WORD}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} className={cn(INP, 'font-bold tracking-widest')} />
      </div>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button type="button" variant="outline" size="xl" className="min-h-[44px]" onClick={onClose} disabled={isLoading}>Cancel</Button>
        <Button type="submit" variant="danger" size="xl" className="min-h-[44px]" icon={Trash2} loading={isLoading} disabled={!confirmed}>
          Clear all
        </Button>
      </div>
    </form>
  );
}

function RoughExpenses({ propertyId }) {
  const property   = useSelector(selectCurrentProperty);
  const isAdmin    = useSelector(selectAuthUser)?.role === 'admin';

  const [searchInput, setSearchInput] = useState('');
  const [search,   setSearch]   = useState('');
  const [wallet,   setWallet]   = useState('');
  const [kind,     setKind]     = useState('');
  const [page,     setPage]     = useState(1);
  const [editing,  setEditing]  = useState(null); // { kind } to add, or { entry } to edit
  const [deleting, setDeleting] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const heroRef = useRef(null);

  // Show the floating actions once the balance card has scrolled away
  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { currentData, data, isError, error, refetch } = useGetQuery(
    { path: '/rough-expenses', params: { propertyId, page, limit: PAGE_SIZE, ...(search && { search }), ...(wallet && { wallet }), ...(kind && { kind }) } },
    { skip: !propertyId },
  );
  const items = data?.items ?? [];
  const filtered = !!(search || wallet || kind);
  const byWallet = data?.byWallet ?? [];
  const shown = byWallet.filter((w) => !wallet || w.wallet === wallet);
  const moneyIn  = shown.reduce((s, w) => s + w.in, 0);
  const moneyOut = shown.reduce((s, w) => s + w.out, 0);
  const balance  = round(moneyIn - moneyOut);
  const usedNames   = byWallet.map((w) => w.wallet).filter(Boolean);
  const walletNames = [...new Set([...DEFAULT_WALLETS, ...usedNames])];
  const totalsOf = Object.fromEntries(byWallet.map((w) => [w.wallet, w]));
  const balances = Object.fromEntries(byWallet.map((w) => [w.wallet, round(w.in - w.out)]));
  const add = (k) => setEditing({ kind: k });
  const openWallet = (name) => { setWallet(name); setPage(1); };
  const days = [...new Set(items.map((i) => i.date))];

  if (currentData && page > currentData.pages) setPage(currentData.pages);
  if (currentData && wallet && !DEFAULT_WALLETS.includes(wallet) && !currentData.byWallet.some((w) => w.wallet === wallet)) setWallet('');

  const resetFilters = () => { setSearchInput(''); setSearch(''); setWallet(''); setKind(''); setPage(1); };
  // Keep the wallet you are looking at, unless the new entry went elsewhere
  const showNew = (saved) => {
    const keep = wallet && saved?.wallet === wallet ? wallet : '';
    resetFilters();
    setWallet(keep);
  };

  const [deleteMut, { isLoading: isDeleting }] = useDeleteMutation();
  const handleDelete = async () => {
    try {
      await deleteMut({ path: `/rough-expenses/${deleting.id}` }).unwrap();
      toast.success('Entry deleted');
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not delete the entry');
    }
    setDeleting(null);
  };

  const actions = (
    <>
      <button type="button" onClick={() => add('in')} disabled={!propertyId}
        className="flex-1 h-12 rounded-2xl bg-emerald-500 text-white text-[14px] font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50">
        <ArrowDownLeft className="w-4 h-4" /> Deposit
      </button>
      <button type="button" onClick={() => add('out')} disabled={!propertyId}
        className="flex-1 h-12 rounded-2xl bg-accent-600 text-white text-[14px] font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50">
        <Plus className="w-4 h-4" /> Add expense
      </button>
    </>
  );
  const heroButton = 'h-10 min-w-10 px-2.5 rounded-xl bg-white/10 flex items-center justify-center gap-2 text-[12px] font-semibold hover:bg-white/20 active:scale-95 transition-all';
  const rowButton = 'w-10 h-10 rounded-xl flex items-center justify-center text-slate-400';

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="hidden lg:block">
        <h1 className="text-2xl font-bold text-slate-900">Rough Expenses</h1>
        <p className="text-slate-500 text-[13px]">A separate notebook{property?.name ? ` for ${property.name}` : ''}. Your real wallets are not affected.</p>
      </div>

      <section ref={heroRef} className="rounded-3xl p-4 sm:p-5 text-white shadow-lg" style={{ background: 'linear-gradient(135deg,#0b1d3a 0%,#1e3a6e 100%)' }}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-300 truncate">{wallet || 'All wallets'} · Balance</p>
          <div className="flex items-center gap-2 shrink-0">
            {data?.allCount > 0 && (
              <button type="button" aria-label="Report" onClick={() => setReporting(true)} className={heroButton}>
                <FileDown className="w-4 h-4" /><span className="hidden sm:inline">Report</span>
              </button>
            )}
            {isAdmin && data?.allCount > 0 && (
              <button type="button" aria-label="Clear all" onClick={() => setClearing(true)} className={cn(heroButton, 'text-red-300')}>
                <Trash2 className="w-4 h-4" /><span className="hidden sm:inline">Clear all</span>
              </button>
            )}
          </div>
        </div>
        <p className={cn('text-[32px] sm:text-[40px] leading-tight font-black tabular-nums break-words mt-1', balance < 0 && 'text-red-300')}>
          AED {fmt(balance)}
        </p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {[
            { label: 'Money in',  value: moneyIn,  Icon: ArrowDownLeft, color: 'text-emerald-300' },
            { label: 'Money out', value: moneyOut, Icon: ArrowUpRight,  color: 'text-red-300' },
          ].map(({ label, value, Icon, color }) => (
            <div key={label} className="rounded-2xl bg-white/10 px-3 py-2 min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] text-slate-300"><Icon className={cn('w-3.5 h-3.5', color)} />{label}</p>
              <p className="text-[15px] font-bold tabular-nums break-words">AED {fmt(value)}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-4">{actions}</div>
      </section>

      {data && (
        <section aria-label="Wallets" className="flex sm:grid sm:grid-cols-4 gap-2 overflow-x-auto snap-x pb-1">
          {['', ...walletNames].map((name) => {
            const totals = totalsOf[name] ?? { in: 0, out: 0 };
            const left = name ? balances[name] ?? 0 : round(byWallet.reduce((sum, w) => sum + w.in - w.out, 0));
            const active = wallet === name;
            return (
              <button key={name || 'all'} type="button" aria-pressed={active} aria-label={name ? `Wallet ${name}` : 'All wallets'}
                onClick={() => openWallet(active ? '' : name)}
                className={cn('snap-start shrink-0 w-[132px] sm:w-auto text-left rounded-2xl border-2 bg-white p-3 min-w-0 transition-all active:scale-95',
                  active ? 'border-accent-600 shadow-sm' : 'border-slate-100')}>
                <p className="text-[12px] font-bold text-slate-500 truncate">{name ? shortName(name) : 'All'}</p>
                <p className={cn('text-[15px] font-black tabular-nums truncate', left < 0 ? 'text-red-600' : 'text-slate-900')}>AED {fmt(left)}</p>
                <p className="text-[10px] text-slate-400 tabular-nums truncate">
                  {name ? `In ${fmt(totals.in)} · Out ${fmt(totals.out)}` : `${data.allCount} ${data.allCount === 1 ? 'entry' : 'entries'}`}
                </p>
              </button>
            );
          })}
        </section>
      )}

      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
        {KINDS.map(({ k, l }) => (
          <button key={l} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(1); }}
            className={cn('h-10 rounded-xl text-[13px] font-bold transition-colors',
              kind === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>
            {l}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search rough entries"
          placeholder="Search type, detail or wallet" className={cn(INP, 'pl-9 pr-10')} />
        {searchInput && (
          <button type="button" aria-label="Clear search" onClick={() => setSearchInput('')}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isError ? (
        <div className={cn(CARD, 'py-12 px-6 text-center space-y-3')}>
          <p className="text-[13px] text-slate-600">{error?.data?.error ?? 'Could not load rough entries.'}</p>
          <Button variant="outline" icon={RefreshCw} onClick={refetch}>Try again</Button>
        </div>
      ) : !data ? (
        <div className={cn(CARD, 'p-4 space-y-3')}>
          {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div className={CARD}>
          {wallet && !search && !kind
            ? <EmptyState icon={NotebookPen} title={`No entries in ${wallet} yet`} description="Start with a deposit, then add expenses."
                action={() => add('in')} actionLabel="Add deposit" />
            : filtered
            ? <EmptyState icon={Search} title="Nothing matches" action={resetFilters} actionLabel="Show all" />
            : <EmptyState icon={NotebookPen} title="No rough entries yet" description="Use Deposit or Add expense above to start." />}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="sm:hidden text-center text-[11px] text-slate-400">← Swipe an entry to edit or delete →</p>
          {days.map((day) => (
            <section key={day}>
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1.5">{dayLabel(day)}</h2>
              <ul className={cn(CARD, 'divide-y divide-slate-100 overflow-hidden')}>
                {items.filter((item) => item.date === day).map((item) => {
                  const isIn = item.kind === 'in';
                  const Icon = isIn ? ArrowDownLeft : ArrowUpRight;
                  return (
                    <li key={item.id}>
                      <SwipeableRow
                        onSwipeRight={() => setEditing({ entry: item })}
                        onSwipeLeft={() => setDeleting(item)}
                        leftIcon={<Pencil className="w-5 h-5 text-amber-700" />}
                        rightIcon={<Trash2 className="w-5 h-5 text-red-600" />}
                      >
                        <div className="flex items-center touch-pan-y">
                          <button type="button" aria-label={`Edit ${item.type}`} onClick={() => setEditing({ entry: item })}
                            className="flex-1 min-w-0 flex items-center gap-3 px-3 sm:px-4 py-3 min-h-[68px] text-left hover:bg-slate-50 active:bg-slate-100">
                            <span className={cn('w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                              isIn ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600')}>
                              <Icon className="w-5 h-5" />
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-[14px] font-bold text-slate-800 truncate">{item.type}</span>
                              <span className="block text-[12px] text-slate-400 line-clamp-2 break-words">
                                {[item.wallet || 'No wallet', item.detail].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                            <span className={cn('text-[15px] font-black tabular-nums whitespace-nowrap', isIn ? 'text-emerald-600' : 'text-slate-900')}>
                              {isIn ? '+' : '−'} {fmt(item.amount)}
                            </span>
                          </button>
                          <div className="hidden sm:flex pr-2">
                            <button type="button" aria-label={`Change ${item.type}`} onClick={() => setEditing({ entry: item })}
                              className={cn(rowButton, 'hover:bg-slate-100 hover:text-slate-700')}>
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" aria-label={`Delete ${item.type}`} onClick={() => setDeleting(item)}
                              className={cn(rowButton, 'hover:bg-red-50 hover:text-red-600')}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </SwipeableRow>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {data?.pages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="lg" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span className="text-[12px] text-slate-400 tabular-nums">Page {page} of {data.pages}</span>
          <Button variant="outline" size="lg" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}

      {scrolled && createPortal(
        <div data-testid="floating-actions" className="lg:hidden fixed inset-x-3 z-30 flex gap-2 p-2 rounded-3xl bg-white/95 backdrop-blur shadow-2xl border border-slate-100"
          style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}>
          {actions}
        </div>,
        document.body,
      )}
      {/* Room for the floating actions under the last row */}
      <div className="h-16 lg:hidden" />

      <Modal open={!!editing} onClose={() => setEditing(null)} size="md"
        title={editing?.entry ? 'Edit Rough Entry' : 'New Rough Entry'}>
        {editing && (
          <EntryForm propertyId={propertyId} entry={editing.entry} initial={{ kind: editing.kind, wallet }} wallets={walletNames} balances={balances}
            onClose={() => setEditing(null)} onSaved={showNew}
            onDelete={() => { setDeleting(editing.entry); setEditing(null); }} />
        )}
      </Modal>

      <Modal open={clearing} onClose={() => setClearing(false)} title="Clear All Rough Entries" size="sm">
        <ClearAllForm propertyId={propertyId} count={data?.allCount ?? 0} onClose={() => setClearing(false)} onCleared={resetFilters} />
      </Modal>

      <ReportModal open={reporting} onClose={() => setReporting(false)} propertyId={propertyId}
        wallets={usedNames} />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} loading={isDeleting}
        title="Delete entry" message={deleting ? `Delete "${deleting.type}" of AED ${fmt(deleting.amount)}?` : ''} />
    </div>
  );
}

export default function RoughExpensesPage() {
  const propertyId = useSelector(selectCurrentPropertyId);
  return <RoughExpenses key={propertyId} propertyId={propertyId} />;
}
