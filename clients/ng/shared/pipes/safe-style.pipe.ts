import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeStyle } from '@angular/platform-browser';

@Pipe({
  standalone: false,
  name: 'safeStyle',
})
export class SafeStylePipe implements PipeTransform {
  constructor(private readonly domSanitizer: DomSanitizer) {}

  transform(style: string): SafeStyle {
    return this.domSanitizer.bypassSecurityTrustStyle(style);
  }
}
