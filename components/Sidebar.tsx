import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { roleLabels, UserRole } from '@/lib/rolePermissions';

interface MenuItem {
  href: string;
  label: string;
  icon: string;
  roles: UserRole[];
}

interface SidebarProps {
  onClose?: () => void;
}

const MENU_ITEMS: MenuItem[] = [
  { href: '/dashboard', label: 'Ruang Kendali', icon: '⌂', roles: ['rw', 'rt', 'warga'] },
  { href: '/warga-management', label: 'Manajemen Warga', icon: '◉', roles: ['rt', 'staff'] },
  { href: '/pendaftaran-warga', label: 'Pendaftaran Warga', icon: '✉', roles: ['rt', 'staff'] },
  { href: '/rumah-kk', label: 'Rumah & KK', icon: '⌂', roles: ['rt', 'staff'] },
  { href: '/mutasi', label: 'Mutasi Warga', icon: '⇄', roles: ['rt', 'staff'] },
  { href: '/iuran', label: 'Iuran', icon: '◫', roles: ['rt', 'staff', 'warga'] },
  { href: '/kas', label: 'Kas RT', icon: '▣', roles: ['rt', 'staff'] },
  { href: '/pengurus', label: 'Pengurus', icon: '◉', roles: ['rt'] },
  { href: '/pengaturan-rt', label: 'Identitas RT', icon: '⚙', roles: ['rt'] },
  { href: '/surat', label: 'Persuratan', icon: '▤', roles: ['rt', 'staff', 'warga'] },
  { href: '/inventaris', label: 'Inventaris', icon: '▦', roles: ['rt', 'staff'] },
  { href: '/agenda', label: 'Agenda RT', icon: '◷', roles: ['rt', 'staff', 'warga'] },
  { href: '/security-personnel', label: 'Petugas Keamanan', icon: '◇', roles: ['rt'] },
  { href: '/security-schedule', label: 'Jadwal Keamanan', icon: '▦', roles: ['rt'] },
  { href: '/jadwal-jaga', label: 'Jadwal Hari Ini', icon: '◷', roles: ['rt', 'warga'] },
  { href: '/feedback', label: 'Suara Warga', icon: '▤', roles: ['rw', 'rt', 'warga'] },
  { href: '/announcements', label: 'Pengumuman', icon: '◫', roles: ['rw', 'rt', 'warga'] },
];

export default function Sidebar({ onClose }: SidebarProps) {
  const pathname = usePathname();
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [staffPosition, setStaffPosition] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      const user = JSON.parse(userData);
      setUserRole(user.role || 'warga');
      setStaffPosition(user.staff_position || '');
    }
  }, []);

  const visibleMenuItems = MENU_ITEMS.filter((item) =>
    item.roles.includes(userRole || 'warga') && (userRole !== 'staff' ||
      (staffPosition === 'bendahara' && ['/kas', '/iuran', '/agenda'].includes(item.href)) ||
      (staffPosition === 'sekretaris' && ['/warga-management', '/pendaftaran-warga', '/rumah-kk', '/mutasi', '/surat', '/inventaris', '/agenda'].includes(item.href)) ||
      (staffPosition === 'penagih' && ['/iuran', '/agenda'].includes(item.href)))
  );

  const handleNavigate = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <nav className="p-4 flex-1 overflow-y-auto" aria-label="Navigasi utama">
      {userRole && (
        <div className="mb-7 rounded-2xl bg-[#f0f5ef] p-4">
          <p className="text-[10px] font-bold text-[#698075] uppercase tracking-wider">Akses sebagai</p>
          <p className="text-sm font-semibold text-[#225c45] mt-2">{userRole === 'staff' ? ({ bendahara: 'Bendahara', sekretaris: 'Sekretaris', penagih: 'Petugas penagihan' }[staffPosition] || 'Pengurus') : roleLabels[userRole]}</p>
        </div>
      )}
      <p className="px-3 mb-3 text-[10px] font-bold tracking-widest text-[#8b9890]">MENU UTAMA</p>
      
      {visibleMenuItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={handleNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-3 mb-1 rounded-xl text-sm font-medium transition-colors ${
              isActive
                ? 'bg-[#e5f0e7] text-[#225c45] font-semibold'
                : 'text-gray-700 hover:bg-[#edf3ed] hover:text-[#225c45]'
            }`}
          >
            <span aria-hidden="true" className="w-6 text-center text-xl leading-none text-[#47745c]">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
