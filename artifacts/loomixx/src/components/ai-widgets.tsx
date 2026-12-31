import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { BrandSelect } from '@/components/brand-select';
import { LeadConsentNote } from '@/components/lead-consent-note';
import { LeadFloatArea, LeadNameField, PhoneField } from '@/components/lead-fields';
import { reachGoal } from '@/lib/metrika';
import { submitLumikBrief } from '@/lib/ai-bridge';
import { leadErrorMessage, postLead } from '@/lib/lead-submit';
import {
  countryById,
  detectCisCountry,
  formatE164,
  isCompletePhone,
  isValidEmail,
} from '@/lib/lead-channels';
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

function isNameField(field: AiFormField): boolean {
  return field.kind === 'text' && (field.id === 'name' || field.id === 'fio' || field.id === 'client_name' || /^имя$/i.test(field.label));
}

function isTaskField(field: AiFormField): boolean {
  return field.kind === 'textarea' || field.id === 'message' || field.id === 'comment';
}

function WidgetFloatText({
  id,
  name,
  value,
  onChange,
  placeholder,
  label,
  type = 'text',
  required,
  autoComplete,
  inputMode,
  maxLength,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: 'tel' | 'email' | 'text';
  maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;
  return (
    <div className={`lead-float ai-widget-float${lifted ? ' is-lifted' : ''}`}>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        required={required}
        maxLength={maxLength}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={lifted ? '' : placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(event.target.value)}
      />
      <label htmlFor={id} className="lead-float__label">
        {label}
      </label>
    </div>
  );
}

function WidgetForm({ widget, formKey }: { widget: AiWidgetForm; formKey: string }) {
  const [state, setState] = useState<LeadState>({ status: 'idle' });
  const [values, setValues] = useState<Record<string, string>>({});
  const [country, setCountry] = useState('RU');
  const [phone, setPhone] = useState('');
  const [trap, setTrap] = useState('');
  const meta = intentMeta(widget.intent);
  const leadForm = widget.intent !== 'brief';
  const submitLabel = widget.submitLabel || (widget.intent === 'brief' ? 'Отправить ответы' : 'Отправить заявку');
  const uid = useId();

  useEffect(() => {
    setCountry((current) => (current === 'RU' ? detectCisCountry() : current));
  }, []);

  const setValue = (id: string, value: string) => {
    setValues((current) => ({ ...current, [id]: value }));
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status === 'sending' || state.status === 'sent') return;

    const collected: Record<string, string> = {};
    for (const field of widget.fields) {
      if (field.kind === 'tel' && leadForm) {
        collected[field.id] = phone ? formatE164(phone, countryById(country)) : '';
      } else if (field.kind === 'checkboxes') {
        collected[field.id] = values[field.id] ?? '';
      } else {
        collected[field.id] = (values[field.id] ?? '').trim();
      }
    }

    if (widget.intent === 'brief') {
      const lines = widget.fields.map((field) => `${field.label}: ${collected[field.id] || '—'}`);
      submitLumikBrief(['Ответы на вопросы Люмика:', ...lines].join('\n'));
      setState({ status: 'sent' });
      return;
    }

    const name =
      collected.name ||
      collected.fio ||
      collected.client_name ||
      Object.values(collected).find((v) => v && !/^\+?\d[\d\s()-]{5,}$/.test(v)) ||
      '';
    const telField = widget.fields.find((field) => field.kind === 'tel');
    const emailField = widget.fields.find((field) => field.kind === 'email');
    const email = emailField ? collected[emailField.id] ?? '' : '';

    if (!name.trim()) {
      setState({ status: 'error', message: 'Укажите имя.' });
      return;
    }
    if (telField) {
      if (!isCompletePhone(phone, countryById(country))) {
        setState({ status: 'error', message: 'Укажите номер телефона полностью.' });
        return;
      }
    } else if (emailField) {
      if (!isValidEmail(email)) {
        setState({ status: 'error', message: 'Укажите корректную почту.' });
        return;
      }
    } else if (!collected.contact) {
      setState({ status: 'error', message: 'Укажите телефон или другой контакт.' });
      return;
    }

    const contact = telField
      ? formatE164(phone, countryById(country))
      : email || collected.contact || '';
    const note = collected.message || collected.comment || '';
    const messageLines = [
      meta.defaultMessage,
      note ? `Комментарий: ${note}` : '',
      ...widget.fields.map((field) => `${field.label}: ${collected[field.id] || '—'}`),
    ].filter(Boolean);

    const payload: Record<string, unknown> = {
      name: name.trim().slice(0, 100),
      contact: contact.slice(0, 200),
      kind: meta.kind,
      message: messageLines.join('\n').slice(0, 4000),
      page: typeof window !== 'undefined' ? window.location.pathname : '/',
      consent: 'yes',
      website: trap,
      source: 'lumik',
    };
    if (telField) {
      payload.channel = 'call';
      payload.country = country;
    } else if (emailField) {
      payload.channel = 'email';
    }

    setState({ status: 'sending' });
    try {
      await postLead(payload);
      setValues({});
      setPhone('');
      setTrap('');
      setState({ status: 'sent' });
      reachGoal('lead');
      reachGoal('lumik_lead');
    } catch (error) {
      setState({ status: 'error', message: leadErrorMessage(error) });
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
        {widget.fields.map((field) => {
          const fieldId = `${formKey}-${field.id}-${uid}`;
          if (field.kind === 'checkboxes') {
            const selected = new Set((values[field.id] ?? '').split(', ').filter(Boolean));
            return (
              <fieldset key={field.id} className="ai-widget-field">
                <legend>
                  {field.label}
                  {field.hint ? <span className="ai-widget-field__hint">{field.hint}</span> : null}
                </legend>
                <span className="ai-widget-checks">
                  {(field.options ?? []).map((option) => (
                    <label key={option} className="ai-widget-check">
                      <input
                        type="checkbox"
                        name={field.id}
                        value={option}
                        checked={selected.has(option)}
                        onChange={(event) => {
                          const next = new Set(selected);
                          if (event.target.checked) next.add(option);
                          else next.delete(option);
                          setValue(field.id, [...next].join(', '));
                        }}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </span>
              </fieldset>
            );
          }

          if (leadForm && isNameField(field)) {
            return (
              <LeadNameField
                key={field.id}
                value={values[field.id] ?? ''}
                placeholder="Как к Вам обращаться"
                label="Имя"
                testId={`ai-input-${field.id}`}
                onChange={(value) => setValue(field.id, value)}
              />
            );
          }

          if (leadForm && field.kind === 'tel') {
            return (
              <PhoneField
                key={field.id}
                countryId={country}
                phone={phone}
                testId={`ai-input-${field.id}`}
                onCountry={(next) => {
                  setCountry(next);
                  setPhone('');
                }}
                onPhone={setPhone}
              />
            );
          }

          if (leadForm && isTaskField(field)) {
            return (
              <LeadFloatArea
                key={field.id}
                name={field.id}
                value={values[field.id] ?? ''}
                placeholder="Расскажите коротко о задаче"
                label="Коротко о задаче"
                testId={`ai-input-${field.id}`}
                onChange={(value) => setValue(field.id, value)}
              />
            );
          }

          if (leadForm && (field.kind === 'text' || field.kind === 'email')) {
            return (
              <WidgetFloatText
                key={field.id}
                id={fieldId}
                name={field.id}
                value={values[field.id] ?? ''}
                placeholder={field.placeholder || field.label}
                label={field.label}
                type={fieldInputType(field.kind)}
                required={field.required !== false}
                autoComplete={field.kind === 'email' ? 'email' : 'on'}
                inputMode={field.kind === 'email' ? 'email' : 'text'}
                maxLength={200}
                onChange={(value) => setValue(field.id, value)}
              />
            );
          }

          if (field.kind === 'select') {
            return (
              <label key={field.id} className="ai-widget-field" htmlFor={fieldId}>
                <span>{field.label}</span>
                <BrandSelect
                  id={fieldId}
                  name={field.id}
                  value={values[field.id] ?? ''}
                  required={field.required !== false}
                  placeholder="Выберите"
                  options={(field.options ?? []).map((option) => ({ value: option, label: option }))}
                  onChange={(value) => setValue(field.id, value)}
                />
              </label>
            );
          }

          return (
            <label key={field.id} className="ai-widget-field" htmlFor={fieldId}>
              <span>{field.label}</span>
              {field.kind === 'textarea' ? (
                <textarea
                  id={fieldId}
                  name={field.id}
                  required={field.required !== false}
                  placeholder={field.placeholder}
                  rows={3}
                  maxLength={2000}
                  value={values[field.id] ?? ''}
                  onChange={(event) => setValue(field.id, event.target.value)}
                />
              ) : (
                <input
                  id={fieldId}
                  name={field.id}
                  type={fieldInputType(field.kind)}
                  required={field.required !== false}
                  placeholder={field.placeholder}
                  autoComplete={field.kind === 'tel' ? 'tel' : field.kind === 'email' ? 'email' : 'name'}
                  inputMode={field.kind === 'tel' ? 'tel' : undefined}
                  maxLength={field.kind === 'tel' ? 40 : 200}
                  value={values[field.id] ?? ''}
                  onChange={(event) => setValue(field.id, event.target.value)}
                />
              )}
            </label>
          );
        })}
      </div>
      {leadForm ? (
        <>
          <input
            className="ai-widget-trap"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={trap}
            onChange={(event) => setTrap(event.target.value)}
          />
        </>
      ) : null}
      <button type="submit" className="ai-widget-submit" disabled={state.status === 'sending'}>
        {state.status === 'sending' ? 'Отправляем…' : submitLabel}
      </button>
      {leadForm ? <LeadConsentNote buttonLabel={submitLabel} /> : null}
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
