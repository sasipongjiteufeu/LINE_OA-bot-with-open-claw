import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { DocumentsService } from './documents.service';
import { DocumentCategory } from './entities/document-category.entity';
import { Document } from './entities/document.entity';

const CATEGORY_ID = '11e09a30-8632-433a-a24b-dfe487987c49';

function createExistenceQuery() {
  return {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getExists: jest.fn().mockResolvedValue(false),
  };
}

describe('DocumentsService category deletion', () => {
  function setup(path = '/เอกสารทั่วไป') {
    const documentQuery = createExistenceQuery();
    const categoryQuery = createExistenceQuery();
    const documents = {
      createQueryBuilder: jest.fn().mockReturnValue(documentQuery),
      delete: jest.fn(),
    };
    const categories = {
      findOneBy: jest.fn().mockResolvedValue({ id: CATEGORY_ID, path }),
      createQueryBuilder: jest.fn().mockReturnValue(categoryQuery),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const service = new DocumentsService(
      documents as unknown as Repository<Document>,
      categories as unknown as Repository<DocumentCategory>,
      { get: jest.fn() } as unknown as ConfigService,
    );

    return { service, documents, categories, documentQuery, categoryQuery };
  }

  it('deletes only the selected empty category and trims its id', async () => {
    const { service, documents, categories } = setup();

    await expect(service.deleteCategory(` ${CATEGORY_ID} `)).resolves.toEqual({
      deleted: true,
      id: CATEGORY_ID,
    });

    expect(categories.findOneBy).toHaveBeenCalledWith({ id: CATEGORY_ID });
    expect(categories.delete).toHaveBeenCalledTimes(1);
    expect(categories.delete).toHaveBeenCalledWith(CATEGORY_ID);
    expect(documents.delete).not.toHaveBeenCalled();
  });

  it('refuses to delete a category containing documents', async () => {
    const { service, documents, categories, documentQuery } = setup();
    documentQuery.getExists.mockResolvedValue(true);

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toThrow(
      'กรุณาย้ายหรือลบรายการภายในก่อนลบหมวดหมู่',
    );

    expect(categories.delete).not.toHaveBeenCalled();
    expect(documents.delete).not.toHaveBeenCalled();
  });

  it('refuses to delete a category containing subcategories', async () => {
    const { service, documents, categories, categoryQuery } = setup();
    categoryQuery.getExists.mockResolvedValue(true);

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(categories.delete).not.toHaveBeenCalled();
    expect(documents.delete).not.toHaveBeenCalled();
  });

  it.each(['', '  ', '../category', 'category/id', undefined, 1])(
    'rejects invalid category id %p without accessing repositories',
    async (id) => {
      const { service, documents, categories } = setup();

      await expect(service.deleteCategory(id as string)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(categories.findOneBy).not.toHaveBeenCalled();
      expect(categories.delete).not.toHaveBeenCalled();
      expect(documents.createQueryBuilder).not.toHaveBeenCalled();
    },
  );

  it('reports a missing category without deleting anything', async () => {
    const { service, categories } = setup();
    categories.findOneBy.mockResolvedValue(null);

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toThrow(
      'ไม่พบหมวดหมู่ที่ต้องการลบ',
    );

    expect(categories.delete).not.toHaveBeenCalled();
  });

  it('refuses to delete a category with a root path', async () => {
    const { service, documents, categories } = setup('/');

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toThrow(
      'ไม่สามารถลบหมวดหมู่เอกสารหลักได้',
    );

    expect(documents.createQueryBuilder).not.toHaveBeenCalled();
    expect(categories.delete).not.toHaveBeenCalled();
  });

  it('reports a category removed concurrently as missing', async () => {
    const { service, categories } = setup();
    categories.delete.mockResolvedValue({ affected: 0 });

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
