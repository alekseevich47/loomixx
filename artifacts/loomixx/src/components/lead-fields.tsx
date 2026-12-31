import { useId, useState } from 'react';
import { Mail } from 'lucide-react';
import { BrandSelect } from '@/components/brand-select';
import { CountryFlag } from '@/components/country-flag';
import {
  CIS_COUNTRIES,
  channelLabel,
  countryById,
  digitsOnly,
  formatNational,
  phonePlaceholder,
  isCompletePhone,
  isValidEmail,
  isValidTelegram,
  normalizeTelegram,
  stripDial,
  type LeadChannel,
} from '@/lib/lead-channels';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

const CHANNELS: LeadChannel[] = ['call', 'max', 'telegram', 'email'];

const COUNTRY_OPTIONS = CIS_COUNTRIES.map((item) => ({
  value: item.id,
  label: `${item.name}  +${item.dial}`,
  triggerLabel: `+${item.dial}`,
  icon: <CountryFlag id={item.id} title={item.name} />,
}));

export type LeadDraft = {
  name: string;
  channel: LeadChannel;
  country: string;
  phone: string;
  telegram: string;
  email: string;
};

export function emptyLeadDraft(): LeadDraft {
  return {
    name: '',
    channel: 'call',
    country: 'RU',
    phone: '',
    telegram: '',
    email: '',
  };
}

export function leadDraftError(draft: LeadDraft): string | null {
  if (!draft.name.trim()) return 'Укажите имя.';
  const country = countryById(draft.country);
  if (draft.channel === 'call' || draft.channel === 'max') {
    if (!isCompletePhone(draft.phone, country)) return 'Укажите номер телефона полностью.';
    return null;
  }
  if (draft.channel === 'telegram') {
    if (!isValidTelegram(draft.telegram)) return 'Укажите Telegram-аккаунт, например username.';
    return null;
  }
  if (!isValidEmail(draft.email)) return 'Укажите корректную почту.';
  return null;
}

export function LeadNameField({
  value,
  onChange,
  testId,
  placeholder = 'Ваше имя',
  label = 'Имя',
}: {
  value: string;
  onChange: (value: string) => void;
  testId?: string;
  placeholder?: string;
  label?: string;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;
  return (
    <div className={`lead-float${lifted ? ' is-lifted' : ''}`}>
      <input
        id={id}
        name="name"
        value={value}
        maxLength={100}
        autoComplete="name"
        placeholder={lifted ? '' : placeholder}
        data-testid={testId}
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

export function LeadFloatArea({
  value,
  onChange,
  testId,
  placeholder,
  label,
  name = 'message',
  maxLength = 2000,
}: {
  value: string;
  onChange: (value: string) => void;
  testId?: string;
  placeholder: string;
  label: string;
  name?: string;
  maxLength?: number;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;
  return (
    <div className={`lead-float lead-float--area${lifted ? ' is-lifted' : ''}`}>
      <textarea
        id={id}
        name={name}
        value={value}
        maxLength={maxLength}
        rows={3}
        placeholder={lifted ? '' : placeholder}
        data-testid={testId}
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

export function LeadChannelTabs({
  value,
  onChange,
}: {
  value: LeadChannel;
  onChange: (channel: LeadChannel) => void;
}) {
  return (
    <div className="lead-channels" role="tablist" aria-label="Как удобнее связаться">
      {CHANNELS.map((channel) => (
        <button
          key={channel}
          type="button"
          role="tab"
          aria-selected={value === channel}
          className={`lead-channels__btn${value === channel ? ' is-active' : ''}`}
          onClick={() => onChange(channel)}
        >
          {channelLabel(channel)}
        </button>
      ))}
    </div>
  );
}

export function PhoneField({
  countryId,
  phone,
  onCountry,
  onPhone,
  testId,
}: {
  countryId: string;
  phone: string;
  onCountry: (id: string) => void;
  onPhone: (digits: string) => void;
  testId?: string;
}) {
  const country = countryById(countryId);
  const display = formatNational(phone, country);
  return (
    <div className="lead-phone">
      <BrandSelect
        compact
        className="lead-phone__country"
        value={country.id}
        ariaLabel="Код страны"
        options={COUNTRY_OPTIONS}
        onChange={(next) => {
          onCountry(next);
        }}
      />
      <input
        type="tel"
        name="phone"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={phonePlaceholder(country)}
        value={display}
        data-testid={testId}
        onChange={(event) => {
          const raw = stripDial(digitsOnly(event.target.value), country).slice(0, country.nationalLen);
          onPhone(raw);
        }}
      />
    </div>
  );
}

export function LeadContactField({
  draft,
  onChange,
  testId,
}: {
  draft: LeadDraft;
  onChange: (next: LeadDraft) => void;
  testId?: string;
}) {
  if (draft.channel === 'call' || draft.channel === 'max') {
    return (
      <PhoneField
        countryId={draft.country}
        phone={draft.phone}
        testId={testId}
        onCountry={(country) => onChange({ ...draft, country, phone: '' })}
        onPhone={(phone) => onChange({ ...draft, phone })}
      />
    );
  }
  if (draft.channel === 'telegram') {
    return (
      <div className="lead-icon-field">
        <img src={`${ASSET_BASE}assets/telegram_logo.webp`} alt="" width={18} height={18} />
        <span className="lead-icon-field__prefix" aria-hidden="true">
          @
        </span>
        <input
          type="text"
          name="telegram"
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="username"
          value={draft.telegram}
          maxLength={32}
          data-testid={testId}
          onChange={(event) => onChange({ ...draft, telegram: normalizeTelegram(event.target.value) })}
        />
      </div>
    );
  }
  return (
    <div className="lead-icon-field">
      <Mail size={18} aria-hidden="true" />
      <input
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        placeholder="name@example.com"
        value={draft.email}
        maxLength={200}
        data-testid={testId}
        onChange={(event) => onChange({ ...draft, email: event.target.value })}
      />
    </div>
  );
}
