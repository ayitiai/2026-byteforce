import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AdminUserListQueryDto } from './admin-user-list-query.dto';

describe('AdminUserListQueryDto', () => {
  it.each(['active', 'invited', 'suspended'])('accepts the persisted user status %s', async (status) => {
    const dto = plainToInstance(AdminUserListQueryDto, { status, page: '2', pageSize: '20' });
    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.page).toBe(2);
  });

  it('rejects a status that belongs to another admin collection', async () => {
    const dto = plainToInstance(AdminUserListQueryDto, { status: 'approved' });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'status')).toBe(true);
  });
});
