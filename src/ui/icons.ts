import { markup } from './dom';

const PATHS = {
  sound:
    '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  music:
    '<path d="M9 18V6l10-2v12"/><ellipse cx="6.5" cy="18" rx="2.8" ry="2.3" fill="currentColor"/><ellipse cx="16.5" cy="16" rx="2.8" ry="2.3" fill="currentColor"/>',
  vibration:
    '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 8v8M19.5 8v8M1.5 10.5v3M22.5 10.5v3"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4.4"/>',
} as const;

export type IconName = keyof typeof PATHS;

export const icon = (name: IconName): HTMLSpanElement => {
  const node = markup(
    'icon',
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`,
  );
  node.setAttribute('aria-hidden', 'true');
  return node;
};
