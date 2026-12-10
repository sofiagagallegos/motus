// Google Apps Script for the MotusLab contact form. No deployment credentials in this file.
const BACK_URL = 'https://motusgroup.com.ar/motuslab/#contacto';
const DEFAULT_SERVICE = 'Todavía no lo sé';

function doGet() {
  return resultPage_(false, 'Este enlace recibe consultas enviadas desde MotusLab.');
}

function doPost(event) {
  const fields = (event && event.parameter) || {};
  if (field_(fields, 'sitio_web', 200) || field_(fields, 'pagina', 30) !== 'motuslab') {
    return resultPage_(false, 'Volvé a MotusLab para enviar tu consulta.');
  }
  const name = field_(fields, 'nombre', 100);
  const email = field_(fields, 'email', 254);
  const business = field_(fields, 'emprendimiento', 150);
  const service = field_(fields, 'servicio', 100) || DEFAULT_SERVICE;
  const message = field_(fields, 'mensaje', 3000);
  const goodEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
  if (!name || !goodEmail.test(email)) {
    return resultPage_(false, 'Revisá que hayas ingresado tu nombre y un email válido.');
  }
  const recipient = PropertiesService.getScriptProperties().getProperty('MOTUS_RECIPIENT');
  if (!recipient || !goodEmail.test(recipient)) {
    return resultPage_(false, 'El formulario no está disponible por el momento.');
  }

  const input = [name, email.toLowerCase(), business, service, message];
  const fingerprint = 'motuslab-' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(input))
  );
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    return resultPage_(false, 'No pudimos enviar tu consulta. Probá nuevamente en unos minutos.');
  }
  try {
    const cache = CacheService.getScriptCache();
    if (!cache.get(fingerprint)) {
      if (MailApp.getRemainingDailyQuota() < 1) {
        return resultPage_(false, 'No pudimos enviar tu consulta. Probá nuevamente más tarde.');
      }
      MailApp.sendEmail({
        to: recipient,
        replyTo: email,
        name: 'Formulario MotusLab',
        subject: 'Nueva consulta de MotusLab',
        body: ['Nombre: ' + name, 'Email: ' + email, 'Emprendimiento: ' + (business || 'No indicado'),
          'Servicio: ' + service, '', message || '(Sin mensaje adicional)'].join('\n')
      });
      cache.put(fingerprint, 'enviado', 120);
    }
    return resultPage_(true, 'Tu consulta salió del formulario. Te responderemos al email que nos dejaste.');
  } catch (error) {
    return resultPage_(false, 'No pudimos enviar tu consulta. Volvé al formulario e intentá de nuevo.');
  } finally {
    lock.releaseLock();
  }
}

function field_(data, key, limit) {
  return typeof data[key] === 'string' ? data[key].replace(/\u0000/g, '').trim().slice(0, limit) : '';
}

function resultPage_(success, message) {
  const title = success ? 'Consulta enviada' : 'No se envió la consulta';
  // The page uses fixed application strings only, never user input.
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><base target="_top">' +
    '<title>' + title + ' · MotusLab</title></head><body style="margin:0;padding:24px;background:#0D3D35;color:#FFFBF6;font:17px system-ui,sans-serif">' +
    '<main style="max-width:580px;margin:8vh auto;background:#FFFBF6;color:#0D3D35;padding:28px;border-radius:24px">' +
    '<strong>MotusLab</strong><h1>' + title + '</h1><p>' + message + '</p>' +
    '<a href="' + BACK_URL + '" style="display:inline-block;background:#C9E33B;color:#0D3D35;padding:12px 18px;border-radius:99px;font-weight:700">Volver a MotusLab</a>' +
    '</main></body></html>'
  ).setTitle(title + ' · MotusLab').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
