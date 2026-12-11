import { AdService, parsePaidRevenue } from './ad.service';
import { EAdEventType } from '../domain/ad.enum';

describe('parsePaidRevenue', () => {
  it('value 를 micros 정수 문자열로 바꾼다', () => {
    expect(
      parsePaidRevenue(
        JSON.stringify({ value: 0.001234, currency: 'usd', precision: 3 }),
      ),
    ).toEqual({ revenueMicros: '1234', currency: 'USD', precision: 3 });
  });

  it('JSON 이 아니거나 비어 있으면 null', () => {
    expect(parsePaidRevenue(null)).toBeNull();
    expect(parsePaidRevenue('not json')).toBeNull();
  });

  it('형식이 틀린 칸은 null 로 둔다', () => {
    expect(
      parsePaidRevenue(
        JSON.stringify({ value: 'x', currency: 'KRWW', precision: 1.5 }),
      ),
    ).toEqual({ revenueMicros: null, currency: null, precision: null });
  });
});

describe('AdService.createAdHistory', () => {
  const make = () => {
    const adHistoryService = { create: jest.fn() };
    const adLastHistoryService = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
    };
    const service = new AdService(
      adHistoryService as any,
      adLastHistoryService as any,
    );
    return { service, adHistoryService };
  };

  it('paid 이벤트의 수익을 칸에 나눠 저장한다', async () => {
    const { service, adHistoryService } = make();
    const payload = JSON.stringify({
      value: 0.0005,
      currency: 'KRW',
      precision: 1,
    });

    await service.createAdHistory(1, EAdEventType.PAID, { payload });

    expect(adHistoryService.create).toHaveBeenCalledWith({
      userId: 1,
      eventType: EAdEventType.PAID,
      payload,
      revenueMicros: '500',
      currency: 'KRW',
      revenuePrecision: 1,
      adFormat: null,
      placement: null,
    });
  });

  it('paid 가 아니면 원본만 남기고 수익 칸은 비운다', async () => {
    const { service, adHistoryService } = make();

    await service.createAdHistory(1, EAdEventType.ERROR, {
      payload: { code: 3 },
      placement: 'quiz_result',
    });

    expect(adHistoryService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: '{"code":3}',
        revenueMicros: null,
        placement: 'quiz_result',
      }),
    );
  });
});
