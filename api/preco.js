// Preço atual do checkout Hotmart do Postres no país pedido (?c=MX).
// Usa a mesma consulta que a página de pagamento faz; se falhar, a landing fica com a tabela dela.
const { randomUUID } = require('crypto');
const PRODUTO = 'A108807635T';
const OFERTA = 'lxj7e9ul';

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  const pais = String(new URL(req.url, 'http://x').searchParams.get('c') || '');
  if (!/^[A-Z]{2}$/.test(pais)) { res.statusCode = 400; return res.end('{}'); }
  try {
    const id = randomUUID();
    const r = await fetch('https://pay.hotmart.com/api/next/load?hash=' + id, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tax: {}, regionIsoCode: '', sessionCode: randomUUID(), shopperAddress: {}, device: 'MOBILE',
        items: [{ offer: OFERTA, affiliation: PRODUTO, quantity: 1 }],
        countryIsoCode: pais, checkoutLoadId: id,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const metodos = (await r.json()).data.products[0].offer.paymentMethods;
    const { currency, value } = metodos.find((m) => m.type === 'CREDIT_CARD').amount;
    if (!(value > 0)) throw new Error('sem valor');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400');
    // O checkout mostra essas moedas sem centavos (6386.73 aparece como 6387 CLP)
    const valor = ['CLP', 'COP', 'PYG'].includes(currency) ? Math.round(value) : value;
    res.end(JSON.stringify({ moneda: currency, valor }));
  } catch (e) {
    res.statusCode = 502;
    res.end('{}');
  }
};
