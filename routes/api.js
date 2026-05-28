const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

// ─────────────────────────────────────────────────────────────
// Recebe eventos de tracking do funil publico.
// Aceita JSON normal e tambem navigator.sendBeacon (Blob application/json).
// ─────────────────────────────────────────────────────────────
router.post('/track', (req, res) => {
  try {
    const { funil_id, tipo, dados, utm } = req.body || {};
    if (!funil_id || !tipo) return res.json({ ok: false });

    let sid = req.session.sid;
    if (!sid) { sid = crypto.randomUUID(); req.session.sid = sid; }

    const u = utm || {};
    db.prepare(`INSERT INTO eventos
      (funil_id, session_id, tipo, dados, utm_source, utm_medium, utm_campaign, utm_content)
      VALUES (?,?,?,?,?,?,?,?)`)
      .run(
        funil_id, sid, tipo, JSON.stringify(dados || {}),
        u.utm_source || '', u.utm_medium || '', u.utm_campaign || '', u.utm_content || ''
      );

    res.json({ ok: true, sid });
  } catch (e) {
    res.json({ ok: false });
  }
});

// Expor o sid do navegador (so leitura) — usado pelo funil pra anexar no link da Kirvano
router.get('/sid', (req, res) => {
  if (!req.session.sid) req.session.sid = crypto.randomUUID();
  res.json({ sid: req.session.sid });
});

// ─────────────────────────────────────────────────────────────
// WEBHOOK KIRVANO — fecha o loop de vendas
// URL publica: POST /api/webhook/kirvano  (sem auth)
// Aceita varios formatos pra ser tolerante a mudancas no payload da Kirvano.
//
// Como passar o sid: o link de checkout deve ter ?sid={session_id} ou ?ref={session_id}
// e o funil anexa isso automaticamente (ver public/funil.ejs).
// ─────────────────────────────────────────────────────────────
function pickFirst(obj, keys) {
  for (const k of keys) {
    const v = k.split('.').reduce((o, p) => {
      if (o == null) return null;
      // suporta indice de array: ex "products.0.name"
      if (/^\d+$/.test(p)) {
        const idx = parseInt(p);
        return Array.isArray(o) && o[idx] != null ? o[idx] : null;
      }
      return o[p] != null ? o[p] : null;
    }, obj);
    if (v != null && v !== '') return v;
  }
  return null;
}

// utm_content vem como "postype_<sid>_<source>" - extrai so o sid
function extrairSidDeUtmContent(uc) {
  if (!uc) return '';
  const m = String(uc).match(/^postype_([a-f0-9-]{8,})/i);
  return m ? m[1] : '';
}

function extrairSourceDeUtmContent(uc) {
  if (!uc) return '';
  const s = String(uc);
  if (s.includes('_ultima-vaga')) return 'ultima-vaga';
  if (s.includes('_funil')) return 'funil';
  return '';
}

function normalizarStatus(s) {
  const t = String(s || '').toLowerCase();
  if (['approved','paid','completed','success','aprovado','pago'].includes(t)) return 'approved';
  if (['refunded','reembolsado'].includes(t)) return 'refunded';
  if (['chargeback'].includes(t)) return 'chargeback';
  if (['canceled','cancelled','cancelado'].includes(t)) return 'canceled';
  if (['pending','waiting','aguardando','pendente'].includes(t)) return 'pending';
  return t || 'pending';
}

function normalizarPlano(p, link) {
  const t = String(p || '').toLowerCase();
  if (t.includes('vip')) return 'vip';
  if (t.includes('downsell') || t.includes('down')) return 'downsell';
  if (t.includes('basico') || t.includes('basic')) return 'basico';

  // tenta inferir pelo link do produto se a plataforma mandar
  const l = String(link || '').toLowerCase();
  if (l.includes('vip')) return 'vip';
  if (l.includes('down')) return 'downsell';
  if (l.includes('basic')) return 'basico';

  return 'outro';
}

function valorParaCentavos(v) {
  if (v == null) return 0;
  if (typeof v === 'number') {
    // se for inteiro grande, ja em centavos. Se vier float tipo 49.9, converter.
    return Number.isInteger(v) && v > 1000 ? v : Math.round(v * 100);
  }
  const s = String(v).replace(/[^\d,.\-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : Math.round(n * 100);
}

router.post('/webhook/kirvano', (req, res) => {
  try {
    const body = req.body || {};

    // ─── Idempotencia por id de transacao (Kirvano usa "sale_id") ───
    const transacao_id = String(
      pickFirst(body, [
        'sale_id','transaction_id','event_id','id',
        'sale.id','sale.code','transaction.id','transaction.code',
        'order_id','data.id','data.transaction_id','checkout_id'
      ]) || ''
    );

    if (transacao_id) {
      const existe = db.prepare('SELECT id FROM vendas WHERE transacao_id = ?').get(transacao_id);
      if (existe) {
        // atualiza so o status — webhook pode chegar varias vezes (pending -> approved)
        const novoStatus = normalizarStatus(pickFirst(body, ['status','sale.status','data.status','event']));
        if (novoStatus) {
          db.prepare(`UPDATE vendas SET status=?, raw=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
            .run(novoStatus, JSON.stringify(body), existe.id);
        }
        return res.json({ ok: true, updated: true });
      }
    }

    // ─── sid e source ───
    // Kirvano envia em utm.utm_content no formato "postype_<sid>_<source>"
    const utmContentRaw = String(
      pickFirst(body, [
        'utm.utm_content','utm_content','sale.utm_content','data.utm_content',
        'utm_data.utm_content','tracking.utm_content'
      ]) || ''
    );

    // sid direto (se vier sem prefixo) ou extraido do utm_content
    let sid = String(
      pickFirst(body, [
        'sid','ref','metadata.sid','metadata.postype_sid','utm.sid',
        'tracking.sid','checkout.metadata.sid','sale.metadata.sid','data.metadata.sid'
      ]) || ''
    );
    if (!sid && utmContentRaw) sid = extrairSidDeUtmContent(utmContentRaw);

    // ─── funil_id: pelo evento do sid ───
    let funil_id = null;
    if (sid) {
      const ev = db.prepare(
        `SELECT funil_id FROM eventos WHERE session_id = ? ORDER BY id DESC LIMIT 1`
      ).get(sid);
      if (ev) funil_id = ev.funil_id;
    }
    // fallback: funil_id explicito no payload
    if (!funil_id) {
      const fid = parseInt(pickFirst(body, ['funil_id','metadata.funil_id','external_reference']));
      if (!isNaN(fid)) funil_id = fid;
    }
    // fallback final: se so existe UM funil ativo, atribui a ele (evita vendas "orfas")
    if (!funil_id) {
      const ativos = db.prepare('SELECT id FROM funis WHERE ativo = 1').all();
      if (ativos.length === 1) funil_id = ativos[0].id;
    }

    // ─── plano (Kirvano envia em products[0]) ───
    const plano = normalizarPlano(
      pickFirst(body, [
        'plan','plano','product','product_name','offer_name',
        'products.0.name','products.0.offer_name',
        'sale.product_name','data.product_name'
      ]),
      pickFirst(body, ['product_url','checkout_url','link','products.0.offer_id'])
    );

    // ─── status ───
    const status = normalizarStatus(
      pickFirst(body, ['status','sale.status','data.status','event'])
    );

    // ─── valor (Kirvano envia em "total_price" como "R$ 49,90" ou "fiscal.total_value" como float) ───
    const valor_cents = valorParaCentavos(
      pickFirst(body, [
        'fiscal.total_value','fiscal.original_value','total_price',
        'amount','total','value','price',
        'sale.total','sale.amount','data.amount','data.total'
      ])
    );

    // ─── metodo de pagamento ───
    const metodo = String(pickFirst(body, [
      'payment_method','payment.method','method','sale.payment_method','data.payment_method'
    ]) || '').toLowerCase();

    // ─── email ───
    const email = String(pickFirst(body, [
      'customer.email','email','contactEmail','buyer.email',
      'sale.customer.email','data.customer.email'
    ]) || '');

    // ─── source: 'funil' (padrao) ou 'ultima-vaga' ───
    let source = String(pickFirst(body, [
      'source','metadata.source','sale.metadata.source','data.metadata.source'
    ]) || '').toLowerCase();
    if (!source && utmContentRaw) source = extrairSourceDeUtmContent(utmContentRaw);
    if (!['funil','ultima-vaga'].includes(source)) source = 'funil';

    db.prepare(`INSERT INTO vendas
      (funil_id, session_id, plano, status, valor_cents, moeda, metodo, transacao_id, plataforma, email, raw, source)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(funil_id, sid, plano, status, valor_cents, 'BRL', metodo, transacao_id, 'kirvano', email, JSON.stringify(body), source);

    res.json({ ok: true, funil_id, plano, valor_cents, source });
  } catch (e) {
    console.error('webhook kirvano error', e);
    res.status(200).json({ ok: false }); // 200 mesmo em erro pra plataforma nao re-tentar infinito
  }
});

module.exports = router;
