import React from 'react';
import {
  Carrot,
  Flame,
  Flower2,
  Leaf,
  Sprout,
  Trees,
  Wheat,
} from 'lucide-react';
import type { CropType } from '../types';

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'moss' | 'secondary' | 'danger' | 'ghost' | 'pineLight';
  size?: 'sm' | 'md';
}) {
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
  };
  const styles = {
    primary: 'bg-pine text-linen border-pine hover:bg-pine-soft',
    moss: 'bg-moss text-white border-moss hover:opacity-90',
    secondary: 'bg-surface text-ink border-line hover:border-ink/35 hover:bg-linen/60',
    danger: 'bg-surface text-brick border-line hover:border-brick hover:bg-brick-soft/50',
    ghost: 'bg-transparent text-muted border-transparent hover:text-ink hover:bg-sand/70',
    pineLight: 'bg-white/12 text-linen border-white/25 hover:bg-white/20',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 font-medium rounded-lg border transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${sizes[size]} ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-surface border border-line rounded-xl shadow-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: 'moss' | 'ochre' | 'brick' | 'soil' | 'pine' | 'neutral';
  className?: string;
  children: React.ReactNode;
}) {
  const map = {
    moss: 'bg-moss-soft text-moss border-moss/20',
    ochre: 'bg-ochre-soft text-ochre border-ochre/20',
    brick: 'bg-brick-soft text-brick border-brick/20',
    soil: 'bg-soil-soft text-soil border-soil/20',
    pine: 'bg-pine/10 text-pine border-pine/20',
    neutral: 'bg-sand/70 text-muted border-line',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${map[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full px-3 py-2 text-sm bg-surface text-ink border border-line rounded-lg placeholder:text-muted/70 focus:outline-none focus:border-moss focus:ring-1 focus:ring-moss/30 transition ${className}`}
      {...props}
    />
  );
}

export function Select({ className = '', ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full px-3 py-2 text-sm bg-surface text-ink border border-line rounded-lg focus:outline-none focus:border-moss focus:ring-1 focus:ring-moss/30 transition ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <div className="text-xs">{hint}</div>}
    </label>
  );
}

export function StatusDot({
  tone,
  label,
}: {
  tone: 'moss' | 'ochre' | 'brick' | 'muted' | 'soil';
  label: string;
}) {
  const colors = {
    moss: 'bg-moss',
    ochre: 'bg-ochre',
    brick: 'bg-brick',
    muted: 'bg-muted',
    soil: 'bg-soil',
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-ink whitespace-nowrap">
      <span className={`w-2 h-2 rounded-full shrink-0 ${colors[tone]}`} />
      <span>{label}</span>
    </span>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
      <div>
        <h2 className="text-base font-semibold text-ink tracking-tight">{title}</h2>
        {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({
  title,
  description,
  actions,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`space-y-3 ${className}`}>
      <SectionHeader title={title} description={description} actions={actions} />
      {children}
    </section>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end no-print">
      <div className="flex-1 bg-ink/30 transition-opacity" onClick={onClose} />
      <aside className="w-full max-w-[460px] bg-surface border-l border-line h-full overflow-y-auto shadow-drawer flex flex-col">
        <div className="sticky top-0 bg-surface/95 border-b border-line px-6 py-4 flex items-start justify-between gap-3 z-10">
          <div>
            <h3 className="font-serif text-2xl font-medium text-ink leading-tight">{title}</h3>
            {subtitle && <p className="text-xs text-muted mt-1">{subtitle}</p>}
          </div>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        </div>
        <div className="p-6 space-y-6 flex-1">{children}</div>
      </aside>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
      <div className="fixed inset-0 bg-ink/30" onClick={onClose} />
      <div className="relative bg-surface border border-line rounded-xl shadow-modal w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h3 className="font-serif text-lg font-medium text-ink">{title}</h3>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Tutup
          </Button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function CropIcon({
  crop,
  className = 'w-4 h-4',
}: {
  crop: CropType | string;
  className?: string;
}) {
  switch (crop) {
    case 'Wortel':
      return <Carrot className={`${className} text-ochre`} />;
    case 'Cabai Rawit':
      return <Flame className={`${className} text-brick`} />;
    case 'Tomat':
      return <Flower2 className={`${className} text-brick`} />;
    case 'Brokoli':
      return <Trees className={`${className} text-moss`} />;
    case 'Selada':
    case 'Pakcoy':
      return <Leaf className={`${className} text-moss`} />;
    case 'Bayam':
      return <Sprout className={`${className} text-moss`} />;
    case 'Kangkung':
      return <Wheat className={`${className} text-moss`} />;
    default:
      return <Sprout className={`${className} text-moss`} />;
  }
}

export function soilTone(status: string): 'moss' | 'ochre' | 'brick' {
  if (status === 'Kritis') return 'brick';
  if (status === 'Perlu perhatian') return 'ochre';
  return 'moss';
}

export function pestTone(risk: string): 'moss' | 'ochre' | 'brick' {
  if (risk === 'Tinggi') return 'brick';
  if (risk === 'Sedang') return 'ochre';
  return 'moss';
}

export function complianceTone(status: string): 'moss' | 'ochre' | 'brick' {
  if (status === 'Tidak sesuai') return 'brick';
  if (status === 'Perlu cek') return 'ochre';
  return 'moss';
}
