import { type ReactNode } from 'react';
import { AiScrollBox } from '@/components/ai-scroll-box';
import { DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useSwipeDeck } from '@/hooks/use-swipe-deck';
import { getPodborProduct, isPodborProductId } from '@/lib/podbor-catalog';
import { fallbackDetails, fallbackWhy } from '@/lib/podbor-match';
import { PODBOR_STORIES } from '@/lib/podbor-stories';
import type { PodborAnswers, PodborRecommendation } from '@/lib/podbor-types';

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
  const swipe = useSwipeDeck({ count, index, onIndex, reduceMotion, enabled: count > 1 });
  const current = recommendations[wrapIndex(index, count)] ?? recommendations[0];
  const currentProduct = current && isPodborProductId(current.productId) ? getPodborProduct(current.productId) : null;
  const currentWhy = current ? current.why || fallbackWhy(current.productId, answers) : '';

  if (!current || !currentProduct) {
    return <DialogTitle>Решение</DialogTitle>;
  }

  const slides = count < 2 ? [0] : [-1, 0, 1];

  return (
    <div
      ref={swipe.viewportRef}
      className={`podbor-detail${swipe.dragging ? ' is-dragging' : ''}`}
      {...swipe.swipeProps}
    >
      <DialogTitle className="sr-only">{currentProduct.title}</DialogTitle>
      <DialogDescription className="sr-only">{currentWhy}</DialogDescription>
      <div
        className={`podbor-detail__track${swipe.animate ? ' is-animating' : ''}${count < 2 ? ' is-single' : ''}`}
        style={{
          transform: count < 2
            ? 'none'
            : `translate3d(calc(-100% / 3 + ${swipe.drag}px), 0, 0)`,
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
            <article
              key={product.id}
              className="podbor-detail__slide"
              aria-hidden={!active}
            >
              <AiScrollBox className="podbor-detail__scroll" syncKey={`${product.id}:${details.length}`}>
                <img className="podbor-detail__cover" src={assetUrl(product.image)} alt={product.imageAlt} draggable={false} />
                <h2 className="podbor-detail__title">{product.title}</h2>
                <p className="podbor-detail__why">{why}</p>
                <p className="podbor-modal__details">{details}</p>
                {story.map((section) => (
                  <section key={section.title} className="podbor-detail__section">
                    <h3>{section.title}</h3>
                    <div className={`podbor-detail__shots${section.images.length > 1 ? ' is-pair' : ''}`}>
                      {section.images.map((image) => (
                        <img key={image.src} src={assetUrl(image.src)} alt={image.alt} loading="lazy" decoding="async" draggable={false} />
                      ))}
                    </div>
                    <p>{section.text}</p>
                  </section>
                ))}
                {offer({ price: product.price, term: product.term })}
                <button
                  type="button"
                  className="podbor-btn podbor-btn--green"
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    if (swipe.consumeClick()) return;
                    onChoose(product.id);
                  }}
                >
                  Выбрать это решение
                </button>
              </AiScrollBox>
            </article>
          );
        })}
      </div>
    </div>
  );
}
