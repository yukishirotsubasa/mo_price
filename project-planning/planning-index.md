# Planning Index

## 全域

- [tech-stack.md](tech-stack.md) — 新站（react-src）的語言、框架、建置與測試選型
  keywords: 技術棧, React, Vite, TypeScript, vitest, jsdom, 測試

## 功能

- [design/feature-player-vision.md](design/feature-player-vision.md) — 玩家視覺配裝：從 release 資料以 TS 組出靜態角色圖，含手動與隨機配裝、染色、Visible 暫時隱藏、分享字串與 localStorage 保存
  keywords: 玩家視覺配裝, Player Vision, 組圖, 染色, Visible, 分享字串, BODY_PARTS, playerLook
- [design/feature-npc-image.md](design/feature-npc-image.md) — npc／monster-worth 表格的圖片欄：npc_base[].img 的 sheet 型走 IMAGE_SHEET、hash 型以 Player Vision 組圖重建人形
  keywords: npc 圖片, NpcImage, monster-worth, npc_base img, hash, IMAGE_SHEET, 怪物價值

- [design/feature-equipment-loadout.md](design/feature-equipment-loadout.md) — 玩家數值配裝：依玩家數值、需求、wiki price、附魔過濾裝備，支援收納箱整套穿上，加總並換算戰鬥數值，存 localStorage
  keywords: 玩家數值配裝, Equipment, min_*, 需求過濾, 數值換算, 套裝收納箱, 未附魔, equipment.ts
- [design/feature-player-profile.md](design/feature-player-profile.md) — 玩家技能設定：從排行榜更新技能等級（新增玩家時自動一次，之後手動）、多玩家切換、等級不足變色，供成功率與 Equipment 使用
  keywords: 玩家設定, 玩家技能, playerskills, 技能等級匯入, 玩家切換, 更新失敗, 等級不足變色, player.profiles
- [design/feature-profit-calculation.md](design/feature-profit-calculation.md) — 成本頁損益：利潤、每經驗花費、價格來源徽章、缺價格處理、就地調價、期望經驗、價格層與 Recycle 排除規則
  keywords: 損益計算, 利潤, 每經驗花費, 價格來源, 期望成本, 期望經驗, getMaterialPrice, 右鍵改價, 就地調價, Recycle
- [design/feature-craft-recipes.md](design/feature-craft-recipes.md) — 製作與採集配方：object_base results 轉統一格式，成功率隨技能、依序抽、期望產值與期望經驗，craft 與 gather 各技能頁
  keywords: 配方轉換層, object_base, results, craft, gather, 成功率, next, we_only, Jewelry, Alchemy, Kettle
- [design/feature-combat-level.md](design/feature-combat-level.md) — 戰鬥等級試算：wiki 公式、帶入目前玩家的戰鬥技能、手動調整比較
  keywords: 戰鬥等級, Combat Level, combatLevel, 模擬器, 技能等級試算
- [design/feature-tower.md](design/feature-tower.md) — 塔怪物資料與經驗試算：三座塔的樓層順序與合計、經驗分配規則、平均 DPS 與傷害公式
  keywords: 塔, Tower, towerMonsters, towerExp, Bonus Exp, next_cathedral_npc_id, 戰鬥經驗, 魔法經驗
- [design/feature-community-price.md](design/feature-community-price.md) — 社群價格：Google Sheet 加 Apps Script、寫入名稱與讀取代碼分開、白名單、多人取價、快取與進入計算的優先序
  keywords: 社群價格, communityPrice, Apps Script, 白名單, 讀取代碼, community.settings, saver_id, 管理腳本
- [design/feature-skill-training.md](design/feature-skill-training.md) — 生活技能練功模擬：目前到目標等級的推薦配方路徑、次數與材料合計、2 倍經驗、最愛配方（手動收藏與等級區間）與分享碼，藥水規則備查
  keywords: 技能練功, 練功模擬, 推薦路徑, 目前經驗, 配方搜尋, 最愛配方, 分享配方, trainingFavorites

## 畫面

- [design/ui-player-vision.md](design/ui-player-vision.md) — 側欄 Emulator 分類下的 Player Vision 頁：預覽、基礎外觀、分享與存檔、裝備表、配件縮圖區塊
  keywords: Player Vision, Emulator, player-vision, PlayerVisionPage, 裝備表, 縮圖
- [design/ui-equipment.md](design/ui-equipment.md) — 側欄 Emulator 分類下的 Equipment 頁：已存配裝與分享、我的數值、裝備狀態、已裝備表、裝備表
  keywords: Equipment, EquipmentPage, 玩家數值, 裝備狀態, 已存配裝, 需求勾選器, 套裝, 顯示未附魔
- [design/ui-sidebar-menu.md](design/ui-sidebar-menu.md) — 側邊欄多層選單：Price Calculator 的 lottery、craft、gather 子群組、玩家下拉與更新、路徑不變
  keywords: 側邊欄, 多層選單, Sidebar, RouteItem, craft, gather, lottery, 玩家下拉
- [design/ui-market-price.md](design/ui-market-price.md) — 我的價格頁（原 Market Price Integration）：載入匯出、編輯器、價格總表、上傳社群、衝突視窗
  keywords: Market Price Integration, MarketPricePage, 我的價格, 衝突視窗, price_data, 上傳
- [design/ui-combat-level.md](design/ui-combat-level.md) — 側欄 Emulator 分類下的 Combat Level 頁：技能輸入、目前／調整後／差額
  keywords: 戰鬥等級, CombatLevelPage, combat-level, Emulator
- [design/ui-tower.md](design/ui-tower.md) — 側欄 Emulator 分類下的 Tower 頁：塔切換、試算表單、怪物表、合計列
  keywords: 塔, Tower, TowerPage, TowerExpForm, tower, Emulator
- [design/ui-community-price.md](design/ui-community-price.md) — Community Price 頁：價格表、重新抓取
  keywords: 社群價格頁, CommunityPricePage, community-price, 重新抓取, 採用價格
- [design/ui-price-settings.md](design/ui-price-settings.md) — 說明與設定頁：回報身分、白名單與取價設定並排、新版操作說明
  keywords: 說明與設定, 價格設定, PriceSettings, ExplanationPage, ReporterIdentity, 優先序, 白名單, 讀取代碼
- [design/ui-skill-training.md](design/ui-skill-training.md) — 側欄 Emulator 分類下的技能練功頁：輸入、合計、分段表、已排除、最愛配方面板、分享配方
  keywords: 技能練功頁, SkillTrainingPage, skill-training, Emulator, 分段表, 最愛配方, 分享配方

## 其他規劃文件
