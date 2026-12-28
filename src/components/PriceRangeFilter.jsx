import React from 'react';
import { Banknote, RotateCcw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const PRICE_SLIDER_MIN = 500;
export const PRICE_SLIDER_MAX = 1000000;
export const PRICE_SLIDER_STEP = 500;

export const BUDGET_PRESETS = [
  { key: 'budget', label: 'Budget', hint: 'Rs. 500 – Rs. 10,000', min: 500, max: 10000 },
  { key: 'moderate', label: 'Moderate', hint: 'Rs. 10,000 – Rs. 50,000', min: 10000, max: 50000 },
  { key: 'premium', label: 'Premium', hint: 'Rs. 50,000 – Rs. 200,000', min: 50000, max: 200000 },
  { key: 'luxury', label: 'Luxury', hint: 'Rs. 200,000 – Rs. 1,000,000', min: 200000, max: 1000000 },
];

export function formatRs(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-US')}`;
}

export function PriceRangeFilter({ minPrice = '', maxPrice = '', onChange }) {
  const { t, tRs } = useLanguage();
  const tierLabels = {
    budget: t('tierBudget'),
    moderate: t('tierModerate'),
    premium: t('tierPremium'),
    luxury: t('tierLuxury'),
  };
  const hasMin = String(minPrice).trim() !== '' && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0;
  const hasMax = String(maxPrice).trim() !== '' && Number.isFinite(Number(maxPrice)) && Number(maxPrice) >= 0;
  const isActive = hasMin || hasMax;

  const numericMin = hasMin ? Number(minPrice) : PRICE_SLIDER_MIN;
  const numericMax = hasMax ? Number(maxPrice) : PRICE_SLIDER_MAX;

  const sliderMin = Math.max(PRICE_SLIDER_MIN, Math.min(PRICE_SLIDER_MAX, numericMin));
  const sliderMax = Math.max(sliderMin, Math.min(PRICE_SLIDER_MAX, numericMax));

  const span = PRICE_SLIDER_MAX - PRICE_SLIDER_MIN;
  const leftPct = ((sliderMin - PRICE_SLIDER_MIN) / span) * 100;
  const widthPct = Math.max(0, ((sliderMax - sliderMin) / span) * 100);

  const selectedDisplay = isActive
    ? `${tRs(numericMin)} – ${hasMax ? tRs(numericMax) : tRs(PRICE_SLIDER_MAX)}`
    : `${t('allPrices')} (${tRs(PRICE_SLIDER_MIN)} – ${tRs(PRICE_SLIDER_MAX)})`;

  const applyRange = (nextMin, nextMax) => {
    onChange?.({
      min_price: nextMin === '' || nextMin === null || nextMin === undefined ? '' : String(nextMin),
      max_price: nextMax === '' || nextMax === null || nextMax === undefined ? '' : String(nextMax),
    });
  };

  const handleSliderMinChange = (e) => {
    const val = Math.min(Number(e.target.value), sliderMax);
    applyRange(val, hasMax ? numericMax : PRICE_SLIDER_MAX);
  };

  const handleSliderMaxChange = (e) => {
    const val = Math.max(Number(e.target.value), sliderMin);
    applyRange(hasMin ? numericMin : PRICE_SLIDER_MIN, val);
  };

  const handleClear = () => {
    applyRange('', '');
  };

  const activePresetKey =
    BUDGET_PRESETS.find((p) => hasMin && hasMax && numericMin === p.min && numericMax === p.max)?.key || '';

  return (
    <div className="price-filter-box" data-testid="price-range-filter">
      <div className="price-filter-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            <Banknote size={15} color="#059669" /> {t('priceRangeTitle')}
          </span>
          <strong className="price-range-readout" data-testid="price-range-display">
            {selectedDisplay}
          </strong>
        </div>

        {isActive && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleClear}
            data-testid="clear-price-filter"
          >
            <RotateCcw size={13} /> {t('clearPrice')}
          </button>
        )}
      </div>

      <div className="pill-tabs" style={{ marginTop: 10 }}>
        <button
          type="button"
          className={`pill-tab ${!isActive ? 'active' : ''}`}
          onClick={handleClear}
          data-testid="budget-preset-all"
        >
          {t('allBudgets')}
        </button>
        {BUDGET_PRESETS.map((preset) => {
          const localizedHint = `${tRs(preset.min)} – ${tRs(preset.max)}`;
          return (
            <button
              key={preset.key}
              type="button"
              className={`pill-tab ${activePresetKey === preset.key ? 'active' : ''}`}
              title={localizedHint}
              data-testid={`budget-preset-${preset.key}`}
              onClick={() => applyRange(preset.min, preset.max)}
            >
              {tierLabels[preset.key] || preset.label} ({localizedHint})
            </button>
          );
        })}
      </div>

      <div className="price-slider-row">
        <div className="price-slider-track-wrap" dir="ltr">
          <div className="price-slider-track" />
          <div
            className="price-slider-fill"
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
          <input
            type="range"
            aria-label={t('minPriceSliderAria')}
            data-testid="price-slider-min"
            className="price-range-input"
            style={{ zIndex: sliderMin >= PRICE_SLIDER_MAX - PRICE_SLIDER_STEP ? 4 : 2 }}
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={PRICE_SLIDER_STEP}
            value={sliderMin}
            onChange={handleSliderMinChange}
          />
          <input
            type="range"
            aria-label={t('maxPriceSliderAria')}
            data-testid="price-slider-max"
            className="price-range-input"
            style={{ zIndex: 3 }}
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={PRICE_SLIDER_STEP}
            value={sliderMax}
            onChange={handleSliderMaxChange}
          />
        </div>

        <div className="price-number-inputs">
          <div className="field" style={{ minWidth: 0 }}>
            <label htmlFor="min-price-input">{t('minPriceLabel')}</label>
            <input
              id="min-price-input"
              type="number"
              min={PRICE_SLIDER_MIN}
              max={PRICE_SLIDER_MAX}
              step="500"
              className="input"
              placeholder="500"
              value={hasMin ? minPrice : ''}
              data-testid="price-input-min"
              onChange={(e) => {
                const raw = e.target.value.trim();
                applyRange(raw === '' ? '' : Math.max(0, Number(raw)), hasMax ? maxPrice : '');
              }}
            />
          </div>
          <div className="field" style={{ minWidth: 0 }}>
            <label htmlFor="max-price-input">{t('maxPriceLabel')}</label>
            <input
              id="max-price-input"
              type="number"
              min={PRICE_SLIDER_MIN}
              max={PRICE_SLIDER_MAX}
              step="500"
              className="input"
              placeholder="1000000"
              value={hasMax ? maxPrice : ''}
              data-testid="price-input-max"
              onChange={(e) => {
                const raw = e.target.value.trim();
                applyRange(hasMin ? minPrice : '', raw === '' ? '' : Math.max(0, Number(raw)));
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
