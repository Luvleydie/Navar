import React from 'react';

export default function Badge({ children, tone = 'default', className = '' }) {
  return <span className={`badge tone-${tone} ${className}`.trim()}>{children}</span>;
}
