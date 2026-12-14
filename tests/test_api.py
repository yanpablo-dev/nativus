"""Testes das regras e consultas do Nativus. Rodar: python -m unittest discover tests"""
import os
import sqlite3
import tempfile
import unittest

_tmp = tempfile.mkdtemp()
os.environ["NATIVUS_DB"] = os.path.join(_tmp, "teste.db")

from api import consultas as Q  # noqa: E402
from api import regras as R  # noqa: E402
from api.db import conectar, iniciar_banco  # noqa: E402
from api.regras import ErroRegra  # noqa: E402


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if os.path.exists(os.environ["NATIVUS_DB"]):
            os.remove(os.environ["NATIVUS_DB"])
        iniciar_banco()

    def setUp(self):
        self.con = conectar()

    def tearDown(self):
        self.con.rollback()
        self.con.close()

    def produto(self, nome="Poke de salmão"):
        return self.con.execute("SELECT * FROM produtos WHERE nome = ?", (nome,)).fetchone()

    def novo(self, metodo="pix", qtd=1, nome="Poke de salmão"):
        return R.criar_pedido(self.con, {"metodo": metodo, "cliente": {"nome": "Teste"},
                                         "itens": [{"produto_id": self.produto(nome)["id"], "qtd": qtd}]})


class TestPedidos(Base):
    def test_fluxo_completo_com_estoque(self):
        antes = self.produto()["estoque"]
        p = self.novo(qtd=2)
        self.assertEqual(self.produto()["estoque"], antes - 2)
        self.assertEqual(p["status"], "novo")
        self.assertEqual(p["restaurante"], "Poke Nativo")
        self.assertEqual(R.avancar_pedido(self.con, p["id"])["status"], "confirmado")
        self.assertEqual(R.avancar_pedido(self.con, p["id"])["status"], "preparo")
        with self.assertRaisesRegex(ErroRegra, "pagamento"):
            R.avancar_pedido(self.con, p["id"])
        R.decidir_pagamento(self.con, p["pagamento_id"], True)
        with self.assertRaisesRegex(ErroRegra, "entregador"):
            R.avancar_pedido(self.con, p["id"])
        nome = self.con.execute("SELECT nome FROM entregadores WHERE ativo=1").fetchone()[0]
        R.definir_entregador(self.con, p["id"], nome)
        self.assertEqual(R.avancar_pedido(self.con, p["id"])["status"], "em_rota")
        self.assertEqual(R.avancar_pedido(self.con, p["id"])["status"], "entregue")

    def test_cancelar_estorna_e_devolve_estoque(self):
        antes = self.produto()["estoque"]
        p = self.novo(qtd=3)
        R.decidir_pagamento(self.con, p["pagamento_id"], True)
        c = R.cancelar_pedido(self.con, p["id"], "Cliente desistiu")
        self.assertEqual(c["pagamento"], "estornado")
        self.assertEqual(self.produto()["estoque"], antes)
        hist = Q.detalhe_pagamento(self.con, p["pagamento_id"])["historico"]
        self.assertEqual([h["status"] for h in hist], ["pendente", "aprovado", "estornado"])

    def test_recusa_guarda_motivo_e_cancela(self):
        p = self.novo()
        R.decidir_pagamento(self.con, p["pagamento_id"], False, "Saldo insuficiente")
        d = Q.detalhe_pagamento(self.con, p["pagamento_id"])
        self.assertEqual(d["motivo_recusa"], "Saldo insuficiente")
        self.assertEqual(R.buscar_pedido(self.con, p["id"])["status"], "cancelado")

    def test_dinheiro_aprova_na_entrega(self):
        p = self.novo(metodo="dinheiro")
        nome = self.con.execute("SELECT nome FROM entregadores WHERE ativo=1").fetchone()[0]
        R.avancar_pedido(self.con, p["id"])
        R.avancar_pedido(self.con, p["id"])
        R.definir_entregador(self.con, p["id"], nome)
        R.avancar_pedido(self.con, p["id"])
        self.assertEqual(R.avancar_pedido(self.con, p["id"])["pagamento"], "aprovado")

    def test_estoque_insuficiente(self):
        saldo = self.produto()["estoque"]
        with self.assertRaisesRegex(ErroRegra, "insuficiente"):
            self.novo(qtd=saldo + 1)

    def test_itens_de_restaurantes_diferentes(self):
        a, b = self.produto()["id"], self.produto("Água de coco")["id"]
        with self.assertRaisesRegex(ErroRegra, "único restaurante"):
            R.criar_pedido(self.con, {"metodo": "pix", "cliente": {"nome": "X"},
                                      "itens": [{"produto_id": a, "qtd": 1}, {"produto_id": b, "qtd": 1}]})

    def test_novo_pedido_gera_notificacao(self):
        p = self.novo()
        n = Q.listar_notificacoes(self.con, {})["itens"][0]
        self.assertIn(f"#{p['id']}", n["titulo"])


class TestCadastros(Base):
    def test_ultimo_admin_protegido(self):
        u = self.con.execute("SELECT * FROM usuarios WHERE papel='admin'").fetchone()
        with self.assertRaisesRegex(ErroRegra, "administrador"):
            R.salvar_usuario(self.con, {"nome": u["nome"], "email": u["email"], "papel": "operador"}, u["id"])

    def test_email_duplicado(self):
        with self.assertRaisesRegex(ErroRegra, "e-mail"):
            R.salvar_usuario(self.con, {"nome": "Outro", "email": "admin@nativus.local", "papel": "operador"})

    def test_ajuste_de_estoque(self):
        p = self.produto()
        r = R.movimentar_estoque(self.con, p["id"], {"tipo": "ajuste", "qtd": 7})
        self.assertEqual(r["estoque"], 7)
        mov = Q.listar_movimentos(self.con, {"produto_id": p["id"]})["itens"][0]
        self.assertEqual((mov["tipo"], mov["qtd"], mov["saldo"]), ("ajuste", 7 - p["estoque"], 7))

    def test_produto_novo_com_estoque_inicial(self):
        rid = self.con.execute("SELECT id FROM restaurantes LIMIT 1").fetchone()[0]
        p = R.salvar_produto(self.con, {"nome": "Teste", "preco": "10,50", "restaurante_id": rid, "estoque_inicial": 12})
        self.assertEqual((p["preco"], p["estoque"]), (10.5, 12))


class TestConsultas(Base):
    def test_resumo_tem_os_cards_do_overview(self):
        k = Q.resumo(self.con, 30)["kpis"]
        for chave in ("receita", "pedidos", "andamento", "ticket"):
            self.assertIn(chave, k)
        self.assertIn("aguardando_preparo", k["andamento"])
        self.assertIn("hoje", k["pedidos"])

    def test_vendas_todas_escalas(self):
        tamanhos = {"dia": 24, "semana": 7, "mes": 30, "ano": 12}
        for escala, n in tamanhos.items():
            v = Q.vendas(self.con, escala)
            self.assertEqual(len(v["pontos"]), n, escala)
        self.assertGreater(Q.vendas(self.con, "mes")["total"], 0)
        with self.assertRaises(ErroRegra):
            Q.vendas(self.con, "seculo")

    def test_ordenacao_pedidos(self):
        r = Q.listar_pedidos(self.con, {"ordem": "total", "dir": "asc", "limite": 5})
        totais = [p["total"] for p in r["itens"]]
        self.assertEqual(totais, sorted(totais))

    def test_busca_global(self):
        r = Q.busca_global(self.con, "Poke")
        self.assertTrue(r["produtos"])

    def test_entregas_e_analytics(self):
        e = Q.listar_entregas(self.con, {})
        self.assertTrue(e["entregadores"])
        self.assertEqual(e["mapa"]["tipo"], "esquematico")
        a = Q.analytics(self.con, 30)
        self.assertEqual(len(a["heatmap"]), 7)

    def test_csv(self):
        self.assertIn("Pedido;Data", Q.exportar_csv(self.con, "pedidos", 7))


class TestMigracaoV1(unittest.TestCase):
    def test_banco_da_v1_e_migrado(self):
        caminho = os.path.join(_tmp, "v1.db")
        c = sqlite3.connect(caminho)
        c.executescript("""
          CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, telefone TEXT, bairro TEXT, criado_em TEXT NOT NULL);
          CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, categoria TEXT, preco REAL NOT NULL, ativo INTEGER DEFAULT 1);
          CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER NOT NULL, itens TEXT NOT NULL, subtotal REAL NOT NULL,
            taxa_entrega REAL NOT NULL, total REAL NOT NULL, status TEXT NOT NULL, metodo TEXT NOT NULL, entregador TEXT,
            criado_em TEXT NOT NULL, preparo_em TEXT, saiu_em TEXT, entregue_em TEXT, cancelado_em TEXT);
          CREATE TABLE pagamentos (id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL UNIQUE, metodo TEXT NOT NULL, valor REAL NOT NULL,
            status TEXT NOT NULL, criado_em TEXT NOT NULL, atualizado_em TEXT NOT NULL);
          CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT);
          INSERT INTO produtos(nome, categoria, preco) VALUES ('Kombucha', 'Bebidas', 15);
          INSERT INTO clientes VALUES (1, 'Ana', '', 'Centro', '2026-12-01 10:00:00');
          INSERT INTO pedidos VALUES (1, 1, '[{"nome":"Kombucha","qtd":1,"preco":15}]', 15, 6.9, 21.9, 'entregue', 'pix', 'Marcos',
            '2026-12-01 10:00:00', '2026-12-01 10:05:00', '2026-12-01 10:20:00', '2026-12-01 10:40:00', NULL);
          INSERT INTO pagamentos VALUES (1, 1, 'pix', 21.9, 'aprovado', '2026-12-01 10:00:00', '2026-12-01 10:01:00');
        """)
        c.commit()
        c.close()
        antigo = os.environ["NATIVUS_DB"]
        os.environ["NATIVUS_DB"] = caminho
        try:
            iniciar_banco()
            con = conectar()
            p = R.buscar_pedido(con, 1)
            self.assertEqual(p["restaurante"], "Poke Nativo")
            self.assertEqual(p["confirmado_em"], "2026-12-01 10:05:00")
            self.assertTrue(con.execute("SELECT 1 FROM entregadores WHERE nome='Marcos'").fetchone())
            con.close()
        finally:
            os.environ["NATIVUS_DB"] = antigo


if __name__ == "__main__":
    unittest.main()
