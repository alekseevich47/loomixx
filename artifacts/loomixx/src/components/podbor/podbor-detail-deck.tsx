import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { getPodborProduct, isPodborProductId } from '@/lib/podbor-catalog';
import { fallbackDetails, fallbackWhy } from '@/lib/podbor-match';
import { PODBOR_STORIES } from '@/lib/podbor-stories';
import type { PodborAnswers, PodborRecommendation } from '@/lib/podbor-types';

const SWIPE_COMMIT = 0.28;
const AXIS_LOCK_PX = 10;
const SETTLE_MS = 280;

type OfferProps = { price: string; term: string };

function wrapIndex(index: number, count: number) {
  return ((index % count) + count) % count;
}

export function PodborDetailDeck({
  recommendations,
  index,
  answers,
  reduceMotion,
  assetUrl,
  offer,
  onIndex,
  onChoose,
}: {
  recommendations: PodborRecommendation[];
  index: number;
  answers: PodborAnswers;
  reduceMotion: boolean | null;
  assetUrl: (path: string) => string;
  offer: (props: OfferProps) => ReactNode;
  onIndex: (next: number) => void;
  onChoose: (productId: string) => void;
}) {
  const count = recommendations.length;
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef(0);
  const session = useRef<{
    id: number;
    x: number;
    y: number;
    axis: 'h' | 'v' | null;
  } | null>(null);
  const settleTimer = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [dragging, setDragging] = useState(false);

  const current = recommendations[wrapIndex(index, count)] ?? recommendations[0];
  const currentProduct = current && isPodborProductId(current.productId) ? getPodborProduct(current.productId) : null;

  useEffect(() => () => {
    if (settleTimer.current != null) window.clearTimeout(settleTimer.current);
  }, []);

  const width = () => viewportRef.current?.clientWidth || 1;

  const setDragBoth = (value: number) => {
    dragRef.current = value;
    setDrag(value);
  };

  const settleTo = (target: number, done?: () => void) => {
    if (reduceMotion) {
      setAnimate(false);
      setDragBoth(0);
      done?.();
      return;
    }
    setAnimate(true);
    setDragBoth(target);
    if (settleTimer.current != null) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null;
      setAnimate(false);
      setDragBoth(0);
      done?.();
    }, SETTLE_MS);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (count < 2 || settleTimer.current != null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    session.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = session.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (!active.axis) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
      active.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (active.axis === 'h') {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
      }
    }
    if (active.axis !== 'h') return;
    event.preventDefault();
    setAnimate(false);
    const limit = width();
    setDragBoth(Math.max(-limit, Math.min(limit, dx)));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = session.current;
    session.current = null;
    setDragging(false);
    if (!active || active.id !== event.pointerId) return;
    if (active.axis !== 'h') {
      setDragBoth(0);
      return;
    }
    const w = width();
    const dx = dragRef.current;
    const progress = Math.abs(dx) / w;
    if (progress < SWIPE_COMMIT) {
      settleTo(0);
      return;
    }
    const dir = dx < 0 ? 1 : -1;
    settleTo(-dir * w, () => onIndex(wrapIndex(index + dir, count)));
  };

  if (!current || !currentProduct) {
    return <DialogTitle>Решение</DialogTitle>;
  }

  const slides = count < 2
    ? [0]
    : [-1, 0, 1];

  return (
    <div
      ref={viewportRef}
      className={`podbor-detail${dragging ? ' is-dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div
        className={`podbor-detail__track${animate ? ' is-animating' : ''}${count < 2 ? ' is-single' : ''}`}
        style={{
          transform: count < 2
            ? 'none'
            : `translateX(calc(-33.3333% + ${drag}px))`,
        }}
      >
        {slides.map((offset) => {
          const rec = recommendations[wrapIndex(index + offset, count)] ?? current;
          const product = isPodborProductId(rec.productId) ? getPodborProduct(rec.productId) : currentProduct;
          if (!product) return null;
          const why = rec.why || fallbackWhy(rec.productId, answers);
          const details = rec.details?.trim() || fallbackDetails(rec.productId, answers);
          const story = PODBOR_STORIES[product.id];
          const active = offset === 0;
          return (
            <article key={`${product.id}-${offset}`} className="podbor-detail__slide" aria-hidden={!active} inert={!active ? true : undefined}>
              <img className="podbor-detail__cover" src={assetUrl(product.image)} alt={product.imageAlt} />
              {active ? <DialogTitle>{product.title}</DialogTitle> : <h2 className="podbor-detail__title">{product.title}</h2>}
              {active ? (
                <DialogDescription>{why}</DialogDescription>
              ) : (
                <p className="podbor-detail__why">{why}</p>
              )}
              <p className="podbor-modal__details">{details}</p>
              {story.map((section) => (
                <section key={section.title} className="podbor-detail__section">
                  <h3>{section.title}</h3>
                  <div className={`podbor-detail__shots${section.images.length > 1 ? ' is-pair' : ''}`}>
                    {section.images.map((image) => (
                      <img key={image.src} src={assetUrl(image.src)} alt={image.alt} loading="lazy" decoding="async" />
                    ))}
                  </div>
                  <p>{section.text}</p>
                </section>
              ))}
              {offer({ price: product.price, term: product.term })}
              <button
                type="button"
                className="podbor-btn podbor-btn--green"
                onClick={() => onChoose(product.id)}
              >
                Выбрать это решение
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
