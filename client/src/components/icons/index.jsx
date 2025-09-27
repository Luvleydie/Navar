import React from 'react';

function Svg({ children, size=18, className='', style }){
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`icon ${className}`.trim()} style={style}>
      {children}
    </svg>
  );
}

export function SearchIcon(props){ return <Svg {...props}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></Svg>; }
export function ChartBarIcon(props){ return <Svg {...props}><rect x="3" y="10" width="4" height="11"/><rect x="10" y="3" width="4" height="18"/><rect x="17" y="7" width="4" height="14"/></Svg>; }
export function LineChartIcon(props){ return <Svg {...props}><polyline points="3 17 9 11 13 15 21 7"/><line x1="3" y1="17" x2="3" y2="21"/><line x1="21" y1="7" x2="21" y2="21"/></Svg>; }
export function OrdersIcon(props){ return <Svg {...props}><path d="M6 2h9l3 3v17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M9 7h6M9 11h6M9 15h6"/></Svg>; }
export function BoxIcon(props){ return <Svg {...props}><path d="M21 16V8a2 2 0 0 0-1-1.73L13 2.27a2 2 0 0 0-2 0L4 6.27A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12l8.73-5.04"/></Svg>; }
export function TagIcon(props){ return <Svg {...props}><path d="M20.59 13.41L11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82z"/><circle cx="7.5" cy="7.5" r="1.5"/></Svg>; }
export function SunIcon(props){ return <Svg {...props}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></Svg>; }
export function MoonIcon(props){ return <Svg {...props}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></Svg>; }
export function EditIcon(props){ return <Svg {...props}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></Svg>; }
export function CheckIcon(props){ return <Svg {...props}><polyline points="20 6 9 17 4 12"/></Svg>; }
export function CloseIcon(props){ return <Svg {...props}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></Svg>; }
export function ChevronLeftIcon(props){ return <Svg {...props}><polyline points="15 18 9 12 15 6"/></Svg>; }
export function ChevronRightIcon(props){ return <Svg {...props}><polyline points="9 18 15 12 9 6"/></Svg>; }
export function ChevronUpIcon(props){ return <Svg {...props}><polyline points="6 15 12 9 18 15"/></Svg>; }
export function ChevronDownIcon(props){ return <Svg {...props}><polyline points="6 9 12 15 18 9"/></Svg>; }
export function PrinterIcon(props){ return <Svg {...props}><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="2"/></Svg>; }
export function DownloadIcon(props){ return <Svg {...props}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></Svg>; }
export function CopyIcon(props){ return <Svg {...props}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></Svg>; }
export function ChevronsLeftIcon(props){ return <Svg {...props}><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></Svg>; }
export function ChevronsRightIcon(props){ return <Svg {...props}><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></Svg>; }
export function LogoutIcon(props){ return <Svg {...props}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></Svg>; }
export function UserIcon(props){ return <Svg {...props}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></Svg>; }

export default {
  SearchIcon, ChartBarIcon, LineChartIcon, OrdersIcon, BoxIcon, TagIcon,
  SunIcon, MoonIcon, EditIcon, CheckIcon, CloseIcon,
  ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ChevronDownIcon, ChevronsLeftIcon, ChevronsRightIcon,
  LogoutIcon, UserIcon,
  PrinterIcon, DownloadIcon, CopyIcon,
};
