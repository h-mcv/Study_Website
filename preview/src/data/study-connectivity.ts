export interface StudyConnectivity {
  isOnline(): boolean;
  subscribe(listener: () => void): () => void;
}

export function browserStudyConnectivity(browser: Pick<Window, 'navigator' | 'addEventListener' | 'removeEventListener'>): StudyConnectivity {
  return {
    isOnline: () => browser.navigator.onLine,
    subscribe(listener) {
      browser.addEventListener('online', listener);
      browser.addEventListener('offline', listener);
      return () => {
        browser.removeEventListener('online', listener);
        browser.removeEventListener('offline', listener);
      };
    }
  };
}
