import { beforeAll, describe, expect, it } from 'vitest';
import type { ReleaseData } from '../types';
import { loadReleaseForTest, loadSharedListsForTest } from '../test/loadRelease';
import { carpentryCostRows, flattenPattern, forgeCostRows, recycleRows, sequenceChanceRows } from './calculations';

describe('flattenPattern', () => {
  it('攤平二維 pattern 並計次，略過 -1', () => {
    const counts = flattenPattern([[1, 2, -1], [1, -1, 3], 1]);
    expect([...counts.entries()]).toEqual([
      [1, 3],
      [2, 1],
      [3, 1],
    ]);
  });

  it('pattern 不是陣列時回傳空 Map', () => {
    expect(flattenPattern(undefined).size).toBe(0);
  });

  it('字串數字視為數字，非數字略過', () => {
    const counts = flattenPattern(['5', 'x', 5] as unknown as number[]);
    expect([...counts.entries()]).toEqual([[5, 2]]);
  });
});

describe('sequenceChanceRows', () => {
  it('依序抽：實際機率 = 前面都沒中的機率 × 本項機率', () => {
    const rows = sequenceChanceRows([{ chance: 0.5 }, { chance: 0.5 }, { chance: 1 }]);
    expect(rows.map((row) => row.chance)).toEqual([0.5, 0.5, 1]);
    expect(rows[0].actualChance).toBeCloseTo(0.5);
    expect(rows[1].actualChance).toBeCloseTo(0.25);
    expect(rows[2].actualChance).toBeCloseTo(0.25);
  });

  it('base_chance 優先於 chance，兩者都沒有時為 0', () => {
    const rows = sequenceChanceRows([{ base_chance: 0.2, chance: 0.9 }, {}]);
    expect(rows[0].chance).toBe(0.2);
    expect(rows[1].chance).toBe(0);
    expect(rows[1].actualChance).toBe(0);
  });
});

describe('7649 資料列數基準', () => {
  let data: ReleaseData;
  let exceptionFormulaIds: number[];

  beforeAll(() => {
    data = loadReleaseForTest();
    exceptionFormulaIds = loadSharedListsForTest().recycle.exceptionFormulaIds;
  });

  it('forgeCostRows 1247 列', () => {
    expect(forgeCostRows(data, [])).toHaveLength(1247);
  });

  it('carpentryCostRows 272 列', () => {
    expect(carpentryCostRows(data, [])).toHaveLength(272);
  });

  it('recycleRows 879 列', () => {
    expect(recycleRows(data, exceptionFormulaIds, [])).toHaveLength(879);
  });
});
