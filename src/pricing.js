// Precio de Tu Boda Organizada: USD 37 pago único.
// Misma regla que App.jsx (XMAS_PROMO_ENDS_AT) y que el hero estático de index.html.
export const XMAS_PROMO_ENDS_AT = 0;
export const PRICE_FULL_USD = 37;
export const PRICE_PROMO_USD = 27;
export const isXmasPromo = (now = Date.now()) => now < XMAS_PROMO_ENDS_AT;
export const priceUSD = (now = Date.now()) => (isXmasPromo(now) ? PRICE_PROMO_USD : PRICE_FULL_USD);
