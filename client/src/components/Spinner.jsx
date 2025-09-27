import React from 'react';

export default function Spinner({ size = 'md', inline = false }) {
  return <span className={`spinner ${size} ${inline ? 'inline' : ''}`} />;
}
