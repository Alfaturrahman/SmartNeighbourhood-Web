'use client';

import { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { showConfirmAlert } from '@/lib/swalUtils';

type Staff = { id: number; name: string; email: string; position: string; active: boolean };
const positionLabel: Record<string, string> = { bendahara: 'Bendahara', sekretaris: 'Sekretaris', penagih: 'Petugas penagihan' };
const columns = [{ key: 'name', label: 'Nama' }, { key: 'email', label: 'Email' }, { key: 'position', label: 'Jabatan' }, { key: 'active', label: 'Aktif' }];

export default function PengurusPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [position, setPosition] = useState('bendahara');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const all: Staff[] = [];
      for (let page = 1; page <= 1000; page++) {
        const { data } = await client.get('/rt-staff/', { params: { page } });
        if (!Array.isArray(data.results)) throw new Error('Invalid response');
        all.push(...data.results);
        if (!data.next) { setStaff(all); return; }
      }
      throw new Error('Too many pages');
    } catch { setError('Data pengurus gagal dimuat. Coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try {
      const { data } = await client.post('/rt-staff/', { name, email, position });
      setOpen(false); setName(''); setEmail('');
      await Swal.fire({ title: 'Akun pengurus dibuat', text: `Email: ${data.staff.email}\nSandi: ${data.password}\n\nSimpan dan bagikan sandi ini dengan aman.`, icon: 'success', confirmButtonText: 'Sudah disimpan' });
      await load();
    } catch (err: any) { setFormError(err.response?.data?.error || Object.values(err.response?.data || {}).flat().join(' ') || 'Akun gagal dibuat.'); }
    finally { setSaving(false); }
  };
  const toggle = async (item: Staff) => {
    const result = await showConfirmAlert(`${item.active ? 'Nonaktifkan' : 'Aktifkan'} akun?`, `${item.name} ${item.active ? 'tidak dapat login sampai diaktifkan kembali.' : 'dapat login kembali.'}`, item.active ? 'Ya, nonaktifkan' : 'Ya, aktifkan');
    if (!result.isConfirmed) return;
    setSaving(true);
    try { await client.post(`/rt-staff/${item.id}/set_active/`, { active: !item.active }); await load(); }
    catch { setError('Status pengurus gagal diubah.'); }
    finally { setSaving(false); }
  };
  const reset = async (item: Staff) => {
    const result = await showConfirmAlert('Reset sandi pengurus?', `Sesi lama ${item.name} akan berakhir.`, 'Ya, reset sandi');
    if (!result.isConfirmed) return;
    setSaving(true);
    try {
      const { data } = await client.post(`/rt-staff/${item.id}/reset_password/`);
      await Swal.fire({ title: 'Sandi baru', text: `Email: ${data.email}\nSandi: ${data.password}\n\nSimpan dan bagikan sandi ini dengan aman.`, icon: 'success', confirmButtonText: 'Sudah disimpan' });
    } catch { setError('Sandi pengurus gagal direset.'); }
    finally { setSaving(false); }
  };

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">AKSES PENGURUS</p><h2 className="text-2xl md:text-3xl font-bold">Pengurus RT</h2><p className="mt-2">Kelola akun dan jabatan pengurus.</p></div><button onClick={() => { setFormError(''); setOpen(true); }} className="px-5 py-3 bg-[#225c45] text-white font-semibold">+ Tambah pengurus</button></div>
    <ExcelActions title="Pengurus" endpoint="/rt-staff/" columns={columns} />
    <p className="form-hint mb-5">Bendahara mengelola iuran dan kas, sekretaris mengelola data warga dan melihat surat, petugas penagihan mencatat pembayaran. Persetujuan pengeluaran dan surat tetap oleh ketua RT.</p>
    {error ? <div role="alert" className="guard-error">{error} <button onClick={load}>Coba lagi</button></div> : loading ? <p role="status" className="guard-loading">Memuat data...</p> : <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Nama', 'Email', 'Jabatan', 'Status', 'Aksi'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{staff.map((item) => <tr className="border-t border-gray-100" key={item.id}><td className="p-4">{item.name}</td><td className="p-4">{item.email}</td><td className="p-4">{positionLabel[item.position] || item.position}</td><td className="p-4">{item.active ? 'Aktif' : 'Tidak aktif'}</td><td className="p-4 whitespace-nowrap"><button disabled={saving} onClick={() => reset(item)}>Reset sandi</button> <button disabled={saving} onClick={() => toggle(item)}>{item.active ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}{!staff.length && <tr><td colSpan={5} className="p-8 text-center text-gray-500">Belum ada pengurus.</td></tr>}</tbody></table></div>}
    <Modal isOpen={open} onClose={() => { if (!saving) setOpen(false); }} title="Tambah pengurus"><form onSubmit={create} className="space-y-4"><p className="form-hint">Sandi acak hanya ditampilkan setelah akun dibuat. Bagikan secara aman.</p>{formError && <p className="excel-error" role="alert">{formError}</p>}<label className="block">Nama *<input className="w-full mt-2 border" value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required /></label><label className="block">Email *<input type="email" className="w-full mt-2 border" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} required /></label><label className="block">Jabatan *<select className="w-full mt-2 border" value={position} onChange={(event) => setPosition(event.target.value)}><option value="bendahara">Bendahara</option><option value="sekretaris">Sekretaris</option><option value="penagih">Petugas penagihan</option></select></label><div className="flex justify-end gap-3 pt-3"><button type="button" disabled={saving} onClick={() => setOpen(false)} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Buat akun'}</button></div></form></Modal>
  </div>;
}
