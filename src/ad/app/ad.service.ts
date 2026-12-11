import { Injectable } from '@nestjs/common';
import { AdLastHistoryService } from './ad-last-history.service';
import { AdHistoryService } from './ad-history.service';
import { EAdEventType } from '../domain/ad.enum';
import { ONE_HOUR } from 'src/lib/util';

@Injectable()
export class AdService {
  constructor(
    private readonly adHistoryService: AdHistoryService,
    private readonly adLastHistoryService: AdLastHistoryService,
  ) {}

  async needShowAd(userId: number) {
    const already = await this.adLastHistoryService.findOne({ userId });
    if (!already) return true;

    const diff = new Date().getTime() - already.lastViewedAt.getTime();
    if (diff > ONE_HOUR) return true; // 마지막 paid 이후 1시간 경과 시

    return false;
  }

  async createAdHistory(
    userId: number,
    eventType: EAdEventType,
    extra: {
      payload?: unknown;
      adFormat?: unknown;
      placement?: unknown;
    } = {},
  ) {
    const payload = toPayloadText(extra.payload);
    const revenue =
      eventType === EAdEventType.PAID ? parsePaidRevenue(payload) : null;

    await this.adHistoryService.create({
      userId,
      eventType,
      payload,
      revenueMicros: revenue?.revenueMicros ?? null,
      currency: revenue?.currency ?? null,
      revenuePrecision: revenue?.precision ?? null,
      adFormat: toShortText(extra.adFormat, 30),
      placement: toShortText(extra.placement, 50),
    });

    if (eventType === EAdEventType.PAID) {
      const already = await this.adLastHistoryService.findOne({ userId });
      if (already)
        await this.adLastHistoryService.update(
          { id: already.id },
          {
            lastViewedAt: new Date(),
          },
        );
      else
        await this.adLastHistoryService.create({
          userId,
          lastViewedAt: new Date(),
        });
    }
  }
}

/** 앱은 payload 를 JSON 문자열로 보낸다. 객체로 와도 문자열로 맞춰 둔다. */
function toPayloadText(payload: unknown): string | null {
  if (payload === undefined || payload === null || payload === '') return null;
  if (typeof payload === 'string') return payload.slice(0, 60000);
  try {
    return JSON.stringify(payload).slice(0, 60000);
  } catch {
    return null;
  }
}

function toShortText(value: unknown, max: number): string | null {
  if (typeof value !== 'string' || !value) return null;
  return value.slice(0, max);
}

/**
 * paid 이벤트의 payload 는 react-native-google-mobile-ads 의 PaidEvent
 * { value, currency, precision } 이다. value 는 valueMicros * 1e-6 이므로
 * 다시 micros 정수로 바꿔 소수 오차 없이 저장한다.
 */
export function parsePaidRevenue(payload: string | null): {
  revenueMicros: string | null;
  currency: string | null;
  precision: number | null;
} | null {
  if (!payload) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const { value, currency, precision } = parsed as Record<string, unknown>;

  const revenueMicros =
    typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? String(Math.round(value * 1e6))
      : null;
  return {
    revenueMicros,
    currency:
      typeof currency === 'string' && /^[A-Za-z]{3}$/.test(currency)
        ? currency.toUpperCase()
        : null,
    precision:
      typeof precision === 'number' && Number.isInteger(precision)
        ? precision
        : null,
  };
}
