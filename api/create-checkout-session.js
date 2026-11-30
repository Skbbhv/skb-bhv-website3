// api/create-checkout-session.js
// Maakt een echte Stripe Checkout Session aan op basis van het bestelde SKB BHV-pakket.
// Vereist environment variables: STRIPE_SECRET_KEY, SITE_URL

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const PACKAGES = {
  basis: { name: 'BHV Basisexamen', price: 79 },
  herhaling: { name: 'BHV Herhaling', price: 49 },
  combi: { name: 'BHV Theorie + Praktijk', price: 179 },
};
const PASJE_PRICE = 12.50;
const LOCATION_SURCHARGE = 395;

function getDiscountRate(qty) {
  if (qty >= 25) return 0.10;
  if (qty >= 10) return 0.05;
  return 0;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { pkg, qty, withPasje, onLocation, buyer, locationRequest } = req.body || {};
    if (buyer && (typeof buyer.email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(buyer.email.trim()))) {
      return res.status(400).json({ error: 'Vul een geldig e-mailadres in.' });
    }

    // ---- EHBO-cursus (los EHBO): aparte regels, prijzen excl. btw ----
    if (pkg === 'ehbo') {
      if (!buyer || !buyer.email || !buyer.first || !buyer.last) return res.status(400).json({ error: 'Bestellersgegevens ontbreken.' });
      const quantity = Math.min(200, Math.max(1, parseInt(qty, 10) || 1));
      const euro = (x) => Math.round(x * 100);
      const regels = [{ price_data: { currency: 'eur', product_data: { name: 'EHBO-cursus' }, unit_amount: euro(99) }, quantity }];
      if (withPasje) regels.push({ price_data: { currency: 'eur', product_data: { name: 'EHBO-pasje' }, unit_amount: euro(12.5) }, quantity });
      if (onLocation) regels.push({ price_data: { currency: 'eur', product_data: { name: 'Locatietoeslag (op locatie)' }, unit_amount: euro(350) }, quantity: 1 });
      const sub = regels.reduce((t, li) => t + li.price_data.unit_amount * li.quantity, 0);
      regels.push({ price_data: { currency: 'eur', product_data: { name: 'Btw (21%)' }, unit_amount: Math.round(sub * 0.21) }, quantity: 1 });
      const siteUrl = process.env.SITE_URL || `${req.headers.origin || ''}`;
      const sessie = await stripe.checkout.sessions.create({
        mode: 'payment', payment_method_types: ['ideal', 'card', 'bancontact'], customer_email: buyer.email, line_items: regels,
        success_url: `${siteUrl}/?go=ehbo&betaald=1`, cancel_url: `${siteUrl}/?go=ehbo`,
        metadata: { kind: 'ehbo', pkg: 'ehbo', qty: String(quantity), withPasje: String(!!withPasje), onLocation: String(!!onLocation),
          buyerFirst: String(buyer.first).slice(0, 80), buyerLast: String(buyer.last).slice(0, 80), buyerEmail: buyer.email, buyerCompany: String(buyer.company || '').slice(0, 120),
          buyerTel: String(buyer.tel || '').slice(0, 30), namen: String(buyer.namen || '').slice(0, 480) },
        ...(withPasje ? { shipping_address_collection: { allowed_countries: ['NL', 'BE'] } } : {}),
      });
      return res.status(200).json({ url: sessie.url });
    }

    const packageInfo = Object.prototype.hasOwnProperty.call(PACKAGES, pkg) ? PACKAGES[pkg] : null;
    if (!packageInfo) {
      return res.status(400).json({ error: 'Onbekend pakket.' });
    }
    if (!buyer || !buyer.email || !buyer.first || !buyer.last) {
      return res.status(400).json({ error: 'Bestellersgegevens ontbreken.' });
    }

    const quantity = Math.min(50, Math.max(1, parseInt(qty, 10) || 1));
    const discount = getDiscountRate(quantity);
    const unitPrice = Math.round(packageInfo.price * (1 - discount) * 100) / 100;

    const line_items = [
      {
        price_data: {
          currency: 'eur',
          product_data: {
            name: packageInfo.name + (discount > 0 ? ` — ${Math.round(discount * 100)}% groepskorting` : ''),
          },
          unit_amount: Math.round(unitPrice * 100), // Stripe werkt in centen
        },
        quantity,
      },
    ];

    if (withPasje) {
      line_items.push({
        price_data: {
          currency: 'eur',
          product_data: { name: 'BHV-pasje' },
          unit_amount: Math.round(PASJE_PRICE * 100),
        },
        quantity,
      });
    }

    if (onLocation) {
      line_items.push({
        price_data: {
          currency: 'eur',
          product_data: { name: 'Locatietoeslag (praktijkdag op locatie)' },
          unit_amount: Math.round(LOCATION_SURCHARGE * 100),
        },
        quantity: 1,
      });
    }

           // Alle prijzen zijn exclusief btw: tel 21% btw op als aparte regel.
       const subtotalCents = line_items.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
       const vatCents = Math.round(subtotalCents * 0.21);
       line_items.push({
         price_data: {
           currency: 'eur',
           product_data: { name: 'Btw (21%)' },
           unit_amount: vatCents,
         },
         quantity: 1,
       });
    // Stripe metadata mag alleen strings bevatten en is beperkt in lengte (500 tekens per veld).
    const metadata = {
      pkg,
      qty: String(quantity),
      withPasje: String(!!withPasje),
      onLocation: String(!!onLocation),
      buyerFirst: buyer.first,
      buyerLast: buyer.last,
      buyerEmail: buyer.email,
      buyerCompany: buyer.company || '',
    };
    if (locationRequest) {
      metadata.locationRequest = JSON.stringify(locationRequest).slice(0, 490);
    }

    const siteUrl = process.env.SITE_URL || `${req.headers.origin || ''}`;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['ideal', 'card', 'bancontact'],
      customer_email: buyer.email,
      line_items,
      success_url: `${siteUrl}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/?payment=cancelled`,
      metadata,
               ...(withPasje ? { shipping_address_collection: { allowed_countries: ['NL', 'BE'] } } : {}),
      // Zet automatische facturatie aan als je facturen via Stripe wilt laten genereren i.p.v. de eigen factuurpagina:
      // invoice_creation: { enabled: true },
    });

    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('Stripe checkout session error:', err);
    return res.status(500).json({ error: 'Er ging iets mis bij het aanmaken van de betaling. Probeer het later opnieuw.' });
  }
}
