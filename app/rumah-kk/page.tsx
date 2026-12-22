'use client';

import { useCallback, useEffect, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { houseColumns, familyColumns } from '@/lib/excelColumns';
import { showConfirmAlert } from '@/lib/swalUtils';

type House = { id: number; number: string; address: string; owner_name: string; family_count: number };
type Family = { id: number; number: string; head_name: string; house: number; house_number: string; occupancy: 'owner' | 'tenant' | 'other'; resident_count: number };
const blankHouse = { number: '', address: '', owner_name: '' };
const blankFamily = { number: '', head_name: '', house: '', occupancy: 'owner' };

async function getAll<T>(url: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const { data } = await client.get(url, { params: { page } });
    if (!Array.isArray(data.results)) throw new Error('Format data tidak dikenali.');
    items.push(...data.results);
    if (!data.next) return items;
  }
  throw new Error('Terlalu banyak data.');
}

export default function RumahKKPage() {
  const [houses, setHouses] = useState<House[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [tab, setTab] = useState<'house' | 'family'>('house');
  const [modal, setModal] = useState<'house' | 'family' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [houseForm, setHouseForm] = useState(blankHouse);
  const [familyForm, setFamilyForm] = useState(blankFamily);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [houseRows, familyRows] = await Promise.all([getAll<House>('/houses/'), getAll<Family>('/families/')]);
      setHouses(houseRows); setFamilies(familyRows);
    } catch { setError('Data rumah dan KK gagal dimuat. Periksa koneksi dan coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try {
      const url = modal === 'house' ? '/houses/' : '/families/';
      const payload = modal === 'house' ? houseForm : { ...familyForm, house: Number(familyForm.house) };
      if (editingId) await client.patch(`${url}${editingId}/`, payload);
      else await client.post(url, payload);
      setModal(null); await load();
    } catch (err: any) {
      const detail = err.response?.data;
      setFormError(detail ? Object.values(detail).flat().join(' ') : 'Data gagal disimpan. Coba lagi.');
    } finally { setSaving(false); }
  };

  const remove = async (kind: 'house' | 'family', id: number, label: string) => {
    const result = await showConfirmAlert(`Hapus ${kind === 'house' ? 'rumah' : 'KK'}?`, `${label} akan dihapus. Data terkait yang masih digunakan tidak dapat dihapus.`, 'Ya, hapus');
    if (!result.isConfirmed) return;
    try { await client.delete(`/${kind === 'house' ? 'houses' : 'families'}/${id}/`); await load(); }
    catch (err: any) { setError(err.response?.data?.error || 'Data gagal dihapus.'); }
  };

  const openHouse = (item?: House) => {
    setEditingId(item?.id || null); setHouseForm(item ? { number: item.number, address: item.address, owner_name: item.owner_name } : blankHouse); setFormError(''); setModal('house');
  };
  const openFamily = (item?: Family) => {
    setEditingId(item?.id || null); setFamilyForm(item ? { number: item.number, head_name: item.head_name, house: String(item.house), occupancy: item.occupancy } : blankFamily); setFormError(''); setModal('family');
  };

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto">
    <div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">DATA LINGKUNGAN</p><h2 className="text-2xl md:text-3xl font-bold">Rumah &amp; Kartu Keluarga</h2><p className="mt-2">Kelola rumah, KK, dan hubungan warga dalam wilayah RT.</p></div><button onClick={() => tab === 'house' ? openHouse() : openFamily()} className="px-5 py-3 bg-[#225c45] hover:bg-[#174532] text-white font-semibold">+ Tambah {tab === 'house' ? 'rumah' : 'KK'}</button></div>
    <ExcelActions key={tab} title={tab === 'house' ? 'Rumah' : 'Kartu Keluarga'} endpoint={tab === 'house' ? '/houses/' : '/families/'} columns={tab === 'house' ? houseColumns : familyColumns} />
    <div className="grid sm:grid-cols-2 gap-3 mb-6"><div className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">Rumah terdaftar</p><p className="text-3xl font-bold mt-2">{loading || error ? '—' : houses.length}</p></div><div className="bg-white rounded-2xl border border-[#e2e9e1] p-5"><p className="text-sm text-gray-500">Kartu keluarga terdaftar</p><p className="text-3xl font-bold mt-2">{loading || error ? '—' : families.length}</p></div></div>
    <div className="flex gap-2 mb-4" aria-label="Pilih data"><button onClick={() => setTab('house')} aria-pressed={tab === 'house'} className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'house' ? 'bg-[#225c45] text-white' : 'bg-white text-[#446453]'}`}>Rumah</button><button onClick={() => setTab('family')} aria-pressed={tab === 'family'} className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'family' ? 'bg-[#225c45] text-white' : 'bg-white text-[#446453]'}`}>Kartu Keluarga</button></div>
    {error ? <div role="alert" className="guard-error">{error} <button onClick={load}>Coba lagi</button></div> : loading ? <p role="status" className="guard-loading">Memuat data...</p> : <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full"><thead><tr>{(tab === 'house' ? ['Nomor rumah', 'Alamat', 'Pemilik', 'Jumlah KK', 'Aksi'] : ['Kepala keluarga', 'Nomor KK', 'Rumah', 'Status tinggal', 'Anggota', 'Aksi']).map((label) => <th className="px-5 py-4 text-left" key={label}>{label}</th>)}</tr></thead><tbody>
      {tab === 'house' ? houses.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="px-5 py-4 font-semibold">{item.number}</td><td className="px-5 py-4">{item.address || '—'}</td><td className="px-5 py-4">{item.owner_name || '—'}</td><td className="px-5 py-4">{item.family_count}</td><td className="px-5 py-4 whitespace-nowrap"><button onClick={() => openHouse(item)}>Edit</button> <button onClick={() => remove('house', item.id, item.number)}>Hapus</button></td></tr>) : families.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="px-5 py-4 font-semibold">{item.head_name}</td><td className="px-5 py-4">{item.number}</td><td className="px-5 py-4">{item.house_number}</td><td className="px-5 py-4">{{ owner: 'Pemilik', tenant: 'Penyewa', other: 'Lainnya' }[item.occupancy]}</td><td className="px-5 py-4">{item.resident_count}</td><td className="px-5 py-4 whitespace-nowrap"><button onClick={() => openFamily(item)}>Edit</button> <button onClick={() => remove('family', item.id, item.head_name)}>Hapus</button></td></tr>)}
      {(tab === 'house' ? houses.length === 0 : families.length === 0) && <tr><td colSpan={6} className="px-5 py-12 text-center text-gray-500">Belum ada data {tab === 'house' ? 'rumah' : 'KK'}.</td></tr>}
    </tbody></table></div>}
    <Modal isOpen={modal !== null} title={`${editingId ? 'Edit' : 'Tambah'} ${modal === 'house' ? 'rumah' : 'kartu keluarga'}`} onClose={() => { if (!saving) setModal(null); }} size="lg"><form onSubmit={save} className="space-y-4"><p className="form-hint">Kolom bertanda * wajib diisi. {modal === 'family' && 'Satu rumah dapat memiliki beberapa KK.'}</p>{formError && <p className="excel-error" role="alert">{formError}</p>}
      {modal === 'house' ? <><label className="block">Nomor rumah *<input className="w-full mt-2 border" value={houseForm.number} onChange={(e) => setHouseForm({ ...houseForm, number: e.target.value })} maxLength={80} required placeholder="Contoh: Blok A No. 01" /></label><label className="block">Alamat<input className="w-full mt-2 border" value={houseForm.address} onChange={(e) => setHouseForm({ ...houseForm, address: e.target.value })} maxLength={255} /></label><label className="block">Nama pemilik<input className="w-full mt-2 border" value={houseForm.owner_name} onChange={(e) => setHouseForm({ ...houseForm, owner_name: e.target.value })} maxLength={200} /></label></> : <><label className="block">Nomor KK *<input className="w-full mt-2 border" value={familyForm.number} onChange={(e) => setFamilyForm({ ...familyForm, number: e.target.value })} inputMode="numeric" pattern="[0-9]{16}" maxLength={16} required placeholder="16 digit nomor KK" /></label><label className="block">Nama kepala keluarga *<input className="w-full mt-2 border" value={familyForm.head_name} onChange={(e) => setFamilyForm({ ...familyForm, head_name: e.target.value })} maxLength={200} required /></label><label className="block">Rumah *<select className="w-full mt-2 border" value={familyForm.house} onChange={(e) => setFamilyForm({ ...familyForm, house: e.target.value })} required><option value="">Pilih rumah</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.number}</option>)}</select></label><label className="block">Status tinggal<select className="w-full mt-2 border" value={familyForm.occupancy} onChange={(e) => setFamilyForm({ ...familyForm, occupancy: e.target.value })}><option value="owner">Pemilik</option><option value="tenant">Penyewa</option><option value="other">Lainnya</option></select></label></>}
      <div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setModal(null)} disabled={saving} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button></div></form></Modal>
  </div>;
}
