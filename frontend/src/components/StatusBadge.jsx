import React from 'react';
import { STATUS_COLORS } from '../utils/helpers';

export default function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || 'bg-gray-100 text-gray-700';
  return (
    <span className={`badge ${color}`}>
      {status}
    </span>
  );
}
