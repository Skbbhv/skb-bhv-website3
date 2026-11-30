// api/lead.js
// Slaat een lead op (oefentoets, BHV-plan, rekentool). Verschijnt in het dagoverzicht en de beheer-app.
import crypto from 'crypto';
import { kv } from './_lib/kv.js';
import { isValidEmail, normalizeEmail } from './_lib/accounts.js';
import { Resend } from 'resend';
import { beoordeelEhboToets } from './_lib/ehbo-toets.js';

const BRONNEN = ['oefentoets', 'bhv-plan', 'rekentool', 'ehbo-aanvraag', 'ehbo-theorie'];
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
    if (bron === 'ehbo-theorie') {
      const c = (x, m = 80) => String(x ?? '').trim().slice(0, m);
      const uitslag = beoordeelEhboToets(body.antwoorden);
      if (!c(extra.voornaam) || !c(extra.achternaam) || !/^\d{4}-\d{2}-\d{2}$/.test(c(extra.geboortedatum, 10)) || !c(extra.straat) || !c(extra.postcode, 10) || !c(extra.plaats)) {
        return res.status(400).json({ error: 'Vul alle verplichte velden in.' });
      }
      if (!uitslag || !uitslag.geslaagd) return res.status(400).json({ error: 'Eindtoets niet behaald. Doe de eindtoets opnieuw.' });
      extra.score = uitslag.goed; extra.totaal = uitslag.totaal;
    }
    const at = new Date().toISOString();
    await kv.set(`lead:${at}:${crypto.randomBytes(3).toString('hex')}`, { email, bron, extra, at }, { ex: TTL });
    if (bron === 'ehbo-theorie') {
      const id = crypto.randomBytes(9).toString('base64url');
      const rec = { id, first: String(extra.voornaam).trim(), last: String(extra.achternaam).trim(), birthdate: String(extra.geboortedatum), email,
        straat: String(extra.straat).trim(), postcode: String(extra.postcode).trim().toUpperCase(), plaats: String(extra.plaats).trim(), tel: String(extra.tel || '').trim(),
        score: Number(extra.score), totaal: Number(extra.totaal), behaald: String(extra.behaald || at.slice(0, 10)), at, pasId: null };
      await kv.set(`ehbotheorie:${id}`, rec, { ex: TTL });
      if (process.env.RESEND_API_KEY) {
        try {
          const rij = (k, v) => v ? `<tr><td style="padding:4px 14px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
          await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>', to: 'info@skbbhv.nl', replyTo: email,
            subject: `EHBO-theorie behaald: ${rec.first} ${rec.last} (${rec.score}/${rec.totaal})`,
            html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">EHBO-theorie behaald</h2><p>Deze cursist heeft de online EHBO-eindtoets gehaald en staat klaar in het beheer (tab EHBO-pasjes) om de pas te maken en te versturen.</p><table>${rij('Naam', rec.first + ' ' + rec.last)}${rij('Geboortedatum', rec.birthdate)}${rij('E-mail', email)}${rij('Telefoon', rec.tel)}${rij('Adres', rec.straat)}${rij('Postcode en plaats', rec.postcode + ' ' + rec.plaats)}${rij('Score', rec.score + ' van ' + rec.totaal)}</table></div>`,
          });
        } catch (e) { console.error('EHBO-theorie mail mislukt:', e); }
      }
    }
    if (bron === 'ehbo-aanvraag' && process.env.RESEND_API_KEY) {
      try {
        const rij = (k, v) => v ? `<tr><td style="padding:4px 14px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
        await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>', to: 'info@skbbhv.nl', replyTo: email,
          subject: `EHBO-aanvraag: ${extra.pakket || 'EHBO'} × ${extra.aantal || 1} (${extra.naam || email})`,
          html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">Nieuwe EHBO-aanvraag</h2><table>${rij('Naam', extra.naam)}${rij('E-mail', email)}${rij('Telefoon', extra.tel)}${rij('Bedrijf', extra.bedrijf)}${rij('Pakket', extra.pakket)}${rij('Aantal', extra.aantal)}${rij('Waar', extra.waar)}${rij('Opmerking', extra.opm)}${rij('Pasjes excl. btw', extra.pas ? '€' + extra.pas : '')}${rij('Op locatie excl. btw', extra.locatie ? '€' + extra.locatie : '')}${rij('Totaal excl. btw', extra.excl ? '€' + extra.excl : '')}</table></div>`,
        });
      } catch (e) { console.error('EHBO-aanvraag mail mislukt:', e); }
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('lead error:', err);
    return res.status(500).json({ error: 'Er ging iets mis. Probeer het later opnieuw.' });
  }
}
