import { useId, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { useReducedMotion } from 'framer-motion';

type DemoWaveButtonProps = {
  label?: string;
  href?: string;
};

const TENNIS_DEMO_URL = 'https://alekseevich47.github.io/tennis-demo-app/';

/** CTA с градиентом и SVG-искажением текста у курсора. */
export function DemoWaveButton({
  label = 'Открыть демоверсию',
  href = TENNIS_DEMO_URL,
}: DemoWaveButtonProps) {
  const reduceMotion = useReducedMotion();
  const filterId = useId().replace(/:/g, '');
  const btnRef = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [coords, setCoords] = useState({ x: 0.5, y: 0.5 });
  const leaveTimer = useRef<number | null>(null);

  const setFromEvent = (clientX: number, clientY: number) => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    setCoords({
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    });
  };

  const onEnter = (e: PointerEvent<HTMLButtonElement>) => {
    if (leaveTimer.current != null) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    setFadeOut(false);
    setHover(true);
    setFromEvent(e.clientX, e.clientY);
  };

  const onMove = (e: MouseEvent<HTMLButtonElement> | PointerEvent<HTMLButtonElement>) => {
    setFromEvent(e.clientX, e.clientY);
  };

  const onLeave = () => {
    setFadeOut(true);
    leaveTimer.current = window.setTimeout(() => {
      setHover(false);
      setFadeOut(false);
      leaveTimer.current = null;
    }, 320);
  };

  const waveActive = hover && !reduceMotion;
  const displace = waveActive ? (fadeOut ? 3 : 12) : 0;

  return (
    <button
      ref={btnRef}
      type="button"
      className={`demo-wave-btn${hover ? ' is-hover' : ''}${fadeOut ? ' is-leaving' : ''}`}
      style={{ '--mx': String(coords.x), '--my': String(coords.y) } as CSSProperties}
      data-testid="button-demo-version"
      aria-label={label}
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={() => {
        if (!href) return;
        window.open(href, '_blank', 'noopener,noreferrer');
      }}
    >
      <svg className="demo-wave-btn__defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter
            id={filterId}
            x="-40%"
            y="-60%"
            width="180%"
            height="220%"
            filterUnits="objectBoundingBox"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={waveActive ? '0.035 0.05' : '0.02 0.02'}
              numOctaves="3"
              seed="4"
              result="noise"
            >
              {waveActive ? (
                <animate
                  attributeName="baseFrequency"
                  values="0.028 0.04;0.05 0.07;0.028 0.04"
                  dur="1.8s"
                  repeatCount="indefinite"
                />
              ) : null}
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={displace}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <span className="demo-wave-btn__glow" aria-hidden="true" />
      <span className="demo-wave-btn__ripples" aria-hidden="true">
        <i /><i /><i />
      </span>
      <span
        className="demo-wave-btn__label"
        style={waveActive ? { filter: `url(#${filterId})` } : undefined}
      >
        {label}
      </span>
    </button>
  );
}
