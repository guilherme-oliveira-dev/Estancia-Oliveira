# Estância Oliveira — site e painel

Site do Haras Estância Oliveira (Mangalarga Marchador) com painel administrativo.
O site e o painel rodam juntos, num único servidor Node.js com MySQL.

## O que tem

**Site público** (feito primeiro para o celular; testado em iPhone/Safari e Android/Chrome)
- Página inicial com destaques, garanhões para cobertura, cavalos à venda, notícias e Instagram
- Catálogo por categoria (Garanhões, Matrizes, Potros, À venda), com filtros de sexo, marcha, pelagem e ordenação
- Página de cada cavalo: galeria com zoom e troca de foto deslizando o dedo, ficha técnica, preço ou valor de cobertura, vídeo (YouTube ou arquivo), pedigree de 3 gerações gerado automaticamente, filhos, botão de compartilhar e WhatsApp com mensagem pronta
- Coberturas: tabela de garanhões com valores e modalidades, mais o formulário de reserva com os dados da égua
- Sobre, Notícias/Eventos, Contato com mapa
- Formulários salvos no banco, com anti-spam (campo invisível e limite de envios) e aviso opcional por e-mail
- SEO: título e descrição por página, prévia de link no WhatsApp (Open Graph), `sitemap.xml`, `robots.txt` e dados estruturados
- Tema claro/escuro, botão flutuante de WhatsApp, ícone para "Adicionar à tela inicial"

**Painel** (`/admin`)
- Login com senha criptografada (bcrypt), limite de tentativas e proteção CSRF
- Cavalos: cadastro completo, várias fotos (convertidas para WebP e redimensionadas automaticamente), escolha da capa e da ordem das fotos, vídeo, pai e mãe (com cadastro rápido de ancestral), venda e cobertura
- Contatos e reservas: caixa de entrada com situação (novo / em contato / fechado / perdido), anotações e botão para responder no WhatsApp
- Reprodução: coberturas, diagnóstico de prenhez e previsão de parto (cerca de 340 dias)
- Notícias e eventos
- Configurações do site (WhatsApp, telefone, endereço, redes, textos) sem mexer no código
- Usuários do painel e troca de senha

## Como rodar

Requisitos: **Node.js 18+** e **MySQL 8+** (ou MariaDB 10.5+).

```bash
npm install
cp .env.example .env      # no Windows: copy .env.example .env
# edite o .env: senha do MySQL, SESSION_SECRET, ADMIN_EMAIL e ADMIN_SENHA
npm run setup             # cria as tabelas, migra os dados antigos e cria o admin
npm start                 # ou: npm run dev (reinicia sozinho ao salvar)
```

Acesse http://localhost:3000. O painel fica em http://localhost:3000/admin.

### Vindo da versão antiga?

O `npm run setup` detecta as tabelas antigas `cavalos` e `pedigrees`, renomeia
para `cavalos_antigo` e `pedigrees_antigo` (nada é apagado) e importa os dados
para o formato novo. Os cavalos importados ficam **ocultos** até você revisar no
painel a categoria, o sexo e a data de nascimento e marcar "Mostrar no site".
As fotos antigas são lidas de `admin/uploads/`.

Se o banco não tiver nenhum cavalo publicado, o setup cadastra o **Django WDA**
(antes fixo no HTML) com foto, vídeo e genealogia.

## Estrutura

```
server.js            inicia o servidor
app.js               configuração do Express (segurança, sessão, rotas)
lib/                 banco, imagens, CSRF, e-mail, configurações, utilitários
routes/site.js       páginas públicas e formulários
routes/admin/        painel (cavalos, contatos, reprodução, notícias, config, usuários)
views/               telas em EJS (site/, admin/, partials/)
public/              CSS, JS, imagens, fonte
db/schema.sql        estrutura do banco
db/seed/             foto e vídeo iniciais do Django
scripts/setup.js     instalação e migração
uploads/             fotos e vídeos enviados pelo painel (não vão para o Git)
```

## Publicar no Railway (recomendado)

O repositório já vem com `railway.json`. O Railway roda `npm run setup && npm start` sozinho a cada deploy.

1. Em railway.com: **New Project → Deploy from GitHub repo →** Estancia-Oliveira
2. **+ Create → Database → MySQL**
3. No serviço do site, aba **Variables**, adicione:
   - `MYSQL_URL` = `${{MySQL.MYSQL_URL}}` (o Railway completa sozinho)
   - `SESSION_SECRET` = um texto aleatório com 32+ caracteres
   - `ADMIN_EMAIL` e `ADMIN_SENHA` = o login do painel
4. Aba **Settings → Volumes**: crie um volume montado em `/app/uploads` (é onde ficam as fotos)
5. **Settings → Networking → Generate Domain**

O endereço do site é detectado sozinho, sem precisar de `SITE_URL`.

## Publicar em outra hospedagem

1. Contrate uma hospedagem com Node.js e MySQL (Railway, Render + banco gerenciado, ou uma VPS)
2. Configure as variáveis do `.env` no painel da hospedagem, com `NODE_ENV=production`, `SITE_URL=https://seudominio.com.br` e um `SESSION_SECRET` forte
3. Rode `npm run setup` uma vez e depois `npm start`
4. A pasta `uploads/` precisa ficar num disco persistente, porque é onde estão as fotos
5. Use HTTPS. Em produção, o cookie de sessão só funciona com HTTPS
