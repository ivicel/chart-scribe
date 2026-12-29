import type { ReactNode } from 'react';

export type IconName =
  | 'select'
  | 'line'
  | 'hline'
  | 'zone'
  | 'channel'
  | 'marker'
  | 'fib'
  | 'smudge'
  | 'text'
  | 'undo'
  | 'redo'
  | 'zoomIn'
  | 'zoomOut'
  | 'fit'
  | 'open'
  | 'export'
  | 'save'
  | 'trash'
  | 'copy'
  | 'paste'
  | 'up'
  | 'down'
  | 'image'
  | 'close';

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const body = (() => {
    switch (name) {
      case 'select':
        return <path d="M5.5 3.5l13 7.2-5.7 1.5-2.7 5.8z" />;
      case 'line':
        return (
          <>
            <path d="M4 20L20 4" />
            <circle cx="4" cy="20" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="20" cy="4" r="1.6" fill="currentColor" stroke="none" />
          </>
        );
      case 'hline':
        return (
          <>
            <path d="M3 12h18" />
            <path d="M7 8.5v7M17 8.5v7" opacity="0.5" />
          </>
        );
      case 'zone':
        return (
          <>
            <rect x="4" y="6" width="16" height="12" rx="1" />
            <path d="M4 10h16M4 14h16" opacity="0.35" />
          </>
        );
      case 'channel':
        return (
          <>
            <path d="M4 18L16 6" />
            <path d="M9 21L21 9" />
            <path d="M5 15.5l4.5-4.5M15 20l4.5-4.5" opacity="0.35" />
          </>
        );
      case 'marker':
        return (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <text x="12" y="16" textAnchor="middle" fontSize="9" fill="currentColor" stroke="none">
              1
            </text>
          </>
        );
      case 'fib':
        return (
          <>
            <path d="M3 6h18M3 11h18M3 16h18" />
            <path d="M3 6l9 5-9 5" opacity="0.4" />
          </>
        );
      case 'smudge':
        return (
          <>
            <path d="M4 19c2.6 0 3.9-1.4 5.3-3.2l6.2-8.1 4.1 3.2-6.2 8.1C11.9 21.1 9.7 22 6.8 22H4z" />
            <path d="M15.2 5.3l4.1 3.2" opacity="0.5" />
            <path d="M4 19c1.4 0 2.5-.5 3.4-1.3" opacity="0.45" />
          </>
        );
      case 'text':
        return (
          <>
            <path d="M5 6h14M12 6v13M8.5 19h7" />
            <path d="M16.5 11.5h4M18.5 11.5v4" opacity="0.55" />
          </>
        );
      case 'undo':
        return (
          <>
            <path d="M9 7L4 12l5 5" />
            <path d="M4 12h9a6 6 0 016 6v1" />
          </>
        );
      case 'redo':
        return (
          <>
            <path d="M15 7l5 5-5 5" />
            <path d="M20 12h-9a6 6 0 00-6 6v1" />
          </>
        );
      case 'zoomIn':
        return (
          <>
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5M8.5 11h5M11 8.5v5" />
          </>
        );
      case 'zoomOut':
        return (
          <>
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5M8.5 11h5" />
          </>
        );
      case 'fit':
        return (
          <>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </>
        );
      case 'open':
        return (
          <>
            <path d="M3 8.5V6a1 1 0 011-1h5l2 2.5h7a1 1 0 011 1v2" />
            <path d="M3 8.5h18l-2 9.5H5z" />
          </>
        );
      case 'export':
        return (
          <>
            <path d="M12 4v10M8.5 10.5L12 14l3.5-3.5" />
            <path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
          </>
        );
      case 'save':
        return (
          <>
            <path d="M5 4h11l3 3v13H5z" />
            <path d="M8 4v5h7V4M8 20v-6h8v6" />
          </>
        );
      case 'trash':
        return (
          <>
            <path d="M4.5 7h15M9 7V5h6v2M7 7l1 13h8l1-13" />
          </>
        );
      case 'copy':
        return (
          <>
            <rect x="9" y="9" width="11" height="11" rx="1.5" />
            <path d="M15 9V4H4v11h5" />
          </>
        );
      case 'paste':
        return (
          <>
            <path d="M9 5H6.5A1.5 1.5 0 005 6.5v13A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5v-13A1.5 1.5 0 0017.5 5H15" />
            <rect x="9" y="3" width="6" height="4" rx="1" />
            <path d="M9 12h6M9 16h4" />
          </>
        );
      case 'up':
        return <path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" />;
      case 'down':
        return <path d="M12 5v14M6.5 13.5L12 19l5.5-5.5" />;
      case 'image':
        return (
          <>
            <rect x="3" y="5" width="18" height="14" rx="1.5" />
            <circle cx="8.5" cy="10" r="1.5" />
            <path d="M21 16l-5-5-6 6" />
          </>
        );
      case 'close':
        return <path d="M6 6l12 12M18 6L6 18" />;
      default:
        return null;
    }
  })();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {body as ReactNode}
    </svg>
  );
}
