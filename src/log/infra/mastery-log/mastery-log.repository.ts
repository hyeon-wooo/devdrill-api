import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CRUDService } from 'src/common/crud.service';
import { Repository } from 'typeorm';
import { MasteryLogEntity } from './mastery-log.entity';

@Injectable()
export class MasteryLogRepository extends CRUDService<MasteryLogEntity> {
  constructor(
    @InjectRepository(MasteryLogEntity) repo: Repository<MasteryLogEntity>,
  ) {
    super(repo);
  }
}
