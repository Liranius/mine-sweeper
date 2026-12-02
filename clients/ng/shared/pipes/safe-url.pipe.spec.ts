import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';

import { SafeUrlPipe } from './safe-url.pipe';

describe('SafeUrlPipe', () => {
  it('wraps the input for the URL context', () => {
    const sanitizer = TestBed.inject(DomSanitizer);
    const value = new SafeUrlPipe(sanitizer).transform('/game');
    expect(sanitizer.sanitize(SecurityContext.URL, value)).toBe('/game');
  });
});
