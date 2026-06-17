import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  FindOperator,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { HandoffMessage } from '../handoff/entities/handoff-message.entity';
import { HandoffTicket } from '../handoff/entities/handoff-ticket.entity';
import { LoginService, PublicLoginUser } from '../login/login.service';
import { SatisfactionFeedback } from '../satisfaction/entities/satisfaction-feedback.entity';

export interface LineReportRequestInput {
  endDate?: string;
  exportAll?: boolean | string;
  page?: number | string;
  pageSize?: number | string;
  startDate?: string;
}

type LineReportType = 'MY_REPORT' | 'ALL_REPORT';

interface ParsedDateRange {
  operator: FindOperator<Date> | null;
  start: Date | null;
  end: Date | null;
}

@Injectable()
export class LineReportsService {
  constructor(
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
    @InjectRepository(HandoffMessage)
    private readonly handoffMessageRepository: Repository<HandoffMessage>,
    @InjectRepository(SatisfactionFeedback)
    private readonly satisfactionFeedbackRepository: Repository<SatisfactionFeedback>,
    private readonly loginService: LoginService,
  ) {}

  async getMyReport(currentUserId: string, input: LineReportRequestInput = {}) {
    const currentUser = await this.getCurrentUser(currentUserId);
    const dateRange = this.parseDateRange(input);
    const ownerNames = this.getUserReportKeys(currentUser);
    const allTickets = await this.handoffTicketRepository.find({
      where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    const tickets = allTickets.filter((ticket) =>
      this.ticketBelongsToUser(ticket, ownerNames),
    );
    const ticketIds = tickets.map((ticket) => ticket.id);
    const messages = ticketIds.length
      ? await this.handoffMessageRepository.find({
          where: {
            ...(dateRange.operator ? { createdAt: dateRange.operator } : {}),
            ticket: { id: In(ticketIds) },
          },
          relations: { ticket: true },
          order: { createdAt: 'DESC', id: 'DESC' },
        })
      : [];

    return this.buildReport('MY_REPORT', currentUser, currentUser, input, dateRange, {
      feedback: [],
      messages,
      tickets,
    });
  }

  async getAllReport(currentUserId: string, input: LineReportRequestInput = {}) {
    const currentUser = await this.getCurrentUser(currentUserId);

    const dateRange = this.parseDateRange(input);
    const [tickets, messages, feedback] = await Promise.all([
      this.handoffTicketRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.handoffMessageRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        relations: { ticket: true },
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.satisfactionFeedbackRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
    ]);

    return this.buildReport('ALL_REPORT', currentUser, null, input, dateRange, {
      feedback,
      messages,
      tickets,
    });
  }

  private async getCurrentUser(currentUserId: string) {
    const currentUser = await this.loginService.findPublicById(currentUserId);

    if (!currentUser) {
      throw new UnauthorizedException('กรุณาเข้าสู่ระบบก่อนดูรายงาน');
    }

    return currentUser;
  }

  private buildReport(
    reportType: LineReportType,
    generatedBy: PublicLoginUser,
    reportOwner: PublicLoginUser | null,
    input: LineReportRequestInput,
    dateRange: ParsedDateRange,
    data: {
      feedback: SatisfactionFeedback[];
      messages: HandoffMessage[];
      tickets: HandoffTicket[];
    },
  ) {
    const details = this.buildDetails(data);
    const pagination = this.parsePagination(input, details.length);
    const pagedDetails = pagination.exportAll
      ? details
      : details.slice(pagination.offset, pagination.offset + pagination.pageSize);
    const uniqueUsers = new Set<string>();

    data.tickets.forEach((ticket) => {
      if (ticket.lineUserId) uniqueUsers.add(ticket.lineUserId);
    });
    data.messages.forEach((message) => {
      if (message.lineUserId) uniqueUsers.add(message.lineUserId);
    });

    return {
      reportType,
      generatedBy: this.toReportUser(generatedBy),
      reportOwner: reportOwner
        ? this.toReportUser(reportOwner)
        : {
            id: 'all',
            name: 'ทั้งหมด',
          },
      dateRange: {
        startDate: input.startDate?.trim() || null,
        endDate: input.endDate?.trim() || null,
      },
      generatedAt: new Date().toISOString(),
      summary: {
        totalItems: data.tickets.length + data.messages.length + data.feedback.length,
        totalUsers: uniqueUsers.size,
        totalMessages: data.messages.length,
        totalActions: data.messages.filter((message) => message.senderType !== 'user').length,
        totalResolved: data.tickets.filter((ticket) => ticket.status === 'resolved').length,
        totalPending: data.tickets.filter((ticket) => ticket.status !== 'resolved').length,
      },
      details: pagedDetails,
      pagination: {
        exportAll: pagination.exportAll,
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: details.length,
        totalPages: pagination.exportAll
          ? 1
          : Math.max(1, Math.ceil(details.length / pagination.pageSize)),
      },
      meta: {
        dateRangeStart: dateRange.start?.toISOString() || null,
        dateRangeEnd: dateRange.end?.toISOString() || null,
      },
    };
  }

  private buildDetails(data: {
    feedback: SatisfactionFeedback[];
    messages: HandoffMessage[];
    tickets: HandoffTicket[];
  }) {
    return [
      ...data.tickets.map((ticket) => ({
        id: `ticket-${ticket.id}`,
        itemType: 'ticket',
        itemTypeLabel: 'รายการรับเรื่อง',
        referenceId: ticket.id,
        lineUserId: ticket.lineUserId,
        displayName: ticket.displayName,
        assignedTo: ticket.assignedTo,
        status: ticket.status,
        sourceType: ticket.sourceType,
        message: ticket.message,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
      })),
      ...data.messages.map((message) => ({
        id: `message-${message.id}`,
        itemType: 'message',
        itemTypeLabel:
          message.senderType === 'admin' ? 'ข้อความตอบกลับเจ้าหน้าที่' : 'ข้อความ',
        referenceId: message.ticket?.id || null,
        lineUserId: message.lineUserId,
        displayName: message.ticket?.displayName || null,
        assignedTo: message.ticket?.assignedTo || null,
        status: message.senderType,
        sourceType: 'handoff_message',
        message: message.message,
        createdAt: message.createdAt.toISOString(),
        updatedAt: message.createdAt.toISOString(),
      })),
      ...data.feedback.map((feedback) => ({
        id: `feedback-${feedback.id}`,
        itemType: 'feedback',
        itemTypeLabel: 'คะแนนความพึงพอใจ',
        referenceId: feedback.reference,
        lineUserId: feedback.reference,
        displayName: null,
        assignedTo: null,
        status: `${feedback.rating}/5`,
        sourceType: feedback.sourceType,
        message: feedback.comment || `ให้คะแนน ${feedback.rating}/5`,
        createdAt: feedback.createdAt.toISOString(),
        updatedAt: feedback.createdAt.toISOString(),
      })),
    ].sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    );
  }

  private ticketBelongsToUser(ticket: HandoffTicket, ownerNames: Set<string>) {
    return String(ticket.assignedTo || '')
      .split(',')
      .map((name) => this.normalizeMatchKey(name))
      .filter(Boolean)
      .some((name) => ownerNames.has(name));
  }

  private getUserReportKeys(user: PublicLoginUser) {
    return new Set(
      [user.name, user.username, user.id]
        .map((value) => this.normalizeMatchKey(value))
        .filter(Boolean),
    );
  }

  private normalizeMatchKey(value?: string | null) {
    return String(value || '')
      .trim()
      .toLowerCase();
  }

  private parsePagination(input: LineReportRequestInput, total: number) {
    const exportAll = input.exportAll === true || input.exportAll === 'true';
    const page = Math.max(1, Number(input.page) || 1);
    const pageSize = exportAll
      ? Math.max(total, 1)
      : Math.min(100, Math.max(5, Number(input.pageSize) || 20));

    return {
      exportAll,
      offset: (page - 1) * pageSize,
      page,
      pageSize,
    };
  }

  private parseDateRange(input: LineReportRequestInput): ParsedDateRange {
    const start = this.parseDate(input.startDate, 'startDate');
    const end = this.parseDate(input.endDate, 'endDate');

    if (start && end && start > end) {
      throw new BadRequestException('วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด');
    }

    return {
      operator: this.buildDateOperator(start, end),
      start,
      end,
    };
  }

  private buildDateOperator(start: Date | null, end: Date | null) {
    if (start && end) return Between(start, end);
    if (start) return MoreThanOrEqual(start);
    if (end) return LessThanOrEqual(end);
    return null;
  }

  private parseDate(value: string | undefined, fieldName: string) {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
      return null;
    }

    const suffix = fieldName === 'endDate' ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const date = new Date(`${normalizedValue}${suffix}`);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${fieldName} ไม่ถูกต้อง`);
    }

    return date;
  }

  private toReportUser(user: PublicLoginUser) {
    return {
      id: user.id,
      name: user.name || user.username,
    };
  }
}
