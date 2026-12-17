export interface Issue {
  path: string;
  message: string;
}

export type ParseResult<T> = { success: true; data: T } | { success: false; issues: Issue[] };

export abstract class Schema<T> {
  abstract parseValue(input: unknown, path: string, issues: Issue[]): T | undefined;

  parse(input: unknown): ParseResult<T> {
    const issues: Issue[] = [];
    const data = this.parseValue(input, '$', issues);
    if (issues.length > 0) return { success: false, issues };
    return { success: true, data: data as T };
  }

  optional(): Schema<T | undefined> {
    return new OptionalSchema(this);
  }

  nullable(): Schema<T | null> {
    return new NullableSchema(this);
  }

  default(value: T): Schema<T> {
    return new DefaultSchema(this, value);
  }
}

export type Infer<S> = S extends Schema<infer T> ? T : never;

class OptionalSchema<T> extends Schema<T | undefined> {
  constructor(private inner: Schema<T>) { super(); }
  parseValue(input: unknown, path: string, issues: Issue[]): T | undefined {
    if (input === undefined) return undefined;
    return this.inner.parseValue(input, path, issues);
  }
}

class NullableSchema<T> extends Schema<T | null> {
  constructor(private inner: Schema<T>) { super(); }
  parseValue(input: unknown, path: string, issues: Issue[]): T | null | undefined {
    if (input === null) return null;
    return this.inner.parseValue(input, path, issues);
  }
}

class DefaultSchema<T> extends Schema<T> {
  constructor(private inner: Schema<T>, private fallback: T) { super(); }
  parseValue(input: unknown, path: string, issues: Issue[]): T | undefined {
    if (input === undefined) return this.fallback;
    return this.inner.parseValue(input, path, issues);
  }
}

class StringSchema extends Schema<string> {
  private checks: Array<{ test: (v: string) => boolean; message: string }> = [];
  min(n: number): this { this.checks.push({ test: (v) => v.length >= n, message: `must be at least ${n} characters` }); return this; }
  max(n: number): this { this.checks.push({ test: (v) => v.length <= n, message: `must be at most ${n} characters` }); return this; }
  email(): this { this.checks.push({ test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), message: 'must be a valid email' }); return this; }
  parseValue(input: unknown, path: string, issues: Issue[]): string | undefined {
    if (typeof input !== 'string') { issues.push({ path, message: 'expected string' }); return undefined; }
    for (const check of this.checks) if (!check.test(input)) issues.push({ path, message: check.message });
    return input;
  }
}

class NumberSchema extends Schema<number> {
  private checks: Array<{ test: (v: number) => boolean; message: string }> = [];
  min(n: number): this { this.checks.push({ test: (v) => v >= n, message: `must be >= ${n}` }); return this; }
  max(n: number): this { this.checks.push({ test: (v) => v <= n, message: `must be <= ${n}` }); return this; }
  int(): this { this.checks.push({ test: (v) => Number.isInteger(v), message: 'must be an integer' }); return this; }
  parseValue(input: unknown, path: string, issues: Issue[]): number | undefined {
    if (typeof input !== 'number' || Number.isNaN(input)) { issues.push({ path, message: 'expected number' }); return undefined; }
    for (const check of this.checks) if (!check.test(input)) issues.push({ path, message: check.message });
    return input;
  }
}

class BooleanSchema extends Schema<boolean> {
  parseValue(input: unknown, path: string, issues: Issue[]): boolean | undefined {
    if (typeof input !== 'boolean') { issues.push({ path, message: 'expected boolean' }); return undefined; }
    return input;
  }
}

class EnumSchema<T extends string> extends Schema<T> {
  constructor(private values: readonly T[]) { super(); }
  parseValue(input: unknown, path: string, issues: Issue[]): T | undefined {
    if (typeof input !== 'string' || !(this.values as readonly string[]).includes(input)) {
      issues.push({ path, message: `must be one of ${this.values.join(', ')}` });
      return undefined;
    }
    return input as T;
  }
}

class ArraySchema<T> extends Schema<T[]> {
  private minLen: number | null = null;
  constructor(private item: Schema<T>) { super(); }
  min(n: number): this { this.minLen = n; return this; }
  parseValue(input: unknown, path: string, issues: Issue[]): T[] | undefined {
    if (!Array.isArray(input)) { issues.push({ path, message: 'expected array' }); return undefined; }
    if (this.minLen !== null && input.length < this.minLen) issues.push({ path, message: `must have at least ${this.minLen} items` });
    const out: T[] = [];
    input.forEach((item, i) => {
      const v = this.item.parseValue(item, `${path}[${i}]`, issues);
      if (v !== undefined) out.push(v);
    });
    return out;
  }
}

class ObjectSchema<S extends Record<string, Schema<unknown>>> extends Schema<{ [K in keyof S]: Infer<S[K]> }> {
  constructor(private shape: S) { super(); }
  parseValue(input: unknown, path: string, issues: Issue[]): { [K in keyof S]: Infer<S[K]> } | undefined {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      issues.push({ path, message: 'expected object' });
      return undefined;
    }
    const out: Record<string, unknown> = {};
    for (const [key, schema] of Object.entries(this.shape)) {
      const v = schema.parseValue((input as Record<string, unknown>)[key], `${path}.${key}`, issues);
      if (v !== undefined) out[key] = v;
    }
    return out as { [K in keyof S]: Infer<S[K]> };
  }
}

export const z = {
  string: () => new StringSchema(),
  number: () => new NumberSchema(),
  boolean: () => new BooleanSchema(),
  enum: <T extends string>(values: readonly T[]) => new EnumSchema(values),
  array: <T>(item: Schema<T>) => new ArraySchema(item),
  object: <S extends Record<string, Schema<unknown>>>(shape: S) => new ObjectSchema(shape),
};
