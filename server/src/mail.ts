// Curso de IA — correo por Brevo (códigos de acceso).
// Sin BREVO_API_KEY, el envío se apaga solo y se avisa en el log
// (en desarrollo local el código se devuelve en la respuesta de la
// API solo si NODE_ENV no es production; ver server/src/index.ts).
// Nunca se imprime la clave.
const brevoKey = process.env.BREVO_API_KEY ?? "";
const brevoSender = process.env.BREVO_SENDER_EMAIL ?? "";
const mailFrom = process.env.MAIL_FROM ?? "Curso de Inteligencia Artificial <noreply@cursoia.mx>";

export function mailConfigured(): boolean {
  return brevoKey.length > 0 && brevoSender.length > 0;
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  if (!mailConfigured()) {
    console.warn("[mail] Sin BREVO_API_KEY/BREVO_SENDER_EMAIL: correo no enviado.");
    return false;
  }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": brevoKey },
      body: JSON.stringify({
        sender: { email: brevoSender, name: "Curso de Inteligencia Artificial" },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      console.error(`[mail] Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[mail] Error enviando correo:", (err as Error).message);
    return false;
  }
}

export async function sendLoginCodeEmail(to: string, code: string): Promise<boolean> {
  return sendEmail(
    to,
    `Tu código de acceso — Curso de Inteligencia Artificial (${code})`,
    `<p>Hola,</p><p>Tu código para entrar al Curso de Inteligencia Artificial es:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>Vence en 30 minutos. Si no lo pediste, ignora este correo.</p>`,
    `Hola,\n\nTu código para entrar al Curso de Inteligencia Artificial es: ${code}\n\nVence en 30 minutos. Si no lo pediste, ignora este correo.`,
  );
}

export async function sendAccessEmail(to: string, productName: string, accessCode: string): Promise<boolean> {
  const base = process.env.PUBLIC_BASE_URL ?? "https://curso-ia-vfxo.onrender.com";
  return sendEmail(
    to,
    "Tu acceso quedó activo — Curso de Inteligencia Artificial",
    `<p>Hola,</p><p>Tu pago de <strong>${productName}</strong> quedó confirmado y tu acceso al Curso de Inteligencia Artificial ya está activo.</p><p>Tu código de acceso es:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${accessCode}</p><p>Entra en <a href="${base}">${base}</a> con tu correo (te llega un código de 6 dígitos) o con este código en «Mi curso». Tu sesión queda guardada en tu teléfono.</p>`,
    `Hola,\n\nTu pago de ${productName} quedó confirmado y tu acceso al Curso de Inteligencia Artificial ya está activo.\n\nTu código de acceso es: ${accessCode}\n\nEntra en ${base} con tu correo (te llega un código de 6 dígitos) o con este código en «Mi curso». Tu sesión queda guardada en tu teléfono.`,
  );
}

export { mailFrom };
