import { useRouter } from 'next/navigation';
import { tokenManager } from '@/lib/tokenManager';
import Swal from 'sweetalert2';
import { useState } from 'react';
import Modal from './Modal';
import { authService } from '@/services/modules/authService';

interface HeaderProps {
  onMenuClick?: () => void;
  sidebarOpen?: boolean;
}

export default function Header({ onMenuClick, sidebarOpen }: HeaderProps) {
  const router = useRouter();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault(); setPasswordError('');
    if (newPassword !== confirmPassword) { setPasswordError('Konfirmasi sandi baru tidak cocok.'); return; }
    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      tokenManager.clearAuth();
      await Swal.fire({ icon: 'success', title: 'Sandi berhasil diubah', text: 'Silakan masuk kembali dengan sandi baru.' });
      router.replace('/login');
    } catch (error: any) {
      setPasswordError(error?.response?.data?.error || 'Sandi tidak dapat diubah. Coba lagi.');
    } finally { setSavingPassword(false); }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: 'Logout',
      text: 'Apakah Anda yakin ingin keluar?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Ya, Keluar',
      cancelButtonText: 'Batal'
    });

    if (result.isConfirmed) {
      // Clear all auth data using tokenManager
      tokenManager.clearAuth();
      
      await Swal.fire({
        icon: 'success',
        title: 'Logout Berhasil',
        text: 'Anda telah keluar dari sistem',
        timer: 1500,
        showConfirmButton: false
      });
      
      router.push('/login');
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="flex items-center justify-between px-4 md:px-6 py-4">
        {/* Left: Hamburger + Logo */}
        <div className="flex items-center gap-4">
          {/* Hamburger - hanya muncul di mobile */}
          <button
            onClick={onMenuClick}
            className="md:hidden flex flex-col justify-center items-center w-10 h-10 relative"
            aria-label="Toggle menu"
          >
            <span
              className={`block w-6 h-0.5 bg-[#225c45] transition-all duration-300 ${
                sidebarOpen ? 'rotate-45 translate-y-2' : 'mb-1.5'
              }`}
            />
            <span
              className={`block w-6 h-0.5 bg-[#225c45] transition-all duration-300 ${
                sidebarOpen ? 'opacity-0' : 'mb-1.5'
              }`}
            />
            <span
              className={`block w-6 h-0.5 bg-[#225c45] transition-all duration-300 ${
                sidebarOpen ? '-rotate-45 -translate-y-2' : ''
              }`}
            />
          </button>

          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#225c45] rounded-lg flex items-center justify-center text-white font-bold text-lg">
              R
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold text-[#17211f]">Ruang RT</h1>
              <p className="text-xs text-gray-500">Kendali lingkungan harian</p>
            </div>
          </div>
        </div>

        {/* Right: Logout */}
        <div className="flex gap-2"><button type="button" onClick={() => { setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPasswordError(''); setPasswordOpen(true); }} className="px-3 md:px-4 py-2 text-sm font-semibold text-[#375c48] hover:bg-[#edf3ed] rounded-xl transition-colors whitespace-nowrap">Ubah sandi</button><button
          onClick={handleLogout}
          className="px-4 py-2 text-sm font-semibold text-[#375c48] border border-[#dce6dd] hover:bg-[#edf3ed] rounded-xl transition-colors whitespace-nowrap"
        >
          Keluar
        </button></div>
      </div>
      <Modal isOpen={passwordOpen} title="Ubah sandi" onClose={() => { if (!savingPassword) setPasswordOpen(false); }}>
        <form onSubmit={changePassword} className="space-y-4">
          <p className="form-hint">Gunakan sandi minimal 8 karakter yang sulit ditebak. Setelah diubah, semua sesi akan keluar.</p>
          {passwordError && <p role="alert" className="excel-error">{passwordError}</p>}
          <label className="block">Sandi saat ini *<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="w-full mt-2 border" required /></label>
          <label className="block">Sandi baru *<input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="w-full mt-2 border" required /></label>
          <label className="block">Konfirmasi sandi baru *<input type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full mt-2 border" required /></label>
          <div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setPasswordOpen(false)} disabled={savingPassword} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={savingPassword} className="px-5 text-white font-semibold">{savingPassword ? 'Menyimpan...' : 'Ubah sandi'}</button></div>
        </form>
      </Modal>
    </header>
  );
}
