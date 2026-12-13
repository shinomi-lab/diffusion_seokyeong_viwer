// シナリオ設定のフォーム状態（12 章）。キー名は sim-api の ScenarioConfig と同じ。
// 拡張機構 M1（購入者の口コミ）は 2026-12-07 に廃止した。古い記録の `mechanisms` キーは読み込み時に捨てる。

/** 推薦（Rモデル。recommender-v3-design.md 5 章）。キー名は sim-api の RecommenderConfig と同じ。 */
export interface RecForm {
  enabled: boolean;
  eps: number;
  delta: number;
  tau: number;
  phi_max: number;
  k: number;
  mu: number;
}

/** Rust 側の RecommenderConfig::default と一致する（logic/wasm.test.ts で確認）。 */
export const DEFAULT_REC: RecForm = { enabled: false, eps: 1.0, delta: 1.0, tau: 0.0, phi_max: 3.0, k: 10.0, mu: 1.0 };

export interface DecisionForm {
  beta: number;
  gamma: number;
  initial_utility: number;
}

export interface ScenarioForm {
  receipt_probability: number;
  calibration_rounds: number;
  max_rounds: number;
  user_seed: number;
  user_index: number;
  diffusion_seed: number;
  internal_parameters: DecisionForm;
  external_parameters: DecisionForm;
  message_space: { internal_stimulus: number; external_stimulus: number }[];
  recommender: RecForm;
}

// 試作の既定（要件書 6.2・12.1）。Rust 側の ScenarioConfig::default と一致する（logic/config.test.ts で確認）。
export const DEFAULT_MESSAGES = [
  { internal_stimulus: 0.2, external_stimulus: 0.2 },
  { internal_stimulus: 0.2, external_stimulus: 0.05 },
  { internal_stimulus: 0.15, external_stimulus: 0.1 },
  { internal_stimulus: 0.1, external_stimulus: 0.1 },
  { internal_stimulus: 0.1, external_stimulus: 0.15 },
  { internal_stimulus: 0.05, external_stimulus: 0.2 },
];

export function defaultForm(): ScenarioForm {
  return {
    receipt_probability: 0.5,
    calibration_rounds: 5,
    max_rounds: 50,
    user_seed: 0,
    user_index: 0,
    diffusion_seed: 0,
    internal_parameters: { beta: 0.8, gamma: 0.6, initial_utility: -1 },
    external_parameters: { beta: 0.8, gamma: 0.6, initial_utility: -1 },
    message_space: DEFAULT_MESSAGES.map((m) => ({ ...m })),
    recommender: { ...DEFAULT_REC },
  };
}

export function toConfigJson(f: ScenarioForm): string {
  return JSON.stringify({
    receipt_probability: f.receipt_probability,
    calibration_rounds: f.calibration_rounds,
    max_rounds: f.max_rounds,
    user_seed: f.user_seed,
    user_index: f.user_index,
    diffusion_seed: f.diffusion_seed,
    internal_parameters: f.internal_parameters,
    external_parameters: f.external_parameters,
    message_space: f.message_space,
    mean_stimulus: { mode: 'auto' },
    recommender: f.recommender,
  });
}

/** 保存した設定（シナリオ記録 JSON の config など）をフォームに戻す。足りないキーは現在の値のまま。 */
export function formFromConfig(base: ScenarioForm, cfg: Record<string, unknown>): ScenarioForm {
  // 古い記録の `mechanisms`（M1 など）は廃止したので捨てる
  const { mechanisms: _legacyMechanisms, ...c } = cfg as Partial<ScenarioForm> & { mechanisms?: unknown };
  // 推薦のキーが無い記録は off（Rust 側の serde(default) と同じ）。
  // 廃止した方式（v1 基準・v2 CF＋グラフ）の記録は推薦なしとして読む（Rust 側の RecommenderConfig の読み方と同じ。2026-10-27）:
  // method が "wave" 以外、または method も eps も無い（v1 で保存）。threshold・alpha などの古いキーは捨てる。
  const cr = c.recommender as (Partial<RecForm> & { method?: string }) | undefined;
  const recommender: RecForm = { ...DEFAULT_REC };
  if (cr) {
    const legacy = cr.enabled === true && (cr.method !== undefined ? cr.method !== 'wave' : cr.eps === undefined);
    recommender.enabled = cr.enabled === true && !legacy;
    for (const k of ['eps', 'delta', 'tau', 'phi_max', 'k', 'mu'] as const) {
      if (typeof cr[k] === 'number') recommender[k] = cr[k] as number;
    }
  }
  return { ...base, ...c, recommender } as ScenarioForm;
}
