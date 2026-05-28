const express = require('express');
const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session && req.session.auth) return res.redirect('/admin/funis');
  res.render('login', { erro: null });
});

router.post('/login', (req, res) => {
  const { usuario, senha } = req.body;
  if (usuario === process.env.ADMIN_USER && senha === process.env.ADMIN_PASS) {
    req.session.auth = true;
    return res.redirect('/admin/funis');
  }
  res.render('login', { erro: 'Usuario ou senha incorretos.' });
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/auth/login'));
});

module.exports = router;
