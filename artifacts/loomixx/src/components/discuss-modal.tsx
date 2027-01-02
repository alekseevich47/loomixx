import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { DiscussLumik } from '@/components/discuss-lumik';
import { LeadConsentNote } from '@/components/lead-consent-note';
import {
  LeadChannelTabs,
  LeadContactField,
  LeadNameField,
  emptyLeadDraft,
  leadDraftError,
  type LeadDraft,
} from '@/components/lead-fields';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DISCUSS_OPEN_EVENT,
  clearDiscussOriginNode,
  normalizeDiscussOrigin,
  originFromElement,
  peekDiscussOriginNode,
  type DiscussOrigin,
} from '@/lib/discuss-bridge';
import { DiscussFlow } from '@/lib/discuss-flow';
import { countryById, detectCisCountry, formatE164, normalizeTelegram } from '@/lib/lead-channels';
import { leadErrorMessage, postLead } from '@/lib/lead-submit';
import { reachGoal } from '@/lib/metrika';

type LeadStatus = { state: 'idle' | 'sending' | 'sent' } | { state: 'error'; message: string };
type DiscussPhase = 'closed' | 'opening' | 'open' | 'closing';

const POINTS = [
  'Разберём задачу и подходящий формат продукта',
  'Посмотрим текущий сайт или процесс, если он уже есть',
  'Предложим цели, сроки и объём работ',
  'Обсудим бюджет и этапы запуска',
  'Пришлём понятные варианты следующего шага',
];

function contactValue(draft: LeadDraft): string {
  if (draft.channel === 'telegram') return `@${normalizeTelegram(draft.telegram)}`;
  if (draft.channel === 'email') return draft.email.trim();
  return formatE164(draft.phone, countryById(draft.country));
}

function fallbackOrigin(): DiscussOrigin {
  const btn =
    document.querySelector<HTMLElement>('[data-testid="link-contact-header"]') ??
    document.querySelector<HTMLElement>('[data-testid="link-mobile-contact"]');
  return originFromElement(btn) ?? normalizeDiscussOrigin({ x: window.innerWidth - 72, y: 36 });
}

function paintGhost(ghost: HTMLElement, origin: DiscussOrigin, originNode: HTMLElement | null) {
  ghost.replaceChildren();
  if (originNode?.isConnected) {
    const clone = originNode.cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.removeAttribute('data-testid');
    clone.setAttribute('aria-hidden', 'true');
    clone.tabIndex = -1;
    clone.style.pointerEvents = 'none';
    clone.style.margin = '0';
    clone.style.transform = 'none';
    clone.style.width = '100%';
    clone.style.height = '100%';
    ghost.append(clone);
    return;
  }
  ghost.textContent = origin.label;
  ghost.style.background = origin.fill;
  ghost.style.color = origin.color;
}

export function DiscussModal() {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<DiscussPhase>('closed');
  const [draft, setDraft] = useState<LeadDraft>(emptyLeadDraft);
  const [trap, setTrap] = useState('');
  const [status, setStatus] = useState<LeadStatus>({ state: 'idle' });
  const originRef = useRef<DiscussOrigin | null>(null);
  const originNodeRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const flowRef = useRef<DiscussFlow | null>(null);
  const afterCloseRef = useRef<(() => void) | null>(null);
  const phaseRef = useRef<DiscussPhase>('closed');
  const morphing = phase === 'opening' || phase === 'closing';

  phaseRef.current = phase;

  const hideOrigin = (hide: boolean) => {
    const node = originNodeRef.current;
    if (!node?.isConnected) return;
    node.style.opacity = hide ? '0' : '';
    node.style.pointerEvents = hide ? 'none' : '';
  };

  const settleOpen = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      flowRef.current?.clearDialog(dialog);
      dialog.classList.remove('is-flow', 'is-flow-prep');
      dialog.style.pointerEvents = 'auto';
    }
    setPhase('open');
  };

  const settleClosed = () => {
    hideOrigin(false);
    flowRef.current?.stop();
    setOpen(false);
    setPhase('closed');
    const after = afterCloseRef.current;
    afterCloseRef.current = null;
    after?.();
  };

  const requestClose = (after?: () => void) => {
    if (phaseRef.current === 'closed' || phaseRef.current === 'closing') {
      if (after) afterCloseRef.current = after;
      return;
    }
    if (after) afterCloseRef.current = after;
    if (reduceMotion || !originRef.current) {
      settleClosed();
      return;
    }
    hideOrigin(true);
    setPhase('closing');
  };

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<DiscussOrigin | undefined>).detail;
      originRef.current = detail && typeof detail.x === 'number' ? normalizeDiscussOrigin(detail) : fallbackOrigin();
      originNodeRef.current = peekDiscussOriginNode();
      afterCloseRef.current = null;
      hideOrigin(true);
      setOpen(true);
      setPhase(reduceMotion ? 'open' : 'opening');
    };
    window.addEventListener(DISCUSS_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener(DISCUSS_OPEN_EVENT, onOpen);
      flowRef.current?.stop();
      hideOrigin(false);
    };
  }, [reduceMotion]);

  useEffect(() => {
    setDraft((current) => (current.phone || current.country !== 'RU' ? current : { ...current, country: detectCisCountry() }));
  }, []);

  useLayoutEffect(() => {
    if (!morphing) return;
    let cancelled = false;
    let tries = 0;
    const flow = flowRef.current ?? new DiscussFlow();
    flowRef.current = flow;

    const onResize = () => {
      if (!dialogRef.current || !originRef.current) return;
      flow.measure(originRef.current, dialogRef.current);
      flow.put();
    };

    const start = () => {
      if (cancelled) return;
      const dialog = dialogRef.current;
      const path = pathRef.current;
      const ghost = ghostRef.current;
      const origin = originRef.current;
      if (!dialog || !path || !ghost || !origin) {
        if (tries++ < 12) requestAnimationFrame(start);
        return;
      }
      paintGhost(ghost, origin, originNodeRef.current);
      const overlay = document.querySelector<HTMLElement>('.discuss-overlay');
      if (overlay) overlay.style.opacity = phase === 'opening' ? '0' : '1';
      dialog.classList.add('is-flow');
      flow.bind({ dialog, path, ghost });
      flow.measure(origin, dialog);
      window.addEventListener('resize', onResize);
      if (phase === 'opening') {
        if (!flow.open && flow.t.x === 0) flow.snap(false);
        flow.put();
        flow.turn(true, settleOpen);
      } else {
        if (flow.t.x > 0.98) flow.snap(true);
        flow.put();
        flow.turn(false, settleClosed);
      }
    };

    start();
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      flow.stop();
    };
    // settleOpen/settleClosed close over latest hide/status; phase drives the morph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [morphing, phase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.state === 'sending') return;
    const error = leadDraftError(draft);
    if (error) {
      setStatus({ state: 'error', message: error });
      return;
    }
    setStatus({ state: 'sending' });
    try {
      await postLead({
        name: draft.name.trim(),
        channel: draft.channel,
        country: draft.country,
        contact: contactValue(draft),
        kind: 'Обсудить проект',
        message: 'Заявка из формы «Обсудить проект». Клиент хочет связаться и обсудить детали.',
        page: window.location.pathname,
        consent: 'yes',
        website: trap,
        source: 'discuss',
      });
      setDraft(emptyLeadDraft());
      setTrap('');
      setStatus({ state: 'idle' });
      requestClose(() => {
        setStatus({ state: 'sent' });
        reachGoal('lead');
      });
    } catch (error) {
      setStatus({ state: 'error', message: leadErrorMessage(error) });
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
      >
        <DialogContent
          ref={dialogRef}
          className={`discuss-dialog${morphing ? ' is-flow' : ''}${phase === 'opening' ? ' is-flow-prep' : ''}`}
          overlayClassName="discuss-overlay"
          data-testid="dialog-discuss"
          onOpenAutoFocus={(event) => {
            if (phaseRef.current !== 'open') event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            const node = originNodeRef.current;
            originNodeRef.current = null;
            clearDiscussOriginNode();
            if (node?.isConnected) {
              event.preventDefault();
              node.focus();
            }
          }}
        >
          <DialogTitle className="sr-only">Обсудить проект</DialogTitle>
          <DialogDescription className="sr-only">
            Оставьте имя и удобный канал связи — студия свяжется, чтобы обсудить детали.
          </DialogDescription>
          <div className="discuss-dialog__grid">
            <div className="discuss-dialog__story">
              <h2>
                Свяжемся,
                <br />
                чтобы обсудить
                <br />
                детали
              </h2>
              <p className="discuss-dialog__also">А также:</p>
              <ul>
                {POINTS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <form className="discuss-dialog__form" onSubmit={handleSubmit} data-testid="form-discuss">
              <p className="discuss-dialog__hint">Как вам удобнее связаться?</p>
              <LeadChannelTabs value={draft.channel} onChange={(channel) => setDraft({ ...draft, channel })} />
              <LeadNameField
                value={draft.name}
                onChange={(name) => setDraft({ ...draft, name })}
                testId="input-discuss-name"
              />
              <LeadContactField draft={draft} onChange={setDraft} testId="input-discuss-contact" />
              <input
                className="form-trap"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={trap}
                onChange={(event) => setTrap(event.target.value)}
              />
              <button
                type="submit"
                className="lead-submit"
                disabled={status.state === 'sending'}
                data-testid="button-discuss-submit"
              >
                {status.state === 'sending' ? 'Отправляем…' : 'Связаться со мной'}
              </button>
              <LeadConsentNote onNavigate={() => requestClose()} />
            </form>
          </div>
          <DiscussLumik />
        </DialogContent>
      </Dialog>
      {morphing
        ? createPortal(
            <div className="discuss-morph" aria-hidden="true">
              <svg>
                <path ref={pathRef} />
              </svg>
              <div ref={ghostRef} className="discuss-morph__ghost" />
            </div>,
            document.body,
          )
        : null}
      <Dialog
        open={status.state === 'sent' || status.state === 'error'}
        onOpenChange={(next) => {
          if (!next) setStatus({ state: 'idle' });
        }}
      >
        <DialogContent
          className={status.state === 'error' ? 'lead-success-dialog lead-success-dialog--error' : 'lead-success-dialog'}
          overlayClassName="lead-success-overlay"
          data-testid={status.state === 'error' ? 'status-discuss-error' : 'status-discuss-success'}
        >
          {status.state === 'error' ? (
            <>
              <DialogTitle className="lead-success-dialog__title">Не получилось отправить</DialogTitle>
              <DialogDescription className="lead-success-dialog__text">{status.message}</DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle className="lead-success-dialog__title">Заявка отправлена</DialogTitle>
              <DialogDescription className="lead-success-dialog__text">Скоро с вами свяжутся.</DialogDescription>
            </>
          )}
          <DialogClose asChild>
            <button type="button" className="hero-cta lead-success-dialog__cta">
              Понятно
            </button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
