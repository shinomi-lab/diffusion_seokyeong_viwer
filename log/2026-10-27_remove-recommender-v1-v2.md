# 2026-10-27 推薦 v1・v2 の廃止

## 依頼と決定
- 依頼: 「推薦の v1, v2 は消してください」。
- 決定（ユーザー確認済み）: コード・画面・テストをすべて消す。保存済みの古い記録は推薦なし（off）として読む。v1・v2 の設計書・ログ・開発メモも削除する。推薦は R モデルだけになる。
- 設計: `RecommenderConfig` から `method` と v1・v2 の項目を除き、保存すると `method` のキーは出ない。古い記録の見分け方は「`method` が `"wave"` 以外、または `method` も `eps` も無い」（Rust の `Deserialize` と Web の `formFromConfig` で同じ規則）。

## 実施
- sim-api: `recommend.rs` を R モデルの部品（`rec_rng`・`base_share_rate`・`phi`・`two_step_walk`）だけに、`config.rs` の `RecMethod` を削除、`params.rs` の登録簿を 7 項目に、`population.rs` の履歴 R を削除、`engine.rs` の ② ③ 段階・社会的証明・`msg_id` 引数を削除、`session.rs` の `HistoryTee`・`rec_detail`・`rec_sim` を削除、`mc.rs` を単純化。
- sim-wasm: `recSim`・ノード詳細の `rec` を削除。ゴールデン `golden_rec.json`・`golden_hybrid.json` を削除し、`golden_off`・`golden_balanced`・`golden_wave` を再生成（`rec_sim` の項目が無くなっただけで、ほかは再生成前と同じことを確認）。
- Web: 方式の選択・`RecSimTable`・ノード詳細の推薦のスコアの表・`recHybrid`・`recParamUsed` を削除。`formFromConfig` に古い記録の読み方を入れた。`e2e:rec` を R モデルだけの流れに書き直した（ē0 = 0 の注意 → 較正 T 3 で推薦が起きる）。
- デスクトップ: 方式の選択・似かたの表・ノード詳細のスコアの表・`--rec`・`--rec-baseline` を削除（`--rec-wave EPS` は残す）。
- テスト: v1・v2 のテストを削除し、R モデルの T-W11（経路・送信元・ウェーブ・ログ・累積の不変条件）と、古い記録の読み方のテストを足した。
- 文書: `recommender-design.md`・`recommender-v2-design.md`・v1・v2 の開発ログ（2026-10-22 の 3 本）を削除。`docs/15.3-notes.md` の v1・v2 の節を削除して「推薦 v1・v2 の廃止」の節を追加。`recommender-v3-design.md` に改訂の注記、`CLAUDE.md`・`web_read_me.md`・`desktop_read_me.md` を更新。

## 確認
- `cargo test --workspace` 132 件（150 件から、廃止した v1・v2 のテストを除いた）、clippy（sim-api・sim-wasm・desktop）警告なし、`wasm-pack test --node sim-wasm` 3 件。
- Web: `npm run build`・`npm test` 21 件・`e2e:rec`・`e2e:p3`・`e2e:media` すべて OK。
- 古い記録: v1・v2・途中の記録（method = baseline・hybrid）は off として読み、現在の形式と `method = "wave"` は on のまま読むことを Rust と Web の両方で確認。

## 限界・次
- 古い記録を推薦なしとして開いたときに、「古い推薦の設定は無効です」と知らせる表示は付けていない（開くと推薦のチェックが外れるだけ）。
- 過去の節・ログ（2026-10-22 の「推薦で受信したノードの色づけ」「推薦による受信の記録」、v3 のログ）に v1・v2 への言及が残る。いまの R モデルでも使う表示・記録の説明なので残した。
- `../reccomend_system/推薦システム単純.md` の実装方針の 1 行（既存の `recommend.rs` の Baseline／Hybrid との関係）を直した。
