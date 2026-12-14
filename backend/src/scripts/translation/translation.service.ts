import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface DeepLResponse {
  translations: Array<{ text: string }>;
}

const targetCodes: Record<string, string> = {
  en: 'EN-US', pt: 'PT-BR', es: 'ES', fr: 'FR', de: 'DE',
  ja: 'JA', ko: 'KO', 'zh-Hans': 'ZH-HANS', it: 'IT', ru: 'RU',
};

@Injectable()
export class TranslationService {
  constructor(private readonly configService: ConfigService) {}

  private credentials() {
    const key = this.configService.getOrThrow<string>('DEEPL_API_KEY').trim();
    if (!key) throw new Error('DEEPL_API_KEY está vazia.');
    // Usa o padrão oficial de seleção de endpoint pela chave.
    const endpoint = key.endsWith(':fx')
      ? 'https://api-free.deepl.com'
      : 'https://api.deepl.com';
    return { key, endpoint };
  }

  private async request(path: string, body?: object): Promise<unknown> {
    const { key, endpoint } = this.credentials();
    const response = await fetch(endpoint + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `DeepL-Auth-Key ${key}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      const detail = response.status === 403 ? 'Confira a chave e o plano.'
        : response.status === 456 ? 'Franquia de tradução esgotada.'
        : response.status === 429 ? 'Limite de requisições; tente novamente mais tarde.'
        : 'Confira a configuração ou tente novamente.';
      throw new Error(`DeepL retornou HTTP ${response.status}. ${detail}`);
    }
    return response.json();
  }

  // Consulta a franquia sem traduzir conteúdo e sem exibir a chave.
  async usage(): Promise<{ character_count: number; character_limit: number }> {
    const result = await this.request('/v2/usage') as { character_count: number; character_limit: number };
    if (!Number.isFinite(result.character_count) || !Number.isFinite(result.character_limit)) {
      throw new Error('Resposta de uso do DeepL inesperada.');
    }
    return result;
  }

  async translate(text: string, targetLanguage: string, sourceLanguage = 'en'): Promise<string> {
    const [row] = await this.translateBatch([text], [targetLanguage], sourceLanguage);
    return row[targetLanguage];
  }

  // Mantém o contrato anterior: cada texto recebe um mapa de idiomas.
  async translateBatch(texts: readonly string[], targets: readonly string[], source?: string, protectedNames: readonly string[] = []): Promise<Array<Record<string, string>>> {
    if (!texts.length || !targets.length) return [];
    if (texts.length > 50) throw new Error('O DeepL aceita até 50 textos por lote.');
    const rows: Array<Record<string, string>> = texts.map(() => ({}));
    const names = protectedNames.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = names.length ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${names.join('|')})(?![\\p{L}\\p{N}_])`, 'gu') : null;
    const useXml = !!pattern && texts.some(text => (text.match(pattern) ?? []).length > 0);
    const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const decodeXml = (text: string) => text.replace(/&(?:amp|lt|gt|quot|apos);/g, value => ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[value] ?? value));
    const requestTexts = useXml && pattern ? texts.map(text => {
      let cursor = 0, result = '';
      for (const match of text.matchAll(pattern)) {
        const at = match.index!;
        result += escapeXml(text.slice(cursor, at)) + '<keep>' + escapeXml(match[0]) + '</keep>';
        cursor = at + match[0].length;
      }
      return '<text>' + result + escapeXml(text.slice(cursor)) + '</text>';
    }) : texts;
    const sourceCode = source === 'zh-Hans' ? 'ZH' : source?.toUpperCase();
    for (const target of targets) {
      const targetCode = targetCodes[target];
      if (!targetCode) throw new Error(`Idioma não suportado: ${target}`);
      if (target === source) {
        texts.forEach((text, index) => { rows[index][target] = text; });
        continue;
      }
      const body = {
        text: requestTexts,
        ...(useXml ? { tag_handling: 'xml', ignore_tags: ['keep'] } : {}),
        target_lang: targetCode,
        ...(sourceCode ? { source_lang: sourceCode } : {}),
      };
      const data = await this.request('/v2/translate', body) as DeepLResponse;
      if (!Array.isArray(data.translations) || data.translations.length !== texts.length ||
          data.translations.some(t => typeof t?.text !== 'string' || !t.text.trim())) {
        throw new Error('Resposta de tradução incompleta.');
      }
      data.translations.forEach((entry, index) => {
        if (!useXml) { rows[index][target] = entry.text; return; }
        const originalNames = [...(texts[index].match(pattern!) ?? [])].sort();
        const resultNames = [...entry.text.matchAll(/<keep>(.*?)<\/keep>/gs)].map(m => decodeXml(m[1])).sort();
        if (JSON.stringify(originalNames) !== JSON.stringify(resultNames) || !/^<text>[\s\S]*<\/text>$/.test(entry.text.trim())) {
          throw new Error('DeepL não preservou os nomes protegidos; lote não salvo.');
        }
        rows[index][target] = decodeXml(entry.text.trim().replace(/^<text>|<\/text>$|<\/?keep>/g, ''));
      });
    }
    return rows;
  }
}
