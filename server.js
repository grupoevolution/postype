require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.json({ limit: '20mb' })); // 20mb suporta CSV grande de import
app.use(cookieParser());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-trocar',
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 30 }
}));

app.use('/static', express.static(path.join(__dirname, 'public')));

app.use('/auth', require('./routes/auth'));
app.use('/api', require('./routes/api'));
// publico ANTES do admin: /f/:slug nao pode passar pelo requireAuth do admin
app.use('/', require('./routes/public'));
app.use('/', require('./routes/admin'));

app.use((req, res) => res.status(404).send('Pagina nao encontrada.'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Postype rodando na porta ' + PORT));
