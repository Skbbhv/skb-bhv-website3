// api/lead.js
// Slaat een lead op (oefentoets, BHV-plan, rekentool). Verschijnt in het dagoverzicht en de beheer-app.
import crypto from 'crypto';
import { kv } from './_lib/kv.js';
import { isValidEmail, normalizeEmail } from './_lib/accounts.js';
import { Resend } from 'resend';
import { EHBO_TOETS_BANK, EHBO_TOETS_N, EHBO_TOETS_SLAAG, EHBO_TOETS_MAX_POGINGEN } from './_lib/ehbo-toets.js';

const BRONNEN = ['oefentoets', 'bhv-plan', 'rekentool', 'ehbo-aanvraag', 'ehbo-theorie', 'ehbo-toets-start', 'ehbo-toets-nakijken'];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TTL = 60 * 60 * 24 * 365 * 2;
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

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
    if (n > 40) return res.status(429).json({ error: 'Te veel aanvragen. Probeer het later opnieuw.' });
    // ---- EHBO-eindtoets: vragen komen van de server, nakijken gebeurt op de server ----
    if (bron === 'ehbo-toets-start') {
      const naam = String(body.naam || '').trim().slice(0, 80);
      if (!naam) return res.status(400).json({ error: 'Vul je naam in.' });
      const ak = `ehbotoets:pogingen:${email}`;
      const tel = await kv.incr(ak); if (tel === 1) await kv.expire(ak, 60 * 60 * 24 * 365);
      if (tel > EHBO_TOETS_MAX_POGINGEN) return res.status(403).json({ error: 'Je hebt de eindtoets al 2 keer gemaakt (1 herkansing). Neem contact met ons op via info@skbbhv.nl.', geenPogingen: true });
      const gekozen = shuffle(EHBO_TOETS_BANK.map((_, i) => i)).slice(0, EHBO_TOETS_N);
      const sessie = crypto.randomBytes(12).toString('base64url');
      await kv.set(`ehbotoets:sessie:${sessie}`, { email, naam, ids: gekozen, poging: tel }, { ex: 60 * 60 * 3 });
      const vragen = gekozen.map((id) => { const b = EHBO_TOETS_BANK[id]; return { id, q: b.q, o: shuffle([b.g, ...b.f]) }; });
      return res.status(200).json({ ok: true, sessie, vragen, poging: tel, herkansingOver: tel < EHBO_TOETS_MAX_POGINGEN });
    }
    if (bron === 'ehbo-toets-nakijken') {
      const sk = `ehbotoets:sessie:${String(body.sessie || '').slice(0, 40)}`;
      const sess = await kv.get(sk);
      if (!sess || sess.email !== email) return res.status(400).json({ error: 'Deze toets is verlopen. Start de eindtoets opnieuw.' });
      await kv.del(sk); // een sessie telt maar één keer
      const toegestaan = new Set(sess.ids);
      const gezien = new Set(); let goed = 0;
      for (const a of (Array.isArray(body.antwoorden) ? body.antwoorden : []).slice(0, 80)) {
        if (!Array.isArray(a)) continue;
        const [id, tekst] = a;
        if (!toegestaan.has(id) || gezien.has(id)) continue;
        gezien.add(id);
        if (EHBO_TOETS_BANK[id].g === tekst) goed++;
      }
      const totaal = sess.ids.length, nodig = Math.ceil(totaal * EHBO_TOETS_SLAAG), geslaagd = goed >= nodig;
      let token = null;
      if (geslaagd) {
        token = crypto.randomBytes(16).toString('base64url');
        await kv.set(`ehbotoets:geslaagd:${token}`, { email, naam: sess.naam, goed, totaal, at: new Date().toISOString() }, { ex: 60 * 60 * 24 * 7 });
      }
      return res.status(200).json({ ok: true, geslaagd, goed, totaal, nodig, token, herkansingOver: !geslaagd && sess.poging < EHBO_TOETS_MAX_POGINGEN });
    }
    const extra = {};
    const src = body.extra && typeof body.extra === 'object' ? body.extra : {};
    for (const [key, v] of Object.entries(src).slice(0, 20)) {
      if (['string', 'number', 'boolean'].includes(typeof v)) extra[String(key).slice(0, 30)] = typeof v === 'string' ? v.slice(0, 200) : v;
    }
    if (bron === 'ehbo-theorie') {
      const c = (x, m = 80) => String(x ?? '').trim().slice(0, m);
      const tk = `ehbotoets:geslaagd:${String(body.token || '').slice(0, 40)}`;
      const uitslag = await kv.get(tk);
      if (!c(extra.voornaam) || !c(extra.achternaam) || !/^\d{4}-\d{2}-\d{2}$/.test(c(extra.geboortedatum, 10)) || !c(extra.straat) || !c(extra.postcode, 10) || !c(extra.plaats)) {
        return res.status(400).json({ error: 'Vul alle verplichte velden in.' });
      }
      if (!uitslag || uitslag.email !== email) return res.status(400).json({ error: 'Eindtoets niet behaald of verlopen. Doe de eindtoets opnieuw.' });
      await kv.del(tk); // een geslaagd-token is maar één keer te gebruiken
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
        try {
          await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>', to: email, replyTo: 'info@skbbhv.nl',
            subject: 'Gefeliciteerd, je hebt de EHBO-theorie behaald',
            html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#12161B"><div style="background:#0B2415;padding:22px 28px;border-bottom:6px solid #12A150"><span style="color:#fff;font-size:22px;font-weight:bold">SKB BHV</span> <span style="color:#5BE39A;font-size:12px;letter-spacing:3px;margin-left:10px">EHBO</span></div><div style="border:1px solid #E1E4E9;border-top:none;padding:28px"><h2 style="margin-top:0">Gefeliciteerd, ${esc(rec.first)}!</h2><p>Je hebt de online EHBO-eindtoets gehaald met ${esc(rec.score)} van de ${esc(rec.totaal)} vragen goed.</p><p>Je gegevens hebben wij ontvangen. We nemen contact met je op om de praktijk in te plannen. Daarna ontvang je je EHBO-pas en certificaat${rec.straat ? ' op het opgegeven adres' : ''}.</p><p>Vragen? Mail naar <a href="mailto:info@skbbhv.nl">info@skbbhv.nl</a>.</p></div></div>`,
          });
        } catch (e) { console.error('EHBO-theorie bevestigingsmail mislukt:', e); }
      }
    }
    if (bron === 'ehbo-aanvraag') {
      const namen = (Array.isArray(body.deelnemers) ? body.deelnemers : []).slice(0, 200).map((x) => String(x).trim().slice(0, 160)).filter(Boolean);
      const id = crypto.randomBytes(9).toString('base64url');
      await kv.set(`ehboaanvraag:${id}`, { id, email, ...extra, deelnemers: namen, at, afgehandeld: false }, { ex: TTL });
      extra.namenlijst = namen.length ? namen.length + ' namen opgegeven' : '';
    }
    if (bron === 'ehbo-aanvraag' && process.env.RESEND_API_KEY) {
      try {
        const rij = (k, v) => v ? `<tr><td style="padding:4px 14px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
        await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>', to: 'info@skbbhv.nl', replyTo: email,
          subject: `EHBO-aanvraag: ${extra.pakket || 'EHBO'} × ${extra.aantal || 1} (${extra.naam || email})`,
          html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">Nieuwe EHBO-aanvraag</h2><table>${rij('Naam', extra.naam)}${rij('E-mail', email)}${rij('Telefoon', extra.tel)}${rij('Bedrijf', extra.bedrijf)}${rij('Pakket', extra.pakket)}${rij('Aantal', extra.aantal)}${rij('Waar', extra.waar)}${rij('Opmerking', extra.opm)}${rij('Deelnemers', extra.namenlijst)}${rij('Pasjes excl. btw', extra.pas ? '€' + extra.pas : '')}${rij('Op locatie excl. btw', extra.locatie ? '€' + extra.locatie : '')}${rij('Totaal excl. btw', extra.excl ? '€' + extra.excl : '')}</table></div>`,
        });
      } catch (e) { console.error('EHBO-aanvraag mail mislukt:', e); }
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('lead error:', err);
    return res.status(500).json({ error: 'Er ging iets mis. Probeer het later opnieuw.' });
  }
}
