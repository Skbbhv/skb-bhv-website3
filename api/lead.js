// api/lead.js
// Slaat een lead op (oefentoets, BHV-plan, rekentool). Verschijnt in het dagoverzicht en de beheer-app.
import crypto from 'crypto';
import { kv } from './_lib/kv.js';
import { isValidEmail, normalizeEmail } from './_lib/accounts.js';
import { Resend } from 'resend';

const BRONNEN = ['oefentoets', 'bhv-plan', 'rekentool', 'ehbo-aanvraag'];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TTL = 60 * 60 * 24 * 365 * 2;

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const bron = BRONNEN.includes(body.bron) ? body.bron : null;
    if (!bron || !isValidEmail(email)) return res.status(400).json({ error: 'Vul een geldig e-mailadres in.' });
    const ip = String(req.headers['x-forwarded-for'] || 'onbekend').split(',')[0].trim();
    const k = `leadrate:${ip}`;
    const n = await kv.incr(k); if (n === 1) await kv.expire(k, 60 * 60);
    if (n > 20) return res.status(429).json({ error: 'Te veel aanvragen. Probeer het later opnieuw.' });
    const extra = {};
    const src = body.extra && typeof body.extra === 'object' ? body.extra : {};
    for (const [key, v] of Object.entries(src).slice(0, 20)) {
      if (['string', 'number', 'boolean'].includes(typeof v)) extra[String(key).slice(0, 30)] = typeof v === 'string' ? v.slice(0, 200) : v;
    }
    const at = new Date().toISOString();
    await kv.set(`lead:${at}:${crypto.randomBytes(3).toString('hex')}`, { email, bron, extra, at }, { ex: TTL });
    if (bron === 'ehbo-aanvraag' && process.env.RESEND_API_KEY) {
      try {
        const rij = (k, v) => v ? `<tr><td style="padding:4px 14px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
        await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>', to: 'info@skbbhv.nl', replyTo: email,
          subject: `EHBO-aanvraag: ${extra.pakket || 'EHBO'} × ${extra.aantal || 1} (${extra.naam || email})`,
          html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">Nieuwe EHBO-aanvraag</h2><table>${rij('Naam', extra.naam)}${rij('E-mail', email)}${rij('Telefoon', extra.tel)}${rij('Bedrijf', extra.bedrijf)}${rij('Pakket', extra.pakket)}${rij('Aantal', extra.aantal)}${rij('Waar', extra.waar)}${rij('Opmerking', extra.opm)}${rij('Totaal excl. btw', extra.excl ? '€' + extra.excl : '')}</table></div>`,
        });
      } catch (e) { console.error('EHBO-aanvraag mail mislukt:', e); }
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('lead error:', err);
    return res.status(500).json({ error: 'Er ging iets mis. Probeer het later opnieuw.' });
  }
}
