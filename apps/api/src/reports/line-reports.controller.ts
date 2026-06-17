import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { LineReportsService } from './line-reports.service';
import type { LineReportRequestInput } from './line-reports.service';

@Controller('reports/line')
export class LineReportsController {
  constructor(private readonly lineReportsService: LineReportsService) {}

  @Get('my-report')
  getMyReport(
    @Headers('x-dashboard-user-id') currentUserId = '',
    @Query() query: LineReportRequestInput = {},
  ) {
    return this.lineReportsService.getMyReport(currentUserId, query);
  }

  @Post('my-report')
  postMyReport(
    @Headers('x-dashboard-user-id') currentUserId = '',
    @Body() body: LineReportRequestInput = {},
  ) {
    return this.lineReportsService.getMyReport(currentUserId, body);
  }

  @Get('all-report')
  getAllReport(
    @Headers('x-dashboard-user-id') currentUserId = '',
    @Query() query: LineReportRequestInput = {},
  ) {
    return this.lineReportsService.getAllReport(currentUserId, query);
  }

  @Post('all-report')
  postAllReport(
    @Headers('x-dashboard-user-id') currentUserId = '',
    @Body() body: LineReportRequestInput = {},
  ) {
    return this.lineReportsService.getAllReport(currentUserId, body);
  }
}
