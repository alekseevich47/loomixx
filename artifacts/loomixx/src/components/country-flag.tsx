const FLAG_SRC: Record<string, string> = {
  RU: 'assets/flags/ru.png',
  BY: 'assets/flags/by.png',
  KZ: 'assets/flags/kz.png',
  UZ: 'assets/flags/uz.png',
};

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export function CountryFlag({ id, title }: { id: string; title?: string }) {
  const file = FLAG_SRC[id] ?? FLAG_SRC.RU!;
  return (
    <img
      className="country-flag"
      src={`${ASSET_BASE}${file}`}
      alt=""
      title={title}
      aria-hidden="true"
      draggable={false}
    />
  );
}
