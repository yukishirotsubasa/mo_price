# Planning Index

## 全域

## 功能

- [design/feature-player-vision.md](design/feature-player-vision.md) — 玩家視覺配裝：從 release 資料以 TS 組出靜態角色圖，含手動與隨機配裝、染色、Visible 暫時隱藏、分享字串與 localStorage 保存
  keywords: 玩家視覺配裝, Player Vision, 組圖, 染色, Visible, 分享字串, BODY_PARTS, playerLook
- [design/feature-npc-image.md](design/feature-npc-image.md) — npc／monster-worth 表格的圖片欄：npc_base[].img 的 sheet 型走 IMAGE_SHEET、hash 型以 Player Vision 組圖重建人形
  keywords: npc 圖片, NpcImage, monster-worth, npc_base img, hash, IMAGE_SHEET, 怪物價值

- [design/feature-equipment-loadout.md](design/feature-equipment-loadout.md) — 玩家數值配裝：依玩家數值與需求過濾裝備，加總並換算 Accuracy／Strength／Defense／Magic／Archery／Speed，存 localStorage
  keywords: 玩家數值配裝, Equipment, min_*, 需求過濾, 數值換算, equipment.ts

## 畫面

- [design/ui-player-vision.md](design/ui-player-vision.md) — 側欄 Emulator 分類下的 Player Vision 頁：預覽、基礎外觀、分享與存檔、裝備表、配件縮圖區塊
  keywords: Player Vision, Emulator, player-vision, PlayerVisionPage, 裝備表, 縮圖
- [design/ui-equipment.md](design/ui-equipment.md) — 側欄 Emulator 分類下的 Equipment 頁：已存配裝與分享、我的數值、裝備狀態、已裝備表、裝備表
  keywords: Equipment, EquipmentPage, 玩家數值, 裝備狀態, 已存配裝, 需求勾選器

## 其他規劃文件
