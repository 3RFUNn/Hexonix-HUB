import { markup } from './dom';

const PATHS = {
  sound:
    '<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor" stroke="none"/><path d="M16 8.2a5.4 5.4 0 0 1 0 7.6M18.8 5a9.6 9.6 0 0 1 0 14"/>',
  music:
    '<path d="M8 18V5l12-2.4V16h-2.6V6.9L10.6 8.3v9.7z" fill="currentColor" stroke="none"/><ellipse cx="7" cy="18" rx="3.7" ry="3" fill="currentColor" stroke="none"/><ellipse cx="16.5" cy="16" rx="3.7" ry="3" fill="currentColor" stroke="none"/>',
  vibration:
    '<path d="M8 3h8v18H8z" fill="currentColor" stroke="none"/><path d="M4.7 7.5v9M19.3 7.5v9M1.3 10v4M22.7 10v4"/>',
  pause: '<path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" fill="currentColor" stroke="none"/>',
} as const;

export type IconName = keyof typeof PATHS;

export const icon = (name: IconName): HTMLSpanElement => {
  const node = markup(
    'icon',
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">${PATHS[name]}</svg>`,
  );
  node.setAttribute('aria-hidden', 'true');
  return node;
};
