import { LogService } from './log.service';

describe('LogService', () => {
  const make = () => {
    const launchRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };
    const screenRepo = { create: jest.fn() };
    const commandRepo = { create: jest.fn() };
    const techRepo = { create: jest.fn() };
    const masteryRepo = { create: jest.fn() };
    const service = new LogService(
      launchRepo as any,
      screenRepo as any,
      commandRepo as any,
      techRepo as any,
      masteryRepo as any,
    );
    return { service, launchRepo, screenRepo, commandRepo, masteryRepo };
  };

  it('화면 기록에 사용자가 없으면 같은 세션의 앱 실행 기록에서 채운다', async () => {
    const { service, launchRepo, screenRepo } = make();
    launchRepo.findOne.mockResolvedValue({ sessionId: 's1', userId: 7 });

    await service.createScreenLog('s1', 'Home', '{}', null);

    expect(launchRepo.findOne).toHaveBeenCalledWith({ sessionId: 's1' });
    expect(screenRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's1', userId: 7 }),
    );
  });

  it('토큰으로 사용자를 알면 앱 실행 기록을 찾지 않는다', async () => {
    const { service, launchRepo, screenRepo } = make();

    await service.createScreenLog('s1', 'Home', '{}', 3);

    expect(launchRepo.findOne).not.toHaveBeenCalled();
    expect(screenRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 3 }),
    );
  });

  it('앱 실행 기록이 없으면 사용자 없이 남긴다', async () => {
    const { service, launchRepo, screenRepo } = make();
    launchRepo.findOne.mockResolvedValue(null);

    await service.createScreenLog('s1', 'Home', '{}', null);

    expect(screenRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null }),
    );
  });

  it('쓰기가 실패해도 reject 하지 않고 서버 로그에 남긴다', async () => {
    const { service, commandRepo } = make();
    commandRepo.create.mockRejectedValue(new Error('db down'));
    const errorSpy = jest
      .spyOn(service['logger'], 'error')
      .mockImplementation(() => undefined);

    await expect(
      service.createCommandLog({ commandId: 1, userId: null, sessionId: 's1' }),
    ).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ target: 'log_command', sessionId: 's1' }),
      '로그 쓰기 실패: log_command',
    );
  });

  it('숙련도 변경 이력을 바꾼 곳 기본값 manual 로 남긴다', async () => {
    const { service, masteryRepo } = make();

    await service.createMasteryLog({
      userId: 1,
      commandId: 2,
      sessionId: 's1',
      fromMastery: null,
      toMastery: 'BEGINNER' as any,
    });

    expect(masteryRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        commandId: 2,
        fromMastery: null,
        toMastery: 'BEGINNER',
        source: 'manual',
        changedAt: expect.any(Date),
      }),
    );
  });
});
