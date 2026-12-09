# ADR 0013 — Arquitetura offline-first

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

O frontend dependia diretamente das respostas da API para mostrar e guardar dados: sem internet
(ou com o servidor no Render a "acordar"), as listas ficavam vazias e o lançamento de notas
falhava. As escolas nem sempre têm ligação estável, e o lançamento de notas não pode parar por isso.

A API (`SLN CAF API.yaml`) funciona como motor de reconciliação:

- aceita os UUID gerados no cliente e trata cada operação de forma idempotente (`operation_id`);
- as tabelas sincronizáveis têm `updated_at` e `deleted_at` (soft delete);
- `POST /api/sync/push/` recebe um lote de operações offline numa transação;
- `GET /api/sync/pull/?since=&entities=` devolve o que mudou desde `since` e a `server_time`;
- conflitos: *last-write-wins* pelo `client_updated_at`; se o servidor tiver uma versão mais
  recente, a operação volta como conflito.

Vários dados continuam calculados no servidor (mini-pautas, MT, estatísticas, resultados).
Os professores (`/api/auth/teachers/`) não fazem parte das entidades sincronizáveis.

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
| `id_map` | ID local → ID do servidor (só para recursos fora do `/sync`, ex.: professores) |
| `http_cache` | última resposta dos GET calculados (mini-pautas, estatísticas, dashboards) |

### 3. IDs gerados no frontend

`uuid` v4 (`newId()`) em cada criação. O UUID é o `record_id` da operação no `/sync/push` e
passa a ser o ID definitivo do registo no servidor. Só os recursos que ainda usam REST
(professores) podem receber outro ID; aí `remapId` troca o ID local pelo do servidor no registo,
nas operações pendentes e nos registos que o referenciam, e guarda o par em `id_map`.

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
- envia a fila **por ordem cronológica** (`seq`) para `POST /api/sync/push/`, em lotes de até 50
  operações (`operation_id` = ID do item da fila, `record_id` = UUID do registo,
  `client_updated_at` = última alteração local, `device_id` fixo por navegador); usa Web Locks
  para que só um separador sincronize;
- `replace` (PUT local) vai como `update` com o registo completo; os professores continuam a ir
  um a um por REST, e o lote pára antes deles para manter a ordem;
- cada resultado do lote é tratado à parte (`lib/offline/sync-protocol.ts`):
  - sucesso ou duplicado: `synced`, com o registo devolvido pelo servidor;
  - conflito: fica a versão do servidor e aparece um aviso;
  - erro de validação: `failed`, com toast e opções "Tentar de novo" / "Descartar" no indicador
    do cabeçalho (`SyncStatusIndicator`);
  - sem resposta para a operação: volta a tentar com *backoff*;
- falhas do lote: sem rede / 401 pára e tenta mais tarde; 5xx/408/429 *backoff* exponencial
  (até 5 min); 4xx no lote inteiro reenvia operação a operação para isolar a recusada;
  404/405 (endpoint indisponível) volta ao envio REST um a um.

### 6. Pull de atualizações

Após cada push, ao voltar a ligação, ao abrir um ecrã com dados com mais de 60 s e a cada 5 min:

- a primeira vez, cada recurso faz um **snapshot** pelo endpoint REST paginado (traz os campos
  de leitura dos serializers, ex.: `student_nome`) e guarda `last_sync_at`;
- daí em diante, os recursos com o mesmo `last_sync_at` são pedidos juntos em
  `GET /api/sync/pull/?since=<last_sync_at>&entities=<lista>`; os registos com `deleted_at`
  são apagados localmente e os restantes fundem-se com a cópia local;
- o `last_sync_at` passa a ser a `server_time` devolvida (sem depender do relógio do cliente);
- se o `/sync/pull` responder 404/405, volta ao snapshot REST;
- registos com operações pendentes nunca são sobrescritos pelo pull.

Os endpoints calculados não têm tabela: `services/data.ts` aceita uma `ResponseCache` (registada
por `lib/offline/http-cache.ts`) que guarda cada GET e o devolve quando não há rede. Depois de um
push, as stores destes endpoints recarregam-se sozinhas.

## Formato esperado das respostas do `/sync`

O YAML não descreve o conteúdo de `results` nem de `changes`, por isso o parser aceita variações:

- `results[]`: identifica a operação por `operation_id` (ou pela ordem); o estado vem de
  `status`/`result`/`outcome` (`applied`, `duplicate`, `conflict`, `error`, …) ou de
  `success: true/false`; o registo do servidor, se existir, em `record`/`data`; a mensagem de erro
  em `error`/`errors`/`detail`/`message`;
- `changes`: chave = entidade (`grade`, `student`, …); valor = lista de registos (os que têm
  `deleted_at` são eliminações) ou objeto com listas `created`/`updated`/`deleted`.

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
- Campos calculados pelo servidor (ex.: `student_nome`) ficam vazios num registo criado offline
  até à primeira sincronização.
- Conflitos são resolvidos por "a última escrita ganha" no servidor; não há merge por campo, e a
  alteração local que perde o conflito é descartada (com aviso).
- O Service Worker só é registado em produção (`next build && next start`); em `next dev` testa-se
  a base local e a fila, mas não a abertura offline.
