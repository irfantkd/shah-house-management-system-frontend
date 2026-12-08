import { useState } from 'react';
import { useSelector } from 'react-redux';
import { FileDown, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../api/apiSlice';
import Modal      from '../../components/ui/Modal';
import Button     from '../../components/ui/Button';
import DatePicker from '../../components/ui/DatePicker';
import { cn } from '../../utils/cn';

const PERIODS = [
  { k: 'week',      l: 'This Week'     },
  { k: 'month',     l: 'This Month'    },
  { k: 'lastMonth', l: 'Last Month'    },
  { k: 'last3',     l: 'Last 3 Months' },
  { k: 'all',       l: 'All Time'      },
  { k: 'custom',    l: 'Custom Range'  },
];

const INP = 'w-full h-11 px-3 rounded-xl border border-slate-200 text-[16px] sm:text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-accent-500/30 focus:border-accent-500';
const LABEL = 'block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function dateRange(period, start, end) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  if (period === 'week')      return { startDate: iso(new Date(y, m, d - 6)), endDate: iso(now) };
  if (period === 'month')     return { startDate: iso(new Date(y, m, 1)),     endDate: iso(now) };
  if (period === 'lastMonth') return { startDate: iso(new Date(y, m - 1, 1)), endDate: iso(new Date(y, m, 0)) };
  if (period === 'last3')     return { startDate: iso(new Date(y, m - 3, d)), endDate: iso(now) };
  if (period === 'custom')    return { startDate: start, endDate: end };
  return {};
}

function ReportForm({ propertyId, wallets }) {
  const token = useSelector((s) => s.auth?.token);
  const [wallet, setWallet] = useState('');
  const [period, setPeriod] = useState('month');
  const [start,  setStart]  = useState('');
  const [end,    setEnd]    = useState('');
  const [busy,   setBusy]   = useState(false);
  const [report, setReport] = useState(null);

  const range = dateRange(period, start, end);
  const query = new URLSearchParams({ propertyId, ...(wallet && { wallet }), ...range }).toString();
  const incomplete = period === 'custom' && (!start || !end);
  const backwards  = period === 'custom' && !incomplete && start > end;
  const file = report?.query === query ? report.file : null;
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });

  const build = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/rough-expenses/report?${query}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      const blob = await res.blob();
      const name = `Shah-Rough-Expenses-${range.startDate ? `${range.startDate}-to-${range.endDate}` : 'all-time'}.pdf`;
      setReport({ query, file: new File([blob], name, { type: 'application/pdf' }) });
    } catch (err) {
      toast.error(err.message || 'Could not build the report');
    }
    setBusy(false);
  };

  const save = () => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const share = async () => {
    try {
      await navigator.share({ files: [file], title: 'Rough Expenses Report' });
    } catch (err) {
      if (err?.name !== 'AbortError') toast.error('Could not share. Use Save to device instead.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="rr-wallet" className={LABEL}>Wallet</label>
        <select id="rr-wallet" value={wallet} onChange={(e) => setWallet(e.target.value)} disabled={busy} className={INP}>
          <option value="">All wallets</option>
          {wallets.map((w) => <option key={w} value={w}>{w}</option>)}
        </select>
      </div>

      <div>
        <p className={LABEL}>Period</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PERIODS.map(({ k, l }) => (
            <button key={k} type="button" aria-pressed={period === k} disabled={busy} onClick={() => setPeriod(k)}
              className={cn('h-11 rounded-xl border-2 text-[12px] font-bold transition-colors',
                period === k ? 'bg-navy-900 border-navy-900 text-white' : 'bg-slate-50 border-slate-100 text-slate-500 hover:border-slate-200')}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {period === 'custom' && (
        <div className="space-y-3">
          <div><p className={LABEL}>Start date</p><DatePicker value={start} onChange={setStart} className={INP} /></div>
          <div><p className={LABEL}>End date</p><DatePicker value={end} onChange={setEnd} className={INP} /></div>
          {backwards && <p className="text-[12px] text-red-600">The start date is after the end date.</p>}
        </div>
      )}

      {file ? (
        <div className="space-y-2">
          <p className="text-[12px] text-slate-500 text-center break-words">{file.name} is ready</p>
          <div className={cn('grid gap-2', canShare ? 'grid-cols-1 min-[420px]:grid-cols-2' : 'grid-cols-1')}>
            <Button size="xl" className="min-h-[44px]" variant={canShare ? 'outline' : 'primary'} icon={FileDown} onClick={save}>Save to device</Button>
            {canShare && <Button size="xl" className="min-h-[44px]" icon={Share2} onClick={share}>Share</Button>}
          </div>
        </div>
      ) : (
        <Button size="xl" className="w-full min-h-[44px]" icon={FileDown} loading={busy} disabled={incomplete || backwards} onClick={build}>
          {busy ? 'Building PDF…' : 'Build report PDF'}
        </Button>
      )}
    </div>
  );
}

export default function ReportModal({ open, onClose, propertyId, wallets }) {
  return (
    <Modal open={open} onClose={onClose} title="Rough Expenses Report" subtitle="A4 PDF" size="sm">
      <ReportForm propertyId={propertyId} wallets={wallets} />
    </Modal>
  );
}
