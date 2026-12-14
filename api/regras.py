"""Regras de negócio (tudo que grava). Cada função recebe a conexão já dentro de uma transação."""
import json
import re

from .db import agora, txt
from .eventos import notificar, publicar

FLUXO = ["novo", "confirmado", "preparo", "em_rota", "entregue"]
CARIMBO = {"confirmado": "confirmado_em", "preparo": "preparo_em", "em_rota": "saiu_em", "entregue": "entregue_em"}
ROTULO = {"novo": "Pendente", "confirmado": "Confirmado", "preparo": "Preparando", "em_rota": "Saiu para entrega",
          "entregue": "Entregue", "cancelado": "Cancelado"}
METODOS = {"pix": "Pix", "cartao": "Cartão", "dinheiro": "Dinheiro"}
PAPEIS = {"admin": "Administrador", "operador": "Operador", "financeiro": "Financeiro"}
VEICULOS = ["Moto", "Bicicleta", "Carro", "A pé"]


class ErroRegra(Exception):
    def __init__(self, msg, codigo=400):
        super().__init__(msg)
        self.codigo = codigo


def ler_config(con):
    return {r["chave"]: r["valor"] for r in con.execute("SELECT chave, valor FROM config")}


SQL_PEDIDO = (
    "SELECT p.*, c.nome AS cliente, c.bairro, c.telefone, r.nome AS restaurante, r.bairro AS restaurante_bairro,"
    " g.status AS pagamento, g.id AS pagamento_id, g.motivo_recusa"
    " FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN pagamentos g ON g.pedido_id = p.id"
    " LEFT JOIN restaurantes r ON r.id = p.restaurante_id")


def pedido_dict(r):
    d = dict(r)
    d["itens"] = json.loads(d["itens"])
    return d


def buscar_pedido(con, pid):
    r = con.execute(SQL_PEDIDO + " WHERE p.id = ?", (pid,)).fetchone()
    if not r:
        raise ErroRegra("Pedido não encontrado.", 404)
    return pedido_dict(r)


def _evento_pagamento(con, gid, status, motivo=None):
    con.execute("INSERT INTO pagamento_eventos(pagamento_id, status, motivo, criado_em) VALUES (?,?,?,?)",
                (gid, status, motivo, txt(agora())))


def _mover_estoque(con, produto_id, tipo, qtd, motivo, pedido_id=None):
    """qtd positivo entra, negativo sai. Devolve o saldo novo."""
    p = con.execute("SELECT nome, estoque, estoque_minimo FROM produtos WHERE id = ?", (produto_id,)).fetchone()
    if not p:
        raise ErroRegra("Produto não encontrado.", 404)
    saldo = p["estoque"] + qtd
    if saldo < 0:
        raise ErroRegra(f"Estoque insuficiente de {p['nome']} (saldo {p['estoque']}).")
    con.execute("UPDATE produtos SET estoque = ? WHERE id = ?", (saldo, produto_id))
    con.execute("INSERT INTO estoque_movimentos(produto_id, tipo, qtd, saldo, motivo, pedido_id, criado_em)"
                " VALUES (?,?,?,?,?,?,?)", (produto_id, tipo, qtd, saldo, motivo, pedido_id, txt(agora())))
    if qtd < 0 and saldo <= p["estoque_minimo"] < p["estoque"]:
        notificar(con, "estoque", f"Estoque baixo: {p['nome']}", f"Restam {saldo} unidade(s).", "/estoque")
    publicar("estoque", {"produto_id": produto_id, "saldo": saldo})
    return saldo


# ------------------------------------------------------------------ pedidos
def criar_pedido(con, dados):
    cfg = ler_config(con)
    metodo = dados.get("metodo")
    if metodo not in METODOS:
        raise ErroRegra("Forma de pagamento inválida.")
    itens, rest = [], set()
    for it in dados.get("itens") or []:
        prod = con.execute("SELECT p.id, p.nome, p.preco, p.restaurante_id FROM produtos p"
                           " LEFT JOIN restaurantes r ON r.id = p.restaurante_id"
                           " WHERE p.id = ? AND p.ativo = 1 AND COALESCE(r.ativo, 1) = 1", (it.get("produto_id"),)).fetchone()
        qtd = int(it.get("qtd") or 0)
        if not prod or qtd < 1:
            raise ErroRegra("Item inválido ou indisponível no pedido.")
        rest.add(prod["restaurante_id"])
        itens.append({"produto_id": prod["id"], "nome": prod["nome"], "qtd": qtd, "preco": prod["preco"]})
    if not itens:
        raise ErroRegra("Inclua ao menos um item.")
    if len(rest) > 1:
        raise ErroRegra("Um pedido deve ter itens de um único restaurante.")
    cid = dados.get("cliente_id")
    if cid:
        if not con.execute("SELECT 1 FROM clientes WHERE id = ?", (cid,)).fetchone():
            raise ErroRegra("Cliente não encontrado.")
    else:
        c = dados.get("cliente") or {}
        nome = (c.get("nome") or "").strip()
        if not nome:
            raise ErroRegra("Informe o cliente.")
        cid = con.execute("INSERT INTO clientes(nome, telefone, bairro, criado_em) VALUES (?,?,?,?)",
                          (nome, (c.get("telefone") or "").strip(), (c.get("bairro") or "").strip(),
                           txt(agora()))).lastrowid
    sub = round(sum(i["qtd"] * i["preco"] for i in itens), 2)
    taxa = float(cfg.get("taxa_entrega") or 0)
    total = round(sub + taxa, 2)
    t = txt(agora())
    pid = con.execute(
        "INSERT INTO pedidos(cliente_id, restaurante_id, itens, subtotal, taxa_entrega, total, status, metodo, criado_em)"
        " VALUES (?,?,?,?,?,?,'novo',?,?)",
        (cid, rest.pop(), json.dumps(itens, ensure_ascii=False), sub, taxa, total, metodo, t)).lastrowid
    for i in itens:
        _mover_estoque(con, i["produto_id"], "saida", -i["qtd"], f"Pedido #{pid}", pid)
    gid = con.execute("INSERT INTO pagamentos(pedido_id, metodo, valor, status, criado_em, atualizado_em)"
                      " VALUES (?,?,?,'pendente',?,?)", (pid, metodo, total, t, t)).lastrowid
    _evento_pagamento(con, gid, "pendente")
    p = buscar_pedido(con, pid)
    notificar(con, "pedido", f"Novo pedido #{pid}", f"{p['cliente']} · {p['restaurante']} · R$ {total:.2f}".replace(".", ","),
              f"/pedidos?id={pid}")
    publicar("pedido", {"id": pid, "status": "novo"})
    return p


def avancar_pedido(con, pid):
    p = buscar_pedido(con, pid)
    if p["status"] not in FLUXO[:-1]:
        raise ErroRegra("Este pedido não pode mais avançar.")
    prox = FLUXO[FLUXO.index(p["status"]) + 1]
    if prox == "em_rota":
        if p["pagamento"] != "aprovado" and p["metodo"] != "dinheiro":
            raise ErroRegra("O pagamento precisa estar aprovado antes de sair para entrega.")
        if not p["entregador"]:
            raise ErroRegra("Defina o entregador antes de sair para entrega.")
    t = txt(agora())
    con.execute(f"UPDATE pedidos SET status = ?, {CARIMBO[prox]} = ? WHERE id = ?", (prox, t, pid))
    if prox == "entregue" and p["metodo"] == "dinheiro" and p["pagamento"] == "pendente":
        con.execute("UPDATE pagamentos SET status='aprovado', atualizado_em=? WHERE pedido_id=?", (t, pid))
        _evento_pagamento(con, p["pagamento_id"], "aprovado", "Recebido na entrega")
    if prox == "entregue":
        notificar(con, "entrega", f"Pedido #{pid} entregue", f"{p['cliente']} · {p['entregador']}", f"/pedidos?id={pid}")
    publicar("pedido", {"id": pid, "status": prox})
    return buscar_pedido(con, pid)


def cancelar_pedido(con, pid, motivo=None):
    p = buscar_pedido(con, pid)
    if p["status"] in ("entregue", "cancelado"):
        raise ErroRegra("Pedido entregue ou já cancelado não pode ser cancelado.")
    t = txt(agora())
    con.execute("UPDATE pedidos SET status='cancelado', cancelado_em=? WHERE id=?", (t, pid))
    motivo = (motivo or "").strip() or "Pedido cancelado"
    if p["pagamento"] in ("aprovado", "pendente"):
        novo = "estornado" if p["pagamento"] == "aprovado" else "recusado"
        con.execute("UPDATE pagamentos SET status=?, atualizado_em=?, motivo_recusa=? WHERE pedido_id=?",
                    (novo, t, motivo if novo == "recusado" else None, pid))
        _evento_pagamento(con, p["pagamento_id"], novo, motivo)
    for i in p["itens"]:
        if i.get("produto_id") and con.execute("SELECT 1 FROM produtos WHERE id=?", (i["produto_id"],)).fetchone():
            _mover_estoque(con, i["produto_id"], "estorno", i["qtd"], f"Cancelamento do pedido #{pid}", pid)
    notificar(con, "cancelamento", f"Pedido #{pid} cancelado", motivo, f"/pedidos?id={pid}")
    publicar("pedido", {"id": pid, "status": "cancelado"})
    return buscar_pedido(con, pid)


def definir_entregador(con, pid, nome):
    p = buscar_pedido(con, pid)
    nome = (nome or "").strip()
    if not nome:
        raise ErroRegra("Informe o entregador.")
    if not con.execute("SELECT 1 FROM entregadores WHERE nome = ? AND ativo = 1", (nome,)).fetchone():
        raise ErroRegra("Entregador não cadastrado ou fora de turno.")
    if p["status"] in ("entregue", "cancelado"):
        raise ErroRegra("Pedido já finalizado.")
    con.execute("UPDATE pedidos SET entregador=? WHERE id=?", (nome, pid))
    publicar("pedido", {"id": pid, "status": p["status"]})
    return buscar_pedido(con, pid)


# ------------------------------------------------------------------ pagamentos
def decidir_pagamento(con, gid, aprovar, motivo=None):
    g = con.execute("SELECT g.*, p.status AS pedido_status FROM pagamentos g JOIN pedidos p ON p.id = g.pedido_id"
                    " WHERE g.id = ?", (gid,)).fetchone()
    if not g:
        raise ErroRegra("Pagamento não encontrado.", 404)
    if g["status"] != "pendente":
        raise ErroRegra("Só pagamentos pendentes podem ser decididos.")
    if g["pedido_status"] == "cancelado":
        raise ErroRegra("O pedido deste pagamento foi cancelado.")
    t = txt(agora())
    if aprovar:
        con.execute("UPDATE pagamentos SET status='aprovado', atualizado_em=? WHERE id=?", (t, gid))
        _evento_pagamento(con, gid, "aprovado")
    else:
        motivo = (motivo or "").strip() or "Recusado manualmente"
        con.execute("UPDATE pagamentos SET status='recusado', atualizado_em=?, motivo_recusa=? WHERE id=?", (t, motivo, gid))
        _evento_pagamento(con, gid, "recusado", motivo)
        con.execute("UPDATE pedidos SET status='cancelado', cancelado_em=? WHERE id=?", (t, g["pedido_id"]))
        ped = buscar_pedido(con, g["pedido_id"])
        for i in ped["itens"]:
            if i.get("produto_id") and con.execute("SELECT 1 FROM produtos WHERE id=?", (i["produto_id"],)).fetchone():
                _mover_estoque(con, i["produto_id"], "estorno", i["qtd"], f"Pagamento recusado do pedido #{ped['id']}", ped["id"])
        notificar(con, "pagamento", f"Pagamento TX-{gid:06d} recusado", motivo, f"/pagamentos?id={gid}")
    publicar("pagamento", {"id": gid})
    return dict(con.execute("SELECT * FROM pagamentos WHERE id=?", (gid,)).fetchone())


# ------------------------------------------------------------------ cadastros
def _texto(d, campo, obrig=True, rotulo=None):
    v = str(d.get(campo) or "").strip()
    if obrig and not v:
        raise ErroRegra(f"Informe {rotulo or campo}.")
    return v


def _numero(v, rotulo, minimo=0, inteiro=False):
    try:
        n = float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        raise ErroRegra(f"{rotulo} inválido.")
    if n < minimo:
        raise ErroRegra(f"{rotulo} não pode ser menor que {minimo}.")
    return int(n) if inteiro else round(n, 2)


def salvar_restaurante(con, dados, rid=None):
    campos = (_texto(dados, "nome", rotulo="o nome"), _texto(dados, "categoria", False),
              _texto(dados, "bairro", False), 1 if dados.get("ativo", True) else 0)
    if rid:
        if not con.execute("SELECT 1 FROM restaurantes WHERE id=?", (rid,)).fetchone():
            raise ErroRegra("Restaurante não encontrado.", 404)
        con.execute("UPDATE restaurantes SET nome=?, categoria=?, bairro=?, ativo=? WHERE id=?", (*campos, rid))
    else:
        rid = con.execute("INSERT INTO restaurantes(nome, categoria, bairro, ativo, criado_em) VALUES (?,?,?,?,?)",
                          (*campos, txt(agora()))).lastrowid
    return dict(con.execute("SELECT * FROM restaurantes WHERE id=?", (rid,)).fetchone())


def salvar_produto(con, dados, pid=None):
    rid = dados.get("restaurante_id")
    if not con.execute("SELECT 1 FROM restaurantes WHERE id=?", (rid,)).fetchone():
        raise ErroRegra("Escolha o restaurante.")
    campos = (_texto(dados, "nome", rotulo="o nome"), _texto(dados, "categoria", False),
              _numero(dados.get("preco"), "Preço", 0.01), int(rid), 1 if dados.get("ativo", True) else 0,
              _numero(dados.get("estoque_minimo", 5), "Estoque mínimo", 0, True))
    if pid:
        if not con.execute("SELECT 1 FROM produtos WHERE id=?", (pid,)).fetchone():
            raise ErroRegra("Produto não encontrado.", 404)
        con.execute("UPDATE produtos SET nome=?, categoria=?, preco=?, restaurante_id=?, ativo=?, estoque_minimo=?"
                    " WHERE id=?", (*campos, pid))
    else:
        pid = con.execute("INSERT INTO produtos(nome, categoria, preco, restaurante_id, ativo, estoque_minimo, estoque)"
                          " VALUES (?,?,?,?,?,?,0)", campos).lastrowid
        inicial = _numero(dados.get("estoque_inicial", 0), "Estoque inicial", 0, True)
        if inicial:
            _mover_estoque(con, pid, "entrada", inicial, "Estoque inicial")
    return dict(con.execute("SELECT * FROM produtos WHERE id=?", (pid,)).fetchone())


def movimentar_estoque(con, pid, dados):
    tipo = dados.get("tipo")
    qtd = _numero(dados.get("qtd"), "Quantidade", 0, True)
    motivo = _texto(dados, "motivo", False) or None
    if tipo == "entrada":
        if qtd < 1:
            raise ErroRegra("Quantidade deve ser maior que zero.")
        _mover_estoque(con, pid, "entrada", qtd, motivo or "Entrada manual")
    elif tipo == "saida":
        if qtd < 1:
            raise ErroRegra("Quantidade deve ser maior que zero.")
        _mover_estoque(con, pid, "saida", -qtd, motivo or "Saída manual (perda/consumo)")
    elif tipo == "ajuste":
        atual = con.execute("SELECT estoque FROM produtos WHERE id=?", (pid,)).fetchone()
        if not atual:
            raise ErroRegra("Produto não encontrado.", 404)
        if qtd != atual["estoque"]:
            _mover_estoque(con, pid, "ajuste", qtd - atual["estoque"], motivo or "Ajuste de inventário")
    else:
        raise ErroRegra("Tipo de movimento inválido.")
    return dict(con.execute("SELECT * FROM produtos WHERE id=?", (pid,)).fetchone())


def salvar_entregador(con, dados, eid=None):
    nome = _texto(dados, "nome", rotulo="o nome")
    veiculo = dados.get("veiculo") or "Moto"
    if veiculo not in VEICULOS:
        raise ErroRegra("Veículo inválido.")
    ativo = 1 if dados.get("ativo", True) else 0
    dup = con.execute("SELECT id FROM entregadores WHERE nome = ? AND id != ?", (nome, eid or 0)).fetchone()
    if dup:
        raise ErroRegra("Já existe um entregador com esse nome.")
    if eid:
        antigo = con.execute("SELECT nome FROM entregadores WHERE id=?", (eid,)).fetchone()
        if not antigo:
            raise ErroRegra("Entregador não encontrado.", 404)
        if not ativo and con.execute("SELECT 1 FROM pedidos WHERE entregador=? AND status='em_rota'", (antigo["nome"],)).fetchone():
            raise ErroRegra("Este entregador está com uma entrega em rota.")
        con.execute("UPDATE entregadores SET nome=?, veiculo=?, telefone=?, ativo=? WHERE id=?",
                    (nome, veiculo, _texto(dados, "telefone", False), ativo, eid))
        if antigo["nome"] != nome:
            con.execute("UPDATE pedidos SET entregador=? WHERE entregador=?", (nome, antigo["nome"]))
    else:
        eid = con.execute("INSERT INTO entregadores(nome, veiculo, telefone, ativo, criado_em) VALUES (?,?,?,?,?)",
                          (nome, veiculo, _texto(dados, "telefone", False), ativo, txt(agora()))).lastrowid
    publicar("entregador", {"id": eid})
    return dict(con.execute("SELECT * FROM entregadores WHERE id=?", (eid,)).fetchone())


EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def salvar_usuario(con, dados, uid=None):
    nome = _texto(dados, "nome", rotulo="o nome")
    email = _texto(dados, "email", rotulo="o e-mail").lower()
    if not EMAIL.match(email):
        raise ErroRegra("E-mail inválido.")
    papel = dados.get("papel") or "operador"
    if papel not in PAPEIS:
        raise ErroRegra("Perfil de acesso inválido.")
    ativo = 1 if dados.get("ativo", True) else 0
    if con.execute("SELECT 1 FROM usuarios WHERE email=? AND id != ?", (email, uid or 0)).fetchone():
        raise ErroRegra("Já existe um usuário com esse e-mail.")
    if uid:
        atual = con.execute("SELECT * FROM usuarios WHERE id=?", (uid,)).fetchone()
        if not atual:
            raise ErroRegra("Usuário não encontrado.", 404)
        if atual["papel"] == "admin" and (papel != "admin" or not ativo):
            outros = con.execute("SELECT COUNT(*) FROM usuarios WHERE papel='admin' AND ativo=1 AND id != ?", (uid,)).fetchone()[0]
            if not outros:
                raise ErroRegra("É preciso manter ao menos um administrador ativo.")
        con.execute("UPDATE usuarios SET nome=?, email=?, papel=?, ativo=? WHERE id=?", (nome, email, papel, ativo, uid))
    else:
        uid = con.execute("INSERT INTO usuarios(nome, email, papel, ativo, criado_em) VALUES (?,?,?,?,?)",
                          (nome, email, papel, ativo, txt(agora()))).lastrowid
    return dict(con.execute("SELECT * FROM usuarios WHERE id=?", (uid,)).fetchone())


def salvar_config(con, corpo):
    for k in ("nome_loja", "taxa_entrega", "tempo_previsto_min"):
        if k in corpo:
            if k == "nome_loja":
                v = _texto(corpo, k, rotulo="o nome da loja")
            else:
                v = str(_numero(corpo[k], "Valor", 0, k == "tempo_previsto_min"))
            con.execute("UPDATE config SET valor=? WHERE chave=?", (v, k))
    return ler_config(con)


def limpar_demo(con):
    if ler_config(con).get("dados_demo") != "1":
        raise ErroRegra("A base atual não é de demonstração; nada foi apagado.")
    for tabela in ("pagamento_eventos", "pagamentos", "pedidos", "clientes", "estoque_movimentos", "notificacoes"):
        con.execute(f"DELETE FROM {tabela}")
    con.execute("UPDATE produtos SET estoque = 0")
    con.execute("UPDATE config SET valor='0' WHERE chave='dados_demo'")
    publicar("base", {"limpa": True})
    return {"ok": True}
