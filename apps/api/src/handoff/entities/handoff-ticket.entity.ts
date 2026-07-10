import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { HandoffMessage } from './handoff-message.entity';

@Entity({ name: 'handoff_ticket' })
export class HandoffTicket {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'display_name', type: 'varchar', length: 255 })
  displayName!: string;

  @Column({ name: 'line_user_id', type: 'varchar', length: 255, nullable: true })
  lineUserId!: string | null;

  @Column({ name: 'picture_url', type: 'text', nullable: true })
  pictureUrl!: string | null;

  @Column({ name: 'message', type: 'text' })
  message!: string;

  @Column({ name: 'source_type', type: 'varchar', length: 50, default: 'liff' })
  sourceType!: string;

  @Column({ name: 'status', type: 'varchar', length: 50, default: 'new' })
  status!: string;

  @Column({ name: 'assigned_to', type: 'varchar', length: 255, nullable: true })
  assignedTo!: string | null;

  @Column({ name: 'satisfaction_token', type: 'varchar', length: 128, nullable: true })
  satisfactionToken!: string | null;

  @Column({ name: 'satisfaction_request_sent_at', type: 'datetime', nullable: true })
  satisfactionRequestSentAt!: Date | null;

  @Column({ name: 'satisfaction_request_failed_at', type: 'datetime', nullable: true })
  satisfactionRequestFailedAt!: Date | null;

  @Column({ name: 'satisfaction_request_error', type: 'text', nullable: true })
  satisfactionRequestError!: string | null;

  @Column({ name: 'satisfaction_submitted_at', type: 'datetime', nullable: true })
  satisfactionSubmittedAt!: Date | null;

  @OneToMany(() => HandoffMessage, (message) => message.ticket)
  messages!: HandoffMessage[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
