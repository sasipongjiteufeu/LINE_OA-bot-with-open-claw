import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'satisfaction_feedback' })
export class SatisfactionFeedback {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'rating', type: 'tinyint' })
  rating!: number;

  @Column({ name: 'reference', type: 'varchar', length: 255, nullable: true })
  reference!: string | null;

  @Column({ name: 'comment', type: 'text', nullable: true })
  comment!: string | null;

  @Column({ name: 'source_type', type: 'varchar', length: 50, default: 'public_link' })
  sourceType!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
