//! 画面がスライダーを自動生成するための登録簿（12.3、N07）。
//! 新しい項目は `rec_param_specs()` に 1 行足し、`get_rec_value` に対応を足す。

use serde::Serialize;

use crate::config::RecommenderConfig;

#[derive(Clone, Copy, Debug, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ParamKind {
    F64,
    U32,
    Bool,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct ParamSpec {
    pub id: &'static str,
    pub mechanism: &'static str,
    pub label: &'static str,
    pub kind: ParamKind,
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub step: Option<f64>,
    pub default: f64,
    /// 無効値（bool は 0/1）。
    pub off: f64,
}

#[allow(clippy::too_many_arguments)]
const fn f(
    id: &'static str,
    mechanism: &'static str,
    label: &'static str,
    min: f64,
    max: f64,
    step: f64,
    default: f64,
    off: f64,
) -> ParamSpec {
    ParamSpec {
        id,
        mechanism,
        label,
        kind: ParamKind::F64,
        min: Some(min),
        max: Some(max),
        step: Some(step),
        default,
        off,
    }
}

/// 推薦（Rモデル）のスライダーの登録簿（`recommender-v3-design.md` 5 章）。`mechanism` は画面の見出し。
pub fn rec_param_specs() -> &'static [ParamSpec] {
    const SPECS: &[ParamSpec] = &[
        f(
            "rec.eps",
            "推薦",
            "推薦の強さ ε（0 で推薦なし）",
            0.0,
            5.0,
            0.1,
            1.0,
            0.0,
        ),
        f(
            "rec.delta",
            "推薦",
            "フォロー外の露出の割引 δ（1 で割引なし）",
            0.0,
            1.0,
            0.05,
            1.0,
            1.0,
        ),
        f(
            "rec.tau",
            "推薦",
            "しきい値 τ（反応率が基準の何倍で推薦するか）",
            0.0,
            3.0,
            0.1,
            0.0,
            0.0,
        ),
        f(
            "rec.phi_max",
            "推薦",
            "倍率の上限 φ_max",
            1.0,
            10.0,
            0.5,
            3.0,
            3.0,
        ),
        f(
            "rec.k",
            "推薦",
            "擬似カウント k（何人分様子を見るか）",
            1.0,
            100.0,
            1.0,
            10.0,
            10.0,
        ),
        f(
            "rec.mu",
            "推薦",
            "アカウント記憶 μ（1 で記憶なし）",
            0.0,
            1.0,
            0.05,
            1.0,
            1.0,
        ),
    ];
    SPECS
}

/// 推薦の設定の現在値（範囲検査用）。
pub fn get_rec_value(c: &RecommenderConfig, id: &str) -> Option<f64> {
    Some(match id {
        "rec.eps" => c.eps,
        "rec.delta" => c.delta,
        "rec.tau" => c.tau,
        "rec.phi_max" => c.phi_max,
        "rec.k" => c.k,
        "rec.mu" => c.mu,
        _ => return None,
    })
}
