import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { SatisfactionService } from './satisfaction.service';
import type {
  CreateSatisfactionFeedbackInput,
  SatisfactionReportFilterInput,
} from './satisfaction.service';

@Controller('satisfaction')
export class SatisfactionController {
  constructor(private readonly satisfactionService: SatisfactionService) {}

  @Get('report')
  getReport(@Query() query: SatisfactionReportFilterInput = {}) {
    return this.satisfactionService.getReport(query);
  }

  @Post('feedback')
  createFeedback(@Body() body: CreateSatisfactionFeedbackInput = {}) {
    return this.satisfactionService.createFeedback(body);
  }
}
