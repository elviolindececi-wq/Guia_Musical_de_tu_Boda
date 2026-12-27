const APP_URL = (process.env.APP_URL || 'https://tubodaorganizada.elviolindececi.com').replace(/\/$/, '');

async function sendTransactionalEmail({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || 'El Violín de Ceci <hola@elviolindececi.com>';
  if (!apiKey || !to) {
    return { sent: false, skipped: 'missing_resend_config' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error('Resend email error:', response.status, text);
      return { sent: false, status: response.status };
    }

    const data = await response.json().catch(() => ({}));
    return { sent: true, id: data?.id || null };
  } catch (err) {
    console.error('sendTransactionalEmail error:', err);
    return { sent: false, error: err?.message || 'unknown' };
  }
}

async function sendFullAccessReadyEmail({ to, name }) {
  const greeting = name ? `¡Hola, ${String(name).split(' ')[0]}!` : '¡Hola!';
  const loginUrl = `${APP_URL}/?modo=ingresar`;

  return sendTransactionalEmail({
    to,
    subject: '¡Tu Boda Organizada ya está lista para usar full!',
    html: `
      <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:28px 20px;color:#2c221e;background:#fcf9f5;border-radius:14px;">
        <p style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#9d7635;margin:0 0 8px;">El Violín de Ceci</p>
        <h1 style="font-size:24px;margin:0 0 14px;color:#2c221e;">${greeting} Ya podés usar Tu Boda Organizada full</h1>
        <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">
          Tu acceso completo ya quedó habilitado para <strong>${to}</strong>. Todo lo que cargaste en tu boda sigue guardado y ahora tenés desbloqueadas también las descargas de la <strong>Guía Completa (55 págs)</strong> y las <strong>9 plantillas Excel</strong>.
        </p>
        <p style="margin:22px 0;">
          <a href="${loginUrl}" style="display:inline-block;background:#8c6327;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:bold;font-size:15px;">
            Entrar a Tu Boda Organizada →
          </a>
        </p>
        <p style="font-size:13px;line-height:1.5;color:#6e625c;margin:18px 0 0;">
          Ingresá con este mismo email (${to}). Si todavía no creaste tu contraseña, tocá "Activar mi acceso" en la pantalla de ingreso.
        </p>
      </div>
    `,
  });
}

async function sendTrialWelcomeEmail({ to, name }) {
  const greeting = name ? `¡Hola, ${String(name).split(' ')[0]}!` : '¡Hola!';
  const appUrl = `${APP_URL}/?modo=ingresar`;

  return sendTransactionalEmail({
    to,
    subject: '¡Tu prueba gratis de 15 días en Tu Boda Organizada ya está lista!',
    html: `
      <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:28px 20px;color:#2c221e;background:#fcf9f5;border-radius:14px;">
        <p style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#9d7635;margin:0 0 8px;">El Violín de Ceci</p>
        <h1 style="font-size:24px;margin:0 0 14px;color:#2c221e;">${greeting} Empezaron tus 15 días gratis</h1>
        <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">
          Ya podés organizar tu boda en la plataforma: invitados, mesas del salón, presupuesto, checklist, timeline y guía musical. Sin tarjeta y sin cobros automáticos.
        </p>
        <p style="margin:22px 0;">
          <a href="${appUrl}" style="display:inline-block;background:#8c6327;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:bold;font-size:15px;">
            Abrir mi boda organizada →
          </a>
        </p>
        <p style="font-size:13px;line-height:1.5;color:#6e625c;margin:18px 0 0;">
          Cuando terminen los 15 días, todo lo que cargaste seguirá guardado y podrás activar el acceso definitivo (USD 37 pago único) para seguir usando la app y descargar la guía completa y los 9 Excel.
        </p>
      </div>
    `,
  });
}

module.exports = {
  sendTransactionalEmail,
  sendFullAccessReadyEmail,
  sendTrialWelcomeEmail,
};
