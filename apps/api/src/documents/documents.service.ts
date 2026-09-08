import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentCategory } from './entities/document-category.entity';
import { Document } from './entities/document.entity';

const ALLOWED_DOCUMENT_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const MAX_DOCUMENT_CATEGORY_PATH_LENGTH = 512;
const MIME_TYPE_EXTENSION_FALLBACK: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
};

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 15 * 1024 * 1024;

interface UploadedDocumentFile {
  buffer: Buffer;
  mimetype?: string;
  originalname?: string;
  size: number;
}

export interface StoredDocumentRecord {
  downloadPath: string;
  extension: string;
  id: string;
  fileStream: Readable;
  mimeType: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

export interface PublicDocumentRecord {
  downloadPath: string;
  extension: string;
  id: string;
  mimeType: string;
  originalName: string;
  path: string;
  size: number;
  uploadedAt: string;
}

export interface DocumentListInput {
  path?: string;
}

export interface CreateDocumentCategoryInput {
  name?: string;
  parentPath?: string;
}

@Injectable()
export class DocumentsService {
  private readonly uploadDirectory: string;

  constructor(
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,
    @InjectRepository(DocumentCategory)
    private readonly documentCategoryRepository: Repository<DocumentCategory>,
    private readonly configService: ConfigService,
  ) {
    this.uploadDirectory = resolve(
      this.configService.get<string>('DOCUMENT_UPLOAD_DIR') ||
        'uploads/documents',
    );
  }

  async listDocuments(input: DocumentListInput = {}) {
    const path = this.normalizePath(input.path);
    const [documents, categories, allDocuments] = await Promise.all([
      this.documentRepository.find({
        where: {
          path,
        },
        order: {
          uploadedAt: 'DESC',
          id: 'DESC',
        },
      }),
      this.documentCategoryRepository.find({
        where: {
          parentPath: path,
        },
        order: {
          name: 'ASC',
          id: 'ASC',
        },
      }),
      this.documentRepository.find(),
    ]);
    const fileCountsByPath = new Map<string, number>();

    allDocuments.forEach((document) => {
      const documentPath = this.normalizePath(document.path);
      fileCountsByPath.set(
        documentPath,
        (fileCountsByPath.get(documentPath) || 0) + 1,
      );
    });

    return {
      path,
      breadcrumbs: this.buildBreadcrumbs(path),
      categories: categories.map((category) => ({
        id: category.id,
        name: category.name,
        path: this.normalizePath(category.path),
        parentPath: this.normalizePath(category.parentPath),
        fileCount: fileCountsByPath.get(this.normalizePath(category.path)) || 0,
        createdAt: category.createdAt.toISOString(),
        updatedAt: category.updatedAt.toISOString(),
      })),
      documents: documents.map((document) => this.toPublicDocument(document)),
    };
  }

  async createCategory(input: CreateDocumentCategoryInput = {}) {
    const name = input.name?.trim();
    const parentPath = this.normalizePath(input.parentPath);

    if (!name) {
      throw new BadRequestException('Category name is required.');
    }

    if (name.includes('/')) {
      throw new BadRequestException('Category name cannot include slash.');
    }

    const path = this.joinPath(parentPath, name);

    if (path.length > MAX_DOCUMENT_CATEGORY_PATH_LENGTH) {
      throw new BadRequestException('Category path is too long.');
    }

    const existingCategory = await this.documentCategoryRepository.findOneBy({
      path,
    });

    if (existingCategory) {
      throw new BadRequestException(
        'A category with this name already exists in the selected path.',
      );
    }

    const category = await this.documentCategoryRepository.save({
      name,
      parentPath,
      path,
    });

    return {
      id: category.id,
      name: category.name,
      path: this.normalizePath(category.path),
      parentPath: this.normalizePath(category.parentPath),
      fileCount: 0,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }

  async listDocumentArray(): Promise<PublicDocumentRecord[]> {
    const documents = await this.documentRepository.find({
      order: {
        uploadedAt: 'DESC',
        id: 'DESC',
      },
    });

    return documents.map((document) => this.toPublicDocument(document));
  }

  async deleteCategory(id: string) {
    const normalizedId = typeof id === 'string' ? id.trim() : '';

    if (!normalizedId || !/^[a-z0-9-]+$/iu.test(normalizedId)) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการลบ');
    }

    const category = await this.documentCategoryRepository.findOneBy({
      id: normalizedId,
    });

    if (!category) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการลบ');
    }

    const path = this.normalizePath(category.path);
    if (path === '/') {
      throw new BadRequestException('ไม่สามารถลบหมวดหมู่เอกสารหลักได้');
    }

    const pathParameters = { path, descendantPrefix: `${path}/` };
    // Match the literal folder boundary; category names may contain % or _.
    const [hasDocuments, hasCategories] = await Promise.all([
      this.documentRepository
        .createQueryBuilder('document')
        .where(
          '(document.path = :path OR LEFT(document.path, CHAR_LENGTH(:descendantPrefix)) = :descendantPrefix)',
          pathParameters,
        )
        .getExists(),
      this.documentCategoryRepository
        .createQueryBuilder('category')
        .where('category.id <> :id', { id: normalizedId })
        .andWhere(
          '(category.path = :path OR LEFT(category.path, CHAR_LENGTH(:descendantPrefix)) = :descendantPrefix)',
          pathParameters,
        )
        .getExists(),
    ]);

    if (hasDocuments || hasCategories) {
      throw new BadRequestException(
        'หมวดหมู่นี้ยังมีเอกสารหรือหมวดหมู่ย่อย กรุณาย้ายหรือลบรายการภายในก่อนลบหมวดหมู่',
      );
    }

    const result = await this.documentCategoryRepository.delete(normalizedId);
    if (!result.affected) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการลบ');
    }

    return { deleted: true, id: normalizedId };
  }

  async createDocument(
    file?: UploadedDocumentFile,
    pathInput?: string,
  ): Promise<PublicDocumentRecord> {
    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'Please choose a PDF or Word document to upload.',
      );
    }

    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      throw new BadRequestException('Document size must be 15 MB or smaller.');
    }

    const extension = this.resolveDocumentExtension(file);
    if (!extension) {
      throw new BadRequestException(
        'Only PDF, DOC, and DOCX files are allowed.',
      );
    }

    const id = randomUUID();
    const originalName = this.normalizeOriginalName(
      file.originalname,
      extension,
    );
    const path = this.normalizePath(pathInput);
    const filePath = await this.writeDocumentFile(id, extension, file.buffer);

    let document: Document;
    try {
      document = await this.documentRepository.save({
        content: null,
        extension,
        filePath,
        id,
        mimeType: file.mimetype?.trim() || 'application/octet-stream',
        originalName,
        path,
        size: file.size,
      });
    } catch (error) {
      await this.deleteDocumentFile(filePath);
      throw error;
    }

    return this.toPublicDocument(document);
  }

  async getStoredDocument(id: string): Promise<StoredDocumentRecord> {
    const normalizedId = this.normalizeDocumentId(id);
    const document = await this.documentRepository
      .createQueryBuilder('document')
      .addSelect('document.content')
      .where('document.id = :id', {
        id: normalizedId,
      })
      .getOne();

    if (!document) {
      throw new NotFoundException('Document file is missing.');
    }

    return this.toStoredDocument(document);
  }

  async deleteDocument(id: string) {
    const normalizedId = this.normalizeDocumentId(id);
    const document = await this.documentRepository.findOneBy({
      id: normalizedId,
    });

    if (!document) {
      throw new NotFoundException('Document not found.');
    }

    const result = await this.documentRepository.delete(normalizedId);

    if (!result.affected) {
      throw new NotFoundException('Document not found.');
    }

    if (document.filePath) {
      await this.deleteDocumentFile(document.filePath);
    }

    return {
      deleted: true,
      id: normalizedId,
    };
  }

  private async writeDocumentFile(
    id: string,
    extension: string,
    content: Buffer,
  ) {
    await mkdir(this.uploadDirectory, {
      recursive: true,
    });

    const fileName = `${id}${extension}`;
    const absolutePath = resolve(this.uploadDirectory, fileName);
    await writeFile(absolutePath, content, {
      flag: 'wx',
    });

    return fileName;
  }

  private async deleteDocumentFile(filePath: string) {
    try {
      await unlink(this.resolveStoredFilePath(filePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  private resolveStoredFilePath(filePath: string) {
    const absolutePath = resolve(this.uploadDirectory, basename(filePath));

    if (
      absolutePath !== this.uploadDirectory &&
      !absolutePath.startsWith(`${this.uploadDirectory}${sep}`)
    ) {
      throw new NotFoundException('Document file is missing.');
    }

    return absolutePath;
  }

  private async getFileStream(document: Document) {
    if (document.filePath) {
      const absolutePath = this.resolveStoredFilePath(document.filePath);

      try {
        await stat(absolutePath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new NotFoundException('Document file is missing.');
        }

        throw error;
      }

      return createReadStream(absolutePath);
    }

    if (document.content?.length) {
      return Readable.from(document.content);
    }

    throw new NotFoundException('Document file is missing.');
  }

  private normalizeDocumentId(id?: string) {
    const normalizedId = id?.trim() || '';

    if (!normalizedId || !/^[a-z0-9-]+$/iu.test(normalizedId)) {
      throw new NotFoundException('Document not found.');
    }

    return normalizedId;
  }

  private normalizeOriginalName(originalName = '', extension: string) {
  const trimmedName = this.decodeMultipartFileName(originalName).trim();

  if (trimmedName) {
    return trimmedName;
  }

  return `document${extension}`;
}

private decodeMultipartFileName(fileName = '') {
  const trimmedName = fileName.trim();

  if (!trimmedName) {
    return '';
  }

  // แก้เคสชื่อไฟล์ภาษาไทยถูกอ่านเป็น latin1 เช่น à¹à¸à¸¥à¹...
  const looksLikeMojibake = /(?:Ã|Â|à¸|à¹|â€|â€“|â€™)/.test(trimmedName);

  if (!looksLikeMojibake) {
    return trimmedName;
  }

  try {
    const decodedName = Buffer.from(trimmedName, 'latin1')
      .toString('utf8')
      .replace(/\u0000/g, '')
      .trim();

    return decodedName || trimmedName;
  } catch {
    return trimmedName;
  }
}

  private resolveDocumentExtension(file: UploadedDocumentFile) {
    const normalizedExtension = extname(file.originalname || '').toLowerCase();

    if (ALLOWED_DOCUMENT_EXTENSIONS.has(normalizedExtension)) {
      return normalizedExtension;
    }

    const fallbackExtension =
      MIME_TYPE_EXTENSION_FALLBACK[file.mimetype?.trim() || ''];

    if (
      fallbackExtension &&
      ALLOWED_DOCUMENT_EXTENSIONS.has(fallbackExtension)
    ) {
      return fallbackExtension;
    }

    return '';
  }

  private async toStoredDocument(
    document: Document,
  ): Promise<StoredDocumentRecord> {
    return {
      fileStream: await this.getFileStream(document),
      downloadPath: `/documents/files/${document.id}`,
      extension: document.extension,
      id: document.id,
      mimeType: document.mimeType,
      originalName: document.originalName,
      size: document.size,
      uploadedAt: document.uploadedAt.toISOString(),
    };
  }

  private toPublicDocument(document: Document): PublicDocumentRecord {
    return {
      downloadPath: `/documents/files/${document.id}`,
      extension: document.extension,
      id: document.id,
      mimeType: document.mimeType,
      originalName: document.originalName,
      path: this.normalizePath(document.path),
      size: document.size,
      uploadedAt: document.uploadedAt.toISOString(),
    };
  }

  private normalizePath(value?: string | null) {
    const parts = String(value || '/')
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean);

    const path = parts.length ? `/${parts.join('/')}` : '/';

    if (path.length > MAX_DOCUMENT_CATEGORY_PATH_LENGTH) {
      throw new BadRequestException('Document path is too long.');
    }

    return path;
  }

  private joinPath(parentPath: string, name: string) {
    return this.normalizePath(
      `${this.normalizePath(parentPath)}/${name.trim()}`,
    );
  }

  private buildBreadcrumbs(path: string) {
    const normalizedPath = this.normalizePath(path);
    const parts = normalizedPath.split('/').filter(Boolean);
    const breadcrumbs = [
      {
        name: 'เอกสาร',
        path: '/',
      },
    ];
    let currentPath = '';

    parts.forEach((part) => {
      currentPath = `${currentPath}/${part}`;
      breadcrumbs.push({
        name: part,
        path: this.normalizePath(currentPath),
      });
    });

    return breadcrumbs;
  }
}
