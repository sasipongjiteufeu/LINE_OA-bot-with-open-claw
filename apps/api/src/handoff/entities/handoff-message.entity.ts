import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { HandoffTicket } from './handoff-ticket.entity';

@Entity({ name: 'handoff_message' })
export class HandoffMessage {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => HandoffTicket, (ticket) => ticket.messages, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'ticket_id' })
  ticket!: HandoffTicket;

  @Column({ name: 'sender_type', type: 'varchar', length: 50 })
  senderType!: string;

  @Column({ name: 'line_user_id', type: 'varchar', length: 255, nullable: true })
  lineUserId!: string | null;

  @Column({ name: 'message', type: 'text' })
  message!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
