'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import Swal from 'sweetalert2';

type Asset = { id: number; name: string; quantity: number; condition: 'good' | 'repair' | 'damaged'; notes: string; active: boolean; available: number };
type Loan = { id: number; asset_name: string; resident_name: string; quantity: number; borrowed_on: string; due_on: string | null; returned_on: string | null };
type Maintenance = { id: number; asset_name: string; description: string; performed_on: string };
type Resident = { id: number; name: string; status: string };
const columns = {
  assets: [{ key: 'name', label: 'Aset' }, { key: 'quantity', label: 'Jumlah' }, { key: 'available', label: 'Tersedia' }, { key: 'condition', label: 'Kondisi' }, { key: 'active', label: 'Aktif' }, { key: 'notes', label: 'Catatan' }],
  loans: [{ key: 'asset_name', label: 'Aset' }, { key: 'resident_name', label: 'Peminjam' }, { key: 'quantity', label: 'Jumlah' }, { key: 'borrowed_on', label: 'Tanggal Pinjam' }, { key: 'due_on', label: 'Jatuh Tempo' }, { key: 'returned_on', label: 'Tanggal Kembali' }],
  maintenance: [{ key: 'asset_name', label: 'Aset' }, { key: 'description', label: 'Pemeliharaan' }, { key: 'performed_on', label: 'Tanggal' }],
};
const endpoints = { assets: '/assets/', loans: '/asset-loans/', maintenance: '/asset-maintenance/' };
const conditions = { good: 'Baik', repair: 'Perlu perbaikan', damaged: 'Rusak' };
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
async function all<T>(url: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= 1000; page++) { const { data } = await client.get(url, { params: { page } }); if (!Array.isArray(data.results)) throw new Error('Invalid response'); rows.push(...data.results); if (!data.next) return rows; }
  throw new Error('Too many pages');
}
function detail(error: any) { const data = error?.response?.data; return data?.error || (data && typeof data === 'object' ? Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`).join('; ') : 'Permintaan gagal. Periksa koneksi dan coba lagi.'); }

export default function InventarisPage() {
  const [tab, setTab] = useState<'assets' | 'loans' | 'maintenance'>('assets');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'asset' | 'loan' | 'maintenance' | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [assetForm, setAssetForm] = useState({ name: '', quantity: '1', condition: 'good', notes: '', active: true });
  const [loanForm, setLoanForm] = useState({ asset: '', resident: '', quantity: '1', borrowed_on: '', due_on: '' });
  const [maintenanceForm, setMaintenanceForm] = useState({ asset: '', description: '', performed_on: '' });
  const loanKey = useRef('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [a, l, m, r] = await Promise.all([all<Asset>('/assets/'), all<Loan>('/asset-loans/'), all<Maintenance>('/asset-maintenance/'), all<Resident>('/residents/')]); setAssets(a); setLoans(l); setMaintenance(m); setResidents(r); }
    catch { setError('Data inventaris gagal dimuat. Periksa koneksi dan coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const openAsset = (asset?: Asset) => { setEditing(asset?.id || null); setAssetForm(asset ? { name: asset.name, quantity: String(asset.quantity), condition: asset.condition, notes: asset.notes, active: asset.active } : { name: '', quantity: '1', condition: 'good', notes: '', active: true }); setFormError(''); setModal('asset'); };
  const openLoan = () => { loanKey.current = crypto.randomUUID(); setLoanForm({ asset: '', resident: '', quantity: '1', borrowed_on: today(), due_on: '' }); setFormError(''); setModal('loan'); };
  const openMaintenance = () => { setMaintenanceForm({ asset: '', description: '', performed_on: today() }); setFormError(''); setModal('maintenance'); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try {
      if (modal === 'asset') { const payload = { ...assetForm, quantity: Number(assetForm.quantity) }; if (editing) await client.patch(`/assets/${editing}/`, payload); else await client.post('/assets/', payload); setNotice('Data aset disimpan.'); }
      else if (modal === 'loan') { await client.post('/asset-loans/', { ...loanForm, asset: Number(loanForm.asset), resident: Number(loanForm.resident), quantity: Number(loanForm.quantity), due_on: loanForm.due_on || null, idempotency_key: loanKey.current }); setNotice('Peminjaman dicatat.'); }
      else { await client.post('/asset-maintenance/', { ...maintenanceForm, asset: Number(maintenanceForm.asset) }); setNotice('Pemeliharaan dicatat.'); }
      setModal(null); await load();
    } catch (err) { setFormError(`${detail(err)} ${modal === 'loan' ? 'Jika koneksi terputus, periksa riwayat sebelum membuat peminjaman baru.' : ''}`); }
    finally { setSaving(false); }
  };
  const returnItem = async (loan: Loan) => {
    const result = await Swal.fire({
      icon: 'question', title: 'Catat pengembalian?', text: `${loan.asset_name} sebanyak ${loan.quantity} akan dikembalikan.`,
      input: 'date', inputValue: today(), inputLabel: 'Tanggal pengembalian', inputValidator: (value: string) => value ? undefined : 'Tanggal wajib diisi.',
      showCancelButton: true, confirmButtonText: 'Ya, catat', cancelButtonText: 'Batal', confirmButtonColor: '#225c45',
    });
    if (!result.isConfirmed) return;
    const returnedOn = String(result.value);
    setSaving(true); setError('');
    try { await client.post(`/asset-loans/${loan.id}/return_item/`, { returned_on: returnedOn }); setNotice('Pengembalian dicatat.'); await load(); }
    catch (err) { setError(detail(err)); } finally { setSaving(false); }
  };
  const action = () => tab === 'assets' ? openAsset() : tab === 'loans' ? openLoan() : openMaintenance();
  const headers = tab === 'assets' ? ['Aset', 'Jumlah', 'Tersedia', 'Kondisi', 'Status', 'Aksi'] : tab === 'loans' ? ['Aset', 'Peminjam', 'Jumlah', 'Dipinjam', 'Jatuh tempo', 'Dikembalikan', 'Aksi'] : ['Aset', 'Tanggal', 'Pemeliharaan'];

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">ASET LINGKUNGAN</p><h2 className="text-2xl md:text-3xl font-bold">Inventaris RT</h2><p className="mt-2">Kelola aset, peminjaman, dan riwayat pemeliharaan.</p></div><button onClick={action} disabled={loading || Boolean(error)} className="px-5 py-3 bg-[#225c45] text-white font-semibold">+ {tab === 'assets' ? 'Tambah aset' : tab === 'loans' ? 'Catat peminjaman' : 'Catat pemeliharaan'}</button></div>
    <div className="flex flex-wrap gap-2 mb-4" aria-label="Pilih data">{([['assets', 'Aset'], ['loans', 'Peminjaman'], ['maintenance', 'Pemeliharaan']] as const).map(([value, label]) => <button key={value} onClick={() => setTab(value)} aria-pressed={tab === value} className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === value ? 'bg-[#225c45] text-white' : 'bg-white text-[#446453]'}`}>{label}</button>)}</div>
    <ExcelActions key={tab} title={tab === 'assets' ? 'Aset RT' : tab === 'loans' ? 'Peminjaman aset' : 'Pemeliharaan aset'} endpoint={endpoints[tab]} columns={columns[tab]} />
    {notice && <div className="form-hint mb-4" role="status">{notice}</div>}{error && <div className="guard-error mb-4" role="alert">{error} <button onClick={load}>Coba lagi</button></div>}
    <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full text-sm"><thead><tr>{headers.map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>
      {!loading && !error && tab === 'assets' && assets.map((asset) => <tr className="border-t border-gray-100" key={asset.id}><td className="p-4">{asset.name}</td><td className="p-4">{asset.quantity}</td><td className="p-4">{asset.available}</td><td className="p-4">{conditions[asset.condition]}</td><td className="p-4">{asset.active ? 'Aktif' : 'Diarsipkan'}</td><td className="p-4"><button onClick={() => openAsset(asset)}>Edit</button></td></tr>)}
      {!loading && !error && tab === 'loans' && loans.map((loan) => <tr className="border-t border-gray-100" key={loan.id}><td className="p-4">{loan.asset_name}</td><td className="p-4">{loan.resident_name}</td><td className="p-4">{loan.quantity}</td><td className="p-4">{loan.borrowed_on}</td><td className="p-4">{loan.due_on || '—'}</td><td className="p-4">{loan.returned_on || 'Belum'}</td><td className="p-4">{!loan.returned_on && <button disabled={saving} onClick={() => returnItem(loan)}>Catat pengembalian</button>}</td></tr>)}
      {!loading && !error && tab === 'maintenance' && maintenance.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="p-4">{item.asset_name}</td><td className="p-4">{item.performed_on}</td><td className="p-4">{item.description}</td></tr>)}
      {loading && <tr><td colSpan={headers.length} className="p-8 text-center text-gray-500">Memuat data...</td></tr>}{!loading && !error && (tab === 'assets' ? !assets.length : tab === 'loans' ? !loans.length : !maintenance.length) && <tr><td colSpan={headers.length} className="p-8 text-center text-gray-500">Belum ada data.</td></tr>}
    </tbody></table></div>
    <Modal isOpen={modal !== null} title={modal === 'asset' ? `${editing ? 'Edit' : 'Tambah'} aset` : modal === 'loan' ? 'Catat peminjaman' : 'Catat pemeliharaan'} onClose={() => { if (!saving) setModal(null); }} size="lg"><form onSubmit={save} className="space-y-4">{formError && <p className="excel-error" role="alert">{formError}</p>}
      {modal === 'asset' ? <><label className="block">Nama aset *<input className="w-full mt-2 border" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} maxLength={160} required /></label><label className="block">Jumlah *<input className="w-full mt-2 border" type="number" min="1" step="1" value={assetForm.quantity} onChange={(e) => setAssetForm({ ...assetForm, quantity: e.target.value })} required /></label><label className="block">Kondisi *<select className="w-full mt-2 border" value={assetForm.condition} onChange={(e) => setAssetForm({ ...assetForm, condition: e.target.value })}><option value="good">Baik</option><option value="repair">Perlu perbaikan</option><option value="damaged">Rusak</option></select></label><label className="block">Catatan<textarea className="w-full mt-2 border" value={assetForm.notes} onChange={(e) => setAssetForm({ ...assetForm, notes: e.target.value })} rows={3} /></label><label className="flex items-center gap-2"><input type="checkbox" checked={assetForm.active} onChange={(e) => setAssetForm({ ...assetForm, active: e.target.checked })} /> Aset aktif</label></> : modal === 'loan' ? <><p className="form-hint">Hanya aset aktif berkondisi baik yang tersedia untuk dipinjam. Pengembalian dicatat untuk seluruh jumlah dalam satu peminjaman.</p><label className="block">Aset *<select className="w-full mt-2 border" value={loanForm.asset} onChange={(e) => setLoanForm({ ...loanForm, asset: e.target.value })} required><option value="">Pilih aset</option>{assets.filter((asset) => asset.active && asset.condition === 'good' && asset.available > 0).map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · tersedia {asset.available}</option>)}</select></label><label className="block">Peminjam *<select className="w-full mt-2 border" value={loanForm.resident} onChange={(e) => setLoanForm({ ...loanForm, resident: e.target.value })} required><option value="">Pilih warga aktif</option>{residents.filter((resident) => resident.status === 'aktif').map((resident) => <option key={resident.id} value={resident.id}>{resident.name}</option>)}</select></label><label className="block">Jumlah *<input className="w-full mt-2 border" type="number" min="1" step="1" value={loanForm.quantity} onChange={(e) => setLoanForm({ ...loanForm, quantity: e.target.value })} required /></label><label className="block">Tanggal pinjam *<input className="w-full mt-2 border" type="date" value={loanForm.borrowed_on} onChange={(e) => setLoanForm({ ...loanForm, borrowed_on: e.target.value })} required /></label><label className="block">Jatuh tempo<input className="w-full mt-2 border" type="date" value={loanForm.due_on} onChange={(e) => setLoanForm({ ...loanForm, due_on: e.target.value })} /></label></> : <><label className="block">Aset *<select className="w-full mt-2 border" value={maintenanceForm.asset} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, asset: e.target.value })} required><option value="">Pilih aset</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></label><label className="block">Tanggal pemeliharaan *<input className="w-full mt-2 border" type="date" value={maintenanceForm.performed_on} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, performed_on: e.target.value })} required /></label><label className="block">Keterangan *<textarea className="w-full mt-2 border" value={maintenanceForm.description} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })} maxLength={255} rows={3} required /></label></>}
      <div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setModal(null)} disabled={saving} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button></div></form></Modal>
  </div>;
}
