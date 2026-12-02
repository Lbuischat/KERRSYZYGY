import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface TranslationResult {
  text: string;
  to: string;
}

interface TranslationResponse {
  translations: TranslationResult[];
}

@Injectable()
export class TranslationService {
  private readonly endpoint = 'https://api.cognitive.microsofttranslator.com';

  constructor(private readonly configService: ConfigService) {}

  async translate(
    text: string,
    targetLanguage: string,
    sourceLanguage = 'en',
  ): Promise<string> {
    const key = this.configService.getOrThrow<string>('AZURE_TRANSLATOR_KEY');

    const url = new URL('/translate', this.endpoint);

    url.searchParams.set('api-version', '3.0');
    url.searchParams.set('from', sourceLanguage);
    url.searchParams.set('to', targetLanguage);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ Text: text }]),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Azure Translator retornou HTTP ${response.status}`);
    }

    const data = (await response.json()) as TranslationResponse[];

    const translation = data[0]?.translations[0]?.text;

    if (translation === undefined) {
      throw new Error('Nenhuma tradução foi retornada.');
    }

    return translation;
  }
}
