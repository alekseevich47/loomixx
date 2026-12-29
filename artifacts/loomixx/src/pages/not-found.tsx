import { ArrowRight } from 'lucide-react';
import { Link } from 'wouter';
import { NotFoundLumik } from '@/components/not-found-lumik';
import { openLumik } from '@/lib/ai-bridge';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export default function NotFoundPage() {
  return (
    <main className="container-wide notfound">
      <div className="notfound-code" aria-hidden="true">
        <span className="notfound-digit">4</span>
        <NotFoundLumik />
        <span className="notfound-digit">4</span>
      </div>
      <h1>
        Ууупс.. Такая страница не{' '}
        <span className="notfound-title-end">
          найдена
          <img
            className="notfound-emoji"
            src={`${ASSET_BASE}assets/emoji/1f622.png`}
            alt=""
            width={36}
            height={36}
            decoding="async"
          />
        </span>
      </h1>
      <p className="notfound-lead">Кажется, кто-то допустил ошибку, мы постараемся с этим разобраться</p>
      <p className="notfound-chat">
        Но Вы можете пообщаться со мной
        <button
          type="button"
          className="notfound-chat__mark"
          aria-label="Открыть чат с Люмиком"
          data-testid="button-not-found-lumik"
          onClick={() => openLumik()}
        >
          <span className="ai-brand-mark" aria-hidden="true">
            l
          </span>
        </button>
        в чате ниже
      </p>
      <Link href="/" className="hero-cta" data-testid="link-not-found-home">
        На главную <ArrowRight size={16} />
      </Link>
    </main>
  );
}
