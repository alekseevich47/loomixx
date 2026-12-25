export function ScaleIcon({ id }: { id: 'solo' | 'small' | 'medium' | 'large' }) {
  if (id === 'solo') {
    return (
      <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
        <circle cx="24" cy="16" r="7" fill="#f2c7a4" />
        <path d="M12 38c1.6-8 6.2-12 12-12s10.4 4 12 12" fill="#3d6fb6" />
        <path d="M18 12c1.4-4 10.6-4 12 0" fill="#2b2b2b" />
      </svg>
    );
  }
  if (id === 'small') {
    return (
      <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
        <rect x="8" y="20" width="32" height="18" rx="2" fill="#f4efe4" stroke="#d7cbb6" />
        <path d="M8 20h32l-3-8H11z" fill="#e85d4c" />
        <rect x="20" y="26" width="8" height="12" fill="#7aa0c4" />
        <rect x="12" y="25" width="6" height="6" fill="#b8e35e" />
        <rect x="30" y="25" width="6" height="6" fill="#b8e35e" />
      </svg>
    );
  }
  if (id === 'medium') {
    return (
      <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
        <rect x="12" y="10" width="24" height="28" rx="2" fill="#7eb6e0" />
        <rect x="16" y="15" width="5" height="5" fill="#eef6ff" />
        <rect x="27" y="15" width="5" height="5" fill="#eef6ff" />
        <rect x="16" y="23" width="5" height="5" fill="#eef6ff" />
        <rect x="27" y="23" width="5" height="5" fill="#eef6ff" />
        <rect x="21" y="30" width="6" height="8" fill="#dbeafe" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
      <rect x="6" y="16" width="16" height="22" rx="2" fill="#5b8ec9" />
      <rect x="24" y="8" width="18" height="30" rx="2" fill="#3d6fb6" />
      <rect x="9" y="20" width="4" height="4" fill="#eef6ff" />
      <rect x="15" y="20" width="4" height="4" fill="#eef6ff" />
      <rect x="9" y="27" width="4" height="4" fill="#eef6ff" />
      <rect x="15" y="27" width="4" height="4" fill="#eef6ff" />
      <rect x="28" y="13" width="4" height="4" fill="#eef6ff" />
      <rect x="34" y="13" width="4" height="4" fill="#eef6ff" />
      <rect x="28" y="20" width="4" height="4" fill="#eef6ff" />
      <rect x="34" y="20" width="4" height="4" fill="#eef6ff" />
      <rect x="30" y="29" width="6" height="9" fill="#dbeafe" />
    </svg>
  );
}

export function GoalIcon({ id }: { id: string }) {
  const common = { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: '#3f9d4a', strokeWidth: 1.8, 'aria-hidden': true as const };
  if (id === 'launch') {
    return (
      <svg {...common}>
        <path d="M12 3l2.2 4.6L19 9l-4 3.4.9 5.1L12 15.8 8.1 17.5 9 12.4 5 9l4.8-1.4L12 3z" />
      </svg>
    );
  }
  if (id === 'update') {
    return (
      <svg {...common}>
        <path d="M4 12a8 8 0 0 1 13.5-5.8L20 8" />
        <path d="M20 4v4h-4" />
        <path d="M20 12a8 8 0 0 1-13.5 5.8L4 16" />
        <path d="M4 20v-4h4" />
      </svg>
    );
  }
  if (id === 'clients') {
    return (
      <svg {...common}>
        <path d="M4 16l5-5 3 3 7-8" />
        <path d="M14 6h5v5" />
      </svg>
    );
  }
  if (id === 'automate') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
      </svg>
    );
  }
  if (id === 'service') {
    return (
      <svg {...common}>
        <path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="6" cy="12" r="1.4" fill="#3f9d4a" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="#3f9d4a" stroke="none" />
      <circle cx="18" cy="12" r="1.4" fill="#3f9d4a" stroke="none" />
    </svg>
  );
}
