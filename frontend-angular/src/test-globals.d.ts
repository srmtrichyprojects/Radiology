// Type definitions for Jasmine test globals
// This file provides type safety for .spec.ts files when Jasmine types are not installed

declare function describe(description: string, specDefinitions: () => void): void;
declare function it(expectation: string, assertion?: () => void | Promise<void>): void;
declare function expect<T>(actual: T): jasmine.Matchers<T>;

declare namespace jasmine {
  interface Matchers<T> {
    not: Matchers<T>;
    toBe(expected: any): boolean;
    toEqual(expected: any): boolean;
    toContain(expected: any): boolean;
    toBeDefined(): boolean;
    toBeNull(): boolean;
    toBeTruthy(): boolean;
    toBeFalsy(): boolean;
    toBeGreaterThan(expected: number): boolean;
    toBeLessThan(expected: number): boolean;
  }
}
