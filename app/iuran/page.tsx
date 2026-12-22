'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import client from '@/services/api';
import Modal from '@/components/Modal';
import AttachmentButton from '@/components/AttachmentButton';
import ExcelActions from '@/components/ExcelActions';
import { feeInvoiceColumns } from '@/lib/excelColumns';
import { showConfirmAlert, showReasonConfirmAlert } from '@/lib/swalUtils';

type Fee = { id: number; name: string; amount: string; active: boolean };
type House = { id: number; number: string };
type Invoice = { id: number; house: number; house_number: string; fee_name: string; period: string; amount: string; paid: string; outstanding: string };
type Payment = { id: number; house_number: string; method: string; status: string; note: string; reversal_reason: string; created_by_self: boolean; created_at: string; allocations: { invoice: number; amount: string }[] };
const rupiah = (value: string | number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(Number(value));

async function getAll<T>(url: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const { data } = await client.get(url, { params: { page } });
    if (!Array.isArray(data.results)) throw new Error('Format data tidak dikenali.');
    rows.push(...data.results);
    if (!data.next) return rows;
  }
  throw new Error('Terlalu banyak halaman.');
}

function errorMessage(error: any) {
  const detail = error?.response?.data;
  if (detail?.error) return detail.error;
  if (detail && typeof detail === 'object') return Object.entries(detail).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`).join('; ');
  return 'Permintaan gagal. Periksa koneksi dan coba lagi.';
}

export default function IuranPage() {
  const [role, setRole] = useState('');
  const [position, setPosition] = useState('');
  const [fees, setFees] = useState<Fee[]>([]);
  const [houses, setHouses] = useState<House[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'fee' | 'generate' | 'payment' | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [feeId, setFeeId] = useState('');
  const [period, setPeriod] = useState('');
  const [houseId, setHouseId] = useState('');
  const [method, setMethod] = useState<'cash' | 'transfer'>('cash');
  const [note, setNote] = useState('');
  const [allocations, setAllocations] = useState<Record<number, string>>({});
  const paymentKey = useRef('');

  const load = useCallback(async (currentRole: string, currentPosition: string) => {
    setLoading(true); setError('');
    try {
      const [invoiceRows, paymentRows, feeRows, houseRows] = await Promise.all([
        getAll<Invoice>('/fee-invoices/'), getAll<Payment>('/fee-payments/'),
        currentRole === 'rt' || (currentRole === 'staff' && currentPosition === 'bendahara') ? getAll<Fee>('/fee-types/') : Promise.resolve([]),
        currentRole === 'rt' ? getAll<House>('/houses/') : Promise.resolve([]),
      ]);
      setInvoices(invoiceRows); setPayments(paymentRows); setFees(feeRows); setHouses(currentRole === 'staff' ? Array.from(new Map(invoiceRows.map((invoice) => [invoice.house, { id: invoice.house, number: invoice.house_number }])).values()) : houseRows);
    } catch { setError('Data iuran gagal dimuat. Periksa koneksi dan coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    try { const current = JSON.parse(localStorage.getItem('user') || '{}'); setRole(current.role || ''); setPosition(current.staff_position || ''); if (current.role) load(current.role, current.staff_position || ''); else setLoading(false); }
    catch { setError('Sesi tidak terbaca. Silakan masuk kembali.'); setLoading(false); }
  }, [load]);

  const open = (type: 'fee' | 'generate' | 'payment') => {
    setModal(type); setFormError(''); setNotice('');
    if (type === 'payment') { paymentKey.current = crypto.randomUUID(); setAllocations({}); setHouseId(role === 'warga' && invoices.length ? String(invoices[0].house) : ''); setMethod(role === 'warga' ? 'transfer' : 'cash'); setNote(''); }
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setFormError(''); setSaving(true);
    try {
      if (modal === 'fee') {
        await client.post('/fee-types/', { name, amount }); setName(''); setAmount(''); setNotice('Jenis iuran berhasil ditambahkan.');
      } else if (modal === 'generate') {
        const response = await client.post(`/fee-types/${feeId}/generate/`, { period: `${period}-01` });
        setNotice(`${response.data.created} tagihan dibuat. Tagihan yang sudah ada dilewati.`);
      } else {
        const selected = Object.entries(allocations).filter(([, value]) => value !== '').map(([invoice, value]) => ({ invoice: Number(invoice), amount: value }));
        if (!selected.length) { setFormError('Isi nominal pada minimal satu tagihan.'); return; }
        await client.post('/fee-payments/', { idempotency_key: paymentKey.current, house: Number(houseId), method, note, allocations: selected });
        setNotice(method === 'transfer' ? 'Transfer dicatat dan menunggu verifikasi. Tambahkan bukti melalui tombol Lampiran pada riwayat.' : 'Pembayaran tunai berhasil dicatat.');
      }
      setModal(null); await load(role, position);
    } catch (err) { setFormError(`${errorMessage(err)} ${modal === 'payment' ? 'Jika koneksi terputus, periksa riwayat sebelum membuat pembayaran baru.' : ''}`); }
    finally { setSaving(false); }
  };
  const verify = async (payment: Payment, decision: 'confirm' | 'reject') => {
    const confirmed = await showConfirmAlert(decision === 'confirm' ? 'Terima pembayaran?' : 'Tolak pembayaran?', `Pembayaran rumah ${payment.house_number} akan ${decision === 'confirm' ? 'diterima.' : 'ditolak.'}`, decision === 'confirm' ? 'Ya, terima' : 'Ya, tolak');
    if (!confirmed.isConfirmed) return;
    setSaving(true); setError('');
    try { await client.post(`/fee-payments/${payment.id}/verify/`, { decision }); setNotice(decision === 'confirm' ? 'Pembayaran diterima.' : 'Pembayaran ditolak.'); await load(role, position); }
    catch (err) { setError(errorMessage(err)); }
    finally { setSaving(false); }
  };
  const reverse = async (payment: Payment) => {
    const reason = await showReasonConfirmAlert('Batalkan pembayaran?', 'Sisa tagihan akan bertambah kembali. Riwayat pembayaran tetap tersimpan.', 'Ya, batalkan');
    if (!reason) return;
    setSaving(true); setError('');
    try { await client.post(`/fee-payments/${payment.id}/reverse/`, { reason }); setNotice('Pembayaran dibatalkan. Riwayat tetap tersimpan.'); await load(role, position); }
    catch (err) { setError(errorMessage(err)); }
    finally { setSaving(false); }
  };
  const outstanding = invoices.filter((invoice) => Number(invoice.outstanding) > 0);
  const canManageFees = role === 'rt' || (role === 'staff' && position === 'bendahara');

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto">
    <div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">KEUANGAN LINGKUNGAN</p><h2 className="text-2xl md:text-3xl font-bold">Iuran rumah</h2><p className="mt-2">Tagihan per rumah, pembayaran, dan verifikasi transfer.</p></div><div className="flex flex-wrap gap-2">{canManageFees && <><button onClick={() => open('fee')} className="px-4 py-3 border border-[#d6e3d7] bg-white text-[#225c45] font-semibold">Jenis iuran</button><button onClick={() => open('generate')} className="px-4 py-3 border border-[#d6e3d7] bg-white text-[#225c45] font-semibold">Buat tagihan</button></>}<button onClick={() => open('payment')} className="px-4 py-3 bg-[#225c45] text-white font-semibold">{role === 'warga' ? 'Laporkan transfer' : 'Catat pembayaran'}</button></div></div>
    {notice && <div className="form-hint mb-4" role="status">{notice}</div>}{error && <div className="guard-error mb-4" role="alert">{error} <button onClick={() => load(role, position)}>Coba lagi</button></div>}
    <ExcelActions title="Tagihan iuran" endpoint="/fee-invoices/" columns={feeInvoiceColumns} />
    <div className="grid sm:grid-cols-3 gap-3 mb-6"><div className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">Tagihan belum lunas</p><p className="text-2xl font-bold mt-2">{loading || error ? '—' : outstanding.length}</p></div><div className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">Sisa tagihan</p><p className="text-2xl font-bold mt-2">{loading || error ? '—' : rupiah(outstanding.reduce((sum, item) => sum + Number(item.outstanding), 0))}</p></div><div className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">Transfer menunggu verifikasi</p><p className="text-2xl font-bold mt-2">{loading || error ? '—' : payments.filter((payment) => payment.status === 'pending').length}</p></div></div>
    <section className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto mb-5"><h3 className="font-bold px-5 pt-5 pb-3">Daftar tagihan</h3>{loading ? <p className="p-5 text-sm text-gray-500">Memuat data...</p> : error ? <p className="p-5 text-sm text-gray-500">Data belum tersedia.</p> : <table className="w-full text-sm"><thead><tr>{['Rumah', 'Iuran', 'Periode', 'Tagihan', 'Dibayar', 'Sisa'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{invoices.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="p-4">{item.house_number}</td><td className="p-4">{item.fee_name}</td><td className="p-4">{item.period.slice(0, 7)}</td><td className="p-4">{rupiah(item.amount)}</td><td className="p-4">{rupiah(item.paid)}</td><td className="p-4 font-semibold">{rupiah(item.outstanding)}</td></tr>)}{!invoices.length && <tr><td colSpan={6} className="p-8 text-center text-gray-500">Belum ada tagihan.</td></tr>}</tbody></table>}</section>
    <section className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><h3 className="font-bold px-5 pt-5 pb-3">Riwayat pembayaran</h3>{loading ? <p className="p-5 text-sm text-gray-500">Memuat data...</p> : error ? <p className="p-5 text-sm text-gray-500">Data belum tersedia.</p> : <table className="w-full text-sm"><thead><tr>{['Rumah', 'Metode', 'Nominal', 'Status', 'Catatan', 'Aksi'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{payments.map((payment) => <tr className="border-t border-gray-100" key={payment.id}><td className="p-4">{payment.house_number}</td><td className="p-4">{payment.method === 'cash' ? 'Tunai' : 'Transfer'}</td><td className="p-4">{rupiah(payment.allocations.reduce((sum, item) => sum + Number(item.amount), 0))}</td><td className="p-4">{{ pending: 'Menunggu', confirmed: 'Diterima', rejected: 'Ditolak', reversed: 'Dibatalkan' }[payment.status] || payment.status}</td><td className="p-4">{payment.reversal_reason ? `Alasan pembatalan: ${payment.reversal_reason}` : payment.note || '—'}</td><td className="p-4 whitespace-nowrap"><Link className="text-[#225c45] underline mr-2" href={`/iuran/kuitansi/${payment.id}`}>Kuitansi</Link>{payment.method === 'transfer' && (role !== 'warga' || payment.created_by_self) && <AttachmentButton kind="fee" id={payment.id} canUpload={payment.status === 'pending'} />} {canManageFees && payment.status === 'pending' ? <><button disabled={saving} onClick={() => verify(payment, 'confirm')}>Terima</button> <button disabled={saving} onClick={() => verify(payment, 'reject')}>Tolak</button></> : role === 'rt' && payment.status === 'confirmed' ? <button disabled={saving} onClick={() => reverse(payment)}>Batalkan</button> : null}</td></tr>)}{!payments.length && <tr><td colSpan={6} className="p-8 text-center text-gray-500">Belum ada pembayaran.</td></tr>}</tbody></table>}</section>
    <Modal isOpen={modal !== null} title={modal === 'fee' ? 'Tambah jenis iuran' : modal === 'generate' ? 'Buat tagihan bulanan' : 'Pembayaran iuran'} onClose={() => { if (!saving) setModal(null); }} size="lg"><form onSubmit={save} className="space-y-4">{formError && <p role="alert" className="excel-error">{formError}</p>}
      {modal === 'fee' ? <><p className="form-hint">Nominal berlaku untuk tagihan baru; tagihan sebelumnya tidak berubah.</p><label className="block">Nama iuran *<input className="w-full mt-2 border" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} /></label><label className="block">Nominal per rumah (Rp) *<input className="w-full mt-2 border" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label></> : modal === 'generate' ? <><p className="form-hint">Tagihan dibuat untuk semua rumah yang terdaftar. Tagihan dengan jenis dan bulan yang sama dilewati.</p><label className="block">Jenis iuran *<select className="w-full mt-2 border" value={feeId} onChange={(e) => setFeeId(e.target.value)} required><option value="">Pilih jenis iuran</option>{fees.filter((fee) => fee.active).map((fee) => <option key={fee.id} value={fee.id}>{fee.name} — {rupiah(fee.amount)}</option>)}</select></label><label className="block">Bulan tagihan *<input className="w-full mt-2 border" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} required /></label><p className="text-xs text-gray-500">Pembuatan tagihan saat ini dijalankan pengurus melalui tombol ini.</p></> : <><p className="form-hint">Isi nominal untuk satu atau beberapa tagihan rumah yang sama. Transfer belum mengurangi tunggakan sampai diverifikasi.</p>{(role === 'rt' || role === 'staff') && <label className="block">Rumah *<select className="w-full mt-2 border" value={houseId} onChange={(e) => { setHouseId(e.target.value); setAllocations({}); }} required><option value="">Pilih rumah</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.number}</option>)}</select></label>}<label className="block">Metode *<select className="w-full mt-2 border" value={method} onChange={(e) => setMethod(e.target.value as 'cash' | 'transfer')}><option value="transfer">Transfer — perlu verifikasi</option>{(role === 'rt' || role === 'staff') && <option value="cash">Tunai — langsung diterima</option>}</select></label><label className="block">Catatan atau referensi transfer<input className="w-full mt-2 border" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} /></label><div className="space-y-3 max-h-60 overflow-y-auto">{outstanding.filter((item) => String(item.house) === houseId).map((item) => <label key={item.id} className="block p-3 rounded-xl bg-[#f5f8f4]">{item.fee_name} · {item.period.slice(0, 7)} · sisa {rupiah(item.outstanding)}<input type="number" min="0.01" max={item.outstanding} step="0.01" className="w-full mt-2 border" placeholder="Nominal pembayaran (Rp)" value={allocations[item.id] || ''} onChange={(e) => setAllocations({ ...allocations, [item.id]: e.target.value })} /></label>)}{houseId && !outstanding.some((item) => String(item.house) === houseId) && <p className="text-sm text-gray-500">Tidak ada tagihan yang belum lunas untuk rumah ini.</p>}</div></>}
      <div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setModal(null)} disabled={saving} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button></div></form></Modal>
  </div>;
}
