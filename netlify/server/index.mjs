// Entrada de Netlify Server: reutiliza la app Express del Curso de IA
// compilada a server/dist/index.js, sin listen(). Netlify sirve
// client/dist desde su CDN y solo despierta este servidor para las
// rutas dinámicas. El barrido SPEI se dispara desde fuera contra
// /api/cron/sweep (pinger espaciado, para cuidar los créditos).
process.env.NETLIFY_SERVER_ENTRY = "1";
import { createServer } from "node:http";
const { app, storeReady } = await import("../../server/dist/index.js");
await storeReady;
export default createServer(app);
export const config = { path: ["/api/*", "/health"] };
