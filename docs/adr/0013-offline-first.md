# ADR 0013 — Arquitetura offline-first

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

O frontend dependia diretamente das respostas da API para mostrar e guardar dados: sem internet
(ou com o servidor no Render a "acordar"), as listas ficavam vazias e o lançamento de notas
falhava. As escolas nem sempre têm ligação estável, e o lançamento de notas não pode parar por isso.

Restrições da API atual (`SLN CAF API.yaml`):

- Os IDs são UUID, mas **`readOnly`**: o servidor ignora o ID enviado e atribui o seu.
- Não existe endpoint de alterações nem filtro `updated_since`; também não há tombstones.
- Vários dados são calculados no servidor (mini-pautas, MT, estatísticas, resultados).

## Decisão

### 1. Modo offline da aplicação (PWA)

- `app/manifest.ts` + ícones em `public/icons/pwa/`: instalável em desktop (Windows/macOS/Linux)
  e mobile, em janela própria (`display: standalone`).
- `public/sw.js` (registado por `components/shared/offline/offline-runtime.tsx`, **só em produção**):
  - na instalação guarda todas as páginas da app e os JS/CSS que cada uma referencia;
  - `/_next/static`, ícones e imagens: *cache-first*;
  - navegações: *network-first* (4 s), com a última cópia e `/offline.html` como recurso;
  - pedidos RSC do router: só rede — se falharem, o Next faz navegação normal, servida da cache;
  - a versão vem de `/sw.js?v=<NEXT_PUBLIC_BUILD_VERSION>`; cada build apaga as caches antigas.
- Arranque sem chamadas obrigatórias: sessão no `localStorage`, dados no IndexedDB, fontes
  servidas pelo próprio Next. O pedido de enriquecimento do utilizador é opcional (ignora falhas).

### 2. Base de dados local (IndexedDB com Dexie)

`lib/offline/db.ts` — uma base **por utilizador** (`sln-caf:<user id>`), para que trocar de sessão
nunca misture dados nem envie a fila de outra pessoa. Tabelas:

| Tabela | Conteúdo |
| --- | --- |
| uma por recurso (`courses`, `turmas`, `students`, `grades`, …, ver `lib/offline/resources.ts`) | registos + `_sync` (`synced`/`pending`/`failed`), `_deleted` (tombstone local), `_error` |
| `sync_queue` | outbox: `action`, `resource`, `entityId`, `payload`, `createdAt`, `status`, `attempts`, `lastError` |
| `sync_meta` | por recurso: `last_sync_at`, `lastPullAt`, `lastError` |
| `id_map` | ID local → ID do servidor |
| `http_cache` | última resposta dos GET calculados (mini-pautas, estatísticas, dashboards) |

### 3. IDs gerados no frontend

`uuid` v4 (`newId()`) em cada criação. O UUID vai no `payload` (o servidor ignora-o hoje); quando
o POST responde, `remapId` troca o ID local pelo do servidor no registo, nas operações pendentes,
em registos locais que o referenciam (ex.: nota de uma matrícula criada offline) e guarda o par
em `id_map`. Se o backend passar a aceitar o ID do cliente, o remapeamento deixa de acontecer.

### 4. UI otimista + outbox

`createResourceStore({ offline: { resource } })` torna a store offline-first:

- leituras: `liveQuery` do Dexie → a UI reage a qualquer escrita local ou pull; filtros, pesquisa
  e paginação são feitos localmente (por omissão `?campo=valor` ⇔ `item.campo == valor`);
- `create` / `update` (PATCH) / `replace` (PUT) / `remove`: gravam no IndexedDB **e** acrescentam
  à `sync_queue` na mesma transação; o ecrã atualiza de imediato;
- uma edição/eliminação de um registo cuja criação ainda não foi enviada funde-se nela (ou cancela-a);
- registos por enviar mostram o badge "Por sincronizar"; recusados, "Recusado".

As páginas (`ResourceManager`, turmas, estudantes, professores, matrículas, regras, trimestres,
exames, notas, decisões, folha de lançamento do professor) usam estes métodos em vez dos services.

### 5. Deteção de rede e envio da fila

`lib/offline/sync-engine.ts`:

- ouve `online`/`offline`, `visibilitychange` e faz uma verificação a cada 30 s; um pedido que
  falha por rede (`ApiError` com `status 0`) marca offline, um que responde marca online;
- envia a fila **por ordem cronológica** (`seq`), um item de cada vez, com Web Locks para que só
  um separador sincronize; marca `synced` (com `syncedAt`) após confirmação e guarda 3 dias de histórico;
- sem rede / 401: pára e tenta mais tarde; 5xx/408/429: *backoff* exponencial (até 5 min);
  4xx de validação: `failed`, com toast e opções "Tentar de novo" / "Descartar" no indicador do
  cabeçalho (`SyncStatusIndicator`); `DELETE` com 404 conta como sucesso.

### 6. Pull de atualizações

Após cada push, ao voltar a ligação, ao abrir um ecrã com dados com mais de 60 s e a cada 5 min:

- guarda `last_sync_at` por recurso (início do pedido − 5 min de margem para relógios desfasados);
- se o recurso suportar delta (`delta: true` em `resources.ts` ou `NEXT_PUBLIC_SYNC_DELTA=true`),
  envia `?updated_since=<last_sync_at>` e aplica só o que veio (tombstones: `deleted`,
  `is_deleted` ou `deleted_at`);
- caso contrário (situação atual da API) faz **snapshot** completo e remove localmente o que o
  servidor já não devolve;
- registos com operações pendentes nunca são sobrescritos pelo pull.

Os endpoints calculados não têm tabela: `services/data.ts` aceita uma `ResponseCache` (registada
por `lib/offline/http-cache.ts`) que guarda cada GET e o devolve quando não há rede. Depois de um
push, as stores destes endpoints recarregam-se sozinhas.

## Contrato pedido ao backend

Para o pull deixar de ser um snapshot completo:

1. `GET <recurso>/?updated_since=<ISO 8601>` devolve os registos com `updated_at > updated_since`,
   incluindo os eliminados como tombstones (`{ "id": "...", "deleted_at": "..." }`).
2. Aceitar o `id` (UUID) enviado no POST, e responder 200 com o registo existente se esse `id` já
   existir (criação idempotente — evita duplicados quando a resposta se perde a meio).
3. Depois disso, ativar `NEXT_PUBLIC_SYNC_DELTA=true` (ou `delta: true` por recurso).

## O que continua a precisar de rede

- Login, recuperação de senha e refresh do token.
- Criar professores (cria a conta com senha — a senha nunca vai para a fila local).
- Gerir utilizadores, gerar/revogar códigos de acesso, importar estudantes (ficheiro), PDFs.
- Valores calculados (MT, resultados, estatísticas) só se atualizam quando o servidor recebe as notas;
  offline mostra-se a última cópia ou, na folha do professor, as notas locais.

## Consequências

### Positivas

- A aplicação abre e funciona sem internet; o lançamento de notas nunca bloqueia.
- O ecrã não espera pela rede para mostrar nem para guardar.
- As stores mantêm a mesma API pública; hooks e componentes de leitura não mudaram.

### Negativas

- A validação do servidor chega mais tarde: um erro aparece como "Recusado" depois de gravar.
- Sem `updated_since`, cada pull descarrega o recurso inteiro (aceitável para o volume atual).
- Campos calculados pelo servidor (ex.: `student_nome`) ficam vazios num registo criado offline
  até à primeira sincronização.
- Conflitos são resolvidos por "a última escrita ganha" no servidor; não há merge por campo.
- O Service Worker só é registado em produção (`next build && next start`); em `next dev` testa-se
  a base local e a fila, mas não a abertura offline.
