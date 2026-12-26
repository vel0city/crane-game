import { describe, expect, it } from 'vitest';
import { createPadReader, describePad } from '../src/gamepad.js';

function pad({ index = 0, mapping = 'standard', axes = [0, 0, 0, 0], down = [], id = 'Xbox' } = {}) {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  return { index, id, mapping, axes, buttons, connected: true };
}
const joystick = (options) => pad({ mapping: '', ...options });
const withHat = (value) => joystick({ axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, value] });

describe('moving', () => {
  it('ignores a stick that rests slightly off centre', () => {
    expect(createPadReader()([pad({ axes: [0.12, -0.1, 0, 0] })])).toMatchObject({ right: 0, forward: 0 });
  });
  it('moves with either stick, faster the further it is pushed', () => {
    const read = createPadReader();
    expect(read([pad({ axes: [1, 0, 0, 0] })]).right).toBeCloseTo(1);
    expect(read([pad({ axes: [0, 0, 0, -1] })]).forward).toBeCloseTo(1);
    const half = read([pad({ axes: [0.6, 0, 0, 0] })]).right;
    expect(half).toBeGreaterThan(0.3);
    expect(half).toBeLessThan(0.7);
  });
  it('moves with the D-pad', () => {
    expect(createPadReader()([pad({ down: [13, 14] })])).toMatchObject({ right: -1, forward: -1 });
  });
  it('moves with the hat of a plain joystick', () => {
    const read = createPadReader();
    expect(read([withHat(-1)])).toMatchObject({ right: 0, forward: 1 });
    expect(read([withHat(-3 / 7)])).toMatchObject({ right: 1, forward: 0 });
    expect(read([withHat(1 / 7)]).forward).toBe(-1);
    for (const resting of [0, 9 / 7, 23 / 7]) expect(read([withHat(resting)])).toMatchObject({ right: 0, forward: 0 });
  });
  it('is still without a controller', () => {
    expect(createPadReader()([null, null])).toEqual({ right: 0, forward: 0, pressed: [], pad: null });
  });
});

describe('buttons', () => {
  it('uses the first press to wake the controller, then presses once per push', () => {
    const read = createPadReader();
    expect(read([pad({ down: [0] })]).pressed).toEqual([]);
    expect(read([pad({ down: [0] })]).pressed).toEqual([]);
    read([pad()]);
    expect(read([pad({ down: [0] })]).pressed).toEqual(['drop']);
    expect(read([pad({ down: [0] })]).pressed).toEqual([]);
  });
  it('knows the Xbox buttons', () => {
    const read = createPadReader();
    for (const [button, action] of [[0, 'drop'], [7, 'drop'], [3, 'view'], [9, 'mute']]) {
      read([pad()]);
      expect(read([pad({ down: [button] })]).pressed).toEqual([action]);
    }
  });
  it('knows the buttons of a plain joystick', () => {
    const read = createPadReader();
    read([joystick()]);
    expect(read([joystick({ down: [0] })]).pressed).toEqual(['drop']);
    expect(read([joystick({ down: [1] })]).pressed).toEqual(['view']);
  });
  it('presses once when one controller shows up twice', () => {
    const read = createPadReader();
    const both = (down) => [pad({ down }), pad({ index: 1, down })];
    read(both([]));
    expect(read(both([3])).pressed).toEqual(['view']);
  });
  it('wakes a controller again after it was unplugged', () => {
    const read = createPadReader();
    read([pad()]);
    read([null]);
    expect(read([pad({ down: [0] })]).pressed).toEqual([]);
  });
});

it('names the buttons as printed on the controller', () => {
  expect(describePad(pad())).toContain('A to drop');
  expect(describePad(pad({ id: 'DualSense (Vendor: 054c Product: 0ce6)' }))).toContain('✕ to drop');
  expect(describePad(joystick())).toContain('Button 1 to drop');
});
