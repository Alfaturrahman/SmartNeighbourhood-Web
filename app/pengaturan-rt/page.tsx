'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import client from '@/services/api';
import { showErrorAlert, showSuccessAlert } from '@/lib/swalUtils';

type RTProfile = { id: number; name: string; area: string; phone: string; address: string; user_email: string };

export default function PengaturanRTPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<RTProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      if (JSON.parse(localStorage.getItem('user') || '{}').role !== 'rt') { router.replace('/dashboard'); return; }
    } catch { router.replace('/login'); return; }
    client.get('/rt/').then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : data.results?.[0];
      if (!row) throw new Error('Profil RT tidak ditemukan.');
      setProfile({ id: row.id, name: row.name || '', area: row.area || '', phone: row.phone || '', address: row.address || '', user_email: row.user_email || '' });
    }).catch(() => showErrorAlert('Gagal memuat', 'Profil RT tidak dapat dimuat.')).finally(() => setLoading(false));
  }, [router]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    try { const { data } = await client.patch(`/rt/${profile.id}/`, { name: profile.name, area: profile.area, phone: profile.phone, address: profile.address }); setProfile((old) => old ? { ...old, ...data } : old); await showSuccessAlert('Tersimpan', 'Identitas RT sudah diperbarui.'); }
    catch (error: any) { await showErrorAlert('Gagal menyimpan', error.response?.data?.detail || 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  };

  if (loading) return <main className="community-page p-6 md:p-10">Memuat pengaturan RT...</main>;
  if (!profile) return <main className="community-page p-6 md:p-10">Profil RT tidak tersedia.</main>;
  return <main className="community-page p-4 md:p-8 xl:p-10 max-w-3xl mx-auto"><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">PENGATURAN</p><h1 className="text-2xl md:text-3xl font-bold">Identitas RT</h1><p className="mt-2 text-[#607665]">Data ini tampil pada layanan dan tautan pendaftaran warga.</p><form onSubmit={save} className="form-dialog mt-7 space-y-5"><p className="form-hint">Email akun ketua RT: {profile.user_email}</p><label className="block">Nama RT *<input className="w-full mt-2 border" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} maxLength={200} required placeholder="Contoh: RT 08 Villa Muka Kuning" /></label><label className="block">Wilayah / perumahan<input className="w-full mt-2 border" value={profile.area} onChange={(event) => setProfile({ ...profile, area: event.target.value })} maxLength={255} placeholder="Contoh: Villa Muka Kuning" /></label><label className="block">Nomor telepon pengurus<input className="w-full mt-2 border" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} maxLength={20} inputMode="tel" /></label><label className="block">Alamat sekretariat / keterangan wilayah<textarea className="w-full mt-2 border" rows={4} value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} maxLength={1000} /></label><button disabled={saving} className="px-5 py-3 bg-[#225c45] text-white font-semibold rounded-xl">{saving ? 'Menyimpan...' : 'Simpan perubahan'}</button></form></main>;
}
