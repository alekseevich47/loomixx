export function PodborRing({ step }: { step: 0 | 1 | 2 | 3 | 4 | 5 }) {
  const radius = 16;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - step / 5);
  return (
    <svg className="podbor-ring" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <circle cx="20" cy="20" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="3.5" />
      <circle
        cx="20"
        cy="20"
        r={radius}
        fill="none"
        stroke="var(--lime)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 20 20)"
      />
    </svg>
  );
}
