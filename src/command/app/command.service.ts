import { Injectable } from '@nestjs/common';
import { CommandRepository } from '../infra/repository/command.repository';
import { CommandLikeRepository } from '../infra/repository/command-like.repository';
import { CommandBookmarkRepository } from '../infra/repository/command-bookmark.repository';
import { CommandMasteryRepository } from '../infra/repository/command-mastery.repository';
import { CommandSubRepository } from '../infra/repository/command-sub.repository';
import { CommandOptionRepository } from '../infra/repository/command-options.repository';
import { CommandExampleRepository } from '../infra/repository/command-example.repository';
import { FindOptionsWhere, In, Like } from 'typeorm';
import { CommandEntity } from '../infra/entity/command.entity';
import { CommandCategoryRepository } from '../infra/repository/command-category.repository';
import {
  ECommandImportance,
  ECommandMastery,
  ETopic,
} from '../domain/command.enum';
import { RedisService } from 'src/redis/redis.service';
import { LogService } from 'src/log/app/log.service';
import * as fs from 'fs';
import * as path from 'path';
import { AdService } from 'src/ad/app/ad.service';

@Injectable()
export class CommandService {
  constructor(
    private readonly repo: CommandRepository,
    private readonly categoryRepo: CommandCategoryRepository,
    private readonly likeRepo: CommandLikeRepository,
    private readonly bookmarkRepo: CommandBookmarkRepository,
    private readonly masteryRepo: CommandMasteryRepository,
    private readonly subRepo: CommandSubRepository,
    private readonly optionRepo: CommandOptionRepository,
    private readonly exampleRepo: CommandExampleRepository,
    private readonly redisService: RedisService,
    private readonly logService: LogService,
    private readonly adService: AdService,
  ) {
    // setTimeout(() => {
    //   this.backup();
    // }, 1000);
  }

  async backup() {
    const filepath = path.join(
      process.cwd(),
      'temp',
      'command',
      'kubernetes.json',
    );
    const techId = 5;

    const contents: {
      categories: { id: number; name: string }[];
      commands: CommandEntity[];
    } = { categories: [], commands: [] };
    const categories = await this.categoryRepo.findMany({
      where: { techId },
      order: { displaySequence: 'ASC' },
      select: ['id', 'name'],
    });
    contents.categories = categories;

    const commands = await this.repo.findMany({
      where: { techId },
      relations: {
        examples: true,
        subCommands: {
          options: true,
        },
      },
    });
    contents.commands = commands;

    fs.writeFileSync(filepath, JSON.stringify(contents), 'utf-8');
    console.log('backup complete');
  }

  async load() {
    const data = fs.readFileSync(
      process.cwd() + '/temp/command/kubernetes.json',
      'utf-8',
    );
    const { commands } = JSON.parse(data);
    const techId = 5;

    for (const command of commands) {
      const { examples, subs, ...rest } = command;
      const commandId = (await this.repo.create({ ...rest, techId }))[0].id;

      await this.exampleRepo.create(
        examples.map((ex) => ({
          ...ex,
          commandId,
        })),
      );

      for (const sub of subs) {
        const { options, ...subRest } = sub;
        const subCommandId = (
          await this.subRepo.create({ ...subRest, commandId })
        )[0].id;

        await this.optionRepo.create(
          options.map((option) => ({
            ...option,
            subCommandId,
          })),
        );
      }
    }

    console.log('load complete');
  }

  async getList(userId: number, isPremium: boolean, techId?: number) {
    const condition: FindOptionsWhere<CommandEntity> = {};
    if (isPremium) condition.isPremium = true;

    const categories = await this.categoryRepo.findMany({
      where: { techId: techId ?? 1 },
      relations: {
        commands: true,
      },
      order: {
        displaySequence: 'ASC',
      },
    });

    const categoryCommands = categories.map((category) => {
      const { id, name, commands } = category;
      return {
        category: {
          id,
          name,
        },
        commands: (isPremium
          ? commands
          : commands.filter((command) => command.isPremium === false)
        ).sort((a, b) => a.displaySequence - b.displaySequence),
      };
    });

    const bookmarked = await this.bookmarkRepo.findMany({
      select: ['commandId'],
      where: {
        userId,
      },
    });

    const liked = await this.likeRepo.findMany({
      select: ['commandId'],
      where: {
        userId,
      },
    });

    const mastery = await this.masteryRepo.findMany({
      where: {
        userId,
      },
    });

    return {
      list: categoryCommands,
      bookmarkedIds: bookmarked.map((bookmark) => bookmark.commandId),
      likedIds: liked.map((like) => like.commandId),
      mastery: mastery.map((m) => ({
        commandId: m.commandId,
        mastery: m.mastery,
      })),
    };
  }

  async getDetail(commandId: number, userId: number, sessionId: string) {
    let command: CommandEntity | null = null;

    // Look Aside
    const cached = await this.redisService.getCommandCache(commandId);
    // 캐시데이터가 있으면서 갱신할 필요가 없을 때만 cached 사용.
    if (cached.command && !cached.needUpdate) command = cached.command;
    else {
      const gapStart = Date.now();
      command = await this.repo.findOne(
        { id: commandId },
        { subCommands: { options: true }, examples: true },
      );
      const gapEnd = Date.now();
      if (!command) return null;

      if (cached.needUpdate)
        this.redisService.setCommandCache(command, gapEnd - gapStart);
    }

    const bookmarked = await this.bookmarkRepo.findOne({ commandId, userId });
    const liked = await this.likeRepo.findOne({ commandId, userId });
    const mastery = await this.masteryRepo.findOne({ commandId, userId });

    this.logService.createCommandLog({
      commandId,
      userId,
      sessionId,
      accessAt: new Date(),
    });

    const needAd = await this.adService.needShowAd(userId);

    return {
      command: {
        ...command,
        subCommands: command?.subCommands.sort(
          (a, b) => a.displaySequence - b.displaySequence,
        ),
        examples: command?.examples.sort(
          (a, b) => a.displaySequence - b.displaySequence,
        ),
      },
      isBookmark: !!bookmarked,
      isLiked: !!liked,
      mastery: !!mastery ? mastery.mastery : ECommandMastery.NOT_AT_ALL,
      needAd,
    };
  }

  async like(commandId: number, userId: number, sessionId: string) {
    const like = await this.likeRepo.findOne({ commandId, userId });
    if (like) {
      await this.likeRepo.deleteWithWhere({ commandId, userId });
      this.repo.update({ id: commandId }, { cntLike: () => 'cntLike - 1' });
      return false;
    }
    await this.likeRepo.create({ commandId, userId });
    this.repo.update({ id: commandId }, { cntLike: () => 'cntLike + 1' });
    return true;
  }

  async bookmark(commandId: number, userId: number, sessionId: string) {
    const bookmark = await this.bookmarkRepo.findOne({ commandId, userId });
    if (bookmark) {
      await this.bookmarkRepo.deleteWithWhere({ commandId, userId });
      return false;
    }
    await this.bookmarkRepo.create({ commandId, userId });
    return true;
  }

  async updateMastery(
    commandId: number,
    userId: number,
    mastery: ECommandMastery,
    sessionId: string | null = null,
  ) {
    const priv = await this.masteryRepo.findOne({ commandId, userId });
    if (priv) {
      await this.masteryRepo.update({ id: priv.id }, { mastery });
    } else {
      await this.masteryRepo.create({ commandId, userId, mastery });
    }

    // 같은 값으로 다시 고른 것은 변경이 아니므로 남기지 않는다.
    if (priv?.mastery === mastery) return;
    void this.logService.createMasteryLog({
      userId,
      commandId,
      sessionId,
      fromMastery: priv?.mastery ?? null,
      toMastery: mastery,
    });
  }

  async getHome(userId: number, techId: number | null) {
    if (!techId) return { categoryProgress: [], importanceProgress: {} };

    const categories = await this.categoryRepo.findMany({
      where: { techId },
      order: { displaySequence: 'ASC' },
    });
    const categoryProgress = categories.map((c) => ({
      id: c.id,
      name: c.name,
      active: 0,
      total: 0,
    }));
    const importanceProgress = {
      [ECommandImportance.HIGH]: { active: 0, total: 0 },
      [ECommandImportance.NORMAL]: { active: 0, total: 0 },
      [ECommandImportance.LOW]: { active: 0, total: 0 },
    };

    const allCommands = await this.repo.findMany({ where: { techId } });
    allCommands.forEach((c) => {
      const categoryIdx = categoryProgress.findIndex(
        (ca) => ca.id === c.categoryId,
      );
      categoryProgress[categoryIdx].total++;
      importanceProgress[c.importance].total++;
    });

    const masteries = await this.masteryRepo.findMany({
      select: ['commandId'],
      where: {
        userId,
        mastery: In([ECommandMastery.ASSOCIATE, ECommandMastery.MASTER]),
      },
    });
    const targetCommandIds = masteries.map((c) => c.commandId);

    const targetCommands = await this.repo.findMany({
      where: {
        id: In(targetCommandIds),
        techId,
      },
      relations: { category: true },
    });

    targetCommands.forEach((c) => {
      const categoryIdx = categoryProgress.findIndex(
        (ca) => ca.id === c.categoryId,
      );
      categoryProgress[categoryIdx].active++;
      importanceProgress[c.importance].active++;
    });

    return {
      categoryProgress,
      importanceProgress,
    };
  }
}
