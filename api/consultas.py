"""Consultas (somente leitura) que alimentam as telas."""
import csv
import hashlib
import io
from datetime import datetime, timedelta

from .db import FMT, agora, txt
from .regras import ROTULO, SQL_PEDIDO, ErroRegra, ler_config, pedido_dict

ATIVOS = ("novo", "confirmado", "preparo", "em_rota")


def janelas(dias):
    fim = agora()
    ini = fim - timedelta(days=dias)
    return txt(ini), txt(fim), txt(ini - timedelta(days=dias))


def _int(q, chave, padrao, minimo=1, maximo=None):
    try:
        v = int(q.get(chave) or padrao)
    except ValueError:
        v = padrao
    v = max(minimo, v)
    return min(v, maximo) if maximo else v


def dias_de(q):
    return _int(q, "dias", 30, 1, 400)


def _serie_dia(con, sql, ini, fim, dias):
    base = {r[0]: r[1] for r in con.execute(sql, (ini, fim))}
    d0 = datetime.strptime(ini, FMT).date()
    return [round(base.get(str(d0 + timedelta(days=i + 1)), 0) or 0, 2) for i in range(dias)]


def em_andamento_em(con, t):
    return con.execute(
        "SELECT COUNT(*) FROM pedidos WHERE criado_em <= ? AND (entregue_em IS NULL OR entregue_em > ?)"
        " AND (cancelado_em IS NULL OR cancelado_em > ?)", (t, t, t)).fetchone()[0]


# ------------------------------------------------------------------ overview
def resumo(con, dias):
    ini, fim, ini_ant = janelas(dias)

    def par(sql):
        return (con.execute(sql, (ini, fim)).fetchone()[0] or 0, con.execute(sql, (ini_ant, ini)).fetchone()[0] or 0)

    def dia_sql(col, filtro="", agg="COUNT(*)", tabela="pedidos"):
        return f"SELECT substr({col},1,10) d, {agg} FROM {tabela} WHERE {col} > ? AND {col} <= ? {filtro} GROUP BY d"

    aprov = "FROM pagamentos WHERE status='aprovado' AND atualizado_em > ? AND atualizado_em <= ?"
    ped, ped_a = par("SELECT COUNT(*) FROM pedidos WHERE criado_em > ? AND criado_em <= ?")
    rec, rec_a = par("SELECT SUM(valor) " + aprov)
    apr, apr_a = par("SELECT COUNT(*) " + aprov)
    tic, tic_a = par("SELECT AVG(valor) " + aprov)
    ent, ent_a = par("SELECT COUNT(*) FROM pedidos WHERE entregue_em > ? AND entregue_em <= ?")
    can, can_a = par("SELECT COUNT(*) FROM pedidos WHERE cancelado_em > ? AND cancelado_em <= ?")
    hoje = txt(agora().replace(hour=0, minute=0, second=0))
    ontem = txt(datetime.strptime(hoje, FMT) - timedelta(days=1))
    agora_ontem = txt(agora() - timedelta(days=1))
    ped_hoje = con.execute("SELECT COUNT(*) FROM pedidos WHERE criado_em >= ?", (hoje,)).fetchone()[0]
    ped_ontem = con.execute("SELECT COUNT(*) FROM pedidos WHERE criado_em >= ? AND criado_em <= ?", (ontem, agora_ontem)).fetchone()[0]
    etapas = {r[0]: r[1] for r in con.execute("SELECT status, COUNT(*) FROM pedidos WHERE status IN (?,?,?,?) GROUP BY status", ATIVOS)}
    return {
        "dias": dias,
        "periodo": {"inicio": ini, "fim": fim},
        "kpis": {
            "pedidos": {"valor": ped, "anterior": ped_a, "serie": _serie_dia(con, dia_sql("criado_em"), ini, fim, dias),
                        "hoje": ped_hoje, "ontem_mesma_hora": ped_ontem},
            "andamento": {"valor": em_andamento_em(con, fim), "anterior": em_andamento_em(con, ini), "serie": None,
                          "aguardando_preparo": etapas.get("novo", 0) + etapas.get("confirmado", 0),
                          "preparando": etapas.get("preparo", 0), "em_entrega": etapas.get("em_rota", 0)},
            "receita": {"valor": round(rec, 2), "anterior": round(rec_a, 2),
                        "serie": _serie_dia(con, dia_sql("atualizado_em", "AND status='aprovado'", "SUM(valor)", "pagamentos"), ini, fim, dias)},
            "ticket": {"valor": round(tic, 2), "anterior": round(tic_a, 2),
                       "serie": _serie_dia(con, dia_sql("atualizado_em", "AND status='aprovado'", "AVG(valor)", "pagamentos"), ini, fim, dias)},
            "aprovados": {"valor": apr, "anterior": apr_a,
                          "serie": _serie_dia(con, dia_sql("atualizado_em", "AND status='aprovado'", tabela="pagamentos"), ini, fim, dias)},
            "entregues": {"valor": ent, "anterior": ent_a, "serie": _serie_dia(con, dia_sql("entregue_em"), ini, fim, dias)},
            "cancelados": {"valor": can, "anterior": can_a, "serie": _serie_dia(con, dia_sql("cancelado_em"), ini, fim, dias)},
        },
    }


def graficos(con, dias):
    ini, fim, _ = janelas(dias)
    d0 = datetime.strptime(ini, FMT).date()
    rec = {r[0]: r[1] for r in con.execute(
        "SELECT substr(atualizado_em,1,10), SUM(valor) FROM pagamentos WHERE status='aprovado'"
        " AND atualizado_em > ? AND atualizado_em <= ? GROUP BY 1", (ini, fim))}
    ped = {r[0]: r[1] for r in con.execute(
        "SELECT substr(criado_em,1,10), COUNT(*) FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY 1", (ini, fim))}
    diaria = [{"dia": str(d0 + timedelta(days=i + 1)), "receita": round(rec.get(str(d0 + timedelta(days=i + 1)), 0) or 0, 2),
               "pedidos": ped.get(str(d0 + timedelta(days=i + 1)), 0)} for i in range(dias)]
    status = {r[0]: r[1] for r in con.execute(
        "SELECT status, COUNT(*) FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY status", (ini, fim))}
    hora = {int(r[0]): r[1] for r in con.execute(
        "SELECT substr(criado_em,12,2), COUNT(*) FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY 1", (ini, fim))}
    metodos = [dict(r) for r in con.execute(
        "SELECT metodo, COUNT(*) qtd, SUM(valor) valor FROM pagamentos WHERE status='aprovado'"
        " AND atualizado_em > ? AND atualizado_em <= ? GROUP BY metodo ORDER BY valor DESC", (ini, fim))]
    tempo = con.execute("SELECT AVG((julianday(entregue_em) - julianday(criado_em)) * 1440) FROM pedidos"
                        " WHERE entregue_em > ? AND entregue_em <= ?", (ini, fim)).fetchone()[0]
    ticket = con.execute("SELECT AVG(valor) FROM pagamentos WHERE status='aprovado' AND atualizado_em > ? AND atualizado_em <= ?",
                         (ini, fim)).fetchone()[0]
    top = [dict(r) for r in con.execute(
        "SELECT json_extract(j.value,'$.nome') nome, SUM(json_extract(j.value,'$.qtd')) qtd,"
        " SUM(json_extract(j.value,'$.qtd') * json_extract(j.value,'$.preco')) valor"
        " FROM pedidos p, json_each(p.itens) j WHERE p.criado_em > ? AND p.criado_em <= ? AND p.status != 'cancelado'"
        " GROUP BY nome ORDER BY qtd DESC LIMIT 8", (ini, fim))]
    bairros = [dict(r) for r in con.execute(
        "SELECT c.bairro, COUNT(*) qtd FROM pedidos p JOIN clientes c ON c.id = p.cliente_id"
        " WHERE p.criado_em > ? AND p.criado_em <= ? GROUP BY c.bairro ORDER BY qtd DESC LIMIT 8", (ini, fim))]
    return {"diaria": diaria, "status": status, "por_hora": [{"hora": h, "qtd": hora.get(h, 0)} for h in range(24)],
            "metodos": metodos, "tempo_medio_min": round(tempo or 0, 1), "ticket_medio": round(ticket or 0, 2),
            "top_produtos": top, "bairros": bairros}


ESCALAS = {"dia", "semana", "mes", "ano"}


def vendas(con, escala):
    """Vendas aprovadas na escala pedida, lado a lado com o período anterior equivalente."""
    if escala not in ESCALAS:
        raise ErroRegra("Escala inválida (dia, semana, mes, ano).")
    now = agora()
    sql = "SELECT {g} k, SUM(valor), COUNT(*) FROM pagamentos WHERE status='aprovado' AND atualizado_em >= ? AND atualizado_em < ? GROUP BY k"
    if escala == "dia":
        ini = now.replace(hour=0, minute=0, second=0)
        ant = ini - timedelta(days=1)
        g = "CAST(substr(atualizado_em,12,2) AS INTEGER)"
        chaves = list(range(24))
        rotulo = lambda k: f"{k:02d}h"  # noqa: E731
        fim_atual, fim_ant = ini + timedelta(days=1), ini
    elif escala in ("semana", "mes"):
        n = 7 if escala == "semana" else 30
        ini = (now - timedelta(days=n - 1)).replace(hour=0, minute=0, second=0)
        ant = ini - timedelta(days=n)
        g = "CAST(julianday(substr(atualizado_em,1,10)) - julianday(?) AS INTEGER)"
        chaves = list(range(n))
        dias_lbl = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]
        rotulo = (lambda k: f"{dias_lbl[(ini + timedelta(days=k)).weekday()]} {(ini + timedelta(days=k)).day:02d}") if n == 7 \
            else (lambda k: (ini + timedelta(days=k)).strftime("%d/%m"))
        fim_atual, fim_ant = now + timedelta(seconds=1), ini
    else:
        ini = (now.replace(day=1, hour=0, minute=0, second=0) - timedelta(days=335)).replace(day=1)
        ant = ini.replace(year=ini.year - 1)
        g = "(CAST(substr(atualizado_em,1,4) AS INTEGER) - CAST(substr(?,1,4) AS INTEGER)) * 12 + CAST(substr(atualizado_em,6,2) AS INTEGER) - CAST(substr(?,6,2) AS INTEGER)"
        chaves = list(range(12))
        meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
        rotulo = lambda k: meses[(ini.month - 1 + k) % 12]  # noqa: E731
        fim_atual, fim_ant = now + timedelta(seconds=1), ini

    def coleta(base, i0, i1):
        if escala in ("semana", "mes"):
            rows = con.execute(sql.format(g=g), (txt(base), txt(i0), txt(i1)))
        elif escala == "ano":
            rows = con.execute(sql.format(g=g), (txt(base), txt(base), txt(i0), txt(i1)))
        else:
            rows = con.execute(sql.format(g=g), (txt(i0), txt(i1)))
        return {r[0]: (r[1] or 0, r[2]) for r in rows}

    atual = coleta(ini, ini, fim_atual)
    anterior = coleta(ant, ant, fim_ant)
    pontos = [{"k": k, "rotulo": rotulo(k), "atual": round(atual.get(k, (0, 0))[0], 2), "pedidos": atual.get(k, (0, 0))[1],
               "anterior": round(anterior.get(k, (0, 0))[0], 2)} for k in chaves]
    tot, tot_ant = sum(p["atual"] for p in pontos), sum(p["anterior"] for p in pontos)
    return {"escala": escala, "pontos": pontos, "total": round(tot, 2), "total_anterior": round(tot_ant, 2)}


def serie_pedidos(con, dias):
    ini, fim, _ = janelas(dias)
    d0 = datetime.strptime(ini, FMT).date()
    rows = con.execute(
        "SELECT substr(criado_em,1,10) d,"
        " SUM(status='entregue'), SUM(status='cancelado'), SUM(status IN ('novo','confirmado','preparo','em_rota'))"
        " FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY d", (ini, fim))
    base = {r[0]: r[1:] for r in rows}
    out = []
    for i in range(dias):
        d = str(d0 + timedelta(days=i + 1))
        c, x, a = base.get(d, (0, 0, 0))
        out.append({"dia": d, "concluidos": c or 0, "cancelados": x or 0, "andamento": a or 0})
    return out


# ------------------------------------------------------------------ pedidos
ORDEM_PEDIDOS = {"id": "p.id", "criado_em": "p.criado_em", "total": "p.total", "cliente": "c.nome",
                 "restaurante": "r.nome", "status": "p.status", "metodo": "p.metodo"}


def _paginacao(q, padrao=20):
    return _int(q, "limite", padrao, 1, 200), _int(q, "pagina", 1)


def listar_pedidos(con, q):
    filtros, args = [], []
    st = q.get("status")
    if st == "andamento":
        filtros.append("p.status IN ('novo','confirmado','preparo','em_rota')")
    elif st:
        filtros.append("p.status = ?")
        args.append(st)
    for campo, col in (("metodo", "p.metodo"), ("restaurante_id", "p.restaurante_id"), ("cliente_id", "p.cliente_id"),
                       ("pagamento", "g.status")):
        if q.get(campo):
            filtros.append(f"{col} = ?")
            args.append(q[campo])
    if q.get("de"):
        filtros.append("p.criado_em >= ?")
        args.append(q["de"] + " 00:00:00")
    if q.get("ate"):
        filtros.append("p.criado_em <= ?")
        args.append(q["ate"] + " 23:59:59")
    busca = (q.get("busca") or "").strip()
    if busca:
        filtros.append("(c.nome LIKE ? OR CAST(p.id AS TEXT) = ? OR c.bairro LIKE ? OR r.nome LIKE ?)")
        args += [f"%{busca}%", busca.lstrip("#"), f"%{busca}%", f"%{busca}%"]
    where = ("WHERE " + " AND ".join(filtros)) if filtros else ""
    limite, pagina = _paginacao(q)
    ordem = ORDEM_PEDIDOS.get(q.get("ordem"), "p.criado_em")
    direcao = "ASC" if q.get("dir") == "asc" else "DESC"
    base = (" FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN pagamentos g ON g.pedido_id = p.id"
            " LEFT JOIN restaurantes r ON r.id = p.restaurante_id " + where)
    total = con.execute("SELECT COUNT(*)" + base, args).fetchone()[0]
    rows = con.execute(SQL_PEDIDO.split(" FROM ")[0] + base + f" ORDER BY {ordem} {direcao}, p.id DESC LIMIT ? OFFSET ?",
                       args + [limite, (pagina - 1) * limite])
    contagem = {r[0]: r[1] for r in con.execute("SELECT status, COUNT(*) FROM pedidos GROUP BY status")}
    return {"total": total, "pagina": pagina, "limite": limite, "itens": [pedido_dict(r) for r in rows], "contagem": contagem}


# ------------------------------------------------------------------ pagamentos
ORDEM_PAG = {"id": "g.id", "criado_em": "g.criado_em", "atualizado_em": "g.atualizado_em", "valor": "g.valor",
             "cliente": "c.nome", "status": "g.status", "metodo": "g.metodo"}


def listar_pagamentos(con, q):
    filtros, args = [], []
    for campo in ("status", "metodo"):
        if q.get(campo):
            filtros.append(f"g.{campo} = ?")
            args.append(q[campo])
    busca = (q.get("busca") or "").strip()
    if busca:
        b = busca.upper().replace("TX-", "").lstrip("#").lstrip("0")
        filtros.append("(c.nome LIKE ? OR CAST(g.id AS TEXT) = ? OR CAST(g.pedido_id AS TEXT) = ?)")
        args += [f"%{busca}%", b, b]
    where = ("WHERE " + " AND ".join(filtros)) if filtros else ""
    limite, pagina = _paginacao(q)
    ordem = ORDEM_PAG.get(q.get("ordem"), "g.criado_em")
    direcao = "ASC" if q.get("dir") == "asc" else "DESC"
    base = " FROM pagamentos g JOIN pedidos p ON p.id = g.pedido_id JOIN clientes c ON c.id = p.cliente_id " + where
    total = con.execute("SELECT COUNT(*)" + base, args).fetchone()[0]
    rows = con.execute("SELECT g.*, c.nome AS cliente, p.status AS pedido_status" + base
                       + f" ORDER BY {ordem} {direcao}, g.id DESC LIMIT ? OFFSET ?", args + [limite, (pagina - 1) * limite])
    resumo_ = {r[0]: {"qtd": r[1], "valor": round(r[2] or 0, 2)} for r in con.execute(
        "SELECT status, COUNT(*), SUM(valor) FROM pagamentos GROUP BY status")}
    metodos = {r[0]: {"qtd": r[1], "valor": round(r[2] or 0, 2)} for r in con.execute(
        "SELECT metodo, COUNT(*), SUM(valor) FROM pagamentos WHERE status='aprovado' GROUP BY metodo")}
    return {"total": total, "pagina": pagina, "limite": limite, "itens": [dict(r) for r in rows],
            "resumo": resumo_, "metodos": metodos}


def detalhe_pagamento(con, gid):
    g = con.execute("SELECT g.*, c.nome AS cliente, c.telefone, p.status AS pedido_status, p.total AS pedido_total,"
                    " r.nome AS restaurante FROM pagamentos g JOIN pedidos p ON p.id = g.pedido_id"
                    " JOIN clientes c ON c.id = p.cliente_id LEFT JOIN restaurantes r ON r.id = p.restaurante_id"
                    " WHERE g.id = ?", (gid,)).fetchone()
    if not g:
        raise ErroRegra("Pagamento não encontrado.", 404)
    d = dict(g)
    d["historico"] = [dict(r) for r in con.execute(
        "SELECT status, motivo, criado_em FROM pagamento_eventos WHERE pagamento_id = ? ORDER BY criado_em, id", (gid,))]
    return d


# ------------------------------------------------------------------ entregas
COORD_BAIRRO = {  # mapa esquemático: posições fixas por bairro (0–100), não são coordenadas geográficas
    "Centro": (50, 50), "Jardim América": (28, 32), "Vila Nova": (72, 30), "Bela Vista": (70, 68),
    "Parque das Flores": (24, 72), "Santa Mônica": (84, 50), "Alto da Serra": (40, 16), "Boa Vista": (50, 84),
}


def coord_bairro(nome):
    if nome in COORD_BAIRRO:
        return COORD_BAIRRO[nome]
    h = hashlib.md5((nome or "?").encode()).digest()
    return (12 + h[0] % 76, 12 + h[1] % 76)


def listar_entregas(con, q=None):
    q = q or {}
    cfg = ler_config(con)
    ativos = [pedido_dict(r) for r in con.execute(SQL_PEDIDO + " WHERE p.status IN ('novo','confirmado','preparo','em_rota')"
                                                              " ORDER BY p.criado_em")]
    hoje = txt(agora().replace(hour=0, minute=0, second=0))
    limite, pagina = _paginacao(q, 15)
    total_hist = con.execute("SELECT COUNT(*) FROM pedidos WHERE status='entregue'").fetchone()[0]
    historico = [pedido_dict(r) for r in con.execute(SQL_PEDIDO + " WHERE p.status='entregue' ORDER BY p.entregue_em DESC"
                                                                  " LIMIT ? OFFSET ?", (limite, (pagina - 1) * limite))]
    em_rota = {p["entregador"]: p for p in ativos if p["status"] == "em_rota" and p["entregador"]}
    entregadores = []
    for e in con.execute("SELECT * FROM entregadores ORDER BY ativo DESC, nome"):
        d = dict(e)
        hoje_qtd = con.execute("SELECT COUNT(*), AVG((julianday(entregue_em)-julianday(saiu_em))*1440) FROM pedidos"
                               " WHERE entregador=? AND entregue_em >= ?", (e["nome"], hoje)).fetchone()
        d["entregas_hoje"], d["tempo_rota_min"] = hoje_qtd[0], round(hoje_qtd[1] or 0, 1)
        d["status"] = "offline" if not e["ativo"] else ("em_entrega" if e["nome"] in em_rota else "disponivel")
        d["pedido_atual"] = em_rota[e["nome"]]["id"] if e["nome"] in em_rota else None
        entregadores.append(d)
    tempo = con.execute("SELECT AVG((julianday(entregue_em)-julianday(criado_em))*1440) FROM pedidos WHERE entregue_em >= ?",
                        (txt(agora() - timedelta(days=7)),)).fetchone()[0]
    concl_hoje = con.execute("SELECT COUNT(*) FROM pedidos WHERE entregue_em >= ?", (hoje,)).fetchone()[0]
    distrib = [dict(r) for r in con.execute(
        "SELECT c.bairro, COUNT(*) qtd FROM pedidos p JOIN clientes c ON c.id=p.cliente_id"
        " WHERE p.entregue_em >= ? GROUP BY c.bairro ORDER BY qtd DESC", (txt(agora() - timedelta(days=7)),))]
    bairros = {r[0] for r in con.execute("SELECT DISTINCT bairro FROM clientes WHERE bairro != ''")}
    bairros |= {r[0] for r in con.execute("SELECT DISTINCT bairro FROM restaurantes WHERE bairro != ''")}
    mapa = {"bairros": [{"nome": b, "x": coord_bairro(b)[0], "y": coord_bairro(b)[1]} for b in sorted(bairros)],
            "restaurantes": [{"id": r["id"], "nome": r["nome"], "bairro": r["bairro"], "x": coord_bairro(r["bairro"])[0],
                              "y": coord_bairro(r["bairro"])[1]} for r in con.execute("SELECT * FROM restaurantes WHERE ativo=1")],
            "tipo": "esquematico"}
    return {"ativos": ativos, "aguardando_entregador": [p for p in ativos if p["status"] in ("confirmado", "preparo") and not p["entregador"]],
            "entregadores": entregadores, "historico": {"total": total_hist, "pagina": pagina, "limite": limite, "itens": historico},
            "tempo_medio_min": round(tempo or 0, 1), "concluidas_hoje": concl_hoje, "distribuicao": distrib,
            "tempo_previsto_min": int(float(cfg.get("tempo_previsto_min") or 40)), "mapa": mapa}


# ------------------------------------------------------------------ cadastros
def listar_clientes(con, q):
    busca = (q.get("busca") or "").strip()
    args, where = [], ""
    if busca:
        where = "WHERE c.nome LIKE ? OR c.bairro LIKE ? OR c.telefone LIKE ?"
        args = [f"%{busca}%"] * 3
    limite, pagina = _paginacao(q, 24)
    ordem = {"nome": "c.nome", "pedidos": "pedidos", "gasto": "gasto", "ultimo": "ultimo"}.get(q.get("ordem"), "gasto")
    direcao = "ASC" if q.get("dir") == "asc" else "DESC"
    total = con.execute(f"SELECT COUNT(*) FROM clientes c {where}", args).fetchone()[0]
    rows = con.execute(
        f"SELECT c.*, COUNT(p.id) pedidos, SUM(CASE WHEN p.status='entregue' THEN p.total ELSE 0 END) gasto,"
        f" MAX(p.criado_em) ultimo FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id {where}"
        f" GROUP BY c.id ORDER BY {ordem} {direcao}, c.nome LIMIT ? OFFSET ?", args + [limite, (pagina - 1) * limite])
    return {"total": total, "pagina": pagina, "limite": limite, "itens": [dict(r) for r in rows]}


def listar_restaurantes(con, q):
    dias = dias_de(q)
    ini, fim, _ = janelas(dias)
    rows = con.execute(
        "SELECT r.*, (SELECT COUNT(*) FROM produtos x WHERE x.restaurante_id = r.id) produtos,"
        " COUNT(p.id) pedidos, SUM(CASE WHEN p.status='entregue' THEN p.total ELSE 0 END) receita,"
        " SUM(p.status='cancelado') cancelados,"
        " AVG(CASE WHEN p.preparo_em IS NOT NULL AND p.saiu_em IS NOT NULL THEN (julianday(p.saiu_em)-julianday(p.preparo_em))*1440 END) preparo_min"
        " FROM restaurantes r LEFT JOIN pedidos p ON p.restaurante_id = r.id AND p.criado_em > ? AND p.criado_em <= ?"
        " GROUP BY r.id ORDER BY r.ativo DESC, receita DESC", (ini, fim))
    return {"dias": dias, "itens": [{**dict(r), "receita": round(r["receita"] or 0, 2), "preparo_min": round(r["preparo_min"] or 0, 1)} for r in rows]}


def listar_produtos(con, q):
    dias = dias_de(q)
    ini, fim, _ = janelas(dias)
    filtros, args = [], []
    if q.get("restaurante_id"):
        filtros.append("p.restaurante_id = ?")
        args.append(q["restaurante_id"])
    if q.get("ativos") == "1":
        filtros.append("p.ativo = 1 AND COALESCE(r.ativo,1) = 1")
    if q.get("busca"):
        filtros.append("(p.nome LIKE ? OR p.categoria LIKE ?)")
        args += [f"%{q['busca']}%"] * 2
    if q.get("estoque") == "baixo":
        filtros.append("p.estoque <= p.estoque_minimo")
    where = ("WHERE " + " AND ".join(filtros)) if filtros else ""
    vendidos = {r[0]: (r[1], r[2]) for r in con.execute(
        "SELECT json_extract(j.value,'$.nome'), SUM(json_extract(j.value,'$.qtd')),"
        " SUM(json_extract(j.value,'$.qtd')*json_extract(j.value,'$.preco')) FROM pedidos x, json_each(x.itens) j"
        " WHERE x.criado_em > ? AND x.criado_em <= ? AND x.status != 'cancelado' GROUP BY 1", (ini, fim))}
    rows = con.execute(f"SELECT p.*, r.nome AS restaurante, r.ativo AS restaurante_ativo FROM produtos p"
                       f" LEFT JOIN restaurantes r ON r.id = p.restaurante_id {where} ORDER BY r.nome, p.categoria, p.nome", args)
    itens = []
    for r in rows:
        d = dict(r)
        v = vendidos.get(r["nome"], (0, 0))
        d["vendidos"], d["faturado"] = v[0] or 0, round(v[1] or 0, 2)
        d["situacao"] = "zerado" if r["estoque"] <= 0 else ("baixo" if r["estoque"] <= r["estoque_minimo"] else "ok")
        d["cobertura_dias"] = round(r["estoque"] / ((v[0] or 0) / dias), 1) if v[0] else None
        itens.append(d)
    return {"dias": dias, "itens": itens}


def listar_movimentos(con, q):
    filtros, args = [], []
    if q.get("produto_id"):
        filtros.append("m.produto_id = ?")
        args.append(q["produto_id"])
    where = ("WHERE " + " AND ".join(filtros)) if filtros else ""
    limite, pagina = _paginacao(q, 20)
    total = con.execute(f"SELECT COUNT(*) FROM estoque_movimentos m {where}", args).fetchone()[0]
    rows = con.execute(f"SELECT m.*, p.nome AS produto FROM estoque_movimentos m JOIN produtos p ON p.id = m.produto_id"
                       f" {where} ORDER BY m.criado_em DESC, m.id DESC LIMIT ? OFFSET ?", args + [limite, (pagina - 1) * limite])
    return {"total": total, "pagina": pagina, "limite": limite, "itens": [dict(r) for r in rows]}


def listar_notificacoes(con, q):
    limite = _int(q, "limite", 30, 1, 100)
    itens = [dict(r) for r in con.execute("SELECT * FROM notificacoes ORDER BY id DESC LIMIT ?", (limite,))]
    nao_lidas = con.execute("SELECT COUNT(*) FROM notificacoes WHERE lida = 0").fetchone()[0]
    return {"itens": itens, "nao_lidas": nao_lidas}


# ------------------------------------------------------------------ busca global
def busca_global(con, termo):
    termo = (termo or "").strip()
    if len(termo) < 2:
        return {"pedidos": [], "clientes": [], "produtos": [], "restaurantes": [], "pagamentos": []}
    like = f"%{termo}%"
    num = termo.upper().replace("TX-", "").lstrip("#").lstrip("0") or "0"
    pedidos = [pedido_dict(r) for r in con.execute(SQL_PEDIDO + " WHERE CAST(p.id AS TEXT) = ? OR c.nome LIKE ?"
                                                                " ORDER BY p.criado_em DESC LIMIT 6", (num, like))]
    return {
        "pedidos": [{"id": p["id"], "cliente": p["cliente"], "status": p["status"], "total": p["total"],
                     "restaurante": p["restaurante"]} for p in pedidos],
        "clientes": [dict(r) for r in con.execute("SELECT id, nome, bairro, telefone FROM clientes WHERE nome LIKE ?"
                                                  " OR telefone LIKE ? ORDER BY nome LIMIT 5", (like, like))],
        "produtos": [dict(r) for r in con.execute("SELECT id, nome, preco, estoque FROM produtos WHERE nome LIKE ? LIMIT 5", (like,))],
        "restaurantes": [dict(r) for r in con.execute("SELECT id, nome, bairro FROM restaurantes WHERE nome LIKE ? LIMIT 5", (like,))],
        "pagamentos": [dict(r) for r in con.execute("SELECT id, pedido_id, status, valor FROM pagamentos WHERE CAST(id AS TEXT) = ?"
                                                    " LIMIT 3", (num,))],
    }


# ------------------------------------------------------------------ analytics
def analytics(con, dias):
    ini, fim, ini_ant = janelas(dias)
    mapa = [[0] * 24 for _ in range(7)]
    for r in con.execute("SELECT CAST(strftime('%w', criado_em) AS INTEGER), CAST(substr(criado_em,12,2) AS INTEGER), COUNT(*)"
                         " FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY 1, 2", (ini, fim)):
        mapa[r[0]][r[1]] = r[2]
    etapas = con.execute(
        "SELECT AVG((julianday(confirmado_em)-julianday(criado_em))*1440), AVG((julianday(preparo_em)-julianday(confirmado_em))*1440),"
        " AVG((julianday(saiu_em)-julianday(preparo_em))*1440), AVG((julianday(entregue_em)-julianday(saiu_em))*1440)"
        " FROM pedidos WHERE status='entregue' AND entregue_em > ? AND entregue_em <= ?", (ini, fim)).fetchone()
    semanas = [dict(r) for r in con.execute(
        "WITH primeiro AS (SELECT cliente_id, MIN(criado_em) prim FROM pedidos GROUP BY cliente_id)"
        " SELECT strftime('%Y-%W', p.criado_em) semana, MIN(substr(p.criado_em,1,10)) inicio,"
        " COUNT(DISTINCT CASE WHEN strftime('%Y-%W', f.prim) = strftime('%Y-%W', p.criado_em) THEN p.cliente_id END) novos,"
        " COUNT(DISTINCT CASE WHEN strftime('%Y-%W', f.prim) < strftime('%Y-%W', p.criado_em) THEN p.cliente_id END) recorrentes"
        " FROM pedidos p JOIN primeiro f ON f.cliente_id = p.cliente_id WHERE p.criado_em > ? AND p.criado_em <= ?"
        " GROUP BY semana ORDER BY semana", (ini, fim))]
    conversao = [dict(r) for r in con.execute(
        "SELECT metodo, COUNT(*) total, SUM(status='aprovado') aprovados, SUM(status='recusado') recusados,"
        " SUM(status='estornado') estornados FROM pagamentos WHERE criado_em > ? AND criado_em <= ? GROUP BY metodo", (ini, fim))]
    clientes_ativos = con.execute("SELECT COUNT(DISTINCT cliente_id) FROM pedidos WHERE criado_em > ? AND criado_em <= ?", (ini, fim)).fetchone()[0]
    clientes_ant = con.execute("SELECT COUNT(DISTINCT cliente_id) FROM pedidos WHERE criado_em > ? AND criado_em <= ?", (ini_ant, ini)).fetchone()[0]
    freq = con.execute("SELECT AVG(n) FROM (SELECT COUNT(*) n FROM pedidos WHERE criado_em > ? AND criado_em <= ? GROUP BY cliente_id)",
                       (ini, fim)).fetchone()[0]
    return {"dias": dias, "heatmap": mapa,
            "etapas_min": {"confirmacao": round(etapas[0] or 0, 1), "preparo": round(etapas[1] or 0, 1),
                           "despacho": round(etapas[2] or 0, 1), "rota": round(etapas[3] or 0, 1)},
            "clientes_semana": semanas, "conversao": conversao,
            "clientes_ativos": clientes_ativos, "clientes_ativos_anterior": clientes_ant,
            "frequencia_media": round(freq or 0, 2)}


# ------------------------------------------------------------------ exportação
def exportar_csv(con, tipo, dias):
    ini, fim, _ = janelas(dias)
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    if tipo == "pedidos":
        w.writerow(["Pedido", "Data", "Cliente", "Bairro", "Restaurante", "Status", "Pagamento", "Método", "Subtotal",
                    "Taxa", "Total", "Entregador"])
        for p in con.execute(SQL_PEDIDO + " WHERE p.criado_em > ? AND p.criado_em <= ? ORDER BY p.criado_em", (ini, fim)):
            w.writerow([p["id"], p["criado_em"], p["cliente"], p["bairro"], p["restaurante"], ROTULO.get(p["status"]),
                        p["pagamento"], p["metodo"], f"{p['subtotal']:.2f}".replace(".", ","),
                        f"{p['taxa_entrega']:.2f}".replace(".", ","), f"{p['total']:.2f}".replace(".", ","), p["entregador"] or ""])
    elif tipo == "pagamentos":
        w.writerow(["Transação", "Pedido", "Cliente", "Método", "Status", "Valor", "Criado em", "Atualizado em", "Motivo"])
        for g in con.execute("SELECT g.*, c.nome cliente FROM pagamentos g JOIN pedidos p ON p.id=g.pedido_id"
                             " JOIN clientes c ON c.id=p.cliente_id WHERE g.criado_em > ? AND g.criado_em <= ? ORDER BY g.criado_em",
                             (ini, fim)):
            w.writerow([f"TX-{g['id']:06d}", g["pedido_id"], g["cliente"], g["metodo"], g["status"],
                        f"{g['valor']:.2f}".replace(".", ","), g["criado_em"], g["atualizado_em"], g["motivo_recusa"] or ""])
    else:
        raise ErroRegra("Relatório desconhecido.", 404)
    return "﻿" + buf.getvalue()
