/** The site serves the menu, dish pictures and the order API. The app reads the live menu, so a menu change needs no app release. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || "https://food.zakharlobanov.com").replace(/\/$/, "");
export const MENU_URL = `${SITE_URL}/output/menu_delivery/menu.json`;
export const ORDERS_URL = `${SITE_URL}/api/orders`;
export const menuAsset = (path: string) => `${SITE_URL}/output/menu_delivery/${path.replace(/^\/+/, "")}`;
