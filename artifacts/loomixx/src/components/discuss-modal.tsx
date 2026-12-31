import { useEffect, useRef, useState, type FormEvent } from 'react';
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
import { DISCUSS_OPEN_EVENT, type DiscussOrigin } from '@/lib/discuss-bridge';
import { countryById, detectCisCountry, formatE164, normalizeTelegram } from '@/lib/lead-channels';
import { leadErrorMessage, postLead } from '@/lib/lead-submit';
import { reachGoal } from '@/lib/metrika';

type LeadStatus = { state: 'idle' | 'sending' | 'sent' } | { state: 'error'; message: string };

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
  if (btn) {
    const rect = btn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  return { x: window.innerWidth - 72, y: 36 };
}

export function DiscussModal() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LeadDraft>(emptyLeadDraft);
  const [trap, setTrap] = useState('');
  const [status, setStatus] = useState<LeadStatus>({ state: 'idle' });
  const originRef = useRef<DiscussOrigin | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<DiscussOrigin | undefined>).detail;
      originRef.current = detail && typeof detail.x === 'number' ? detail : fallbackOrigin();
      setOpen(true);
    };
    window.addEventListener(DISCUSS_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(DISCUSS_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    setDraft((current) => (current.phone || current.country !== 'RU' ? current : { ...current, country: detectCisCountry() }));
  }, []);

  const bindDialog = (node: HTMLDivElement | null) => {
    const origin = originRef.current;
    if (!node || !origin) return;
    node.style.setProperty('--discuss-dx', `${origin.x - window.innerWidth / 2}px`);
    node.style.setProperty('--discuss-dy', `${origin.y - window.innerHeight / 2}px`);
  };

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
      setOpen(false);
      setStatus({ state: 'sent' });
      reachGoal('lead');
    } catch (error) {
      setStatus({ state: 'error', message: leadErrorMessage(error) });
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          ref={bindDialog}
          className="discuss-dialog"
          overlayClassName="discuss-overlay"
          data-testid="dialog-discuss"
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
              <LeadConsentNote onNavigate={() => setOpen(false)} />
            </form>
          </div>
          <DiscussLumik />
        </DialogContent>
      </Dialog>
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
