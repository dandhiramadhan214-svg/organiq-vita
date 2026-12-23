import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, MapPin } from 'lucide-react';
import { api, setStoredSession } from '../api';
import { Button, Field, Input } from '../components/ui';
import type { AuthSession } from '../types';

const DEMO_ACCOUNTS = [
  {
    initials: 'RP',
    label: 'Pengelola Kebun',
    name: 'Raka Pratama',
    email: 'pengelola@cikole.id',
    password: 'organiq2026',
  },
  {
    initials: 'SA',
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

// Isometric projection helper for the hero farm diorama
function dIso(u: number, v: number, z = 0): [number, number] {
  const ox = 278;
  const oy = 68;
  return [ox + (u - v) * 2.05, oy + (u + v) * 1.02 - z * 1.55];
}

function dPts(coords: [number, number, number][]): string {
  return coords
    .map(([u, v, z]) => {
      const [x, y] = dIso(u, v, z);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function HeroFarmDiorama() {
  const beds: {
    u0: number;
    u1: number;
    v0: number;
    v1: number;
    top: string;
    sideL: string;
    sideR: string;
    crop: 'leafy' | 'tomato' | 'carrot' | 'broccoli';
  }[] = [
    { u0: 10, u1: 42, v0: 12, v1: 38, top: '#3E6544', sideL: '#2D4D33', sideR: '#233C27', crop: 'leafy' },
    { u0: 48, u1: 80, v0: 12, v1: 38, top: '#4B6B3B', sideL: '#37502B', sideR: '#2A3F20', crop: 'broccoli' },
    { u0: 10, u1: 42, v0: 46, v1: 72, top: '#5D4735', sideL: '#473628', sideR: '#36291E', crop: 'tomato' },
    { u0: 48, u1: 80, v0: 46, v1: 72, top: '#6D5137', sideL: '#523C28', sideR: '#3F2E1E', crop: 'carrot' },
  ];

  return (
    <svg
      viewBox="0 0 560 330"
      className="w-full max-w-[540px] h-auto mx-auto block select-none"
      role="img"
      aria-label="Ilustrasi 3D isometrik kebun organik Cikole"
    >
      <defs>
        <radialGradient id="diorama-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#72A46F" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#1D3525" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="slab-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2E513A" />
          <stop offset="100%" stopColor="#23402D" />
        </linearGradient>
      </defs>

      {/* Soft ambient aura behind floating farm */}
      <ellipse cx="280" cy="180" rx="240" ry="125" fill="url(#diorama-glow)" />

      {/* Outer atmospheric contour rings */}
      <ellipse cx="280" cy="208" rx="235" ry="96" fill="none" stroke="#4D7858" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="5 6" />
      <ellipse cx="280" cy="222" rx="190" ry="76" fill="none" stroke="#4D7858" strokeOpacity="0.16" strokeWidth="1" />

      {/* Floating lower terrace shadow */}
      <polygon
        points={dPts([
          [8, 12, -28],
          [104, 12, -28],
          [104, 92, -28],
          [8, 92, -28],
        ])}
        fill="#0F2015"
        fillOpacity="0.55"
      />

      {/* Base terraced earth slab */}
      <polygon
        points={dPts([
          [0, 88, 0],
          [100, 88, 0],
          [100, 88, -14],
          [0, 88, -14],
        ])}
        fill="#3B3126"
      />
      <polygon
        points={dPts([
          [100, 88, 0],
          [100, 0, 0],
          [100, 0, -14],
          [100, 88, -14],
        ])}
        fill="#2A231B"
      />
      {/* Thin moss grass lip */}
      <polygon
        points={dPts([
          [0, 88, 2.2],
          [100, 88, 2.2],
          [100, 88, 0],
          [0, 88, 0],
        ])}
        fill="#446B46"
      />
      <polygon
        points={dPts([
          [100, 88, 2.2],
          [100, 0, 2.2],
          [100, 0, 0],
          [100, 88, 0],
        ])}
        fill="#315234"
      />
      <polygon
        points={dPts([
          [0, 0, 2.2],
          [100, 0, 2.2],
          [100, 88, 2.2],
          [0, 88, 2.2],
        ])}
        fill="url(#slab-top)"
        stroke="#4B7455"
        strokeWidth="1"
      />

      {/* Stone pathway between beds */}
      <polygon
        points={dPts([
          [6, 40, 2.5],
          [94, 40, 2.5],
          [94, 44, 2.5],
          [6, 44, 2.5],
        ])}
        fill="#C9C3B5"
        fillOpacity="0.22"
      />

      {/* 4 Stylized 3D Raised Beds */}
      {beds.map((b, idx) => {
        const h = 7.5;
        return (
          <g key={idx}>
            <polygon
              points={dPts([
                [b.u0 + 2, b.v0 + 2, 2.4],
                [b.u1 + 2, b.v0 + 2, 2.4],
                [b.u1 + 2, b.v1 + 2, 2.4],
                [b.u0 + 2, b.v1 + 2, 2.4],
              ])}
              fill="#0E1E14"
              fillOpacity="0.35"
            />
            <polygon
              points={dPts([
                [b.u0, b.v1, h],
                [b.u1, b.v1, h],
                [b.u1, b.v1, 2.2],
                [b.u0, b.v1, 2.2],
              ])}
              fill={b.sideL}
            />
            <polygon
              points={dPts([
                [b.u1, b.v1, h],
                [b.u1, b.v0, h],
                [b.u1, b.v0, 2.2],
                [b.u1, b.v1, 2.2],
              ])}
              fill={b.sideR}
            />
            <polygon
              points={dPts([
                [b.u0, b.v0, h],
                [b.u1, b.v0, h],
                [b.u1, b.v1, h],
                [b.u0, b.v1, h],
              ])}
              fill={b.top}
              stroke="#A7C99E"
              strokeOpacity="0.4"
              strokeWidth="0.9"
            />

            {/* Plant clusters */}
            {[b.v0 + 8, b.v0 + 18].map((pv) =>
              [b.u0 + 8, b.u0 + 16, b.u0 + 24].map((pu) => {
                const [px, py] = dIso(pu, pv, h + 0.5);
                if (b.crop === 'tomato') {
                  return (
                    <g key={`${pu}-${pv}`} transform={`translate(${px}, ${py})`}>
                      <circle cx="0" cy="-6" r="5" fill="#5D9251" />
                      <circle cx="2.5" cy="-5" r="2" fill="#D45740" />
                      <circle cx="-2" cy="-7.5" r="1.6" fill="#E36E55" />
                    </g>
                  );
                }
                if (b.crop === 'carrot') {
                  return (
                    <g key={`${pu}-${pv}`} transform={`translate(${px}, ${py})`}>
                      <path d="M0 0 L-3 -7 M0 0 L0 -8.5 M0 0 L3 -7" stroke="#8EC17E" strokeWidth="1.5" strokeLinecap="round" />
                      <ellipse cx="0" cy="-0.5" rx="2.4" ry="1.3" fill="#E08B3B" />
                    </g>
                  );
                }
                if (b.crop === 'broccoli') {
                  return (
                    <g key={`${pu}-${pv}`} transform={`translate(${px}, ${py})`}>
                      <circle cx="-2.5" cy="-5" r="3.6" fill="#639856" />
                      <circle cx="2.5" cy="-5" r="3.6" fill="#74AD66" />
                      <circle cx="0" cy="-8" r="3.8" fill="#89C478" />
                    </g>
                  );
                }
                return (
                  <g key={`${pu}-${pv}`} transform={`translate(${px}, ${py})`}>
                    <ellipse cx="0" cy="-2.8" rx="4.6" ry="2.8" fill="#79AF69" />
                    <ellipse cx="0" cy="-4.2" rx="2.5" ry="1.6" fill="#A7C99E" />
                  </g>
                );
              }),
            )}
          </g>
        );
      })}

      {/* Stylized Water Reservoir at right */}
      <g>
        <polygon
          points={dPts([
            [86, 36, 17],
            [95, 36, 17],
            [95, 36, 2.2],
            [86, 36, 2.2],
          ])}
          fill="#4A7E96"
          stroke="#95C5DB"
          strokeOpacity="0.6"
          strokeWidth="0.9"
        />
        <polygon
          points={dPts([
            [95, 36, 17],
            [95, 16, 17],
            [95, 16, 2.2],
            [95, 36, 2.2],
          ])}
          fill="#376278"
        />
        <polygon
          points={dPts([
            [86, 16, 17],
            [95, 16, 17],
            [95, 36, 17],
            [86, 36, 17],
          ])}
          fill="#8CC0D8"
          fillOpacity="0.82"
        />
      </g>

      {/* Warm Compost Box at front-right */}
      <g>
        <polygon
          points={dPts([
            [85, 76, 9],
            [96, 76, 9],
            [96, 76, 2.2],
            [85, 76, 2.2],
          ])}
          fill="#8E6743"
        />
        <polygon
          points={dPts([
            [96, 76, 9],
            [96, 62, 9],
            [96, 62, 2.2],
            [96, 76, 2.2],
          ])}
          fill="#6C4E32"
        />
        <polygon
          points={dPts([
            [85, 62, 9],
            [96, 62, 9],
            [96, 76, 9],
            [85, 76, 9],
          ])}
          fill="#5C4128"
          stroke="#C79E73"
          strokeOpacity="0.45"
          strokeWidth="0.8"
        />
      </g>

      {/* Subtle floating sensor beacon */}
      {(() => {
        const [bx, by] = dIso(41, 70, 8);
        return (
          <g>
            <line x1={bx} y1={by} x2={bx} y2={by - 20} stroke="#F6F4EE" strokeWidth="1.6" strokeOpacity="0.8" />
            <circle cx={bx} cy={by - 22} r="4" fill="#A7C99E" />
            <circle cx={bx} cy={by - 22} r="9" fill="none" stroke="#A7C99E" strokeOpacity="0.45" strokeWidth="1.2" />
          </g>
        );
      })()}
    </svg>
  );
}

export default function Login({ onSuccess }: { onSuccess: (session: AuthSession) => void }) {
  const [email, setEmail] = useState('pengelola@cikole.id');
  const [password, setPassword] = useState('organiq2026');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-linen text-ink">
      {/* Left Full-Height Editorial Pine Showcase */}
      <section className="lg:col-span-7 bg-pine text-linen relative overflow-hidden p-7 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
        {/* Background subtle contours */}
        <svg
          viewBox="0 0 600 600"
          className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="520" cy="80" r="160" fill="none" stroke="#365942" strokeWidth="1.2" />
          <circle cx="520" cy="80" r="240" fill="none" stroke="#365942" strokeWidth="0.9" />
          <path d="M -40 520 Q 180 410 380 465 T 640 380" fill="none" stroke="#365942" strokeWidth="1.4" />
        </svg>

        {/* Top header */}
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <OrganiQMark className="w-10 h-10 shrink-0" />
            <div>
              <div className="font-serif text-xl font-medium leading-none tracking-tight">OrganiQ Vita</div>
              <div className="text-[11px] text-pine-muted mt-1 leading-none">Smart Organic Farming</div>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] text-linen/90">
            <MapPin className="w-3.5 h-3.5 text-[#A7C99E] shrink-0" />
            <span>Cikole, Lembang · ±1.250 mdpl</span>
          </div>
        </div>

        {/* Center 3D Isometric Farm Diorama */}
        <div className="relative my-2 lg:my-0">
          <HeroFarmDiorama />
        </div>

        {/* Bottom editorial headline & stats */}
        <div className="relative space-y-6">
          <div className="max-w-lg space-y-2.5">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-linen leading-[1.15] tracking-tight">
              Pantau kebun organik dalam satu pandangan.
            </h1>
            <p className="text-sm text-pine-muted leading-relaxed">
              Kesehatan tanah, risiko hama, kompos, dan kepatuhan SNI 6729 — berjalan ringan tanpa GPU.
            </p>
          </div>

          <div className="pt-5 border-t border-white/15 grid grid-cols-3 gap-4 max-w-md">
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-medium text-linen tabular-nums leading-none">8</div>
              <div className="text-[11px] text-pine-muted mt-1.5">Bedeng sayur</div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-medium text-linen tabular-nums leading-none">3</div>
              <div className="text-[11px] text-pine-muted mt-1.5">Bak kompos</div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-medium text-linen tabular-nums leading-none">
                334 <span className="font-mono text-xs text-pine-muted font-normal">KB</span>
              </div>
              <div className="text-[11px] text-pine-muted mt-1.5">Model AI lokal</div>
            </div>
          </div>
        </div>
      </section>

      {/* Right Clean Sign-In Panel */}
      <section className="lg:col-span-5 bg-linen flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm space-y-7">
          <div>
            <h2 className="font-serif text-3xl font-medium text-ink tracking-tight">
              Masuk ke OrganiQ Vita
            </h2>
            <p className="text-xs text-muted mt-1.5">
              Gunakan akun kebun atau pilih peran demo di bawah.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email">
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@cikole.id"
                className="py-2.5"
              />
            </Field>
            <Field label="Kata sandi">
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="py-2.5 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink transition"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            {error && (
              <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <Button type="submit" variant="primary" disabled={loading} className="w-full py-2.5 mt-1">
              {loading ? 'Memeriksa akun…' : 'Masuk'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Clean divider */}
          <div className="relative flex items-center gap-3">
            <div className="flex-1 h-px bg-line" />
            <span className="text-[11px] text-muted uppercase tracking-wider">atau masuk cepat</span>
            <div className="flex-1 h-px bg-line" />
          </div>

          {/* 1-click role cards */}
          <div className="space-y-2.5">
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
                className="w-full text-left rounded-xl border border-line bg-surface hover:border-pine/55 hover:bg-moss-soft/30 px-3.5 py-3 transition flex items-center justify-between gap-3 group disabled:opacity-50 shadow-card"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-sand text-pine font-serif text-sm font-semibold flex items-center justify-center shrink-0">
                    {acc.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink truncate">{acc.name}</div>
                    <div className="text-[11px] text-muted truncate">{acc.label}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted group-hover:text-pine group-hover:translate-x-0.5 transition shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
