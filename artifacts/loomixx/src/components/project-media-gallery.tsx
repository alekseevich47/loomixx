import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { X } from 'lucide-react';

const SLIDE_MS = 5000;
const TIP_HOLD_MS = 3000;
/** Время входа spring (hold стартует после приземления) */
const TIP_ENTER_MS = 980;
const TIP_EXIT_MS = 900;

type GalleryImage = { src: string; alt: string };

type ProjectMediaGalleryProps = {
  images: GalleryImage[];
  /** Название проекта для подписей кнопок и lightbox */
  title: string;
  /** wide — 2400×900 (по умолчанию), banner — 16:9 промо */
  variant?: 'wide' | 'banner';
};

export function ProjectMediaGallery({ images, title, variant = 'wide' }: ProjectMediaGalleryProps) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [tipVisible, setTipVisible] = useState(() => !reduceMotion);

  const remainingRef = useRef(SLIDE_MS);
  const lastTickRef = useRef<number | null>(null);
  const indexRef = useRef(index);
  indexRef.current = index;

  const slideAlt = useCallback(
    (i: number) => images[i]?.alt || `${title}: изображение ${i + 1} из ${images.length}`,
    [images, title],
  );

  const goTo = useCallback((next: number) => {
    const len = images.length;
    if (len === 0) return;
    const normalized = ((next % len) + len) % len;
    setIndex(normalized);
    remainingRef.current = SLIDE_MS;
    setProgress(0);
    lastTickRef.current = null;
  }, [images.length]);

  useEffect(() => {
    if (reduceMotion) {
      setTipVisible(false);
      return;
    }
    const hideAt = window.setTimeout(() => setTipVisible(false), TIP_ENTER_MS + TIP_HOLD_MS);
    return () => window.clearTimeout(hideAt);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion || images.length < 2 || lightboxOpen) {
      lastTickRef.current = null;
      return;
    }

    let frame = 0;
    const tick = (now: number) => {
      if (lastTickRef.current == null) lastTickRef.current = now;
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      if (!hovered) {
        remainingRef.current -= delta;
        if (remainingRef.current <= 0) {
          const next = (indexRef.current + 1) % images.length;
          setIndex(next);
          remainingRef.current = SLIDE_MS;
          setProgress(0);
        } else {
          setProgress(1 - remainingRef.current / SLIDE_MS);
        }
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      lastTickRef.current = null;
    };
  }, [hovered, lightboxOpen, images.length, reduceMotion]);

  const openLightbox = (i: number) => {
    setLightboxIndex(i);
    setLightboxOpen(true);
  };

  if (images.length === 0) return null;

  return (
    <div className={`project-gallery${variant === 'banner' ? ' project-gallery--banner' : ''}`} data-testid="project-gallery">
      <div
        className="project-gallery__frame"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <AnimatePresence>
          {tipVisible ? (
            <motion.div
              key="gallery-tip"
              className="project-gallery__tip"
              initial={reduceMotion ? false : { y: '-100%', opacity: 0 }}
              animate={{
                y: 0,
                opacity: 1,
                transition: reduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 240, damping: 18, mass: 1.05 },
              }}
              exit={
                reduceMotion
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      /* клевок вниз (сверху уже есть запас затемнения за кадром) → полный уход вверх */
                      y: [0, '18%', '-110%'],
                      opacity: [1, 1, 0],
                      transition: {
                        duration: TIP_EXIT_MS / 1000,
                        times: [0, 0.28, 1],
                        ease: ['easeOut', [0.22, 1.55, 0.36, 1]],
                      },
                    }
              }
            >
              Наведите, чтобы приостановить переключение фотографий
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          className="project-gallery__stage"
          aria-label={`${title}: открыть изображение ${index + 1} из ${images.length}`}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          onClick={() => openLightbox(index)}
        >
          <div className="project-gallery__viewport">
            <AnimatePresence initial={false}>
              <motion.img
                key={images[index].src}
                src={images[index].src}
                alt={slideAlt(index)}
                className="project-gallery__image"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.25, 0.1, 0.25, 1] }}
                draggable={false}
              />
            </AnimatePresence>
          </div>
          {!reduceMotion && images.length > 1 ? (
            <div className="project-gallery__progress" aria-hidden="true">
              <span
                className={`project-gallery__progress-bar${hovered || lightboxOpen ? ' is-paused' : ''}`}
                style={{ width: `${Math.max(progress * 100, 0.8)}%` }}
              >
                <i className="project-gallery__progress-sheen" />
              </span>
            </div>
          ) : null}
        </button>
      </div>

      {images.length > 1 ? (
        <div className="project-gallery__dots" role="tablist" aria-label="Слайды проекта">
          {images.map((image, i) => (
            <button
              key={image.src}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={image.alt}
              className={`project-gallery__dot${i === index ? ' is-active' : ''}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      ) : null}

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent
          className={`project-lightbox border-0 bg-transparent p-0 shadow-none sm:rounded-none max-w-none w-screen h-[100dvh] max-h-[100dvh] left-0 top-0 translate-x-0 translate-y-0 overflow-hidden gap-0 [&>button]:hidden${variant === 'banner' ? ' project-lightbox--banner' : ''}`}
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Полноэкранный просмотр. Автосмена отключена. Выберите миниатюру внизу.
          </DialogDescription>
          <div className="project-lightbox__inner">
            <DialogClose className="project-lightbox__close" aria-label="Закрыть">
              <X size={20} />
            </DialogClose>
            <div className="project-lightbox__stage">
              <div className="project-lightbox__frame">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={images[lightboxIndex].src}
                    src={images[lightboxIndex].src}
                    alt={slideAlt(lightboxIndex)}
                    className="project-lightbox__image"
                    initial={reduceMotion ? false : { opacity: 0.35 }}
                    animate={{ opacity: 1 }}
                    exit={reduceMotion ? undefined : { opacity: 0.35 }}
                    transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.25, 0.1, 0.25, 1] }}
                    draggable={false}
                  />
                </AnimatePresence>
              </div>
            </div>
            {images.length > 1 ? (
              <div className="project-lightbox__thumbs" role="list">
                {images.map((image, i) => (
                  <button
                    key={image.src}
                    type="button"
                    role="listitem"
                    className={`project-lightbox__thumb${i === lightboxIndex ? ' is-active' : ''}`}
                    aria-label={image.alt}
                    aria-current={i === lightboxIndex ? 'true' : undefined}
                    onClick={() => setLightboxIndex(i)}
                  >
                    <img src={image.src} alt="" draggable={false} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
