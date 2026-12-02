import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';

import { SafeHtmlPipe } from './safe-html.pipe';

describe('SafeHtmlPipe', () => {
  it('wraps the input for the HTML context', () => {
    const sanitizer = TestBed.inject(DomSanitizer);
    const value = new SafeHtmlPipe(sanitizer).transform('<strong>Mine Sweeper</strong>');
    expect(sanitizer.sanitize(SecurityContext.HTML, value)).toBe('<strong>Mine Sweeper</strong>');
  });
});
