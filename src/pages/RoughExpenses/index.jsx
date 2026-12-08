import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { AlertTriangle, FileDown, NotebookPen, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGetQuery, usePostMutation, usePutMutation, useDeleteMutation } from '../../api/apiSlice';
import { selectCurrentPropertyId, selectCurrentProperty } from '../../store/slices/propertiesSlice';
import { selectAuthUser } from '../../store/slices/authSlice';
import Modal         from '../../components/ui/Modal';
import Button        from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DatePicker    from '../../components/ui/DatePicker';
import EmptyState    from '../../components/ui/EmptyState';
import { cn } from '../../utils/cn';
import ReportModal   from './ReportModal';

const PAGE_SIZE = 20;
const WALLET_SUGGESTIONS = ['Cash', 'Home Wallet', 'Vehicle Wallet', 'Property Wallet', 'Salary Wallet', 'Amaraa Wallet'];
const TYPE_SUGGESTIONS   = ['Grocery', 'Fuel', 'Repair', 'Food', 'Transport', 'Tips', 'Other'];
const CONFIRM_WORD = 'CLEAR';

const INP = 'w-full h-11 px-3 rounded-xl border border-slate-200 text-[16px] sm:text-[13px] text-slate-700 placeholder:text-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-accent-500/30 focus:border-accent-500';
const LABEL = 'block text-[12px] font-semibold text-slate-600 mb-1';
const CARD = 'bg-white rounded-2xl border border-slate-100';

const fmt = (n) => Number(n ?? 0).toLocaleString('en-AE', { maximumFractionDigits: 2 });
const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function ExpenseForm({ propertyId, entry, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    type:   entry?.type   ?? '',
    detail: entry?.detail ?? '',
    wallet: entry?.wallet ?? '',
    amount: entry?.amount ?? '',
    date:   entry?.date   ?? today(),
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const [addMut,    { isLoading: adding }]   = usePostMutation();
  const [updateMut, { isLoading: updating }] = usePutMutation();
  const saving = adding || updating;

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!form.type.trim())          return toast.error('Enter the expense type');
    if (!(Number(form.amount) > 0)) return toast.error('Enter an amount greater than 0');
    const body = { ...form, amount: Number(form.amount) };
    try {
      if (entry) await updateMut({ path: `/rough-expenses/${entry.id}`, body }).unwrap();
      else       await addMut({ path: '/rough-expenses', body: { ...body, propertyId } }).unwrap();
      toast.success(entry ? 'Expense updated' : 'Expense added');
      onSaved(!entry);
      onClose();
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not save the expense');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="re-type" className={LABEL}>Expense type *</label>
          <input id="re-type" list="re-types" maxLength={60} value={form.type} onChange={(e) => set('type', e.target.value)}
            placeholder="e.g. Grocery" autoComplete="off" className={INP} />
          <datalist id="re-types">{TYPE_SUGGESTIONS.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        <div>
          <label htmlFor="re-amount" className={LABEL}>Amount (AED) *</label>
          <input id="re-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={form.amount}
            onChange={(e) => set('amount', e.target.value)} placeholder="0.00" className={INP} />
        </div>
      </div>

      <div>
        <label htmlFor="re-wallet" className={LABEL}>Which wallet</label>
        <input id="re-wallet" list="re-wallets" maxLength={60} value={form.wallet} onChange={(e) => set('wallet', e.target.value)}
          placeholder="Choose or type, e.g. Cash" autoComplete="off" className={INP} />
        <datalist id="re-wallets">{WALLET_SUGGESTIONS.map((w) => <option key={w} value={w} />)}</datalist>
        <p className="text-[11px] text-slate-400 mt-1">Only a note. No wallet balance changes.</p>
      </div>

      <div>
        <label htmlFor="re-detail" className={LABEL}>Detail</label>
        <textarea id="re-detail" rows={3} maxLength={500} value={form.detail} onChange={(e) => set('detail', e.target.value)}
          placeholder="What was it for?" className={cn(INP, 'h-auto py-2.5 resize-y')} />
      </div>

      <div>
        <p className={LABEL}>Date</p>
        <DatePicker value={form.date} onChange={(v) => set('date', v)} required className={INP} />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <Button type="button" variant="outline" size="xl" className="min-h-[44px]" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" size="xl" className="min-h-[44px]" loading={saving}>{entry ? 'Save changes' : 'Add expense'}</Button>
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
      toast.success('All rough expenses cleared');
      onCleared();
      onClose();
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not clear the expenses');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200">
        <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <p className="text-[12px] text-red-700 leading-relaxed">
          This permanently deletes all <b>{count}</b> rough {count === 1 ? 'expense' : 'expenses'} of this property.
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
  const [page,     setPage]     = useState(1);
  const [editing,  setEditing]  = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { currentData, data, isError, error, refetch } = useGetQuery(
    { path: '/rough-expenses', params: { propertyId, page, limit: PAGE_SIZE, ...(search && { search }), ...(wallet && { wallet }) } },
    { skip: !propertyId },
  );
  const items = data?.items ?? [];
  const filtered = !!(search || wallet);

  if (currentData && page > currentData.pages) setPage(currentData.pages);
  if (currentData && wallet && !currentData.byWallet.some((w) => w.wallet === wallet)) setWallet('');

  const resetFilters = () => { setSearchInput(''); setSearch(''); setWallet(''); setPage(1); };

  const [deleteMut, { isLoading: isDeleting }] = useDeleteMutation();
  const handleDelete = async () => {
    try {
      await deleteMut({ path: `/rough-expenses/${deleting.id}` }).unwrap();
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err?.data?.error ?? 'Could not delete the expense');
    }
    setDeleting(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg,#0b1d3a,#1e3a6e)' }}>
              <NotebookPen className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Rough Expenses</h1>
          </div>
          <p className="text-slate-500 text-[13px]">
            A separate notebook{property?.name ? ` for ${property.name}` : ''}. It does not change wallets or your expense records.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isAdmin && data?.allCount > 0 && (
            <Button variant="danger-outline" icon={Trash2} onClick={() => setClearing(true)}>Clear all</Button>
          )}
          {data?.allCount > 0 && (
            <Button variant="outline" icon={FileDown} onClick={() => setReporting(true)}>Report</Button>
          )}
          <Button icon={Plus} onClick={() => setEditing('new')} disabled={!propertyId}>Add expense</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={cn(CARD, 'p-4')}>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{filtered ? 'Filtered total' : 'Total'}</p>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums break-words">AED {fmt(data?.totalAmount)}</p>
        </div>
        <div className={cn(CARD, 'p-4')}>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Entries</p>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums">{data?.total ?? 0}</p>
        </div>
      </div>

      {data?.byWallet?.some((w) => w.wallet) && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ wallet: '', label: 'All' }, ...data.byWallet.filter((w) => w.wallet)].map((w) => (
            <button key={w.wallet || 'all'} type="button" aria-pressed={wallet === w.wallet}
              onClick={() => { setWallet(w.wallet); setPage(1); }}
              className={cn('shrink-0 px-3.5 py-2 rounded-xl border text-[12px] font-bold whitespace-nowrap transition-colors',
                wallet === w.wallet ? 'bg-navy-900 border-navy-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300')}>
              {w.label ?? `${w.wallet} · AED ${fmt(w.amount)}`}
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search rough expenses"
          placeholder="Search type, detail or wallet" className={cn(INP, 'pl-9 pr-10')} />
        {searchInput && (
          <button type="button" aria-label="Clear search" onClick={() => setSearchInput('')}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={cn(CARD, 'overflow-hidden')}>
        {isError ? (
          <div className="py-12 px-6 text-center space-y-3">
            <p className="text-[13px] text-slate-600">{error?.data?.error ?? 'Could not load rough expenses.'}</p>
            <Button variant="outline" icon={RefreshCw} onClick={refetch}>Try again</Button>
          </div>
        ) : !data ? (
          <div className="p-4 space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          filtered
            ? <EmptyState icon={Search} title="Nothing matches" action={resetFilters} actionLabel="Show all" />
            : <EmptyState icon={NotebookPen} title="No rough expenses yet" description="Write down any expense you want to keep a note of."
                action={() => setEditing('new')} actionLabel="Add expense" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <li key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[14px] font-bold text-slate-800 break-words min-w-0">{item.type}</p>
                    <p className="sm:hidden text-[14px] font-black text-slate-900 tabular-nums whitespace-nowrap">AED {fmt(item.amount)}</p>
                  </div>
                  {item.detail && <p className="text-[12px] text-slate-500 break-words whitespace-pre-line mt-0.5">{item.detail}</p>}
                  <div className="flex items-center gap-2 flex-wrap mt-1.5 text-[11px] text-slate-400">
                    <span>{fmtDate(item.date)}</span>
                    {item.wallet && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold break-all">{item.wallet}</span>}
                  </div>
                </div>
                <p className="hidden sm:block text-[15px] font-black text-slate-900 tabular-nums whitespace-nowrap">AED {fmt(item.amount)}</p>
                <div className="flex justify-end gap-1">
                  <button type="button" aria-label={`Edit ${item.type}`} onClick={() => setEditing(item)}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" aria-label={`Delete ${item.type}`} onClick={() => setDeleting(item)}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {data?.pages > 1 && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span className="text-[12px] text-slate-400 tabular-nums">Page {page} of {data.pages}</span>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add Rough Expense' : 'Edit Rough Expense'} size="md">
        {editing && (
          <ExpenseForm propertyId={propertyId} entry={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)} onSaved={(isNew) => { if (isNew) resetFilters(); }} />
        )}
      </Modal>

      <Modal open={clearing} onClose={() => setClearing(false)} title="Clear All Rough Expenses" size="sm">
        <ClearAllForm propertyId={propertyId} count={data?.allCount ?? 0} onClose={() => setClearing(false)} onCleared={resetFilters} />
      </Modal>

      <ReportModal open={reporting} onClose={() => setReporting(false)} propertyId={propertyId}
        wallets={(data?.byWallet ?? []).map((w) => w.wallet).filter(Boolean)} />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} loading={isDeleting}
        title="Delete expense" message={deleting ? `Delete "${deleting.type}" of AED ${fmt(deleting.amount)}?` : ''} />
    </div>
  );
}

export default function RoughExpensesPage() {
  const propertyId = useSelector(selectCurrentPropertyId);
  return <RoughExpenses key={propertyId} propertyId={propertyId} />;
}
