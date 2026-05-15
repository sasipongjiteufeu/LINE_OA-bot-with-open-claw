import { Body, Controller, Get, Post } from '@nestjs/common';
import { SatisfactionService } from './satisfaction.service';
import type { CreateSatisfactionFeedbackInput } from './satisfaction.service';

@Controller('satisfaction')
export class SatisfactionController {
  constructor(private readonly satisfactionService: SatisfactionService) {}

  @Get('report')
  getReport() {
    return this.satisfactionService.getReport();
  }

  @Post('feedback')
  createFeedback(@Body() body: CreateSatisfactionFeedbackInput = {}) {
    return this.satisfactionService.createFeedback(body);
  }
}
