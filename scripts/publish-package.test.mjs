import { it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { publishPackage } from './publish-package.mjs';

it.each(['matching', 'conflicting', 'missing', 'unauthorized', 'beta'])('handles %s registry state without replacing a release', async state => {
  const dir = mkdtempSync(join(tmpdir(), 'ego-publish-'));
  const archive = join(dir, 'provider.tgz');
  writeFileSync(archive, 'fixture');
  const integrity = 'sha512-' + createHash('sha512').update('fixture').digest('base64');
  const isNew = state === 'missing' || state === 'beta';
  const notFound = { status: 1, stdout: JSON.stringify({ error: { code: 'E404' } }) };
  const wait = vi.fn().mockResolvedValue(undefined);
  const run = vi.fn().mockReturnValueOnce({
    status: ['matching', 'conflicting'].includes(state) ? 0 : 1,
    stdout: JSON.stringify(state === 'matching' ? integrity : state === 'conflicting' ? 'different' : { error: { code: isNew ? 'E404' : 'E401' } }),
    stderr: 'registry failure',
  }).mockReturnValueOnce({ status: 0 }).mockReturnValueOnce(notFound)
    .mockReturnValue({ status: 0, stdout: JSON.stringify(integrity) });
  try {
    const version = state === 'beta' ? '1.0.0-beta.1' : '1.0.0';
    const result = publishPackage(relative(process.cwd(), archive), { name: '@example/provider', version }, run, wait);
    if (state === 'conflicting' || state === 'unauthorized') await expect(result).rejects.toThrow();
    else await expect(result).resolves.toBe(state === 'matching' ? 'already-published' : 'published');
    expect(run).toHaveBeenCalledTimes(isNew ? 4 : 1);
    if (isNew) {
      expect(run.mock.calls[1][1]).toEqual(['publish', archive, '--access', 'public', '--tag', state === 'beta' ? 'beta' : 'latest', '--registry=https://registry.npmjs.org/']);
      expect(wait).toHaveBeenCalledExactlyOnceWith(15_000);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
