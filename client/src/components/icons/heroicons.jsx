// Minimal Heroicons-inspired set for richer visuals without external packages.
// Icons are drawn in outline style to match the existing design language.
import React from 'react';

function HeroSvg({ children, size = 20, strokeWidth = 1.6, className = '', style }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      className={`icon heroicon ${className}`.trim()}
      style={style}
    >
      {children}
    </svg>
  );
}

export function SparklesIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M12 3.2l1.44 3.84 3.84 1.44-3.84 1.44L12 13.92 10.56 9.92 6.72 8.48l3.84-1.44L12 3.2z" />
      <path d="M5.3 15.5l.78 1.94 1.94.78-1.94.78L5.3 21l-.78-1.94-1.94-.78 1.94-.78.78-1.94z" />
      <path d="M18.7 13.3l.64 1.62 1.62.64-1.62.64-.64 1.62-.64-1.62-1.62-.64 1.62-.64.64-1.62z" />
    </HeroSvg>
  );
}

export function ArchiveBoxIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M3 4.5h18v4.2H3z" />
      <path d="M6 8.7v8.3A3 3 0 0 0 9 20h6a3 3 0 0 0 3-3V8.7" />
      <path d="M9 13h6" />
    </HeroSvg>
  );
}

export function BanknotesIcon(props) {
  return (
    <HeroSvg {...props}>
      <rect x="3" y="7" width="18" height="10" rx="2.2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6.2 9.2c.4-.4.9-.7 1.5-.7M17.8 14.8c-.4.4-.9.7-1.5.7" />
    </HeroSvg>
  );
}

export function ClipboardDocumentCheckIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M9 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <path d="M9.2 4.2V3.4a1.4 1.4 0 0 1 1.4-1.4h3.8a1.4 1.4 0 0 1 1.4 1.4v.8" />
      <path d="M9.8 12.4l1.8 1.8 3.6-3.6" />
    </HeroSvg>
  );
}

export function ArrowDownTrayIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M12 3.5v9.5" />
      <path d="M8.5 10.5L12 14l3.5-3.5" />
      <path d="M4.5 16.5h15" />
    </HeroSvg>
  );
}

export function DocumentDuplicateIcon(props) {
  return (
    <HeroSvg {...props}>
      <rect x="7" y="4.5" width="11" height="15" rx="2" />
      <path d="M7 8H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9" />
    </HeroSvg>
  );
}

export function PrinterHeroIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M7 9V5h10v4" />
      <rect x="4" y="9" width="16" height="8" rx="2.5" />
      <rect x="8" y="13" width="8" height="5" rx="1" />
    </HeroSvg>
  );
}

export function XMarkIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M6 6l12 12M6 18l12-12" />
    </HeroSvg>
  );
}

export function ArrowTrendingUpIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M4 16l6-6 3 3 7-7" />
      <path d="M15 6h6v6" />
    </HeroSvg>
  );
}

export function MapPinIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M12 21s7-6.6 7-11a7 7 0 1 0-14 0c0 4.4 7 11 7 11z" />
      <circle cx="12" cy="10.2" r="2.6" />
    </HeroSvg>
  );
}

export function ExclamationTriangleIcon(props) {
  return (
    <HeroSvg {...props}>
      <path d="M12 4.2l8 14H4z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none" />
    </HeroSvg>
  );
}

export function NoSymbolIcon(props) {
  return (
    <HeroSvg {...props}>
      <circle cx="12" cy="12" r="7.2" />
      <path d="M7.3 7.3l9.4 9.4" />
    </HeroSvg>
  );
}

export function QrCodeIcon(props) {
  return (
    <HeroSvg {...props}>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M16 14h4v6h-4v-3.5M14 16h-2v4" />
    </HeroSvg>
  );
}

export default {
  SparklesIcon,
  ArchiveBoxIcon,
  BanknotesIcon,
  ClipboardDocumentCheckIcon,
  ArrowDownTrayIcon,
  DocumentDuplicateIcon,
  PrinterHeroIcon,
  XMarkIcon,
  ArrowTrendingUpIcon,
  MapPinIcon,
  ExclamationTriangleIcon,
  NoSymbolIcon,
  QrCodeIcon,
};
