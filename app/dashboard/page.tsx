'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { announcementService } from '@/services/modules/announcementService';
import { feedbackService } from '@/services/modules/feedbackService';
import { residentService } from '@/services/modules/residentService';
import { securityScheduleService } from '@/services/modules/securityScheduleService';
import type { Announcement, Feedback, Resident, SecuritySchedule } from '@/types';

type Data = { residents: Resident[]; feedbacks: Feedback[]; announcements: Announcement[]; schedules: SecuritySchedule[] };
const empty: Data = { residents: [], feedbacks: [], announcements: [], schedules: [] };
const list = <T,>(response: { results?: T[]; data?: T[] }): T[] => response.results || response.data || [];

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<Data>(empty);
  const [user, setUser] = useState({ name: '', role: 'warga' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) return router.replace('/login');
    const current = JSON.parse(stored);
    setUser({ name: current.name || current.email?.split('@')[0] || 'Warga', role: current.role || 'warga' });
    Promise.all([residentService.getAll(), feedbackService.getAll(), announcementService.getLatest(4), securityScheduleService.getToday()])
      .then(([residents, feedbacks, announcements, schedules]) => setData({
        residents: list<Resident>(residents), feedbacks: list<Feedback>(feedbacks), announcements: list<Announcement>(announcements), schedules: list<SecuritySchedule>(schedules),
      }))
      .catch(() => setError('Data belum dapat dimuat. Periksa koneksi API lalu muat ulang halaman.'))
      .finally(() => setLoading(false));
  }, [router]);

  const active = data.residents.filter((item) => item.status === 'aktif').length;
  const pending = data.feedbacks.filter((item) => !item.reply).length;
  const manager = user.role === 'rt';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Selamat pagi' : hour < 18 ? 'Selamat siang' : 'Selamat malam';
  const metric = [
    ['Warga aktif', active, `${data.residents.length} warga terdaftar`, 'mint'],
    ['Keluhan perlu respon', pending, pending ? 'Butuh tindak lanjut' : 'Semua sudah terjawab', 'clay'],
    ['Jadwal hari ini', data.schedules.length, data.schedules.length ? 'Petugas sudah terjadwal' : 'Belum ada jadwal', 'sun'],
  ];
  const actions = [
    ['/warga-management', 'DATA WARGA', 'Kelola warga', 'Tambah, ubah, dan cek profil warga.'],
    ['/announcements', 'INFORMASI', 'Buat pengumuman', 'Sampaikan kabar penting ke lingkungan.'],
    ['/security-schedule', 'KEAMANAN', 'Atur jadwal jaga', 'Pastikan pos jaga tetap terisi.'],
  ];

  return <div className="rt-dashboard">
    <section className="rt-hero">
      <div><p className="rt-kicker">RUANG KENDALI RT</p><h2>{greeting}, <span>{user.name}</span>.</h2><p>Pantau lingkungan, jawab kebutuhan warga, lalu selesaikan pekerjaan penting hari ini.</p></div>
      <div className="rt-date-card"><span>HARI INI</span><strong>{new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</strong><Link href="/announcements">Lihat papan info</Link></div>
    </section>
    {error && <div className="rt-alert" role="alert">{error}</div>}
    <section className="rt-metrics">{metric.map(([label, value, detail, tone]) => <article className={`rt-metric rt-metric-${tone}`} key={label}><p>{label}</p><strong>{loading ? '--' : value}</strong><span>{detail}</span></article>)}</section>
    {manager && <section className="rt-actions"><div className="rt-section-title"><div><p className="rt-kicker">MULAI DARI SINI</p><h3>Aksi cepat</h3></div><span>Operasional harian RT</span></div><div className="rt-action-grid">{actions.map(([href, eyebrow, title, copy], index) => <Link className="rt-action-card" href={href} key={href}><span>0{index + 1}</span><p>{eyebrow}</p><h4>{title}</h4><small>{copy}</small><b>BUKA</b></Link>)}</div></section>}
    <section className="rt-workspace">
      <article className="rt-panel rt-panel-wide"><div className="rt-panel-head"><div><p className="rt-kicker">PERLU DITINDAKLANJUTI</p><h3>Suara warga</h3></div><Link href="/feedback">Semua keluhan</Link></div>{loading ? <p className="rt-empty">Memuat data...</p> : data.feedbacks.length === 0 ? <p className="rt-empty">Belum ada masukan warga.</p> : <div>{data.feedbacks.slice(0, 4).map((item) => <Link href="/feedback" className="rt-row" key={item.id}><span className={item.reply ? 'done' : 'open'}>{item.reply ? 'SELESAI' : 'BARU'}</span><div><strong>{item.title}</strong><p>{item.author} - {item.content}</p></div></Link>)}</div>}</article>
      <article className="rt-panel"><div className="rt-panel-head"><div><p className="rt-kicker">PAPAN INFO</p><h3>Pengumuman terbaru</h3></div><Link href="/announcements">Buka</Link></div>{loading ? <p className="rt-empty">Memuat data...</p> : data.announcements.length === 0 ? <p className="rt-empty">Belum ada pengumuman.</p> : <div>{data.announcements.map((item) => <Link href="/announcements" className="rt-note" key={item.id}><span>{item.priority === 'high' ? 'PENTING' : 'INFO'}</span><strong>{item.title}</strong><p>{item.content}</p></Link>)}</div>}</article>
    </section>
    <section className="rt-roster"><div className="rt-panel-head"><div><p className="rt-kicker">KEAMANAN</p><h3>Jadwal jaga hari ini</h3></div><Link href="/security-schedule">Kelola jadwal</Link></div>{loading ? <p className="rt-empty">Memuat data...</p> : data.schedules.length === 0 ? <p className="rt-empty">Belum ada jadwal aktif untuk hari ini.</p> : data.schedules.map((item) => <div className="rt-roster-row" key={item.id}><span>{item.shift}</span><strong>{item.personnel_name || item.name}</strong><p>{item.time}</p><small>{item.notes || 'Pos keamanan RT'}</small></div>)}</section>
  </div>;
}
