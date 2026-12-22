"use client";

import { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { useRouter } from 'next/navigation';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { residentColumns } from '@/lib/excelColumns';
import client from '@/services/api';
import { showSuccessAlert, showErrorAlert, showConfirmAlert } from '@/lib/swalUtils';
import { wargaService } from '@/services/modules/wargaService';
import type { Warga, WargaCreateData } from '@/services/modules/wargaService';

export default function WargaManagementPage() {
  const [wargas, setWargas] = useState<Warga[]>([]);
  const [families, setFamilies] = useState<{ id: number; number: string; head_name: string; house_number: string }[]>([]);
  const [familyError, setFamilyError] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [withLogin, setWithLogin] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedWarga, setSelectedWarga] = useState<Warga | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'aktif' | 'tidak aktif'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [formData, setFormData] = useState<WargaCreateData>({
    name: '',
    email: '',
    phone: '',
    address: '',
    status: 'aktif',
    ktp: '',
    kk: '',
    jumlah_keluarga: 1,
    kepala_keluarga: '',
  });
  const router = useRouter();

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/login');
      return;
    }
    const parsedUser = JSON.parse(userData);
    
    // Only RT can access this page
    if (parsedUser.role !== 'rt' && !(parsedUser.role === 'staff' && parsedUser.staff_position === 'sekretaris')) {
      showErrorAlert('Akses Ditolak', 'Hanya RT yang dapat mengelola Warga');
      router.push('/dashboard');
      return;
    }
    
    setUser(parsedUser);
    fetchWargas();
    const loadFamilies = async () => {
      try {
        const all = [];
        for (let page = 1; page <= 1000; page++) {
          const { data } = await client.get('/families/', { params: { page } });
          if (!Array.isArray(data.results)) throw new Error('Format KK tidak valid');
          all.push(...data.results);
          if (!data.next) { setFamilies(all); return; }
        }
        throw new Error('Terlalu banyak halaman');
      } catch { setFamilyError(true); }
    };
    loadFamilies();
  }, [router]);

  const fetchWargas = async () => {
    try {
      setIsLoading(true);
      const response = await wargaService.getAll();
      const data = (response.results || response.data || []) as Warga[];
      setWargas(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error('Error fetching wargas:', error);
      await showErrorAlert('Error', 'Gagal memuat data warga');
      setWargas([]);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredWargas = wargas.filter((warga) => {
    const matchStatus = statusFilter === 'all' || warga.status === statusFilter;
    const matchSearch =
      warga.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      warga.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      warga.phone.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchSearch;
  });

  const totalPages = Math.ceil(filteredWargas.length / pageSize);
  const paginatedWargas = filteredWargas.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openAddModal = () => {
    setEditingId(null);
    setWithLogin(false);
    setFormData({
      name: '',
      email: '',
      phone: '',
      address: '',
      status: 'aktif',
      ktp: '',
      kk: '',
      jumlah_keluarga: 1,
      kepala_keluarga: '',
    });
    setModalOpen(true);
  };

  const openDetailModal = (warga: Warga) => {
    setSelectedWarga(warga);
    setDetailModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name.trim() || (!editingId && withLogin && !formData.email.trim())) {
      await showErrorAlert('Validasi', 'Nama wajib diisi; email wajib untuk akun login.');
      return;
    }

    if (formData.email && !formData.email.includes('@')) {
      await showErrorAlert('Validasi', 'Format email tidak valid');
      return;
    }

    setIsLoading(true);

    try {
      if (editingId) {
        // Update existing warga
        await wargaService.update(editingId, formData);
        await showSuccessAlert('Berhasil', 'Data warga berhasil diperbarui');
      } else if (withLogin) {
        // Create new warga
        const response = await wargaService.create(formData);
        const generatedPass = response.data?.generated_password;
        if (!generatedPass) throw new Error('Akun dibuat, tetapi sandi tidak diterima. Hubungi pengurus untuk reset.');
        
        await showSuccessAlert(
          'Warga Berhasil Ditambahkan',
          `Email: ${response.data?.user_email}\nPassword: ${generatedPass}\n\nSimpan dan bagikan sandi ini secara aman kepada warga.`
        );
      } else {
        await wargaService.createProfile(formData);
        await showSuccessAlert('Berhasil', 'Profil warga berhasil ditambahkan tanpa akun login.');
      }

      setModalOpen(false);
      setCurrentPage(1);
      fetchWargas(); // Refresh list
    } catch (error: any) {
      console.error('Error creating warga:', error);
      
      let errorMsg = 'Terjadi kesalahan saat membuat akun warga';
      
      // Check if error has email validation error
      if (error.email && Array.isArray(error.email)) {
        errorMsg = `Email: ${error.email[0]}`;
      } else if (error.data?.email && Array.isArray(error.data.email)) {
        errorMsg = `Email: ${error.data.email[0]}`;
      } else if (error.response?.data?.email && Array.isArray(error.response.data.email)) {
        errorMsg = `Email: ${error.response.data.email[0]}`;
      } else if (error.response?.data?.error) {
        errorMsg = error.response.data.error;
      } else if (error.data?.error) {
        errorMsg = error.data.error;
      } else if (error.message) {
        errorMsg = error.message;
      } else if (typeof error === 'string') {
        errorMsg = error;
      }
      
      await showErrorAlert('Gagal Membuat Akun Warga', errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateLogin = async (warga: Warga) => {
    const result = await Swal.fire({ icon: 'question', title: 'Buat akun login warga', text: `Email profil ${warga.name} akan diperbarui jika berbeda.`, input: 'email', inputValue: warga.email || '', inputLabel: 'Email login', inputValidator: (value: string) => value.trim() ? undefined : 'Email wajib diisi.', showCancelButton: true, confirmButtonText: 'Buat akun', cancelButtonText: 'Batal', confirmButtonColor: '#225c45' });
    if (!result.isConfirmed) return;
    const email = String(result.value).trim();
    try {
      setIsLoading(true);
      const result = await wargaService.createLogin(warga.id, email);
      await showSuccessAlert('Akun dibuat', `Email: ${result.email}\nPassword: ${result.password}\n${result.active ? '' : 'Akun masih nonaktif. Ketua dapat mengaktifkannya setelah warga aktif.\n'}Simpan dan bagikan sandi ini secara aman.`);
      await fetchWargas();
    } catch (error: any) {
      await showErrorAlert('Gagal membuat akun', error.response?.data?.error || 'Periksa email dan coba lagi.');
    } finally { setIsLoading(false); }
  };

  const handleDeleteWarga = async (id: number, name: string) => {
    const result = await showConfirmAlert(
      'Hapus Warga',
      `Apakah Anda yakin ingin menghapus warga "${name}"?`
    );

    if (!result.isConfirmed) return;

    try {
      setIsLoading(true);
      await wargaService.delete(id);
      await showSuccessAlert('Berhasil', 'Warga berhasil dihapus');
      fetchWargas();
    } catch (error: any) {
      console.error('Error:', error);
      await showErrorAlert('Error', 'Gagal menghapus warga');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetWargaPassword = async (id: number, name: string) => {
    const result = await showConfirmAlert(
      'Reset Password Warga',
      `Apakah Anda yakin ingin mereset password warga "${name}"?`,
      'Ya, Reset'
    );

    if (!result.isConfirmed) return;

    try {
      setIsLoading(true);
      const response = await wargaService.resetPassword(id);
      const newPassword = response.data?.data?.new_password || response.data?.new_password;
      if (!newPassword) throw new Error('Sandi sudah direset, tetapi sandi baru tidak diterima.');
      const userEmail = response.data?.data?.user_email || response.data?.user_email || 'Email tidak ditemukan';
      
      await showSuccessAlert(
        'Password Warga Direset',
        `Email: ${userEmail}\nPassword Baru: ${newPassword}\n\nSimpan dan bagikan sandi ini secara aman kepada warga.`
      );
      fetchWargas();
    } catch (error: any) {
      console.error('Error:', error);
      await showErrorAlert('Error', 'Gagal mereset password warga');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginStatus = async (warga: Warga) => {
    const active = !warga.login_active;
    const result = await Swal.fire({ icon: active ? 'question' : 'warning', title: `${active ? 'Aktifkan' : 'Nonaktifkan'} login warga?`, text: `${warga.name} ${active ? 'dapat login kembali.' : 'akan keluar dari semua sesi.'}`, input: 'textarea', inputLabel: 'Alasan', inputPlaceholder: `Alasan ${active ? 'pengaktifan' : 'penonaktifan'} login`, inputValidator: (value: string) => value.trim() ? undefined : 'Alasan wajib diisi.', showCancelButton: true, confirmButtonText: active ? 'Ya, aktifkan' : 'Ya, nonaktifkan', cancelButtonText: 'Batal', confirmButtonColor: active ? '#225c45' : '#b14e3b' });
    if (!result.isConfirmed) return;
    const reason = String(result.value).trim();
    try {
      setIsLoading(true);
      await client.post(`/residents/${warga.id}/login_status/`, { active, reason: reason.trim() });
      await showSuccessAlert('Berhasil', `Login warga ${active ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await fetchWargas();
    } catch (err: any) { await showErrorAlert('Gagal', err.response?.data?.error || 'Status login tidak dapat diubah.'); }
    finally { setIsLoading(false); }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? parseInt(value) || 1 : value,
    }));
  };

  return (
    <div className="p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto warga-page">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">DATA LINGKUNGAN</p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#172b20]">Manajemen Warga</h2>
          <p className="text-[#718076] mt-2 text-sm">Kelola informasi dan akun warga dalam satu tempat.</p>
        </div>
        <button
          onClick={openAddModal}
          className="w-full sm:w-auto px-5 py-3 bg-[#225c45] hover:bg-[#174532] text-white text-sm font-semibold rounded-xl transition-colors"
        >
          + Tambah warga
        </button>
      </div>

      {(user?.role === 'rt' || (user?.role === 'staff' && user?.staff_position === 'sekretaris')) && <ExcelActions title="Warga" endpoint="/residents/" columns={residentColumns} importKind="residents" onImported={fetchWargas} filter={(warga) => (statusFilter === 'all' || warga.status === statusFilter) && [warga.name, warga.email, warga.phone].some((value) => String(value || '').toLowerCase().includes(searchTerm.toLowerCase()))} />}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-7">
        {[
          { label: 'Total warga', count: wargas.length, note: 'Warga terdaftar', symbol: '◉' },
          { label: 'Warga aktif', count: wargas.filter((w) => w.status === 'aktif').length, note: 'Status aktif', symbol: '✓' },
          { label: 'Tidak aktif', count: wargas.filter((w) => w.status === 'tidak aktif').length, note: 'Perlu diperiksa', symbol: '–' },
        ].map((stat) => <div key={stat.label} className="bg-white rounded-2xl border border-[#e2e9e1] p-5 flex justify-between items-start">
          <div><p className="text-xs font-medium text-[#718076]">{stat.label}</p><p className="text-3xl font-bold text-[#20392a] mt-3">{stat.count}</p><p className="text-xs text-[#8a988e] mt-1">{stat.note}</p></div>
          <span aria-hidden="true" className="w-10 h-10 rounded-xl bg-[#edf5ed] text-[#47765b] grid place-items-center text-lg">{stat.symbol}</span>
        </div>)}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e9e1] space-y-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            aria-label="Cari nama, email, atau telepon warga"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama, email, atau telepon..."
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45]"
          />
          <select
            aria-label="Filter status warga"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45]"
          >
            <option value="all">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="tidak aktif">Tidak Aktif</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-hidden">
        <div className="px-6 py-5 flex items-center justify-between"><div><h3 className="text-base font-semibold text-[#20392a]">Daftar warga</h3><p className="text-xs text-[#829087] mt-1">{filteredWargas.length} warga ditampilkan</p></div></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm md:text-base">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-3 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-semibold text-[#225c45]">Nama</th>
                <th className="px-3 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-semibold text-[#225c45] hidden md:table-cell">Email</th>
                <th className="px-3 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-semibold text-[#225c45] hidden md:table-cell">Telepon</th>
                <th className="px-3 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-semibold text-[#225c45]">Status</th>
                <th className="px-3 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-semibold text-[#225c45]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-3 md:px-6 py-3 md:py-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : paginatedWargas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 md:px-6 py-3 md:py-4 text-center text-gray-500">
                    {wargas.length === 0 ? 'Belum ada data warga' : 'Tidak ada warga yang cocok dengan filter'}
                  </td>
                </tr>
              ) : (
                paginatedWargas.map((warga) => (
                  <tr key={warga.id} className="border-b border-gray-100 hover:bg-[#edf3ed] transition-colors">
                    <td className="px-3 md:px-6 py-3 md:py-4">
                      <p className="font-medium text-gray-900 text-sm md:text-base">{warga.name}</p>
                      <p className="text-xs text-gray-500 md:hidden">{warga.email}</p>
                      {!warga.user && <p className="text-xs text-[#8b6d40] mt-1">Profil tanpa akun login</p>}
                      {warga.user && warga.login_active === false && <p className="text-xs text-[#8b6d40] mt-1">Login nonaktif</p>}
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-gray-600 text-sm hidden md:table-cell">{warga.email || '-'}</td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-gray-600 text-sm hidden md:table-cell">{warga.phone || '-'}</td>
                    <td className="px-3 md:px-6 py-3 md:py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          warga.status === 'aktif'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {warga.status === 'aktif' ? '✓ Aktif' : '✗ Tidak Aktif'}
                      </span>
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-sm">
                      <div className="flex flex-wrap gap-1.5 warga-actions">
                        <button
                          onClick={() => openDetailModal(warga)}
                          className="text-[#376b4c] hover:text-[#28543c] font-medium text-xs transition-colors whitespace-nowrap"
                        >
                          Detail
                        </button>
                        <button
                          onClick={() => {
                            setEditingId(warga.id);
                            setFormData({
                              name: warga.name,
                              email: warga.email,
                              phone: warga.phone,
                              address: warga.address,
                              status: warga.status,
                              ktp: warga.ktp || '',
                              kk: warga.kk || '',
                              jumlah_keluarga: warga.jumlah_keluarga || 1,
                              kepala_keluarga: warga.kepala_keluarga || '',
                              family: warga.family ?? null,
                            });
                            setModalOpen(true);
                          }}
                          className="text-[#225c45] hover:text-[#174532] font-medium text-xs transition-colors whitespace-nowrap"
                        >
                          Edit
                        </button>
                        {!warga.user && <button type="button" disabled={isLoading} onClick={() => handleCreateLogin(warga)}>Buat login</button>}
                        {warga.user && <button
                          onClick={() => handleResetWargaPassword(warga.id, warga.name)}
                          className="text-orange-600 hover:text-orange-800 font-medium text-xs transition-colors whitespace-nowrap"
                        >
                          Reset sandi
                        </button>}
                        {user?.role === 'rt' && warga.user && (warga.login_active || warga.status === 'aktif') && <button type="button" disabled={isLoading} onClick={() => handleLoginStatus(warga)}>{warga.login_active ? 'Nonaktifkan login' : 'Aktifkan login'}</button>}
                        <button
                          onClick={() => handleDeleteWarga(warga.id, warga.name)}
                          className="text-[#EF4444] hover:text-[#DC2626] font-medium text-xs transition-colors whitespace-nowrap"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white p-4 rounded-lg shadow flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {filteredWargas.length > 0
              ? `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, filteredWargas.length)} dari ${filteredWargas.length} warga`
              : '0 warga'}
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              ← Sebelumnya
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 rounded ${
                  currentPage === page
                    ? 'bg-[#225c45] text-white'
                    : 'border border-gray-300 hover:bg-gray-50'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Warga' : 'Tambah Warga Baru'}
        size="2xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">\n          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Nama Warga *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Masukkan nama warga"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              required
              disabled={editingId !== null}
            />
          </div>

          {!editingId && <label className="flex items-center gap-2"><input type="checkbox" checked={withLogin} onChange={(e) => setWithLogin(e.target.checked)} /> Buat akun login untuk warga</label>}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Email {withLogin && !editingId ? '*' : '(opsional)'}</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Masukkan email warga"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              required={!editingId && withLogin}
              disabled={editingId !== null}
            />
            {!editingId && withLogin && <p className="text-xs text-gray-500 mt-1">Email akan digunakan untuk login</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Telepon</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone || ''}
              onChange={handleInputChange}
              placeholder="Nomor telepon warga"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Alamat</label>
            <textarea
              name="address"
              value={formData.address || ''}
              onChange={handleInputChange}
              placeholder="Alamat lengkap warga"
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Nomor KTP</label>
              <input
                type="text"
                name="ktp"
                value={formData.ktp || ''}
                onChange={handleInputChange}
                placeholder="16 digit Nomor KTP"
                maxLength={16}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Nomor KK (data lama)</label>
              <input
                type="text"
                name="kk"
                value={formData.kk || ''}
                onChange={handleInputChange}
                placeholder="16 digit Nomor KK"
                maxLength={16}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Jumlah Anggota Keluarga</label>
              <input
                type="number"
                name="jumlah_keluarga"
                value={formData.jumlah_keluarga || 1}
                onChange={handleInputChange}
                min="1"
                placeholder="Jumlah anggota keluarga"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Nama Kepala Keluarga</label>
              <input
                type="text"
                name="kepala_keluarga"
                value={formData.kepala_keluarga || ''}
                onChange={handleInputChange}
                placeholder="Nama kepala keluarga"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="resident-family" className="block text-sm font-medium text-gray-700 mb-2">Kartu keluarga</label>
            {familyError ? <p role="alert" className="text-sm text-red-700">Daftar KK gagal dimuat. Muat ulang halaman untuk mengubah KK.</p> : <select id="resident-family" value={formData.family ?? ''} onChange={(e) => setFormData({ ...formData, family: e.target.value ? Number(e.target.value) : null })} className="w-full px-4 py-2 border border-gray-300 rounded-lg"><option value="">Belum terhubung ke KK</option>{families.map((family) => <option key={family.id} value={family.id}>{family.head_name} — {family.number} — {family.house_number}</option>)}</select>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            {editingId && <p className="text-xs text-gray-500 mb-2">Ubah status melalui menu Mutasi Warga.</p>}
            <select
              name="status"
              disabled={Boolean(editingId)}
              value={formData.status}
              onChange={handleInputChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#225c45] focus:border-transparent"
            >
              <option value="aktif">Aktif</option>
              <option value="tidak aktif">Tidak Aktif</option>
            </select>
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 bg-[#225c45] text-white py-2 rounded-lg hover:bg-[#17382d] font-medium transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Loading...' : editingId ? 'Update' : 'Daftarkan Warga'}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 font-medium transition-colors"
            >
              Batal
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        title="Detail Warga"
        onClose={() => setDetailModalOpen(false)}
        size="lg"
      >
        {selectedWarga && (
          <div className="space-y-6">
            {/* Header Info */}
            <div className="flex items-start gap-4 p-4 bg-gradient-to-r from-[#edf5ed] to-[#f6f8f1] rounded-lg border border-[#dce9da]">
              <div className="w-16 h-16 bg-[#225c45] rounded-full flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
                {selectedWarga.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-xl font-bold text-[#225c45] break-words">{selectedWarga.name}</h3>
                <p className="text-sm text-gray-600 break-all">{selectedWarga.email}</p>
                <div className="mt-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      selectedWarga.status === 'aktif'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {selectedWarga.status === 'aktif' ? '✓ Aktif' : '✗ Tidak Aktif'}
                  </span>
                </div>
              </div>
            </div>

            {/* Detail Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Telepon</p>
                <p className="text-base font-medium text-gray-900 break-all">{selectedWarga.phone || '-'}</p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Status</p>
                <p className="text-base font-medium text-gray-900">{selectedWarga.status}</p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 sm:col-span-2">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Alamat</p>
                <p className="text-base text-gray-900 break-words">{selectedWarga.address || '-'}</p>
              </div>
            </div>

            {/* Family Information */}
            <div className="border-t pt-4">
              <h4 className="text-lg font-semibold text-[#225c45] mb-4">Informasi Keluarga</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#edf5ed] p-4 rounded-lg border border-[#dce9da]">
                  <p className="text-xs font-semibold text-[#376b4c] uppercase mb-1">Nomor KTP</p>
                  <p className="text-base font-mono text-gray-900">{selectedWarga.ktp || '-'}</p>
                </div>

                <div className="bg-[#edf5ed] p-4 rounded-lg border border-[#dce9da]">
                  <p className="text-xs font-semibold text-[#376b4c] uppercase mb-1">Nomor KK</p>
                  <p className="text-base font-mono text-gray-900">{selectedWarga.kk || '-'}</p>
                </div>

                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="text-xs font-semibold text-green-700 uppercase mb-1">Jumlah Anggota Keluarga</p>
                  <p className="text-2xl font-bold text-gray-900">{selectedWarga.jumlah_keluarga || '-'} orang</p>
                </div>

                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="text-xs font-semibold text-green-700 uppercase mb-1">Kepala Keluarga</p>
                  <p className="text-base font-medium text-gray-900 break-words">{selectedWarga.kepala_keluarga || '-'}</p>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex gap-3 pt-4 border-t">
              <button
                onClick={() => {
                  setDetailModalOpen(false);
                  setEditingId(selectedWarga.id);
                  setFormData({
                    name: selectedWarga.name,
                    email: selectedWarga.email,
                    phone: selectedWarga.phone,
                    address: selectedWarga.address,
                    status: selectedWarga.status,
                    ktp: selectedWarga.ktp || '',
                    kk: selectedWarga.kk || '',
                    jumlah_keluarga: selectedWarga.jumlah_keluarga || 1,
                    kepala_keluarga: selectedWarga.kepala_keluarga || '',
                    family: selectedWarga.family ?? null,
                  });
                  setModalOpen(true);
                }}
                className="flex-1 bg-[#225c45] hover:bg-[#174532] text-white font-semibold py-2.5 rounded-lg transition-all"
              >
                Edit Data
              </button>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="px-6 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2.5 rounded-lg transition-all"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
