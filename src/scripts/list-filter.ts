import { normalizeFa } from '../lib/normalize';

function init(): void {
  for (const root of document.querySelectorAll<HTMLElement>('[data-list-filter]')) {
    const input = root.querySelector<HTMLInputElement>('[data-filter-search]');
    const rows = [...root.querySelectorAll<HTMLElement>('[data-filter-row]')];
    const empty = root.querySelector<HTMLElement>('[data-filter-empty]');
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-value]')];
    let activeType = 'all';

    function apply() {
      const query = normalizeFa(input?.value ?? '');
      let visible = 0;
      for (const row of rows) {
        const matchesQuery = !query || normalizeFa(row.dataset.search ?? '').includes(query);
        const matchesType =
          activeType === 'all' || (row.dataset.filterType ?? '').split(' ').includes(activeType);
        row.hidden = !(matchesQuery && matchesType);
        if (!row.hidden) visible += 1;
      }
      if (empty) empty.hidden = visible > 0;
      for (const button of buttons) {
        button.setAttribute(
          'aria-pressed',
          String((button.dataset.filterValue ?? 'all') === activeType)
        );
      }
    }

    input?.addEventListener('input', apply);
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        activeType = button.dataset.filterValue ?? 'all';
        apply();
      });
    });
    root.querySelector<HTMLButtonElement>('[data-filter-reset]')?.addEventListener('click', () => {
      activeType = 'all';
      if (input) input.value = '';
      apply();
      input?.focus();
    });
    apply();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
