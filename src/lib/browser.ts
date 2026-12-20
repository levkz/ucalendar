if (!globalThis.browser) {
  globalThis.browser = chrome;
}

export const ext = globalThis.browser;
