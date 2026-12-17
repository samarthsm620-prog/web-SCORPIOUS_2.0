import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verifiedBuilds } from '../src/data/builds';

describe('project build log', () => {
  it('keeps four distinct project records with source reel links', () => {
    expect(verifiedBuilds).toHaveLength(4);
    expect(new Set(verifiedBuilds.map((build) => build.postId)).size).toBe(4);
    expect(verifiedBuilds.every((build) => build.postUrl.startsWith('https://www.instagram.com/reel/'))).toBe(true);
  });

  it('ships a local poster for every project card', () => {
    for (const build of verifiedBuilds) {
      expect(build.posterUrl.startsWith('/build-posters/')).toBe(true);
      expect(existsSync(resolve(process.cwd(), 'public', build.posterUrl.slice(1)))).toBe(true);
    }
  });
});
