import React from 'react';

export default function StatusBadge({ type }) {
  const isNational = type === 'national';
  return (
    <span className={`status-pill ${isNational ? 'pill-national' : 'pill-state'}`}>
      {isNational ? 'National' : 'State'}
    </span>
  );
}
