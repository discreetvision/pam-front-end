const THEME_STORAGE_KEY = "uclik-theme";
export function readThemePreference() {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
}
export function persistTheme(theme) {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
}
