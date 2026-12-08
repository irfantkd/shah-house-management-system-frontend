import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { apiSlice, useGetQuery, usePostMutation } from '../../api/apiSlice';
import { selectCurrentPropertyId, selectCurrentProperty } from '../../store/slices/propertiesSlice';
import Modal  from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { cn } from '../../utils/cn';
import toast from 'react-hot-toast';

const WALLET_LABELS = {
  vehicle:  'Vehicle',
  home:     'Home',
  property: 'Property',
  salary:   'Salary',
  amaraa:   'Amaraa',
};

const ROWS = [
  { k: 'transactions',     l: 'Wallet transactions' },
  { k: 'expenses',         l: 'Expenses' },
  { k: 'carExpenses',      l: 'Vehicle expenses' },
  { k: 'fuelLogs',         l: 'Fuel logs' },
  { k: 'carMaintenance',   l: 'Vehicle maintenance records' },
  { k: 'taskExpenses',     l: 'Maintenance task expenses' },
  { k: 'salaryPayments',   l: 'Salary payments' },
  { k: 'advances',         l: 'Salary advances' },
  { k: 'contractPayments', l: 'Contract payments' },
];

const STALE_AFTER_RESET = ['wallet', 'expenses', 'transactions', 'cars', 'tasks', 'employees', 'contracts', 'companies', 'history', 'dashboard'];

const CONFIRM_WORD = 'RESET';
const fmt = (n) => Number(n).toLocaleString('en-AE', { maximumFractionDigits: 2 });

function ResetForm({ propertyId, initialWallet, onBusy, onClose, onReset }) {
  const dispatch = useDispatch();
  const property = useSelector(selectCurrentProperty);
  const [wallet,  setWallet]  = useState(initialWallet ?? null);
  const [typed,   setTyped]   = useState('');

  // currentData, not data: never show another wallet's numbers while loading
  const { currentData: preview, isFetching, isError, error, refetch } = useGetQuery(
    { path: '/wallet/reset-preview', params: { propertyId, walletType: wallet } },
    { skip: !propertyId || !wallet, refetchOnMountOrArgChange: true },
  );
  const [resetMut, { isLoading: isResetting }] = usePostMutation();

  const ready        = !!preview && !isFetching && !isError;
  const nothingToDo  = ready && preview.total === 0 && !preview.balance && !preview.totalDeposited;
  const confirmed    = typed.trim().toUpperCase() === CONFIRM_WORD;
  const label        = wallet ? `${WALLET_LABELS[wallet]} Wallet` : '';

  const pickWallet = (k) => { setWallet(k); setTyped(''); };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!ready || nothingToDo || !confirmed || isResetting) return;
    onBusy(true);
    try {
      await resetMut({ path: '/wallet/reset', body: { propertyId, walletType: wallet, confirm: CONFIRM_WORD } }).unwrap();
      dispatch(apiSlice.util.invalidateTags(STALE_AFTER_RESET.map((type) => ({ type, id: 'LIST' }))));
      toast.success(`${label} has been reset`);
      onReset?.();
      onBusy(false);
      onClose();
    } catch (err) {
      onBusy(false);
      toast.error(err?.data?.error ?? 'Could not confirm the reset. Check the wallet before trying again.');
      refetch();
    }
  };

  return (
    <form onSubmit={handleReset} className="space-y-4">
      {!initialWallet && (
        <div>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">Choose a wallet</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(WALLET_LABELS).map(([k, l]) => (
              <button key={k} type="button" disabled={isResetting} aria-pressed={wallet === k} onClick={() => pickWallet(k)}
                className={cn('h-11 rounded-xl border-2 text-[13px] font-bold transition-colors disabled:opacity-50',
                  wallet === k ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300')}>
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      {wallet && (
        <>
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-[12px] text-red-700 leading-relaxed">
              <p className="text-[13px] font-bold text-red-800">This permanently deletes data. It cannot be undone.</p>
              <p className="mt-1">
                The {label}{property?.name ? ` of ${property.name}` : ''} goes back to AED 0, and its transactions and the
                records it paid for are removed. Cars, employees, contracts and tasks themselves are kept.
              </p>
            </div>
          </div>

          {isFetching && (
            <div className="flex items-center justify-center gap-2 py-8 text-slate-400 text-[13px]">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking what will be deleted…
            </div>
          )}

          {isError && !isFetching && (
            <div className="text-center py-6 space-y-3">
              <p className="text-[13px] text-slate-600">{error?.data?.error ?? 'Could not load the details.'}</p>
              <Button type="button" variant="outline" onClick={refetch}>Try again</Button>
            </div>
          )}

          {nothingToDo && (
            <p className="py-6 text-center text-[13px] text-slate-500">This wallet is already empty. There is nothing to reset.</p>
          )}

          {ready && !nothingToDo && (
            <>
              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-[13px]">
                <div className="flex justify-between gap-3 px-4 py-2.5 bg-slate-50 rounded-t-2xl">
                  <span className="font-bold text-slate-700">Current balance</span>
                  <span className="font-black text-slate-900 tabular-nums whitespace-nowrap">AED {fmt(preview.balance)} → 0</span>
                </div>
                {ROWS.filter(({ k }) => preview.counts[k] > 0).map(({ k, l }) => (
                  <div key={k} className="flex justify-between gap-3 px-4 py-2.5">
                    <span className="text-slate-600">
                      {l}
                      {k === 'transactions' && preview.counts.deposits > 0 && (
                        <span className="text-slate-400"> (incl. {preview.counts.deposits} {preview.counts.deposits === 1 ? 'deposit' : 'deposits'})</span>
                      )}
                    </span>
                    <span className="font-bold text-red-600 tabular-nums">{preview.counts[k]}</span>
                  </div>
                ))}
              </div>

              {preview.counts.salaryPayments > 0 && (
                <p className="text-[12px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                  Employees will show as unpaid for the removed months. Check before paying them again.
                </p>
              )}

              <div>
                <label htmlFor="reset-confirm" className="block text-[12px] font-semibold text-slate-600 mb-1">
                  Type <span className="font-black text-red-600">{CONFIRM_WORD}</span> to confirm
                </label>
                <input id="reset-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={isResetting}
                  autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={CONFIRM_WORD}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-[16px] sm:text-[14px] font-bold tracking-widest text-slate-800 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500" />
              </div>
            </>
          )}
        </>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <Button type="button" variant="outline" size="xl" className="min-h-[44px]" onClick={onClose} disabled={isResetting}>Cancel</Button>
        <Button type="submit" variant="danger" size="xl" className="min-h-[44px]" icon={Trash2} loading={isResetting}
          disabled={!ready || nothingToDo || !confirmed}>
          {isResetting ? 'Resetting…' : label ? `Reset ${label}` : 'Reset wallet'}
        </Button>
      </div>
    </form>
  );
}

export default function ResetWalletModal({ open, onClose, onReset, walletType }) {
  const propertyId = useSelector(selectCurrentPropertyId);
  const [busy, setBusy] = useState(false);

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="Reset Wallet" subtitle="Clear a wallet and its records" size="md">
      <ResetForm propertyId={propertyId} initialWallet={walletType} onBusy={setBusy} onClose={onClose} onReset={onReset} />
    </Modal>
  );
}
