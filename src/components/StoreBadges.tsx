// src/components/StoreBadges.tsx
// Shared Steam button with optional price, used by Hero and the GameDetail CTA bars.

import { useEffect, useState } from 'react';
import type { Game } from '../data/games';
import { buildTrackedUrl } from '../utils/utm';
import { getStoredUtms, type InboundUtms } from '../utils/utmSession';

interface Props {
  game: Game;
  /** Button placement tag, e.g. 'hero-cta' or 'detail-top-cta' */
  utmContent: string;
  /** Page path tag for utm_term, e.g. 'site-home' */
  path?: string;
  /** Badge height class, e.g. 'h-[40px]' or 'h-[48px]' */
  badgeHeight?: string;
  /** Whether to show the price next to the button */
  showPrice?: boolean;
}

export default function StoreBadges({ game, utmContent, path = 'site-game', badgeHeight = 'h-[40px]', showPrice = false }: Props) {
  const [inbound, setInbound] = useState<InboundUtms | null>(null);

  useEffect(() => {
    setInbound(getStoredUtms());
  }, []);

  const steam = game.platforms.steam;
  if (!steam) return null;

  const sale = game.sale?.platform === 'steam' ? game.sale : undefined;

  return (
    <div className="store-badge-row">
      {showPrice && game.price && (
        <span
          className="font-body font-semibold text-[12px] sm:mr-1"
          style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
        >
          {sale ? (
            <>
              <span style={{ textDecoration: 'line-through', opacity: 0.6 }}>{game.price}</span>
              {' '}
              <span style={{ color: 'var(--accent)' }}>{sale.salePrice}</span>
            </>
          ) : (
            game.price
          )}
        </span>
      )}
      <a
        href={buildTrackedUrl(steam.url, { placement: utmContent, path, inbound })}
        target="_blank"
        rel="noopener noreferrer"
        data-placement={utmContent}
        data-path={path}
        aria-label="Available on Steam"
      >
        <div
          className={`store-badge-primary ${badgeHeight} px-4 flex items-center justify-center gap-2.5`}
          style={{ borderRadius: '0', position: 'relative' }}
        >
          {sale && (
            <span className="sale-tag">
              -{sale.percent}%
            </span>
          )}
          <img src="/500px-Steam_icon_logo.svg.png" alt="" width={20} height={20} className="w-5 h-5 object-contain" />
          <div className="flex flex-col items-start leading-tight" style={{ minWidth: '108px' }}>
            <span style={{
              fontSize: '8px',
              color: 'rgba(255,255,255,0.7)',
              letterSpacing: '0.5px',
            }}>
              AVAILABLE ON
            </span>
            <span style={{
              fontSize: '14px',
              color: 'var(--accent-text)',
              fontWeight: 600,
              fontFamily: 'var(--font-body)',
            }}>
              Steam
            </span>
          </div>
        </div>
      </a>
    </div>
  );
}
