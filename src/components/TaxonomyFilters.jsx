import React, { useEffect, useState } from 'react';
import { getTaxonomyData, CATEGORY_META } from '../lib/api';

export function useTaxonomy() {
  const [taxonomy, setTaxonomy] = useState({ categories: [], sub_categories: [], languages: [] });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getTaxonomyData()
      .then((data) => {
        if (active) {
          setTaxonomy(data);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshTaxonomy = async () => {
    const data = await getTaxonomyData(true);
    setTaxonomy(data);
    return data;
  };

  return { ...taxonomy, loaded, refreshTaxonomy };
}

export function SubCategorySelect({
  categories = [],
  mainCategory = '',
  value = '',
  onChange,
  includeAllOption = true,
  allLabel = 'All Sub Categories',
  disabled = false,
  label = 'Sub Category',
  required = false,
  valueKey = 'name', // 'name' | 'id'
}) {
  const selectedCatObj = categories.find((c) => c.key === mainCategory);
  const subCategories = selectedCatObj?.sub_categories || [];
  const isDisabled = disabled || !mainCategory || mainCategory === 'all' || mainCategory === 'deals';

  return (
    <div className="field" style={{ minWidth: 0 }}>
      <label>{label}{required ? ' *' : ''}</label>
      <select
        className="select"
        value={value || (includeAllOption ? 'all' : '')}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={isDisabled}
        required={required && !isDisabled}
        aria-label={label}
        data-testid="sub-category-select"
      >
        <option value={includeAllOption ? 'all' : ''}>
          {isDisabled
            ? 'Select Main Category first'
            : includeAllOption
              ? allLabel
              : 'Select Sub Category (Optional)'}
        </option>
        {subCategories.map((sc) => (
          <option key={sc.id} value={valueKey === 'id' ? String(sc.id) : sc.name}>
            {sc.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function LanguageFilterGroup({
  languages = [],
  selected = [],
  onChange,
  label = 'Supported Languages',
  mode = 'multi', // 'multi' (checkbox pills) | 'select' (single dropdown)
}) {
  const activeSelected = Array.isArray(selected)
    ? selected.map((v) => String(v))
    : selected
      ? [String(selected)]
      : [];

  if (mode === 'select') {
    return (
      <div className="field" style={{ minWidth: 0 }}>
        <label>{label}</label>
        <select
          className="select"
          value={activeSelected[0] || ''}
          onChange={(e) => onChange?.(e.target.value ? [e.target.value] : [])}
          aria-label={label}
          data-testid="language-filter-select"
        >
          <option value="">All Languages</option>
          {languages.map((lg) => (
            <option key={lg.id} value={lg.code}>
              {lg.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const toggleCode = (code) => {
    const exists = activeSelected.includes(code);
    const next = exists
      ? activeSelected.filter((c) => c !== code)
      : [...activeSelected, code];
    onChange?.(next);
  };

  return (
    <div style={{ marginTop: 10 }} data-testid="language-filter-group">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
          {label}
        </span>
        {activeSelected.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onChange?.([])}
            data-testid="clear-languages-filter"
          >
            All Languages
          </button>
        )}
      </div>
      <div className="pill-tabs">
        {languages.map((lg) => {
          const isChecked = activeSelected.includes(lg.code) || activeSelected.includes(String(lg.id));
          return (
            <button
              key={lg.id}
              type="button"
              onClick={() => toggleCode(lg.code)}
              className={`pill-tab ${isChecked ? 'active' : ''}`}
              aria-pressed={isChecked}
              data-testid={`lang-pill-${lg.code}`}
            >
              {lg.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MainCategorySelect({
  categories = [],
  value = 'all',
  onChange,
  includeAllOption = true,
  label = 'Main Category',
  required = false,
}) {
  const options = categories.length > 0
    ? categories
    : Object.entries(CATEGORY_META)
        .filter(([k]) => k !== 'deals')
        .map(([key, meta]) => ({ key, label: meta.label }));

  return (
    <div className="field" style={{ minWidth: 0 }}>
      <label>{label}{required ? ' *' : ''}</label>
      <select
        className="select"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        required={required}
        aria-label={label}
        data-testid="main-category-select"
      >
        {includeAllOption && <option value="all">All Categories</option>}
        {options.map((c) => (
          <option key={c.key} value={c.key}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}
