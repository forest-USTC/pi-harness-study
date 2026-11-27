import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const PI_VERSION = '1.6.1';
const cache = fileURLToPath(new URL('../.runtime/', import.meta.url));
const sdkRelease = join(cache, `pi-${PI_VERSION}`);
const bundle = join('package', 'dist', 'bundle', 'index.js');
const preparedSdk = join(sdkRelease, bundle);
export const piCli = join(sdkRelease, 'package', 'dist', 'bundle', 'cli.js');
const platform = process.platform + '-' + process.arch;
const binaryRelease = join(cache, `pi-standalone-${PI_VERSION}-${platform}`);
const binaryDigests = {
  'darwin-arm64': 'd8fd8e24c2a5054ae383d83b26f6eb6f950edf613917e434a52394f44cd4d933',
  'darwin-x64': '5c2df5744c7828cc8b78c5665a3a785cc073130005c711d35017c6a5c419169a',
  'linux-arm64': 'afde641d6c5904d26960ddb4223bf563b0860cf1a0ebc443b85deff67d048753',
  'linux-x64': '3c7f00715eb512e165c0da8cad314d73c83b54d5bf7748be4adc618fc8357b68',
};

async function isPrepared(path) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function prepareRelease({ url, digest, release, entry }, archivePath) {
  const prepared = join(release, entry);
  if (await isPrepared(prepared)) return prepared;
  await mkdir(cache, { recursive: true });
  const staging = await mkdtemp(join(cache, '.prepare-'));
  try {
    let archive;
    if (archivePath) {
      archive = await readFile(resolve(archivePath));
    } else {
      const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`Pi 发布包下载失败（HTTP ${response.status}）`);
      archive = Buffer.from(await response.arrayBuffer());
    }
    if (createHash('sha256').update(archive).digest('hex') !== digest) {
      throw new Error('Pi 发布包的 SHA-256 与项目锁定值不符。');
    }
    const archiveFile = join(staging, 'release.tgz');
    await writeFile(archiveFile, archive, { flag: 'wx' });
    const extracted = join(staging, 'release');
    await mkdir(extracted);
    execFileSync('tar', ['-xzf', archiveFile, '-C', extracted], { timeout: 30_000 });
    await access(join(extracted, entry));
    try {
      await rename(extracted, release);
    } catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code) || !(await isPrepared(prepared))) throw error;
    }
    return prepared;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export function preparePi(archivePath) {
  return prepareRelease({
    url: 'https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.6.1.tgz',
    digest: 'e3b0eb54b6e1e95b60ec7c4204959bd69adc51fb1f0da3a59430bbc9a593734f',
    release: sdkRelease,
    entry: bundle,
  }, archivePath);
}

export function prepareCodemode(archivePath) {
  const digest = binaryDigests[platform];
  if (!digest) throw new Error('此实验的官方独立发行版支持 macOS 和 Linux 的 arm64/x64。');
  return prepareRelease({
    url: `https://github.com/earendil-works/pi/releases/download/v${PI_VERSION}/pi-${platform}.tar.gz`,
    digest,
    release: binaryRelease,
    entry: join('pi', 'pi'),
  }, archivePath);
}

export async function codemodeBinary() {
  const binary = join(binaryRelease, 'pi', 'pi');
  if (!(await isPrepared(binary))) throw new Error('请先运行 node run.mjs prepare-codemode。');
  return binary;
}

export async function loadPi() {
  if (!(await isPrepared(preparedSdk))) {
    throw new Error('请先运行 node run.mjs prepare 准备项目专用的 Pi SDK。');
  }
  const sdk = await import(pathToFileURL(preparedSdk).href);
  if (sdk.VERSION !== PI_VERSION) {
    throw new Error(`实验要求 Pi ${PI_VERSION}，当前载入的是 ${sdk.VERSION ?? '未知版本'}。`);
  }
  return sdk;
}
