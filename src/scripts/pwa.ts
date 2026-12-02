/**
 * Prompt-based PWA updates. Athena never reloads in the middle of a session:
 * every review and attempt is persisted before the next interaction, and the
 * user chooses when to activate a new shell.
 */
type UpdateServiceWorker = (reloadPage?: boolean) => Promise<void>;

const banner = document.querySelector<HTMLElement>('[data-pwa-update]');
let updateServiceWorker: UpdateServiceWorker | null = null;

function showBanner(): void {
  if (banner) banner.hidden = false;
}

function hideBanner(): void {
  if (banner) banner.hidden = true;
}

banner
  ?.querySelector<HTMLButtonElement>('[data-pwa-dismiss]')
  ?.addEventListener('click', hideBanner);
banner
  ?.querySelector<HTMLButtonElement>('[data-pwa-refresh]')
  ?.addEventListener('click', async () => {
    if (!updateServiceWorker) {
      hideBanner();
      return;
    }
    const button = banner?.querySelector<HTMLButtonElement>('[data-pwa-refresh]');
    if (button) {
      button.disabled = true;
      button.textContent = 'در حال به‌روزرسانی…';
    }
    try {
      await updateServiceWorker(true);
    } catch {
      if (button) {
        button.disabled = false;
        button.textContent = 'تلاش دوباره';
      }
    }
  });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      updateServiceWorker = registerSW({
        immediate: true,
        onNeedRefresh() {
          showBanner();
        },
        onRegisteredSW(_url, registration) {
          if (!registration) return;
          window.setInterval(
            () => {
              registration.update().catch(() => undefined);
            },
            60 * 60 * 1000
          );
        },
        onRegisterError() {
          hideBanner();
        }
      });
    })
    .catch(() => {
      /* PWA support is progressive; the static site remains usable. */
    });
}
