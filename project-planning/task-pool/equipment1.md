# equipment1 — Equipment「我的數值」改由目前玩家供應

## 目標

Equipment 頁的「我的數值」六格（health、accuracy、strength、defense、magic、archery）讀取目前玩家的戰鬥技能，輸入的修改寫回該玩家；切換玩家或在側欄更新技能後，這六格與裝備狀態的總和跟著變，重新整理後不丟。

## 範圍

- 做：純函式在玩家技能（數字）與 `PlayerLevels`（字串，空白代表沒有資料）之間轉換，並有測試
- 做：`EquipmentPage` 的 `levels` 不再是頁面內部 state，改讀目前玩家、輸入時寫回目前玩家
- 做：需求勾選器與部位篩選維持原本的頁面內 state，不持久化
- 不做：玩家的建立、更新與切換介面（屬於 profile2）
- 不做：配裝與已存配裝的邏輯（本次計畫不涵蓋，維持現況）
- 不做：Health 以外的玩家數值換算規則（本次計畫不涵蓋，維持現況）

## 依賴

- `react-src/src/context/AppContext.tsx` › `useAppContext` — 目前玩家與設定單一技能等級的操作（由前序任務加入）
- `react-src/src/lib/equipment.ts` › `PlayerLevels`、`emptyLevels`、`levelValue`、`REQUIREMENT_KEYS`、`passesFilter` — 既有型別與過濾（只讀）

## 切入點

- `react-src/src/pages/EquipmentPage.tsx` › `Equipment` — `levels` 的來源改為目前玩家
- `react-src/src/lib/equipment.ts` — 新增兩個轉換函式
- `react-src/src/lib/equipment.test.ts` — 新增轉換測試

## 驗收

### 指令驗收

1. `npm run typecheck && npm run test` — 失敗 0；新增測試涵蓋：玩家有 accuracy 100、沒有 defense 時轉成 `accuracy: '100'`、`defense: ''`；輸入空白字串寫回為「沒有資料」；非數字與負數輸入被拒絕
2. `npm run build` — 建置成功

### 人工驗收

1. `npm run dev` → 側欄新增玩家 A → 編輯等級把 accuracy 設為 100、strength 設為 80 → 開 `#/equipment`
   預期：「我的數值」的 Accuracy 為 100、Strength 為 80；裝備表隱藏任一 `min_accuracy` 高於 100 的裝備
2. 在頁面把 Accuracy 改成 120 → 重新整理 → 側欄開編輯等級
   預期：accuracy 為 120（輸入已寫回玩家）
3. 側欄切換到「手動」
   預期：「我的數值」變成「手動」玩家的值（新環境為空白），裝備表不再依 accuracy 過濾
4. 切回玩家 A，取消勾選 Accuracy 的需求勾選器 → 重新整理
   預期：勾選器恢復為預設全勾（不持久化）；Accuracy 的數值仍是 120

## 設計決策

- 「我的數值」改由目前玩家供應並寫回該玩家；需求勾選與部位篩選維持不持久化
- 玩家技能是唯一持久化的項目，其餘介面狀態不持久化
