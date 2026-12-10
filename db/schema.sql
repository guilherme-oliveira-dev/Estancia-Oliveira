-- Estância Oliveira — schema do banco (MySQL 8+ / MariaDB 10.5+)
-- Rode com: npm run setup   (o script aplica este arquivo e migra dados antigos)

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  senha_hash VARCHAR(100) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cavalos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  registro VARCHAR(60) NULL,
  sexo ENUM('M','F') NOT NULL DEFAULT 'M',
  categoria ENUM('garanhao','matriz','potro','castrado','ancestral') NOT NULL DEFAULT 'garanhao',
  status ENUM('plantel','venda','vendido') NOT NULL DEFAULT 'plantel',
  raca VARCHAR(80) NOT NULL DEFAULT 'Mangalarga Marchador',
  pelagem VARCHAR(60) NULL,
  data_nascimento DATE NULL,
  altura_cm SMALLINT NULL,
  marcha ENUM('picada','batida','outra') NULL,
  linhagem VARCHAR(160) NULL,
  descricao TEXT NULL,
  titulos TEXT NULL,
  video_url VARCHAR(255) NULL,
  video_arquivo VARCHAR(255) NULL,
  preco DECIMAL(12,2) NULL,
  pai_id INT NULL,
  mae_id INT NULL,
  foto_capa VARCHAR(255) NULL,
  visivel TINYINT(1) NOT NULL DEFAULT 1,
  destaque TINYINT(1) NOT NULL DEFAULT 0,
  cobertura_disponivel TINYINT(1) NOT NULL DEFAULT 0,
  cobertura_valor DECIMAL(12,2) NULL,
  cobertura_modalidades VARCHAR(120) NULL,
  cobertura_temporada VARCHAR(120) NULL,
  cobertura_condicoes TEXT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cavalos_lista (visivel, categoria, status),
  CONSTRAINT fk_cavalo_pai FOREIGN KEY (pai_id) REFERENCES cavalos(id) ON DELETE SET NULL,
  CONSTRAINT fk_cavalo_mae FOREIGN KEY (mae_id) REFERENCES cavalos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fotos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cavalo_id INT NOT NULL,
  arquivo VARCHAR(255) NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_foto_cavalo FOREIGN KEY (cavalo_id) REFERENCES cavalos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo ENUM('interesse','reserva','contato') NOT NULL DEFAULT 'contato',
  cavalo_id INT NULL,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NULL,
  telefone VARCHAR(40) NULL,
  cidade VARCHAR(120) NULL,
  mensagem TEXT NULL,
  egua_nome VARCHAR(120) NULL,
  egua_registro VARCHAR(60) NULL,
  modalidade VARCHAR(60) NULL,
  status ENUM('novo','em_contato','fechado','perdido') NOT NULL DEFAULT 'novo',
  observacoes TEXT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_leads_status (status, criado_em),
  CONSTRAINT fk_lead_cavalo FOREIGN KEY (cavalo_id) REFERENCES cavalos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS coberturas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  garanhao_id INT NULL,
  egua_id INT NULL,
  egua_nome VARCHAR(120) NULL,
  proprietario VARCHAR(120) NULL,
  data_cobertura DATE NOT NULL,
  modalidade ENUM('monta_natural','semen_fresco','semen_resfriado','semen_congelado','te') NOT NULL DEFAULT 'monta_natural',
  resultado ENUM('aguardando','prenhe','vazia','perdeu') NOT NULL DEFAULT 'aguardando',
  data_parto DATE NULL,
  potro_id INT NULL,
  observacoes TEXT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cob_garanhao FOREIGN KEY (garanhao_id) REFERENCES cavalos(id) ON DELETE SET NULL,
  CONSTRAINT fk_cob_egua FOREIGN KEY (egua_id) REFERENCES cavalos(id) ON DELETE SET NULL,
  CONSTRAINT fk_cob_potro FOREIGN KEY (potro_id) REFERENCES cavalos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS noticias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL UNIQUE,
  resumo VARCHAR(400) NULL,
  conteudo TEXT NULL,
  imagem VARCHAR(255) NULL,
  data_evento DATE NULL,
  local_evento VARCHAR(160) NULL,
  publicado TINYINT(1) NOT NULL DEFAULT 1,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS configuracoes (
  chave VARCHAR(60) PRIMARY KEY,
  valor TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
