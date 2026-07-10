import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { LineMessagingService } from '../line/line-messaging.service';
import { HandoffMessage } from './entities/handoff-message.entity';
import { HandoffTicket } from './entities/handoff-ticket.entity';

export interface CreateHandoffTicketInput {
  displayName?: string;
  display_name?: string;
  lineUserId?: string;
  line_user_id?: string;
  userId?: string;
  user_id?: string;
  pictureUrl?: string;
  picture_url?: string;
  message?: string;
  sourceType?: string;
  source_type?: string;
}

export interface UpdateHandoffTicketStatusInput {
  status?: string;
  assignedTo?: string | null;
  assigned_to?: string | null;
}

export interface ReceiveUserLineMessageInput {
  displayName?: string;
  display_name?: string;
  lineUserId?: string;
  line_user_id?: string;
  userId?: string;
  user_id?: string;
  message?: string;
  pictureUrl?: string;
  picture_url?: string;
  sourceType?: string;
  source_type?: string;
}

export interface CompleteHandoffTicketByBotInput {
  assignedTo?: string | null;
  assigned_to?: string | null;
  secret?: string | null;
}

export interface HandoffMessageResponse {
  id: number;
  ticketId: number;
  senderType: string;
  lineUserId: string | null;
  message: string;
  createdAt: string;
}

export interface HandoffTicketResponse {
  id: number;
  displayName: string;
  lineUserId: string | null;
  pictureUrl: string | null;
  message: string;
  sourceType: string;
  status: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AppendHandoffMessageInput {
  senderType: 'user' | 'admin' | 'system';
  lineUserId?: string | null;
  message?: string;
}

const ALLOWED_STATUSES = new Set(['new', 'in_progress', 'resolved']);
const ACTIVE_HANDOFF_STATUSES = ['new', 'in_progress'];

@Injectable()
export class HandoffService {
  private readonly logger = new Logger(HandoffService.name);

  constructor(
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
    @InjectRepository(HandoffMessage)
    private readonly handoffMessageRepository: Repository<HandoffMessage>,
    @Optional()
    private readonly lineMessagingService?: LineMessagingService,
  ) {}

  async listTickets(): Promise<HandoffTicketResponse[]> {
    const tickets = await this.handoffTicketRepository.find({
      order: {
        updatedAt: 'DESC',
        id: 'DESC',
      },
    });

    return tickets.map((ticket) => this.toTicketResponse(ticket));
  }

  async getTicketById(id: number): Promise<HandoffTicketResponse> {
    return this.toTicketResponse(await this.getTicketEntityById(id));
  }

  async hasActiveHumanHandoff(lineUserId?: string | null) {
    const normalizedLineUserId = lineUserId?.trim();

    if (!normalizedLineUserId) {
      return false;
    }

    const latestTicket =
      await this.findLatestActiveTicketForLineUser(normalizedLineUserId);

    return Boolean(latestTicket);
  }

  async listTicketMessages(id: number): Promise<HandoffMessageResponse[]> {
    await this.getTicketEntityById(id);

    const messages = await this.handoffMessageRepository.find({
      where: {
        ticket: {
          id,
        },
      },
      relations: {
        ticket: true,
      },
      order: {
        createdAt: 'ASC',
        id: 'ASC',
      },
    });

    return messages.map((message) => this.toMessageResponse(message));
  }

  async createTicket(input: CreateHandoffTicketInput = {}) {
    const message = input.message?.trim();
    const displayName = this.firstTrimmedString(
      input.displayName,
      input.display_name,
    );
    const lineUserId = this.firstTrimmedString(
      input.lineUserId,
      input.line_user_id,
      input.userId,
      input.user_id,
    );
    const pictureUrl = this.firstTrimmedString(
      input.pictureUrl,
      input.picture_url,
    );
    const sourceType = this.firstTrimmedString(
      input.sourceType,
      input.source_type,
    );

    if (!message) {
      throw new BadRequestException('Handoff message is required.');
    }

    const ticket = await this.handoffTicketRepository.save({
      displayName: displayName || 'LINE User',
      lineUserId: lineUserId || null,
      pictureUrl: pictureUrl || null,
      message,
      sourceType: sourceType || 'liff',
      status: 'in_progress',
    });

    await this.appendMessageToTicket(ticket, {
      senderType: 'user',
      lineUserId: ticket.lineUserId,
      message,
    });
    await this.switchBotnoiMode(ticket, 'agent');

    return this.getTicketById(ticket.id);
  }

  async updateTicketStatus(
    id: number,
    input: UpdateHandoffTicketStatusInput = {},
  ) {
    const status = input.status?.trim().toLowerCase();
    const hasAssignedTo =
      Object.prototype.hasOwnProperty.call(input, 'assignedTo') ||
      Object.prototype.hasOwnProperty.call(input, 'assigned_to');
    const assignedTo = this.firstTrimmedString(
      input.assignedTo,
      input.assigned_to,
    );

    if (status && !ALLOWED_STATUSES.has(status)) {
      throw new BadRequestException(
        'Status must be new, in_progress, or resolved.',
      );
    }

    if (!status && !hasAssignedTo) {
      throw new BadRequestException('Status or assignedTo is required.');
    }

    const ticket = await this.getTicketEntityById(id);
    const previousStatus = ticket.status;

    if (status) {
      ticket.status = status;
    }

    if (hasAssignedTo) {
      ticket.assignedTo = this.addTicketAssignee(ticket.assignedTo, assignedTo);
    }

    const savedTicket = await this.handoffTicketRepository.save(ticket);
    if (status && status !== previousStatus) {
      await this.syncBotnoiModeAfterStatusChange(savedTicket, previousStatus);
      await this.sendSatisfactionRequestAfterResolved(
        savedTicket,
        previousStatus,
      );
    }
    return this.toTicketResponse(savedTicket);
  }

  async completeTicketByBot(
    id: number,
    input: CompleteHandoffTicketByBotInput = {},
  ) {
    const configuredSecret = process.env.BOTNOI_COMPLETE_SECRET?.trim();
    const requestSecret = input.secret?.trim();

    if (!configuredSecret) {
      throw new ServiceUnavailableException(
        'BOTNOI_COMPLETE_SECRET is not configured.',
      );
    }

    if (requestSecret !== configuredSecret) {
      throw new UnauthorizedException('Invalid Botnoi completion secret.');
    }

    const assignedTo =
      this.firstTrimmedString(input.assignedTo, input.assigned_to) ||
      'Botnoi';

    return this.updateTicketStatus(id, {
      status: 'resolved',
      assignedTo,
    });
  }

  async deleteTicket(id: number) {
    const ticket = await this.getTicketEntityById(id);
    await this.handoffTicketRepository.delete(id);
    await this.switchBotnoiBackToBotIfInactive(ticket);

    return {
      deleted: true,
      id,
    };
  }

  async addAdminReply(id: number, rawMessage?: string) {
    const ticket = await this.getTicketEntityById(id);
    const message = rawMessage?.trim();

    if (!message) {
      throw new BadRequestException('Reply message is required.');
    }

    if (!ticket.lineUserId) {
      throw new BadRequestException(
        'This ticket does not include a LINE user ID.',
      );
    }

    if (ticket.status === 'new') {
      ticket.status = 'in_progress';
      const savedTicket = await this.handoffTicketRepository.save(ticket);
      await this.syncBotnoiModeAfterStatusChange(savedTicket, 'new');
    }

    return this.appendMessageToTicket(ticket, {
      senderType: 'admin',
      lineUserId: ticket.lineUserId,
      message,
    });
  }

  async receiveUserLineMessage(input: ReceiveUserLineMessageInput = {}) {
    const lineUserId = this.firstTrimmedString(
      input.lineUserId,
      input.line_user_id,
      input.userId,
      input.user_id,
    );
    const message = input.message?.trim();

    if (!lineUserId || !message) {
      return null;
    }

    const openTicket = await this.findLatestActiveTicketForLineUser(lineUserId);

    if (!openTicket) {
      return null;
    }

    let shouldSaveTicket = false;

    const displayName = this.firstTrimmedString(
      input.displayName,
      input.display_name,
    );
    const pictureUrl = this.firstTrimmedString(
      input.pictureUrl,
      input.picture_url,
    );

    if (displayName && openTicket.displayName !== displayName) {
      openTicket.displayName = displayName;
      shouldSaveTicket = true;
    }

    if (pictureUrl && openTicket.pictureUrl !== pictureUrl) {
      openTicket.pictureUrl = pictureUrl;
      shouldSaveTicket = true;
    }

    if (openTicket.message !== message) {
      openTicket.message = message;
      shouldSaveTicket = true;
    }

    if (shouldSaveTicket) {
      await this.handoffTicketRepository.save(openTicket);
    }

    await this.appendMessageToTicket(openTicket, {
      senderType: 'user',
      lineUserId,
      message,
    });

    return this.getTicketById(openTicket.id);
  }

  private async appendMessageToTicket(
    ticket: HandoffTicket,
    input: AppendHandoffMessageInput,
  ): Promise<HandoffMessageResponse> {
    const message = input.message?.trim();

    if (!message) {
      throw new BadRequestException('Message is required.');
    }

    const savedMessage = await this.handoffMessageRepository.save({
      ticket,
      senderType: input.senderType,
      lineUserId: input.lineUserId?.trim() || null,
      message,
    });

    // Touch the ticket so it moves to the top of the inbox when a new message arrives.
    await this.handoffTicketRepository.save({
      ...ticket,
      updatedAt: new Date(),
    });

    return this.toMessageResponse({
      ...savedMessage,
      ticket,
    });
  }

  private async getTicketEntityById(id: number) {
    const ticket = await this.handoffTicketRepository.findOneBy({ id });

    if (!ticket) {
      throw new NotFoundException(`Handoff ticket ${id} not found.`);
    }

    return ticket;
  }

  private async findLatestActiveTicketForLineUser(lineUserId: string) {
    return this.handoffTicketRepository
      .createQueryBuilder('ticket')
      .where('ticket.lineUserId = :lineUserId', { lineUserId })
      .andWhere('ticket.status IN (:...activeStatuses)', {
        activeStatuses: ACTIVE_HANDOFF_STATUSES,
      })
      .orderBy('ticket.updatedAt', 'DESC')
      .addOrderBy('ticket.id', 'DESC')
      .getOne();
  }

  private async syncBotnoiModeAfterStatusChange(
    ticket: HandoffTicket,
    previousStatus: string,
  ) {
    const wasActive = ACTIVE_HANDOFF_STATUSES.includes(previousStatus);
    const isActive = ACTIVE_HANDOFF_STATUSES.includes(ticket.status);

    const movedToInProgress =
      previousStatus !== 'in_progress' && ticket.status === 'in_progress';

    if ((!wasActive && isActive) || movedToInProgress) {
      await this.switchBotnoiMode(ticket, 'agent');
      return;
    }

    if (wasActive && !isActive) {
      await this.switchBotnoiBackToBotIfInactive(ticket);
    }
  }

  private async switchBotnoiBackToBotIfInactive(ticket: HandoffTicket) {
    if (!ticket.lineUserId) {
      return;
    }

    if (await this.hasActiveHumanHandoff(ticket.lineUserId)) {
      return;
    }

    await this.switchBotnoiMode(ticket, 'bot');
  }

  private async switchBotnoiMode(ticket: HandoffTicket, mode: 'agent' | 'bot') {
    const botnoiWebhookUrl = process.env.BOTNOI_WEBHOOK_URL?.trim();
    const triggerText = (
      mode === 'agent'
        ? process.env.BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT
        : process.env.BOTNOI_HANDOFF_BOT_TRIGGER_TEXT
    )?.trim();
    const lineUserId = ticket.lineUserId?.trim();

    if (!botnoiWebhookUrl || !triggerText || !lineUserId) {
      return;
    }

    try {
      const response = await fetch(botnoiWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          events: [
            {
              type: 'message',
              source: {
                type: 'user',
                userId: lineUserId,
              },
              message: {
                type: 'text',
                text: triggerText,
              },
            },
          ],
        }),
      });

      if (!response.ok) {
        this.logger.warn(
          `Botnoi ${mode} mode trigger returned status ${response.status} for handoff ticket ${ticket.id}.`,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `Cannot send Botnoi ${mode} mode trigger for handoff ticket ${ticket.id}: ${message}`,
      );
    }
  }

  private async sendSatisfactionRequestAfterResolved(
    ticket: HandoffTicket,
    previousStatus: string,
  ) {
    if (previousStatus === 'resolved' || ticket.status !== 'resolved') {
      return;
    }

    await this.sendSatisfactionRequest(ticket);
  }

  private async sendSatisfactionRequest(ticket: HandoffTicket) {
    if (
      !ticket.lineUserId ||
      ticket.satisfactionRequestSentAt ||
      ticket.satisfactionSubmittedAt
    ) {
      return;
    }

    if (!this.lineMessagingService) {
      this.logger.warn(
        `Cannot send satisfaction request for handoff ticket ${ticket.id}: LINE messaging service is unavailable.`,
      );
      return;
    }

    if (!ticket.satisfactionToken) {
      ticket.satisfactionToken = this.createSatisfactionToken();
      await this.handoffTicketRepository.save(ticket);
    }

    const providerNames = this.formatSatisfactionProviderNames(
      ticket.assignedTo,
    );
    const surveyUrl = this.buildSatisfactionSurveyUrl(ticket);
    const message = this.buildSatisfactionRequestMessage(
      ticket,
      providerNames,
      surveyUrl,
    );

    try {
      await this.lineMessagingService.sendTextMessage({
        to: ticket.lineUserId,
        message,
      });

      ticket.satisfactionRequestSentAt = new Date();
      ticket.satisfactionRequestFailedAt = null;
      ticket.satisfactionRequestError = null;
      await this.handoffTicketRepository.save(ticket);
    } catch (error) {
      const messageText =
        error instanceof Error ? error.message : 'Unknown LINE send error';
      ticket.satisfactionRequestFailedAt = new Date();
      ticket.satisfactionRequestError = messageText.slice(0, 1000);
      await this.handoffTicketRepository.save(ticket);
      this.logger.warn(
        `Cannot send satisfaction request for handoff ticket ${ticket.id}: ${messageText}`,
      );
    }
  }

  private createSatisfactionToken() {
    return randomBytes(32).toString('hex');
  }

  private buildSatisfactionSurveyUrl(ticket: HandoffTicket) {
    const baseUrl =
      process.env.SATISFACTION_SURVEY_URL?.trim() ||
      process.env.PUBLIC_WEB_BASE_URL?.trim() ||
      'https://treasuryline.sru.ac.th/?view=satisfaction-vote';
    const url = new URL(baseUrl);

    url.searchParams.set('view', 'satisfaction-vote');
    url.searchParams.set('ticketId', String(ticket.id));
    url.searchParams.set('token', ticket.satisfactionToken || '');

    return url.toString();
  }

  private buildSatisfactionRequestMessage(
    ticket: HandoffTicket,
    providerNames: string,
    surveyUrl: string,
  ) {
    return [
      `การให้บริการสำหรับรายการ #${ticket.id} เสร็จสิ้นแล้ว`,
      '',
      `ผู้ให้บริการ: ${providerNames}`,
      '',
      'กรุณาประเมินความพึงพอใจในการให้บริการผ่านลิงก์ด้านล่าง',
      surveyUrl,
      '',
      'ขอบคุณสำหรับความคิดเห็นของท่าน',
    ].join('\n');
  }

  private formatSatisfactionProviderNames(value?: string | null) {
    const names = this.getTicketAssigneeNames(this.addTicketAssignee(value));
    const systemNames = new Set(['ระบบ', 'system']);
    const realNames = names.filter(
      (name) => !systemNames.has(name.toLocaleLowerCase()),
    );
    const displayNames = realNames.length ? realNames : names;

    return displayNames.length
      ? displayNames.join(', ')
      : 'เจ้าหน้าที่ผู้ดูแลระบบ';
  }

  private firstTrimmedString(...values: unknown[]) {
    for (const value of values) {
      if (typeof value !== 'string') {
        continue;
      }

      const trimmed = value.trim();

      if (trimmed) {
        return trimmed;
      }
    }

    return '';
  }

  private getTicketAssigneeNames(value?: string | null) {
    return String(value || '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
  }

  private addTicketAssignee(currentValue?: string | null, nextValue = '') {
    const allNames = [
      ...this.getTicketAssigneeNames(currentValue),
      ...this.getTicketAssigneeNames(nextValue),
    ];
    const uniqueNames = new Map<string, string>();

    for (const name of allNames) {
      const key = name.toLocaleLowerCase();

      if (!uniqueNames.has(key)) {
        uniqueNames.set(key, name);
      }
    }

    const names = Array.from(uniqueNames.values());

    return names.length ? names.join(', ') : null;
  }

  private toTicketResponse(ticket: HandoffTicket): HandoffTicketResponse {
    return {
      id: ticket.id,
      displayName: ticket.displayName,
      lineUserId: ticket.lineUserId,
      pictureUrl: ticket.pictureUrl,
      message: ticket.message,
      sourceType: ticket.sourceType,
      status: ticket.status,
      assignedTo: this.addTicketAssignee(ticket.assignedTo),
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
    };
  }

  private toMessageResponse(message: HandoffMessage): HandoffMessageResponse {
    return {
      id: message.id,
      ticketId: message.ticket.id,
      senderType: message.senderType,
      lineUserId: message.lineUserId,
      message: message.message,
      createdAt: message.createdAt.toISOString(),
    };
  }
}
