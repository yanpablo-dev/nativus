"""Banco de dados: conexão, esquema e migração da versão 1."""
import json
import os
import sqlite3
from datetime import datetime

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FMT = "%Y-%m-%d %H:%M:%S"


def caminho_banco():
    return os.environ.get("NATIVUS_DB") or os.path.join(RAIZ, "dados", "nativus.db")


def agora():
    return datetime.now().replace(microsecond=0)


def txt(d):
    return d.strftime(FMT)


def conectar():
    con = sqlite3.connect(caminho_banco(), timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("PRAGMA journal_mode = WAL")
    return con


ESQUEMA = """
CREATE TABLE IF NOT EXISTS restaurantes (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, categoria TEXT, bairro TEXT,
  ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, telefone TEXT, bairro TEXT, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, categoria TEXT, preco REAL NOT NULL, ativo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  itens TEXT NOT NULL, subtotal REAL NOT NULL, taxa_entrega REAL NOT NULL, total REAL NOT NULL,
  status TEXT NOT NULL, metodo TEXT NOT NULL, entregador TEXT,
  criado_em TEXT NOT NULL, preparo_em TEXT, saiu_em TEXT, entregue_em TEXT, cancelado_em TEXT);
CREATE TABLE IF NOT EXISTS pagamentos (
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos(id),
  metodo TEXT NOT NULL, valor REAL NOT NULL, status TEXT NOT NULL,
  criado_em TEXT NOT NULL, atualizado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pagamento_eventos (
  id INTEGER PRIMARY KEY, pagamento_id INTEGER NOT NULL REFERENCES pagamentos(id) ON DELETE CASCADE,
  status TEXT NOT NULL, motivo TEXT, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS entregadores (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE, veiculo TEXT, telefone TEXT,
  ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS estoque_movimentos (
  id INTEGER PRIMARY KEY, produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL, qtd INTEGER NOT NULL, saldo INTEGER NOT NULL, motivo TEXT, pedido_id INTEGER,
  criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE, papel TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notificacoes (
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, titulo TEXT NOT NULL, texto TEXT, link TEXT,
  lida INTEGER NOT NULL DEFAULT 0, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT);
"""

# Colunas acrescentadas na versão 2 (bancos da v1 recebem via ALTER TABLE)
COLUNAS_V2 = {
    "produtos": [("restaurante_id", "INTEGER REFERENCES restaurantes(id)"), ("estoque", "INTEGER NOT NULL DEFAULT 0"),
                 ("estoque_minimo", "INTEGER NOT NULL DEFAULT 5")],
    "pedidos": [("restaurante_id", "INTEGER REFERENCES restaurantes(id)"), ("confirmado_em", "TEXT")],
    "pagamentos": [("motivo_recusa", "TEXT")],
}

INDICES = """
CREATE INDEX IF NOT EXISTS ix_ped_criado ON pedidos(criado_em);
CREATE INDEX IF NOT EXISTS ix_ped_status ON pedidos(status);
CREATE INDEX IF NOT EXISTS ix_ped_rest ON pedidos(restaurante_id);
CREATE INDEX IF NOT EXISTS ix_pag_atual ON pagamentos(atualizado_em);
CREATE INDEX IF NOT EXISTS ix_pev_pag ON pagamento_eventos(pagamento_id);
CREATE INDEX IF NOT EXISTS ix_mov_prod ON estoque_movimentos(produto_id);
CREATE INDEX IF NOT EXISTS ix_notif ON notificacoes(criado_em);
"""

CONFIG_PADRAO = {
    "nome_loja": "Nativus",
    "taxa_entrega": "6.90",
    "tempo_previsto_min": "40",
    "dados_demo": "0",
}


def migrar(con):
    con.executescript(ESQUEMA)
    for tabela, cols in COLUNAS_V2.items():
        existentes = {r["name"] for r in con.execute(f"PRAGMA table_info({tabela})")}
        for nome, tipo in cols:
            if nome not in existentes:
                con.execute(f"ALTER TABLE {tabela} ADD COLUMN {nome} {tipo}")
    con.executescript(INDICES)
    for k, v in CONFIG_PADRAO.items():
        con.execute("INSERT OR IGNORE INTO config(chave, valor) VALUES (?, ?)", (k, v))


def vincular_restaurantes_v1(con):
    """Bancos da v1 não tinham restaurante: liga produtos e pedidos aos restaurantes pelo nome do produto."""
    if not con.execute("SELECT 1 FROM produtos WHERE restaurante_id IS NULL LIMIT 1").fetchone():
        return
    from .demo import CARDAPIO, garantir_restaurantes
    ids = garantir_restaurantes(con)
    por_nome = {p[0]: ids[r] for r, itens in CARDAPIO.items() for p in itens}
    padrao = next(iter(ids.values()))
    for p in con.execute("SELECT id, nome FROM produtos WHERE restaurante_id IS NULL").fetchall():
        con.execute("UPDATE produtos SET restaurante_id = ?, estoque = CASE WHEN estoque = 0 THEN 80 ELSE estoque END"
                    " WHERE id = ?", (por_nome.get(p["nome"], padrao), p["id"]))
    for ped in con.execute("SELECT id, itens FROM pedidos WHERE restaurante_id IS NULL").fetchall():
        itens = json.loads(ped["itens"])
        rid = por_nome.get(itens[0]["nome"], padrao) if itens else padrao
        con.execute("UPDATE pedidos SET restaurante_id = ? WHERE id = ?", (rid, ped["id"]))
    con.execute("UPDATE pedidos SET confirmado_em = preparo_em WHERE confirmado_em IS NULL AND preparo_em IS NOT NULL")
    # a v1 guardava o entregador só como texto no pedido: vira cadastro
    con.execute("INSERT OR IGNORE INTO entregadores(nome, veiculo, criado_em)"
                " SELECT DISTINCT entregador, 'Moto', MIN(criado_em) FROM pedidos WHERE entregador IS NOT NULL"
                " GROUP BY entregador")


def iniciar_banco(semear=True):
    os.makedirs(os.path.dirname(caminho_banco()), exist_ok=True)
    from . import demo
    con = conectar()
    try:
        with con:
            migrar(con)
            demo.semear_cadastros(con)
            vincular_restaurantes_v1(con)
            vazio = con.execute("SELECT COUNT(*) FROM pedidos").fetchone()[0] == 0
            if semear and vazio and os.environ.get("NATIVUS_SEM_DEMO") != "1":
                demo.semear_movimento(con)
    finally:
        con.close()
