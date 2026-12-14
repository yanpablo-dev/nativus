"""Nativus — servidor HTTP (Python puro + SQLite).

Uso:  python server.py            (porta 3400, só nesta máquina)
      NATIVUS_PORT / NATIVUS_HOST / NATIVUS_DB mudam porta, interface e banco.
A interface (React) é servida de web/dist depois de `npm run build` em web/.
"""
import json
import mimetypes
import os
import re
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from api import consultas as Q
from api import eventos, regras as R, saude
from api.db import conectar, iniciar_banco
from api.regras import ErroRegra

RAIZ = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(RAIZ, "web", "dist")

ROTAS = []


def rota(metodo, padrao):
    def reg(fn):
        ROTAS.append((metodo, re.compile("^" + padrao + "$"), fn))
        return fn
    return reg


def _id(fn):
    return lambda con, q, corpo, i, *r: fn(con, q, corpo, int(i), *r)


# ------------------------------------------------------------------ leitura
rota("GET", "/api/resumo")(lambda con, q, c: Q.resumo(con, Q.dias_de(q)))
rota("GET", "/api/graficos")(lambda con, q, c: Q.graficos(con, Q.dias_de(q)))
rota("GET", "/api/vendas")(lambda con, q, c: Q.vendas(con, q.get("escala") or "mes"))
rota("GET", "/api/pedidos/serie")(lambda con, q, c: Q.serie_pedidos(con, Q.dias_de(q)))
rota("GET", "/api/pedidos")(lambda con, q, c: Q.listar_pedidos(con, q))
rota("GET", r"/api/pedidos/(\d+)")(_id(lambda con, q, c, i: R.buscar_pedido(con, i)))
rota("GET", "/api/pagamentos")(lambda con, q, c: Q.listar_pagamentos(con, q))
rota("GET", r"/api/pagamentos/(\d+)")(_id(lambda con, q, c, i: Q.detalhe_pagamento(con, i)))
rota("GET", "/api/entregas")(lambda con, q, c: Q.listar_entregas(con, q))
rota("GET", "/api/clientes")(lambda con, q, c: Q.listar_clientes(con, q))
rota("GET", "/api/restaurantes")(lambda con, q, c: Q.listar_restaurantes(con, q))
rota("GET", "/api/produtos")(lambda con, q, c: Q.listar_produtos(con, q)["itens"] if q.get("formato") != "completo"
                             else Q.listar_produtos(con, q))
rota("GET", "/api/estoque/movimentos")(lambda con, q, c: Q.listar_movimentos(con, q))
rota("GET", "/api/entregadores")(lambda con, q, c: [dict(r) for r in con.execute("SELECT * FROM entregadores ORDER BY nome")])
rota("GET", "/api/usuarios")(lambda con, q, c: [dict(r) for r in con.execute("SELECT * FROM usuarios ORDER BY ativo DESC, nome")])
rota("GET", "/api/notificacoes")(lambda con, q, c: Q.listar_notificacoes(con, q))
rota("GET", "/api/busca")(lambda con, q, c: Q.busca_global(con, q.get("q")))
rota("GET", "/api/analytics")(lambda con, q, c: Q.analytics(con, Q.dias_de(q)))
rota("GET", "/api/saude")(lambda con, q, c: saude.relatorio(con))
rota("GET", "/api/config")(lambda con, q, c: R.ler_config(con))

# ------------------------------------------------------------------ escrita
rota("POST", "/api/pedidos")(lambda con, q, c: R.criar_pedido(con, c))
rota("POST", r"/api/pedidos/(\d+)/avancar")(_id(lambda con, q, c, i: R.avancar_pedido(con, i)))
rota("POST", r"/api/pedidos/(\d+)/cancelar")(_id(lambda con, q, c, i: R.cancelar_pedido(con, i, c.get("motivo"))))
rota("POST", r"/api/pedidos/(\d+)/entregador")(_id(lambda con, q, c, i: R.definir_entregador(con, i, c.get("entregador"))))
rota("POST", r"/api/pagamentos/(\d+)/(aprovar|recusar)")(
    _id(lambda con, q, c, i, acao: R.decidir_pagamento(con, i, acao == "aprovar", c.get("motivo"))))
rota("POST", "/api/restaurantes")(lambda con, q, c: R.salvar_restaurante(con, c))
rota("PUT", r"/api/restaurantes/(\d+)")(_id(lambda con, q, c, i: R.salvar_restaurante(con, c, i)))
rota("POST", "/api/produtos")(lambda con, q, c: R.salvar_produto(con, c))
rota("PUT", r"/api/produtos/(\d+)")(_id(lambda con, q, c, i: R.salvar_produto(con, c, i)))
rota("POST", r"/api/estoque/(\d+)/movimento")(_id(lambda con, q, c, i: R.movimentar_estoque(con, i, c)))
rota("POST", "/api/entregadores")(lambda con, q, c: R.salvar_entregador(con, c))
rota("PUT", r"/api/entregadores/(\d+)")(_id(lambda con, q, c, i: R.salvar_entregador(con, c, i)))
rota("POST", "/api/usuarios")(lambda con, q, c: R.salvar_usuario(con, c))
rota("PUT", r"/api/usuarios/(\d+)")(_id(lambda con, q, c, i: R.salvar_usuario(con, c, i)))
rota("POST", "/api/notificacoes/lidas")(lambda con, q, c: (
    con.execute("UPDATE notificacoes SET lida=1 WHERE lida=0" + (" AND id=?" if c.get("id") else ""),
                (c["id"],) if c.get("id") else ()), {"ok": True})[1])
rota("PUT", "/api/config")(lambda con, q, c: R.salvar_config(con, c))
rota("POST", "/api/demo/limpar")(lambda con, q, c: R.limpar_demo(con))


class Manipulador(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WEB, **kw)

    def log_message(self, fmt, *args):
        if os.environ.get("NATIVUS_LOG") == "1":
            super().log_message(fmt, *args)

    def send_response(self, code, message=None):
        self._codigo = code
        super().send_response(code, message)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        if not self.path.startswith("/api/"):
            imutavel = self.path.startswith("/assets/")
            self.send_header("Cache-Control", "public, max-age=31536000, immutable" if imutavel else "no-cache")
        super().end_headers()

    def _json(self, codigo, dados):
        b = json.dumps(dados, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def _texto(self, conteudo, tipo, nome=None):
        b = conteudo.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(b)))
        if nome:
            self.send_header("Content-Disposition", f'attachment; filename="{nome}"')
        self.end_headers()
        self.wfile.write(b)

    def _eventos(self):
        """Server-Sent Events: notificações e mudanças em tempo real."""
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        ultimo = int(self.headers.get("Last-Event-ID") or eventos.ultimo_id())
        eventos.contadores["assinantes"] += 1
        try:
            self.wfile.write(b"retry: 3000\n: conectado\n\n")
            self.wfile.flush()
            while True:
                novos = eventos.esperar(ultimo)
                if not novos:
                    self.wfile.write(b": ping\n\n")
                for ev in novos:
                    self.wfile.write(eventos.formatar_sse(ev))
                    ultimo = ev[0]
                    eventos.contadores["entregues"] += 1
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass
        finally:
            eventos.contadores["assinantes"] -= 1
            self.close_connection = True

    def _api(self, metodo):
        u = urlparse(self.path)
        q = {k: v[-1] for k, v in parse_qs(u.query).items()}
        corpo = {}
        n = int(self.headers.get("Content-Length") or 0)
        if n:
            try:
                corpo = json.loads(self.rfile.read(n).decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                return self._json(400, {"erro": "JSON inválido."})
        if metodo == "GET" and u.path == "/api/eventos":
            return self._eventos()
        exp = re.match(r"^/api/relatorios/(pedidos|pagamentos)\.csv$", u.path)
        if metodo == "GET" and exp:
            con = conectar()
            try:
                return self._texto(Q.exportar_csv(con, exp.group(1), Q.dias_de(q)), "text/csv; charset=utf-8",
                                   f"nativus-{exp.group(1)}-{Q.dias_de(q)}d.csv")
            finally:
                con.close()
        for m, rx, fn in ROTAS:
            achou = rx.match(u.path)
            if m != metodo or not achou:
                continue
            con = conectar()
            try:
                with con:
                    return self._json(200, fn(con, q, corpo, *achou.groups()))
            except ErroRegra as e:
                return self._json(e.codigo, {"erro": str(e)})
            except (ValueError, TypeError, KeyError) as e:
                return self._json(400, {"erro": f"Dados inválidos: {e}"})
            except Exception as e:  # noqa: BLE001 — devolve erro legível em vez de derrubar a conexão
                print(f"[erro] {metodo} {u.path}: {e!r}", file=sys.stderr)
                return self._json(500, {"erro": "Erro interno no servidor. Tente novamente."})
            finally:
                con.close()
        return self._json(404, {"erro": "Rota não encontrada."})

    def _medir(self, fn, metodo):
        t0 = time.perf_counter()
        self._codigo = 0
        try:
            return fn(metodo) if metodo else fn()
        finally:
            if self.path.split("?")[0] != "/api/eventos":
                saude.registrar(self.path, (time.perf_counter() - t0) * 1000, self._codigo or 500)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._medir(self._api, "GET")
        caminho = urlparse(self.path).path
        if not os.path.exists(os.path.join(WEB, "index.html")):
            return self._json(503, {"erro": "Interface não compilada. Rode Compilar.bat (npm run build em web/)."})
        if caminho != "/" and not os.path.isfile(os.path.join(WEB, caminho.lstrip("/"))):
            self.path = "/"  # rotas do React
        return self._medir(super().do_GET, None)

    def do_POST(self):
        return self._medir(self._api, "POST")

    def do_PUT(self):
        return self._medir(self._api, "PUT")


mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("font/woff2", ".woff2")


class Servidor(ThreadingHTTPServer):
    # No Windows, SO_REUSEADDR deixa duas instâncias escutarem a mesma porta e dividirem as
    # requisições; lá a porta precisa ser exclusiva para a segunda instância falhar com clareza.
    allow_reuse_address = os.name != "nt"


def main():
    iniciar_banco()
    host = os.environ.get("NATIVUS_HOST", "127.0.0.1")
    porta = int(os.environ.get("NATIVUS_PORT", "3400"))
    try:
        srv = Servidor((host, porta), Manipulador)
    except OSError:
        print(f"A porta {porta} já está em uso (o Nativus já está aberto?). Feche a outra janela ou defina NATIVUS_PORT.")
        sys.exit(1)
    srv.daemon_threads = True
    print(f"Nativus no ar: http://{'localhost' if host in ('127.0.0.1', '0.0.0.0') else host}:{porta}  (PID {os.getpid()})")
    sys.stdout.flush()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
