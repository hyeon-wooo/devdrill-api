import { Injectable, Logger } from '@nestjs/common';
import { LaunchLogRepository } from '../infra/launch-log/launch-log.repository';
import { ScreenLogRepository } from '../infra/screen-log/screen-log.repository';
import { EDeviceOS } from 'src/user/interface/user.dto';
import { CommandLogRepository } from '../infra/command-log/command-log.repository';
import { TechLogRepository } from '../infra/tech-log/tech-log.repository';
import { MasteryLogRepository } from '../infra/mastery-log/mastery-log.repository';
import { ECommandMastery } from 'src/command/domain/command.enum';

/**
 * 로그 쓰기는 응답을 기다리게 하지 않으려고 호출부에서 await 하지 않는다.
 * 그래서 실패를 여기서 잡아 서버 로그에 남긴다. 이 서비스의 메서드는 reject 하지 않는다.
 */
@Injectable()
export class LogService {
  private readonly logger = new Logger(LogService.name);

  constructor(
    private readonly launchRepo: LaunchLogRepository,
    private readonly screenRepo: ScreenLogRepository,
    private readonly commandRepo: CommandLogRepository,
    private readonly techRepo: TechLogRepository,
    private readonly masteryRepo: MasteryLogRepository,
  ) {}

  /** 로그 쓰기 실패를 서버 로그에 남긴다. 호출부에서 await 하지 않는 쓰기에 붙인다. */
  logWriteError(target: string, context: Record<string, unknown>) {
    return (e: unknown) => {
      this.logger.error(
        { err: e, target, ...context },
        `로그 쓰기 실패: ${target}`,
      );
    };
  }

  async createScreenLog(
    sessionId: string,
    screenName: string,
    params: string,
    userId: number | null,
  ) {
    try {
      // access token 이 만료되면 사용자 없이 들어온다. 같은 세션의 앱 실행 기록에서 채운다.
      const resolvedUserId =
        userId ??
        (await this.launchRepo.findOne({ sessionId }))?.userId ??
        null;

      await this.screenRepo.create({
        sessionId,
        screenName,
        params,
        userId: resolvedUserId,
      });
    } catch (e) {
      this.logWriteError('log_screen', { sessionId, screenName })(e);
    }
  }

  async createLaunchLog(payload: {
    userId: number | null;
    initialUserId: number | null;
    sessionId: string;
    launchAt: Date;
    deviceId: string;
    deviceModel: string;
    deviceOsVersion: string;
    deviceOs: EDeviceOS;
    appVersion: string;
    ip: string;
    isDevBuild?: boolean;
  }) {
    try {
      await this.launchRepo.create(payload);
    } catch (e) {
      this.logWriteError('log_launch', { sessionId: payload.sessionId })(e);
    }
  }

  async saveUserIdToLaunchLog(sessionId: string, userId: number) {
    try {
      await this.launchRepo.update({ sessionId }, { userId });
    } catch (e) {
      this.logWriteError('log_launch.userId', { sessionId, userId })(e);
    }
  }

  async createCommandLog(payload: {
    commandId: number;
    userId: number | null;
    sessionId: string;
    accessAt?: Date;
  }) {
    try {
      await this.commandRepo.create({
        ...payload,
        accessAt: payload.accessAt || new Date(),
      });
    } catch (e) {
      this.logWriteError('log_command', {
        sessionId: payload.sessionId,
        commandId: payload.commandId,
      })(e);
    }
  }

  async createTechLog(payload: {
    techId: number;
    userId: number | null;
    sessionId: string;
    changedAt: Date;
  }) {
    try {
      await this.techRepo.create({
        ...payload,
      });
    } catch (e) {
      this.logWriteError('log_tech', {
        sessionId: payload.sessionId,
        techId: payload.techId,
      })(e);
    }
  }

  async createMasteryLog(payload: {
    userId: number;
    commandId: number;
    sessionId: string | null;
    fromMastery: ECommandMastery | null;
    toMastery: ECommandMastery;
    source?: string;
  }) {
    try {
      await this.masteryRepo.create({
        ...payload,
        source: payload.source ?? 'manual',
        changedAt: new Date(),
      });
    } catch (e) {
      this.logWriteError('log_mastery', {
        userId: payload.userId,
        commandId: payload.commandId,
      })(e);
    }
  }
}
