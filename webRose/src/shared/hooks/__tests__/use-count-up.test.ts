import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCountUp } from '../use-count-up';

describe('useCountUp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is the target from the start where nothing can animate', () => {
    const { result } = renderHook(() => useCountUp(15));
    expect(result.current).toBe(15);
  });

  it('is the target from the start under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result } = renderHook(() => useCountUp(15));
    expect(result.current).toBe(15);
  });

  it('counts up from zero, easing out, where motion is allowed', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.spyOn(performance, 'now').mockReturnValue(1000);

    const { result } = renderHook(() => useCountUp(100, 1000));
    expect(result.current).toBe(0);
    act(() => frames.shift()?.(1500));
    // Half the time, seven eighths of the way: it eases out.
    expect(result.current).toBeCloseTo(87.5);
    act(() => frames.shift()?.(2000));
    expect(result.current).toBe(100);
    expect(frames).toHaveLength(0);
  });
});
