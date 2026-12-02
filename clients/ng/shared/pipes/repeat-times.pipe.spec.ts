import { RepeatTimesPipe } from './repeat-times.pipe';

describe('RepeatTimesPipe', () => {
  it('provides the zero-based indexes used to render each row and column', () => {
    const pipe = new RepeatTimesPipe();
    expect(Array.from(pipe.transform(3))).toEqual([0, 1, 2]);
    expect(Array.from(pipe.transform(0))).toEqual([]);
  });
});
