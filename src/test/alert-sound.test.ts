import { afterEach, expect, it, vi } from "vitest";
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
function audio() {
  const parameter = { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  const node = { connect: vi.fn().mockReturnThis(), gain: parameter, frequency: parameter, start: vi.fn(), stop: vi.fn() };
  const c = { state: "suspended", currentTime: 0, destination: {}, resume: vi.fn(), createGain: vi.fn(() => node), createBiquadFilter: vi.fn(() => node), createOscillator: vi.fn(() => node) };
  vi.stubGlobal("AudioContext", class { constructor() { return c; } });
  return c;
}
it("waits for asynchronous mobile activation before scheduling tones", async () => {
  const c = audio();
  let activate!: () => void;
  c.resume.mockImplementation(() => new Promise<void>(resolve => { activate = () => { c.state = "running"; resolve(); }; }));
  const { playAlertSound } = await import("@/features/seismic/alert-sound");
  const result = playAlertSound("leve");
  expect(c.createOscillator).not.toHaveBeenCalled();
  activate();
  expect(await result).toBe(true);
  expect(c.createOscillator).toHaveBeenCalled();
});
it("does not queue a sound when mobile autoplay rejects activation", async () => {
  const c = audio(); c.resume.mockRejectedValue(new Error("NotAllowedError"));
  const { playAlertSound } = await import("@/features/seismic/alert-sound");
  expect(await playAlertSound("leve")).toBe(false);
  expect(c.createOscillator).not.toHaveBeenCalled();
});
it("keeps gesture recovery available after the first unlock", async () => {
  const c = audio(); c.resume.mockImplementation(async () => { c.state = "running"; });
  const { installAudioUnlock } = await import("@/features/seismic/alert-sound");
  const cleanup = installAudioUnlock();
  window.dispatchEvent(new Event("touchend")); await Promise.resolve();
  c.state = "suspended";
  window.dispatchEvent(new Event("click")); await Promise.resolve();
  expect(c.resume).toHaveBeenCalledTimes(2);
  cleanup(); c.state = "suspended"; window.dispatchEvent(new Event("click"));
  expect(c.resume).toHaveBeenCalledTimes(2);
});
