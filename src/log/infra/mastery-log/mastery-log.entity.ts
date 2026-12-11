import { ECommandMastery } from 'src/command/domain/command.enum';
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** 숙련도를 바꿀 때마다 한 줄씩 쌓는다. 현재 값은 linux_command_mastery 에 있다. */
@Entity({ name: 'log_mastery', comment: '명령어 숙련도 변경 이력' })
@Index(['userId', 'changedAt'])
export class MasteryLogEntity {
  @PrimaryGeneratedColumn('increment', { comment: 'PK' })
  id: number;

  @Column('datetime', { comment: '변경 일시', precision: 3 })
  changedAt: Date;

  @Column('varchar', { comment: '세션 ID', nullable: true })
  sessionId: string | null;

  @Column('int', { comment: '사용자 ID (user.id)' })
  userId: number;

  @Column('int', { comment: '명령어 ID (linux_command.id)' })
  commandId: number;

  @Column('enum', {
    enum: ECommandMastery,
    nullable: true,
    comment: '바꾸기 전 숙련도. 처음 정한 경우 null',
  })
  fromMastery: ECommandMastery | null;

  @Column('enum', { enum: ECommandMastery, comment: '바꾼 뒤 숙련도' })
  toMastery: ECommandMastery;

  @Column('varchar', {
    length: 20,
    default: 'manual',
    comment: '바꾼 곳. manual: 사용자가 직접 고름',
  })
  source: string;
}
