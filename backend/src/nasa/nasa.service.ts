import { Injectable } from '@nestjs/common';

export interface NasaObservation {
  title: string;
  date: string;
  explanation: string;
  media_type: string;
  hdurl?: string;
  permalink: string;
  credit?: string;
  copyright?: string;
}

@Injectable()
export class NasaService {
  private readonly endpoint =
    'https://science.nasa.gov/wp-json/wp/v2/apod-basic';

  private readonly cacheDuration = 60 * 60 * 1000;

  private catalog: NasaObservation[] = [];
  private cachedObservation: NasaObservation | null = null;
  private pendingRequest: Promise<NasaObservation> | null = null;
  private expiresAt = 0;

  async getRandomObservation(): Promise<NasaObservation> {
    if (this.cachedObservation && Date.now() < this.expiresAt) {
      return this.cachedObservation;
    }

    if (this.pendingRequest) {
      return this.pendingRequest;
    }

    this.pendingRequest = this.selectObservation();

    try {
      const observation = await this.pendingRequest;

      this.cachedObservation = observation;
      this.expiresAt = Date.now() + this.cacheDuration;

      return observation;
    } finally {
      this.pendingRequest = null;
    }
  }

  async getCurrentObservation(): Promise<{
    observation: NasaObservation;
    expiresAt: number;
  }> {
    const observation = await this.getRandomObservation();
    return { observation, expiresAt: this.expiresAt };
  }

  private async loadCatalog(): Promise<NasaObservation[]> {
    const url = new URL(this.endpoint);

    url.searchParams.set('date_from', '140901');
    url.searchParams.set('date_to', '140930');
    url.searchParams.set('per_page', '5');

    const response = await fetch(url, {
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      throw new Error(`NASA retornou HTTP ${response.status}`);
    }

    const data = (await response.json()) as NasaObservation[];

    if (!Array.isArray(data)) {
      throw new Error('Resposta invalida da NASA.');
    }

    const images = data
      .filter(
        (item) =>
          item.media_type === 'image' &&
          item.hdurl &&
          item.title &&
          item.date &&
          item.explanation &&
          item.permalink,
      )
      .map((item) => ({
        title: item.title,
        date: item.date,
        explanation: item.explanation,
        media_type: item.media_type,
        hdurl: item.hdurl,
        permalink: item.permalink,
        credit: item.credit,
        copyright: item.copyright,
      }));

    if (images.length === 0) {
      throw new Error('Nenhuma imagem astronomica encontrada.');
    }

    return images;
  }

  private async selectObservation(): Promise<NasaObservation> {
    if (this.catalog.length === 0) {
      this.catalog = await this.loadCatalog();
    }

    const available = this.catalog.filter(
      (item) => item.date !== this.cachedObservation?.date,
    );

    if (available.length === 0) {
      throw new Error('Nenhuma nova observacao disponivel.');
    }

    const index = Math.floor(Math.random() * available.length);

    return available[index];
  }
}
