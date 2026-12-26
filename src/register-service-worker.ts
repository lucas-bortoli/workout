/** Register the app-shell cache without intercepting external data requests. */
export function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .catch((error: unknown) => {
          console.error('Could not register the offline app shell.', error)
        })
    })
  }
}
