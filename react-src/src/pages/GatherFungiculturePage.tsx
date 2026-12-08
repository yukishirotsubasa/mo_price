import { GatherSkillPage } from './GatherSkillPage';

/** 蘑菇採集：技能是 fungiculture，只收沒有 consumes 的 24 筆（共用元件已過濾）；孢子製作歸 craft/Fungiculture 頁 */
export function GatherFungiculturePage() {
  return <GatherSkillPage skill="fungiculture" title="Fungiculture" />;
}
