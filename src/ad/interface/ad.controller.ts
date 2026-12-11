import {
  Body,
  Controller,
  Logger,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AdService } from '../app/ad.service';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { sendSuccessRes } from 'src/common/generateResponse';
import { Request, Response } from 'express';
import { EAdEventType } from '../domain/ad.enum';

@Controller('ad')
export class AdController {
  constructor(private readonly adService: AdService) {}

  private readonly logger = new Logger(AdController.name);

  @Post('/')
  @UseGuards(JwtAuthGuard)
  async watchAd(
    @Req() { user }: Request,
    @Body()
    body: {
      eventType: EAdEventType;
      payload?: unknown;
      adFormat?: unknown;
      placement?: unknown;
    },
    @Res() res: Response,
  ) {
    const userId = user?.id ?? 0;
    if (!userId) this.logger.warn('User ID is required');

    res.json(sendSuccessRes(true));

    // 응답을 먼저 보냈으므로 실패를 여기서 잡아 남긴다.
    try {
      await this.adService.createAdHistory(userId, body.eventType, {
        payload: body.payload,
        adFormat: body.adFormat,
        placement: body.placement,
      });
    } catch (e: unknown) {
      this.logger.error(
        { err: e, target: 'ad_history', userId, eventType: body.eventType },
        '로그 쓰기 실패: ad_history',
      );
    }

    return;
  }
}
