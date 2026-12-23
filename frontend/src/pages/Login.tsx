import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api, setStoredSession } from '../api';
import { Button, Field, Input } from '../components/ui';
import type { AuthSession } from '../types';

const DEMO_ACCOUNTS = [
  {
    label: 'Pengelola Kebun',
    name: 'Raka Pratama',
    email: 'pengelola@cikole.id',
    password: 'organiq2026',
  },
  {
    label: 'Petugas Lapangan',
    name: 'Siti Aminah',
    email: 'petugas@cikole.id',
    password: 'lapangan2026',
  },
];

function OrganiQMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#2A4734" />
      <path
        d="M16 24 V14 M16 15 C11 15 9 11 10 8 C13.5 8 16 10.5 16 15 Z M16 17.5 C21 17.5 23 13.5 22 10.5 C18.5 10.5 16 13 16 17.5 Z"
        fill="#A7C99E"
        stroke="#F6F4EE"
        strokeWidth="1.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Login({ onSuccess }: { onSuccess: (session: AuthSession) => void }) {
  const [email, setEmail] = useState('pengelola@cikole.id');
  const [password, setPassword] = useState('organiq2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doLogin = async (loginEmail: string, loginPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const session = await api.login(loginEmail, loginPassword);
      setStoredSession(session);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await doLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-linen text-ink flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl bg-surface border border-line rounded-xl shadow-card overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left botanical matte-pine panel */}
        <div className="md:col-span-5 bg-pine text-linen p-7 relative overflow-hidden flex flex-col justify-between gap-8">
          <svg
            viewBox="0 0 260 320"
            className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M -10 260 Q 80 200 170 235 T 280 185" fill="none" stroke="#2A4734" strokeWidth="1.8" />
            <path d="M -10 290 Q 95 235 190 265 T 280 220" fill="none" stroke="#2A4734" strokeWidth="1.2" />
            <circle cx="230" cy="40" r="68" fill="none" stroke="#2A4734" strokeWidth="1.2" />
            <circle cx="230" cy="40" r="44" fill="none" stroke="#2A4734" strokeWidth="1" />
          </svg>

          <div className="relative space-y-4">
            <div className="flex items-center gap-3">
              <OrganiQMark className="w-10 h-10" />
              <div>
                <div className="font-serif text-2xl font-medium leading-none">OrganiQ Vita</div>
                <div className="text-[11px] text-pine-muted mt-1">Smart Organic Farming</div>
              </div>
            </div>
            <p className="text-xs text-pine-muted leading-relaxed pt-2">
              Dashboard pemantauan kebun sayur organik berbasis Green Computing dan model AI ringan tanpa GPU.
            </p>
          </div>

          <ul className="relative space-y-2.5 text-xs text-linen/90">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A7C99E] shrink-0 mt-0.5" />
              <span>4 analisis otomatis: kesehatan tanah, risiko hama & penyakit, perkiraan panen, dan deteksi sensor bermasalah.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A7C99E] shrink-0 mt-0.5" />
              <span>Cek otomatis apakah pupuk & bahan aman untuk kebun organik (SNI 6729:2016).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A7C99E] shrink-0 mt-0.5" />
              <span>Tidak wajib beli alat sensor — bisa langsung dicoba lewat klik, input manual, atau impor CSV.</span>
            </li>
          </ul>

          <div className="relative pt-4 border-t border-white/15 flex items-center gap-1.5 text-[11px] text-pine-muted">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Kebun Organik Cikole · Lembang, ±1.250 mdpl</span>
          </div>
        </div>

        {/* Right login form */}
        <div className="md:col-span-7 p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <h1 className="font-serif text-2xl font-medium text-ink">Masuk ke Ruang Kerja</h1>
            <p className="text-xs text-muted mt-1">
              Gunakan akun pengelola atau petugas lapangan untuk mengakses data kebun.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Field label="Email">
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@cikole.id"
                />
              </Field>
              <Field label="Kata sandi">
                <Input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                />
              </Field>

              {error && (
                <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" disabled={loading} className="w-full py-2.5">
                {loading ? 'Memeriksa akun…' : 'Masuk ke dashboard'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          </div>

          {/* Demo account quick-login */}
          <div className="rounded-lg border border-line bg-linen/70 p-4 space-y-2.5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Masuk cepat dengan akun demo (1 klik)
              </div>
              <p className="text-[11px] text-muted mt-0.5">
                Klik salah satu peran di bawah untuk langsung masuk tanpa mengetik.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.password);
                    void doLogin(acc.email, acc.password);
                  }}
                  className="text-left rounded-lg border border-line bg-surface hover:border-pine/60 hover:bg-moss-soft/30 px-3 py-2.5 transition disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{acc.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-pine shrink-0" />
                  </div>
                  <div className="text-[11px] text-muted truncate mt-0.5">{acc.name}</div>
                  <div className="font-mono text-[10px] text-moss truncate mt-0.5">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
