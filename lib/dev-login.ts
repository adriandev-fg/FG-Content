/**
 * `npm run dev:demo` opens the panel without the login page, as the first admin. Never in production, and
 * that script listens on this computer only, because the panel still works on the real database.
 */
export const skipLogin = () => process.env.NODE_ENV === "development" && process.env.DEV_SKIP_LOGIN === "1";
