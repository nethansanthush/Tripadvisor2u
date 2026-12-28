import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/**
 * Accessible fullscreen photo lightbox supporting keyboard navigation, focus trapping, and touch swipe.
 */
export function PhotoLightbox({
  images = [],
  initialIndex = 0,
  title,
  isOpen = false,
  onClose,
}) {
  const { t } = useLanguage();
  const resolvedTitle = title || t('lightboxDefaultTitle');
  const safeImages = Array.isArray(images) ? images.filter(Boolean) : [];
  const total = safeImages.length;
  const clampIndex = useCallback(
    (idx) => {
      if (total === 0) return 0;
      const n = Number(idx) || 0;
      return ((n % total) + total) % total;
    },
    [total]
  );

  const [currentIndex, setCurrentIndex] = useState(() => clampIndex(initialIndex));
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const prevFocusRef = useRef(null);
  const swipeStartRef = useRef(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(clampIndex(initialIndex));
    }
  }, [isOpen, initialIndex, clampIndex]);

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  useEffect(() => {
    if (!isOpen) return undefined;

    prevFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (e.key === 'ArrowLeft' && total > 1) {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (e.key === 'ArrowRight' && total > 1) {
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
        prevFocusRef.current.focus();
      }
    };
  }, [isOpen, total, handlePrev, handleNext, onClose]);

  if (!isOpen || total === 0) return null;

  const currentSrc = safeImages[currentIndex] || safeImages[0];

  const handlePointerDown = (e) => {
    didSwipeRef.current = false;
    if (total <= 1) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    swipeStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
    };
  };

  const handlePointerUp = (e) => {
    if (total <= 1 || !swipeStartRef.current) return;
    if (swipeStartRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  const handlePointerCancel = () => {
    swipeStartRef.current = null;
  };

  const handleBackdropClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    onClose?.();
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${resolvedTitle} ${t('lightboxViewerSuffix')}`}
      data-testid="photo-lightbox"
      className="lightbox-backdrop"
      onClick={handleBackdropClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
        <span className="lightbox-counter" data-testid="lightbox-counter">
          {currentIndex + 1} / {total}
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          className="lightbox-icon-btn lightbox-close-btn"
          aria-label={t('lightboxClose')}
          data-testid="lightbox-close"
          onClick={onClose}
        >
          <X size={22} />
        </button>
      </div>

      <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
        {total > 1 && (
          <button
            type="button"
            className="lightbox-icon-btn lightbox-nav-btn lightbox-nav-desktop prev"
            aria-label={t('lightboxPrev')}
            data-testid="lightbox-prev"
            onClick={handlePrev}
          >
            <ChevronLeft size={26} />
          </button>
        )}

        <img
          src={currentSrc}
          alt={`${resolvedTitle} ${currentIndex + 1} / ${total}`}
          className="lightbox-img"
          data-testid="lightbox-image"
          draggable={false}
        />

        {total > 1 && (
          <button
            type="button"
            className="lightbox-icon-btn lightbox-nav-btn lightbox-nav-desktop next"
            aria-label={t('lightboxNext')}
            data-testid="lightbox-next"
            onClick={handleNext}
          >
            <ChevronRight size={26} />
          </button>
        )}
      </div>

      {total > 1 && (
        <div className="lightbox-mobile-controls" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="lightbox-icon-btn lightbox-nav-btn"
            aria-label={t('lightboxPrev')}
            data-testid="lightbox-mobile-prev"
            onClick={handlePrev}
          >
            <ChevronLeft size={22} />
          </button>
          <span className="lightbox-caption">{resolvedTitle}</span>
          <button
            type="button"
            className="lightbox-icon-btn lightbox-nav-btn"
            aria-label={t('lightboxNext')}
            data-testid="lightbox-mobile-next"
            onClick={handleNext}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
