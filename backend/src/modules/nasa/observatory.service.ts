import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Save, SaveDocument } from '../accounts/save.schema';
import { NasaObservation, NasaService } from './nasa.service';

const PRICE = 50; // Existing in-game Sirius price, never real money.
export function observationImage(data: NasaObservation): string | undefined {
  // Preserve the original prototype's conservative image allowlist.
  const credit = (data.credit || data.copyright || '').replace(/<[^>]*>/g, ' ');
  const rights = (data.copyright || '').replace(/<[^>]*>/g, ' ');
  if (!data.hdurl || /copyright/i.test(`${credit} ${rights}`) || rights.trim())
    return;
  let url: URL;
  try {
    url = new URL(data.hdurl);
  } catch {
    return;
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !(url.hostname === 'nasa.gov' || url.hostname.endsWith('.nasa.gov'))
  )
    return;
  if (
    data.date === '2014-09-26' &&
    data.title === 'MAVEN at Mars' &&
    /NASA/i.test(credit) &&
    /Colorado/i.test(credit) &&
    /iuvsMaven_annotated\.png$/i.test(url.pathname)
  )
    return url.href;
  if (
    data.date === '2014-09-29' &&
    data.title === 'Unusual Rocks near Pahrump Hills on Mars' &&
    /NASA/i.test(credit) &&
    /JPL/i.test(credit) &&
    /MSSS/i.test(credit)
  )
    return url.href;
}
export function parseObservationUnlock(body: unknown): {
  observationId: string;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new BadRequestException('Invalid observation request.');
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 1 ||
    typeof data.observationId !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}:\d{13}$/.test(data.observationId)
  )
    throw new BadRequestException('Invalid observation ID.');
  return { observationId: data.observationId };
}
@Injectable()
export class ObservatoryService {
  constructor(
    private readonly nasa: NasaService,
    @InjectModel(Save.name) private readonly saves: Model<SaveDocument>,
  ) {}
  private account(userId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId))
      throw new BadRequestException('Invalid account.');
    return { user_id: new Types.ObjectId(userId), slot: 'main' };
  }
  private async current() {
    const { observation, expiresAt } = await this.nasa
      .getCurrentObservation()
      .catch(() => {
        throw new ServiceUnavailableException(
          'Astronomical observation temporarily unavailable.',
        );
      });
    if (
      !Number.isSafeInteger(expiresAt) ||
      expiresAt <= Date.now() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(observation.date)
    )
      throw new ServiceUnavailableException('Observation unavailable.');
    return {
      observation,
      expiresAt,
      observationId: `${observation.date}:${expiresAt}`,
      imageUrl: observationImage(observation),
    };
  }
  private async read(userId: string) {
    const save = await this.saves
      .findOne(this.account(userId))
      .select('credits astronomical_observation_id')
      .lean()
      .exec();
    if (!save) throw new NotFoundException('Save not found.');
    if (
      !Number.isSafeInteger(save.credits) ||
      save.credits < 0 ||
      save.credits > 2147483647
    )
      throw new ServiceUnavailableException('Invalid balance.');
    return save;
  }
  private state(
    current: Awaited<ReturnType<ObservatoryService['current']>>,
    save: { credits: number; astronomical_observation_id?: string },
  ) {
    const unlocked =
      !current.imageUrl ||
      save.astronomical_observation_id === current.observationId;
    return {
      balance: save.credits,
      observationId: current.observationId,
      expiresAt: current.expiresAt,
      freePreview: !current.imageUrl,
      unlocked,
      price: current.imageUrl ? PRICE : 0,
    };
  }
  async getStatus(userId: string) {
    const save = await this.read(userId);
    return this.state(await this.current(), save);
  }
  async unlock(userId: string, body: unknown) {
    const { observationId } = parseObservationUnlock(body);
    const account = this.account(userId);
    const current = await this.current();
    if (observationId !== current.observationId)
      throw new ConflictException('Observation changed. Refresh first.');
    const before = await this.read(userId);
    if (
      !current.imageUrl ||
      before.astronomical_observation_id === observationId
    )
      return this.state(current, before);
    if (Date.now() >= current.expiresAt)
      throw new ConflictException('Observation expired.');
    // Single-document atomic debit + entitlement. A repeated request cannot debit twice.
    const after = await this.saves
      .findOneAndUpdate(
        {
          ...account,
          credits: { $gte: PRICE, $lte: 2147483647 },
          astronomical_observation_id: { $ne: observationId },
          $or: [
            { astronomical_observation_expires_at: { $exists: false } },
            { astronomical_observation_expires_at: { $lt: current.expiresAt } },
          ],
        },
        {
          $inc: { credits: -PRICE },
          $set: {
            astronomical_observation_id: observationId,
            astronomical_observation_expires_at: current.expiresAt,
          },
        },
        { new: true, runValidators: true },
      )
      .select('credits astronomical_observation_id')
      .lean()
      .exec();
    if (after) return this.state(current, after);
    const latest = await this.read(userId);
    if (latest.astronomical_observation_id === observationId)
      return this.state(current, latest);
    throw new ConflictException('Insufficient credits or observation changed.');
  }
}
