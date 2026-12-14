<p align="center">
  <img src="web/public/marca.svg" width="88" alt="Nativus">
</p>

<h1 align="center">Nativus · Pediu. Chegou.</h1>

<p align="center">
  Plataforma de operação de delivery: pedidos, pagamentos, entregas, cardápio, estoque, relatórios e saúde do sistema, em tempo real.
</p>

<p align="center">
  <a href="https://github.com/yanpablo-dev/nativus/actions/workflows/testes.yml"><img src="https://github.com/yanpablo-dev/nativus/actions/workflows/testes.yml/badge.svg" alt="Testes"></a>
  <img src="https://img.shields.io/badge/React-19-10B981" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-065F46" alt="TypeScript">
  <img src="https://img.shields.io/badge/Python-stdlib%20%2B%20SQLite-064E3B" alt="Python">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-A7F3D0" alt="MIT">
</p>

> Projeto de portfólio. Todos os dados das telas são **fictícios**, gerados pela base de demonstração.

## O problema
Um delivery com vários restaurantes parceiros precisa acompanhar, ao mesmo tempo, a cozinha, os pagamentos, os entregadores e o estoque. Planilhas e grupos de mensagem não mostram o que está atrasado, qual pagamento foi recusado e por quê, ou quando um produto vai acabar.

## O que o Nativus faz
- **Overview em tempo real:** vendas, pedidos, pedidos em andamento e ticket médio, comparados com o período anterior, além de gráficos de vendas (dia, semana, mês e ano), de pedidos e de formas de pagamento.
- **Pedidos:** fluxo Pendente → Confirmado → Preparando → Saiu para entrega → Entregue, com busca, filtros, ordenação, paginação e detalhe com linha do tempo.
- **Pagamentos:** PIX, cartão e dinheiro, com aprovação, recusa com motivo, estorno automático e histórico de cada transação.
- **Entregas:** mapa esquemático das rotas, entregadores com status e turno, fila por etapa com cronômetro e distribuição por bairro.
- **Gestão:** clientes, restaurantes, produtos e estoque, com baixa automática, devolução no cancelamento e alerta de estoque mínimo.
- **Inteligência:** relatórios com exportação CSV, mapa de calor da demanda, jornada do pedido e conversão por método de pagamento.
- **Nativus System Health:** latência p50/p95 por API, erros, memória do processo, SQLite e barramento de eventos. São apenas medições reais, nada estimado.
- **Notificações ao vivo** por Server-Sent Events, busca global (Ctrl+K) e atalhos de teclado.

## Telas
| Overview | Entregas |
|---|---|
| ![Overview](docs/overview.jpg) | ![Entregas](docs/entregas.jpg) |
| **Pedidos** | **Pagamentos** |
| ![Pedidos](docs/pedidos.jpg) | ![Pagamentos](docs/pagamentos.jpg) |
| **Analytics** | **System Health** |
| ![Analytics](docs/analytics.jpg) | ![Monitoramento](docs/monitoramento.jpg) |

<p align="center"><img src="docs/celular.jpg" width="300" alt="Versão para celular"></p>

## Tecnologias
- **Interface:** React 19, TypeScript (strict), Tailwind CSS v4, Recharts, Framer Motion, TanStack Query, Lucide e Vite.
- **API:** Python, só com a biblioteca padrão (`http.server`), e SQLite em modo WAL, sem dependências externas.
- **Tempo real:** Server-Sent Events com barramento de eventos próprio.
- **Design system:** todas as cores, raios e sombras ficam em `web/src/styles/tokens.css`. O Tailwind e os gráficos só leem esses tokens.

## Como rodar
Requisitos: Python 3.10+ e Node 20+.

```bash
# 1. compilar a interface
cd web
npm install
npm run build
cd ..

# 2. subir o servidor (API + interface)
python server.py
```

Abra http://localhost:3400. Na primeira execução é criada uma base de demonstração com 120 dias de pedidos, que pode ser apagada em **Configurações**.

No Windows, os atalhos `Compilar.bat` e `Iniciar.bat` fazem os dois passos.

| Variável | Padrão | Para quê |
|---|---|---|
| `NATIVUS_PORT` | 3400 | porta |
| `NATIVUS_HOST` | 127.0.0.1 | use `0.0.0.0` para liberar na rede |
| `NATIVUS_DB` | `dados/nativus.db` | arquivo do banco |
| `NATIVUS_SEM_DEMO` | — | `1` = banco sem pedidos de demonstração |
| `NATIVUS_POSTGRES_URL` / `NATIVUS_RABBITMQ_URL` | — | `host:porta` para o monitoramento checar a conexão |

Para desenvolver com recarga automática, deixe o `server.py` rodando e use `npm run dev` em `web/` (porta 5173, com proxy para a API).

## Testes
```bash
python -m unittest discover tests
```
São 18 testes da API, cobrindo o fluxo do pedido com estoque, cancelamento com estorno, recusa com motivo, pedido em dinheiro, estoque insuficiente, proteção do último administrador, CSV, busca e migração de banco antigo. O GitHub Actions roda os testes no Ubuntu e no Windows (Python 3.11 e 3.13) e faz a checagem de tipos e o build da interface.

## Estrutura
```
api/            regras de negócio, consultas, banco, eventos, métricas de saúde e base demo
server.py       servidor HTTP: rotas da API, SSE e arquivos da interface
tests/          testes da API (unittest)
web/src/
  components/   ui (MetricCard, DataTable, Modal...), layout (Topbar, Dock), gráficos, pedidos, entregas
  pages/        uma página por item do menu
  lib/          cliente da API, hooks do TanStack Query, tempo real, formatação
  styles/       tokens.css (design system) e index.css
docs/           prints do README
```

## Regras de negócio
- Um pedido tem itens de um único restaurante. Criar o pedido baixa o estoque, e o sistema recusa o pedido se faltar saldo.
- Para sair para entrega, o pedido precisa ter entregador em turno e pagamento aprovado (no dinheiro, isso não é exigido).
- Quando um pedido em dinheiro é entregue, o pagamento é aprovado automaticamente.
- Ao cancelar, o estoque volta. Um pagamento aprovado vira estornado e um pagamento pendente vira recusado, com motivo.
- Recusar um pagamento pendente cancela o pedido e devolve o estoque.

## O que é simulado
- **Mapa de entregas:** é esquemático. Cada bairro tem uma posição fixa, e o entregador avança na rota conforme o tempo desde a saída. Não há GPS integrado.
- **Usuários:** não há login com senha. O usuário em uso é escolhido no menu de perfil.

## Autor
**Yan Pablo**: [GitHub](https://github.com/yanpablo-dev) · [LinkedIn](https://www.linkedin.com/in/yanpablo-dev)

## Licença
[MIT](LICENSE)
