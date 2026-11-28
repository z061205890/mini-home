import type { TutorialAdvance, TutorialStep } from '../core/types.ts';

export type TutorialEvent =
  | { type: 'unbox'; id?: string }
  | { type: 'place'; id: string }
  | { type: 'clean'; id: string };

/**
 * 分步教程（第 1、2 关，可跳过）。
 * 每步只在条件真正达成时推进，不强制锁死其它操作。
 */
export class TutorialRunner {
  private steps: TutorialStep[];
  index: number;
  skipped = false;

  constructor(steps: TutorialStep[], startIndex = 0) {
    this.steps = steps;
    this.index = Math.max(0, Math.min(steps.length, startIndex));
  }

  get active(): boolean {
    return !this.skipped && this.index < this.steps.length;
  }

  get current(): TutorialStep | null {
    return this.active ? this.steps[this.index] : null;
  }

  get total(): number {
    return this.steps.length;
  }

  /** 返回 true 表示步骤推进了 */
  handle(event: TutorialEvent): boolean {
    const step = this.current;
    if (!step) return false;
    const matches = (advance: TutorialAdvance): boolean => {
      if (step.advance !== advance) return false;
      if (!step.requireId) return true;
      return step.requireId === event.id;
    };
    if (event.type === 'unbox' && matches('unbox')) return this.next();
    if (event.type === 'place' && matches('place')) return this.next();
    if (event.type === 'clean' && matches('clean')) return this.next();
    return false;
  }

  /** 手动「下一步」 */
  advanceManual(): boolean {
    if (this.current?.advance !== 'manual') return false;
    return this.next();
  }

  next(): boolean {
    this.index += 1;
    return true;
  }

  skip(): void {
    this.skipped = true;
    this.index = this.steps.length;
  }

  get done(): boolean {
    return this.skipped || this.index >= this.steps.length;
  }
}
