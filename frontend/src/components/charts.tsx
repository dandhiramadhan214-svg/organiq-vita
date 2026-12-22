import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fmtNum } from '../format';

export interface TrendPoint {
  label: string;
  value: number;
  highlight?: boolean;
}

export function TrendChart({
  data,
  unit = '',
  bandMin,
  bandMax,
  bandLabel,
  yDomain,
  stroke = '#3E6234',
  height = 220,
}: {
  data: TrendPoint[];
  unit?: string;
  bandMin?: number;
  bandMax?: number;
  bandLabel?: string;
  yDomain?: [number | 'auto', number | 'auto'];
  stroke?: string;
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 14, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#E3DED3" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#68645D', fontFamily: 'IBM Plex Mono, monospace' }}
            axisLine={{ stroke: '#E3DED3' }}
            tickLine={false}
          />
          <YAxis
            domain={yDomain ?? ['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#68645D', fontFamily: 'IBM Plex Mono, monospace' }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E3DED3',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(28,27,24,0.08)',
              fontSize: '12px',
              color: '#1C1B18',
              fontFamily: 'IBM Plex Mono, monospace',
            }}
            formatter={(val: number) => [`${fmtNum(val, 1)}${unit}`, 'Nilai']}
          />
          {bandMin !== undefined && bandMax !== undefined && (
            <ReferenceArea
              y1={bandMin}
              y2={bandMax}
              fill="#EAF1E6"
              fillOpacity={0.85}
              stroke="#3E6234"
              strokeOpacity={0.2}
              strokeDasharray="3 3"
              label={
                bandLabel
                  ? {
                      value: bandLabel,
                      position: 'insideTopRight',
                      fill: '#3E6234',
                      fontSize: 11,
                      fontWeight: 500,
                    }
                  : undefined
              }
            />
          )}
          <Area
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={2}
            fill={stroke}
            fillOpacity={0.1}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; payload?: TrendPoint; index?: number }) => {
              const { cx, cy, payload, index } = props;
              if (cx === undefined || cy === undefined) return <g key={index} />;
              if (payload?.highlight) {
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill="#7A5434"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                );
              }
              return <g key={index} />;
            }}
            activeDot={{ r: 4.5, fill: stroke, stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Clean semi-circular SVG gauge inspired by CropX / Arable soil telemetry widgets.
 */
export function ArcGauge({
  value,
  min = 0,
  max = 100,
  idealMin,
  idealMax,
  unit = '%',
  label,
  size = 132,
  dark = false,
}: {
  value: number;
  min?: number;
  max?: number;
  idealMin?: number;
  idealMax?: number;
  unit?: string;
  label: string;
  size?: number;
  dark?: boolean;
}) {
  const clamped = Math.max(min, Math.min(max, value));
  const pct = (clamped - min) / (max - min);
  const inIdeal =
    idealMin !== undefined && idealMax !== undefined
      ? value >= idealMin && value <= idealMax
      : true;

  const r = 46;
  const cx = 60;
  const cy = 58;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);

  const strokeColor = dark
    ? '#A7C99E'
    : inIdeal
    ? '#3E6234'
    : '#BC3F2B';

  const trackColor = dark ? 'rgba(255,255,255,0.16)' : '#EDE9DF';

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={Math.round(size * 0.66)} viewBox="0 0 120 76" aria-label={label}>
        {/* Track arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={trackColor}
          strokeWidth="9"
          strokeLinecap="round"
        />
        {/* Active value arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          fill={dark ? '#F6F4EE' : '#1C1B18'}
          fontSize="21"
          fontWeight="600"
          fontFamily="IBM Plex Mono, monospace"
        >
          {fmtNum(value, 0)}
          <tspan fontSize="11" fontWeight="400" fill={dark ? '#B8C9BC' : '#68645D'}>
            {unit}
          </tspan>
        </text>
        <text
          x={cx}
          y={cy + 8}
          textAnchor="middle"
          fill={dark ? '#B8C9BC' : '#68645D'}
          fontSize="9"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

/**
 * Horizontal segmented optimal-range bar inspired by tremorlabs/tremor <CategoryBar>.
 */
export function RangeBar({
  label,
  value,
  max,
  idealMin,
  idealMax,
  unit = '',
  digits = 0,
}: {
  label: string;
  value: number;
  max: number;
  idealMin: number;
  idealMax?: number;
  unit?: string;
  digits?: number;
}) {
  const highEnd = idealMax ?? max;
  const ok = value >= idealMin && (idealMax === undefined || value <= idealMax);
  const lowPct = Math.max(0, Math.min(100, (idealMin / max) * 100));
  const midPct = Math.max(0, Math.min(100 - lowPct, ((highEnd - idealMin) / max) * 100));
  const highPct = Math.max(0, 100 - lowPct - midPct);
  const pinPct = Math.max(1.5, Math.min(98.5, (value / max) * 100));

  const targetText =
    idealMax !== undefined
      ? `${fmtNum(idealMin, digits)}–${fmtNum(idealMax, digits)}`
      : `≥${fmtNum(idealMin, digits)}`;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <span className="text-muted font-medium">{label}</span>
        <span className="font-mono tabular-nums">
          <span className={ok ? 'text-ink font-medium' : 'text-brick font-semibold'}>
            {fmtNum(value, digits)}
            {unit ? ` ${unit}` : ''}
          </span>
          <span className="text-muted ml-2">target {targetText}</span>
        </span>
      </div>
      <div className="relative h-2.5 flex rounded overflow-hidden bg-sand">
        <div className="bg-ochre/20 h-full" style={{ width: `${lowPct}%` }} />
        <div className="bg-moss/30 h-full border-x border-surface/80" style={{ width: `${midPct}%` }} />
        {highPct > 0 && <div className="bg-brick/20 h-full" style={{ width: `${highPct}%` }} />}
        <div
          className={`absolute top-0 bottom-0 w-1 -ml-0.5 rounded-sm ${ok ? 'bg-pine' : 'bg-brick'}`}
          style={{ left: `${pinPct}%` }}
          title={`${fmtNum(value, digits)} ${unit}`}
        />
      </div>
    </div>
  );
}

/**
 * Multi-segment proportional bar inspired by tremorlabs/tremor <CategoryBar>.
 */
export function CategoryBar({
  segments,
}: {
  segments: { label: string; value: number; colorClass: string }[];
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  if (total <= 0) {
    return <div className="h-2.5 w-full rounded bg-sand" />;
  }
  return (
    <div className="space-y-2">
      <div className="h-2.5 w-full flex gap-0.5 rounded overflow-hidden bg-sand">
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.label}
              className={`h-full ${s.colorClass}`}
              style={{ width: `${(s.value / total) * 100}%` }}
              title={`${s.label}: ${s.value}`}
            />
          ) : null,
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5 text-muted">
            <span className={`w-2 h-2 rounded-full ${s.colorClass}`} />
            <span>{s.label}:</span>
            <span className="font-mono tabular-nums text-ink font-medium">{fmtNum(s.value)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
