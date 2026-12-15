import { existsSync, readFileSync, writeFileSync, renameSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as ts from 'typescript';

const languages = ['en', 'pt', 'es', 'fr', 'de', 'ja', 'ko', 'zh-Hans', 'it', 'ru'];
const root = resolve(process.cwd(), '../frontend/src/app');
const output = resolve(root, 'services/language/gameplay.generated.ts');
const header = '// Gerado pelo script de tradução. Não editar manualmente.\nexport const gameplayTranslations: Record<string, Record<string, string>> = ';
const catalog: Record<string, Record<string, string>> = Object.create(null);
// Recupera apenas traduções ausentes de um salvamento interrompido.
const temp = output + '.tmp';
function readCatalog(file: string): Record<string, Record<string, string>> {
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trimEnd();
  if (!raw.startsWith(header) || !raw.endsWith(';')) {
    throw new Error('Formato inválido do catálogo: ' + file + '. Nenhum arquivo foi alterado.');
  }
  const parsed = JSON.parse(raw.slice(header.length, -1));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      Object.values(parsed).some(row => !row || typeof row !== 'object' || Array.isArray(row) ||
        Object.entries(row).some(([lang, value]) => !languages.includes(lang) || typeof value !== 'string'))) {
    throw new Error('Conteúdo inválido do catálogo: ' + file + '. Nenhum arquivo foi alterado.');
  }
  return parsed;
}
if (existsSync(output)) Object.assign(catalog, readCatalog(output));
const interruptedSave = existsSync(temp);
if (interruptedSave) {
  const pending = readCatalog(temp);
  let recovered = 0;
  for (const [text, row] of Object.entries(pending)) {
    const current = catalog[text] ?? (catalog[text] = {});
    for (const [lang, value] of Object.entries(row)) {
      if (value && !Object.prototype.hasOwnProperty.call(current, lang)) {
        current[lang] = value;
        recovered++;
      }
    }
  }
  console.log(`Traduções recuperáveis do arquivo temporário: ${recovered} (serão salvas com --write).`);
}

// O Windows pode bloquear temporariamente o arquivo durante a leitura por outro processo.
// Mantém o arquivo temporário intacto se todas as tentativas de renomeação falharem.
async function saveCatalog(): Promise<void> {
  const content = header + JSON.stringify(catalog, null, 2) + ';\n';
  // Se o arquivo temporário já contém o resultado completo, não é necessário regravá-lo.
  if (!existsSync(temp) || readFileSync(temp, 'utf8') !== content) {
    writeFileSync(temp, content, 'utf8');
  }
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(temp, output);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(code ?? '') || attempt >= 20) throw error;
      console.warn(`Catálogo ocupado (${code}). Nova tentativa ${attempt + 1}/20...`);
      await new Promise<void>(resolve => setTimeout(resolve, 500));
    }
  }
}
const texts = new Map<string, string | undefined>();
function add(value: string, source?: string) {
  if (!value.trim() || !/\p{L}/u.test(value)) return;
  if (/^(?:LMB|RMB|MMB|WASD|[A-Z]|F[0-9]{1,2}|ESC|SHIFT|CTRL|ALT)$/.test(value.trim())) return;
  if (!texts.has(value) || (!texts.get(value) && source)) texts.set(value, source);
}
function literal(node: ts.Node | undefined): string | undefined {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined;
}
function propertyName(node: ts.PropertyName): string | undefined {
  return ts.isIdentifier(node) || ts.isStringLiteral(node) ? node.text : undefined;
}
function collectLiteral(node: ts.Node, source?: string) {
  const value = literal(node);
  if (value !== undefined) add(value, source);
  else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(el => collectLiteral(el, source));
  else if (ts.isConditionalExpression(node)) {
    collectLiteral(node.whenTrue, source); collectLiteral(node.whenFalse, source);
  }
}
function readSource(path: string) {
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
}
// A lista descreve tipos de conteúdo, não itens individuais. Novas entradas são encontradas automaticamente.
const shopFiles = ['shop.ts', 'consumables.ts', 'shop-expansion.ts'];
for (const file of shopFiles) {
  const path = resolve(root, 'features/game/shop', file);
  const source = readSource(path);
  const adapter = require(resolve(root, 'features/game/shop/shop-inventory.adapter.ts')) as {
    toInventoryItem(product: Record<string, string>): { name: string; description: string };
  };
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      const fields: Record<string, string> = Object.create(null);
      for (const p of node.properties) {
        if (ts.isPropertyAssignment(p)) {
          const key = propertyName(p.name), value = literal(p.initializer);
          if (key && value !== undefined) fields[key] = value;
        }
      }
      if (fields.id && fields.nome && fields.descricao && fields.categoria) {
        add(fields.nome, 'en');
        add(fields.descricao, file === 'shop-expansion.ts' ? 'pt' : 'en');
        // O jogo substitui certas descrições pelo efeito real do item.
        const actual = adapter.toInventoryItem(fields);
        add(actual.description, actual.description === fields.descricao ? (file === 'shop-expansion.ts' ? 'pt' : 'en') : 'pt');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const villageFiles = ['village-npcs.ts', 'village-buildings.ts', 'village-runtime.ts', 'guild-runtime.ts', 'forge-runtime.ts', 'farm-runtime.ts'];
for (const file of villageFiles) {
  const source = readSource(resolve(root, 'features/game/village', file));
  function visit(node: ts.Node) {
    if (ts.isPropertyAssignment(node)) {
      const key = propertyName(node.name);
      if (key && ['lines', 'role', 'label', 'name', 'description', 'title', 'body'].includes(key)) {
        // Nomes próprios dos moradores externos não são traduzidos.
        if (!(file === 'village-npcs.ts' && key === 'name')) collectLiteral(node.initializer, 'pt');
      }
    }
    if (file === 'farm-runtime.ts' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'ANIMALS' && node.initializer) {
      // As espécies/descrições estão na segunda coluna; os nomes astronômicos são preservados.
      const tuple = ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer;
      if (ts.isArrayLiteralExpression(tuple)) for (const row of tuple.elements) {
        if (ts.isArrayLiteralExpression(row) && row.elements[1]) collectLiteral(row.elements[1], 'pt');
      }
    }
    if (ts.isCallExpression(node)) {
      const fn = node.expression.getText(source);
      if (file === 'farm-runtime.ts' && fn === 'this.say' && node.arguments[0]) collectLiteral(node.arguments[0], 'pt');
      if (fn === 'at' && node.arguments[2]) collectLiteral(node.arguments[2], 'pt');
      if (['item', 'dish', 'material'].includes(fn)) {
        if (node.arguments[1]) collectLiteral(node.arguments[1], 'pt');
        if (fn !== 'material' && node.arguments[2]) collectLiteral(node.arguments[2], 'pt');
      }
      if (fn === 'this.tr' && node.arguments[0]) collectLiteral(node.arguments[0], 'pt');
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
// Efeitos da fazenda são gerados a partir dos valores reais dos produtos.
// Novos alimentos são incluídos automaticamente sem registrar cada descrição.
const farm = require(resolve(root, 'features/game/village/farm-runtime.ts')) as {
  FARM_PRODUCTS: readonly {key:string;name:string;price:number;hp:number;stamina:number}[];
  foodItem(product: {key:string;name:string;price:number;hp:number;stamina:number}): { name: string; description: string };
};
for (const product of farm.FARM_PRODUCTS) {
  const item = farm.foodItem(product);
  add(item.name, 'pt'); add(item.description, 'en');
}
// Catálogo do banco: inclui os nomes e descrições que podem chegar ao inventário.
for (const path of [resolve(process.cwd(), 'src/modules/inventory/item-catalog.ts'), resolve(root, 'services/inventory/inventory.service.ts')]) {
  const source = readSource(path);
  function visit(node: ts.Node) {
    if (ts.isPropertyAssignment(node)) {
      const key = propertyName(node.name);
      if (key === 'name' || key === 'description') collectLiteral(node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const gear = require(resolve(root, 'features/game/hud/inventory/inventory-item.model.ts')) as {
  GEAR: Record<string, unknown>; GEAR_LABELS: Record<string, string>;
  makeGearItem(id: string): { name: string; description: string };
};
for (const id of Object.keys(gear.GEAR)) {
  const item = gear.makeGearItem(id); add(item.name, 'pt'); add(item.description, 'pt');
}
Object.values(gear.GEAR_LABELS).forEach(text => add(text, 'pt'));

// Catálogos estruturados: novas entradas de personagens e missões entram automaticamente.
const characters = require(resolve(root, 'features/game/player-info/character-catalog.ts')) as {
  CHARACTERS: Array<Record<string, any>>;
  characterPassiveDescription(character: any): string;
};
for (const character of characters.CHARACTERS) {
  for (const key of ['classe', 'frase', 'descricao', 'estilo', 'tema', 'personalidade', 'movimento', 'weapon']) {
    if (typeof character[key] === 'string') add(character[key], 'pt');
  }
  add(character.passive.name, 'pt');
  add(characters.characterPassiveDescription(character), 'pt');
}
// Extrai as propriedades de apresentação e mensagens dos sistemas integrados.
const additional = [
  ['features/game/player-info/player-info.ts', 'pt'],
  ['features/auth/login/login.ts', 'pt'],
  ['features/game/tutorial/tutorial.ts', 'en'],
  ['features/game/hud/quickbar/quickbar.ts', 'en'],
  ['features/game/enemy/enemy.ts', 'pt'],
  ['features/game/settings/settings.ts', 'en'],
  ['features/tasks/task-panel/task-panel.ts', 'en'],
  ['features/tasks/new-quest/new-quest.ts', 'en'],
  ['services/tasks/task.service.ts', 'en'],
] as const;
for (const [file, sourceLang] of additional) {
  const source = readSource(resolve(root, file));
  function visit(node: ts.Node) {
    if (ts.isPropertyAssignment(node) && ['label','name','details','title','value'].includes(propertyName(node.name) ?? '')) {
      let parent: ts.Node | undefined = node.parent;
      while (parent && !ts.isGetAccessorDeclaration(parent) && !ts.isPropertyDeclaration(parent)) parent = parent.parent;
      const language = parent && (ts.isGetAccessorDeclaration(parent)||ts.isPropertyDeclaration(parent)) && ['milestones','restDayOptions'].includes(parent.name.getText(source)) ? 'en' : sourceLang;
      collectLiteral(node.initializer, language);
    }
    if (ts.isGetAccessorDeclaration(node) && node.name.getText(source) === 'enemyName') {
      function names(n: ts.Node) { if (ts.isStringLiteralLike(n)) add(n.text, 'pt'); ts.forEachChild(n, names); }
      names(node);
    }
    if (ts.isMethodDeclaration(node) && node.name.getText(source) === 'difficultyLabel') {
      function labels(n: ts.Node) { if (ts.isReturnStatement(n) && n.expression) collectLiteral(n.expression, 'pt'); ts.forEachChild(n, labels); }
      labels(node);
    }
    if (ts.isCallExpression(node) && ['this.showSuccess','this.translate','gameplayText','this.message'].includes(node.expression.getText(source)) && node.arguments[0]) collectLiteral(node.arguments[0], sourceLang);
    if (ts.isMethodDeclaration(node) && node.name.getText(source) === 'dateStatus') {
      function labels(n: ts.Node) { if (ts.isReturnStatement(n) && n.expression) collectLiteral(n.expression, 'en'); ts.forEachChild(n, labels); }
      labels(node);
    }
    if (ts.isBinaryExpression(node) && node.left.getText(source) === 'this.saveMessage') collectLiteral(node.right, sourceLang);
    ts.forEachChild(node, visit);
  }
  visit(source);
}
// Os registros da guilda usam o mesmo catálogo, sem traduzir o texto do jogador.
const questWorld = readSource(resolve(root,'features/game/game-world/game-world.ts'));
function collectMilestones(node:ts.Node) {
  if(ts.isBinaryExpression(node)&&node.left.getText(questWorld)==='this.village.guild.personalMilestones') {
    function labels(n:ts.Node){if(ts.isPropertyAssignment(n)&&propertyName(n.name)==='label')collectLiteral(n.initializer,'pt');ts.forEachChild(n,labels);}
    labels(node.right);
  }
  ts.forEachChild(node,collectMilestones);
}
collectMilestones(questWorld);
// Textos literais que usam o pipe em qualquer template, sem registrar chaves individuais.
function scanTemplates(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = resolve(dir, entry.name);
    if (entry.isDirectory()) { scanTemplates(file); continue; }
    if (!entry.name.endsWith('.html')) continue;
    const html = readFileSync(file, 'utf8').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    for (const match of html.matchAll(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*\|\s*gameText\b/g)) {
      const expression = ts.createSourceFile('literal.ts', match[1], ts.ScriptTarget.Latest, true);
      const statement = expression.statements[0];
      if (statement && ts.isExpressionStatement(statement)) collectLiteral(statement.expression);
    }
    // Expressões dinâmicas com alternativas fixas (ex.: dificuldade/qualidade).
    for (const match of html.matchAll(/\{\{\s*\(([^{}]*?)\)\s*\|\s*gameText\s*\}\}/g)) {
      const expression = ts.createSourceFile('expr.ts', match[1], ts.ScriptTarget.Latest, true);
      // Só extrai valores exibidos; condições internas não devem virar traduções.
      const statement = expression.statements[0];
      if (statement && ts.isExpressionStatement(statement)) {
        function results(n: ts.Node) {
          if (ts.isConditionalExpression(n)) { results(n.whenTrue); results(n.whenFalse); }
          else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.BarBarToken) results(n.right);
          else if (ts.isStringLiteralLike(n)) add(n.text);
        }
        results(statement.expression);
      }
    }
  }
}
scanTemplates(resolve(root, 'features'));
// Nomes próprios vêm do catálogo, sem lista manual ou cobrança do tradutor.
for (const character of characters.CHARACTERS) texts.delete(character.nome);
const protectedNames = characters.CHARACTERS.map(character => String(character.nome));
const namePattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${protectedNames.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
// Revisa só textos que mencionam personagens e perderam a grafia original.
for (const [text] of texts) {
  const names = text.match(namePattern) ?? [];
  if (!names.length || !catalog[text]) continue;
  for (const [lang, translated] of Object.entries(catalog[text])) {
    if (names.some(name => translated.split(name).length < text.split(name).length)) delete catalog[text][lang];
  }
}

for (const text of ['EASY','MEDIUM','HARD','NORMAL','FOCUS','LOW','HIGH','URGENT']) add(text, 'en');

async function main() {
  const missing = [...texts].filter(([text, source]) => languages.some(lang => lang !== source && !catalog[text]?.[lang]));
  const chars = missing.reduce((total, [text, source]) => total + text.length * languages.filter(lang => lang !== source && !catalog[text]?.[lang]).length, 0);
  console.log(`Textos únicos encontrados: ${texts.size}`);
  console.log(`Textos com traduções pendentes: ${missing.length}`);
  console.log(`Caracteres a traduzir (estimativa): ${chars}`);
  if (!process.argv.includes('--write') && !process.argv.includes('--test')) {
    console.log('Modo conferência: nenhuma consulta ao DeepL, nenhum arquivo alterado.');
    return;
  }
  const { ConfigService } = require('@nestjs/config') as typeof import('@nestjs/config');
  const { TranslationService } = require('./translation.service') as typeof import('./translation.service');
  const service = new TranslationService(new ConfigService());
  if (process.argv.includes('--test')) {
    const usage = await service.usage();
    console.log(`DeepL conectado! Uso: ${usage.character_count}/${usage.character_limit} caracteres.`);
    const text = await service.translate('Welcome to Aster!', 'ja', 'en');
    console.log(`Teste de tradução: ${text}`);
    return;
  }
  if (interruptedSave) await saveCatalog();
  if (!missing.length) {
    console.log('Nenhuma tradução pendente.');
    return;
  }
  const usage = await service.usage();
  if (chars > usage.character_limit - usage.character_count) {
    throw new Error('A franquia restante é menor que a estimativa. Nenhuma tradução solicitada.');
  }
  // Agrupa por idioma de origem e traduções ausentes. Limita o tamanho de cada lote.
  const groups = new Map<string, { source?: string; targets: string[]; values: string[] }>();
  for (const [text, source] of texts) {
    const row = catalog[text] ?? (catalog[text] = {});
    if (source) row[source] = text;
    const targets = languages.filter(lang => !row[lang]);
    if (!targets.length) continue;
    const key = JSON.stringify([source, targets]);
    if (!groups.has(key)) groups.set(key, { source, targets, values: [] });
    groups.get(key)!.values.push(text);
  }
  for (const group of groups.values()) {
    let batch: string[] = [], size = 0;
    const flush = async () => {
      if (!batch.length) return;
      for (const target of group.targets) {
        const rows = await service.translateBatch(batch, [target], group.source, protectedNames);
        batch.forEach((text, index) => Object.assign(catalog[text], rows[index]));
        await saveCatalog();
        console.log(`Lote salvo: ${batch.length} textos (${target}).`);
      }
      batch = []; size = 0;
    };
    for (const text of group.values) {
      if (batch.length && (size + text.length > 2000 || batch.length >= 20)) await flush();
      batch.push(text); size += text.length;
    }
    await flush();
  }
  await saveCatalog();
  console.log('Catálogo atualizado. Revise as traduções automáticas antes de publicar.');
}
void main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Falha na geração.');
  process.exitCode = 1;
});
