import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { SatisfactionService } from './satisfaction.service';
import type {
  CreateSatisfactionFeedbackInput,
  SatisfactionReportFilterInput,
  SubmitSatisfactionVoteInput,
} from './satisfaction.service';

@Controller('satisfaction')
export class SatisfactionController {
  constructor(private readonly satisfactionService: SatisfactionService) {}

  @Post('report')
  getReport(@Body() body: SatisfactionReportFilterInput = {}) {
    return this.satisfactionService.getReport(body);
  }

  @Post('feedback')
  createFeedback(@Body() body: CreateSatisfactionFeedbackInput = {}) {
    return this.satisfactionService.createFeedback(body);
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
}
