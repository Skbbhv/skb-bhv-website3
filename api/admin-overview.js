// api/admin-overview.js
// Beheer-app: inloggen, overzicht van deelnemers/bestellingen en pasjes als geprint markeren.
// Vereist: ADMIN_EMAIL, ADMIN_PASSWORD (zie api/_lib/admin.js) en de Supabase-opslag (api/_lib/kv.js).

import { kv } from './_lib/kv.js';
import crypto from 'crypto';
import { Resend } from 'resend';
import Stripe from 'stripe';
import { checkAdmin, ADMIN_OWNER_EMAIL } from './_lib/admin.js';
import { hashPassword, COMPANY_FOOTER_HTML, PACKAGE_NAMES, isValidEmail, normalizeEmail } from './_lib/accounts.js';
import { issueCertNumber, issuePasNumber, PASSED_TTL_SECONDS, newVerifyCode, ensureVerifyCode, issueEhboNumber, newEhboVerifyCode, EHBO_TTL_SECONDS } from './_lib/numbers.js';
import { sendCertificateMail, sendEhboCertificateMail } from './_lib/certmail.js';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM_EMAIL = process.env.FROM_EMAIL || 'SKB BHV <onboarding@resend.dev>';
const RESET_TTL = 30 * 60;
const EHBO_KWALIFICATIES = ['EHBO', 'EHBO + AED', 'Kinder-EHBO', 'EHBO-herhaling'];

const P_FIELDS = ['token', 'first', 'last', 'birthdate', 'pkg', 'status', 'correct', 'total', 'pct', 'certNumber',
  'pasNumber', 'passDate', 'withPasje', 'theorie', 'praktijk', 'verifyCode', 'onLocation', 'buyerEmail', 'orderId', 'createdAt', 'createdBy', 'attempts', 'pasPrintedAt', 'revokedAt', 'revokeReason', 'pasHistorie'];

function pick(obj, fields) {
  const out = {};
  for (const f of fields) if (obj && obj[f] !== undefined) out[f] = obj[f];
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  res.setHeader('Cache-Control', 'no-store');
  try {
    const body = req.body || {};

    // Wachtwoord instellen/vergeten: link gaat altijd naar de mailbox van de eigenaar.
    if (body.action === 'resetRequest') {
      const allowed = await kv.set('adminreset-lock', 1, { nx: true, ex: 60 });
      if (allowed && resend) {
        const token = crypto.randomBytes(24).toString('base64url');
        await kv.set(`adminreset:${token}`, 1, { ex: RESET_TTL });
        const siteUrl = process.env.SITE_URL || `https://${req.headers.host}`;
        const link = `${siteUrl.replace(/\/$/, '')}/beheer?reset=${token}`;
        await resend.emails.send({
          from: FROM_EMAIL, to: ADMIN_OWNER_EMAIL, subject: 'Beheerderswachtwoord instellen – SKB BHV',
          html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;line-height:1.6">
            <h2 style="margin:0 0 12px">Beheerderswachtwoord instellen</h2>
            <p>Klik op de knop om een nieuw wachtwoord voor de SKB BHV beheer-app in te stellen. De link werkt 30 minuten en één keer.</p>
            <p><a href="${link}" style="display:inline-block;background:#E0101F;color:#fff;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:bold">Wachtwoord instellen</a></p>
            <p style="color:#666;font-size:13px">Heb je dit niet aangevraagd? Dan kun je deze mail negeren.</p><p style="color:#888;font-size:12px">${COMPANY_FOOTER_HTML}</p></div>`,
        });
      }
      if (!resend) return res.status(500).json({ error: 'E-mail versturen is niet ingesteld (RESEND_API_KEY).' });
      return res.status(200).json({ ok: true, to: ADMIN_OWNER_EMAIL });
    }
    if (body.action === 'resetSet') {
      const token = String(body.token || '').slice(0, 64);
      const pw = String(body.newPassword || '');
      if (pw.length < 8) return res.status(400).json({ error: 'Kies een wachtwoord van minimaal 8 tekens.' });
      if (!token || !(await kv.get(`adminreset:${token}`))) {
        return res.status(400).json({ error: 'Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.' });
      }
      await kv.del(`adminreset:${token}`);
      const { hash, salt } = hashPassword(pw);
      await kv.set('admin:auth', { email: ADMIN_OWNER_EMAIL, passHash: hash, passSalt: salt, updatedAt: new Date().toISOString() });
      const ip = String(req.headers['x-forwarded-for'] || 'onbekend').split(',')[0].trim();
      await kv.del(`adminfail:${ip}`);
      return res.status(200).json({ ok: true, email: ADMIN_OWNER_EMAIL });
    }

    const denied = await checkAdmin(req, body);
    if (denied) return res.status(denied.status).json({ error: denied.error });

    if (body.action === 'login') return res.status(200).json({ ok: true });

    if (body.action === 'overview') {
      const [parts, orders, accounts] = await Promise.all([
        kv.scan('participant:', 5000), kv.scan('order:', 5000), kv.scan('account:', 5000),
      ]);
      for (const r of parts) {
        if (r.value && r.value.status === 'passed' && !r.value.verifyCode) {
          r.value = await ensureVerifyCode(r.key.slice('participant:'.length), r.value);
        }
      }
      const participants = parts
        .filter((r) => r.value && typeof r.value === 'object')
        .map((r) => ({ token: r.key.slice('participant:'.length), ...pick(r.value, P_FIELDS) }));
      const orderList = orders
        .filter((r) => r.value && typeof r.value === 'object')
        .map((r) => {
          const o = r.value;
          return {
            id: o.id || r.key.slice(6), email: o.email || null, createdAt: o.createdAt || null,
            pkg: o.order && o.order.pkg, qty: o.order && o.order.qty, withPasje: !!(o.order && o.order.withPasje),
            onLocation: !!(o.order && o.order.onLocation), total: o.order && o.order.total,
            company: (o.buyer && o.buyer.company) || '', buyer: o.buyer ? `${o.buyer.first || ''} ${o.buyer.last || ''}`.trim() : '',
            payment: o.payment || o.paidVia || null,
            roster: Array.isArray(o.roster) ? o.roster.filter(Boolean).map((e) => pick(e, P_FIELDS)) : [],
          };
        });
      return res.status(200).json({ ok: true, participants, orders: orderList, accounts: accounts.length, at: new Date().toISOString() });
    }

    if (body.action === 'omzet') {
      const maandVan = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }).slice(0, 7);
      const nu = new Date();
      const maanden = [];
      for (let k = 11; k >= 0; k--) { const d = new Date(nu.getFullYear(), nu.getMonth() - k, 15); maanden.push(d.toISOString().slice(0, 7)); }
      const leeg = () => ({ stripeBruto: 0, stripeKosten: 0, stripeNetto: 0, terugbetaald: 0, handmatig: 0, handmatigPer: {}, bestellingen: 0 });
      const per = Object.fromEntries(maanden.map((m) => [m, leeg()]));
      const start = Math.floor(new Date(nu.getFullYear(), nu.getMonth() - 11, 1).getTime() / 1000);
      let stripeOk = false, stripeFout = null;
      if (process.env.STRIPE_SECRET_KEY) {
        try {
          const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
          let n = 0;
          for await (const bt of stripe.balanceTransactions.list({ created: { gte: start }, limit: 100 })) {
            if (++n > 5000) break;
            const m = maandVan(bt.created * 1000);
            if (!per[m]) continue;
            if (bt.type === 'charge' || bt.type === 'payment') {
              per[m].stripeBruto += bt.amount / 100; per[m].stripeKosten += bt.fee / 100; per[m].stripeNetto += bt.net / 100;
            } else if (bt.type === 'refund' || bt.type === 'payment_refund') {
              per[m].terugbetaald += -bt.amount / 100; per[m].stripeNetto += bt.net / 100; per[m].stripeKosten += bt.fee / 100;
            }
          }
          stripeOk = true;
        } catch (e) { console.error('stripe omzet', e); stripeFout = 'Stripe kon niet worden uitgelezen.'; }
      } else stripeFout = 'STRIPE_SECRET_KEY ontbreekt.';
      const orders = await kv.scan('order:', 5000);
      for (const r of orders) {
        const o = r.value; if (!o || !o.createdAt) continue;
        const m = maandVan(new Date(o.createdAt).getTime()); if (!per[m]) continue;
        per[m].bestellingen++;
        const total = Number(o.order && o.order.total) || 0;
        const handmatig = o.createdBy === 'admin' || String(o.id || '').startsWith('handmatig_');
        if (handmatig) {
          per[m].handmatig += total;
          const pm = (o.order && o.order.paymentMethod) || 'contant';
          per[m].handmatigPer[pm] = (per[m].handmatigPer[pm] || 0) + total;
        } else if (!stripeOk) {
          per[m].stripeBruto += total; // terugval: bedrag uit de bestelling
        }
      }
      const rond = (x) => Math.round(x * 100) / 100;
      const lijst = maanden.map((m) => {
        const x = per[m];
        const totaalIncl = x.stripeBruto - x.terugbetaald + x.handmatig;
        return { maand: m, stripeBruto: rond(x.stripeBruto), stripeKosten: rond(x.stripeKosten), stripeNetto: rond(x.stripeNetto), terugbetaald: rond(x.terugbetaald),
          handmatig: rond(x.handmatig), handmatigPer: Object.fromEntries(Object.entries(x.handmatigPer).map(([k, v]) => [k, rond(v)])),
          bestellingen: x.bestellingen, totaalIncl: rond(totaalIncl), totaalExcl: rond(totaalIncl / 1.21), btw: rond(totaalIncl - totaalIncl / 1.21) };
      });
      return res.status(200).json({ ok: true, stripeOk, stripeFout, maanden: lijst });
    }

    if (body.action === 'markPrinted') {
      const tokens = Array.isArray(body.tokens) ? body.tokens.slice(0, 500).map((t) => String(t).slice(0, 40)) : [];
      const now = body.undo ? null : new Date().toISOString();
      let n = 0;
      for (const t of tokens) {
        const rec = await kv.get(`participant:${t}`);
        if (!rec) continue;
        if (await kv.update(`participant:${t}`, { ...rec, pasPrintedAt: now })) n++;
      }
      return res.status(200).json({ ok: true, updated: n });
    }

    if (body.action === 'addPassed') {
      const clean = (v, max = 60) => String(v ?? '').trim().slice(0, max);
      const first = clean(body.first), last = clean(body.last);
      const birthdate = clean(body.birthdate, 10);
      const email = normalizeEmail(body.email);
      const pkg = PACKAGE_NAMES[body.pkg] ? body.pkg : null;
      if (!body.theorie && !body.praktijk) return res.status(400).json({ error: 'Vink theorie, praktijk of allebei aan.' });
      if (!first || !last || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || !pkg || !isValidEmail(email)) {
        return res.status(400).json({ error: 'Vul voornaam, achternaam, geboortedatum, pakket en een geldig e-mailadres in.' });
      }
      let pct = body.pct === '' || body.pct == null ? null : Math.round(Number(body.pct));
      if (pct != null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) return res.status(400).json({ error: 'Score moet tussen 0 en 100 liggen.' });
      const passDay = /^\d{4}-\d{2}-\d{2}$/.test(String(body.passDate || '')) ? String(body.passDate) : null;
      const passDate = passDay ? new Date(passDay + 'T12:00:00Z').toISOString() : new Date().toISOString();

      const token = crypto.randomBytes(9).toString('base64url');
      const record = {
        token, first, last, birthdate, pkg,
        withPasje: !!body.withPasje, onLocation: false,
        theorie: !!body.theorie, praktijk: !!body.praktijk,
        buyerEmail: email, email,
        status: 'passed',
        correct: pct != null ? Math.round(75 * pct / 100) : null, total: pct != null ? 75 : null, pct,
        certNumber: null, pasNumber: null, passDate, finishedAt: passDate,
        attempts: 0, createdAt: new Date().toISOString(), createdBy: 'admin-geslaagd',
      };
      record.certNumber = await issueCertNumber(token);
      record.verifyCode = await newVerifyCode(token);
      if (record.withPasje) record.pasNumber = await issuePasNumber();
      await kv.set(`participant:${token}`, record, { ex: PASSED_TTL_SECONDS });

      let mail = { sent: false, reason: 'Niet verstuurd (uitgezet).' };
      if (body.sendMail !== false) {
        try { mail = await sendCertificateMail(record, token); await kv.set(`certmail:${token}`, 1, { ex: PASSED_TTL_SECONDS }); }
        catch (e) { console.error('certificaatmail (beheer) mislukt:', e); mail = { sent: false, reason: 'Versturen mislukt.' }; }
      }
      const siteUrl = (process.env.SITE_URL || `https://${req.headers.host}`).replace(/\/$/, '');
      return res.status(200).json({ ok: true, token, certNumber: record.certNumber, pasNumber: record.pasNumber,
        verifyCode: record.verifyCode, link: `${siteUrl}/?p=${token}`, mailSent: !!mail.sent, mailReason: mail.reason || null });
    }

    // ---------- EHBO-pasjes ----------
    if (body.action === 'ehboList') {
      const rows = await kv.scan('ehbo:', 5000);
      const lijst = rows
        .filter((r) => r.value && typeof r.value === 'object')
        .map((r) => r.value)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return res.status(200).json({ ok: true, pasjes: lijst });
    }

    if (body.action === 'ehboAdd') {
      const clean = (v, max = 60) => String(v ?? '').trim().slice(0, max);
      const first = clean(body.first), last = clean(body.last);
      const birthdate = clean(body.birthdate, 10);
      const kwal = EHBO_KWALIFICATIES.includes(body.kwal) ? body.kwal : null;
      const jaren = [1, 2, 3].includes(Number(body.jaren)) ? Number(body.jaren) : 1;
      if (!first || !last || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || !kwal) {
        return res.status(400).json({ error: 'Vul voornaam, achternaam, geboortedatum en kwalificatie in.' });
      }
      const dag = /^\d{4}-\d{2}-\d{2}$/.test(String(body.passDate || '')) ? String(body.passDate) : new Date().toISOString().slice(0, 10);
      const eind = new Date(dag + 'T12:00:00Z');
      if (isNaN(eind.getTime())) return res.status(400).json({ error: 'Ongeldige datum.' });
      eind.setUTCFullYear(eind.getUTCFullYear() + jaren);
      const id = crypto.randomBytes(9).toString('base64url');
      const record = {
        id, first, last, birthdate, kwal, jaren,
        passDate: dag, validUntil: eind.toISOString().slice(0, 10),
        straat: clean(body.straat, 80) || null, postcode: clean(body.postcode, 10).toUpperCase() || null, plaats: clean(body.plaats, 60) || null, tel: clean(body.tel, 30) || null,
        email: isValidEmail(normalizeEmail(body.email)) ? normalizeEmail(body.email) : null,
        ehboNumber: null, verifyCode: null, pasPrintedAt: null, certMailAt: null,
        createdAt: new Date().toISOString(), createdBy: 'admin',
      };
      record.ehboNumber = await issueEhboNumber(id);
      record.verifyCode = await newEhboVerifyCode(id);
      let mail = { sent: false, reason: record.email ? 'Niet verstuurd (uitgezet).' : 'Geen e-mailadres ingevuld.' };
      if (record.email && body.sendMail !== false) {
        try { mail = await sendEhboCertificateMail(record); if (mail.sent) record.certMailAt = new Date().toISOString(); }
        catch (e) { console.error('EHBO-certificaatmail mislukt:', e); mail = { sent: false, reason: 'Versturen mislukt.' }; }
      }
      await kv.set(`ehbo:${id}`, record, { ex: EHBO_TTL_SECONDS });
      const tid = String(body.theorieId || '').slice(0, 40);
      if (tid) { const t = await kv.get(`ehbotheorie:${tid}`); if (t) await kv.update(`ehbotheorie:${tid}`, { ...t, pasId: id }); }
      return res.status(200).json({ ok: true, pas: record, mailSent: !!mail.sent, mailReason: mail.reason || null });
    }

    if (body.action === 'ehboTheorieList') {
      const rows = await kv.scan('ehbotheorie:', 2000);
      const lijst = rows.filter((r) => r.value && typeof r.value === 'object').map((r) => r.value)
        .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
      return res.status(200).json({ ok: true, lijst });
    }
    if (body.action === 'ehboTheorieDelete') {
      const id = String(body.id || '').slice(0, 40);
      if (!id || !(await kv.get(`ehbotheorie:${id}`))) return res.status(404).json({ error: 'Niet gevonden.' });
      await kv.del(`ehbotheorie:${id}`);
      return res.status(200).json({ ok: true });
    }

    if (body.action === 'ehboAanvraagList') {
      const rows = await kv.scan('ehboaanvraag:', 2000);
      const lijst = rows.filter((r) => r.value && typeof r.value === 'object').map((r) => r.value)
        .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
      return res.status(200).json({ ok: true, lijst });
    }
    if (body.action === 'ehboAanvraagUpdate') {
      const id = String(body.id || '').slice(0, 40);
      const rec = id ? await kv.get(`ehboaanvraag:${id}`) : null;
      if (!rec) return res.status(404).json({ error: 'Aanvraag niet gevonden.' });
      if (body.verwijder) { await kv.del(`ehboaanvraag:${id}`); return res.status(200).json({ ok: true, verwijderd: true }); }
      rec.afgehandeld = !!body.afgehandeld;
      await kv.update(`ehboaanvraag:${id}`, rec);
      return res.status(200).json({ ok: true, aanvraag: rec });
    }

    if (body.action === 'ehboSendCert' || body.action === 'ehboUpdateEmail') {
      const id = String(body.id || '').slice(0, 40);
      const rec = id ? await kv.get(`ehbo:${id}`) : null;
      if (!rec) return res.status(404).json({ error: 'EHBO-pas niet gevonden.' });
      if (body.action === 'ehboUpdateEmail') {
        const e = normalizeEmail(body.email);
        if (e && !isValidEmail(e)) return res.status(400).json({ error: 'Ongeldig e-mailadres.' });
        rec.email = e || null;
      }
      let mail = null;
      if ((body.action === 'ehboSendCert' || body.resend) && rec.revokedAt) {
        if (body.action === 'ehboSendCert') return res.status(409).json({ error: 'Deze EHBO-pas is ingetrokken en wordt niet meer gemaild.' });
        mail = { sent: false, reason: 'pas is ingetrokken' };
      } else if (body.action === 'ehboSendCert' || body.resend) {
        try { mail = await sendEhboCertificateMail(rec); if (mail.sent) rec.certMailAt = new Date().toISOString(); }
        catch (e) { console.error('EHBO-certificaatmail mislukt:', e); mail = { sent: false, reason: 'Versturen mislukt.' }; }
      }
      await kv.update(`ehbo:${id}`, rec);
      return res.status(200).json({ ok: true, pas: rec, mailSent: mail ? !!mail.sent : null, mailReason: mail ? (mail.reason || null) : null });
    }

    if (body.action === 'updateEmail') {
      const token = String(body.token || '').slice(0, 40);
      const rec = token ? await kv.get(`participant:${token}`) : null;
      if (!rec) return res.status(404).json({ error: 'Deelnemer niet gevonden.' });
      const e = normalizeEmail(body.email);
      if (!isValidEmail(e)) return res.status(400).json({ error: 'Ongeldig e-mailadres.' });
      rec.buyerEmail = e;
      if (rec.email) rec.email = e;
      await kv.update(`participant:${token}`, rec);
      let mail = null;
      if (body.resend && rec.revokedAt) mail = { sent: false, reason: 'certificaat is ingetrokken' };
      else if (body.resend && rec.status === 'passed' && rec.certNumber) {
        try { mail = await sendCertificateMail(rec, token); } catch (err) { console.error(err); mail = { sent: false, reason: 'Versturen mislukt.' }; }
      }
      return res.status(200).json({ ok: true, email: e, mailSent: mail ? !!mail.sent : null, mailReason: mail ? (mail.reason || null) : null });
    }

    if (body.action === 'ehboMarkPrinted') {
      const ids = Array.isArray(body.ids) ? body.ids.slice(0, 500).map((t) => String(t).slice(0, 40)) : [];
      const now = body.undo ? null : new Date().toISOString();
      let n = 0;
      for (const id of ids) {
        const rec = await kv.get(`ehbo:${id}`);
        if (!rec) continue;
        if (await kv.update(`ehbo:${id}`, { ...rec, pasPrintedAt: now })) n++;
      }
      return res.status(200).json({ ok: true, updated: n });
    }

    if (body.action === 'ehboDelete') {
      const id = String(body.id || '').slice(0, 40);
      const rec = id ? await kv.get(`ehbo:${id}`) : null;
      if (!rec) return res.status(404).json({ error: 'EHBO-pas niet gevonden.' });
      await kv.del(`ehbo:${id}`);
      if (rec.verifyCode) await kv.del(`ehbover:${rec.verifyCode}`);
      if (rec.ehboNumber) await kv.del(`ehbonr:${rec.ehboNumber}`);
      for (const h of Array.isArray(rec.pasHistorie) ? rec.pasHistorie : []) {
        if (h.verifyCode) await kv.del(`ehbover:${h.verifyCode}`);
        if (h.pasNumber) await kv.del(`ehbonr:${h.pasNumber}`);
      }
      return res.status(200).json({ ok: true });
    }

    // BHV-certificaat/-pas of EHBO-pas intrekken (of het intrekken ongedaan maken).
    // Ingetrokken = de QR-check en het register tonen 'ingetrokken', niet meer geldig.
    if (body.action === 'revokePas') {
      const soort = body.soort === 'ehbo' ? 'ehbo' : 'bhv';
      const id = String(body.id || '').slice(0, 40);
      const key = soort === 'ehbo' ? `ehbo:${id}` : `participant:${id}`;
      const rec = id ? await kv.get(key) : null;
      if (!rec) return res.status(404).json({ error: soort === 'ehbo' ? 'EHBO-pas niet gevonden.' : 'Deelnemer niet gevonden.' });
      if (soort === 'bhv' && (rec.status !== 'passed' || !rec.certNumber)) return res.status(409).json({ error: 'Deze deelnemer heeft geen certificaat om in te trekken.' });
      if (body.herstel) {
        delete rec.revokedAt; delete rec.revokeReason;
      } else {
        rec.revokedAt = new Date().toISOString();
        rec.revokeReason = String(body.reden || '').trim().slice(0, 200) || null;
      }
      if (!(await kv.update(key, rec))) return res.status(500).json({ error: 'Opslaan mislukt.' });
      return res.status(200).json({ ok: true, revokedAt: rec.revokedAt || null, revokeReason: rec.revokeReason || null });
    }

    // Pasje kwijt: nieuw pasje (nieuw pasnummer + nieuwe QR-code) en het oude blokkeren.
    // De oude QR-code blijft bestaan als markering, zodat de check 'Geblokkeerd — vervangen' toont.
    // Het certificaat zelf (BHV-certificaatnummer, geldigheid) blijft ongewijzigd.
    if (body.action === 'vervangPas') {
      const soort = body.soort === 'ehbo' ? 'ehbo' : 'bhv';
      const id = String(body.id || '').slice(0, 40);
      const key = soort === 'ehbo' ? `ehbo:${id}` : `participant:${id}`;
      const rec = id ? await kv.get(key) : null;
      if (!rec) return res.status(404).json({ error: soort === 'ehbo' ? 'EHBO-pas niet gevonden.' : 'Deelnemer niet gevonden.' });
      if (rec.revokedAt) return res.status(409).json({ error: 'Deze pas is ingetrokken. Herstel hem eerst voordat je een nieuw pasje aanvraagt.' });
      const oudNr = soort === 'ehbo' ? rec.ehboNumber : rec.pasNumber;
      if (soort === 'bhv' && (rec.status !== 'passed' || !rec.certNumber)) return res.status(409).json({ error: 'Deze deelnemer heeft geen certificaat.' });
      if (soort === 'ehbo' && (!oudNr || !rec.verifyCode)) return res.status(409).json({ error: 'Er is nog geen pasje uitgegeven om te vervangen.' });
      if (soort === 'bhv' && !rec.verifyCode) rec.verifyCode = await newVerifyCode(id); // oudere records zonder code
      const nu = new Date().toISOString();
      const reden = String(body.reden || '').trim().slice(0, 200) || null;
      const oudCode = rec.verifyCode;
      let nieuwNr, nieuwCode;
      if (soort === 'ehbo') { nieuwNr = await issueEhboNumber(id); nieuwCode = await newEhboVerifyCode(id); }
      else { nieuwNr = await issuePasNumber(); nieuwCode = await newVerifyCode(id); }
      if (soort === 'bhv') rec.withPasje = true;
      rec.pasHistorie = [...(Array.isArray(rec.pasHistorie) ? rec.pasHistorie : []), { pasNumber: oudNr || null, verifyCode: oudCode, vervangenAt: nu, reden }].slice(-10);
      if (soort === 'ehbo') rec.ehboNumber = nieuwNr; else rec.pasNumber = nieuwNr;
      rec.verifyCode = nieuwCode;
      rec.pasPrintedAt = null; // komt terug in de printlijst
      if (!(await kv.update(key, rec))) return res.status(500).json({ error: 'Opslaan mislukt.' });
      // Oude QR-code (en bij EHBO het oude pasnummer) blokkeren
      const blok = { vervangen: true, soort, id, pasNumber: oudNr, at: nu };
      if (soort === 'ehbo') {
        await kv.set(`ehbover:${oudCode}`, blok, { ex: EHBO_TTL_SECONDS });
        await kv.set(`ehbonr:${oudNr}`, blok, { ex: EHBO_TTL_SECONDS });
      } else {
        await kv.set(`verify:${oudCode}`, blok, { ex: PASSED_TTL_SECONDS });
      }
      let mail = { sent: false, reason: 'Niet verstuurd (uitgezet).' };
      if (body.sendMail) {
        try {
          mail = soort === 'ehbo'
            ? (rec.email ? await sendEhboCertificateMail(rec) : { sent: false, reason: 'Geen e-mailadres bekend.' })
            : await sendCertificateMail(rec, id);
          if (soort === 'ehbo' && mail.sent) { rec.certMailAt = new Date().toISOString(); await kv.update(key, rec); }
        } catch (e) { console.error('mail na nieuw pasje mislukt:', e); mail = { sent: false, reason: 'Versturen mislukt.' }; }
      }
      return res.status(200).json({ ok: true, pasNumber: nieuwNr, verifyCode: nieuwCode, oudPasNumber: oudNr || null,
        withPasje: !!rec.withPasje, pasHistorie: rec.pasHistorie, mailSent: !!mail.sent, mailReason: mail.reason || null });
    }

    if (body.action === 'resendCert') {
      const token = String(body.token || '').slice(0, 40);
      const rec = token ? await kv.get(`participant:${token}`) : null;
      if (!rec || rec.status !== 'passed' || !rec.certNumber) return res.status(404).json({ error: 'Geen geslaagde deelnemer gevonden.' });
      if (rec.revokedAt) return res.status(409).json({ error: 'Dit certificaat is ingetrokken en wordt niet meer gemaild.' });
      const mail = await sendCertificateMail(rec, token);
      return res.status(200).json({ ok: true, mailSent: !!mail.sent, mailReason: mail.reason || null });
    }

    return res.status(400).json({ error: 'Onbekende actie.' });
  } catch (err) {
    console.error('admin-overview error:', err);
    return res.status(500).json({ error: 'Er ging iets mis. Probeer het later opnieuw.' });
  }
}
