"""Observabilidade real do processo: nada aqui é estimado ou inventado.

Mede o próprio servidor (tempo no ar, memória, requisições, latência, erros), o banco SQLite e o
barramento de eventos. RabbitMQ e PostgreSQL só são verificados se o endereço for configurado em
NATIVUS_RABBITMQ_URL / NATIVUS_POSTGRES_URL; nesse caso é feito um teste real de conexão TCP.
"""
import ctypes
import os
import platform
import socket
import sys
import threading
import time
from collections import deque
from urllib.parse import urlparse

from . import eventos
from .db import caminho_banco

INICIO = time.time()
_lock = threading.Lock()
_amostras = deque(maxlen=2000)  # (instante, grupo, ms, codigo)
_totais = {"requisicoes": 0, "erros_4xx": 0, "erros_5xx": 0}
_por_grupo = {}


def grupo_da_rota(caminho):
    partes = caminho.split("?")[0].strip("/").split("/")
    return partes[1] if len(partes) > 1 and partes[0] == "api" else "web"


def registrar(caminho, ms, codigo):
    g = grupo_da_rota(caminho)
    with _lock:
        _amostras.append((time.time(), g, ms, codigo))
        _totais["requisicoes"] += 1
        if 400 <= codigo < 500:
            _totais["erros_4xx"] += 1
        elif codigo >= 500:
            _totais["erros_5xx"] += 1
        d = _por_grupo.setdefault(g, {"requisicoes": 0, "erros": 0})
        d["requisicoes"] += 1
        if codigo >= 500:
            d["erros"] += 1


def memoria_processo():
    """Memória residente (bytes) do processo, lida do sistema operacional."""
    try:
        if sys.platform == "win32":
            class PMC(ctypes.Structure):
                _fields_ = [("cb", ctypes.c_ulong), ("PageFaultCount", ctypes.c_ulong),
                            ("PeakWorkingSetSize", ctypes.c_size_t), ("WorkingSetSize", ctypes.c_size_t),
                            ("QuotaPeakPagedPoolUsage", ctypes.c_size_t), ("QuotaPagedPoolUsage", ctypes.c_size_t),
                            ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t), ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                            ("PagefileUsage", ctypes.c_size_t), ("PeakPagefileUsage", ctypes.c_size_t)]
            pmc = PMC()
            pmc.cb = ctypes.sizeof(PMC)
            k32 = ctypes.WinDLL("kernel32")
            k32.GetCurrentProcess.restype = ctypes.c_void_p
            psapi = ctypes.WinDLL("psapi")
            psapi.GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.POINTER(PMC), ctypes.c_ulong]
            if psapi.GetProcessMemoryInfo(k32.GetCurrentProcess(), ctypes.byref(pmc), pmc.cb):
                return {"atual": pmc.WorkingSetSize, "pico": pmc.PeakWorkingSetSize}
        else:
            import resource
            with open("/proc/self/statm") as f:
                paginas = int(f.read().split()[1])
            pico = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * 1024
            return {"atual": paginas * os.sysconf("SC_PAGE_SIZE"), "pico": pico}
    except Exception:  # noqa: BLE001 - sem leitura disponível, não inventamos número
        pass
    return None


def _percentil(valores, p):
    if not valores:
        return None
    v = sorted(valores)
    return round(v[min(len(v) - 1, int(round(p / 100 * (len(v) - 1))))], 1)


def _checar_tcp(url_env, porta_padrao):
    url = os.environ.get(url_env)
    if not url:
        return {"status": "nao_configurado", "detalhe": f"Defina {url_env} para monitorar."}
    u = urlparse(url)
    host, porta = u.hostname, u.port or porta_padrao
    t0 = time.perf_counter()
    try:
        with socket.create_connection((host, porta), timeout=2):
            return {"status": "ok", "latencia_ms": round((time.perf_counter() - t0) * 1000, 1),
                    "detalhe": f"{host}:{porta} aceitando conexões"}
    except OSError as e:
        return {"status": "falha", "detalhe": f"{host}:{porta} — {e.__class__.__name__}: {e}"}


def relatorio(con):
    agora = time.time()
    with _lock:
        amostras = list(_amostras)
        totais = dict(_totais)
        grupos = {k: dict(v) for k, v in _por_grupo.items()}
    ult5 = [a for a in amostras if agora - a[0] <= 300 and a[1] != "eventos"]
    lat = [a[2] for a in ult5]
    serie = []
    for i in range(30, 0, -1):  # 30 janelas de 10 s
        ini, fim = agora - i * 10, agora - (i - 1) * 10
        janela = [a[2] for a in amostras if ini < a[0] <= fim and a[1] != "eventos"]
        serie.append({"t": round(fim), "req": len(janela), "p50": _percentil(janela, 50), "max": max(janela) if janela else None})
    for g, d in grupos.items():
        lg = [a[2] for a in ult5 if a[1] == g]
        d["p95_ms"] = _percentil(lg, 95)
        d["status"] = "falha" if d["erros"] and any(a[3] >= 500 for a in ult5 if a[1] == g) else "ok"

    t0 = time.perf_counter()
    try:
        con.execute("SELECT COUNT(*) FROM pedidos").fetchone()
        banco = {"status": "ok", "latencia_ms": round((time.perf_counter() - t0) * 1000, 2)}
    except Exception as e:  # noqa: BLE001
        banco = {"status": "falha", "detalhe": str(e)}
    arq = caminho_banco()
    banco["tamanho_bytes"] = os.path.getsize(arq) if os.path.exists(arq) else None
    banco["motor"] = "SQLite " + __import__("sqlite3").sqlite_version

    return {
        "coletado_em": round(agora),
        "processo": {"pid": os.getpid(), "uptime_s": round(agora - INICIO), "python": platform.python_version(),
                     "sistema": f"{platform.system()} {platform.release()}", "threads": threading.active_count(),
                     "memoria": memoria_processo()},
        "http": {**totais, "ultimos_5min": len(ult5), "p50_ms": _percentil(lat, 50), "p95_ms": _percentil(lat, 95),
                 "por_grupo": grupos, "serie": serie},
        "banco": banco,
        "eventos": dict(eventos.contadores),
        "externos": {"rabbitmq": _checar_tcp("NATIVUS_RABBITMQ_URL", 5672),
                     "postgresql": _checar_tcp("NATIVUS_POSTGRES_URL", 5432)},
    }
