import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ConfigService } from '@nestjs/config';
import * as ts from 'typescript';
import { TranslationService } from './translation.service';

type StringTree = { [key: string]: string | StringTree };

const targetLanguages = ['ja', 'ko', 'zh-Hans', 'it', 'ru'] as const;

function readTree(node: ts.ObjectLiteralExpression): StringTree {
  const result: StringTree = {};
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) {
      throw new Error('O catalogo precisa conter propriedades explicitas.');
    }
    const name = property.name;
    if (!ts.isIdentifier(name) && !ts.isStringLiteral(name)) {
      throw new Error('Chave de traducao nao suportada.');
    }
    const value = property.initializer;
    if (ts.isStringLiteralLike(value)) {
      result[name.text] = value.text;
    } else if (ts.isObjectLiteralExpression(value)) {
      result[name.text] = readTree(value);
    } else {
      throw new Error(`Valor de traducao nao suportado: ${name.text}`);
    }
  }
  return result;
}

function readEnglishCatalog(path: string): StringTree {
  const file = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );

  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        !ts.isIdentifier(declaration.name) ||
        !['translations', 'baseTranslations'].includes(declaration.name.text) ||
        !declaration.initializer ||
        !ts.isObjectLiteralExpression(declaration.initializer)
      ) {
        continue;
      }

      const english = declaration.initializer.properties.find(
        (property): property is ts.PropertyAssignment =>
          ts.isPropertyAssignment(property) &&
          (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
          property.name.text === 'en',
      );
      if (english && ts.isObjectLiteralExpression(english.initializer)) {
        return readTree(english.initializer);
      }
    }
  }
  throw new Error('Catalogo original en nao encontrado.');
}

function collectStrings(tree: StringTree, strings: Set<string>): void {
  for (const value of Object.values(tree)) {
    if (typeof value === 'string') strings.add(value);
    else collectStrings(value, strings);
  }
}

function replaceStrings(
  tree: StringTree,
  translated: Map<string, string>,
): StringTree {
  const result: StringTree = {};
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') {
      const text = translated.get(value);
      if (text === undefined) throw new Error('Traducao ausente.');
      result[key] = text;
    } else {
      result[key] = replaceStrings(value, translated);
    }
  }
  return result;
}

async function main(): Promise<void> {
  const directory = resolve(
    process.cwd(),
    '../frontend/src/app/services/language',
  );
  const output = resolve(directory, 'translations.generated.ts');
  if (existsSync(output)) {
    throw new Error('Arquivo gerado ja existe. Nenhum arquivo foi sobrescrito.');
  }

  const source = readEnglishCatalog(resolve(directory, 'translations.ts'));
  // Os nomes do menu original usam endonimos. Enviamos os nomes em ingles
  // apenas para gerar seus equivalentes nos cinco novos idiomas.
  source.language = {
    english: 'English',
    portuguese: 'Portuguese',
    spanish: 'Spanish',
    french: 'French',
    german: 'German',
  };

  const unique = new Set<string>();
  collectStrings(source, unique);
  const texts = [...unique];
  const service = new TranslationService(new ConfigService());
  const dictionaries: Record<string, StringTree> = {};

  for (const language of targetLanguages) {
    const translated = new Map<string, string>();
    // Reutiliza o servico existente, com no maximo cinco consultas simultaneas.
    for (let i = 0; i < texts.length; i += 5) {
      const batch = texts.slice(i, i + 5);
      const results = await Promise.all(
        batch.map(async (text) => ({
          original: text,
          translated: await service.translate(text, language, 'en'),
        })),
      );
      for (const result of results) {
        translated.set(result.original, result.translated);
      }
    }
    dictionaries[language] = replaceStrings(source, translated);
    console.log(`${language}: ${texts.length} textos unicos traduzidos.`);
  }

  const content =
    '// Gerado pelo Azure Translator. Revisar antes de publicar.\n' +
    "import type { GeneratedLanguage } from './language.types';\n" +
    "import type { TranslationDictionary } from './translations';\n\n" +
    'export const generatedTranslations = ' +
    JSON.stringify(dictionaries, null, 2) +
    ' satisfies Record<GeneratedLanguage, TranslationDictionary>;\n';

  // So cria o arquivo depois que todos os idiomas forem traduzidos.
  writeFileSync(output, content, { encoding: 'utf8', flag: 'wx' });
  console.log('Catalogo de traducoes criado com sucesso.');
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    // Nao exibe detalhes da requisicao nem a chave.
    console.error(error instanceof Error ? error.message : 'Falha na geracao.');
    process.exitCode = 1;
  });
}
