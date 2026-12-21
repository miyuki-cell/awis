import type { ComponentStatus, ManifestView } from '../types/awis';

export const VIEW_CONFIG: Record<
  ManifestView,
  {
    nodeName: string;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  OnBody: {
    nodeName: 'OnBody_View',
    label: 'On-Body View',
    shortLabel: 'On-Body',
    description:
      'Assembled dressing conformed to an illustrative human forearm. Visual context only; not patient data.',
  },
  Exploded: {
    nodeName: 'Exploded_View',
    label: 'Exploded View',
    shortLabel: 'Exploded',
    description:
      'Separated functional stack including the conceptual sensor column and the WVF research-data channel glyph.',
  },
  Removed: {
    nodeName: 'Dressing_Removed_View',
    label: 'Dressing Removed',
    shortLabel: 'Removed',
    description:
      'Illustrative forearm with superficial abrasion exposed after dressing removal. Not a clinical photograph.',
  },
};

export const STATUS_META: Record<
  ComponentStatus,
  {
    label: string;
    shortNote: string;
    className: string;
  }
> = {
  structural: {
    label: 'Structural',
    shortNote: 'Physical layer or conductive routing concept.',
    className: 'status-structural',
  },
  conceptual_sensor: {
    label: 'Conceptual Sensor',
    shortNote: 'Illustrative sensing element; hardware not validated.',
    className: 'status-conceptual',
  },
  reusable_module: {
    label: 'Reusable Module',
    shortNote: 'External module shell; internal circuitry not modelled.',
    className: 'status-module',
  },
  future_placeholder: {
    label: 'Future Placeholder',
    shortNote: 'Reserved space only; no active mechanism modelled.',
    className: 'status-placeholder',
  },
  research_data_channel: {
    label: 'Research Data Channel',
    shortNote: 'Represents a simulator data stream, NOT a physical sensor.',
    className: 'status-data-channel',
  },
  context_anatomy: {
    label: 'Context Anatomy',
    shortNote: 'Illustrative anatomy for spatial context; not patient data.',
    className: 'status-anatomy',
  },
};

export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

export function formatNumber(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatPercent(probability: number): string {
  if (!Number.isFinite(probability)) return '—';
  return `${(probability * 100).toFixed(1)}%`;
}
