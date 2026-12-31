import { Link } from 'wouter';

export function LeadConsentNote({
  buttonLabel = 'Связаться со мной',
  onNavigate,
}: {
  buttonLabel?: string;
  onNavigate?: () => void;
}) {
  return (
    <p className="lead-consent-note">
      Нажимая кнопку «{buttonLabel}», вы соглашаетесь на обработку персональных данных по{' '}
      <Link href="/privacy" onClick={() => onNavigate?.()}>политике</Link> и{' '}
      <Link href="/consent" onClick={() => onNavigate?.()}>согласию</Link>.
    </p>
  );
}
