import fs from 'fs';
import path from 'path';
import { HELP_SECTIONS, sectionPlainText } from '../src/renderer/helpContent.js';
import { TUTORIALS } from '../src/renderer/tutorials.js';

describe('help content', () => {
  test('has unique sections with content', () => {
    const ids = HELP_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(HELP_SECTIONS.length).toBeGreaterThanOrEqual(10);
    HELP_SECTIONS.forEach((section) => {
      expect(section.title).toBeTruthy();
      expect(section.summary).toBeTruthy();
      expect(section.html.length).toBeGreaterThan(50);
    });
  });

  test('search text includes section text', () => {
    expect(sectionPlainText(HELP_SECTIONS.find((s) => s.id === 'scripts'))).toContain('pm.retryrequest');
    expect(sectionPlainText(HELP_SECTIONS.find((s) => s.id === 'runner'))).toContain('{{$item}}');
  });
});

describe('tutorial assets', () => {
  test('every tutorial has a playable WebM file and poster', () => {
    const root = path.join(__dirname, '..');
    expect(TUTORIALS.length).toBeGreaterThanOrEqual(5);
    TUTORIALS.forEach((tutorial) => {
      const videoPath = path.join(root, tutorial.file);
      const posterPath = path.join(root, tutorial.poster);
      expect(fs.existsSync(videoPath)).toBe(true);
      expect(fs.statSync(videoPath).size).toBeGreaterThan(100 * 1024);
      expect(fs.existsSync(posterPath)).toBe(true);
      expect(fs.statSync(posterPath).size).toBeGreaterThan(10 * 1024);
    });
  });
});
