// Curso de IA — pruebas de punta a punta contra un servidor local
// en MemoryStore (sin DATABASE_URL). Uso:
//   npm run build && PORT=3002 PAYMENT_CLABE=012345678901234567 CRON_SECRET=prueba node server/dist/index.js &
//   BASE=http://localhost:3002 npm run test:e2e
// Cubre: estado público (6 productos, CLABE, concepto ia), registro
// correo+código, sesión por cookie, compra SPEI y tarjeta, confirmación
// manual con código en pantalla, avance, clase gratis, PIN fundador
// con código FUNDADOR-…, panel y fundador gratis.
const BASE = process.env.BASE ?? "http://localhost:3002";
let passed = 0;
let failed = 0;

function check(name, cond, extra = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name} ${extra}`);
  }
}

async function call(path, { method = "GET", token, cookie, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie: res.headers.get("set-cookie") ?? "" };
}

const stamp = Date.now();
const alumna = `alumna.${stamp}@prueba.mx`;
const fundador = `fundador.${stamp}@prueba.mx`;

console.log("Estado público");
const state = await call("/api/state");
check("state ok", state.data.ok === true);
check("6 productos", state.data.products?.length === 6, `vinieron ${state.data.products?.length}`);
check("único $2,999 con Stripe", state.data.products?.find((p) => p.id === "unico")?.price === 2999);
check("mensual $499", state.data.products?.find((p) => p.id === "mensual")?.price === 499);
check("venta encendida", state.data.saleActive === true);
check("CLABE del entorno visible", state.data.clabe === "012345678901234567", `vino ${state.data.clabe}`);
check("concepto ia", state.data.concepto === "ia");
check("PIN sin crear", state.data.pinSet === false);

console.log("Registro correo + código y sesión guardada");
const req = await call("/api/auth/request-code", { method: "POST", body: { email: alumna } });
check("código devuelto en local", typeof req.data.devCode === "string" && req.data.devCode.length === 6);
const ver = await call("/api/auth/verify-code", { method: "POST", body: { email: alumna, code: req.data.devCode, name: "Alumna Prueba" } });
check("entra con código", ver.data.ok === true && Boolean(ver.data.token));
check("cookie de sesión puesta", ver.setCookie.includes("curso_ia_token=") && ver.setCookie.includes("HttpOnly"));
check("sin pago activo todavía", ver.data.account?.hasAccess === false);
const cookie = ver.setCookie.split(";")[0];
const meCookie = await call("/api/me", { cookie });
check("sesión por cookie sin código", meCookie.data.ok === true && meCookie.data.account?.email === alumna);
const meBad = await call("/api/me");
check("sin sesión da 401", meBad.status === 401);

console.log("Avance bloqueado sin pago");
const progBad = await call("/api/progress", { method: "POST", token: ver.data.token, body: { lessonId: "m1l4", done: true } });
check("progress sin pago da 403", progBad.status === 403);

console.log("Compra por transferencia y código en pantalla");
const buy = await call("/api/checkout", {
  method: "POST",
  body: { name: "Alumna Prueba", email: alumna, productId: "unico", method: "spei", note: "mi negocio" },
});
check("checkout SPEI creado", buy.status === 201 && Boolean(buy.data.folio));
check("CLABE y concepto en la respuesta", buy.data.clabe === "012345678901234567" && buy.data.concepto === "ia");
const st1 = await call(`/api/payments/${buy.data.folio}/status?email=${encodeURIComponent(alumna)}`);
check("pago pendiente sin código", st1.data.status === "pending" && st1.data.accessCode === null);

console.log("Clase gratuita");
const free = await call("/api/leads", {
  method: "POST",
  body: { name: "Interesada", contact: "9980000000", productId: "clase_gratis", kind: "clase_gratis", note: "" },
});
check("clase gratis registrada", free.status === 201 && free.data.priceMxn === 0);

console.log("Panel del creador: PIN con código de fundador");
const badPin = await call("/api/creator/set-pin", { method: "POST", body: { pin: "1234", setupCode: "FUNDADOR-XXXXXX" } });
check("código de fundador incorrecto rechazado", badPin.status === 403);
const setPin = await call("/api/creator/set-pin", { method: "POST", body: { pin: "1234", setupCode: "FUNDADOR-SJ9EKUUP" } });
check("PIN creado con código de fundador", setPin.data.ok === true);
const setPin2 = await call("/api/creator/set-pin", { method: "POST", body: { pin: "9999", setupCode: "FUNDADOR-SJ9EKUUP" } });
check("PIN no se puede reclamar dos veces", setPin2.status === 400);
const adminBad = await call("/api/creator/data", { method: "POST", body: { pin: "0000" } });
check("PIN incorrecto rechazado", adminBad.status === 403);
const admin = await call("/api/creator/data", { method: "POST", body: { pin: "1234" } });
check("panel lista inscritos", admin.data.ok === true && admin.data.totalLeads >= 2);
check("pago pendiente en el panel", admin.data.paymentsPending?.length === 1);

console.log("Confirmación manual y acceso");
const decide = await call("/api/creator/decide-payment", {
  method: "POST",
  body: { pin: "1234", paymentId: admin.data.paymentsPending[0].id, approve: true },
});
check("pago confirmado a mano", decide.data.ok === true);
const st2 = await call(`/api/payments/${buy.data.folio}/status?email=${encodeURIComponent(alumna)}`);
check("código IA- en pantalla tras confirmar", st2.data.status === "confirmed" && /^IA-[A-Z0-9]{6}$/.test(st2.data.accessCode ?? ""));
const mePaid = await call("/api/me", { cookie });
check("acceso activo en la cuenta", mePaid.data.account?.hasAccess === true);
const prog = await call("/api/progress", { method: "POST", token: ver.data.token, body: { lessonId: "m1l4", done: true } });
check("avance guardado con pago", prog.data.ok === true && prog.data.doneLessons.includes("m1l4"));

console.log("Entrar con código de acceso");
const byCode = await call("/api/access/verify-code", { method: "POST", body: { code: st2.data.accessCode } });
check("código de acceso crea sesión", byCode.data.valid === true && Boolean(byCode.data.token));
const byBadCode = await call("/api/access/verify-code", { method: "POST", body: { code: "IA-XXXXXX" } });
check("código inventado no entra", byBadCode.data.valid === false);

console.log("Compra con tarjeta (enlace Stripe)");
const buyCard = await call("/api/checkout", {
  method: "POST",
  body: { name: "Otro Alumno", email: `otro.${stamp}@prueba.mx`, productId: "mensual", method: "stripe", note: "" },
});
check("checkout tarjeta con enlace Stripe", buyCard.status === 201 && String(buyCard.data.stripeLink).startsWith("https://buy.stripe.com/"));

console.log("Fundador gratis de por vida");
const grant = await call("/api/creator/grant-founder", { method: "POST", body: { pin: "1234", email: fundador } });
check("fundador marcado", grant.data.ok === true && grant.data.freeForever === true);
const reqF = await call("/api/auth/request-code", { method: "POST", body: { email: fundador } });
const verF = await call("/api/auth/verify-code", { method: "POST", body: { email: fundador, code: reqF.data.devCode } });
check("fundador entra con acceso total", verF.data.account?.freeForever === true && verF.data.account?.hasAccess === true);
check("cookie fundador ~10 años", /Max-Age=315360000/.test(verF.setCookie), verF.setCookie.slice(0, 120));

console.log("Cron SPEI protegido");
const sweepBad = await call("/api/cron/sweep", { method: "POST", body: { secret: "mal" } });
check("sweep sin secreto rechazado", sweepBad.status === 403);
const sweep = await call("/api/cron/sweep", { method: "POST", body: { secret: "prueba" } });
check("sweep con secreto ok (sin Gmail local)", sweep.data.ok === true);

console.log("Cerrar sesión solo en este aparato");
const out = await call("/api/auth/logout", { method: "POST", token: ver.data.token, body: {} });
check("logout ok", out.data.ok === true);
const meOut = await call("/api/me", { cookie });
check("sesión cerrada ya no entra", meOut.status === 401);

console.log(`\n${passed} pasaron, ${failed} fallaron`);
process.exit(failed ? 1 : 0);
