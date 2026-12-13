// 実際の sim-wasm（ビルド済みの web/src/wasm）を Node で動かして、画面側の純粋関数を照合する。
// T-18: stateAtWave の最終ウェーブが kinds() と一致する。既定値が Rust 側の値と一致する。
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initSync, Simulator } from '../wasm/sim_wasm.js';
import { DEFAULT_MESSAGES, DEFAULT_REC, defaultForm, formFromConfig, toConfigJson } from './config';
import { emptyEvents, stateAtWave } from './frames';
import type { EventCols, ParamSpec } from '../worker/protocol';

const wasmPath = new URL('../wasm/sim_wasm_bg.wasm', import.meta.url);
const GRAPH = readFileSync(new URL('../../../test/100random.txt', import.meta.url));
const have = existsSync(wasmPath);

function events(sim: Simulator): EventCols {
  return {
    wave: sim.eventWave(), node: sim.eventNode(), from: sim.eventFrom(), nArr: sim.eventNArr(),
    uInt: sim.eventUInt(), uExt: sim.eventUExt(), flags: sim.eventFlags(),
  };
}

describe.skipIf(!have)('sim-wasm との照合（100random.txt）', () => {
  beforeAll(() => {
    initSync({ module: readFileSync(wasmPath) });
  });

  function setup(ip = 0, rec = false) {
    const sim = new Simulator();
    sim.loadGraph(GRAPH, JSON.stringify({ format: 'edgelist', directed: true, transposed: false }));
    const form = { ...defaultForm(), receipt_probability: 0.6, recommender: { ...DEFAULT_REC, enabled: rec } };
    const info = JSON.parse(sim.createScenario(toConfigJson(form)));
    sim.setIp(ip);
    return { sim, info };
  }

  it('T-18: 最終ウェーブが kinds() と一致し、k=-1 が開始前と一致する（両モード・推薦 off/on）', () => {
    for (const rec of [false, true]) {
      const { sim } = setup(3, rec);
      let everBefore: Uint8Array = new Uint8Array(100);
      let prevKinds0 = sim.kinds(0);
      for (const choice of [0, 3, 5, 1, 2, 4, 0]) {
        const summary = JSON.parse(sim.step(choice));
        const ev = events(sim);
        const last = summary.n_waves - 1;
        for (const intMode of [0, 1] as const) {
          expect([...stateAtWave(everBefore, ev, last, intMode, 3).kinds]).toEqual([...sim.kinds(intMode)]);
        }
        // k=-1 は直前のラウンド終了時の状態（累積）と一致
        expect([...stateAtWave(everBefore, emptyEvents(), -1, 0, 3).kinds]).toEqual([...prevKinds0]);
        expect([...stateAtWave(everBefore, ev, -1, 0, 3).kinds]).toEqual([...prevKinds0]);
        everBefore = sim.everFlags();
        prevKinds0 = sim.kinds(0);
      }
    }
  });

  it('既定の文言: メッセージ空間と推薦の既定が Rust 側と一致する', () => {
    const { info } = setup();
    expect(info.config.message_space).toEqual(DEFAULT_MESSAGES);
    // 推薦の既定（off）と登録簿の既定が Rust 側と一致する
    expect(setup().info.config.recommender).toEqual(DEFAULT_REC);
    const recSpecs: ParamSpec[] = JSON.parse(new Simulator().recParamSpecs());
    for (const p of recSpecs) expect(p.default).toBe(DEFAULT_REC[p.id.split('.')[1] as 'eps']);
    // 廃止した方式（v1 基準・v2 CF＋グラフ）の記録は推薦なしとして読む（Rust・画面とも。2026-10-27）
    const s2 = new Simulator();
    s2.loadGraph(GRAPH, JSON.stringify({ format: 'edgelist', directed: true, transposed: false }));
    for (const legacy of [
      { recommender: { enabled: true, threshold: 0.05 } },
      { recommender: { enabled: true, method: 'hybrid', threshold: 0.2, alpha: 0.25 } },
      { recommender: { enabled: true, method: 'baseline', eps: 1.0 } },
    ]) {
      expect(JSON.parse(s2.createScenario(JSON.stringify(legacy))).config.recommender.enabled).toBe(false);
      expect(formFromConfig(defaultForm(), legacy).recommender.enabled).toBe(false);
    }
    expect(formFromConfig(defaultForm(), {}).recommender).toEqual(DEFAULT_REC);
    // 現在の形式（method なし・eps あり）と v3 で保存した記録（method = "wave"）は on のまま読む。古いキーは捨てる
    for (const cur of [{ enabled: true, eps: 0.5 }, { enabled: true, method: 'wave', eps: 0.5, threshold: 0.3 }]) {
      const c3 = JSON.parse(s2.createScenario(JSON.stringify({ recommender: cur }))).config.recommender;
      expect([c3.enabled, c3.eps, c3.delta, 'method' in c3]).toEqual([true, 0.5, 1.0, false]);
      expect(formFromConfig(defaultForm(), { recommender: cur }).recommender).toEqual({ ...DEFAULT_REC, enabled: true, eps: 0.5 });
    }
    s2.setIp(0);
    s2.step(0);
    expect(JSON.parse(s2.recWaveTrace()).trace.length).toBeGreaterThan(0);
    // 廃止した M1 の `mechanisms` キーが残る古い記録は、キーを捨てて読める（Rust・画面とも。2026-12-07）
    const old = { mechanisms: { m1: { enabled: true, kappa: 0.5 } } };
    expect(JSON.parse(s2.createScenario(JSON.stringify(old))).config.mechanisms).toBeUndefined();
    expect('mechanisms' in formFromConfig(defaultForm(), old)).toBe(false);
  });

  it('推薦 off の結果は既定設定と同じ（INV-02 の画面側の確認）', () => {
    const a = setup().sim;
    const b = new Simulator();
    b.loadGraph(GRAPH, JSON.stringify({ format: 'edgelist', directed: true, transposed: false }));
    b.createScenario(JSON.stringify({ receipt_probability: 0.6 }));
    b.setIp(0);
    for (const c of [0, 2, 5]) expect(a.step(c)).toBe(b.step(c));
  });
});
