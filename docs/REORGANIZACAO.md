# KERRSYZYGY — reorganização estrutural (14/12/2026)

Referência: `Cursos-Nest-Autonomia-e-Renda-Aula-10.02-Perfis.zip`.
O professor separa `src/modules` (funcionalidades) de `src/core` (segurança, exceções e infraestrutura). A organização abaixo adota essa separação, sem copiar regras de negócio, JWT, configuração ou conexão de banco do projeto didático.

## Mudanças

- `backend/src/users` e `backend/src/saves` → `backend/src/modules/accounts` (já pertenciam ao mesmo AccountsModule).
- `backend/src/items` e `backend/src/inventory` → `backend/src/modules/inventory` (schemas e catálogos existentes preservados).
- `characters`, `nasa`, `purchases`, `quests`, `world` → `backend/src/modules/<nome>`. Compras e forja continuam com a lógica e rotas originais.
- Módulo de autenticação e DTO → `backend/src/modules/auth`; guards, decorator público e tipo de papel → `backend/src/core/security`. Configuração de ambiente de teste → `backend/src/core`.
- `backend/src/translation` → `backend/src/scripts/translation` (ferramentas de geração de catálogo; não são módulos HTTP).
- `frontend/src/app/services/backend`: sessão, acesso à API, persistência, reconciliação e política offline; `player.service.ts` em `services/game-state`.
- `services/Inventory` → `services/inventory` (minúsculas); `Buff/buff.service.ts` passa a ficar diretamente no inventário.
- `frontend/src/app/AppNotes.txt` → `docs/visual-notes.txt`, conteúdo intacto. Backup CSS mantido no local original.
- Removido somente o `package-lock.json` da raiz: não há `package.json` correspondente e o campo `packages` estava vazio. Lockfiles de backend e frontend mantidos.
- Adicionado `backend/.env.example` com valores vazios, sem credenciais; não substitui o `.env` local.

## Validação

- 500 arquivos originais; 117 movidos (incluindo notas), 218 referências de importação relativa ajustadas; 95 arquivos TypeScript tiveram alterações de texto (inclui o ajuste dos caminhos fixos no script de catálogo).
- 625 referências relativas verificadas contra o mesmo destino lógico após a movimentação; 0 quebradas, 0 não resolvidas originalmente.
- 224 arquivos TypeScript analisados sintaticamente pelo parser TypeScript 5.8.3; 0 diagnósticos de sintaxe.
- Arquivos não TypeScript preservados byte a byte, exceto a remoção do lockfile vazio. Testes originais preservados.
- Gerador de catálogo de gameplay executado em modo conferência, antes/depois, via ts-node: 1246 textos únicos, 20 textos pendentes, estimativa de 6989 caracteres; saída idêntica. Nenhuma consulta ao DeepL ou escrita de catálogo.
- Não executados: build completo do NestJS/Angular, Jest/Vitest, conexão MongoDB, integração em navegador. As dependências não estavam nos ZIPs e o registry npm não estava acessível neste ambiente. Verificação estática não equivale à compilação.

## Como testar localmente

Extraia em uma pasta separada, não por cima da original (senão sobram as pastas antigas). Copie o seu `backend/.env` local para a nova cópia, sem compartilhá-lo. O projeto usa `MONGODB_URI`, enquanto o professor usa `MONGO_DB_URI`; não troque os nomes sem ajustar a configuração. Verifique se o `.env` correto está sendo carregado e se o Atlas permite sua conexão; o erro específico de Mongoose não foi reproduzido.

Em um terminal no backend:

```powershell
npm ci
npm run build
npm test -- --runInBand
```

Em outro terminal no frontend:

```powershell
npm ci
npm run build
```

Depois de conferir o ambiente e a conexão pretendida, rode `npm run start:dev` no backend e `npm start` no frontend. Os testes de integração com banco devem usar um ambiente de teste separado; não execute os scripts de manutenção com `--apply` para validar esta refatoração.

Novo caminho do script de catálogo (modo conferência, a partir do backend):

```powershell
npx ts-node src/scripts/translation/generate-gameplay-catalog.ts
```

Não houve commit, push, merge, alteração em credenciais ou operação no banco.
