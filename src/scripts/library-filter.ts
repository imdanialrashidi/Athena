import { normalizeFa } from '../lib/normalize';

interface State {
  level: string;
  query: string;
  sort: string;
}

function initLibrary(): void {
  const root = document.querySelector<HTMLElement>('[data-library]');
  if (!root) return;

  const state: State = { level: 'all', query: '', sort: 'default' };
  const search = root.querySelector<HTMLInputElement>('[data-library-search]');
  const sort = root.querySelector<HTMLSelectElement>('[data-library-sort]');
  const empty = root.querySelector<HTMLElement>('[data-library-empty]');
  const count = root.querySelector<HTMLElement>('[data-visible-count]');
  const rows = [...root.querySelectorAll<HTMLElement>('[data-concept-row]')];
  const sections = [...root.querySelectorAll<HTMLElement>('[data-category-section]')];
  const levelButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-level]')];
  const resetButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-reset]')];
  const inlineReset = root.querySelector<HTMLButtonElement>('[data-reset-inline]');

  function apply(): void {
    let visible = 0;
    const normalizedQuery = normalizeFa(state.query);
    for (const row of rows) {
      const matchesLevel = state.level === 'all' || row.dataset.level === state.level;
      const matchesQuery =
        !normalizedQuery || normalizeFa(row.dataset.search ?? '').includes(normalizedQuery);
      const show = matchesLevel && matchesQuery;
      row.hidden = !show;
      if (show) visible += 1;
    }
    for (const section of sections) {
      const visibleInSection = [
        ...section.querySelectorAll<HTMLElement>('[data-concept-row]')
      ].some((row) => !row.hidden);
      section.hidden = !visibleInSection;
    }
    if (empty) empty.hidden = visible !== 0;
    if (count) count.textContent = new Intl.NumberFormat('fa-IR').format(visible);
    for (const button of levelButtons) {
      button.setAttribute(
        'aria-pressed',
        String((button.dataset.filterLevel ?? 'all') === state.level)
      );
    }
    if (inlineReset) {
      inlineReset.hidden = state.level === 'all' && !state.query && state.sort === 'default';
    }
  }

  function sortRows(): void {
    if (state.sort === 'default') {
      for (const section of sections) {
        const list = section.querySelector<HTMLElement>('[data-concept-list]');
        if (!list) continue;
        const items = [...list.querySelectorAll<HTMLElement>('[data-concept-row]')];
        items.sort((a, b) => Number(a.dataset.order ?? 0) - Number(b.dataset.order ?? 0));
        for (const item of items) list.append(item);
      }
      return;
    }
    for (const section of sections) {
      const list = section.querySelector<HTMLElement>('[data-concept-list]');
      if (!list) continue;
      const items = [...list.querySelectorAll<HTMLElement>('[data-concept-row]')];
      items.sort((a, b) => {
        if (state.sort === 'time')
          return Number(a.dataset.minutes ?? 0) - Number(b.dataset.minutes ?? 0);
        if (state.sort === 'title')
          return (a.dataset.title ?? '').localeCompare(b.dataset.title ?? '', 'fa');
        if (state.sort === 'priority') {
          const order = { essential: 0, important: 1, supplementary: 2 } as Record<string, number>;
          return (order[a.dataset.priority ?? ''] ?? 9) - (order[b.dataset.priority ?? ''] ?? 9);
        }
        return 0;
      });
      for (const item of items) list.append(item);
    }
  }

  search?.addEventListener('input', () => {
    state.query = search.value;
    apply();
  });
  sort?.addEventListener('change', () => {
    state.sort = sort.value;
    sortRows();
    apply();
  });
  levelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.level = button.dataset.filterLevel ?? 'all';
      apply();
    });
  });
  for (const button of resetButtons) {
    button.addEventListener('click', () => {
      state.level = 'all';
      state.query = '';
      if (search) search.value = '';
      if (sort) {
        sort.value = 'default';
        state.sort = 'default';
      }
      sortRows();
      apply();
      search?.focus();
    });
  }

  apply();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLibrary, { once: true });
} else {
  initLibrary();
}
