import { DefaultEntity } from 'src/common/default.entity';
import { Column, Entity } from 'typeorm';
import { EAdEventType } from '../domain/ad.enum';

@Entity({ name: 'ad_history', comment: '광고 시청 내역' })
export class AdHistoryEntity extends DefaultEntity {
  @Column('int', { comment: '사용자 ID' })
  userId: number;

  @Column('enum', { comment: '광고 이벤트 타입', enum: EAdEventType })
  eventType: EAdEventType;

  @Column('text', {
    nullable: true,
    comment:
      '앱이 보낸 이벤트 원본(JSON). error 는 오류 내용, paid 는 수익 정보',
  })
  payload: string | null;

  @Column('bigint', {
    nullable: true,
    comment: 'paid 수익 금액. 통화 단위의 백만분의 1 (AdMob valueMicros)',
  })
  revenueMicros: string | null;

  @Column('varchar', {
    length: 3,
    nullable: true,
    comment: 'paid 수익 통화 (ISO 4217)',
  })
  currency: string | null;

  @Column('tinyint', {
    nullable: true,
    comment:
      'paid 수익 정밀도. 0 UNKNOWN, 1 ESTIMATED, 2 PUBLISHER_PROVIDED, 3 PRECISE',
  })
  revenuePrecision: number | null;

  @Column('varchar', {
    length: 30,
    nullable: true,
    comment: '광고 형식. 앱이 보내지 않던 때의 기록은 null(모두 전면 광고)',
  })
  adFormat: string | null;

  @Column('varchar', {
    length: 50,
    nullable: true,
    comment: '광고를 띄운 자리(화면). 앱이 보내지 않던 때의 기록은 null',
  })
  placement: string | null;
}
