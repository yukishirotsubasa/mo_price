const localUi: Record<string, Record<string, string>> = {
  'zh-tw': {
    Price: '價格',
    Wiki: 'Wiki',
    'Version Comparison': '版本比較',
    'Market Price Integration': '市場價格整合',
    'monster worth': '怪物價值',
    Item: '物品',
    forging: '鍛造',
    carpentry: '木工',
    npc: 'NPC',
    Pet: '寵物',
    objects: '物件',
    'Skill Quest': '技能任務',
    Present: '禮物',
    Breeding: '繁殖',
    Recycle: '分解',
    Enchanting: '附魔',
    Name: '名稱',
    Image: '圖片',
    price: '價格',
    worth: '價值',
    cost: '成本',
    Chance: '機率',
    drops: '掉落',
    level: '等級',
  },
};

export function createTranslator(lang: string, remoteTranslations: Record<string, string>) {
  return (key: string) => {
    if (!key) return '';
    if (lang === 'en') return key;
    return remoteTranslations[key] ?? localUi[lang]?.[key] ?? key;
  };
}

export async function loadRemoteTranslation(lang: string) {
  if (lang === 'en') return {};
  try {
    const [langData, nameData] = await Promise.all([
      fetch(`https://data.mo.ee/lang/lang_${lang}.json`).then((res) => (res.ok ? res.json() : {})),
      fetch(`https://data.mo.ee/lang/lang_names_${lang}.json`).then((res) => (res.ok ? res.json() : {})),
    ]);
    const flat: Record<string, string> = {};
    for (const group of [langData, nameData]) {
      Object.values(group as Record<string, Record<string, string>>).forEach((chunk) => {
        if (chunk && typeof chunk === 'object') Object.assign(flat, chunk);
      });
    }
    return flat;
  } catch {
    return {};
  }
}

