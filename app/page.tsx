import Link from 'next/link';

const features = [
  { number: '01', title: 'Data warga', description: 'Simpan dan temukan informasi warga dengan lebih teratur.' },
  { number: '02', title: 'Pengumuman', description: 'Bagikan kabar dan informasi penting untuk lingkungan.' },
  { number: '03', title: 'Suara warga', description: 'Sampaikan masukan dan pantau tanggapan pengurus.' },
  { number: '04', title: 'Jadwal keamanan', description: 'Lihat jadwal jaga dan petugas yang bertugas.' },
];

export default function Home() {
  return (
    <main className="landing">
      <div className="landing-shell">
        <header className="landing-header">
          <Link href="/" className="landing-brand" aria-label="Ruang RT, halaman awal">
            <span className="landing-brand-mark" aria-hidden="true">R</span>
            <span>Ruang RT<small>UNTUK LINGKUNGAN KITA</small></span>
          </Link>
          <nav aria-label="Navigasi utama"><a href="#fitur">Fitur</a><Link href="/login" className="landing-header-login">Masuk <span aria-hidden="true">↗</span></Link></nav>
        </header>

        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow"><span /> LEBIH DEKAT DENGAN LINGKUNGAN</span>
            <h1>Lingkungan rukun, <em>urusan lebih mudah.</em></h1>
            <p>Satu tempat untuk mengelola informasi warga, berbagi kabar, dan menjaga lingkungan bersama.</p>
            <div className="landing-hero-actions"><Link href="/login" className="landing-button">Masuk ke Ruang RT <span aria-hidden="true">↗</span></Link><a href="#fitur" className="landing-secondary">Kenali fiturnya <span aria-hidden="true">↓</span></a></div>
          </div>
          <div className="landing-art" aria-hidden="true">
            <div className="landing-art-sun" />
            <div className="landing-art-hill landing-art-hill-back" />
            <div className="landing-art-hill landing-art-hill-front" />
            <div className="landing-house house-one"><i /><b /><span /></div>
            <div className="landing-house house-two"><i /><b /><span /></div>
            <div className="landing-art-note"><span>BERSAMA LEBIH BAIK</span><strong>Mulai dari<br />lingkungan kita.</strong><small>RT yang terhubung, warga yang nyaman.</small></div>
          </div>
        </section>

        <section className="landing-features" id="fitur">
          <div className="landing-section-heading"><div><p className="landing-label">SEMUA DALAM SATU TEMPAT</p><h2>Hal kecil yang membuat<br /><em>hidup bertetangga lebih baik.</em></h2></div><p>Dirancang untuk membantu pengurus dan warga tetap terhubung setiap hari.</p></div>
          <div className="landing-grid">{features.map((feature) => <article className="landing-card" key={feature.number}><div className="landing-card-top"><span>{feature.number}</span><span aria-hidden="true">✳</span></div><h3>{feature.title}</h3><p>{feature.description}</p></article>)}</div>
        </section>

        <section className="landing-cta"><div><p className="landing-label">UNTUK PENGURUS & WARGA</p><h2>Yuk, bangun lingkungan<br /><em>yang lebih terhubung.</em></h2><p>Masuk untuk melihat informasi dan aktivitas lingkungan Anda.</p></div><Link href="/login" className="landing-button landing-button-light">Masuk sekarang <span aria-hidden="true">↗</span></Link></section>
        <footer className="landing-footer"><strong>Ruang RT.</strong><span>Dibuat untuk lingkungan yang lebih dekat.</span><Link href="/login">Masuk</Link></footer>
      </div>
    </main>
  );
}
