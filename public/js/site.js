// Comportamentos do site: menu, tema, galeria, lightbox, compartilhar.
(function () {
  'use strict';

  // ===== Menu do celular =====
  var btnMenu = document.getElementById('btn-menu');
  var menu = document.getElementById('menu');
  if (btnMenu && menu) {
    var fecharMenu = function () {
      menu.classList.remove('aberto');
      document.body.classList.remove('menu-aberto');
      btnMenu.setAttribute('aria-expanded', 'false');
      btnMenu.setAttribute('aria-label', 'Abrir menu');
    };
    btnMenu.addEventListener('click', function () {
      var abrir = !menu.classList.contains('aberto');
      menu.classList.toggle('aberto', abrir);
      document.body.classList.toggle('menu-aberto', abrir);
      btnMenu.setAttribute('aria-expanded', String(abrir));
      btnMenu.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) fecharMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharMenu(); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 1180) fecharMenu(); });
  }

  // ===== Tema claro/escuro =====
  var btnTema = document.getElementById('btn-tema');
  if (btnTema) {
    btnTema.addEventListener('click', function () {
      var raiz = document.documentElement;
      var novo = raiz.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      raiz.setAttribute('data-theme', novo);
      try { localStorage.setItem('tema', novo); } catch (e) { /* ignorado */ }
    });
  }

  // ===== Galeria + lightbox =====
  var galeria = document.querySelector('[data-galeria]');
  var lightbox = document.querySelector('[data-lightbox]');
  if (galeria) {
    var principal = galeria.querySelector('[data-principal]');
    var miniaturas = Array.prototype.slice.call(galeria.querySelectorAll('[data-foto]'));
    var fotos = miniaturas.length ? miniaturas.map(function (b) { return b.getAttribute('data-foto'); }) : [principal.getAttribute('src')];
    var atual = 0;

    var mostrar = function (i) {
      atual = (i + fotos.length) % fotos.length;
      principal.src = fotos[atual];
      miniaturas.forEach(function (b, k) {
        if (k === atual) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
        else b.removeAttribute('aria-current');
      });
      if (lightbox && lightbox.classList.contains('aberto')) atualizarLightbox();
    };
    miniaturas.forEach(function (b, i) { b.addEventListener('click', function () { mostrar(i); }); });

    // Deslizar o dedo na foto principal troca a foto
    var inicioX = null;
    var area = galeria.querySelector('.galeria-principal');
    area.addEventListener('touchstart', function (e) { inicioX = e.touches[0].clientX; }, { passive: true });
    area.addEventListener('touchend', function (e) {
      if (inicioX === null || fotos.length < 2) return;
      var dx = e.changedTouches[0].clientX - inicioX;
      if (Math.abs(dx) > 40) mostrar(atual + (dx < 0 ? 1 : -1));
      inicioX = null;
    });

    if (lightbox) {
      var lbImg = lightbox.querySelector('[data-lb-img]');
      var contador = lightbox.querySelector('[data-lb-contador]');
      var ultimoFoco = null;
      var atualizarLightbox = function () {
        lbImg.src = fotos[atual];
        contador.textContent = fotos.length > 1 ? (atual + 1) + ' / ' + fotos.length : '';
      };
      var abrirLb = function () {
        ultimoFoco = document.activeElement;
        atualizarLightbox();
        lightbox.classList.add('aberto');
        document.body.classList.add('menu-aberto');
        lightbox.querySelector('[data-lb-fechar]').focus();
      };
      var fecharLb = function () {
        lightbox.classList.remove('aberto');
        document.body.classList.remove('menu-aberto');
        if (ultimoFoco) ultimoFoco.focus();
      };
      lightbox.querySelector('[data-lb-ant]').hidden = fotos.length < 2;
      lightbox.querySelector('[data-lb-prox]').hidden = fotos.length < 2;
      galeria.querySelector('[data-ampliar]').addEventListener('click', abrirLb);
      lightbox.querySelector('[data-lb-fechar]').addEventListener('click', fecharLb);
      lightbox.querySelector('[data-lb-ant]').addEventListener('click', function () { mostrar(atual - 1); });
      lightbox.querySelector('[data-lb-prox]').addEventListener('click', function () { mostrar(atual + 1); });
      lightbox.addEventListener('click', function (e) { if (e.target === lightbox) fecharLb(); });
      document.addEventListener('keydown', function (e) {
        if (!lightbox.classList.contains('aberto')) return;
        if (e.key === 'Escape') fecharLb();
        if (e.key === 'ArrowLeft') mostrar(atual - 1);
        if (e.key === 'ArrowRight') mostrar(atual + 1);
      });
      var lbX = null;
      lightbox.addEventListener('touchstart', function (e) { lbX = e.touches[0].clientX; }, { passive: true });
      lightbox.addEventListener('touchend', function (e) {
        if (lbX === null) return;
        var dx = e.changedTouches[0].clientX - lbX;
        if (Math.abs(dx) > 40 && fotos.length > 1) mostrar(atual + (dx < 0 ? 1 : -1));
        lbX = null;
      });
    }
  }

  // ===== Compartilhar (abre o menu nativo do Android/iOS) =====
  document.querySelectorAll('[data-compartilhar]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dados = { title: btn.getAttribute('data-titulo') || document.title, url: location.href.split('#')[0] };
      if (navigator.share) {
        navigator.share(dados).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(dados.url).then(function () {
          var texto = btn.lastChild.textContent;
          btn.lastChild.textContent = ' Link copiado!';
          setTimeout(function () { btn.lastChild.textContent = texto; }, 2000);
        });
      }
    });
  });

  // ===== Formulários: exige nome e pelo menos um contato =====
  document.querySelectorAll('form[action="/enviar"]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      var nome = form.querySelector('[name=nome]');
      var tel = form.querySelector('[name=telefone]');
      var email = form.querySelector('[name=email]');
      var erro = '';
      if (!nome.value.trim()) erro = 'Informe seu nome.';
      else if (!tel.value.trim() && !email.value.trim()) erro = 'Informe seu WhatsApp ou e-mail para retornarmos.';
      else if (email.value.trim() && !email.checkValidity()) erro = 'Confira o e-mail digitado.';
      var aviso = form.querySelector('.alerta-js');
      if (erro) {
        e.preventDefault();
        if (!aviso) {
          aviso = document.createElement('div');
          aviso.className = 'alerta alerta-erro alerta-js';
          aviso.setAttribute('role', 'alert');
          form.insertBefore(aviso, form.querySelector('h3').nextSibling);
        }
        aviso.textContent = erro;
        aviso.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var botao = form.querySelector('[type=submit]');
      botao.disabled = true;
      botao.textContent = 'Enviando…';
    });
  });
})();
