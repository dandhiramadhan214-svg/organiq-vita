import React, { useState } from 'react';
import { Layers, Sprout } from 'lucide-react';
import { fmtNum } from '../format';
import type { Block } from '../types';

function iso(u: number, v: number, z = 0): [number, number] {
  const ox = 192;
  const oy = 48;
  const x = ox + (u - v) * 1.52;
  const y = oy + (u + v) * 0.76 - z * 1.32;
  return [x, y];
}

function pts(coords: [number, number, number][]): string {
  return coords
    .map(([u, v, z]) => {
      const [x, y] = iso(u, v, z);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function getSoilPalette(moisture: number) {
  if (moisture < 45) {
    return {
      top: '#C7A678',
      topDeep: '#B38E5D',
      frontL: '#BA9364',
      frontR: '#9E7A4F',
      label: 'Kering',
      chipBg: '#FBF1DF',
      chipText: '#9A5A0A',
    };
  }
  if (moisture > 80) {
    return {
      top: '#4F3E31',
      topDeep: '#3E3026',
      frontL: '#47382D',
      frontR: '#372B22',
      label: 'Terlalu basah',
      chipBg: '#E3EDF2',
      chipText: '#2A4E60',
    };
  }
  return {
    top: '#75563B',
    topDeep: '#61462E',
    frontL: '#6A4C32',
    frontR: '#553C27',
    label: 'Lembap ideal',
    chipBg: '#EAF1E6',
    chipText: '#3E6234',
  };
}

function PlantOnBed({ crop, u, v, rootMode }: { crop: string; u: number; v: number; rootMode: boolean }) {
  const [x, y] = iso(u, v, 0);
  const opacity = rootMode ? 0.55 : 1;

  if (crop === 'Tomat') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
        {/* wooden stake */}
        <line x1="2" y1="2" x2="2" y2="-30" stroke="#9C7B56" strokeWidth="2.4" strokeLinecap="round" />
        {/* foliage */}
        <circle cx="-5" cy="-12" r="7.5" fill="#3E6234" />
        <circle cx="5" cy="-14" r="7" fill="#4C7740" />
        <circle cx="0" cy="-21" r="6.8" fill="#5A8B4B" />
        {/* tomatoes */}
        <circle cx="-6" cy="-10" r="2.7" fill="#BC3F2B" />
        <circle cx="5" cy="-11" r="2.5" fill="#D4503B" />
        <circle cx="1" cy="-19" r="2.2" fill="#BC3F2B" />
      </g>
    );
  }
  if (crop === 'Cabai Rawit') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
        <line x1="0" y1="1" x2="0" y2="-16" stroke="#4C7740" strokeWidth="1.8" />
        <ellipse cx="-6" cy="-12" rx="7" ry="4.8" fill="#3E6234" />
        <ellipse cx="6" cy="-13" rx="6.5" ry="4.5" fill="#4C7740" />
        <ellipse cx="0" cy="-18" rx="6.2" ry="4.6" fill="#5B8C4D" />
        <path d="M-4 -10 Q-5 -5 -3 -4" stroke="#BC3F2B" strokeWidth="2.1" fill="none" strokeLinecap="round" />
        <path d="M4 -11 Q6 -6 3 -5" stroke="#D4503B" strokeWidth="1.9" fill="none" strokeLinecap="round" />
        <path d="M1 -16 Q3 -12 1 -11" stroke="#A8C47E" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (crop === 'Wortel') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
        <path d="M0 0 C-2 -8 -8 -14 -11 -16" stroke="#4C7740" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M0 0 C-1 -10 -3 -17 -4 -21" stroke="#5B8C4D" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M0 0 C2 -10 4 -16 5 -20" stroke="#3E6234" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M0 0 C4 -8 9 -13 11 -15" stroke="#6FA15F" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <ellipse cx="0" cy="-1" rx="3.4" ry="1.8" fill="#D97B29" />
      </g>
    );
  }
  if (crop === 'Brokoli') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
        <rect x="-2.2" y="-10" width="4.4" height="10" rx="1.5" fill="#89A874" />
        <circle cx="-5.5" cy="-12" r="5.5" fill="#2F5227" />
        <circle cx="5.5" cy="-12" r="5.5" fill="#3E6234" />
        <circle cx="0" cy="-16.5" r="6" fill="#4C7740" />
        <circle cx="-2" cy="-18" r="2.2" fill="#639154" />
      </g>
    );
  }
  // Leafy rosettes: Selada, Pakcoy, Bayam, Kangkung
  const outer = crop === 'Pakcoy' ? '#3E6234' : crop === 'Bayam' ? '#436B36' : '#4C7A3D';
  const inner = crop === 'Selada' ? '#8EC172' : '#73A65B';
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
      <ellipse cx="-5.5" cy="-4" rx="6.5" ry="3.8" transform="rotate(-18 -5.5 -4)" fill={outer} />
      <ellipse cx="5.5" cy="-4" rx="6.5" ry="3.8" transform="rotate(18 5.5 -4)" fill={outer} />
      <ellipse cx="0" cy="-7.5" rx="6.5" ry="4.5" fill="#5D8F4C" />
      <ellipse cx="0" cy="-8.5" rx="3.6" ry="2.6" fill={inner} />
    </g>
  );
}

const PLANT_SPOTS: [number, number][] = [
  [22, 20],
  [50, 20],
  [78, 20],
  [22, 48],
  [50, 48],
  [78, 48],
];

export function Block3DPreview({ block }: { block: Block }) {
  const [rootMode, setRootMode] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const soil = getSoilPalette(block.soil_moisture);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.max(-5, Math.min(5, -py * 10)),
      ry: Math.max(-5, Math.min(5, px * 10)),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  // Sensor probe corner coordinate
  const [sx, sy] = iso(88, 61, 0);
  const [sxBot, syBot] = iso(88, 61, -24);

  return (
    <div className="rounded-xl border border-line bg-linen/75 overflow-hidden">
      {/* Compact top control bar */}
      <div className="px-3.5 pt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <span
            className="px-2 py-0.5 rounded-md font-medium"
            style={{ backgroundColor: soil.chipBg, color: soil.chipText }}
          >
            Air {fmtNum(block.soil_moisture, 0)}% · {soil.label}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-surface border border-line text-ink">
            pH {fmtNum(block.ph, 1)}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-surface border border-line text-ink">
            {fmtNum(block.soil_temp, 0)} °C
          </span>
          {block.pest_risk === 'Tinggi' && (
            <span className="px-2 py-0.5 rounded-md bg-brick-soft border border-brick/25 text-brick font-sans font-medium">
              Rawan {block.pest_threat}
            </span>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg bg-sand/80 p-0.5 border border-line text-[11px]">
          <button
            type="button"
            onClick={() => setRootMode(false)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium transition ${
              !rootMode ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <Sprout className="w-3 h-3" /> Utuh
          </button>
          <button
            type="button"
            onClick={() => setRootMode(true)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium transition ${
              rootMode ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <Layers className="w-3 h-3" /> Penampang
          </button>
        </div>
      </div>

      {/* Interactive tilted 3D cutaway SVG */}
      <div
        className="px-2 pb-1 pt-1"
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
      >
        <div
          style={{
            transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: 'transform 180ms ease-out',
          }}
        >
          <svg
            viewBox="0 0 420 250"
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Tampilan 3D isometrik bedeng ${block.code} ${block.crop}`}
          >
            <defs>
              <linearGradient id={`top-soil-${block.code}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={soil.top} />
                <stop offset="100%" stopColor={soil.topDeep} />
              </linearGradient>
              <pattern
                id={`pest-3d-${block.code}`}
                width="9"
                height="9"
                patternTransform="rotate(40 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="9" stroke="#BC3F2B" strokeOpacity="0.24" strokeWidth="2" />
              </pattern>
            </defs>

            {/* Ground soft shadow */}
            <polygon
              points={pts([
                [6, 12, -45],
                [108, 12, -45],
                [108, 82, -45],
                [6, 82, -45],
              ])}
              fill="#1C1B18"
              fillOpacity="0.08"
            />

            {/* Layer 3: Drainage gravel (bottom) */}
            <polygon
              points={pts([
                [0, 72, -32],
                [100, 72, -32],
                [100, 72, -42],
                [0, 72, -42],
              ])}
              fill="#847565"
            />
            <polygon
              points={pts([
                [100, 72, -32],
                [100, 0, -32],
                [100, 0, -42],
                [100, 72, -42],
              ])}
              fill="#6D6052"
            />

            {/* Layer 2: Subsoil */}
            <polygon
              points={pts([
                [0, 72, -18],
                [100, 72, -18],
                [100, 72, -32],
                [0, 72, -32],
              ])}
              fill="#9E7E5F"
            />
            <polygon
              points={pts([
                [100, 72, -18],
                [100, 0, -18],
                [100, 0, -32],
                [100, 72, -32],
              ])}
              fill="#876A4F"
            />

            {/* Layer 1: Topsoil cutaway */}
            <polygon
              points={pts([
                [0, 72, 0],
                [100, 72, 0],
                [100, 72, -18],
                [0, 72, -18],
              ])}
              fill={soil.frontL}
            />
            <polygon
              points={pts([
                [100, 72, 0],
                [100, 0, 0],
                [100, 0, -18],
                [100, 72, -18],
              ])}
              fill={soil.frontR}
            />

            {/* Dynamic soil cracks if dry / sheen if saturated */}
            {block.soil_moisture < 45 && (
              <g stroke="#6E4E2E" strokeOpacity="0.45" strokeWidth="1" fill="none">
                {[18, 46, 74].map((u) => {
                  const [x1, y1] = iso(u, 72, -1);
                  const [x2, y2] = iso(u + 3, 72, -12);
                  return <path key={u} d={`M${x1},${y1} L${x2 - 2},${y2 - 4} L${x2},${y2}`} />;
                })}
              </g>
            )}
            {block.soil_moisture > 80 && (
              <g stroke="#A8C8D8" strokeOpacity="0.4" strokeWidth="1.2" fill="none">
                {[20, 52, 82].map((u) => {
                  const [x1, y1] = iso(u - 6, 72, -11);
                  const [x2, y2] = iso(u + 6, 72, -11);
                  return <path key={u} d={`M${x1},${y1} Q${(x1 + x2) / 2},${y1 - 2} ${x2},${y2}`} />;
                })}
              </g>
            )}

            {/* Embedded orange carrots inside cutaway when crop === Wortel */}
            {block.crop === 'Wortel' && (
              <g>
                {[22, 50, 78].map((u) => {
                  const [tx, ty] = iso(u, 72, -1);
                  const [bx, by] = iso(u, 72, -15);
                  return (
                    <polygon
                      key={u}
                      points={`${tx - 4},${ty} ${tx + 4},${ty} ${bx},${by}`}
                      fill="#E07D26"
                      fillOpacity={rootMode ? 1 : 0.85}
                    />
                  );
                })}
              </g>
            )}

            {/* Subtle pale root tendrils descending into subsoil */}
            <g
              stroke="#E6D8C0"
              strokeOpacity={rootMode ? 0.92 : 0.42}
              strokeWidth={rootMode ? 1.4 : 1}
              fill="none"
              strokeLinecap="round"
            >
              {[18, 38, 56, 72].map((u) => {
                const [x0, y0] = iso(u, 72, -2);
                const [x1, y1] = iso(u - 2, 72, -14);
                const [x2, y2] = iso(u + 3, 72, rootMode ? -27 : -21);
                return (
                  <g key={u}>
                    <path d={`M${x0},${y0} Q${x1},${y1} ${x2},${y2}`} />
                    <path d={`M${x1},${y1} L${x1 - 5},${y1 + 6}`} />
                  </g>
                );
              })}
            </g>

            {/* Drainage pebbles texture */}
            <g fill="#B3A798" fillOpacity="0.6">
              {[12, 26, 42, 58, 72, 88].map((u) => {
                const [px, py] = iso(u, 72, -37);
                return <ellipse key={u} cx={px} cy={py} rx="3.5" ry="1.8" />;
              })}
              {[14, 34, 54].map((v) => {
                const [px, py] = iso(100, v, -37);
                return <ellipse key={v} cx={px} cy={py} rx="3.2" ry="1.7" />;
              })}
            </g>

            {/* Wooden raised-bed rim (back-left & back-right + front bevel) */}
            <polygon
              points={pts([
                [-3, -3, 3.5],
                [103, -3, 3.5],
                [103, 75, 3.5],
                [-3, 75, 3.5],
              ])}
              fill="#B38C60"
              stroke="#8C6B46"
              strokeWidth="0.9"
            />
            <polygon
              points={pts([
                [-3, 75, 3.5],
                [103, 75, 3.5],
                [103, 75, -1],
                [-3, 75, -1],
              ])}
              fill="#9C7850"
            />
            <polygon
              points={pts([
                [103, 75, 3.5],
                [103, -3, 3.5],
                [103, -3, -1],
                [103, 75, -1],
              ])}
              fill="#84623F"
            />

            {/* Top soil surface */}
            <polygon
              points={pts([
                [0, 0, 0.5],
                [100, 0, 0.5],
                [100, 72, 0.5],
                [0, 72, 0.5],
              ])}
              fill={`url(#top-soil-${block.code})`}
              fillOpacity={rootMode ? 0.48 : 1}
            />

            {/* Soil furrow ridges on top surface */}
            <g stroke="#2C1D11" strokeOpacity={rootMode ? 0.1 : 0.2} strokeWidth="2">
              {[20, 48].map((v) => {
                const [x1, y1] = iso(6, v, 0.6);
                const [x2, y2] = iso(94, v, 0.6);
                return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round" />;
              })}
            </g>

            {/* High pest risk diagonal hatch overlay */}
            {block.pest_risk === 'Tinggi' && (
              <polygon
                points={pts([
                  [0, 0, 0.8],
                  [100, 0, 0.8],
                  [100, 72, 0.8],
                  [0, 72, 0.8],
                ])}
                fill={`url(#pest-3d-${block.code})`}
              />
            )}

            {/* Crops drawn back-to-front */}
            {PLANT_SPOTS.map(([u, v], idx) => (
              <PlantOnBed key={idx} crop={block.crop} u={u} v={v} rootMode={rootMode} />
            ))}

            {/* 3D Soil Probe Sensor at front-right corner */}
            <g>
              {/* Metallic probe inside soil */}
              <line
                x1={sx}
                y1={sy}
                x2={sxBot}
                y2={syBot}
                stroke="#CFD6D9"
                strokeWidth="2.4"
                strokeOpacity={rootMode ? 0.95 : 0.6}
                strokeDasharray={rootMode ? undefined : '3 2'}
              />
              {/* Probe housing above bed */}
              <line x1={sx} y1={sy} x2={sx} y2={sy - 18} stroke="#2E3631" strokeWidth="3" strokeLinecap="round" />
              <rect x={sx - 6} y={sy - 26} width="12" height="10" rx="2.5" fill="#1D3525" stroke="#F6F4EE" strokeWidth="1" />
              <circle cx={sx} cy={sy - 21} r="2.2" fill={block.is_anomaly ? '#BC3F2B' : '#7BC46E'} />
              {block.is_anomaly && (
                <>
                  <circle cx={sx} cy={sy - 21} r="6" fill="none" stroke="#BC3F2B" strokeWidth="1.2" opacity="0.7" />
                  <text
                    x={sx + 10}
                    y={sy - 18}
                    fill="#BC3F2B"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    !
                  </text>
                </>
              )}
            </g>

            {/* Layer labels visible in Penampang (Root Cross-Section) mode */}
            {rootMode && (
              <g fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#5C564D">
                {(() => {
                  const [x1, y1] = iso(104, 18, -9);
                  const [x2, y2] = iso(104, 18, -25);
                  const [x3, y3] = iso(104, 18, -37);
                  return (
                    <>
                      <text x={x1 + 3} y={y1 + 3}>Topsoil 0–20 cm</text>
                      <text x={x2 + 3} y={y2 + 3}>Subsoil & akar</text>
                      <text x={x3 + 3} y={y3 + 3}>Drainase kerikil</text>
                    </>
                  );
                })()}
              </g>
            )}
          </svg>
        </div>
      </div>

      <div className="px-3.5 pb-2.5 text-[11px] text-muted flex items-center justify-between gap-2">
        <span>Penampang 3D isometrik · gerakkan kursor untuk memiringkan</span>
        <span className="font-mono text-ink/75">{fmtNum(block.area_m2)} m²</span>
      </div>
    </div>
  );
}
