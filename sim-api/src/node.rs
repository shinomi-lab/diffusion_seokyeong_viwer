//! ノード状態と `contact`（7.4）。
//! 拡張機構 M1（購入者の口コミ）は 2026-12-07 に廃止。M2〜M4 は 2026-10-20 に廃止。

use sim_core::message::Message;

pub const EVER_RECV: u8 = 1;
pub const EVER_INT: u8 = 2;
pub const EVER_EXT: u8 = 4;
/// 一度でも推薦の段階で直接受け取った（累積。推薦 on のときだけ立つ）。
pub const EVER_REC: u8 = 8;

#[derive(Clone, Debug)]
pub struct NodeState {
    /// 効用更新の重み（母集団の生成時に決まり、不変）。
    pub w_int: f64,
    pub w_ext: f64,
    /// 現在の効用（上限なし。INV-15）。
    pub u_int: f64,
    pub u_ext: f64,
    /// 外部行動を済ませたか（生涯 1 回）。
    pub ext_done: bool,
    pub flags: u8,
}

impl NodeState {
    pub fn new(w_int: f64, w_ext: f64, u0_int: f64, u0_ext: f64) -> Self {
        Self {
            w_int,
            w_ext,
            u_int: u0_int,
            u_ext: u0_ext,
            ext_done: false,
            flags: 0,
        }
    }

    /// 戻り値は (内部が成立したか, 外部が成立したか)。
    /// `_n_arr` はそのウェーブで届いた経路の数（M5 の検討用に残す。現在は使わない）。
    #[inline]
    pub fn contact(&mut self, msg: &Message, _n_arr: u8) -> (bool, bool) {
        let (s_i, s_e) = (msg.internal_stimulus, msg.external_stimulus);
        // 効用更新（INV-06: 評価順を変えない。mul_add を使わない）
        self.u_int = self.w_int * self.u_int + (1.0 - self.w_int) * s_i;
        self.u_ext = self.w_ext * self.u_ext + (1.0 - self.w_ext) * s_e;
        // 外部の判定（生涯 1 回）
        let mut ext_fired = false;
        if !self.ext_done && decide(self.u_ext) {
            self.ext_done = true;
            ext_fired = true;
        }
        // 内部の判定（毎回）
        let int_fired = decide(self.u_int);
        self.flags |=
            EVER_RECV | if int_fired { EVER_INT } else { 0 } | if ext_fired { EVER_EXT } else { 0 };
        (int_fired, ext_fired)
    }
}

/// 発火判定。INV-07: 既存の `DecisionBase::decided` と同じ（u ≈ 0 は不成立）。
#[inline]
pub fn decide(u: f64) -> bool {
    if approx::relative_eq!(&u, &0.0) {
        false
    } else {
        u > 0.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn msg(i: f64, e: f64) -> Message {
        Message {
            internal_stimulus: i,
            external_stimulus: e,
        }
    }

    #[test]
    fn arrivals_do_not_change_the_update() {
        // 届いた経路の数によらず、更新は同じ
        let mut a = NodeState::new(0.0, 0.0, -1.0, -1.0);
        let mut b = a.clone();
        a.contact(&msg(0.2, 0.1), 1);
        b.contact(&msg(0.2, 0.1), 3);
        assert_eq!(a.u_int.to_bits(), b.u_int.to_bits());
        assert_eq!(a.u_ext.to_bits(), b.u_ext.to_bits());
    }

    #[test]
    fn external_fires_once_and_internal_uses_plain_update() {
        // w_ext=0 なので外部は初回で成立。内部は通常の更新のみ（u_int = 0.5*(-1.0)+0.5*0.1 = -0.45 → 不成立）
        let mut s = NodeState::new(0.5, 0.0, -1.0, -1.0);
        let (i, e) = s.contact(&msg(0.1, 0.2), 1);
        assert!(e && !i);
        assert_eq!(s.u_int.to_bits(), (0.5 * -1.0 + 0.5 * 0.1_f64).to_bits());
        let (_, e2) = s.contact(&msg(0.1, 0.2), 1);
        assert!(!e2, "外部は生涯 1 回");
    }

    #[test]
    fn decide_matches_threshold_rule() {
        assert!(decide(0.1));
        assert!(!decide(-0.1));
        assert!(!decide(0.0));
        assert!(!decide(1e-17), "u ≈ 0 は不成立（relative_eq の既定許容）");
    }
}
