// Comportamentos do painel
(function () {
  'use strict';
  var btn = document.getElementById('btn-adm-menu');
  var nav = document.getElementById('adm-nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var abrir = !nav.classList.contains('aberto');
      nav.classList.toggle('aberto', abrir);
      btn.setAttribute('aria-expanded', String(abrir));
    });
  }

  var btnTema = document.getElementById('btn-tema');
  if (btnTema) {
    btnTema.addEventListener('click', function () {
      var r = document.documentElement;
      var novo = r.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      r.setAttribute('data-theme', novo);
      try { localStorage.setItem('tema', novo); } catch (e) { /* ignorado */ }
    });
  }

  // Confirmação antes de excluir
  document.querySelectorAll('form[data-confirmar]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      if (!window.confirm(f.getAttribute('data-confirmar'))) e.preventDefault();
    });
  });

  // Prévia das fotos escolhidas antes de enviar
  document.querySelectorAll('input[type=file][data-previa]').forEach(function (input) {
    var alvo = document.getElementById(input.getAttribute('data-previa'));
    input.addEventListener('change', function () {
      if (!alvo) return;
      alvo.innerHTML = '';
      Array.prototype.forEach.call(input.files, function (arquivo) {
        if (!/^image\//.test(arquivo.type)) return;
        var img = document.createElement('img');
        img.className = 'miniatura';
        img.alt = '';
        img.src = URL.createObjectURL(arquivo);
        alvo.appendChild(img);
      });
    });
  });

  // Desabilita o botão ao enviar (evita cadastro duplicado em conexão lenta)
  document.querySelectorAll('form[data-enviando]').forEach(function (f) {
    f.addEventListener('submit', function () {
      f.querySelectorAll('[type=submit]').forEach(function (b) { b.disabled = true; });
      var aviso = f.querySelector('[data-aviso-envio]');
      if (aviso) aviso.hidden = false;
    });
  });

  // Cadastro rápido de pai/mãe que ainda não existem
  var dialogo = document.getElementById('dialogo-ancestral');
  if (dialogo) {
    var alvoSelect = null;
    document.querySelectorAll('[data-novo-ancestral]').forEach(function (b) {
      b.addEventListener('click', function () {
        alvoSelect = document.getElementById(b.getAttribute('data-novo-ancestral'));
        dialogo.querySelector('[name=sexo]').value = b.getAttribute('data-sexo');
        dialogo.querySelector('[name=nome]').value = '';
        dialogo.querySelector('[name=registro]').value = '';
        dialogo.querySelector('[data-erro]').textContent = '';
        dialogo.showModal();
        dialogo.querySelector('[name=nome]').focus();
      });
    });
    dialogo.querySelector('[data-cancelar]').addEventListener('click', function () { dialogo.close(); });
    dialogo.querySelector('[data-salvar]').addEventListener('click', function () {
      var nome = dialogo.querySelector('[name=nome]').value.trim();
      if (!nome) { dialogo.querySelector('[data-erro]').textContent = 'Informe o nome.'; return; }
      var corpo = new URLSearchParams({
        nome: nome,
        sexo: dialogo.querySelector('[name=sexo]').value,
        registro: dialogo.querySelector('[name=registro]').value,
      });
      fetch('/admin/cavalos/rapido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': dialogo.getAttribute('data-csrf') },
        body: corpo,
        credentials: 'same-origin',
      }).then(function (r) { return r.json(); }).then(function (c) {
        if (c.erro) throw new Error(c.erro);
        document.querySelectorAll('select[data-genealogia]').forEach(function (s) {
          var op = new Option(c.nome, c.id);
          s.add(op);
        });
        alvoSelect.value = String(c.id);
        dialogo.close();
      }).catch(function (e) {
        dialogo.querySelector('[data-erro]').textContent = e.message || 'Erro ao salvar.';
      });
    });
  }
})();
