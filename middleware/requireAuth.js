module.exports = function requireAuth(req, res, next) {
  if (req.session && req.session.auth) return next();
  res.redirect('/auth/login');
};
