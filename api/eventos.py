"""Barramento interno de eventos: grava a notificação e entrega em tempo real (SSE) a quem está ouvindo."""
import itertools
import json
import threading
from collections import deque

from .db import agora, txt

_cond = threading.Condition()
_fila = deque(maxlen=500)
_seq = itertools.count(1)
contadores = {"publicados": 0, "entregues": 0, "falhas_entrega": 0, "assinantes": 0}


def publicar(tipo, dados):
    with _cond:
        _fila.append((next(_seq), tipo, dados))
        contadores["publicados"] += 1
        _cond.notify_all()


def notificar(con, tipo, titulo, texto="", link=""):
    """Grava a notificação na mesma transação do fato que a gerou e a publica no barramento."""
    t = txt(agora())
    nid = con.execute("INSERT INTO notificacoes(tipo, titulo, texto, link, criado_em) VALUES (?,?,?,?,?)",
                      (tipo, titulo, texto, link, t)).lastrowid
    publicar("notificacao", {"id": nid, "tipo": tipo, "titulo": titulo, "texto": texto, "link": link,
                             "lida": 0, "criado_em": t})


def ultimo_id():
    with _cond:
        return _fila[-1][0] if _fila else 0


def esperar(depois_de, timeout=15):
    """Devolve os eventos com id > depois_de; bloqueia até chegar algum ou estourar o tempo."""
    with _cond:
        _cond.wait_for(lambda: _fila and _fila[-1][0] > depois_de, timeout=timeout)
        return [e for e in _fila if e[0] > depois_de]


def formatar_sse(evento):
    eid, tipo, dados = evento
    return f"id: {eid}\nevent: {tipo}\ndata: {json.dumps(dados, ensure_ascii=False)}\n\n".encode("utf-8")
