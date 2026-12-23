import React from 'react';
import type { Block, CompostPile } from '../types';

function worstStatus(b: Block): 'good' | 'warn' | 'bad' {
  if (b.soil_status === 'Kritis' || b.pest_risk === 'Tinggi' || b.is_anomaly) return 'bad';
  if (b.soil_status === 'Perlu perhatian' || b.pest_risk === 'Sedang') return 'warn';
  return 'good';
}

const BED_STYLES = {
  good: { fill: '#EAF1E6', stroke: '#3E6234', bar: '#3E6234', furrow: '#3E6234' },
  warn: { fill: '#FBF1DF', stroke: '#B4690E', bar: '#B4690E', furrow: '#B4690E' },
  bad: { fill: '#FCEBE8', stroke: '#BC3F2B', bar: '#BC3F2B', furrow: '#BC3F2B' },
};

function CropGlyph({ crop, x, y }: { crop: string; x: number; y: number }) {
  // Small crisp botanical silhouettes inspired by FarmBot-Web-App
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
  // Leafy greens (Selada, Pakcoy, Bayam, Kangkung)
  return (
    <g transform={`translate(${x}, ${y})`}>
      <path
        d="M8 14 C3 12 2.5 6.5 8 2.5 C13.5 6.5 13 12 8 14 Z"
        fill="#3E6234"
        fillOpacity="0.78"
      />
      <path d="M8 14 L8 5.2" stroke="#EAF1E6" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

// Scale original 120×72 coordinates to crisp 640×384 viewBox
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
  const mapped = blocks.filter(
    (b) => b.map_x !== null && b.map_y !== null && b.map_w !== null && b.map_h !== null,
  );
  const unmapped = blocks.filter(
    (b) => b.map_x === null || b.map_y === null || b.map_w === null || b.map_h === null,
  );

  return (
    <div className="space-y-3">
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

          {/* Outer contour ground */}
          <rect x="6" y="6" width="628" height="372" rx="10" fill="#F2EFE7" stroke="#DBD5C6" strokeWidth="1.2" />
          {/* Subtle topographic contour accent lines */}
          <path
            d="M 10 350 Q 180 315 360 335 T 630 300"
            fill="none"
            stroke="#DED8C8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <path
            d="M 10 25 Q 200 4 410 18 T 630 12"
            fill="none"
            stroke="#DED8C8"
            strokeWidth="1"
          />

          {/* North compass indicator */}
          <g transform="translate(596, 20)">
            <circle cx="12" cy="12" r="11" fill="#FFFFFF" stroke="#D5CFC0" strokeWidth="1" />
            <path d="M12 4.5 L14.8 11 L12 9.5 L9.2 11 Z" fill="#1D3525" />
            <text
              x="12"
              y="19.5"
              textAnchor="middle"
              fill="#68645D"
              fontSize="7"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              U
            </text>
          </g>

          {/* Zone Row labels */}
          <text
            x="14"
            y="100"
            textAnchor="middle"
            fill="#68645D"
            fontSize="9"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
            transform="rotate(-90 14 100)"
          >
            ZONA A
          </text>
          <text
            x="14"
            y="256"
            textAnchor="middle"
            fill="#68645D"
            fontSize="9"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
            transform="rotate(-90 14 256)"
          >
            ZONA B
          </text>

          {/* Gravel / stone farm pathway */}
          <rect x="28" y={31 * SY} width="596" height={6 * SY} rx="5" fill="#E4DFD2" stroke="#D5CFC0" strokeWidth="1" />
          <line
            x1="44"
            y1={34 * SY}
            x2="608"
            y2={34 * SY}
            stroke="#C7C0B0"
            strokeWidth="1.2"
            strokeDasharray="8 6"
          />
          <rect x="275" y={32.1 * SY} width="90" height="20" rx="4" fill="#F2EFE7" />
          <text
            x="320"
            y={34 * SY + 3.5}
            textAnchor="middle"
            fill="#68645D"
            fontSize="10"
            fontWeight="500"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Jalan kebun utama
          </text>

          {/* Water tank (Tandon Air) */}
          <g transform={`translate(${110 * SX}, ${8 * SY + 16})`}>
            <rect x="0" y="0" width="46" height="82" rx="8" fill="#E3EDF2" stroke="#5A8396" strokeWidth="1.5" />
            <rect x="3" y="24" width="40" height="55" rx="5" fill="#6F9CB0" fillOpacity="0.45" />
            <rect x="3" y="24" width="40" height="55" rx="5" fill="url(#water-ripples)" />
            <text
              x="23"
              y="16"
              textAnchor="middle"
              fill="#3A5B6B"
              fontSize="8.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Tandon
            </text>
            <text
              x="23"
              y="55"
              textAnchor="middle"
              fill="#233E4B"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              Air
            </text>
            <text
              x="23"
              y="69"
              textAnchor="middle"
              fill="#233E4B"
              fontSize="8"
              fontFamily="IBM Plex Mono, monospace"
            >
              78%
            </text>
          </g>

          {/* Compost bays area */}
          <g transform={`translate(${6 * SX}, ${61.5 * SY})`}>
            <rect x="0" y="0" width="258" height="48" rx="7" fill="#F4EDE6" stroke="#A68769" strokeWidth="1.2" />
            <text
              x="12"
              y="15"
              fill="#7A5434"
              fontSize="9"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Area kompos
            </text>
            <text
              x="12"
              y="39"
              fill="#967456"
              fontSize="8"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Suhu inti (°C)
            </text>
            {piles.slice(0, 3).map((p, idx) => {
              const bx = 86 + idx * 54;
              const isReady = p.stage === 'Siap pakai';
              return (
                <g key={p.id} transform={`translate(${bx}, 7)`}>
                  <rect
                    x="0"
                    y="0"
                    width="46"
                    height="34"
                    rx="5"
                    fill={isReady ? '#3E6234' : '#7A5434'}
                    fillOpacity={isReady ? 0.92 : 0.85}
                  />
                  <text
                    x="23"
                    y="14"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {p.code}
                  </text>
                  <text
                    x="23"
                    y="27"
                    textAnchor="middle"
                    fill="#F4EDE6"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {p.core_temp.toFixed(0)}°
                  </text>
                </g>
              );
            })}
          </g>

          {/* Greenhouse / Storage & nursery */}
          <g transform={`translate(${81 * SX}, ${61.5 * SY})`}>
            <rect x="0" y="0" width="160" height="48" rx="7" fill="#FFFFFF" stroke="#BDB7A8" strokeWidth="1.2" />
            <line x1="12" y1="24" x2="148" y2="24" stroke="#E3DED3" strokeWidth="1" strokeDasharray="4 3" />
            <path d="M 8 8 L 80 24 L 152 8" fill="none" stroke="#D5CFC0" strokeWidth="0.9" />
            <text
              x="80"
              y="21"
              textAnchor="middle"
              fill="#1C1B18"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Gudang & pembibitan
            </text>
            <text
              x="80"
              y="37"
              textAnchor="middle"
              fill="#68645D"
              fontSize="8.2"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Penyimpanan input organik SNI 6729
            </text>
          </g>

          {/* Crop Beds (Blocks A1-A4, B1-B4) */}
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
                {/* Selection outer halo */}
                {isSelected && (
                  <rect
                    x={x - 3}
                    y={y - 3}
                    width={w + 6}
                    height={h + 6}
                    rx="10"
                    fill="none"
                    stroke="#1D3525"
                    strokeWidth="2.5"
                  />
                )}

                {/* Main bed rectangle */}
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx="8"
                  fill={palette.fill}
                  stroke={isSelected ? '#1D3525' : palette.stroke}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                />

                {/* Soil furrow texture */}
                <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx="7" fill="url(#soil-furrows)" pointerEvents="none" />

                {/* High pest risk hatch */}
                {b.pest_risk === 'Tinggi' && (
                  <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx="7" fill="url(#pest-hatch-lg)" pointerEvents="none" />
                )}

                {/* Top row: Code badge + Crop icon + Anomaly marker */}
                <rect x={x + 9} y={y + 9} width="26" height="17" rx="4" fill="#FFFFFF" fillOpacity="0.88" />
                <text
                  x={x + 22}
                  y={y + 21}
                  textAnchor="middle"
                  fill="#1C1B18"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {b.code}
                </text>

                <CropGlyph crop={b.crop} x={x + w - 28} y={y + 10} />

                {b.is_anomaly && (
                  <g>
                    <circle cx={x + w - 8} cy={y + 8} r="7" fill="#BC3F2B" stroke="#FFFFFF" strokeWidth="1.5" />
                    <text
                      x={x + w - 8}
                      y={y + 11.2}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      !
                    </text>
                  </g>
                )}

                {/* Crop name */}
                <text
                  x={x + 10}
                  y={y + 47}
                  fill="#1C1B18"
                  fontSize="13.5"
                  fontWeight="600"
                  fontFamily="Fraunces, Georgia, serif"
                >
                  {b.crop}
                </text>

                {/* Status / Conversion sublabel */}
                <text
                  x={x + 10}
                  y={y + 62}
                  fill={b.organic_status === 'Masa konversi' ? '#B4690E' : '#68645D'}
                  fontSize="9.5"
                  fontWeight="500"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {b.organic_status === 'Masa konversi'
                    ? `Konversi ${b.conversion_month ?? 0}/24 bln`
                    : `${b.area_m2} m² · ${b.age_days} hr`}
                </text>

                {/* Moisture progress bar at bottom */}
                <rect x={x + 10} y={y + h - 22} width={w - 20} height="5" rx="2.5" fill="#1C1B18" fillOpacity="0.1" />
                <rect
                  x={x + 10}
                  y={y + h - 22}
                  width={Math.max(6, ((w - 20) * moisturePct) / 100)}
                  height="5"
                  rx="2.5"
                  fill={palette.bar}
                />

                {/* Bottom telemetry */}
                <text
                  x={x + 10}
                  y={y + h - 7}
                  fill="#1C1B18"
                  fontSize="9.5"
                  fontWeight="500"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {b.soil_moisture.toFixed(0)}%
                </text>
                <text
                  x={x + w - 10}
                  y={y + h - 7}
                  textAnchor="end"
                  fill="#68645D"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  pH {b.ph.toFixed(1).replace('.', ',')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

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
