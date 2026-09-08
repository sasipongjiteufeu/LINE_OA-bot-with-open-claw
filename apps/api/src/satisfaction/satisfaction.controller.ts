import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { SatisfactionService } from './satisfaction.service';
import type {
  CreateSatisfactionFeedbackInput,
  SatisfactionReportFilterInput,
  SubmitSatisfactionVoteInput,
} from './satisfaction.service';

@Controller('satisfaction')
export class SatisfactionController {
  constructor(private readonly satisfactionService: SatisfactionService) {}

  @Get('staff')
  getStaff() {
    return this.satisfactionService.getStaff();
  }

  @Post('report')
  getReport(@Body() body: SatisfactionReportFilterInput = {}) {
    return this.satisfactionService.getReport(body);
  }

  @Post('feedback')
  createFeedback(
    @Body() body: CreateSatisfactionFeedbackInput = {},
    @Req() request: Request,
  ) {
    return this.satisfactionService.createFeedback({
      ...body,
      clientKey: this.getClientKey(request),
    });
  }

  @Get('vote/:token')
  getVote(@Param('token') token: string) {
    return this.satisfactionService.getVoteByToken(token);
  }

  @Post('vote/:token')
  submitVote(
    @Param('token') token: string,
    @Body() body: SubmitSatisfactionVoteInput = {},
  ) {
    return this.satisfactionService.submitVoteByToken(token, body);
  }

  private getClientKey(request: Request) {
    const forwardedFor = request.headers['x-forwarded-for'];
    const firstForwardedFor = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : forwardedFor;

    return (
      firstForwardedFor?.split(',')[0]?.trim() ||
      request.ip ||
      request.socket.remoteAddress ||
      'anonymous'
    );
  }
}
