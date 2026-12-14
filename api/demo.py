"""Cadastro inicial (cardápio, usuário admin) e base de demonstração marcada como tal."""
import json
import random
from datetime import timedelta

from .db import agora, txt

RESTAURANTES = {
    "Açaí da Serra": ("Açaí", "Alto da Serra"),
    "Poke Nativo": ("Pokes", "Jardim América"),
    "Verde Bistrô": ("Saladas e lanches", "Centro"),
    "Coco & Cia": ("Bebidas", "Bela Vista"),
}
CARDAPIO = {
    "Açaí da Serra": [("Bowl de açaí 500 ml", "Açaí", 24.90), ("Bowl de açaí 700 ml", "Açaí", 31.90),
                      ("Brownie fit", "Sobremesas", 12.90)],
    "Poke Nativo": [("Poke de salmão", "Pokes", 42.00), ("Poke vegano", "Pokes", 36.50), ("Kombucha", "Bebidas", 15.00)],
    "Verde Bistrô": [("Wrap de frango", "Lanches", 27.90), ("Sanduíche natural", "Lanches", 19.90),
                     ("Salada caesar", "Saladas", 29.90), ("Salada tropical", "Saladas", 27.50)],
    "Coco & Cia": [("Suco verde 500 ml", "Bebidas", 13.90), ("Água de coco", "Bebidas", 9.90)],
}
NOMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Gabriela", "Heitor", "Isabela", "João", "Karina",
         "Lucas", "Marina", "Nicolas", "Olívia", "Paulo", "Renata", "Samuel", "Tatiane", "Vinícius", "Yasmin",
         "Rafael", "Letícia", "Mateus", "Priscila", "Caio"]
SOBRENOMES = ["Almeida", "Barros", "Costa", "Duarte", "Farias", "Gomes", "Lima", "Moraes", "Nunes", "Pereira",
              "Rocha", "Santos", "Teixeira", "Vieira"]
BAIRROS = ["Centro", "Jardim América", "Vila Nova", "Bela Vista", "Parque das Flores", "Santa Mônica",
           "Alto da Serra", "Boa Vista"]
ENTREGADORES = [("Marcos", "Moto"), ("Júlia", "Moto"), ("Pedro", "Bicicleta"), ("Thiago", "Moto"), ("Aline", "Carro")]
MOTIVOS_RECUSA = ["Cartão recusado pela operadora", "Saldo insuficiente", "Dados do cartão inválidos",
                  "Transação não autorizada pelo antifraude"]


def garantir_restaurantes(con):
    ids = {r["nome"]: r["id"] for r in con.execute("SELECT id, nome FROM restaurantes")}
    for nome, (cat, bairro) in RESTAURANTES.items():
        if nome not in ids:
            ids[nome] = con.execute("INSERT INTO restaurantes(nome, categoria, bairro, criado_em) VALUES (?,?,?,?)",
                                    (nome, cat, bairro, txt(agora()))).lastrowid
    return ids


def semear_cadastros(con):
    if con.execute("SELECT COUNT(*) FROM produtos").fetchone()[0] == 0:
        ids = garantir_restaurantes(con)
        for rest, itens in CARDAPIO.items():
            for nome, cat, preco in itens:
                con.execute("INSERT INTO produtos(nome, categoria, preco, restaurante_id, estoque, estoque_minimo)"
                            " VALUES (?,?,?,?,?,?)", (nome, cat, preco, ids[rest], 0, 10))
    if con.execute("SELECT COUNT(*) FROM usuarios").fetchone()[0] == 0:
        con.execute("INSERT INTO usuarios(nome, email, papel, criado_em) VALUES (?,?,?,?)",
                    ("Administrador", "admin@nativus.local", "admin", txt(agora())))


def semear_movimento(con, dias=120):
    rnd = random.Random(42)
    fim = agora()
    inicio = fim - timedelta(days=dias)
    if con.execute("SELECT COUNT(*) FROM entregadores").fetchone()[0] == 0:
        for nome, veiculo in ENTREGADORES:
            con.execute("INSERT INTO entregadores(nome, veiculo, telefone, criado_em) VALUES (?,?,?,?)",
                        (nome, veiculo, f"(11) 9{rnd.randint(1000, 9999)}-{rnd.randint(1000, 9999)}", txt(inicio)))
    entregadores = [r[0] for r in con.execute("SELECT nome FROM entregadores WHERE ativo = 1")]
    clientes = []
    for _ in range(140):
        cur = con.execute("INSERT INTO clientes(nome, telefone, bairro, criado_em) VALUES (?,?,?,?)",
                          (f"{rnd.choice(NOMES)} {rnd.choice(SOBRENOMES)}",
                           f"(11) 9{rnd.randint(1000, 9999)}-{rnd.randint(1000, 9999)}", rnd.choice(BAIRROS),
                           txt(inicio - timedelta(days=rnd.randint(0, 60)))))
        clientes.append(cur.lastrowid)
    rests = [r["id"] for r in con.execute("SELECT id FROM restaurantes WHERE ativo = 1")]
    cardapio = {r: con.execute("SELECT id, nome, preco FROM produtos WHERE restaurante_id = ?", (r,)).fetchall()
                for r in rests}
    pesos_rest = [rnd.randint(2, 5) for _ in rests]
    taxa = 6.90
    pedidos, pagamentos, eventos = [], [], []
    dia = inicio.replace(hour=0, minute=0, second=0)
    while dia <= fim:
        cresc = 1 + (dia - inicio).days / dias * 0.45
        fds = 1.35 if dia.weekday() >= 4 else 1.0
        for _ in range(int(rnd.randint(16, 26) * cresc * fds)):
            hora = rnd.choices(range(10, 24), weights=[2, 5, 9, 8, 4, 3, 3, 4, 7, 10, 10, 8, 5, 2])[0]
            criado = dia + timedelta(hours=hora, minutes=rnd.randint(0, 59), seconds=rnd.randint(0, 59))
            if criado > fim:
                continue
            rid = rnd.choices(rests, weights=pesos_rest)[0]
            itens = [{"produto_id": p["id"], "nome": p["nome"], "qtd": rnd.choice([1, 1, 1, 2]), "preco": p["preco"]}
                     for p in rnd.sample(cardapio[rid], rnd.randint(1, min(3, len(cardapio[rid]))))]
            sub = round(sum(i["qtd"] * i["preco"] for i in itens), 2)
            metodo = rnd.choices(["pix", "cartao", "dinheiro"], weights=[52, 38, 10])[0]
            idade = (fim - criado).total_seconds() / 60
            t = {"confirmado_em": None, "preparo_em": None, "saiu_em": None, "entregue_em": None, "cancelado_em": None}
            t_conf, t_prep, t_rota, t_ent = rnd.randint(1, 3), rnd.randint(4, 8), rnd.randint(15, 26), rnd.randint(30, 48)
            recusa = metodo == "cartao" and rnd.random() < 0.03
            cancela = rnd.random() < 0.05
            pag, motivo = "pendente", None
            pev = [("pendente", None, criado)]
            aprovado_em = criado + timedelta(minutes=1) if metodo != "dinheiro" else None
            if recusa or cancela:
                quando = criado + timedelta(minutes=rnd.randint(2, 15))
                if quando <= fim:
                    status, t["cancelado_em"] = "cancelado", txt(quando)
                    if recusa:
                        pag, motivo = "recusado", rnd.choice(MOTIVOS_RECUSA)
                        pev.append(("recusado", motivo, quando))
                    elif metodo == "dinheiro":
                        pag = "recusado"
                        pev.append(("recusado", "Pedido cancelado antes do pagamento", quando))
                    else:
                        pev.append(("aprovado", None, aprovado_em))
                        pag = "estornado"
                        pev.append(("estornado", "Pedido cancelado", quando))
                else:
                    status = "novo"
            else:
                etapas = [("entregue", t_ent), ("em_rota", t_rota), ("preparo", t_prep), ("confirmado", t_conf)]
                status = next((s for s, lim in etapas if idade >= lim), "novo")
                ordem = ["confirmado", "preparo", "em_rota", "entregue"]
                cols = {"confirmado": ("confirmado_em", t_conf), "preparo": ("preparo_em", t_prep),
                        "em_rota": ("saiu_em", t_rota), "entregue": ("entregue_em", t_ent)}
                if status != "novo":
                    for s in ordem[:ordem.index(status) + 1]:
                        c, m = cols[s]
                        t[c] = txt(criado + timedelta(minutes=m))
                if metodo != "dinheiro" and aprovado_em <= fim:
                    pag = "aprovado"
                    pev.append(("aprovado", None, aprovado_em))
                elif metodo == "dinheiro" and status == "entregue":
                    pag = "aprovado"
                    pev.append(("aprovado", "Recebido na entrega", criado + timedelta(minutes=t_ent)))
            entregador = rnd.choice(entregadores) if status in ("em_rota", "entregue") and entregadores else None
            pedidos.append((len(pedidos) + 1, rnd.choice(clientes), rid, json.dumps(itens, ensure_ascii=False), sub,
                            taxa, round(sub + taxa, 2), status, metodo, entregador, txt(criado), t["confirmado_em"],
                            t["preparo_em"], t["saiu_em"], t["entregue_em"], t["cancelado_em"]))
            gid = len(pagamentos) + 1
            pagamentos.append((gid, len(pedidos), metodo, round(sub + taxa, 2), pag, motivo, txt(criado),
                               txt(pev[-1][2])))
            eventos += [(gid, s, m, txt(q)) for s, m, q in pev]
        dia += timedelta(days=1)
    con.executemany("INSERT INTO pedidos(id, cliente_id, restaurante_id, itens, subtotal, taxa_entrega, total, status,"
                    " metodo, entregador, criado_em, confirmado_em, preparo_em, saiu_em, entregue_em, cancelado_em)"
                    " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", pedidos)
    con.executemany("INSERT INTO pagamentos(id, pedido_id, metodo, valor, status, motivo_recusa, criado_em,"
                    " atualizado_em) VALUES (?,?,?,?,?,?,?,?)", pagamentos)
    con.executemany("INSERT INTO pagamento_eventos(pagamento_id, status, motivo, criado_em) VALUES (?,?,?,?)", eventos)
    for p in con.execute("SELECT id, estoque_minimo FROM produtos").fetchall():
        saldo = rnd.randint(4, 120)
        con.execute("UPDATE produtos SET estoque = ? WHERE id = ?", (saldo, p["id"]))
        con.execute("INSERT INTO estoque_movimentos(produto_id, tipo, qtd, saldo, motivo, criado_em) VALUES (?,?,?,?,?,?)",
                    (p["id"], "entrada", saldo, saldo, "Saldo inicial da demonstração", txt(fim - timedelta(days=1))))
    con.execute("UPDATE config SET valor = '1' WHERE chave = 'dados_demo'")
