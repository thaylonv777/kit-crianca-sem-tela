// Preço atual do checkout Hotmart no país pedido (?c=MX). Sem ?p= é o Postres; ?p=mesa é o Mesa Sin Azúcar da Europa.
// Usa a mesma consulta que a página de pagamento faz; se falhar, a landing fica com a tabela dela.
const { randomUUID } = require('crypto');
const PRODUTOS = {
  postres: { produto: 'A108807635T', oferta: 'lxj7e9ul' },
  mesa: { produto: 'F108848624H', oferta: 'ykid1aeb' },
};

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  const busca = new URL(req.url, 'http://x').searchParams;
  const pais = String(busca.get('c') || '');
  const nome = busca.get('p') || 'postres';
  const item = Object.hasOwn(PRODUTOS, nome) ? PRODUTOS[nome] : null;
  if (!item || !/^[A-Z]{2}$/.test(pais)) { res.statusCode = 400; return res.end('{}'); }
  try {
    const id = randomUUID();
    const r = await fetch('https://pay.hotmart.com/api/next/load?hash=' + id, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tax: {}, regionIsoCode: '', sessionCode: randomUUID(), shopperAddress: {}, device: 'MOBILE',
        items: [{ offer: item.oferta, affiliation: item.produto, quantity: 1 }],
        countryIsoCode: pais, checkoutLoadId: id,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const metodos = (await r.json()).data.products[0].offer.paymentMethods;
    const { currency, value } = metodos.find((m) => m.type === 'CREDIT_CARD').amount;
    if (!(value > 0)) throw new Error('sem valor');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800');
    // O checkout mostra essas moedas sem centavos (6386.73 aparece como 6387 CLP)
    const valor = ['CLP', 'COP', 'PYG'].includes(currency) ? Math.round(value) : value;
    res.end(JSON.stringify({ moneda: currency, valor }));
  } catch (e) {
    res.statusCode = 502;
    res.end('{}');
  }
};
