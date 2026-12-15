// Synthetic tooling is available only to the local development build.
export const practiceUI = import.meta.env.DEV && import.meta.env.VITE_PROCUREMENT_LAB_ENABLED === 'true'
