import { Body, Controller, Delete, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { HandoffService } from './handoff.service';
import type {
  CompleteHandoffTicketByBotInput,
  CreateHandoffTicketInput,
  UpdateHandoffTicketStatusInput,
} from './handoff.service';

@Controller('handoff')
export class HandoffController {
  constructor(private readonly handoffService: HandoffService) {}

  @Post('tickets/list')
  listTickets() {
    return this.handoffService.listTickets();
  }

  @Post('tickets')
  createTicket(@Body() body: CreateHandoffTicketInput = {}) {
    return this.handoffService.createTicket(body);
  }

  @Post('tickets/:id/messages')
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

  @Post('tickets/:id/complete-by-bot')
  completeTicketByBot(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CompleteHandoffTicketByBotInput = {},
  ) {
    return this.handoffService.completeTicketByBot(id, body);
  }

  @Delete('tickets/:id')
  deleteTicket(@Param('id', ParseIntPipe) id: number) {
    return this.handoffService.deleteTicket(id);
  }
}
