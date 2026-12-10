// Aplica o tema salvo antes de desenhar a página (evita "piscar" de cor)
(function () {
  try {
    var salvo = localStorage.getItem('tema');
    var escuro = salvo ? salvo === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', escuro ? 'dark' : 'light');
  } catch (e) { /* navegação privada no Safari pode bloquear localStorage */ }
})();
