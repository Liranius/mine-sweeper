import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';

import { SafeStylePipe } from './safe-style.pipe';

describe('SafeStylePipe', () => {
  it('wraps the input for the STYLE context', () => {
    const sanitizer = TestBed.inject(DomSanitizer);
    const value = new SafeStylePipe(sanitizer).transform('color: red');
    expect(sanitizer.sanitize(SecurityContext.STYLE, value)).toBe('color: red');
  });
});
