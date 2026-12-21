'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import ExcelActions from '@/components/ExcelActions';
import { scheduleColumns } from '@/lib/excelColumns';
import { securityScheduleService } from '@/services/modules/securityScheduleService';
import type { SecuritySchedule } from '@/types';

const shifts = [
  { name: 'Pagi', icon: '☼', description: 'Mengawali hari dengan aman' },
  { name: 'Siang', icon: '◷', description: 'Menjaga aktivitas lingkungan' },
  { name: 'Malam', icon: '☾', description: 'Menemani lingkungan beristirahat' },
] as const;

export default function JadwalJagaPage() {
  const [schedules, setSchedules] = useState<SecuritySchedule[]>([]);
  const [role, setRole] = useState('warga');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try { setRole(JSON.parse(stored).role || 'warga'); } catch { setRole('warga'); }
    }
    securityScheduleService.getToday()
      .then((response) => setSchedules(response.results || response.data || []))
      .catch(() => setError('Jadwal tidak dapat dimuat. Periksa koneksi, lalu coba lagi.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="guard-page">
      <div className="guard-heading">
        <div>
          <p className="guard-eyebrow">KEAMANAN LINGKUNGAN</p>
          <h2>Jadwal jaga hari ini</h2>
          <p>{new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</p>
        </div>
        {role === 'rt' && <Link href="/security-schedule" className="guard-manage">Kelola jadwal <span aria-hidden="true">↗</span></Link>}
      </div>

      <ExcelActions title="Jadwal jaga hari ini" endpoint="/security-schedules/today/" columns={scheduleColumns} />

      <div className="guard-overview">
        <div className="guard-overview-icon" aria-hidden="true">◇</div>
        <div><h3>Lingkungan aman, warga nyaman.</h3><p>Daftar petugas yang terjadwal untuk menjaga lingkungan hari ini.</p></div>
        {!loading && !error && <span className="guard-count">{schedules.length} jadwal aktif</span>}
      </div>

      {error ? (
        <div className="guard-error" role="alert">{error} <button type="button" onClick={() => window.location.reload()}>Muat ulang</button></div>
      ) : loading ? <p className="guard-loading" role="status">Memuat jadwal...</p> : (
        <div className="guard-grid">
          {shifts.map((shift) => {
            const onDuty = schedules.filter((item) => item.shift === shift.name);
            return (
              <section className="guard-card" key={shift.name}>
                <div className="guard-card-header">
                  <span className="guard-shift-icon" aria-hidden="true">{shift.icon}</span>
                  <div><h3>Shift {shift.name}</h3><p>{shift.description}</p></div>
                  <span className="guard-shift-count">{onDuty.length}</span>
                </div>
                {onDuty.length === 0 ? (
                  <div className="guard-empty"><span aria-hidden="true">—</span><strong>Belum ada petugas</strong><p>Belum ada jadwal untuk shift ini.</p></div>
                ) : (
                  <div className="guard-person-list">{onDuty.map((person) => (
                    <article className="guard-person" key={person.id}>
                      <div className="guard-avatar" aria-hidden="true">{person.name.charAt(0).toUpperCase()}</div>
                      <div className="guard-person-info"><strong>{person.personnel_name || person.name}</strong><p>{person.time}</p>{person.notes && <small>{person.notes}</small>}</div>
                      {person.personnel_phone && <a href={`tel:${person.personnel_phone}`} className="guard-call" aria-label={`Telepon ${person.personnel_name || person.name}`}>Hubungi</a>}
                    </article>
                  ))}</div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <aside className="guard-help"><span className="guard-help-icon" aria-hidden="true">✳</span><div><h3>Butuh bantuan?</h3><p>Hubungi petugas yang bertugas atau ketua RT setempat. Untuk keadaan darurat, hubungi layanan darurat setempat.</p></div></aside>
    </div>
  );
}
