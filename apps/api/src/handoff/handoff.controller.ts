import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { HandoffService } from './handoff.service';
import type {
  CreateHandoffTicketInput,
  UpdateHandoffTicketStatusInput,
} from './handoff.service';

@Controller('handoff')
export class HandoffController {
  constructor(private readonly handoffService: HandoffService) {}

  @Get('tickets')
  listTickets() {
    return this.handoffService.listTickets();
  }

  @Post('tickets')
  createTicket(@Body() body: CreateHandoffTicketInput = {}) {
    return this.handoffService.createTicket(body);
  }

  @Get('tickets/:id/messages')
  listTicketMessages(@Param('id', ParseIntPipe) id: number) {
    return this.handoffService.listTicketMessages(id);
  }

  @Patch('tickets/:id')
  updateTicketStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateHandoffTicketStatusInput = {},
  ) {
    return this.handoffService.updateTicketStatus(id, body);
  }
}
