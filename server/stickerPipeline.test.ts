import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { StructuredBotLogger } from './logger.ts';
import {
  createAudioCardFallbackPngBuffer,
  detectFileSignatureKind,
  MediaEngine,
  parseAvailableFfmpegEncoders,
  resetVideoEncoderCache,
  selectMp4VideoCodec,
} from './mediaEngine.ts';
import { resetHostCapabilitiesCache, type AndroidNativeHostBridge } from './nativeCommandRunner.ts';
import {
  audioToMp3Buffer,
  audioToOggOpus,
  extractWhatsAppStickerExif,
  generateBratSticker,
  generateBratVideoSticker,
  generateStickerAudioCard,
  mediaToWebpSticker,
  StickerPlugin,
  webpStickerToPng,
} from './stickerPlugin.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSamplePng(workDir: string, name = 'pic.png'): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#E92E9A:s=360x240:d=1',
    '-frames:v',
    '1',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSampleMp4(workDir: string, name = 'vid.mp4'): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#35C98A:s=240x240:d=1',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=1',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-shortest',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSampleWav(workDir: string, name = 'tone.wav'): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=523:duration=1',
    '-c:a',
    'pcm_s16le',
    '-ar',
    '44100',
    out,
  ]);
  return fs.readFileSync(out);
}

function isValidRiffWebp(buf: Buffer): boolean {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 24 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

test('Sticker pipeline (#s image, #s video, #brat, #bratvideo, #toimg) produces valid RIFF/WEBP with EXIF and zero -preset libwebp args', async () => {
  const dir = makeTempDir('cuyara-stk-pipe-');
  try {
    const imgBuf = createSamplePng(dir);
    const vidBuf = createSampleMp4(dir);

    const staticWebp = await mediaToWebpSticker(imgBuf, false);
    assert.equal(isValidRiffWebp(staticWebp), true);
    assert.equal(extractWhatsAppStickerExif(staticWebp)?.['sticker-pack-id'], 'com.cuyara.core');

    const animWebp = await mediaToWebpSticker(vidBuf, true);
    assert.equal(isValidRiffWebp(animWebp), true);
    assert.equal(extractWhatsAppStickerExif(animWebp)?.['sticker-pack-id'], 'com.cuyara.core');

    const bratWebp = await generateBratSticker('cuyara android ok');
    assert.equal(isValidRiffWebp(bratWebp), true);
    assert.equal(extractWhatsAppStickerExif(bratWebp)?.['sticker-pack-id'], 'com.cuyara.core');

    const bratVidWebp = await generateBratVideoSticker('halo cuyara');
    assert.equal(isValidRiffWebp(bratVidWebp), true);
    assert.equal(extractWhatsAppStickerExif(bratVidWebp)?.['sticker-pack-id'], 'com.cuyara.core');

    const pngOut = await webpStickerToPng(staticWebp);
    assert.equal(pngOut.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');

    // Empty input rejected cleanly
    await assert.rejects(() => mediaToWebpSticker(Buffer.alloc(0), false));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Android FFmpegKit simulation: sticker commands never pass -preset to libwebp and fall back to Android Bitmap WebP cleanly', async () => {
  const dir = makeTempDir('cuyara-stk-android-sim-');
  const g = globalThis as unknown as { __cuyaraAndroidHost?: AndroidNativeHostBridge };
  const prevHost = g.__cuyaraAndroidHost;
  const recordedFfmpegArgs: string[][] = [];
  const jobs = new Map<string, { args: string[]; failWithPresetError?: boolean }>();

  try {
    const imgBuf = createSamplePng(dir);
    // Pre-build a real valid WebP using local ffmpeg outside the mock to simulate Bitmap.CompressFormat.WEBP_LOSSY output
    const prebuiltWebpPath = path.join(dir, 'bitmap_sample.webp');
    execFileSync('ffmpeg', [
      '-y',
      '-i',
      path.join(dir, 'pic.png'),
      '-vf',
      'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      prebuiltWebpPath,
    ]);
    const sampleWebpBytes = fs.readFileSync(prebuiltWebpPath);

    let simulateFfmpegMissingLibwebp = false;
    let convertCalls = 0;

    g.__cuyaraAndroidHost = {
      getEnvironmentInfoJson: () =>
        JSON.stringify({
          ffmpeg: true,
          ffprobe: true,
          androidBitmap: true,
          platform: 'android',
        }),
      startFfmpegJob: (argsJson: string) => {
        const args = JSON.parse(argsJson) as string[];
        recordedFfmpegArgs.push(args);
        const jobId = `job_${recordedFfmpegArgs.length}`;
        jobs.set(jobId, { args, failWithPresetError: simulateFfmpegMissingLibwebp });
        return JSON.stringify({ jobId });
      },
      pollJobResult: (jobId: string) => {
        const job = jobs.get(jobId);
        jobs.delete(jobId);
        if (!job) {
          return JSON.stringify({ status: 'FAILED', error: 'Job missing' });
        }
        // Fail loudly if -preset is ever passed with libwebp / libwebp_anim (reproduces real FFmpegKit bug!)
        const isWebpJob = job.args.includes('libwebp') || job.args.includes('libwebp_anim');
        if (isWebpJob && job.args.includes('-preset')) {
          return JSON.stringify({
            status: 'FAILED',
            error: "Unrecognized option 'preset'. Error splitting the argument list: Option not found.",
          });
        }
        if (job.failWithPresetError) {
          return JSON.stringify({
            status: 'FAILED',
            error: "Unknown encoder 'libwebp'",
          });
        }
        try {
          execFileSync('ffmpeg', job.args);
          return JSON.stringify({ status: 'COMPLETED', stdout: '', stderr: '' });
        } catch (err) {
          return JSON.stringify({
            status: 'FAILED',
            error: err instanceof Error ? err.message : 'ffmpeg error',
          });
        }
      },
      renderStickerTextPngJson: (paramsJson: string) => {
        const p = JSON.parse(paramsJson) as { outPath: string };
        fs.writeFileSync(p.outPath, imgBuf);
        return JSON.stringify({ ok: true, outputPath: p.outPath });
      },
      convertImageFormatJson: (paramsJson: string) => {
        convertCalls += 1;
        const p = JSON.parse(paramsJson) as { outputPath: string; format?: string };
        assert.equal(p.format, 'webp');
        fs.writeFileSync(p.outputPath, sampleWebpBytes);
        return JSON.stringify({ ok: true, outputPath: p.outputPath });
      },
    };
    resetHostCapabilitiesCache();

    // 1. FFmpegKit succeeds because NO -preset is passed to libwebp / libwebp_anim
    const stickerFromFfmpeg = await mediaToWebpSticker(imgBuf, false);
    assert.equal(isValidRiffWebp(stickerFromFfmpeg), true);
    const bratFromFfmpeg = await generateBratSticker('android test');
    assert.equal(isValidRiffWebp(bratFromFfmpeg), true);

    for (const args of recordedFfmpegArgs) {
      if (args.includes('libwebp') || args.includes('libwebp_anim')) {
        assert.equal(args.includes('-preset'), false, `Forbidden -preset in args: ${args.join(' ')}`);
        assert.equal(args.includes('-vsync'), false, `Deprecated -vsync in args: ${args.join(' ')}`);
      }
    }

    // 2. If FFmpegKit rejects libwebp completely, fallback to Android Bitmap WebP succeeds seamlessly
    simulateFfmpegMissingLibwebp = true;
    const stickerFromBitmapFallback = await mediaToWebpSticker(imgBuf, false);
    assert.equal(isValidRiffWebp(stickerFromBitmapFallback), true);
    assert.equal(convertCalls, 1);
    assert.equal(
      extractWhatsAppStickerExif(stickerFromBitmapFallback)?.['sticker-pack-id'],
      'com.cuyara.core'
    );
  } finally {
    g.__cuyaraAndroidHost = prevHost;
    resetHostCapabilitiesCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MediaEngine probes FFmpeg encoders cleanly and falls back to LGPL mpeg4 without -preset when libx264 is unavailable (Android ffmpeg-kit-full)', async () => {
  const dir = makeTempDir('cuyara-mediaengine-lgpl-');
  const g = globalThis as unknown as { __cuyaraAndroidHost?: AndroidNativeHostBridge };
  const prevHost = g.__cuyaraAndroidHost;

  try {
    const parsedLgpl = parseAvailableFfmpegEncoders(
      [
        'Encoders:',
        ' V..... libopenh264          Cisco OpenH264 (codec h264)',
        ' V..... mpeg4                MPEG-4 part 2 (codec mpeg4)',
      ].join('\n')
    );
    assert.equal(parsedLgpl.has('libx264'), false);
    assert.equal(parsedLgpl.has('libopenh264'), true);
    assert.equal(parsedLgpl.has('mpeg4'), true);

    const imgBuf = createSamplePng(dir);
    const wavBuf = createSampleWav(dir);
    const seenArgs: string[][] = [];
    const jobs = new Map<string, string[]>();

    g.__cuyaraAndroidHost = {
      getEnvironmentInfoJson: () =>
        JSON.stringify({ ffmpeg: true, ffprobe: true, androidBitmap: true, platform: 'android' }),
      startFfmpegJob: (argsJson: string) => {
        const args = JSON.parse(argsJson) as string[];
        seenArgs.push(args);
        const jobId = `ff_${seenArgs.length}`;
        jobs.set(jobId, args);
        return JSON.stringify({ jobId });
      },
      startFfprobeJob: (argsJson: string) => {
        const args = JSON.parse(argsJson) as string[];
        const jobId = `fp_${Math.random()}`;
        jobs.set(jobId, args);
        return JSON.stringify({ jobId });
      },
      pollJobResult: (jobId: string) => {
        const args = jobs.get(jobId);
        jobs.delete(jobId);
        if (!args) return JSON.stringify({ status: 'FAILED', error: 'missing' });

        // Simulate LGPL ffmpeg-kit-full:8.1.9 where -encoders has ONLY mpeg4 (no libx264)
        if (args.includes('-encoders')) {
          return JSON.stringify({
            status: 'COMPLETED',
            stdout: ' V..... mpeg4                MPEG-4 part 2 (codec mpeg4)\n',
            stderr: '',
          });
        }
        if (args.includes('libx264') || args.includes('-preset')) {
          return JSON.stringify({
            status: 'FAILED',
            error: "Unknown encoder 'libx264' / Unrecognized option 'preset'",
          });
        }
        if (args.includes('-show_streams')) {
          const out = execFileSync('ffprobe', args, { encoding: 'utf8' });
          return JSON.stringify({ status: 'COMPLETED', stdout: out, stderr: '' });
        }
        execFileSync('ffmpeg', args);
        return JSON.stringify({ status: 'COMPLETED', stdout: '', stderr: '' });
      },
    };

    resetHostCapabilitiesCache();
    resetVideoEncoderCache();
    assert.equal(await selectMp4VideoCodec(), 'mpeg4');

    const engine = new MediaEngine(dir);
    const result = await engine.composeStickerAudioVideo({
      visualBuffer: imgBuf,
      visualMimeType: 'image/png',
      audioBuffer: wavBuf,
      audioMimeType: 'audio/wav',
      audioMode: 'REPLACE',
      aspectRatio: '1:1',
      quality: 'STANDARD',
      title: 'LGPL Android MP4',
    });

    assert.ok(result.buffer.length > 0);
    assert.equal(result.record.mimeType, 'video/mp4');
    assert.equal(result.record.videoCodec, 'mpeg4');

    const encodeInvocations = seenArgs.filter((a) => !a.includes('-encoders'));
    assert.ok(encodeInvocations.length >= 1);
    for (const args of encodeInvocations) {
      assert.equal(args.includes('libx264'), false);
      assert.equal(args.includes('-preset'), false);
    }
  } finally {
    g.__cuyaraAndroidHost = prevHost;
    resetHostCapabilitiesCache();
    resetVideoEncoderCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Sticker Audio (#sa) end-to-end handles M4A audio, video+audio MP4, --webp, --audio, --mp3, fallback PNG, and corrupt audio cleanly', async () => {
  const dir = makeTempDir('cuyara-sa-tahap3-');
  try {
    // 1. Pure-Node PNG fallback buffer is valid RGBA PNG
    const fallbackPng = createAudioCardFallbackPngBuffer(512, true);
    assert.equal(fallbackPng.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(fallbackPng.length > 500);

    // 2. Signature detection distinguishes M4A/AAC from MP4 video
    const m4aPath = path.join(dir, 'voice.m4a');
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1',
      '-c:a',
      'aac',
      m4aPath,
    ]);
    const m4aBuf = fs.readFileSync(m4aPath);
    const m4aSig = detectFileSignatureKind(m4aBuf, '', '');
    assert.equal(m4aSig.kind, 'AUDIO');

    const vidBuf = createSampleMp4(dir, 'sound_vid.mp4');
    const imgBuf = createSamplePng(dir, 'cover.png');
    const silentVidPath = path.join(dir, 'silent.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#09090B:s=240x240:d=1',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-an',
      silentVidPath,
    ]);
    const silentVidBuf = fs.readFileSync(silentVidPath);

    // 3. Direct helper extraction + corrupt input error handling
    const oggBuf = await audioToOggOpus(m4aBuf);
    assert.equal(oggBuf.subarray(0, 4).toString('ascii'), 'OggS');
    const mp3Buf = await audioToMp3Buffer(m4aBuf);
    assert.ok(mp3Buf.length > 100);
    const cardSticker = await generateStickerAudioCard('Judul Tes', 12);
    assert.equal(isValidRiffWebp(cardSticker), true);

    await assert.rejects(() => audioToOggOpus(Buffer.from('tiny')), /kosong atau rusak/i);
    await assert.rejects(
      () => audioToOggOpus(Buffer.from('not-an-audio-stream-payload-1234567890')),
      /Gagal mengekstrak audio/i
    );

    // 4. WhatsApp StickerPlugin #sa command routing across modes
    const sentMessages: Array<Record<string, unknown>> = [];
    const logger = new StructuredBotLogger(50);
    const mediaMap = new Map<string, Buffer>([
      ['vid_1', vidBuf],
      ['m4a_1', m4aBuf],
      ['silent_1', silentVidBuf],
      ['corrupt_1', Buffer.from('corrupt-audio-payload-1234567890')],
      ['img_1', imgBuf],
    ]);

    const plugin = new StickerPlugin(
      logger,
      {
        patchStats: () => undefined,
        rememberSentId: () => undefined,
        downloadMediaFn: async (_sock, targetMsg) => {
          const id = targetMsg.key.id || '';
          const hit = mediaMap.get(id);
          if (!hit) throw new Error('missing test media');
          return hit;
        },
      },
      new MediaEngine(dir)
    );

    const mockSock = {
      user: { id: '628172300004:1@s.whatsapp.net' },
      sendMessage: async (_jid: string, content: Record<string, unknown>) => {
        sentMessages.push(content);
        return { key: { id: `sent_${sentMessages.length}` } };
      },
    } as unknown as WASocket;

    // 4a. #sa on video with audio -> MP4
    const videoMsg = {
      key: { remoteJid: '628111111111@s.whatsapp.net', id: 'vid_1', fromMe: false },
      message: { videoMessage: { mimetype: 'video/mp4', caption: '#sa' } },
    } as unknown as WAMessage;
    await plugin.handleWhatsAppStickerCommand(mockSock, videoMsg, 'sa', '');
    assert.ok(Buffer.isBuffer(sentMessages[0]?.video));
    assert.equal(sentMessages[0]?.mimetype, 'video/mp4');

    // 4b. #sa on audio-only M4A without mimeHint (ephemeral/forwarded container) -> MP4 audio card
    const m4aMsg = {
      key: { remoteJid: '628111111111@s.whatsapp.net', id: 'm4a_1', fromMe: false },
      message: {
        ephemeralMessage: {
          message: {
            audioMessage: { seconds: 1 },
          },
        },
      },
    } as unknown as WAMessage;
    await plugin.handleWhatsAppStickerCommand(mockSock, m4aMsg, 'sa', 'Voice M4A');
    assert.ok(Buffer.isBuffer(sentMessages[1]?.video));

    // 4c. #sa --webp on audio-only M4A -> WebP EXIF sticker + OGG/Opus PTT
    await plugin.handleWhatsAppStickerCommand(mockSock, m4aMsg, 'sa', 'Card WebP --webp');
    assert.ok(isValidRiffWebp(sentMessages[2]?.sticker as Buffer));
    assert.equal(sentMessages[3]?.ptt, true);
    assert.equal((sentMessages[3]?.audio as Buffer).subarray(0, 4).toString('ascii'), 'OggS');

    // 4d. #sa --mp3 on video with audio -> MP3
    await plugin.handleWhatsAppStickerCommand(mockSock, videoMsg, 'sa', '--mp3');
    assert.equal(sentMessages[4]?.mimetype, 'audio/mpeg');
    assert.equal(sentMessages[4]?.ptt, false);

    // 4e. #sa on silent video -> clear Indonesian error reply
    const silentMsg = {
      key: { remoteJid: '628111111111@s.whatsapp.net', id: 'silent_1', fromMe: false },
      message: { videoMessage: { mimetype: 'video/mp4' } },
    } as unknown as WAMessage;
    await plugin.handleWhatsAppStickerCommand(mockSock, silentMsg, 'sa', '');
    assert.match(String(sentMessages[5]?.text || ''), /tidak memiliki track audio/i);

    // 4f. #sa --audio on corrupt audio -> clear Indonesian error reply (not raw CLI crash)
    const corruptMsg = {
      key: { remoteJid: '628111111111@s.whatsapp.net', id: 'corrupt_1', fromMe: false },
      message: { audioMessage: { mimetype: 'audio/ogg' } },
    } as unknown as WAMessage;
    await plugin.handleWhatsAppStickerCommand(mockSock, corruptMsg, 'sa', '--audio');
    assert.match(String(sentMessages[6]?.text || ''), /Gagal mengekstrak audio|kosong|rusak/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

