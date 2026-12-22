'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import AttachmentButton from '@/components/AttachmentButton';
import ExcelActions from '@/components/ExcelActions';
import { showConfirmAlert, showReasonConfirmAlert } from '@/lib/swalUtils';

type Account = { id: number; name: string; kind: 'cash' | 'bank'; opening_balance: string; balance: string };
type Entry = { id: number; account_name: string; direction: 'in' | 'out'; amount: string; description: string; transaction_date: string; status: 'pending' | 'posted' | 'rejected' | 'reversed'; created_by_name: string; approved_by_name: string | null; reversal_reason: string };
const columns = [{ key: 'account_name', label: 'Akun' }, { key: 'direction', label: 'Jenis' }, { key: 'amount', label: 'Nominal' }, { key: 'description', label: 'Keterangan' }, { key: 'transaction_date', label: 'Tanggal' }, { key: 'status', label: 'Status' }, { key: 'created_by_name', label: 'Dicatat Oleh' }, { key: 'approved_by_name', label: 'Disetujui Oleh' }, { key: 'reversal_reason', label: 'Alasan Pembatalan' }];
const money = (value: string | number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(Number(value));
const cents = (value: string) => { const [whole, fraction = ''] = value.split('.'); return BigInt(whole) * BigInt(100) + BigInt((fraction + '00').slice(0, 2)); };
const exactMoney = (value: bigint) => `Rp ${(value / BigInt(100)).toLocaleString('id-ID')},${String(value % BigInt(100)).padStart(2, '0')}`;

async function all<T>(url: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const { data } = await client.get(url, { params: { page } });
    if (!Array.isArray(data.results)) throw new Error('Invalid response');
    rows.push(...data.results);
    if (!data.next) return rows;
  }
  throw new Error('Too many pages');
}
function detail(error: any) {
  const value = error?.response?.data;
  if (value?.error) return value.error;
  if (value && typeof value === 'object') return Object.entries(value).map(([key, item]) => `${key}: ${Array.isArray(item) ? item.join(', ') : String(item)}`).join('; ');
  return 'Permintaan gagal. Periksa koneksi dan coba lagi.';
}

export default function KasPage() {
  const [role, setRole] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'account' | 'entry' | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cash' | 'bank'>('cash');
  const [opening, setOpening] = useState('0');
  const [accountId, setAccountId] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const key = useRef('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [accountRows, entryRows] = await Promise.all([all<Account>('/cash-accounts/'), all<Entry>('/cash-transactions/')]); setAccounts(accountRows); setEntries(entryRows); }
    catch { setError('Data kas gagal dimuat. Periksa koneksi lalu coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    try { setRole(JSON.parse(localStorage.getItem('user') || '{}').role || ''); } catch { setRole(''); }
    const now = new Date(); setDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
    load();
  }, [load]);

  const show = (type: 'account' | 'entry') => { setModal(type); setFormError(''); setNotice(''); if (type === 'entry') key.current = crypto.randomUUID(); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try {
      if (modal === 'account') { await client.post('/cash-accounts/', { name, kind, opening_balance: opening }); setNotice('Akun kas berhasil dibuat.'); setName(''); setOpening('0'); }
      else { await client.post('/cash-transactions/', { idempotency_key: key.current, account: Number(accountId), direction, amount, description, transaction_date: date }); setNotice(direction === 'out' ? 'Pengeluaran diajukan dan menunggu persetujuan ketua.' : 'Pemasukan berhasil dicatat.'); setAmount(''); setDescription(''); }
      setModal(null); await load();
    } catch (err) { setFormError(`${detail(err)} ${modal === 'entry' ? 'Jika koneksi terputus, periksa riwayat sebelum membuat transaksi baru.' : ''}`); }
    finally { setSaving(false); }
  };
  const decide = async (entry: Entry, decision: 'approve' | 'reject') => {
    const confirmed = await showConfirmAlert(decision === 'approve' ? 'Setujui pengeluaran?' : 'Tolak pengeluaran?', `${money(entry.amount)} akan ${decision === 'approve' ? 'dicatat sebagai pengeluaran.' : 'ditolak.'}`, decision === 'approve' ? 'Ya, setujui' : 'Ya, tolak');
    if (!confirmed.isConfirmed) return;
    setSaving(true); setError('');
    try { await client.post(`/cash-transactions/${entry.id}/decide/`, { decision }); setNotice(decision === 'approve' ? 'Pengeluaran disetujui.' : 'Pengeluaran ditolak.'); await load(); }
    catch (err) { setError(detail(err)); } finally { setSaving(false); }
  };
  const reverse = async (entry: Entry) => {
    const reason = await showReasonConfirmAlert('Batalkan transaksi?', 'Pembatalan akan mengubah saldo dan riwayat tetap tersimpan.', 'Ya, batalkan');
    if (!reason) return;
    setSaving(true); setError('');
    try { await client.post(`/cash-transactions/${entry.id}/reverse/`, { reason }); setNotice('Transaksi dibatalkan. Riwayat tetap tersimpan.'); await load(); }
    catch (err) { setError(detail(err)); } finally { setSaving(false); }
  };
  const inRange = (item: Entry) => (!fromDate || item.transaction_date >= fromDate) && (!toDate || item.transaction_date <= toDate);
  const dateError = Boolean(fromDate && toDate && fromDate > toDate);
  const visibleEntries = dateError ? [] : entries.filter(inRange);
  const incoming = visibleEntries.filter((item) => item.status === 'posted' && item.direction === 'in').reduce((sum, item) => sum + cents(item.amount), BigInt(0));
  const outgoing = visibleEntries.filter((item) => item.status === 'posted' && item.direction === 'out').reduce((sum, item) => sum + cents(item.amount), BigInt(0));

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">KEUANGAN LINGKUNGAN</p><h2 className="text-2xl md:text-3xl font-bold">Kas RT</h2><p className="mt-2">Catat pemasukan, ajukan pengeluaran, dan pantau saldo.</p></div><div className="flex flex-wrap gap-2">{role === 'rt' && <button onClick={() => show('account')} className="px-4 py-3 border border-[#d6e3d7] bg-white text-[#225c45] font-semibold">+ Akun kas</button>}<button onClick={() => show('entry')} className="px-4 py-3 bg-[#225c45] text-white font-semibold">+ Catat transaksi</button></div></div>
    <p className="form-hint mb-4">Pembayaran iuran tidak otomatis masuk kas. Catat pemasukan secara terpisah; pengeluaran mengurangi saldo setelah disetujui ketua.</p>
    {notice && <div className="form-hint mb-4" role="status">{notice}</div>}{error && <div className="guard-error mb-4" role="alert">{error} <button onClick={load}>Coba lagi</button></div>}
    {!error && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">{accounts.map((account) => <div key={account.id} className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">{account.name} · {account.kind === 'cash' ? 'Tunai' : 'Bank'}</p><p className="text-2xl font-bold mt-2">{money(account.balance)}</p><p className="text-xs text-gray-500 mt-2">Saldo awal {money(account.opening_balance)}</p></div>)}{!loading && !accounts.length && <p className="text-sm text-gray-500">Belum ada akun kas. Ketua RT dapat menambahkan akun.</p>}</div>}
    <div className="bg-white rounded-2xl border border-[#e2e9e1] p-4 mb-4"><div className="flex flex-wrap gap-3 items-end"><label className="text-xs font-semibold text-[#516b59]">Dari tanggal<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="block mt-2 p-2 border border-[#d6e3d7] rounded-lg text-sm" /></label><label className="text-xs font-semibold text-[#516b59]">Sampai tanggal<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="block mt-2 p-2 border border-[#d6e3d7] rounded-lg text-sm" /></label><button type="button" onClick={() => { setFromDate(''); setToDate(''); }} className="px-3 py-2 text-sm text-[#225c45]">Reset filter</button></div>{dateError && <p className="excel-error" role="alert">Tanggal awal tidak boleh setelah tanggal akhir.</p>}<div className="flex flex-wrap gap-8 mt-5 text-sm"><p>Pemasukan tercatat <strong className="block text-lg mt-1">{loading || error || dateError ? '—' : exactMoney(incoming)}</strong></p><p>Pengeluaran disetujui <strong className="block text-lg mt-1">{loading || error || dateError ? '—' : exactMoney(outgoing)}</strong></p></div><p className="text-xs text-gray-500 mt-3">Total mengikuti rentang tanggal, tidak termasuk transaksi menunggu, ditolak, atau dibatalkan. Saldo akun di atas adalah saldo terkini.</p></div>
    {!dateError && <ExcelActions title="Transaksi kas" endpoint="/cash-transactions/" columns={columns} filter={inRange} />}
    <section className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><h3 className="font-bold px-5 pt-5 pb-3">Riwayat kas</h3>{loading ? <p className="p-5 text-sm text-gray-500">Memuat data...</p> : error || dateError ? <p className="p-5 text-sm text-gray-500">Data belum tersedia.</p> : <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Akun', 'Jenis', 'Keterangan', 'Nominal', 'Status', 'Aksi'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{visibleEntries.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="p-4">{item.transaction_date}</td><td className="p-4">{item.account_name}</td><td className="p-4">{item.direction === 'in' ? 'Pemasukan' : 'Pengeluaran'}</td><td className="p-4">{item.description}<small className="block text-gray-500 mt-1">Dicatat: {item.created_by_name}{item.approved_by_name && ` · Diproses: ${item.approved_by_name}`}</small>{item.reversal_reason && <small className="block text-gray-500 mt-1">Pembatalan: {item.reversal_reason}</small>}</td><td className="p-4">{money(item.amount)}</td><td className="p-4">{{ pending: 'Menunggu ketua', posted: 'Tercatat', rejected: 'Ditolak', reversed: 'Dibatalkan' }[item.status]}</td><td className="p-4 whitespace-nowrap"><AttachmentButton kind="cash" id={item.id} canUpload={item.status === 'pending' || item.status === 'posted'} /> {role === 'rt' && item.status === 'pending' ? <><button disabled={saving} onClick={() => decide(item, 'approve')}>Setujui</button> <button disabled={saving} onClick={() => decide(item, 'reject')}>Tolak</button></> : role === 'rt' && item.status === 'posted' ? <button disabled={saving} onClick={() => reverse(item)}>Batalkan</button> : '—'}</td></tr>)}{!visibleEntries.length && <tr><td colSpan={7} className="p-8 text-center text-gray-500">Tidak ada transaksi untuk periode ini.</td></tr>}</tbody></table>}</section>
    <Modal isOpen={modal !== null} title={modal === 'account' ? 'Tambah akun kas' : 'Catat transaksi kas'} description="Simpan catatan kas dengan nominal dan tanggal yang tepat." onClose={() => { if (!saving) setModal(null); }} size="lg"><form onSubmit={save} className="space-y-4">{formError && <p className="excel-error" role="alert">{formError}</p>}{modal === 'account' ? <><p className="form-hint">Saldo awal disimpan sebagai dasar perhitungan dan tidak dapat diubah setelah akun dibuat.</p><label className="block">Nama akun *<input className="w-full mt-2 border" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Contoh: Kas Tunai" required /></label><label className="block">Jenis akun *<select className="w-full mt-2 border" value={kind} onChange={(event) => setKind(event.target.value as 'cash' | 'bank')}><option value="cash">Tunai</option><option value="bank">Rekening bank</option></select></label><label className="block">Saldo awal (Rp) *<input className="w-full mt-2 border" type="number" min="0" step="0.01" value={opening} onChange={(event) => setOpening(event.target.value)} required /></label></> : <><label className="block">Akun kas *<select className="w-full mt-2 border" value={accountId} onChange={(event) => setAccountId(event.target.value)} required><option value="">Pilih akun</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {money(account.balance)}</option>)}</select></label><label className="block">Jenis transaksi *<select className="w-full mt-2 border" value={direction} onChange={(event) => setDirection(event.target.value as 'in' | 'out')}><option value="in">Pemasukan</option><option value="out">Pengeluaran — perlu persetujuan ketua</option></select></label><label className="block">Nominal (Rp) *<input className="w-full mt-2 border" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label><label className="block">Tanggal *<input className="w-full mt-2 border" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label><label className="block">Keterangan *<input className="w-full mt-2 border" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={255} required /></label></>}<div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setModal(null)} disabled={saving} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button></div></form></Modal>
  </div>;
}
