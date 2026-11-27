import { BadRequestException } from '@nestjs/common';
import { MyServicesService } from './my-services.service.js';
import type { MyServicesRepository } from './my-services.repository.js';
import { replaceMyServicesSchema } from './my-services.controller.js';

const netflix = { id: 8, name: 'Netflix', logoUrl: null };

describe('MyServicesService', () => {
  let repo: {
    list: ReturnType<typeof vi.fn>;
    missingServiceIds: ReturnType<typeof vi.fn>;
    replace: ReturnType<typeof vi.fn>;
  };
  let service: MyServicesService;

  beforeEach(() => {
    repo = {
      list: vi.fn(async () => [netflix]),
      missingServiceIds: vi.fn(async () => []),
      replace: vi.fn(),
    };
    service = new MyServicesService(repo as unknown as MyServicesRepository);
  });

  it('list wraps the rows in { data }', async () => {
    await expect(service.list(1)).resolves.toEqual({ data: [netflix] });
    expect(repo.list).toHaveBeenCalledWith(1);
  });

  it('replace saves, then returns the new list', async () => {
    await expect(service.replace(1, [8])).resolves.toEqual({ data: [netflix] });
    expect(repo.replace).toHaveBeenCalledWith(1, [8]);
  });

  it('replace: an unknown id → 400 naming it, nothing saved', async () => {
    repo.missingServiceIds.mockResolvedValue([99]);
    await expect(service.replace(1, [8, 99])).rejects.toThrow(
      new BadRequestException('Unknown serviceIds: 99'),
    );
    expect(repo.replace).not.toHaveBeenCalled();
  });
});

describe('replaceMyServicesSchema', () => {
  const ok = (body: unknown) => replaceMyServicesSchema.safeParse(body).success;

  it('accepts 0 to 20 distinct ids', () => {
    expect(ok({ serviceIds: [] })).toBe(true);
    expect(
      ok({ serviceIds: Array.from({ length: 20 }, (_, i) => i + 1) }),
    ).toBe(true);
    expect(
      ok({ serviceIds: Array.from({ length: 21 }, (_, i) => i + 1) }),
    ).toBe(false);
  });

  it('rejects duplicates, non-integers, "8" strings and extra keys', () => {
    expect(ok({ serviceIds: [8, 8] })).toBe(false);
    expect(ok({ serviceIds: [1.5] })).toBe(false);
    expect(ok({ serviceIds: ['8'] })).toBe(false);
    expect(ok({ serviceIds: [0] })).toBe(false);
    expect(ok({})).toBe(false);
    expect(ok({ serviceIds: [], userId: 2 })).toBe(false);
  });
});
