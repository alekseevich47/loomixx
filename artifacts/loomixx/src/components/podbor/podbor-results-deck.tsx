import { type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useSwipeDeck } from '@/hooks/use-swipe-deck';
import { getPodborProduct, isPodborProductId } from '@/lib/podbor-catalog';
import { fallbackWhy } from '@/lib/podbor-match';
import type { PodborAnswers, PodborRecommendation } from '@/lib/podbor-types';

type OfferProps = { price: string; term: string };

function wrapIndex(index: number, count: number) {
  return ((index % count) + count) % count;
}

export function PodborResultsDeck({
  recommendations,
  index,
  answers,
  reduceMotion,
  assetUrl,
  offer,
  onIndex,
  onOpen,
}: {
  recommendations: PodborRecommendation[];
  index: number;
  answers: PodborAnswers;
  reduceMotion: boolean | null;
  assetUrl: (path: string) => string;
  offer: (props: OfferProps) => ReactNode;
  onIndex: (next: number) => void;
  onOpen: (rec: PodborRecommendation) => void;
}) {
  const count = recommendations.length;
  const swipe = useSwipeDeck({ count, index, onIndex, reduceMotion, enabled: count > 1 });
  const slides = count < 2 ? [0] : [-1, 0, 1];

  const openIfTap = (rec: PodborRecommendation) => {
    if (swipe.consumeClick()) return;
    onOpen(rec);
  };

  return (
    <div
      ref={swipe.viewportRef}
      className={`podbor-results-deck${swipe.dragging ? ' is-dragging' : ''}`}
      {...swipe.swipeProps}
    >
      <div
        className={`podbor-results-deck__track${swipe.animate ? ' is-animating' : ''}${count < 2 ? ' is-single' : ''}`}
        style={{
          transform: count < 2
            ? 'none'
            : `translate3d(calc(-100% / 3 + ${swipe.drag}px), 0, 0)`,
        }}
      >
        {slides.map((offset) => {
          const recIndex = wrapIndex(index + offset, count);
          const rec = recommendations[recIndex];
          const product = rec && isPodborProductId(rec.productId) ? getPodborProduct(rec.productId) : null;
          if (!rec || !product) return null;
          const why = rec.why || fallbackWhy(rec.productId, answers) || product.short;
          const active = offset === 0;
          return (
            <article
              key={product.id}
              className="podbor-card"
              aria-hidden={!active}
            >
              <div className="podbor-card__badges">
                {product.id === 'mini-app' ? <span className="podbor-badge podbor-badge--hit">Хит</span> : null}
                {recIndex === 0 ? <span className="podbor-badge podbor-badge--rec">Рекомендуем</span> : null}
              </div>
              <button
                type="button"
                className="podbor-card__hit"
                tabIndex={active ? 0 : -1}
                onClick={() => openIfTap(rec)}
              >
                <img src={assetUrl(product.image)} alt={product.imageAlt} draggable={false} />
                <h2>{product.title}</h2>
                <p>{why}</p>
              </button>
              {offer({ price: product.price, term: product.term })}
              <div className="podbor-results__nav">
                <button
                  type="button"
                  className="podbor-btn podbor-btn--green podbor-results__shift"
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    if (swipe.consumeClick()) return;
                    onIndex(wrapIndex(index - 1, count));
                  }}
                  aria-label="Предыдущее решение"
                  data-testid={active ? 'button-podbor-prev' : undefined}
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  type="button"
                  className="podbor-btn podbor-btn--green podbor-results__more"
                  tabIndex={active ? 0 : -1}
                  onClick={() => openIfTap(rec)}
                >
                  Подробнее
                </button>
                <button
                  type="button"
                  className="podbor-btn podbor-btn--green podbor-results__shift"
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    if (swipe.consumeClick()) return;
                    onIndex(wrapIndex(index + 1, count));
                  }}
                  aria-label="Следующее решение"
                  data-testid={active ? 'button-podbor-next-rec' : undefined}
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
