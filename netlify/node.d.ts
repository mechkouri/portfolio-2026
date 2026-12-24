// Just enough of Node's types for the admin API, without adding @types/node to the project.
declare module 'node:crypto' {
  export const createHash: any;
  export const createHmac: any;
  export const randomBytes: any;
  export const scryptSync: any;
  export const timingSafeEqual: any;
}
declare module 'node:fs' {
  export const readFileSync: (path: string, encoding: 'utf8') => string;
}
declare module 'node:fs/promises' {
  export const mkdir: any;
  export const readFile: any;
  export const writeFile: any;
}
declare module 'node:path' {
  export const dirname: (path: string) => string;
  export const join: (...parts: string[]) => string;
  export const resolve: (...parts: string[]) => string;
}
interface Buffer extends Uint8Array<ArrayBuffer> {
  toString(encoding?: string): string;
  subarray(start?: number, end?: number): Buffer;
  equals(other: Uint8Array): boolean;
}
declare const Buffer: { from(data: unknown, encoding?: string): Buffer };
declare const process: { env: Record<string, string | undefined> };
