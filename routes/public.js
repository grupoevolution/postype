const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

function renderFunil(req, res, ultimaVaga){
  const funil = db.prepare('SELECT * FROM funis WHERE slug = ?').get(req.params.slug);
  if (!funil) return res.status(404).send('Funil nao encontrado.');
  if (!funil.ativo) return res.status(403).send('Funil desativado.');

  // garante uma sessao para costurar todos os eventos do mesmo lead
  if (!req.session.sid) req.session.sid = crypto.randomUUID();

  let oferta = {};
  try { oferta = JSON.parse(funil.oferta || '{}'); } catch (e) { oferta = {}; }

  res.render('public/funil', { funil, oferta, ultimaVaga: !!ultimaVaga });
}

// Pagina publica do funil — o que o lead ve ao sair do typebot.
router.get('/f/:slug', (req, res) => renderFunil(req, res, false));

// Pagina de recovery — abre direto na pagina de vendas com o popup de downsell aberto.
// Usado para reenviar pra leads que abandonaram o checkout (pix nao pago, etc.)
router.get('/f/:slug/ultima-vaga', (req, res) => renderFunil(req, res, true));

module.exports = router;
