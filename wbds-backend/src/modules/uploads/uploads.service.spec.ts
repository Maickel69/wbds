import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { UploadsService } from './uploads.module';

describe('UploadsService', () => {
  let service: UploadsService;
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wbds-uploads-'));
    service = new UploadsService();
    jest.spyOn(service, 'getUploadsDir').mockReturnValue(tempDir);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('saves valid JPEG/PNG data URLs and returns a short /uploads/ path', () => {
    const pixelPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0XQAAAAASUVORK5CYII=';

    const result = service.saveAmpayImage(pixelPng);

    expect(result.mediaUrl).toMatch(/^\/uploads\/ampay-[0-9a-f-]+\.png$/);
    expect(result.mediaUrl.length).toBeLessThan(64);
    const savedPath = path.join(tempDir, path.basename(result.mediaUrl));
    expect(fs.existsSync(savedPath)).toBe(true);
  });

  it('rejects non-image or malformed data URLs', () => {
    expect(() => service.saveAmpayImage('data:text/plain;base64,SGVsbG8=')).toThrow(
      BadRequestException,
    );
  });
});
