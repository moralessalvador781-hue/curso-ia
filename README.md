# Curso de Inteligencia Artificial — versión pública

«Curso de Inteligencia Artificial — Claude, ChatGPT, Grok y más» con
servidor propio, igual que Instituto Nova Tech, Colegio Patria y Citas
Cancún: Node + TypeScript + Express, React + Vite + Tailwind, Postgres
en Neon. Orden de Salvador 2026-12-12: «Despliega el Curso de IA».

Contenido completo del espacio, sin quitar nada: 8 módulos, 32
lecciones (3 gratis), biblioteca y constructor de prompts, quiz
«¿Qué IA te conviene?», comparador, clase gratuita y diploma.

## Cómo funciona

- **Registro correo + código sin contraseña** (Brevo). La sesión se
  guarda en cookie del servidor (HttpOnly, 90 días; fundador ~10
  años): al abrir entra directo, no pide código cada vez. También se
  puede entrar con el código de acceso `IA-XXXXXX` que llega al pagar.
- **Venta encendida desde el primer día.** 6 productos con enlaces
  Stripe ya creados en vivo (único $2,999, mensual $499, pack prompts
  $299, mentoría $799, clase en vivo $249, paquete negocios $4,999
  MXN) y transferencia SPEI con la CLABE visible en la misma pantalla,
  botón «Copiar CLABE» y concepto **«ia»**. La CLABE sale del entorno
  (`PAYMENT_CLABE`), nunca del código.
- **Detección de SPEI por Gmail** (`/api/cron/sweep`, concepto «ia»):
  al detectarse el pago, el acceso se activa solo, el código aparece
  en la misma pantalla y también llega por correo de respaldo. Si hay
  0 o varios pagos pendientes con el mismo monto, decide el fundador
  en su panel (confirmar a mano).
- **Acceso:** pago único, pack de prompts y paquete negocios =
  permanente; mensual = 30 días por pago. Lecciones gratis sin pagar;
  el resto y el avance requieren pago activo.
- **Fundador:** acceso total gratis de por vida. Panel del creador
  solo con PIN que Salvador crea la primera vez con su código de
  fundador (el de siempre, el que ya tiene) y queda recordado en su
  aparato. Desde el panel marca su correo como fundador gratis.

## Despliegue (lo hace el agente principal)

1. Crear repo GitHub `curso-ia` y subir con el manifiesto
   `../curso-ia-paths.txt` (solo UTF-8, sin binarios; la imagen
   principal va como data URI en `client/src/hero-data.ts`).
2. Base Neon nueva (p. ej. `curso-ia`) y su `DATABASE_URL`. Las
   tablas se crean solas al arrancar (migración incrustada
   `server/src/migration-sql.ts`, generada con `json.dumps` desde
   `db/migrations/0001_init.sql`).
3. Render → New → Blueprint con este repo (servicio `curso-ia`,
   Free, Oregon). Copiar variables del servicio
   `ejercicio-y-nutricion`: `STRIPE_SECRET_KEY`,
   `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `PAYMENT_CLABE`,
   `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`,
   `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `MAIL_FROM`,
   `INTERNAL_ACTION_SECRET`, `CRON_SECRET` (estos dos últimos pueden
   ser valores nuevos). Agregar la `DATABASE_URL` nueva.
4. Manual Deploy → Deploy latest commit y verificar Live:
   `https://curso-ia.onrender.com` abre, precios y CLABE visibles,
   registro con correo funciona.
5. UptimeRobot a `/health` cada 5 min y barrido a `/api/cron/sweep`
   (POST con `CRON_SECRET`) para la detección SPEI en ~1 min.
6. Salvador entra al Panel del creador, crea su PIN con su código de
   fundador y marca su correo como fundador gratis.

Notas: el webhook de Stripe usa el secreto copiado de Nutrición (sin
endpoint propio para este servicio, igual que Patria/Nova Tech/Citas):
la confirmación automática de tarjeta por webhook queda sin verificar;
SPEI sí se detecta solo y el panel confirma a mano cualquier pago.

## Desarrollo local

```sh
npm install --include=dev
npm run build
PORT=3002 PAYMENT_CLABE=012345678901234567 CRON_SECRET=prueba node server/dist/index.js
BASE=http://localhost:3002 npm run test:e2e   # 39 pruebas, MemoryStore
npm run typecheck
```

Sin `DATABASE_URL` usa MemoryStore (solo desarrollo/pruebas) y el
código de correo se devuelve en la respuesta fuera de producción.
