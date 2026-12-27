import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { reachGoal } from '@/lib/metrika';
import { submitLumikBrief } from '@/lib/ai-bridge';
import {
  isExternalHref,
  resolveAiAsset,
  type AiFormField,
  type AiWidget,
  type AiWidgetCard,
  type AiWidgetForm,
  type AiWidgetImage,
  type AiWidgetTable,
} from '@/lib/ai-widgets';

const LEAD_EMAIL = 'loomixx.dev@yandex.ru';
const API_BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

type LeadState = { status: 'idle' } | { status: 'sending' } | { status: 'sent' } | { status: 'error'; message: string };

function WidgetTable({ widget }: { widget: AiWidgetTable }) {
  return (
    <div className="ai-widget ai-widget-table" role="table">
      <div className="ai-widget-table__scroll">
        <table>
          <thead>
            <tr>
              {widget.headers.map((header) => (
                <th key={header} scope="col">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {widget.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WidgetImage({ widget }: { widget: AiWidgetImage }) {
  const src = resolveAiAsset(widget.asset);
  if (!src) return null;
  return (
    <figure className="ai-widget ai-widget-image">
      <img src={src} alt={widget.alt} loading="lazy" decoding="async" />
    </figure>
  );
}

function WidgetCard({ widget }: { widget: AiWidgetCard }) {
  const src = widget.asset ? resolveAiAsset(widget.asset) : null;
  const external = isExternalHref(widget.href);
  const body = (
    <>
      {src ? (
        <span className="ai-widget-card__media" aria-hidden="true">
          <img src={src} alt="" loading="lazy" decoding="async" />
        </span>
      ) : null}
      <span className="ai-widget-card__body">
        <span className="ai-widget-card__title">
          {widget.title}
          <ArrowUpRight size={14} strokeWidth={2.25} aria-hidden />
        </span>
        {widget.description ? <span className="ai-widget-card__desc">{widget.description}</span> : null}
      </span>
    </>
  );

  if (external) {
    return (
      <a className="ai-widget ai-widget-card" href={widget.href} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  }

  return (
    <Link
      className="ai-widget ai-widget-card"
      href={widget.href}
      data-testid={widget.href === '/podbor' ? 'ai-widget-card-podbor' : undefined}
    >
      {body}
    </Link>
  );
}

function fieldInputType(kind: AiFormField['kind']): string {
  if (kind === 'tel') return 'tel';
  if (kind === 'email') return 'email';
  return 'text';
}

function intentMeta(intent: AiWidgetForm['intent']): { kind: string; defaultMessage: string } {
  if (intent === 'contact') {
    return {
      kind: 'Заявка из чата Люмика',
      defaultMessage: 'Клиент оставил контакты через чат Люмика и хочет обсудить задачу.',
    };
  }
  return {
    kind: 'Перезвон / Люмик',
    defaultMessage: 'Клиент просит перезвонить / связаться — заявка из чата Люмика.',
  };
}

function WidgetForm({ widget, formKey }: { widget: AiWidgetForm; formKey: string }) {
  const [state, setState] = useState<LeadState>({ status: 'idle' });
  const meta = intentMeta(widget.intent);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status === 'sending' || state.status === 'sent') return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const values: Record<string, string> = {};
    for (const field of widget.fields) {
      values[field.id] = field.kind === 'checkboxes'
        ? data.getAll(field.id).map((item) => String(item).trim()).filter(Boolean).join(', ')
        : String(data.get(field.id) ?? '').trim();
    }

    if (widget.intent === 'brief') {
      const lines = widget.fields.map((field) => `${field.label}: ${values[field.id] || '—'}`);
      submitLumikBrief(['Ответы на вопросы Люмика:', ...lines].join('\n'));
      setState({ status: 'sent' });
      return;
    }

    const name =
      values.name ||
      values.fio ||
      values.client_name ||
      Object.values(values).find((v) => v && !/^\+?\d[\d\s()-]{5,}$/.test(v)) ||
      'Клиент';
    const phone =
      values.phone ||
      values.tel ||
      values.contact ||
      Object.values(values).find((v) => /^\+?\d[\d\s()-]{5,}$/.test(v)) ||
      '';
    const note = values.message || values.comment || '';

    if (!phone && !values.email && !values.contact) {
      setState({ status: 'error', message: 'Укажите телефон или другой контакт.' });
      return;
    }

    const contact = phone || values.email || values.contact || '';
    const messageLines = [
      meta.defaultMessage,
      note ? `Комментарий: ${note}` : '',
      ...widget.fields.map((field) => `${field.label}: ${values[field.id] || '—'}`),
    ].filter(Boolean);

    const payload = {
      name: name.slice(0, 100),
      contact: contact.slice(0, 200),
      kind: meta.kind,
      message: messageLines.join('\n').slice(0, 4000),
      page: typeof window !== 'undefined' ? window.location.pathname : '/',
      consent: data.get('consent') === 'yes' ? 'yes' : '',
      website: String(data.get('website') ?? ''),
      source: 'lumik',
    };

    setState({ status: 'sending' });
    try {
      const response = await fetch(`${API_BASE}/api/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Не удалось отправить. Напишите на ${LEAD_EMAIL}.`);
      }
      form.reset();
      setState({ status: 'sent' });
      reachGoal('lead');
      reachGoal('lumik_lead');
    } catch (error) {
      const message =
        error instanceof Error && error.message !== 'Failed to fetch'
          ? error.message
          : `Нет связи с сервером. Напишите на ${LEAD_EMAIL}.`;
      setState({ status: 'error', message });
    }
  }

  if (state.status === 'sent') {
    return (
      <div className="ai-widget ai-widget-form ai-widget-form--sent" role="status">
        <strong>{widget.intent === 'brief' ? 'Ответы отправлены.' : 'Заявка отправлена.'}</strong>
        <span>{widget.intent === 'brief' ? 'Люмик учтёт их в следующем ответе.' : 'Спасибо! Николай ответит в течение рабочего дня.'}</span>
      </div>
    );
  }

  return (
    <form className={`ai-widget ai-widget-form${widget.intent === 'brief' ? ' ai-widget-form--brief' : ''}`} onSubmit={onSubmit} data-testid={`ai-form-${formKey}`}>
      {widget.title ? <p className="ai-widget-form__title">{widget.title}</p> : null}
      <div className="ai-widget-form__fields">
        {widget.fields.map((field) => field.kind === 'checkboxes' ? (
          <fieldset key={field.id} className="ai-widget-field">
            <legend>
              {field.label}
              {field.hint ? <span className="ai-widget-field__hint">{field.hint}</span> : null}
            </legend>
            <span className="ai-widget-checks">
              {(field.options ?? []).map((option) => (
                <label key={option} className="ai-widget-check">
                  <input type="checkbox" name={field.id} value={option} />
                  <span>{option}</span>
                </label>
              ))}
            </span>
          </fieldset>
        ) : (
          <label key={field.id} className="ai-widget-field" htmlFor={`${formKey}-${field.id}`}>
            <span>{field.label}</span>
            {field.kind === 'textarea' ? (
              <textarea
                id={`${formKey}-${field.id}`}
                name={field.id}
                required={field.required !== false}
                placeholder={field.placeholder}
                rows={3}
                maxLength={2000}
              />
            ) : field.kind === 'select' ? (
              <select
                id={`${formKey}-${field.id}`}
                name={field.id}
                required={field.required !== false}
                defaultValue=""
              >
                <option value="" disabled>
                  Выберите
                </option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`${formKey}-${field.id}`}
                name={field.id}
                type={fieldInputType(field.kind)}
                required={field.required !== false}
                placeholder={field.placeholder}
                autoComplete={field.kind === 'tel' ? 'tel' : field.kind === 'email' ? 'email' : 'name'}
                inputMode={field.kind === 'tel' ? 'tel' : undefined}
                maxLength={field.kind === 'tel' ? 40 : 200}
              />
            )}
          </label>
        ))}
      </div>
      {widget.intent === 'brief' ? null : (
        <>
          <label className="ai-widget-consent">
            <input type="checkbox" name="consent" value="yes" required />
            <span>
              Соглашаюсь на обработку персональных данных по{' '}
              <Link href="/privacy">политике</Link> и <Link href="/consent">согласию</Link>
            </span>
          </label>
          <input className="ai-widget-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        </>
      )}
      <button type="submit" className="ai-widget-submit" disabled={state.status === 'sending'}>
        {state.status === 'sending' ? 'Отправляем…' : widget.submitLabel || (widget.intent === 'brief' ? 'Отправить ответы' : 'Отправить заявку')}
      </button>
      {state.status === 'error' ? (
        <p className="ai-widget-form__error" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

export function AiWidgets({ widgets, messageId }: { widgets: AiWidget[]; messageId: string }) {
  if (!widgets.length) return null;
  return (
    <div className="ai-widgets">
      {widgets.map((widget, index) => {
        const key = `${messageId}-${index}-${widget.type}`;
        if (widget.type === 'table') return <WidgetTable key={key} widget={widget} />;
        if (widget.type === 'image') return <WidgetImage key={key} widget={widget} />;
        if (widget.type === 'card') return <WidgetCard key={key} widget={widget} />;
        if (widget.type === 'form') return <WidgetForm key={key} widget={widget} formKey={key} />;
        return null;
      })}
    </div>
  );
}
