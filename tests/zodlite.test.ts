import { describe, expect, it } from 'vitest';
import { z } from '../src/index';

const User = z.object({
  name: z.string().min(2),
  age: z.number().int().min(0),
  email: z.string().email(),
  role: z.enum(['admin', 'viewer'] as const).default('viewer'),
  tags: z.array(z.string()),
});

describe('zod-lite', () => {
  it('parses valid input with defaults applied', () => {
    const r = User.parse({ name: 'Ada', age: 36, email: 'ada@example.test', tags: ['a'] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.role).toBe('viewer');
  });

  it('collects issues with paths', () => {
    const r = User.parse({ name: 'A', age: -1, email: 'nope', role: 'root', tags: 'x' });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.issues.map((i) => i.path);
      expect(paths).toContain('$.name');
      expect(paths).toContain('$.age');
      expect(paths).toContain('$.email');
      expect(paths).toContain('$.role');
      expect(paths).toContain('$.tags');
    }
  });

  it('optional and nullable wrappers', () => {
    const schema = z.object({ nick: z.string().optional(), mid: z.string().nullable() });
    expect(schema.parse({ mid: null }).success).toBe(true);
    expect(schema.parse({}).success).toBe(false);
  });
});
