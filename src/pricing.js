// Precio de Tu Boda Organizada. Promo de Navidad (cupón NAVIDAD2026): USD 27 hasta el 31/12/2026 23:59:59 (hora PY, UTC-3); desde el 1/1 vuelve a USD 37.
// Misma regla que App.jsx (XMAS_PROMO_ENDS_AT) y que el hero estático de index.html.
export const XMAS_PROMO_ENDS_AT = Date.UTC(2027, 0, 1, 2, 59, 59);
export const PRICE_FULL_USD = 37;
export const PRICE_PROMO_USD = 27;
export const isXmasPromo = (now = Date.now()) => now < XMAS_PROMO_ENDS_AT;
export const priceUSD = (now = Date.now()) => (isXmasPromo(now) ? PRICE_PROMO_USD : PRICE_FULL_USD);
