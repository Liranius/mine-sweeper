import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';

import { SafeScriptPipe } from './safe-script.pipe';

describe('SafeScriptPipe', () => {
  it('wraps the input for the SCRIPT context', () => {
    const sanitizer = TestBed.inject(DomSanitizer);
    const value = new SafeScriptPipe(sanitizer).transform('1 + 2');
    expect(sanitizer.sanitize(SecurityContext.SCRIPT, value)).toBe('1 + 2');
  });
});
