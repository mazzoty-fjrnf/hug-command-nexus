# Arquitetura multicanal — canais, mesas (QR) e eventos

Esta fase é **apenas arquitetura**: schema, módulo, contratos e rota-stub.
Nenhum fluxo do usuário muda.

## Canais e origem

`pedidos.canal` (enum `canal_pedido`) e `pedidos.origem_detalhe` (texto livre)
são **independentes**:

| canal     | origem_detalhe   | exemplo                              |
| --------- | ---------------- | ------------------------------------ |
| mesa      | qrcode           | cliente abre cardápio escaneando QR  |
| mesa      | garcom           | garçom lança pedido na comanda       |
| delivery  | site             | pedido feito no cardápio público     |
| delivery  | ifood-import     | pedido importado de marketplace      |
| retirada  | site             | retirada pelo cardápio público       |
| retirada  | whatsapp         | pedido pelo WhatsApp marcado retira  |
| balcao    | pdv              | venda direta no PDV                  |

`canal` alimenta UI/relatórios. `origem_detalhe` alimenta analytics,
integrações e auditoria operacional.

Trigger `pedidos_sync_canal_modo` mantém `modo` <-> `canal` em sincronia.

## Mesa por QR Code

Tabela `public.mesas`:
- `qrcode_token` — opaco, único global, gerado por `gen_random_bytes(16)`
- `status` — `livre | ocupada | reservada | bloqueada`
- `slug` — único por tenant

RPC pública `get_mesa_by_token(_token)` é o **único** ponto de leitura sem
autenticação. Retorna apenas tenant_slug, mesa_id, mesa_numero, mesa_nome.

URL do QR: `https://app.agilizamesa.com/m/<token>` → rota
`src/routes/m.$token.tsx` resolve a mesa, salva sessão local e redireciona
para `/$slug?canal=mesa&mesa=<numero>`.

`mesas_config` continua existindo e alimentando o garçom — nada é dropado.

## Sessão local da mesa

`@/modules/mesas/store/mesa-session.ts`

```ts
{ tenantSlug, mesaId, token, openedAt, expiresAt }
```

- TTL de 12h
- `mesaSession.touch()` renova `expiresAt` em interações relevantes
  (adicionar item, abrir checkout). Não chamar a cada render.
- Sessão expirada é limpa automaticamente na próxima leitura.

## Channels realtime — versionados desde já

```
mesa:v1:<tenantId>:<mesaId>
tenant:v1:<tenantId>:pedidos
garcom:v1:<tenantId>
```

`CHANNEL_VERSION = "v1"`. Bumpar para `v2` quando o payload mudar de forma
incompatível, mantendo `v1` rodando em paralelo durante a transição.

## Contrato de eventos (v: 1)

| type             | payload                       |
| ---------------- | ----------------------------- |
| pedido.created   | `{ pedidoId, mesaId }`        |
| pedido.preparing | `{ pedidoId, mesaId }`        |
| pedido.ready     | `{ pedidoId, mesaId }`        |
| garcom.called    | `{ mesaId, motivo? }`         |
| conta.updated    | `{ mesaId, total }`           |

Todos com `v: 1`. **Nenhuma subscription ativa nesta fase** — sem socket,
sem presence, sem fila, sem Redis.

## Checkout

`CheckoutDeliverySheet` é hoje um **re-export** de
`@/components/cardapio/checkout/CheckoutRouter`. A próxima fase quebra o
router em `DeliveryForm | RetiradaForm | MesaForm | BalcaoForm` por canal.
Comportamento atual preservado byte a byte.

No canal `mesa`, o checkout **não pede endereço/CEP** — esse gate fica no
`MesaForm` quando criado.
