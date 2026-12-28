import React, { useEffect, useState } from 'react';
import { assetUrl } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

export const HERO_SLIDE_INTERVAL_MS = 4500;
export const HERO_SLIDE_TRANSITION_MS = 850;

export const HERO_SLIDES = [
  {
    src: '/hero-slides/hero-1-sigiriya.jpg',
    label: 'Sigiriya Lion Rock Fortress',
    position: '50% 42%',
  },
  {
    src: '/hero-slides/hero-2-ella-highlands.jpg',
    label: 'Ella & Badulla Mountain Highlands',
    position: '50% 48%',
  },
  {
    src: '/hero-slides/hero-3-tea-plantations.jpg',
    label: 'Sri Lankan Hill Country Tea Plantations',
    position: '50% 48%',
  },
  {
    src: '/hero-slides/hero-4-mirissa-beach.jpg',
    label: 'Mirissa Tropical Coast & Beaches',
    position: '55% 55%',
  },
  {
    src: '/hero-slides/hero-5-waterfall.jpg',
    label: 'Bambarakanda Mountain Waterfall',
    position: '50% 38%',
  },
  {
    src: '/hero-slides/hero-6-yala-wildlife.jpg',
    label: 'Yala Wildlife & Safari Landscapes',
    position: '48% 48%',
  },
  {
    src: '/hero-slides/hero-7-galle-fort.jpg',
    label: 'Galle Dutch Fort & Heritage Coast',
    position: '50% 40%',
  },
];

/**
 * Full-bleed responsive tourism photo slideshow placed behind Hero content.
 * Preloads only initial + upcoming slides and respects prefers-reduced-motion.
 */
export function HeroBackgroundSlideshow({ activeIndex, onSelectSlide }) {
  const [loadedSlides, setLoadedSlides] = useState(() => new Set([0, 1]));

  useEffect(() => {
    const nextIndex = (activeIndex + 1) % HERO_SLIDES.length;
    setLoadedSlides((prev) => {
      if (prev.has(activeIndex) && prev.has(nextIndex)) return prev;
      const next = new Set(prev);
      next.add(activeIndex);
      next.add(nextIndex);
      return next;
    });
  }, [activeIndex]);

  return (
    <div className="hero-bg-layer" data-testid="hero-bg-slideshow" aria-hidden="true">
      {HERO_SLIDES.map((slide, idx) => {
        if (!loadedSlides.has(idx)) return null;
        const isActive = idx === activeIndex;
        return (
          <img
            key={slide.src}
            src={assetUrl(slide.src)}
            alt=""
            loading={idx === 0 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={idx === 0 ? 'high' : 'auto'}
            className={`hero-bg-slide ${isActive ? 'is-active' : ''}`}
            style={{ objectPosition: slide.position }}
          />
        );
      })}
      <div className="hero-bg-scrim" />
    </div>
  );
}

export function HeroSlideIndicators({ activeIndex, onSelectSlide }) {
  const { t } = useLanguage();
  return (
    <div
      className="hero-slide-dots"
      role="tablist"
      aria-label={t('heroSlidesAria')}
      data-testid="hero-slide-dots"
    >
      {HERO_SLIDES.map((slide, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={slide.src}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`${t('heroSlideAction')} ${idx + 1}: ${slide.label}`}
            className={`hero-slide-dot ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectSlide(idx)}
          />
        );
      })}
    </div>
  );
}
