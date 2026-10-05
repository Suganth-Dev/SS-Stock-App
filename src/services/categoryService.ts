import { categoryRepository, type Category } from '../db/repositories/categoryRepository';

export const categoryService = {
  async listCategories(companyId: number): Promise<Category[]> {
    return categoryRepository.listByCompany(companyId);
  },

  async createCategory(companyId: number, name: string): Promise<Category> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Category name is required');
    }
    return categoryRepository.create({ companyId, name: trimmed });
  },

  async renameCategory(id: number, name: string): Promise<Category> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Category name is required');
    }
    return categoryRepository.rename(id, trimmed);
  },

  async deleteCategory(id: number): Promise<void> {
    const itemCount = await categoryRepository.countItemsUsingCategory(id);
    if (itemCount > 0) {
      throw new Error(`This category is used by ${itemCount} item${itemCount === 1 ? '' : 's'}. Move or delete those items first.`);
    }
    await categoryRepository.remove(id);
  },
};
