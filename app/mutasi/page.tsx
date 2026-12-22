'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { showReasonConfirmAlert } from '@/lib/swalUtils';

type Resident = { id: number; name: string; status: string };
type Movement = { id: number; resident_name: string; kind_label: string; effective_on: string; notes: string; status_before: string; status_after: string; created_by_name: string; reversed_at: string | null; reversal_reason: string };
const columns = [{ key: 'resident_name', label: 'Warga' }, { key: 'kind_label', label: 'Jenis Mutasi' }, { key: 'effective_on', label: 'Tanggal' }, { key: 'notes', label: 'Keterangan' }, { key: 'status_before', label: 'Status Sebelum' }, { key: 'status_after', label: 'Status Sesudah' }, { key: 'created_by_name', label: 'Dicatat Oleh' }, { key: 'reversed_at', label: 'Dibatalkan Pada' }, { key: 'reversal_reason', label: 'Alasan Pembatalan' }];
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
async function all<T>(url: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= 1000; page++) { const { data } = await client.get(url, { params: { page } }); if (!Array.isArray(data.results)) throw new Error('Invalid response'); rows.push(...data.results); if (!data.next) return rows; }
  throw new Error('Too many pages');
}
function detail(error: any) { const data = error?.response?.data; return data?.error || (data && typeof data === 'object' ? Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`).join('; ') : 'Permintaan gagal. Periksa koneksi dan coba lagi.'); }

export default function MutasiPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [resident, setResident] = useState('');
  const [kind, setKind] = useState('in');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const key = useRef('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [r, m] = await Promise.all([all<Resident>('/residents/'), all<Movement>('/resident-movements/')]); setResidents(r); setMovements(m); }
    catch { setError('Data mutasi gagal dimuat. Periksa koneksi lalu coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const show = () => { key.current = crypto.randomUUID(); setResident(''); setKind('in'); setDate(today()); setNotes(''); setFormError(''); setNotice(''); setOpen(true); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try { await client.post('/resident-movements/', { idempotency_key: key.current, resident: Number(resident), kind, effective_on: date, notes }); setOpen(false); setNotice('Mutasi dicatat. Periksa status login warga di halaman Manajemen Warga.'); await load(); }
    catch (err) { setFormError(`${detail(err)} Jika koneksi terputus, periksa riwayat sebelum membuat mutasi baru.`); }
    finally { setSaving(false); }
  };
  const reverse = async (movement: Movement) => {
    const reason = await showReasonConfirmAlert('Batalkan mutasi?', `Status ${movement.resident_name} akan dikembalikan. Riwayat mutasi tetap tersimpan.`, 'Ya, batalkan');
    if (!reason) return;
    setSaving(true); setError('');
    try { await client.post(`/resident-movements/${movement.id}/reverse/`, { reason }); setNotice('Mutasi dibatalkan dan riwayat tetap tersimpan.'); await load(); }
    catch (err) { setError(detail(err)); } finally { setSaving(false); }
  };

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">DATA KEPENDUDUKAN</p><h2 className="text-2xl md:text-3xl font-bold">Mutasi warga</h2><p className="mt-2">Catat perubahan warga tanpa menghapus riwayat.</p></div><button onClick={show} disabled={loading || Boolean(error)} className="px-5 py-3 bg-[#225c45] text-white font-semibold">+ Catat mutasi</button></div>
    <p className="form-hint mb-4">Keluar atau meninggal menonaktifkan status dan login warga. Saat masuk kembali, ketua mengaktifkan login secara manual di Manajemen Warga. Buat profil warga terlebih dahulu untuk mencatat kelahiran.</p><ExcelActions title="Mutasi warga" endpoint="/resident-movements/" columns={columns} />
    {notice && <div className="form-hint mb-4" role="status">{notice}</div>}{error && <div className="guard-error mb-4" role="alert">{error} <button onClick={load}>Coba lagi</button></div>}
    <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Tanggal', 'Warga', 'Jenis', 'Keterangan', 'Status', 'Dicatat oleh', 'Aksi'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{!loading && !error && movements.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="p-4">{item.effective_on}</td><td className="p-4">{item.resident_name}</td><td className="p-4">{item.kind_label}</td><td className="p-4">{item.notes || '—'}{item.reversed_at && <small className="block text-red-700 mt-1">Dibatalkan: {item.reversal_reason}</small>}</td><td className="p-4">{item.reversed_at ? 'Dibatalkan' : `${item.status_before} → ${item.status_after}`}</td><td className="p-4">{item.created_by_name}</td><td className="p-4">{!item.reversed_at && <button disabled={saving} onClick={() => reverse(item)}>Batalkan</button>}</td></tr>)}{loading && <tr><td colSpan={7} className="p-8 text-center text-gray-500">Memuat data...</td></tr>}{!loading && !error && !movements.length && <tr><td colSpan={7} className="p-8 text-center text-gray-500">Belum ada riwayat mutasi.</td></tr>}</tbody></table></div>
    <Modal isOpen={open} onClose={() => { if (!saving) setOpen(false); }} title="Catat mutasi warga"><form onSubmit={save} className="space-y-4">{formError && <p className="excel-error" role="alert">{formError}</p>}<label className="block">Warga *<select className="w-full mt-2 border" value={resident} onChange={(event) => setResident(event.target.value)} required><option value="">Pilih warga</option>{residents.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.status}</option>)}</select></label><label className="block">Jenis mutasi *<select className="w-full mt-2 border" value={kind} onChange={(event) => setKind(event.target.value)}><option value="in">Masuk</option><option value="out">Keluar</option><option value="birth">Kelahiran</option><option value="death">Kematian</option></select></label><label className="block">Tanggal kejadian *<input type="date" className="w-full mt-2 border" max={today()} value={date} onChange={(event) => setDate(event.target.value)} required /></label><label className="block">Keterangan<input className="w-full mt-2 border" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={255} /></label><div className="flex justify-end gap-3 pt-3"><button type="button" disabled={saving} onClick={() => setOpen(false)} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan mutasi'}</button></div></form></Modal>
  </div>;
}
