import { Global, Module } from '@nestjs/common';
import { LogController } from './log.controller';
import { LogService } from './app/log.service';
import { LaunchLogEntity } from './infra/launch-log/launch-log.entity';
import { ScreenLogEntity } from './infra/screen-log/screen-log.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LaunchLogRepository } from './infra/launch-log/launch-log.repository';
import { ScreenLogRepository } from './infra/screen-log/screen-log.repository';
import { CommandLogEntity } from './infra/command-log/command-log.entity';
import { CommandLogArchiveEntity } from './infra/command-log/command-log-archive.entity';
import { CommandLogRepository } from './infra/command-log/command-log.repository';
import { TechLogEntity } from './infra/tech-log/tech-log.entity';
import { TechLogRepository } from './infra/tech-log/tech-log.repository';
import { MasteryLogEntity } from './infra/mastery-log/mastery-log.entity';
import { MasteryLogRepository } from './infra/mastery-log/mastery-log.repository';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      LaunchLogEntity,
      ScreenLogEntity,
      CommandLogEntity,
      CommandLogArchiveEntity,
      TechLogEntity,
      MasteryLogEntity,
    ]),
  ],
  controllers: [LogController],
  providers: [
    LogService,
    LaunchLogRepository,
    ScreenLogRepository,
    CommandLogRepository,
    TechLogRepository,
    MasteryLogRepository,
  ],
  exports: [LogService],
})
export class LogModule {}
