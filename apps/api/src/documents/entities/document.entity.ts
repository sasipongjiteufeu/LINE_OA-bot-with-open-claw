import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'document' })
export class Document {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName!: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 255 })
  mimeType!: string;

  @Column({ name: 'extension', type: 'varchar', length: 16 })
  extension!: string;

  @Column({ name: 'size', type: 'int' })
  size!: number;

  @Column({ name: 'file_path', type: 'varchar', length: 1024, nullable: true })
  filePath!: string | null;

  @Column({ name: 'path', type: 'varchar', length: 1024, default: '/' })
  path!: string;

  @Column({ name: 'content', type: 'longblob', nullable: true, select: false })
  content!: Buffer | null;

  @CreateDateColumn({ name: 'uploaded_at' })
  uploadedAt!: Date;
}
