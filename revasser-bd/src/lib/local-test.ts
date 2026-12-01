/**
 * The test suite on this computer points the site at stand-in services. That switch is ignored
 * on Vercel, so a stray setting there can never make the live site trust a stand-in.
 */
export const LOCAL_TEST_MODE = process.env.ORDERS_ALLOW_LOCAL === "1" && !process.env.VERCEL;
