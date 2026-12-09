export const environment = {
    appName: import.meta.env.VITE_APP_NAME?.trim() || "Kubernesis PAM",
};
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() ?? '').replace(/\/+$/, '');

