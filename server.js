const app = require('./app');
const { porta } = require('./lib/env');

app.listen(porta, () => {
  console.log(`Estância Oliveira rodando em http://localhost:${porta}  (painel: /admin)`);
});
