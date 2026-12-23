import React, { useState } from 'react';
import { Box, Map } from 'lucide-react';
import type { Block, CompostPile } from '../types';

function worstStatus(b: Block): 'good' | 'warn' | 'bad' {
  if (b.soil_status === 'Kritis' || b.pest_risk === 'Tinggi' || b.is_anomaly) return 'bad';
  if (b.soil_status === 'Perlu perhatian' || b.pest_risk === 'Sedang') return 'warn';
  return 'good';
}

const BED_STYLES = {
  good: { fill: '#EAF1E6', stroke: '#3E6234', bar: '#3E6234', top3d: '#DCEAD4', sideL: '#8E6D4B', sideR: '#725539' },
  warn: { fill: '#FBF1DF', stroke: '#B4690E', bar: '#B4690E', top3d: '#F6E7C9', sideL: '#9B754B', sideR: '#7E5D3B' },
  bad: { fill: '#FCEBE8', stroke: '#BC3F2B', bar: '#BC3F2B', top3d: '#F8DDD8', sideL: '#9B6550', sideR: '#7C4F3E' },
};

// ---------------- 2D Helpers ----------------
function CropGlyph({ crop, x, y }: { crop: string; x: number; y: number }) {
  if (crop === 'Tomat') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <circle cx="8" cy="9" r="5.5" fill="#BC3F2B" fillOpacity="0.82" />
        <path d="M8 3.2 C6.5 1.8 5 2 4.5 3.6 M8 3.2 C9.5 1.8 11 2 11.5 3.6 M8 3.2 L8 1" stroke="#3E6234" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (crop === 'Cabai Rawit') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <path d="M5 13 C5 8 8 4 11 3.5 C11.5 7 9.5 12 5 13 Z" fill="#BC3F2B" fillOpacity="0.85" />
        <path d="M10.5 3.6 C11 2 12.2 1.8 13 2.5" stroke="#3E6234" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (crop === 'Wortel') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <path d="M5 6 L11 6 L8 14.5 Z" fill="#C4701E" fillOpacity="0.88" />
        <path d="M8 6 L6 2.5 M8 6 L8 2 M8 6 L10 2.5" stroke="#3E6234" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    );
  }
  if (crop === 'Brokoli') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x="6.5" y="9" width="3" height="5" rx="1" fill="#7A946C" />
        <circle cx="5.5" cy="7.5" r="3" fill="#3E6234" fillOpacity="0.85" />
        <circle cx="10.5" cy="7.5" r="3" fill="#3E6234" fillOpacity="0.85" />
        <circle cx="8" cy="5.5" r="3.2" fill="#3E6234" fillOpacity="0.92" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x}, ${y})`}>
      <path d="M8 14 C3 12 2.5 6.5 8 2.5 C13.5 6.5 13 12 8 14 Z" fill="#3E6234" fillOpacity="0.78" />
      <path d="M8 14 L8 5.2" stroke="#EAF1E6" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

// ---------------- 3D Isometric Helpers ----------------
function iso(u: number, v: number, z = 0): [number, number] {
  const ox = 290;
  const oy = 68;
  return [ox + (u - v) * 2.55, oy + (u + v) * 1.28 - z * 1.65];
}

function pts(coords: [number, number, number][]): string {
  return coords
    .map(([u, v, z]) => {
      const [x, y] = iso(u, v, z);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function TinyPlant3D({ crop, x, y }: { crop: string; x: number; y: number }) {
  if (crop === 'Tomat') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
        <circle cx="0" cy="-4.5" r="3.8" fill="#3E6234" />
        <circle cx="1.8" cy="-4" r="1.4" fill="#BC3F2B" />
        <circle cx="-1.5" cy="-5.8" r="1.2" fill="#D4503B" />
      </g>
    );
  }
  if (crop === 'Cabai Rawit') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
        <ellipse cx="0" cy="-4" rx="3.4" ry="2.6" fill="#3E6234" />
        <circle cx="1.2" cy="-3.4" r="1.1" fill="#BC3F2B" />
      </g>
    );
  }
  if (crop === 'Wortel') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
        <path d="M0 0 L-2.5 -5 M0 0 L0 -6 M0 0 L2.5 -5" stroke="#4C7740" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="0" cy="0" rx="1.8" ry="1" fill="#D97B29" />
      </g>
    );
  }
  if (crop === 'Brokoli') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
        <circle cx="-1.6" cy="-4" r="2.6" fill="#2F5227" />
        <circle cx="1.6" cy="-4" r="2.6" fill="#3E6234" />
        <circle cx="0" cy="-6" r="2.5" fill="#4C7740" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
      <ellipse cx="0" cy="-2.2" rx="3.4" ry="2" fill="#4C7A3D" />
      <ellipse cx="0" cy="-3.2" rx="1.8" ry="1.1" fill="#7EB468" />
    </g>
  );
}

const ISO_SLOTS: { row: 'A' | 'B'; u0: number; u1: number; v0: number; v1: number }[] = [
  { row: 'A', u0: 6, u1: 26, v0: 8, v1: 34 },
  { row: 'A', u0: 30, u1: 50, v0: 8, v1: 34 },
  { row: 'A', u0: 54, u1: 74, v0: 8, v1: 34 },
  { row: 'A', u0: 78, u1: 98, v0: 8, v1: 34 },
  { row: 'B', u0: 6, u1: 26, v0: 49, v1: 75 },
  { row: 'B', u0: 30, u1: 50, v0: 49, v1: 75 },
  { row: 'B', u0: 54, u1: 74, v0: 49, v1: 75 },
  { row: 'B', u0: 78, u1: 98, v0: 49, v1: 75 },
];

const SX = 5.25;
const SY = 5.2;

export function FarmMap({
  blocks,
  piles,
  selectedCode,
  onSelectBlock,
}: {
  blocks: Block[];
  piles: CompostPile[];
  selectedCode: string | null;
  onSelectBlock: (block: Block) => void;
}) {
  const [view, setView] = useState<'3d' | '2d'>('3d');

  const mapped = blocks.filter(
    (b) => b.map_x !== null && b.map_y !== null && b.map_w !== null && b.map_h !== null,
  );
  const unmapped = blocks.filter(
    (b) => b.map_x === null || b.map_y === null || b.map_w === null || b.map_h === null,
  );

  // Pair blocks with isometric slots by code (A1-A4, B1-B4) or index fallback
  const byCode: Record<string, Block> = {};
  for (const b of mapped) byCode[b.code] = b;
  const isoOrder = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'];
  const isoBeds = ISO_SLOTS.map((slot, i) => ({
    slot,
    block: byCode[isoOrder[i]] ?? mapped[i] ?? null,
  })).filter((x): x is { slot: (typeof ISO_SLOTS)[number]; block: Block } => x.block !== null);

  const rowA = isoBeds.filter((x) => x.slot.row === 'A');
  const rowB = isoBeds.filter((x) => x.slot.row === 'B');

  return (
    <div className="space-y-3">
      {/* Compact 3D / 2D Toggle */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted">
          {view === '3d' ? 'Tampilan 3D isometrik — klik bedeng untuk inspeksi' : 'Tampilan denah atas 2D'}
        </span>
        <div className="inline-flex items-center rounded-lg bg-sand/80 p-0.5 border border-line text-xs">
          <button
            type="button"
            onClick={() => setView('3d')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition ${
              view === '3d' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <Box className="w-3.5 h-3.5" /> 3D
          </button>
          <button
            type="button"
            onClick={() => setView('2d')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition ${
              view === '2d' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <Map className="w-3.5 h-3.5" /> 2D
          </button>
        </div>
      </div>

      {view === '3d' ? (
        <div className="rounded-xl border border-line bg-linen/75 p-1 sm:p-2 overflow-hidden">
          <svg
            viewBox="0 0 680 400"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Diorama 3D isometrik Kebun Organik Cikole"
          >
            <defs>
              <pattern
                id="iso-pest-hatch"
                width="8"
                height="8"
                patternTransform="rotate(42 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="8" stroke="#BC3F2B" strokeOpacity="0.28" strokeWidth="2" />
              </pattern>
            </defs>

            {/* Drop shadow under slab */}
            <polygon
              points={pts([
                [2, 2, -16],
                [122, 2, -16],
                [122, 98, -16],
                [2, 98, -16],
              ])}
              fill="#1C1B18"
              fillOpacity="0.08"
            />

            {/* Base 3D Earth Slab */}
            <polygon
              points={pts([
                [0, 96, 0],
                [120, 96, 0],
                [120, 96, -13],
                [0, 96, -13],
              ])}
              fill="#C7B89E"
            />
            <polygon
              points={pts([
                [120, 96, 0],
                [120, 0, 0],
                [120, 0, -13],
                [120, 96, -13],
              ])}
              fill="#A9987E"
            />
            <polygon
              points={pts([
                [0, 0, 0],
                [120, 0, 0],
                [120, 96, 0],
                [0, 96, 0],
              ])}
              fill="#EDE8DC"
              stroke="#D5CEBF"
              strokeWidth="1"
            />

            {/* Subtle compass */}
            <g transform="translate(612, 34)">
              <circle cx="13" cy="13" r="12" fill="#FFFFFF" stroke="#D5CFC0" strokeWidth="1" />
              <path d="M13 5 L16 12 L13 10.2 L10 12 Z" fill="#1D3525" />
              <text x="13" y="21" textAnchor="middle" fill="#68645D" fontSize="7" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                U
              </text>
            </g>

            {/* Gravel Farm Path */}
            <polygon
              points={pts([
                [4, 38, 0.4],
                [116, 38, 0.4],
                [116, 45, 0.4],
                [4, 45, 0.4],
              ])}
              fill="#DED7C8"
              stroke="#CFC7B6"
              strokeWidth="0.7"
            />

            {/* 1. ZONA A BEDS */}
            {rowA.map(({ slot, block }) => {
              const st = worstStatus(block);
              const pal = BED_STYLES[st];
              const isSelected = selectedCode === block.code;
              const h = isSelected ? 8 : 5;
              const [cx, cy] = iso((slot.u0 + slot.u1) / 2, (slot.v0 + slot.v1) / 2, h);
              const [ax, ay] = iso(slot.u1 - 3, slot.v0 + 4, h + 6);
              return (
                <g
                  key={block.id}
                  onClick={() => onSelectBlock(block)}
                  className="cursor-pointer"
                  style={{
                    transform: isSelected ? 'translateY(-6px)' : 'translateY(0px)',
                    transition: 'transform 180ms ease-out',
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectBlock(block);
                  }}
                >
                  {/* Contact shadow */}
                  <polygon
                    points={pts([
                      [slot.u0 + 1, slot.v0 + 1, 0],
                      [slot.u1 + 2, slot.v0 + 1, 0],
                      [slot.u1 + 2, slot.v1 + 2, 0],
                      [slot.u0 + 1, slot.v1 + 2, 0],
                    ])}
                    fill="#1C1B18"
                    fillOpacity={isSelected ? 0.16 : 0.08}
                  />
                  {/* Left front wall */}
                  <polygon
                    points={pts([
                      [slot.u0, slot.v1, h],
                      [slot.u1, slot.v1, h],
                      [slot.u1, slot.v1, 0],
                      [slot.u0, slot.v1, 0],
                    ])}
                    fill={pal.sideL}
                  />
                  {/* Right front wall */}
                  <polygon
                    points={pts([
                      [slot.u1, slot.v1, h],
                      [slot.u1, slot.v0, h],
                      [slot.u1, slot.v0, 0],
                      [slot.u1, slot.v1, 0],
                    ])}
                    fill={pal.sideR}
                  />
                  {/* Top bed face */}
                  <polygon
                    points={pts([
                      [slot.u0, slot.v0, h],
                      [slot.u1, slot.v0, h],
                      [slot.u1, slot.v1, h],
                      [slot.u0, slot.v1, h],
                    ])}
                    fill={pal.top3d}
                    stroke={isSelected ? '#1D3525' : pal.stroke}
                    strokeWidth={isSelected ? 2.1 : 1}
                  />
                  {block.pest_risk === 'Tinggi' && (
                    <polygon
                      points={pts([
                        [slot.u0, slot.v0, h + 0.1],
                        [slot.u1, slot.v0, h + 0.1],
                        [slot.u1, slot.v1, h + 0.1],
                        [slot.u0, slot.v1, h + 0.1],
                      ])}
                      fill="url(#iso-pest-hatch)"
                    />
                  )}
                  {/* Mini 3D plants in 2 rows */}
                  {[slot.v0 + 8, slot.v0 + 18].map((pv) =>
                    [slot.u0 + 6, slot.u0 + 14].map((pu) => {
                      const [px, py] = iso(pu, pv, h + 0.2);
                      return <TinyPlant3D key={`${pu}-${pv}`} crop={block.crop} x={px} y={py} />;
                    }),
                  )}
                  {/* Crisp floating label */}
                  <rect x={cx - 34} y={cy - 28} width="68" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.93" stroke={isSelected ? '#1D3525' : '#DBD5C6'} strokeWidth="0.9" />
                  <text x={cx} y={cy - 17} textAnchor="middle" fill="#1C1B18" fontSize="8.8" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                    {block.code} · {block.soil_moisture.toFixed(0)}%
                  </text>
                  {block.is_anomaly && (
                    <g>
                      <circle cx={ax} cy={ay} r="7.5" fill="#BC3F2B" stroke="#FFFFFF" strokeWidth="1.4" />
                      <text x={ax} y={ay + 3.2} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                        !
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 2. 3D WATER TANK (Tandon Air) */}
            <g>
              <polygon
                points={pts([
                  [104, 30, 20],
                  [115, 30, 20],
                  [115, 30, 0],
                  [104, 30, 0],
                ])}
                fill="#C7DCE6"
                stroke="#5A8396"
                strokeWidth="0.8"
              />
              <polygon
                points={pts([
                  [115, 30, 20],
                  [115, 10, 20],
                  [115, 10, 0],
                  [115, 30, 0],
                ])}
                fill="#A8C6D6"
                stroke="#5A8396"
                strokeWidth="0.8"
              />
              {/* Translucent water column 78% */}
              <polygon
                points={pts([
                  [104.5, 29.5, 15.5],
                  [114.5, 29.5, 15.5],
                  [114.5, 29.5, 0.5],
                  [104.5, 29.5, 0.5],
                ])}
                fill="#5E95B0"
                fillOpacity="0.65"
              />
              <polygon
                points={pts([
                  [114.5, 29.5, 15.5],
                  [114.5, 10.5, 15.5],
                  [114.5, 10.5, 0.5],
                  [114.5, 29.5, 0.5],
                ])}
                fill="#487B94"
                fillOpacity="0.6"
              />
              <polygon
                points={pts([
                  [104, 10, 20],
                  [115, 10, 20],
                  [115, 30, 20],
                  [104, 30, 20],
                ])}
                fill="#E3EDF2"
                stroke="#5A8396"
                strokeWidth="0.9"
              />
              {(() => {
                const [tx, ty] = iso(109.5, 20, 22);
                return (
                  <text x={tx} y={ty - 4} textAnchor="middle" fill="#2A4E60" fontSize="8.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                    Air 78%
                  </text>
                );
              })()}
            </g>

            {/* 3. ZONA B BEDS */}
            {rowB.map(({ slot, block }) => {
              const st = worstStatus(block);
              const pal = BED_STYLES[st];
              const isSelected = selectedCode === block.code;
              const h = isSelected ? 8 : 5;
              const [cx, cy] = iso((slot.u0 + slot.u1) / 2, (slot.v0 + slot.v1) / 2, h);
              const [ax, ay] = iso(slot.u1 - 3, slot.v0 + 4, h + 6);
              return (
                <g
                  key={block.id}
                  onClick={() => onSelectBlock(block)}
                  className="cursor-pointer"
                  style={{
                    transform: isSelected ? 'translateY(-6px)' : 'translateY(0px)',
                    transition: 'transform 180ms ease-out',
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectBlock(block);
                  }}
                >
                  <polygon
                    points={pts([
                      [slot.u0 + 1, slot.v0 + 1, 0],
                      [slot.u1 + 2, slot.v0 + 1, 0],
                      [slot.u1 + 2, slot.v1 + 2, 0],
                      [slot.u0 + 1, slot.v1 + 2, 0],
                    ])}
                    fill="#1C1B18"
                    fillOpacity={isSelected ? 0.16 : 0.08}
                  />
                  <polygon
                    points={pts([
                      [slot.u0, slot.v1, h],
                      [slot.u1, slot.v1, h],
                      [slot.u1, slot.v1, 0],
                      [slot.u0, slot.v1, 0],
                    ])}
                    fill={pal.sideL}
                  />
                  <polygon
                    points={pts([
                      [slot.u1, slot.v1, h],
                      [slot.u1, slot.v0, h],
                      [slot.u1, slot.v0, 0],
                      [slot.u1, slot.v1, 0],
                    ])}
                    fill={pal.sideR}
                  />
                  <polygon
                    points={pts([
                      [slot.u0, slot.v0, h],
                      [slot.u1, slot.v0, h],
                      [slot.u1, slot.v1, h],
                      [slot.u0, slot.v1, h],
                    ])}
                    fill={pal.top3d}
                    stroke={isSelected ? '#1D3525' : pal.stroke}
                    strokeWidth={isSelected ? 2.1 : 1}
                  />
                  {block.pest_risk === 'Tinggi' && (
                    <polygon
                      points={pts([
                        [slot.u0, slot.v0, h + 0.1],
                        [slot.u1, slot.v0, h + 0.1],
                        [slot.u1, slot.v1, h + 0.1],
                        [slot.u0, slot.v1, h + 0.1],
                      ])}
                      fill="url(#iso-pest-hatch)"
                    />
                  )}
                  {[slot.v0 + 8, slot.v0 + 18].map((pv) =>
                    [slot.u0 + 6, slot.u0 + 14].map((pu) => {
                      const [px, py] = iso(pu, pv, h + 0.2);
                      return <TinyPlant3D key={`${pu}-${pv}`} crop={block.crop} x={px} y={py} />;
                    }),
                  )}
                  <rect x={cx - 34} y={cy - 28} width="68" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.93" stroke={isSelected ? '#1D3525' : '#DBD5C6'} strokeWidth="0.9" />
                  <text x={cx} y={cy - 17} textAnchor="middle" fill="#1C1B18" fontSize="8.8" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                    {block.code} · {block.soil_moisture.toFixed(0)}%
                  </text>
                  {block.is_anomaly && (
                    <g>
                      <circle cx={ax} cy={ay} r="7.5" fill="#BC3F2B" stroke="#FFFFFF" strokeWidth="1.4" />
                      <text x={ax} y={ay + 3.2} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                        !
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 4. 3D COMPOST BINS (K1-K3) */}
            {piles.slice(0, 3).map((p, idx) => {
              const u0 = 8 + idx * 18;
              const u1 = u0 + 14;
              const v0 = 80;
              const v1 = 91;
              const isReady = p.stage === 'Siap pakai';
              const isHot = p.core_temp >= 50;
              const [lx, ly] = iso((u0 + u1) / 2, (v0 + v1) / 2, 10);
              return (
                <g key={p.id}>
                  <polygon
                    points={pts([
                      [u0, v1, 7],
                      [u1, v1, 7],
                      [u1, v1, 0],
                      [u0, v1, 0],
                    ])}
                    fill="#9A7650"
                  />
                  <polygon
                    points={pts([
                      [u1, v1, 7],
                      [u1, v0, 7],
                      [u1, v0, 0],
                      [u1, v1, 0],
                    ])}
                    fill="#7A5A39"
                  />
                  <polygon
                    points={pts([
                      [u0, v0, 7],
                      [u1, v0, 7],
                      [u1, v1, 7],
                      [u0, v1, 7],
                    ])}
                    fill={isReady ? '#3E6234' : '#5E4229'}
                    stroke={isReady ? '#2E4C26' : '#4A3420'}
                    strokeWidth="0.9"
                  />
                  {isHot && (
                    <g stroke="#D97B29" strokeOpacity="0.65" strokeWidth="1.2" fill="none" strokeLinecap="round">
                      <path d={`M${lx - 4},${ly - 3} Q${lx - 6},${ly - 8} ${lx - 3},${ly - 12}`} />
                      <path d={`M${lx + 3},${ly - 2} Q${lx + 1},${ly - 7} ${lx + 4},${ly - 11}`} />
                    </g>
                  )}
                  <text x={lx} y={ly + 11} textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                    {p.code} {p.core_temp.toFixed(0)}°
                  </text>
                </g>
              );
            })}

            {/* 5. 3D GREENHOUSE / GUDANG */}
            <g>
              <polygon
                points={pts([
                  [74, 91, 10],
                  [114, 91, 10],
                  [114, 91, 0],
                  [74, 91, 0],
                ])}
                fill="#FFFFFF"
                stroke="#C5BEB0"
                strokeWidth="0.9"
              />
              <polygon
                points={pts([
                  [114, 91, 10],
                  [114, 78, 10],
                  [114, 78, 0],
                  [114, 91, 0],
                ])}
                fill="#E8E3D7"
                stroke="#C5BEB0"
                strokeWidth="0.9"
              />
              {/* Pitched gable roof */}
              <polygon
                points={pts([
                  [73, 92, 10],
                  [115, 92, 10],
                  [115, 84.5, 17],
                  [73, 84.5, 17],
                ])}
                fill="#F0ECE2"
                stroke="#BDB6A7"
                strokeWidth="0.9"
              />
              <polygon
                points={pts([
                  [73, 77, 10],
                  [115, 77, 10],
                  [115, 84.5, 17],
                  [73, 84.5, 17],
                ])}
                fill="#DFD9CB"
                stroke="#BDB6A7"
                strokeWidth="0.9"
              />
              <polygon
                points={pts([
                  [114, 91, 10],
                  [114, 78, 10],
                  [114, 84.5, 16.5],
                ])}
                fill="#EAE4D8"
                stroke="#BDB6A7"
                strokeWidth="0.8"
              />
              {(() => {
                const [gx, gy] = iso(94, 85, 18);
                return (
                  <text x={gx} y={gy + 2} textAnchor="middle" fill="#4E4A43" fontSize="8.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                    Gudang
                  </text>
                );
              })()}
            </g>
          </svg>
        </div>
      ) : (
        <div className="rounded-lg border border-line bg-linen/70 p-2 sm:p-3 overflow-hidden">
          <svg
            viewBox="0 0 640 384"
            className="w-full h-auto block"
            role="img"
            aria-label="Denah interaktif Kebun Organik Cikole"
          >
            <defs>
              <pattern id="soil-furrows" width="12" height="10" patternUnits="userSpaceOnUse">
                <line x1="0" y1="5" x2="12" y2="5" stroke="#1C1B18" strokeOpacity="0.06" strokeWidth="1" />
              </pattern>
              <pattern
                id="pest-hatch-lg"
                width="10"
                height="10"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="10" stroke="#BC3F2B" strokeOpacity="0.22" strokeWidth="2.5" />
              </pattern>
              <pattern id="water-ripples" width="16" height="8" patternUnits="userSpaceOnUse">
                <path d="M0 4 Q4 2 8 4 T16 4" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1" />
              </pattern>
            </defs>

            <rect x="6" y="6" width="628" height="372" rx="10" fill="#F2EFE7" stroke="#DBD5C6" strokeWidth="1.2" />
            <path d="M 10 350 Q 180 315 360 335 T 630 300" fill="none" stroke="#DED8C8" strokeWidth="1" strokeDasharray="4 4" />
            <path d="M 10 25 Q 200 4 410 18 T 630 12" fill="none" stroke="#DED8C8" strokeWidth="1" />

            <g transform="translate(596, 20)">
              <circle cx="12" cy="12" r="11" fill="#FFFFFF" stroke="#D5CFC0" strokeWidth="1" />
              <path d="M12 4.5 L14.8 11 L12 9.5 L9.2 11 Z" fill="#1D3525" />
              <text x="12" y="19.5" textAnchor="middle" fill="#68645D" fontSize="7" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                U
              </text>
            </g>

            <text x="14" y="100" textAnchor="middle" fill="#68645D" fontSize="9" fontWeight="600" fontFamily="IBM Plex Mono, monospace" transform="rotate(-90 14 100)">
              ZONA A
            </text>
            <text x="14" y="256" textAnchor="middle" fill="#68645D" fontSize="9" fontWeight="600" fontFamily="IBM Plex Mono, monospace" transform="rotate(-90 14 256)">
              ZONA B
            </text>

            <rect x="28" y={31 * SY} width="596" height={6 * SY} rx="5" fill="#E4DFD2" stroke="#D5CFC0" strokeWidth="1" />
            <line x1="44" y1={34 * SY} x2="608" y2={34 * SY} stroke="#C7C0B0" strokeWidth="1.2" strokeDasharray="8 6" />
            <rect x="275" y={32.1 * SY} width="90" height="20" rx="4" fill="#F2EFE7" />
            <text x="320" y={34 * SY + 3.5} textAnchor="middle" fill="#68645D" fontSize="10" fontWeight="500" fontFamily="Plus Jakarta Sans, sans-serif">
              Jalan kebun utama
            </text>

            <g transform={`translate(${110 * SX}, ${8 * SY + 16})`}>
              <rect x="0" y="0" width="46" height="82" rx="8" fill="#E3EDF2" stroke="#5A8396" strokeWidth="1.5" />
              <rect x="3" y="24" width="40" height="55" rx="5" fill="#6F9CB0" fillOpacity="0.45" />
              <rect x="3" y="24" width="40" height="55" rx="5" fill="url(#water-ripples)" />
              <text x="23" y="16" textAnchor="middle" fill="#3A5B6B" fontSize="8.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Tandon</text>
              <text x="23" y="55" textAnchor="middle" fill="#233E4B" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">Air</text>
              <text x="23" y="69" textAnchor="middle" fill="#233E4B" fontSize="8" fontFamily="IBM Plex Mono, monospace">78%</text>
            </g>

            <g transform={`translate(${6 * SX}, ${61.5 * SY})`}>
              <rect x="0" y="0" width="258" height="48" rx="7" fill="#F4EDE6" stroke="#A68769" strokeWidth="1.2" />
              <text x="12" y="15" fill="#7A5434" fontSize="9" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Area kompos</text>
              <text x="12" y="39" fill="#967456" fontSize="8" fontFamily="Plus Jakarta Sans, sans-serif">Suhu inti (°C)</text>
              {piles.slice(0, 3).map((p, idx) => {
                const bx = 86 + idx * 54;
                const isReady = p.stage === 'Siap pakai';
                return (
                  <g key={p.id} transform={`translate(${bx}, 7)`}>
                    <rect x="0" y="0" width="46" height="34" rx="5" fill={isReady ? '#3E6234' : '#7A5434'} fillOpacity={isReady ? 0.92 : 0.85} />
                    <text x="23" y="14" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">{p.code}</text>
                    <text x="23" y="27" textAnchor="middle" fill="#F4EDE6" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">{p.core_temp.toFixed(0)}°</text>
                  </g>
                );
              })}
            </g>

            <g transform={`translate(${81 * SX}, ${61.5 * SY})`}>
              <rect x="0" y="0" width="160" height="48" rx="7" fill="#FFFFFF" stroke="#BDB7A8" strokeWidth="1.2" />
              <line x1="12" y1="24" x2="148" y2="24" stroke="#E3DED3" strokeWidth="1" strokeDasharray="4 3" />
              <path d="M 8 8 L 80 24 L 152 8" fill="none" stroke="#D5CFC0" strokeWidth="0.9" />
              <text x="80" y="21" textAnchor="middle" fill="#1C1B18" fontSize="9.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Gudang & pembibitan</text>
              <text x="80" y="37" textAnchor="middle" fill="#68645D" fontSize="8.2" fontFamily="Plus Jakarta Sans, sans-serif">Penyimpanan input organik SNI 6729</text>
            </g>

            {mapped.map((b) => {
              const x = Number(b.map_x) * SX;
              const y = Number(b.map_y) * SY;
              const w = Number(b.map_w) * SX;
              const h = Number(b.map_h) * SY;
              const st = worstStatus(b);
              const palette = BED_STYLES[st];
              const isSelected = selectedCode === b.code;
              const moisturePct = Math.max(0, Math.min(100, b.soil_moisture));

              return (
                <g
                  key={b.id}
                  onClick={() => onSelectBlock(b)}
                  className="cursor-pointer transition-opacity hover:opacity-95"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectBlock(b);
                  }}
                >
                  {isSelected && (
                    <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="10" fill="none" stroke="#1D3525" strokeWidth="2.5" />
                  )}
                  <rect x={x} y={y} width={w} height={h} rx="8" fill={palette.fill} stroke={isSelected ? '#1D3525' : palette.stroke} strokeWidth={isSelected ? 1.8 : 1.1} />
                  <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx="7" fill="url(#soil-furrows)" pointerEvents="none" />
                  {b.pest_risk === 'Tinggi' && (
                    <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx="7" fill="url(#pest-hatch-lg)" pointerEvents="none" />
                  )}
                  <rect x={x + 9} y={y + 9} width="26" height="17" rx="4" fill="#FFFFFF" fillOpacity="0.88" />
                  <text x={x + 22} y={y + 21} textAnchor="middle" fill="#1C1B18" fontSize="10.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">{b.code}</text>
                  <CropGlyph crop={b.crop} x={x + w - 28} y={y + 10} />
                  {b.is_anomaly && (
                    <g>
                      <circle cx={x + w - 8} cy={y + 8} r="7" fill="#BC3F2B" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={x + w - 8} y={y + 11.2} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700" fontFamily="IBM Plex Mono, monospace">!</text>
                    </g>
                  )}
                  <text x={x + 10} y={y + 47} fill="#1C1B18" fontSize="13.5" fontWeight="600" fontFamily="Fraunces, Georgia, serif">{b.crop}</text>
                  <text x={x + 10} y={y + 62} fill={b.organic_status === 'Masa konversi' ? '#B4690E' : '#68645D'} fontSize="9.5" fontWeight="500" fontFamily="Plus Jakarta Sans, sans-serif">
                    {b.organic_status === 'Masa konversi' ? `Konversi ${b.conversion_month ?? 0}/24 bln` : `${b.area_m2} m² · ${b.age_days} hr`}
                  </text>
                  <rect x={x + 10} y={y + h - 22} width={w - 20} height="5" rx="2.5" fill="#1C1B18" fillOpacity="0.1" />
                  <rect x={x + 10} y={y + h - 22} width={Math.max(6, ((w - 20) * moisturePct) / 100)} height="5" rx="2.5" fill={palette.bar} />
                  <text x={x + 10} y={y + h - 7} fill="#1C1B18" fontSize="9.5" fontWeight="500" fontFamily="IBM Plex Mono, monospace">{b.soil_moisture.toFixed(0)}%</text>
                  <text x={x + w - 10} y={y + h - 7} textAnchor="end" fill="#68645D" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">pH {b.ph.toFixed(1).replace('.', ',')}</text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Interactive legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-moss-soft border border-moss" /> Sehat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-ochre-soft border border-ochre" /> Perlu dicek
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brick-soft border border-brick" /> Butuh tindakan segera
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border border-brick/40 bg-[repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(188,63,43,0.28)_2px,rgba(188,63,43,0.28)_4px)]" />
          Arsir merah: rawan hama/penyakit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-brick" /> Tanda (!): sensor perlu dicek
        </span>
      </div>

      {unmapped.length > 0 && (
        <div className="text-xs text-muted px-1">
          Blok belum dipetakan:{' '}
          {unmapped.map((u, idx) => (
            <React.Fragment key={u.id}>
              {idx > 0 && ', '}
              <button
                onClick={() => onSelectBlock(u)}
                className="underline text-ink hover:text-moss font-medium"
              >
                {u.code} {u.crop}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
