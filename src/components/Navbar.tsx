import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import {
  LOCAL_LOGO_URL,
  OFFICIAL_LOGO_URL,
  SECTION_ANCHORS,
  type SectionAnchor,
} from '../data/products';

interface NavbarProps {
  activeSection: SectionAnchor['id'];
  cartCount: number;
  badgeBumpKey: number;
  isMobile: boolean;
  introComplete: boolean;
  reducedMotion: boolean;
  onNavigate: (id: SectionAnchor['id']) => void;
  onCartClick: () => void;
  onRegisterCartButton: (el: HTMLButtonElement | null) => void;
}

export function Navbar({
  activeSection,
  cartCount,
  badgeBumpKey,
  isMobile,
  introComplete,
  reducedMotion,
  onNavigate,
  onCartClick,
  onRegisterCartButton,
}: NavbarProps) {
  const [logoSrc, setLogoSrc] = useState(OFFICIAL_LOGO_URL);
  const [logoFailed, setLogoFailed] = useState(false);

  // Cart badge bounce ref (1 -> 1.5 -> 1 over 350ms)
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const lastBumpRef = useRef(badgeBumpKey);

  // Animated active indicator metrics for desktop pill
  const desktopListRef = useRef<HTMLDivElement | null>(null);
  const desktopLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [desktopIndicator, setDesktopIndicator] = useState({ left: 0, width: 0, ready: false });

  // Animated active indicator metrics for mobile bottom pill
  const mobileListRef = useRef<HTMLDivElement | null>(null);
  const mobileLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [mobileIndicator, setMobileIndicator] = useState({ left: 0, width: 0, ready: false });

  const isLightBackdrop = activeSection === 'shop';
  const isDarkRangeBackdrop = activeSection === 'range';
  const navTone = isDarkRangeBackdrop
    ? 'cream-on-dark'
    : isLightBackdrop
      ? 'dark-on-light'
      : 'standard';

  // Animate cart badge bounce (1 -> 1.5 -> 1 over 350ms) when items are added
  useEffect(() => {
    if (badgeBumpKey === lastBumpRef.current) return;
    lastBumpRef.current = badgeBumpKey;
    if (reducedMotion) return;
    const el = badgeRef.current;
    if (!el || typeof el.animate !== 'function') return;

    el.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.5)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      {
        duration: 350,
        easing: 'cubic-bezier(.22, .8, .24, 1)',
      },
    );
  }, [badgeBumpKey, reducedMotion]);

  const measureIndicators = () => {
    if (desktopListRef.current) {
      const activeEl = desktopLinkRefs.current[activeSection];
      if (activeEl) {
        const listRect = desktopListRef.current.getBoundingClientRect();
        const elRect = activeEl.getBoundingClientRect();
        setDesktopIndicator({
          left: elRect.left - listRect.left,
          width: elRect.width,
          ready: true,
        });
      }
    }

    if (mobileListRef.current) {
      const activeEl = mobileLinkRefs.current[activeSection];
      if (activeEl) {
        const listRect = mobileListRef.current.getBoundingClientRect();
        const elRect = activeEl.getBoundingClientRect();
        setMobileIndicator({
          left: elRect.left - listRect.left,
          width: elRect.width,
          ready: true,
        });
      }
    }
  };

  useLayoutEffect(() => {
    measureIndicators();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, isMobile]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicators, { passive: true });
    return () => window.removeEventListener('resize', measureIndicators);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: SectionAnchor['id'],
  ) => {
    e.preventDefault();
    onNavigate(id);
  };

  const pillSurfaceClass = isDarkRangeBackdrop
    ? 'nav-frosted-dark'
    : `nav-frosted ${isLightBackdrop ? 'ring-1 ring-[#1D1A22]/12' : ''}`;

  return (
    <>
      <header
        data-active-section={activeSection}
        data-nav-tone={navTone}
        className={`${introComplete ? 'animate-nav-enter' : 'opacity-0'} fixed top-0 left-0 right-0 z-[50] pointer-events-none`}
        style={{ padding: isMobile ? '10px 14px' : '18px 32px' }}
      >
        <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-4">
          {/* Left: Official Isabel Logo */}
          <a
            href="#flavors"
            onClick={(e) => handleLinkClick(e, 'flavors')}
            aria-label="Isabel Frozen Products Home"
            className={`pointer-events-auto shrink-0 flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 rounded-full ${
              isDarkRangeBackdrop
                ? 'focus-visible:outline-[#F8F2EA]'
                : 'focus-visible:outline-[#1D1A22]'
            }`}
          >
            {!logoFailed ? (
              <img
                src={logoSrc}
                alt="Isabel Excelente"
                referrerPolicy="no-referrer"
                onError={() => {
                  if (logoSrc !== LOCAL_LOGO_URL) {
                    setLogoSrc(LOCAL_LOGO_URL);
                  } else {
                    setLogoFailed(true);
                  }
                }}
                className="h-9 sm:h-11 w-auto object-contain drop-shadow-[0_4px_12px_rgba(25,26,30,0.22)]"
              />
            ) : (
              <span
                className={`font-display text-lg tracking-tight ${
                  isLightBackdrop ? 'text-[#1D1A22]' : 'text-[#F8F2EA]'
                }`}
              >
                ISABEL
              </span>
            )}
          </a>

          {/* Center: Frosted Navigation Pill (Desktop) */}
          {!isMobile && (
            <nav
              aria-label="Primary"
              className={`pointer-events-auto rounded-full p-1.5 transition-colors duration-200 ${pillSurfaceClass}`}
            >
              <div
                ref={desktopListRef}
                className="relative flex items-center gap-1"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 rounded-full transition-all duration-300 ${
                    isDarkRangeBackdrop ? 'bg-[#F8F2EA]' : 'bg-[#1D1A22]'
                  }`}
                  style={{
                    transform: `translate3d(${desktopIndicator.left}px, 0, 0)`,
                    width: `${desktopIndicator.width}px`,
                    opacity: desktopIndicator.ready ? 1 : 0,
                    transitionTimingFunction: 'var(--ease)',
                  }}
                />
                {SECTION_ANCHORS.map((item) => {
                  const isActive = activeSection === item.id;
                  const linkTone = isDarkRangeBackdrop
                    ? isActive
                      ? 'text-[#191A1E]'
                      : 'text-[#F8F2EA]/85 hover:text-[#F8F2EA]'
                    : isActive
                      ? 'text-[#F8F2EA]'
                      : 'text-[#1D1A22]/85 hover:text-[#1D1A22]';
                  return (
                    <a
                      key={item.id}
                      ref={(el) => {
                        desktopLinkRefs.current[item.id] = el;
                      }}
                      href={item.href}
                      onClick={(e) => handleLinkClick(e, item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative z-10 px-4 py-2 text-[13px] font-medium tracking-[-0.01em] rounded-full whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        isDarkRangeBackdrop
                          ? 'focus-visible:outline-[#F8F2EA]'
                          : 'focus-visible:outline-[#1D1A22]'
                      } ${linkTone}`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
            </nav>
          )}

          {/* Right: Cart Icon + Live Bouncing Count + Shop Now Button */}
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              ref={onRegisterCartButton}
              type="button"
              onClick={onCartClick}
              data-testid="navbar-cart-button"
              aria-label={`Open shopping cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
              className={`relative h-10 px-3 sm:px-3.5 rounded-full flex items-center gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${pillSurfaceClass} ${
                isDarkRangeBackdrop
                  ? 'text-[#F8F2EA] hover:bg-[#2a2c33] focus-visible:outline-[#F8F2EA]'
                  : 'text-[#1D1A22] hover:bg-[#F8F2EA] focus-visible:outline-[#1D1A22]'
              }`}
            >
              <ShoppingBag className="w-4 h-4 stroke-[2]" aria-hidden="true" />
              <span
                ref={badgeRef}
                data-testid="cart-count"
                className="font-mono-label text-xs font-medium leading-none inline-block origin-center"
              >
                {cartCount}
              </span>
            </button>

            <a
              href="#shop"
              data-testid="navbar-shop-now"
              onClick={(e) => handleLinkClick(e, 'shop')}
              className={`h-10 px-4 sm:px-5 rounded-full text-[13px] font-semibold tracking-[-0.01em] flex items-center justify-center whitespace-nowrap shrink-0 shadow-[0_8px_22px_rgba(25,26,30,0.24)] transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isDarkRangeBackdrop
                  ? 'bg-[#F8F2EA] text-[#191A1E] hover:bg-white focus-visible:outline-[#F8F2EA]'
                  : 'bg-[#1D1A22] text-[#F8F2EA] hover:bg-[#2c2834] focus-visible:outline-[#1D1A22]'
              }`}
            >
              Shop Now
            </a>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Pill (<= 820px) */}
      {isMobile && (
        <nav
          aria-label="Mobile Primary"
          data-testid="mobile-bottom-nav"
          className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-[50] max-w-[calc(100vw-24px)] transition-opacity duration-300 ${
            introComplete ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className={`rounded-full p-1 transition-colors duration-200 ${pillSurfaceClass}`}>
            <div
              ref={mobileListRef}
              className="relative flex items-center gap-0.5"
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 bottom-0 rounded-full transition-all duration-300 ${
                  isDarkRangeBackdrop ? 'bg-[#F8F2EA]' : 'bg-[#1D1A22]'
                }`}
                style={{
                  transform: `translate3d(${mobileIndicator.left}px, 0, 0)`,
                  width: `${mobileIndicator.width}px`,
                  opacity: mobileIndicator.ready ? 1 : 0,
                  transitionTimingFunction: 'var(--ease)',
                }}
              />
              {SECTION_ANCHORS.map((item) => {
                const isActive = activeSection === item.id;
                const mobileLinkTone = isDarkRangeBackdrop
                  ? isActive
                    ? 'text-[#191A1E]'
                    : 'text-[#F8F2EA]/85'
                  : isActive
                    ? 'text-[#F8F2EA]'
                    : 'text-[#1D1A22]/85';
                return (
                  <a
                    key={item.id}
                    ref={(el) => {
                      mobileLinkRefs.current[item.id] = el;
                    }}
                    href={item.href}
                    onClick={(e) => handleLinkClick(e, item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative z-10 px-3 py-2 text-[11px] font-medium rounded-full whitespace-nowrap shrink-0 transition-colors duration-200 ${mobileLinkTone}`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>
          </div>
        </nav>
      )}
    </>
  );
}
